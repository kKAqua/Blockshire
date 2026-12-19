import {level,landing,doorstep} from './architecture.mjs'
import {roomFor} from './rooms.mjs'
import {plots} from './field.mjs'
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const names=['Emerald Plains','Sunshore Coast','Frostpeak Highlands']
export const houses=['Wooden Cottage','Country Manor','Mystic Treehouse']
export const actors=['Aster','Elowen','Kael','Luna','Orion','Nyx','Flint','Marina','Fenrir','Flora','Zero','Yuki','Void']
export const kinds=['wheat','carrot','potato','tomato','corn','pumpkin','strawberry','sugarcane','banana','pineapple','coconut','coffee','blueberry','cranberry','iceflower','clover']
export const terrains=['plains','coast','highlands']
export const fields=plots(461,258)
export const door=doorstep
export const spawn={x:337,y:221}
export const startFor=house=>house===1?{x:359,y:225}:house===2?{x:340,y:228}:spawn
// Artwork is authored on a 2:1 texture grid. All anchors below are in
// 768 x 512 walkable world coordinates, not on the square NFT portraits.
// The climate paintings share the same foundation, doors and stair treads.
const cottage=[
  {x:127,y:78,w:178,h:172,chimney:[211,85],glows:[[278,193],[166,183],[215,204]]},
  {x:112,y:72,w:203,h:189,chimney:[212,78],glows:[[281,188],[157,190],[214,212]]},
  {x:123,y:58,w:192,h:184,chimney:[212,66],glows:[[279,183],[166,170],[216,195]]}
]
const timberManor={
  x:53,y:10,w:280,h:243,chimney:[179,16],
  // This open-sided storage bay is scenery, separate from the door hit area.
  awning:[[311,140],[323,126],[353,147],[352,188],[339,198],[307,202]],
  ivy:[[225,172,5,8,-4],[237,179,3,5,4],[272,160,4,6,3]],
  glows:[[277,192],[115,129],[240,119],[150,183],[202,203]]
}
const manor=[timberManor,timberManor,timberManor]
const tree={
  x:8,y:0,w:332,h:268,
  glows:[[281,112,true],[251,131,true],[180,184],[147,185],[214,164],[264,160],[141,94],[180,87],[116,84],[270,21]],
  base:[[0,0],[345,0],[309,67],[265,82],[254,122],[331,178],[337,195],[280,218],
    [250,217],[226,229],[191,228],[154,234],[168,247],[150,266],[119,269],[44,245]],
  // From the first log up to the bend, then across the balcony to its door.
  flight:[[134,267],[132,254],[125,238],[117,223],[106,212],[93,201],[81,189],[68,178],
    [60,165],[59,153],[65,141],[76,131],[99,130],[117,131],[139,122],[162,113]].map(([x,y])=>({x,y})),
  garden:[[24,16,17,10,5],[71,20,12,9,-8],[98,39,9,6,3],[189,14,15,7,4],[223,34,14,8,-6],
    [285,40,13,7,4],[272,82,9,7,-5],[117,107,9,4,-5],[22,184,14,6,-5],[165,213,11,6,4]]
}
const coast=[[54,35,16,9,8],[32,53,18,9,-12],[18,112,17,12,6],[26,191,20,10,12],[29,224,14,11,15]]
const forest=[[21,21,18,11,-6],[40,76,16,8,8],[22,118,18,9,-9],[22,184,19,13,9],[44,202,11,8,8]]
const homes=[cottage,manor,[tree,tree,tree]].map((list,id)=>list.map((h,r)=>{
  const {dx,dy,stone,scale}=landing(id,r)
  const x=h.x*scale+dx,y=h.y*scale+dy,w=h.w*scale,height=h.h*scale
  const right=x+w,bottom=y+height
  const base=h.base||(id===0?
    [[x,164+dy],[164+dx,130+dy],[272+dx,102+dy],[right,154+dy],[right,209+dy],[door.x,door.y],[196+dx,bottom+4],[x-3,bottom-15]]:
    [[53,124],[100,70],[249,14],[333,108],[316,196],[295,206],[247,231],[178,258],[134,240],[77,202]]
      .map(([u,v])=>[u*scale+dx,v*scale+dy]))
  const garden=h.garden||(id===0?
    [[73,137,16,9,5],[122,24,13,10,-7],[161,49,11,9,6],[72,215,11,8,-4],[110,190,9,8,6]]:
    [[75,49,9,6,4],[123,23,8,6,5],[164,245,5,4,-4],[95,217,8,4,4],[324,78,7,5,4]])
  const fit=pin=>pin&&[pin[0]*scale+dx,level(id,r,...pin)*scale+dy,...pin.slice(2)]
  const awning=h.awning?.map(fit)
  return {...h,x,y,w,h:height,base,awning,door,stone,chimney:fit(h.chimney),glows:h.glows.map(fit),
    garden:[...garden.map(fit),...(h.ivy||[]).map(fit),...(id===2?[]:r===1?coast:forest),[388,60,11,8,7]]}
}))
export const footprint=(house,region=0)=>homes[house]?.[region]
export const doorFor=({house,region})=>footprint(house,region)?.door
export function entrances({house,region}){
  const home=footprint(house,region)
  if(!home)return []
  const hits=[{kind:'door',at:home.door}]
  if(home.flight)hits.push({kind:'stairs',at:home.flight[0],to:1})
  return hits
}
export function pickHome(state,{x,y}){
  const home=footprint(state.house,state.region)
  if(!home||home.awning&&contains(home.awning,x,y))return
  const [entry,stairs]=entrances(state)
  if(stairs&&(home.flight.some(p=>Math.hypot(x-p.x,y-p.y)<18)||
      (x>=81&&x<217&&y>33&&y<135)))return stairs
  if(Math.abs(x-home.door.x)<24&&y<=home.door.y+15&&y>home.door.y-79)return entry
  if(x>home.x&&x<home.x+home.w&&y>=home.y&&contains(home.base,x,y))return entry
}
export const props=[
 ['mailbox',287,273,11,7],['well',spawn.x,108,22,10],['cart',147,340,25,10],
 ['scarecrow',556,222,6,4],['sign',363,348,9,6],['lantern',618,306,7,5],
 ['stump',360,165,11,6],['lantern',191,395,7,4]
]
export function furniture(region,house=0){
  if(house>=0)return props.map(p=>{
    if(p[0]==='well')return ['well',startFor(house).x,p[2],p[3],p[4]]
    if(p[0]==='mailbox')return house===2?['mailbox',302,290,11,7]:['mailbox',298,283,11,7]
    if(p[0]==='cart'&&house===2)return ['cart',143,342,25,10]
    if(p[0]!=='stump')return p
    const x=house===0?366:417
    return region===2?['snowman',x,157,14,6]:['stump',x,163,11,6]
  })
  return region===2?props.map(p=>p[0]==='stump'?['snowman',365,158,14,6]:p):props
}
// The opening between the two original riverside posts. All three climates
// share its location. The short walkable neck stops just beyond the sill.
export const riverGate={
  at:{x:584,y:123},approach:{x:574,y:146},landing:{x:566,y:161},
  neck:[[565,142],[574,123],[580,116],[594,122],[594,149],[580,153]]
}
const edge=[[72,210],[115,177],[155,160],[175,150],[255,105],[322,98],[375,91],[470,88],[575,137],[644,172],[650,214],[631,283],[629,305],[703,309],[703,324],[633,327],[600,348],[546,365],[441,424],[367,450],[374,508],[340,508],[319,450],[165,411],[148,380],[100,334],[90,293],[68,259]]
export function contains(poly,x,y){
  let inside=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [u,v]=poly[i],[r,b]=poly[j]
    if((v>y)!==(b>y)&&x<(r-u)*(y-v)/(b-v)+u)inside=!inside
  }
  return inside
}
export function walkable({indoor,region,house,room=0}){
  if(indoor){
    const {walk}=roomFor({house,room})
    return (x,y)=>contains(walk,x,y)
  }
  const obstacles=furniture(region,house),home=footprint(house,region)
  const gates=entrances({house,region})
  return (x,y)=>{
    if(!contains(edge,x,y)&&!(home&&contains(riverGate.neck,x,y)))return false
    if(home?.awning&&contains(home.awning,x,y))return false
    if(home&&contains(home.base,x,y)&&!gates.some(({at})=>Math.abs(x-at.x)<17&&y>=at.y-8))return false
    return !obstacles.some(([,u,v,w,h])=>((x-u)/w)**2+((y-v+2)/h)**2<=1)
  }
}
export function pickField({x,y}){
  return fields.findIndex(p=>Math.abs(x-p.x)/36+Math.abs(y-p.y)/17<=1.001)
}
// Clear line first. On blocked paths use a bounded grid search, prohibit
// corner cutting, then string-pull to remove unnecessary turns.
export function routePlanner(state,free=walkable(state)){
  const step=state.indoor?8:5
  const cols=Math.ceil((state.indoor?836:768)/step),rows=Math.ceil((state.indoor?470:512)/step),n=rows*cols
  const point=k=>({x:(k%cols)*step,y:Math.floor(k/cols)*step})
  const valid=Uint8Array.from({length:n},(_,i)=>{const p=point(i);return +free(p.x,p.y)})
  const queue=new Int32Array(n),from=new Int32Array(n)
  function clear(a,b){
    const m=Math.ceil(dist(a,b)/.25)
    for(let i=1;i<=m;i++)if(!free(a.x+(b.x-a.x)*i/m,a.y+(b.y-a.y)*i/m))return false
    return true
  }
  return (a,b)=>{
    if(free(b.x,b.y)&&clear(a,b))return [b]
    // Snap an unreachable click (trees, open sea) to the nearest valid cell
    // before searching, so we need not traverse the entire island.
    if(!free(b.x,b.y)){
      let best=Infinity,nearest
      for(let i=0;i<n;i++)if(valid[i]){
        const p=point(i),d=(p.x-b.x)**2+(p.y-b.y)**2
        if(d<best){nearest=p;best=d}
      }
      if(!nearest)return []
      b=nearest
      if(clear(a,b))return [b]
    }
    let origin=-1,score=Infinity
    for(let i=0;i<n;i++)if(valid[i]){
      const p=point(i),d=(a.x-p.x)**2+(a.y-p.y)**2
      if(d<score&&clear(a,p)){origin=i;score=d;if(!score)break}
    }
    if(origin<0)return []
    from.fill(-1);queue[0]=from[origin]=origin
    let best=origin,end=1;score=Infinity
    for(let i=0;i<end;i++){
      const k=queue[i],p=point(k),d=(b.x-p.x)**2+(b.y-p.y)**2
      if(d<score){score=d;best=k;if(d<=(step*.71)**2)break}
      for(let dx=-1;dx<=1;dx++)for(let dy=-cols;dy<=cols;dy+=cols){
        const j=k+dx+dy
        if(!valid[j]||from[j]!==-1||!valid[k+dx]||!valid[k+dy])continue
        if(!clear(p,point(j)))continue
        from[j]=k;queue[end++]=j
      }
    }
    let list=[point(best)]
    for(let k=best;k!==origin;){k=from[k];list.push(point(k))}
    if(free(b.x,b.y)&&clear(list[0],b))list.unshift(b)
    const route=[]
    for(let i=list.length-1;i>=0;){
      while(i>0&&clear(a,list[i-1]))i--
      a=list[i--];route.push(a)
    }
    return route
  }
}
// Reveal roughly four fifths of the painted area at the normal zoom. On a
// narrower or wider screen, the painting caps the view before it gets stretched.
function roomFrame(actor,aspect,house,zoom,prev,dt){
  const width=836,height=470
  const area=.8*width*height
  const w=Math.round(Math.min(width,height*aspect,Math.sqrt(area*aspect)/zoom))
  const h=Math.min(height,Math.round(w/aspect))
  // Match the same character's *screen* height, including after a resize.
  // Use the live exterior framing so a change to a house cannot desync it.
  const farm=frameFor(actor,aspect,false,house,zoom,null,0)
  const actorScale=h/farm.h

  // The accessible floor stops well short of the walls. Pan over the spare
  // margin as the walker crosses that floor, and centre on narrow screens.
  function travel(value,world,span,lo,hi,prior){
    const margin=world-span
    const target=margin*clamp((value-lo)/(world-lo-hi),0,1)
    if(prior==null||prev.w!==w||prev.h!==h)return target
    return prior+(target-prior)*(1-Math.exp(-dt*8))
  }
  const side=Math.min(218,w*.5)
  const x=travel(actor.x,width,w,side,side,prev?.x)
  const y=travel(actor.y,height,h,Math.min(224,h*.66),Math.min(80,h*.34),prev?.y)
  return {x,y,w,h,actorScale}
}

// Move in screen space, then clamp the camera at the edge of the painting.
// The low-pass response uses elapsed time so high refresh displays match mobile.
export function frameFor(actor,aspect,indoor,house,zoom,prev,dt){
  if(indoor)return roomFrame(actor,aspect,house,zoom,prev,dt)
  const maxW=768,maxH=512
  const w=Math.round(Math.min(710,Math.max(363,Math.min(454,515-110*aspect))*aspect/zoom,512*aspect,Math.max(530,333*aspect)/zoom))
  const h=Math.min(512,Math.round(w/aspect))
  const follow=(p,to,bound)=>bound<0?bound/2:clamp(p==null?to:p+(to-p)*(1-Math.exp(-dt*9.5)),0,bound)
  // Give both wings of a wide house room at the initial farm entrance.
  // Release this framing as the player heads towards crops or the shore.
  const near=house>0 ? clamp((w-310)/195,0,1)*
    clamp((554-actor.x)/145,0,1)*clamp((367-actor.y)/129,0,1) : 0
  const framing=.512+near*(house===2 ? .20 : .125)
  const x=follow(prev?.x,actor.x-w*framing,maxW-w)
  const offset=house===2 ? .687 : house===1 ? .68 : aspect<.91 ? .525 : .587
  const y=follow(prev?.y,actor.y-h*offset,maxH-h)
  return {x,y,w,h}
}
