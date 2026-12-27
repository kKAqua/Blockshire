// A seller reviews the transfer contents, never unsaved wardrobe or room edits.
import {direction,stock,unpack} from './furniture.mjs?v=home5'
import {outfits,headwear,hairStyles,eyeColors} from './wardrobe-art.mjs'
import {readLook} from './wardrobe-wallet.mjs'
import {readConfirmedSnapshot} from './confirmed-refresh.mjs'

const terms=new Map([[3600,'1 hour'],[86400,'1 day'],[604800,'7 days'],[2592000,'30 days']])
const check=(ok,why='Unable to verify this NFT. Recheck on Base Sepolia.')=>{if(!ok)throw Error(why)}
const address=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)&&BigInt(v)!==0n
const same=(a,b)=>address(a)&&address(b)&&a.toLowerCase()===b.toLowerCase()
const hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v)
const when=seconds=>new Date(Number(seconds)*1000).toUTCString()

function contents(house,data){
  if(house){
    const words=Array.from(data[1],Number)
    check(words.length<=64&&words.every(n=>Number.isInteger(n)&&n>=0x80000000&&n<=0xffffffff))
    const lines=words.map(unpack).map(p=>{
      check(p.id>0)
      return (stock(p.id)?.name??'Furniture')+' #'+(1000+p.id)+' · Room '+(p.room+1)+
        ' · ('+p.x+', '+p.y+') · Facing '+direction(p)
    })
    return {lines}
  }
  const look=readLook(data),lines=[]
  for(const [id,items,offset] of [[look.outfit,outfits,0],[look.headwear,headwear,100]]){
    if(!id)continue
    const item=items.find(v=>v.id===id)
    check(item)
    lines.push(item.name+' #'+(offset+id))
  }
  const appearance=look.hair?hairStyles.find(v=>v.id===look.hair)?.name+' · #'+
    look.dye.toString(16).padStart(6,'0').toUpperCase()+' · '+eyeColors.find(v=>v.id===look.iris)?.name+' eyes':'Fixed appearance'
  return {lines,appearance}
}

// The in-game market uses the same slot names and full ERC-1155 IDs as the
// seller. Keep the summary stable so checkout can detect changes on reread.
export async function characterTransfer(room,id,at){
  const [look,[locked,until]]=await Promise.all([room.look(id,at),room.saleLock(id,at)])
  const {lines,appearance}=contents(false,look)
  check(typeof until==='bigint'&&until>=0n&&hash(locked))
  if(until)check(lines.length&&BigInt(locked)!==0n&&locked===await room.saleDigest(id,at))
  return (lines.length?' Included with the character · '+lines.join(' + ')+'.':' No clothing transfers.')+
    ' Appearance · '+appearance+'. '+(until?'Sale lock until '+when(until)+'.':'No active sale lock.')
}

// Pin the owner, links, lock, digest and individual placements to one verified
// block, at least as new as the previous review and any confirmed game action.
export async function readSale(session,kind,token,minimum=0){
  check(kind==='house'||kind==='character')
  check((typeof token==='bigint'||Number.isSafeInteger(token)||typeof token==='string')&&
    /^(0|[1-9][0-9]{0,77})$/.test(String(token))&&BigInt(token)<1n<<256n)
  const id=BigInt(token),house=kind==='house'
  check(!house||(id&0xffffffffn)<=2n)
  await session.identity()
  const {c,a,provider,state,account}=session
  const parent=house?'Houses':'GenesisCharacters',target=house?'Furniture':'Apparel'
  const nft=c[parent],room=c[target],collection=a[parent],source=a[target]
  check(same(collection,nft?.target)&&same(source,room?.target)&&!same(collection,source))
  const info=await readConfirmedSnapshot({provider,state,pending:session.changes(),change:{blockNumber:minimum}},async at=>{
    const [block,owner,link,inverse,game,reader,[locked,until],digest,data]=await Promise.all([
      provider.getBlock(at.blockTag),nft.ownerOf(id,at),house?nft.furniture(at):nft.wardrobe(at),
      house?room.houses(at):room.characters(at),room.game(at),nft.reader(at),room.saleLock(id,at),
      room.saleDigest(id,at),house?room.layout(id,at):room.look(id,at)])
    check(same(owner,account),'This wallet no longer owns this NFT. Refresh your bag.')
    check(same(source,link)&&same(collection,inverse)&&same(a.Genesis,game)&&same(a.Genesis,reader))
    check(block?.number===at.blockTag&&Number.isSafeInteger(block.timestamp)&&block.timestamp>0)
    check(hash(locked)&&hash(digest)&&typeof until==='bigint'&&until>=0n)
    const timestamp=BigInt(block.timestamp),active=until>timestamp
    if(active)check(BigInt(locked)!==0n&&locked===digest,'The active lock does not match the items. Recheck before listing.')
    const result=contents(house,data)
    check(!result.lines.length||BigInt(digest)!==0n)
    const preview='../sale/?'+new URLSearchParams({chain:'84532',collection,id:String(id),kind,source})
    return {kind,id,target,collection,source,owner,preview,digest,until,timestamp,active,block:at.blockTag,
      title:(house?'House':'Character')+' #'+id,...result}
  })
  await session.identity()
  return info
}

// A lock freezes the whole layout or look. Stop before checkout opens.
export async function checkSaleEdit(session,steps){
  const step=steps?.length===1&&steps[0]
  const house=step?.target==='Furniture'&&step.method==='arrange'
  if(!house&&!(step?.target==='Apparel'&&step.method==='save'))return
  await session.identity()
  const {c,state,provider}=session
  const room=c[step.target]
  await readConfirmedSnapshot({provider,state},async at=>{
    const [block,[,until]]=await Promise.all([provider.getBlock(at.blockTag),room.saleLock(step.args[0],at)])
    if(until<=BigInt(block.timestamp))return
    throw Error('Sale lock active until '+when(until)+'. '+(house?'Room edits are locked.':'Outfit and appearance edits are locked.'))
  })
  await session.identity()
}

const effect=s=>(s.kind==='house'?'All placed furniture and the entire layout':'All worn items and character appearance')+
  ' stay fixed until expiry or transfer. You cannot unlock early.'
const listing='Lock before listing. The lock invalidates the current in-game listing. It does not create or cancel OpenSea orders.'

export function salePlan(session,s,seconds,valid){
  check(terms.has(seconds)&&s.lines.length&&!s.active&&!session.pending())
  const until=s.timestamp+BigInt(seconds)
  return {title:'Lock sale contents · '+s.title,
    summary:effect(s)+' '+listing+' Only these items transfer with the NFT.',
    saleLines:s.appearance?[...s.lines,'Appearance · '+s.appearance]:[...s.lines],
    steps:[{target:s.target,method:'lockSale',args:[s.id,s.digest,until]}],
    async validate(){
      check(valid()&&!session.pending())
      const next=await readSale(session,s.kind,s.id,s.block)
      check(valid()&&same(next.owner,s.owner)&&same(next.collection,s.collection)&&same(next.source,s.source)&&
        next.digest===s.digest&&!next.active&&next.lines.length&&until>next.timestamp&&until<=next.timestamp+2592000n,
        'Sale details changed. Review the latest contents before signing.')
    }}
}

export async function showSaleLock({host,node,button,session,kind,id,valid,send,onBack}){
  const header=node(host,'div',null,'row')
  button(header,'Back to bag',onBack,'secondary')
  const recheck=button(header,'Recheck on chain',()=>load(),'secondary')
  const status=node(host,'p',null,'muted')
  status.setAttribute('role','status')
  const body=node(host,'div',null,'stack')
  let minimum=0,busy=false
  async function load(){
    if(!valid()||busy)return
    busy=recheck.disabled=true
    body.replaceChildren()
    status.textContent='Reading sale details on Base Sepolia…'
    try{
      const s=await readSale(session,kind,id,minimum)
      if(!valid())return
      minimum=s.block
      status.textContent='Base Sepolia · Block '+s.block+' · '+when(s.timestamp)
      const card=node(body,'article')
      node(card,'h3',s.title)
      node(card,'strong',s.active?'Locked until '+when(s.until):s.until?'Lock expired · '+when(s.until):'Unlocked',s.active?'':'warn')
      const link=node(card,'a','Open buyer preview ↗','text')
      link.href=s.preview
      link.target='_blank'
      link.rel='noopener noreferrer'
      node(card,'strong','Transfers with this NFT · '+s.lines.length+(kind==='house'?' placed':' worn'))
      if(s.lines.length){
        const list=node(card,'ul')
        for(const line of s.lines)node(list,'li',line)
      }
      if(s.appearance)node(card,'p','Appearance · '+s.appearance)
      node(card,'small',kind==='house'?'All placed furniture travels with the house. Stored furniture stays in your wallet.':
        'All worn items travel with the character. Remove an item and save to keep it in your wallet.')
      const proof=node(card,'details')
      node(proof,'summary','Verify addresses and digest')
      for(const [label,value] of [['NFT collection',s.collection],[s.target,s.source],['Sale digest',s.digest]]){
        node(proof,'p',label,'muted')
        node(proof,'code',value)
      }
      if(session.pending())return node(body,'p','A wallet request is pending. Recheck after it finishes.','warn')
      if(!s.lines.length)return node(body,'p',kind==='house'?'Place furniture in your house and save before locking.':
        'Equip an outfit or headwear in the Dressing Room and save before locking.','muted')
      const controls=node(body,'article')
      node(controls,'h3',s.active?'Sale lock':'Optional sale lock')
      node(controls,'p',effect(s))
      node(controls,'p',s.active?'Check expiry before trading. External orders may remain open after expiry.':listing,'warn')
      if(s.active)return
      const row=node(controls,'label','Lock duration','row')
      const duration=node(row,'select')
      for(const [seconds,label] of terms)node(duration,'option',label).value=String(seconds)
      duration.value='86400'
      const expiry=node(controls,'small')
      duration.onchange=()=>{expiry.textContent='Until '+when(s.timestamp+BigInt(duration.value))+' · Network gas only'}
      duration.onchange()
      const review=button(controls,'Review lock',async()=>{
        if(busy||!valid())return
        busy=review.disabled=recheck.disabled=duration.disabled=true
        try{
          if(!session.pending())await send(salePlan(session,s,Number(duration.value),valid))
        }finally{
          // The normal checkout verifies the receipt and refreshes the game.
          // Cancellation, a stale digest or a pending tx only trigger a read.
          busy=false
          if(valid())await load()
        }
      })
    }catch(error){
      if(valid()){
        body.replaceChildren()
        status.textContent=/^(This wallet no longer|The active lock does not)/.test(error.message)?error.message:
          'Sale details unavailable. Recheck on chain to read again without signing.'
      }
    }finally{busy=recheck.disabled=false}
  }
  return load()
}
