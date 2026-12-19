// Ver. 003 uses 10× game time. Base height, draw cooldowns and other
// chain deadlines remain independent of these in-game ticks.
export const TICKS_PER_MINUTE=300n
export const realSeconds=ticks=>Math.max(0,Math.ceil(Number(ticks)/5))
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
  const [calendar,weather]=await session.c.Homestead.currentWorld(farm,{blockTag})
  return clockFrame(state,blockTag,calendar,weather)
}
export function clockLabels({calendar,blockTag}){
  return {
    day:'Day ticks '+calendar.dayBlock+' / '+DAY,
    chain:'Base #'+blockTag.toLocaleString('en-US'),
  }
}
