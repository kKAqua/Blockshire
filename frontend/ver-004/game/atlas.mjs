// One north-up coordinate system for the illustration, routes and hit testing.
// A landmark names a place, never an NFT to equip or a contractual action.
const W=1536,H=1024
const world=new URL('./woodlands-873a94940.webp',import.meta.url).href
const artRoot=new URL('../../editor/art/',import.meta.url)
const houses=['cabin','hall','tree']
// Farm IDs follow the inventory, not the order of the trails on the map.
const regions=['plains','coast','highlands']
const ranches=['windmill','palm','snowpine']
// Each pair runs from the square and the farm gate toward the canopy.
// Fade the last few paces at both ends. Never draw a line over the treetops.
const routes={
  plains:[
    ['M375 675 C338 652 318 642 328 608',331,650,328,608],
    ['M208 388 Q175 409 211 441',200,397,209,441]
  ],
  highlands:[
    ['M447 669 Q467 644 475 621 L486 605',464,646,486,605],
    ['M635 237 Q606 253 632 278',628,241,631,278]
  ],
  coast:[
    ['M496 726 L642 722 Q719 694 804 722 Q914 744 1006 705',947,719,1006,705],
    ['M1262 616 Q1205 628 1207 657',1244,619,1207,657]
  ]
}
const destinations=[
  ['plains','Emerald Plains',239,328,'Northwest · Beside the tavern',
    [81,349,92,314,133,276,132,262,152,260,155,272,192,259,223,289,282,276,326,290,383,311,405,346,396,373,340,391,215,397,135,382,89,365]],
  ['highlands','Frostpeak Highlands',708,187,'North · Up the mountain pass',
    [552,214,561,187,593,148,595,124,616,124,619,134,663,132,702,171,723,155,701,149,725,130,707,108,724,90,751,116,779,89,798,104,769,133,793,156,778,176,781,180,837,197,859,215,852,241,807,264,726,265,644,248,587,234]],
  ['coast','Sunshore Coast',1305,543,'East · Across the bridge, past the fishmonger',
    [1154,565,1160,524,1154,507,1195,485,1193,470,1215,469,1220,483,1255,468,1288,503,1324,498,1412,522,1465,565,1444,590,1379,619,1324,630,1250,617,1206,591,1168,578]],
  ['tavern','Tavern',228,642,'Requests and the official shop',
    [128,677,128,608,166,588,239,560,267,561,311,600,305,625,328,653,336,682,269,710,210,718,153,699]],
  ['market','Market',418,728,'The wishing pool and town square',
    [339,743,351,712,391,695,402,695,387,675,394,666,418,675,442,665,448,675,433,695,471,707,496,731,493,754,464,773,419,782,380,775,349,761]],
  ['trade','Player market',581,770,'Browse player listings',
    [503,776,515,755,532,730,558,734,572,725,643,747,650,786,613,813,562,805,521,792]],
  ['camp','Camp',579,891,'Choose a companion',
    [469,910,478,886,509,880,527,853,570,844,608,851,630,843,636,815,660,826,661,848,679,851,682,918,624,941,550,949,502,933]],
  ['forge','Workshop',578,615,'Arrive at the smith’s counter',
    [491,643,501,609,504,556,535,550,563,533,564,513,594,510,596,533,624,546,638,574,665,592,673,638,645,672,593,706,529,688,526,661],'counter'],
  ['stalls','Produce stall',272,830,'Visit the produce stand',
    [195,852,204,823,193,786,229,769,255,793,296,783,326,813,354,826,354,862,275,886,221,873],'stalls'],
  ['bridge','Stone bridge',725,721,'Cross to the east bank',
    [647,741,653,683,670,678,675,689,723,683,774,688,779,674,794,679,805,749,777,767,758,750,723,741,698,748,680,765],'bridge'],
  ['fishery','Fishmonger',894,655,'East bank · Outside the shop',
    [802,695,808,637,836,628,900,617,905,573,931,573,940,592,974,611,973,630,991,641,978,694,943,713,876,721,826,713],'fishery']
].map(([id,label,x,y,hint,edge,gate])=>({id,label,x,y,hint,edge,gate,top:Math.min(...edge.filter((_,i)=>i%2))}))

function slot(n){
  return [0n,1n,2n,0,1,2].includes(n)?Number(n):undefined
}
function accessFor(state,region){
  const farms=state?.journey?.draws?.[2]
  const active=slot(farms?.equipped)===region
  // The wallet supplies current balances. Practice supplies only its selected estate.
  if(farms?.held!==undefined){
    if(!Array.isArray(farms.held)||!farms.held.some(id=>slot(id)===region))return 'locked'
    if(!active)return 'held'
  }
  return active?'equipped':'locked'
}

export function atlasPlan({state,sceneKind,rows=[]}){
  const draws=state?.journey?.draws
  const region=slot(draws?.[2]?.equipped),house=slot(draws?.[1]?.equipped)??0
  const atHome=['room','farm','ranch'].includes(sceneKind)
  const here=sceneKind==='workshop'?'forge':sceneKind
  const layers=region===undefined?[]:['estate/'+houses[house]+'-'+regions[region]+'.webp','estate/ranch-'+ranches[region]+'.webp']
  return {
    layers,
    places:destinations.map(p=>{
      const id=regions.indexOf(p.id)
      if(id<0)return {...p,current:p.id===here}
      const label=rows.find(r=>r.collection==='Farms'&&String(r.id)===String(id))?.name||p.label
      const access=accessFor(state,id)
      const hint=access==='locked'?'Locked · '+p.hint:access==='held'?'Owned · Equip in Bag':'Choose Farm or Ranch'
      return {...p,label,region:id,access,hint,current:atHome&&access==='equipped'}
    })
  }
}

// Test the actual silhouette. A small halo is allowed on touch screens,
// but open water, trees and the roads between buildings are not destinations.
export function atlasHit(x,y,pad=8){
  if(!(x>=0&&x<W&&y>=0&&y<H))return
  let nearest,best=pad*pad
  for(const {id,edge} of destinations){
    let inside=false
    for(let i=0,j=edge.length-2;i<edge.length;j=i,i+=2){
      const u=edge[j],v=edge[j+1],dx=edge[i]-u,dy=edge[i+1]-v
      if((v>y)!==(v+dy>y)&&x<u+(y-v)*dx/dy)inside=!inside
      const f=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)))
      const d=(x-u-f*dx)**2+(y-v-f*dy)**2
      if(d<best){best=d;nearest=id}
    }
    if(inside)return id
  }
  return nearest
}

function add(host,tag,cls,label){
  const el=document.createElement(tag)
  el.className=cls
  if(label)el.textContent=label
  host.append(el)
  return el
}

async function load(src){
  try{
    const img=new Image()
    img.src=src
    await img.decode()
    return img
  }catch{return null}
}

// The inset uses the actual equipped estate, including the player's nine plots.
function inset(c,img,plots){
  const {width:w,height:h}=c.canvas
  c.drawImage(img,0,0,w,h)
  if(!plots)return
  const tile=(x,y,r,fill)=>{
    c.fillStyle=fill
    c.beginPath()
    c.moveTo(x-r,y);c.lineTo(x,y-r/2);c.lineTo(x+r,y);c.lineTo(x,y+r/2);c.fill()
  }
  for(let n=0;n<9;n++){
    const i=n%3,j=Math.floor(n/3),x=w*.60+(i-j)*w*.05,y=h*.50+(i+j-2)*w*.025,p=plots[n]
    tile(x,y,w*.051,'#d99956')
    tile(x,y,w*.044,'#703723')
    if(!p?.used||p.dead)continue
    tile(x,y-3,w*.037,'#95d945')
    if(p.mature)tile(x,y-8,w*.026,'#ffd75a')
  }
}

function light(c,img,p,places){
  c.drawImage(img,0,0,W,H)
  c.save()
  const outline=({edge})=>{
    c.beginPath()
    for(let i=0;i<edge.length;i+=2)c.lineTo(edge[i],edge[i+1])
    c.closePath()
  }
  for(const place of places){
    if(place.access!=='locked')continue
    outline(place)
    c.fillStyle='rgba(14,30,53,.28)'
    c.fill()
  }
  if(p){
    c.fillStyle='rgba(4,18,38,.25)'
    c.fillRect(0,0,W,H)
    c.lineJoin=c.lineCap='round'
    const locked=p.access==='locked'
    if(p.access){
      c.save()
      c.setLineDash([1,15])
      for(const [d,x0,y0,x1,y1] of routes[p.id]){
        const path=new Path2D(d)
        for(const [width,color] of [[10,'#412e28a8'],[6,locked?'#e7ebe8':'#fff2a5']]){
          const fade=c.createLinearGradient(x0,y0,x1,y1)
          fade.addColorStop(0,color)
          fade.addColorStop(1,color.slice(0,7)+'00')
          c.lineWidth=width
          c.strokeStyle=fade
          c.stroke(path)
        }
      }
      c.restore()
    }
    outline(p)
    c.shadowColor=locked?'#6fa0bf':'#ffb323'
    c.shadowBlur=21
    c.strokeStyle=locked?'#86a6bb':'#ffcb45'
    c.lineWidth=10
    c.stroke()
    c.shadowBlur=0
    c.strokeStyle=locked?'#e9f0ef':'#fff0a4'
    c.lineWidth=5
    c.stroke()
    c.clip()
    c.drawImage(img,0,0,W,H)
    if(!locked)c.globalCompositeOperation='screen'
    c.fillStyle=locked?'rgba(15,34,54,.25)':'rgba(255,199,86,.18)'
    c.fillRect(0,0,W,H)
  }
  c.restore()
}

export function renderAtlas(host,ctx){
  const {places,layers}=atlasPlan(ctx)
  const here=places.find(p=>p.current)
  const map=add(host,'nav','atlas')
  map.setAttribute('aria-label','World map')
  const canvas=add(map,'canvas','atlas-landscape')
  canvas.setAttribute('aria-hidden','true')
  canvas.width=W;canvas.height=H
  const c=canvas.getContext?.('2d')
  const footer=add(host,'div','atlas-legend')
  const thumb=add(footer,'canvas','atlas-preview')
  thumb.width=240;thumb.height=160
  thumb.setAttribute('aria-hidden','true')
  const caption=add(footer,'div','atlas-caption')
  caption.setAttribute('aria-live','polite')
  const name=add(caption,'strong','atlas-here')
  const note=add(caption,'span','atlas-note')
  const action=add(footer,'button','atlas-action')
  const ranch=add(footer,'button','atlas-action secondary','Ranch')
  action.type=ranch.type='button'
  let img,active,armed
  const previews=new Map()
  function preview(p,kind=ctx.sceneKind==='ranch'&&p.current?'ranch':'farm'){
    const g=thumb.getContext?.('2d')
    if(!g||!img)return
    const xs=p.edge.filter((_,i)=>!(i%2))
    const w=Math.max(230,Math.max(...xs)-Math.min(...xs)+60),h=w*2/3
    g.drawImage(img,p.x-w/2,p.y-h/2,w,h,0,0,thumb.width,thumb.height)
    if(p.access!=='equipped')return
    const i=kind==='ranch'?1:0
    thumb.dataset.kind=kind
    if(!previews.has(i)){
      const path=layers[i],fallback=new URL(path,artRoot).href,src=ctx.art?.[path]
      const custom=typeof src==='string'&&(src.startsWith(artRoot.href)||/^data:image\/(png|webp|jpeg);base64,/.test(src))
      previews.set(i,custom&&src!==fallback?load(src).then(a=>a||load(fallback)):load(fallback))
    }
    previews.get(i).then(a=>{
      if(a&&thumb.isConnected&&(active||here)===p&&thumb.dataset.kind===kind)
        inset(g,a,i===0?ctx.state?.journey?.garden?.plots:undefined)
    })
  }
  function visit(p,kind){
    if(p.access){
      // Re-read inventory at activation, including the two footer shortcuts.
      const access=accessFor(ctx.state,p.region)
      if(access!==p.access||access==='locked')return
      if(access==='held')return ctx.open('bag')
      if(kind==='farm'||kind==='ranch')ctx.travel(kind)
      return
    }
    if(p.id==='trade')ctx.open('market')
    else if(p.id==='camp')ctx.open('camp')
    else if(p.gate)ctx.travel('market',p.gate)
    else ctx.travel(p.id)
  }
  let highlighted
  function highlight(p){
    highlighted=p
    if(c&&img)light(c,img,p,places)
    for(const [i,pin] of pins.entries()){
      pin.dataset.show=p===places[i]?'yes':'no'
    }
  }
  function show(p,choose=false){
    active=p
    armed=choose?p:undefined
    highlight(p)
    const info=p||here
    thumb.hidden=!info||!img
    if(info)preview(info)
    const location=here?.access?({room:'Home',ranch:'Ranch',farm:'Farm'})[ctx.sceneKind]:here?.label
    name.textContent=p?p.label:here?'Here · '+location:'BlockShire'
    note.textContent=p?p.hint:here?.access?here.label:'Select a landmark'
    const estate=armed?.access==='equipped'
    action.hidden=!armed||armed.access==='locked'
    ranch.hidden=!estate
    footer.dataset.estate=estate?'yes':'no'
    if(armed)action.textContent=estate?'Farm':p.access==='held'?'Bag ›':p.id==='trade'||p.id==='camp'?'Open ›':'Go ›'
  }
  action.onclick=()=>{if(armed)visit(armed,'farm')}
  ranch.onclick=()=>{if(armed?.access==='equipped')visit(armed,'ranch')}
  for(const [button,kind] of [[action,'farm'],[ranch,'ranch']]){
    button.onfocus=button.onpointerenter=()=>{if(armed?.access==='equipped')preview(armed,kind)}
  }
  let touch=false
  map.onkeydown=()=>{touch=false}
  map.onpointerdown=e=>{touch=e.pointerType==='touch'||e.pointerType==='pen'}
  function select(p,e){
    if(!p)return show()
    if(p.access==='locked')return show(p)
    if(p.access==='equipped'){
      show(p,true)
      if(e?.detail===0)action.focus()
      return
    }
    if(e?.detail!==0&&(touch||e?.pointerType==='touch')&&armed!==p)return show(p,true)
    visit(p)
  }
  // A chosen estate keeps its footer controls while the pointer crosses town.
  function hover(p){
    if(armed){
      if(highlighted!==(p||armed))highlight(p||armed)
    }else if(p!==active)show(p)
  }
  const pins=places.map((p,i)=>{
    const pin=add(map,'button','atlas-pin')
    pin.type='button'
    pin.dataset.place=p.id
    pin.style.left=(p.x*100/W)+'%'
    pin.style.top=(p.y*100/H)+'%'
    pin.style.setProperty?.('--rise',((p.y-p.top)/W*100)+'cqw')
    pin.setAttribute('aria-label',p.label)
    pin.setAttribute('aria-description',p.hint)
    if(p.current)pin.setAttribute('aria-current','location')
    if(p.access==='locked'){
      pin.setAttribute('aria-disabled','true')
      add(pin,'span','atlas-lock').setAttribute('aria-hidden','true')
    }
    add(pin,'span','atlas-sign',p.label)
    pin.onclick=e=>select(p,e)
    pin.onfocus=()=>{if(!touch||pin.matches?.(':focus-visible'))show(p)}
    pin.onblur=()=>{if(!armed)show()}
    pin.onpointerenter=e=>{if(e.pointerType==='mouse')hover(p)}
    pin.onkeydown=e=>{
      const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
      if(!direction||e.ctrlKey||e.altKey||e.metaKey)return
      touch=false
      e.preventDefault()
      const [dx,dy]=direction
      let best=Infinity,target=i
      places.forEach(({x,y},j)=>{
        const a=x-p.x,b=y-p.y
        const forward=a*dx+b*dy,side=Math.abs(a*dy-b*dx)
        if(forward<=0)return
        const score=forward+side+side*side/forward
        if(score<best){best=score;target=j}
      })
      pins[target].focus()
      show(places[target])
    }
    return pin
  })
  const locate=e=>{
    const box=canvas.getBoundingClientRect()
    const id=atlasHit((e.clientX-box.left)*W/box.width,(e.clientY-box.top)*H/box.height,
      touch?Math.min(48,10*W/box.width):8)
    return places.find(p=>p.id===id)
  }
  canvas.onpointermove=e=>{
    if(e.pointerType!=='mouse')return
    touch=false
    const p=locate(e)
    canvas.style.cursor=p?'pointer':''
    hover(p)
  }
  map.onpointerleave=e=>{if(e.pointerType==='mouse')hover()}
  canvas.onclick=e=>select(locate(e),e)
  show()
  // Keep native controls usable on slow connections and if the map is offline.
  if(!c||typeof Image==='undefined'){map.dataset.state='offline';return}
  return load(world).then(a=>{
    if(canvas.isConnected===false)return
    img=a
    map.dataset.state=a?'ready':'offline'
    show(active,!!armed)
  })
}
