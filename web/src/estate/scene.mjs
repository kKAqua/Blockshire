import {actors,fields,footprint,furniture,terrains,dist,clamp,gate} from './geometry.mjs'
import {drawBed,drawCrop,drawProduce} from './field.mjs'
import {drawProp} from './props.mjs'
import {ambient,flow} from './ambient.mjs'

const cache=new Map()
const assetRoot=new URL('../../art/',import.meta.url)
export function imageFor(path){
  if(!cache.has(path)){
    const img=new Image()
    img.src=new URL(path,assetRoot).href
    cache.set(path,img.decode().then(()=>img).catch(e=>{cache.delete(path);throw e}))
  }
  return cache.get(path)
}
export async function loadScene(region,character,load=imageFor){
  const [bg,homes,rooms,...sprite]=await Promise.all([
    load('estate/'+terrains[region]+'.webp'),load('estate/homes-'+region+'.webp'),load('estate/rooms.webp'),
    ...['front','side','back'].map(side=>character<0?null:load('characters/'+actors[character].toLowerCase()+'/'+side+'.png'))
  ])
  return {bg,homes,rooms,sprite}
}
export function oval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fill()
}
function glow(c,x,y,r,col,alpha=1){
  c.save();c.globalAlpha*=alpha
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
}
function smoke(c,x,y,t,wind){
  c.save()
  for(let i=0;i<5;i++){
    const p=(t*.43+i*.2)%1
    const u=Math.round(x+wind*p*19+Math.sin(t*2+p*7)*p*5)
    const v=Math.round(y-5-p*49)
    const l=Math.round(3+p*6)
    c.globalAlpha=.52*Math.sin(Math.PI*Math.sqrt(p))**1.4
    c.fillStyle='#eef2f4'
    c.fillRect(u-l,v-l+2,l*2,2*l-4);c.fillRect(u-l+2,v-l,2*l-4,2*l)
    c.fillRect(u-1,v-l-2,l-1,3);c.fillRect(u-l-2,v,4,l-2)
  }
  c.restore()
}
export function drawBuilding(c,src,id,t,hidden=false){
  const p=footprint(id)
  const {x,y,w,h,sw,sh,sx,sy}=p
  c.save()
  oval(c,x+w*.52,y+h-19,w*.54,21,'#28162d29')
  oval(c,x+w*.48,y+h-16,w*.45,16,'#26162852')
  if(hidden)c.globalAlpha=.45
  c.imageSmoothingEnabled=true
  c.imageSmoothingQuality='high'
  c.drawImage(src,sx/2,sy/2,sw/2,sh/2,x,y,w,h)
  c.restore()
  if(t!=null)smoke(c,...p.chimney,t,1)
}
function hero(ctx,s,scale=1){
  const a=s.actor
  if(!a||!s.art.sprite[0])return
  const side=a.face==='right'||a.face==='left',back=a.face==='back'
  const im=s.art.sprite[side?1:back?2:0]
  const gait=a.walk&&!s.reduced?Math.sin(a.stride*.33):0
  const step=Math.round(gait*2),bob=Math.round(Math.abs(gait)*1.55)
  ctx.save()
  ctx.translate(Math.round(a.x),Math.round(a.y));ctx.scale(a.face==='left'?-scale:scale,scale)
  oval(ctx,0,0,12,3.6,'#22172d4d')
  if(a.walk&&!s.reduced){
    const leg=(src,sx,dy)=>ctx.drawImage(im,src,34,20,6,src-20+sx,-6+dy,20,6)
    if(side){
      ctx.drawImage(im,0,34,40,6,-20-step,-6-(step<0?1:0),40,6)
      ctx.drawImage(im,0,34,40,6,-20+step,-6-(step>0?1:0),40,6)
    }else{leg(0,0,Math.min(0,step));leg(20,0,Math.min(0,-step))}
    ctx.drawImage(im,0,0,40,35,-20,-40-bob,40,35)
  }else ctx.drawImage(im,-20,-40,40,40)
  ctx.restore()
}
function marker(ctx,p,t){
  if(!p)return
  ctx.save()
  ctx.strokeStyle='#fff5bc';ctx.lineWidth=1
  ctx.beginPath();ctx.ellipse(p.x,p.y,7+Math.sin(t*5),3,0,0,Math.PI*2);ctx.stroke()
  ctx.fillStyle='#fff5bc';ctx.fillRect(p.x-1,p.y-1,2,2)
  ctx.restore()
}
function sparkle(c,x,y,t,offset){
  const alpha=Math.sin(t*3+offset)
  if(alpha<.3)return
  c.save();c.globalAlpha=alpha;c.fillStyle='#fff6a1'
  c.fillRect(x-2,y,5,1);c.fillRect(x,y-2,1,5);c.fillStyle='#fff';c.fillRect(x,y,1,1);c.restore()
}
function trail(ctx,s){
  for(const f of s.tracks||[]){
    const life=1-(s.time-f.time)/(s.region===2?4:.66)
    if(life<=0)continue
    ctx.save();ctx.globalAlpha=life*.5
    if(s.region===2){
      ctx.fillStyle='#859bb9';ctx.fillRect(f.x-1,f.y,3,2);ctx.fillStyle='#d0e4f3';ctx.fillRect(f.x-1,f.y+2,3,1)
    }else{ctx.fillStyle=s.region===1?'#fef6bf':'#f7e7a2';ctx.fillRect(f.x,Math.round(f.y-6*(1-life)),2,2)}
    ctx.restore()
  }
}
function burst(ctx,s){
  for(const f of s.fx||[]){
    const age=s.time-f.time
    if(age>1)continue
    ctx.save();ctx.globalAlpha=Math.min(1,(1-age)*3)
    if(f.kind)drawProduce(ctx,f.x,f.y-27-24*age,f.kind)
    for(let i=0;i<12;i++){
      const a=i*7.9,dx=Math.cos(a)*24*age,dy=age*(12*Math.sin(a)-43+age*43)
      ctx.fillStyle=f.wet?'#90e7ff':i%2?'#ffe89a':'#fff6df'
      ctx.fillRect(Math.round(f.x+dx),Math.round(f.y+dy-6),2,2)
    }
    ctx.restore()
  }
}
function indoor(c,s,v,t){
  const {house:id}=s
  c.fillStyle='#191222';c.fillRect(v.x,v.y,v.w,v.h)
  c.save()
  c.imageSmoothingEnabled=true
  c.drawImage(s.art.rooms,id*484,0,484,484,0,0,724,724)
  c.restore()
  const lights=[[[367,308,84],[262,293,45],[613,290,46]],[[380,151,48],[652,264,60],[193,256,92]],[[449,202,64],[91,310,44],[640,324,57]]]
  for (const [x,y,r] of lights[id])glow(c,x,y,r,'#ffad3870',.75+.16*Math.sin(t*4+x)+.05*Math.cos(t*11))
  for(let i=0;i<34;i++){
    const x=130+(i*79)%460+Math.cos(t+i)*8,y=140+(i*67-9*t%330+330)%330
    sparkle(c,Math.round(x),Math.round(y),t*.33,i)
  }
  marker(c,s.route.at(-1),t)
  if(s.hover?.kind==='exit'||(s.actor&&dist(s.actor,gate)<105))glow(c,362,626,58,'#ffd68488')
  hero(c,s,[1.83,1.53,1.39][id])
}
export function render(ctx,s,v){
  const {region:r,house:id,actor:a,art,night,weather}=s,t=s.reduced?0:s.time
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.translate(-v.x,-v.y)
  if(s.indoor){indoor(ctx,s,v,t);ctx.restore();return}
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
  // Resample once per region, retaining exact world-pixel registration while panning.
  if(!art.terrain && typeof OffscreenCanvas==='function'){
    art.terrain=new OffscreenCanvas(768,512)
    const ground=art.terrain.getContext('2d')
    ground.imageSmoothingQuality='high'
    ground.drawImage(art.bg,0,0,768,512)
  }
  ctx.drawImage(art.terrain||art.bg,0,0,768,512);ctx.restore()
  flow(ctx,t,r)
  const depth=[]
  const add=(y,draw)=>depth.push({y,draw})
  if(id>=0)add(192,()=>drawBuilding(ctx,art.homes,id,t,a&&a.y<182&&a.x>107&&a.x<305))
  trail(ctx,s)
  fields.forEach(({x,y},i)=>{
    const b=s.beds?.[i]
    if(!b)return
    drawBed(ctx,x,y,r,b.wet,s.hover?.plot===i||s.selected===i)
    add(y,()=>{
      drawCrop(ctx,x,y,b.kind,b.phase,t)
      if(b.phase===3&&s.fx)sparkle(ctx,x+10,y-29,t*.52,i*2.7)
    })
  })
  for(const [type,x,y] of furniture(r))add(y,()=>drawProp(ctx,type,x,y,r,t))
  marker(ctx,s.route?.at(-1),t)
  if(a)add(a.y,()=>hero(ctx,s))
  depth.sort((a,b)=>a.y-b.y).forEach(p=>p.draw())
  if(night){
    ctx.fillStyle='#0e164d8c';ctx.fillRect(0,0,768,512)
    glow(ctx,590,60,78,'#60ecfa85')
    if(a)glow(ctx,a.x,a.y-12,46,'#ffce694d')
  }
  if(id>=0){
    for(const [index,[x,y]] of footprint(id).glows.entries()){
      const crystal=id===2&&index>=4
      const tint=crystal?'#75e5ff':'#ffb842'
      glow(ctx,x,y,night?26:13,tint+(night?'90':'47'),.89+.11*Math.sin(4*t+x))
      if(night)glow(ctx,x,y,7,crystal?'#c5fbffc9':'#ffe896cb')
    }
  }
  if(night)for(const [x,y] of [[618,275],[191,364]])glow(ctx,x,y,45,'#ffbc5aaf')
  ambient(ctx,{...v,t,weather,region:r,night})
  if(!s.reduced)burst(ctx,s)
  ctx.restore()
}

