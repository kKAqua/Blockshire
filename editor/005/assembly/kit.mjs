import {shapeKey,catalogue,units,modelLabel,geometry,transform,instance,compose,restore} from './solids.mjs'

// All operations act on plain placements. There is no hidden reference layer.
export function selectSet(doc,index,multi){
 const item=doc.objects[index]
 if(!item)return new Set()
 if(!multi||!item.group)return new Set([index])
 return new Set(doc.objects.flatMap((o,i)=>o.group===item.group?[i]:[]))
}
export function nudge(doc,indices,x,y,z){
 for(const i of indices){const o=doc.objects[i];o.x+=x;o.y+=y;o.z+=z}
}
export function spin(doc,indices,turn=1){
 let x=0,y=0
 const only=indices.size===1?doc.objects[[...indices][0]]:null
 if(only?.piece!==undefined){
  const {lo,hi}=geometry(only),center=lo.map((v,j)=>(v+hi[j])/2)
  const before=transform(only)(...center)
  only.r=((only.r+turn)%4+4)%4
  const after=transform(only)(...center)
  only.x+=before[0]-after[0];only.y+=before[1]-after[1]
  return
 }
 for(const i of indices){x+=doc.objects[i].x;y+=doc.objects[i].y}
 x/=indices.size;y/=indices.size
 const ca=Math.round(Math.cos(Math.PI/2*turn)),sa=Math.round(Math.sin(Math.PI/2*turn))
 for(const i of indices){
  const o=doc.objects[i],a=o.x-x,b=o.y-y
  o.x=x+a*ca-b*sa;o.y=y+b*ca+a*sa;o.r=((o.r+turn)%4+4)%4
 }
}
function unique(doc){
 let n=1
 while(doc.objects.some(o=>o.group==='组合 '+n))n++
 return '组合 '+n
}
export function duplicate(doc,indices,dx=10,dy=-5){
 const group=unique(doc),first=doc.objects.length
 for(const i of indices){
  let o=doc.objects[i]
  doc.objects.push({...o,group:indices.size>1?group:'',x:o.x+dx,y:o.y+dy,lock:false,visible:true})
 }
 return first
}
export function splitUnit(doc,index){
 const obj=doc.objects[index]
 if(obj.lock||obj.piece!==undefined)throw Error('这个部件无法继续细分')
 const components=units(obj)
 if(components.length<2)throw Error('已是最小构件')
 if(components.length+doc.objects.length-1>2500)throw Error('请在较小场景中拆分，单场可容纳 2500 件')
 const group=obj.group||unique(doc)
 const items=components.map((_,piece)=>({...obj,piece,group,...(catalogue.get(obj.kind).previousCottage?{cabinVersion:2}:{}),...(catalogue.get(obj.kind).oldRoof?{roofVersion:2}:{}),...(catalogue.get(obj.kind).legacy?{treeVersion:2}:{})}))
 doc.objects.splice(index,1,...items)
 return items.length
}
export function detach(doc,indices){for(let ix of indices)doc.objects[ix].group=''}
export function rebuild(doc){
 const src=restore(doc),empty={...src,objects:[]}
 for(const o of src.objects)empty.objects.push({...instance(o.kind),...o})
 return empty
}
export function assemblies(){
 let out=[]
 for(let id of arguments){
  let template=compose(id),groups=new Set(template.objects.map(o=>o.group).filter(Boolean))
  for(let group of groups){
   let objects=template.objects.filter(o=>o.group===group)
   if(objects.length>1)out.push({id,group,objects})
  }
 }
 return out
}
export function addSet(doc,items,x,y){
 const group=items.length>1?unique(doc):'',offset=doc.objects.length
 let u=0,v=0
 for(const o of items){u+=o.x/items.length;v+=o.y/items.length}
 for(const o of items)doc.objects.push({...o,x:x+(o.x-u),y:y+(o.y-v),group,visible:true,lock:false})
 return offset
}
// Prepare colors in linear space so GLB viewers preserve the pixel palette.
const lin=c=>{let v=c/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
export function glb(doc,indices=null){
 const json={asset:{version:'2.0',generator:'BlockShire 005 assembly'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[],materials:[{doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:1},extensions:{KHR_materials_unlit:{}}}],extensionsUsed:['KHR_materials_unlit']}
 let length=0,chunks=[],cache=new Map(),groups=new Map()
 function acc(a,bounds){
  let b=new Uint8Array(a.buffer)
  let view=json.bufferViews.push({buffer:0,byteOffset:length,byteLength:b.length,target:34962})-1
  chunks.push(b);length+=b.length
  return json.accessors.push({bufferView:view,componentType:5126,count:a.length/3,type:'VEC3',...bounds})-1
 }
 for(const [i,o] of doc.objects.entries()){
  if(indices?!indices.has(i):!o.visible)continue
  let key=shapeKey(o)+':'+o.paint+':'+(o.piece??'full')
  const label=modelLabel(o)
  if(!cache.has(key)){
   const {tris}=geometry(o),n=tris.length/10,coords=new Float32Array(n*9),color=new Float32Array(n*9)
   const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v)
   for(let k=0;k<n;k++){
    let c=tris[k*10+9],t=1
    if(o.paint){t=((c>>16)*.3+(c>>8&255)*.6+(c&255)*.1)/140;c=parseInt(o.paint.slice(1),16)}
    const rgb=[c>>16,c>>8&255,c&255].map(q=>lin(Math.min(255,Math.round(q*t))))
    for(let j=0;j<3;j++){
     const a=k*10+j*3,b=k*9+j*3
     coords[b]=tris[a]/16;coords[b+1]=tris[a+2]/16;coords[b+2]=-tris[a+1]/16
     color.set(rgb,b)
     for(let axis=0;axis<3;axis++){min[axis]=Math.min(min[axis],coords[b+axis]);max[axis]=Math.max(max[axis],coords[b+axis])}
    }
   }
   cache.set(key,json.meshes.push({name:label,primitives:[{attributes:{POSITION:acc(coords,{min,max}),COLOR_0:acc(color)},material:0}]})-1)
  }
  const a=Math.PI*o.r/4
  let index=json.nodes.push({name:label+' · '+(i+1),mesh:cache.get(key),translation:[o.x/16,o.z/16,-o.y/16],rotation:[0,Math.sin(a),0,Math.cos(a)],scale:[o.sx,o.sz,o.sy],extras:{...o}})-1
  if(o.group&&(!indices||indices.size>1)){
   if(!groups.has(o.group)){const j=json.nodes.push({name:o.group,children:[]})-1;groups.set(o.group,j);json.scenes[0].nodes.push(j)}
   json.nodes[groups.get(o.group)].children.push(index)
  }else json.scenes[0].nodes.push(index)
 }
 if(!json.meshes.length)throw Error('没有可导出的模型')
 json.buffers.push({byteLength:length})
 const data=new TextEncoder().encode(JSON.stringify(json)),p=(data.length+3)&~3
 const res=new Uint8Array(28+p+length),dv=new DataView(res.buffer)
 ;[0x46546c67,2,res.length,p,0x4e4f534a].forEach((n,i)=>dv.setUint32(i*4,n,true))
 res.fill(32,20,20+p);res.set(data,20)
 dv.setUint32(20+p,length,true);dv.setUint32(24+p,0x004e4942,true)
 let ofs=28+p;for(let a of chunks){res.set(a,ofs);ofs+=a.length}
 return res
}
