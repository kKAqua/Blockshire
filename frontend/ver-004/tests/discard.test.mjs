import test from 'node:test'
import assert from 'node:assert/strict'
import {discardRows,showDiscard} from '../game/discard.mjs'
import {createPractice} from '../game/practice.mjs'

test('the bin distinguishes farm produce from protected land and identifies pets by serial number',()=>{
  const collections=['Farm','Farms','Houses','GenesisCharacters','Items','Seed','Wildlife']
  const rows=collections.map(collection=>({collection,id:2,tokenId:44n,available:1n}))
  rows.push({...rows.at(-1),tokenId:45n,locked:'Unequip first.'})
  const safe=discardRows(rows)
  assert.deepEqual(safe.map(r=>r.collection),['Farm','Items','Wildlife','Wildlife'])
  assert.equal(safe.at(-1).available,0n)
  assert.throws(()=>discardRows([...rows,rows[0]]))
  assert.throws(()=>discardRows([{...rows.at(-2),available:2n}]))
  assert.equal(discardRows([{...rows[0],available:1n<<200n}])[0].available,1n<<200n)
})

async function practicePanel(t,s){
  class Element {
    children=[]
    constructor(tag){this.tag=tag}
    get isConnected(){return this===host||!!this.parent?.isConnected}
    append(el){this.children.push(el);el.parent=this}
    remove(){
      this.parent.children=this.parent.children.filter(c=>c!==this)
      this.parent=null
    }
    setAttribute(k,v){this[k]=v}
    removeAttribute(k){delete this[k]}
    replaceChildren(){for(const child of this.children)child.remove()}
    closest(){return {open:true}}
    focus(){}
    visible(){return this.hidden?[]:[this,...this.children.flatMap(el=>el.visible())]}
  }
  const host=new Element('div'),before=globalThis.document
  globalThis.document={createElement:t=>new Element(t)}
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document})
  await showDiscard({host,design:{rows:[]},practice:s,repaint:()=>{},send:()=>assert.fail('practice reached wallet')})
  return {
    all:cls=>host.visible().filter(el=>el.className===cls),
    find:label=>host.visible().find(el=>el.textContent===label||el['aria-label']===label),
  }
}

test('an empty bag cannot initiate a transfer and explains where starter tools come from',async t=>{
  const panel=await practicePanel(t,createPractice(true))
  assert.ok(panel.find('Visit the Workshop to claim your five starter tools.'))
  assert.ok(panel.all('discard-review')[0].disabled)
  assert.equal(panel.all('discard-add').length,0)
})

test('staged quantities, edits and cancellation leave the bag untouched until a single batch confirmation',async t=>{
  const s=createPractice(true)
  s.wheat=6
  s.eggs=2
  const {find,all}=await practicePanel(t,s)
  const [wheat,egg]=all('discard-add'),review=all('discard-review')[0]
  wheat.onclick()
  assert.equal(all('discard-row').length,1)
  egg.onclick()
  assert.equal(all('discard-row').length,2)
  find('Select all Wheat').onclick()
  assert.ok(wheat.disabled)
  find('Remove Egg').onclick()
  assert.equal(all('discard-row').length,1)
  find('Decrease Wheat').onclick()
  assert.equal(find('Quantity of Wheat').value,'5')
  const input=find('Quantity of Wheat')
  for(const bad of ['-1','0','2.2','7','1e2','']){
    input.value=bad
    input.oninput()
    assert.equal(review.disabled,true)
    review.onclick()
    assert.equal(all('discard-confirm').length,0)
  }
  input.value='3'
  input.oninput()
  egg.onclick()
  assert.equal(review.disabled,false)
  review.onclick()
  const old=all('discard-confirm')[0]
  find('Back').onclick()
  old.onclick()
  assert.deepEqual([s.wheat,s.eggs],[6,2])
  review.onclick()
  assert.ok(find('×3')&&find('×1'))
  const confirm=all('discard-confirm')[0]
  await Promise.all([confirm.onclick(),confirm.onclick()])
  assert.equal(all('discard-success').length,1)
  assert.equal(all('discard-row').length,0)
  assert.deepEqual([s.wheat,s.eggs,s.seed],[3,1,1000])
  assert.deepEqual([s.unlisted[4000],s.unlisted[6000]],[3,1])
})

test('a stale batch fails together and requires a fresh review',async t=>{
  const s=createPractice(true)
  s.wheat=s.eggs=2
  const {find,all}=await practicePanel(t,s)
  for(const b of all('discard-add'))b.onclick()
  all('discard-review')[0].onclick()
  s.eggs=1
  await all('discard-confirm')[0].onclick()
  assert.equal(s.wheat,2)
  assert.equal(s.unlisted?.[4000],undefined)
  assert.equal(all('discard-success').length,0)
  await find('Refresh backpack').onclick()
  assert.ok(all('discard-review')[0].disabled)
})
