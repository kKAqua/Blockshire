import {installSceneAtlas} from './plaza-atlas.mjs'
// Entry point bundled in the same module as the Studio geometry. Keep the
// native 2:1 projection, degree bearings, thresholds and road encoding intact.
import {installWorkspace} from './plaza-workspace.mjs'
import {createPlazaStorage} from './plaza-storage.mjs'
const plazaStore=createPlazaStorage({
  getItem:key=>localStorage.getItem(key),
  setItem:(key,value)=>localStorage.setItem(key,value),
  removeItem:key=>localStorage.removeItem(key)
})
const bindings={
  tavern:'蓝灯酒馆 · 入店与对话',forge:'锻造工坊 · 入店与制作',fishery:'河岸鱼铺 · 入店与交易',
  tailor:'服装店 · 试衣与交易',furnisher:'家具店 · 入店与交易',smithyard:'铁匠铺 · 柜台',
  produce:'果蔬摊 · 种子商人',trade:'交易摊 · 市场',camp:'旅商营地 · 宠物',shed:'河岸仓棚 · 景观',
  board:'公告栏 · 查看公告',pool:'许愿池 · 许愿与捐赠',sign:'路标 · 返回农场',bin:'回收箱 · 丢弃物品'
}
let workspace
let storedPlan=null,gridVisible=false,savingPlan=false,invalidSave=false,modelState=null
const runtime=new URL(document.body.dataset.runtime,location.href)
el('gridEditor').href=new URL('editor/world/',runtime)
document.body.classList.remove('in-editor')
document.title='河畔广场 · BlockShire Editor 005'
document.querySelector('h1').textContent='河畔广场'
el('storePlan').title='保存至本机 · Ctrl / ⌘ S'
el('testGame').title='在 005 练习环境试玩已保存的布局'
const nativeLoad=loadPublishedPlan
loadPublishedPlan=async function(){
  await nativeLoad()
  if(publishedPlan===initialPlan)throw Error('未取得河畔广场定稿，请刷新重试')
}
loadPlan=function(preview=false){
  try{
    storedPlan=plazaStore.read()
    installPlan(!preview&&storedPlan||publishedPlan)
    const issue=checkPlan()
    if(issue)throw Error(issue)
  }catch(err){
    installPlan(publishedPlan)
    invalidSave=true
    edit.warning='未载入本机布局，原数据已保留。'+err.message
  }
}
// Each grid intersection is a possible snapped anchor. Compose under models.
let snapGrid=null
const nativeLots=drawLots
drawLots=function(c){
  if(gridVisible){
    c.save()
    const k=c.getTransform().a
    if(!snapGrid){
      snapGrid=new Path2D()
      for(let x=0;x<=3470;x+=20){snapGrid.moveTo(x,0);snapGrid.lineTo(x,1707)}
      for(let y=0;y<=1700;y+=10){snapGrid.moveTo(0,y);snapGrid.lineTo(3470,y)}
    }
    c.lineWidth=.7/k;c.strokeStyle='#fffbd64f';c.stroke(snapGrid)
    c.restore()
  }
  nativeLots(c)
}
const nativeUpdate=updatePlanPanel
let objectKey='',outlineItems=[]
function objectList(){
  const all=[...sites,...scenery],query=el('query').value.trim().toLowerCase()
  const key=query+'|'+all.map(p=>[p.id||p.kind,p.x,p.y].join(',')).join('|')
  if(key!==objectKey){
    objectKey=key
    const list=document.createDocumentFragment()
    outlineItems=[]
    for(const s of all){
      if(query&&![s.name,s.id||s.kind,s.x,s.y].join(' ').toLowerCase().includes(query))continue
      const b=document.createElement('button'),type=document.createElement('span'),at=document.createElement('small')
      b.type='button'
      type.textContent=s.kind?'◇':'▣'
      at.textContent=s.x+' · '+s.y
      b.append(type,s.name,at)
      b.onclick=()=>{chooseLot(s);focusItem(s)}
      list.append(b);outlineItems.push([s,b])
    }
    el('outline').replaceChildren(list)
    el('total').textContent=outlineItems.length+' / '+all.length
    if(!outlineItems.length)el('outline').textContent='没有匹配的对象'
  }
  for(const [s,b] of outlineItems)b.classList.toggle('on',s===edit.selected)
}
function focusItem(s){
  if(!s)return
  const v=lots.get(s)
  cam.zoom=Math.max(cam.zoom,2.25)
  cam.panX=cam.panY=0
  cam.anchor=[s.x,v?v.top+v.h*.55:s.y-30]
  el('zoomRead').textContent=Math.round(cam.zoom*100)+'%'
  document.body.classList.remove('propsOpen','open')
  reposition();display.focus({preventScroll:true})
}
function inspector(){
  const s=edit.selected
  const changed=!samePlan(packPlan(),edit.base)
  el('savedState').textContent=invalidSave?'存档需检查':changed?'有未保存的修改':storedPlan&&samePlan(storedPlan,edit.base)?'已保存到本机':'广场定稿'
  el('savedState').classList.toggle('changed',changed||invalidSave)
  el('nSites').textContent=sites.length
  el('nObjects').textContent=scenery.length
  el('nTiles').textContent=plazaPaving.count().toLocaleString('en-US')
  el('itemLabel').textContent=s?.name||'河畔广场'
  el('itemType').textContent=!s?'场景':s.kind?'景物':'建筑'
  el('binding').textContent=s?(bindings[s.kind||s.id]||'独立景物 · '+(obstaclesFor(s).length?'参与碰撞':'可以通行')):'点选场景中的对象，或在下方列表中定位。'
  el('coordinates').hidden=!s
  if(s){
    for(const axis of ['x','y']){
      const field=el('coord'+axis.toUpperCase())
      if(document.activeElement!==field)field.value=s[axis]
    }
    el('modelInfo').hidden=!!s.kind
    el('entryPoint').textContent=s.kind?(singletons.includes(s.kind)?'交互地标 · 保留唯一实例':'可复制或移除'):
      '入口 '+street(s,s.dx,s.dz).map(Math.round).join(' · ')+'　'+degrees(s)+'°'
  }
  el('zoomRead').textContent=Math.round(cam.zoom*100)+'%'
  el('gallery').textContent='组件'
  el('cancelPlan').disabled=!changed
  el('viewNight').setAttribute('aria-pressed',String(optState.night))
  el('turnControl').hidden=!s||!!s.kind
  if(!edit.drag)objectList()
}
updatePlanPanel=function(){
  nativeUpdate()
  if(edit.active)inspector()
}
function stageCopy(plan,message){
  selectMode()
  importPlan(plan)
  overview()
  notify(message+'，确认后点保存。可撤销。',4600)
}
async function persist(){
  if(!edit.active||edit.drag||savingPlan)return false
  if(invalidSave){notify('原存档无法验证，请先导出文件并检查本机存储。',4800);return false}
  finishAngle()
  const issue=checkPlan()
  if(issue){notify(issue,5200);return false}
  const plan=packPlan()
  savingPlan=true
  el('storePlan').disabled=el('testGame').disabled=true
  try{
    const entry=await plazaStore.saveLocked(plan)
    storedPlan=entry.plan
    edit.base=entry.plan
    ui.published=false
    saveHash('arrange')
    inspector()
    notify('已保存到本机 · 005')
    return samePlan(packPlan(),entry.plan)
  }catch(err){notify(err.message,5500);return false}
  finally{savingPlan=false;el('storePlan').disabled=el('testGame').disabled=false}
}
const nativeFinish=finishPlan
finishPlan=function(keep){
  if(!edit.active||edit.drag)return
  if(keep)return persist()
  if(!samePlan(packPlan(),edit.base))stageCopy(edit.base,'已还原本次编辑前的布局')
  else selectMode()
}
function showModel(s){
  if(!edit.active||edit.drag)return
  finishAngle()
  const issue=checkPlan()
  if(issue)return notify(issue,4200)
  // The temporary walk/model view must neither save nor lose the undo stack.
  const draft=packPlan()
  modelState={past:edit.past,future:edit.future,base:edit.base,camera:{...cam},selection:s?.id}
  edit.base=draft
  nativeFinish(false)
  if(s&&!s.kind)showSite(s,'exploded',cameraTurn(s))
  else overview()
}
function backToEdit(){
  document.body.classList.remove('roaming')
  const before=modelState
  startPlan()
  if(before){
    Object.assign(edit,{base:before.base,past:before.past,future:before.future})
    Object.assign(cam,before.camera)
    chooseLot(sites.find(s=>s.id===before.selection)||null)
    resize();inspector()
    modelState=null
  }
}
addEventListener('beforeunload',e=>{
  if(modelState&&!samePlan(packPlan(),modelState.base)){e.preventDefault();e.returnValue=''}
})
function openFiles(){
  try{
    const exists=localStorage.getItem('blockshire.studio.plaza.004.1')!==null
    el('migrate').disabled=!exists
    el('legacyState').textContent=exists?'检测到本机 004 草稿，复制不会修改原件。':'此浏览器没有 004 草稿。可从原设备导出 JSON 后导入。'
  }catch{el('migrate').disabled=true;el('legacyState').textContent='浏览器不允许读取本机存储。'}
  el('project').showModal()
}
function revisions(){
  const list=el('versions')
  list.replaceChildren()
  try{
    const entries=plazaStore.history()
    for(const {time,plan} of entries){
      const b=document.createElement('button')
      b.textContent=new Date(time).toLocaleString('zh-CN',{hour12:false})+'　'+plan.scenery.length+' 件景物　查看'
      b.onclick=()=>{
        el('revisions').close()
        try{stageCopy(plan,'已载入历史布局')}catch(err){notify(err.message)}
      }
      list.append(b)
    }
    if(!entries.length)list.textContent='还没有保存记录。'
    for(const version of ['004','005']){
      const original=plazaStore.backup(version)
      if(!original)continue
      const b=document.createElement('button')
      b.textContent='导出 '+version+' 原始备份'
      b.onclick=()=>download(new Blob([original],{type:'application/json'}),'BlockShire-Plaza-'+version+'.json')
      list.append(b)
    }
  }catch(err){list.textContent=err.message}
  el('revisions').showModal()
}
async function testGame(){
  if(edit.drag||!edit.active)return
  finishAngle()
  const plan=packPlan()
  if(samePlan(storedPlan,plan)){
    if(!previewSavedLayout())return
  }else if(samePlan(publishedPlan,plan)&&!storedPlan){
    if(invalidSave)return notify('请检查本机布局或导出文件。')
  }else{
    if(!confirm('保存当前布局到本机并进入 005 试玩？'))return
    if(!await persist())return
  }
  const url=new URL('ver-005/play/editor.html?plaza=1',runtime)
  if(storedPlan)url.searchParams.set('previewLayout','1')
  if(workspace&&!workspace.prepareGame(url))return
  el('game').src=url.href
  el('practice').hidden=false
  el('game').focus()
}
function closeGame(){
  workspace?.stopGame()
  el('game').src='about:blank'
  el('practice').hidden=true
  display.focus()
}
// These are scale and sight-line guides, never saved actors or new colliders.
// Use the same merchant sprites and accessible counter positions as practice.
let previewCast=true
const hostSheet=new Image(),castOffsets=new Map()
function counterPeople(c,t){
  if(!previewCast||!hostSheet.naturalWidth||edit.drag||edit.brush||edit.stamp||edit.problem)return
  const rowFor={produce:0,trade:1,camp:2}
  const signature=sites.map(s=>[s.x,s.y,s.angle]).join('/')+scenery.map(s=>[s.kind,s.x,s.y,s.face]).join('/')
  if(signature!==counterPeople.signature){
    castOffsets.clear()
    for(const s of sites){
      if(rowFor[s.id]==null)continue
      const [x,y]=door(s),sign=x<s.x?-1:1
      const options=[[-sign*50,19],[sign*50,12],[-sign*40,-20],[sign*40,-18],[0,42]]
      const free=options.map(([a,b])=>[x+a,y+b]).filter(p=>walkable(...p)&&visibleStep([x,y],p))
      const pos=free.find(p=>!pickObject(...p))||free[0]
      if(pos)castOffsets.set(s,pos)
    }
    counterPeople.signature=signature
  }
  for(const [s,[x,y]] of castOffsets){
    if(edit.active&&edit.selected===s)continue
    const row=rowFor[s.id],steps=[[0,0,0,0,1,2,3,3,2,1],[0,1],[0,1,2,3]][row]
    const frame=steps[reduced?0:Math.floor(t*1000/[125,360,120][row])%steps.length]
    const scale=[68,67,66][row]/64
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(scale,scale)
    c.fillStyle='#36233266';c.beginPath();c.ellipse(0,-2,19,5,0,0,Math.PI*2);c.fill()
    c.drawImage(hostSheet,frame*80,row*72,80,72,-40,-70,80,72)
    c.restore()
  }
}
function marketCamera(){
  const w=display.width,h=display.height
  const fit=Math.min(w/bounds[2],h/bounds[3])
  const scale=Math.max(w/1660,Math.min(w/940,h/1050))
  Object.assign(cam,{zoom:clamp(scale/fit,1,9),anchor:[1090,667],panX:0,panY:0})
  optState.follow=false
  reposition()
  el('zoomRead').textContent=Math.round(cam.zoom*100)+'%'
}
function followMarket(){
  overview(true)
  cam.zoom=display.width<600?.78:.62
  cam.panY=-Math.min(109,display.height/7)
  reposition()
  el('zoomRead').textContent=Math.round(cam.zoom*100)+'%'
}
function walkMarket(){
  if(edit.drag||!edit.active)return
  showModel(null)
  if(edit.active)return
  document.body.classList.add('roaming')
  resize()
  followMarket()
  display.focus({preventScroll:true})
}
function mountPanel(){
  workspace=installWorkspace({el,runtime,notify,display,coords,packPlan,walkable,route,plazaEntry,
    canEdit:()=>edit.active&&!edit.drag,finishAngle,selectMode,closeGame,backToEdit,testGame})
  hostSheet.src=new URL('ver-005/play/world/vendors.png',runtime).href
  installSceneAtlas({runtime,notify})
  el('viewCast').onclick=()=>{
    previewCast=!previewCast;el('viewCast').setAttribute('aria-pressed',String(previewCast))
  }
  el('leaveWalk').onclick=backToEdit
  el('skyWalk').onclick=()=>{optState.night=!optState.night;updateControls()}
  el('resetWalk').onclick=followMarket
  el('squareView').onclick=marketCamera
  el('marketWalk').onclick=walkMarket
  const view=new URLSearchParams(location.search)
  if(edit.active){
    resize()
    if(view.get('view')!=='wide')marketCamera()
    if(view.get('light')==='night')optState.night=true
    if(view.get('view')==='walk')walkMarket()
  }
  const nativeDraw=drawPlaza
  drawPlaza=function(c,t,way,hover,printing){
    nativeDraw(c,t,way,hover,printing)
    if(edit.active&&!printing)workspace.paintGates(c)
  }
  el('arrange').onclick=backToEdit
  el('historyList').title='查看和恢复本机保存的版本'
  el('historyList').onclick=revisions
  el('files').onclick=openFiles
  el('mobileHistory').onclick=()=>{el('project').close();revisions()}
  el('details').onclick=()=>{document.body.classList.remove('open');document.body.classList.toggle('propsOpen')}
  el('hideDetails').onclick=()=>document.body.classList.remove('propsOpen')
  el('gallery').addEventListener('click',()=>document.body.classList.remove('propsOpen'))
  el('locate').onclick=()=>focusItem(edit.selected)
  el('modelInfo').onclick=()=>showModel(edit.selected)
  el('inspectModel').onclick=()=>showModel(edit.selected)
  el('query').oninput=objectList
  el('verify').onclick=()=>{
    finishAngle()
    notify(checkPlan()||'通行检查通过 · 10 个建筑入口、石桥及南侧道路可达',4600)
  }
  el('testGame').disabled=false
  el('testGame').onclick=testGame
  el('stopGame').onclick=closeGame
  el('toggleGrid').onclick=()=>{gridVisible=!gridVisible;el('toggleGrid').setAttribute('aria-pressed',String(gridVisible))}
  el('viewNight').onclick=()=>{optState.night=!optState.night;inspector()}
  el('fullView').onclick=()=>{overview();el('zoomRead').textContent='100%'}
  for(const field of [el('coordX'),el('coordY')]){
    field.onchange=()=>{
      const s=edit.selected
      if(!s||edit.drag)return
      const axis=field===el('coordX')?'x':'y'
      if(!field.value||!field.validity.valid){field.value=s[axis];return}
      const prev=packPlan()
      shiftLot(s,axis==='x'?+field.value:s.x,axis==='y'?+field.value:s.y,false)
      stageChange(prev)
      field.value=s[axis]
    }
    field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
  }
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
  for(const b of document.querySelectorAll('.filebar button'))b.addEventListener('click',()=>el('project').close(),true)
  el('migrate').onclick=()=>{
    el('project').close()
    try{
      const plan=plazaStore.legacy()
      if(!plan)throw Error('未找到 004 草稿')
      stageCopy(plan,'已复制 004 布局，原件保留')
    }catch(err){notify(err.message,5000)}
  }
  // In text fields and dialogs keep native editing shortcuts.
  addEventListener('keydown',e=>{
    if(!el('practice').hidden||!el('worldFrame').hidden||!el('placeGate').hidden||document.querySelector('dialog[open]')||e.target.matches?.('input:not([type=range]),textarea'))e.stopImmediatePropagation()
    else if(edit.active&&e.key==='Escape'&&!edit.stamp&&!edit.brush&&!edit.selected){
      document.body.classList.remove('open','propsOpen')
      e.stopImmediatePropagation()
    }
  },true)
  if(edit.active)inspector()
}
if(!location.hash||location.hash==='#plaza')saveHash('arrange')
start().then(mountPanel).catch(err=>{
  console.error(err)
  el('loadText').textContent='载入失败 · '+err.message
})
