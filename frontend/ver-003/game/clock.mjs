// Estimates use the live rate at this block. Base height, draw cooldowns
// and other chain deadlines remain independent of game time.
export function validSpeed(value){
  const rate=Number(value)
  if(!Number.isSafeInteger(rate)||rate<1||rate>100)throw Error('Game speed unavailable.')
  return rate
}
export const realSeconds=(ticks,speed=10)=>Math.max(0,Math.ceil(2*Number(ticks)/validSpeed(speed)))
export function dayLength(speed){
  const duration=realSeconds(900,speed)
  return (duration>=60?Math.floor(duration/60)+' min':'')+
    (duration%60?(duration>=60?' ':'')+duration%60+' sec':'')
}
export const rainy=weather=>[1,2].includes(Number(weather))
export const rainNow=state=>rainy((state.live||state).weather)
export async function rainAtFarm(c,state){
  const [,weather]=await c.Homestead.currentWorld(state.journey.draws[2].equipped)
  return rainy(weather)
}
const DAY=900n
const offset=calendar=>calendar.dayIndex*DAY+calendar.dayBlock
export function clockFrame(state,blockTag,calendar,weather){
  const tick=state.tick-offset(state.calendar)+offset(calendar)
  return {tick,blockTag,calendar,weather:Number(weather)}
}
export async function readClock(session,state){
  const blockTag=Number(await session.provider.send('eth_blockNumber',[]))
  const last=state.live||state
  if(!Number.isSafeInteger(blockTag)||blockTag<=last.blockTag)return null
  const farm=state.journey.draws[2].equipped
  const at={blockTag}
  const [[calendar,weather],speed,revision,items]=await Promise.all([
    session.c.Homestead.currentWorld(farm,at),session.c.RoundPolicy.speed(at),
    session.c.FarmBalance.balanceRevision(at),session.c.TalentLogic.itemRevision(at),
  ])
  return {...clockFrame(state,blockTag,calendar,weather),speed:validSpeed(speed),
    changed:validSpeed(speed)!==state.speed||revision!==state.rules.revision||items!==state.gearRules.revision}
}
export function clockLabels({calendar,blockTag}){
  return {
    day:'Day ticks '+calendar.dayBlock+' / '+DAY,
    chain:'Base #'+blockTag.toLocaleString('en-US'),
  }
}
