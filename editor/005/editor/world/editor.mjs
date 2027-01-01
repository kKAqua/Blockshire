import {framing,walkFrame,shorten} from './play-motion.mjs'
import {createRealm,destinations,addConnectedMap,district,resolvePlace,travel,arrival,pairDoor,landmarks,makeCluster,stampCluster} from './realm.mjs'
import {readRealm,commitRealm} from './realm-storage.mjs'
import {connectTools,terms,catalogue,catalogKey} from './realm-catalog.mjs'
import {drawScreen,screenNames,newScreens} from './realm-screens.mjs'
import {loadInterior,packInterior} from './interior-art.mjs'
import {interiorShell,snapFurnishing} from './interiors.mjs'
import {riverParts,fieldParts} from './river-models.mjs'
import {surround} from './estate-layout.mjs'
import {actors,loadEstate,packEstate} from './estate-art.mjs'
import {maxMaps,forms,trees,lightSources,appearance,copyLook,estate,panels,initial,validate,makeMap,items,terrain,groups,hero,grid,reach,nearby,R,spot,inside,idx,tiles,size,obj,land,cells} from './world.mjs'
import {paintTerrain,grove} from './terrain-tools.mjs'
import {createScene} from './scene-templates.mjs'
import {project as projectPoint,ground,compose,thumb,model,tile,unproject,rotate} from './renderer.mjs'
const $=id=>document.getElementById(id),root=$('studio'),cloud=root.dataset.cloud==='1'
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const icons={
 hand:'M8 13V5a1.5 1.5 0 013 0v6-8a1.5 1.5 0 013 0v8-6a1.5 1.5 0 013 0v7-4a1.5 1.5 0 013 0v8a6 6 0 01-6 6h-2c-3 0-4-2-8-8Q2 10 5 11l3 2Z',
 select:'M5 3l15 10-7 1-4 6Z',brush:'M11 13L20 3q3-1 1 3l-8 10M9 13c-6 0-2 6-7 7 6 2 12 0 10-5z',erase:'M3 14L14 3l7 7-11 11H9ZM8 9l7 7m-5 5h11',grid:'M3 3H21V21H3ZM3 9H21M3 15H21M9 3V21M15 3V21',lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3',layers:'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',cube:'M12 2L3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
 search:'M17 10a7 7 0 11-14 0 7 7 0 0114 0ZM15 15l6 6',undo:'M4 5v6h6M4 11C7 3 21 4 21 14q0 5-7 6',redo:'M20 5v6h-6M20 11C17 3 3 4 3 14q0 5 7 6',add:'M12 5v14M5 12h14',sub:'M5 12h14',reset:'M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5M9 12h6m-3-3v6',play:'M6 3l14 9-14 9Z',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',publish:'M4 12a8 8 0 018-8 8 8 0 018 8 8 8 0 01-8 8 8 8 0 01-8-8ZM8 12l3 3 5-6',rotate:'M21 10V4m0 6h-6m6 0a9 9 0 10-2 8',clock:'M3 12a9 9 0 1018 0 9 9 0 10-18 0M12 7v6l4 2',sun:'M7 12a5 5 0 1010 0 5 5 0 10-10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',moon:'M20 15a9 9 0 01-11-11A9 9 0 1020 15Z',dusk:'M2 16h20M5 20h14M6 16a6 6 0 0112 0M12 3v4M3 7l3 3m12 0 3-3',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4 0v-7',copy:'M8 8h12v13H8zM4 16H3V3h12v1',
 menu:'M3 6h18M3 12h18M3 18h18',tune:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h5m4 0h9M8 4h4v4H8zm5 6h4v4h-4zm-5 6h4v4H8z',eye:'M2 12Q12-3 22 12 12 27 2 12ZM9 12a3 3 0 106 0 3 3 0 10-6 0',off:'M3 3l18 18M4 9l-2 3q4 8 14 6M8 6q8-4 14 6l-2 3',
 block:'M12 2l9 5v10l-9 5-9-5V7zM8 8l8 8m0-8-8 8',flag:'M5 22V3q5-3 8 0t7 0v11q-4 3-7 0t-8 0',close:'M5 5l14 14M19 5L5 19',move:'M12 2v20M2 12h20m-3-3 3 3-3 3M9 5l3-3 3 3M5 9l-3 3 3 3m4 4 3 3 3-3',more:'M5 12h.2m6.8 0h.2m6.8 0h.2'
}
const icon=(k,s=17)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='more'?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
const button=(id,k,label,cl='flat icon',text='')=>'<button data-act="'+id+'" class="'+cl+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+(k?icon(k):'')+text+'</button>'
const sep='<i class="sep"></i>'
const b=button
const updateLabel=cloud?'更新私人试玩':'更新本机试玩'
const modes=[['select','select','选择与移动 V'],['hand','hand','平移 H'],['brush','brush','绘制地形 B'],['erase','erase','橡皮擦 E']]
const lamps=[['dawn','sun','清晨'],['day','sun','白天'],['dusk','dusk','黄昏'],['night','moon','夜晚']]
const readOnly=root.dataset.player==='1',embedded=document.getElementById('scene-data')
const params=new URLSearchParams(location.search)
const realm=!!root.dataset.realm||readOnly&&params.has('realm')
const runtime=new URL(root.dataset.runtime||'../../',location.href)
if(realm&&location.hash.startsWith('#layout/'))location.replace('classic.html'+location.hash)
const projectKey=realm?'BlockShire:005:blueprint:':'BlockShire:005:world:',live=readOnly||new URL(location.href).searchParams.has('play')
const practice=readOnly&&!embedded&&parent!==window&&new URL(location.href).searchParams.get('practice')==='1'
if(practice)root.classList.add('practice')
let partKey='',nearKey='',nearTarget,screenId='',caption=0,kit=null,party={},simLight='',activeScreen='',ready=!realm
let project=realm?createRealm():initial(),current=project.start,sel=realm?null:1,mode='select',leftTab='组件',category=realm?'街市':'全部',placing=null,brush='p',radius=1,lines=false,collision=false,hidden=new Set(),playing=false,player,hover,drag,pick=()=>{},last=0,dirty=true,undo=[],redo=[],path=[],interact,space=false,revision=0,changed=false,saving=false,remote=true,seq=0,pointer,rotation=0,viewAngle=0
const hosted=!cloud&&!live&&window.frameElement?.id==='worldFrame'&&parent!==window
const shapes={brush:'画笔',line:'直线',rect:'矩形',fill:'填充'}
let shape='brush',planting=false,selectedTile=null
function reportHost(kind='sync'){
 if(hosted)window.frameElement.dispatchEvent(new CustomEvent('scene-'+kind))
}
if(hosted)root.classList.add('hosted')
const cam={r:0,cx:19.3,cy:19.3,zoom:2}
const map=()=>project.maps.find(m=>m.id===current)||project.maps[0]
const selected=()=>map().objs.find(o=>o.id===sel)
const group=k=>Object.keys(groups).find(g=>groups[g].includes(k))
const opt=(v,s,match)=>'<option value="'+esc(v)+'" '+(v===match?'selected':'')+'>'+esc(s)+'</option>'
const short=(s)=>'<span class="biglabel">'+s+'</span>'
root.innerHTML=`<header>
 <div class="logo"><svg viewBox="0 0 24 24" width="27" height="27"><path fill="#88eaba" d="M2 4h7v2h3v6H8V9H4V7H2zM13 8V5h3V3h7v6h-3v2h-5v4h-2v5h-3v-8h3z"/><path fill="#46ad83" d="M2 7h3v2h4v3H7v-1H4V9H2zm16 1h5v2h-3v2h-5v3h-2v5h-2v-3h1v-6h4V9h2z"/></svg><strong>BlockShire</strong><span class="badge">005</span></div>
 ${root.dataset.plaza&&!hosted?'<a class="plazaBack" href="../../" title="回到河畔广场">广场</a>':''}<i class="sep soft"></i>${b('assets','layers','组件库','icon flat mobile',hosted?'地形 / 组件':'')}${realm?b('directory','layers','场景目录','directory',short('场景目录')):''}<select id="maps" aria-label="场景"></select>${b('new','add','新建场景','icon flat extra')}${b('menu','more','场景管理与导入导出','flat icon',hosted?short('场景管理'):'')}
 <div class="grow"></div><span id="status" class="muted"></span>
 ${b('undo','undo','撤销 Ctrl Z','icon flat extra')}${b('redo','redo','重做 Ctrl Shift Z','icon flat extra')}${b('history','clock','版本记录','icon flat extra')}${b('properties','tune','属性','mobile right flat icon')}
 ${b('save','save','保存草稿 Ctrl S','flat',short('保存草稿'))}${b('play','play','试玩 P','',short('试玩'))}${b('publish','publish',updateLabel,'accent',short(updateLabel))}
 </header>
 <aside id="left"><div id="tabs" class="tabs"></div><div class="search">${icon('search',16)}<input id="query" placeholder="搜索组件…" autocomplete="off"></div><div id="filters" class="chips"></div><div id="assets"></div><div class="foot">${b('new','add','新建场景','fill','新建场景')}</div></aside>
 <main id="view">
 <div id="screenLayers" hidden></div>
 <canvas id="stage" tabindex="0" aria-label="场景画布"></canvas>
 <div class="float tools edit-only">${modes.map(([id,k,n])=>b(id,k,n)).join('')}${sep}${b('grid','grid','网格 G')}${b('collision','block','碰撞 C')}${sep}${b('rotate','rotate','旋转选中组件 R')}${b('copy','copy','复制组件 Ctrl D')}${b('trash','trash','删除组件 Delete')}</div>
 <div id="help" class="maphint edit-only" hidden></div>
 <div class="float light edit-only">${lamps.map(([id,k,n])=>b(id,k,n)).join('')}</div>
 <div class="float zoom">${b('camera','rotate','旋转相机 Q')}${sep}${b('out','sub','缩小')}${realm||readOnly?'<button id="fit" class="mini flat" data-act="fit" title="全景 / 返回近景" aria-label="全景 / 返回近景"><span id="scale"></span> ▾</button>':'<span id="scale" class="mini"></span>'}${b('in','add','放大')}${sep}${b('home','reset','居中 F')}</div>
 <div class="float player-only tools"><b id="level"></b>${b('route','flag','按入口寻路','flat','寻路')}${realm?b('cycle','sun','切换时段','flat'):''}${b('edit','close','返回编辑','flat','返回编辑')}</div>
 <div id="walkinfo" class="float player-only playhint"></div>
 <div id="toast" role="status" class="float"></div>
 </main>
 <aside id="right"></aside>
 <footer><span id="pos">X 19　Y 19</span><span id="count"></span><span class="grow"></span><span class="small-hide">空格拖动平移　·　滚轮缩放　·　R 旋转　·　Esc 取消</span><span id="mode"></span></footer>
 <dialog id="dialog"></dialog><input id="import" hidden type="file" accept="application/json,.json">
`
const cv=$('stage'),g=cv.getContext('2d',{alpha:false})
const set=(id,html)=>$(id).innerHTML=html
const status=(msg,warn=false)=>{$('status').textContent=msg;$('status').className=warn?'warning':'muted'}
let toastTimer
function toast(s){
 if($('dialog').open){
  const warning=$('warning')||document.createElement('p')
  warning.textContent=s;warning.id='warning';warning.setAttribute('role','alert')
  $('dialog').append(warning)
  warning.scrollIntoView({block:'nearest'});return
 }
 $('toast').textContent=s;$('toast').style.display='block';clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('toast').style.display='none',3200)
}
function dialog(title,html){
 if(playing)stopInput()
 const d=$('dialog')
 d.innerHTML='<div class="sp"><h2>'+esc(title)+'</h2>'+b('close','close','关闭')+'</div>'+html
 if(!d.open)d.showModal()
}
const close=()=>$('dialog').close()
function snapshot(){return JSON.stringify({project,current,sel,screenId,caption})}
function mark(){changed=true;seq++;status('草稿未保存',true);try{localStorage.setItem(projectKey+'pending',JSON.stringify({revision,project}))}catch{status('存储不足，请导出',true)}}
function edit(before,redraw=true){
 if(before===snapshot())return
 undo.push(before);if(undo.length>Math.max(6,Math.min(60,Math.floor(50000000/before.length))))undo.shift()
 redo=[];mark();if(redraw)refresh();else sync()
}
function modify(fn){const old=snapshot();fn();edit(old)}
function reverse(a,b){
 if(!a.length)return
 b.push(snapshot());const old=current;({project,current,sel,screenId,caption}=JSON.parse(a.pop()));mark()
 resetMode();if(current!==old)home();refresh()
}
let assets
function warmArt(){
 return assets??=Promise.all([loadEstate(),loadInterior()]).then(groups=>{
   const results=groups.flat()
   root.dataset.art=results.every(r=>r.status==='fulfilled')?'ready':'partial'
   if(root.dataset.art!=='ready')toast('部分素材未加载，暂用立体模型')
   invalidate()
   if(!playing){
    library()
    if(!$('right').contains(document.activeElement))inspector()
   }
 })
}
let closeView,pass,intro,manualZoom=false
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const held=new Set(),taps=new Set()
const movement={a:'left',d:'right',w:'up',s:'down',arrowleft:'left',arrowright:'right',arrowup:'up',arrowdown:'down'}
function stopInput(){held.clear();taps.clear();if(drag?.type==='stick')drag=null}
function steer(){
 if(closeView)fitMap()
 if(intro)followPlayer(1,true)
 path=[];interact=null;player.goal=null
}
function controls(){
 const down=dir=>Number([...held,...taps].some(key=>movement[key]===dir))
 const touch=drag?.type==='stick'&&drag.active
 const dx=touch?drag.dx:down('right')-down('left'),dy=touch?drag.dy:down('down')-down('up')
 const quick=taps.size&&(!held.size||(!realm&&!project.screens))
 taps.clear()
 return {dx,dy,quick,run:touch?Math.hypot(dx,dy)>52:held.has('shift'),interact:!!interact,reduced:reduced.matches}
}
function followPlayer(dt,snap=false){
 if(!player||closeView)return
 const m=map(),modern=!!(project.screens||realm)
 const f=framing(m,cv.width,cv.height)
 if(snap)intro=null
 if(modern&&!manualZoom&&!activeScreen){
  cam.zoom=f.zoom
  if(intro){
   intro.elapsed+=dt
   const t=reduced.matches?1:Math.min(1,Math.max(0,(intro.elapsed-.30)/1.04))
   const mix=t*t*(3-2*t)
   cam.zoom=intro.zoom+(f.zoom-intro.zoom)*mix
   cam.cx=intro.x+(player.x+.5-intro.x)*mix
   cam.cy=intro.y+(player.y+.5-intro.y)*mix
   const [a,b]=unproject(f.x*mix,f.y*mix,cam.r)
   cam.cx-=a;cam.cy-=b
   if(t===1)intro=null
   set('scale',Math.round(cam.zoom*100)+'%')
   dirty=true;return
  }
 }
 const [dx,dy]=modern&&!activeScreen?unproject(f.x*f.zoom/cam.zoom,f.y*f.zoom/cam.zoom,cam.r):[-cam.look-cam.lift,cam.look-cam.lift]
 const x=player.x+.5-dx-cam.cx,y=player.y+.5-dy-cam.cy
 const gain=snap||reduced.matches?1:1-Math.exp(-f.rate*dt)
 if(snap||Math.abs(x)+Math.abs(y)>.001){
  cam.cx+=x*gain;cam.cy+=y*gain;dirty=true
 }
}
function resetPlayCamera(enter=false){
 closeView=null;manualZoom=false;intro=null
 const m=map()
 cam.look=cam.lift=0
 if(!project.screens&&!realm||activeScreen){
  // Keep centred framing for legacy grid projects and authored title screens.
  cam.zoom=m.style==='town'?Math.max(.95,Math.min(3.1,cv.width/690,cv.height/390)):estate(m)?Math.max(.79,Math.min(2.6,cv.width/790,cv.height/440)):Math.min(4,Math.max(2,Math.round(cv.width/425)))
  cam.look=cv.width<600&&m.objs.some(o=>o.kind==='field')&&m.objs.some(o=>o.kind==='cottage')?-Math.min(3.9,m.n*.12):0
  cam.lift=m.id==='market'?-3.5:0
 }else if(enter&&m.style==='model'&&!m.id.startsWith('room-')&&!reduced.matches){
  const zoom=Math.min(framing(m,cv.width,cv.height).zoom,cv.width/(m.n*29),cv.height/(m.n*17))
  intro={elapsed:0,zoom,x:m.n/2-.9,y:m.n/2-.9}
 }
 followPlayer(0,!intro)
 set('scale',Math.round(cam.zoom*100)+'%')
 dirty=true
}
function fitMap(){
 if(playing&&intro)resetPlayCamera()
 if(closeView?.id===current){
  Object.assign(cam,closeView.view);closeView=null
  if(playing)followPlayer(0,true)
 }else{
  closeView={id:current,view:{cx:cam.cx,cy:cam.cy,zoom:cam.zoom,r:cam.r}}
  const n=map().n
  cam.cx=cam.cy=n/2
  cam.zoom=Math.max(.125,Math.min((cv.width-26)/(n*32+68),(cv.height-126)/(n*16+174)))
  const [dx,dy]=rotate(-2,-2,-cam.r)
  cam.cx+=dx;cam.cy+=dy
 }
 invalidate();sync()
}
function home(){
 if(playing)return resetPlayCamera()
 closeView=null
 const m=map()
 cam.look=cam.lift=0
 cam.cx=cam.cy=m.id==='quay'?19:m.n/2
 cam.zoom=Math.min(3,Math.max(.85,Math.round(Math.min(cv.width/456,cv.height/304)*4)/4))
 if(hosted&&m.id.startsWith('scene-'))cam.zoom=Math.min(2.5,Math.max(.125,Math.min((cv.width-40)/(32*m.n),(cv.height-70)/(16*m.n))))
 if(estate(m)&&m.id!=='quay'){
  const aspect=cv.width/Math.max(1,cv.height)
  cam.zoom=Math.min(3,Math.max(.25,cv.width/((aspect<.85?24:35)*m.n),Math.min(cv.width/(25*m.n),cv.height/(26*m.n))))
  if(m.style==='town')cam.zoom=Math.min(2.5,Math.max(.25,cv.width/((aspect<.85?21:31)*m.n)))
  else if(aspect<.85&&m.objs.some(o=>o.kind==='cottage')){
   cam.cx-=m.n*.065;cam.cy+=m.n*.065
  }
 }
 if(realm||m.id==='market'){
  const start=hero(m)
  if(m.id==='market'&&start){
   cam.cx=start.x-3.5;cam.cy=start.y-3.5
   cam.zoom=Math.max(.76,Math.min(2.1,cv.width/(cv.width<560?500:890),cv.height/540))
  }else if(m.style==='model'){
   cam.zoom=Math.min(3,Math.max(.42,Math.min(cv.width/(m.n*29),cv.height/(m.n*17))))
   cam.cx-=.9;cam.cy-=.9
  }else if(estate(m))cam.zoom=Math.max(.42,Math.min(2,cv.width/(m.n*26),cv.height/(m.n*16)))
 }
 if(m.style==='model'&&m.tiles.some(t=>'JKLMNO'.includes(t)))cam.zoom=Math.min(3,Math.max(.55,Math.min(cv.width/(m.n*26),cv.height/(m.n*18))))
 if(m.id==='hall')cam.zoom=Math.max(cam.zoom,1.5)
 if(realm&&cv.width<640&&m.id!=='market'){
  const indoor=m.style==='model'
  const focus=hero(m)
  if(focus&&!indoor){
   cam.cx=focus.x+.5
   cam.cy=focus.y+.5
  }
  cam.zoom=Math.max(cam.zoom,Math.min(indoor?1.65:1.15,cv.width/(indoor?320:462)))
 }
 cam.r=0;invalidate()
}
function invalidate(){cam.bg=null;dirty=true}
function resetMode(){kit=null;selectedTile=null;planting=false;mode='select';placing=null;hover=null;drag=null;rotation=0;dirty=true}
function chooseMap(id){
 if(!project.maps.some(m=>m.id===id))return
 screenId='';caption=0;current=id;sel=realm?null:map().objs[0]?.id;hidden.clear();resetMode()
 if(realm){
  category=id==='market'?'街市':map().style==='model'?'家具':id.startsWith('wild-')?'宠物':'农场'
  leftTab='组件';$('query').value='';$('assets').scrollTop=0;$('right').scrollTop=0
  $('left').classList.remove('open');$('right').classList.remove('open')
 }
 home();refresh()
}
function sync(){
 if(hosted&&window.worldWorkspace)reportHost()
 set('maps',realm?mapOptions(screenId||current):project.maps.map(m=>opt(m.id,m.title,current)).join(''))
 root.classList.toggle('screenEditor',!!screenId&&!playing)
 const m=map(),focus=selected()
 set('count',m.n+' × '+m.n+' 格　·　'+m.objs.length+' 个组件')
 set('mode',playing?'试玩模式':placing?'摆放 · '+esc(placing.name):({select:'选择模式',brush:'画笔 '+radius+' × '+radius,hand:'平移模式',erase:'橡皮擦'})[mode])
 if($('fit'))$('fit').setAttribute('aria-pressed',String(!!closeView))
 set('scale',Math.round(cam.zoom*100)+'%')
 for(const el of root.querySelectorAll('button[data-act]')){
  const id=el.dataset.act
  if(['select','hand','brush','erase','grid','collision','dawn','day','dusk','night'].includes(id))
   el.classList.toggle('on',(!placing&&mode===id)||m.light===id||(id==='grid'&&lines)||(id==='collision'&&collision))
  if(id==='undo'||id==='redo')el.disabled=!(id==='undo'?undo:redo).length
  if(['rotate','trash','copy'].includes(id))el.disabled=(!focus&&!placing)||(id!=='copy'&&!placing&&focus?.locked)
  if(id==='save'||id==='publish')el.disabled=saving
 }
 const msg=kit?'点击地面放置「'+kit.name+'」 · Esc 结束':planting?'沿草地拖动画树 · 一次撤销整笔 · Esc 结束':placing?'点击空格放置 '+placing.name+' · R 旋转 · Esc 结束':mode==='brush'?shapes[shape]+' · '+terrain[brush][0]+(['line','brush'].includes(shape)?' · '+radius+' × '+radius:''):mode==='erase'?'点击移除组件或拖动恢复草地':collision?'红色区域无法通行':''
 $('help').textContent=msg;$('help').hidden=!msg
 cv.style.cursor=playing?'pointer':mode==='hand'?'grab':mode==='select'&&!placing?'default':'crosshair'
}
function refresh(){sync();if(!playing){library();inspector()}updateOverlay();invalidate()}
function chooseAsset(kind,preset){
 kit=null
 selectedTile=null;planting=false;placing=obj(kind,0,0,0,0,nextId());sel=null;mode='select';rotation=0;hover=null
 if(preset){copyLook(preset,placing);placing.name=preset.name}
 if(kind==='hero')placing.id=hero(map())?.id??nextId()
 $('left').classList.remove('open');refresh()
}
let lazyCards
function library(){
 lazyCards?.disconnect()
 if(playing)return
 if(screenId)return layerLibrary()
 set('tabs',['组件','地形','层级'].map((name,i)=>b('tab:'+name,['cube','grid','layers'][i],name,leftTab===name?'on':'',name)).join(''))
 const q=$('query').value.toLowerCase(),m=map()
 $('query').placeholder=leftTab==='层级'?'搜索场景对象…':'搜索'+leftTab+'…'
 set('filters',leftTab==='组件'?['全部',...Object.keys(groups)].map(n=>b('cat:'+n,null,n,n===category?'on':'',n)).join(''):leftTab==='地形'?'<div class="paintTools">'+Object.entries(shapes).map(([k,title])=>b('shape:'+k,null,title,shape===k?'on':'',title)).join('')+'</div>'+(['line','brush'].includes(shape)?[1,3,5].map(n=>b('radius:'+n,null,'笔刷 '+n,radius===n?'on':'',n+' × '+n)).join(''):''):'')
 let html=''
 if(leftTab==='组件'&&project.presets?.length){
  const rows=project.presets.map((p,i)=>[p,i]).filter(([p])=>(category==='全部'||group(p.kind)===category)&&(p.name+p.kind).toLowerCase().includes(q))
  if(rows.length)html+='<h3>我的预设 <small>'+rows.length+'</small></h3><div class="cards">'+rows.map(([p,i])=>
   '<div class="savedItem"><button class="item" data-act="preset:'+i+'"><canvas width="170" height="134" data-art="'+p.kind+'" data-preset="'+i+'"></canvas><span>'+esc(p.name)+'</span></button>'+b('forget:'+i,'close','移除预设','flat icon forget')+'</div>').join('')+'</div>'
 }
 if(leftTab==='地形'){
  html='<div class="cards">'+Object.keys(terrain).filter(k=>terrain[k][0].includes(q)).map(k=>'<button class="item '+(mode==='brush'&&brush===k?'on':'')+'" data-act="tile:'+k+'"><canvas data-tile="'+k+'" width="96" height="64"></canvas>'+terrain[k][0]+'</button>').join('')+'</div>'
 }else for(const [name,kinds] of Object.entries(groups)){
  if(leftTab==='组件'){
   if(category!=='全部'&&category!==name)continue
   const ks=kinds.filter(k=>(items[k].name+k).toLowerCase().includes(q))
   if(!ks.length)continue
   html+='<h3>'+name+' <small>'+ks.length+'</small></h3><div class="cards">'+ks.map(k=>'<button draggable="true" data-act="item:'+k+'" class="item '+((placing||selected())?.kind===k?'on':'')+'"><canvas width="170" height="134" data-art="'+k+'"></canvas>'+items[k].name+'</button>').join('')+'</div>'
  }else{
   const objs=m.objs.filter(o=>kinds.includes(o.kind)&&(o.name+o.kind+o.id).toLowerCase().includes(q))
   if(!objs.length)continue
   html+='<div class="layerhead">'+name+' · '+objs.length+'<div class="grow"></div>'+b('layer:'+name,hidden.has(name)?'off':'eye','显示或隐藏')+'</div>'
   if(!hidden.has(name))html+=objs.map(o=>'<button data-act="focus:'+o.id+'" class="flat line '+(o.id===sel?'on':'')+'"><canvas width="60" height="52" data-art="'+o.kind+'"></canvas><span class="scene-title">'+esc(o.name)+'</span><i class="grow"></i>'+(o.locked?icon('lock',13):'<small>'+o.id+'</small>')+'</button>').join('')
  }
 }
 if(realm&&leftTab==='组件'&&project.clusters?.length)html='<h3>组合库</h3>'+project.clusters.map((a,i)=>'<div class="row">'+b('stamp:'+i,'layers','放置组合','line',esc(a.name)+' · '+a.objects.length)+b('unlist:'+i,'close','移除组合','flat icon')+'</div>').join('')+html
 set('assets',html||'<p class="muted">没有找到匹配的组件</p>')
 const layers=new Map(m.objs.map(o=>[o.id,o]))
 const cards=$('assets').querySelectorAll('[data-art]')
 function drawCard(c){
   const id=Number(c.parentElement.dataset.act.split(':')[1])
   const o=c.dataset.preset===undefined?layers.get(id)||obj(c.dataset.art,0,0):{...obj(c.dataset.art,0,0),...project.presets[id]}
   thumb(c,o,0,estate(m),m.style==='town')
 }
 if(realm&&cards.length>40&&window.IntersectionObserver){
  lazyCards=new IntersectionObserver((entries,observer)=>{
   for(const {target,isIntersecting} of entries)if(isIntersecting&&target.isConnected){
    drawCard(target);observer.unobserve(target)
   }
  },{root:$('assets'),rootMargin:'140px'})
  cards.forEach(c=>lazyCards.observe(c))
 }else cards.forEach(drawCard)
 $('assets').querySelectorAll('[data-tile]').forEach(c=>{const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(tile(c.dataset.tile,1),0,8,96,48)})
}
function nextId(){return Math.max(0,...map().objs.map(o=>o.id))+1}
function inspector(){
 if(playing)return
 if(screenId)return screenInspector()
 const o=placing||selected(),m=map(),title='<div class="sp lefttitle"><h3>属性检查器</h3>'+b('menu','more','场景配置')+'</div>'
 if(!o){
  const t=selectedTile
  const cell=t&&inside(m,t.x,t.y)?'<section><h3>'+icon('grid')+'地块 · X '+t.x+'　Y '+t.y+'</h3><label>地形<select data-ground aria-label="选中地块的地形">'+Object.entries(terrain).map(([k,[name]])=>opt(k,name,m.tiles[idx(m,t.x,t.y)])).join('')+'</select></label></section>':''
  set('right',title+cell+(realm?linksView(m):'')+'<section><h3>'+icon('layers')+'场景设置</h3><input data-map="title" value="'+esc(m.title)+'" maxlength="36"><p>'+m.n+' × '+m.n+' 格 · '+m.objs.length+' 个组件</p>'+'<label>场景画风<select data-style aria-label="场景画风">'+[['meadow','自由地形'],['town','青瓦街市'],['estate','原画背景'],['model','立体模型']].filter(([key])=>!realm||key!=='estate'||m.style==='estate').map(([id,label])=>opt(id,label,m.style||(estate(m)?'estate':'model'))).join('')+'</select></label>'+(estate(m)&&!['town','meadow'].includes(m.style)?'<p>原画外围不可选中。拆分只在空闲草地和苔藓上重建林带与溪流，可撤销。</p>'+b('unpack','layers','拆分为可编辑环境','accent fill','拆分为可编辑环境'):'')+b('start','flag','出生场景','fill',project.start===m.id?'默认进入此场景':'设为起始场景')+'</section><section class="stack">'+b('validate','publish','场景检查','fill','检查全部场景')+b('history','clock','历史版本','fill','版本记录')+b('export','save','导出','fill','导出工程 JSON')+'</section>');return
 }
 const [w,d]=size(o),lock=o.locked?'disabled':''
 const isActor=o.kind==='hero'||o.kind==='villager'
 const variants=estate(m)&&!o.slice&&forms(o)
 const same=m.objs.filter(a=>a.kind===o.kind&&a!==o&&!a.locked&&!a.slice).length
 const formView=variants?`<section class="look"><h3>${trees.includes(o.kind)?'树形':'建筑门面'}</h3>
 <div class="formButtons">${variants.map((name,i)=>`<button class="${(o.form||0)===i?'on':''}" data-act="form:${i}" ${lock}><canvas width="128" height="110" data-form="${i}"></canvas>${name}</button>`).join('')}</div>
 ${trees.includes(o.kind)?b('grove','brush','连续种树',planting?'fill on':'fill',planting?'结束连续种树':'连续种树'):''}
 </section>`:''
 const glow=lightSources.includes(o.kind)?`<div class="row"><span>灯光</span><select aria-label="灯光" data-prop="glow" ${lock}>${['关闭','柔和','明亮','强光'].map((n,i)=>opt(i,n,o.glow??1)).join('')}</select></div>`:''
 const manage=o.kind==='hero'||o.slice?'':`<div class="row looks">${b('keepLook','save','保存外观预设','grow','存为预设')}${same?b('matchLook','layers','同类套用','grow','同类套用'):''}</div>`
 const field=(k,l,min,max)=>'<label>'+l+'<input '+lock+' type="number" data-prop="'+k+'" value="'+o[k]+'" min="'+min+'" max="'+max+'"></label>'
 const check=(k,l)=>'<label class="switch">'+l+'<input type="checkbox" '+(o[k]?'checked':'')+' data-prop="'+k+'" '+(k==='locked'?'':lock)+'></label>'
 set('right',title+`<section><div class="sp"><div class="scene-title">${esc(o.name)}</div><small class="mini">${placing?'待放置':'#'+o.id}</small></div><div style="height:10px"></div><canvas id="prop" class="propview" width="392" height="274"></canvas><div class="preview-meta"><small>${w} × ${d} 格 · ${group(o.kind)}</small>${isActor?b('poses','play','核对人物动作','flat','四向动作'):b('model','cube','模型拆解','flat',fieldParts[o.kind]?'体积剖面':'模型拆解')}</div></section>
 ${formView}${extraProps(o,lock)}
 <section><h3>${icon('move')}变换</h3><div class="row">${placing?'':field('x','X 坐标',0,m.n-w)+field('y','Y 坐标',0,m.n-d)}${field('h','高度',0,40)}</div>
 <div class="row"><span>朝向</span><select data-prop="r" ${lock}>${[0,1,2,3].map(n=>opt(n,n*90+'°',o.r)).join('')}</select>${b('rotate','rotate','旋转','icon')}</div>
 ${isActor?'':`<div class="row"><span>配色</span><select data-prop="v" ${lock}>${(items[o.kind].variants||['原色','配色 II','配色 III']).map((n,i)=>opt(i,n,o.v)).join('')}</select><input type="color" value="${o.tint||'#d19366'}" data-prop="tint" title="叠加色" ${lock}></div>`}${o.tint?b('clearTint',null,'还原默认颜色','flat','清除叠加色'):''}
 ${glow}${manage}${realm&&!placing?b('under','grid','编辑脚下地块','fill','编辑脚下地块'):''}</section><section><h3>${icon('block')}对象设置</h3><input data-prop="name" value="${esc(o.name)}" maxlength="32" ${lock}>${o.kind==='hero'?'':check('solid','阻挡通行')}${placing?'':check('locked','锁定位置')}</section>
 ${o.kind==='hero'?'':`<section><h3>${icon('flag')}交互</h3>
 <div class="stack"><select aria-label="目标场景" data-prop="target" ${lock}>${opt('','留在本场景',o.target)+(hosted||o.target==='@plaza'?opt('@plaza','返回 · 河畔广场',o.target):'')+project.maps.filter(x=>x.id!==current).map(x=>opt(x.id,'前往 · '+x.title,o.target)).join('')}</select>
 ${realm&&o.target&&o.target!=='@plaza'&&!placing?b('go:'+o.target,'flag','编辑目标场景','fill','编辑目标场景')+b('returnDoor','add','补齐返程路标','fill','补齐返程路标'):''}
 ${realm&&o.target?unlockView(o,lock):''}
 ${!o.target?'<select aria-label="练习交互" data-prop="panel" '+lock+'>'+opt('','原地对话',o.panel||'')+Object.entries(panels).map(([key,name])=>opt(key,'005 练习 · '+name,o.panel)).join('')+'</select>'+(o.panel?'<small>在 005 练习模式打开面板。独立试玩使用下方对话。</small>':'')+'<textarea placeholder="输入靠近后可触发的对话" data-prop="text" maxlength="240" '+lock+'>'+esc(o.text)+'</textarea>':''}</div></section>`}
 <section class="board">${b('copy','copy','复制','grow','复制')}${b('trash','trash','删除','grow','删除')}</section>`)
 thumb($('prop'),o,0,estate(m),m.style==='town')
 $('right').querySelectorAll('[data-form]').forEach(c=>thumb(c,{...o,form:Number(c.dataset.form)},0,true,m.style==='town'))
}
function apply(k,value){
 const o=placing||selected()
 if(!o||(o.locked&&k!=='locked'))return
 const before=snapshot(),prev={...o}
 if(value==null)delete o[k];else o[k]=value
 if(!placing&&['r','x','y','h','solid'].includes(k)&&!spot(map(),o)){
  Object.assign(o,prev);toast('占地冲突或超出地图');inspector();return
 }
 if(placing)refresh();else edit(before)
}
function inspectActor(){
 const o=placing||selected()
 if(!o||!['hero','villager'].includes(o.kind))return
 const id=o.actor??(o.kind==='hero'?0:1)
 const faces=['正面','左侧','背面','右侧']
 dialog(actors[id]+' · 四向动作','<div class="poses">'+faces.map(name=>'<div><canvas width="120" height="186"></canvas>'+name+'</div>').join('')+'</div><div class="row"><button data-pose="idle">待机</button><button data-pose="walk" class="accent">行走</button></div><p>使用试玩中的原始角色帧，按脚底对齐。预览不修改场景或装配。</p>')
 const panel=$('dialog'),cells=[...panel.querySelectorAll('canvas')]
 let moving=true
 for(const button of panel.querySelectorAll('[data-pose]'))button.onclick=()=>{
  moving=button.dataset.pose==='walk'
  for(const el of panel.querySelectorAll('[data-pose]'))el.classList.toggle('accent',el===button)
 }
 const start=performance.now()
 function preview(now){
  if(!panel.open||!cells[0].isConnected)return
  for(const [r,c] of cells.entries())thumb(c,{...o,r,moving,stride:(now-start)*.088},0,false,false,now-start)
  requestAnimationFrame(preview)
 }
 requestAnimationFrame(preview)
}
function inspectModel(){
 const o=placing||selected();if(!o)return
 const s=model({...o,slice:null});viewAngle=0
 dialog(o.name+' · 模型拆解',`<canvas id="cut" class="propview" style="height:280px" width="560" height="400"></canvas><div class="row">${b('turnLeft','undo','左转','', '左转')}<span id="deg">0°</span>${b('turnRight','redo','右转','','右转')}</div><p>${items[o.kind].w*16} × ${items[o.kind].d*16} × ${s.top} 体素　·　${s.boxes} 个几何体</p><label>显示高度　<strong id="height"></strong><input id="cutoff" type="range" min="1" max="${s.top}" value="${o.slice||s.top}"></label><div class="row">${b('uncut',null,'完整模型','','完整模型')}${b('applyCut',null,'应用剖面','accent','应用剖面')}</div>`)
 $('cutoff').oninput=updateModel;updateModel()
}
function updateModel(){
 const slice=Number($('cutoff').value),o=placing||selected()
 $('height').textContent=slice+' / '+$('cutoff').max
 $('deg').textContent=R(o.r+viewAngle)*90+'°'
 thumb($('cut'),{...o,slice},viewAngle)
}

function moveCamera(f,px=cv.width/2,py=cv.height/2){
 if(playing){closeView=null;intro=null;manualZoom=true}
 const [dx,dy]=unproject(px-cv.width/2,py-cv.height/2,cam.r),old=cam.zoom
 cam.zoom=Math.max(hosted||realm ? .125 : .5,Math.min(5,Math.round((old+f)*8)/8))
 cam.cx+=dx*(1/old-1/cam.zoom);cam.cy+=dy*(1/old-1/cam.zoom)
 dirty=true;sync()
}
function xy(clientX,clientY){
 const box=cv.getBoundingClientRect(),px=clientX-box.left,py=clientY-box.top
 const [a,d]=unproject((px-cv.width/2)/cam.zoom,(py-cv.height/2)/cam.zoom,cam.r)
 return {gx:a+cam.cx,gy:d+cam.cy,x:Math.floor(a+cam.cx),y:Math.floor(d+cam.cy),px,py}
}
const point=e=>xy(e.clientX,e.clientY)
function ghost(p,o,offX,offY){
 const [w,d]=size(o)
 const copy={...o,x:p.x-(offX??Math.floor(w/2)),y:p.y-(offY??Math.floor(d/2))}
 if(copy.kind.startsWith('ft'))snapFurnishing(map(),copy,pick(p.px,p.py),p,projectPoint,cam.r,cam.zoom)
 return {o:copy,ok:spot(map(),copy),draw:true}
}
function place(h){
 if(h.o.kind==='hero'&&hero(map())?.locked)return toast('出生点已锁定')
 if(map().objs.length>=1200&&h.o.kind!=='hero')return toast('每张地图最多 1200 个组件')
 if(!h.ok)return toast('这块位置有重叠、水域或越界')
 const before=snapshot(),o=h.o
 if(o.kind==='hero'&&hero(map()))Object.assign(hero(map()),o)
 else map().objs.push(o)
 sel=o.id;hidden.delete(group(o.kind))
 if(o.kind==='hero')resetMode()
 else {placing={...o,id:nextId(),locked:false};hover=null}
 edit(before)
}
function paint(p){
 const m=map()
 if(!inside(m,p.x,p.y))return
 if(mode==='erase'){
  const o=pick(p.px,p.py)||m.objs.find(a=>cells(a).some(([x,y])=>x===p.x&&y===p.y))
  if(o){
    if(!o.locked&&o.kind!=='hero'){m.objs=m.objs.filter(a=>a.id!==o.id);if(sel===o.id)sel=null}
    else toast('不能移除锁定对象或出生点')
    invalidate();return
  }
 }
 if(mode==='erase')tiles(m,p.x,p.y,'g')
 else{
  const d=drag
  if(shape==='fill'&&d.last)return
  if((shape==='rect'||shape==='line')&&d.last)m.tiles=d.base.slice()
  const from=shape==='brush'?d.last||d.start:d.start
  const result=paintTerrain(m,{from,to:p,shape,tile:brush,size:radius})
  d.last=p
  d.skipped=shape==='brush'?d.skipped+result.skipped:result.skipped
 }
 invalidate()
}
const pointers=new Map()
cv.onpointerdown=e=>{
 if(e.button>1)return
 cv.focus();cv.setPointerCapture(e.pointerId)
 const p=point(e);pointers.set(e.pointerId,p)
 if(pointers.size===2){
  cancelDrag();const [a,d]=[...pointers.values()]
  drag={type:'pinch',dist:Math.hypot(a.px-d.px,a.py-d.py),zoom:cam.zoom};return
 }
 if(pointers.size>2)return
 if(playing&&!activeScreen&&e.pointerType==='touch'&&!closeView){
  drag={type:'stick',...p,dx:0,dy:0};return
 }
 const pan=e.button===1||space||(!playing&&mode==='hand')
 if(pan||playing){
  drag={type:'pan',...p,cx:cam.cx,cy:cam.cy,walk:playing&&!pan};return
 }
 if(planting&&placing){
  const brush=grove(map(),placing)
  drag={type:'grove',before:snapshot(),last:p,brush}
  brush.paint(p,p);invalidate();return
 }
 if(kit){
  const old=snapshot()
  try{
   const added=stampCluster(map(),kit,p.x,p.y)
   sel=added[0].id;kit=null;hidden.clear();edit(old)
  }catch(err){toast(err.message)}
  return
 }
 if(placing){place(ghost(p,placing));return}
 const before=snapshot()
 if(mode==='brush'||mode==='erase'){drag={type:'brush',before,start:p,base:map().tiles.slice(),skipped:0};paint(p);return}
 const o=e.altKey?null:pick(p.px,p.py)
 selectedTile=!o&&inside(map(),p.x,p.y)?{x:p.x,y:p.y}:null
 if(!o){sel=null;drag={type:'pan',...p,cx:cam.cx,cy:cam.cy};refresh();return}
 sel=o.id
 if(!o.locked)drag={type:'obj',o,before,...p,dx:p.x-o.x,dy:p.y-o.y}
 hover=null;dirty=true;inspector();library();sync()
}
cv.onpointermove=e=>{
 const p=point(e)
 $('pos').textContent='X '+p.x+'　Y '+p.y
 if(pointers.has(e.pointerId))pointers.set(e.pointerId,p)
 if(drag?.type==='pinch'){
  const [a,d]=[...pointers.values()]
  if(a&&d)moveCamera(drag.zoom*Math.hypot(a.px-d.px,a.py-d.py)/Math.max(1,drag.dist)-cam.zoom,(a.px+d.px)/2,(a.py+d.py)/2)
  return
 }
 if(drag?.type==='stick'){
  drag.dx=p.px-drag.px;drag.dy=p.py-drag.py
  if(!drag.active&&Math.hypot(drag.dx,drag.dy)>9){steer();drag.active=true}
  if(Math.hypot(drag.dx,drag.dy)<6)drag.dx=drag.dy=0
  return
 }
 if(drag?.type==='pan'){
  const [a,d]=unproject((p.px-drag.px)/cam.zoom,(p.py-drag.py)/cam.zoom,cam.r)
  cam.cx=Math.min(map().n,Math.max(0,drag.cx-a));cam.cy=Math.min(map().n,Math.max(0,drag.cy-d));dirty=true;return
 }
 if(playing)return
 if(drag?.type==='grove'){
  drag.brush.paint(drag.last,p);drag.last=p;invalidate()
 }else if(drag?.type==='brush')paint(p)
 if(drag?.type==='obj'){
  if(Math.hypot(p.px-drag.px,p.py-drag.py)>3)hover=ghost(p,drag.o,drag.dx,drag.dy)
 }else if(placing)hover=ghost(p,placing)
 else if(inside(map(),p.x,p.y)&&mode==='brush')hover={o:obj('grass',p.x,p.y),ok:true}
 else hover=null
 dirty=true
}
cv.onpointerup=e=>{
 pointers.delete(e.pointerId)
 const d=drag
 if(d?.type==='brush'&&mode==='brush'&&shape!=='fill')paint(point(e))
 drag=null
 if(d?.skipped)toast('水面和深渊已避开现有组件及出生点')
 if(d?.type==='stick'&&!d.active)walk(d)
 if(d?.type==='pan'&&d.walk&&Math.hypot(point(e).px-d.px,point(e).py-d.py)<7)walk(d)
 if(d?.type==='obj'&&hover){
  if(hover.ok){Object.assign(d.o,hover.o);edit(d.before)}
  else toast('此处无法摆放，已保留原位')
 }
 if(d?.type==='grove'){
  d.brush.paint(d.last,point(e))
  const count=d.brush.finish()
  if(count>0){placing.id=nextId();hidden.delete('自然');edit(d.before)}
  else toast(count<0?'会挡住已有交互，已撤销本笔':'请在未占用的草地或苔藓上种树')
  invalidate()
 }
 if(d?.type==='brush')edit(d.before)
 hover=null;dirty=true
}
function cancelDrag(){
 if(drag?.type==='brush'||drag?.type==='grove'){({project,current,sel,screenId,caption}=JSON.parse(drag.before));invalidate()}
 drag=null;hover=null;dirty=true
}
cv.onpointercancel=e=>{pointers.delete(e.pointerId);cancelDrag()}
cv.onpointerleave=()=>{if(!drag){hover=null;dirty=true}}
cv.oncontextmenu=e=>{e.preventDefault();resetMode();refresh()}
cv.onwheel=e=>{e.preventDefault();const p=point(e);moveCamera(e.deltaY>0?-.25:.25,p.px,p.py)}
$('assets').ondragstart=e=>{
 const el=e.target.closest('[data-act^="item:"]')
 if(!el)return e.preventDefault()
 e.dataTransfer.setData('text/plain',el.dataset.act);pointer=el.dataset.act.split(':')[1];e.dataTransfer.effectAllowed='copy'
}
cv.ondragover=e=>{if(pointer&&!playing){e.preventDefault();hover=ghost(point(e),obj(pointer,0,0,0,0,nextId()));dirty=true}}
cv.ondrop=e=>{e.preventDefault();if(!pointer||playing)return;chooseAsset(pointer);place(ghost(point(e),placing));resetMode();refresh()}
root.ondragend=()=>{pointer=null;hover=null;dirty=true}
function play(id=current,origin=''){
 if(!origin)party={}
 const m=project.maps.find(m=>m.id===id)
 if(!m||!hero(m))return toast('请先放置旅人出生点')
 if(!origin)try{validate(project,true)}catch(e){toast(e.message);return}
 stopInput();closeView=null;resetMode();current=id;playing=true;root.classList.add('play')
 // A doorway supplies a spawn, never a replacement identity.
 if(!origin)party.actor=hero(m).actor??0
 player={...hero(m),actor:party.actor,stride:0,tracks:[],moving:false}
 pass=grid(m);sel=null;path=[];interact=null
 resize(false)
 if(origin)Object.assign(player,arrival(m,origin))
 $('level').textContent=m.title
 root.querySelector('[data-act=route]').style.display=project.screens&&!activeScreen&&m.objs.some(o=>o.target)?'':'none'
 nearKey='';nearTarget=null;updateNearby()
 const stairs=origin&&origin.split('-')[0]===id.split('-')[0]
 resetPlayCamera(!stairs)
 updateOverlay();invalidate();sync()
}
function updateNearby(){
 const x=Math.round(player.x),y=Math.round(player.y)
 const moving=path.length||player.moving
 const key=[current,x,y,!!moving,activeScreen].join('/')
 if(key===nearKey)return
 nearKey=key
 nearTarget=null
 const info=$('walkinfo')
 info.textContent=moving?'行走中 · 点击其他位置改变方向':matchMedia('(pointer: coarse)').matches?'点地面或拖动行走 · 点击建筑或人物互动':'点击寻路 · WASD 行走 · Shift 快跑 · 0 全景'
 if(moving||activeScreen||!project.screens)return
 const m=map(),close=m.objs.filter(o=>(o.target||o.text||o.panel)&&cells(o).some(([a,b])=>Math.abs(a-x)+Math.abs(b-y)<=2))
 if(!close.length)return
 const graph=reach(m,{x,y})
 const candidates=close.map(o=>[o,nearby(m,graph,o)]).filter(([,p])=>p&&p.length<3)
 candidates.sort(([a,p],[b,q])=>p.length-q.length||Number(!!b.target)-Number(!!a.target))
 nearTarget=candidates[0]?.[0]
 if(nearTarget){
  const title=nearTarget.target?project.maps.find(a=>a.id===travel({...party},current,nearTarget.target))?.title:''
  const label=title&&destinations(project,current,nearTarget.target).length<2?'前往 '+title:nearTarget.name
  info.innerHTML=b('near','flag',label,'accent',esc(label)+'　E')
 }
}
function finishInteraction(){
 if(!interact)return
 const o=interact;interact=null
 if(o.target==='@plaza'){
  if(hosted)queueMicrotask(()=>reportHost('return'))
  else toast('请在 005 全场景编辑器内往返河畔广场')
  return
 }
 if(o.target){
  const next=travel(party,current,o.target)
  if(o.unlock){
   const fee=terms.get(o.unlock)
   const caption=fee?.price!=null?(fee.open?'开放 · '+fee.price+' SEED':'暂停开放'):'未同步价格'
   dialog(fee?.title||o.name,'<p>'+esc(o.unlock)+' · '+esc(caption)+'</p><p>仅模拟路线，不扣费、不授予任何权限。</p>'+b('close',null,'取消','','取消')+b('visit:'+next,'play','模拟通行','accent','模拟通行'));return
  }
  const options=destinations(project,current,next)
  if(options.length>1){
   dialog(o.name,'<p>选择本次进入的农场和房型</p>'+options.map(a=>b('visit:'+a.id,'flag',a.title,'fill',esc(a.title))).join(''))
   return
  }
  play(next,current);return
 }
 if(practice&&Object.hasOwn(panels,o.panel)){
   parent.postMessage({type:'blockshire:005:inspect',action:o.panel},location.origin)
   return
 }
 if(o.text)dialog(o.name,'<p>'+esc(o.text)+'</p>'+b('close',null,'继续','accent fill','继续'))
 else toast(o.name)
}
function navigate(x,y,o){
 const m=map(),p={x:Math.round(player.x),y:Math.round(player.y)},graph=reach(m,p,pass)
 let route=o?nearby(m,graph,o):graph.path(x,y)
 // In the painted view prefer the door step on the visible facade. If a
 // designer blocks it, retain the closest reachable neighbouring cell.
 if(o?.kind==='cottage'&&estate(m)&&!o.slice){
  const [w,d]=size(o),flip=(o.r+cam.r)%2
  const [dx,dy]=rotate(flip?0:2.5,flip?2.5:0,-cam.r)
  const i=Math.floor(o.x+w/2+dx),j=Math.floor(o.y+d/2+dy)
  if(inside(m,i,j))route=graph.path(i,j)??route
 }
 if(!route){toast('此处无法通行');return}
 stopInput()
 if(closeView)fitMap()
 if(intro)followPlayer(1,true)
 path=shorten(player,route,m,pass);interact=o;player.goal=path.at(-1)
 if(!path.length)finishInteraction()
 dirty=true
}
function walk(p){
 const target=pick(p.px,p.py)
 if(target&&target.kind!=='hero'&&(target.solid||target.text||target.target||target.panel))navigate(p.x,p.y,target)
 else navigate(p.x,p.y)
}
let lastFrame=0
function frame(time){
 if(hosted&&window.frameElement?.hidden){lastFrame=time;requestAnimationFrame(frame);return}
 const m=map(),dt=Math.min(.15,(time-lastFrame)*.001);lastFrame=time
 if(playing&&player&&!$('dialog').open){
  const input=controls(),walking=player.moving,routing=path.length
  if(closeView&&(input.dx||input.dy||routing))fitMap()
  const moved=walkFrame(player,m,pass,path,cam.r,input,input.quick?Math.max(dt,(project.screens||realm) ? .10 : .23):dt,time)
  if(walking||moved||player.tracks.length)dirty=true
  if(routing&&!path.length){player.goal=null;finishInteraction()}
  if(project.screens)updateNearby()
  if(!drag||drag.type==='stick')followPlayer(dt)
 }
 if(dirty||time-last>(playing&&!reduced.matches?32:140)){
  if(!assets)warmArt()
  if(!root.dataset.art){
   g.fillStyle='#102327';g.fillRect(0,0,cv.width,cv.height)
   g.fillStyle='#d2ead8';g.textAlign='center';g.font='14px system-ui'
   g.fillText('正在加载场景素材…',cv.width/2,cv.height/2)
   requestAnimationFrame(frame);return
  }
  cam.bg??=ground(map(),cam.r,!playing&&lines,!playing&&collision)
  const list=map().objs.filter(o=>playing||(!hidden.has(group(o.kind))&&!(drag?.type==='obj'&&hover&&drag.o===o)))
  const marked=selectedTile&&!sel&&!placing&&mode==='select'?{ok:true,o:obj('grass',selectedTile.x,selectedTile.y)}:null
  pick=compose(g,playing&&simLight?{...map(),light:simLight}:map(),cam,list,player,sel,hover||marked,time,playing);last=time;dirty=false
 }
 requestAnimationFrame(frame)
}
function loadData(data,keep=false){
 const value=validate(data)
 const old=snapshot();screenId='';caption=0;project=value;current=project.start;sel=map().objs[0]?.id;resetMode();hidden.clear();home()
 if(keep)edit(old)
 refresh()
}
function localDB(){return JSON.parse(localStorage.getItem(projectKey+'versions')||'[]')}
async function get(query=''){
 if(realm)return readRealm(query)
 if(practice){
  const active=await readRealm('?live=1')
  if(active.project)return active
 }
 if(!cloud){
  const h=localDB(),params=new URLSearchParams(query),row=params.has('live')?h.find(a=>a.published):params.has('revision')?h.find(a=>a.revision===Number(params.get('revision'))):h[0]
  return {...row,history:h.map(({project,...entry})=>entry)}
 }
 const res=await fetch('/api/scenes'+query,{cache:'no-store'})
 if(!res.ok)throw Error('无法读取云端记录')
 return res.json()
}
async function save(publish=false){
 if(saving)return
 const stamp=seq,copy=structuredClone(project)
 try{
  validate(copy,publish)
  saving=true;sync();status('正在保存…')
  let newRevision
  if(realm)newRevision=await commitRealm(copy,revision,publish)
  else if(!cloud){
    const past=localDB()
    if((past[0]?.revision||0)!==revision)throw Error('其他窗口已有新版本，请先导出修改')
    newRevision=revision+1
    const record={project:copy,revision:newRevision,published:publish,created:Date.now()}
    const next=[record,...past].slice(0,20),lastLive=past.find(x=>x.published)
    if(!publish&&lastLive&&!next.includes(lastLive))next.push(lastLive)
    localStorage.setItem(projectKey+'versions',JSON.stringify(next))
  }else{
    const res=await fetch('/api/scenes',{method:'POST',headers:{'content-type':'application/json','X-BlockShire':'005'},body:JSON.stringify({revision,project:copy,publish})})
    if(!res.ok)throw Error(res.status===409?'另一设备已更新。请先导出，再重新载入。':res.status===413?'工程过大，请拆分场景':'云端保存失败，请导出本机备份')
    newRevision=(await res.json()).revision
  }
  revision=newRevision
  if(seq===stamp){changed=false;try{localStorage.removeItem(projectKey+'pending')}catch{}}
  else mark()
  status(changed?'仍有新修改':(cloud?'云端已保存':'本机已保存')+' · v'+revision)
  if(publish){
   const url=realm?new URL('ver-005/scenes/?realm=1',runtime).href:cloud?location.pathname+'?play=1':'../../ver-005/scenes/'
   const practiceURL=new URL('ver-005/play/editor.html?world=1',runtime).href
   dialog('试玩已更新 v'+revision,'<p>'+esc(copy.maps.find(m=>m.id===copy.start).title)+' · '+copy.maps.length+' 个场景</p><p>'+(cloud?'仅本人可访问。打开试玩页即可载入此版。':'当前浏览器的试玩页已更新，其他设备请导入工程。')+'</p><a target="_blank" rel="noopener" href="'+esc(url)+'">打开试玩页</a>'+(cloud?'':'<p><a target="_blank" rel="noopener" href="'+esc(practiceURL)+'">进入 005 练习模式</a></p>')+'<div class="row">'+b('close',null,'继续编辑','fill','继续编辑')+'</div>')
  }else toast('草稿已保存到'+(cloud?'私人空间':'本机')+' · v'+revision+' · 试玩未更新')
  return !changed
 }catch(e){toast(e.message);status('未保存',true)}
 finally{saving=false;sync()}
}
async function history(){
 try{
  const result=await get()
  dialog('版本记录','<p>恢复后作为可继续修改的草稿。点击「'+updateLabel+'」后试玩页才会更新。</p>'+(result.history.map(v=>'<div class="row"><span>v'+v.revision+'</span><small>'+new Date(v.created).toLocaleString('zh-CN')+(v.published?' · 试玩快照':'')+'</small>'+b('restore:'+v.revision,null,'恢复','tight','恢复')+'</div>').join('')||'<p>尚未保存版本</p>'))
 }catch(e){toast(e.message)}
}
function download(content,type,file){
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([content],{type}));link.download=file;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
function renderMenu(){
 const m=map()
 dialog('场景管理',`<div class="stack">${realm?'<a href="./assembly/" style="color:#83dfbc;font-weight:600">独立部件 · 场景搭建 ↗</a>':''}<label>场景名称<input id="title" maxlength="36" value="${esc(m.title)}"></label>
 <div class="row">${b('rename',null,'重命名','','重命名')}${b('start','flag','起始场景','',m.id===project.start?'已是起始场景':'设为起始场景')}</div>
 <div class="row">${b('new','add','新建','','新建场景')}${b('clone','copy','复制','','复制场景')}${b('delMap','trash','删除','icon')}</div>
 <div class="row">${b('undo','undo','撤销','','撤销')}${b('redo','redo','重做','','重做')}${b('history','clock','历史','','历史')}</div>
 ${b('validate','publish','检查地图','','检查碰撞及交互可达性')}
 ${b('export','save','导出','','导出工程 JSON')}${b('import',null,'导入','','导入工程 JSON')}${b('shot',null,'截图','','导出干净的场景 PNG')}${b('offline','play','导出离线试玩','','导出离线试玩 HTML')}
 ${realm?'<a href="classic.html" target="_blank" rel="noopener">打开此前的 005 广场和网格草稿</a>':''}
 <p>${cloud?'云端工作区 · 更新私人试玩页':'本地工作区 · 仅在当前浏览器保存'}<br>更新试玩只影响此工作区。正式游戏、合约和玩家存档保持不变。</p></div>`)
}
function newMap(clone=false){
 if(project.maps.length>=maxMaps)return toast('单个工程最多 72 个场景')
 dialog(clone?'复制场景':'新建场景','<label>名称<input id="mapname" maxlength="36" value="'+(clone?esc(map().title.slice(0,32)+' 副本'):'未命名场景')+'"></label>'+(clone?'':(realm?'<label>创作起点<select id="recipe"><option value="blank">空白地形</option><option value="room">室内</option><option value="farm">林间农场</option><option value="river">森林河谷</option><option value="village">青瓦街市</option></select></label>':'')+'<label>地图宽度<select id="length">'+[16,24,32,40,48,64].map(n=>opt(n,n+' × '+n,32)).join('')+'</select></label><label>初始地面<select id="floor">'+Object.entries(terrain).filter(([t])=>!['v','w'].includes(t)).map(([t,[label]])=>opt(t,label,'g')).join('')+'</select></label>')+(realm&&!clone?'<label class="check"><input type="checkbox" id="connectMap">从 '+esc(map().title)+' 添加往返入口</label>':'')+b(clone?'duplicate':'create',null,'创建','accent fill','创建场景'))
}


async function act(action){
 const [id,key]=action.split(':'),m=map(),o=placing||selected()
 if(id==='route'&&playing){
  const doors=m.objs.filter(a=>a.target)
  dialog('选择入口','<div class="stack">'+doors.map(a=>{
   const choices=destinations(project,current,a.target)
   const dest=travel({...party},current,a.target)
   const name=choices.length>1?a.name:project.maps.find(t=>t.id===dest)?.title||a.name
   return b('path:'+a.id,'flag',name,'fill',esc(name))
  }).join('')+'</div>')
  return
 }
 if(id==='path'&&playing){
  const door=m.objs.find(a=>a.id===+key&&a.target)
  close()
  if(door)navigate(0,0,door)
  return
 }
 if(id==='near'&&playing&&nearTarget)return navigate(0,0,nearTarget)
 if(id==='visit'&&playing){close();play(key,current);return}
 if(id==='cycle'&&playing){simLight=lamps[(lamps.findIndex(a=>a[0]===(simLight||m.light))+1)%lamps.length][0];dirty=true;return}
 if(!playing&&realm&&authorAction(id,key,m,o))return
 if(id==='demoLight'&&playing&&root.classList.contains('demo')){
  const [name,k,label]=lamps[(lamps.findIndex(a=>a[0]===m.light)+1)%lamps.length]
  m.light=name;dirty=true
  $('demoLight').innerHTML=icon(k)+label
  return
 }
 if(playing&& !['edit','close','fit','home','camera','in','out'].includes(id))return
 if(modes.some(([name])=>id===name)){
  resetMode();mode=id
  if(id==='brush'){sel=null;leftTab='地形'}
  refresh();return
 }
 if(lamps.some(([name])=>id===name)){modify(()=>map().light=id);return}
 if(id==='close'){close();return}
 if(id==='turnLeft'||id==='turnRight'){viewAngle+=id==='turnRight'?1:-1;updateModel();return}
 if(id==='uncut'){$('cutoff').value=$('cutoff').max;updateModel();return}
 if(id==='fullSprite')return apply('slice',null)
 if(id==='applyCut'){const el=$('cutoff');apply('slice',el.value===el.max?null:Number(el.value));close();return}
 if(id==='menu')return renderMenu()
 if(id==='poses')return inspectActor()
 if(id==='model')return inspectModel()
 if(id==='new'&&hosted){close();reportHost('new');return}
 if(id==='new'||id==='clone')return newMap(id==='clone')
 if(id==='history')return history()
 if(id==='tab'||id==='cat'){
   if(id==='tab'){leftTab=key;$('query').value='';resetMode();if(key==='地形')mode='brush'}
   else category=key
   $('assets').scrollTop=0;library();sync();return
 }
 if(id==='unpack'){
  const next=structuredClone(m)
  next.style='meadow'
  const count=next.environmentBuilt?0:surround(next,{brook:!m.tiles.includes('w')})
  next.environmentBuilt=true
  validate({...project,maps:project.maps.map(a=>a===m?next:a)})
  modify(()=>Object.assign(m,next))
  toast(count?'已重建环境，新增 '+count+' 个独立组件 · 可撤销':'已切换到自由地形，保留现有组件 · 可撤销')
  return
 }
 if(id==='form'&&o&&forms(o))return apply('form',Number(key))
 if(id==='grove'&&o&&trees.includes(o.kind)){
  if(planting)resetMode()
  else{
   const preset={...appearance(o),name:o.name}
   chooseAsset(o.kind,preset);planting=true;hidden.delete('自然')
   $('right').classList.remove('open')
  }
  refresh();return
 }
 if(id==='keepLook'&&o){
  if(project.presets?.length>=64)return toast('预设已满 64 个，请先移除不用的预设')
  dialog('存为预设','<label>预设名称<input id="presetName" maxlength="32" value="'+esc(o.name)+'"></label><p>保留造型、配色和灯光。每次放置可单独修改，位置与交互不会复制。</p>'+b('saveLook','save','保存预设','accent fill','保存预设'))
  $('presetName').select();return
 }
 if(id==='saveLook'&&o){
  const name=$('presetName').value.trim()
  if(!name||project.presets?.some(p=>p.name===name))return $('presetName').setCustomValidity('请输入未使用的名称')||$('presetName').reportValidity()
  modify(()=>{(project.presets??=[]).push({...appearance(o),name})})
  close();leftTab='组件';category='全部';$('query').value='';refresh();$('assets').scrollTop=0;return
 }
 if(id==='preset'){
  const p=project.presets[Number(key)]
  return chooseAsset(p.kind,p)
 }
 if(id==='forget'){
  modify(()=>project.presets.splice(Number(key),1));toast('预设已移除，已放置的组件不变 · 可撤销');return
 }
 if(id==='matchLook'&&o){
  const count=m.objs.filter(a=>a.kind===o.kind&&a!==o&&!a.locked&&!a.slice).length
  return dialog('同类套用','<p>将当前外观套用到本场景另外 '+count+' 个「'+esc(items[o.kind].name)+'」。保留位置、朝向和交互，跳过已锁定和剖切的对象。</p>'+b('confirmLook','layers','套用外观','accent fill','套用外观'))
 }
 if(id==='confirmLook'&&o){
  modify(()=>{for(const a of m.objs)if(!a.slice)copyLook(o,a)})
  close();return
 }
 if(id==='item')return chooseAsset(key)
 if(id==='tile'){resetMode();brush=key;mode='brush';sel=null;$('left').classList.remove('open');refresh();return}
 if(id==='focus'){if(realm){$('left').classList.remove('open');focusObject(m.objs.find(a=>a.id===Number(key)));return}resetMode();sel=Number(key);const a=selected();hidden.delete(group(a.kind));cam.cx=a.x+size(a)[0]/2;cam.cy=a.y+size(a)[1]/2;refresh();return}
 if(id==='layer'){hidden.has(key)?hidden.delete(key):hidden.add(key);refresh();return}
 if(id==='shape'){resetMode();shape=key;mode='brush';sel=null;refresh();return}
 if(id==='radius'){radius=Number(key);mode='brush';refresh();return}
 if(id==='assets'||id==='properties'){
  const A=id==='assets'?'left':'right'
  $(A==='left'?'right':'left').classList.remove('open');$(A).classList.toggle('open');return
 }
 if(id==='create'||id==='duplicate'){
  if(project.maps.length>=maxMaps)throw Error('当前工程已满 72 张地图，请先备份并整理场景')
  const name=$('mapname').value.trim()||'新场景',uid='scene-'+Date.now().toString(36)
  let next
  if(id==='duplicate')next={...structuredClone(m),title:name,id:uid}
  else{
   const n=Number($('length').value),tile=$('floor').value,template=$('recipe')?.value||'blank'
   next=template==='room'?interiorShell(uid,name,n,tile):createScene({id:uid,title:name,template,n,tile})
  }
  delete next.plazaGate
  if(!hero(next))next.objs.push(obj('hero',next.n/2,next.n/2,0,0,next.objs.reduce((i,o)=>Math.max(i,o.id+1),1)))
  modify(()=>{if($('connectMap')?.checked)addConnectedMap(project,m,next);else project.maps.push(next);chooseMap(uid)});close();return
 }
 if(id==='rename'){const t=$('title').value.trim();if(t)modify(()=>m.title=t);close();return}
 if(id==='delMap'){
  if(project.maps.length===1||Object.values(project.screens||{}).some(s=>s.map===current||s.layers.some(l=>l.action===current))||project.maps.some(a=>a.objs.some(x=>x.target===current)))return dialog('暂时无法删除','<p>至少保留一张地图。请先移除指向当前场景的入口。</p>')
  return dialog('删除 '+m.title+'？','<p>删除后可撤销。当前试玩版本保持不变。</p>'+b('removeMap',null,'删除','accent fill','确认删除'))
 }
 if(id==='removeMap'){
  modify(()=>{project.maps=project.maps.filter(x=>x!==m);if(project.start===m.id)project.start=project.maps[0].id;chooseMap(project.start)})
  close();return
 }
 if(id==='start'){modify(()=>project.start=current);close();toast('起始场景 · '+m.title);return}
 if(id==='restore'){
  const data=await get('?revision='+Number(key))
  if(!data.project)throw Error('版本不存在')
  revision=data.history[0]?.revision||0;loadData(data.project,true);close();toast('已将 v'+key+' 载入草稿，可撤销');return
 }
 if(id==='publish')return dialog(updateLabel,'<p>将 '+project.maps.length+' 张地图更新到'+(cloud?'私人':'本机')+'试玩页。已保存的历史版本可以恢复。其他玩家的画面和正式游戏保持不变。</p>'+b('confirmPublish','publish','确认更新','accent fill','检查并更新试玩'))
 if(id==='confirmPublish'){close();return save(true)}
 if(id==='validate'){close();validate(project,true);toast('全部 '+project.maps.length+' 张地图通过检查');return}
 if(id==='play'){activeScreen=screenId;return play()}
 if(id==='edit'){
   if(readOnly)return
   if(hosted)reportHost('edit')
   stopInput();playing=false;player=null;root.classList.remove('play');if(live){location.replace(location.pathname);return}
   const active=screenId
   activeScreen='';simLight=''
   if(active)go(active);else chooseMap(current)
   return
 }
 if(id==='save')return save()
 if(id==='offline'){await exportPlayer();close();return}
 if(id==='export'){download(JSON.stringify(project),'application/json','BlockShire-005.json');close();return}
 if(id==='import'){$('import').click();return}
 if(id==='shot'){
  if(estate(m))await warmArt()
  const image=document.createElement('canvas'),z=estate(m)?2:1
  image.width=estate(m)?m.n*39*z:m.n*32+64;image.height=estate(m)?m.n*26*z:m.n*16+200
  compose(image.getContext('2d'),m,{...cam,cx:m.n/2,cy:m.n/2,zoom:z,bg:ground(m,cam.r,false,false)},m.objs,null,null,null,0,false)
  image.toBlob(blob=>download(blob,'image/png',m.id+'.png'));close();return
 }
 if(id==='undo'||id==='redo'){close();return id==='undo'?reverse(undo,redo):reverse(redo,undo)}
 if(id==='fit')return fitMap()
 if(id==='home'){home();sync();return}
 if(id==='camera'){cam.r=R(cam.r+1);if(playing)followPlayer(0,true);invalidate();return}
 if(id==='in'||id==='out'){moveCamera(id==='in'?.25:-.25);return}
 if(id==='grid'||id==='collision'){if(id==='grid')lines=!lines;else collision=!collision;invalidate();sync();return}
 if(!o)return
 if(id==='trash'){
  if(placing){resetMode();refresh();return}
  if(o.locked||o.kind==='hero')return toast('无法移除，请检查锁定与出生点')
  modify(()=>{m.objs=m.objs.filter(a=>a!==o);sel=null});return
 }
 if(id==='clearTint')return apply('tint',null)
 if(id==='copy'){
  if(o.kind==='hero')return toast('每个场景只有一个出生点')
  placing={...o,id:nextId(),locked:false};delete placing.landmark;mode='select';sel=null;hover=null;refresh();return
 }
 if(id==='rotate')apply('r',R(o.r+1))
}
root.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]')
 if(el&&!el.disabled)act(el.dataset.act).catch(e=>toast(e.message))
 else if(e.target===cv)$('right').classList.remove('open')
})
$('query').oninput=library
$('maps').onchange=e=>realm?go(e.target.value):chooseMap(e.target.value)
root.onchange=e=>{
 const el=e.target,k=el.dataset.prop
 if(el.hasAttribute('data-part-select')){partKey=el.value;inspector();return}
 if(el.hasAttribute('data-axis')){
  const o=placing||selected(),offsets=structuredClone(o.partOffsets||{})
  const v=offsets[partKey]||[0,0,0]
  v[+el.dataset.axis]=Math.max(-24,Math.min(24,Math.trunc(+el.value)||0))
  if(v.some(Boolean))offsets[partKey]=v;else delete offsets[partKey]
  apply('partOffsets',Object.keys(offsets).length?offsets:null);return
 }
 if(el.hasAttribute('data-part-color')){
  const o=placing||selected()
  apply('partTints',{...o.partTints,[el.dataset.partColor]:el.value});return
 }
 if(el.hasAttribute('data-part')){
  const o=placing||selected(),bits=new Set(o.hiddenParts||[])
  if(el.checked)bits.delete(el.dataset.part);else bits.add(el.dataset.part)
  apply('hiddenParts',bits.size?[...bits]:null);return
 }
 if(el.hasAttribute('data-caption')||el.hasAttribute('data-screen'))return updateScreen(el)
 if(k){
  let value=el.type==='checkbox'?el.checked:el.value
  if(['r','x','y','h','v','glow'].includes(k))value=Math.trunc(Math.max(Number(el.min||0),Math.min(Number(el.max||100),Number(value)||0)))
  if(k==='name')value=value.trim()||items[(placing||selected()).kind].name
  if(k==='actor')value=value===''?null:Number(value)
  apply(k,value)
 }
 if(el.hasAttribute('data-ground')&&selectedTile){
  const before=snapshot()
  const {changed,skipped}=paintTerrain(map(),{from:selectedTile,tile:el.value})
  if(skipped)toast('请先移走这格上的组件或出生点')
  if(changed)edit(before)
  else inspector()
 }
 if(el.hasAttribute('data-style')){modify(()=>map().style=el.value);home();refresh()}
 if(el.dataset.map)modify(()=>map().title=el.value.trim()||map().title)
}
$('import').onchange=async e=>{
 try{
  const f=e.target.files[0];if(!f)return
  if(f.size>24000000)throw Error('文件超过 24 MB')
  loadData(validate(JSON.parse(await f.text())),true);close();toast('已导入工程，撤销可恢复原地图')
 }catch(error){close();toast('未导入 · '+error.message)}
 e.target.value=''
}
window.addEventListener('keydown',e=>{
 if($('dialog').open||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
 const key=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey
 if(playing){
  if(key==='escape'||key==='p'){act('edit');return}
  if(activeScreen)return
  if(key==='e'&&nearTarget){navigate(0,0,nearTarget);return}
  if(key==='0'||key==='f'||key==='q'){
   if(!e.repeat)act(key==='0'?'fit':key==='f'?'home':'camera')
   e.preventDefault();return
  }
  if(!mod&&(Object.hasOwn(movement,key)||key==='shift')){
   e.preventDefault()
   if(e.repeat)return
   if(movement[key]){steer();taps.add(key)}
   held.add(key);return
  }
  if(key==='e'){
   const graph=reach(map(),{x:Math.round(player.x),y:Math.round(player.y)})
   const candidates=map().objs.filter(o=>o.text||o.target||o.panel).map(o=>[o,nearby(map(),graph,o)]).filter(([,p])=>p&&p.length<3).sort((a,b)=>a[1].length-b[1].length)
   if(candidates.length)navigate(0,0,candidates[0][0]);else toast('请靠近一个可交互对象')
  }
  return
 }
 if(screenId&&!mod&&key!=='p')return
 if(key===' '){space=true;e.preventDefault();return}
 if(key==='escape'){resetMode();sel=null;refresh();return}
 const id=mod?({s:'save',z:e.shiftKey?'redo':'undo',y:'redo',d:'copy'})[key]:({v:'select',b:'brush',g:'grid',e:'erase',r:'rotate',c:'collision',h:'hand',q:'camera',p:'play',f:'home',delete:'trash',backspace:'trash'})[key]
 if(id){e.preventDefault();act(id).catch(e=>toast(e.message))}
})
window.addEventListener('keyup',e=>{held.delete(e.key.toLowerCase());if(e.code==='Space')space=false})
document.addEventListener('visibilitychange',stopInput)
window.addEventListener('blur',()=>{stopInput();space=false;cancelDrag();pointers.clear()})
window.addEventListener('beforeunload',e=>{if(changed){e.preventDefault();e.returnValue=''}})
function resize(reframe=true){
 const v=$('view'),w=v.clientWidth,h=v.clientHeight
 if(!w||!h||cv.width===w&&cv.height===h)return
 cv.width=w;cv.height=h;dirty=true
 if(playing&&reframe)resetPlayCamera()
}
new ResizeObserver(resize).observe($('view'))
resize();home()
if(!realm)refresh()
else root.inert=true
requestAnimationFrame(frame)
function playStart(){
 activeScreen=project.opening||''
 play(activeScreen?project.screens[activeScreen].map:project.start)
}
async function boot(){
 const stamp=seq
 try{
  const demo=new URL(location.href).searchParams.get('demo')
  if(readOnly&&!embedded&&!practice&&['farm','village'].includes(demo)){
    const m=createScene({id:demo,title:demo==='farm'?'平原农场':'青瓦街市',template:demo})
    const light=new URL(location.href).searchParams.get('light')
    const [name,k,label]=lamps.find(a=>a[0]===light)||lamps[1]
    m.light=name;root.classList.add('demo')
    $('level').insertAdjacentHTML('afterend','<button id="demoLight" data-act="demoLight" class="flat" aria-label="切换试玩时段" title="切换试玩时段">'+icon(k)+label+'</button>')
    await warmArt()
    loadData({format:project.format,start:m.id,maps:[m]});play(m.id);return
  }
  if(embedded){
    loadData(validate(JSON.parse(embedded.textContent),true));playStart();return
  }
  const data=await get(live?'?live=1':'')
  if(stamp!==seq)return
  revision=data.revision||0
  const local=!live&&JSON.parse(localStorage.getItem(projectKey+'pending')||'null')
  if(!live&&local&&local.revision===revision){
    loadData(local.project);changed=true;status('已恢复未保存草稿',true)
  }else{
    if(data.project)loadData(data.project)
    status(revision?(cloud?'云端':'本机')+' · v'+revision:realm?'005 · 本机工程':'示例工程')
    if(local&&!live&&local.revision!==revision){
      dialog('发现较早的本机草稿','<p>云端已有较新版本。保留当前版本或先导出本机草稿。</p><div class="row">'+b('close',null,'保留当前','','保留当前')+'<button id="rescue">导出旧草稿</button></div>')
      $('rescue').onclick=()=>{download(JSON.stringify(local.project),'application/json','BlockShire-recovered.json');close()}
    }
  }
  if(live){playStart();if(!revision&&!realm)toast('尚无试玩版本，当前为示例场景')}
 }catch(e){status('离线 · 可导出工程',true);if(live){playStart();toast('读取试玩版本失败，当前为示例场景')}}
}
// This adapter is installed only in the same-origin 005 authoring frame.
function ensureReturn(m){
 if(m.objs.some(o=>o.target==='@plaza'))return
 const start=hero(m)
 if(!start)throw Error('请先放置旅人出生点')
 const graph=reach(m,start),id=Math.max(0,...m.objs.map(o=>o.id))+1
 for(const r of [2,1,...Array.from({length:m.n-3},(_,i)=>i+3)])for(let dx=r;dx>=-r;dx--)for(const dy of [r-Math.abs(dx),Math.abs(dx)-r]){
  const sign=obj('sign',start.x+dx,start.y+dy,0,0,id)
  if(!spot(m,sign)||!graph.has(sign.x,sign.y))continue
  sign.name='返回河畔广场';sign.target='@plaza';sign.solid=false
  m.objs.push(sign);return
 }
 throw Error('出生点附近没有可用的返程位置')
}
function endPlay(){
 stopInput();playing=false;player=null;path=[];interact=null;root.classList.remove('play');close()
}
let previewId=0
if(hosted){
 window.worldWorkspace=Object.freeze({
  info:()=>({current,playing,changed,maps:project.maps.map(({id,title,plazaGate})=>({id,title,gate:plazaGate&&{...plazaGate}}))}),
  open(id){
   endPlay();chooseMap(id);resize();home();refresh()
  },
  preview(canvas,options){
   const ticket=++previewId
   const m=createScene({...options,id:'preview',title:'预览'})
   const g=canvas.getContext('2d')
   const draw=()=>{
    if(ticket!==previewId)return
    const cam={r:0,cx:m.n/2,cy:m.n/2,zoom:canvas.width/(m.n*(estate(m)?38:36)),bg:ground(m,0,false,false)}
    compose(g,m,cam,m.objs,null,null,null,0,false)
   }
   if(!estate(m)||root.dataset.art)draw()
   else{
    g.fillStyle='#142325';g.fillRect(0,0,canvas.width,canvas.height)
    g.font='26px system-ui';g.textAlign='center';g.fillStyle='#c2d8ce';g.fillText('正在加载场景素材…',canvas.width/2,canvas.height/2)
    warmArt().then(draw)
   }
  },
  create(options){
   if(project.maps.length>=maxMaps)throw Error('当前工程已满 72 张地图，请先备份并整理场景')
   const id='scene-'+Date.now().toString(36)
   const m=createScene({...options,id})
   if(options.gate){m.plazaGate={...options.gate};ensureReturn(m)}
   validate({format:project.format,start:id,maps:[m]},true)
   const first=project.maps.every(x=>['quay','mine','hall'].includes(x.id))
   endPlay()
   modify(()=>{
    project.maps.push(m)
    if(first)project.start=id
    chooseMap(id);sel=null;lines=false
    leftTab='地形';mode='brush';brush=options.tile==='p'?'s':'p';shape='brush';radius=1
    if(['farm','village'].includes(options.template)){leftTab='组件';mode='select';category='全部'}
    $('query').value='';$('left').classList.remove('open');$('right').classList.remove('open')
   })
   resize();home();refresh()
   return id
  },
  gate(id,gate){
   const m=project.maps.find(s=>s.id===id)
   if(!m||playing)throw Error('请先退出场景试玩')
   const copy=structuredClone(m)
   if(gate){copy.plazaGate={...gate};ensureReturn(copy)}
   else delete copy.plazaGate
   validate({...project,maps:project.maps.map(s=>s===m?copy:s)})
   modify(()=>{if(gate)Object.assign(m,copy);else delete m.plazaGate})
   refresh()
  },
  play(id){endPlay();resize();play(id);cv.focus();return playing},
  stop(){endPlay();chooseMap(current)},
  check(){validate(project,true)},
  async save(){return await save()===true},
  menu(){if(!playing)renderMenu()}
 })
}
boot().then(()=>{
 if(realm&&!readOnly){
  root.inert=false;ready=true
  const place=params.get('scene')||project.start
  go(place)
  if(params.get('view')==='walk'){
   simLight=lamps.some(a=>a[0]===params.get('light'))?params.get('light'):''
   activeScreen=screenId
   play()
  }
  if(['farm','village'].includes(params.get('template'))){
   newMap();$('recipe').value=params.get('template')
  }
  connectTools(runtime,()=>{if(!playing&&!$('right').contains(document.activeElement))inspector()}).catch(()=>toast('本机工具箱目录暂不可用，编辑仍可继续'))
 }
 reportHost('ready')
})

// Package only public client source and a validated scene. Loading the exported
// HTML needs neither a local server nor access to the editor's revision store.
async function exportPlayer(){
 const scene=JSON.stringify(validate(project,true)).replaceAll('<','\\u003c')
 const paths=['interior-hearth.mjs','interior-forest.mjs','interior-models.mjs','interior-art.mjs','river-mesh.mjs','river-models.mjs','river-ornaments.mjs','river-motion.mjs','river-art.mjs','realm-storage.mjs','realm-screens.mjs','farm-paint.mjs','models-buildings.mjs','models-nature.mjs','models-props.mjs','homestead-models.mjs','realm-catalog.mjs','world.mjs','interiors.mjs','homesteads.mjs','river-market.mjs','realm.mjs','terrain-tools.mjs','estate-layout.mjs','scene-templates.mjs','estate-art.mjs','estate-sprites.mjs','estate-frame.mjs','genesis-cast.mjs','genesis-motion.mjs','estate-nature.mjs','estate-ground.mjs','estate-street.mjs','homestead-art.mjs','renderer.mjs','play-motion.mjs','editor.mjs','editor.css']
 const source=await Promise.all(paths.map(async name=>{
   const resource=new URL(typeof import.meta.resolve==='function'?import.meta.resolve('./'+name):'./'+name,import.meta.url)
   const res=await fetch(resource)
   if(!res.ok)throw Error('无法读取试玩资源 · '+name)
   return res.text()
 }))
 const css=source.pop(),modules=JSON.stringify(source).replaceAll('<','\\u003c')
 const bundle=await packEstate(),furniture=await packInterior()
 const code=`globalThis.blockshireArt=${JSON.stringify(bundle).replaceAll('<','\\u003c')}
 globalThis.blockshireFurniture=${JSON.stringify(furniture)}
 const names=${JSON.stringify(paths.slice(0,-1))},modules=${modules},urls=new Map()
 for(const [i,source] of modules.entries()){
   let text=source
   for(const [name,url] of urls)text=text.replaceAll("'./"+name+"'","'"+url+"'")
   urls.set(names[i],URL.createObjectURL(new Blob([text],{type:'text/javascript'})))
 }
 await import(urls.get('editor.mjs'))`
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BlockShire · 005</title><style>'+css+'</style><div id="studio" data-player="1"></div><script id="scene-data" type="application/json">'+scene+'</script><script type="module">'+code+'</script></html>'
 download(html,'text/html','BlockShire-005-play.html')
}

// Project navigation: the five marketplace shortcuts select real, movable
// instances. Moving a stall changes its shortcut without changing a URL.
function byDistrict(){
 const sets=new Map()
 for(const m of project.maps){
  const key=district(m.id)
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(m)
 }
 return sets
}
function mapOptions(active,withScreens=true){
 let html=''
 for(const [group,list] of byDistrict())html+='<optgroup label="'+group+'">'+list.map(m=>opt(m.id,m.title,active)).join('')+'</optgroup>'
 if(withScreens&&project.screens)html+='<optgroup label="界面">'+Object.entries(screenNames).map(([key,title])=>opt(key,title,active)).join('')+'</optgroup>'
 return html
}
function go(id){
 const screen=Object.hasOwn(screenNames,id)&&project.screens?.[id]
 const place=resolvePlace(project,screen?screen.map:id)
 if(!place.map)return chooseMap(project.start)
 chooseMap(place.map.id)
 if(place.focus)focusObject(place.focus)
 if(screen){screenId=id;caption=0;refresh()}
}
function focusObject(a){
 resetMode();sel=a.id;hidden.delete(group(a.kind))
 cam.cx=a.x+size(a)[0]/2-1;cam.cy=a.y+size(a)[1]/2-1
 cam.zoom=Math.max(cam.zoom,1.8);$('right').scrollTop=0;refresh()
}
function linksView(m){
 const doors=m.objs.filter(o=>o.target)
 const focus=m.id==='market'?'<div class="quick">'+Object.entries(landmarks).filter(([key])=>m.objs.some(o=>o.landmark===key)).map(([key,name])=>b('go:'+key,null,name,'tight',name)).join('')+'</div>':''
 return '<section><h3>'+icon('flag')+'场景连接 · '+doors.length+'</h3>'+focus+
  doors.map(o=>'<div class="door">'+b('focus:'+o.id,'search','定位入口','flat line',esc(o.name))+b('go:'+o.target,null,'编辑目的地','flat line',esc(project.maps.find(a=>a.id===o.target)?.title||'广场')+' ↗')+'</div>').join('')+
  (doors.length?'':'<small>选中建筑或路标，设置目标场景即可通行。</small>')+
  '</section>'
}
function extraProps(o,lock){
 const parts=riverParts(o)
 if(fieldParts[o.kind]&&o.slice)return '<section><p>正在查看体积剖面。恢复完整外观后可以编辑各个部件。</p>'+b('fullSprite',null,'恢复完整外观','fill','恢复完整外观')+'</section>'
 let content=parts.length?'<details class="parts" open><summary>独立部件 · '+parts.length+'</summary>'+parts.map(([key,name])=>'<label class="switch">'+name+'<input type="color" data-part-color="'+key+'" title="'+name+'配色" value="'+(o.partTints?.[key]||'#7893b2')+'" '+lock+'><input type="checkbox" data-part="'+key+'" '+(o.hiddenParts?.includes(key)?'':'checked')+' '+lock+'></label>').join('')+'</details>':''
 if(!realm)return content
 if(parts.length){
  if(!parts.some(([key])=>key===partKey))partKey=parts[0][0]
  const coords=o.partOffsets?.[partKey]||[0,0,0]
  content+='<section><label>调整部件位置<select data-part-select class="fill" '+lock+'>'+parts.map(([key,name])=>opt(key,name,partKey)).join('')+'</select></label><div class="row">'+['横向 X','高度 Y','纵向 Z'].map((n,i)=>'<label>'+n+'<input type="number" min="-24" max="24" data-axis="'+i+'" value="'+coords[i]+'" '+lock+'></label>').join('')+'</div><small>相对模型原点，地面占地保持不变。</small>'+(o.partOffsets?.[partKey]?b('resetPart',null,'还原位置','flat fill','还原所选部件位置'):'')+'</section>'
 }
 if(o.partTints)content+=b('clearParts',null,'重置部件配色','flat fill','重置部件配色')
 if(o.kind==='villager'||o.kind==='hero')content+='<section><label>人物外观<select class="fill" data-prop="actor" '+lock+'>'+opt('','默认 · '+actors[o.kind==='hero'?0:1],o.actor??'')+actors.map((name,i)=>opt(i,name,o.actor)).join('')+'</select></label></section>'
 const key=['hero','villager'].includes(o.kind)?'GenesisCharacters/'+(o.actor??(o.kind==='hero'?0:1)):catalogKey(o.kind),meta=catalogue.get(key)
 if(meta)content+='<section class="linked"><h3>'+icon('layers')+esc(meta.name)+'</h3><small>'+esc(key)+' · '+esc(meta.standard)+'<br>'+(meta.revision?'Studio · v'+esc(meta.revision):'素材目录')+(meta.price!==undefined?' · '+esc(meta.price)+' SEED'+(meta.active===false?' · 停售':''):'')+'</small></section>'
 if(!placing&&o.kind!=='hero')content+='<section>'+b('kit','layers','创建组合','fill','组合周围的物件')+'</section>'
 return content
}
function unlockView(o,lock){
 const options=new Map(terms)
 if(o.unlock&&!options.has(o.unlock))options.set(o.unlock,{title:o.unlock})
 const item=options.get(o.unlock)
 return '<label>区域解锁规则<select class="fill" data-prop="unlock" '+lock+'>'+opt('','无解锁条件',o.unlock||'')+
  [...options].map(([key,v])=>opt(key,v.title,o.unlock)).join('')+'</select></label>'+
  (item?'<small>'+esc(o.unlock)+' · '+(item.price==null?'尚无管理台快照':(item.open?esc(item.price)+' SEED':'暂停开放')+' · 区块 '+esc(item.block))+'</small>':'')
}
function directory(){
 let html='<p><a style="color:#83dfbc;font-weight:600" href="./assembly/">独立部件 · 场景搭建 ↗</a></p><p>选择地点进入编辑 · '+project.maps.length+' 张地图</p><div class="atlasGrid">'
 const section=(title,rows)=>'<section><h3>'+title+'</h3>'+rows.join('')+'</section>'
 const link=(id,label,n)=>b('go:'+id,null,'编辑 '+label,'line'+(id===(screenId||current)?' on':''),'<span>'+esc(label)+'</span><small>'+esc(n??'↗')+'</small>')
 for(const [name,list] of byDistrict()){
  html+=section(name,list.map(m=>link(m.id,m.title,m.objs.length)))
  if(name==='河畔市场')html+=section('市场定位',Object.entries(landmarks).filter(([key])=>resolvePlace(project,key).focus).map(([key,title])=>link(key,title)))
 }
 if(project.screens)html+=section('界面设计',Object.entries(screenNames).map(([id,title])=>link(id,title)))
 dialog('场景目录',html+'</div>')
}
function layerLibrary(){
 const s=project.screens[screenId]
 set('tabs','<h3>'+screenNames[screenId]+' · 图层</h3>')
 set('filters',b('newCaption','add','添加图层','fill','添加图层'))
 set('assets',s.layers.map((o,i)=>b('caption:'+i,o.visible?'eye':'off','选择图层','flat line'+(i===caption?' on':''),esc(o.text))).join('')+b('background','layers','编辑背景','fill','编辑背景地图')+b('opening','flag','开场界面','fill',project.opening===screenId?'取消开场界面':'设为开场界面'))
}
function screenInspector(){
 const s=project.screens[screenId]
 caption=Math.min(caption,s.layers.length-1)
 const o=s.layers[caption]
 const num=(key,name,max,min=0)=>'<label>'+name+'<input data-caption="'+key+'" type="number" min="'+min+'" max="'+max+'" value="'+o[key]+'"></label>'
 set('right','<section><h3>界面 · '+screenNames[screenId]+'</h3><label>背景地图<select class="fill" data-screen="map">'+mapOptions(s.map,false)+'</select></label><label>背景暗度 · '+s.shade+'%<input type="range" min="0" max="90" value="'+s.shade+'" data-screen="shade"></label>'+b('background','layers','编辑背景','fill','编辑背景地图')+b('opening','flag','开场界面','fill',project.opening===screenId?'取消开场界面':'设为开场界面')+'</section><section><h3>图层 '+(caption+1)+'</h3><input data-caption="text" maxlength="80" value="'+esc(o.text)+'"><div class="row">'+num('x','X %',100)+num('y','Y %',100)+num('size','字号',80,10)+'</div><div class="row"><input data-caption="color" type="color" value="'+o.color+'"><label class="board">显示 <input data-caption="visible" type="checkbox" '+(o.visible?'checked':'')+'></label></div><label>点击后<select data-caption="action" class="fill">'+opt('','仅显示文字',o.action)+mapOptions(o.action)+'</select></label><div class="row">'+b('newCaption','add','添加图层','tight','添加')+b('removeCaption','trash','移除图层','tight','移除')+'</div><p>可直接拖动文字和按钮。跳转仅供演练，无法连接钱包或铸造。</p></section>')
}
function updateScreen(el){
 if(!screenId)return
 const s=project.screens[screenId],key=el.dataset.caption||el.dataset.screen
 const o=el.dataset.screen?s:s.layers[caption]
 const value=el.type==='checkbox'?el.checked:typeof o[key]==='number'?Math.round(Math.max(+el.min,Math.min(+el.max,+el.value))):el.value
 modify(()=>{o[key]=value;if(key==='map'){current=value;home()}})
}
function updateOverlay(){
 const id=playing?activeScreen:screenId
 const s=id&&project.screens?.[id]
 drawScreen($('screenLayers'),s,!playing,caption,i=>{
  if(!playing){caption=i;refresh();return}
  activeScreen=Object.hasOwn(screenNames,i)?i:''
  play(activeScreen?project.screens[i].map:i)
 },(i,x,y)=>{
  caption=i
  const o=s.layers[i]
  if(o.x===x&&o.y===y)refresh()
  else modify(()=>Object.assign(o,{x,y}))
 })
}
function authorAction(id,key,m,o){
 if(id==='under'&&o){resetMode();sel=null;selectedTile={x:o.x,y:o.y};refresh();$('right').scrollTop=0}
 else if(id==='opening')modify(()=>{if(project.opening===screenId)delete project.opening;else project.opening=screenId})
 else if(id==='resetPart'){
  const offsets={...o.partOffsets}
  delete offsets[partKey];apply('partOffsets',Object.keys(offsets).length?offsets:null)
 }
 else if(id==='clearParts')apply('partTints',null)
 else if(id==='directory')directory()
 else if(id==='go'){close();go(key)}
 else if(id==='caption'){caption=Number(key);$('left').classList.remove('open');refresh()}
 else if(id==='newCaption'){
  const list=project.screens[screenId].layers
  if(list.length>=32)throw Error('每页最多 32 层')
  modify(()=>{list.push({...newScreens().entry.layers[1],text:'新图层',y:50});caption=list.length-1})
 }else if(id==='removeCaption'){
  const list=project.screens[screenId].layers
  if(list.length<=1)throw Error('请至少保留一个图层')
  modify(()=>{list.splice(caption,1);caption=0})
 }else if(id==='background')go(m.id)
 else if(id==='returnDoor'&&o){
  modify(()=>pairDoor(project,m,o,project.maps.find(a=>a.id===o.target)))
  toast('双向通行已检查，返程入口可用')
 }else if(id==='kit'&&o){
  const sorted=m.objs.filter(a=>a.kind!=='hero').map(a=>[a,Math.hypot(a.x-o.x,a.y-o.y)]).sort((a,b)=>a[1]-b[1])
  dialog('存为组合','<input id="kitName" maxlength="32" value="'+esc(o.name.slice(0,28))+'组合"><p>按距离选取物件。保留外观和相对位置，放下后每件都能单独修改。交互和入口不会复制。</p><div class="kitList">'+sorted.map(([a,d])=>'<label class="check"><input type="checkbox" data-kit="'+a.id+'" '+(a===o?'checked':'')+'>'+esc(a.name)+' <small>#'+a.id+' · '+a.x+', '+a.y+'</small></label>').join('')+'</div>'+b('saveKit','save','存入组合库','fill accent','存入组合库'))
 }else if(id==='saveKit'){
  if(project.clusters?.length>=48)throw Error('每个工程最多保存 48 组')
  const parts=[...$('dialog').querySelectorAll('[data-kit]:checked')].map(el=>m.objs.find(a=>a.id===+el.dataset.kit))
  const group=makeCluster($('kitName').value,parts)
  leftTab='组件'
  modify(()=>{(project.clusters??=[]).push(group)})
  close();$('assets').scrollTop=0
 }else if(id==='stamp'){
  resetMode();kit=project.clusters[+key];sel=null;$('left').classList.remove('open');refresh()
 }else if(id==='unlist')modify(()=>project.clusters.splice(+key,1))
 else return false
 return true
}
