import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { roundKey, publicRound, publishRound, storedRound, applyFinal, chooseRound } from './round-link.mjs'
const config = JSON.parse(readFileSync(new URL('../config/genesis.dashboard.json', import.meta.url)))
const names = ('TalentLogic GenesisPlan TalentBook MintController OfficialStore BuybackTreasury TriggerRegistry ' +
  'Habitat Workshop ItemVault CharacterVault HouseVault FarmVault PetVault RoundFactory WorkshopFactory RoundPolicy ' +
  'NpcBoard AttributeRegistry GameEngine RoundRandomness Genesis Homestead Wildlife Marketplace Seed ' +
  'GenesisCharacters Houses Farms Farm Items Treasury MockUSDC MockUSDT Wrapper').split(' ')
const actions = ('RoundFactory|RoundRandomness|MockUSDC|MockUSDT|Genesis|prepareGenesis|finalizeGenesis|Homestead|' +
  'linkHomestead|Wildlife|linkWildlife|bind|Marketplace|MintController|bindEconomy|RoundPolicy|NpcBoard|' +
  'configureRound|fund|open MockUSDC|open MockUSDT').split('|')
const hex = (n,digits=64) => '0x' + n.toString(16).padStart(digits,'0')
function fixture(local=false) {
  return {
    schema:1,profile:local?'local':'sepolia',chainId:local?31337:84532,speed:10,tag:'qa-002',roundId:hex(300),
    maxFeeWei:'250000000', genesis:structuredClone(config),genesisDigest:hex(301),
    addresses:Object.fromEntries(names.map((n,i)=>[n,hex(i+1,40)])),
    codeHashes:Object.fromEntries(names.map((n,i)=>[n,hex(200+i)])),
    receipts:(local?['Wrapper',...actions]:actions).map((action,i)=>({action,hash:hex(i+1),block:i+1,blockHash:hex(100+i)})),
  }
}
function mockEnv(){
  const saved=new Map([['blockshire:v1','untouched']]), events=[]
  return {saved,events,localStorage:{
    setItem:(key,v)=>saved.set(key,v),getItem:k=>saved.get(k),removeItem:k=>saved.delete(k),
  },dispatchEvent:e=>events.push(e.type)}
}
test('share only allowlisted fields and notify once without writes to other versions',()=>{
  const env=mockEnv(),m=fixture()
  m.genesis.extra='sensitive'
  m.genesis.characters[0].extra='sensitive'
  m.account=m.bytecode=m.signature=m.receipts[0].sender=m.rpc='sensitive'
  assert.equal(publishRound(m,env),true)
  assert.equal(publishRound(m,env),true)
  assert.deepEqual(env.events,[roundKey])
  assert.equal(env.saved.get('blockshire:v1'),'untouched')
  assert.ok(!env.saved.get(roundKey).includes('sensitive'))
  assert.deepEqual(storedRound(env),fixture())
  assert.equal(publishRound(fixture(true),env),true)
  assert.deepEqual(storedRound(env),fixture(true))
})
test('reject a partial or mismatched round and preserve the last valid candidate',()=>{
  const env=mockEnv()
  publishRound(fixture(),env)
  for(const mutate of [m=>m.receipts.pop(),m=>m.receipts.reverse(),m=>m.receipts[3].hash=hex(1),
    m=>m.receipts[3].blockHash=null,m=>m.codeHashes.RoundFactory='x',m=>m.addresses.Seed=m.addresses.Farm,
    m=>m.addresses.extra=hex(42,40),m=>m.genesis.races.pop(),m=>m.speed=0,m=>m.chainId=1,
    m=>m.profile='testnet',m=>m.tag='qa-001',m=>m.tag='<script>',m=>m.maxFeeWei='0']) {
    const m=fixture()
    mutate(m)
    assert.equal(publishRound(m,env),false)
    assert.deepEqual(storedRound(env),fixture())
  }
})
test('malformed local data and storage refusal degrade to manual file selection',()=>{
  const env=mockEnv()
  env.saved.set(roundKey,'not json')
  assert.equal(storedRound(env),null)
  const blocked={get localStorage(){throw Error('denied')}}
  assert.equal(publishRound(fixture(),blocked),false)
  assert.equal(storedRound(blocked),null)
})
test('only a finalized local portrait may change a matching Genesis row',()=>{
  const rows=[{collection:'GenesisCharacters',id:'0',g:1,image:'original',name:'Aqua',base:{growth:10}}]
  const item={key:'GenesisCharacters/1/0',collection:'GenesisCharacters',id:0,generation:1,revision:3,
    image:'data:image/png;base64,YWJj',base:{growth:999},name:'override'}
  const record={key:item.key,topic:'final',value:[item]}
  assert.equal(applyFinal(rows,{...record,topic:'draft'}),false)
  for(const changed of [{generation:2},{id:1},{image:'https://example.com/a.png'},{image:'data:image/svg+xml;base64,YWJj'}])
    assert.equal(applyFinal(rows,{...record,value:[{...item,...changed}]}),false)
  assert.equal(applyFinal(rows,record),true)
  assert.equal(rows[0].image,item.image)
  assert.equal(rows[0].base.growth,10)
  assert.equal(rows[0].name,'Aqua')
  assert.equal(applyFinal(rows,record),false)
})
function picker(t, fetch, locale) {
  const env=mockEnv(),nodes=[]
  const node=()=>{const element={append(){},addEventListener(){}};nodes.push(element);return element}
  const vars={fetch,localStorage:env.localStorage,window:{addEventListener(k,f){this[k]=f},removeEventListener(){}},
    document:{createElement:node},MutationObserver:class{disconnect(){} observe(){}}}
  for(const [k,v] of Object.entries(vars)){
    const original=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{value:v,configurable:true})
    t.after(()=>{if(original)Object.defineProperty(globalThis,k,original);else delete globalThis[k]})
  }
  const file={closest:()=>null,before(){},after(){},addEventListener(k,f){this[k]=f},files:[],
    set value(v){if(v==='')this.files=[]}}
  const label={},read=chooseRound(file,label,locale)
  return {env,file,read,label,click:text=>nodes.find(n=>n.textContent===text).onclick()}
}
test('no automatic selection, reject changes after review and support explicit file import',async t=>{
  const {env,file,read,click}=picker(t)
  publishRound(fixture(),env)
  window[roundKey]()
  await assert.rejects(read)
  click('Use round from this browser')
  assert.deepEqual(await read(),fixture())
  publishRound(fixture(true),env)
  await assert.rejects(read)
  file.files=[{size:20000,text:async()=>JSON.stringify(fixture())}]
  assert.deepEqual(await read(),fixture())
})
test('explicitly select the site round, preview Genesis and wait for separate verification',async t=>{
  const requests=[],m={...fixture(),speed:1,tag:'ver-002-rc2'}
  const {env,read,label,click}=picker(t,(...args)=>{
    requests.push(args)
    return Response.json({...m,account:'ignored'})
  })
  await assert.rejects(read)
  assert.equal(requests.length,0)
  await click('Use published round · Base Sepolia')
  assert.deepEqual(requests,[['./manifest.json',{
    mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',
  }]])
  assert.ok(label.textContent.includes(m.addresses.Genesis))
  assert.deepEqual(await read(),m)
  assert.equal(storedRound(env),null)
  publishRound(fixture(true),env)
  window[roundKey]()
  assert.deepEqual(await read(),m)
})
test('unavailable or invalid site data cannot silently select a previous round',async t=>{
  let response
  const {env,read,label,click}=picker(t,()=>response,'zh')
  publishRound(fixture(true),env)
  window[roundKey]()
  for(response of [Response.json(fixture(),{status:404}),new Response('not JSON'),
    Response.json(fixture(true)),Response.json(fixture()),Response.json({...fixture(),speed:1,tag:'other'}),Response.json({...fixture(),speed:1,receipts:[]})]) {
    click('使用本机保存的轮次')
    await click('使用已发布轮次 · Base Sepolia')
    assert.match(label.textContent,/无法读取/)
    await assert.rejects(read)
    assert.deepEqual(storedRound(env),fixture(true))
  }
})
test('late site responses do not override local and manual selections',async t=>{
  let finish
  const {env,read,file,click}=picker(t,()=>new Promise(resolve=>{finish=resolve}))
  publishRound(fixture(true),env)
  window[roundKey]()
  for(const source of ['saved','file']) {
    const pending=click('Use published round · Base Sepolia')
    await assert.rejects(read)
    if(source==='saved') click('Use round from this browser')
    else {
      file.files=[{size:20000,text:async()=>JSON.stringify(fixture(true))}]
      file.change()
    }
    finish(Response.json(fixture()))
    await pending
    assert.deepEqual(await read(),fixture(true))
  }
})

test('legacy and candidate crop plans round-trip without mixing tags or dropping watering terms', async t=>{
  const old = {...fixture(),speed:1}, next = {...fixture(),speed:1,tag:'ver-002-rc2'}
  for (const crop of old.genesis.crops) crop.waterDays = 3
  let selected
  const {read,click} = picker(t,()=>Response.json(selected))
  for (selected of [old,next]) {
    await click('Use published round · Base Sepolia')
    assert.deepEqual(await read(),selected)
  }
  for (selected of [{...old,tag:next.tag},{...next,tag:old.tag},{...next,speed:10}]) {
    await click('Use published round · Base Sepolia')
    await assert.rejects(read)
  }
  delete old.genesis.crops[5].waterDays
  assert.throws(()=>publicRound(old))
  next.genesis.crops[0].waterDays = 3
  assert.throws(()=>publicRound(next))
})
