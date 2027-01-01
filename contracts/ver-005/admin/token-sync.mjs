import {getAddress, hexlify, toUtf8Bytes} from 'ethers'
import {challengeMessage} from './token-challenge.mjs'
import {pagesRoot,publishFiles,validatePath,verifyFiles} from './token-publish.mjs'
import {validateURL} from './token-transport.mjs'

const check=(ok,message)=>{ if(!ok) throw Error(message) }
const key=row=>row.collection+':'+row.id
const types=c=>['Farm','Items'].includes(c)
export const fileName=row=>(row.standard==='ERC-1155'||types(row.collection)?BigInt(row.id).toString(16).padStart(64,'0'):row.id)+'.json'
const pretty=value=>JSON.stringify(value,null,2)+'\n'
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const identity=['Collection','Standard','Generation','Generation ID','Design ID','Token ID']
const identityOf=doc=>doc.attributes?.filter(a=>identity.includes(a.trait_type))
const versionOf=session=>session.inlineOnly?'005':'004'
const rootOf=session=>pagesRoot+'ver-'+versionOf(session)+'/nft/metadata/'
const staticType=(session,row)=>!session.inlineOnly && types(row.collection)
function pathOf(session,row,url) {
  check(url?.startsWith(rootOf(session)) && url.endsWith('/'+row.collection+'/'+fileName(row)),'目标路径与集合、编号或部署不匹配 · '+key(row))
  const path=url.slice(pagesRoot.length)
  validatePath(path)
  return path
}
// Keep overrides in the same public repository as the Studio assets. Only
// canonical, literal PNG paths are allowed, with no URL rewriting or redirects.
export const repositoryPNG = url => typeof url==='string' && url.length<=512 &&
  /^https:\/\/kkaqua\.github\.io\/Blockshire\/(?:[\w-]+\/)*[\w-]+\.png$/.test(url)
export function canEdit(session,row) {
  if (session.inlineOnly && row.collection==='GenesisCharacters') return false
  return !!session.prepareBatch && (session.inlineOnly || session.tag==='ver-005-dev') &&
    ['GenesisCharacters','Houses','Farms','Wildlife','Farm','Items'].includes(row.collection)
}
export function canManageDirectory(session,row) {
  return !session.inlineOnly && canEdit(session,row)
}
export function editableEntry(session,row,record) {
  check(canEdit(session,row),'该合约未开放管理入口')
  check(record?.rawJSON && !record.error,'无法读取 '+key(row)+' 的原始 JSON')
  const file=staticType(session,row) && record.storage==='external'
  if(file) pathOf(session,row,record.jsonURL)
  else check(typeof record.imageOverride==='string','无法确认当前图片设置 · '+key(row))
  const original=JSON.parse(record.rawJSON)
  const draft={collection:row.collection,token_id:row.id,...(file?{metadata:original}:{image:original.image})}
  return {row,record,file,draft}
}

// Never trust file paths, wallet targets or prior values supplied by an import.
export function planEdits(session,sources,edits,validateDraft) {
  const index=new Map(sources.map(s=>[key(s.row),s]))
  const seen=new Set(), files=[],changes=[],summary=[]
  check(Array.isArray(edits)&&edits.length,'请选择要保存的编号')
  for (const item of edits) {
    const id=item?.collection+':'+item?.token_id
    const source=index.get(id)
    check(source && typeof item.token_id==='string' && !seen.has(id),'未知或重复的编号 · '+id)
    seen.add(id)
    const {row,record,file}=source
    check(canEdit(session,row),'集合不支持修改')
    const before=JSON.parse(record.rawJSON)
    if(file) {
      check(Object.keys(item).length===3 && item.metadata,'外部文件需要 metadata · '+id)
      const content=pretty(item.metadata)
      const doc=validateDraft(content,row)
      check(equal(identityOf(before),identityOf(doc)) && before.token_id===doc.token_id,'不可修改身份属性 · '+id)
      if(equal(before,doc))continue
      check(/^https:\/\/|^ipfs:\/\//.test(doc.image),'请使用 HTTPS 或 IPFS 图片地址')
      const path=pathOf(session,row,record.jsonURL)
      files.push({path,before:record.rawJSON,content})
      const fields=[...new Set([...Object.keys(doc),...Object.keys(before)])].filter(k=>!equal(doc[k],before[k]))
      summary.push({id,label:fields.join('、'),target:record.jsonURL})
    } else {
      check(Object.keys(item).length===3 && typeof item.image==='string','内联合约只能在这里设置 image · '+id)
      const next=item.image.trim()
      if(next===before.image || next===record.imageOverride)continue
      validateURL('image',next)
      if (session.inlineOnly) check(!next || repositoryPNG(next),'请选择 BlockShire GitHub Pages 下的 PNG')
      changes.push({row,kind:'image',next,prior:record.imageOverride,priorDirectory:record.directory})
      summary.push({id,label:'setImageURI',target:next||'恢复合约自动选图'})
    }
  }
  check(summary.length,'内容未变化，无需发布或签名')
  return {files,changes,summary}
}

// Select complete collections, never switch a directory using search results alone.
export function planDirectory(session,records,collection,next) {
  check(!session.inlineOnly,'005 始终返回链上内联 JSON')
  const selected=session.rows.filter(r=>r.collection===collection)
  check(selected.length && selected.every(r=>canManageDirectory(session,r)),'请选择已登记集合')
  check(selected.length===records.length,'切换目录需要整个集合')
  validateURL('base',next)
  const row=selected[0],prior=records[0].baseURI
  check(typeof prior==='string' && next!==prior,'当前目录未知或未变化')
  const files=[],summary=[],verify=[]
  const byId=new Map(records.map(x=>[x.collection+':'+x.token_id,x]))
  for(const token of selected) {
    const record=byId.get(key(token))
    check(record && record.baseURI===prior && record.rawJSON && !record.error,'集合文件不完整 · '+key(token))
    if(!next)continue
    const url=next+fileName(token)
    check(types(collection)||collection==='GenesisCharacters','004 该目录按款式寻址，无法保留独立属性')
    const path=pathOf(session,token,url)
    check(path.includes('/metadata/releases/'),'请使用新的版本目录，避免覆盖 Studio 模板')
    files.push({path,before:null,content:record.rawJSON})
  }
  const kind='base'
  summary.push({id:collection+' · 全部 '+selected.length+' 条',label:'setBaseURI',target:next||'恢复内联 JSON'})
  return {files,changes:[{row,kind,next,prior,priorDirectory:records[0].directory}],summary,verify}
}
export function directoryRoot(session,collection,slug) {
  check(/^[\w-]{1,48}$/.test(slug),'目录代号仅支持 1–48 位字母、数字、下划线或连字符')
  return rootOf(session)+'releases/'+slug+'/'+collection+'/'
}

export async function publishThroughService(base,session,files,provider,signal) {
  check(!!provider?.request,'请连接 Genesis 管理员钱包')
  const endpoint=new URL(base)
  check(endpoint.protocol==='https:'&&!endpoint.username&&!endpoint.password&&!endpoint.search&&!endpoint.hash,'发布服务地址无效')
  async function post(method,data) {
    const response=await fetch(base.replace(/\/$/,'')+'/'+method,{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',
      headers:{'content-type':'application/json'},body:JSON.stringify(data),signal})
    const body=await response.json()
    check(response.ok,body?.error||'发布服务未接受请求')
    return body
  }
  const {nonce,expiresAt,message,digest}=await post('challenge',{files})
  const expected=challengeMessage({nonce,expiresAt,owner:session.owner,genesis:session.addresses.Genesis,version:versionOf(session),files})
  const now=Math.floor(Date.now()/1000)
  check(expiresAt>now&&expiresAt<=now+210&&expected.message===message&&digest===expected.digest,'发布挑战过期或与本批文件不符')
  const [account]=await provider.request({method:'eth_requestAccounts'})
  check(getAddress(account)===getAddress(session.owner)&&BigInt(await provider.request({method:'eth_chainId'}))===84532n,'请使用 Base Sepolia 管理员钱包')
  signal.throwIfAborted()
  const signature=await provider.request({method:'personal_sign',params:[hexlify(toUtf8Bytes(message)),account]})
  return post('publish',{nonce,files,signature})
}

export async function executePlan(plan,{session,provider,signal,token,service,onProgress=()=>{},onCommit=()=>{},
  publish=publishFiles,verify=verifyFiles,checkDynamic,review,priorCommit}) {
  const {files,changes}=plan
  signal.throwIfAborted()
  check(session.chainId===84532 && (session.inlineOnly||session.tag==='ver-005-dev'),'请核对管理轮次')
  check(files.length||changes.length,'没有变更')
  if(session.inlineOnly) check(!files.length && !plan.verify?.length && changes.every(
    c=>c.kind==='image' && canEdit(session,c.row) && (!c.next || repositoryPNG(c.next))
  ),'005 仅支持链上图片设置')
  let wallet
  if(changes.length) {
    onProgress('正在检查管理员、合约和旧值，并模拟交易…')
    wallet=await session.prepareBatch(changes,provider)
  }
  signal.throwIfAborted()
  if(wallet && !(await review(wallet)))throw Error('未确认，无变更')
  signal.throwIfAborted()
  let commit=priorCommit
  if(files.length) {
    if(!commit) {
      onProgress('正在核对文件版本并提交 '+files.length+' 份 JSON…')
      commit=service ? await publishThroughService(service,session,files,provider,signal) : await publish(files,token,{signal})
      onCommit(commit)
    }
    await verify(files,commit.sha,{signal,onProgress:(n,total)=>onProgress('已提交 · 正在从公开地址回读 '+n+' / '+total)})
    onProgress('文件已发布并回读 · '+files.length+' 份')
  }
  if(plan.verify?.length) await checkDynamic(plan.verify,signal,onProgress)
  signal.throwIfAborted()
  if(!wallet)return {commit,ok:true}
  const outcome=await wallet.send(x=>onProgress('链上操作 '+(x.index+1)+' / '+wallet.count+' · '+x.status,x))
  const ok=outcome.results.length===wallet.count && outcome.results.every(x=>x.status==='confirmed')
  return {commit,ok,outcome}
}
