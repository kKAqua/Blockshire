import test from 'node:test'
import assert from 'node:assert/strict'
import {project} from './renderer.mjs'
import {framing,walkFrame,shorten,clearLine} from './play-motion.mjs'

const town={id:'market',style:'town',n:20}
const farm={id:'farm-0-0',style:'meadow',n:20}
const shop={id:'forge-0',style:'model',n:24}
const open=Array(400).fill(true)
const actor=()=>({x:9,y:9,stride:0,tracks:[]})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
test('004 native-pixel camera scales, independent of grid size',()=>{
 for(const [w,h,z,q] of [[1440,900,1800/941,1440/533],[390,844,1688/1190,390/210]]){
  near(framing(town,w,h).zoom,z)
  near(framing({...farm,n:90},w,h).zoom,q)
  assert(framing(shop,w,h).zoom>=2.30)
  assert(framing({id:'room-0-0',style:'model'},w,h).zoom>=2.4)
 }
})
test('screen-space movement has equal pace, frame-rate independent stride and facing after rotation',()=>{
 for(const [dx,dy,face] of [[1,0,3],[-1,0,1],[0,-1,2],[0,1,0]])for(const r of [0,1,2,3])for(const fps of [30,120]){
  const a=actor()
  for(let i=0;i<fps/2;i++)walkFrame(a,farm,open,[],r,{dx,dy},1/fps,1000*i/fps)
  const [x,y]=project(a.x-9,a.y-9,r)
  near(x,44*dx);near(y,44*dy)
  near(a.stride,44);assert.equal((a.r+r)%4,face)
  assert.equal(a.moving,true)
  assert.equal(a.tracks.length,4)
  walkFrame(a,farm,open,[],r,{},1/fps,5000)
  assert.equal(a.moving,false);assert.equal(a.tracks.length,0)
 }
})
test('automatic travel keeps its frame budget through turns and lands exactly once',()=>{
 const a=actor(),path=[{x:10,y:9},{x:10,y:10},{x:11,y:10}]
 walkFrame(a,town,open,path,0,{},.15,150)
 assert.equal(path.length,2);assert(a.y>9);near(a.stride,139*.15)
 for(let i=2;i<=4;i++)walkFrame(a,town,open,path,0,{},.15,150*i)
 assert.equal(path.length,0);near(a.x,11);near(a.y,10);assert.equal(a.moving,false)
})
test('shortcutting and keyboard motion cannot cut through blocked corners or through water',()=>{
 const a=actor(),end={x:10,y:8},route=[{x:10,y:9},end]
 const pass=open.slice();pass[8*20+9]=false
 assert.deepEqual(shorten(a,route,town,open),[end])
 assert.deepEqual(shorten(a,route,town,pass),route)
 assert.equal(clearLine(a,end,town,pass),false)
 pass[9*20+10]=false
 for(let i=0;i<12;i++)walkFrame(a,town,pass,[],0,{dx:1,dy:0,run:true},.08,80*i)
 assert.equal(Math.round(a.x),9);assert.equal(Math.round(a.y),9);assert(!a.moving)
 assert(!clearLine(a,{x:9,y:8},town,pass))
 assert(!clearLine(a,{x:-1,y:9},town,pass))
})
