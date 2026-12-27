import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {draftPreview,applyDemo,questRoom,questPreset,seed} from './model.mjs'
import {operatingSnapshot} from './workspace.mjs'

const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const sandbox=()=>draftPreview({plan:read('../config/genesis.dashboard.json'),
  rows:read('./catalog.json').map(([collection,id,category,name,zh])=>({collection,id,category,name,zh}))})

test('the preset changes limits only and never overwrites paid or held rewards',()=>{
  const s=sandbox(),b=s.questBudget
  assert.deepEqual(questPreset,{global:78,wallet:72})
  assert.deepEqual([b.globalLimit,b.walletLimit],[seed(78),seed(72)])
  const set=(a,w)=>applyDemo(s,{target:'NpcBoard',method:'setBudgets',args:[seed(a),seed(w)],diff:[]})
  set(65,36)
  Object.assign(b,{globalSpent:seed(20),globalReserved:seed(14),walletSpent:seed(20),walletReserved:seed(14)})
  const old={...b}
  assert.equal(questRoom(b).available,BigInt(seed(2)))
  set(questPreset.global,questPreset.wallet)
  assert.deepEqual(b,{...old,globalLimit:seed(78),walletLimit:seed(72)})
  assert.equal(questRoom(b).available,BigInt(seed(38)))
  assert.throws(()=>set(78,101))
  assert.throws(()=>set(5001,72))
  assert.throws(()=>set(78,72.5))
  assert.equal(questRoom(b).available,BigInt(seed(38)))
  set(0,72)
  assert.equal(questRoom(b).available,0n)
})

test('the NPC account can restrict global room even when the public treasury has funds',()=>{
  const b=sandbox().questBudget
  assert.equal(questRoom(b,seed(40)).available,BigInt(seed(4)))
  assert.equal(questRoom(b,seed(36)).available,0n)
  const live={...b,globalAvailable:seed(3.25),walletAvailable:seed(9)}
  assert.equal(questRoom(live).available,BigInt(seed(3.25)))
  assert.equal(questRoom({...live,globalAvailable:'0'}).available,0n)
  assert.equal(questRoom({...live,walletAvailable:'0'}).available,0n)
})

test('the Editor and Studio snapshot excludes task budgets and wallet activity',()=>{
  const s=sandbox(),before=operatingSnapshot(s)
  assert.equal(Object.hasOwn(before,'questBudget'),false)
  Object.assign(s.questBudget,{globalLimit:seed(65),walletLimit:seed(36),
    globalSpent:seed(20),globalReserved:seed(14),walletSpent:seed(20),walletReserved:seed(14)})
  assert.deepEqual(operatingSnapshot(s,before.savedAt),before)
})
