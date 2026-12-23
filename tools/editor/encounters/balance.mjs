// Current rules and practice state are shared by Dashboard, Editor and Collections.
import {harvests,weights,ingredients,secondary,scoutPlan,draft,rulesFor,phaseText,maskText,cropName} from '../../toolbox/pet-rules.mjs?v=estate4'
export {harvests,weights,ingredients,secondary}
export const slots=3, growthLimit=7500
const baseline=[10,50,200,500,2000], oldWeights=[60,25,10,4,1]
const buyback=[4,6,7,9,8,25,11,5,9,18,42,26,8,20,37,34]
export const bonus=(bs,keys,field)=>keys.flatMap(k=>bs.talent(k).list)
  .reduce((n,t)=>t.name===field?n+Number(t.bps):n,0)
export const withBonus=(bps,extra)=>Math.min(10000,Math.floor(bps*(10000+extra)/10000))
export const growth=(values,cap=growthLimit)=>Math.min(cap,values.reduce((sum,x)=>sum+x,0))
export function encounterPlan(region,input,rate,old=false){
  if(!old)return scoutPlan(region,input,rate)
  const {count,kinds,phase,mature,clear}=input
  const end=[12,12,3,2,clear?1:0]
  let eligible=0
  while(eligible<5&&count>=baseline[eligible]&&kinds>eligible&&
    phase>=0&&phase<end[eligible]&&(eligible<4||mature))eligible++
  const total=oldWeights.slice(0,eligible).reduce((a,b)=>a+b,0)
  return {eligible,odds:oldWeights.map((w,i)=>i<eligible?w*(rate??2000)/10000/total:0)}
}
export function sample(odds,random=Math.random()){
  for(let t=0;t<odds.length;t++){
    if(random<odds[t])return t+1
    random-=odds[t]
  }
  return 0
}
export function profile(bs,id,hero,old=false,party={}){
  if(!Number.isInteger(id)||id<1||id>15)throw RangeError('Unknown species')
  const i=id-1,t=i%5,region=Math.floor(i/5)
  const actor=['GenesisCharacters/1/'+hero,'Farms/1/'+region]
  const record=draft(),rule=rulesFor(id,record)
  const crops=old?[[ingredients[i],[5,10,15,30,50][t]]]:[[rule.crop,rule.units]]
  if(old&&t===4)crops.push([secondary[region],10])
  if(!old&&rule.extraUnits)crops.push([rule.extra,rule.extraUnits])
  const food=crops.map(([n,count])=>{
    const {name,image}=bs.get('Farm/1/'+(4000+n))
    return {name,image,count}
  })
  const ticks=old?[900,600,450,300,150][t]:rule.window
  const rate=withBonus(old?2000:record.rate,bonus(bs,actor,'Encounter')+(party.Encounter||0))
  const chance=old?[8000,5000,3000,1500,500][t]:rule.chance
  const tamingMultiplier=10000+bonus(bs,actor,'Taming')+(party.Taming||0)
  const p=withBonus(chance,tamingMultiplier-10000)/10000
  const parts=old?[baseline[t]+'+ harvests',(t+1)+'+ live types']:
    [rule.harvests+'+ harvests',rule.kinds+'+ live crop types',phaseText(rule.phases)]
  if(!old){
    if(!rule.enabled)parts.unshift('Disabled')
    if(rule.clearPhases)parts.push('clear after rain or thunder adds '+phaseText(rule.clearPhases))
    if(rule.seasons!==15)parts.push(maskText(rule.seasons,'seasons'))
    if(rule.weather!==15)parts.push(maskText(rule.weather,'weather'))
    if(rule.matureCrop!==255)parts.push('mature '+cropName(rule.matureCrop,bs)+' in field')
    parts.push('weight '+rule.weight)
  }
  const cost=crops.reduce((a,[n,count])=>a+count*buyback[n],0)
  const maxFeeds=old?3:rule.maxFeeds
  return {food,ticks,rate,chance,tamingMultiplier,percent:Number((p*100).toFixed(2)),three:1-(1-p)**3,overall:1-(1-p)**maxFeeds,cost,maxFeeds,
    requirement:parts.join(' · '),tier:['Common','Rare','Epic','Legendary','Mythic'][t]}
}
