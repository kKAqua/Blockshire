import {clockFrame,validSpeed} from './clock.mjs?v=3dbdbf28b02f0a67'

// Notifications are hints only. Read the selected climate at that exact
// block, never at "latest" and never from a wall-clock projection.
export async function sampleClock(c,s,after,hint,checkHeader=false){
  const source=c.clockSource??{provider:c.provider,home:c.c.Homestead}
  let blockTag=hint??Number(await source.provider.send('eth_blockNumber',[]))
  // Some providers reuse an old block number. Only request the larger
  // header after a gap, and always read currentWorld at its exact height.
  if(checkHeader&&blockTag<=after&&c.state===s){
    const header=await source.provider.send('eth_getBlockByNumber',['latest',false])
    blockTag=Number(header?.number)
  }
  if(!Number.isSafeInteger(blockTag)||blockTag<=after||c.state!==s)return null
  const [calendar,weather]=await source.home.currentWorld(s.journey.draws[2].equipped,{blockTag})
  if(c.state!==s||!validWorld(calendar,weather))return null
  const frame=clockFrame(s,blockTag,calendar,weather)
  return frame.tick>=s.tick?frame:null
}

// ethers returns a Result with named accessors, not enumerable fields.
// Keep the tuple intact. Reject incomplete or inconsistent RPC replies.
function validWorld(cal,weather){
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
  const at={blockTag:head.blockTag},contracts=c.c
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
  function draw(l,t,force=false){
    if(!l.entered||!visible())return
    const quality=t-l.at>=5000?'stale':'live'
    const stamp=l.anchor.blockTag+'/'+quality
    if(!force&&stamp===l.stamp)return
    l.stamp=stamp
    paint(l.state,l.anchor,quality)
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
      link={owner:c,state:s,farm,anchor:keep?link.anchor:base,at:keep?link.at:(base.clockReadAt??t),
        due:0,active:0,sent:-Infinity,checkAt:0,entered:false}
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
    draw(l,t,force)
    // Coalesce bursts; one extra probe can pass a stalled wallet callback.
    // Neither an old subscription nor a late response can rewind the HUD.
    if(l.active>=2||(l.active&&t-l.sent<2500))return
    const hint=l.pending
    if(!hint){
      if(!force&&t<l.due)return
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
        const checkHeader=!hint&&t-l.at>=3500&&t>=l.checkAt
        if(checkHeader)l.checkAt=t+4000
        const result=await read(c,s,l.anchor.blockTag,hint,checkHeader)
        if(!current())return
        if(result&&result.blockTag>l.anchor.blockTag&&result.tick>=l.anchor.tick){
          l.anchor=result
          l.at=t
          draw(l,now())
        }
        if(l.entered&&visible())confirmed(c,s,l.anchor)
      }catch{
        if(current())l.due=Math.min(l.due,now()+750)
      }finally{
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
    latest:s=>link?.state===s?link.anchor:s.live||s}
}
