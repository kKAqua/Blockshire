// JSON only. Never derive the repository, branch, API host or credential target from editable form data.
export const pagesRoot = 'https://kkaqua.github.io/Blockshire/'
const api = 'https://api.github.com/repos/kKAqua/Blockshire/git/'
const check = (ok,message)=>{ if(!ok) throw Error(message) }
const enc = new TextEncoder()
const oid = x => typeof x==='string' && /^[0-9a-f]{40}$/.test(x)
const filePattern = /^ver-(004|005)\/nft\/metadata\/(?:releases\/([a-zA-Z0-9_-]{1,48})\/)?(Farm|Items|Farms|Houses|GenesisCharacters|Wildlife)\/([0-9a-f]+)\.json$/
export function validatePath(path) {
  const found = typeof path==='string' && filePattern.exec(path)
  check(found && found[0]===path,'只能写入本站已登记的 NFT 集合目录')
  const [,version,release,collection,id] = found
  const types = ['Farm','Items'].includes(collection)
  check(types ? id.length===64 : /^(0|[1-9]\d{0,77})$/.test(id) && BigInt(id)<2n**256n, '文件编号格式不正确')
  check(version==='005'||types||(collection==='GenesisCharacters' && release),'004 只能更新物品文件或独立的角色外链')
  return {version,collection,id}
}

async function blobId(text) {
  const bytes=enc.encode(text)
  const prefix=enc.encode('blob '+bytes.byteLength+'\0')
  const all=new Uint8Array(prefix.length+bytes.length)
  all.set(prefix)
  all.set(bytes,prefix.length)
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',all)),b=>b.toString(16).padStart(2,'0')).join('')
}

export async function publishFiles(files,token,{signal,fetcher=fetch}={}) {
  check(typeof token==='string'&&token.trim()&&!/\s/.test(token),'缺少 GitHub 仓库写入授权')
  check(Array.isArray(files)&&files.length>0&&files.length<=500,'每批需有 1–500 份文件')
  const paths = new Set()
  const versions = new Set()
  let bytes = 0
  for (const {path,before,content} of files) {
    versions.add(validatePath(path).version)
    check(!paths.has(path)&&versions.size===1,'禁止重复路径或混合版本')
    paths.add(path)
    check(typeof content==='string'&&(before===null||typeof before==='string'),'文件或版本信息缺失')
    const size=enc.encode(content).length
    bytes+=size+enc.encode(before??'').length
    check(size<=1024*1024 && bytes<=8*1024*1024,'文件过大，请拆分批次')
    const doc=JSON.parse(content)
    check(typeof doc?.name==='string'&&doc.name.trim()&&typeof doc.image==='string'&&doc.image.trim(),'JSON 需要名称及图片')
  }
  async function request(route,method='GET',body) {
    const timeout=AbortSignal.timeout(30000)
    const response=await fetcher(api+route,{method,mode:'cors',redirect:'error',cache:'no-store',credentials:'omit',
      referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([timeout,signal]):timeout,
      headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
      ...(body ? {body:JSON.stringify(body)} : {})})
    if (!response.ok) {
      if ([401,403].includes(response.status)) throw Error('GitHub 写入授权无效、已过期或该分支受保护')
      if ([409,422].includes(response.status)) throw Error('仓库版本冲突或提交被拒绝，请重新加载后核对')
      throw Error('GitHub 请求失败 · HTTP '+response.status)
    }
    return response.json()
  }
  const head = (await request('ref/heads/gh-pages')).object?.sha
  check(oid(head),'无法确认 gh-pages 版本')
  const base = (await request('commits/'+head)).tree?.sha
  check(oid(base),'无法确认发布目录')
  const dirs = new Map()
  async function fileAt(path) {
    let tree = base
    for(const segment of path.split('/')) {
      if(!dirs.has(tree)) {
        const result = await request('trees/'+tree)
        check(result.sha===tree && !result.truncated && Array.isArray(result.tree),'目录响应不完整')
        dirs.set(tree,new Map(result.tree.map(x=>[x.path,x])))
      }
      const entry=dirs.get(tree).get(segment)
      if(!entry) return null
      const leaf=segment.endsWith('.json')
      check(oid(entry.sha) && (leaf ? entry.type==='blob'&&entry.mode==='100644' : entry.type==='tree'&&entry.mode==='040000'),'目标目录类型异常')
      if(leaf) return entry.sha
      tree=entry.sha
    }
  }
  const updates=[]
  for (const {path,before,content} of files) {
    const current = await fileAt(path)
    if(current===await blobId(content)) continue
    check(current===(before===null?null:await blobId(before)), '已被其他人修改或目标路径已存在，请刷新核对 · '+path)
    updates.push({path,mode:'100644',type:'blob',content})
  }
  if(!updates.length) return {sha:head,changed:0}
  const {sha:tree} = await request('trees','POST',{base_tree:base,tree:updates})
  check(oid(tree),'无法确认新目录版本')
  const {sha} = await request('commits','POST',{message:'Update '+updates.length+' NFT metadata files from BlockShire Dashboard',tree,parents:[head]})
  check(oid(sha),'无法确认提交编号')
  let updated
  try { updated=await request('refs/heads/gh-pages','PATCH',{sha,force:false}) }
  catch(error) { throw Error(error.message+' · 请核对 gh-pages 提交 '+sha+'，未执行链上变更') }
  check(updated.object?.sha===sha,'分支写入状态待核对 · '+sha)
  return {sha,changed:updates.length}
}

function delay(ms,signal) {
  return new Promise((resolve,reject)=>{
    const abort=()=>{clearTimeout(id);reject(signal.reason)}
    const id=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve()},ms)
    signal?.addEventListener('abort',abort,{once:true})
  })
}
export async function verifyFiles(files,sha,{signal,fetcher=fetch,onProgress=()=>{},attempts=25,interval=8000}={}) {
  check(oid(sha),'发布版本无效')
  const remaining = new Set(files)
  for (let i=0;i<attempts;i++) {
    signal?.throwIfAborted()
    if(i) await delay(interval,signal)
    const list=[...remaining]
    for(let j=0;j<list.length;j+=6) {
      await Promise.all(list.slice(j,j+6).map(async f=>{
        validatePath(f.path)
        try {
          const timeout=AbortSignal.timeout(15000)
          const response=await fetcher(pagesRoot+f.path+'?v='+sha+'&check='+i,{
            cache:'no-store',redirect:'error',credentials:'omit',signal:signal?AbortSignal.any([signal,timeout]):timeout})
          if(response.ok&&await response.text()===f.content) remaining.delete(f)
        } catch { signal?.throwIfAborted() }
      }))
      onProgress(files.length-remaining.size,files.length)
      // Avoid requesting the whole collection from a deployment still being built.
      if(j===0 && remaining.size===list.length) break
    }
    if(!remaining.size) return
  }
  throw Error('已提交，仍有 '+remaining.size+' 份文件未通过线上回读 · '+[...remaining][0].path+'。未执行链上变更')
}
