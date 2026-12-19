import assert from 'node:assert/strict'
import {fixedPixels} from '../public/fixed-races.mjs'
import {dirs,layers,W,H,ground} from '../public/human.mjs'
import {buildExport,frameFor,layout} from '../public/export.mjs'
import {tokenFor} from '../public/generations.mjs'
import {portrait} from '../public/snapshot.mjs'
import timing from '../public/host.json' with {type:'json'}
import fixed from '../../../nft/components/Race/fixed.json' with {type:'json'}
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

assert.deepEqual([W,H,ground],[32,42,40])
assert.throws(()=>fixedPixels(0))
assert.throws(()=>fixedPixels(12))
assert.deepEqual(fixed.items.map(t=>t.tokenId),[10])
let poses=0
for(const id of [10]){
 const token=tokenFor(1,id)
 const descriptor=fixed.items.find(t=>t.tokenId===id)
 const record=JSON.parse(readFileSync(new URL('../../../nft/components/'+descriptor.json.replace('#','%23'),import.meta.url)))
 assert.deepEqual(record.components,{race:{name:token.race,code:token.code}})
 assert.deepEqual(record.anchor,[16,40])
 for(const dir of dirs)for(const moving of [false,true]){
   for(let phase=0;phase<(moving?8:dir==='back'?2:9);phase++){
     const cell=fixedPixels(id,dir,phase,moving)
     assert.equal(cell.length,W*H)
     const key=dir+'-'+(moving?'walk':'idle')+'-'+phase
     const hash=createHash('sha256').update(JSON.stringify(cell)).digest('hex')
     assert.equal(hash,record.frameHashes[key],key)
     const rig=layers({gender:0,outfit:0},dir,phase,moving)
     const jaw=rig.face.findLastIndex(Boolean)>>5
     for(const index of Object.keys(cell)){
       assert(+index>=0&&+index<W*H)
       assert.match(cell[index],/^#[0-9a-f]{6}$/i)
     }
     // Body, fingers and steps use the exact rig silhouette below the chin.
     for(let k=(jaw+1)*W;k<W*H;k++)assert.equal(!!cell[k],!!rig.body[k],key+' at '+k)
     rig.face.forEach((_,k)=>assert(cell[k],key+' missing face pixel '+k))
     assert.deepEqual(frameFor({gender:1,hair:6,skin:3,hat:2,outfit:4},dir,phase,moving,token),cell)
     if(dir==='right'){
       const left=fixedPixels(id,'left',phase,moving)
       cell.forEach((c,i)=>assert.equal(left[i+W-1-2*(i%W)],c))
     }
     poses++
   }
 }
 const config=buildExport({},'json','right',2,true,timing,{},token)
 const data=JSON.parse(decodeURIComponent(config.href.split(',')[1]))
 assert.deepEqual(data.race,record.components.race)
 assert(data.fixed&&!data.hair&&!data.gender&&!data.outfit)
 assert.deepEqual(data.sheet.animations,layout({},timing).animations)
 const right=fixedPixels(id,'right')
 const {size,pixels}=portrait({},token.background,token)
 const top=size-35,left=Math.floor((size-W)/2)
 right.forEach((c,i)=>{if(i<W*35)assert.equal(pixels[(top+(i>>5))*size+left+i%W],c)})
}
console.log('PASS',poses,'race-only frames, pose masks, kit, profile crop and export')
