import {roomFor} from './rooms.mjs'

// Only the actor's feet can cross a threshold. A tap may also target the
// handrail or curtain, in which case the actor walks to its foot first.
export function thresholdAt(s,{x,y}){
  return roomFor(s).paths.find(p=>{
    const dx=Math.abs(x-p.at.x),dy=y-p.at.y
    if(p.style==='stair')return dx<=35&&dy<=7&&dy>=-25
    if(p.style==='curtain')return dx<=26&&Math.abs(dy)<=14
    return dx<=43&&dy>=-9&&dy<=24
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
// In portrait, keep a small direction cue for routes outside the camera.
// Both drawing and tap targets use the same projected position.
function pin(p,v){
  const up=p.style==='stair'||p.style==='curtain'
  const x=p.at.x+(p.style==='stair'?24:0)
  const y=p.at.y-(up?43:27)
  const side=x<v.x+16?-1:x>v.x+v.w-16?1:0
  // Keep the marker clear of the Leave house button on small screens.
  const bottom=side?(p.style==='side'?128:84):x-v.x<v.w*.34?75:25
  return {
    x:side?Math.round(v.x+(side<0?17:v.w-17)):x,
    y:Math.round(Math.min(v.y+v.h-bottom,Math.max(v.y+56,y))),
    side,up
  }
}
export function pickPassage(s,{x,y},v){
  const {paths}=roomFor(s)
  if(v&&!s.hideControls)for(const p of paths){
    const point=pin(p,v)
    if(Math.abs(x-point.x)<=15&&Math.abs(y-point.y)<=17)return p
  }
  return paths.find(({rect:[l,t,r,b]})=>x>=l&&x<=r&&y>=t&&y<=b)||thresholdAt(s,{x,y})||null
}

function paint(c,color,x,y,w,h){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function lamp(c,x,y,t){
  const pulse=.88+Math.sin(5*t+x)*.06+Math.sin(7*t-y)*.06
  const halo=c.createRadialGradient(x,y,0,x,y,38)
  halo.addColorStop(0,'#ff9f41aa')
  halo.addColorStop(1,'#ff790000')
  c.save()
  c.globalAlpha*=pulse
  paint(c,halo,x-38,y-38,76,76)
  paint(c,'#382131',x-6,y-6,12,15)
  paint(c,'#74362d',x-4,y-8,8,3)
  paint(c,'#f0a34f',x-2,y-9,4,2)
  paint(c,'#ffc056',x-4,y-4,8,10)
  paint(c,'#fff8af',x-2,y-2,4,6)
  paint(c,'#ed8e3b',x-4,y+7,8,1)
  c.restore()
}
// Side corridors open into the cutaway foreground. A short flight of steps,
// a pair of lantern posts and a woven runner sit in front of the existing trim.
function corridor(c,x,t){
  c.save()
  c.translate(x,0)
  for(let i=0;i<17;i++){
    const w=27+Math.floor(i*.54),y=410+i*2
    paint(c,'#492635',-w-2,y,w*2+4,2)
    paint(c,'#783541',-w,y,w*2,2)
    for(const dx of [-w+4,w-6])paint(c,'#bd7848',dx,y,2,2)
    if(i===2||i===15)paint(c,'#c58554',4-w,y,w*2-8,2)
  }
  paint(c,'#291b2d',-40,441,80,29)
  for(let i=0;i<4;i++){
    paint(c,['#8f5248','#774139','#5d3536','#442736'][i],-37-i,442+7*i,74+2*i,4)
    paint(c,'#d78a524f',-37-i,442+7*i,74+2*i,1)
  }
  for(const d of [-1,1]){
    c.save();c.scale(d,1)
    for(let i=0;i<21;i++){
      const u=36+Math.floor(i*.55),y=430+i*2
      paint(c,'#281a2c',u,y,20,2)
      paint(c,'#55303a',u+2,y,16,2)
      paint(c,'#905042',u+7,y,10,2)
      paint(c,'#b77550',u+8,y,2,2)
    }
    paint(c,'#331e31',30,415,21,36)
    paint(c,'#673739',32,418,16,31)
    paint(c,'#995442',33,419,9,27)
    paint(c,'#b36b46',34,421,2,21)
    paint(c,'#311f30',28,413,24,8)
    paint(c,'#a96243',30,414,20,5)
    paint(c,'#e99c5f',31,414,16,1)
    lamp(c,40,405,t)
    c.restore()
  }
  c.restore()
}
// The base paintings leave the cutaway floor open. Finish the descending
// tread in that gap, with a worn centre and bronze anti-slip strips.
function tread(c,x){
  for(let i=0;i<4;i++){
    const y=448+i*6,w=61+i
    paint(c,'#301d2d',x-w,y,w*2,6)
    paint(c,['#8f5744','#7b483f','#62383a','#523039'][i],x-w+1,y+1,w*2-2,3)
    paint(c,'#f4ab615c',x-w+2,y+1,w*2-4,1)
    for(const side of [-1,1])paint(c,'#cc8354',x+side*(w-6)-1,y+2,2,1)
  }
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
  const y=Math.round(Math.max(v.y+17,Math.min(point.y-23,above)))
  paint(c,'#27182ceb',x-w/2,y-9,w,18)
  paint(c,'#ad6c45',x-w/2+1,y-9,w-2,1)
  paint(c,'#734539',x-w/2+1,y+8,w-2,1)
  c.fillStyle='#ffe9ab'
  c.fillText(p.destination,x,y,w-6)
  c.restore()
}
export function drawPassages(c,s,v,t){
  const {paths}=roomFor(s)
  const close=nearestPassage(s)
  for(const p of paths){
    if(p.style==='side')corridor(c,p.at.x,t)
    if(p.style==='front'&&s.house)tread(c,p.at.x)
    if(s.hideControls)continue
    const point=pin(p,v)
    chevron(c,point,p===s.hover||p===close,t)
    if(close===p&&!s.hover)caption(c,s,v,p,point)
  }
}
