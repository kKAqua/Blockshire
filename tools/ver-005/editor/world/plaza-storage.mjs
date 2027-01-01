// The game reads the bare plan. Keep versions and byte-for-byte originals
// together under a separate editor key, never under the 004 key.
const current='blockshire.studio.plaza.005.1'
const previous='blockshire.studio.plaza.004.1'
const archive=current+'.history'
const limit=20
const conflict='另一个页面已更改 005 广场，请先导出当前编辑，再重新载入。'

function parse(raw,label){
  try{return JSON.parse(raw)}
  catch{throw Error(label+' 无法解析，已保留原始数据。')}
}
// Match the preview envelope. The plaza engine owns geometry, paths and IDs.
function valid(plan,legacy=false){
  return Array.isArray(plan?.buildings)&&plan.buildings.length===10&&(
    (legacy&&plan.version===1)||
    (plan.version===2&&Array.isArray(plan.scenery)&&plan.scenery.length<=180&&Array.isArray(plan.paving)))
}
function decode(raw,legacy=false){
  if(raw===null)return null
  const label=legacy?'004 广场':'005 广场'
  const plan=parse(raw,label)
  if(!valid(plan,legacy))throw Error(label+' 格式不兼容，已保留原始数据。')
  return plan
}
function unpack(raw){
  if(raw===null)return {revision:0,original004:null,original005:null,versions:[]}
  const data=parse(raw,'005 广场历史')
  if(!Number.isSafeInteger(data?.revision)||data.revision<1||
     ![data.original004,data.original005].every(v=>v===null||typeof v==='string')||
     !Array.isArray(data.versions)||data.versions.length>limit||
     !data.versions.every(v=>Number.isSafeInteger(v?.time)&&valid(v.plan)))
    throw Error('005 广场历史格式异常，已保留原始数据。')
  return data
}

export function createPlazaStorage(storage){
  let snapshot=null,source=null
  function get(key){
    try{return storage.getItem(key)}
    catch{throw Error('无法读取广场存档，请允许浏览器使用本机存储。')}
  }
  function put(key,raw){
    try{
      if(raw===null)storage.removeItem(key)
      else storage.setItem(key,raw)
    }catch{throw Error('广场保存失败，请检查本机存储权限和剩余空间。')}
  }
  function read(){
    snapshot=null
    const raw=get(current),plan=decode(raw)
    snapshot={raw,history:get(archive)}
    return plan
  }
  function legacy(){
    source=null
    const raw=get(previous),plan=decode(raw,true)
    source=raw
    return plan
  }
  function history(){return unpack(get(archive)).versions}
  function backup(version='005'){
    if(version!=='004'&&version!=='005')throw Error('未知的广场备份版本。')
    return unpack(get(archive))['original'+version]
  }
  function prepare(plan){
    if(!snapshot)throw Error('请先读取 005 广场，再保存。')
    let raw
    try{raw=JSON.stringify(plan)}
    catch{throw Error('广场布局无法序列化，请重新检查数据。')}
    if(!raw||raw.length>120000)throw Error('广场布局为空或超出试玩容量。')
    return {raw,plan:decode(raw),base:snapshot,legacyRaw:source}
  }
  function commit({raw,plan,base,legacyRaw}){
    if(base!==snapshot)throw Error(conflict)
    const entry={time:Date.now(),plan}
    const data=unpack(snapshot.history)
    data.revision++
    data.original004??=legacyRaw
    data.original005??=snapshot.raw
    data.versions.unshift(entry)
    if(data.versions.length>limit)data.versions.pop()
    const next=JSON.stringify(data)
    if(get(current)!==snapshot.raw||get(archive)!==snapshot.history)throw Error(conflict)
    // Stage history first so an exhausted quota cannot replace the live plan.
    // Never roll back over a different writer's history.
    put(archive,next)
    try{
      if(get(current)!==snapshot.raw||get(archive)!==next)throw Error(conflict)
      put(current,raw)
    }catch(error){
      try{if(get(archive)===next)put(archive,snapshot.history)}
      catch{throw Error('无法还原广场历史，请先导出当前编辑，再核对原始备份。')}
      throw error
    }
    snapshot={raw,history:next}
    return entry
  }
  function save(plan){return commit(prepare(plan))}
  async function saveLocked(plan){
    // Freeze the submitted version before waiting for another tab. Old Studio
    // clients and browsers without Web Locks still get the snapshot checks.
    const pending=prepare(plan)
    let acquired=false
    const submit=()=>{acquired=true;return commit(pending)}
    try{
      const locks=globalThis.navigator?.locks
      return locks?.request?await locks.request(current,submit):submit()
    }catch(error){
      if(acquired)throw error
      throw Error('无法取得广场保存锁，请稍后重试。')
    }
  }
  return {read,legacy,save,saveLocked,history,backup}
}
