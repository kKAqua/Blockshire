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
export const door={x:247,y:232}
export const spawn={x:337,y:221}
export const gate={x:435,y:446}
// Coordinates in the common 768 x 512 outdoor world. Door registration is
// independent of the sprite's canopy / roof height and camera size.
const home=[
  {sx:60,sy:119,sw:610,sh:587,dx:456,dy:630,scale:.324,flue:[337,151],lights:[[532,508],[198,475],[357,548]]},
  {sx:0,sy:0,sw:724,sh:724,dx:513,dy:686,scale:.448,scaleY:.312,flue:[595,33],lights:[[439,561],[594,530],[523,363],[144,354],[166,546],[346,562]]},
  {sx:0,sy:0,sw:724,sh:724,dx:416,dy:699,scale:.4945,scaleY:.337,lights:[[330,571],[508,571],[120,378],[614,373],[151,170],[572,126],[502,422]]}
]
export function footprint(id){
  const h=home[id],x=247-Math.round((h.dx-h.sx)*h.scale),ys=h.scaleY||h.scale,y=221-Math.round((h.dy-h.sy)*ys)
  const world=([u,v])=>[Math.round(x+(u-h.sx)*h.scale),Math.round(y+(v-h.sy)*ys)]
  return {...h,x,y,w:Math.round(h.sw*h.scale),h:Math.round(h.sh*ys),chimney:h.flue?world(h.flue):null,glows:h.lights.map(world)}
}
export const props=[
 ['mailbox',287,273,11,7],['well',536,161,22,10],['cart',147,340,25,10],
 ['scarecrow',556,222,6,4],['sign',363,348,9,6],['lantern',618,306,7,5],
 ['stump',360,165,11,6],['lantern',191,395,7,4]
]
export function furniture(region,house=0){
  if(house===2)return props.map(p=>p[0]!=='stump'?p:region===2?['snowman',415,157,14,6]:['stump',412,163,11,6])
  return region===2?props.map(p=>p[0]==='stump'?['snowman',365,158,14,6]:p):props
}
const edge=[[72,210],[115,177],[155,160],[175,150],[255,105],[322,98],[375,91],[470,88],[575,137],[644,172],[650,214],[631,283],[629,305],[703,309],[703,324],[633,327],[600,348],[546,365],[441,424],[367,450],[374,508],[340,508],[319,450],[165,411],[148,380],[100,334],[90,293],[68,259]]
const bases=[
 [[126,184],[195,148],[302,155],[308,201],[217,244],[132,232]],
 [[55,174],[163,89],[288,100],[321,140],[329,191],[316,214],[245,227],[180,232],[109,231],[52,213]],
 [[53,204],[85,155],[157,87],[300,91],[346,133],[389,169],[394,208],[365,218],[337,220],[280,227],[190,230],[98,225]]
]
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
    const {walk,thresholds}=roomFor({house,room})
    return (x,y)=>contains(walk,x,y)||(y>=397&&y<=460&&thresholds.some(p=>Math.abs(x-p.at.x)<=43))
  }
  const obstacles=furniture(region,house)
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
// Move in screen space, then clamp the camera at the edge of the painting.
// The low-pass response uses elapsed time so high refresh displays match mobile.
export function frameFor(actor,aspect,indoor,house,zoom,prev,dt){
  const maxW=indoor?836:768,maxH=indoor?470:512
  let w,h
  if(indoor){
    w=Math.round(Math.min(836,470*aspect,470*aspect/zoom))
    h=Math.min(470,Math.round(w/aspect))
  }else{
    const k=house===0||house<0?1:1.09
    w=Math.round(Math.min(710,Math.max(363,Math.min(454,515-110*aspect))*aspect/zoom,512*aspect,Math.max(530,333*aspect)*k/zoom))
    h=Math.min(512,Math.round(w/aspect))
  }
  const follow=(p,to,bound)=>bound<0?bound/2:clamp(p==null?to:p+(to-p)*(1-Math.exp(-dt*9.5)),0,bound)
  // Give both wings of a wide house room at the initial farm entrance.
  // Release this framing as the player heads towards crops or the shore.
  const near=!indoor&&house>0 ? clamp((w-310)/195,0,1)*
    clamp((554-actor.x)/145,0,1)*clamp((367-actor.y)/129,0,1) : 0
  const framing=.512+near*(house===2 ? .20 : .125)
  const x=follow(prev?.x,actor.x-w*framing,maxW-w)
  const offset=indoor ? .669 : house===2 ? .666 : house===1 ? .657 : aspect<.91 ? .525 : .587
  const y=follow(prev?.y,actor.y-h*offset,maxH-h)
  return {x,y,w,h}
}
