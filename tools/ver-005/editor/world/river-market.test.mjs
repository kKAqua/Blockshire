import test from 'node:test'
import assert from 'node:assert/strict'
import {marketMap} from './river-market.mjs'
import {riverParts,riverModels} from './river-models.mjs'
import {buildRiverMesh} from './river-mesh.build.mjs'
import {riverRaster} from './river-art.mjs'
import {hero,reach,nearby,idx,appearance,copyLook,validate} from './world.mjs'

const meshes=await import('data:text/javascript;base64,'+Buffer.from(buildRiverMesh()).toString('base64'))

test('market paths connect every shop, farm, landmark and dialogue across the bridge',()=>{
 const m=marketMap(),graph=reach(m,hero(m))
 const destinations=m.objs.filter(o=>o.target)
 assert.deepEqual(destinations.map(o=>o.target).sort(),[
  'farm-0-0','farm-1-0','farm-2-0','fishery-0','forge-0','furnisher-0','tailor-0','tavern-0'
 ])
 assert.deepEqual(m.objs.filter(o=>o.landmark).map(o=>o.landmark).sort(),['bridge','camp','news','stalls','trade'])
 assert.ok(Object.keys(riverModels).every(kind=>m.objs.some(o=>o.kind===kind&&!o.locked)))
 for(const o of m.objs.filter(o=>o.target||o.landmark||o.text||o.panel)){
  const path=nearby(m,graph,o)
  assert.ok(path,o.name)
  if(o.target==='fishery-0')assert.ok(path.some(p=>m.tiles[idx(m,p.x,p.y)]==='s'))
 }
})

test('per-component dyes and switches round trip independently through project and preset data',()=>{
 const m=marketMap(),a=m.objs.find(o=>o.kind==='riv-tavern'),b={...a,id:-1}
 for(const o of m.objs)o.target=''
 a.hiddenParts=['chimney'];a.partTints={roof:'#088a98'};a.partOffsets={roof:[-24,12,24]}
 const project={format:'blockshire.world.005',maps:[m],start:m.id,presets:[{...appearance(a),name:'青瓦'}]}
 const restored=validate(JSON.parse(JSON.stringify(project)),true)
 assert.deepEqual(restored.presets,project.presets)
 assert.equal(copyLook(a,b),true)
 b.hiddenParts.push('roof');b.partTints.roof='#c12454';b.partOffsets.roof[0]=5
 assert.deepEqual(a.hiddenParts,['chimney'])
 assert.deepEqual(a.partTints,{roof:'#088a98'})
 assert.deepEqual(a.partOffsets,{roof:[-24,12,24]})
 for(const invalid of [{roof:[25,0,0]},{fire:[0,0,0]},{roof:[0,-1.5,0]},{roof:[0,0]}]){
  a.partOffsets=invalid
  assert.throws(()=>validate(project))
 }
 delete a.partOffsets
 a.partTints.fire='#dddddd'
 assert.throws(()=>validate(project))
})

test('built workshop meshes and ornaments retain a pickable base with all parts off',()=>{
 for(const kind of Object.keys(riverModels)){
  const keys=riverParts({kind}).map(([key])=>key)
  const full=riverRaster(meshes,{kind}),base=riverRaster(meshes,{kind,hiddenParts:keys},1)
  for(const s of [full,base]){
   assert.ok(s.width>0&&s.height>0&&s.boxes>0,kind)
   assert.equal(s.buf.length,s.width*s.height)
   assert.ok(s.buf.some(Boolean),kind)
   assert.ok(Number.isFinite(s.ax)&&Number.isFinite(s.ay),kind)
  }
  assert.ok(base.boxes<full.boxes,kind)
 }
})

test('a roof dye affects paint only, a cut removes solids, and hidden spouts stop animating',()=>{
 const kind='riv-tavern',a=riverRaster(meshes,{kind})
 const b=riverRaster(meshes,{kind,partTints:{roof:'#d53565'}})
 assert.deepEqual(a.buf,b.buf)
 assert.ok(a.img.some((n,i)=>n!==b.img[i]))
 const cut=riverRaster(meshes,{kind,slice:42})
 assert.equal(cut.top,42)
 assert.ok(cut.boxes<a.boxes&&!cut.animate)
 assert.equal(typeof riverRaster(meshes,{kind:'riv-spring'}).animate,'function')
 assert.equal(riverRaster(meshes,{kind:'riv-spring',hiddenParts:['spouts']}).animate,null)
})

test('all market parts move in local mesh space, including nested roof and storey details',()=>{
 // Inspect a vertex from every transformed group before the depth pass.
 function inspect(kind,partOffsets){
  const vertices=new Map()
  const recorder={...meshes,projectModel(geometry,options){
   for(const [[point],,,parent,part] of geometry.faces){
    const key=parent+'/'+part
    if(!vertices.has(key))vertices.set(key,point)
   }
   return meshes.projectModel(geometry,options)
  }}
  riverRaster(recorder,{kind,partOffsets})
  return vertices
 }
 for(const kind of Object.keys(riverModels)){
  const parts=riverParts({kind}).map(([key])=>key)
  const offsets=Object.fromEntries(parts.map((key,i)=>[key,[i+1,24,-17]]))
  const base=inspect(kind),moved=inspect(kind,offsets)
  const sampled=new Set()
  for(const [key,point] of base){
   const expected=[...point]
   for(const part of new Set(key.split('/'))){
    if(!offsets[part])continue
    sampled.add(part)
    for(let axis=0;axis<3;axis++)expected[axis]+=offsets[part][axis]
   }
   assert.deepEqual(moved.get(key),expected,kind+' '+key)
  }
  assert.deepEqual(sampled,new Set(parts),kind)
 }
})

test('lights, motion and picking follow displaced parts through turns, cuts and visibility',()=>{
 const kind='riv-votive',partOffsets={flames:[24,16,-18]}
 for(let turn=0;turn<4;turn++){
  const base=riverRaster(meshes,{kind},turn)
  const moved=riverRaster(meshes,{kind,partOffsets},turn)
  const a=(45+90*turn)*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
  const [x,y]=moved.lights[0]
  assert.ok(Math.abs(x-base.lights[0][0]-(24*c+18*s))<1e-6)
  assert.ok(Math.abs(y-base.lights[0][1]-((24*s-18*c)*.5-16*Math.sqrt(.75)))<1e-6)
  assert.ok(moved.buf[moved.ox+Math.round(x)+(moved.oy+Math.round(y))*moved.width])
  const sparks=[]
  moved.animate({globalAlpha:1,fillRect:(x,y)=>sparks.push([x,y])},-moved.ox,-moved.oy,1,500)
  assert.equal(sparks[0][0],Math.round(x))
  assert.ok(Math.abs(sparks[0][1]-y)<3)
 }
 const clipped=riverRaster(meshes,{kind,partOffsets,slice:12})
 const hidden=riverRaster(meshes,{kind,partOffsets,hiddenParts:['flames']})
 assert.equal(clipped.animate,null)
 assert.deepEqual(clipped.lights,[])
 assert.deepEqual(clipped.buf,hidden.buf)
})

test('all default market models keep compact material ramps and exact pick silhouettes at four rotations',()=>{
 for(const kind of Object.keys(riverModels))for(let turn=0;turn<4;turn++){
  const {img,buf}=riverRaster(meshes,{kind},turn)
  const colors=new Set(new Uint32Array(img.buffer,img.byteOffset,buf.length))
  colors.delete(0)
  assert.ok(colors.size>1&&colors.size<=64,kind+' turn '+turn+' colors '+colors.size)
  assert.ok(buf.every((key,i)=>Boolean(key)===Boolean(img[i*4+3])),kind+' turn '+turn)
 }
})
