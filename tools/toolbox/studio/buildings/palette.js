// The pointer manipulates the rendered scene. Only a completed gesture is
// recorded in history, regardless of how many frames the slider or pen drew.
function tab(name){
  edit.tab=name
  el('catalog').hidden=name!=='lot'
  el('propList').hidden=name!=='prop'
  el('roadTools').hidden=name!=='road'
  for(const b of el('paletteTabs').children)b.classList.toggle('on',b.dataset.tab===name)
  el('drawer').querySelector('b').textContent={lot:'选取建筑',prop:'布置景物',road:'石板路'}[name]
  el('drawer').querySelector('small').textContent=name==='lot'?sites.length:name==='prop'?scenery.length:''
}
function endTool(){
  edit.stamp=null;edit.brush='';edit.cursor=null
  display.style.cursor=''
}
function selectMode(){
  endTool()
  if(edit.tab==='road')tab('lot')
  chooseLot(null)
}
function selectBrush(tool,close=true){
  endTool();edit.selected=null;edit.brush=tool;tab('road')
  display.style.cursor='crosshair'
  if(close)document.body.classList.remove('open')
  updatePlanPanel()
}
function stamp(s){
  endTool();edit.selected=null;edit.stamp=feature(s.kind,s.x,s.y,s.face)
  tab('prop');document.body.classList.remove('open')
  display.style.cursor='crosshair'
  display.focus({preventScroll:true});updatePlanPanel()
}
function dropFeature(x,y){
  if(scenery.length>=maxProps)return notify('场景已满，请先移除一些景物')
  const p=feature(edit.stamp.kind,0,0,edit.stamp.face)
  positionFeature(p,x,y,edit.snap)
  const msg=featureIssue(p)
  if(msg)return notify(msg)
  const prev=packPlan()
  scenery.push(p);syncObstacles();invalidatePlaza()
  if(p.kind!=='fence'&&p.kind!=='flowers')chooseLot(p)
  stageChange(prev)
}
function positionFeature(s,x,y,snap){
  const a=snap?20:1,b=snap?10:1
  ;[s.x,s.y]=snapFeature(s,Math.round(x/a)*a,Math.round(y/b)*b)
}
function eraseFeature(){
  const s=edit.selected
  if(!s?.kind||singletons.includes(s.kind)||edit.drag)return
  const old=packPlan()
  scenery.splice(scenery.indexOf(s),1);syncObstacles();invalidatePlaza()
  chooseLot(null);stageChange(old)
}
function flipFeature(){
  const s=edit.stamp||edit.selected
  if(!s?.kind||s.kind==='pool'||edit.drag)return
  const old=packPlan()
  s.face=(s.face+1)%(s.kind==='fence'?3:2)
  if(!edit.stamp){syncObstacles();invalidatePlaza()}
  stageChange(old)
}
function paintCursor(c,t){
  if(!edit.cursor)return
  const [x,y]=edit.cursor
  if(edit.brush){
    c.save();c.lineWidth=1.6/c.getTransform().a
    c.beginPath();c.ellipse(x,y,edit.radius,edit.radius*.6,0,0,Math.PI*2)
    c.strokeStyle=edit.brush==='erase'?'#ff9078':'#ffe5a2'
    c.fillStyle=c.strokeStyle+'42';c.fill();c.stroke();c.restore()
  }else if(edit.stamp){
    const p=edit.stamp
    positionFeature(p,x,y,edit.snap)
    const blocked=featureIssue(p)
    c.save();c.globalAlpha=blocked?.45:.86;featurePaint(c,p,t);c.restore()
    markFeature(c,p,blocked)
  }
}
function renderTools(){
  const s=edit.stamp||edit.selected,isProp=!!s?.kind
  const lot=s&&!isProp
  el('turnControl').hidden=isProp||!!edit.brush
  el('brushControl').hidden=!edit.brush
  el('propControl').hidden=!isProp
  el('selectMode').classList.toggle('on',!edit.stamp&&!edit.brush)
  el('snap').hidden=!!edit.brush
  el('copyProp').hidden=el('removeProp').hidden=!!edit.stamp||singletons.includes(s?.kind)
  el('mirrorProp').hidden=s?.kind==='pool'
  el('mirrorProp').textContent=s?.kind==='fence'?'转向':'翻转'
  for(const b of el('propList').children){
    const kind=b.dataset.kind
    b.classList.toggle('on',kind===s?.kind)
    const n=scenery.filter(p=>p.kind===kind).length
    b.querySelector('small').textContent=singletons.includes(kind)?'定位':'＋ '+n
  }
  if(edit.tab==='prop')el('drawer').querySelector('small').textContent=scenery.length
  for(const b of document.querySelectorAll('[data-tool]'))b.classList.toggle('on',edit.brush===b.dataset.tool)
  for(const b of document.querySelectorAll('[data-size]'))b.classList.toggle('on',edit.radius===+b.dataset.size)
  el('brushSize').textContent=({18:'单块',45:'中笔',78:'宽笔'})[edit.radius]
  el('angleRange').disabled=el('bearing').disabled=el('rotateLeft').disabled=el('rotateRight').disabled=!lot
  const value=lot?degrees(s):0
  el('heading').textContent=lot?planHeading(s):''
  if(!edit.sliding)el('angleRange').value=value
  if(document.activeElement!==el('bearing'))el('bearing').value=lot?value:''
}
function bindPalette(){
  for(const b of el('paletteTabs').children)b.onclick=()=>{
    endTool();edit.selected=null;tab(b.dataset.tab)
    if(edit.tab==='road')selectBrush('pave',false)
    updatePlanPanel()
  }
  for(const kind of sceneryCodes){
    const single=singletons.includes(kind)
    const p=feature(kind,0,0),art=featureArt(p)
    const b=document.createElement('button'),thumb=makeCanvas(136,120)
    const k=Math.min(2,129/art.w,115/art.h)
    thumb.getContext('2d').drawImage(art.canvas,68-art.w*k/2,60-art.h*k/2,art.w*k,art.h*k)
    b.dataset.kind=kind;b.append(thumb,p.name,document.createElement('small'))
    b.title=single?'选中并移动'+p.name:'新增'+p.name
    b.setAttribute('aria-label',b.title)
    b.onclick=()=>single?chooseLot(scenery.find(q=>q.kind===kind),true):stamp(p)
    el('propList').append(b)
  }
  el('selectMode').onclick=selectMode
  el('removeProp').onclick=eraseFeature
  el('mirrorProp').onclick=flipFeature
  el('copyProp').onclick=()=>stamp(edit.selected)
  const demo=makeCanvas(156,70),dc=demo.getContext('2d')
  dc.fillStyle='#b48157';dc.fillRect(0,0,156,70);dc.translate(-1074,-456);paintPaving(dc)
  document.querySelector('.slabDemo').append(demo)
  for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>selectBrush(b.dataset.tool)
  for(const b of document.querySelectorAll('[data-size]'))b.onclick=()=>{
    edit.radius=+b.dataset.size;selectBrush(edit.brush||'pave')
  }
  el('brushSize').onclick=()=>{edit.radius=({18:45,45:78,78:18})[edit.radius];renderTools()}
  for(const id of ['bare','original'])el(id).onclick=()=>{
    const old=packPlan()
    resetPaving(id==='bare');stageChange(old)
    document.body.classList.remove('open')
    notify(id==='bare'?'石板路已清空，可撤销':'已还原原路，可撤销')
  }
  const slider=el('angleRange'),input=el('bearing')
  slider.oninput=()=>{
    if(!edit.sliding)edit.sliding=packPlan()
    edit.pending=+slider.value
    if(!edit.raf)edit.raf=requestAnimationFrame(flushAngle)
  }
  slider.onchange=slider.onblur=slider.onpointercancel=finishAngle
  input.onchange=()=>{
    if(!edit.selected||edit.selected.kind)return
    if(input.value!==''&&Number.isFinite(+input.value)){
      const prev=packPlan()
      applyAngle(Math.round(+input.value));stageChange(prev)
    }
    input.value=degrees(edit.selected)
  }
  input.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();input.blur();display.focus()}
    if(e.key==='Escape'){input.value=degrees(edit.selected);input.blur();display.focus()}
    e.stopPropagation()
  }
}
function applyAngle(value){
  const s=edit.selected
  if(!s||s.kind||edit.drag)return
  s.turn=((value%360+360)%360)/90
  invalidatePlaza();ensureLot(s);updatePlanPanel()
}
function flushAngle(){
  if(edit.raf)cancelAnimationFrame(edit.raf)
  edit.raf=0
  if(edit.pending!=null){const a=edit.pending;edit.pending=null;applyAngle(a)}
}
function finishAngle(){
  if(!edit.sliding)return
  flushAngle()
  const prev=edit.sliding;edit.sliding=null
  stageChange(prev)
}
