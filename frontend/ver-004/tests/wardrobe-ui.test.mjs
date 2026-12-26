import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'

const root=['../game/','../ver-004/play/'].map(path=>new URL(path,import.meta.url))
  .find(path=>existsSync(new URL('wardrobe.mjs',path)))
const {initialLook,raceNames,outfits,headwear}=await import(new URL('wardrobe-art.mjs',root))
const {renderWardrobe,wardrobeDraft,wardrobeStock,canWear,practiceWardrobe}=await import(new URL('wardrobe.mjs',root))
const {publishedDesign}=await import(new URL('design.mjs',root))

const hero=(id,kind,patch={})=>({id,hero:kind,name:'Test'+id,...initialLook(kind),...patch})
const clean={outfit:0,headwear:0,bindOutfit:false,bindHeadwear:false}
test('only cosmetic fields are editable, preserving the Genesis loadout and true NULL slots',()=>{
  assert.equal(raceNames.length,13)
  for(let i=0;i<13;i++){
    const original=initialLook(i)
    assert.deepEqual(wardrobeDraft({id:i,hero:i,species:'invalid',skin:4}),original)
    const bare=wardrobeDraft(hero(i,i,{outfit:0,headwear:0}))
    assert.deepEqual(bare,{...original,...clean})
    assert.ok(canWear({},[{id:i}],{id:i,hero:i},bare))
  }
})

test('counts other characters’ bound and unbound copies, keeping outfit and headwear IDs distinct',()=>{
  const a=hero(0n,0,{outfit:1,headwear:1,bindHeadwear:false})
  const b=hero('100000000000000001',1,{outfit:1,headwear:1,bindHeadwear:true,bindOutfit:false})
  const characters=[a,b],stock={1:'2',101:1n},look=wardrobeDraft(a)
  assert.deepEqual(wardrobeStock(stock,characters,a,'outfit',1),{owned:2n,available:1n})
  assert.deepEqual(wardrobeStock(stock,characters,a,'headwear',1),{owned:1n,available:0n})
  assert.equal(canWear(stock,characters,a,look),false)
  assert.equal(canWear({...stock,101:2},characters,a,look),true)
  assert.equal(canWear(stock,characters,a,{...look,headwear:0}),true)
  assert.equal(canWear({1:1},characters,a,{...look,headwear:0}),false)
  assert.equal(canWear(stock,characters,hero(1,0),look),false)
})

test('rejects invalid equipment, binding an empty slot, invalid colors and any edits to the Automata face',()=>{
  const a=hero(1,0,clean),robot=hero(2,10,clean)
  const valid=(c,patch)=>canWear({12:1,106:1,1:1,101:1},[c],c,{...wardrobeDraft(c),...patch})
  for(const patch of [{outfit:12},{headwear:6},{bindOutfit:true},{bindHeadwear:true},{hair:0},{hair:12},
    {iris:0},{iris:9},{dye:0x1000000},{dye:-1},{dye:1.5}])assert.equal(valid(a,patch),false)
  for(const dye of [0,0xffffff,0x123])assert.ok(valid(a,{hair:11,dye,iris:8}))
  assert.ok(valid(robot,{outfit:1,headwear:1}))
  for(const field of ['iris','dye','hair'])assert.equal(valid(robot,{[field]:1}),false)
})

test('practice samples and starter gear stay local and saved looks survive updated Editor artwork',t=>{
  const design=()=>publishedDesign(raceNames.map((_,id)=>({id:String(id),collection:'GenesisCharacters'})))
  const source=design(),demo=practiceWardrobe(source),all=demo.characters()
  assert.equal(all.length,13)
  assert.equal(Object.keys(demo.inventory).length,16)
  for(const [slot,items] of [['outfit',outfits],['headwear',headwear]]){
    for(const {id} of items)assert.ok(wardrobeStock(demo.inventory,all,all[0],slot,id).available>=1n)
  }
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}}),toDataURL:()=>'demo'})}
  t.after(()=>delete globalThis.document)
  const look={...initialLook(0),outfit:0,bindOutfit:false,headwear:1,hair:8,race:2,hero:2}
  const dressed=demo.save(0,look)
  assert.equal(dressed.rows[0].components.race.name,'Human')
  assert.equal(dressed.rows[0].components.hair.name,'Bald')
  assert.equal(dressed.rows[0].components.hat.name,'Golden Eggshell')
  assert.equal(dressed.rows[0].components.outfit,undefined)
  assert.notEqual(dressed.cast[0],source.cast[0])
  assert.equal(demo.characters()[0].hero,0)
  assert.throws(()=>demo.save(1,{...initialLook(1),headwear:1}),/Unavailable/)
  assert.throws(()=>demo.save(10,{...initialLook(10),dye:12}),/Unavailable/)
  const latest=design(),updated=demo.art(latest)
  assert.equal(updated.rows[0].components.hat.name,'Golden Eggshell')
  assert.equal(updated.project,latest.project)
  assert.equal(updated.cast[2],latest.cast[2])
  assert.equal(source.rows[0].components.hat,undefined)
  assert.equal(practiceWardrobe(source).characters()[0].headwear,0)
})

// Exercise real renderers and callbacks without loading a wallet or browser.
function open(t,props){
  class Element{
    children=[]
    dataset={}
    style={setProperty(){}}
    isConnected=true
    append(child){this.children.push(child)}
    replaceChildren(){this.children=[]}
    setAttribute(k,v){this[k]=v}
    getContext(){return {fillRect(){}}}
    all(){return [this,...this.children.flatMap(c=>c.all())]}
  }
  const host=new Element()
  globalThis.document={createElement:()=>new Element()}
  globalThis.matchMedia=()=>({matches:true})
  t.after(()=>{delete globalThis.document;delete globalThis.matchMedia})
  renderWardrobe(host,props)
  const get=key=>host.all().find(el=>[el.textContent,el.title,el.className].includes(key))
  return {get,click:key=>{const el=get(key);assert.ok(el&&!el.disabled,key);return el.onclick()}}
}

test('removal clears binding, item changes stay local and save sends one draft even on repeat clicks',async t=>{
  const c=hero(0n,0,{outfit:1,headwear:1,bindOutfit:true,bindHeadwear:true})
  const saved=[]
  const {get,click}=open(t,{characters:[c],inventory:{1:1,2:1,101:1},onSave:(who,look)=>saved.push([who,look])})
  assert.equal(get('wd-species').textContent,'Human · Fixed')
  assert.ok(get('Save on chain').disabled)
  click('Turn right')
  assert.match(get('wd-sprite')['aria-label'],/right/)
  click('Unbind outfit')
  assert.ok(get('Bind outfit'))
  click('Reset')
  assert.ok(get('Unbind outfit'))
  click('Remove headwear')
  assert.ok(get('Bind headwear').disabled)
  const removed=get('Remove headwear')
  assert.equal(removed['aria-pressed'],'true')
  assert.equal(removed.children.find(el=>el.className==='wd-none').textContent,'None')
  click(outfits[1].name+' · 1 available of 1 owned')
  click('Bind outfit')
  click('Appearance')
  click('Long Curls')
  click('Ice Blue')
  const color=get('Custom hair color')
  color.value='#000000'
  color.oninput()
  assert.equal(saved.length,0)
  assert.equal(c.outfit,1)
  assert.equal(c.headwear,1)
  const save=get('Save on chain')
  await Promise.all([save.onclick(),save.onclick()])
  assert.deepEqual(saved,[[c,{outfit:2,headwear:0,bindOutfit:true,bindHeadwear:false,hair:10,dye:0,iris:8}]])
  assert.ok(save.disabled)
})

test('switching keeps previews separate and failed saves stay retryable in practice',async t=>{
  const c=hero(0n,0,clean),robot=hero(12n,10,{...clean,outfit:2})
  const {get,click}=open(t,{characters:[c,robot],selected:'12',inventory:{2:1,101:1},practice:true,onSave:()=>false})
  assert.equal(get('wd-species').textContent,'Automata · Fixed')
  assert.ok(get('Appearance').disabled)
  click('Remove outfit')
  const picker=get('wd-selector')
  picker.value='0'
  picker.onchange()
  assert.ok(get(outfits[1].name+' · All copies in use').disabled)
  assert.ok(get('Save in practice').disabled)
  click(headwear[0].name+' · 1 available of 1 owned')
  click('Bind headwear')
  picker.value='12'
  picker.onchange()
  assert.ok(get('Bind headwear').disabled)
  await click('Save in practice')
  assert.match(get('wd-status').textContent,/Not saved/)
  assert.equal(get('Save in practice').disabled,false)
})
