// The renderer can only request a view. Entering a trail never invokes a wallet method.
export const realms=['Firefly Forest','Tidal Cavern','Aurora Ruins']
export function trailPosition(region){
  try{
    const p=JSON.parse(localStorage.getItem('blockshire:encounter:dock:1:'+region))
    if(Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&p.x>=16&&p.x<=752&&p.y>=30&&p.y<=501)return {x:p.x,y:p.y}
  }catch{}
  return {x:686,y:317}
}
export function withTrails(project){
  return {...project,scenes:project.scenes.map(s=>{
    if(s.kind!=='farm'||![0,1,2].includes(s.region))return s
    const {x,y}=trailPosition(s.region)
    const name=realms[s.region],root='bs-trail-'+s.region,sign=root+'-sign'
    const marker={id:root+'-star',type:'button',x,y:y-9,w:19,h:19,size:13,radius:6,anim:'float',
      text:'✦',weight:700,color:'#b7ffcf',outline:'#ffda8e',fill:'#1e4245'}
    const layers=[...(s.layers||[]),marker,
      {id:root,name,type:'hot',x,y:y+9,w:24,h:18},
      {id:sign,name,type:'hot',x,y:y-7,w:26,h:24}]
    const links=[...(s.links||[]),...['enter','interact','click'].map(trigger=>({
      id:root+'-'+trigger,trigger,source:trigger==='click'?sign:root,label:name,to:'$stay'
    }))]
    return {...s,layers,links}
  })}
}
export const trailLink=(id,region)=>Number.isInteger(region)&&region>=0&&region<=2&&
  ['enter','interact','click'].some(trigger=>id==='bs-trail-'+region+'-'+trigger)

export function scoutReady(camp,held,tick){
  return !!camp&&camp.visit.stage===0&&held<camp.slots&&camp.eligible>0&&camp.mask>0&&
    !camp.pause&&Number(camp.chance)>0&&Number(tick)>=camp.until
}
export function trailNotice(camp,held,tick){
  if(!camp)return ''
  const v=camp.visit
  if(v.stage===1||v.stage===3)return v.cached?'Reveal result':v.stage===1?'Scouting…':'Offering food…'
  if(v.stage===2)return Number(tick)<v.deadline?'Visitor waiting':'Visit ended'
  if(v.stage===4)return 'Claim pet'
  return scoutReady(camp,held,tick)?'Scout ready':''
}
export function trailBadge(host,route){
  const button=document.createElement('button')
  button.type='button'
  button.hidden=true
  button.setAttribute('aria-live','polite')
  button.title='Follow the star on your farm or use this shortcut.'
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
