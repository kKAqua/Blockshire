import {baseSlot,characterDesign} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {renderFriendAction} from './friends.mjs?v=d04b8ba9a86d74f4'
import {tokenTraits,suffix} from './token-display.mjs?v=d04b8ba9a86d74f4'
import {createFarmPreviews,farmPicture} from './farm-preview.mjs?v=d04b8ba9a86d74f4'
import {individual} from './pet-profile.mjs?v=d04b8ba9a86d74f4'
import {readInterior} from './interior.mjs?v=d04b8ba9a86d74f4'
import {readLook} from './wardrobe-wallet.mjs?v=d04b8ba9a86d74f4'

const breeds=['chicken','cow','sheep','pig','duck','bee','peacock','buffalo','alpaca','yak','reindeer']
const valid=(id,end)=>Number.isInteger(id)&&id>=0&&id<end
function requireView(ok){
  if(!ok)throw Error('This homestead is unavailable. Reopen the profile to refresh.')
}

// An address received in chat is only a lookup key. Resolve every public field
// from the connected game's contracts at one block. No credentials or balances.
export async function readPlazaProfile({c,provider},wallet){
  requireView(typeof wallet==='string'&&/^0x[0-9a-f]{40}$/i.test(wallet))
  wallet=wallet.toLowerCase()
  const header=await provider.getBlock('latest')
  requireView(header?.hash&&Number.isSafeInteger(header.number))
  const blockTag=header.number,at={blockTag}
  const {Homestead:home,Habitat:habitat,Wildlife:w,Workshop:shop}=c
  const [playing,gear]=await Promise.all([home.canPlay(wallet,at),home.equipped(wallet,at)])
  requireView(playing&&gear.hasCharacter&&gear.hasHouse&&gear.hasFarm)
  const characterId=String(gear.character)
  const later=gear.character>=13n
  const [name,identity,design,owner]=await Promise.all([
    c.PaidDraw?.characterName(gear.character,at)??'',
    later||c.Apparel?c.GenesisCharacters.identity(gear.character,at):null,
    later?c.GenesisCharacters.designOf(gear.character,at):null,
    c.Apparel?c.GenesisCharacters.ownerOf(gear.character,at):null
  ])
  requireView(typeof name==='string'&&(!name||/^[A-Za-z0-9]{1,10}$/.test(name)))
  if(later)requireView(identity[0]===design[0]&&identity[0]>=2n&&Number.isSafeInteger(Number(design[1])))
  if(c.Apparel)requireView(owner?.toLowerCase()===wallet&&(later||identity[0]===1n))
  const characterProfile=identity?{generation:Number(identity[0]),race:Number(identity[1]),design:Number(design?.[1]??gear.character)}:null
  const hero=baseSlot(13,characterProfile?.race??gear.character),house=baseSlot(7,gear.house),farm=baseSlot(8,gear.farm)
  requireView(valid(hero,13)&&valid(house,3)&&valid(farm,3))
  const [repaired,party,fields,pens,tick,appearance]=await Promise.all([
    habitat.repaired(wallet,farm+1,at),(habitat.equippedForFarm??habitat.equipped)(wallet,at),
    shop.unlockedPlots(wallet,at),shop.unlockedPens(wallet,at),home.gameTick(at),
    c.Apparel?c.Apparel.look(gear.character,at):null
  ])
  requireView(typeof repaired==='boolean'&&party.length<=5&&valid(Number(fields)-1,9)&&valid(Number(pens),4))
  async function pet({id,generation,design},slot){
    const [info,birth]=await Promise.all([w.pets(id,at),habitat.individual(id,at)])
    const species=Number(info.species)
    requireView(valid(species-1,15))
    return {id,slot,generation:Number(generation),design:Number(design),species,
      born:info.born,serial:birth.serial,traits:individual(birth.appearance,birth.talentValue)}
  }
  async function plot(_,index){
    if(index>=Number(fields))return {locked:true,used:false}
    const [bed,mature]=await home.inspect(wallet,index,at)
    const {duration,progress}=bed.clock
    return {used:duration>0n,crop:Number(bed.crop),mature,watered:bed.watered,
      dead:bed.dead||bed.weatherDead,percent:duration?Number(progress/(duration*100n)):0}
  }
  async function pen(_,slot){
    if(slot>=Number(pens))return {locked:true,count:0}
    const [water,care,spots]=await Promise.all([
      shop.trough(wallet,slot,at),shop.penCare(wallet,slot,at),
      Promise.all([0,1,2].map(async position=>{
        const [breed,occupied]=await w.animalAt(wallet,slot,position,at)
        if(!occupied)return {occupied:false}
        const {dead,hungry,resolved}=await w.animalOutcome(wallet,slot,position,at)
        return {occupied,dead,hungry,resolved,species:breeds[Number(breed)]}
      }))
    ])
    const present=spots.filter(a=>a.occupied)
    return {level:Number(water[0]),capacity:Number(care[2]),animals:spots,
      species:present[0]?.species||'',count:present.length}
  }
  const [[calendar,sky],petDetails,plots,livePens]=await Promise.all([
    home.worldAt(gear.farm,tick,at),Promise.all(Array.from(party,pet)),
    Promise.all(Array.from({length:9},plot)),Promise.all(Array.from({length:3},pen))
  ])
  let decor,houseId,farmId
  if(c.FarmRoster?.houseOf&&home.farmKey){
    farmId=await home.farmKey(wallet,at)
    houseId=await c.FarmRoster.houseOf(wallet,farmId,at)
    const [farmType,houseType]=await Promise.all([c.Farms.designOf(farmId,at),c.Houses.designOf(houseId,at)])
    requireView(farmType===gear.farm&&houseType===gear.house)
    if(c.Furniture?.layout)decor=(await readInterior(c.Furniture,houseId,at)).decor
  }
  requireView((await provider.getBlock(blockTag))?.hash===header.hash)
  return {wallet,hero,house,farm,houseId,farmId,houseType:gear.house,farmType:gear.farm,...(decor?{decor}:{}),characterId,characterProfile,name,pets:petDetails.map(p=>p.species-1),petDetails,
    ...(c.Apparel?{look:{...readLook(appearance),...(characterProfile.race>12?{race:characterProfile.race}:{})}}:{}),
    repaired,blockTag,plots,livePens,season:Number(calendar.season??1),weather:['fair','rain','thunder','snow'][Number(sky)],night:calendar.night}
}

// Pet species in scene data are zero-based, Studio designs start at one,
// and token IDs are unrelated to either. Two pets can share a design.
export function equippedCards(rows,p){
  const cards=[]
  function add(label,collection,id,pet){
    const exact=collection==='Farms'?p.farmType:collection==='Houses'?p.houseType:undefined
    const row=rows.find(r=>r.collection===collection&&String(r.id)===String(exact??id))??
      rows.find(r=>r.collection===collection&&Number(r.id)===id)
    const token=collection==='Houses'?p.houseId:collection==='Farms'?p.farmId:
      collection==='GenesisCharacters'?p.characterId:pet?.id
    const tokenId=token==null?undefined:BigInt(token)
    if(row)cards.push({label,row,pet,tokenId})
  }
  add('Character','GenesisCharacters',p.hero)
  if(cards.length&&(p.characterId!=null||p.name)){
    const card=cards[0]
    card.character={id:p.characterId??p.hero,name:p.name||'',...p.characterProfile}
    card.row={...card.row,name:p.name||characterDesign(p.characterProfile)?.name||(p.characterProfile?.generation>1?'Character':card.row.name)}
  }
  add('House','Houses',p.house)
  add('Farm','Farms',p.farm)
  for(const [i,n] of (p.pets||[]).slice(0,5).entries()){
    if(valid(n,15))add('Pet '+(i+1),'Wildlife',n+1,p.petDetails?.[i])
  }
  return cards
}

function el(host,tag,cls,text){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!=null)node.textContent=text
  host.append(node)
  return node
}
function button(host,cls,label,click){
  const b=el(host,'button',cls,label)
  b.type='button'
  b.onclick=click
  return b
}

// Use the finalized sprite sheets and the Studio's native timing. Zero's
// distance-based walk advances by one cycle in the same time as a normal walk.
async function actorFrames(design,id){
  const {cell:[width,height],clips,sheet}=design.cast[id]
  const img=new Image()
  img.src=design.art[sheet]
  await img.decode()
  return {width,height,draw(ctx,face,action,ms){
    const clip=clips[face+'-'+action]
    const phase=(clip.distance?ms*clip.length/790:ms)%clip.length
    const [x,y]=clip.stops.find(stop=>phase<stop[2])||clip.stops[0]
    ctx.drawImage(img,x,y,width,height,0,0,width,height)
  }}
}
async function petFrames(id){
  const {study,cadence,decodeMotion,drawPose,cell,flying}=await import('../../toolbox/pet-motion.mjs?v=d04b8ba9a86d74f4')
  const atlas=await decodeMotion(study(id))
  return {width:cell,height:cell,flies:flying(id),draw(ctx,face,action,ms){
    ctx.save()
    if(face==='left'){ctx.translate(cell,0);ctx.scale(-1,1)}
    drawPose(ctx,atlas,['left','right'].includes(face)?'side':face,action,
      Math.floor(ms/cadence(id,action)),0,0,cell)
    ctx.restore()
  }}
}
function artwork(host,{row,pet,picture},design){
  const isHero=row.collection==='GenesisCharacters',isPet=row.collection==='Wildlife'
  const area=el(host,'div','pp-art'),stage=el(area,'div','pp-stage')
  const image=el(stage,'img','pp-picture')
  if(picture)return picture(image)
  image.alt=row.name
  const portrait=isHero?design.cast[Number(row.id)]?.portrait:isPet&&design.art['studio/Wildlife/1/'+row.id+'/front']
  image.src=portrait||row.image
  if(!isHero&&!isPet)return
  const id=Number(row.id)
  const canvas=el(stage,'canvas')
  const tint=design.cast[id]?.color
  if(isHero&&/^#[a-f0-9]{6}$/i.test(tint))stage.style.backgroundColor=tint
  if(pet?.traits){image.style.filter=canvas.style.filter=pet.traits.filter}
  canvas.hidden=true
  canvas.setAttribute('role','img')
  const directions=['Front','Right','Back','Left']
  let frames,index=0,mode=0,frame,started
  const controls=el(area,'div','pp-modes')
  controls.hidden=true
  const modes=['Still','Idle','Walk']
  const buttons=modes.map((name,i)=>button(controls,'',name,()=>{mode=i;refresh()}))
  const spin=el(stage,'div','pp-spin')
  spin.hidden=true
  const turn=step=>{index=(index+step+4)%4;refresh()}
  button(spin,'','‹',()=>turn(-1)).setAttribute('aria-label','Turn left')
  const faceLabel=el(spin,'span')
  faceLabel.setAttribute('aria-live','polite')
  button(spin,'','›',()=>turn(1)).setAttribute('aria-label','Turn right')
  const paint=now=>{
    if(!canvas.isConnected||canvas.hidden)return
    const ctx=canvas.getContext('2d')
    ctx.imageSmoothingEnabled=false
    ctx.clearRect(0,0,frames.width,frames.height)
    frames.draw(ctx,directions[index].toLowerCase(),mode===2?'walk':'idle',mode?now-started:0)
    if(mode)frame=requestAnimationFrame(paint)
  }
  function refresh(){
    cancelAnimationFrame(frame)
    const still=!mode&&!index
    canvas.hidden=still
    image.hidden=!still
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)))
    faceLabel.textContent=directions[index]
    canvas.setAttribute('aria-label',[row.name,directions[index],modes[mode]].join(' · '))
    started=performance.now()
    paint(started)
  }
  ;(isHero?actorFrames(design,id):petFrames(id)).then(result=>{
    if(!canvas.isConnected)return
    frames=result
    if(frames.flies)buttons[2].textContent=modes[2]='Fly'
    canvas.width=frames.width
    canvas.height=frames.height
    controls.hidden=spin.hidden=false
    refresh()
  }).catch(()=>{if(stage.isConnected)el(area,'small','','Motion preview unavailable.')})
}

function details(host,{row,label,pet,character,tokenId},ctx){
  const info=el(host,'div','pp-info')
  const generation=pet?.generation??character?.generation
  const category=row.collection==='Wildlife'?'Pet':label
  el(info,'span','pp-edition',(generation>1?'Generation '+generation:'Genesis')+' · '+category+suffix(tokenId))
  el(info,'h3','',row.name)
  const dl=el(info,'dl','pp-attributes')
  dl.tabIndex=0
  dl.setAttribute('aria-label',row.name+' attributes')
  const status=el(info,'small','','Loading attributes…')
  status.setAttribute('role','status')
  const unique=[]
  if(character){
    unique.push(['Character Name',row.name],['Name Status',character.name?'Named':'Unnamed'],['Renamed',character.name?'Yes':'No'],['Free Renames Remaining',character.name?'0':'1'])
  }
  if(pet?.traits){
    const t=pet.traits
    unique.push(['Serial number','#'+pet.serial],['Gender',t.gender],['Personality',t.personality],
      ['Size',t.size],['Color',t.color],['Mutation',t.shimmer?'Shimmer':'None'],
      ['Potential',t.potential],['Talent value',(t.talentValue/1000).toFixed(3)])
    if(pet.effects)unique.push(['Effects',pet.effects])
  }
  function list(traits){
    dl.replaceChildren()
    const attributes=new Map(unique)
    for(const [k,v] of traits)if(!attributes.has(k))attributes.set(k,v)
    for(const [k,v] of tokenTraits(tokenId,attributes)){
      el(dl,'dt','',k)
      const dd=el(dl,'dd')
      if(/^#[a-f0-9]{6}$/i.test(v))el(dd,'i').style.backgroundColor=v
      el(dd,'span','',v)
    }
  }
  list(row.visualTraits||[])
  let failed=false
  import('./album.mjs?v=d04b8ba9a86d74f4').then(({albumCard,albumTraits})=>
    albumTraits({...albumCard(row),character,pet,tokenId},()=>{failed=true},ctx)).then(traits=>{
      if(!dl.isConnected)return
      list(traits)
      status.textContent=failed?'Some attributes are unavailable.':''
    }).catch(()=>{status.textContent='Some attributes are unavailable.'})
}

export function showProfile({host,design,profile,own,visit,back,ctx,characterSettings}){
  const cards=equippedCards(design.rows,profile)
  const farm=cards.find(card=>card.label==='Farm')
  if(farm)farm.picture=farmPicture(createFarmPreviews(design.art),{
    ...profile,season:Number(profile.season??ctx?.season??ctx?.state?.live?.calendar?.season??ctx?.state?.calendar?.season??1)
  })
  const avatar=cards[0]
  host.replaceChildren()
  if(avatar?.label!=='Character')return el(host,'p','warn','This character is unavailable.')
  const root=el(host,'div','plaza-profile')
  const bar=el(root,'div','pp-bar')
  const wallet=profile.wallet
  const subtitle=wallet?wallet.slice(0,6)+'…'+wallet.slice(-4):profile.name
  const identity=el(bar,'span','pp-who',(own?'You':wallet?'Shared address':'Visitor')+(subtitle?' · '+subtitle:''))
  if(wallet&&!own)identity.title='Loadout for the shared address. The visitor’s identity is unverified.'
  const home=button(bar,'pp-back','‹  '+avatar.row.name,()=>select(0))
  if(own&&characterSettings&&!profile.name)button(bar,'pp-visit','Rename',characterSettings)
  if(!own&&ctx?.account)renderFriendAction(bar,ctx,profile)
  if(!own&&visit)button(bar,'pp-visit','Visit farm',visit)
  const viewer=el(root,'div','pp-view')
  el(root,'h4','','Equipped')
  const rack=el(root,'div','pp-rack')
  const tiles=cards.map(({label,row,pet,picture,tokenId},i)=>{
    const entry=button(rack,'pp-slot','',()=>select(i))
    const img=el(entry,'img')
    img.alt=''
    if(picture)picture(img)
    else img.src=row.image
    if(pet?.traits)img.style.filter=pet.traits.filter
    el(entry,'span','',label)
    el(entry,'strong','',row.name+suffix(tokenId))
    return entry
  })
  if(cards.length===3)el(rack,'span','pp-empty','No pet equipped')
  function select(i){
    home.hidden=i===0
    identity.hidden=i!==0
    tiles.forEach((t,j)=>t.setAttribute('aria-pressed',String(i===j)))
    viewer.replaceChildren()
    artwork(viewer,cards[i],design)
    details(viewer,cards[i],profile.blockTag&&ctx?.state?
      {...ctx,state:{...ctx.state,blockTag:profile.blockTag}}:ctx)
    back?.(i?()=>select(0):undefined)
    const panel=root.closest('dialog')
    if(panel)panel.scrollTop=0
    ;(i?home:tiles[0]).focus({preventScroll:true})
  }
  select(0)
}
