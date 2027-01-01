import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import published from '../../../../frontend/ver-005/game/design/published.mjs'
import {actors} from './estate-art.mjs'
import {advancePose,unproject} from './renderer.mjs'
import {genesisPose,drawTracks} from './genesis-motion.mjs'

// Both renderers read the same files. Check against the original sheets too,
// so an accidental asset replacement cannot make both renderers agree.
const sheets=[
 'a4af84259fd816885c0affea05cd40dc77807509a268f40db1a5814b62828068', // aqua
 'ba6f5017f04c208793eec7607277eedd6ee2adf02620e17f3fe517e83c6c8562', // elowen
 '3ac51db0ab9535dfd46a5f0dd68839fe6c9d2e3c15e78c10ab55c840ea59fc7a', // kael
 '8786a3f71462a8431c576f826c3ed0ae12686a17ed0ecfcdbe063a081de9318f', // luna
 '82dd4cf28e6fc0c9cdeb6d54a75b32fae83c1bae24ad5a640cde390cb3677297', // orion
 '13293ed1682fb50ebadc029bee9f6d313da1c8d746e5d46ddf062b6b7b2bb433', // nyx
 'e4b6d0fd56873ebc9e7ac9e55fc2082a8a2919f303cde4be1792ba1915157b99', // flint
 '4d90d75edbb0098c8102cab0c8e86794104d68ecb31cdd0b2e48df37eadffe50', // marina
 'd625bbcab2ae66d2e496c992829ab0987f395100cc2c2dcc99ebd3c3955301fb', // fenrir
 '2bbee6af95f0b68ee4b2dfb4784c63713198a61f735b936290ca6276fc761b38', // flora
 'b61fe5bc7ec4f81574fca18d58866cfd689802557864bea61810b6ade4031445', // zero
 '9804ad83ce1801d91acb217877fc5d2ca8463ef32740bceb08c06f1453e92ca0', // yuki
 'feafa766ec2c2bbe76a3334af72dd3587289967623b7c57e5e95a15297880aaf', // void
]

test('all 13 editor sheets use the published cells, sole anchors and idle/walk timelines',()=>{
 assert.equal(actors.length,13)
 for(const [id,name] of actors.entries()){
  const {sheet,cell:[w,h],anchor:[ax,ay],clips}=published.cast[id]
  assert.equal(sheet,'qa-002/characters/'+name.toLowerCase()+'/'+id+'-sheet.png')
  const data=readFileSync(new URL('../../../editor/art/'+sheet,import.meta.url))
  assert.equal(createHash('sha256').update(data).digest('hex'),sheets[id],name+' original sheet')
  for(const [r,face] of ['front','left','back','right'].entries()){
   for(const moving of [true,false]){
    const {distance,length,stops}=clips[face+(moving?'-walk':'-idle')]
    if(moving)assert.equal(stops.length,8)
    let start=0
    for(const [sx,sy,end] of stops){
     const phase=(start+end)/2
     assert.deepEqual(genesisPose(id,r,moving,distance?0:phase,distance?phase:0),{w,h,ax,ay,sx,sy})
     assert.ok(sx>=0&&sy>=0&&sx+w<=data.readUInt32BE(16)&&sy+h<=data.readUInt32BE(20))
     start=end
    }
    assert.deepEqual(genesisPose(id,r,moving,length,length),genesisPose(id,r,moving))
    assert.deepEqual(genesisPose(id,r,moving,819,33,true),genesisPose(id,r,false))
   }
  }
 }
})

test('normal walk has distinct side and front cadences, while Zero advances on stride only',()=>{
 for(let i=0;i<8;i++){
  const sx=(2+i)*32
  assert.equal(genesisPose(0,1,true,75*i+1).sx,sx)
  assert.equal(genesisPose(0,0,true,62000/(8*78.38)*i+1).sx,sx)
  assert.equal(genesisPose(10,2,true,7500,7.75*i).sx,(2+i)*40)
 }
 assert.equal(genesisPose(0,3,true,75).sx,96)
 assert.equal(genesisPose(0,2,true,75).sx,64)
 assert.equal(genesisPose(0,0,false,800).sy,168)
 assert.equal(genesisPose(10,2,true,670,62).sx,80)
})

test('displacement after collision determines screen direction and stride at every camera rotation',()=>{
 for(let r=0;r<4;r++){
  const player={r:0}
  for(const [x,y,face] of [[0,5,0],[-4,3,1],[0,-5,2],[4,-3,3],[3,-4,2]]){
   advancePose(player,...unproject(x,y,r),r)
   assert.equal((player.r+r)%4,face)
  }
  const still={...player}
  advancePose(player,0,0,r)
  assert.deepEqual(player,still)
  assert.equal(player.stride,25)
 }
})

test('market dust, farm and coast motes, and snow footprints have separate lifetimes',()=>{
 for(const [id,style,duration,color,n] of [
  ['market','town',400,'#f9cd86',2],['farm-0-0','meadow',660,'#f7e7a2',1],
  ['farm-1-2','meadow',660,'#fef6bf',1],['ranch-2','meadow',4000,'#859bb9',2]
 ]){
  const dots=[],g={save(){},restore(){},fillRect(...args){dots.push([this.fillStyle,...args])}}
  const render=time=>drawTracks(g,{id,style},[{x:2,y:3,time:0,side:1}],(x,y)=>[x*8,y*8],2,time)
  render(duration/2)
  assert.equal(dots.length,n)
  assert.equal(dots[0][0],color)
  render(duration)
  assert.equal(dots.length,n)
 }
})
