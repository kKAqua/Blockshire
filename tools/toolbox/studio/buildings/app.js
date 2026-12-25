// Review mode is intentionally independent of wallet and transaction state.
const el=id=>document.getElementById(id)
const display=el('scene'),paint=display.getContext('2d',{alpha:false})
const ui={mode:'plaza',site:null,turn:0,v:null,hover:null,way:[],arrival:null,ready:false,published:false}
const cam={x:1685,y:747,k:1,zoom:1,panX:0,panY:0,anchor:null}
const indoorCam={wide:true,zoom:1,arrival:false,transition:null}
function setIndoorView(wide){
 indoorCam.arrival=false
 indoorCam.wide=wide
 indoorCam.transition=reduced?null:{start:performance.now(),k:cam.k,x:cam.x,y:cam.y}
 reposition();updateControls()
}
const keys=new Set()
const mapMode=()=>ui.mode==='plaza'
const isInside=()=>ui.mode==='ground'||ui.mode==='upper'
const roomView=()=>isInside()?ui.v:null
let noticeTimeout
function notify(t,delay=2400){
 clearTimeout(noticeTimeout);el('status').textContent=t;el('status').hidden=false
 noticeTimeout=setTimeout(()=>el('status').hidden=true,delay)
}
function cancelWalk(){
 ui.way=[];ui.arrival=null;hero.moving=false;keys.clear();ui.flight=null
}
function walkTo(point,arrive=null){
 cancelWalk()
 const room=roomView()
 ui.way=route(hero.pos,point,room)
 ui.arrival=arrive
 const last=ui.way.at(-1)||hero.pos
 if(arrive&&norm(last,point)>(room?9:32)){
   ui.arrival=null;notify('这里暂时走不到')
 }
 if(!ui.way.length)finishWalk()
}
function finishWalk(){
 const cb=ui.arrival
 ui.arrival=null;hero.moving=false
 if(cb)cb()
}
function step(dt){
 if(edit.active)return
 if(!mapMode()&&!isInside())return
 if(ui.flight){
   const f=ui.flight
   f.progress=Math.min(1,f.progress+dt*1.05)
   hero.step+=dt*12
   if(f.progress===1){
     ui.flight=null
     if(f.up)showSite(ui.site,'upper',ui.turn,true)
     else{hero.pos=roomPlan.bottom;hero.moving=false}
   }
   return
 }
 const v=roomView()
 const has=(a,b)=>+(keys.has(a)||keys.has(b))
 const dx=has('d','arrowright')-has('a','arrowleft'),dy=has('s','arrowdown')-has('w','arrowup')
 const speed=v?39:320,remain=speed*dt,prev=hero.pos
 if(dx||dy){
   ui.way=[];ui.arrival=null
   let [u,b]=v?floorAt(v,v.ox+dx*v.s,v.oy+dy*v.s):[dx,dy]
   const f=remain/Math.hypot(u,b)
   for(const [a,z] of [[u*f,b*f],[u*f,0],[0,b*f]]){
     if(!a&&!z)continue
     const p=[prev[0]+a,prev[1]+z]
     if(walkable(...p,v)&&visibleStep(prev,p,v)){hero.pos=p;break}
   }
 }else if(ui.way.length){
   let dist=remain
   while(ui.way.length&&dist>0){
     const d=norm(hero.pos,ui.way[0])
     if(d>dist){hero.pos=hero.pos.map((x,i)=>x+(ui.way[0][i]-x)*dist/d);break}
     dist-=d;hero.pos=ui.way.shift()
   }
   if(!ui.way.length){finishWalk();return}
 }
 if(v&&indoorCam.arrival&&prev!==hero.pos)setIndoorView(false)
 const d=norm(prev,hero.pos)
 hero.moving=d>.001
 if(hero.moving){
   hero.step+=d/(v?4:20)
   const [a,b]=v?roomPoint(v,prev):prev,[x,y]=v?roomPoint(v,hero.pos):hero.pos
   hero.dir=Math.abs(x-a)>Math.abs(y-b)*1.25?(x<a?1:3):(y<b?2:0)
 }
}
function handleStop(stop){
 if(stop.kind==='stair'){
   const up=ui.mode==='ground'
   if(!up||reduced)showSite(ui.site,up?'upper':'ground',ui.turn,true)
   if(!reduced){
     ui.flight={progress:0,up};hero.moving=true
     hero.dir=(up?[3,0,1,2]:[1,2,3,0])[ui.turn]
   }
 }
 else if(stop.kind==='exit')returnStreet()
 else if(stop.kind==='maid'||stop.kind==='merchant')notify(ui.site.name+' · '+stop.label+'在一楼接待客人。预览内不发起交易。',3400)
}
function goBuilding(s){
 const d=door(s)
 walkTo(d,()=>showSite(s,s.small?'outside':'ground',s.small?cameraTurn(s):0))
}
function updateControls(){
 if(edit.active){updatePlanPanel();return}
 const map=mapMode(),inside=isInside(),site=ui.site
 for(const id of ['maptools','controls','exportPlan'])el(id).hidden=!map
 for(const id of ['views','options','back','notes'])el(id).hidden=map
 el('frame').className=map?'':inside?'indoor':'model'
 el('controls').hidden=!(map||inside)
 el('roomZoom').hidden=el('shell').hidden=!inside
 el('roomZoom').textContent=indoorCam.wide?'跟随人物':'室内全景'
 el('roomZoom').classList.toggle('on',indoorCam.wide)
 for(const id of ['labels','night','grid','follow','shell','clay','wide']){
   const active=id==='wide'?!optState.follow&&cam.zoom===1:id==='shell'?optState.empty:id==='clay'?optState.grey:optState[id]
   el(id).classList.toggle('on',active);el(id).setAttribute('aria-pressed',String(active))
 }
 for(const b of el('catalog').children)b.classList.toggle('on',b.dataset.id===site?.id)
 for(const b of el('views').children){
   b.classList.toggle('on',b.dataset.mode===ui.mode)
   b.hidden=!!(site?.small&&['ground','upper'].includes(b.dataset.mode))
 }
 el('angle').textContent=Math.round(ui.turn*90)+'°'
 el('modelAngle').hidden=map||inside
 el('modelAngle').value=Math.round(ui.turn*90)
 el('area').textContent=map?(ui.published&&publishedPlan!==initialPlan?'广场定稿':'河畔广场'):site.name
 el('sub').textContent=map?'RIVER MARKET':site.title.toUpperCase()
 el('hint').textContent=map?(optState.grid?'绿色为可行走区域，金色为入口，橙色为建筑占地。':'点击地面行走，点击建筑前往。方向键移动，E 互动，滚轮缩放。'):inside?
   '点击地面行走，滚轮缩放。点楼梯换层，E 互动。':site.note
 el('save').textContent=map?'导出全景图':'导出拆分图'
 el('act').hidden=map||site?.small
 el('act').textContent=inside?(ui.mode==='upper'?'走下楼梯':'走上楼梯'):'进入一楼'
 el('act').onclick=()=>{
   if(ui.flight)return
   if(!inside)return showSite(site,'ground',ui.turn)
   const stop=roomStops(ui.v)[0]
   walkTo(stop.target,()=>handleStop(stop))
 }
}
function reposition(){
 const w=display.width,h=display.height
 if(!ui.ready)return
 if(mapMode()){
   const [a,b,W,H]=bounds
   const fit=Math.min(w/W,h/H)
   const k=optState.follow?Math.max(fit*1.6,Math.min(w/820,h/650),Math.min(h/H*1.6,w/580))*cam.zoom:fit*cam.zoom
   const centre=optState.follow?hero.pos:cam.anchor||[a+W/2,b+H/2]
   const limit=(p,lo,range,width)=>range<=width?lo+range/2:clamp(p,lo+width/2,lo+range-width/2)
   cam.x=limit(centre[0]+cam.panX,a,W,w/k)
   cam.y=limit(centre[1]+cam.panY,b,H,h/k)
   cam.k=k
 }else if(isInside()){
   const v=ui.v,wide=.96*Math.min(w/v.w,h/v.h)
   const follow=clamp(Math.min(w/1030,h/780),.48,1.65)*indoorCam.zoom
   cam.k=indoorCam.wide?wide:Math.max(wide,follow)
   const [x,y]=roomPoint(v,hero.pos)
   // Follow the player's torso, staying within the room at its far edges.
   const constrain=(at,n,p)=>p>=n?n/2:clamp(at,p/2,n-p/2)
   cam.x=constrain(x,v.w,w/cam.k)
   cam.y=constrain(y-13*v.s,v.h,h/cam.k)
   if(indoorCam.transition){
     const from=indoorCam.transition,p=clamp((performance.now()-from.start)/520,0,1)
     const k=p*p*(3-2*p)
     for(const key of ['k','x','y'])cam[key]=from[key]+k*(cam[key]-from[key])
     if(p===1)indoorCam.transition=null
   }
 }else{
   cam.x=ui.v.w/2;cam.y=ui.v.h/2
   cam.k=Math.min(w/ui.v.w,h/ui.v.h)
 }
}
function resize(){
 const {width,height}=display.getBoundingClientRect()
 display.width=Math.max(1,Math.round(width));display.height=Math.max(1,Math.round(height))
 reposition()
}
function refresh(){
 const map=mapMode()
 if(!map){
   ui.v=renderSite(ui.site,ui.mode,ui.turn,{w:1056,h:790,grey:optState.grey,empty:optState.empty})
   ui.v.upper=ui.mode==='upper'
   if(isInside()&&!walkable(...hero.pos,ui.v))hero.pos=ui.v.upper?roomPlan.top:roomPlan.entry
 }
 updateControls()
 resize()
}
function openView(s,mode,turn,fromStair=false){
 const map=mode==='plaza',same=ui.site===s&&ui.mode===mode
 const previous=ui.site
 cancelWalk()
 el('status').hidden=true
 document.body.classList.remove('open')
 Object.assign(ui,{mode,site:s,turn,hover:null})
 indoorCam.transition=null
 if(map){
   if(previous)hero.pos=door(previous)
   hero.dir=0
 }else if(!same){
   optState.empty=optState.grey=false
   hero.pos=mode==='upper'?roomPlan.top:fromStair?roomPlan.bottom:roomPlan.entry
   hero.dir=mode==='upper'?1:2
 }
 refresh()
 display.focus({preventScroll:true})
}
function showSite(s,mode='outside',turn=0,fromStair=false,remember=true){
 if(!ui.ready||!s)return
 if(s.small&&['ground','upper'].includes(mode))mode='outside'
 if(mode==='ground'||mode==='upper'){
   if(!isInside()||s!==ui.site||!fromStair&&mode!==ui.mode){indoorCam.wide=true;indoorCam.arrival=true;indoorCam.zoom=1}
   turn=Math.round(turn)&3
 }
 openView(s,mode,turn,fromStair)
 if(remember)saveHash(s.id+'/'+mode+'/'+turn)
}
function returnStreet(wide=false){
 if(!ui.ready)return
 if(wide)overview()
 openView(null,'plaza',0)
 saveHash(ui.published?'published':'plaza')
}
function saveHash(route){
 try{history.replaceState(null,'','#'+route)}catch{}
}
const inEditor=parent!==window&&new URLSearchParams(location.search).get('workspace')==='editor'
if(inEditor){
 document.body.classList.add('in-editor')
 document.title='BlockShire Editor · 广场布置'
 document.querySelector('h1').textContent='广场布置'
 el('storePlan').title='保存到本机，再点上方的「试玩本机布局」'
}else{
 el('arrange').textContent='去 Editor 布置 ↗'
 el('arrange').title='在场景制作中布置建筑、景物和石板路'
}
function editorLayout(hash){
 const target=new URL('../../../editor/?version=004&view=design&scene=layout',location.href)
 target.hash=hash
 return target.href
}
function resumeLayout(){
 if(inEditor&&!edit.active&&ui.ready)startPlan()
}
function restore(){
 const [id,mode,turn]=location.hash.slice(1).split('/')
 if(!inEditor&&(id==='arrange'||id==='layout'))return location.replace(editorLayout(location.hash))
 if(edit.active){saveHash('arrange');return}
 // A hash-only navigation need not reload the page. Rebuild picking, shadows
 // and the player location together when switching to or from the preview.
 if(ui.published!==(id==='published')){
   ui.published=id==='published'
   loadPlan(ui.published)
   sites.forEach(ensureLot)
   pave()
   hero.pos=[...plazaEntry]
 }
 if(id==='arrange'||id==='layout'){
   try{startPlan(id==='layout'?parseShare(mode):null);return}
   catch(err){
     if(edit.active)finishPlan(false)
     else returnStreet(true)
     notify(err.message||'此布局链接无效',4200);return
   }
 }
 const s=sites.find(site=>site.id===id)
 if(s)showSite(s,['outside','exploded','ground','upper'].includes(mode)?mode:'outside',Number.isFinite(+turn)&&+turn>=0&&+turn<4?+turn:0,false,false)
 else returnStreet(true)
}
function overhead(){
 return display.width/3570<.16
}
function overview(follow=false){
 optState.follow=follow
 Object.assign(cam,{zoom:1,panX:0,panY:0,anchor:null})
 updateControls();reposition()
}
function zoom(q,p){
 if(isInside()){
   const base=clamp(Math.min(display.width/1030,display.height/780),.48,1.65)
   const level=Math.min(display.width/ui.v.w,display.height/ui.v.h)/base
   indoorCam.zoom=clamp((indoorCam.wide?level:indoorCam.zoom)*q,level,1.85)
   indoorCam.wide=indoorCam.zoom<=level
   indoorCam.arrival=false;indoorCam.transition=null
   reposition();updateControls();return
 }
 if(!mapMode())return
 const old=cam.zoom
 if(optState.follow){
   cam.zoom=clamp(old*q,.68,2.4)
 }else{
   cam.zoom=clamp(old*q,1,overhead()?11:5)
   if(cam.zoom===1){overview();return}
   if(p){
     cam.anchor=[p[0]-(p[0]-cam.x)*old/cam.zoom,p[1]-(p[1]-cam.y)*old/cam.zoom]
     cam.panX=cam.panY=0
   }
 }
 reposition();updateControls()
}
function coords(e){
 const r=display.getBoundingClientRect()
 return [cam.x+(e.clientX-r.left-r.width/2)/cam.k,cam.y+(e.clientY-r.top-r.height/2)/cam.k]
}
function pickStop(p){
 const v=ui.v
 for(const stop of roomStops(v)){
   const [x,y]=v.V(stop.anchor)
   if(Math.hypot(p[0]-x,p[1]-y)<v.s*(stop.kind==='stair'?20:11))return stop
   if(stop.kind==='stair'&&!v.upper){
     for(let i=0;i<16;i++)if(norm(p,v.V([143,4*i,-56-3.3*i]))<v.s*10)return stop
   }
   if((stop.kind==='maid'||stop.kind==='merchant')&&hostHit(v,p))return stop
 }
}
function atPointer(e){
 const p=coords(e)
 if(mapMode()){
   const s=optState.labels&&sites.find(a=>norm(p,[door(a)[0],door(a)[1]+19])<24/cam.k)||buildingAt(...p)
   if(s)goBuilding(s)
   else walkTo(p)
 }else if(isInside()){
   const stop=pickStop(p)
   if(stop)walkTo(stop.target,()=>handleStop(stop))
   else walkTo(floorAt(ui.v,...p))
 }
}
let drag=null
display.onpointerdown=e=>{
 if(edit.active)return planDown(e)
 if(!ui.ready||e.button!==0||ui.flight)return
 display.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,a:cam.panX,b:cam.panY,turn:ui.turn,moved:false}
}
display.onpointermove=e=>{
 if(edit.active)return planMove(e)
 if(!ui.ready)return
 if(drag){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)>6)drag.moved=true
   if(drag.moved&&mapMode()&&!optState.follow){
     cam.panX=drag.a-dx/cam.k;cam.panY=drag.b-dy/cam.k
   }
   return
 }
 if(mapMode()){
   ui.hover=buildingAt(...coords(e))
   display.style.cursor=ui.hover?'pointer':cam.zoom>1?'grab':'crosshair'
 }else display.style.cursor=isInside()?(pickStop(coords(e))?'pointer':'crosshair'):'grab'
}
display.onpointerup=e=>{
 if(edit.active)return planUp(e)
 if(!drag)return
 if(!drag.moved)atPointer(e)
 else if(!mapMode()&&Math.abs(e.clientX-drag.x)>35)rotate(e.clientX>drag.x?1:-1)
 drag=null
}
display.onpointercancel=e=>{if(edit.active)planUp(e,true);else drag=null}
display.onpointerleave=()=>{ui.hover=null;edit.cursor=null}
display.onwheel=e=>{
 if(!ui.ready||(!mapMode()&&!isInside())||edit.drag)return
 e.preventDefault();zoom(Math.exp(-e.deltaY*.0016),coords(e))
}
function rotate(n){
 if(ui.site)showSite(ui.site,ui.mode,isInside()?(ui.turn+n)&3:(Math.round(ui.turn*90)+n*15+360)%360/90)
}
el('roomZoom').onclick=()=>{indoorCam.zoom=1;setIndoorView(!indoorCam.wide)}
let modelRequest=0
el('modelAngle').oninput=()=>{
 if(!modelRequest)modelRequest=requestAnimationFrame(()=>{
   modelRequest=0
   if(ui.site&&!isInside())showSite(ui.site,ui.mode,(+el('modelAngle').value%360)/90)
 })
}
function interact(){
 if(ui.flight)return
 const v=roomView()
 if(v){
   const stop=roomStops(v).sort((a,b)=>norm(hero.pos,a.target)-norm(hero.pos,b.target))[0]
   walkTo(stop.target,()=>handleStop(stop))
 }else if(mapMode()){
   const s=[...sites].sort((a,b)=>norm(door(a),hero.pos)-norm(door(b),hero.pos))[0]
   if(norm(door(s),hero.pos)<180)goBuilding(s)
   else notify('走到门前按 E，或直接点击建筑')
 }else if(!ui.site.small)showSite(ui.site,'ground',ui.turn)
}
addEventListener('keydown',e=>{
 if(edit.active)return planKeyDown(e)
 if(e.target===el('modelAngle')&&e.key.startsWith('Arrow'))return
 if(!ui.ready||el('record').open||e.altKey||e.ctrlKey||e.metaKey)return
 const k=e.key.toLowerCase()
 if(k==='escape'){returnStreet();return}
 if('wasd'.includes(k)||k.startsWith('arrow')){e.preventDefault();keys.add(k)}
 if(k==='e'&&!e.repeat)interact()
})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',()=>keys.clear())
el('wide').onclick=()=>overview()
el('follow').onclick=()=>overview(!optState.follow)
el('showMap').onclick=()=>returnStreet(true)
el('gallery').onclick=()=>{
 if(innerWidth<=810)document.body.classList.toggle('open')
 else document.body.classList.remove('collapsed')
}
el('full').onclick=()=>document.body.classList.toggle('collapsed')
el('plus').onclick=()=>zoom(1.33)
el('minus').onclick=()=>zoom(.75)
el('back').onclick=()=>returnStreet()
el('next').onclick=()=>rotate(1)
el('prev').onclick=()=>rotate(-1)
for(const b of el('views').children)b.onclick=()=>showSite(ui.site,b.dataset.mode,ui.turn)
for(const id of ['labels','night','grid','shell','clay'])el(id).onclick=()=>{
 const key=id==='shell'?'empty':id==='clay'?'grey':id
 optState[key]=!optState[key];cancelWalk();refresh()
}
function download(blob,name){
 const a=document.createElement('a')
 a.download=name;a.href=URL.createObjectURL(blob);a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function plazaPrint(){
 const surface=makeCanvas(bounds[2],bounds[3]),c=surface.getContext('2d')
 c.translate(-bounds[0],-bounds[1])
 drawPlaza(c,1.34,[],null,true)
 return surface
}
el('save').onclick=async()=>{
 if(!ui.ready)return
 el('save').disabled=true
 try{
   const site=ui.site
   const canvas=site?designBoard(site):plazaPrint()
   const blob=await new Promise(ok=>canvas.toBlob(ok))
   download(blob,'BlockShire-'+(site?.id||'Plaza')+'.png')
 }finally{el('save').disabled=false}
}
const logKey=s=>'blockshire.plaza.004.log.'+s.id
function records(s){
 try{
   const items=JSON.parse(localStorage.getItem(logKey(s))||'[]')
   return Array.isArray(items)?items.filter(item=>typeof item?.note==='string'):[]
 }catch{return []}
}
el('notes').onclick=()=>{
 cancelWalk()
 const s=ui.site,notes=records(s)
 el('ref').textContent='BS-004 / '+String(s.index).padStart(2,'0')
 el('record').querySelector('h2').textContent=s.name+' · '+s.title
 el('desc').textContent=s.note
 el('meta').textContent=(s.small?'开放式场地':'两层 · 一楼营业 · 二楼卧室')+'　坐标 '+s.x+' / '+s.y+'　朝向 '+planHeading(s)+'　比例 '+s.scale
 el('memo').value=''
 el('history').replaceChildren()
 for(const n of notes){
   const p=document.createElement('p'),t=document.createElement('time')
   t.textContent=new Date(n.date).toLocaleString()+' · '+n.view
   p.append(t,n.note);el('history').append(p)
 }
 el('record').showModal()
}
el('remember').onclick=()=>{
 const s=ui.site,note=el('memo').value.trim()
 if(!note){el('memo').focus();return}
 const items=[{date:new Date().toISOString(),view:ui.mode+' '+ui.turn*90+'°',note},...records(s)]
 try{
   localStorage.setItem(logKey(s),JSON.stringify(items))
   el('record').close();notify('已保存在本机的建筑档案')
 }catch{el('remember').textContent='存储不可用，请导出档案'}
}
el('json').onclick=()=>{
 const s=ui.site
 const data={version:'004',site:s,landing:door(s),assembly:s.small?['roof','frame','deck']:['roof','upper','frame','deck'],notes:records(s),draft:el('memo').value}
 download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'BlockShire-'+s.id+'.json')
}
let last=0
function animate(now){
 if(!ui.ready)return
 const dt=Math.min((now-last)/1000,.06),time=reduced?0:now/1000
 requestAnimationFrame(animate)
 if(now-last<(hero.moving||keys.size||ui.way.length?14:40))return
 last=now
 step(dt);reposition()
 const w=display.width,h=display.height
 paint.setTransform(1,0,0,1,0,0);paint.imageSmoothingEnabled=false
 paint.fillStyle=isInside()?'#000':mapMode()?'#081919':'#0d1a22';paint.fillRect(0,0,w,h)
 paint.setTransform(cam.k,0,0,cam.k,w/2-cam.x*cam.k,h/2-cam.y*cam.k)
 if(mapMode())drawPlaza(paint,time,ui.way,ui.hover)
 else if(isInside())drawRoom(paint,ui.v,time,ui.way,ui.flight)
 else paint.drawImage(ui.v.canvas,0,0)
}
const files={scenery:'scenery.webp?v=square2',ground:'ground.webp?v=square2',rail:'rail.png',walker:'walker.png'}
async function start(){
 await Promise.all(Object.entries(files).map(async([k,file])=>{
   const im=new Image();im.src=file;await im.decode();textures[k]=im
 }))
 preparePaving()
 await loadPublishedPlan()
 ui.published=location.hash==='#published'
 loadPlan(ui.published)
 pave()
 for(const s of sites){
   const v=ensureLot(s)
   const b=document.createElement('button'),art=makeCanvas(124,120),d=document.createElement('div'),caption=document.createElement('small')
   const k=Math.min(118/v.w,114/v.h)
   art.getContext('2d').drawImage(v.canvas,62-v.w*k/2,60-v.h*k/2,v.w*k,v.h*k)
   b.dataset.id=s.id;d.textContent=s.name;caption.textContent=s.title;d.append(caption)
   b.append(art,d);b.onclick=()=>edit.active?chooseLot(s,true):showSite(s,'outside',cameraTurn(s))
   el('catalog').append(b)
   el('loading').querySelector('progress').value=s.index
   await waitFrame()
 }
 ui.ready=true
 bindPlan()
 new ResizeObserver(resize).observe(display)
 el('loading').hidden=true
 restore()
 if(!edit.active&&!ui.published&&mapMode()&&overhead())overview(true)
 if(edit.warning)notify(edit.warning)
 addEventListener('hashchange',restore)
 requestAnimationFrame(animate)
}
// Old bookmarks and shared v1/v2 links still work. Avoid building two scenes.
if(!inEditor&&/^#(?:arrange$|layout\/)/.test(location.hash))location.replace(editorLayout(location.hash))
else start().catch(error=>{console.error(error);el('loadText').textContent='载入失败，请刷新页面。'+error.message})
