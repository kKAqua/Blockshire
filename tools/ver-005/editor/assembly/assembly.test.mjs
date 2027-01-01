// Run with node --test assembly.test.mjs. No browser, fixtures or output files.
import test from 'node:test'
import assert from 'node:assert/strict'
import {install, catalogue, plans, instance, geometry, transform, compose, restore, render} from './solids.mjs'
import {selectSet, nudge, spin, duplicate, detach, rebuild, assemblies, addSet, glb} from './kit.mjs'
import harbor from './harbor.mjs'
import market from './market.mjs'
import tavern from './tavern.mjs'

for (const setup of [harbor, market, tavern]) install(setup)

function near(a,b,epsilon=1e-8){
  assert.ok(Number.isFinite(a) && Math.abs(a-b)<=epsilon, `${a} differs from ${b}`)
}
function packed(c){return Number.isInteger(c) && c>=0 && c<=0xffffff}

// Exercise each generator outside any scene. Check the primitive dimensions
// as well as the actual output, since an inverted box can have valid bounds.
function checkGeometry(o){
  const tag=o.kind+' seed '+o.seed
  const positive=(...sizes)=>assert.ok(sizes.every(v=>v>0 && Number.isFinite(v)),tag)
  catalogue.get(o.kind).make({
    box(x,y,z,w,d,h){positive(w,d,h)},
    cyl(x,y,z,r,h){positive(r,h)},
    beam(a,b,w){positive(w,Math.hypot(...a.map((v,i)=>v-b[i])))},
    face(vertices){assert.ok(vertices.length>=3,tag)},
    glow(x,y,z,r){positive(r)}
  },o.seed)
  const {tris,lo,hi,lights}=geometry(o)
  assert.ok(tris.length>0 && tris.length%10===0 && tris.every(Number.isFinite),tag)
  const min=[Infinity,Infinity,Infinity], max=min.map(n=>-n)
  for(let i=0;i<tris.length;i+=10){
    for(let j=0;j<9;j++){
      const k=j%3,v=tris[i+j]
      min[k]=Math.min(min[k],v)
      max[k]=Math.max(max[k],v)
    }
    const x=tris[i+3]-tris[i],y=tris[i+4]-tris[i+1],z=tris[i+5]-tris[i+2]
    const u=tris[i+6]-tris[i],v=tris[i+7]-tris[i+1],w=tris[i+8]-tris[i+2]
    if(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)<1e-10)assert.fail(tag+' degenerate triangle '+i/10)
    if(!packed(tris[i+9]))assert.fail(tag+' invalid color')
  }
  assert.deepEqual(lo,min,tag)
  assert.deepEqual(hi,max,tag)
  positive(...hi.map((n,i)=>n-lo[i]))
  for(const lamp of lights)assert.ok(lamp.every(Number.isFinite) && lamp[3]>0 && packed(lamp[4]) && lamp[5]>0,tag)
}

test('independent catalogue and template variants have valid 3D geometry',()=>{
  for(const id of ['street','harbor','festival','plaza','tavern','cabin','hall'])assert.ok(plans.has(id),id)
  const checked=new Set()
  function check(o){
    assert.ok(Number.isInteger(o.seed) && o.seed>=0 && o.seed<=9999,o.kind)
    const key=o.kind+'/'+o.seed
    if(checked.has(key))return
    checkGeometry(o)
    checked.add(key)
  }
  for(const [kind,p] of catalogue){
    assert.ok(p.name && p.group && p.kind===kind,kind)
    for(const seed of [0,73,9999])check({...instance(kind),seed})
  }
  for(const id of plans.keys())compose(id).objects.forEach(check)
})

for(const [id,plan] of plans)test(id+' saves and rebuilds at all four yaws',()=>{
  const doc=compose(id), saved=JSON.stringify(doc), copy=rebuild(saved)
  assert.ok(doc.objects.length)
  assert.deepEqual(restore(saved),doc)
  assert.deepEqual(copy,doc)
  assert.notEqual(copy.objects[0],doc.objects[0])
  const views=new Set()
  for(let turn=0;turn<4;turn++){
    const v={yaw:turn*Math.PI/2}
    const a=render(doc,v),b=render(copy,v)
    assert.equal(a.width,plan.width)
    assert.equal(a.height,plan.height)
    assert.equal(a.rgba.length,plan.width*plan.height*4)
    assert.equal(a.ids.length,plan.width*plan.height)
    assert.equal(a.zbuffer.length,a.ids.length)
    assert.ok(a.triCount>0 && a.zbuffer.every(Number.isFinite))
    assert.ok(a.ids.some(i=>i>=0) && a.ids.every(i=>i===-1 || doc.objects[i]?.visible))
    // Compare actual bytes, including the picking and depth buffers.
    for(const key of ['rgba','ids','zbuffer']){
      const bytes=t=>Buffer.from(t.buffer,t.byteOffset,t.byteLength)
      assert.ok(bytes(a[key]).equals(bytes(b[key])),key+' mismatch at turn '+turn)
    }
    assert.equal(a.triCount,b.triCount)
    views.add(Buffer.from(a.rgba).toString('base64'))
  }
  assert.equal(views.size,4,'camera yaw must change the rendered image')
  assert.equal(JSON.stringify(doc),saved,'render mutated the layout')
})

// Decode the GLB independently. All offsets below refer to the binary chunk,
// never the start of the file or the backing buffer of a sliced typed array.
function decode(bytes){
  const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  assert.equal(b.readUInt32LE(0),0x46546c67)
  assert.equal(b.readUInt32LE(4),2)
  assert.equal(b.readUInt32LE(8),b.length)
  const end=20+b.readUInt32LE(12)
  assert.equal(b.readUInt32LE(16),0x4e4f534a)
  assert.equal(end%4,0)
  const json=JSON.parse(b.toString('utf8',20,end))
  assert.equal(json.asset.version,'2.0')
  assert.equal(b.readUInt32LE(end+4),0x004e4942)
  const bin=b.subarray(end+8)
  assert.equal(b.readUInt32LE(end),bin.length)
  assert.equal(bin.length%4,0)
  assert.deepEqual(json.buffers,[{byteLength:bin.length}])
  const data=json.accessors.map(a=>{
    const v=json.bufferViews[a.bufferView], start=v.byteOffset??0, offset=a.byteOffset??0
    assert.equal(v.buffer,0)
    assert.equal(v.byteStride??12,12)
    assert.equal(a.type,'VEC3')
    assert.equal(a.componentType,5126)
    assert.ok(Number.isInteger(a.count) && a.count>0)
    assert.ok(start>=0 && offset>=0 && (start+offset)%4===0)
    assert.ok(start+v.byteLength<=bin.length && offset+a.count*12<=v.byteLength)
    const arr=new Float32Array(bin.buffer,bin.byteOffset+start+offset,a.count*3)
    assert.ok(arr.every(Number.isFinite))
    return arr
  })
  return {json,data}
}
function inspect(doc,indices=null){
  const {json:j,data}=decode(glb(doc,indices))
  const expected=doc.objects.filter((o,i)=>indices?indices.has(i):o.visible)
  const seen=new Set(), meshes=new Set(), leaves=[]
  function visit(index,parent){
    assert.ok(j.nodes[index] && !seen.has(index),'dangling or repeated node')
    seen.add(index)
    const n=j.nodes[index]
    if(n.mesh===undefined){
      assert.ok(n.children.length)
      for(const i of n.children)visit(i,n.name)
    }else{
      if(parent)assert.equal(n.extras.group,parent)
      leaves.push(index)
    }
  }
  j.scenes[j.scene].nodes.forEach(i=>visit(i))
  assert.equal(seen.size,j.nodes.length)
  assert.equal(leaves.length,expected.length)
  leaves.sort((a,b)=>a-b).forEach((index,k)=>{
    const n=j.nodes[index], o=expected[k], mesh=j.meshes[n.mesh]
    assert.deepEqual(n.extras,o)
    assert.deepEqual(n.scale,[o.sx,o.sz,o.sy])
    const {POSITION,COLOR_0}=mesh.primitives[0].attributes
    const p=data[POSITION], colors=data[COLOR_0], boundary=j.accessors[POSITION]
    const {tris}=geometry(o)
    if(!meshes.has(n.mesh)){
      meshes.add(n.mesh)
      assert.equal(p.length,tris.length/10*9)
      assert.equal(colors.length,p.length)
      assert.ok(colors.every(c=>c>=0 && c<=1))
      const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x)
      for(let i=0;i<p.length;i+=3){
        const t=i+Math.floor(i/9)
        for(let c=0;c<3;c++){
          const source=c===0?tris[t]:c===1?tris[t+2]:-tris[t+1]
          if(p[i+c]!==Math.fround(source/16))assert.fail(o.kind+' incorrect mesh coordinates')
          min[c]=Math.min(min[c],p[i+c]);max[c]=Math.max(max[c],p[i+c])
        }
      }
      for(let c=0;c<3;c++){near(boundary.min[c],min[c]);near(boundary.max[c],max[c])}
    }
    // Rotate the first triangle directly with the decoded quaternion. Compare
    // its world coordinates to the editor's Z-up transform, converted to Y-up.
    const q=n.rotation, map=transform(o)
    assert.equal(q.length,4)
    near(Math.hypot(...q),1)
    near(q[0],0);near(q[2],0)
    const cos=1-2*q[1]*q[1], sin=2*q[1]*q[3]
    for(let i=0;i<9;i+=3){
      const u=p[i]*n.scale[0],v=p[i+1]*n.scale[1],w=p[i+2]*n.scale[2]
      const [x,y,z]=map(tris[i],tris[i+1],tris[i+2])
      near(n.translation[0]+cos*u+sin*w,x/16,1e-5)
      near(n.translation[1]+v,z/16,1e-5)
      near(n.translation[2]-sin*u+cos*w,-y/16,1e-5)
    }
  })
  assert.equal(meshes.size,j.meshes.length)
  return j
}

test('all scene exports decode to finite meshes and preserve world transforms',()=>{
  for(const id of plans.keys())inspect(compose(id))
})

test('cross-template groups center, duplicate, turn, detach and export independently',()=>{
  const doc=compose('cabin')
  const src=assemblies('hall','plaza').find(a=>a.objects.some(o=>o.x!==a.objects[0].x || o.y!==a.objects[0].y))
  const saved=JSON.stringify(src.objects)
  const start=addSet(doc,src.objects,-17,35),group=selectSet(doc,start,true)
  assert.equal(group.size,src.objects.length)
  const avg=(set,key)=>[...set].reduce((v,i)=>v+doc.objects[i][key],0)/set.size
  near(avg(group,'x'),-17);near(avg(group,'y'),35)
  const before=JSON.stringify(doc.objects)
  const first=duplicate(doc,group,9,-4),copy=selectSet(doc,first,true)
  assert.equal(copy.size,group.size)
  assert.ok([...copy].every(i=>!group.has(i)))
  assert.equal(selectSet(doc,first,false).size,1)
  nudge(doc,copy,0,0,7)
  spin(doc,copy,1)
  const cx=-8,cy=31
  for(const [k,i] of [...copy].entries()){
    const o=doc.objects[i],a=doc.objects[start+k]
    near(o.x,cx-(a.y-4-cy))
    near(o.y,cy+(a.x+9-cx))
    near(o.z,a.z+7)
    near(o.r,(a.r+1)%4)
  }
  const o=doc.objects[first]
  Object.assign(o,{sx:1.25,sy:.65,sz:1.75,paint:'#a4327d'})
  for(const turn of [0,1,2,3]){
    o.r=turn
    inspect(doc,copy)
  }
  detach(doc,copy)
  for(const i of copy)assert.deepEqual(selectSet(doc,i,true),new Set([i]))
  assert.equal(JSON.stringify(src.objects),saved)
  assert.equal(JSON.stringify(doc.objects.slice(0,first)),before)
  assert.deepEqual(rebuild(JSON.stringify(doc)),doc)
  const solo=inspect(doc,new Set([first]))
  assert.equal(solo.nodes.length,1)
  o.visible=false
  inspect(doc)
})

test('malformed layouts and empty mesh selections are rejected',()=>{
  const {id,version,objects:[o]}=compose('plaza')
  const doc={id,version,objects:[o]}
  for(const invalid of ['{',null,{}, {...doc,id:'?'},{...doc,version:-1},{...doc,objects:{}},
    {...doc,objects:Array(3000).fill(o)}])assert.throws(()=>rebuild(invalid))
  for(const bad of [null,{kind:'?'},{x:NaN},{z:Infinity},{y:10001},{r:'1'},{seed:NaN},{seed:-1},{seed:.1},{r:1.5},
      {sx:0},{sy:-1},{sz:11},{group:[]},{group:'a'.repeat(101)},{paint:'red'},{paint:'#12345g'}]){
    const invalid={...doc,objects:[bad===null?null:{...o,...bad}]}
    assert.throws(()=>restore(invalid))
    assert.throws(()=>rebuild(invalid))
  }
  assert.throws(()=>glb(doc,new Set()))
  assert.throws(()=>glb({...doc,objects:[{...o,visible:false}]}))
})

test('primitive-level editing preserves source geometry and survives JSON/GLB export',async()=>{
 const {units}=await import('./solids.mjs')
 const {splitUnit}=await import('./kit.mjs')
 for(const kind of catalogue.keys()){
  const model=instance(kind),parts=units(model),orig=geometry(model)
  let cursor=0,lamps=0
  for(let piece=0;piece<parts.length;piece++){
   const sub=geometry({...model,piece})
   assert.ok(!sub.tris.some((n,i)=>n!==orig.tris[cursor+i]),kind)
   cursor+=sub.tris.length;lamps+=sub.lights.length
  }
  assert.equal(cursor,orig.tris.length)
  assert.equal(lamps,orig.lights.length)
 }
 const doc=compose('cabin')
 const ix=doc.objects.findIndex(o=>o.kind==='h_eastTiles')
 const before=render(doc),n=splitUnit(doc,ix)
 assert.ok(n>2)
 const result=rebuild(JSON.stringify(doc))
 assert.deepEqual(render(result).rgba,before.rgba)
 const index=new Set([ix])
 const cell=result.objects[ix+1],prev=JSON.stringify(cell)
 spin(result,index);detach(result,index);nudge(result,index,2,3,4)
 assert.equal(JSON.stringify(cell),prev)
 assert.ok(glb(result,index).length>200)
 assert.throws(()=>splitUnit(result,ix))
 for(const piece of [-1,.5,900000])assert.throws(()=>restore({...doc,objects:[{...cell,piece}]}))
})
