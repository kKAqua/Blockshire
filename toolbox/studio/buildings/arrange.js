// All changes apply to Studio only. The URL and JSON carry a set of positions
// and quarter-turns, never executable settings or assets from another player.
const planKey='blockshire.studio.plaza.004.1'
const initialPlan=packPlan()
const edit={active:false,selected:null,base:null,past:[],future:[],drag:null,snap:false,problem:'',warning:'',camera:null}
function samePlan(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function invalidatePlaza(){
  facades.sort((a,b)=>a.y-b.y||a.index-b.index)
  navigationMasks.delete(sites)
  walkLayer=null
}
function assignRows(rows){
  rows.forEach((p,i)=>Object.assign(sites[i],p))
  invalidatePlaza()
}
function loadPlan(){
  try{
    const saved=localStorage.getItem(planKey)
    if(!saved)return
    assignRows(parsePlan(JSON.parse(saved)))
    if(layoutIssue())throw Error()
  }catch{
    assignRows(initialPlan.buildings)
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
  const rows=parsePlan(doc)
  assignRows(rows)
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
  el('rotateLeft').disabled=el('rotateRight').disabled=!s
  el('undoPlan').disabled=!edit.past.length;el('redoPlan').disabled=!edit.future.length
  el('snap').setAttribute('aria-pressed',String(edit.snap))
  el('heading').textContent=s?planHeading(s)+' '+s.turn*90+'°':'朝向'
  el('lotName').textContent=s?s.name:'选择建筑'
  el('position').textContent=s?'X '+s.x+'　Y '+s.y:'本机草稿'
  edit.problem=s?placementIssue(s):''
  const msg=el('guidance')
  msg.classList.toggle('warn',!!edit.problem)
  msg.textContent=edit.problem||(s?
    (overhead()?'拖动或轻点空地摆放，箭头指向入口。':'拖动或点空地摆放，R 旋转。方向键微调，按住 Shift 精调。'):
    '选择建筑后拖动或点击空地摆放。保存仅在本浏览器生效。')
}
function chooseLot(s,focus=false){
  edit.selected=s
  document.body.classList.remove('open')
  if(s&&focus&&cam.zoom>1){
    const v=lots.get(s)
    cam.anchor=[s.x,v.top+v.h*.57];cam.panX=cam.panY=0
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
  el('drawer').querySelector('b').textContent='选取建筑'
  el('bar').scrollLeft=0
  display.setAttribute('aria-label','布置广场，拖动建筑或点空地摆放，R 旋转，方向键移动')
  if(shared){
    importPlan(shared)
    notify('已打开分享布局，保存后才会替换本机布局')
  }else saveHash('arrange')
  chooseLot(selected)
  resize()
  if(overhead()){
    cam.zoom=2.45;cam.anchor=[1110,810];reposition()
  }
}
function finishPlan(keep){
  if(!edit.active||edit.drag)return
  if(keep){
    const issue=layoutIssue()
    if(issue){notify(issue,4000);return}
    try{localStorage.setItem(planKey,JSON.stringify(packPlan()))}
    catch{notify('浏览器无法保存，请先导出布局文件',4200);return}
  }else applyPlan(edit.base)
  if(!walkable(...hero.pos)||norm(route(plazaEntry,hero.pos).at(-1)||plazaEntry,hero.pos)>1)hero.pos=[...plazaEntry]
  edit.active=false;edit.selected=null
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
  const dx=snap?20:1,dy=snap?10:1
  s.x=clamp(Math.round(x/dx)*dx,0,3470)
  s.y=clamp(Math.round(y/dy)*dy,0,1707)
  invalidatePlaza();ensureLot(s)
  updatePlanPanel()
}
function turnLot(amount){
  if(!edit.selected||edit.drag)return
  const s=edit.selected,old=packPlan()
  s.turn=(s.turn+amount)&3
  invalidatePlaza();ensureLot(s);stageChange(old)
}
function planDown(e){
  if(edit.drag||e.button!==0)return
  el('status').hidden=true
  const [x,y]=coords(e),s=buildingAt(x,y)
  display.setPointerCapture(e.pointerId)
  if(s)chooseLot(s)
  edit.drag={pointer:e.pointerId,s,x,y,startX:e.clientX,startY:e.clientY,
    ox:s?.x,oy:s?.y,panX:cam.panX,panY:cam.panY,moving:false,before:packPlan()}
}
function planMove(e){
  const d=edit.drag
  if(!d){
    if(e.pointerType!=='touch')display.style.cursor=buildingAt(...coords(e))?'grab':edit.selected?'crosshair':'grab'
    return
  }
  if(d.pointer!==e.pointerId)return
  const dx=e.clientX-d.startX,dy=e.clientY-d.startY
  if(!d.moving&&Math.hypot(dx,dy)<4)return
  d.moving=true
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
  if(!d.s&&!d.moving&&edit.selected&&d.x>=0&&d.y>=0&&d.x<=3470&&d.y<=1707)
    shiftLot(edit.selected,d.x,d.y,edit.snap&&!e.shiftKey)
  stageChange(d.before)
}
function planKeyDown(e){
  const k=e.key.toLowerCase()
  if(edit.drag)return
  if(k==='escape'){finishPlan(false);return}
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
  const rows=parsePlan(doc)
  assignRows(rows)
  const issue=layoutIssue()
  if(issue){assignRows(previous.buildings);throw Error(issue)}
  sites.forEach(ensureLot)
  stageChange(previous)
}
function shareURL(){
  const fragment=sites.map(s=>[s.id,s.x,s.y,s.turn].join('.')).join('~')
  return location.origin+location.pathname+'#layout/'+fragment
}
function parseShare(fragment){
  if(fragment.length>650)throw Error('分享链接过长')
  return {version:1,buildings:fragment.split('~').map(entry=>{
    if(!/^[a-z]+\.\d{1,4}\.\d{1,4}\.[0-3]$/.test(entry))throw Error('无法识别此布局链接')
    const [id,x,y,t]=entry.split('.')
    return {id,x:Number(x),y:Number(y),turn:Number(t)}
  })}
}
function bindPlan(){
  el('arrange').disabled=false
  el('arrange').onclick=()=>startPlan()
  el('cancelPlan').onclick=()=>finishPlan(false)
  el('storePlan').onclick=()=>finishPlan(true)
  el('rotateLeft').onclick=()=>turnLot(-1)
  el('rotateRight').onclick=()=>turnLot(1)
  el('snap').onclick=()=>{edit.snap=!edit.snap;updatePlanPanel()}
  el('undoPlan').onclick=()=>planUndo()
  el('redoPlan').onclick=()=>planUndo(true)
  el('fitPlan').onclick=()=>overview()
  el('resetPlan').onclick=()=>{
    const old=packPlan();applyPlan(initialPlan);stageChange(old)
    notify('已恢复默认位置，可撤销')
  }
  el('readPlan').onclick=()=>el('planFile').click()
  el('planFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    try{
      if(file.size>16000)throw Error('请选择广场导出的 JSON 文件')
      const data=await file.text()
      if(!edit.active)return
      importPlan(JSON.parse(data))
      notify('布局已导入，保存后在本机生效')
    }catch(err){notify(err instanceof SyntaxError?'无法读取这个 JSON 文件':err.message,4000)}
  }
  el('writePlan').onclick=()=>{
    const issue=layoutIssue()
    if(issue)return notify(issue,4000)
    download(new Blob([JSON.stringify(packPlan(),null,2)],{type:'application/json'}),'BlockShire-Plaza-Layout.json')
  }
  el('sharePlan').onclick=async()=>{
    const issue=layoutIssue()
    if(issue)return notify(issue,4000)
    const url=shareURL()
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
