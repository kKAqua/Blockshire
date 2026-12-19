import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {playerAction} from '../game/actions.mjs'
import {resolveScene,readInteraction} from '../game/world/index.mjs'
import {publishedDesign} from '../game/design.mjs'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const a=Object.fromEntries(['Genesis','MockUSDC','MockUSDT','Seed','Homestead','Workshop','Marketplace','OfficialStore','Wildlife']
  .map((key,i)=>[key,'0x'+(i+1).toString().repeat(40)]))
const valid=(target,method,...args)=>playerAction(a,{target,method,args})
test('player cannot fall back to older addresses and requires a verified Ver. 003 deployment',()=>{
  const session=read('../game/session.mjs')
  assert.match(session,/'manifest.json': '__MANIFEST_SHA256__'/)
  assert.match(session,/'data.json': '__DATA_SHA256__'/)
  assert.match(session,/m.chainId===84532 && m.speed===10 && m.tag==='ver-003-rc4' && m.receipts.length===17/)
  assert.doesNotMatch(session,/ver-002|qa-002|[0-9a-f]{64}/)
  const gateway=read('../../../contracts/ver-003/admin/player.html')
  assert.match(gateway,/publicRound\(await response.json\(\)\)/)
  assert.match(gateway,/location\.replace\('\.\/play\/'\)/)
  assert.doesNotMatch(gateway,/location\.replace\(['"][^'"]*ver-002/)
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

test('the wallet only receives expansion, tool and rainy streak calls with valid arguments',()=>{
  for(const id of [7002,7003,7004,7005,7006])assert.ok(valid('Workshop','claimToolAt',2n,id))
  assert.ok(!valid('Workshop','claimToolAt',2n,7007))
  assert.ok(!valid('Workshop','drawWater',7006))
  const unit=10n**18n
  for(const fee of [2n*unit,7n*unit,10n*unit])assert.ok(valid('Wildlife','clearDeadAnimalAt',2,2,fee))
  for(const args of [[0,3,2n*unit],[3,0,2n*unit],[0,0,unit],[0,0,11n*unit],[0,0,2n*unit+1n],[0,0]])
    assert.ok(!valid('Wildlife','clearDeadAnimalAt',...args))
  assert.ok(valid('Homestead','harvest',8))
  assert.ok(!valid('Homestead','harvest',9))
  assert.ok(!valid('Workshop','drawWater',7004))
  assert.ok(valid('Workshop','unlockPlot',1,550n))
  assert.ok(valid('Workshop','unlockPen',0,350n))
  assert.ok(!valid('Workshop','unlockPlot',0,550n))
  assert.ok(!valid('Workshop','unlockPlot',9,550n))
  assert.ok(!valid('Workshop','unlockPen',3,350n))
  assert.ok(!valid('Workshop','unlockPen',2,-1n))
  assert.ok(valid('NpcBoard','recordRain'))
  assert.ok(!valid('NpcBoard','recordRain',1n))
})

test('only price-checked seed and animal purchases enter player requests',()=>{
  const unit=10n**18n
  assert.ok(valid('Homestead','buyAtPrice',3000,1,5n*unit))
  assert.ok(valid('Wildlife','buyAnimalAtPrice',10,105n*unit))
  assert.ok(!valid('Homestead','buy',3000,1))
  assert.ok(!valid('Wildlife','buyAnimal',0))
  assert.ok(!valid('Homestead','buyAtPrice',3000,1,0n))
  assert.ok(!valid('Homestead','buyAtPrice',3000,2,10n*unit))
  assert.ok(!valid('Homestead','buyAtPrice',3016,1,10n*unit))
  assert.ok(!valid('Wildlife','buyAnimalAtPrice',11,10n*unit))
  assert.ok(!valid('Wildlife','buyAnimalAtPrice',3,12n*unit+1n))
  assert.ok(!valid('FarmBalance','setBreed',0))
})

test('crafting binds a real crop or animal product and a positive material count',()=>{
  assert.ok(valid('Workshop','craftAtCost',2n,4015n,1n))
  assert.ok(valid('Workshop','craftAtCost',2n,6010n,12n))
  assert.ok(!valid('Workshop','craftAtCost',2n,6001n,0n))
  assert.ok(!valid('Workshop','craftAtCost',2n,5000n,3n))
  assert.ok(!valid('Workshop','craftAt',2n,4000n))
})
