import {timberMaker} from './timber.mjs'
import {cottageMaker,shingleOptions,hasCourses} from './cottage.mjs'
import {roofMaker,supportsDepth} from './roofs.mjs'
import {profile} from './grove.mjs'
// All dimensions are local world units. A model is entirely independent of
// the camera and the scenes that instantiate it. No texture loader is used.
export const catalogue=new Map(),plans=new Map()
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const shapes=new Map(),rgb=c=>{
 if(!/^#[a-f0-9]{6}$/i.test(c))throw Error('Invalid material '+c)
 return parseInt(c.slice(1),16)
}
const mul=(c,r,g=r,b=r)=>clamp(Math.round((c>>16)*r),0,255)*65536+clamp(Math.round((c>>8&255)*g),0,255)*256+clamp(Math.round((c&255)*b),0,255)
const color=(c,f=0)=>Array.isArray(c)?rgb(c[f]||c[0]):mul(rgb(c),[1,.85,.72][f])
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const normalize=a=>{let m=Math.hypot(...a);return a.map(v=>v/(m||1))}
function part(kind,name,group,make,legacy=null){
 if(catalogue.has(kind)||typeof make!=='function')throw Error('Invalid part '+kind)
 const roof=roofMaker(kind),cottage=cottageMaker(kind)||timberMaker(kind)
 catalogue.set(kind,{kind,name,group,make:cottage||roof||make,previousCottage:cottage?(roof||make):null,legacy,oldRoof:roof?make:null})
}
function scene(id,name,opts,place){
 if(plans.has(id))throw Error('Duplicate plan '+id)
 plans.set(id,{id,name,...opts,place})
}
export function install(fn){fn({part,scene})}
export function instance(kind,x=0,y=0,z=0,r=0,group='',seed=0){
 if(!catalogue.has(kind))throw Error('Missing component '+kind)
 return {kind,x,y,z,r,group:group||'',seed,sx:1,sy:1,sz:1,visible:true,lock:false,paint:''}
}
export function compose(id,seed=0,audit=null){
 if(!Number.isInteger(seed)||seed<0||seed>9999)throw Error('样式编号超出范围')
 const s=plans.get(id),objects=[]
 const put=(...args)=>{const o=instance(...args);objects.push(o);return o}
 const kits=[]
 put.onKit=kit=>kits.push(kit)
 s.place({put,seed})
 if(audit){
  const reported=new Set(),seen=new Map(objects.map((o,i)=>[o,i]))
  audit.kits=kits.length;audit.roots=0;audit.maxError=0;audit.joints=[]
  for(const kit of kits){
   const errors=kit.errors()
   for(const o of kit.nodes.values())reported.add(o)
   audit.roots+=kit.nodes.size-kit.links.length
   kit.links.forEach(({parent,id,a,b},i)=>{
    audit.maxError=Math.max(audit.maxError,errors[i])
    audit.joints.push({parent:seen.get(kit.nodes.get(parent)),child:seen.get(kit.nodes.get(id)),a,b})
   })
  }
  audit.placed=objects.filter(o=>reported.has(o)).length
  audit.total=objects.length
 }
 return {version:1,id,objects,...(seed?{layoutSeed:seed}:{})}
}
export function restore(data){
 if(typeof data==='string')data=JSON.parse(data)
 if(!plans.has(data?.id)||data.version!==1||!Array.isArray(data.objects)||data.objects.length>2500)throw Error('不支持的布局')
 if(data.layoutSeed!==undefined&&(!Number.isInteger(data.layoutSeed)||data.layoutSeed<0||data.layoutSeed>9999))throw Error('布局编号越界')
 const objects=data.objects.map(o=>{
  if(!o||!catalogue.has(o.kind)||!Number.isInteger(o.seed)||o.seed<0||o.seed>9999||![0,1,2,3].includes(o.r)||!['x','y','z','r','seed','sx','sy','sz'].every(k=>Number.isFinite(o[k])&&Math.abs(o[k])<=10000)||![o.sx,o.sy,o.sz].every(n=>n>=.1&&n<=10)||typeof o.group!=='string'||o.group.length>100||typeof o.paint!=='string'||o.paint&&!/^#[a-f0-9]{6}$/i.test(o.paint))throw Error('模型或坐标不合法')
  const roof=!!catalogue.get(o.kind).oldRoof
  if(o.roofVersion!==undefined&&(!roof||o.piece===undefined||![1,2].includes(o.roofVersion)))throw Error('未知屋顶件版本')
  const roofTag=roof&&o.piece!==undefined?{roofVersion:o.roofVersion??1}:{}
  if(o.tileDepth!==undefined&&(!supportsDepth({...o,...roofTag})||!Number.isInteger(o.tileDepth)||o.tileDepth<70||o.tileDepth>150))throw Error('瓦厚需为 70–150 的整数')
  if(o.tileDepth!==undefined)roofTag.tileDepth=o.tileDepth
  const hasCottage=!!catalogue.get(o.kind).previousCottage
  if(o.cabinVersion!==undefined&&(!hasCottage||o.piece===undefined||![1,2].includes(o.cabinVersion)||o.cabinVersion===2&&roofTag.roofVersion===1))throw Error('未知林屋构件版本')
  if(hasCottage&&o.piece!==undefined)roofTag.cabinVersion=o.cabinVersion??1
  if(o.laying!==undefined){
   if(!hasCourses(o.kind)||roofTag.cabinVersion===1)throw Error('该构件不支持铺瓦参数')
   roofTag.laying=shingleOptions(o.laying)
  }
  const isTree=!!catalogue.get(o.kind).legacy
  if(o.treeVersion!==undefined&&(!isTree||o.piece===undefined||![1,2].includes(o.treeVersion)))throw Error('未知树木部件版本')
  // Old saves index primitives in the former geometry. Never renumber those meshes.
  if(o.growth!==undefined&&(!isTree||o.treeVersion===1||(o.piece!==undefined&&o.treeVersion===undefined)))throw Error('部件不支持生长参数')
  const variant=o.growth===undefined?{}:{growth:profile(o)}
  const version=isTree&&o.piece!==undefined?{treeVersion:o.treeVersion??1}:{}
  if(o.piece!==undefined&&(!Number.isInteger(o.piece)||o.piece<0||o.piece>=units({...o,...version,...roofTag}).length))throw Error('无效细件')
  return {...variant,...version,...roofTag,...(o.piece===undefined?{}:{piece:o.piece}),...instance(o.kind,o.x,o.y,o.z,o.r,o.group,o.seed),sx:o.sx,sy:o.sy,sz:o.sz,visible:o.visible!==false,lock:!!o.lock,paint:o.paint}
 })
 return {version:1,id:data.id,objects,...(data.layoutSeed?{layoutSeed:data.layoutSeed}:{})}
}
// A component's boxes, beams and cylinders are complete manifold primitives.
// Keep contiguous hand-built faces together. Never split a mesh into pixels.
const batches=new Map()
function maker(o){
 const p=catalogue.get(o.kind)
 if(o.roofVersion===1&&p.oldRoof)return p.oldRoof
 if(o.cabinVersion===1&&p.previousCottage)return p.previousCottage
 return o.treeVersion===1&&p.legacy?p.legacy:p.make
}
export const shapeKey=o=>o.kind+'/'+o.seed+'/'+(o.roofVersion??o.treeVersion??2)+'/'+(o.tileDepth??100)+'/'+(o.cabinVersion??2)+'/'+(o.laying?JSON.stringify(shingleOptions(o.laying)):'')+'/'+(o.growth?JSON.stringify(profile(o)):'')
export function units(o){
 const key=shapeKey(o)
 if(batches.has(key))return batches.get(key)
 const result=[],names={box:'块体',cyl:'柱体',beam:'梁材',face:'折面组'}
 let lamps=[],faces=null,section=null
 function op(method,args){
  if(section){section.ops.push({method,args});return}
  if(method==='glow'){
   const light={method,args}
   if(result.length)result.at(-1).ops.push(light)
   else lamps.push(light)
   return
  }
  if(method!=='face'||!faces){
   const batch={name:names[method],ops:lamps}
   lamps=[];result.push(batch);faces=method==='face'?batch:null
  }
  result.at(-1).ops.push({method,args})
 }
 const g={section(name){section={name,ops:[]};result.push(section)}}
 for(const method of [...Object.keys(names),'glow'])g[method]=(...args)=>op(method,args)
 maker(o)(g,o.seed,o.growth,o.tileDepth,o.laying)
 if(batches.size>=30)batches.delete(batches.keys().next().value)
 batches.set(key,result)
 return result
}
export function modelLabel(o){
 const base=catalogue.get(o.kind).name
 return o.piece===undefined?base:base+' · '+units(o)[o.piece].name+(o.piece+1)
}
export function geometry(o){
 const key=shapeKey(o)+'/'+(o.piece??'full')
 if(shapes.has(key))return shapes.get(key)
 let tris=[],lights=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 function face(points,c){
  for(const a of points)for(let k=0;k<3;k++){if(!Number.isFinite(a[k]))throw Error(o.kind+' bad vertex');lo[k]=Math.min(lo[k],a[k]);hi[k]=Math.max(hi[k],a[k])}
  for(let j=2;j<points.length;j++)tris.push(...points[0],...points[j-1],...points[j],c)
 }
 function prism(a,b,c){
  let u=color(c),x=color(c,1),y=color(c,2)
  face(a.slice().reverse(),mul(u,.64));face(b,u)
  for(let j=0;j<a.length;j++){
   let l=(j+1)%a.length,dx=a[l][0]-a[j][0],dy=a[l][1]-a[j][1]
   let f=Math.abs(dy)>Math.abs(dx)?x:y
   if(a.length>4)f=mul(f,.94+.12*(dy-dx)/(Math.hypot(dx,dy)||1))
   face([a[j],a[l],b[l],b[j]],f)
  }
 }
 const g={
  face:(a,c)=>face(a,color(c)),
  box(x,y,z,w,d,h,c){
   const loop=t=>[[x,y,t],[x+w,y,t],[x+w,y+d,t],[x,y+d,t]]
   prism(loop(z),loop(z+h),c)
  },
  cyl(x,y,z,r,h,c,n=12){
   n=clamp(Math.round(n),3,64)
   const loop=t=>Array.from({length:n},(_,k)=>[x+r*Math.cos(2*k*Math.PI/n),y+r*Math.sin(2*k*Math.PI/n),t])
   prism(loop(z),loop(z+h),c)
  },
  beam(a,b,size,c){
   let v=normalize(a.map((n,i)=>b[i]-n)),u=normalize(cross(v,Math.abs(v[2])>.99?[0,1,0]:[0,0,1])),w=cross(v,u)
   const loop=t=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([r,s])=>t.map((p,k)=>p+(r*u[k]+s*w[k])*size/2))
   prism(loop(a),loop(b),c)
  },
  glow(x,y,z,r,c,k=.45){lights.push([x,y,z,r,color(c),k])}
 }
 if(o.piece===undefined)maker(o)(g,o.seed,o.growth,o.tileDepth,o.laying)
 else for(const {method,args} of units(o)[o.piece].ops)g[method](...args)
 if(!tris.length||tris.length%10||tris.some(n=>!Number.isFinite(n))) throw Error(o.kind+' invalid solid')
 const body={tris:new Float64Array(tris),lo,hi,lights}
 if(shapes.size>700)shapes.delete(shapes.keys().next().value)
 shapes.set(key,body);return body
}
export function transform(o){
 const c=Math.cos(o.r*Math.PI/2),s=Math.sin(o.r*Math.PI/2)
 return (x,y,z)=>[o.x+x*c*o.sx-y*s*o.sy,o.y+x*s*o.sx+y*c*o.sy,o.z+z*o.sz]
}
export function camera(p,v={}){
 const a=v.yaw||0,C=Math.cos(a),S=Math.sin(a),K=v.zoom||1,R=v.rise??.5
 const cx=p.width/2+(v.dx||0),cy=p.height/2+(v.dy||0)
 return {cx,cy,C,S,K,R,point(x,y,z=0){return [cx+K*((C-S)*x-(S+C)*y),cy+K*(R*((C+S)*x+(C-S)*y)-z)]},
 delta(u,v){let a=(u+v/R)/2/K,b=(v/R-u)/2/K;return [C*a+S*b,-S*a+C*b]}}
}
export function render(doc,v={}){
 const p=v.frame||plans.get(doc.id),{cx,cy,C,S,K,R}=camera(p,v),W=p.width,H=p.height,N=W*H
 const zbuffer=new Float64Array(N).fill(-1e8),ids=new Int32Array(N).fill(-1),rgbbuf=new Uint32Array(N).fill(rgb(p.background)),rgba=new Uint8ClampedArray(N*4)
 const lights=[],tint=v.light||p.tint||[1,1,1]
 let triCount=0
 function tri(x,y,z,bx,by,bz,ax,ay,az,col,ix){
  let l=Math.max(0,Math.ceil(Math.min(x,bx,ax)-.50000001)),r=Math.min(W-1,Math.floor(Math.max(x,bx,ax)-.49999999))
  let t=Math.max(0,Math.ceil(Math.min(y,by,ay)-.50000001)),b=Math.min(H-1,Math.floor(Math.max(y,by,ay)-.49999999))
  if(r<l||b<t)return
  let X=bx-x,Y=by-y,U=ax-x,V=ay-y,d=X*V-Y*U
  if(Math.abs(d)<1e-9)return
  let u=V/d,q=-U/d,j=-Y/d,k=X/d
  for(let py=t;py<=b;py++){
   let A=u*(l+.5-x)+q*(py+.5-y),B=j*(l+.5-x)+k*(py+.5-y)
   for(let px=l;px<=r;px++,A+=u,B+=j){
    if(A< -1e-8||B< -1e-8||A+B>1.00000001)continue
    let i=py*W+px,D=z+(bz-z)*A+(az-z)*B
    if(D+1e-7<zbuffer[i])continue
    zbuffer[i]=D;ids[i]=ix;rgbbuf[i]=col
   }
  }
 }
 const a=new Float64Array(9)
 for(const [ix,o] of doc.objects.entries()){
  if(!o.visible||v.only&&!v.only.has(ix))continue
  const {tris,lights:lamps}=geometry(o),m=o.r*Math.PI/2,ca=Math.cos(m),sa=Math.sin(m),X=C*o.x-S*o.y,Y=S*o.x+C*o.y
  const co=(ca*C-sa*S),si=sa*C+ca*S
  const hx=cx+K*(X-Y),hy=cy+K*(R*(X+Y)-o.z),hz=X+Y+o.z
  const x1=(co-si)*o.sx,y1=(co+si)*o.sx,x2=-(co+si)*o.sy,y2=(co-si)*o.sy
  const dye=o.paint?rgb(o.paint):null,paint=dye!==null?new Map():null
  triCount+=tris.length/10
  for(let i=0;i<tris.length;i+=10){
   for(let j=0;j<9;j+=3){
    let x=tris[i+j],y=tris[i+j+1],z=tris[i+j+2]*o.sz,u=y1*x+y2*y
    a[j]=hx+K*(x1*x+x2*y);a[j+1]=hy+K*(R*u-z);a[j+2]=hz+u+z
   }
   let c=tris[i+9]
   if(paint){
    if(!paint.has(c)){
     const lum=(.3*(c>>16)+.6*(c>>8&255)+.1*(c&255))/140
     paint.set(c,mul(dye,lum))
    }
    c=paint.get(c)
   }
   tri(a[0],a[1],a[2],a[3],a[4],a[5],a[6],a[7],a[8],c,ix)
  }
  for(let [x,y,z,r,col,alpha] of lamps)lights.push([hx+K*(x1*x+x2*y),hy+K*(R*(y1*x+y2*y)-z*o.sz),r*K,col,alpha,hz+y1*x+y2*y+z*o.sz])
 }
 // Back-project the closest point of each ray. Cast the silhouette onto
 // the common ground plane and add a contact edge only at depth breaks.
 const shade=new Uint8Array(N)
 // One rim on the silhouette. Overlapping foliage gets its contrast from the
 // model's pigment bands. The test is invariant to splitting a branch.
 const trees=doc.objects.map(o=>o.treeVersion!==1&&!!catalogue.get(o.kind)?.legacy)
 if(v.shade!==false){
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   let k=y*W+x
   if(ids[k]<0)continue
   let h=(zbuffer[k]*R-(y+.5-cy)/K)/(R+1)
   if(h<1.15)continue
   let u=Math.round(x-K*h*.31),l=Math.round(y+K*h*.9)
   if(u<1||u>W-2||l<1||l>H-2)continue
   let j=l*W+u
   const power=h<5?22:h>58?34:42
   for(let n of [j,j+1,j-1,j+W,j-W])if(shade[n]<power)shade[n]=power
  }
 }
 for(let k=0;k<N;k++){
  let c=rgbbuf[k],q=k*4
  let e=1
  if(ids[k]!==-1){
   if(v.shade!==false){
    let z=zbuffer[k],h=(z*R-((k/W|0)+.5-cy)/K)/(R+1)
    if(h<=1.4&&shade[k])e*=1-shade[k]/190
    if(trees[ids[k]]){
     if(h>1.25&&((k%W&&!trees[ids[k-1]]&&z-zbuffer[k-1]>4)||(k%W<W-1&&!trees[ids[k+1]]&&z-zbuffer[k+1]>4)||(k>=W&&!trees[ids[k-W]]&&z-zbuffer[k-W]>4)||(k<N-W&&!trees[ids[k+W]]&&z-zbuffer[k+W]>4)))e*=.68
    }else{
    if(h>1.25&&((k%W&&z-zbuffer[k-1]>4)||(k%W<W-1&&z-zbuffer[k+1]>4)||(k>=W&&z-zbuffer[k-W]>4)||(k<N-W&&z-zbuffer[k+W]>4)))e*=.53
    if(k%W&&zbuffer[k-1]-zbuffer[k]>3)e-=.16
    if(k>=W&&zbuffer[k-W]-zbuffer[k]>3)e-=.16
    if(k>W+2&&zbuffer[k-W-2]-zbuffer[k]>9)e-=.10
    }
   }
  }
  rgba[q]=(c>>16)*tint[0]*e;rgba[q+1]=(c>>8&255)*tint[1]*e;rgba[q+2]=(c&255)*tint[2]*e;rgba[q+3]=255
 }
 for(const [u,v,r,c,f,d] of lights){
  if(!r)continue
  for(let y=Math.max(0,Math.floor(v-r));y<=Math.min(H-1,v+r);y++)for(let x=Math.max(0,Math.floor(u-r));x<=Math.min(W-1,u+r);x++){
   const i=y*W+x,w=1-Math.hypot(x-u,y-v)/r
   if(w<=0||zbuffer[i]>d+10)continue
   let t=w*w*f
   rgba[i*4]+=t*(c>>16);rgba[i*4+1]+=t*(c>>8&255);rgba[i*4+2]+=t*(c&255)
  }
 }
 return {width:W,height:H,rgba,ids,triCount,zbuffer}
}
