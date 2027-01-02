// Anchor arithmetic is in local world units. No viewport, scene id, image or
// raster coordinates enter an assembly. Baking yields ordinary editable parts.
const zero=[0,0,0],one=[1,1,1]
function rotate([x,y,z],r){return [[x,y,z],[-y,x,z],[-x,-y,z],[y,-x,z]][r]}
const plus=(a,b)=>a.map((v,i)=>v+b[i])
const minus=(a,b)=>a.map((v,i)=>v-b[i])
const times=(p,s)=>p.map((v,i)=>v*s[i])
const xyz=o=>[o.x,o.y,o.z]
function vector(a){
 if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))throw Error('无效连接点')
 return a
}
export function point(o,p){return plus(xyz(o),rotate(times(vector(p),[o.sx,o.sy,o.sz]),o.r))}
export function makeKit(put,origin=zero,{turn=0,size=1,group=''}={}){
 const nodes=new Map(),pins=new Map(),links=[]
 if(!(size>0&&size<=10)||![0,1,2,3].includes(turn))throw Error('无效组合变换')
 function part(id,kind,at=zero,options={}){
  const q=options.turn??0
  if(nodes.has(id)||![0,1,2,3].includes(q))throw Error('重名构件或无效朝向 '+id)
  const pos=plus(vector(origin),rotate(vector(at).map(n=>n*size),turn))
  const dims=vector(options.scale??one)
  if(dims.some(n=>n*size<.1||n*size>10))throw Error('尺寸越界')
  const o=put(kind,...pos,(turn+q)%4,group||options.group||'',options.seed??0)
  ;[o.sx,o.sy,o.sz]=dims.map(n=>n*size)
  if(options.growth)o.growth={...options.growth}
  if(options.paint)o.paint=options.paint
  nodes.set(id,o);pins.set(id,new Map())
  return o
 }
 function pin(id,name,p){
  const set=pins.get(id)
  if(!set||set.has(name))throw Error('无效或重复接口 '+id+'/'+name)
  set.set(name,[...vector(p)])
 }
 function socket(id,p){return typeof p==='string'?vector(pins.get(id)?.get(p)):vector(p)}
 function attach(id,kind,parent,mount,foot=zero,options={}){
  const base=nodes.get(parent)
  if(!base)throw Error('缺少支撑件 '+parent)
  const a=socket(parent,mount),b=vector(foot)
  const child=part(id,kind,zero,options)
  const correction=minus(point(base,a),point(child,b))
  ;[child.x,child.y,child.z]=plus(xyz(child),correction)
  links.push({parent,id,a:[...a],b:[...b]})
  return child
 }
 const errors=()=>links.map(({parent,id,a,b})=>Math.hypot(...minus(point(nodes.get(parent),a),point(nodes.get(id),b))))
 const kit={part,attach,pin,links,nodes,errors}
 put.onKit?.(kit)
 return kit
}
// One-shot alignment for arbitrary solids and selections. Compute actual
// vertex bounds after scale and quarter-turn, not screen-space rectangles.
export function align(objects,selection,target,face,geometry){
 if(!selection.size||selection.has(target)||!objects[target]||!['z+','z-','x+','x-','y+','y-'].includes(face))throw Error('请选择另一件作为对接目标')
 function bounds(ids){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v)
  for(const i of ids){
   const o=objects[i],{lo:a,hi:b}=geometry(o),u=point(o,a),v=point(o,b)
   for(let d=0;d<3;d++){lo[d]=Math.min(lo[d],u[d],v[d]);hi[d]=Math.max(hi[d],u[d],v[d])}
  }
  return {lo,hi,center:lo.map((n,k)=>(n+hi[k])/2)}
 }
 const a=bounds(selection),b=bounds([target]),d='xyz'.indexOf(face[0]),delta=minus(b.center,a.center)
 delta[d]=face[1]==='+'?b.hi[d]-a.lo[d]:b.lo[d]-a.hi[d]
 for(const i of selection)if(objects[i].lock)throw Error('请先解锁选中的部件')
 for(const i of selection){
  const o=objects[i]
  ;[o.x,o.y,o.z]=plus(xyz(o),delta)
 }
}
