// The renderer can only request a view. Entering a trail never invokes a wallet method.
export const realms=['Firefly Forest','Tidal Cavern','Aurora Ruins']

// Only the currently mounted scene may ask the parent to show an interaction.
// Neither positions nor messages confer payment or a transaction authorization.
const channel='bs:crossing:1'
export function atCrossing(m,r,fixed){
  if(!Number.isInteger(r)||r<0||r>2||m?.channel!==channel||m.region!==r)return false
  const x=r===1||fixed?1162:652
  return m.type===(fixed?'scout':'repair')&&Number.isFinite(m.x)&&Number.isFinite(m.y)&&
    Math.hypot(m.x-x,m.y-317)<=(fixed||r===1?31:26)
}
export function connectTrail({win=window,frame,active,region,fixed,interact}){
  let current,walking=false
  const send=(type,animate=false)=>{
    const target=frame()?.contentWindow
    if(!target||current!==target)return false
    target.postMessage({channel,type,region:region(),fixed:!!fixed(),animate},'*')
    return true
  }
  const sync=(animate=false)=>send('sync',animate)
  const walk=()=>{
    if(!active())return
    frame()?.contentWindow?.focus()
    walking=!send('walk')
  }
  // The welcome screen can finish painting before this listener exists.
  // Reuse the mounted frame only after the world reports a ready farm.
  function sceneReady(){
    current=frame()?.contentWindow
    sync()
    if(walking&&active())walk()
  }
  function receive(e){
    const m=e.data,r=region()
    if(!e.source||e.source!==frame()?.contentWindow||m?.channel!==channel||m.region!==r||
      !Number.isInteger(r)||r<0||r>2||(e.origin!=='null'&&e.origin!==win.location.origin))return
    if(m.type==='init')return sceneReady()
    if(current===e.source&&active()&&atCrossing(m,r,!!fixed()))interact(m.type,r)
  }
  win.addEventListener('message',receive)
  return {walk,sync,sceneReady,destroy(){current=null;win.removeEventListener('message',receive)}}
}

export function scoutReady(camp,held,tick){
  return !!camp&&camp.visit.stage===0&&camp.eligible>0&&camp.mask>0&&
    !camp.pause&&Number(camp.chance)>0&&Number(tick)>=camp.until
}
export function trailLabel(region,repaired,ready){
  if(!repaired)return region===1?'Find the skiff':''
  return ready?'Scout ready':'Follow trail'
}
export function trailNotice(camp,held,tick){
  if(!camp)return ''
  const v=camp.visit
  if(v.stage===1||v.stage===3)return v.cached?'Reveal result':v.stage===1?'Scouting…':'Offering food…'
  if(v.stage===2)return Number(tick)<v.deadline?'Visitor waiting':'Visit ended'
  if(v.stage===4)return 'Claim pet'
  return trailLabel(camp.region,camp.repaired,scoutReady(camp,held,tick))
}
export function trailBadge(host,route){
  const button=document.createElement('button')
  button.type='button'
  button.hidden=true
  button.setAttribute('aria-live','polite')
  button.title='Walk to the next stop. Interact there to continue.'
  button.setAttribute('aria-atomic','true')
  button.style.cssText='position:absolute;top:calc(max(10px,env(safe-area-inset-top)) + 68px);right:max(8px,env(safe-area-inset-right));z-index:2;display:grid;justify-items:start;gap:1px;min-height:40px;max-width:min(47vw,260px);padding:6px 10px;border-radius:4px;border:2px solid #26191e;background:#143e37f5;box-shadow:inset 0 0 0 2px #dfa758,0 3px #150e1da6;color:#ffde8a;font-family:var(--pixel);font-size:clamp(12px,2vw,16px);line-height:1.3;cursor:pointer;text-align:left'
  const title=document.createElement('strong'),line=document.createElement('span')
  line.style.cssText='display:block;color:#daf6dd;font-size:.87em'
  button.append(title,line)
  button.onclick=()=>{if(!button.hidden)route()}
  host.append(button)
  return {remove:()=>button.remove(),set(message,where){
    if(!message){button.hidden=true;return}
    if(title.textContent!=='✦ '+message)title.textContent='✦ '+message
    if(line.textContent!==where+' ›')line.textContent=where+' ›'
    button.hidden=false
  }}
}
