import {plots} from './field.mjs'
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const names=['Emerald Plains','Sunshore Coast','Frostpeak Highlands']
export const houses=['Wooden Cottage','Country Manor','Mystic Treehouse']
export const actors=['Aster','Elowen','Kael','Luna','Orion','Nyx','Flint','Marina','Fenrir','Flora','Zero','Yuki','Void']
export const kinds=['wheat','carrot','potato','tomato','corn','pumpkin','strawberry','sugarcane','banana','pineapple','coconut','coffee','blueberry','cranberry','iceflower','clover']
export const terrains=['plains','coast','highlands']
export const fields=plots(461,258)
export const door={x:247,y:232}
export const spawn={x:337,y:221}
export const gate={x:362,y:610}
// Coordinates in the common 768 x 512 outdoor world. Door registration is
// independent of the sprite's canopy / roof height and camera size.
const home=[
  {sx:60,sy:119,sw:610,sh:587,dx:456,dy:630,scale:.324,flue:[337,151],lights:[[532,508],[198,475],[357,548]]},
  {sx:704,sy:0,sw:732,sh:724,dx:1172,dy:665,scale:.306,flue:[890,37],lights:[[1104,559],[1257,534],[1191,352],[1049,403],[898,556],[1269,225]]},
  {sx:1452,sy:0,sw:720,sh:724,dx:1840,dy:687,scale:.308,flue:[1873,86],lights:[[1788,614],[1914,600],[1800,287],[1934,234],[1594,392],[2058,357],[1955,463]]}
]
export function footprint(id){
  const h=home[id],x=247-Math.round((h.dx-h.sx)*h.scale),y=221-Math.round((h.dy-h.sy)*h.scale)
  const world=([u,v])=>[Math.round(x+(u-h.sx)*h.scale),Math.round(y+(v-h.sy)*h.scale)]
  return {...h,x,y,w:Math.round(h.sw*h.scale),h:Math.round(h.sh*h.scale),chimney:world(h.flue),glows:h.lights.map(world)}
}
export const props=[
 ['mailbox',287,273,11,7],['well',536,161,22,10],['cart',147,340,25,10],
 ['scarecrow',556,222,6,4],['sign',363,348,9,6],['lantern',618,306,7,5],
 ['stump',360,165,11,6],['lantern',191,395,7,4]
]
export function furniture(region){
  return region===2?props.map(p=>p[0]==='stump'?['snowman',365,158,14,6]:p):props
}
const edge=[[72,210],[115,177],[155,160],[175,150],[255,105],[322,98],[375,91],[470,88],[575,137],[644,172],[650,214],[631,283],[629,305],[703,309],[703,324],[633,327],[600,348],[546,365],[441,424],[367,450],[374,508],[340,508],[319,450],[165,411],[148,380],[100,334],[90,293],[68,259]]
const floors=[
 [[162,483],[246,435],[246,409],[310,381],[414,380],[554,468],[588,494],[408,603],[320,603]],
 [[122,479],[194,453],[250,453],[319,397],[383,359],[502,425],[507,455],[590,483],[400,601],[321,601]],
 [[169,484],[280,424],[333,386],[406,392],[566,467],[585,495],[402,604],[320,604]]
]
const bases=[
 [[126,184],[195,148],[302,155],[308,201],[217,244],[132,232]],
 [[105,165],[178,129],[293,145],[311,202],[190,239],[115,227]],
 [[155,199],[190,159],[274,154],[321,215],[291,229],[208,233],[155,224]]
]
export function contains(poly,x,y){
  let inside=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [u,v]=poly[i],[r,b]=poly[j]
    if((v>y)!==(b>y)&&x<(r-u)*(y-v)/(b-v)+u)inside=!inside
  }
  return inside
}
export function walkable({indoor,region,house}){
  if(indoor)return (x,y)=>contains(floors[house],x,y)||(x>=332&&x<390&&y>576&&y<=637)
  const obstacles=furniture(region)
  return (x,y)=>{
    if(!contains(edge,x,y))return false
    if(house>=0&&contains(bases[house],x,y)&&!(Math.abs(x-door.x)<17&&y>=224))return false
    return !obstacles.some(([,u,v,w,h])=>((x-u)/w)**2+((y-v+2)/h)**2<=1)
  }
}
export function pickField({x,y}){
  return fields.findIndex(p=>Math.abs(x-p.x)/36+Math.abs(y-p.y)/17<=1.001)
}
// Clear line first. On blocked paths use a bounded grid search, prohibit
// corner cutting, then string-pull to remove unnecessary turns.
export function routePlanner(state){
  const free=walkable(state),step=state.indoor?8:5
  const cols=Math.ceil((state.indoor?724:768)/step),rows=Math.ceil((state.indoor?724:512)/step),n=rows*cols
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
// Move in screen space, then clamp the camera at the edge of the painting.
// The low-pass response uses elapsed time so high refresh displays match mobile.
export function frameFor(actor,aspect,indoor,house,zoom,prev,dt){
  const maxW=indoor?724:768,maxH=indoor?724:512
  let w,h
  if(indoor){
    const scale=[1,.88,.79][house]
    h=Math.min(724,Math.round(659*scale/zoom),Math.floor(724/aspect))
    if(aspect>=1.16)h=Math.round(Math.min(700,530*scale/zoom))
    w=Math.round(h*aspect)
  }else{
    const k=house===0||house<0?1:1.09
    w=Math.round(Math.min(710,Math.max(363,Math.min(454,515-110*aspect))*aspect/zoom,512*aspect,Math.max(530,333*aspect)*k/zoom))
    h=Math.min(512,Math.round(w/aspect))
  }
  const follow=(p,to,bound)=>bound<0?bound/2:clamp(p==null?to:p+(to-p)*(1-Math.exp(-dt*9.5)),0,bound)
  const x=follow(prev?.x,actor.x-w*.512,maxW-w)
  const offset=indoor ? .55 : aspect<.91 ? .525 : .587
  const y=follow(prev?.y,actor.y-h*offset,maxH-h)
  return {x,y,w,h}
}
