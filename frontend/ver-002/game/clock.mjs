// Base height and in-game progress are different counters. Ver. 002's
// policy advances by one game tick per two seconds of chain time.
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
