// All coordinates use the same 4:3 atlas. Art is read-only. Only these six
// destinations can emit a navigation intent, regardless of the saved project.
const W=1200,H=900
const houses=['cabin','hall','tree']
const regions=['plains','coast','highlands']
const ranches=['windmill','palm','snowpine']
const artRoot=new URL('../../editor/art/',import.meta.url)
const destinations=[
  ['farm','Farm',215,191,'Home, crops and well'],
  ['ranch','Ranch',876,186,'Livestock and troughs'],
  ['tavern','Tavern',201,610,'Maid and animal produce'],
  ['market','Market',464,749,'Stalls and Workshop'],
  ['trade','Player market',818,666,'Open player listings'],
  ['camp','Camp',970,816,'Choose a companion']
]
export function atlasPlan({state,sceneKind,rows=[]}){
  const draws=state?.journey?.draws
  const slot=i=>[0n,1n,2n,0,1,2].includes(draws?.[i]?.equipped)?Number(draws[i].equipped):0
  const region=slot(2),house=slot(1)
  const farmName=rows.find(r=>r.collection==='Farms'&&String(r.id)===String(region))?.name
  const here=sceneKind==='room'?'farm':sceneKind
  return {
    layers:['estate/'+houses[house]+'-'+regions[region]+'.webp','estate/ranch-'+ranches[region]+'.webp','plaza/plaza.png'],
    places:destinations.map(([id,label,x,y,hint])=>({
      id,label,x,y,current:here===id,
      hint:id==='farm'&&farmName?farmName+' · '+hint:hint
    }))
  }
}
// The artwork itself accepts a click, including on the market's smithy,
// produce stand and gate. The same intents also have native keyboard buttons.
export function atlasHit(x,y){
  if(x<0||x>W||y<0||y>H)return
  if(y<267)return x<522?'farm':x>642?'ranch':undefined
  if(y<349)return
  if(y<661&&x<475)return 'tavern'
  if(y>706&&x>678)return 'camp'
  if(x>673&&x<917&&y>561&&y<=706)return 'trade'
  if(y>407&&x<1080)return 'market'
}
function add(host,tag,cls,label){
  const el=document.createElement(tag)
  el.className=cls
  if(label)el.textContent=label
  host.append(el)
  return el
}

export function renderAtlas(host,ctx){
  const {places,layers}=atlasPlan(ctx)
  const map=add(host,'nav','atlas')
  map.setAttribute('aria-label','World map')
  const canvas=add(map,'canvas','atlas-landscape')
  canvas.setAttribute('aria-hidden','true')
  canvas.width=W
  canvas.height=H
  const footer=add(host,'div','atlas-legend')
  const here=places.find(p=>p.current)
  if(here)add(footer,'span','atlas-here','Here · '+(ctx.sceneKind==='room'?'Home':here.label))
  const idle='Select a landmark'
  const note=add(footer,'span','atlas-note',idle)
  const pins=places.map(p=>{
    const pin=add(map,'button','atlas-pin')
    pin.type='button'
    pin.dataset.place=p.id
    pin.style.left=(p.x*100/W)+'%'
    pin.style.top=(p.y*100/H)+'%'
    if(p.current)pin.setAttribute('aria-current','location')
    pin.setAttribute('aria-description',p.hint)
    add(pin,'span','atlas-sign',p.label)
    pin.onfocus=pin.onpointerenter=()=>{note.textContent=p.hint}
    pin.onblur=pin.onpointerleave=()=>{note.textContent=idle}
    pin.onclick=()=>{
      if(p.id==='trade')ctx.open('market')
      else if(p.id==='camp')ctx.open('camp')
      else ctx.travel(p.id)
    }
    return pin
  })
  // Tab follows the painted landmarks in reading order. Arrow keys move to
  // the nearest landmark in that direction instead of cycling a flat list.
  pins.forEach((pin,i)=>{
    pin.onkeydown=e=>{
      const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
      if(!direction||e.ctrlKey||e.altKey||e.metaKey)return
      e.preventDefault()
      const [dx,dy]=direction
      let best=Infinity,target=i
      places.forEach(({x,y},j)=>{
        const a=x-places[i].x,b=y-places[i].y
        const forward=a*dx+b*dy,side=Math.abs(a*dy-b*dx)
        if(forward>0&&forward+side*2<best){
          best=forward+side*2
          target=j
        }
      })
      pins[target].focus()
    }
  })
  const locate=e=>{
    const box=canvas.getBoundingClientRect()
    const id=atlasHit((e.clientX-box.left)*W/box.width,(e.clientY-box.top)*H/box.height)
    return pins.find(pin=>pin.dataset.place===id)
  }
  let pointed
  canvas.onpointermove=e=>{
    const next=locate(e)
    if(pointed===next)return
    canvas.onpointerleave()
    pointed=next
    if(pointed){
      canvas.style.cursor='pointer'
      pointed.classList.add('pointed')
      pointed.onpointerenter()
    }
  }
  canvas.onpointerleave=()=>{
    if(!pointed)return
    pointed.classList.remove('pointed')
    pointed.onpointerleave()
    pointed=null
    canvas.style.cursor=''
  }
  canvas.onclick=e=>locate(e)?.click()
  const c=canvas.getContext?.('2d')
  if(!c||typeof Image==='undefined')return
  const plots=ctx.state?.journey?.garden?.plots||[]
  // Navigation is immediately available, including on a slow or offline
  // connection. A late load can paint only this particular dialog instance.
  return Promise.all(layers.map(path=>loadLayer(path,ctx.art))).then(images=>{
    if(canvas.isConnected===false)return
    paintAtlas(c,images,plots)
  })
}

async function loadLayer(path,art){
  const fallback=new URL(path,artRoot).href
  const src=art?.[path]
  for(const url of new Set([src,fallback])){
    if(typeof url!=='string'||!url.startsWith(artRoot.href)&&!/^data:image\/(png|webp|jpeg);base64,/.test(url))continue
    try{
      const img=new Image()
      img.src=url
      await img.decode()
      return img
    }catch{}
  }
  return null
}

function paintAtlas(c,[farm,ranch,plaza],plots){
  let seed=47
  const random=n=>{seed=seed*16807%2147483647;return seed%n}
  function rect(color,x,y,w,h){
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function patch(color,x,y,w,h){
    c.fillStyle=color
    c.beginPath()
    c.ellipse(x,y,w,h,0,0,Math.PI*2)
    c.fill()
  }
  function diamond(color,x,y,w,h){
    c.fillStyle=color
    c.beginPath()
    c.moveTo(x-w,y)
    c.lineTo(x,y-h)
    c.lineTo(x+w,y)
    c.lineTo(x,y+h)
    c.fill()
  }
  function polygon(points){
    c.beginPath()
    c.moveTo(...points[0])
    for(const p of points.slice(1))c.lineTo(...p)
    c.closePath()
  }
  // Reuse several different crowns from the market painting. Their uneven
  // silhouettes hide the old scene boundaries without tiling a straight row.
  const crowns=[[698,0,136,84],[916,0,78,50],[1240,0,96,49],[15,839,68,66],[1580,848,78,63]]
  function tree(x,y,r){
    patch('#1a3637',x,y+5,r*.9,r*.6)
    if(plaza){
      const points=[]
      for(let i=0;i<24;i++){
        const angle=i*Math.PI/12,d=r*(.77+random(24)/100)
        points.push([x+Math.round(d*Math.cos(angle)),y+Math.round(d*.74*Math.sin(angle))])
      }
      c.save()
      polygon(points)
      c.clip()
      c.drawImage(plaza,...crowns[random(crowns.length)],x-r,y-r*.75,r*2,r*1.5)
      c.restore()
    }else{
      patch('#195947',x,y,r,r*.7)
      patch('#468550',x-4,y-5,r*.72,r*.5)
    }
  }
  rect('#86a257',0,0,W,H)
  c.imageSmoothingEnabled=true
  c.imageSmoothingQuality='high'
  if(farm)c.drawImage(farm,-20,-20,620,390)
  if(ranch)c.drawImage(ranch,600,-20,620,390)
  // Nine beds at the same diamond anchors as the farm. Show the player's
  // planted and mature plots without implying another way to work a field.
  for(let n=0;n<9;n++){
    const i=n%3,j=Math.floor(n/3),x=352+(i-j)*30,y=177+(i+j-2)*15,p=plots[n]
    diamond('#663e2f',x,y+3,29,14)
    diamond('#d19356',x,y,29,14)
    diamond('#92512f',x,y,24,11)
    for(let k=-1;k<=1;k++)diamond('#643b2a',x+k*10,y,6,4)
    if(!p?.used||p.dead)continue
    rect('#26492a',x-2,y-11,5,12)
    diamond('#72ad36',x-5,y-10,8,5)
    diamond('#aedd39',x+5,y-14,8,5)
    if(p.mature)diamond('#ffcc47',x,y-20,7,9)
  }
  // River bank between the two estates and the woods around the junction.
  for(let y=-5;y<348;y+=17)tree(603+random(16),y,25+random(17))
  if(plaza)c.drawImage(plaza,0,310,W,590)
  for(let x=0;x<W;x+=17){
    const roof=x>336&&x<449||x>791&&x<871
    tree(x,296+random(15),roof?26:30+random(17))
  }
  for(let i=0;i<42;i++){
    const x=random(W)
    tree(x,268+random(40),19+random(19))
  }
  for(let y=218;y<=326;y+=2){
    const x=556+Math.round(11*Math.sin(y*.04))
    rect('#096e78',x-25,y,50,2)
    rect('#06999d',x-19+random(3),y,39,2)
    rect('#55dbcc',x+random(40)-21,y,2+random(9),2)
  }
  // The two paths meet above the market gate, crossing the stream by a
  // plank bridge. The terrain and road texture are stable across opens.
  function trail(points){
    const route=[]
    for(let i=1;i<points.length;i++){
      const [x,y,r]=points[i-1],[u,v,w]=points[i]
      const steps=Math.ceil(Math.hypot(u-x,v-y)/4)
      for(let n=0;n<steps;n++)route.push([Math.round(x+(u-x)*n/steps),Math.round(y+(v-y)*n/steps),r+(w-r)*n/steps])
    }
    for(const [x,y,r] of route){
      patch('#735d35',x,y+2,r+random(5),r*.65+random(4))
      for(let k=0;k<7;k++){
        const u=x+random(Math.floor(r*2+14))-r-6,v=y+random(Math.floor(r*1.6+12))-r*.8-5
        rect(['#547131','#769435','#9ca546','#bcc253'][random(4)],u,v,2+random(4),2+random(3))
      }
    }
    for(const [x,y,r] of route)patch('#b98048',x,y,r+random(3),r*.65+random(2))
    for(const [x,y,r] of route)patch('#c99055',x,y,r-1,r*.6)
    for(const [x,y,r] of route){
      rect(random(3)?'#d69f5e':'#b87842',x,y+random(Math.floor(r))-r/2,2+random(7),2)
      if(!random(8)){
        patch('#996440',x,y+2,5,3)
        patch('#d6a971',x,y,5,3)
      }
      if(!random(8)){
        const v=y+(random(2)?1:-1)*(r*.7+6)
        rect('#f4eed5',x-3,v,7,3)
        rect('#f4eed5',x-1,v-2,3,7)
        rect('#ffca52',x-1,v,3,3)
      }
    }
  }
  trail([[889,224,10],[880,246,13],[838,275,13],[764,280,14],[714,300,10]])
  trail([[246,238,8],[267,260,13],[320,284,13],[370,292,13],[456,274,15],
    [519,273,16],[604,290,16],[656,287,15],[707,293,14],[733,311,11],[736,337,8],[727,367,4]])
  // A two-tone compass rose marks north, over the ranch's riverbank.
  patch('#2b2430',1134,62,41,41)
  patch('#e7a754',1134,62,38,38)
  patch('#1d3943',1134,62,34,34)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,l=i===0?48:i%2?19:30
    const point=(angle,r)=>[1134+Math.round(Math.sin(angle)*r),62-Math.round(Math.cos(angle)*r)]
    for(const side of [-1,1]){
      polygon([[1134,62],point(a+side*.7,10),point(a,l)])
      c.fillStyle=i===0?(side<0?'#ff9881':'#ef523f'):(side<0?'#fff1bb':'#d89243')
      c.fill()
    }
  }
  diamond('#ffdb65',1134,62,6,6)
  if(plaza){
    // Keep the bridge's posts and undercut shadow. Clip away its old banks.
    const outline=[[1444,470],[1479,445],[1482,427],[1498,420],[1510,425],[1510,431],[1615,451],[1624,447],[1640,453],[1640,486],[1628,484],[1604,510],[1604,538],[1584,547],[1573,543],[1571,528],[1471,502],[1462,512],[1444,507]]
    c.save()
    polygon(outline.map(([x,y])=>[467+(x-1444)*.82,232+(y-420)*.82]))
    c.clip()
    c.drawImage(plaza,1444,420,198,128,467,232,198*.82,128*.82)
    c.restore()
    return
  }
  rect('#3c2825',489,259,116,51)
  for(let i=0;i<12;i++){
    const x=491+i*9
    rect(i%2?'#b76936':'#c57b40',x,261,8,41)
    rect('#e19b54',x,261,3,40)
  }
  for(const y of [250,295]){
    rect('#492527',478,y,136,10)
    rect('#b56331',479,y+1,134,4)
    rect('#ffbb67',479,y+1,134,2)
    for(const x of [477,544,605]){
      rect('#4a2827',x,y-6,13,22)
      rect('#8f4829',x+2,y-4,7,18)
      rect('#f9b765',x+2,y-4,9,5)
    }
  }
}
