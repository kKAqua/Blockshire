import {size,elementary,oriented,tileBox,supports,surface,footprint} from './furniture.mjs?v=17198e80dbb45e37'
import {inside,placement} from './interior.mjs?v=17198e80dbb45e37'
import {ROOM_PLANS,PORTALS} from './room-plans.mjs?v=17198e80dbb45e37'

// Room coordinates are never inferred from the size of a DOM element.
// The three layers share a scene origin, even when the camera is zoomed.
export const project=(u,v)=>[384+(u-v)*16,320+(u+v)*8]
export const unproject=(x,y)=>[(x-384)/32+(y-320)/16,(y-320)/16-(x-384)/32]
const round=(x,n)=>Math.round(x/n)*n
export function anchor(p,u,v){
  const [a,b]=size(p),[x,y]=project(u+a/2,v+b/2)
  return {x,y:y+4*(a+b)}
}
export function floorAnchor(p,x,y){
  const [a,b]=size(p),[u,v]=unproject(x,y-4*(a+b))
  return anchor(p,Math.round(u-a/2),Math.round(v-b/2))
}
const tiles=new Map()
export function roomTiles(sheet){
  if(tiles.has(sheet))return tiles.get(sheet)
  const {walk,block}=ROOM_PLANS[sheet],grid=[]
  for(let u=-21;u<=21;u++)for(let v=-21;v<=21;v++){
    const [x,y]=project(u+.5,v+.5)
    if(inside(walk,x,y)&&!block.some(poly=>inside(poly,x,y)))grid.push([u,v])
  }
  tiles.set(sheet,grid)
  return grid
}
// Snap anchors along the back wall's actual floor seam. The window, portal
// and lamp exclusions stay separate from the walkable floor map.
function seam(sheet,x){
  const {walk}=ROOM_PLANS[sheet]
  for(let y=104;y<=412;y+=2)if(inside(walk,x,y))return y
}
export function snap(sheet,p,aim,peers){
  let {x,y}=aim
  if(elementary(p)){
    x=round(x,12)
    const line=seam(sheet,x)
    if(line!=null)y=line+round(y-line,12)
    return {...p,x,y:round(y,2)}
  }
  if(p.kind==='accent'){
    const table=peers.find(q=>surface(q)&&Math.abs(x-q.x)<q.width*.56&&Math.abs(y-(q.y-.68*q.height))<q.height*.5)
    if(table){
      const col=table.width>60?Math.round((x-table.x)/(table.width*.42)):0
      return {...p,x:round(table.x+Math.sign(col)*table.width*.32,4),y:round(table.y-table.height*.72,2)}
    }
  }
  return {...p,...floorAnchor(p,x,y)}
}
export function zone(p){
  if(elementary(p))return [[p.x-p.width/2,p.y],[p.x,p.y-p.height],[p.x+p.width/2,p.y]]
  return tileBox(p)
}
function nearSlot(p,q){
  const [a,b]=size(p),[c,d]=size(q)
  const [x,y]=unproject(p.x,p.y-4*(a+b)),[u,v]=unproject(q.x,q.y-4*(c+d))
  return Math.abs(x-u)<(a+c)/2-.01&&Math.abs(y-v)<(b+d)/2-.01
}
export function allowed(sheet,p,peers,pose,preview=false){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return 'Pick a spot in the room.'
  const error=placement(sheet,p,peers,preview)
  if(error)return error
  if(elementary(p)){
    if(ROOM_PLANS[sheet].lights.some(([x,y])=>Math.abs(x-p.x)<p.width*.44+10&&y<p.y+8&&y>p.y-p.height-12))
      return 'Leave the wall lights clear.'
    return ''
  }
  if(p.kind==='accent'&&peers.some(q=>supports(q,p))){
    return peers.some(q=>q.kind==='accent'&&Math.abs(q.x-p.x)<(q.width+p.width)*.39&&Math.abs(q.y-p.y)<11)?'That spot is taken.':''
  }
  if(tileBox(p,3).some(([x,y])=>!inside(ROOM_PLANS[sheet].walk,x,y)))return 'Keep all tiles on the floor.'
  const rug=p.kind==='rug'
  if(peers.some(q=>!elementary(q)&&rug===(q.kind==='rug')&&
    !(q.kind==='accent'&&peers.some(t=>supports(t,q)))&&nearSlot(p,q)))return 'That spot is taken.'
  if(!rug){
    const base=footprint(p)??tileBox(p)
    if(pose&&inside(base,pose.x,pose.y))return 'Leave space for your character.'
    if(PORTALS[sheet].some(([x,y])=>inside(base,x,y)))return 'Keep the doorway open.'
  }
  return ''
}
export function rotateAt(sheet,p,peers){
  const item=oriented({...p,turn:(p.turn+1)%4})
  if(elementary(item)||peers.some(q=>supports(q,item)))return item
  // Keep the same centre, changing the occupied axes. Try the other half
  // of an odd-sized tile when snapping next to a wall.
  const [a,b]=size(item),[u,v]=unproject(p.x,p.y-4*(a+b))
  const x=u-a/2,y=v-b/2
  // On an even-by-odd footprint the centre falls between cells. Use
  // opposite tie breakers on the return turn so four clicks do not drift.
  const pair=(n,high)=>high?[Math.ceil(n),Math.floor(n)]:[Math.floor(n),Math.ceil(n)]
  const candidates=pair(x,item.turn%2===1).flatMap(i=>pair(y,item.turn%2===0).map(j=>({...item,...anchor(item,i,j)})))
  const fits=candidates.find(c=>!allowed(sheet,c,peers,undefined,true))
  return fits??candidates[0]
}
