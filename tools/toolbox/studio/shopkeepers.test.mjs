import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {makeStaff,clerkFrame} from '../../../scripts/building-staff.mjs'

const read=name=>readFileSync(new URL('./buildings/'+name+'.js',import.meta.url),'utf8')
const src=['core','shops','inn','workshops','rooms','path','plaza'].map(read).join('\n')
const ctx={putImageData(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})}
const {sites,roomPlan,siteModel,renderSite,roomStops,walkable,route,hostHit,paintHost,clerkPixels}=runInNewContext(
 src+'\n;({sites,roomPlan,siteModel,renderSite,roomStops,walkable,route,hostHit,paintHost,clerkPixels})',
 {Math,atob,ImageData:class{},document:{createElement:()=>({getContext:()=>ctx})},matchMedia:()=>({matches:false}),makeWishingPool:()=>({})})

test('all five staff strips preserve the Character Studio costumes and every idle pose',()=>{
 assert(read('inn').includes(makeStaff()),'Refresh the character strips using node scripts/building-staff.mjs')
 for(const id of ['smithyard','forge','fishery','furnisher','tailor']){
   const strip=clerkPixels(id)
   assert.equal(strip.length,9)
   for(const [f,frame] of strip.entries()){
     const rgba=Buffer.alloc(32*42*4)
     clerkFrame(id,f).forEach((c,k)=>{if(c)rgba.writeUInt32BE(parseInt(c.slice(1)+'ff',16),4*k)})
     assert(Buffer.from(frame).equals(rgba),id+' pose '+f)
   }
 }
})

test('a shopkeeper occupies only the public floor and leaves a reachable visitor spot at each angle',()=>{
 for(const site of sites.filter(s=>!s.small))for(let turn=0;turn<4;turn++){
   const room=siteModel(site,'ground',turn)
   const {pos,target}=room.host
   const stop=roomStops(room).at(-1)
   assert.equal(stop.kind,site.id==='tavern'?'maid':'merchant')
   assert.deepEqual(stop.target,target)
   assert(!walkable(...pos,room))
   assert(walkable(...target,room))
   assert(!siteModel(site,'upper',turn).host)
   assert(!siteModel(site,'ground',turn,true).host)
   for(const point of [roomPlan.entry,roomPlan.bottom]){
     assert.deepEqual(route(point,target,room).at(-1),target)
     assert.deepEqual(route(target,point,room).at(-1),point)
   }
 }
})

test('merchant silhouettes are clear of display furniture from the arrival camera',()=>{
 for(const site of sites.filter(s=>!s.small)){
   const v=renderSite(site,'ground',0,{fit:true,w:936,h:750})
   const [x,z]=v.host.pos
   assert(hostHit(v,v.V([x,16,z])))
   assert(!hostHit(v,v.V([x+50,16,z])))
   for(const [time,pose] of [[0,0],[80/60,8]]){
     paintHost(v,time,false)
     assert.equal(v.pose,pose)
     const {mask,pitch}=v.staffPixels
     assert(mask.reduce((a,b)=>a+b,0)>275*pitch*pitch,site.id+' clipped staff')
   }
   paintHost(v,80/60,true)
   assert.equal(v.pose,0)
 }
})
