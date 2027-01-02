import {hasCourses,shingleOptions} from './cottage.mjs'
import {supportsDepth} from './roofs.mjs'
import laboratories,{generate,recipes} from './recipes.mjs'
import {growth,profile,climate} from './grove.mjs'
import {makeKit,align} from './joints.mjs'
import {units,modelLabel,catalogue,plans,install,compose,instance,geometry,transform,restore,render,clamp,camera} from './solids.mjs'
import {splitUnit,selectSet,nudge,spin,duplicate,detach,rebuild,assemblies,addSet,glb} from './kit.mjs'
import market from './market.mjs'
import harbor from './harbor.mjs'
import tavern from './tavern.mjs'
for(const setup of [harbor,market,tavern,laboratories])install(setup)
const $=id=>document.getElementById(id),set=(id,msg)=>$(id).textContent=msg,on=(id,fn)=>$(id).onclick=fn
const presets=assemblies(...plans.keys()),map=$('map'),main=document.querySelector('main')
const selected=()=>selectSet(doc,ix,multi),item=()=>doc.objects[ix],plan=()=>v.frame||plans.get(doc.id)
const home=()=>({dx:0,dy:0,yaw:0,zoom:1,rise:.5})
const upgraded=id=>id==='cabin'||id==='plaza'
const original=id=>{
 if(upgraded(id)&&localStorage.getItem('blockshire-assembly-v2-'+id))return 'blockshire-assembly-v2-'+id
 return 'blockshire-assembly-v1-'+id
}
const procedural=id=>!['commons','grove'].includes(id)
const key=id=>'blockshire-assembly-v'+(upgraded(id)?3:procedural(id)?2:1)+'-'+id
const hasDraft=id=>{try{return !!localStorage.getItem(original(id))}catch{return false}}
const canThicken=o=>supportsDepth(o)&&(o.piece===undefined||units(o)[o.piece].name.endsWith(' · 瓦'))
let doc,v=home(),ix=-1,tab=0,mode=0,multi=false,grid=false,snap=false,solo=false,light=0,angle=0
let scene,history=[],future=[],timer,queued=false,anim=0,drag,pinch
const fingers=new Map(),params=new URLSearchParams(location.search)
const entry=params.get('shot')||params.get('scene')
const touchUI=()=>matchMedia('(any-pointer:coarse), (max-width:940px)').matches
let published=params.get('view')==='template'||(params.get('view')!=='draft'&&(
  (!!entry&&params.has('v'))||entry==='kiln'||entry==='forge'))
let placementArmed=false,workingCopy=null
function hasLocal(id){
 try{return !!localStorage.getItem(key(id))}catch{return false}
}
function describeView(){
 document.body.classList.toggle('published',published)
 const saved=hasLocal(doc.id)
 set('viewLabel',published?'原版预览':saved?'本机草稿':'编辑模式')
 set('switchView',published?(saved?'打开草稿':'开始编辑'):'查看原版')
 set('fit',published?'机位复位':'原机位')
 set('tip',published?'只读预览 · 拖动画面平移，滚轮或双指缩放':'布置模式可移动部件 · 滚轮缩放 · R 旋转部件 · Esc 取消')
 set('fileHelp',published?'当前展示发布版，可导出原始布局。查看和缩放不会更改本机草稿。':'只想查看原始布局，请点「查看原版」。恢复模板会改写本机草稿，本次编辑内可撤销。')
}
function note(msg,ms=2400){
 clearTimeout(timer);set('hint',msg);$('hint').hidden=false
 timer=setTimeout(()=>$('hint').hidden=true,ms)
}
function activate(id,n){[...$(id).children].forEach((b,i)=>b.classList.toggle('active',i===n))}
function panel(id){
 for(const k of ['left','right'])$(k).classList.toggle('shown',k===id)
 main.classList.toggle('open',!!id)
}
function store(){
 if(published)return false
 try{localStorage.setItem(key(doc.id),JSON.stringify(doc));set('state','本机已保存');set('viewLabel','本机草稿');return true}
 catch{set('state','仅本页');return false}
}
function saveUndo(old){
 if(old===JSON.stringify(doc))return
 history.push(old);if(history.length>50)history.shift()
 future.length=0;set('result','');store()
}
// Reframe the same layout. Each preset stores only an anchor in the native
// viewport and a destination in the new camera, never a second asset set.
const shots=new Map([
 ['slates',['酒馆 · 厚瓦近景','plaza',480,318,2.42,500,3,240,159,true]],
 ['kiln',['工坊 · 炉台与门廊','plaza',504,342,1.94,210,50,252,171,true]],
 ['forge',['工坊 · 炉顶折檐','plaza',480,318,2.46,198,13,240,159,true]],
 ['cottage',['林屋 · 木构全貌','cabin',440,406,1.86,174,106,220,203,true]],
 ['bread',['面包铺 · 瓦口','street',480,318,2.17,366,46,240,159,true]],
 ['moss',['林屋 · 苔瓦','cabin',480,318,2.4,173,106,240,159,true]],
 ['store',['渔港 · 仓屋','harbor',480,318,2.24,223,28,240,159,true]],
 ['inn',['酒馆门前','plaza',320,180,1.06,365,171,94,133]],
 ['smith',['锻造摊','plaza',320,180,1.06,365,171,245,137]],
 ['ceremony',['夜祭远景','festival',320,180,.54,270,146,158,24]],
 ['quay',['渔港近景','harbor',566,424,1.067,185,308,184,230]]
])
// A study is a camera and a visibility set over the published layout.
// Working documents, their undo stacks and exported geometry stay intact.
const studies=new Map([
 ['smithyUnit',['工坊主屋和圆炉','plaza',/^锻坊/]],
 ['smithyFrame',['工坊拆顶','plaza',/^锻坊/,true]],
 ['smithStall',['兵器摊','plaza',/^刀剑摊/]],
 ['cabinUnit',['林屋','cabin',/^林间小屋$/]],
 ['cabinFrame',['林屋拆顶','cabin',/^林间小屋$/,true]],
 ['innUnit',['双层酒馆','plaza',/^双层酒馆$/]],
 ['innFrame',['双层酒馆拆顶','plaza',/^双层酒馆$/,true]],
 ['westUnit',['西街杂货铺','plaza',/^杂货铺$/]],
 ['westFrame',['杂货铺拆顶','plaza',/^杂货铺$/,true]],
 ['curiosUnit',['宝物摊','plaza',/^宝物摊$/]],
 ['stripedUnit',['南巷货亭','plaza',/^南巷货亭$/]],
 ['breadUnit',['烘焙铺','street',/^烘焙铺$/]],
 ['breadFrame',['烘焙铺拆顶','street',/^烘焙铺$/,true]],
 ['fishUnit',['街口鱼摊','street',/^鲜鱼摊$/]],
 ['fisheryUnit',['渔港鱼铺','harbor',/^渔货铺$/]],
 ['fisheryFrame',['渔港鱼铺拆顶','harbor',/^渔货铺$/,true]],
 ['saltUnit',['盐仓','harbor',/^盐仓$/]],
 ['saltFrame',['盐仓拆顶','harbor',/^盐仓$/,true]],
 ['loftUnit',['对岸网仓','harbor',/^对岸网仓$/]],
 ['loftFrame',['对岸网仓拆顶','harbor',/^对岸网仓$/,true]],
 ['monumentUnit',['夜祭石台','festival',/^夜祭主台$/]]
])
function inspectBuilding(id){
 const [title,base,match,cut]=studies.get(id)
 if(!published&&doc)workingCopy={doc,history,future}
 published=true
 loadScene(base)
 const hide=/^(m_(forge(VentRoof|Eave|EaveTimber)|(?:inn|bread|goods)(Roof|Eaves|Ridge)|smallVent)|h_(warehouseTiles|rafters|eastTiles|westTiles|moss|smoke|flue))$/
 const keep=new Set(),lo=[Infinity,Infinity,Infinity],hi=lo.map(n=>-n)
 doc.objects.forEach((o,i)=>{
  if(!match.test(o.group)||cut&&hide.test(o.kind))return
  keep.add(i)
  const a=geometry(o),f=transform(o)
  for(const x of [a.lo[0],a.hi[0]])for(const y of [a.lo[1],a.hi[1]])for(const z of [a.lo[2],a.hi[2]]){
   f(x,y,z).forEach((val,j)=>{lo[j]=Math.min(lo[j],val);hi[j]=Math.max(hi[j],val)})
  }
 })
 if(!keep.size)return
 const frame={...plans.get(base),width:512,height:408,background:'#193137'}
 const pivot=lo.map((n,i)=>(n+hi[i])/2),rise=cut?.73:.5
 const w=hi[0]-lo[0]+hi[1]-lo[1],h=w*rise+hi[2]-lo[2]
 const zoom=Math.min(480/w,378/h),cam=camera(frame,{zoom,rise}),[cx,cy]=cam.point(...pivot)
 v={...home(),frame,zoom,rise,pivot,dx:frame.width/2-cx,dy:frame.height/2-cy,study:keep}
 $('maps').value=id
 set('basis',title+' · '+keep.size+' 件')
 set('tip','单体只读 · 双指缩放，箭头转向。导出保留完整场景。')
 request()
}


function loadScene(id){
 endGesture()
 clearTimeout(timer);$('hint').hidden=true
 if(studies.has(id))return inspectBuilding(id)
 const preset=shots.get(id)
 if(preset){
  const [,base,width,height,zoom,x,y,a,b,orbit]=preset,p=plans.get(base)
  loadScene(base)
  $('maps').value=id
  v={...home(),frame:{...p,width,height},zoom,dx:a-width/2-(x-p.width/2)*zoom,dy:b-height/2-(y-p.height/2)*zoom}
  if(orbit){
   const r=render(doc,v),d=r.zbuffer[(height/2)*width+width/2]
   const z=d>-1e7?(d*v.rise+v.dy/v.zoom)/(1+v.rise):65
   v.pivot=[...camera(p,v).delta(-v.dx,z*v.zoom-v.dy),z]
  }
  if(!published)note('共享「'+p.name+'」布局 · 原机位返回全景')
  request()
  return
 }
 if(!plans.has(id))id='cabin'
 doc=compose(id)
 if(!published){
  try{const data=localStorage.getItem(key(id));if(data&&restore(data).id===id)doc=restore(data)}
  catch{note('无法读取草稿，已显示默认模板')}
 }
 $('maps').value=id;history=[];future=[];v=home();ix=-1;solo=false;light=0
 if(!published&&workingCopy?.doc.id===id){
  doc=workingCopy.doc;history=workingCopy.history;future=workingCopy.future
 }
 if(!published)workingCopy=null
 scene=null;grid=false;$('grid').classList.remove('active')
 panel();set('state','');set('result','');describeView();setMode(published||touchUI()?1:0);refresh()
}
on('switchView',()=>{
 if(anim)return
 endGesture()
 if(!published)workingCopy={doc,history,future}
 published=!published
 const key=$('maps').value
 loadScene(studies.get(key)?.[1]||key)
 if(!published)showTab(0)
})
function travel(from,to){
 if(published)return
 if(!from.length)return
 to.push(JSON.stringify(doc));doc=restore(from.pop());ix=-1;solo=false;store();set('result','');refresh()
}
function change(fn,unlock=false){
 if(published)return
 const before=JSON.stringify(doc)
 if(!unlock&&[...selected()].some(i=>doc.objects[i].lock))return note('请先解锁选中的部件')
 const prev=ix
 try{fn();doc=restore(doc);saveUndo(before)}
 catch(e){doc=restore(before);ix=prev;note(e.message)}
 refresh()
}
function blit(canvas,r){
 if(canvas.width!==r.width||canvas.height!==r.height){canvas.width=r.width;canvas.height=r.height}
 canvas.getContext('2d').putImageData(new ImageData(r.rgba,r.width,r.height),0,0)
}
function thumbnail(canvas,items,yaw=0,wide=false){
 const frame={width:wide?210:100,height:wide?126:68,background:wide?'#11191d':'#202b30'}
 const cam=camera(frame,{yaw}),objects=items.map(o=>({...o,visible:true}))
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
 for(const o of objects){
  const {lo,hi}=geometry(o),f=transform(o)
  for(let x of [lo[0],hi[0]])for(let y of [lo[1],hi[1]])for(let z of [lo[2],hi[2]]){
   let [u,w]=cam.point(...f(x,y,z));l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,w);b=Math.max(b,w)
  }
 }
 const zoom=Math.min((frame.width-9)/(r-l||1),(frame.height-9)/(b-t||1))
 const dx=(cam.cx-(l+r)/2)*zoom,dy=(cam.cy-(t+b)/2)*zoom
 if(objects.length)blit(canvas,render({objects},{frame,yaw,zoom,dx,dy}))
}
const observer=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting&&e.target.isConnected){
  observer.unobserve(e.target);thumbnail(e.target,e.target.items)
 }
},{root:$('library'),rootMargin:'36px'})
function favorites(){
 try{return JSON.parse(localStorage.getItem('assembly-favorites-1')||'[]').map(d=>({...restore(d),group:d.group})).filter(d=>typeof d.group==='string'&&d.objects.length)}
 catch{return []}
}
function fill(){
 const q=$('search').value.trim().toLowerCase(),category=$('filter').value,lib=$('library')
 observer.disconnect();lib.replaceChildren();lib.classList.toggle('tree',tab===2)
 function add(label,categoryName,items,index){
  if(category&&category!==categoryName||q&&!(label+' '+categoryName).toLowerCase().includes(q))return
  const el=document.createElement('button'),span=document.createElement('span')
  span.textContent=label;el.title=label+' · '+categoryName
  if(tab===2){
   el.classList.toggle('active',index===ix);el.onclick=()=>{choose(index);panel('right')}
  }else{
   const c=document.createElement('canvas');c.width=100;c.height=68;c.items=items;el.append(c)
   el.onclick=()=>insert(items);observer.observe(c)
  }
  el.append(span);lib.append(el)
 }
 if(tab===0)for(const c of catalogue.values())add(c.name,c.group,[instance(c.kind)])
 if(tab===1)for(const c of [...favorites(),...presets])add(c.group+' · '+c.objects.length,plans.get(c.id).name,c.objects)
 if(tab===2)for(let i=doc.objects.length-1;i>=0;i--){
  const o=doc.objects[i],c=catalogue.get(o.kind)
  add((o.visible?'':'隐 · ')+(o.lock?'锁 · ':'')+(i+1)+' '+modelLabel(o)+(o.group?' / '+o.group:''),c.group,null,i)
 }
 if(!lib.children.length)lib.textContent='没有匹配的部件'
}
function showTab(n){
 tab=n;activate('tabs',tab);$('search').value='';$('search').placeholder=['搜索部件','搜索组合','查找场景中的部件'][n]
 $('filter').replaceChildren(new Option('全部分类',''))
 const categories=tab===1?[...plans.values()].map(c=>c.name):new Set([...catalogue.values()].map(c=>c.group))
 for(const name of categories)$('filter').add(new Option(name,name))
 fill();$('library').scrollTop=0
}
function choose(i){ix=i;solo=false;angle=0;refresh()}
function insert(items){
 const [x,y]=camera(plan(),v).delta(-v.dx,-v.dy)
 change(()=>{ix=addSet(doc,items,x,y);multi=items.length>1;solo=false;setMode(touchUI()?1:0)},true)
 panel();note(touchUI()?'已加入画面中央，点「布置」可移动':'已加入画面中央，拖动可摆放')
}
function preview(){
 let objects=item()?[...selected()].map(i=>doc.objects[i]):doc.objects
 if(!objects.length){$('preview').width=210;$('preview').height=126;return}
 if(!item()){
  const p=plan(),zoom=Math.min(210/p.width,126/p.height)
  blit($('preview'),render(doc,{frame:{...p,width:210,height:126},yaw:angle,zoom}))
 }else thumbnail($('preview'),objects,angle,true)
}
function fillMates(){
 const picked=selected(),oldTarget=$('mate').value
 $('mate').replaceChildren(new Option('目标部件',''))
 doc.objects.forEach((q,i)=>{
  if(!picked.has(i)&&q.visible)$('mate').add(new Option((i+1)+' · '+modelLabel(q)+(q.group?' / '+q.group:''),String(i)))
 })
 $('mate').value=oldTarget
}
$('joint').ontoggle=()=>{if($('joint').open)fillMates()}
function inspector(){
 const o=item(),n=selected().size
 $('edit').hidden=!o;$('intro').hidden=!!o
 set('name',o?(n>1?o.group:modelLabel(o)):plan().name)
 set('size',o?n+' 件 · '+Math.round(angle*180/Math.PI)%360+'°':doc.objects.length+' 件')
 set('props',o?'属性 · '+(ix+1):'部件属性')
 if(o){
  $('tileConfig').hidden=!canThicken(o)
  if(!$('tileConfig').hidden){
   $('tileDepth').value=o.tileDepth??100
   set('depthValue', $('tileDepth').value+'%')
  }
  $('courseConfig').hidden=!canLay(o)
  if(canLay(o)){
   const {count,gap}=shingleOptions(o.laying)
   $('eaveCount').value=count
   $('seamSize').value=gap
   courseLabel()
  }
  const tree=!!catalogue.get(o.kind).legacy&&o.treeVersion!==1
  $('treeConfig').hidden=!tree
  if(tree){
   const t=profile(o)
   const types=[...selected()].map(i=>doc.objects[i]).filter(q=>q.treeVersion!==1).map(q=>q.kind)
   for(const [id,key] of Object.entries(treeKeys)){
    $(id).value=t[key]
    $(id).disabled=!types.some(k=>['m_tree','h_crown','h_deltaCrown'].includes(k)||k==='h_trunk'&&['age','lean'].includes(key)||k==='h_shade'&&['age','spread'].includes(key))
   }
  }
  if($('joint').open)fillMates()
  $('groupName').value=o.group
  $('groups').replaceChildren(...[...new Set(doc.objects.map(t=>t.group).filter(Boolean))].map(name=>new Option(name,name)))
  $('split').disabled=n!==1||o.piece!==undefined||o.lock;set('partinfo',(o.group||catalogue.get(o.kind).group)+'　#'+(ix+1)+' · '+o.r*90+'°')
  for(const k of fields)$(k).value=+o[k].toFixed(3)
  $('paint').value=o.paint||'#bf735e'
  set('visible',o.visible?'隐藏':'显示');set('lock',o.lock?'解锁':'锁定')
  set('focus',solo?'看整景':'单独看');$('apart').disabled=!o.group
 }
 preview()
}
function options(){
 return {...v,light:[undefined,[1,.87,.81],[1,1,1],[1,.72,.6],[.47,.5,.8]][light],only:v.study||(solo&&item()?selected():null)}
}
function draw(){
 const p=plan(),r=scene=render(doc,options()),sel=selected(),w=r.width,h=r.height
 if(sel.size)for(let k=0;k<r.ids.length;k++){
  if(sel.has(r.ids[k])&&[k-1,k+1,k-w,k+w].some(i=>!sel.has(r.ids[i])))r.rgba.set([151,255,201],4*k)
 }
 blit(map,r)
 if(grid){
  const ctx=map.getContext('2d'),cam=camera(p,v)
  ctx.strokeStyle='#edfff54a';ctx.lineWidth=.6;ctx.beginPath()
  for(let t=-640;t<=640;t+=16)for(let a of [0,1]){
   ctx.moveTo(...cam.point(...(a?[t,-640]:[-640,t])));ctx.lineTo(...cam.point(...(a?[t,640]:[640,t])))
  }
  ctx.stroke()
 }
 set('metrics',doc.objects.length+' 件 · '+Math.round(r.triCount/1000)+'k 三角形 · '+catalogue.size+' 种模型')
 set('pct',Math.round(v.zoom*100)+'%');$('yaw').value=Math.round(v.yaw*180/Math.PI)
 set('floating',item()?(solo?'独立预览 · ':'')+(item().lock?'已锁定 · ':'')+modelLabel(item())+(sel.size>1?' × '+sel.size:''):'')
}
function request(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;if(!anim)draw()})}}
function refresh(){
 $('regrow').hidden=false
 $('oldDraft').hidden=!procedural(doc.id)||!hasDraft(doc.id)
 set('basis',procedural(doc.id)?'布局样式 '+(doc.layoutSeed??0)+' · 可换一组或从零搭建':'独立部件 · 组合试验场')
 $('undo').disabled=!history.length;$('redo').disabled=!future.length
 set('selectGroup',multi?'组合':'单件');$('selectGroup').classList.toggle('active',multi)
 set('lighting',['原光','清晨','日间','黄昏','夜色'][light])
 if(!published){
  if(tab===2)fill()
  inspector()
 }
 request()
}
function setMode(n,manual=false){
 endGesture()
 displayMode(n,manual)
}
function displayMode(n,manual=false){
 mode=published&&n===0?1:n;placementArmed=manual&&mode===0
 activate('modes',mode);map.style.cursor=['crosshair','grab','ew-resize'][mode]
 document.body.classList.toggle('moving',!mode)
 ;[...$('modes').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)))
 set('gesture',mode===2?'拖动转视角 · 双指缩放':!mode?'拖动可移动部件':touchUI()?'单指平移 · 双指缩放':'拖动平移 · 滚轮缩放')
}
function zoomBy(f,x=0,y=0){
 delete v.orbitBase
 const old=v.zoom;v.zoom=clamp(v.zoom*f,.25,7)
 v.dx=x+(v.dx-x)*v.zoom/old;v.dy=y+(v.dy-y)*v.zoom/old;request()
}
function yawTo(a,rise=v.rise){
 // Use one fixed orbit origin. Incremental corrections move triangle edges
 // across pixel centres even after returning to exactly the same angle.
 if(v.pivot&&!v.orbitBase){
  const {dx,dy,yaw,rise}=v
  v.orbitBase={dx,dy,yaw,rise,point:camera(plan(),v).point(...v.pivot)}
 }
 v.yaw=Math.atan2(Math.sin(a),Math.cos(a));v.rise=rise
 if(v.pivot){
  const base=v.orbitBase
  if(Math.abs(Math.sin((v.yaw-base.yaw)/2))<1e-12)v.yaw=base.yaw
  v.dx=base.dx;v.dy=base.dy
  const end=camera(plan(),v).point(...v.pivot)
  v.dx+=base.point[0]-end[0];v.dy+=base.point[1]-end[1]
 }
 request()
}
function coords(e){
 const p=plan(),b=map.getBoundingClientRect(),k=Math.min(b.width/p.width,b.height/p.height)
 return [(e.clientX-b.left-b.width/2)/k,(e.clientY-b.top-b.height/2)/k]
}
function pinchPair(){
 const [[a,b],[c,d]]=fingers.values()
 return {x:(a+c)/2,y:(b+d)/2,d:Math.max(1,Math.hypot(a-c,b-d))}
}
// The live drag is provisional until the only pointer finishes normally.
// Neither an interrupted gesture nor a pinch may create an undo step.
function cancelDrag(){
 if(drag?.touch&&drag.action===0)displayMode(1)
 if(drag?.old&&drag.moved){doc=JSON.parse(drag.old);refresh()}
 drag=null
}
function endGesture(){
 cancelDrag();fingers.clear();pinch=null
}
window.addEventListener('blur',endGesture)
document.addEventListener('visibilitychange',()=>{if(document.hidden)endGesture()})
map.onwheel=e=>{e.preventDefault();if(!fingers.size&&!anim)zoomBy(Math.exp(-e.deltaY*.0016),...coords(e))}
map.onpointerdown=e=>{
 if(!scene||anim||e.button!==0)return
 const [x,y]=coords(e),p=plan(),i=Math.floor(x+p.width/2),j=Math.floor(y+p.height/2)
 map.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[x,y])
 if(fingers.size>1){
  cancelDrag();pinch=pinchPair();return
 }
 const index=i>=0&&i<p.width&&j>=0&&j<p.height?scene.ids[j*p.width+i]:-1
 const touch=e.pointerType==='touch'
 // A hybrid laptop can switch to fingers without matching pointer:coarse.
 const action=mode===2?2:published||mode===1||(touch&&!placementArmed)?1:0
 if(!action)choose(index)
 const indices=selected(),move=!action&&index>=0&&![...indices].some(n=>doc.objects[n].lock)
 drag={x,y,cx:e.clientX,cy:e.clientY,action,index,touch,old:move?JSON.stringify(doc):null,indices,start:{...v},id:e.pointerId}
}
map.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return
 const [x,y]=coords(e);fingers.set(e.pointerId,[x,y])
 if(fingers.size>1){
  const next=pinchPair()
  // Pan by the movement of the midpoint and zoom about its new position.
  v.dx+=next.x-pinch.x;v.dy+=next.y-pinch.y
  zoomBy(next.d/pinch.d,next.x,next.y);pinch=next;return
 }
 if(!drag||drag.id!==e.pointerId)return
 if(!drag.moved&&Math.hypot(e.clientX-drag.cx,e.clientY-drag.cy)<(drag.touch?8:2))return
 const dx=x-drag.x,dy=y-drag.y
 drag.moved=true
 if(drag.action===2){yawTo(drag.start.yaw+dx/98,clamp(drag.start.rise+dy/280,.2,1))}
 else if(drag.old){
  const [u,w]=camera(plan(),v).delta(dx,dy),round=n=>snap?Math.round(n/4)*4:Math.round(n*10)/10
  doc=JSON.parse(drag.old);nudge(doc,drag.indices,round(u),round(w),0)
 }else{delete v.orbitBase;v.dx=drag.start.dx+dx;v.dy=drag.start.dy+dy}
 request()
}
map.onlostpointercapture=map.onpointerup=map.onpointercancel=e=>{
 if(!fingers.delete(e.pointerId))return
 pinch=fingers.size>=2?pinchPair():null
 // After a pinch, the remaining finger cannot start a fresh drag.
 if(drag?.id!==e.pointerId)return
 if(e.type!=='pointerup'){cancelDrag();return}
 const done=drag;drag=null
 if(done.old&&done.moved){
  try{restore(doc);saveUndo(done.old)}catch{doc=restore(done.old)}
  if(done.touch)setMode(1)
  refresh()
 }else if(!published&&done.action===1&&!done.moved)choose(done.index)
}
const fields=['x','y','z','sx','sy','sz']
for(const k of fields){
 const label=document.createElement('label'),input=document.createElement('input'),scale=k.length>1
 label.textContent=k.slice(-1).toUpperCase();input.id=k;input.type='number';input.step=scale?.1:1
 input.min=scale?.1:-10000;input.max=scale?10:10000
 input.onchange=()=>change(()=>{
  const val=input.valueAsNumber;if(!Number.isFinite(val))throw Error('请输入数值')
  const a=item()[k],anchor=item()[k.slice(-1)]
  for(const i of selected()){
   let o=doc.objects[i]
   if(scale){
    const axis=k.slice(-1);o[axis]=anchor+(o[axis]-anchor)*val/a;o[k]*=val/a
   }else o[k]+=val-a
  }
 })
 label.append(input);$(scale?'scale':'xyz').append(label)
}
function canLay(o){return o.piece===undefined&&hasCourses(o.kind)}
function courseLabel(){
 const n=$('eaveCount').valueAsNumber
 set('coverage',n>=6&&n<=10&&Number.isInteger(n)?'4 排 · 每坡 '+(4*n+2)+' 片':'檐瓦 6 至 10 片')
 set('gapValue',$('seamSize').value+'%')
}
for(const [id,key] of [['eaveCount','count'],['seamSize','gap']]){
 $(id).oninput=courseLabel
 $(id).onchange=()=>apply(o=>{
  if(!canLay(o))return
  const next=shingleOptions({...shingleOptions(o.laying),[key]:$(id).valueAsNumber})
  if(next.count===8&&next.gap===100)delete o.laying
  else o.laying=next
 })
}
$('tileDepth').oninput=()=>set('depthValue',$('tileDepth').value+'%')
$('tileDepth').onchange=()=>apply(o=>{
 if(canThicken(o)){
  const depth=$('tileDepth').valueAsNumber
  if(depth===100)delete o.tileDepth
  else o.tileDepth=depth
 }
})
on('defaultDepth',()=>{$('tileDepth').value=100;$('tileDepth').onchange()})
const treeKeys={treeAge:'age',treeSpread:'spread',treeLean:'lean',treeLight:'light'}
for(const [id,name] of Object.entries(climate))$('treeLight').add(new Option(name,id))
for(const [id,key] of Object.entries(treeKeys))$(id).onchange=()=>{
 const val=id==='treeLight'?$(id).value:$(id).valueAsNumber
 apply(o=>{
  if(!catalogue.get(o.kind).legacy||o.treeVersion===1)return
  const t={...profile(o),[key]:val}
  o.growth=growth(t.light,t.age,t.spread,t.lean)
 })
}
for(const [id,[name]] of Object.entries(recipes))$('recipe').add(new Option(name,id))
on('createSet',()=>{
 const n=$('variant').valueAsNumber
 if(!Number.isInteger(n)||n<0||n>9999)return note('样式编号为 0 至 9999 的整数')
 const items=[]
 const kit=makeKit((...args)=>{const o=instance(...args);items.push(o);return o})
 recipes[$('recipe').value][1](kit,n)
 insert(items)
 $('variant').value=(n+1)%10000
})
on('connect',()=>change(()=>{
 if(!$('mate').value)throw Error('请先选择目标部件')
 align(doc.objects,selected(),+$('mate').value,$('face').value,geometry)
 note('已按包围盒对齐，可继续微调')
}))
on('regrow',()=>{
 if(doc.objects.some(o=>o.lock))return note('请先解锁场内锁定的部件')
 if(anim)return
 if(procedural(doc.id)){
  const seed=((doc.layoutSeed??0)+1)%10000
  change(()=>{doc=compose(doc.id,seed);ix=-1;solo=false})
  panel();note('新布局 · 样式 '+seed+' · 可撤销')
  return
 }
 const seed=((doc.objects.find(o=>o.kind==='h_lawn')?.seed??17)+1)%10000
 change(()=>{
  const objects=[]
  generate((...args)=>{const o=instance(...args);objects.push(o);return o},doc.id,seed)
  doc.objects=objects;ix=-1;solo=false;v=home()
 })
 panel();note('新布局 · 样式 '+seed+' · 可撤销')
})
function apply(fn){change(()=>{for(const i of selected())fn(doc.objects[i])})}
$('paint').onchange=()=>apply(o=>o.paint=$('paint').value)
on('native',()=>apply(o=>o.paint=''))
on('rotate',()=>change(()=>spin(doc,selected())))
on('duplicate',()=>change(()=>{ix=duplicate(doc,selected());solo=false},true))
on('visible',()=>{let show=!item().visible;apply(o=>o.visible=show);solo=false})
on('lock',()=>{let lock=!item().lock;change(()=>{for(const i of selected())doc.objects[i].lock=lock},true)})
on('split',()=>change(()=>{
  const count=splitUnit(doc,ix)
  solo=false;multi=false
  note('拆成 '+count+' 个构件，点画面或场景树单独选择')
 }))
on('apart',()=>change(()=>{detach(doc,selected());multi=false}))
on('delete',()=>change(()=>{const s=selected();doc.objects=doc.objects.filter((_,i)=>!s.has(i));ix=-1;solo=false}))
on('focus',()=>{solo=!solo;refresh();panel()})
on('clearSelect',()=>{choose(-1);panel()})
on('next',()=>{angle+=Math.PI/4;inspector()});on('back',()=>{angle-=Math.PI/4;inspector()})
on('undo',()=>travel(history,future));on('redo',()=>travel(future,history))
on('pick',()=>{const close=$('left').classList.contains('shown')&&tab===0;showTab(0);panel(close?'':'left')})
on('tree',()=>{showTab(2);panel('left')})
on('props',()=>panel($('right').classList.contains('shown')?'':'right'))
on('selectGroup',()=>{multi=!multi;refresh()})
on('grid',()=>{$('grid').classList.toggle('active',grid=!grid);request()})
on('snap',()=>{$('snap').classList.toggle('active',snap=!snap)})
on('lighting',()=>{light=(light+1)%5;refresh()})
on('fit',()=>{if(published)return loadScene($('maps').value);$('maps').value=doc.id;v=home();solo=false;refresh()})
on('yawL',()=>yawTo(v.yaw-Math.PI/2));on('yawR',()=>yawTo(v.yaw+Math.PI/2))
on('zo',()=>zoomBy(.8));on('zi',()=>zoomBy(1.25))
$('yaw').oninput=()=>yawTo(+$('yaw').value*Math.PI/180)
$('search').oninput=$('filter').onchange=fill
for(let id of ['modes','tabs'])[...$(id).children].forEach((b,i)=>b.onclick=()=>id==='tabs'?showTab(i):setMode(i,true))
for(const p of plans.values())$('maps').add(new Option(p.name,p.id))
const angles=document.createElement('optgroup')
angles.label='同场景 · 其他机位'
for(const [id,[name]] of shots)angles.append(new Option(name,id))
$('maps').append(angles)
const buildingViews=document.createElement('optgroup')
buildingViews.label='单栋与拆顶 · 原版只读'
for(const [id,[name]] of studies)buildingViews.append(new Option(name,id))
$('maps').append(buildingViews)
$('maps').onchange=()=>loadScene($('maps').value)
function download(ext,data,mime){
 const link=document.createElement('a');link.download='BlockShire-'+doc.id+(ext==='glb'&&item()&&data.single?'-part':'')+'.'+ext
 link.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:mime}));link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function exportModel(single){
 try{const buffer=glb(doc,single?selected():null);buffer.single=single;download('glb',buffer,'model/gltf-binary')}
 catch(e){note(e.message)}
}
on('join',()=>change(()=>{
 const name=$('groupName').value.trim()
 if(!name)throw Error('输入组合名或选择已有组合')
 for(const i of selected())doc.objects[i].group=name
 multi=true;note('已加入 '+name)
}))
on('stash',()=>{
 if(!item())return note('先在画面选中部件或组合')
 const group='★ '+(item().group||modelLabel(item()))
 const saved={...doc,objects:[...selected()].map(i=>doc.objects[i]),group}
 try{localStorage.setItem('assembly-favorites-1',JSON.stringify([saved,...favorites().filter(c=>c.group!==group)].slice(0,30)))
  showTab(1);panel('left');note('已收藏，可在其他场景的组合栏使用')
 }catch{note('本机存储已满，请导出 JSON')}
})
const film=$('film')
function watch(){
 $('movie').showModal()
 if(!film.src)film.src='./tour.mp4'
 film.play().catch(()=>set('videoHelp','轻点播放，或使用下方的实时搭建直接查看模型。'))
}
on('watch',watch)
$('movie').onclose=()=>film.pause()
on('live',()=>{$('movie').close();assemble()})
on('manage',()=>$('filepanel').showModal())
$('filepanel').addEventListener('click',e=>{if(e.target.closest('button'))$('filepanel').close()},true)
on('save',()=>note(store()?'本机草稿已保存':'浏览器限制保存，请导出 JSON'))
on('json',()=>download('json',JSON.stringify(doc,null,2),'application/json'))
on('png',()=>{const c=document.createElement('canvas');blit(c,render(doc,options()));c.toBlob(b=>download('png',b))})
on('oneglb',()=>exportModel(true));on('model',()=>exportModel(false))
on('oldDraft',()=>change(()=>{
 const old=restore(localStorage.getItem(original(doc.id)))
 if(old.id!==doc.id)throw Error('场景不匹配')
 doc=old;ix=-1;solo=false;v=home();$('maps').value=doc.id
 note('已导入上一版草稿 · 可撤销')
},true))
on('template',()=>change(()=>{doc=compose(doc.id);ix=-1;solo=false;v=home();$('maps').value=doc.id},true))
on('blank',()=>change(()=>{doc.objects=[];ix=-1;solo=false;v=home();$('maps').value=doc.id},true))
on('example',()=>{showTab(1);panel('left')})
on('open',()=>$('upload').click())
$('upload').onchange=async e=>{
 try{
  const f=e.target.files[0];if(!f)return
  if(f.size>2000000)throw Error('文件过大')
  const loaded=restore(await f.text())
  if(loaded.id!==doc.id)loadScene(loaded.id)
  change(()=>{doc=loaded;ix=-1;solo=false;v=home();$('maps').value=doc.id},true)
  panel();note('已从布局生成场景')
 }catch(err){note('导入失败，请检查 JSON 文件')}
 finally{e.target.value=''}
}
function assemble(){
 endGesture()
 if(anim){cancelAnimationFrame(anim);anim=0;main.inert=false;$('regrow').disabled=$('maps').disabled=$('manage').disabled=false;set('assemble','从零搭建');refresh();return}
 if(!doc.objects.length)return note('先从部件库加入模型')
 ix=-1;solo=false;panel()
 const layout=JSON.stringify(doc),opt=options(),before=render(doc,opt)
 // Regenerate an untouched plan from its seed. A hand-edited document
 // keeps the user's own objects, materials, visibility and transforms.
 const generated=procedural(doc.id)?restore(compose(doc.id,doc.layoutSeed??0)):null
 const fresh=!!generated&&JSON.stringify(generated)===JSON.stringify(restore(layout))
 const result=fresh?generated:rebuild(layout),empty={...result,objects:[]}
 const label=fresh?'从规则生成':'按编辑布局回建'
 let start,step=-1
 main.inert=true;$('regrow').disabled=$('maps').disabled=$('manage').disabled=$('undo').disabled=$('redo').disabled=true
 set('assemble','停止搭建');set('floating','');set('result','')
 function frame(t){
  start??=t
  const k=Math.min(36,Math.floor((t-start)/95))
  if(k!==step){
   step=k
   const goal=Math.floor(k*result.objects.length/36)
   while(empty.objects.length<goal)empty.objects.push(result.objects[empty.objects.length])
   const r=render(empty,opt);blit(map,r)
   set('floating',label+'　'+goal+' / '+result.objects.length)
   if(k===36){
    const a=new Uint32Array(before.rgba.buffer),b=new Uint32Array(r.rgba.buffer)
    let diff=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])diff++
    doc=empty;set('result','回建差异 '+diff+' px')
    assemble();note(label+' · 与搭建前相比，差异 '+diff+' 像素',3500);return
   }
  }
  anim=requestAnimationFrame(frame)
 }
 anim=requestAnimationFrame(frame)
}
on('assemble',assemble)
document.addEventListener('keydown',e=>{
 if(published){
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();note('原版预览不会保存或覆盖草稿')}
  return
 }
 if(anim||$('filepanel').open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return
 if(e.key==='Escape'){choose(-1);panel();return}
 if(e.ctrlKey||e.metaKey){
  let k=e.key.toLowerCase()
  if(['z','y','s','d'].includes(k)){e.preventDefault();if(k==='d'&&!item())return;$(k==='d'?'duplicate':k==='s'?'save':k==='y'||e.shiftKey?'redo':'undo').click()}
  return
 }
 if(!item())return
 if(e.key.toLowerCase()==='r')$('rotate').click()
 if(e.key==='Delete')$('delete').click()
 const d={ArrowUp:[-1,-1],ArrowDown:[1,1],ArrowLeft:[-1,1],ArrowRight:[1,-1]}[e.key]
 if(d){e.preventDefault();const k=e.shiftKey?4:1;change(()=>nudge(doc,selected(),d[0]*k,d[1]*k,0))}
})
loadScene(entry);if(!published)showTab(0)
if(params.has('video'))watch()
else if(params.has('build'))setTimeout(assemble,450)
else if(!published&&!entry&&matchMedia('(max-width: 940px) and (min-height: 680px)').matches)panel('left')
