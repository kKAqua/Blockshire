// The scene uses a fixed 2:1 projection. The woodland and river are original
// painted layers. The ground mesh controls admission and picking, while each
// building has its own transform, depth buffer and light sources.
const bounds=[-100,-213,3570,1920]
const lots=new Map(),facades=[...sites].sort((a,b)=>a.y-b.y)
const textures={},pool=makeWishingPool()
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const norm=([a,b],[x,y])=>Math.hypot(x-a,y-b)
const waitFrame=()=>new Promise(ok=>requestAnimationFrame(ok))
const optState={night:false,grid:false,labels:false,follow:false,grey:false,empty:false}
const hero={pos:[1110,925],dir:0,step:0,moving:false}
const propAt=(lot,x,y)=>{
 const a=Math.round(x-lot.left),b=Math.round(y-lot.top)
 if(a<0||b<0||a>=lot.w||b>=lot.h)return -1000
 return lot.depth[a+b*lot.w]
}
function orderedPlaza(selected){
 const items=[...facades,...scenery].sort((a,b)=>a.y-b.y)
 if(selected&&items.includes(selected))items.push(...items.splice(items.indexOf(selected),1))
 return items
}
function pickObject(x,y){
 for(const s of orderedPlaza(edit.active&&edit.selected).reverse()){
   if(s.kind?onFeature(s,x,y):propAt(lots.get(s),x,y)>-900)return s
 }
}
function buildingAt(x,y){
 if(!edit.active){
   const smith=sites.find(s=>s.id==='smithyard')
   if(smith){
     const [u,v]=smithClerkPoint(smith)
     if(Math.abs(x-u)<25&&y>v-71&&y<=v+3)return smith
   }
 }
 const s=pickObject(x,y)
 if(s&&!s.kind)return s
}
function patch(c,pts,color){
 c.beginPath()
 for(const point of pts)c.lineTo(...point)
 c.closePath();c.fillStyle=color;c.fill()
}
function shadeLot(c,site){
 const {a,b}=site
 for(let i=6;i>=0;i--){
   const r=a+2+i*1.7,d=b+3+i*1.7
   const vertices=[[-r,-d],[r,-d],[r,d],[-r,d]].map(([x,z])=>street(site,x,z))
   patch(c,vertices.map(([x,y])=>[x+i+6,y+i]),'rgba(56,26,44,.084)')
 }
 // Threshold cobbles are aligned to the local door, even on mirrored lots.
 const {dx,dz}=site,side=dx>dz
 let seed=site.index
 for(let row=0;row<(site.small?2:5);row++)for(let i=-2;i<=2;i++){
   seed=seed*48271%2147483647
   if(i*i+row>4&&(seed&3))continue
   const u=6.8*i+(row%2?3:0),v=2+4.9*row
   const slab=[[-3,-2],[2,-2],[3,-1],[3,1.6],[2,2],[-3,2]].map(([m,n])=>
     street(site,dx+(side?v+n:u+m),dz+(side?u+m:v+n)))
   patch(c,slab.map(([x,y])=>[x,y+2]),'#643a3688')
   patch(c,slab,['#c59369','#bc885f','#c7916b','#cc996e'][seed%4])
 }
}
let surface,walkLayer
function pave(){
 surface=makeCanvas(bounds[2],bounds[3])
 const c=surface.getContext('2d')
 c.drawImage(textures.ground,0,0)
 c.translate(-bounds[0],-bounds[1])
 paintPaving(c)
 for(const s of facades)shadeLot(c,s)
}
function mapGrid(c){
 if(!walkLayer){
   walkLayer=makeCanvas(bounds[2],bounds[3])
   const k=walkLayer.getContext('2d')
   k.translate(-bounds[0],-bounds[1])
   const mask=navigationMask(null)
   for(let i=0;i<mask.mask.length;i++)if(mask.mask[i]){
     const [x,y]=mask.point(i)
     k.fillStyle=mask.edges[i]?'#b2ffcfaa':'#39ceb92e'
     k.fillRect(x-5,y-5,10,10)
   }
   for(const site of sites){
     const {a,b}=site
     patch(k,[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>street(site,x,z)),'#ffa164a6')
     const [x,y]=door(site)
     k.fillStyle='#ffda74';k.fillRect(x-10,y-6,20,12)
   }
 }
 c.drawImage(walkLayer,bounds[0],bounds[1])
}
function glowSpot(c,x,y,r,color){
 const gradient=c.createRadialGradient(x,y,0,x,y,r)
 gradient.addColorStop(0,color);gradient.addColorStop(1,'rgba(255,142,57,0)')
 c.fillStyle=gradient;c.fillRect(x-r,y-r,r*2,r*2)
}
function lampPass(c){
 c.save()
 c.fillStyle='rgba(16,25,77,.52)';c.fillRect(...bounds)
 c.globalCompositeOperation='screen'
 for(const s of sites){
   const l=lots.get(s)
   for(const [x,y,z,r,p] of l.lights){
     const [a,b,d]=l.V([x,y,z])
     if(propAt(l,a+l.left,b+l.top)>d+r*.55)continue
     glowSpot(c,a+l.left,b+l.top,Math.min(125,r*s.scale*1.64),'rgba(255,156,66,'+Math.min(.65,p*.5)+')')
   }
   const [x,y]=edit.active?street(s,s.dx,s.dz):door(s);glowSpot(c,x,y-21,98,'#ffbd5f67')
 }
 for(const s of scenery)if(s.kind==='lamp')glowSpot(c,s.x+(s.face?-30:30),s.y-74,116,'#ffb942b0')
 for(const [x,y] of [[2078,610],[2429,615]])glowSpot(c,x,y,92,'#ffb94294')
 c.restore()
}
function chevron(c,x,y,k){
 c.save();c.translate(x,y);c.scale(k,k)
 patch(c,[[-9,-8],[0,-4],[9,-8],[9,-4],[0,4],[-9,-4]],'#402035')
 patch(c,[[-8,-8],[0,-5],[8,-8],[8,-5],[0,1],[-8,-5]],'#ffe181')
 c.restore()
}
function sign(c,txt,x,y,active=false){
 const k=Math.max(1,c.getTransform().a)
 c.save()
 c.translate(x,y);c.scale(1/k,1/k)
 c.font='bold 14px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle'
 const w=c.measureText(txt).width/2+10
 c.fillStyle=active?'#235948':'#0c1e26ef';c.strokeStyle=active?'#c6ffe2':'#d9ae6d'
 c.fillRect(-w,-13,2*w,26);c.lineWidth=1.4;c.strokeRect(-w,-13,2*w,26)
 c.fillStyle='#fff0c7';c.fillText(txt,0,-.5)
 c.restore()
}
function drawPath(c,way,project,scale){
 if(!way.length)return
 c.save();c.lineJoin='round';c.lineCap='round'
 c.setLineDash([.1,scale*7])
 c.lineWidth=scale*2.8;c.strokeStyle='#fff1aabb'
 c.beginPath()
 for(const p of [hero.pos,...way]){const [x,y]=project(p);c.lineTo(x,y)}
 c.stroke()
 c.restore()
 const [x,y]=project(way.at(-1))
 chevron(c,x,y,scale*.8)
}
const actorBuffer=makeCanvas(32,42)
function player(c,x,y,px,mask){
 const frame=hero.moving&&!reduced?2+Math.floor(hero.step)%8:0
 const k=actorBuffer.getContext('2d',{willReadFrequently:true})
 k.clearRect(0,0,32,42)
 k.drawImage(textures.walker,32*frame,42*hero.dir,32,42,0,0,32,42)
 if(mask&&!(location.protocol==='file:'&&!textures.walker.src.startsWith('data:'))){
   const img=k.getImageData(0,0,32,42)
   for(let i=0;i<32*42;i++)if(img.data[i*4+3]){
     const height=(39.5-Math.floor(i/32))*px
     if(mask(x+(i%32-15.5)*px,y-height,height))img.data[i*4+3]=64
   }
   k.putImageData(img,0,0)
 }
 c.fillStyle='#26172857';c.beginPath();c.ellipse(x,y,10*px,4*px,0,0,Math.PI*2);c.fill()
 c.drawImage(actorBuffer,Math.round(x-16*px),Math.round(y-40*px),32*px,42*px)
}
function drawPlaza(c,time,way=[],hover=null,printing=false){
 const {night,grid,labels}=optState
 c.imageSmoothingEnabled=false
 const arranging=edit.active&&!printing
 c.drawImage(arranging?textures.ground:surface,...bounds)
 if(arranging){
   paintPaving(c)
   for(const s of facades)shadeLot(c,s)
   drawLots(c)
 }
 plazaRipples(c,time,night?.9:0)
 const fountain=scenery.find(s=>s.kind==='pool')
 const [x,y]=hero.pos
 const hidden=[]
 const selected=arranging&&edit.selected
 const covers=[]
 for(const s of orderedPlaza(selected)){
   if(s.kind){
     const behind=!arranging&&y<s.y&&onFeature(s,x,y-35)
     c.globalAlpha=s===selected?(edit.problem?.6:1):behind?.55:selected?.8:1
     featurePaint(c,s,time)
     if(behind)covers.push(s)
     continue
   }
   const l=lots.get(s)
   const z=(y-s.y)*2*Math.sqrt(.75)/s.scale
   const inLot=x>l.left-25&&x<l.left+l.w+25&&y>l.top&&y<l.top+l.h+85
   const behind=inLot&&propAt(l,x,y-31)>z+12
   const tint=s===selected?(edit.problem ? .66 : .96):(selected ? .77 : 1)
   c.globalAlpha=arranging?tint:(grid&&!printing ? .41 : behind ? .49 : 1)
   c.drawImage(l.canvas,l.left,l.top)
   if(hover===s&&!printing){
     c.save();c.globalAlpha=.19;c.globalCompositeOperation='screen'
     c.drawImage(l.canvas,l.left,l.top);c.restore()
   }
   if(inLot)hidden.push([l,z,s.scale])
 }
 c.globalAlpha=1
 if(grid&&!printing&&!arranging)mapGrid(c)
 if(!printing&&!arranging)drawPath(c,way,p=>p,2)
 const smith=!arranging&&sites.find(s=>s.id==='smithyard')
 const clerk=smith&&smithClerkPoint(smith)
 if(clerk&&clerk[1]<=y)paintSmithClerk(c,...clerk,reduced?0:time)
 if(!arranging)player(c,x,y,2,(u,v,h)=>covers.some(s=>onFeature(s,u,v))||hidden.some(([lot,z,s])=>propAt(lot,u,v)>z+h/(2*s*Math.sqrt(.75))+4))
 if(clerk&&clerk[1]>y)paintSmithClerk(c,...clerk,reduced?0:time)
 c.drawImage(textures.rail,2010,575)
 if(night)lampPass(c)
 c.save();c.translate(fountain.x-1156,fountain.y-680);pool.lights(c,time,night?1:0);c.restore()
 if(arranging){highlightLot(c);paintCursor(c,time);return}
 if(!printing){
   if(!way.length)chevron(c,x,y-79+Math.sin(time*3)*3,1.75)
   for(const s of sites)if(labels||hover===s){
     const [u,v]=door(s)
     sign(c,s.name,u,v+19,hover===s)
   }
 }
}
// Re-evaluate the apprentice when a lot, obstacle or rotation changes.
// The goods table's interaction tile stays clear for the customer.
const clerkPoints=new WeakMap()
function smithClerkPoint(site){
 const grid=navigationMask(null)
 if(clerkPoints.has(grid))return clerkPoints.get(grid)
 const entry=door(site)
 const choices=[[49,27],[-49,29],[54,14],[-51,14],[37,42],[-37,42],[0,50],[55,-9],[-55,-9]]
 const points=choices.map(([dx,dy])=>[entry[0]+dx,entry[1]+dy])
   .filter(p=>walkable(...p)&&visibleStep(entry,p))
 const visible=([x,y])=>{
   for(const [u,v] of [[0,0],[0,-22],[0,-44],[-14,-54],[14,-54],[0,-68]]){
     for(const lot of lots.values())if(propAt(lot,x+u,y+v)>-900)return false
     if(scenery.some(s=>s.y>y&&onFeature(s,x+u,y+v)))return false
   }
   return true
 }
 const point=points.find(visible)||points[0]||entry
 clerkPoints.set(grid,point)
 return point
}
function roomPoint(v,[x,z]){return v.V([x,0,z])}
function floorAt(v,x,y){
 const u=(x-v.ox)/v.s,b=2*(y-v.oy)/v.s,theta=(v.turn+.5)*Math.PI/2
 return [u*Math.cos(theta)+b*Math.sin(theta),-u*Math.sin(theta)+b*Math.cos(theta)]
}
function roomStops(v){
 const up=v.upper
 const stops=[{target:up?roomPlan.top:roomPlan.bottom,anchor:up?[136,10,-96]:[144,21,-65],kind:'stair',label:up?'下楼':'上楼'}]
 if(!up)stops.push({target:roomPlan.entry,anchor:[28,0,108],kind:'exit',label:'出门'})
 if(v.host){
   const {pos:[x,z],target,name}=v.host
   stops.push({target,anchor:[x,34,z],kind:v.maid?'maid':'merchant',label:name})
 }
 return stops
}
function drawRoom(c,v,t,way,flight){
 paintHost(v,t,reduced)
 c.drawImage(v.canvas,0,0)
 drawPath(c,way,p=>roomPoint(v,p),v.s*.43)
 const q=flight?(flight.up?flight.progress:1-flight.progress):0
 const [x,y,z]=flight?v.V([139+4*Math.min(1,q*5),Math.floor(q*16)*4,-53-52*q]):roomPoint(v,hero.pos)
 player(c,x,y,v.s*.77,(a,b,h)=>{
   const depth=z+h/(v.s*Math.sqrt(3))
   return v.depth[Math.floor(b)*v.w+Math.floor(a)]>depth+3.5||hostCovers(v,a,b,depth)
 })
 if(flight)return
 for(const stop of roomStops(v)){
   const [a,b]=v.V(stop.anchor)
   if(stop.kind==='maid'||stop.kind==='merchant')continue
   chevron(c,a,b+Math.sin(t*3)*3,1.45)
 }
}
