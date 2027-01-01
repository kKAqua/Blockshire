import {cells,idx,inside,terrain} from './world.mjs'

const point=p=>Number.isSafeInteger(p?.x)&&Number.isSafeInteger(p?.y)

// Work on the original terrain until the region is complete. A protected cell
// still belongs to the flood region even though its final tile must stay dry.
function flood(map,start,region){
  if(!inside(map,start.x,start.y))return
  const seed=idx(map,start.x,start.y),color=map.tiles[seed]
  region.add(seed)
  function visit(x,y){
    if(inside(map,x,y)&&map.tiles[idx(map,x,y)]===color)region.add(idx(map,x,y))
  }
  // Set iteration also visits entries appended during the walk.
  for(const k of region){
    const x=k%map.n,y=Math.floor(k/map.n)
    visit(x-1,y);visit(x+1,y);visit(x,y-1);visit(x,y+1)
  }
}

function rectangle(map,region,x0,y0,x1,y1){
  for(let y=Math.max(0,y0);y<=Math.min(y1,map.n-1);y++)
    for(let x=Math.max(0,x0);x<=Math.min(x1,map.n-1);x++)region.add(idx(map,x,y))
}

// Interpolate along the longer axis. Sorting endpoints makes rounding ties
// independent of drag direction. Clip before walking for off-canvas pointers.
function stroke(map,region,from,to,r){
  const steep=Math.abs(to.y-from.y)>Math.abs(to.x-from.x)
  const u=steep?'y':'x',v=steep?'x':'y'
  if(from[u]>to[u])[from,to]=[to,from]
  const length=to[u]-from[u],rise=to[v]-from[v]
  for(let a=Math.max(-r,from[u]);a<=Math.min(map.n-1+r,to[u]);a++){
    const b=from[v]+(length?Math.round((a-from[u])*rise/length):0)
    const x=steep?b:a,y=steep?a:b
    rectangle(map,region,x-r,y-r,x+r,y+r)
  }
}

// Each call is one stroke segment or shape. The editor owns undo snapshots.
export function paintTerrain(map,{from,to=from,shape='brush',tile,size=1}){
  const result={changed:0,skipped:0}
  if(!point(from)||!point(to)||typeof tile!=='string'||!Object.hasOwn(terrain,tile)||![1,3,5].includes(size))return result
  const region=new Set()
  if(shape==='fill'){
    if(!inside(map,from.x,from.y)||map.tiles[idx(map,from.x,from.y)]===tile)return result
    flood(map,from,region)
  }else if(shape==='rect'){
    rectangle(map,region,Math.min(from.x,to.x),Math.min(from.y,to.y),Math.max(from.x,to.x),Math.max(from.y,to.y))
  }else if(shape==='brush'||shape==='line')stroke(map,region,from,to,size>>1)
  else return result

  if(tile==='w'||tile==='v'){
    for(const o of map.objs)for(const [x,y] of cells(o)){
      if(region.delete(idx(map,x,y)))result.skipped++
    }
  }
  for(const k of region){
    if(map.tiles[k]===tile)continue
    map.tiles[k]=tile
    result.changed++
  }
  return result
}
