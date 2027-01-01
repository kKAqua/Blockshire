// One balance per wallet. Vitals use hundredths of a point, durations use
// real seconds and the farm clock never advances a paid effect or a rest.
import {baseSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
export const vitalityDefaults=Object.freeze([
  100,100,90,12,10000,12500,15000,90,30,10,30,500,2000,12500,15000,
  150,60,140,100,100,1200,6000,6,0,8,0,6,2,12,5,7,3,16,8,68,12,34,15,100,20,
  2000,20,1800,3,3,500,60,60
])
export const foodIds=[4001,4004,4006,6001]
export const foodKeys=['carrot','corn','strawberry','milk']
export const foodNames=['Carrot','Corn','Strawberry','Milk']
export const roomId=house=>['room-0-0','room-1-2','room-2-3'][baseSlot(7,house)]||'room-0-0'
export const roomName=house=>['Hearth Room','Canopy Suite','Bough Bedroom'][baseSlot(7,house)]||'Hearth Room'
export const nowSeconds=()=>Math.floor(Date.now()/1000)
const check=(v,reason='Refresh your character status.')=>{if(!v)throw Error(reason)}
export function validVitality(r){
  if(!Array.isArray(r)||r.length!==48||!r.every(x=>Number.isSafeInteger(x)&&x>=0))return false
  const range=(i,j,min,max)=>r.slice(i,j).every(x=>x>=min&&x<=max)
  return range(0,2,10,1000)&&range(2,4,1,86400)&&range(4,7,1000,50000)&&
    r[9]>0&&r[9]<=r[8]&&r[8]<r[7]&&r[7]<=r[0]&&r[10]>0&&r[10]<=r[1]&&
    r[11]<=5000&&r[12]<=10000&&10000<=r[13]&&r[13]<=r[14]&&r[14]<=50000&&
    range(15,21,0,10000)&&r[21]<=20000&&range(22,40,0,1000)&&
    r[40]<=10000&&r[41]<=r[1]&&range(42,43,1,86400)&&range(43,45,1,365)&&
    r[45]<=10000&&r[46]<=r[1]&&range(47,48,1,86400)
}
// In older drafts indices 2, 13 and 14 described recovery. Never import them as drain rates.
export function practiceRules(rules){
  return validVitality(rules)?[...rules]:vitalityDefaults
}
export function newVitals(rules,now=nowSeconds()){
  const r=practiceRules(rules)
  return {rules:r,revision:1,fresh:true,stamina:r[0]*100,satiety:r[1]*100,sleeping:false,fullAt:0,house:0,at:now,
    mealAwake:0,restAwake:0,sleepSeconds:0}
}
export function routine(v){
  const r=v.rules
  const mealLeft=Math.max(0,r[42]*r[43]-(v.mealAwake??0))
  const restLeft=Math.max(0,r[42]*r[44]-(v.restAwake??0))
  return {mealLeft,restLeft,mealDue:mealLeft===0,restDue:restLeft===0}
}
export function condition(v){
  const {rules:r,stamina:e,satiety:s}=v
  const schedule=routine(v),tired=schedule.restDue||e<r[8]*100
  return {
    ...schedule,
    energy:e<r[9]*100?'Exhausted':tired?'Tired':e>=r[7]*100?'Energized':'Rested',
    hunger:s===0?'Starving':(s<r[10]*100||schedule.mealDue)?'Hungry':'Fed',
    wear:!tired&&e>=r[7]*100?r[11]:0,
    extra:tired?r[12]:0,
    blocked:e<r[9]*100,
    rate:v.currentRate??(v.sleeping?sleepRate(r,v.houseDesign):drainRate(v))
  }
}
export const sleepRate=(r,design)=>{
  const slot=Number(design)
  return slot>=0&&slot<3?r[4+slot]:r[4]
}
const precision=1e9
// Preserve fractional sleep loss across wakes and rate changes. One whole
// hundredth is 3,600 seconds times 10,000 basis points of accumulated loss.
const foodUnit=3600*10000
function clockTerms(r,sleeping=false){
  const loss=r[40]*(sleeping?r[45]:10000)
  return {loss,perHour:loss/10000,floor:sleeping?r[46]:r[41],hungry:r[10]*100,hungryBps:r[13],empty:r[14]}
}
export function appetite(v){
  return clockTerms(v.rules,v.sleeping)
}
function drainRate(v){
  const {hungry,hungryBps,empty}=appetite(v)
  return v.satiety===0?empty:(v.satiety<hungry||routine(v).mealDue)?hungryBps:10000
}
function elapsedStatus(v,elapsed){
  const {loss,floor,hungry,hungryBps,empty}=appetite(v)
  const food=v.satiety,stop=floor*100,prior=v.foodCarry??0
  const accrued=prior+loss*elapsed
  const satiety=food<=stop?food:Math.max(stop,food-Math.floor(accrued/foodUnit))
  const foodCarry=food<=stop?prior:satiety===stop?0:accrued%foodUnit
  // The second that crosses a threshold still uses its starting rate. Never
  // iterate over time, even when a character returns after several years.
  const secondsAbove=limit=>food<limit?0:stop>=limit||!loss?elapsed:
    Math.min(elapsed,Math.ceil(((food-limit+1)*foodUnit-prior)/loss))
  const fed=Math.min(secondsAbove(hungry),routine(v).mealLeft),notEmpty=secondsAbove(1)
  const weighted=v.sleeping?elapsed*sleepRate(v.rules,v.houseDesign):
    fed*10000+(notEmpty-fed)*hungryBps+(elapsed-notEmpty)*empty
  return {satiety,foodCarry,weighted}
}
export function satietyAfter(v,elapsed){
  return elapsedStatus(v,elapsed).satiety
}
// Only the time to fill is rounded up. All balances use the contract's fixed-point floor.
function fillSeconds(shortfall,period,speed){
  const divisor=BigInt(precision)*BigInt(speed)
  return Number((BigInt(shortfall)*100n*BigInt(period)+divisor-1n)/divisor)
}
export function projected(v,now=nowSeconds()){
  if(v.fresh)return {...v,at:Math.max(now,v.at)}
  const {rules:r}=v,elapsed=Math.max(0,now-v.at),cap=100*r[0]
  const {satiety,foodCarry,weighted}=elapsedStatus(v,elapsed)
  const period=r[v.sleeping?3:2]
  const delta=BigInt(weighted)*BigInt(precision)/BigInt(100*period)
  const before=v.stamina*precision+(v.carry||0)
  const sleeping=v.sleeping
  const awake=sleeping?0:elapsed
  const sleepSeconds=sleeping?(v.sleepSeconds??0)+elapsed:0
  const mealAwake=(v.mealAwake??0)+awake
  const restAwake=sleepSeconds>=r[47]?0:(v.restAwake??0)+awake
  const value=Math.max(0,Math.min(cap*precision,before+(sleeping?1:-1)*Number(delta)))
  const speed=sleepRate(r,v.houseDesign)
  // A full bed keeps the character asleep. A wake or another action ends protection.
  const fullAt=sleeping&&value<cap*precision?v.at+fillSeconds(cap*precision-before,period,speed):0
  return {...v,mealAwake,restAwake,sleepSeconds,stamina:Math.floor(value/precision),carry:value%precision,satiety:Math.min(satiety,r[1]*100),
    foodCarry:satiety>r[1]*100?0:foodCarry,sleeping,house:sleeping?v.house:0,fullAt,at:Math.max(now,v.at)}
}
function resume(v){
  Object.assign(v,{sleeping:false,house:0,fullAt:0,fresh:false,sleepSeconds:0})
}
export function wakeUp(v,now=nowSeconds()){
  Object.assign(v,projected(v,now))
  resume(v)
}
export function rest(v,key,now=nowSeconds(),design=0){
  const next=projected(v,now),r=v.rules
  check(Number.isSafeInteger(key)&&key>=0&&!next.sleeping,'Choose an equipped house.')
  const missing=r[0]*100-next.stamina
  const speed=sleepRate(r,design)
  Object.assign(v,next,{sleeping:true,house:key,houseDesign:design,fresh:false,
    fullAt:missing>0?next.at+fillSeconds(missing*precision-(next.carry??0),r[3],speed):0})
}
// Only the Editor simulates revisions. Wallet balances and rates come from
// the same chain block, including changes made while the player was away.
export function refreshVitals(v,rules,at=nowSeconds()){
  const r=practiceRules(rules)
  if(v.rules.length===r.length&&v.rules.every((x,i)=>x===r[i]))return
  const changedClock=[0,1,2,3,4,5,6,10,13,14,40,41,42,43,44,45,46,47].some(i=>v.rules[i]!==r[i])
  if(!v.fresh&&changedClock)Object.assign(v,projected(v,at))
  v.rules=r
  v.revision++
  if(v.fresh){v.stamina=r[0]*100;v.satiety=r[1]*100}
  // A zero-second projection applies new caps and the sleep threshold,
  // without waking the player or awarding food for a higher floor.
  else if(changedClock)Object.assign(v,projected(v,v.at))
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
  if(next.satiety<=r[41]*100)next.foodCarry=0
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
  // A meal can be due even at full satiety (e.g. after beer). In that
  // case one serving has a use, without permitting excess portions.
  return Math.min(100,Math.max(
    satiety&&routine(v).mealDue?1:0,
    satiety?Math.ceil((100*v.rules[1]-v.satiety)/(100*satiety)):0,
    stamina?Math.ceil((100*v.rules[0]-v.stamina)/(100*stamina)):0))
}
export function replenish(v,i,n=1,now=nowSeconds()){
  const {satiety,stamina}=serving(v.rules,i)
  restorePoints(v,satiety*n,stamina*n,now)
  // Bag food and tavern dishes use replenish. Beer restores points only.
  if(satiety>0&&n>0)v.mealAwake=0
}
export function restorePoints(v,satiety,stamina,now=nowSeconds()){
  const r=v.rules
  Object.assign(v,projected(v,now))
  v.stamina=Math.min(100*r[0],v.stamina+stamina*100)
  v.satiety=Math.min(100*r[1],v.satiety+satiety*100)
  if(satiety&&v.satiety===100*r[1])v.foodCarry=0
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
  'function staminaVersion() pure returns(uint8)',
  'function vitalityRules() view returns(uint32[48],uint64)',
  'function routineClock(address) view returns(uint64,uint64,uint64)',
  'function satietyClock(address) view returns(bool,uint32,uint32,uint32,uint32)',
  'function vitals(address) view returns(uint256,uint256,bool,uint256,uint256,uint64)',
  'function sleep(uint256,uint64)','function wake()','function eat(uint256,uint256,uint64)'
]
export async function readVitals(c,account,at){
  if(!c.Village)return null
  const mismatch='Ver. 005 requires a matching stamina contract. Check the selected round.'
  check(typeof c.Village.staminaVersion==='function',mismatch)
  let version
  try{version=await c.Village.staminaVersion(at)}
  catch(error){
    if(['CALL_EXCEPTION','BAD_DATA'].includes(error.code))throw Error(mismatch)
    throw error
  }
  check(version===5n&&typeof c.Village.routineClock==='function',mismatch)
  const [config,[e,s,sleeping,fullAt,house,revision],timer,schedule]=await Promise.all([
    c.Village.vitalityRules(at),c.Village.vitals(account,at),c.Village.satietyClock(account,at),
    c.Village.routineClock(account,at)
  ])
  const rules=Array.from(config[0],Number)
  check(validVitality(rules)&&revision===config[1]&&revision>0n&&typeof sleeping==='boolean')
  check(e>=0n&&s>=0n&&Number(e)<=rules[0]*100&&Number(s)<=rules[1]*100)
  check(Number.isSafeInteger(Number(fullAt))&&fullAt>=0n)
  check(sleeping?Number.isSafeInteger(Number(house))&&house>=0n:fullAt===0n&&house===0n)
  const [started,perHour,floor,rate,period]=timer
  check(typeof started==='boolean'&&(!sleeping||started))
  const counters=Array.from(schedule,Number)
  check(counters.length===3&&counters.every(x=>Number.isSafeInteger(x)&&x>=0&&(started||!x)))
  const [mealAwake,restAwake,sleepSeconds]=counters
  check((sleeping||!sleepSeconds)&&(sleepSeconds<rules[47]||!restAwake))
  const clock=clockTerms(rules,sleeping)
  check(perHour===BigInt(rules[40])&&floor===BigInt(rules[41])&&period===BigInt(rules[sleeping?3:2]))
  check(sleeping?rules.slice(4,7).includes(Number(rate)):rate===BigInt(drainRate({rules,satiety:Number(s),mealAwake})))
  return {rules,clock,mealAwake,restAwake,sleepSeconds,fresh:!started,currentRate:Number(rate),period:Number(period),
    stamina:Number(e),satiety:Number(s),sleeping,fullAt:Number(fullAt),
    house:sleeping?Number(house):0,speed:Number(rate),revision}
}
