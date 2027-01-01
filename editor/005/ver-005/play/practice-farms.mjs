// Independent append-only mint ledgers survive sale, repurchase and unequip.
import {wakeUp} from './vitality.mjs?v=d04b8ba9a86d74f4'
import {receipt,seedWei,equipCharacter,practiceFields,vacateFarm,advance,animalFee} from './practice.mjs?v=d04b8ba9a86d74f4'

const seedUnit=10n**18n
const names=['Emerald Plains','Sunshore Coast','Frostpeak Highlands']
const homes=['Cabin','Villa','Treehouse']
const valid=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
const check=(ok,message)=>{if(!ok)throw Error(message)}
export const propertyCaps=Object.freeze({1:Object.freeze([24,12,3]),2:Object.freeze([13,13,13])})

export function farmSettings(bridge){
  let record
  try{record=bridge?.read?.('farms')}catch{}
  const types=new Map(names.map((name,id)=>[id,{name,id,region:id}]))
  if(Array.isArray(record?.types))for(const type of record.types){
    if(!valid(type?.id,0,2**32-1)||!valid(type.region,0,2)||typeof type.name!=='string'||!type.name.trim())continue
    types.set(type.id,{...type,region:type.id<3?type.id:type.region})
  }
  const limit=valid(record?.limit,1,8)?record.limit:3
  return {limit,perType:valid(record?.perType,1,limit)?record.perType:1,types:[...types.values()]}
}

export function practiceFarms(s,{region=0,house=0,hero=0,rows=[],bridge,defaults,cap,interiors,query=new URLSearchParams()}={}){
  let settings,active,character=hero
  const known=new Map(),team=new Map(),bindings=new Map()
  const equipped=s.estates=new Map(),stored=s.lands=new Map()
  const inventories={1:new Set(),2:new Set()},neighbor={1:new Set(),2:new Set()}
  const {1:houses,2:owned}=inventories
  const serials={1:new Map(),2:new Map()},designs={1:[],2:[]}
  const typeId=key=>designs[2][key],houseDesign=key=>designs[1][key]
  const first={plots:s.plots,pens:s.pens,rain:s.rain}
  const empty=practiceFields()
  const rainByRegion=[false,false,false]
  const regionOf=key=>known.get(typeId(key))?.region??0
  const current=()=>equipped.get(active)??empty
  const canPlay=()=>character!=null&&bindings.has(active)
  Object.defineProperties(s,{
    plots:{get:()=>current().plots,enumerable:true},
    pens:{get:()=>current().pens,enumerable:true},
    rain:{get:()=>rainByRegion[s.climate],set:value=>{rainByRegion[s.climate]=value},enumerable:true},
    marketRain:{get:()=>rainByRegion[0],set:value=>{rainByRegion[0]=value}},
    effects:{get:()=>current().effects},
    climate:{get:()=>regionOf(active)},
    activeFarm:{get:()=>active},
    canPlay:{get:canPlay}
  })

  // Wheat uses unconditional growth, regional growth, first watering and
  // night effects. A practice pet models one individual at talent value 0.
  function effects(key){
    let bonus=0,water=0,night=0,pets=0,amplifier=0
    const climate=known.get(typeId(key)).region
    function apply(collection,id){
      let list
      try{list=bridge?.talent?.(collection+'/1/'+id)?.list}catch{}
      if(!Array.isArray(list))list=defaults?.(collection,id)??[]
      for(const entry of list){
        const points=entry?.bps
        if(!valid(points,0,65535))continue
        const name=entry.name
        if(name==='Growth'||name===['Plains growth','Coastal growth','Highlands growth'][climate]){
          if(collection==='Wildlife')pets+=points
          else bonus+=points
        }
        if(name==='First watering')water+=points
        if(name==='Pet amplifier')amplifier+=points
        if(name==='Night growth')night+=points
      }
    }
    if(character!=null)apply('GenesisCharacters',character)
    apply('Farms',typeId(key))
    if(bindings.has(key))apply('Houses',houseDesign(bindings.get(key)))
    for(const [species,k] of team)if(k===key)apply('Wildlife',species+1)
    pets=Math.min(pets,cap?.()??7500)
    return {speed:10000+bonus+Math.floor(pets*(10000+amplifier)/10000),night,firstWater:Math.min(10000,1000+Math.floor(water/10))}
  }
  function refresh(){
    // The simulation settles every tick. Updating estimates here must never
    // recompute prior work at a newly equipped rate.
    for(const [key,land] of stored)land.effects=equipped.has(key)?effects(key):undefined
    advance(s,0)
  }
  function sync(nextRows=rows){
    rows=nextRows
    settings=farmSettings(bridge)
    for(const id of known.keys())if(!serials[2].has(id))known.delete(id)
    for(const type of settings.types){
      const row=rows.find(r=>r.collection==='Farms'&&Number(r.id)===type.id)
      known.set(type.id,{...type,name:row?.name||type.name})
    }
    refresh()
  }
  sync()
  function roster(pass=character){
    const groups=new Map()
    for(const token of owned){
      const id=typeId(token)
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push(token)
    }
    return {character:pass,active,equipped:[...equipped.keys()],
      owned:[...groups].map(([id,tokens])=>({id,quantity:tokens.length,tokens:tokens.sort((a,b)=>a-b)})),
      houses:[...houses].sort((a,b)=>a-b).map(id=>({id,quantity:1,design:houseDesign(id),name:houseName(id)})),
      bindings:[...equipped.keys()].map(key=>({key,house:bindings.get(key)??null})),
      limit:settings.limit,perType:settings.perType,types:[...known.values()]}
  }
  function label(key=active){
    if(key==null)return 'No equipped farm'
    const id=typeId(key)
    return known.get(id).name+(serials[2].get(id)>1?' #'+key:'')
  }
  const issued=(category,id)=>serials[category].get(id)||0
  function mint(category,id,minSerial=0){
    const serial=Math.max(issued(category,id),minSerial)
    check(serial<(propertyCaps[category][id]??8),'No supply remains for that design.')
    const token=designs[category].push(id)-1
    serials[category].set(id,serial+1)
    inventories[category].add(token)
    return token
  }
  function grant(id,minSerial){
    check(known.has(id),'Unknown practice farm.')
    return mint(2,id,minSerial)
  }
  const houseName=token=>houseTypeName(houseDesign(token))
  function houseTypeName(id){
    return rows.find(r=>r.collection==='Houses'&&Number(r.id)===id)?.name||homes[id]
  }
  function grantHouse(id,minSerial){
    check(valid(id,0,homes.length-1),'Unknown practice house.')
    const key=mint(1,id,minSerial)
    interiors?.issue(s,key,id)
    return key
  }
  function available(token,except){
    if(!houses.has(token))return false
    for(const [key,home] of bindings)if(home===token&&key!==except)return false
    return true
  }
  function focus(){
    if(!bindings.has(active))active=bindings.keys().next().value??equipped.keys().next().value
    refresh()
  }
  function disconnectHouse(key){
    if(s.vitals.sleeping&&bindings.get(key)===s.vitals.house)wakeUp(s.vitals)
    bindings.delete(key)
  }
  function bind(key,token){
    check(equipped.has(key),'Equip this farm in your bag first.')
    check(available(token,key),'Choose a house that is not already in use.')
    if(bindings.get(key)!==token)disconnectHouse(key)
    bindings.set(key,token)
    focus()
  }
  function equip(token,home,replaceKey){
    const replacing=replaceKey!=null
    check(owned.has(token),'This farm is locked.')
    check(!equipped.has(token),'This farm is already equipped.')
    if(replacing)check(equipped.has(replaceKey),'Select a farm to replace.')
    const count=[...equipped.keys()].filter(k=>k!==replaceKey&&typeId(k)===typeId(token)).length
    check(count<settings.perType,'This farm type has reached its limit.')
    check(equipped.size-Number(replacing)<settings.limit,'Unequip a farm to free a slot.')
    if(home!=null||replacing)check(available(home,replaceKey),'Each farm needs its own available house.')
    // Validate the whole replacement before releasing animals, feed and pets.
    const old=active
    if(replacing)remove(replaceKey)
    if(!stored.has(token)){
      if(!stored.size)rainByRegion[regionOf(token)]=first.rain
      stored.set(token,{key:token,...(stored.size?practiceFields():first),
        get rain(){return rainByRegion[regionOf(token)]}})
    }
    equipped.set(token,stored.get(token))
    if(home!=null)bindings.set(token,home)
    if(old===replaceKey||active===undefined)active=token
    focus()
    return token
  }
  function detach(key){
    check(bindings.has(key),'This farm has no house.')
    disconnectHouse(key)
    focus()
  }
  function remove(key){
    check(equipped.has(key),'Farm is not equipped.')
    vacateFarm(s,stored.get(key))
    disconnectHouse(key)
    for(const [pet,land] of team)if(land===key)team.delete(pet)
    equipped.delete(key)
    focus()
  }
  function select(key){
    check(equipped.has(key),'Equip this farm in your bag first.')
    check(bindings.has(key),'Assign a house to this farm in your bag first.')
    check(character!=null,'Equip a character to play.')
    active=key
  }
  function setCharacter(id){
    check(id===null||valid(id,0,Number.MAX_SAFE_INTEGER),'Choose a character.')
    character=id
    const fresh=equipCharacter(s,id)
    refresh()
    return fresh
  }
  function characterName(id){
    return s.characterNames[id]??''
  }
  function validateName(name){
    check(typeof name==='string'&&/^[a-zA-Z0-9]{1,10}$/.test(name),'Use 1–10 letters A–Z, a–z or digits 0–9.')
  }
  function renameCharacter(id,name){
    check(character!=null&&id===character,'Equip this character before naming it.')
    check(!characterName(id),'Free naming is already used. Visit the plaza noticeboard to rename.')
    validateName(name)
    s.characterNames[id]=name
    return name
  }
  // Read at review and payment. The fee
  // changes for everyone when the administrator publishes new terms.
  function previewRename(){
    if(character==null)return
    let fee
    try{fee=bridge?.read?.('operating','ver-005-dev')?.renameFee}catch{}
    return {id:BigInt(character),name:characterName(character),fee:BigInt(valid(fee,0,10000)?fee:100)*seedUnit,
      balance:seedWei(s.seed)}
  }
  function buyRename(quote,name){
    const current=previewRename()
    check(current&&current.id===quote?.id,'Equip the quoted character before renaming.')
    check(current.name,'Name this character for free in your profile first.')
    check(current.fee>0n,'Paid renaming is disabled.')
    check(quote.fee===current.fee&&quote.name===current.name,'The name or fee changed. Review the new terms.')
    validateName(name)
    check(name!==current.name,'Choose a different name.')
    check(current.balance>=current.fee,'Not enough SEED.')
    const paid=Number(current.fee/seedUnit)
    s.seed-=paid
    receipt(s,paid)
    s.renameReceipts+=paid
    s.characterNames[character]=name
    return true
  }
  function assign(species,key,limit){
    check(valid(species,0,14),'Choose a pet.')
    if(key==null)team.delete(species)
    else{
      check(character!=null&&bindings.has(key),'Equip a character, a farm and a house before assigning pets.')
      check(team.has(species)||team.size<limit,'Release a pet slot first.')
      team.set(species,key)
    }
    refresh()
  }
  const pets=()=>[...team.keys()].filter(species=>team.get(species)===active)
  const inventory=(category,other=false)=>[...(other?neighbor:inventories)[category]]
  function quote(category,token,price,other=false){
    check([1,2].includes(category)&&inventory(category,other).includes(token),'This property moved.')
    const fee=animalFee(price,s.market.p2pBps)
    const land=category===2?stored.get(token):null
    const revision=land?JSON.stringify([land.plots.map(p=>[p.locked,p.used,p.plantedAt,p.boosted,p.lastWater,p.dead,p.mature,p.harvestsLeft,p.units]),
      land.pens.map(p=>[p.locked,p.feeder]),land.repaired]):interiors?.revision(token)??''
    return {category,token,price,other,fee,revision}
  }
  function trade(q){
    check(s.neighbor,'Invite a practice neighbor first.')
    const {category,token,price,other}=q
    const live=quote(category,token,price,other)
    check(live.revision===q.revision&&live.fee===q.fee,'This property changed. Review the offer again.')
    const [buyer,seller]=other?[s,s.neighbor]:[s.neighbor,s]
    check(buyer.seed>=price,'Insufficient SEED for the purchase.')
    if(!other){
      if(category===2&&equipped.has(token))remove(token)
      if(category===1)for(const [key,home] of bindings)if(home===token)detach(key)
    }
    if(category===1)interiors?.transfer(s,token,other)
    buyer.seed-=price
    seller.seed=Math.round((seller.seed+price-live.fee)*100)/100
    receipt(s,live.fee)
    ;(other?neighbor:inventories)[category].delete(token)
    ;(other?inventories:neighbor)[category].add(token)
    return (other?'Bought':'Sold')+' '+(category===2?label(token):houseName(token))+' · '+live.fee+' SEED fee.'
  }

  function ids(name){
    return (query.get(name)||'').split(',').filter(id=>/^\d{1,10}$/.test(id)).map(Number).slice(0,64)
  }
  const requested=ids('farms').filter(id=>known.has(id)),inventoryIds=ids('owned').filter(id=>known.has(id))
  const start=known.has(region)?region:0
  for(const id of inventoryIds.length?inventoryIds:requested.length?requested:[start])
    if(issued(2,id)<(propertyCaps[2][id]??8))grant(id)
  let stock=ids('houses').filter(id=>valid(id,0,homes.length-1))
  if(!stock.length)stock=Array.from({length:Math.min(requested.length||1,8)},(_,i)=>(house+i)%homes.length)
  for(const id of stock)if(issued(1,id)<propertyCaps[1][id])grantHouse(id)
  const availableHouses=[...houses]
  for(const id of requested){
    const token=[...owned].find(k=>typeId(k)===id&&!equipped.has(k))
    if(token==null||equipped.size>=settings.limit)continue
    const count=[...equipped.keys()].filter(k=>typeId(k)===id).length
    if(count<settings.perType)equip(token,availableHouses[equipped.size])
  }
  const firstToken=[...owned].find(k=>typeId(k)===start)
  if(!equipped.size)equip(firstToken??owned.values().next().value,availableHouses[0])
  equipCharacter(s,character)
  if(character!=null){
    if(bindings.has(firstToken))select(firstToken)
  }

  return {roster,label,grant,grantHouse,issued,available,houseName,houseTypeName,houseDesign,farmDesign:typeId,bind,detach,equip,remove,select,assign,pets,sync,
    setCharacter,characterName,renameCharacter,previewRename,buyRename,inventory,quote,trade,
    get active(){return active},
    get character(){return character},
    get playable(){return canPlay()},
    get house(){const token=bindings.get(active);return token==null?undefined:houseDesign(token)},
    get region(){return known.get(typeId(active))?.region??0},
    assigned:species=>team.get(species)}
}
