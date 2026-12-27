import {createFarmPreviews,farmPicture} from './farm-preview.mjs?v=47bf2dd65bcb9dc3'
import {foliage} from './world/foliage.mjs?v=47bf2dd65bcb9dc3'

// One north-up coordinate system for the illustration, routes and hit testing.
// A landmark names a place, never an NFT to equip or a contractual action.
const W=1536,H=1024
export const world=new URL('./woodlands-17fc43f72.webp',import.meta.url).href
const houses=['cabin','hall','tree']
// Farm IDs follow the inventory, not the order of the trails on the map.
const regions=['plains','coast','highlands']
const ranches=['windmill','palm','snowpine']
// Each pair runs from the square and the farm gate toward the canopy.
// Fade the last few paces at both ends. Never draw a line over the treetops.
const routes={
  plains:[
    ['M576 670 C578 700 518 713 544 747 Q575 773 510 800',548,765,514,797],
    ['M409 834 Q469 816 442 790',446,815,442,790]
  ],
  highlands:[
    ['M600 460 Q639 454 631 425 Q628 410 660 389',637,408,661,389],
    ['M778 196 Q734 218 784 244',758,218,784,244]
  ],
  coast:[
    ['M642 528 Q709 517 796 545 Q856 521 920 546 Q1036 579 1092 507',1054,538,1093,507],
    ['M1308 503 Q1247 515 1256 546',1267,515,1256,546]
  ]
}
const destinations=[
  ['plains','Emerald Plains',261,817,'South · Through the forest to the plains',
    [103,844,117,814,145,786,153,780,154,764,167,764,172,750,181,751,183,766,214,754,244,787,272,788,303,767,327,782,337,794,399,816,416,835,412,859,378,878,321,887,268,887,214,877,175,863,128,856]],
  ['highlands','Frostpeak Highlands',844,153,'Northeast · Up the mountain pass',
    [709,179,718,150,740,133,740,108,758,108,761,118,801,114,825,146,845,132,827,119,852,110,838,92,852,78,874,99,897,79,912,93,891,112,910,131,900,145,966,164,969,195,938,216,866,222,813,214,761,204,723,193]],
  ['coast','Sunshore Coast',1345,441,'East · Across the bridge, past the fishmonger',
    [1220,459,1224,433,1219,413,1257,395,1256,384,1274,384,1276,395,1308,381,1337,410,1375,403,1438,425,1458,449,1450,481,1409,499,1354,508,1304,502,1244,481]],
  // Published River Market, including the two south shops, the
  // outdoor tool counter and both awnings. The storehouse is scenery.
  ['tavern','Tavern',414,409,'The Blue Lantern',
    [336,435,340,363,391,327,445,325,467,337,469,355,492,372,487,410,497,437,496,454,439,483,383,462]],
  ['market','Market',584,525,'The wishing pool and town square',
    [528,525,536,508,568,497,561,479,581,475,588,479,607,472,607,483,596,496,622,504,639,518,637,541,618,555,590,563,549,557,529,542]],
  ['trade','Player market',633,582,'Browse player listings',
    [600,600,602,569,640,550,660,558,655,591,637,611,619,611]],
  ['camp','Camp',739,626,'Choose a companion',
    [690,643,701,618,723,617,735,598,769,589,782,608,779,638,749,653,716,658]],
  ['forge','Workshop',717,410,'By the forge entrance',
    [652,454,656,398,673,388,677,374,704,341,747,355,785,379,781,410,758,438,775,453,741,477,702,473,674,471],'forge'],
  ['stalls','Produce stall',640,634,'Visit the produce stand',
    [613,645,616,618,625,607,671,623,664,645,651,665,627,657],'stalls'],
  ['bridge','Stone bridge',858,543,'Cross to the east bank',
    [799,558,805,517,815,515,825,520,857,515,895,519,902,512,912,517,918,560,908,575,890,559,857,552,829,565,812,574],'bridge'],
  ['fishery','Fishmonger',979,477,'East bank · Outside the shop',
    [911,502,905,472,940,450,938,441,970,408,1023,429,1049,451,1037,470,1052,484,1046,515,992,541,959,533],'fishery'],
  ['tailor','Clothing Shop',372,553,'At the tailor’s door',
    [304,586,317,536,314,530,346,496,389,507,431,527,427,549,438,561,430,580,392,607,356,614],'tailor'],
  ['furnisher','Furniture Shop',495,578,'At the furniture shop entrance',
    [439,605,445,569,440,550,466,519,527,535,559,555,548,570,563,599,544,615,511,640,475,625],'furnisher'],
  ['smithyard','Tool Merchant',734,496,'At the workshop counter',
    [706,507,710,484,743,467,760,477,765,499,740,519,716,516],'counter']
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

// A farm key is an ERC-721 token ID. Only count-based legacy previews
// lack exact token lists. Never infer wallet ownership from scene art.
const stride=2**32
const ordinal=key=>Math.floor(key/stride)+1
const asList=value=>Array.isArray(value)?value:[]
const idOf=value=>Number.isSafeInteger(value)&&value>=0&&value<stride
const base=regions.map(id=>destinations.find(p=>p.id===id))
const layersFor=(region,house)=>region===undefined?[]:[
  'estate/'+houses[house]+'-'+regions[region]+'.webp','estate/ranch-'+ranches[region]+'.webp'
]

// One copy of a house belongs to one farm at a time, across the whole wallet.
function housePlan(roster,rows=[]){
  if(!roster||!('houses' in roster||'bindings' in roster))return
  const stock=new Map(),assigned=new Map()
  for(const asset of asList(roster.houses)){
    const id=asset?.id
    if(!Number.isSafeInteger(id)||id<0||!Number.isSafeInteger(asset.quantity)||asset.quantity<1)continue
    const design=asset.design??id%stride
    const row=rows.find(r=>r.collection==='Houses'&&Number(r.id)===design)
    const name=row?.name||asset.name||['Wooden Cottage','Country Manor','Mystic Treehouse'][design]||'House'
    stock.set(id,{id,design,image:row?.image,name:name+(asset.design==null?'':' #'+id),free:asset.quantity})
  }
  for(const {key,house} of asList(roster.bindings)){
    const entry=stock.get(house)
    if(!entry?.free||assigned.has(key)||!asList(roster.equipped).includes(key))continue
    assigned.set(key,entry)
    entry.free--
  }
  return {assigned,stock:[...stock.values()]}
}

export function rosterFarms(roster,rows=[],homes=housePlan(roster,rows)){
  const types=new Map(regions.map((_,id)=>[id,{id,region:id}]))
  for(const type of asList(roster.types)){
    if(idOf(type?.id))types.set(type.id,type)
  }
  const balances=new Map(),wallet=new Map()
  for(const asset of asList(roster.owned)){
    if(!idOf(asset?.id)||!Number.isSafeInteger(asset.quantity)||asset.quantity<1)continue
    if(Array.isArray(asset.tokens)){
      const tokens=[...new Set(asset.tokens)].filter(t=>Number.isSafeInteger(t)&&t>=0&&t%stride===asset.id)
      wallet.set(asset.id,tokens)
      balances.set(asset.id,tokens.length)
    }else balances.set(asset.id,asset.quantity)
    if(!types.has(asset.id))types.set(asset.id,{id:asset.id})
  }
  const keys=[...new Set(asList(roster.equipped))].filter(k=>Number.isSafeInteger(k)&&k>=0)
  return Array.from(types,([id,type])=>{
    const quantity=balances.get(id)||0
    const tokens=wallet.get(id)
    const equipped=keys.filter(k=>tokens?tokens.includes(k):k%stride===id&&ordinal(k)<=quantity).sort((a,b)=>a-b)
    const ready=homes?equipped.filter(key=>homes.assigned.has(key)):equipped
    const row=rows.find(r=>r.collection==='Farms'&&String(r.id)===String(id))
    const label=row?.name||type.name||base[id]?.label||'Farm #'+id
    const access=ready.length?'equipped':equipped.length?'unbound':quantity?'held':'locked'
    return {id,label,quantity,...(tokens?{tokens}:{}),equipped,ready,access,image:row?.image,region:slot(id)??slot(type.region),x:type.x,y:type.y}
  })
}

// Future estates can pin a registered site on the same north-up map. Reserve
// the painted landmarks and fall back to a clear spot for unplaced sites.
const clearings=[
  [1080,244],[574,261],[1050,847],[290,140],[138,495],[729,885],[1280,697],
  [263,322],[115,190],[905,875],[459,156],[1125,380],[1184,903],[561,903]
]
export function farmPoint(id){
  const p=base[id]
  return p?[p.x,p.y]:[...clearings[(id-base.length)%clearings.length]]
}

function estatePin(farm,places){
  const inside=([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=70&&x<=W-70&&y>=90&&y<=H-90
  const point=[[farm.x,farm.y],farmPoint(farm.id),...clearings].find(([x,y])=>
    inside([x,y])&&!atlasHit(x,y,80,places))
  if(!point)return
  const [x,y]=point
  return {id:'farm-'+farm.id,extra:true,x,y,top:y-45,hint:'Farm #'+farm.id,
    edge:[x-55,y-25,x-32,y-45,x+32,y-45,x+55,y-25,x+55,y+25,x+32,y+45,x-32,y+45,x-55,y+25]}
}

export function atlasPlan({state,sceneKind,rows=[]}){
  const draws=state?.journey?.draws
  const roster=state?.farmRoster
  const homes=housePlan(roster,rows)
  const farms=roster&&rosterFarms(roster,rows,homes)
  const selected=farms?.find(f=>f.ready.includes(roster.active))
  const region=farms?selected?.region:slot(draws?.[2]?.equipped)
  const house=homes?slot(homes.assigned.get(roster.active)?.design)??0:slot(draws?.[1]?.equipped)??0
  const atHome=['room','farm','ranch'].includes(sceneKind)
  const here=sceneKind==='workshop'?'forge':sceneKind
  function estate(p,farm){
    const {id,access,label,region,ready:equipped}=farm
    const key=equipped?.includes(roster?.active)?roster.active:equipped?.[0]
    const home=homes?.assigned.get(key)
    const hint=access==='locked'?'Locked · '+p.hint:
      access==='unbound'?'Assign a house in Wardrobe':access==='held'?'Owned · Equip in Wardrobe':
        home?home.name+' · Farm or Ranch':'Choose Farm or Ranch'
    const current=atHome&&(roster?farm===selected:access==='equipped')
    return {...p,label,region,access,hint,current,farmId:id,equipped,layers:layersFor(region,slot(home?.design)??house)}
  }
  const places=destinations.map(p=>{
    const id=regions.indexOf(p.id)
    if(id<0)return {...p,current:p.id===here}
    if(farms)return estate(p,farms[id])
    const label=rows.find(r=>r.collection==='Farms'&&String(r.id)===String(id))?.name||p.label
    return estate(p,{id,label,region:id,access:accessFor(state,id)})
  })
  const unplaced=[]
  for(const farm of farms?.slice(regions.length)||[]){
    const p=estatePin(farm,places)
    if(p)places.push(estate(p,farm))
    else unplaced.push(estate({id:'farm-'+farm.id,hint:'Farm #'+farm.id},farm))
  }
  return {layers:layersFor(region,house),places,unplaced}
}

// Test the actual silhouette. A small halo is allowed on touch screens,
// but open water, trees and the roads between buildings are not destinations.
export function atlasHit(x,y,pad=8,places=destinations){
  if(!(x>=0&&x<W&&y>=0&&y<H))return
  let nearest,best=pad*pad
  for(const {id,edge} of places){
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

// Houses and repairs belong to individual farm tokens. A second farm of the
// same type must never borrow the active farm's bridge or plantings.
function farmFrames(ctx,homes){
  const {state,c}=ctx,previews=createFarmPreviews(ctx.art),repairs=new Map()
  const season=Number(state?.live?.calendar?.season??state?.calendar?.season??1)
  async function farm({farm,key,season:when=season}){
    const house=slot(homes?.assigned.get(key)?.design)??slot(state?.journey?.draws?.[1]?.equipped)??0
    const selected=key==null||key===state?.farmRoster?.active
    const options={farm,key,house,season:when}
    if(ctx.farmStatus&&key!=null)return previews.farm({...options,...ctx.farmStatus(key)})
    if(selected){
      options.plots=state?.journey?.garden?.plots
      options.repaired=state?.ranch?.camp?.repaired
    }
    if(options.repaired==null&&key!=null&&c?.Habitat?.repairedFarm){
      try{
        if(!repairs.has(key))repairs.set(key,c.Habitat.repairedFarm(BigInt(key),{blockTag:state.blockTag}))
        options.repaired=await repairs.get(key)
      }catch{return null}
    }
    return previews.farm(options)
  }
  return {farm,estateArt:previews.estateArt}
}

const closed=p=>p.access==='locked'||p.access==='unbound'
function light(c,img,p,places){
  c.drawImage(img,0,0,W,H)
  c.save()
  const outline=({edge})=>{
    c.beginPath()
    for(let i=0;i<edge.length;i+=2)c.lineTo(edge[i],edge[i+1])
    c.closePath()
  }
  for(const place of places){
    if(!closed(place))continue
    outline(place)
    c.fillStyle='rgba(14,30,53,.28)'
    c.fill()
  }
  if(p){
    c.fillStyle='rgba(4,18,38,.25)'
    c.fillRect(0,0,W,H)
    c.lineJoin=c.lineCap='round'
    const locked=closed(p)
    if(routes[p.id]){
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
  const {places,unplaced}=atlasPlan(ctx)
  const homes=housePlan(ctx.state?.farmRoster,ctx.rows)
  const here=places.find(p=>p.current)||unplaced.find(p=>p.current)
  const map=add(host,'nav','atlas')
  map.setAttribute('aria-label','World map')
  const canvas=add(map,'canvas','atlas-landscape')
  canvas.setAttribute('aria-hidden','true')
  canvas.width=W;canvas.height=H
  const c=canvas.getContext?.('2d')
  // Keep every type reachable if a later collection outgrows the illustration.
  if(unplaced.length){
    const rest=add(host,'select','atlas-rest')
    rest.setAttribute('aria-label','More farms')
    add(rest,'option','','More farms…')
    for(const p of unplaced){
      const option=add(rest,'option','',p.label+' · '+(p.access==='unbound'?'needs a house':p.access))
      option.disabled=p.access==='locked'
    }
    rest.onchange=()=>{
      const p=unplaced[rest.selectedIndex-1]
      rest.selectedIndex=0
      if(p&&p.access!=='locked')select(p,{detail:0})
    }
  }
  const footer=add(host,'div','atlas-legend')
  const thumb=add(footer,'canvas','atlas-preview')
  thumb.width=240;thumb.height=160
  thumb.setAttribute('aria-hidden','true')
  const caption=add(footer,'div','atlas-caption')
  caption.setAttribute('aria-live','polite')
  const name=add(caption,'strong','atlas-here')
  const note=add(caption,'span','atlas-note')
  const copy=add(footer,'select','atlas-copy')
  copy.setAttribute('aria-label','Equipped copy')
  const action=add(footer,'button','atlas-action')
  const ranch=add(footer,'button','atlas-action secondary','Ranch')
  action.type=ranch.type='button'
  let original,img,active,armed
  let season=Number(ctx.state?.live?.calendar?.season??ctx.state?.calendar?.season??1)
  const previews=farmFrames(ctx,homes),seals=[]
  let request=0
  const target=p=>p.equipped?.length>1&&p===armed?Number(copy.value):
    p.equipped?.includes(ctx.state.farmRoster?.active)?ctx.state.farmRoster.active:p.equipped?.[0]
  function preview(p,kind=ctx.sceneKind==='ranch'&&p.current?'ranch':'farm'){
    const at=++request
    const g=thumb.getContext?.('2d')
    if(!g||!img||!p.edge)return
    const xs=p.edge.filter((_,i)=>!(i%2))
    const w=Math.max(230,Math.max(...xs)-Math.min(...xs)+60),h=w*2/3
    g.drawImage(img,p.x-w/2,p.y-h/2,w,h,0,0,thumb.width,thumb.height)
    if(p.access!=='equipped')return
    if(!p.layers.length)return
    thumb.dataset.kind=kind
    const frame=kind==='ranch'?previews.estateArt(p.layers[1]).then(a=>a&&p.region===0?foliage(a,'ranch0',season):a):
      previews.farm({farm:p.region,key:target(p),season})
    frame.then(a=>{
      if(!a||!thumb.isConnected||at!==request||(active||here)!==p)return
      g.drawImage(a,0,0,thumb.width,thumb.height)
    })
  }
  function visit(p,kind){
    if(p.access){
      // Re-read inventory at activation, including the two footer shortcuts.
      const roster=ctx.state.farmRoster
      const current=roster&&rosterFarms(roster).find(f=>f.id===p.farmId)
      const access=roster?current?.access:accessFor(ctx.state,p.region)
      if(access!==p.access||access==='locked')return
      if(access==='held'||access==='unbound')return ctx.open('wardrobe',{wardrobeTab:'farms',farmId:p.farmId})
      if(kind!=='farm'&&kind!=='ranch')return
      if(roster){
        const key=target(p)
        if(current.ready.includes(key))ctx.visitFarm?.(key,kind)
      }else if(!p.equipped)ctx.travel(kind)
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
    if(c&&img)light(c,img,p?.edge?p:null,places)
    for(const [i,pin] of pins.entries()){
      pin.dataset.show=p===places[i]?'yes':'no'
    }
  }
  function show(p,choose=false){
    const previous=armed
    active=p
    armed=choose?p:undefined
    highlight(p)
    copy.hidden=!(armed?.equipped?.length>1)
    if(!copy.hidden&&previous!==armed){
      copy.replaceChildren()
      for(const key of armed.equipped){
        const option=add(copy,'option','','#'+key)
        option.value=String(key)
        option.selected=key===ctx.state.farmRoster.active
      }
      copy.value=String(armed.equipped.includes(ctx.state.farmRoster.active)?ctx.state.farmRoster.active:armed.equipped[0])
    }
    const info=p||here
    thumb.hidden=!info?.edge||!img
    if(info)preview(info)
    const location=here?.access?({room:'Home',ranch:'Ranch',farm:'Farm'})[ctx.sceneKind]:here?.label
    name.textContent=p?p.label:here?'Here · '+location:'BlockShire'
    note.textContent=p?p.hint:here?.access?here.label+(here.equipped?.length>1?' #'+ordinal(target(here)):''):'Select a landmark'
    const estate=armed?.access==='equipped'
    action.hidden=!armed||armed.access==='locked'
    ranch.hidden=!estate
    footer.dataset.estate=estate?'yes':'no'
    if(armed)action.textContent=estate?'Farm':p.access==='unbound'?'Assign house ›':p.access==='held'?'Equip farm ›':p.id==='trade'||p.id==='camp'?'Open ›':'Go ›'
  }
  copy.onchange=()=>{
    if(!armed)return
    preview(armed)
    const home=homes?.assigned.get(target(armed))
    if(home)note.textContent=home.name+' · Farm or Ranch'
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
    if(p.access==='equipped'||p.access==='unbound'){
      show(p,true)
      if(e?.detail===0)(copy.hidden?action:copy).focus()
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
    if(p.extra){
      pin.dataset.extra='yes'
      if(p.y<275)pin.dataset.north='yes'
      if(p.x<330)pin.dataset.side='left'
      if(p.x>W-330)pin.dataset.side='right'
      const seal=add(pin,'canvas','atlas-seal')
      seal.setAttribute('aria-hidden','true')
      if(p.layers.length&&c&&typeof Image!=='undefined'){
        seal.width=240;seal.height=160;seal.style.objectFit='contain'
        const paint=()=>{
          const when=season
          previews.farm({farm:p.region,key:target(p),season}).then(a=>{
            if(a&&seal.isConnected&&when===season)seal.getContext('2d').drawImage(a,0,0,seal.width,seal.height)
          })
        }
        seals.push(paint)
        paint()
      }
    }
    if(p.current)pin.setAttribute('aria-current','location')
    if(closed(p)){
      if(p.access==='locked')pin.setAttribute('aria-disabled','true')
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
      touch?Math.min(48,10*W/box.width):8,places)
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
  // A wallet clock can cross a season with the map open. Keep the user's
  // selected copy, hovered route and Farm / Ranch shortcut intact.
  ctx.onClock?.(frame=>{
    const next=Number(frame.calendar.season)
    if(next===season||!canvas.isConnected)return
    season=next
    for(const paint of seals)paint()
    if(!original)return
    img=foliage(original,'atlas',season)
    highlight(highlighted)
    if(active||here)preview(active||here,thumb.dataset.kind)
  })
  return load(world).then(a=>{
    if(canvas.isConnected===false)return
    original=a
    img=foliage(a,'atlas',season)
    map.dataset.state=a?'ready':'offline'
    show(active,!!armed)
  })
}

// Both clients manage farms and their houses in Wardrobe. Travel alone
// never invokes a wallet transaction.
export function renderFarmBag(host,ctx){
  const roster=ctx.state?.farmRoster
  if(!roster)return
  const homes=housePlan(roster,ctx.rows)
  const previews=farmFrames(ctx,homes)
  const farms=rosterFarms(roster,ctx.rows,homes).filter(f=>f.quantity)
  const total=asList(roster.equipped).length,limit=roster.limit??3,perType=roster.perType??1
  const section=add(host,'section','farm-bag')
  if(farms.length){
    const title=add(section,'div','bar')
    add(title,'h3','','Farms · '+total+' / '+limit+' equipped')
    add(title,'small','muted',perType+' per type')
    if(homes&&!homes.assigned.size)add(section,'small','muted','Equip a farm and assign a house to enter.')
  }else add(section,'p','muted','No farms owned.')
  function control(host,label,act,style='secondary',reason){
    const button=add(host,'button',style,label)
    button.type='button'
    button.disabled=!!reason
    if(reason)button.title=reason
    button.onclick=()=>{if(!button.disabled&&host.isConnected!==false)act()}
  }
  function pair(group,farm,label,act,key,replace=false){
    const current=homes.assigned.get(key)
    const choices=homes.stock.filter(h=>h===current?replace:h.free>0)
    const changing=current&&!replace
    const detach=changing&&ctx.detachHouse&&(!ctx.practice||ctx.allowLastRemoval||homes.assigned.size>1)
    const panel=changing&&(choices.length||detach)?add(group,'details','farm-change'):group
    if(panel!==group)add(panel,'summary','','Manage house')
    if(detach){
      const last=homes.assigned.size===1&&ctx.state.playing
      control(panel,last?'Unassign and leave world':'Unassign house',()=>ctx.detachHouse(key),'text',ctx.lockedReason?.(key,'house'))
    }
    if(!choices.length){
      if(!current)add(group,'small','warn','No house available. Get a house or free one from another farm.')
      return
    }
    const picker=add(panel,'div','farm-picker')
    let select
    if(choices.length===1)add(picker,'span','',choices[0].name)
    else{
      select=add(picker,'select','')
      select.setAttribute('aria-label','House for '+farm.label)
      for(const home of choices){
        const option=add(select,'option','',home.name)
        option.value=String(home.id)
      }
      select.value=String(replace&&current?current.id:choices[0].id)
    }
    control(picker,label,()=>{
      const id=select?Number(select.value):choices[0].id
      if(choices.some(h=>h.id===id))act(id)
    },changing?'secondary':'')
  }
  for(const farm of farms){
    const {id,label,quantity,equipped}=farm
    const group=add(section,'div','farm-entry')
    if(id===ctx.detail?.farmId)group.dataset.target='yes'
    const heading=add(group,'div','farm-name')
    if(farm.image){
      const img=add(heading,'img','')
      img.alt=''
      const key=farm.ready.includes(roster.active)?roster.active:farm.ready[0]
      if(key!=null&&farm.region!=null)farmPicture(previews,{farm:farm.region,key})(img)
      else img.src=farm.image
    }
    const info=add(heading,'div','')
    add(info,'strong','',label)
    add(info,'small','muted',quantity+' owned · '+equipped.length+' equipped')
    for(const key of equipped){
      const slot=add(group,'div','farm-slot')
      const active=key===roster.active
      const copy=farm.tokens?'#'+key+' · ':quantity>1?'#'+ordinal(key)+' · ':''
      const home=homes?.assigned.get(key)
      const ready=!homes||!!home
      const status=add(slot,'span',active?'gold':'muted',copy+(ready?(active?'Selected':'Equipped'):'Needs a house'))
      if(home)add(status,'small','',home.name)
      if(ready&&ctx.visitFarm&&ctx.state.playing!==false){
        control(slot,'Farm',()=>ctx.visitFarm(key,'farm'))
        control(slot,'Ranch',()=>ctx.visitFarm(key,'ranch'))
      }
      if((total>1||ctx.allowLastRemoval||ctx.state.playing===false)&&ctx.removeFarm){
        const reason=ctx.lockedReason?.(key)||(ctx.practice&&!ctx.allowLastRemoval&&home&&homes.assigned.size===1?
          'Keep one farm with a house to stay in the world.':'')
        control(slot,'Remove',()=>ctx.removeFarm(key),'text',reason)
        if(reason)add(group,'small','warn',reason)
      }
      if(homes&&ctx.houseFarm)pair(group,farm,home?'Change house':'Assign house',house=>ctx.houseFarm(key,house),key)
    }
    if(quantity<=equipped.length||!ctx.equipFarm)continue
    if(farm.tokens&&homes){
      for(const token of farm.tokens.filter(t=>!equipped.includes(t))){
        const spare=add(group,'div','farm-entry')
        add(spare,'strong','','Farm #'+token)
        const space=total<limit&&equipped.length<perType
        const free=homes.stock.some(h=>h.free>0)
        if(space){
          control(spare,'Equip farm',()=>ctx.equipFarm(token),'')
          if(free)pair(spare,farm,'Equip with house',house=>ctx.equipFarm(token,house))
        }else add(spare,'small','muted',equipped.length>=perType?'Type limit reached':'All farm slots in use')
        if(!space||!free){
          const options=ctx.replaceFarm&&total<=limit?roster.equipped.filter(key=>
            equipped.length-(equipped.includes(key)?1:0)<perType&&
            (free||homes.assigned.has(key))&&!ctx.lockedReason?.(key)):[]
          if(options.length){
            const swaps=add(spare,'details','farm-change')
            add(swaps,'summary','','Replace an equipped farm')
            for(const key of options){
              const name=farms.find(f=>f.equipped.includes(key))?.label||'Farm'
              add(swaps,'small','muted','Remove '+name+' #'+key)
              pair(swaps,farm,'Replace farm',house=>ctx.replaceFarm(token,house,key),key,true)
            }
          }else if(total>limit||equipped.length>perType)add(spare,'small','muted','Remove a farm to meet the new limits before replacing it.')
          else if(!free)add(spare,'small','muted','Assign a house to enter.')
        }
      }
      continue
    }
    const replace=total===1&&!equipped.length&&ctx.replaceFarm
    const reason=equipped.length>=perType?'Type limit reached':
      total>=limit?(replace?ctx.lockedReason?.(roster.active):'Remove a farm to free a slot'):''
    if(reason)add(group,'small','muted',reason)
    else if(!homes){
      if(replace&&total>=limit)control(group,'Replace selected farm',()=>ctx.replaceFarm(id),'')
      else control(group,equipped.length?'Equip another':'Equip',()=>ctx.equipFarm(id),'')
    }else{
      const free=homes.stock.some(h=>h.free>0)
      if(total<limit)control(group,equipped.length?'Equip another':'Equip farm',()=>ctx.equipFarm(id),'')
      if(total<limit&&free)pair(group,farm,'Equip with house',house=>ctx.equipFarm(id,house))
      else if(replace&&homes.assigned.has(roster.active)&&!ctx.lockedReason?.(roster.active)){
        add(group,'small','muted','Replacing a farm moves its house here.')
        pair(group,farm,'Replace selected farm',house=>ctx.replaceFarm(id,house),roster.active,true)
      }else if(!free)add(group,'small','muted','A free house is required to enter.')
    }
  }
  // Assigned houses are already shown on their farms. The remaining
  // copies stay visible here even if the player has no farms yet.
  const free=homes?.stock.filter(h=>h.free>0)
  if(!free?.length)return
  const list=add(section,'details','')
  list.open=!farms.length
  add(list,'summary','gold','Available houses · '+free.reduce((sum,h)=>sum+h.free,0))
  const grid=add(list,'div','album')
  for(const home of free){
    const tile=add(grid,'div','tile')
    if(home.image){
      const img=add(tile,'img','')
      img.alt=''
      img.src=home.image
    }
    add(tile,'strong','',home.name)
    if(home.free>1)add(tile,'small','muted','×'+home.free)
  }
}
