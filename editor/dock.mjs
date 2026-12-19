// The temporary path is separate from released maps, the NFT catalog and user project saves.
export const trails=['Firefly Forest','Tidal Cavern','Aurora Ruins']
const key=i=>'blockshire:encounter:dock:1:'+i
const original={x:686,y:317}
export function dock(i){
  try{
    const p=JSON.parse(localStorage.getItem(key(i)))
    if(Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&p.x>=16&&p.x<=752&&p.y>=30&&p.y<=501)return p
  }catch{}
  return {...original}
}
export function installDock(frame,enter,current){
  const doc=frame.contentDocument,win=frame.contentWindow,view=doc.getElementById('viewport')
  if(!view||!win)return
  const marker=doc.createElement('button'),tip=doc.createElement('span'),css=doc.createElement('style')
  css.textContent=`
  #bs-trail{position:absolute;z-index:18;padding:0;border:0;background:none;display:grid;place-items:center;min-width:0;min-height:0;overflow:visible;touch-action:none;transform:translate(-50%,-100%);cursor:pointer;box-shadow:none;pointer-events:auto}
  #bs-trail[hidden]{display:none}
  #bs-trail svg{display:block;width:100%;height:auto;filter:drop-shadow(0 2px 1px #24172880);animation:trail-rise 1.8s ease-in-out infinite}
  #bs-trail span{display:none;position:absolute;bottom:110%;right:-18px;background:#251d2cee;border:1px solid #ffe098;padding:5px 9px;color:#fff1c9;line-height:1.25;font:bold 13px system-ui;white-space:nowrap;box-shadow:0 2px #291d2d}
  #bs-trail:is(:hover,:focus-visible,[data-moving]) span{display:block}
  #bs-trail[data-moving]{cursor:grabbing}
  @keyframes trail-rise{50%{translate:0 -3px}}
  @media(prefers-reduced-motion:reduce){#bs-trail svg{animation:none}}
  `
  marker.id='bs-trail'
  marker.type='button'
  marker.hidden=true
  marker.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 29" shape-rendering="crispEdges"><path fill="#261c32" d="M6 1h12v2h3v3h2v13h-3v3h-4v2h-2v2h-2v2h-2v-3H8v-3H4v-2H1V6h2V3h3z"/><path fill="#ffd57e" d="M6 3h12v2h3v13h-3v2h-4v2h-2v2h-1v-2H9v-2H5v-2H3V6h3z"/><path fill="#1d4346" d="M7 5h10v2h2v10h-3v1H7v-2H5V7h2z"/><path fill="#aeffcf" d="M8 7h3v4H8zm5 0h3v4h-3zM6 11h2v2H6zm10 0h2v2h-2zm-6 1h4v1h2v3h-3v-1h-2v1H8v-3h2z"/></svg>'
  marker.append(tip)
  doc.head.append(css);view.append(marker)
  let adapter,point,camera,near=false,gesture,suppress=false
  const active=()=>current()&&adapter===win.BS_SCENE&&adapter?.scene?.kind==='farm'
  function show(){
    if(!active()||!point||!camera||!camera.w||!camera.h){marker.hidden=true;return}
    const cx=(point.x-camera.x)/camera.w,cy=(point.y-camera.y)/camera.h
    marker.hidden=cx<0||cx>1||cy<0||cy>1
    const w=Math.min(44,Math.max(22,view.clientWidth*20/camera.w))
    Object.assign(marker.style,{left:cx*100+'%',top:'calc('+cy*100+'% - 4px)',width:w+'px',height:Math.round(w*29/24)+'px'})
  }
  function open(){
    if(!active()||gesture)return
    enter('design',adapter.scene.region,Number(adapter.loadout?.hero)||0,adapter.scene.house)
  }
  function attach(){
    if(!frame.isConnected)return
    const a=win.BS_SCENE
    if(adapter!==a){
      adapter=a;marker.hidden=true;gesture=null;near=false
      if(a?.scene?.kind==='farm'){
        const region=a.scene.region,name=trails[region]
        point=dock(region)
        camera={x:0,y:0,w:768,h:512}
        tip.textContent=name
        marker.setAttribute('aria-label',name)
        marker.title=a.preview?name:name+' · 点击进入，拖动调整，右键恢复钓鱼台位置'
        show()
        const report=a.world
        a.world=function(v,...rest){
          report.call(this,v,...rest)
          if(a!==adapter||!v)return
          if(!camera||v.x!==camera.x||v.y!==camera.y||v.w!==camera.w||v.h!==camera.h||marker.hidden){camera={x:v.x,y:v.y,w:v.w,h:v.h};show()}
          if(!a.preview||!v.actor||!active())return
          const inside=Math.abs(v.actor.x-point.x)<=12&&Math.abs(v.actor.y-point.y)<=9
          if(inside&&!near&&!doc.querySelector('dialog[open]'))queueMicrotask(open)
          near=inside
        }
      }
    }
    win.requestAnimationFrame(attach)
  }
  function save(){
    try{localStorage.setItem(key(adapter.scene.region),JSON.stringify(point))}
    catch{tip.textContent='Storage unavailable'}
    show()
  }
  marker.addEventListener('contextmenu',e=>{
    if(!active()||adapter.preview)return
    e.preventDefault();point={...original};save()
  })
  marker.onpointerdown=e=>{
    if(!active()||e.button!==0)return
    suppress=false;e.stopPropagation()
    if(adapter.preview)return
    gesture={x:e.clientX,y:e.clientY,from:point}
    marker.setPointerCapture(e.pointerId)
  }
  marker.onpointermove=e=>{
    if(!gesture)return
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
    if(!suppress&&Math.hypot(dx,dy)<5)return
    const r=view.getBoundingClientRect()
    suppress=true
    const axis=(v,min,max)=>Math.max(min,Math.min(max,Math.round(v)))
    point={x:axis(gesture.from.x+dx*camera.w/r.width,16,752),y:axis(gesture.from.y+dy*camera.h/r.height,30,501)}
    tip.textContent=point.x+' · '+point.y;marker.dataset.moving=''
    show()
  }
  marker.onpointerup=marker.onpointercancel=e=>{
    if(!gesture)return
    if(e.type==='pointercancel')point=gesture.from
    gesture=null;delete marker.dataset.moving;tip.textContent=trails[adapter.scene.region]
    if(suppress)save()
  }
  marker.onclick=e=>{e.stopPropagation();if(!suppress||!e.detail)open();suppress=false}
  new win.ResizeObserver(show).observe(view)
  attach()
}
