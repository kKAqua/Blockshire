// Preview of the next Ver. 004 rules. All arrays use zero-based regions and tiers.
// Rules are separated from historical RC2 so switching presets never edits a live game.
export const slots=5, growthLimit=7500
export const harvests=[[10,50,150,350,700],[8,40,120,280,560],[6,30,90,210,420]]
export const weights=[54,25,12,6,3]
const baseline=[10,50,200,500,2000], oldWeights=[60,25,10,4,1]
const windows=[900,600,450,375,300], chance=[8000,5000,3000,2000,1000]
const meals=[5,10,15,20,25]
const buyback=[4,6,7,9,8,25,11,5,9,18,42,26,8,20,37,34]
export const ingredients=[0,1,6,15,15,7,8,9,10,10,2,12,13,14,14]
export const secondary=[14,15,10]
export const bonus=(bs,keys,field)=>keys.flatMap(k=>bs.talent(k).list)
  .reduce((n,t)=>t.name===field?n+Number(t.bps):n,0)
export const withBonus=(bps,extra)=>Math.min(10000,Math.floor(bps*(10000+extra)/10000))
export const growth=values=>Math.min(growthLimit,values.reduce((sum,x)=>sum+x,0))
export function encounterPlan(region,{count,kinds,phase,mature,clear},rate=2000,old=false){
  const limits=old?baseline:harvests[region]
  const end=old?[12,12,3,2,clear?1:0]:[12,12,6,4,clear?4:2]
  let eligible=0
  while(eligible<5 && count>=limits[eligible] && kinds>eligible &&
    phase>=0 && phase<end[eligible] && (eligible<4||mature))eligible++
  const pool=(old?oldWeights:weights).map((w,t)=>t<eligible?w:0)
  const total=pool.reduce((x,y)=>x+y,0)
  const odds=pool.map(w=>total?w*rate/10000/total:0)
  return {eligible,odds}
}
export function sample(odds,random=Math.random()){
  for(let t=0;t<odds.length;t++){
    if(random<odds[t])return t+1
    random-=odds[t]
  }
  return 0
}
export function profile(bs,id,hero,old=false){
  if(!Number.isInteger(id)||id<1||id>15)throw RangeError('Unknown species')
  const i=id-1,t=i%5,region=Math.floor(i/5)
  const actor=['GenesisCharacters/1/'+hero,'Farms/1/'+region]
  const crops=[[ingredients[i],(old?[5,10,15,30,50]:meals)[t]]]
  if(t===4)crops.push([secondary[region],old?10:5])
  const food=crops.map(([n,count])=>{
    const {name,image}=bs.get('Farm/1/'+(4000+n))
    return {name,image,count}
  })
  const ticks=(old?[900,600,450,300,150]:windows)[t]
  const rate=withBonus(2000,bonus(bs,actor,'Encounter'))
  const p=withBonus((old?[8000,5000,3000,1500,500]:chance)[t],bonus(bs,actor,'Taming'))/10000
  const parts=[(old?baseline:harvests[region])[t]+'+ harvests',(t+1)+'+ live crop '+(t?'types':'type')]
  if(t>=2)parts.push('06:00–'+(old?['12','10','08']:['18','14','10'])[t-2]+':00')
  if(t===4)parts.push('mature '+food[0].name+' in field',old?'clear today after rain or thunderstorm yesterday':'until 14:00 on clear days after rain or thunder')
  const cost=crops.reduce((a,[n,count])=>a+count*buyback[n],0)
  return {food,ticks,rate,percent:Number((p*100).toFixed(2)),three:1-(1-p)**3,cost,
    requirement:parts.join(' · '),tier:['Common','Rare','Epic','Legendary','Mythic'][t]}
}
