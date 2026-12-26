import test from 'node:test'
import assert from 'node:assert/strict'
import {createFarmMemory} from '../game/welcome-farm.mjs'

const deployment={chainId:84532,addresses:{Genesis:'0x'+'a'.repeat(40)}}
function storage(){
  const entries=new Map()
  return {entries,getItem:key=>entries.get(key)??null,
    setItem:(key,value)=>entries.set(key,String(value)),removeItem:key=>entries.delete(key)}
}
function ready(){
  const plots=Array.from({length:9},(_,i)=>i?{locked:i>1}:
    {locked:false,used:true,crop:2,watered:true,percent:41,plantedAt:9000n})
  return {active:true,playing:true,blockTag:250,account:'0x'+'b'.repeat(40),
    balance:12345678n,signature:'private-signature',items:[111222333n],
    farmRoster:{active:0,types:[{id:0,region:2}]},
    journey:{
      draws:[{held:[1n,93n],equipped:93n},{equipped:0n,equippedToken:2n**32n},{equipped:0n,equippedToken:0n}],
      characterProfiles:{93:{race:5}},garden:{plots},
      wardrobe:{selected:1n,inventory:{8:1n},characters:[
        {id:1n,hero:1,issued:true,outfit:2,headwear:1},
        {id:93n,hero:5,issued:true,revision:8n,outfit:8,headwear:0,hair:3,dye:0x713c64,iris:6}
      ]}
    },
    ranch:{pets:[{id:777n,traits:{rgb:0xaabbcc,shimmer:true}}],
      followers:[{id:'777',species:0,name:'private-name',image:'data:image/png;base64,unused'}]}
  }
}

test('a new visit remembers only the last equipped appearance, farm climate and visible plots',()=>{
  const store=storage(),memory=createFarmMemory(deployment,store)
  assert.equal(memory.read(),null)
  const state=ready()
  memory.save(state)
  const preview=createFarmMemory(deployment,store).read()
  assert.deepEqual([preview.hero,preview.house,preview.region],[5,0,2])
  const {outfit,headwear,hair,dye,iris}=preview.look
  assert.deepEqual([outfit,headwear,hair,dye,iris],[8,0,3,0x713c64,6])
  assert.equal(preview.plots.length,9)
  assert.equal(preview.plots[0].crop,2)
  assert.equal(preview.plots[0].percent,41)
  assert.equal(preview.plots[8].locked,true)
  assert.equal(preview.followers[0].species,0)
  assert.equal(preview.followers[0].rgb,0xaabbcc)
  const raw=JSON.stringify([...store.entries])
  for(const value of [state.account,'private-signature','private-name','12345678','111222333','data:image','inventory','plantedAt']){
    assert(!raw.includes(value),'unexpected cached field or value '+value)
  }
})

test('a different account replaces the previous preview, including zero IDs and empty apparel slots',()=>{
  const memory=createFarmMemory(deployment,storage())
  memory.save(ready())
  const next=ready()
  next.account='0x'+'c'.repeat(40)
  next.journey.draws[0]={equipped:0n,held:[0n]}
  next.journey.characterProfiles={0:{race:0}}
  next.journey.wardrobe.characters=[{id:0n,hero:0,issued:false,outfit:3,headwear:1}]
  next.farmRoster.types[0].region=0
  memory.save(next)
  const {hero,region,look}=memory.read()
  assert.deepEqual([hero,region,look.outfit,look.headwear],[0,0,0,0])
  memory.clear()
  assert.equal(memory.read(),null)
})

test('an inactive or incomplete loadout removes a previous player preview',()=>{
  const memory=createFarmMemory(deployment,storage())
  for(const change of [s=>{s.active=false},s=>{s.playing=false},
    ...[0,1,2].map(i=>s=>{delete s.journey.draws[i].equipped})]){
    const state=ready()
    memory.save(state)
    assert(memory.read())
    change(state)
    memory.save(state)
    assert.equal(memory.read(),null)
  }
})

test('preview storage is deployment specific and corrupt or disabled storage is optional',()=>{
  const store=storage(),memory=createFarmMemory(deployment,store)
  memory.save(ready())
  const other={...deployment,addresses:{Genesis:'0x'+'d'.repeat(40)}}
  assert.equal(createFarmMemory(other,store).read(),null)
  assert(memory.read())
  for(const key of store.entries.keys())store.setItem(key,'{broken')
  assert.equal(createFarmMemory(deployment,store).read(),null)
  memory.save(ready())
  const invalid={...memory.read(),hero:999}
  for(const key of store.entries.keys())store.setItem(key,JSON.stringify(invalid))
  assert.equal(memory.read(),null)
  const deny=()=>{throw Error('blocked')}
  const disabled=createFarmMemory(deployment,{getItem:deny,setItem:deny,removeItem:deny})
  disabled.save(ready())
  assert.equal(disabled.read(),null)
  disabled.clear()
})
