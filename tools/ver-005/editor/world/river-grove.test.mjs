import assert from 'node:assert/strict'
import test from 'node:test'
import {riverRaster} from './river-art.mjs'
import {buildRiverMesh} from './river-mesh.build.mjs'

const meshes=await import('data:text/javascript;base64,'+Buffer.from(buildRiverMesh()).toString('base64'))
const kind='riv-grove'

test('each elm silhouette stays connected to its roots at all sizes and turns',()=>{
 for(let form=0;form<3;form++)for(let seed=0;seed<7;seed++)for(let turn=0;turn<4;turn++){
  const {width:w,buf,ox,oy}=riverRaster(meshes,{kind,form},turn,seed)
  const pending=[(oy-2)*w+ox]
  assert.ok(buf[pending[0]])
  while(pending.length){
   const k=pending.pop()
   if(!buf[k])continue
   buf[k]=0
   for(const i of [k-1,k+1,k-w,k+w])if(buf[i])pending.push(i)
  }
  assert.ok(!buf.some(Boolean),'detached leaf or root at '+[form,seed,turn])
 }
})

test('native elm colour clusters dominate isolated pixels, with independent bark and foliage',()=>{
 for(let seed=0;seed<7;seed++){
  const {width:w,img,buf}=riverRaster(meshes,{kind},0,seed)
  const pixels=new Uint32Array(img.buffer)
  const teal=riverRaster(meshes,{kind,partTints:{foliage:'#2a8381'}},0,seed)
  assert.deepEqual(teal.buf,buf)
  const dyed=new Uint32Array(teal.img.buffer)
  let leaves=0,isolated=0,interior=0
  for(let k=0;k<buf.length;k++){
   // Only count visible pixels affected by the independent crown dye.
   if(pixels[k]===dyed[k])continue
   leaves++
   const equal=[k-1,k+1,k-w,k+w].filter(i=>pixels[i]===pixels[k]).length
   if(!equal)isolated++
   if(equal===4)interior++
  }
  assert.ok(leaves>0&&interior>isolated*3,'noisy crown on seed '+seed)
  const bare={kind,hiddenParts:['foliage']}
  assert.deepEqual(riverRaster(meshes,bare,0,seed).img,
   riverRaster(meshes,{...bare,partTints:{foliage:'#2a8381'}},0,seed).img)
 }
})
