// Keep all maps in one transaction. The former grid, 004 and the native plaza
// use separate keys. A revision guard prevents stale tabs replacing a project.
const key='BlockShire:005:authoring:1'
let opening
function store(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const op=indexedDB.open(key,1)
  op.onupgradeneeded=()=>op.result.createObjectStore('snapshots')
  op.onerror=()=>reject(op.error)
  op.onsuccess=()=>resolve(op.result)
 })
 return opening
}
async function transaction(write,run){
 const db=await store()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('snapshots',write?'readwrite':'readonly')
  let value,failure
  tx.oncomplete=()=>resolve(value)
  tx.onabort=()=>reject(failure||tx.error||Error('存储不可用，请导出备份'))
  run(tx.objectStore('snapshots'),data=>{value=data},msg=>{failure=Error(msg);tx.abort()})
 })
}
export function readRealm(query=''){
 const params=new URLSearchParams(query)
 return transaction(false,(s,done)=>{
  const index=s.get('index')
  index.onsuccess=()=>{
   const history=index.result||[]
   const row=params.has('live')?history.find(r=>r.published):params.has('revision')?history.find(r=>r.revision===Number(params.get('revision'))):history[0]
   const record=s.get(row?.revision||0)
   record.onsuccess=()=>done({...row,project:record.result,history})
  }
 })
}
export function commitRealm(project,expected,published){
 return transaction(true,(s,done,abort)=>{
  const index=s.get('index')
  index.onsuccess=()=>{
   const prev=index.result||[]
   if((prev[0]?.revision||0)!==expected)return abort('其他窗口已有新版本，请导出你的修改后刷新')
   const revision=expected+1
   const next=[{revision,published,created:Date.now()},...prev].slice(0,20)
   const live=prev.find(v=>v.published)
   if(!published&&live&&!next.includes(live))next.push(live)
   for(const row of prev)if(!next.includes(row))s.delete(row.revision)
   s.put(next,'index');s.put(project,revision);done(revision)
  }
 })
}
