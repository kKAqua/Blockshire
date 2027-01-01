// Keep the native plaza and the grid authoring session mounted. The grid
// owns its project and history. The plaza only consumes validated gate data.
export function installWorkspace({el,runtime,notify,display,coords,packPlan,walkable,route,plazaEntry,
  canEdit,finishAngle,selectMode,closeGame,backToEdit,testGame}){
  const frame=el('worldFrame'),choice=el('sceneChoice'),sheet=el('addSheet'),doors=el('gateSheet')
  const sample=id=>['mine','quay','hall'].includes(id)
  let api,placing=null,gates=[],running=null,visiting=false,lastOptions
  function sync(){
    if(!api)return
    const state=api.info(),grid=!frame.hidden,maps=state.maps
    document.title=(grid?maps.find(m=>m.id===state.current)?.title:'河畔广场')+' · BlockShire Editor 005'
    gates=maps.filter(m=>m.gate).map(m=>({id:m.id,title:m.title,x:m.gate.x,y:m.gate.y}))
    const options=JSON.stringify(maps)
    if(lastOptions!==options){
      lastOptions=options
      choice.replaceChildren(new Option('河畔广场',''))
      for(const demo of [false,true]){
        const group=document.createElement('optgroup')
        group.label=demo?'示例地图':'我的场景'
        for(const m of maps.filter(m=>sample(m.id)===demo))group.append(new Option(m.title+(m.gate?' · 已连接':''),m.id))
        if(group.children.length)choice.append(group)
      }
    }
    choice.value=grid?state.current:''
    el('backPlaza').hidden=!grid
    el('editTerrain').hidden=grid
    el('sceneHint').textContent=grid?
      (state.playing?'场景试玩':state.changed?'网格工程 · 有未保存的修改':'网格工程 · 浏览器本机'):
      gates.length?'广场试玩 · '+gates.length+' 个场景入口':'河畔广场 · 原版布局'
    for(const b of [choice,el('editGates'),el('addScene')])b.disabled=!!placing||!!(grid&&state.playing)
    el('editTerrain').disabled=!!placing
  }
  function showGrid(on){
    document.body.classList.remove('open','propsOpen')
    frame.hidden=!on
    document.body.classList.toggle('customScene',on)
    sync()
  }
  function editPlaza(){
    api?.stop()
    showGrid(false)
    if(!canEdit())backToEdit()
    display.focus()
  }
  function returnPlaza(){
    if(visiting){
      visiting=false
      api.stop()
      showGrid(false)
      el('practice').hidden=false
      requestAnimationFrame(()=>{
        if(visiting||el('practice').hidden)return
        const game=el('game')
        game.focus()
        game.contentDocument.querySelector('iframe[src*="scene.html"]')?.focus()
      })
    }else{
      const play=api.info().playing
      editPlaza()
      if(play)testGame()
    }
  }
  function open(id){
    if(!id)return editPlaza()
    if(canEdit())finishAngle()
    showGrid(true)
    api.open(id)
    frame.focus()
  }
  choice.onchange=()=>open(choice.value)
  el('backPlaza').onclick=returnPlaza
  el('gridEditor').onclick=e=>{
    if(!api)return
    e.preventDefault()
    el('project').close()
    open(api.info().current)
  }

  function problem({x,y},except){
    if(!walkable(x,y))return '请放在可走的地面上'
    if(Math.hypot(x-plazaEntry[0],y-plazaEntry[1])<56)return '请留出广场出生点'
    if(gates.some(g=>g.id!==except&&Math.hypot(x-g.x,y-g.y)<94))return '入口距离太近，请留出间距'
    const end=route(plazaEntry,[x,y]).at(-1)
    if(!end||Math.hypot(x-end[0],y-end[1])>1)return '无法从广场出生点走到这里'
    return ''
  }
  function autoGate(){
    for(let ring=1;ring<=9;ring++){
      for(let i=0;i<ring*6;i++){
        const angle=i*Math.PI/(ring*3)
        const p={x:Math.round(plazaEntry[0]+120*ring*Math.cos(angle)),y:Math.round(plazaEntry[1]+108*ring*Math.sin(angle))}
        if(!problem(p))return p
      }
    }
    throw Error('广场周围没有可用位置，请取消自动添加，稍后手动放置入口')
  }
  const base=()=>el('addForm').elements.base.value
  const tips={
    farm:'原版林缘与溪岸。小屋、树木和水井可以移动，泥路可以重画。',
    blank:'从出生点开始，先画地形，再放置建筑、树木、角色和交互点。',
    river:'保留一座可通行的木桥，河道、树木与小路都可以重画。',
    village:'青瓦街市 · 点击屋顶换门面，选树木调树形，沿街拖动种树。',
    room:'从铺好地板的房间开始，可拆墙、布置家具、设置通往其他场景的门。',
    plaza:'将广场布局近似投影到 64 × 64 网格。原广场保持不变，副本使用网格模型，不继承商店交易。'
  }
  for(const option of el('newSize').options){
    option.value=option.text
    option.text=option.value+' × '+option.value
  }
  function changeTemplate(){
    const type=base(),size=el('newSize')
    if(type==='plaza'&&!size.disabled){size.dataset.previous=size.value;size.value='64'}
    if(type!=='plaza'&&size.disabled)size.value=size.dataset.previous
    size.disabled=type==='plaza'
    el('baseTile').hidden=type!=='blank'
    el('templateInfo').textContent=tips[type]
    const canvas=el('scenePreview')
    canvas.hidden=false
    try{
      api.preview(canvas,{n:Number(size.value),template:type,tile:el('newTile').value,plan:type==='plaza'?packPlan():undefined})
    }catch{canvas.hidden=true}
    el('createError').textContent=''
  }
  function create(type){
    if(!api)return
    if(canEdit())finishAngle()
    el('addForm').reset()
    el('newSize').disabled=false
    el('addForm').elements.base.value=type
    const maps=api.info().maps
    let n=1,name
    do{name=(type==='plaza'?'广场副本 ':'我的场景 ')+n++}while(maps.some(m=>m.title===name))
    el('newName').value=name
    changeTemplate()
    sheet.showModal()
    el('newName').select()
  }
  el('blueprints').onchange=el('newSize').onchange=el('newTile').onchange=changeTemplate
  el('addScene').onclick=()=>create('farm')
  el('editTerrain').onclick=()=>create('plaza')
  el('addForm').onsubmit=e=>{
    e.preventDefault()
    const wasHidden=frame.hidden
    try{
      const title=el('newName').value.trim(),template=base()
      if(!title||title==='河畔广场'||api.info().maps.some(m=>m.title===title))throw Error('请使用不重复的场景名称')
      const options={title,n:Number(el('newSize').value),tile:el('newTile').value,template,
        plan:template==='plaza'?packPlan():undefined,gate:el('connectPlaza').checked?autoGate():null}
      showGrid(true)
      api.create(options)
      sheet.close()
      frame.focus()
      sync()
    }catch(err){
      if(wasHidden)showGrid(false)
      el('createError').textContent=err.message
    }
  }

  function manage(){
    const list=el('gateList')
    list.replaceChildren()
    el('gateError').textContent=''
    const maps=api.info().maps.sort((a,b)=>Number(sample(a.id))-Number(sample(b.id)))
    for(const m of maps){
      const row=document.createElement('div'),label=document.createElement('span')
      const name=document.createElement('b'),pos=document.createElement('small')
      row.className='gateRow'
      name.textContent=m.title
      pos.textContent=(sample(m.id)?'示例 · ':'')+(m.gate?'X '+m.gate.x+'　Y '+m.gate.y:'尚未连接')
      label.append(name,pos);row.append(label)
      function button(text,action){
        const b=document.createElement('button')
        b.textContent=text
        b.onclick=action
        row.append(b)
      }
      button(m.gate?'移动':'添加入口',()=>{
        doors.close()
        editPlaza();finishAngle();selectMode()
        placing=m
        el('placeGate').hidden=false
        el('placeGate').firstElementChild.textContent='点击广场地面放置「'+m.title+'」入口'
        sync()
      })
      if(m.gate)button('移除',()=>{
        try{api.gate(m.id,null);manage()}catch(err){el('gateError').textContent=err.message}
      })
      list.append(row)
    }
    if(!doors.open)doors.showModal()
  }
  el('editGates').onclick=manage
  el('gateSave').onclick=async()=>{
    if(!await api.save()){
      el('gateError').textContent='未能保存。请检查浏览器存储空间、其他窗口版本或导出工程备份。'
      return
    }
    doors.close()
    sync()
    if(frame.hidden)notify('场景与入口已保存至本机')
  }
  function cancel(){
    placing=null;el('placeGate').hidden=true;sync()
  }
  el('abortGate').onclick=cancel
  addEventListener('keydown',e=>{
    if(placing&&e.key==='Escape'){cancel();e.stopImmediatePropagation()}
    else if(!frame.hidden&&!api.info().playing&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&!document.querySelector('dialog[open]')){
      e.preventDefault();e.stopImmediatePropagation();api.save()
    }
  },true)
  display.addEventListener('pointerdown',e=>{
    if(!frame.hidden||!canEdit())return
    const [x,y]=coords(e).map(Math.round)
    if(!placing&&!gates.some(g=>Math.abs(x-g.x)<14*unit&&y>=g.y-49*unit&&y<=g.y+3*unit))return
    e.stopImmediatePropagation()
    e.preventDefault()
    if(placing){
      try{
        const msg=problem({x,y},placing.id)
        if(msg)throw Error(msg)
        api.gate(placing.id,{x,y})
        cancel()
      }catch(err){
        el('placeGate').firstElementChild.textContent=err.message+'，请重新选择'
        return
      }
    }
    manage()
  },true)
  let unit=1
  function paintGates(c){
    for(const g of gates){
      c.save();c.translate(g.x,g.y)
      const k=c.getTransform().a
      unit=display.width/(display.clientWidth*k)
      c.scale(unit,unit)
      c.fillStyle='#112b30';c.fillRect(-12,-27,24,28)
      c.fillStyle='#62edc6';c.fillRect(-10,-25,20,25)
      c.fillStyle='#224c51';c.fillRect(-6,-21,12,21)
      c.fillStyle='#8bffff';c.fillRect(-3,-14,6,6)
      const max=gates.length>1?Math.max(2,Math.min(12,Math.floor(92/unit/12)-1)):12
      const title=g.title.length>max?g.title.slice(0,max-1)+'…':g.title
      c.font='bold 12px system-ui';c.textAlign='center'
      const w=c.measureText(title).width+16
      c.fillStyle='#142127ed';c.fillRect(-w/2,-49,w,21)
      c.fillStyle='#8be6bd';c.fillText(title,0,-34)
      c.restore()
    }
  }
  function prepareGame(url){
    if(!gates.length)return true
    try{
      api.check()
      for(const g of gates){
        const reason=problem(g,g.id)
        if(reason)throw Error(g.title+' · '+reason+'，请移动入口')
      }
      running=gates.slice()
      url.searchParams.set('sceneGates','1')
      return true
    }catch(err){notify(err.message,5200);return false}
  }
  addEventListener('message',e=>{
    if(!running||visiting||e.source!==el('game').contentWindow||e.origin!==location.origin)return
    if(e.data?.type==='blockshire:005:gates-ready')
      e.source.postMessage({type:'blockshire:005:gates',gates:running},location.origin)
    if(e.data?.type==='blockshire:005:enter'&&running.some(g=>g.id===e.data.id)){
      visiting=true
      el('practice').hidden=true
      showGrid(true)
      if(!api.play(e.data.id))returnPlaza()
      else requestAnimationFrame(()=>{
        if(!visiting)return
        frame.focus()
        frame.contentDocument.getElementById('stage')?.focus()
      })
    }
  })
  frame.addEventListener('scene-edit',()=>{if(visiting)closeGame()})
  frame.addEventListener('scene-return',returnPlaza)
  frame.addEventListener('scene-new',()=>create('farm'))
  frame.addEventListener('scene-sync',sync)
  frame.addEventListener('scene-ready',()=>{
    api=frame.contentWindow.worldWorkspace
    sync()
    const preset=new URL(location.href).searchParams.get('template')
    if(['farm','village'].includes(preset))create(preset)
  })
  for(const b of [choice,el('editGates'),el('addScene'),el('editTerrain')])b.disabled=true
  frame.src=new URL('editor/world/?studio=005&v=orchard1',runtime).href
  return {prepareGame,stopGame(){running=null;visiting=false},paintGates}
}
