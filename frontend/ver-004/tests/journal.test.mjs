import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {activity,locationIntent,renderJournal} from '../game/journal.mjs'
import {createPractice,act} from '../game/practice.mjs'
test('the journal counts a dead or locked slot once and shows pending work',()=>{
  const s=createPractice()
  assert.deepEqual(activity(s.plots,s.pens),{harvested:0,produce:0,lost:0,feeding:0,open:1,growing:0,built:0,stock:0})
  act(s,'claim')
  s.seed=120
  act(s,'unlockPen')
  Object.assign(s.plots[0],{used:true,mature:true,dead:true})
  s.pens[0].animals=[{occupied:true,hungry:true,dead:true,resolved:true},{occupied:true,hungry:true},{occupied:true,resolved:true}]
  assert.deepEqual(activity(s.plots,s.pens),{harvested:0,produce:1,lost:2,feeding:1,open:1,growing:0,built:1,stock:3})
})
test('navigation keeps field and pen actions on site',()=>{
  assert.deepEqual(locationIntent('room','plot',0),{travel:'farm'})
  assert.deepEqual(locationIntent('market','pen',2),{travel:'ranch'})
  assert.deepEqual(locationIntent('ranch','pen',2),{section:'pen',detail:{site:'ranch',pen:2}})
  assert.deepEqual(locationIntent('farm','plot',5),{section:'plot',detail:{site:'farm',plot:5}})
})
test('all plots, pen gates and the local well remain keyboard accessible',t=>{
  const prev=globalThis.document
  t.after(()=>{globalThis.document=prev})
  const elements=[]
  globalThis.document={createElement:tag=>{const e={tag,dataset:{},append(){},setAttribute(k,v){this[k]=v}}
    elements.push(e);return e}}
  const {plots,pens}=createPractice(),visits=[]
  renderJournal(document.createElement('div'),{plots,pens,site:'farm',rain:true,rows:[],open:(key,d)=>visits.push([key,d]),travel:p=>visits.push(p)})
  const tiles=elements.filter(e=>e.className==='log-cell')
  assert.equal(tiles.length,12)
  assert.equal(tiles[0]['aria-label'],'Plot 1 · Empty')
  assert.equal(tiles[1]['aria-label'],'Plot 2 · Locked')
  assert.doesNotMatch(tiles[9]['aria-label'],/Expand/)
  assert.equal(tiles.filter(x=>x.dataset.state==='next').length,2)
  assert.ok(tiles.every(t=>t.tag==='button'&&t['aria-label']))
  tiles[1].onclick(); tiles[10].onclick()
  elements.find(b=>b.textContent==='Visit the well').onclick()
  assert.deepEqual(visits,[['plot',{site:'farm',plot:1}],'ranch',['well',{site:'farm'}]])
})
test('journal action labels track the current hotbar tool, including an empty hand',t=>{
  const original=globalThis.document
  t.after(()=>{globalThis.document=original})
  const labels=[]
  globalThis.document={createElement:()=>({dataset:{},append(){},setAttribute(k,v){
    if(k==='aria-label'&&/^(Plot|Pen) /.test(v))labels.push(v)
  }})}
  const {plots,pens}=createPractice()
  const show=id=>{
    labels.length=0
    renderJournal(document.createElement('div'),{plots,pens,site:'farm',rows:[],heldItem:()=>id})
    return labels
  }
  assert.equal(show(3002)[0],'Plot 1 · Plant')
  assert.equal(show(7004)[1],'Plot 2 · Expand')
  assert.match(show(7005)[9],/^Pen 1 · Expand/)
  Object.assign(plots[0],{used:true,mature:true})
  assert.equal(show(7002)[0],'Plot 1 · Ripe')
  assert.equal(show(7006)[0],'Plot 1 · Harvest')
  plots[0].dead=true
  assert.equal(show(null)[0],'Plot 1 · Withered')
  assert.equal(show(7006)[0],'Plot 1 · Clear')
})
test('practice cannot discover a wallet, submit calls or write into player progress',()=>{
  const code=p=>readFileSync(new URL('../game/'+p+'.mjs',import.meta.url),'utf8')
  assert.match(code('game'),/practiceOnly\?null:discover/)
  assert.match(code('session'),/check\(!practiceOnly && assets/)
  assert.match(code('session'),/practiceOnly=pins\['manifest.json'\]==='practice'/)
  const training=code('training')+code('scout')+code('practice-trail')
  assert.match(code('game'),/editorMode&&parent!==window\?\(await import\('\.\.\/\.\.\/editor\/trails\/gate\.mjs/)
  assert.doesNotMatch(training,/blockshire:encounter:dock|blockshire:editor:crossings/)
  const trial=readFileSync(new URL('../../../tools/toolbox/pet-rules.mjs',import.meta.url),'utf8')
  assert.doesNotMatch(trial.replace('globalThis.navigator.locks.request(KEY,commit)',''),/sendTransaction|eth_requestAccounts|wallet_sendCalls|\.request\(|indexedDB|sessionStorage|ethereum/i)
  assert.doesNotMatch(code('training'),/saveCandidate|saveParty|saveTrial/)
  assert.doesNotMatch(code('practice')+training,/localStorage|sessionStorage|indexedDB|sendTransaction|eth_requestAccounts|wallet_sendCalls|\.request\(/)
})
