import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createPlazaStorage} from './plaza-storage.mjs'
import {previewPlaza} from '../../../../frontend/ver-005/game/world/index.mjs'

const oldKey='blockshire.studio.plaza.004.1',key='blockshire.studio.plaza.005.1'
const file=new URL('../../../toolbox/studio/buildings/BlockShire-Plaza-Layout.json',import.meta.url)
const original=readFileSync(file,'utf8'),published=JSON.parse(original)
const version1={version:1,buildings:published.buildings.map(({id,x,y,angle})=>({id,x,y,turn:angle/90}))}
const edit=n=>({...published,paving:published.paving.slice(n)})

function memory(initial={}){
  const rows=new Map(Object.entries(initial)),writes=[]
  return {
    rows,writes,
    getItem:k=>rows.get(k)??null,
    setItem(k,v){writes.push(k);rows.set(k,v)},
    removeItem(k){writes.push(k);rows.delete(k)}
  }
}
function replaceGlobal(t,key,value){
  const prior=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,value})
  t.after(()=>prior?Object.defineProperty(globalThis,key,prior):delete globalThis[key])
}

test('reading or inspecting either legacy format is inert, only explicit v2 saves reach the game',async t=>{
  const db=memory(),store=createPlazaStorage(db)
  assert.equal(store.legacy(),null)
  assert.equal(store.read(),null)
  assert.deepEqual(store.history(),[])
  assert.equal(store.backup(),null)
  db.rows.set(oldKey,original)
  assert.deepEqual(store.legacy(),published)
  const raw=JSON.stringify(version1,null,2)
  db.rows.set(oldKey,raw)
  assert.deepEqual(store.legacy(),version1)
  assert.throws(()=>store.save(version1),/格式/)
  assert.deepEqual(db.writes,[])
  const saved=await store.saveLocked(published)
  assert.equal(db.getItem(oldKey),raw)
  assert.ok(!db.writes.includes(oldKey))
  assert.equal(store.backup('004'),raw)
  assert.equal(store.backup(),null)
  assert.deepEqual(store.history(),[saved])
  assert.equal(db.getItem(key),JSON.stringify(published))
  replaceGlobal(t,'localStorage',db)
  replaceGlobal(t,'location',{pathname:'/ver-005/play/editor.html',search:'?previewLayout=1'})
  assert.deepEqual(previewPlaza(),published)
  location.search=''
  assert.equal(previewPlaza(),undefined)
})

test('reload preserves the exact preexisting 005 text and the last 20 independent revisions',()=>{
  const db=memory({[key]:original}),store=createPlazaStorage(db)
  const plan=store.read()
  assert.deepEqual(plan,published)
  plan.buildings[0].x++
  for(let i=1;i<=23;i++)store.save(edit(i))
  const reload=createPlazaStorage(db)
  assert.deepEqual(reload.read(),edit(23))
  assert.equal(reload.backup('005'),original)
  const entries=reload.history()
  assert.equal(entries.length,20)
  for(const [i,item] of entries.entries()){
    assert.ok(Number.isSafeInteger(item.time))
    assert.deepEqual(item.plan,edit(23-i))
  }
  entries[0].plan.paving.length=0
  assert.deepEqual(reload.history()[0].plan,edit(23))
  reload.save(entries.at(-1).plan)
  assert.deepEqual(reload.history()[0].plan,edit(4))
  assert.equal(reload.backup(),original)
})

test('stale tabs cannot replace a new or identical plan and an external Studio edit requires a fresh read',async()=>{
  const db=memory(),a=createPlazaStorage(db),b=createPlazaStorage(db)
  assert.throws(()=>a.save(published),/先读取/)
  a.read();b.read()
  const result=await Promise.allSettled([a.saveLocked(edit(1)),b.saveLocked(edit(2))])
  assert.equal(result.filter(r=>r.status==='fulfilled').length,1)
  assert.match(result.find(r=>r.status==='rejected').reason.message,/重新载入/)
  const saved=a.read()
  b.read()
  a.save(saved)
  assert.throws(()=>b.save(edit(3)),/重新载入/)
  assert.equal(a.history().length,2)
  db.rows.set(key,original)
  assert.throws(()=>a.save(edit(4)),/重新载入/)
  assert.equal(db.getItem(key),original)
  assert.deepEqual(a.read(),published)
  a.save(edit(5))
  assert.deepEqual(b.read(),edit(5))
})

test('a failed history or live write leaves every prior key untouched, including the first save',()=>{
  for(const existing of [false,true])for(const failLive of [false,true]){
    const db=memory({[oldKey]:original}),store=createPlazaStorage(db)
    store.read();store.legacy()
    if(existing)store.save(published)
    const before=new Map(db.rows),put=db.setItem.bind(db)
    db.setItem=(k,v)=>{
      if((k===key)===failLive)throw Error('QuotaExceededError')
      put(k,v)
    }
    assert.throws(()=>store.save(edit(1)),/存储/)
    assert.deepEqual(db.rows,before)
    db.setItem=put
    store.save(edit(1))
    assert.deepEqual(store.read(),edit(1))
  }
})

test('a writer intervening during history staging keeps its layout',()=>{
  const db=memory({[key]:original}),store=createPlazaStorage(db)
  store.read()
  const put=db.setItem.bind(db)
  db.setItem=(k,v)=>{
    put(k,v)
    if(k!==key)db.rows.set(key,JSON.stringify(edit(1)))
  }
  assert.throws(()=>store.save(edit(2)),/重新载入/)
  assert.deepEqual(store.read(),edit(1))
  assert.deepEqual(store.history(),[])
})

test('corrupt current data, damaged history, and oversized exports cannot be overwritten silently',()=>{
  const db=memory({[oldKey]:'{',[key]:original}),store=createPlazaStorage(db)
  assert.throws(()=>store.legacy(),/004/)
  store.read()
  for(const plan of [null,{},version1,{...published,buildings:[]},{...published,note:'x'.repeat(120000)}])
    assert.throws(()=>store.save(plan),/广场/)
  assert.deepEqual(db.writes,[])
  db.rows.set(key,'{')
  assert.throws(()=>store.read(),/005/)
  assert.throws(()=>store.save(published),/读取/)
  assert.equal(db.getItem(key),'{')
  db.rows.set(key,original)
  store.read();store.save(edit(1))
  const archive=db.writes.find(k=>k!==key)
  for(const raw of ['{','null','{}']){
    db.rows.set(archive,raw)
    store.read()
    assert.throws(()=>store.history(),/历史/)
    assert.throws(()=>store.save(edit(2)),/历史/)
    assert.equal(db.getItem(archive),raw)
    assert.deepEqual(store.read(),edit(1))
  }
})

test('waiting for a lock freezes the submitted plan and cannot adopt a later read as its baseline',async t=>{
  const db=memory(),store=createPlazaStorage(db)
  let release
  const wait=new Promise(resolve=>{release=resolve})
  replaceGlobal(t,'navigator',{locks:{request:(_name,run)=>wait.then(run)}})
  store.read()
  const plan=edit(1),first=store.saveLocked(plan)
  plan.paving.length=0
  release()
  await first
  assert.deepEqual(store.read(),edit(1))
  const second=store.saveLocked(edit(2))
  db.rows.set(key,original)
  store.read()
  await assert.rejects(second,/重新载入/)
  assert.equal(db.getItem(key),original)
})

test('storage and lock errors are reported in Chinese and missing Web Locks use snapshot checks',async t=>{
  const broken=createPlazaStorage({getItem(){throw Error('SecurityError')}})
  for(const operation of [broken.read,broken.legacy,broken.history,broken.backup])
    assert.throws(operation,/本机存储/)
  const db=memory(),store=createPlazaStorage(db)
  store.read()
  const browser={locks:{request(){throw Error('SecurityError')}}}
  replaceGlobal(t,'navigator',browser)
  await assert.rejects(store.saveLocked(published),/保存锁/)
  assert.deepEqual(db.writes,[])
  delete browser.locks
  await store.saveLocked(published)
  db.rows.set(key,original)
  await assert.rejects(store.saveLocked(edit(1)),/重新载入/)
})
