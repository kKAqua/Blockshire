import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {playerAction} from '../game/actions.mjs'
import {resolveScene,readInteraction} from '../game/world/index.mjs'
import {publishedDesign} from '../game/design.mjs'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const record=read('../../../deployments/84532/qa-002/manifest.json')
const {addresses:a,chainId,speed}=JSON.parse(record)
const valid=(target,method,...args)=>playerAction(a,{target,method,args})
test('player opens on the fixed Base Sepolia deployment and old bookmarks point to play',()=>{
  assert.equal(chainId,84532)
  assert.equal(speed,1)
  const hash=createHash('sha256').update(record).digest('hex')
  assert.ok(read('../game/session.mjs').includes("'manifest.json': '"+hash+"'"))
  assert.match(read('../../../contracts/ver-002/admin/player.html'),/url=\.\/play\//i)
  for(const p of ['../game/index.html','../game/game.mjs','../game/panels.mjs','../game/draw/markup.mjs']){
    assert.doesNotMatch(read(p),/\b(?:Round|Manifest|Preview)\b|River Market/)
  }
})
test('starter permissions are limited to the published contracts and exact test token amount',()=>{
  for(const token of ['MockUSDC','MockUSDT']){
    assert.ok(valid(token,'approve',a.Genesis,1000000n))
    assert.ok(valid('Genesis','activate',a[token],1000000n,1n))
    assert.ok(!valid(token,'approve',a.Workshop,1000000n))
    assert.ok(!valid(token,'approve',a.Genesis,1000001n))
  }
  assert.ok(!valid('Seed','approve',a.Genesis,1n))
  assert.ok(!valid('Seed','approve',a.Workshop,(1n<<256n)-1n))
  assert.ok(!valid('Genesis','transferOwnership',a.Marketplace))
  assert.ok(!valid('Items','setApprovalForAll',a.Genesis,true))
  assert.ok(valid('Items','setApprovalForAll',a.Marketplace,false))
  assert.ok(valid('Seed','approve',a.Homestead,5n*10n**18n))
})
test('scene requests cannot send calls or override equipped assets',()=>{
  const {project}=publishedDesign([])
  const gear={hero:0,house:2,region:0}
  assert.equal(resolveScene(project,gear,'farm-2-0').id,'farm-0-2')
  assert.equal(resolveScene(project,gear,'room-1-1').id,'room-2-0')
  assert.equal(readInteraction({action:'send',detail:{target:'Seed',method:'approve'}}),undefined)
  assert.equal(readInteraction({action:'plot',detail:{plot:9}}),undefined)
  assert.deepEqual(readInteraction({action:'plot',detail:{plot:0,method:'approve'}}),['plot',{plot:0}])
})
