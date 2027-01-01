// A version 005 property ID identifies the minted copy. Design and climate
// come from verified catalog/roster data, never arithmetic on that ID.
import {equipOp} from './draw/pools.mjs?v=d04b8ba9a86d74f4'
import {planCamp} from './ranch.mjs?v=d04b8ba9a86d74f4'

const serial=token=>Number.isSafeInteger(token)&&token>=0
const option=(id,label)=>({id,label})
const farmType=(r,key)=>r?.owned?.find(o=>o.tokens?.includes(key))?.id
const farmName=(r,key)=>(r?.types?.find(t=>t.id===farmType(r,key))?.name||'Farm')+' #'+key
const houseName=h=>h.name+' #'+h.id
function ownedProperty(ctx,pool,id,design){
  if(!serial(id)||!serial(design))return false
  if(ctx.practice)return true
  const entry=ctx.state?.journey?.draws?.find(e=>e.pool===pool)
  return entry?.tokens?.includes(BigInt(id))&&entry.held?.includes(BigInt(design))&&entry.designs?.[id]===BigInt(design)
}

// The wallet catalog produces one card per token, even for repeated designs.
// The Editor has one card per template, with local practice copies as options.
export function collectionCopies(card,ctx){
  const {state,practice,practiceRoster}=ctx
  const roster=practice?practiceRoster:state?.farmRoster
  const entry=state?.journey?.draws?.find(e=>e.pool===card.kind)
  if(practice?!roster:!state?.active||!ctx.c)return []
  const exact=id=>card.tokenId==null||BigInt(id)===card.tokenId
  if(card.kind===0){
    if(practice)return ctx.practiceCharacter?[card.id]:[]
    return entry?.held?.includes(card.id)&&exact(card.id)&&ctx.perform?[card.id]:[]
  }
  if(card.collection==='Wildlife'&&!practice&&state.playing&&state.ranch?.camp&&ctx.send){
    return state.ranch.pets.filter(p=>exact(p.id)&&(card.pet?
      p.id===card.pet.id&&p.generation===card.pet.generation&&p.design===card.pet.design:
      Number(p.generation)===1&&String(p.design)===String(card.id))).map(p=>p.id)
  }
  if(!roster?.bindings||!roster.houses||![1,2].includes(card.kind))return []
  const tokens=card.kind===1?roster.houses.filter(h=>h.design===Number(card.id)).map(h=>h.id):
    roster.owned.find(o=>o.id===Number(card.id))?.tokens??[]
  return tokens.filter(t=>ownedProperty(ctx,card.kind,t,Number(card.id))&&exact(t))
}

// Describe one admissible action at a time. Changing the selection, opening
// the card or reading refreshed ownership never submits anything.
export function equipmentChoice(card,ctx,token,choices={}){
  const {state,practice,practiceRoster}=ctx
  const r=practice?practiceRoster:state?.farmRoster
  if(!collectionCopies(card,ctx).includes(token))return {}
  const equip=(run,label='Equip now')=>({run,label})
  if(card.kind===0){
    if(practice)return practiceRoster.character===Number(token)?{status:'Equipped'}:equip(()=>ctx.practiceCharacter(token))
    const entry=state.journey.draws.find(e=>e.pool===0)
    if(entry.equipped===token)return {status:'Equipped'}
    const op=equipOp(entry,token)
    return op?equip(()=>ctx.perform(op)):{}
  }
  if(card.collection==='Wildlife'){
    const {pets,camp}=state.ranch,pet=pets.find(p=>p.id===token)
    if(pet.active)return {status:'Equipped'+(pet.farmKey==null?'':' · '+farmName(r,pet.farmKey))}
    if(pets.filter(p=>p.active).length>=camp.slots)return {status:'Pet slots full · Manage in Camp'}
    return equip(async()=>ctx.send(await planCamp(ctx,{pet})))
  }
  const {equipped,bindings,active}=r
  const availableFarm=key=>ownedProperty(ctx,2,key,farmType(r,key))
  const availableHouse=id=>ownedProperty(ctx,1,id,r.houses.find(h=>h.id===id)?.design)
  const bound=key=>bindings.find(b=>b.key===key)?.house
  const visit=key=>key!==active&&availableFarm(key)&&availableHouse(bound(key))&&state.playing!==false&&r.character!=null&&ctx.visitFarm?
    equip(()=>ctx.visitFarm(key,'farm'),ctx.selectFarmLabel||'Visit farm'):{}
  // Do not default a house swap or an outgoing farm, even with one option.
  function select(key,prompt,options,then){
    const pick=options.find(o=>o.id===choices[key])
    return {fields:[{key,prompt,options}],...(pick?then(pick.id):{})}
  }
  if(card.kind===1){
    const current=bindings.find(b=>b.house===token)
    if(current)return {status:'Equipped · '+farmName(r,current.key),...visit(current.key)}
    if(!equipped.length)return {status:'Equip a farm first'}
    return select('farm','Choose a farm',equipped.filter(availableFarm).map(key=>option(key,
      farmName(r,key)+(bound(key)==null?'':' · replace house #'+bound(key)))),
      key=>equip(()=>ctx.houseFarm(key,token)))
  }
  if(equipped.includes(token)&&bound(token)!=null)
    return {status:(token===active?'Selected':'Equipped')+' · House #'+bound(token),...visit(token)}
  const free=r.houses.filter(h=>!bindings.some(b=>b.house===h.id)&&ownedProperty(ctx,1,h.id,h.design))
  const homes=free.map(h=>option(h.id,houseName(h)))
  if(equipped.includes(token)){
    if(!free.length)return {status:'Needs a house · No free houses'}
    return select('home','Choose a house',homes,id=>equip(()=>ctx.houseFarm(token,id),'Assign house'))
  }
  const same=equipped.filter(k=>farmType(r,k)===farmType(r,token))
  const space=equipped.length<r.limit&&same.length<r.perType
  if(space&&homes.length){
    return select('home','Choose a house',[...homes,option('none','Equip without a house')],
      id=>equip(()=>ctx.equipFarm(token,id==='none'?undefined:id)))
  }
  const outgoing=equipped.filter(k=>availableFarm(k)&&equipped.length<=r.limit&&
    same.length-Number(same.includes(k))<r.perType&&(homes.length||bound(k)!=null)&&!ctx.lockedReason?.(k))
  if(!outgoing.length)return space?{status:'No free houses',...equip(()=>ctx.equipFarm(token),'Equip without house')}:
    {status:'No eligible farm to replace · Check Wardrobe'}
  const options=outgoing.map(k=>option(k,'Replace '+farmName(r,k)))
  if(space)options.unshift(option('none','Equip without a house'))
  const result=select('outgoing',space?'Choose how to equip':'Choose a farm to replace',options,key=>{
    if(key==='none')return equip(()=>ctx.equipFarm(token))
    const prior=bound(key)
    const next=select('home','Choose a house',!availableHouse(prior)?homes:[option(prior,'Keep house #'+prior),...homes],
      id=>equip(()=>ctx.replaceFarm(token,id,key),'Review replacement'))
    return {more:next.fields,run:next.run,label:next.label}
  })
  if(result.more)result.fields.push(...result.more)
  return result
}
