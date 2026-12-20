// The relief, outlines, label anchors and navigation use one north-up coordinate system.
// An Editor save can supply a preview image but never a link or a travel instruction.
const W=1536,H=1024
const world=new URL('./woodlands-05e1a15ac.webp',import.meta.url).href
const artRoot=new URL('../../editor/art/',import.meta.url)
const houses=['cabin','hall','tree']
const regions=['plains','coast','highlands']
const ranches=['windmill','palm','snowpine']
const destinations=[
  ['farm','Farm',268,320,'House, well and fields',
    [112,354,125,300,162,268,178,257,178,234,203,230,207,248,246,231,298,282,354,281,379,266,414,271,449,301,458,342,446,378,326,395,264,382,194,391]],
  ['ranch','Ranch',694,227,'Pens and feeding troughs',
    [551,275,564,241,630,222,654,218,625,193,664,161,632,121,654,100,685,134,726,106,748,129,704,163,730,185,785,198,800,216,834,221,847,269,796,306,721,330,649,322,578,300]],
  ['tavern','Tavern',270,555,'Requests and the official shop',
    [154,583,162,504,237,466,303,456,338,472,375,506,375,531,395,568,403,592,323,632,263,643,200,625]],
  ['market','Market',500,661,'The wishing pool and town square',
    [405,667,421,635,460,614,479,614,468,589,481,581,500,591,529,581,535,599,521,611,563,625,591,652,593,679,566,707,517,722,466,717,424,701]],
  ['trade','Player market',704,709,'Browse player listings',
    [610,729,626,674,662,661,686,654,776,686,779,735,725,758,660,750]],
  ['camp','Camp',703,856,'Choose a companion',
    [570,883,580,854,611,846,615,824,652,816,684,798,719,806,754,808,757,775,791,779,815,804,818,869,763,906,629,918]],
  // These stops enter the existing plaza at the matching outdoor landing.
  ['forge','Workshop',707,493,'Arrive at the smith’s counter',
    [574,548,590,493,622,485,616,436,648,428,681,405,687,379,712,380,716,397,764,429,770,453,803,474,806,497,818,553,759,599,700,621,651,606,656,574,608,569],'counter'],
  ['stalls','Produce stall',312,783,'Visit the produce stand',
    [226,803,242,777,236,732,277,709,310,733,344,727,390,773,418,781,414,825,327,843,264,831],'stalls'],
  ['bridge','Stone bridge',880,644,'Cross to the east bank',
    [786,671,797,596,813,587,819,605,879,596,947,606,950,588,969,594,981,676,947,698,929,676,893,665,856,668,823,695],'bridge'],
  ['fishery','Fishmonger',1099,563,'East bank · Outside the shop',
    [980,613,985,553,1005,536,1072,522,1100,488,1102,463,1126,460,1135,479,1179,510,1185,535,1205,547,1190,610,1132,630,1071,640,1017,629],'fishery']
].map(([id,label,x,y,hint,edge,gate])=>({id,label,x,y,hint,edge,gate,top:Math.min(...edge.filter((_,i)=>i%2))}))

export function atlasPlan({state,sceneKind,rows=[]}){
  const slot=i=>{
    const n=state?.journey?.draws?.[i]?.equipped
    return [0n,1n,2n,0,1,2].includes(n)?Number(n):0
  }
  const region=slot(2),house=slot(1)
  const farm=rows.find(r=>r.collection==='Farms'&&String(r.id)===String(region))?.name
  const here=sceneKind==='room'?'farm':sceneKind==='workshop'?'forge':sceneKind
  return {
    layers:['estate/'+houses[house]+'-'+regions[region]+'.webp','estate/ranch-'+ranches[region]+'.webp','plaza/plaza.png'],
    places:destinations.map(p=>({...p,current:p.id===here,
      hint:p.id==='farm'&&farm?farm+' · Fields and well':p.hint}))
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

function light(c,img,p){
  c.drawImage(img,0,0,W,H)
  if(!p)return
  const {edge}=p
  c.save()
  c.fillStyle='rgba(4,18,38,.25)'
  c.fillRect(0,0,W,H)
  c.beginPath()
  for(let i=0;i<edge.length;i+=2)c.lineTo(edge[i],edge[i+1])
  c.closePath()
  c.lineJoin='round'
  c.shadowColor='#ffb323'
  c.shadowBlur=23
  c.strokeStyle='#ffcb45'
  c.lineWidth=10
  c.stroke()
  c.shadowBlur=0
  c.strokeStyle='#fff0a4'
  c.lineWidth=5
  c.stroke()
  c.clip()
  c.drawImage(img,0,0,W,H)
  c.globalCompositeOperation='screen'
  c.fillStyle='rgba(255,199,86,.18)'
  c.fillRect(0,0,W,H)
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
  const name=add(caption,'strong','atlas-here')
  const note=add(caption,'span','atlas-note')
  const action=add(footer,'button','atlas-action')
  action.type='button'
  action.hidden=true
  let img,active,armed
  const previews=new Map()
  function preview(p){
    const g=thumb.getContext?.('2d')
    if(!g||!img)return
    const w=Math.max(230,Math.max(...p.edge.filter((_,i)=>!(i%2)))-Math.min(...p.edge.filter((_,i)=>!(i%2)))+66)
    const h=w*2/3
    g.drawImage(img,p.x-w/2,p.y-h/2,w,h,0,0,thumb.width,thumb.height)
    const i=['farm','ranch'].indexOf(p.id)
    if(i<0)return
    if(!previews.has(i)){
      const path=layers[i],fallback=new URL(path,artRoot).href,src=ctx.art?.[path]
      const custom=typeof src==='string'&&(src.startsWith(artRoot.href)||/^data:image\/(png|webp|jpeg);base64,/.test(src))
      previews.set(i,custom&&src!==fallback?load(src).then(a=>a||load(fallback)):load(fallback))
    }
    previews.get(i).then(a=>{
      if(a&&thumb.isConnected&&(active||here)===p)inset(g,a,i===0?ctx.state?.journey?.garden?.plots:undefined)
    })
  }
  function visit(p){
    if(p.id==='trade')ctx.open('market')
    else if(p.id==='camp')ctx.open('camp')
    else if(p.gate)ctx.travel('market',p.gate)
    else ctx.travel(p.id)
  }
  function show(p,touch=false){
    active=p
    armed=touch?p:undefined
    if(c&&img)light(c,img,p)
    for(const [i,pin] of pins.entries()){
      pin.dataset.show=p===places[i]?'yes':'no'
    }
    const info=p||here
    thumb.hidden=!info||!img
    if(info)preview(info)
    name.textContent=p?p.label:here?'Here · '+(ctx.sceneKind==='room'?'Home':here.label):'BlockShire'
    note.textContent=p?p.hint:'Select a landmark'
    action.hidden=!armed
    if(armed)action.textContent=(p.id==='trade'||p.id==='camp'?'Open':'Go')+' ›'
  }
  action.onclick=()=>{if(armed)visit(armed)}
  let touch=false
  map.onkeydown=()=>{touch=false}
  map.onpointerdown=e=>{touch=e.pointerType==='touch'||e.pointerType==='pen'}
  function select(p,e){
    if(!p)return show()
    if(e?.detail!==0&&(touch||e?.pointerType==='touch')&&armed!==p)return show(p,true)
    visit(p)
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
    add(pin,'span','atlas-sign',p.label)
    pin.onclick=e=>select(p,e)
    pin.onfocus=()=>{if(!touch||pin.matches?.(':focus-visible'))show(p)}
    pin.onblur=()=>{if(!armed)show()}
    pin.onpointerenter=e=>{if(e.pointerType==='mouse')show(p)}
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
    if(p!==active||armed)show(p)
  }
  map.onpointerleave=e=>{if(e.pointerType==='mouse'&&!armed)show()}
  canvas.onclick=e=>select(locate(e),e)
  show()
  // Keep all native controls usable on slow connections and if the map is offline.
  if(!c||typeof Image==='undefined')return
  return load(world).then(a=>{
    if(canvas.isConnected===false)return
    img=a
    map.dataset.state=a?'ready':'offline'
    show(active,!!armed)
  })
}
