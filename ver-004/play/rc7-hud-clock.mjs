import {clockFrame,validSpeed} from './clock.mjs?v=3dbdbf28b02f0a67'

// Only these two wallet reads are on the HUD's critical path. Pin weather
// and calendar to the same block. Never infer a Base height from elapsed time.
export async function sampleClock(c,s,after){
  const source=c.clockSource??{provider:c.provider,home:c.c.Homestead}
  const blockTag=Number(await source.provider.send('eth_blockNumber',[]))
  if(!Number.isSafeInteger(blockTag)||blockTag<=after||c.state!==s)return null
  const [calendar,weather]=await source.home.currentWorld(s.journey.draws[2].equipped,{blockTag})
  return clockFrame(s,blockTag,calendar,weather)
}

// Balance and item revision checks are still made on the same pinned head.
// Neither these nor the character, mail or scout readers can delay painting it.
export async function auditClock(c,s,head){
  const at={blockTag:head.blockTag},contracts=c.c
  const [rate,balance,items]=await Promise.all([
    contracts.RoundPolicy.speed(at),contracts.FarmBalance.balanceRevision(at),
    contracts.TalentLogic.itemRevision(at)
  ])
  const speed=validSpeed(rate)
  return {...head,speed,changed:speed!==s.speed||balance!==s.rules.revision||items!==s.gearRules.revision}
}

// The contract starts the day at 06:00, at 900 ticks per day. Briefly
// interpolate the display if the next read is late. Wait for the actual
// next day before showing its weather. The result never goes to game logic.
export function clockDisplay(anchor,elapsed,speed){
  const calendar=anchor.calendar
  if(elapsed>=12000)return {frame:anchor,quality:'stale'}
  const extra=Math.floor(Math.max(0,elapsed)*validSpeed(speed)/2000)
  if(!extra||(elapsed<2400&&Number(speed)===1))return {frame:anchor,quality:'live'}
  const dayBlock=Number(calendar.dayBlock)+extra
  if(dayBlock>=900)return {frame:anchor,quality:'stale'}
  return {quality:'estimate',frame:{...anchor,calendar:{...calendar,
    dayBlock:BigInt(dayBlock),minuteOfDay:BigInt((360+Math.floor(dayBlock*1440/900))%1440),
    night:dayBlock>=450}}}
}

export function createHudClock({paint,confirmed,now=()=>performance.now(),read=sampleClock}){
  let link
  function draw(l,t,force=false){
    const {frame,quality}=clockDisplay(l.anchor,t-l.at,l.state.speed)
    const stamp=frame.blockTag+'/'+frame.calendar.dayBlock+'/'+quality
    if(!force&&stamp===l.stamp)return
    l.stamp=stamp
    paint(l.state,frame,quality)
  }
  function reset(){link=null}
  function pulse(c,force=false){
    const s=c?.state
    if(!s?.playing)return reset()
    const t=now(),base=s.live||s
    if(link?.state!==s||link.owner!==c){
      const farm=s.farmRoster?.active??s.journey.draws[2].equipped
      const keep=link?.owner===c&&link.farm===farm&&link.anchor.blockTag>=base.blockTag
      link={owner:c,state:s,farm,anchor:keep?link.anchor:base,at:keep?link.at:t,
        due:keep?link.due:0,active:new Set()}
    }
    const l=link
    draw(l,t,force)
    // Allow a single recovery probe if a provider callback stalls. Don't
    // enqueue another request on every repaint or focus event.
    if(l.active.size>=2||(l.active.size&&t-l.sent<8000)||(!force&&t<l.due)||t-l.sent<350)return
    l.sent=t
    l.due=t+2000
    const token={}
    l.active.add(token)
    const current=()=>link===l&&c.state===s
    async function poll(){
      let result
      try{result=await read(c,s,l.anchor.blockTag)}
      catch{return} // A missed read automatically retries on the next pulse.
      finally{l.active.delete(token)}
      if(!current())return
      if(result&&result.blockTag>l.anchor.blockTag){
        l.anchor=result
        l.at=now()
        draw(l,l.at)
      }
      // Always pass the real sample, even if the HUD is between reads.
      // The game's busy guards can defer maintenance to the next pulse.
      confirmed(c,s,l.anchor)
    }
    return poll()
  }
  return {pulse,reset}
}
