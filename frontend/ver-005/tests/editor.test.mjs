import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {freezeReview,verifyReview} from '../game/design/review.mjs'
import {designChanges,applyChanges} from '../game/design/changes.mjs'
import {publishedDesign,readDesign} from '../game/design.mjs'
import snapshot from '../game/design/published.mjs'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
test('Editor, player and release identify the same scene set',()=>{
  const html=read('../../../tools/editor/app.html')
  assert.deepEqual(JSON.parse(html.match(/id="seed">(.+?)<\/script>/)[1]),snapshot.project)
  assert.equal(JSON.parse(read('../../../tools/editor/release.json')).project,snapshot.project.id)
  assert.match(snapshot.project.id,/^ver003-/)
  assert.match(snapshot.latest,/^ver003\./)
  assert.ok(snapshot.previous.every(v=>v.startsWith('ver003-')))
  assert.match(read('../game/game.mjs'),/if\(editorMode\)watchDesign/)
  const entry=read('../game/game.mjs')
  assert.match(entry,/editorMode\?startingDesign\(await readDesign\(assets\.data\.rows\)\):publishedDesign\(assets\.data\.rows\)/)
  assert.match(entry,/if\(!editorMode\|\|startRegion===undefined\)return d/)
  assert.match(entry,/const trail=practiceOnly\?new URLSearchParams\(location.search\).get\('trail'\):null/)
})
test('draft requires a matching review for the exact published baseline',async()=>{
  const base=publishedDesign(),draft=structuredClone(base)
  draft.project.scenes.find(s=>s.id==='market').name='Spring market'
  const delta=designChanges(base,draft)
  const approved=JSON.parse(JSON.stringify(await freezeReview(snapshot,delta)))
  assert.deepEqual(applyChanges(base.project,await verifyReview(snapshot,approved)),draft.project)
  await assert.rejects(verifyReview(snapshot,delta))
  await assert.rejects(verifyReview({...snapshot,cast:[]},approved))
  await assert.rejects(freezeReview(snapshot,{...delta,source:'qa002-legacy'}))
  await assert.rejects(freezeReview(snapshot,designChanges(base,base)))
  approved.scenes.market.name='A later edit'
  await assert.rejects(verifyReview(snapshot,approved))
  assert.throws(()=>applyChanges(base.project,{...delta,media:['image.png']}))
})
test('only the Editor lesson uses the selected farm, house and hero',async()=>{
  const draft=structuredClone(snapshot.project)
  draft.current='farm-2-1'
  draft.loadout={hero:8,region:0,house:0}
  const db={close(){},transaction(){return {objectStore:()=>({get:key=>request(key===draft.id?draft:null)})}}}
  function request(result){const req={result};queueMicrotask(()=>req.onsuccess());return req}
  const lesson=await readDesign([],{indexedDB:{open:()=>request(db)}})
  assert.deepEqual(lesson.selection,{scene:'farm-2-1',hero:8,house:1,region:2})
  assert.deepEqual(lesson.project.loadout,snapshot.project.loadout)
  assert.equal(publishedDesign().selection,undefined)
})
