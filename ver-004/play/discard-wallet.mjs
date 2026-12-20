// Bag reads and transaction construction live in the wallet shell. Neither the
// scene nor the display catalogue is a source of addresses, balances or token IDs.
const stockChanged='Your bag changed. Reopen the bin and review your selection.'
const unavailable='This round does not have a verified treasury bin.'
const same=(x,y)=>typeof x==='string'&&typeof y==='string'&&x.toLowerCase()===y.toLowerCase()
const check=(ok,message=stockChanged)=>{if(!ok)throw Error(message)}
const ref=({collection,tokenId})=>collection+'/'+tokenId
const step=(target,method,...args)=>({target,method,args})
const uint=n=>typeof n==='bigint'&&n>=0n&&n<1n<<256n
const goods=[3000,4000,5000,6000].flatMap(start=>
  Array.from({length:start<5000?16:11},(_,i)=>BigInt(start+i)))

async function snapshot({a,c,account,provider,identity,discoverWish},allowPaused=false){
  await identity()
  const at={blockTag:Number(await provider.send('eth_blockNumber',[]))}
  check(Number.isSafeInteger(at.blockTag)&&at.blockTag>0,unavailable)
  if(!c.WishingPool&&discoverWish)await discoverWish(at)
  const pool=c.WishingPool
  check(same(pool?.target,a.WishingPool)&&typeof pool.DISCARD_VERSION==='function',unavailable)
  const [registered,game,home,store,version,active,paused]=await Promise.all([
    c.Genesis.wishingPool(at),pool.game(at),pool.home(at),pool.store(at),pool.DISCARD_VERSION(at),
    c.Genesis.active(account,at),c.RoundPolicy.paused(4,at)
  ])
  check(version===1n&&same(registered,a.WishingPool)&&same(game,a.Genesis)&&same(home,a.Homestead)&&
    same(store,a.OfficialStore),unavailable)
  check(active,'Activate your account first.')
  if(paused&&!allowPaused)throw Error('Treasury transfers are paused.')
  return at
}

// Holdings exclude planted seeds, stabled animals and feeder reserves. Scan
// registered later items too, including designs with no local artwork.
async function inventory({c,account},at,rows=[]){
  const art=new Map(rows.map(row=>[row.collection+'/'+row.id,row]))
  const result=[]
  function add(collection,tokenId,available,design=tokenId,locked,generation=1n){
    check(uint(tokenId)&&tokenId>0n&&uint(available))
    if(!available&&!locked)return
    const row=generation===1n?art.get(collection+'/'+design):null
    const id=design<=BigInt(Number.MAX_SAFE_INTEGER)?Number(design):-1
    const name=row?.name||(collection==='Wildlife'?'Pet':'Item')
    result.push({collection,id,tokenId,name,image:row?.image,available,locked})
  }
  async function balances(collection,ids){
    const counts=await c[collection].balanceOfBatch(ids.map(()=>account),ids,at)
    check(counts.length===ids.length)
    ids.forEach((id,i)=>add(collection,id,counts[i]))
  }
  const [end,held,equipped]=await Promise.all([
    c.AttributeRegistry.nextItem(at),c.Habitat.holdings(account,at),c.Habitat.equipped(account,at),
    balances('Farm',goods)
  ])
  check(uint(end)&&end>=7007n)
  for(let start=7000n;start<end;start+=64n){
    const length=Number(end-start>64n?64n:end-start)
    await balances('Items',Array.from({length},(_,i)=>start+BigInt(i)))
  }
  const team=new Set(equipped.map(p=>p.id))
  for(const p of held){
    const locked=team.has(p.id)
    add('Wildlife',p.id,locked?0n:1n,p.design,locked?'Unequip at Camp first.':undefined,p.generation)
  }
  return result
}

// Losing an item or cancelling the transfer does not revoke an ERC-1155
// operator. Allow removal even after the backpack has become empty.
export async function discardRevocations(session){
  const {a,c,account,provider}=session
  await session.identity()
  const at={blockTag:Number(await provider.send('eth_blockNumber',[]))}
  check(same(await c.Genesis.wishingPool(at),a.WishingPool),unavailable)
  const keys=['Farm','Items']
  const approved=await Promise.all(keys.map(k=>c[k].isApprovedForAll(account,a.WishingPool,at)))
  await session.identity()
  return keys.filter((_,i)=>approved[i]).map(k=>step(k,'setApprovalForAll',a.WishingPool,false))
}

export async function walletDiscards(session,design){
  const at=await snapshot(session,true)
  const items=await inventory(session,at,design.rows)
  await session.identity()
  return items
}

async function permissions({a,c,account},at,chosen){
  const steps=[]
  for(const key of new Set(chosen.map(x=>x.collection))){
    if(await c[key].isApprovedForAll(account,a.WishingPool,at))continue
    if(key!=='Wildlife'){
      steps.push(step(key,'setApprovalForAll',a.WishingPool,true))
      continue
    }
    // Never request broad permission over pets, including unselected pets.
    for(const row of chosen){
      if(row.collection!==key)continue
      const approved=await c.Wildlife.getApproved(row.tokenId,at)
      if(!same(approved,a.WishingPool))steps.push(step(key,'approve',a.WishingPool,row.tokenId))
    }
  }
  return steps
}

export async function submitDiscards(session,selected,send){
  check(Array.isArray(selected)&&selected.length,'Choose at least one NFT.')
  // Take a copy before the first await. Review and execution must agree even
  // if a dialog is refreshed while the wallet extension is responding.
  const chosen=selected.map(({collection,tokenId,available,amount,name})=>{
    check(['Farm','Items','Wildlife'].includes(collection)&&uint(tokenId)&&tokenId>0n&&
      uint(amount)&&amount>0n&&amount<=available&&uint(available))
    return {collection,tokenId,available,amount,name}
  })
  check(new Set(chosen.map(ref)).size===chosen.length)
  const {a}=session
  const entries=chosen.map(x=>[a[x.collection],x.tokenId,x.amount]).sort(([a,i],[b,j])=>
    a===b?(i<j?-1:1):BigInt(a)<BigInt(b)?-1:1)
  const review=async()=>{
    const at=await snapshot(session)
    const owned=new Map((await inventory(session,at)).map(row=>[ref(row),row]))
    for(const row of chosen)check(owned.get(ref(row))?.available===row.available)
    const approvals=await permissions(session,at,chosen)
    await session.identity()
    return approvals
  }
  const approvals=await review()
  const notes=['This permanently transfers the selected NFTs to the game treasury. No SEED or wish reward is paid.',
    'Listings for these token IDs will stop working.']
  if(chosen.some(x=>x.collection==='Items'&&x.tokenId>=7002n&&x.tokenId<=7006n))
    notes.push('Tools move in use order with wear. Any water in transferred tools is lost.')
  if(approvals.length){
    notes.push('The Wishing Pool handles this transfer. Separate approvals can remain even if you cancel later.')
    if(approvals.some(x=>x.method==='setApprovalForAll'))notes.push('Collection permissions stay active. Reopen the bin to revoke access.')
    if(approvals.some(x=>x.method==='approve'))notes.push('Pet approvals replace earlier approvals for these pets.')
  }
  return send({
    title:'Discard NFTs',summary:notes.join(' '),
    discardItems:chosen.map(x=>x.amount+' × '+x.name+' · '+x.collection+' #'+x.tokenId),
    steps:[...approvals,step('WishingPool','discard',entries)],
    async validate(){
      const next=await review()
      check(next.length===approvals.length&&next.every((s,i)=>s.target===approvals[i].target&&
        s.method===approvals[i].method&&s.args.every((v,j)=>v===approvals[i].args[j])),
        'Permissions changed. Review the transfer again.')
    }
  })
}
