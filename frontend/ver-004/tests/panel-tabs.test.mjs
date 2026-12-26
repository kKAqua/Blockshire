import assert from 'node:assert/strict'
import test from 'node:test'
import {panelTabs} from '../game/panel-tabs.mjs'
import {inventory,renderInventory,addEquipment} from '../game/inventory.mjs'
import {showWish} from '../game/plaza-wish.mjs'
import {createPractice} from '../game/practice.mjs'

function fixture(t){
  const old=globalThis.document
  t.after(()=>{globalThis.document=old})
  class Element {
    children=[]
    isConnected=true
    setAttribute(name,value){this[name]=value}
    removeAttribute(name){delete this[name]}
    append(e){this.children.push(e);e.parentNode=this}
    remove(){this.parentNode.children=this.parentNode.children.filter(el=>el!==this)}
    replaceChildren(){this.children=[]}
    closest(){return null}
    focus(){document.focused=this}
    visible(){return this.hidden?[]:[this,...this.children.flatMap(n=>n.visible())]}
  }
  globalThis.document={createElement:()=>new Element()}
  return new Element()
}

test('only the active page is visible and arrow keys wrap without submitting',t=>{
  const host=fixture(t),visited=[]
  const {buttons,panes,select}=panelTabs(host,[['a','A'],['b','B']],{initial:'removed',onChange:key=>visited.push(key)})
  assert.equal(panes.a.hidden,false)
  assert.equal(panes.b.hidden,true)
  assert.equal(buttons.a['aria-controls'],panes.a.id)
  assert.equal(panes.a['aria-labelledby'],buttons.a.id)
  buttons.a.onkeydown({key:'ArrowLeft',preventDefault(){},stopPropagation(){}})
  assert.equal(document.focused,buttons.b)
  assert.equal(buttons.a.tabIndex,-1)
  assert.equal(buttons.b.tabIndex,0)
  assert.equal(panes.a.hidden,true)
  select('b')
  assert.deepEqual(visited,['b'])
})

test('the bag contains owned items only, preserving quantities, category and focus on back',t=>{
  const host=fixture(t),detail={}
  const {add,entries}=inventory([{collection:'Items',id:'7002',name:'Watering Can'}])
  add('Farm',3000,3n)
  add('Farm',3001,0n)
  add('Farm',4001,8n)
  add('Farm',5000,2n)
  add('Wildlife',4,1,{badge:'#24'})
  let meters=0,back
  addEquipment(add,{tools:[{id:7002,held:2n},{id:7006,held:0n}]},()=>{meters++},()=> 'Fill at the well')
  const tabs=renderInventory(host,{entries,detail,onBack:fn=>{back=fn}})
  const slots=()=>host.visible().filter(el=>el.className==='bag-slot')
  assert.equal(slots().length,5)
  assert.equal(meters,0)
  tabs.select('animals')
  assert.equal(slots().length,2)
  tabs.select('tools')
  assert.equal(slots().length,1)
  const selected=slots()[0]
  assert.equal(selected['aria-label'],'Watering Can · ×2')
  selected.onclick()
  assert.equal(meters,1)
  assert.equal(slots().length,0)
  back()
  assert.equal(document.focused,selected)
  assert.equal(detail.bagTab,'tools')
  assert.equal(detail.bagItem,undefined)
  assert.equal(slots()[0],selected)
  assert.deepEqual(Object.keys(tabs.buttons),['all','seeds','goods','tools','animals'])
})

test('properties and characters stay out of the bag, including on a stale link',t=>{
  const host=fixture(t),{add,entries}=inventory([])
  for(const kind of ['GenesisCharacters','Characters','Farms','Houses'])add(kind,1n,1n)
  add('Farm',3000,2n)
  const detail={farmId:2,bagTab:'home',bagItem:'Houses:1'}
  const tabs=renderInventory(host,{entries,detail})
  assert.equal(tabs.active,'all')
  assert.equal(entries.length,1)
  assert.equal(entries[0].id,3000)
  assert.equal(detail.bagItem,undefined)
  assert.equal(tabs.buttons.home,undefined)
})

test('opening a brewed item goes to its detail, a missing or consumed item falls back to the grid',t=>{
  const host=fixture(t),detail={bagTab:'goods',bagItem:'Farm:6100'}
  const {add,entries}=inventory([])
  let opens=0
  add('Farm',6100,1n,{render:()=>opens++})
  renderInventory(host,{entries,detail})
  assert.equal(opens,1)
  host.replaceChildren()
  renderInventory(host,{entries:[],detail})
  assert.equal(detail.bagItem,undefined)
  assert.equal(opens,1)
})

test('treasury and odds stay separate from pending donation, changing tabs never spends SEED',async t=>{
  const host=fixture(t),practice=createPractice(true),before=practice.seed
  await showWish({host,design:{rows:[]},practice,send:()=>assert.fail()})
  const has=cls=>host.visible().some(el=>el.className===cls)
  const go=name=>host.visible().find(el=>el.role==='tab'&&el.textContent===name).onclick()
  assert.ok(has('wish-go'))
  assert.ok(!has('wish-stats')&&!has('wish-odds'))
  go('Treasury')
  assert.ok(has('wish-stats')&&!has('wish-go'))
  go('Rules')
  assert.ok(has('wish-odds')&&!has('wish-go'))
  go('Wish')
  assert.equal(before,practice.seed)
})
