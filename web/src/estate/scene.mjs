import {landscape} from './architecture.mjs'
import {drawPassages} from './passage.mjs'
import {nature} from './nature.mjs'
import {roomFor} from './rooms.mjs'
import {actors,fields,footprint,furniture,terrains} from './geometry.mjs'
import {drawBed,drawCrop,drawProduce} from './field.mjs'
import {drawProp} from './props.mjs'
import {ambient,flow} from './ambient.mjs'
import {paintRanch} from './ranch-scene.mjs'

const cache=new Map()
const assetRoot=new URL('../../art/',import.meta.url)
export function imageFor(path){
  if(!cache.has(path)){
    const img=new Image()
    const url=new URL(path,assetRoot)
    if(path.startsWith('estate/hall-'))url.searchParams.set('v','11')
    if(terrains.some(name=>path==='estate/'+name+'.webp'))url.searchParams.set('v','12')
    img.src=url.href
    cache.set(path,img.decode().then(()=>img).catch(e=>{cache.delete(path);throw e}))
  }
  return cache.get(path)
}
export async function loadScene(region,character,load=imageFor,house=0){
  // The path belongs to the terrain, even on an unbuilt farm.
  const ground='estate/'+terrains[region]+'.webp'
  const board=['cabin-','hall-','tree-'][house]
  const [terrain,home,...sprite]=await Promise.all([
    load(ground),
    board?load('estate/'+board+terrains[region]+'.webp'):null,
    ...['front','side','back'].map(side=>character<0?null:load('characters/'+actors[character].toLowerCase()+'/'+side+'.png'))
  ])
  return {bg:home?landscape(home,house,region,terrain):terrain,rooms:null,sprite}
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
// The front rail is painted into the scene. Restore its silhouette only
// while the player is on the balcony, so the boots stay behind the rail.
function rail(ctx,s){
  if(!s.climbing||s.actor.y>144||s.actor.x<77)return
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(92,127)
  ctx.lineTo(123,127)
  ctx.lineTo(213,89)
  ctx.lineTo(214,113)
  ctx.lineTo(123,154)
  ctx.lineTo(92,147)
  ctx.closePath()
  ctx.clip()
  ctx.drawImage(s.art.bg,0,0,768,512)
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
function hearth(c,x,y,t){
  // Tiny stepping tongues over the lit centre of the fire, with drifting sparks.
  c.save()
  for(let i=0;i<9;i++){
    const phase=t*5.2+i*8,q=(Math.sin(phase)+1)*.5
    const height=3+Math.round(q*7+Math.sin(t*7.2+i*2.2)*2)
    const u=x-12+i*3,v=y+5+Math.round(Math.cos(i*2)*3)
    c.fillStyle=i%3?'#ff932c':'#ff7025'
    c.globalAlpha=.66
    c.fillRect(u,v-height,4,height+4)
    c.fillRect(u+Math.round(Math.sin(phase)*2),v-height-3,3,4)
    c.fillStyle='#ffda4d';c.globalAlpha=.88
    c.fillRect(u,v-Math.round(height*.58),3,Math.round(height*.58)+1)
  }
  for(let i=0;i<8;i++){
    const life=(t*(.51+i*.037)+i*.421)%1
    c.globalAlpha=Math.sin(life*Math.PI)*.86
    c.fillStyle='#ffd263'
    c.fillRect(Math.round(x-12+i*3+Math.sin(t*4+i)*5),Math.round(y-5-life*38),1.5,2)
  }
  c.restore()
}
function indoor(c,s,v,t){
  const room=roomFor(s)
  c.drawImage(s.art.rooms,0,0,836,470)
  for(const [x,y,r,type] of room.lights){
    const cold=type==='blue'||type==='moon'
    const pulse=.85+.09*Math.sin(t*(cold?1.6:5.2)+x)+.065*Math.sin(t*(cold?2:13)+y)
    if(type==='fire')hearth(c,x,y,t)
    if(type==='wax'){
      c.fillStyle='#ffe785'
      c.fillRect(x,y-2-Math.round(Math.sin(t*6+x)),2,4)
    }
    glow(c,x,y,r,cold?'#74d5ff60':type==='fire'?'#ff812682':'#ffaf4457',pulse)
    if(type==='fire')glow(c,x-9,y+41,108,'#ff8c4037',pulse)
  }
  if(!s.reduced)for(let i=0;i<26;i++){
    const a=i*7.3
    c.fillStyle='#fee4ad'
    c.globalAlpha=.23+.22*Math.sin(t*2+a)
    c.fillRect(Math.round(80+(i*113)%680+Math.cos(t*.86+a)*12),Math.round(39+((i*71-8*t%240+240)%240)),1.5,1.5)
  }
  c.globalAlpha=1
  drawPassages(c,s,v,t)
  marker(c,s.route.at(-1),t)
  hero(c,s,v.actorScale??s.actorScale??1)
}
export function render(ctx,s,v){
  const {region:r,house:id,actor:a,art,night,weather}=s,t=s.reduced?0:s.time
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.translate(-v.x,-v.y)
  if(s.indoor){indoor(ctx,s,v,t);ctx.restore();return}
  if(s.ranch){
    paintRanch(ctx,s,v,t,{hero,trail,glow,marker,ambient})
    ctx.restore();return
  }
  // The lossless board is exactly 2 source pixels per world unit. Never
  // flatten it into the older single-density, interpolated background.
  ctx.drawImage(art.bg,0,0,768,512)
  const home=id>=0?footprint(id,r):null
  if(!s.reduced)nature(ctx,{region:r,t,view:v,bg:art.bg,weather,garden:home?.garden})
  flow(ctx,t,r)
  const depth=[]
  const add=(y,draw)=>depth.push({y,draw})
  if(home?.chimney)smoke(ctx,...home.chimney,t,1)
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
  for(const [type,x,y] of furniture(r,id))add(y,()=>drawProp(ctx,type,x,y,r,t))
  if(!s.climbing)marker(ctx,s.route?.at(-1),t)
  if(a)add(a.y,()=>hero(ctx,s))
  depth.sort((a,b)=>a.y-b.y).forEach(p=>p.draw())
  rail(ctx,s)
  if(night){
    ctx.fillStyle='#0e164d8c';ctx.fillRect(0,0,768,512)
    if(a)glow(ctx,a.x,a.y-12,46,'#ffce694d')
  }
  if(id>=0){
    for(const [x,y,crystal] of home.glows){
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
