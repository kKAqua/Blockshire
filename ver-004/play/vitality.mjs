// One balance per wallet. Vitals use hundredths of a point, durations use
// real seconds and the farm clock never advances a paid effect or a rest.
export const vitalityDefaults=Object.freeze([
  100,100,360,60,10000,12500,15000,90,30,10,30,500,2000,5000,0,
  150,60,140,100,100,1200,6000,5,0,8,0,6,2,12,5,25,15,25,15,45,30,45,30,80,60
])
export const foodIds=[4001,4004,4006,6001]
export const foodKeys=['carrot','corn','strawberry','milk']
export const foodNames=['Carrot','Corn','Strawberry','Milk']
export const roomId=house=>['room-0-0','room-1-2','room-2-3'][house%2**32]||'room-0-0'
export const roomName=house=>['Hearth Room','Canopy Suite','Bough Bedroom'][house%2**32]||'Hearth Room'
export const nowSeconds=()=>Math.floor(Date.now()/1000)
const check=(v,reason='Refresh your character status.')=>{if(!v)throw Error(reason)}
export function validVitality(r){
  if(!Array.isArray(r)||r.length!==40||!r.every(x=>Number.isSafeInteger(x)&&x>=0))return false
  const range=(i,j,min,max)=>r.slice(i,j).every(x=>x>=min&&x<=max)
  return range(0,2,10,1000)&&range(2,4,1,86400)&&range(4,7,1000,50000)&&
    r[9]>0&&r[9]<=r[8]&&r[8]<r[7]&&r[7]<=r[0]&&r[10]>0&&r[10]<=r[1]&&
    r[11]<=5000&&range(12,21,0,10000)&&r[14]<=r[13]&&r[21]<=20000&&range(22,40,0,1000)
}
export function newVitals(rules,now=nowSeconds()){
  const r=validVitality(rules)?[...rules]:vitalityDefaults
  return {rules:r,revision:1,fresh:true,stamina:r[0]*100,satiety:r[1]*100,sleeping:false,fullAt:0,house:0,at:now}
}
export function condition(v){
  const {rules:r,stamina:e,satiety:s}=v
  return {
    energy:e<r[9]*100?'Exhausted':e<r[8]*100?'Tired':e>=r[7]*100?'Energized':'Rested',
    hunger:s===0?'Starving':s<r[10]*100?'Hungry':'Fed',
    wear:e>=r[7]*100?r[11]:0,
    extra:e<r[8]*100?r[12]:0,
    blocked:e<r[9]*100,
    rate:v.sleeping?v.speed??sleepRate(r,v.house):s===0?r[14]:s<r[10]*100?r[13]:10000
  }
}
export const sleepRate=(r,key)=>key%2**32<3?r[4+key%2**32]:r[4]
const precision=1e9
export function projected(v,now=nowSeconds()){
  const {rules:r}=v,elapsed=Math.max(0,now-v.at),cap=100*Math.min(r[0],v.ceiling??r[0])
  const rate=v.speed??condition(v).rate,period=v.period??(v.sleeping?r[3]:r[2])
  const numerator=BigInt(elapsed)*BigInt(rate)*BigInt(precision)
  const gain=Number(numerator/BigInt(100*period))
  const before=v.stamina*precision+(v.carry||0)
  const value=Math.min(cap*precision,before+gain)
  const sleeping=v.sleeping&&value<cap*precision
  const fullAt=sleeping?v.at+Math.ceil((cap*precision-before)*100*period/precision/rate):0
  return {...v,stamina:Math.floor(value/precision),carry:value%precision,satiety:Math.min(v.satiety,r[1]*100),
    sleeping,house:sleeping?v.house:0,fullAt,at:Math.max(now,v.at)}
}
function resume(v){
  const r=v.rules
  Object.assign(v,{sleeping:false,house:0,fullAt:0,period:r[2],ceiling:r[0],fresh:false})
  v.speed=condition(v).rate
}
export function wakeUp(v,now=nowSeconds()){
  Object.assign(v,projected(v,now))
  resume(v)
}
export function rest(v,key,now=nowSeconds()){
  const next=projected(v,now),r=v.rules
  check(Number.isSafeInteger(key)&&key>=0&&!next.sleeping,'Choose an equipped house.')
  const missing=r[0]*100-next.stamina
  check(missing>0,'Stamina is full.')
  const speed=sleepRate(r,key)
  Object.assign(v,next,{sleeping:true,house:key,speed,period:r[3],ceiling:r[0],fresh:false,
    fullAt:now+Math.ceil((missing-next.carry/precision)*100*r[3]/speed)})
}
export function refreshVitals(v,rules){
  const r=validVitality(rules)?rules:vitalityDefaults
  if(v.rules.every((x,i)=>x===r[i]))return
  v.rules=[...r]
  v.revision++
  if(v.fresh){v.stamina=r[0]*100;v.satiety=r[1]*100}
}
export const labour={plant:15,water:16,harvest:17,feed:18,trough:19,unlockPlot:20,unlockPen:20}
export function effort(v,action,now=nowSeconds()){
  const i=labour[action]
  if(!i)return null
  const next=projected(v,now),status=condition(next),r=v.rules
  check(i!==20||!status.blocked,'Exhausted. Sleep at home or eat before expanding.')
  const base=r[i]
  const cost=Math.ceil(base*(10000+status.extra)/10000)
  if(cost>next.stamina)next.carry=0
  next.stamina=Math.max(0,next.stamina-cost)
  next.satiety=Math.max(0,next.satiety-Math.ceil(base*r[21]/10000))
  resume(next)
  return next
}
export function discountedWear(v,wear,now=nowSeconds()){
  if(!v)return wear
  return wear-Math.floor(wear*condition(projected(v,now)).wear/10000)
}
export function serving(r,index){
  return {satiety:r[22+2*index],stamina:r[23+2*index]}
}
export function usefulUnits(v,i){
  const {satiety,stamina}=serving(v.rules,i)
  return Math.min(100,Math.max(
    satiety?Math.ceil((100*v.rules[1]-v.satiety)/(100*satiety)):0,
    stamina?Math.ceil((100*v.rules[0]-v.stamina)/(100*stamina)):0))
}
export function replenish(v,i,n=1,now=nowSeconds()){
  const r=v.rules,{satiety,stamina}=serving(r,i)
  wakeUp(v,now)
  v.stamina=Math.min(100*r[0],v.stamina+stamina*n*100)
  v.satiety=Math.min(100*r[1],v.satiety+satiety*n*100)
  if(v.stamina===100*r[0])v.carry=0
  resume(v)
}
export function eatFromBag(s,id,n,now=nowSeconds()){
  const v=s.vitals,i=foodIds.indexOf(id),key=foodKeys[i]
  check(s.character!=null&&s.canPlay!==false,'Equip a character, farm and house.')
  check(i>=0&&Number.isInteger(n)&&n>0&&s[key]>=n,'Check your bag.')
  check(n<=usefulUnits(projected(v,now),i),'Choose only what you need.')
  replenish(v,i,n,now)
  s[key]-=n
}
export const vitalityAbi=[
  'function vitalityRules() view returns(uint32[40],uint64)',
  'function vitals(address) view returns(uint256,uint256,bool,uint256,uint256,uint64)',
  'function sleep(uint256,uint64)','function wake()','function eat(uint256,uint256,uint64)'
]
export async function readVitals(c,account,at){
  if(!c.Village?.vitalityRules)return null
  let config
  try{config=await c.Village.vitalityRules(at)}
  catch(error){
    if(['CALL_EXCEPTION','BAD_DATA'].includes(error.code))return null
    throw error
  }
  const [e,s,sleeping,fullAt,house,revision]=await c.Village.vitals(account,at)
  const rules=Array.from(config[0],Number)
  check(validVitality(rules)&&revision===config[1]&&revision>0n&&typeof sleeping==='boolean')
  check(e>=0n&&s>=0n&&Number(e)<=rules[0]*100&&Number(s)<=rules[1]*100)
  check(!sleeping||Number.isSafeInteger(Number(house))&&Number.isSafeInteger(Number(fullAt))&&fullAt>0n)
  return {rules,stamina:Number(e),satiety:Number(s),sleeping,fullAt:Number(fullAt),
    house:sleeping?Number(house):0,revision}
}
