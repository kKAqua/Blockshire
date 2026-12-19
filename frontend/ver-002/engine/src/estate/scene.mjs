import {destinationMarker} from '../interior.mjs'
import {roomUnit,roomLeft} from './layout.mjs'
import {loadCast,drawGenesis} from '../genesis.mjs'
import {asset} from '../paths.mjs'
import {landscape} from './architecture.mjs'
import {drawPassages} from './passage.mjs'
import {nature} from './nature.mjs'
import {roomFor} from './rooms.mjs'
import {fields,footprint,furniture,terrains} from './geometry.mjs'
import {drawBed,drawCrop,drawProduce} from './field.mjs'
import {drawProp} from './props.mjs'
import {ambient,flow} from './ambient.mjs'
import {paintRanch} from './ranch-scene.mjs'

const cache=new Map()
export function imageFor(path){
  if(!cache.has(path)){
    const img=new Image()
    img.src=asset(path)
    cache.set(path,img.decode().then(()=>img).catch(e=>{cache.delete(path);throw e}))
  }
  return cache.get(path)
}
export async function loadScene(region,character,load=imageFor,house=0){
  // The path belongs to the terrain, even on an unbuilt farm.
  const ground='estate/'+terrains[region]+'.webp'
  const board=['cabin-','hall-','tree-'][house]
  const [terrain,home,sprite]=await Promise.all([
    load(ground),
    board?load('estate/'+board+terrains[region]+'.webp'):null,
    character<0?null:loadCast(load)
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
  if(!s.heroHidden&&s.actor&&s.art.sprite)drawGenesis(ctx,s.art.sprite,s.character,s.actor,s.time,s.heroScale===undefined?scale:s.actorScale,s.reduced)
}
// The front rail is painted into the scene. Restore its silhouette only
// while the player is on the balcony, so the boots stay behind the rail.
function rail(ctx,s){
  if(s.customBG||!s.climbing||s.actor.y>144||s.actor.x<77)return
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
function roomLights(c,s,room,t){
  c.save()
  if(s.night){
    c.fillStyle='#160f3563'
    c.fillRect(roomLeft,0,768*roomUnit,470)
  }
  c.globalCompositeOperation='lighter'
  for(const [i,[u,v,radius,kind]] of room.lights.entries()){
    const item=s.stageItems?.[i]
    if(item?.hidden)continue
    const x=item?.x??u,y=item?.y??v,r=radius*(item?.scale??1)
    const cold=kind==='blue'||kind==='moon'
    const flicker=cold?Math.sin(t*1.6+x)*.018:Math.sin(t*8+x)*.04+Math.sin(t*13+y)*.034
    const outer=cold?'#70befb':'#ff9232',inner=cold?'#b6e5ff':'#ffcb64'
    glow(c,x,y,r,outer,(s.night ? .28 : kind==='fire' ? .17 : .11)+flicker)
    glow(c,x,y,r*.36,inner,.13-flicker)
    if(kind==='fire'&&!s.reduced){
      c.save()
      c.translate(x,y)
      c.scale(r/70,r/70)
      for(let j=0;j<8;j++){
        const life=(t*(.45+j*.08)+j*.33)%1
        c.globalAlpha=.7*Math.sin(life*Math.PI)
        c.fillStyle='#ffae53'
        c.fillRect(Math.floor(-10+j*3+Math.sin(5*life+j)*3),Math.floor(6-26*life),1,1.8)
      }
      c.restore()
    }
  }
  if(!s.reduced){
    c.translate(roomLeft,0);c.scale(roomUnit,roomUnit)
    for(let i=0;i<48;i++){
      const p=(t*.105+i*.618)%1
      c.globalAlpha=.38*Math.sin(p*Math.PI)
      c.fillStyle='#ffe9bc'
      c.fillRect(121+(i*83)%537+Math.cos(i+3*p)*5,145+i*37%330-87*p,1.1,1.1)
    }
  }
  c.restore()
}
function indoor(c,s,v,t){
  const room=roomFor(s),a=s.actor
  c.fillStyle='#100c20'
  c.fillRect(v.x-1,v.y-1,v.w+2,v.h+2)
  c.imageSmoothingEnabled=true
  function scenery(){
    if(s.customBG)c.drawImage(s.customBG,0,0,836,470)
    else c.drawImage(s.art.rooms,roomLeft,0,768*roomUnit,470)
    roomLights(c,s,room,t)
  }
  scenery()
  drawPassages(c,s,v,t)
  const goal=s.route.at(-1)
  if(goal)destinationMarker(c,goal.x,goal.y,roomUnit)
  hero(c,s,v.actorScale??s.actorScale??1)
  // A foreground silhouette is only restored where a prop can cover the
  // player. Its lighting uses the same timestamp, so an edge cannot flicker.
  if(!s.customBG&&a&&!s.heroHidden)for(const [depth,poly] of room.front){
    if(a.y>=depth)continue
    const reach=20*s.actorScale
    if(poly.every(([x])=>x<a.x-reach)||poly.every(([x])=>x>a.x+reach)||poly.every(([,y])=>y>a.y+3))continue
    c.save();c.beginPath()
    for(const [x,y] of poly)c.lineTo(x,y)
    c.closePath();c.clip();scenery();c.restore()
  }
  if(!s.customBG){
    c.fillStyle='#2f214714'
    c.fillRect(v.x,v.y,v.w,v.h)
  }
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
  ctx.drawImage(s.customBG??art.bg,0,0,768,512)
  const home=id>=0&&!s.customBG?footprint(id,r):null
  if(!s.customBG&&!s.reduced)nature(ctx,{region:r,t,view:v,bg:art.bg,weather,garden:home?.garden})
  if(!s.customBG)flow(ctx,t,r)
  const depth=[]
  const add=(y,draw)=>depth.push({y,draw})
  if(home?.chimney)smoke(ctx,...home.chimney,t,1)
  trail(ctx,s)
  const plots=s.plotCenters??fields,scale=s.bedScale??1
  plots.forEach(({x,y},i)=>{
    const b=s.beds?.[i]
    if(!b)return
    const {x:u,y:v}=fields[i]
    const layer=fn=>{
      if(x===u&&y===v&&scale===1)return fn()
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.translate(-u,-v)
      fn()
      ctx.restore()
    }
    layer(()=>drawBed(ctx,u,v,r,b.wet,s.hover?.plot===i||s.selected===i))
    add(y,()=>layer(()=>{
      drawCrop(ctx,u,v,b.kind,b.phase,t)
      if(b.phase===3&&s.fx)sparkle(ctx,u+10,v-29,t*.52,i*2.7)
    }))
  })
  for(const [type,x,y,,,scale=1] of s.furnishings??furniture(r,id))add(y,()=>{
    if(scale===1)return drawProp(ctx,type,x,y,r,t)
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale)
    drawProp(ctx,type,0,0,r,t)
    ctx.restore()
  })
  if(!s.climbing)marker(ctx,s.route?.at(-1),t)
  if(a)add(a.y,()=>hero(ctx,s))
  depth.sort((a,b)=>a.y-b.y).forEach(p=>p.draw())
  rail(ctx,s)
  if(night){
    ctx.fillStyle='#0e164d8c';ctx.fillRect(0,0,768,512)
    if(a&&!s.heroHidden)glow(ctx,a.x,a.y-12,46,'#ffce694d')
  }
  if(home){
    for(const [x,y,crystal] of home.glows){
      const tint=crystal?'#75e5ff':'#ffb842'
      glow(ctx,x,y,night?26:13,tint+(night?'90':'47'),.89+.11*Math.sin(4*t+x))
      if(night)glow(ctx,x,y,7,crystal?'#c5fbffc9':'#ffe896cb')
    }
  }
  if(night)for(const [kind,x,y,,,scale=1] of s.furnishings??furniture(r,id)){
    if(kind==='lantern')glow(ctx,x,y-31*scale,45*scale,'#ffbc5aaf')
  }
  ambient(ctx,{...v,t,weather,region:r,night})
  if(!s.reduced)burst(ctx,s)
  ctx.restore()
}
