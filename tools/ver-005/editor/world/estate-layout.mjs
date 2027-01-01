// Build the edges with the same tiles and instances that the author edits.
// The generator runs once, so deleting a tree or painting over a bank sticks.
import {cells,groups,hero,idx,inside,nearby,obj,rand,reach,size,trees} from './world.mjs'

function riverbank(m,free,reserve,start){
 const n=m.n,wet=new Set()
 // Cut a stream along the east side of the isometric clearing. A shallow
 // bend keeps the bank from reading as one straight diagonal of tiles.
 for(let y=0;y<n;y++){
  const edge=n*(.64+.035*Math.sin(y*19/n)+.025*Math.cos(y*33/n))
  for(let x=Math.ceil(y+edge);x<n;x++)if(free(x,y)){
   const i=idx(m,x,y)
   wet.add(i)
   m.tiles[i]='w'
  }
 }
 // Find a complete wooden landing reachable on foot. Try a narrow pier
 // if an existing tree, rock, or path breaks up the preferred shoreline.
 const walk=reach(m,start)
 const rows=Array.from({length:n},(_,i)=>i).sort((a,b)=>Math.abs(a-n*.185)-Math.abs(b-n*.185))
 const width=Math.max(1,Math.round(n/18)),length=Math.max(2,Math.round(n*.12))
 for(let w=width;w>0;w--)for(let len=length;len>0;len--){
  for(const y of rows)for(let x=n-len;x>0;x--){
   if(!wet.has(idx(m,x,y))||!walk.has(x-1,y))continue
   let clear=true
   for(let j=y;j<y+w&&clear;j++)for(let i=x;i<x+len;i++)if(!wet.has(idx(m,i,j))){clear=false;break}
   if(!clear)continue
   for(let j=y;j<y+w;j++)for(let i=x;i<x+len;i++)m.tiles[idx(m,i,j)]='b'
   reserve(walk.path(x-1,y))
   return
  }
 }
}

export function surround(m,{brook=false}={}){
 const {n,objs}=m,initial=objs.length,c=Math.floor(n/2)
 const start=hero(m)||{x:c,y:c}
 const occupied=new Set(),used=new Set(objs.map(o=>o.id))
 const free=(x,y)=>{
  if(!inside(m,x,y))return false
  const i=idx(m,x,y)
  return !occupied.has(i)&&(m.tiles[i]==='g'||m.tiles[i]==='m')
 }
 const reserve=path=>{if(path)for(const p of path)occupied.add(idx(m,p.x,p.y))}
 for(const p of [start,{x:c,y:c}]){
  for(let x=p.x-1;x<=p.x+1;x++)for(let y=p.y-1;y<=p.y+1;y++)
   if(inside(m,x,y))occupied.add(idx(m,x,y))
 }
 const graph=reach(m,start)
 const silhouettes=[],wood=[]
 function protect(x,y,half){
  silhouettes.push({u:x-y,v:x+y,half})
 }
 protect(start.x+.5,start.y+.5,2)
 for(const o of objs){
  for(const [x,y] of cells(o))occupied.add(idx(m,x,y))
  const [w,d]=size(o),x=o.x+w/2,y=o.y+d/2
  if(trees.includes(o.kind))wood.push({u:x-y,v:x+y})
  const building=groups['建筑'].includes(o.kind)||o.kind==='field'
  if(building||o.text||o.target||o.panel||['villager','sign','well','fountain','arch','cart'].includes(o.kind)){
   protect(x,y,building?Math.max(3,(w+d)*.73):1.25)
   // Reserve the original approach, including paths through soft props.
   reserve(nearby(m,graph,o))
   if(!o.solid)reserve(graph.path(o.x,o.y))
  }
 }
 if(brook)riverbank(m,free,reserve,start)

 let next=Math.max(0,...used)+1
 function plant(kind,x,y,v,form){
  if(objs.length>=1200)return
  if(next>1e8)next=1
  while(used.has(next))next++
  const o=obj(kind,x,y,rand(x,y,92)<.5?0:1,v,next)
  if(form!==undefined)o.form=form
  const footprint=cells(o)
  if(!footprint.every(([i,j])=>free(i,j)))return
  for(const [i,j] of footprint)occupied.add(idx(m,i,j))
  objs.push(o);used.add(next++)
  return o
 }
 // Rank the tree sites before planting. The back row carries most of the
 // tall crowns. A sparse, lower foreground leaves the entrances in view.
 const sites=[],belt=Math.max(2,n*.13)
 for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
  const edge=Math.min(x,y,n-2-x,n-2-y)
  if(edge>belt||!free(x,y))continue
  const u=x-y,v=x+y+2
  const weight=rand(x,y,71)+.13*Math.sin(u*.75)-edge/belt*.52
  if(weight>(v<n?.22:.42))sites.push({x,y,u,v,weight})
 }
 sites.sort((a,b)=>b.weight-a.weight)
 const kinds=['oak','pine','oak','willow','pine','oak','willow','oak','maple','pine','oak','willow']
 let count=0
 for(const {x,y,u,v} of sites){
  if(!free(x,y)||wood.some(t=>Math.abs(t.u-u)<3&&Math.abs(t.v-v)<5))continue
  const kind=kinds[count%kinds.length]
  const age=rand(x,y,63),color=rand(x,y,121)
  let form=v>n?(age<.72?1:0):age<.27?2:age<.48?1:0
  // Test the projected canopy as well as the footprint. Downsize a tree
  // before giving up a site beside a shop or directly above the traveler.
  function covers(f){
   const growth=[1,.65,1.3][f]
   return silhouettes.some(p=>v>=p.v-.5&&v-p.v<16*growth&&Math.abs(p.u-u)<p.half+4*growth)
  }
  if(covers(form))form=1
  if(covers(form))continue
  if(plant(kind,x,y,color<.65?0:color<.91?1:2,form)){wood.push({u,v});count++}
 }

 // Scatter low, individually selectable details in patches along the
 // tree line, leaving gaps and avoiding any new collision on a footpath.
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const edge=Math.min(x,y,n-1-x,n-1-y)
  if(edge>belt+1||!free(x,y))continue
  const patch=Math.sin(.88*x+.5*y)+Math.cos(.97*y-.18*x)
  if(rand(x,y,162)>.19+patch*.065-edge/(belt+2)*.08)continue
  const r=rand(x,y,178)
  const kind=r<.31?'grass':r<.55?'flowers':r<.73?'bush':r<.88?'rock':'mushroom'
  plant(kind,x,y,Math.floor(rand(x,y,197)*3))
 }
 return objs.length-initial
}
