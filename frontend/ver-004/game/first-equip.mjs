// Only the verified wallet snapshot identifies an award. In particular, the
// low 32 bits of a property identify its design, not an owned ERC-721 copy.
const founder=id=>typeof id==='bigint'&&id>=0n&&id<13n
const property=id=>typeof id==='bigint'&&id>=0n&&id<=BigInt(Number.MAX_SAFE_INTEGER)&&(id&0xffffffffn)<3n
const fromDraw=e=>e.state===4&&!e.transferred&&e.request>0n&&e.held.includes(e.tokenId)
const ownsCopy=e=>fromDraw(e)&&property(e.mintedToken)&&(e.mintedToken&0xffffffffn)===e.tokenId&&
  e.tokens?.includes(e.mintedToken)
const claimOrder=[0,2,1] // Character, farm, then house on the new farm.

function pair(farm,house,roster){
  if(!roster||house.equipped!=null||house.equippedToken!=null||!ownsCopy(house)||!ownsCopy(farm))return
  const f=farm.mintedToken,h=house.mintedToken
  if(roster.bindings.some(b=>b.house===Number(h)))return
  if(farm.equipped==null&&farm.equippedToken==null&&roster.active===undefined&&
    !roster.equipped.length&&!roster.bindings.length)
    return {target:'FarmRoster',method:'addWithHouse',args:[f,h]}
  // An earlier automatic equip may already have filled the farm slot.
  // Never reassign another farm's house or replace occupied equipment.
  if(farm.equippedToken===f&&farm.equipped===farm.tokenId&&roster.active===Number(f)&&
    roster.equipped.includes(Number(f))&&roster.bindings.some(b=>b.key===Number(f)&&b.house===null))
    return {target:'FarmRoster',method:'changeHouse',args:[f,h]}
}

export function firstEquip(state){
  const j=state?.journey,draws=j?.draws
  if(!state?.active||!Array.isArray(draws)||draws.length!==3||
    !draws.every((e,i)=>e?.pool===i&&Array.isArray(e.held)&&e.state!==2))return null
  const [character,house,farm]=draws
  const id=character.tokenId,steps=[]
  const own=founder(id)&&fromDraw(character)&&(character.equipped==null||character.equipped===id)
  const look=own&&j.wardrobe?.characters?.find(c=>c.id===id)
  // Delegated wallets skip the ERC-1155 issue hook. claim() both mints and
  // binds the native outfit. Zero has no starter garment; never call save().
  const outfit=look?.issued===false&&Number.isInteger(look.hero)&&look.hero>=0&&look.hero<13&&look.hero!==10
  if(outfit)steps.push({target:'Apparel',method:'claim',args:[id]})

  // A reserved property only has a design ID. Mint first and re-read the
  // assigned serial before proposing any explicit equipment change.
  const claims=claimOrder.filter(i=>draws[i].state===3&&draws[i].request>0n&&
    (i===0?founder(draws[i].tokenId):property(draws[i].tokenId)&&draws[i].tokenId<3n))
  if(claims.length){
    for(const pool of claims)steps.push({target:'Genesis',method:'claim',args:[pool]})
  }else{
    if(own&&character.equipped==null)
      steps.push({target:'Homestead',method:'equip',args:[0,id]})
    const edit=pair(farm,house,state.farmRoster)
    if(edit)steps.push(edit)
  }
  if(!steps.length)return null
  const onlyClothes=outfit&&steps.length===1
  const title=claims.length?'Claim packs':onlyClothes?'Equip original outfit':'Equip all'
  const details=[]
  if(claims.length)details.push('Collect reserved cards. Bundled draws try to fill empty slots automatically.')
  if(outfit)details.push('Claim and wear the original outfit for character #'+id+'. This cancels any open listing for that character.')
  if(steps.some(s=>s.method==='equip'))details.push('Equip character #'+id+'. First equip cancels open listings for this character.')
  if(!claims.length&&!onlyClothes)details.push('Only empty slots will be filled. The NFTs stay in your wallet.')
  return {title,summary:details.join(' '),steps}
}

// Narrow exception to the single-action shop and roster rules. Each step is
// also checked by playerAction and against the current wallet before sending.
export function isFirstEquipBatch(steps){
  if(!Array.isArray(steps)||steps.length<2||steps.length>3||
    !steps.every(s=>s&&Array.isArray(s.args)&&s.farmKey===undefined))return false
  let i=0,wearer
  if(steps[0].target==='Apparel'){
    const {method,args}=steps[i++]
    if(method!=='claim'||args.length!==1||!founder(args[0]))return false
    wearer=args[0]
  }
  if(steps[i].target==='Genesis'){
    let prior=wearer===undefined?-1:0
    for(const {target,method,args} of steps.slice(i)){
      const index=claimOrder.indexOf(args[0])
      if(target!=='Genesis'||method!=='claim'||args.length!==1||index<=prior)return false
      prior=index
    }
    return true
  }
  if(steps[i].target==='Homestead'){
    const {method,args}=steps[i++]
    if(method!=='equip'||args.length!==2||args[0]!==0||!founder(args[1])||
      (wearer!==undefined&&wearer!==args[1]))return false
  }
  if(i===steps.length)return true
  const {target,method,args}=steps[i]
  return i===steps.length-1&&target==='FarmRoster'&&['addWithHouse','changeHouse'].includes(method)&&
    args.length===2&&property(args[0])&&property(args[1])
}

// All grants come from the same verified account snapshot. A consumed or
// traded tool cannot be claimed again, even if the bag is currently empty.
export function starterKit(state){
  const draws=state?.journey?.draws
  if(!state?.active || !Array.isArray(draws) || draws.length!==3 ||
      !draws.every((e,i)=>e?.pool===i&&Array.isArray(e.held)&&e.state>=3))return null
  const estate=newEstate(state),base=estate??firstEquip(state)
  if(draws.some(e=>e.state===3))return base
  const steps=base?.steps.slice()??[],house=draws[1]
  const furniture=ownsCopy(house)&&(estate||house.equippedToken==null||house.equippedToken===house.mintedToken)&&
    state.journey.unclaimedFurniture?.some(key=>BigInt(key)===house.mintedToken)
  if(furniture)steps.push({target:'Furniture',method:'claim',args:[house.mintedToken]})
  const shop=state.npcs?.find(n=>n.id===2n&&n.enabled&&(Number(n.actions)&1))
  const tools=[]
  if(shop&&state.mint===false){
    for(let id=7002;id<=7006;id++){
      if(!(Number(shop.categories)&(1<<(11+id-7002))))continue
      if(state.tools?.find(t=>t.id===id)?.claimed!==false)continue
      tools.push(id)
      steps.push({target:'Workshop',method:'claimToolAt',args:[shop.id,id]})
    }
  }
  if(!steps.length)return null
  const parts=[]
  if(steps.some(s=>s.target==='Apparel'))parts.push('Original outfit')
  if(steps.some(s=>s.target==='Homestead'))parts.push('Character')
  if(steps.some(s=>s.target==='FarmRoster'))parts.push('Farm + house')
  if(furniture)parts.push('Bed + wardrobe')
  if(tools.length)parts.push(tools.length+(tools.length===1?' tool':' tools'))
  const summary=[base?.summary,furniture?'Place the original bed and wardrobe in house #'+house.mintedToken+'. This cancels open listings for this house.':'',
    tools.length?'Free tools go into your bag.':'','No USDC or SEED payment. Network fees apply.'].filter(Boolean).join(' ')
  return {title:estate?'Equip new set':'Equip all',summary,steps,items:parts.join(' · '),farm:estate?.farm,replace:estate?.replace}
}

// Only additive, free starter calls. No purchases, approvals, transfers,
// replacements, arbitrary vendors, duplicates, or explicit farm overrides.
export function isStarterBatch(steps){
  if(!Array.isArray(steps)||steps.length<2||steps.length>9||
     !steps.every(s=>s&&s.farmKey===undefined&&Array.isArray(s.args)))return false
  // A full or duplicate farm type requires an explicit replacement review.
  const replacement=steps.find(s=>s.target==='FarmRoster'&&s.method==='replaceWithHouse')
  if(replacement){
    if(replacement.args.length!==3||!property(replacement.args[0])||
       replacement.args[0]===replacement.args[1]||steps.filter(s=>s.target==='FarmRoster').length!==1)return false
    return isStarterBatch(steps.map(s=>s===replacement?{...s,method:'addWithHouse',args:s.args.slice(1)}:s))
  }
  const split=steps.findIndex(s=>s.target==='Furniture'||s.target==='Workshop')
  if(split===-1)return isFirstEquipBatch(steps)
  const before=steps.slice(0,split)
  if(before.some(s=>s.target==='Genesis'))return false
  if(before.length===1){
    const {target,method,args}=before[0]
    if(!(target==='Apparel'&&method==='claim'&&args.length===1&&founder(args[0])||
         target==='Homestead'&&method==='equip'&&args.length===2&&args[0]===0&&founder(args[1])||
         target==='FarmRoster'&&['addWithHouse','changeHouse'].includes(method)&&args.length===2&&args.every(property)))return false
  }else if(before.length>1&&!isFirstEquipBatch(before))return false
  let i=split
  if(steps[i].target==='Furniture'){
    const {method,args}=steps[i++]
    const edit=before.find(s=>s.target==='FarmRoster')
    if(method!=='claim'||args.length!==1||!property(args[0])||edit&&edit.args[1]!==args[0])return false
  }
  let last=7001
  for(const {target,method,args} of steps.slice(i)){
    if(target!=='Workshop'||method!=='claimToolAt'||args.length!==2||args[0]!==2n||
        !Number.isInteger(args[1])||args[1]<=last||args[1]>7006)return false
    last=args[1]
  }
  return true
}

export function sameKit(state,reviewed,redraw=false){
  const steps=(redraw?redrawKit(state):starterKit(state))?.steps
  return !!steps&&steps.length===reviewed.length&&steps.every(({target,method,args},i)=>{
    const s=reviewed[i]
    return s.target===target&&s.method===method&&s.farmKey===undefined&&s.args.length===args.length&&
      args.every((v,j)=>v===s.args[j])
  })
}

// The owner has to reserve the founder first. The two property rights
// are available inside the same transaction, not at the preceding block.
export function redrawKit(state){
  const j=state?.journey,stock=j?.adminStock,draws=j?.draws
  if(!state?.active||state.mint!==false||!j?.adminSupply||stock?.length!==3||
     !stock.every(v=>typeof v==='bigint'&&v>0n)||draws?.length!==3||
     !draws.every((e,i)=>e.pool===i&&e.state===4&&e.request>0n))return null
  // Only Genesis can reserve the founder rights, issue grants and switch
  // to the resulting serials. The client never appends guessed token IDs.
  const steps=[{target:'Genesis',method:'requestAdminBundle',args:[]}]
  const notice='Uses 1 shared slot per pool. Auto-equips on delivery. At a farm limit, a farm may be removed from the roster. Its house and pets detach, animals return to your bag and unfinished production ends.'
  return {title:'Draw all 3 again',summary:'Character + house + farm. '+notice,steps,notice,
    requests:draws.map(e=>e.request),stock:stock.slice()}
}

export async function verifyRedraw(c,account,provider,plan){
  const at={blockTag:Number(await provider.send('eth_blockNumber',[]))}
  const [owner,active,paused,...pools]=await Promise.all([
    c.Genesis.owner(at),c.Genesis.active(account,at),c.RoundPolicy.paused(2,at),
    ...[0,1,2].map(i=>Promise.all([c.Genesis.requestOf(account,i,at),c.Genesis.status(account,i,at),c.PaidDraw.starterLeft(i,at)]))])
  if(owner!==account||!active||paused||pools.some(([request,status,left],i)=>
     status!==4n||request!==plan.requests[i]||!left||left!==plan.stock[i]))
    throw Error('Draw eligibility or supply changed. Refresh before requesting new packs.')
}

export function repeatTrio(draws){
  return draws?.length===3&&draws.every((e,i)=>e.pool===i&&e.bundled===false&&
    e.request>0n&&e.request===draws[0].request+BigInt(i))
}

// Only offer a switch for a complete owner redraw, never for an individual
// pool, an unrelated property with the same design, or a transferred copy.
function newEstate(state){
  const {draws,adminSupply,wardrobe}=state.journey,r=state.farmRoster
  if(!adminSupply||!repeatTrio(draws)||!r)return
  const [c,h,f]=draws,id=c.tokenId
  if(!fromDraw(c)||!founder(id)||!ownsCopy(h)||!ownsCopy(f))return
  const home=Number(h.mintedToken),farm=Number(f.mintedToken)
  if(r.equipped.includes(farm)||r.bindings.some(b=>b.house===home))return
  const same=r.equipped.filter(key=>key%2**32===farm%2**32)
  const full=r.equipped.length>=r.limit,duplicate=same.length>=r.perType
  const old=duplicate?(same.includes(r.active)?r.active:same[0]):full?r.active:undefined
  const steps=[],look=wardrobe?.characters?.find(v=>v.id===id)
  if(look?.issued===false&&look.hero!==10)steps.push({target:'Apparel',method:'claim',args:[id]})
  if(c.equipped!==id)steps.push({target:'Homestead',method:'equip',args:[0,id]})
  const pair=[f.mintedToken,h.mintedToken]
  steps.push(old==null?{target:'FarmRoster',method:'addWithHouse',args:pair}:
    {target:'FarmRoster',method:'replaceWithHouse',args:[BigInt(old),...pair]})
  const warning=old==null?'Existing farms stay equipped.':
    'Replace farm #'+old+'. Its house and pets detach. Animals return to your bag and keep aging. Unfinished production ends. Unused feed returns. Crops keep growing at base speed.'
  return {steps,farm,replace:old!=null,summary:'Switch to character #'+id+', farm #'+farm+' and house #'+home+
    '. '+warning+' All NFTs stay in your wallet. First equip cancels any open character listing.'}
}

// Check the delivered serials on initial entry only. Returning players may
// have changed clothes, rearranged rooms or sold their tools since then.
export function starterDelivered(state){
  const {journey:j,tools}=state
  if(!state.active||!state.playing||j?.draws?.length!==3||
      !j.draws.every((e,i)=>e.pool===i&&e.bundled&&fromDraw(e)))return false
  const [actor,home,farm]=j.draws
  if(actor.equipped!==actor.tokenId||!ownsCopy(home)||!ownsCopy(farm)||
      home.equippedToken!==home.mintedToken||farm.equippedToken!==farm.mintedToken)return false
  const look=j.wardrobe?.characters.find(x=>x.id===actor.equipped)
  const held=id=>j.wardrobe.inventory?.[id]>0n
  if(!look?.issued||(!look.outfit&&look.hero!==10)||
    (look.outfit&&(!look.bindOutfit||!held(look.outfit)))||
    (look.headwear&&(!look.bindHeadwear||!held(100+look.headwear))))return false
  const room=j.interior
  if(!room?.issued||room.token!==home.equippedToken||!j.hasWardrobe)return false
  const bound=room.decor.filter(word=>word>>>31).map(word=>word&255)
  if(!bound.includes(2)||!bound.some(id=>[1,17,33].includes(id)))return false
  return [7002,7003,7004,7005,7006].every(id=>tools?.some(t=>t.id===id&&t.claimed&&t.held>0n))
}
