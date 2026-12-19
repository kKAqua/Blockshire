import {drawGenesis,loadCast} from './genesis.mjs'
const c=document.querySelector('canvas'),ctx=c.getContext('2d')
async function image(file){
 const a=new Image();a.src=BS.art(file);await a.decode();return a
}
const cast=await loadCast(image)
const {w,h}=BS.scene,keys=new Set()
let hero=BS.loadout.hero,a={x:0,y:0,face:'front',walk:false,stride:0},target,background,stamp=0
function valid(x,y){
 return x>=8&&y>=8&&x<=w-8&&y<=h-3&&!BS.scene.layers.some(n=>n.type==='wall'&&BS.visible(n.id)&&x>n.x-n.w/2&&x<n.x+n.w/2&&y>n.y-n.h&&y<n.y)
}
function spawn(){
 const p=BS.settings.spawn||{x:w*.5,y:h*.61}
 a.x=p.x;a.y=p.y
}
async function update(){
 const id=++stamp
 if(!BS.preview)spawn()
 const bg=BS.settings.background||BS.scene.art
 if(bg){
   try{const im=await image(bg);if(id===stamp)background=im}catch{background=null}
 }else background=null
}
spawn();await update()
BS.runtime={valid,update,hero(id){hero=id}}
function press(e,held){
 if(!BS.preview||e.ctrlKey||e.metaKey||e.altKey)return
 if(!/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code))return
 e.preventDefault()
 if(held){target=null;keys.add(e.code)}else keys.delete(e.code)
}
window.addEventListener('keydown',e=>press(e,true))
window.addEventListener('keyup',e=>press(e,false))
window.addEventListener('blur',()=>keys.clear())
c.addEventListener('pointerdown',e=>{
 const r=c.getBoundingClientRect()
 target={x:(e.clientX-r.x)*w/r.width,y:(e.clientY-r.y)*h/r.height}
 c.focus()
})
let last=0
function frame(now){
 const dt=last?Math.min(.06,(now-last)*.001):0;last=now
 const down=(k,l)=>Number(keys.has(k)||keys.has(l))
 const step=dt*(down('ShiftLeft','ShiftRight')?170:100)
 let x=0,y=0
 if(BS.preview){
   x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');y=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')
   if(target){x=target.x-a.x;y=target.y-a.y}
 }
 const d=Math.hypot(x,y),speed=target?Math.min(step,d):step
 a.walk=false
 if(d){
   const ox=a.x,oy=a.y
   for(let dist=0;dist<speed;dist+=1){
     const dx=x/d*Math.min(1,speed-dist),dy=y/d*Math.min(1,speed-dist)
     if(valid(a.x+dx,a.y))a.x+=dx
     if(valid(a.x,a.y+dy))a.y+=dy
   }
   a.face=Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'front':'back'
   const moved=Math.hypot(a.x-ox,a.y-oy)
   a.stride+=moved;a.walk=moved>.005
   if(!a.walk||d<=step&&target)target=null
 }else target=null
 if(c.width!==w*2||c.height!==h*2){c.width=w*2;c.height=h*2}
 ctx.setTransform(2,0,0,2,0,0);ctx.imageSmoothingEnabled=false
 ctx.fillStyle=BS.settings.color||'#334b48';ctx.fillRect(0,0,w,h)
 if(background)ctx.drawImage(background,0,0,w,h)
 BS.world({x:0,y:0,w,h,actor:a,baseScale:1,props:[]})
 if(BS.visible('hero'))drawGenesis(ctx,cast,hero,a,now/1000,BS.settings.heroScale)
 if(BS.settings.night){ctx.fillStyle='#18145177';ctx.fillRect(0,0,w,h)}
 requestAnimationFrame(frame)
}
frame(performance.now());BS.ready()
