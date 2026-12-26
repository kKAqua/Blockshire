import test from 'node:test'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { roundKey, publicRound, publishRound, storedRound, applyFinal, chooseRound, sharedDraft, saveDraft } from './round-link.mjs'
import { atomicGroups, publicActions as actions } from '../scripts/deploy-core.mjs'
const config = JSON.parse(readFileSync(new URL('../config/genesis.dashboard.json', import.meta.url)))
const names = ('FarmBalance TalentLogic GenesisPlan TalentBook MintController OfficialStore BuybackTreasury TriggerRegistry ' +
  'Habitat Workshop ItemVault CharacterVault HouseVault FarmVault PetVault MonetaryPolicy EstateFactory FarmSupport BalanceFactory RoundFactory WorkshopFactory RoundPolicy ' +
  'NpcBoard AttributeRegistry GameEngine RoundRandomness Genesis Homestead Wildlife Marketplace Seed ' +
  'GenesisCharacters Houses Farms Farm Items Treasury USDC Wrapper').split(' ')
const sepoliaUSDC = '0x036CbD53842c5426634e7929541eC2318f3dCF7e'
const hex = (n,digits=64) => '0x' + n.toString(16).padStart(digits,'0')
function fixture(local=false) {
  return {
    schema:1,profile:local?'local':'sepolia',chainId:local?31337:84532,speed:1,tag:'ver-004-rc7',roundId:hex(300),
    maxFeeWei:'250000000', genesis:structuredClone(config),genesisDigest:hex(301),
    addresses:Object.fromEntries(names.map((n,i)=>[n,!local && n==='USDC' ? sepoliaUSDC : hex(i+1,40)])),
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
  for(const mutate of [m=>m.receipts.pop(),m=>m.receipts.reverse(),m=>delete m.addresses.BalanceFactory,m=>m.receipts.shift(),m=>m.receipts[3].hash=hex(1),
    m=>m.receipts[3].blockHash=null,m=>m.codeHashes.RoundFactory='x',m=>m.addresses.Seed=m.addresses.Farm,
    m=>m.addresses.extra=hex(42,40),m=>m.genesis.races.pop(),m=>m.speed=0,m=>m.chainId=1,
    m=>m.profile='testnet',m=>m.tag='qa-001',m=>m.tag='<script>',m=>m.maxFeeWei='0']) {
    const m=fixture()
    mutate(m)
    assert.equal(publishRound(m,env),false)
    assert.deepEqual(storedRound(env),fixture())
  }
})
test('RC7 requires the selected chain USDC layout and preserves older browser records',()=>{
  const env=mockEnv()
  for (const local of [false,true]) {
    const m=fixture(local)
    assert.equal(m.receipts.length,actions.length+Number(local))
    assert.deepEqual(m.receipts.slice(Number(local),Number(local)+3).map(r=>r.action),['EstateFactory','FarmSupport','BalanceFactory'])
    assert.deepEqual(m.receipts.slice(-2).map(r=>r.action),['fund','open USDC'])
    assert.deepEqual(publicRound(m),m)
    const old=structuredClone(m)
    for(const field of ['addresses','codeHashes']){
      old[field].MockUSDC=old[field].USDC
      old[field].MockUSDT=hex(888,field==='addresses'?40:64)
      delete old[field].USDC
    }
    old.receipts.at(-1).action='open MockUSDC'
    old.receipts.push({...old.receipts.at(-1),action:'open MockUSDT',hash:hex(999)})
    const saved=JSON.stringify(old)
    env.saved.set(roundKey,saved)
    assert.equal(storedRound(env),null)
    assert.throws(()=>publicRound(old),/USDC/)
    assert.equal(publishRound(old,env),false)
    assert.equal(env.saved.get(roundKey),saved)
    const legacyKey='blockshire:ver-004-rc7:completed:v1'
    env.saved.set(legacyKey,saved)
    assert.equal(publishRound(m,env),true)
    assert.equal(env.saved.get(legacyKey),saved)
    assert.deepEqual(storedRound(env),m)
    assert.throws(()=>publicRound({...m,receipts:old.receipts}))
    assert.throws(()=>publicRound({...m,codeHashes:{...m.codeHashes,MockUSDT:hex(8)}}))
  }
  const wrong=fixture()
  wrong.addresses.USDC=hex(887,40)
  assert.throws(()=>publicRound(wrong))
  assert.equal(publishRound(wrong,env),false)
})
test('shared recipe roles require a complete group and matching runtime hashes',()=>{
  const m=fixture()
  function share(source,role) {
    m.addresses[role]=m.addresses[source]
    m.codeHashes[role]=m.codeHashes[source]
  }
  share('CharacterVault','FarmVault')
  assert.throws(()=>publicRound(m))
  for (const n of ['ItemVault','HouseVault','PetVault']) share('CharacterVault',n)
  assert.deepEqual(publicRound(m),m)
  m.codeHashes.PetVault=hex(9999)
  assert.throws(()=>publicRound(m))
  share('CharacterVault','PetVault')
  share('Farm','Items')
  assert.throws(()=>publicRound(m))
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
  const requests=[],m=fixture()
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
    Response.json(fixture(true)),Response.json({...fixture(),tag:'qa-002'}),Response.json({...fixture(),speed:1,tag:'other'}),Response.json({...fixture(),speed:1,receipts:[]})]) {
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

test('reject older deployments, obsolete fixed timers and incompatible speeds', () => {
  for (const mutate of [m=>m.tag='ver-003-rc1',m=>m.tag='ver-003-rc2',m=>m.tag='ver-003-rc3',m=>m.tag='ver-003-rc4',m=>m.tag='ver-003-rc5',m=>m.tag='ver-004-rc1',m=>m.tag='ver-004-rc2',m=>m.tag='ver-004-rc3',m=>m.tag='ver-004-rc4',m=>m.tag='ver-004-rc5',m=>m.tag='ver-002-rc2',m=>m.speed=10,m=>m.genesis.crops[0].waterDays=2]) {
    const m=fixture()
    mutate(m)
    assert.throws(()=>publicRound(m))
  }
})

test('older checkpoints, complete manifests and browser data cannot replace Ver. 004 RC7 records',()=>{
  for (const [tag,priorKey] of [
    ['ver-004-rc1','blockshire:ver-004-rc1:completed:v1'],
    ['ver-004-rc2','blockshire:ver-004-rc2:completed:v1'],
    ['ver-004-rc3','blockshire:ver-004-rc3:completed:v1'],
    ['ver-004-rc4','blockshire:ver-004-rc4:usdc:completed:v1'],
    ['ver-004-rc5','blockshire:ver-004-rc5:usdc:completed:v1'],
    ['ver-003-rc1','blockshire:ver-003:completed:v1'],
    ['ver-003-rc2','blockshire:ver-003-rc2:completed:v1'],
    ['ver-003-rc3','blockshire:ver-003-rc3:completed:v1'],
    ['ver-003-rc4','blockshire:ver-003-rc4:completed:v1'],
    ['ver-003-rc5','blockshire:ver-003-rc5:completed:v1'],
  ]) {
    const env=mockEnv()
    const previous={...fixture(),tag}
    env.saved.set(priorKey,JSON.stringify(previous))
    assert.equal(storedRound(env),null)
    assert.equal(publishRound(fixture(),env),true)
    for (const m of [previous,{...previous,receipts:previous.receipts.slice(0,5)}]) {
      assert.throws(()=>publicRound(m),new RegExp(tag.slice(-3).toUpperCase()))
      assert.equal(publishRound(m,env),false)
      assert.deepEqual(storedRound(env),fixture())
    }
    assert.equal(env.saved.get(priorKey),JSON.stringify(previous))
  }
})

test('receipt reuse is limited to complete atomic groups in a single block', () => {
  for (const local of [false,true]) {
    const m=fixture(local), rows=m.receipts, offset=Number(local)
    for (const batch of atomicGroups) {
      const start=actions.indexOf(batch[0]),count=batch.length
      const group=rows.slice(offset+start,offset+start+count)
      for (const r of group.slice(1)) {
        Object.assign(r,group[0],{action:r.action})
        if (r!==group.at(-1)) assert.throws(()=>publicRound(m))
      }
      assert.deepEqual(publicRound(m),m)
      const changed=structuredClone(m)
      changed.receipts[offset+start+1].blockHash=hex(9999)
      assert.throws(()=>publicRound(changed))
      changed.receipts[offset+start+1].blockHash=group[0].blockHash
      changed.receipts[offset+start+1].block++
      assert.throws(()=>publicRound(changed))
    }
    assert.equal(new Set(rows.map(row=>row.hash)).size,actions.length-atomicGroups.reduce((n,batch)=>n+batch.length-1,0)+offset)
    const other=rows.find(r=>r.action==='Marketplace')
    Object.assign(other,rows.find(r=>r.action==='prepareGenesis'),{action:other.action})
    assert.throws(()=>publicRound(m))
  }
})

test('only read a versioned Ver. 004 operating draft from the shared studio database',async t=>{
  const seen=[]
  let record={id:'admin:ver-004-rc7',key:'ver-004-rc7',topic:'admin',value:{schema:1,plan:config,digest:'valid'}}
  const old=Object.getOwnPropertyDescriptor(globalThis,'indexedDB')
  const indexedDB={open(name){
    assert.equal(name,'blockshire:qa002:toolbox:v1')
    const request={result:{close(){},transaction(store,mode){
      assert.deepEqual([store,mode],['records','readonly'])
      const tx={objectStore(){return {get(id){seen.push(id);return {result:record}}}}}
      queueMicrotask(()=>tx.oncomplete())
      return tx
    }}}
    queueMicrotask(()=>request.onsuccess())
    return request
  }}
  Object.defineProperty(globalThis,'indexedDB',{value:indexedDB,configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'indexedDB',old);else delete globalThis.indexedDB})
  assert.equal(await sharedDraft(()=> 'valid'),config)
  await assert.rejects(sharedDraft(()=> 'changed'))
  record={...record,id:'admin:ver-004-rc1',key:'ver-004-rc1'}
  await assert.rejects(sharedDraft(()=> 'valid'))
  record={...record,id:'admin:ver-004-rc2',key:'ver-004-rc2'}
  await assert.rejects(sharedDraft(()=> 'valid'))
  record={...record,id:'admin:ver-004-rc3',key:'ver-004-rc3'}
  await assert.rejects(sharedDraft(()=> 'valid'))
  record={...record,id:'admin:ver-004-rc4',key:'ver-004-rc4'}
  await assert.rejects(sharedDraft(()=> 'valid'))
  record={...record,id:'admin:ver-004-rc5',key:'ver-004-rc5'}
  await assert.rejects(sharedDraft(()=> 'valid'))
  record={...record,id:'admin:ver-003-rc5',key:'ver-003-rc5'}
  await assert.rejects(sharedDraft(()=> 'valid'))
  record={...record,id:'admin:ver-003-rc2',key:'ver-003-rc2'}
  await assert.rejects(sharedDraft(()=> 'valid'))
  record={...record,id:'admin:ver-003',key:'ver-003'}
  await assert.rejects(sharedDraft(()=> 'valid'))
  record={...record,id:'admin',key:''}
  await assert.rejects(sharedDraft(()=> 'valid'))
  assert.deepEqual(seen,Array(11).fill('admin:ver-004-rc7'))
})

test('Ver. 004 saves a separate deployment draft, rejects changed values and leaves active records alone',async t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const storage=new Map([[roundKey,'existing'],['blockshire:qa002:toolbox:v1','art']])
  storage.set('blockshire:ver-004-rc1:draft:v1','v4 rc1 draft')
  storage.set('blockshire:ver-004-rc2:draft:v1','v4 rc2 draft')
  storage.set('blockshire:ver-004-rc3:draft:v1','v4 rc3 draft')
  storage.set('blockshire:ver-004-rc4:draft:v1','v4 rc4 draft')
  storage.set('blockshire:ver-004-rc5:draft:v1','v4 rc5 draft')
  storage.set('blockshire:ver-003:draft:v1','rc1 draft')
  storage.set('blockshire:ver-003:completed:v1','rc1 deployment')
  storage.set('blockshire:ver-003-rc2:draft:v1','rc2 draft')
  storage.set('blockshire:ver-003-rc3:draft:v1','rc3 draft')
  storage.set('blockshire:ver-003-rc4:draft:v1','rc4 draft')
  storage.set('blockshire:ver-003-rc5:draft:v1','rc5 draft')
  storage.set('blockshire:ver-003-rc2:completed:v1','rc2 deployment')
  assert.equal(roundKey,'blockshire:ver-004-rc7:usdc:completed:v1')
  const localStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)}
  Object.defineProperty(globalThis,'localStorage',{value:localStorage,configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage})
  const plan=structuredClone(config)
  assert.equal(saveDraft(plan,JSON.stringify),JSON.stringify(config))
  plan.crops[0].seedCost=999
  assert.deepEqual(await sharedDraft(JSON.stringify),config)
  assert.equal(storage.get(roundKey),'existing')
  assert.equal(storage.get('blockshire:ver-003:draft:v1'),'rc1 draft')
  assert.equal(storage.get('blockshire:ver-003:completed:v1'),'rc1 deployment')
  assert.equal(storage.get('blockshire:ver-003-rc2:draft:v1'),'rc2 draft')
  assert.equal(storage.get('blockshire:ver-003-rc3:draft:v1'),'rc3 draft')
  assert.equal(storage.get('blockshire:ver-003-rc4:draft:v1'),'rc4 draft')
  assert.equal(storage.get('blockshire:ver-003-rc5:draft:v1'),'rc5 draft')
  assert.equal(storage.get('blockshire:ver-003-rc2:completed:v1'),'rc2 deployment')
  assert.equal(storage.get('blockshire:ver-004-rc1:draft:v1'),'v4 rc1 draft')
  assert.equal(storage.get('blockshire:ver-004-rc2:draft:v1'),'v4 rc2 draft')
  assert.equal(storage.get('blockshire:ver-004-rc3:draft:v1'),'v4 rc3 draft')
  assert.equal(storage.get('blockshire:ver-004-rc4:draft:v1'),'v4 rc4 draft')
  assert.equal(storage.get('blockshire:ver-004-rc5:draft:v1'),'v4 rc5 draft')
  assert.ok(storage.has('blockshire:ver-004-rc7:draft:v1'))
  assert.equal(storage.get('blockshire:qa002:toolbox:v1'),'art')
  await assert.rejects(sharedDraft(()=> 'tampered'))
})

async function enter(mode, record, type='text/html') {
  const template = readFileSync(new URL('./player.html',import.meta.url),'utf8')
  const script = template.match(/<script type="module">([\s\S]+?)<\/script>/)[1]
    .replace('__PLAYER_MODE__',mode)
    .replace(/await import\('\.\/round-link\.mjs\?v=[^']+'\)/, 'checks')
  const requests = [], redirects = [], retry = {hidden:true}
  await runInNewContext('(async()=>{'+script+'})()', {
    checks:{publicRound},
    location:{replace:url=>redirects.push(url), search:'?practice=1'},
    document:{querySelector:id=>id==='#retry'?retry:{}},
    fetch:async (url,options)=>{
      requests.push([url,options.method||'GET'])
      if (url==='./manifest.json') return record?Response.json(record):new Response(null,{status:404})
      return new Response(null,{headers:{'content-type':type}})
    }
  })
  return {requests,redirects,retry:!retry.hidden}
}

test('practice opens the same game without a deployment lookup',async()=>{
  assert.deepEqual(await enter('practice'),{
    requests:[['./play/index.html','HEAD']],redirects:['./play/'],retry:false,
  })
  assert.equal((await enter('practice',null,'application/json')).retry,true)
  assert.equal((await enter('unbound')).retry,true)
})

test('live entry only accepts this release on Base Sepolia and never falls back to practice',async()=>{
  const good=fixture()
  assert.deepEqual(await enter('live',good),{
    requests:[['./manifest.json','GET'],['./play/index.html','HEAD']],redirects:['./play/'],retry:false,
  })
  for(const bad of [null,fixture(true),{...good,tag:'qa-002'},{...good,tag:'ver-004-rc5'},{...good,tag:'ver-003-rc5'},{...good,receipts:[]}]){
    assert.deepEqual(await enter('live',bad),{
      requests:[['./manifest.json','GET']],redirects:[],retry:true,
    })
  }
})
