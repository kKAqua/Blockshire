// Effects use map pixels and elapsed seconds. Sampling the same instant gives
// the same frame for still previews and while motion is paused.
const tau=Math.PI*2
const {sin,cos,round}=Math
const frac=n=>n-Math.floor(n)
function seeds(){
  let seed=11973
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  return Array.from({length:1400},()=>({
    x:random()*896,y:random()*640,p:random()*tau,v:random(),a:random()
  }))
}
const dust=seeds()
function light(ctx,x,y,r,color,a){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,color+'00')
  ctx.globalAlpha=a
  ctx.fillStyle=g
  ctx.fillRect(x-r,y-r,r*2,r*2)
}
function glint(ctx,x,y,c,a){
  ctx.fillStyle=c
  ctx.globalAlpha=a
  ctx.fillRect(x-1,y,3,1)
  if(a>.54)ctx.fillRect(x,y-2,1,5)
  if(a>.87)ctx.fillRect(x-2,y,5,1)
}

// Short current tracks between the river rocks. The pier is at (679, 323).
const current=[
  [756,87,740,122],[759,113,733,138],[739,130,699,159],
  [704,168,719,189],[733,170,751,206],[737,206,706,241],
  [735,234,696,263],[729,259,744,281],[707,271,728,296],
  [733,305,731,342],[749,324,735,362],[701,358,659,379],
  [729,368,693,392],[671,389,648,424],[713,421,695,456],
  [693,446,685,488],[669,467,646,503],[658,479,633,506]
]
export function flow(ctx,t,region){
  ctx.save()
  const sea=region===1
  for(let i=0;i<(sea?72:54);i++){
    const d=dust[i]
    const f=frac(d.a+t*(.37+d.v*.39))
    const a=sin(f*Math.PI)**2
    if(a<.05)continue
    const [x0,y0,x1,y1]=current[i%current.length]
    const x=round(sea?766-32*f-40*d.v:x0+f*(x1-x0)+sin(d.p+t*2)*5)
    const y=round(sea?89+391*d.p/tau+4*sin(t+d.v*14):y0+f*(y1-y0))
    if(i%4===0)glint(ctx,x,y,'#ffffeb',a)
    else{
      ctx.globalAlpha=a*.85
      ctx.fillStyle=i%3?'#eafffa':'#8eddf7'
      ctx.fillRect(x,y,1+round(4*a*d.v),1)
      if(a>.48)ctx.fillRect(x-2,y+1,2,1)
    }
  }
  const pulse=.5+.5*sin(t*1.85)
  light(ctx,598,62,17+pulse*8,'#58efff',.36+pulse*.26)
  glint(ctx,598,62,'#f2ffff',pulse)
  ctx.fillStyle='#bbfaff'
  for(let i=0;i<9;i++){
    const d=dust[i],f=frac(d.v+t*(.18+.07*d.a))
    ctx.globalAlpha=.84*sin(f*Math.PI)
    ctx.fillRect(598+round(7*sin(d.p+f*5)),60-round(f*57),1,1+i%2)
  }
  ctx.restore()
}

// Parallax remains anchored as the camera slides, including near map edges.
// The repeat span exceeds the largest possible view even at the nearest layer.
function particles(ctx,{x,y,w,h,t,weather,region}){
  const rain=weather==='rain', snow=weather==='snow'
  const count=rain?720:snow?dust.length:58
  const breeze=sin(.72*t)*4+sin(1.21*t)*2
  const drift=snow?-1:1
  for(let i=0;i<count;i++){
    const d=dust[i]
    const near=i%19===0,far=i%3!==0&&!near
    const depth=near?1.46:far ? .67 : 1
    const speed=(.7+.63*d.v)*depth
    const fall=rain?232:snow?51:17
    const wind=rain?-87:snow?-23:20
    const px=d.x+(wind*t+drift*breeze)*speed+(rain?0:sin(d.p+t*1.57)*(snow?4:9))
    const py=d.y+t*fall*speed+(snow||rain?0:5*sin(d.p+t*1.94))
    const u=round(896*frac(px/896)+(1-depth)*(x+w/2-384)*.4-64)
    const v=round(640*frac(py/640)+(1-depth)*(y+h/2-256)*.4-64)
    if(u<x-8||u>x+w+8||v<y-10||v>y+h+8)continue
    const opacity=(.48+.36*d.a+.14*cos(t*2+d.p))
    if(snow){
      ctx.fillStyle='#fcffff'
      ctx.globalAlpha=opacity
      if(near){
        // Soft, windblown clusters in front of the player.
        ctx.globalAlpha=opacity*.17
        ctx.fillStyle='#87a3bb'
        ctx.fillRect(u-2,v+1,5,5)
        ctx.fillStyle='#ffffff'
        ctx.globalAlpha=opacity*.32
        ctx.fillRect(u-2,v+1,5,4)
        ctx.fillRect(u-1,v-1,5,4)
        ctx.globalAlpha=opacity*.93
        ctx.fillRect(u,v,3,3)
        ctx.fillRect(u-1,v+2,3,2)
      }else{
        ctx.fillRect(u,v,far?1:2,far?1:2)
        if(!far||d.v>.57){
          ctx.globalAlpha=opacity*.61
          ctx.fillRect(u-1,v+1,1,far?1:2)
        }
      }
    }else if(rain){
      ctx.fillStyle='#d0ebff'
      ctx.globalAlpha=opacity*(far ? .4 : .68)
      ctx.fillRect(u,v,1,2)
      ctx.fillRect(u-1,v+2,1,2)
      if(!far)ctx.fillRect(u-2,v+4,1,3)
      if(near)ctx.fillRect(u-3,v+7,1,2)
    }else if(region===2){
      glint(ctx,u,v,'#defcff',Math.max(0,cos(t*3+d.p))**3)
    }else{
      const flip=sin(t*4+d.p)
      ctx.globalAlpha=opacity
      ctx.fillStyle=region===1?(flip>0?'#f45d78':'#ffd995'):(flip>0?'#cde969':'#729643')
      ctx.fillRect(u,v,2,1)
      if(Math.abs(flip)>.35)ctx.fillRect(u+1,v+(flip>0?-1:1),2,1)
      ctx.fillStyle=region===1?'#ffe6b7':'#e5f598'
      ctx.fillRect(u,v,1,1)
    }
  }
}

// Keep splash rings in the open walking lanes, away from the roof and crops.
const lanes=[[131,285,177,66],[315,163,114,49],[305,332,230,52],[544,185,81,120],[219,370,206,39]]
function rings(ctx,t){
  for(let i=0;i<52;i++){
    const d=dust[i],phase=t*.96+d.p
    const f=frac(phase)*3
    if(f>=1)continue
    const [u,v,w,h]=lanes[i%lanes.length]
    const x=round(u+frac(d.a+Math.floor(phase)*.47)*w)
    const y=round(v+frac(d.v+Math.floor(phase)*.71)*h)
    const r=1+round(4*f)
    ctx.globalAlpha=.75*(1-f)
    ctx.fillStyle='#e8faff'
    if(f<.36)ctx.fillRect(x,y-2,1,2)
    ctx.fillRect(x-r,y,1,1);ctx.fillRect(x+r,y,1,1)
    ctx.fillRect(x-r+1,y+1,r*2-1,1)
    ctx.fillRect(x-r+1,y-1,r*2-1,1)
  }
}

const flights=[[383,161],[148,307],[530,325],[352,288],[579,199]]
function butterflies(ctx,t,region){
  for(let i=0;i<flights.length;i++){
    const [u,v]=flights[i],phase=t*.86+i*2
    const x=round(u+sin(phase)*32+cos(phase*2.3)*9)
    const y=round(v+cos(phase*1.7)*12+sin(phase*4)*3)
    const wing=sin(t*24+i)
    const color=region===1?'#ff866a':i%2?'#96faff':'#ffdf67'
    light(ctx,x,y,6,color,.35)
    ctx.globalAlpha=.98
    ctx.fillStyle='#523345'
    ctx.fillRect(x,y-1,1,2)
    ctx.fillStyle=color
    for(const side of [-1,1]){
      const dx=side*(wing>0?2:1)
      ctx.fillRect(x+dx,y-1,1,2)
      ctx.fillRect(x+side,y,1,1)
      if(wing>.4)ctx.fillRect(x+side*3,y-2,1,2)
    }
    ctx.fillStyle='#fffede'
    ctx.fillRect(x-1,y-1,1,1);ctx.fillRect(x+1,y-1,1,1)
  }
}
function fireflies(ctx,t,region){
  const color=['#edff7a','#ffe48e','#b2fbff'][region]
  for(let i=0;i<42;i++){
    const d=dust[i+17],f=.5+.5*sin(t*(1.2+d.v)+d.p)
    if(f<.16)continue
    const x=round(70+610*d.a+12*sin(t*.66+d.p))
    const y=round(64+337*d.v+7*cos(t*.91+d.p))
    light(ctx,x,y,5+5*f,color,f*.43)
    ctx.fillStyle='#fffde2'
    ctx.globalAlpha=f
    ctx.fillRect(x,y,1+(f>.93),1)
  }
}
export function ambient(ctx,view){
  const {x,y,w,h,t,region,night,weather}=view
  ctx.save()
  if(weather==='rain'){
    ctx.fillStyle='#608aba24'
    ctx.fillRect(x-1,y-1,w+2,h+2)
    rings(ctx,t)
  }else if(!night&&region!==2&&weather!=='snow')butterflies(ctx,t,region)
  if(night)fireflies(ctx,t,region)
  particles(ctx,view)
  ctx.restore()
}
