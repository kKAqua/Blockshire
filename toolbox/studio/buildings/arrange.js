// Studio layouts contain only model positions, bearings, scenery and paving.
const planKey='blockshire.studio.plaza.004.1'
const planFileName='BlockShire-Plaza-Layout.json'
// Keep the original baseline for pre-publication drafts and v1 migrations.
// The published roads are themselves differences from that baseline.
const initialPlan=packPlan()
let publishedPlan=initialPlan
const edit={active:false,selected:null,tab:"lot",stamp:null,brush:"",radius:45,space:false,cursor:null,base:null,past:[],future:[],drag:null,snap:false,problem:'',warning:'',camera:null}
function samePlan(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function invalidatePlaza(){
  facades.sort((a,b)=>a.y-b.y||a.index-b.index)
  navigationMasks.delete(sites)
  walkLayer=null
}
// A v1 draft saved just the ten buildings. Keep its coordinates and rotate
// in the same direction, adding only props that fit around the old lots.
function installPlan(doc){
  const rows=parsePlan(doc)
  const objects=readScenery(doc.version===1?initialPlan.scenery:doc.scenery)
  const roads=parsePaving(doc.version===1?[]:doc.paving)
  rows.forEach((p,i)=>Object.assign(sites[i],p))
  if(doc.version===1){
    // Previously solid landmarks were part of the old placement checks.
    // Do not let newly solid trees invalidate the user's old street.
    for(let i=objects.length-1;i>=0;i--){
      const s=objects[i]
      if(!featureIssue(s,objects))continue
      if(!singletons.includes(s.kind))objects.splice(i,1)
      else{
        const x=s.x,y=s.y
        search:for(let r=12;r<=300;r+=12)for(let j=0;j<16;j++){
          s.x=x+Math.round(r*Math.cos(j*Math.PI/8));s.y=y+Math.round(r*.5*Math.sin(j*Math.PI/8))
          if(!featureIssue(s,objects))break search
        }
      }
    }
  }
  const idx=scenery.indexOf(edit.selected)
  const kind=edit.selected?.kind
  scenery.splice(0,scenery.length,...objects)
  if(kind)edit.selected=scenery[idx]?.kind===kind?scenery[idx]:null
  applyPaving(roads);syncObstacles();invalidatePlaza()
}
function checkPlan(){return sceneryIssue()||layoutIssue()}
async function loadPublishedPlan(){
  try{
    const response=await fetch(planFileName+'?v=published2')
    if(!response.ok)throw Error()
    const doc=await response.json()
    if(doc.version!==2)invalidPlan()
    installPlan(doc)
    if(checkPlan())throw Error()
    publishedPlan=packPlan()
  }catch{
    publishedPlan=initialPlan
    installPlan(initialPlan)
    edit.warning='未能载入广场定稿，请刷新重试'
  }
}
function loadPlan(preview=false){
  if(preview)return installPlan(publishedPlan)
  try{
    const saved=localStorage.getItem(planKey)
    if(!saved)return installPlan(publishedPlan)
    installPlan(JSON.parse(saved))
    // Compare normalized rows so an untouched v1 or v2 save follows the
    // new default, while even a single changed tile remains a local draft.
    if(samePlan(packPlan(),initialPlan))return installPlan(publishedPlan)
    if(checkPlan())throw Error()
  }catch{
    installPlan(publishedPlan)
    edit.warning='未能读取本机布局，暂用默认位置'
  }
}
function ensureLot(s){
  let v=lots.get(s)
  if(!v||v.turn!==cameraTurn(s)){
    v=renderSite(s,'outside',cameraTurn(s),{world:true})
    // Only the raster and its depth map are needed for picking in the plaza.
    delete v.img;delete v.idmap
    lots.set(s,v)
    const thumb=el('catalog').querySelector('[data-id="'+s.id+'"] canvas')
    if(thumb){
      const k=Math.min(118/v.w,114/v.h),c=thumb.getContext('2d')
      c.clearRect(0,0,124,120)
      c.drawImage(v.canvas,62-v.w*k/2,60-v.h*k/2,v.w*k,v.h*k)
    }
  }
  v.left=s.x-v.ox;v.top=s.y-v.oy
  return v
}
function applyPlan(doc){
  installPlan(doc)
  sites.forEach(ensureLot)
}
function stageChange(previous){
  if(!samePlan(packPlan(),previous)){
    edit.past.push(previous);edit.future=[]
    if(edit.past.length>120)edit.past.shift()
  }
  updatePlanPanel()
}
function planUndo(redo=false){
  if(edit.drag)return
  const source=redo?edit.future:edit.past
  if(!source.length)return
  ;(redo?edit.past:edit.future).push(packPlan())
  applyPlan(source.pop())
  updatePlanPanel()
}
function updatePlanPanel(){
  const s=edit.selected
  for(const b of el('catalog').children)b.classList.toggle('on',b.dataset.id===s?.id)
  el('undoPlan').disabled=!edit.past.length;el('redoPlan').disabled=!edit.future.length
  el('snap').setAttribute('aria-pressed',String(edit.snap))
  renderTools()
  el('lotName').textContent=s?s.name:edit.stamp?'新增'+edit.stamp.name:edit.brush==='pave'?'铺石板':edit.brush?'擦除石板':'布置广场'
  el('position').textContent=s?'X '+s.x+'　Y '+s.y:edit.brush?'拖动绘制':'本机草稿'
  edit.problem=s?(s.kind?featureIssue(s):placementIssue(s)):''
  const msg=el('guidance')
  msg.classList.toggle('warn',!!edit.problem)
  msg.textContent=edit.problem||(edit.stamp?'点地面放置，点「选取」结束。':edit.brush?'按住拖动，点「选取」结束。按住空格可平移。':
    s?.kind?'拖动或点空地移动。按 Esc 取消选中。':s?'拖动摆放，滑杆或输入角度旋转。箭头指向入口。':
    '拖动建筑或景物，左侧切换铺路。布局仅在本浏览器保存。')
}
function chooseLot(s,focus=false){
  endTool()
  edit.selected=s
  if(s)tab(s.kind?'prop':'lot')
  document.body.classList.remove('open')
  if(s&&focus&&cam.zoom>1){
    const v=lots.get(s)
    cam.anchor=[s.x,v?v.top+v.h*.57:s.y];cam.panX=cam.panY=0
    reposition()
  }
  updatePlanPanel()
  display.focus({preventScroll:true})
}
function startPlan(shared=null){
  if(!ui.ready||edit.active)return
  const selected=ui.site
  if(!mapMode())returnStreet()
  cancelWalk();drag=null;ui.hover=null
  edit.base=packPlan()
  edit.past=[];edit.future=[];edit.active=true
  edit.camera={...cam,follow:optState.follow}
  if(optState.follow)overview()
  document.body.classList.add('arranging')
  for(const id of ['placebar','placefoot','cancelPlan','storePlan'])el(id).hidden=false
  el('status').hidden=true
  el('paletteTabs').hidden=false;el('gallery').textContent='布置工具'
  tab('lot');edit.space=false
  el('bar').scrollLeft=0
  display.setAttribute('aria-label','布置广场，拖动建筑与景物、铺石板路，R 旋转，方向键移动')
  if(shared){
    importPlan(shared)
    notify('已打开分享布局，保存后才会替换本机布局')
  }else{
    if(ui.published)notify('正在布置定稿，点「保存布局」才会替换本机布局',4000)
    saveHash('arrange')
  }
  chooseLot(selected)
  resize()
  if(overhead()){
    cam.zoom=2.45;cam.anchor=[1110,810];reposition()
  }
}
function previewSavedLayout(){
  if(!ui.ready||edit.drag)return false
  finishAngle()
  try{
    const saved=localStorage.getItem(planKey)
    if(saved&&samePlan(JSON.parse(saved),packPlan()))return true
  }catch{}
  if(!edit.active)startPlan()
  notify('请先点右上角「保存布局」，再试玩当前布局。',4100)
  return false
}
function finishPlan(keep){
  if(!edit.active||edit.drag)return
  finishAngle()
  if(keep){
    const issue=checkPlan()
    if(issue){notify(issue,4000);return}
    try{localStorage.setItem(planKey,JSON.stringify(packPlan()))}
    catch{notify('浏览器无法保存，请先导出布局文件',4200);return}
    ui.published=false
  }else applyPlan(edit.base)
  if(!walkable(...hero.pos)||norm(route(plazaEntry,hero.pos).at(-1)||plazaEntry,hero.pos)>1)hero.pos=[...plazaEntry]
  edit.active=false;edit.selected=null;endTool();tab('lot')
  el('paletteTabs').hidden=true;el('gallery').textContent='建筑目录'
  document.body.classList.remove('arranging','open')
  for(const id of ['placebar','placefoot','cancelPlan','storePlan'])el(id).hidden=true
  el('drawer').querySelector('b').textContent='建筑档案'
  display.setAttribute('aria-label','点击广场行走，点击建筑前往。方向键移动，E 互动，Esc 回到广场。')
  const {follow,...previous}=edit.camera
  optState.follow=follow;Object.assign(cam,previous)
  display.style.cursor=''
  pave();returnStreet()
  if(keep)notify('布局已保存到本机，可在广场走动检查')
}
function shiftLot(s,x,y,snap){
  if(s.kind){
    positionFeature(s,x,y,snap);syncObstacles()
  }else{
    const dx=snap?20:1,dy=snap?10:1
    s.x=clamp(Math.round(x/dx)*dx,0,3470)
    s.y=clamp(Math.round(y/dy)*dy,0,1707)
    ensureLot(s)
  }
  invalidatePlaza();updatePlanPanel()
}
function turnLot(amount){
  if(edit.stamp||edit.selected?.kind)return flipFeature()
  if(!edit.selected||edit.drag)return
  const old=packPlan()
  applyAngle(degrees(edit.selected)+amount*15);stageChange(old)
}
function planDown(e){
  if(edit.drag||e.button>1)return
  finishAngle()
  el('status').hidden=true
  const [x,y]=coords(e),pan=edit.space||e.button===1
  const s=pan||edit.brush||edit.stamp?null:pickObject(x,y)
  display.setPointerCapture(e.pointerId)
  if(s)chooseLot(s)
  display.focus({preventScroll:true})
  edit.drag={pointer:e.pointerId,s,x,y,pan,startX:e.clientX,startY:e.clientY,
    ox:s?.x,oy:s?.y,panX:cam.panX,panY:cam.panY,moving:false,before:packPlan()}
  if(!pan&&edit.brush){
    edit.drag.last=[x,y];edit.cursor=[x,y]
    strokePaving([x,y],[x,y],edit.radius,edit.brush)
  }
}
function planMove(e){
  const d=edit.drag
  edit.cursor=coords(e)
  if(!d){
    if(e.pointerType!=='touch')display.style.cursor=edit.space?'grab':edit.stamp||edit.brush?'crosshair':pickObject(...edit.cursor)?'grab':edit.selected?'crosshair':'grab'
    return
  }
  if(d.pointer!==e.pointerId)return
  if(d.last){
    strokePaving(d.last,edit.cursor,edit.radius,edit.brush);d.last=edit.cursor;return
  }
  const dx=e.clientX-d.startX,dy=e.clientY-d.startY
  if(!d.moving&&Math.hypot(dx,dy)<4)return
  d.moving=true
  if(!d.pan&&edit.stamp)return
  display.style.cursor='grabbing'
  if(d.s)shiftLot(d.s,d.ox+dx/cam.k,d.oy+dy/cam.k,edit.snap&&!e.shiftKey)
  else{
    cam.panX=d.panX-dx/cam.k;cam.panY=d.panY-dy/cam.k
    reposition()
    cam.panX=cam.x-(cam.anchor?.[0]??1685);cam.panY=cam.y-(cam.anchor?.[1]??747)
  }
}
function planUp(e,abort=false){
  const d=edit.drag
  if(!d||d.pointer!==e.pointerId)return
  if(!abort)planMove(e)
  edit.drag=null;display.style.cursor=''
  if(abort){
    applyPlan(d.before);cam.panX=d.panX;cam.panY=d.panY;updatePlanPanel()
    return
  }
  if(d.pan)return
  if(edit.stamp){dropFeature(...edit.cursor);edit.cursor=null;return}
  if(!edit.brush&&!d.s&&!d.moving&&edit.selected&&d.x>=0&&d.y>=0&&d.x<=3470&&d.y<=1707)
    shiftLot(edit.selected,d.x,d.y,edit.snap&&!e.shiftKey)
  stageChange(d.before)
}
function planKeyDown(e){
  const k=e.key.toLowerCase()
  if(edit.drag)return
  if(e.target?.type==='range'&&k.startsWith('arrow'))return
  if(k===' '&&e.target===display){e.preventDefault();edit.space=true;return}
  if(k==='escape'){if(edit.stamp||edit.brush||edit.selected)selectMode();else finishPlan(false);return}
  if(k==='delete'||k==='backspace'){e.preventDefault();eraseFeature();return}
  if(e.ctrlKey||e.metaKey){
    if(['z','y','s'].includes(k)){
      e.preventDefault()
      if(k==='s')finishPlan(true)
      else planUndo(k==='y'||e.shiftKey)
    }
    return
  }
  if(k==='r'&&!e.repeat){e.preventDefault();turnLot(e.shiftKey?-1:1);return}
  const dirs={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}
  const dir=dirs[k],s=edit.selected
  if(dir&&s){
    e.preventDefault()
    const old=packPlan(),amount=e.shiftKey?1:edit.snap?20:6
    shiftLot(s,s.x+dir[0]*amount,s.y+dir[1]*(amount===1?1:amount/2),false)
    stageChange(old)
  }
}
function importPlan(doc){
  const previous=packPlan()
  try{
    installPlan(doc)
    const issue=checkPlan()
    if(issue)throw Error(issue)
  }catch(err){installPlan(previous);throw err}
  sites.forEach(ensureLot)
  endTool();tab(edit.selected?.kind?'prop':'lot');stageChange(previous)
}
function bindPlan(){
  bindPalette()
  el('original').onclick=()=>{
    const old=packPlan()
    applyPaving(parsePaving(publishedPlan.paving));stageChange(old)
    document.body.classList.remove('open')
    notify('已还原默认石板路，可撤销')
  }
  addEventListener('keyup',e=>{if(e.key===' ')edit.space=false})
  addEventListener('blur',()=>edit.space=false)
  display.addEventListener('contextmenu',e=>{if(edit.active){e.preventDefault();selectMode()}})
  el('arrange').disabled=false
  el('arrange').onclick=()=>{
    if(inEditor)return startPlan()
    location.assign(editorLayout(ui.published?new URL(shareURL()).hash:'#arrange'))
  }
  el('cancelPlan').onclick=()=>finishPlan(false)
  el('storePlan').onclick=()=>finishPlan(true)
  el('rotateLeft').onclick=()=>turnLot(-1)
  el('rotateRight').onclick=()=>turnLot(1)
  el('snap').onclick=()=>{edit.snap=!edit.snap;updatePlanPanel()}
  el('undoPlan').onclick=()=>planUndo()
  el('redoPlan').onclick=()=>planUndo(true)
  el('fitPlan').onclick=()=>overview()
  el('resetPlan').onclick=()=>{
    const old=packPlan();applyPlan(publishedPlan);selectMode();stageChange(old)
    notify('已恢复默认布局，可撤销')
  }
  el('readPlan').onclick=()=>el('planFile').click()
  el('planFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    try{
      if(file.size>120000)throw Error('请选择广场导出的 JSON 文件')
      const data=await file.text()
      if(!edit.active)return
      importPlan(JSON.parse(data))
      notify('布局已导入，保存后在本机生效')
    }catch(err){notify(err instanceof SyntaxError?'无法读取这个 JSON 文件':err.message,4000)}
  }
  el('exportPlan').onclick=el('writePlan').onclick=()=>{
    finishAngle()
    const issue=checkPlan()
    if(issue)return notify(issue,4000)
    download(new Blob([JSON.stringify(packPlan(),null,2)],{type:'application/json'}),planFileName)
    notify('已请求下载 '+planFileName)
  }
  el('sharePlan').onclick=async()=>{
    const issue=checkPlan()
    if(issue)return notify(issue,4000)
    const url=inEditor?editorLayout(new URL(shareURL()).hash):shareURL()
    try{await navigator.clipboard.writeText(url);notify('已复制布局链接，打开链接即可查看')}
    catch{window.prompt('复制布局链接',url)}
  }
  display.addEventListener('lostpointercapture',e=>{if(edit.drag)planUp(e,true)})
  addEventListener('beforeunload',e=>{
    if(edit.active&&!samePlan(packPlan(),edit.base)){e.preventDefault();e.returnValue=''}
  })
}

// Use the same local x,z frame for the selection outline and the door; the
// frame stays in front of the roof even when the door is on the far side.
function drawLots(c){
  const k=c.getTransform().a
  c.save()
  c.lineWidth=1.5/k
  c.setLineDash([5/k,6/k])
  for(const bank of plazaLots){
    patch(c,bank,'#8aeaca0b')
    c.strokeStyle='#edffbd85';c.stroke()
  }
  c.setLineDash([])
  for(const s of facades){
    const on=edit.selected===s
    patch(c,lotFootprint(s).corners,on?(edit.problem?'#e658435b':'#fee79550'):'#153e4621')
    c.strokeStyle=on?'#ffe49d':'#dbf4c49a';c.stroke()
  }
  c.restore()
}
function highlightLot(c){
  const s=edit.selected
  if(!s)return
  if(s.kind)return markFeature(c,s,edit.problem)
  const k=c.getTransform().a,ink=edit.problem?'#ff917b':'#ffe09a'
  c.save()
  const corners=lotFootprint(s).corners
  c.lineWidth=3/k
  c.strokeStyle=ink
  for(let i=0;i<4;i++){
    const [x,y]=corners[i]
    c.beginPath()
    for(let j of [1,-1]){
      const [a,b]=corners[(i+j+4)%4]
      c.moveTo(x,y);c.lineTo(x+(a-x)*.22,y+(b-y)*.22)
    }
    c.stroke()
  }
  const [u,v]=street(s,s.dx,s.dz)
  const angle=Math.atan2(v-s.y,u-s.x)
  c.translate(u,v);c.rotate(angle);c.scale(1/k,1/k)
  c.lineWidth=2;c.strokeStyle='#292430'
  patch(c,[[14,0],[-9,-8],[-5,0],[-9,8]],ink);c.stroke()
  c.restore()
}
