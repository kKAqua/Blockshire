import {clockFrame,validSpeed} from './clock.mjs?v=3dbdbf28b02f0a67'

// Notifications are hints only. Read the selected climate at that exact
// block, never at "latest" and never from a wall-clock projection.
export async function sampleClock(c,s,after,hint,checkHeader=false){
  const source=c.clockSource??{provider:c.provider,home:c.c.Homestead}
  // Do not wait for a stalled number RPC before checking the latest header.
  const height=checkHeader?
    (await source.provider.send('eth_getBlockByNumber',['latest',false]))?.number:
    hint??await source.provider.send('eth_blockNumber',[])
  let blockTag=Number(height)
  if(!Number.isSafeInteger(blockTag)||blockTag<=after||c.state!==s)return null
  const world=n=>source.home.currentWorld(s.journey.draws[2].equipped,{blockTag:n})
  let result
  try{result=await world(blockTag)}
  catch(error){
    // A pool may advertise a block before its call replicas have it.
    // Only try the previous block if it advances the verified snapshot.
    const reason=error?.info?.error?.message??error?.error?.message??error?.message
    if(blockTag-1<=after||c.state!==s||!/missing block|header not found|unknown block|block (not found|is not available|out of range)/i.test(reason))throw error
    result=await world(--blockTag)
  }
  const [calendar,weather]=result
  if(c.state!==s||!validWorld(calendar,weather))return null
  const frame=clockFrame(s,blockTag,calendar,weather)
  return frame.tick>=s.tick?frame:null
}

// ethers returns a Result with named accessors, not enumerable fields.
// Keep the tuple intact. Reject incomplete or inconsistent RPC replies.
export function validWorld(cal,weather){
  if(!cal||typeof cal.dayIndex!=='bigint'||typeof cal.dayBlock!=='bigint')return false
  const d=cal.dayIndex,t=cal.dayBlock
  return d>=0n&&t>=0n&&t<900n&&cal.year===d/360n+1n&&cal.dayOfYear===d%360n+1n&&
    cal.season===d/90n%4n&&cal.dayOfSeason===d%90n+1n&&cal.phase===t/75n&&
    cal.night===(t>=450n)&&cal.minuteOfDay===(360n+t*1440n/900n)%1440n&&
    [0,1,2,3].includes(Number(weather))&&weather!=null
}

// Some injected wallets do not implement subscriptions. The regular poll
// stays active until notifications arrive, and resumes after any gap.
export function watchHeads(wallet,notify){
  if(!wallet?.request||!wallet.on||!wallet.removeListener)return
  let stopped=false,id
  function message(event){
    const data=event?.data
    if(stopped||!id||event?.type!=='eth_subscription'||data?.subscription!==id)return
    const raw=data.result?.number
    if(typeof raw!=='string'||!/^0x[0-9a-f]+$/i.test(raw))return
    const n=Number(raw)
    if(Number.isSafeInteger(n)&&n>0)notify(n)
  }
  async function release(){
    if(!id)return
    try{await wallet.request({method:'eth_unsubscribe',params:[id]})}catch{}
  }
  async function subscribe(){
    try{
      const key=await wallet.request({method:'eth_subscribe',params:['newHeads']})
      if(typeof key!=='string'||!key)return
      id=key
      if(stopped)return void release()
      wallet.on('message',message)
    }catch{void release()}
  }
  void subscribe()
  return ()=>{
    if(stopped)return
    stopped=true
    try{wallet.removeListener('message',message)}catch{}
    void release()
  }
}

export async function auditClock(c,s,head){
  const at={blockTag:head.blockTag},contracts=c.readAt?.(head.blockTag)??c.c
  const [rate,balance,items]=await Promise.all([
    contracts.RoundPolicy.speed(at),contracts.FarmBalance.balanceRevision(at),
    contracts.TalentLogic.itemRevision(at)
  ])
  const speed=validSpeed(rate)
  return {...head,speed,changed:speed!==s.speed||balance!==s.rules.revision||items!==s.gearRules.revision}
}

export function createHudClock({paint,confirmed,now=()=>performance.now(),read=sampleClock,
  getWallet=()=>null,visible=()=>true}){
  let link,unwatch
  const display=l=>l.backup?.blockTag>l.anchor.blockTag?l.backup:l.anchor
  // The public read can paint the sky and HUD even if both wallet probes
  // are busy. Only wallet results can enter confirmed() and action state.
  async function recover(l,c,s,t){
    const read=c.clockSource?.readPublic
    if(!read||l.probing||t<l.retry||(t-l.at<3000&&!l.backup)||!visible())return
    l.probing=true
    l.retry=t+2000
    try{
      const raw=await read(s.journey.draws[2].equipped,display(l).blockTag)
      if(!raw||link!==l||c.state!==s||!Number.isSafeInteger(raw.blockTag)||
        raw.blockTag<=display(l).blockTag||!validWorld(raw.calendar,raw.weather))return
      const next=clockFrame(s,raw.blockTag,raw.calendar,raw.weather)
      if(next.tick<display(l).tick)return
      l.backup=next
      l.backupAt=now()
      l.failures=0
      draw(l,now())
    }catch{
      l.retry=now()+Math.min(12000,1000*2**Math.min(4,++l.failures))
    }finally{l.probing=false}
  }
  function draw(l,t,force=false){
    if(!l.entered||!visible())return
    const frame=display(l),backup=frame!==l.anchor
    const quality=t-(backup?l.backupAt:l.at)>=5000?'stale':backup?'public':'live'
    const stamp=frame.blockTag+'/'+quality
    if(!force&&stamp===l.stamp)return
    l.stamp=stamp
    paint(l.state,frame,quality)
  }
  function reset(){
    link=null
    unwatch?.()
    unwatch=undefined
  }
  function pulse(c,force=false,preparing=false){
    const s=c?.state
    if(!s?.playing)return reset()
    const t=now(),base=s.live||s
    if(link?.owner!==c)reset()
    const farm=s.farmRoster?.active??s.journey.draws[2].equipped
    if(link?.state!==s||link.farm!==farm){
      const keep=link&&link.farm===farm&&link.anchor.blockTag>=base.blockTag
      const previous=link?.farm===farm?link:null
      link={owner:c,state:s,farm,backup:previous?.backup,backupAt:previous?.backupAt,
        retry:previous?.retry??0,failures:0,anchor:keep?link.anchor:base,at:keep?link.at:(base.clockReadAt??t),
        due:0,active:0,lastHint:-Infinity,sent:-Infinity,checkAt:0,entered:false}
    }
    const l=link
    if(!preparing&&!l.entered){
      l.entered=true
      unwatch??=watchHeads(getWallet(),n=>{
        const current=link
        if(!visible()||current?.owner!==c||!current.entered||current.state!==c.state||
            n<=Math.max(current.anchor.blockTag,current.pending??0))return
        current.pending=n
        void pulse(c)
      })??(()=>{})
    }
    void recover(l,c,s,t)
    draw(l,t,force)
    // Coalesce bursts; one extra probe can pass a stalled wallet callback.
    // Neither an old subscription nor a late response can rewind the HUD.
    const rescue=!l.pending&&(l.numberFailed||t-l.at>=3500)&&t>=l.checkAt
    if(rescue?l.checking:l.active>=2||(l.active&&t-l.sent<2500))return
    const hint=l.pending
    // A fast chain may emit several headers for a single game tick.
    // Preserve the newest pending height, with at most one push read per
    // 800 ms. Foreground refresh and receipt reconciliation remain immediate.
    if(hint&&!force&&t-l.lastHint<800)return
    if(hint)l.lastHint=t
    if(!hint){
      if(!force&&!rescue&&t<l.due)return
      if(t-l.sent<350&&(t-l.at<5000||l.lastForced))return
    }
    l.lastForced=force
    l.pending=undefined
    l.sent=t
    l.due=t+(hint?3000:1000)
    l.active++
    const current=()=>link===l&&c.state===s
    async function poll(){
      try{
        if(rescue){l.checkAt=t+4000;l.checking=true;l.numberFailed=false}
        const result=await read(c,s,l.anchor.blockTag,hint,rescue)
        if(!current())return
        if(result&&result.blockTag>l.anchor.blockTag&&result.tick>=l.anchor.tick){
          l.anchor=result
          l.at=now()
          l.numberFailed=false
          if(l.backup&&result.blockTag>=l.backup.blockTag)l.backup=null
          draw(l,now())
        }
        if(l.entered&&visible())confirmed(c,s,l.anchor)
      }catch{
        if(current()){
          l.due=Math.min(l.due,now()+750)
          if(!rescue)l.numberFailed=true
        }
      }finally{
        if(rescue)l.checking=false
        l.active--
        if(current()&&l.pending){
          if(l.pending<=l.anchor.blockTag)l.pending=undefined
          else if(visible())void pulse(c)
        }
      }
    }
    return poll()
  }
  return {pulse,reset,prime:c=>pulse(c,false,true),
    latest:s=>link?.state===s?display(link):s.live||s}
}
