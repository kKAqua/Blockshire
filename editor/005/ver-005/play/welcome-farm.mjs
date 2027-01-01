// A title picture has no authority. It cannot create a session, select a
// farm, unlock a plot or supply equipment to a running game.
import {baseSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {coat} from './pet-profile.mjs?v=d04b8ba9a86d74f4'

const within=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max

export function activeOutfit(s){
  const id=s.journey.draws?.[0]?.equipped
  if(id==null)return
  return s.journey.wardrobe?.characters?.find(c=>String(c.id)===String(id))
}

export function worldGear(s){
  const [token,house,farm]=s.journey.draws.map(e=>Number(e.equipped))
  const hero=activeOutfit(s)?.hero??baseSlot(13,s.journey.characterProfiles?.[token]?.race??token)
  const region=s.farmRoster?.types.find(t=>t.id===farm)?.region??farm
  const type=baseSlot(7,house)
  return [Number(hero),type<3?type:0,region]
}

export function equippedFarm(s){
  const draws=s?.journey?.draws
  if(!s?.active||!s.playing||draws?.length!==3||!draws.every(e=>e?.equipped!=null))return false
  const [hero,house,region]=worldGear(s)
  return within(hero,12)&&within(house,2)&&within(region,2)
}

// Never use a catalogue outfit to fill an unclaimed or deliberately empty slot.
export function worn(s){
  const item=activeOutfit(s)
  const look={outfit:item?.issued?item.outfit:0,headwear:item?.issued?item.headwear:0}
  for(const key of ['hair','iris','dye'])if(item?.[key]!=null)look[key]=item[key]
  return look
}

// The staged farm, later equipment refreshes and live ticks all use the
// same chain calendar. A local preview must never supply the wallet's season.
export function farmSky({calendar,weather}){
  return {night:calendar.night,dayBlock:Number(calendar.dayBlock),season:Number(calendar.season),
    weather:['fair','rain','thunder','snow'][weather]}
}

export function farmOptions(s,design){
  const [hero,house,region]=worldGear(s)
  return {hero,house,region,decor:s.journey.interior?.decor??[],restAvailable:!!s.vitals,
    sleeping:!!s.vitals?.sleeping&&s.vitals.house===Number(s.journey.draws[1].equippedToken),
    mail:s.mail,...farmSky(s.live||s),
    plots:s.journey.garden.plots,hasSickle:s.items[6]>0n,pens:s.ranch.pens,followers:s.ranch.followers,
    project:design.project,cast:design.cast,art:design.art}
}

function plot(p){
  const locked=!!p?.locked,used=!locked&&!!p?.used
  if(!used)return {locked,used}
  const crop=Number(p.crop),percent=Number(p.percent||0)
  return {locked,used,crop:within(crop,255)?crop:0,
    percent:Number.isFinite(percent)?Math.min(100,Math.max(0,percent)):0,
    mature:!!p.mature,dead:!!p.dead,watered:!!p.watered}
}

// Whitelist small visual fields in both directions. No wallet address, token
// inventory, arbitrary URL, CSS, balance or transaction data belongs here.
function picture(data){
  if(!data)return null
  const {hero,house,region,look,plots,followers}=data
  if(!within(hero,12)||!within(house,2)||!within(region,2)||
      !within(look?.outfit,11)||!within(look.headwear,5)||
      !Array.isArray(plots)||plots.length!==9||!Array.isArray(followers)||followers.length>5)return null
  const safe={outfit:look.outfit,headwear:look.headwear}
  for(const key of ['hair','iris','dye']){
    if(look[key]==null)continue
    if(!within(look[key],key==='dye'?0xffffff:255))return null
    safe[key]=look[key]
  }
  if(plots.some(p=>typeof p?.locked!=='boolean')||
     followers.some(p=>!within(p?.species,255)||!within(p.rgb,0xffffff)))return null
  return {hero,house,region,look:safe,plots:plots.map(plot),
    followers:followers.map(p=>({species:p.species,rgb:p.rgb,shimmer:!!p.shimmer}))}
}

export function createFarmMemory(manifest,storage){
  const key='blockshire:005:welcome:1:'+manifest.chainId+':'+manifest.addresses.Genesis.toLowerCase()
  const local=()=>storage??globalThis.localStorage
  function clear(){try{local().removeItem(key)}catch{}}
  function read(){
    try{
      const raw=local().getItem(key)
      if(!raw)return null
      const data=raw.length<4096&&picture(JSON.parse(raw))
      if(data)return data
    }catch{}
    clear()
    return null
  }
  function save(state){
    if(!equippedFarm(state))return clear()
    const [hero,house,region]=worldGear(state),r=state.ranch
    const plots=Array.from({length:9},(_,i)=>plot(state.journey.garden?.plots?.[i]??{locked:i!==0}))
    const followers=(r?.followers||[]).slice(0,5).map(f=>{
      const traits=r.pets?.find(p=>String(p.id)===String(f.id))?.traits
      return {species:f.species,rgb:traits?.rgb??0,shimmer:!!traits?.shimmer}
    })
    const data=picture({hero,house,region,look:worn(state),plots,followers})
    if(!data)return clear()
    try{local().setItem(key,JSON.stringify(data))}catch{clear()}
  }
  return {clear,read,save}
}

export function rememberedFarm(design,picture,applyLook){
  if(!picture)return
  const {hero,house,region,look,plots}=picture
  const {project,art,cast}=applyLook(design,hero,look)
  const followers=picture.followers.flatMap(({species,rgb,shimmer})=>{
    const image=design.rows.find(row=>row.collection==='Wildlife'&&Number(row.id)===species+1)?.image
    return image?[{species,image,filter:coat(rgb,shimmer),shimmer}]:[]
  })
  return {hero,house,region,project,art,cast,plots,followers,weather:'fair',dayBlock:0}
}
