import {roomFor} from './rooms.mjs'

const towardBack=p=>p.style==='stair'||p.style==='arch'
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))

// Only feet cross a threshold. Tapping a painted doorway or handrail also
// works, but routes the character to the actual landing before switching.
export function thresholdAt(s,{x,y}){
  return roomFor(s).paths.find(p=>{
    const dx=Math.abs(x-p.at.x),dy=y-p.at.y
    return towardBack(p)?dx<=22&&dy>=-13&&dy<=7:dx<=26&&dy>=-8&&dy<=16
  })
}
export function nearestPassage(s,range=82){
  if(!s.actor)return null
  let selected=null
  for(const p of roomFor(s).paths){
    const d=Math.hypot(p.at.x-s.actor.x,p.at.y-s.actor.y)
    if(d<range){selected=p;range=d}
  }
  return selected
}
// The HUD is in CSS pixels, while hints move with the world camera.
// Keep the same projected positions for drawing and hit testing.
function pins(paths,v){
  const scale=v.h/(v.cssHeight||720)
  const compact=v.cssWidth<=650||v.cssHeight<=490
  const top=Math.ceil(v.y+Math.min(v.h*.32,(compact?64:96)*scale+16))
  const result=[]
  for(const p of paths){
    const up=towardBack(p)
    const x=Math.round(clamp(p.at.x,v.x+18,v.x+v.w-18))
    const side=Math.abs(x-p.at.x)<1?0:Math.sign(p.at.x-x)
    // Leave the centre cue on the painted mat whenever possible. The room
    // picker sits on the left, with the eye button higher on portrait phones.
    const left=x-v.x<(v.cssWidth<=570||v.cssHeight<=490?272:352)*scale
    const right=v.x+v.w-x<(compact?64:90)*scale
    let reserved=0
    if(left||right)reserved=compact?78:100
    if(right&&compact&&v.cssHeight>490)reserved=118
    const bottom=Math.floor(v.y+v.h-Math.min(v.h*.32,reserved*scale+16))
    const target=clamp(p.at.y-(up?43:26),top,bottom)
    // In portrait two exits can compress onto one edge of the screen.
    // Choose the nearest free slot without changing the path order.
    const near=result.filter(q=>Math.abs(q.x-x)<36)
    const y=[target,...near.flatMap(q=>[q.y-38,q.y+38])]
      .filter(y=>y>=top&&y<=bottom&&near.every(q=>Math.abs(q.y-y)>=38))
      .sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0]??target
    result.push({x,y,side,up,top,p})
  }
  return result
}
export function pickPassage(s,{x,y},v){
  const {paths}=roomFor(s)
  if(v&&!s.hideControls)for(const point of pins(paths,v)){
    if(Math.abs(x-point.x)<=16&&Math.abs(y-point.y)<=17)return point.p
  }
  return paths.find(({rect:[l,t,r,b]})=>x>=l&&x<=r&&y>=t&&y<=b)||thresholdAt(s,{x,y})||null
}

function paint(c,color,x,y,w,h){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function chevron(c,point,lit,t){
  const {x,y,side,up}=point
  c.save()
  c.translate(x+(side?Math.round(side*Math.sin(t*3)*2):0),y+(side?0:Math.round(Math.sin(t*3)*2)))
  if(side)c.rotate(-side*Math.PI/2)
  else if(up)c.scale(1,-1)
  for(let i=-4;i<=4;i++){
    const u=2*i-1,w=4-Math.abs(i)*2
    paint(c,'#342031db',u-1,w-2,4,8)
  }
  for(let i=-4;i<=4;i++){
    const u=2*i-1,w=4-Math.abs(i)*2
    paint(c,lit?'#fffde0':'#ffd775',u,w,2,4)
    paint(c,lit?'#fffbc3':'#ef9d43',u,w+2,2,2)
  }
  c.restore()
}
function caption(c,s,v,p,point){
  // A small sign only appears on approach. Pointer hover uses the HUD tip.
  c.save()
  c.font='bold 10px "Pixelify Sans", monospace'
  c.textBaseline='middle'
  c.textAlign='center'
  const w=Math.min(v.w-6,Math.ceil(c.measureText(p.destination).width/2)*2+16)
  const x=Math.round(Math.max(v.x+w/2+3,Math.min(v.x+v.w-w/2-3,point.x)))
  const above=s.actor.y-(s.actorScale??v.actorScale??1)*40-16
  const y=point.y-23<point.top?point.y+23:Math.round(clamp(above,point.top,point.y-23))
  paint(c,'#27182ceb',x-w/2,y-9,w,18)
  paint(c,'#ad6c45',x-w/2+1,y-9,w-2,1)
  paint(c,'#734539',x-w/2+1,y+8,w-2,1)
  c.fillStyle='#ffe9ab'
  c.fillText(p.destination,x,y,w-6)
  c.restore()
}
export function drawPassages(c,s,v,t){
  if(s.hideControls)return
  const close=nearestPassage(s)
  for(const point of pins(roomFor(s).paths,v)){
    const {p}=point
    chevron(c,point,p===s.hover||p===close,t)
    if(close===p&&!s.hover)caption(c,s,v,p,point)
  }
}
