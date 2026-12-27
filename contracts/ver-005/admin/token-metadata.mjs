import {createEditor} from './token-editor.mjs'
import {canEdit,canManageDirectory,repositoryPNG} from './token-sync.mjs'
import {resolver} from './token-endpoints.mjs'
import {openSession} from './token-session.mjs'

const labels = {
  GenesisCharacters:'角色', Houses:'房屋', Farms:'农场', Wildlife:'宠物', Livestock:'活体动物',
  Farm:'农牧物品', Items:'道具', Apparel:'服装', Furniture:'家具',
}
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const key = row => row.collection + ':' + row.id
const is721 = row => row.standard === 'ERC-721'
const filename = row => (is721(row) ? row.id : BigInt(row.id).toString(16).padStart(64,'0')) + '.json'
// A token dump belongs to its deployment. Design templates have their own
// directory and are never replaced with the JSON of an individual token.
export const exportPath = (row,session) => {
  const scope=session?.addresses?.Genesis
  const root=scope?'nft/backups/'+session.chainId+'/'+scope.toLowerCase()+'/':''
  return root+row.collection+'/metadata/'+row.id+'.json'
}
export const draftKey = (session, row) => ['blockshire.metadata.v1',session.chainId,session.addresses[row.collection].toLowerCase(),row.id].join(':')
const isData = uri => /^data:application\/json(?:;[^,]*)?,/i.test(uri)
const https = s => {
  try {
    const u = new URL(s)
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''
  } catch { return '' }
}
const svgPrefix = 'data:image/svg+xml;base64,'
// Only accept the exact, self-contained pixel language emitted by Studio's
// on-chain renderer. No XML insertion, entities, links, CSS or event handlers.
export function portraitSVG(image) {
  if (typeof image!=='string' || !image.startsWith(svgPrefix) || image.length>256*1024) return false
  try {
    const body = image.slice(svgPrefix.length)
    const svg = atob(body)
    if (btoa(svg)!==body) return false
    const head = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#[\da-fA-F]{6}"\/>/.exec(svg)
    if (!head) return false
    const shape = /<path fill="#[\da-fA-F]{6}" d="(?:M\d{1,4} \d{1,4}H\d{1,4}V\d{1,4}H\d{1,4}Z)+"\/>/y
    shape.lastIndex=head[0].length
    while (shape.test(svg)) if (svg.length===shape.lastIndex+6 && svg.endsWith('</svg>')) return true
  } catch {}
  return false
}
const safeImage = s => typeof s==='string' && (https(s) || /^data:image\/(?:jpeg|png|gif|webp);base64,[\w+/]+=*$/i.test(s) || portraitSVG(s))
function previewable(row,image) {
  return row.collection==='GenesisCharacters' ? portraitSVG(image) : repositoryPNG(image)
}
const action = (id,label,cls='mini') => '<button type="button" class="btn '+cls+'" data-tm="'+id+'">'+label+'</button>'
const link = (url,text) => https(url) ? '<a href="'+esc(https(url))+'" rel="noopener noreferrer" target="_blank">'+esc(text)+'</a>' : esc(text)
const copy = s => '<button type="button" class="tm-copy" data-tm="copy" data-copy="'+esc(s)+'">复制</button>'
const hint = (s,error=false) => '<p class="tm-note'+(error?' tm-error':'')+'" role="status">'+esc(s)+'</p>'
const field = (title,uri,empty='未设置') => {
  const value = String(uri ?? '')
  const body = value.length > 190
    ? '<details><summary>'+esc(value.slice(0,58))+'… · 展开</summary><code>'+esc(value)+'</code></details>'
    : link(value,value)
  return '<div class="tm-field"><span>'+esc(title)+'</span><div>'+(value ? body : esc(empty))+'</div>'+(value ? copy(value) : '')+'</div>'
}
const limit = 2 * 1024 * 1024
function parseObject(text) {
  if (typeof text !== 'string' || text.length > limit) throw Error('单份 JSON 不可超过 2 MiB')
  const value = JSON.parse(text)
  if (!value || Array.isArray(value) || typeof value !== 'object') throw Error('元数据须为 JSON 对象')
  return value
}
export function validateDraft(text,row) {
  const doc = parseObject(text)
  if (typeof doc.name !== 'string' || !doc.name.trim()) throw Error('请填写 name')
  if (!safeImage(doc.image) && !(typeof doc.image === 'string' && /^ipfs:\/\/[^/\s]+[^\s]*$/.test(doc.image)))
    throw Error('image 需要有效的 HTTPS、IPFS 或内联图片地址')
  if ('attributes' in doc && (!Array.isArray(doc.attributes) || doc.attributes.some(a=>!a || typeof a !== 'object' || !('value' in a))))
    throw Error('attributes 须为属性对象数组，每项需包含 value')
  const ids = (doc.attributes || []).filter(a=>a.trait_type==='Token ID').map(a=>a.value)
  if ('token_id' in doc) ids.push(doc.token_id)
  if (ids.some(x=>String(x)!==row.id || (typeof x==='number' && !Number.isSafeInteger(x))))
    throw Error('Token ID 与所选资产不符，大编号请使用完整十进制字符串')
  return doc
}

export function resolveURI(row,uri) {
  if (typeof uri !== 'string' || !uri) throw Error('合约返回空 URI')
  return is721(row) || isData(uri) ? uri : uri.replaceAll('{id}',filename(row).slice(0,-5))
}

// Only our pinned deployment may generate or refresh mirror URLs. Arbitrary
// image overrides remain visible as text links but are never fetched here.
function mirrorPath(origin,row) {
  if (!origin || !Object.hasOwn(labels,row.collection)) return ''
  const u = new URL(origin)
  if (u.protocol!=='https:' || u.origin!==origin || !/^(0|[1-9]\d{0,77})$/.test(row.id) || BigInt(row.id)>=1n<<256n)
    throw Error('服务或编号无效')
  return origin+'/nft/'+row.collection+'/metadata/'+filename(row)
}
export function trustedArt(image,origin=resolver) {
  if (typeof image!=='string' || !image) return false
  const studio = 'https://kkaqua.github.io/Blockshire/nft/'
  if (image.startsWith(studio)) {
    const path=image.slice(studio.length)
    if(/^Wildlife\/tokens\/84532\/0x[0-9a-f]{40}\/images\/[1-9]\d{0,77}\.png$/.test(path))return true
    const parts = /^([A-Za-z]+)\/images\/(0|[1-9]\d{0,77})\.png$/.exec(path)
    return !!parts && Object.hasOwn(labels,parts[1])
  }
  const prefix=origin+'/nft/'
  return !!origin && image.startsWith(prefix) &&
    /^(GenesisCharacters|Wildlife)\/images\/looks\/[\da-f]{16}\.png$/.test(image.slice(prefix.length))
}
async function bounded(response) {
  if (Number(response.headers.get('Content-Length'))>limit) throw Error('文件超过 2 MiB')
  const reader=response.body?.getReader()
  if (!reader) throw Error('没有文件内容')
  const chunks=[]
  let n=0
  for (;;) {
    const {done,value}=await reader.read()
    if (done) break
    n+=value.byteLength
    if (n>limit) {
      await reader.cancel()
      throw Error('文件超过 2 MiB')
    }
    chunks.push(value)
  }
  return new Blob(chunks)
}
async function checkPNG(response,decode) {
  const content=await bounded(response)
  const header=new Uint8Array(await content.slice(0,24).arrayBuffer())
  if (header.length!==24 || ![137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82].every((b,i)=>header[i]===b))
    throw Error('图片不是 PNG')
  const v=new DataView(header.buffer)
  const width=v.getUint32(16),height=v.getUint32(20)
  if (!width || !height || width>4096 || height>4096) throw Error('图片尺寸异常')
  const bitmap=await decode(content.slice(0,content.size,'image/png'))
  try {
    if (bitmap.width!==width || bitmap.height!==height) throw Error('图片解码失败')
  } finally {bitmap.close()}
  return width+' × '+height
}

async function inlineDocument(row,source,signal) {
  if (source.directory || !source.uri?.startsWith('data:application/json;base64,') ||
      (source.liveURI!==undefined && source.liveURI!==source.uri)) throw Error('未取得一致的链上内联 JSON')
  const json=await readJSON(source.uri,signal)
  const doc=validateDraft(json.raw,row)
  if (!Array.isArray(doc.attributes) || (is721(row) ? doc.token_id!==row.id :
    !doc.attributes.some(t=>t.trait_type==='Design ID' && String(t.value)===row.id)))
    throw Error('编号与集合记录不符')
  if (row.collection==='GenesisCharacters' && !portraitSVG(doc.image)) throw Error('角色图片不是有效的链上 SVG')
  return json
}

async function decodePortrait(image) {
  const preview=new Image()
  preview.src=image
  await preview.decode()
  if(preview.naturalWidth!==1024 || preview.naturalHeight!==1024) throw Error('角色图片尺寸异常')
}

// A repair recomputes the same public resources and then independently reads
// them back. It never changes the collection, wallet, origin or token settings.
export async function auditToken(session,row,{
  origin=resolver,fetcher=fetch,decode=blob=>createImageBitmap(blob),signal,
  activation=false,repair=false,minimum,decodeSVG=decodePortrait,
}={}) {
  const report={row,ok:false}
  let step='配置'
  try {
    signal.throwIfAborted()
    if (![84532,31337].includes(session.chainId) || !session.atBlock) throw Error('请连接已验证的部署')
    const get=async (url,cache,mime)=>{
      const response=await fetcher(url,{method:'GET',cache,credentials:'omit',redirect:'error',
        referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])})
      if (!response.ok || response.status!==200) throw Error('HTTP '+response.status)
      if (response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!==mime)
        throw Error('响应格式不正确')
      return response
    }
    if (session.inlineOnly) {
      step='链上原文'
      const {height,hash}=await session.auditBlock(minimum)
      const source=await session.atBlock(row,height,hash)
      const {doc}=await inlineDocument(row,source,signal)
      const image=doc.image
      Object.assign(report,{block:height,hash,directory:false,matched:true,image})
      step='图片'
      if (!previewable(row,image)) throw Error('非项目 PNG，未自动访问')
      if (row.collection==='GenesisCharacters') {
        await decodeSVG(image)
        report.dimensions='SVG 1024 × 1024'
      } else {
        const response=await get(image,repair?'reload':'no-store','image/png')
        report.dimensions='PNG '+await checkPNG(response,decode)
      }
      signal.throwIfAborted()
      report.ok=true
      return report
    }
    report.url=mirrorPath(origin,row)
    if (!report.url) throw Error('未配置动态读取服务')
    async function compare(cache) {
      step='公共 JSON'
      const response=await get(report.url,cache,'application/json')
      const contract=response.headers.get('X-BlockShire-Collection')
      if (!/^0x[\da-f]{40}$/i.test(contract) || contract.toLowerCase()!==session.addresses[row.collection]?.toLowerCase())
        throw Error('服务的集合地址与本轮部署不匹配')
      const value=response.headers.get('X-BlockShire-Block')
      const hash=response.headers.get('X-BlockShire-Block-Hash')
      const height=Number(value)
      if (!Number.isSafeInteger(height) || height<1 || value!==String(height) || !/^0x[\da-f]{64}$/i.test(hash))
        throw Error('缺少有效的区块高度或哈希')
      if (height<session.block || height<(report.block||0)) throw Error('服务区块落后，请稍后重试')
      report.block=height
      report.hash=hash
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await (await bounded(response)).arrayBuffer())
      const doc=parseObject(text)
      if (!doc.name || !Array.isArray(doc.attributes)) throw Error('缺少名称或属性')
      if (is721(row) ? doc.token_id!==row.id :
        !doc.attributes.some(t=>t?.trait_type==='Design ID' && String(t.value)===row.id))
        throw Error('编号与集合记录不符')
      step='链上原文'
      const source=await session.atBlock(row,height,hash)
      if (!isData(source.liveURI)) throw Error('未读到内联原文')
      report.directory=source.directory
      if (!activation && source.directory && source.uri!==report.url)
        throw Error('合约地址与已配置的公共 JSON 路径不符')
      const {raw}=await readJSON(source.liveURI,signal)
      // Numeric traits may be wider than a JS Number. Never parse/stringify
      // to compare them, including the artwork field in the same document.
      if (raw!==text) throw Error('同一区块的 JSON 内容不一致')
      report.matched=true
      step='图片'
      report.image=doc.image
      if (!doc.image) throw Error('缺少 image')
      if (!trustedArt(doc.image,origin)) throw Error('外部图片须人工核对，未自动访问')
      report.dimensions=await checkPNG(await get(doc.image,cache,'image/png'),decode)
    }
    if (repair) {
      await compare('reload')
      report.matched=false
      report.dimensions=null
    }
    await compare('no-store')
    signal.throwIfAborted()
    report.ok=true
  } catch (err) {
    signal.throwIfAborted()
    report.error=step+' · '+err.message
  }
  return report
}
export async function auditRows(session,rows,options,progress=()=>{}) {
  const results=[]
  for(let start=0;start<rows.length;start+=3) {
    options.signal.throwIfAborted()
    const part=rows.slice(start,start+3)
    results.push(...await Promise.all(part.map(row=>auditToken(session,row,options))))
    progress(results.length,rows.length)
  }
  return results
}

export async function readJSON(uri,signal) {
  let raw
  if (isData(uri)) {
    if (uri.length>limit*3+128) throw Error('内联 JSON 超过限制')
    const i = uri.indexOf(',')
    const body = decodeURIComponent(uri.slice(i+1))
    raw = /;base64$/i.test(uri.slice(0,i))
      ? new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(body),c=>c.charCodeAt(0))) : body
  } else {
    if (!https(uri)) throw Error('当前浏览器不能直读该协议，请按原始 URI 核对外部文件')
    const u = new URL(uri)
    if (![location.origin,'https://kkaqua.github.io','https://raw.githubusercontent.com',resolver].includes(u.origin))
      throw Error('此站点不在可自动读取的来源中，请打开外部文档核对')
    const res = await fetch(u,{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])})
    if (!res.ok) throw Error('外部 JSON 请求失败 · HTTP '+res.status)
    if (Number(res.headers.get('content-length')) > limit) throw Error('外部 JSON 超过 2 MiB')
    raw = await res.text()
  }
  return {raw,doc:parseObject(raw)}
}

export function filterRows(rows,{collection,query,design}) {
  const q = query.trim().toLowerCase().replace(/^#/,'')
  const number = /^\d+$/.test(q)
  return rows.filter(r=>(!collection || collection===r.collection) && (design==null || design===r.design) &&
    (!q || (number ? q===r.id : [r.name,labels[r.collection],r.collection].join(' ').toLowerCase().includes(q))))
}

export function displayName(row,doc) {
  const name = String(doc?.name || row.name || labels[row.collection]).trim()
  const suffix = ' #'+row.id
  return name.endsWith(suffix) ? name.slice(0,-suffix.length) : name
}

// All chain reads use the selected block. Remote files are captured separately
// and marked with their retrieval time. Never fill failed reads from a template.
export async function collectMetadata(session,selected,signal,onProgress=()=>{}) {
  const {tag,chainId,block,addresses} = session
  const entries = []
  for (let i=0;i<selected.length;i+=6) {
    signal.throwIfAborted()
    const part = selected.slice(i,i+6)
    let results
    if (session.readMany) results = await session.readMany(part)
    else results = await Promise.all(part.map(row=>session.read(row)))
    const batch = await Promise.all(part.map(async (row,n)=>{
      const {uri,base,imageOverride,holder,design,template,art} = {...row,...results[n]}
      const record = {contract:addresses[row.collection],collection:row.collection,standard:row.standard,
        token_id:row.id,design,holder,uri,baseURI:base,imageOverride,directory:results[n].directory,template,defaultImage:art,exportPath:exportPath(row,session)}
      try {
        const resolved = resolveURI(row,uri)
        const inline = isData(uri)
        record.storage = inline ? 'inline' : 'external'
        record.jsonURL = inline ? null : resolved
        const {doc,raw} = session.inlineOnly ? await inlineDocument(row,results[n],signal)
          : await readJSON(results[n].liveURI || resolved,signal)
        if (record.directory) record.storage='dynamic'
        else if (!inline) record.retrievedAt = new Date().toISOString()
        record.image = doc.image ?? null
        record.external_url = doc.external_url ?? null
        record.rawJSON = raw
      } catch (error) {
        signal.throwIfAborted()
        record.error = error.message
      }
      return record
    }))
    entries.push(...batch)
    onProgress(entries.length,selected.length)
  }
  return {tag,chainId,block,failed:entries.filter(r=>r.error).length,entries}
}

let sequence, previous = {}
export function closeTokens() { sequence?.abort() }
export async function mountTokens(root,options) {
  closeTokens()
  if (!root) return
  const life = sequence = new AbortController()
  const {signal} = life
  const {live,openPublic,save,releaseTag,notify} = options
  const active = () => root.isConnected && !signal.aborted
  const $ = selector => root.querySelector(selector)
  const styles = new URL('./token-metadata.css',import.meta.url)
  styles.search = new URL(import.meta.url).search
  if (!document.querySelector('link[data-token-styles]')) {
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = styles.href
    css.dataset.tokenStyles = ''
    document.head.append(css)
  }
  if (!live && !openPublic) {
    root.innerHTML = hint('请先连接已验证的部署轮次。沙盒只提供款式模板，不代表已铸造的 Token。')
    return
  }
  const reload = () => live ? options.refresh() : mountTokens(root,{...options,focus:null})
  function progress(text) { if (active()) root.innerHTML = '<div class="panel">'+hint(text)+'</div>' }
  progress('正在核验部署轮次并读取链上编号…')
  let session
  try {
    session = live ? await openSession({...options,signal}) : await openPublic({progress,signal})
  } catch (e) {
    if (!active()) return
    root.innerHTML = '<div class="panel">'+hint('未取得已验证的链上数据 · '+e.message,true)+action('reload','重新读取')+'</div>'
    $('[data-tm="reload"]').onclick = reload
    return
  }
  if (!active()) return
  const {tag,chainId,addresses,block,rows} = session
  const scope = [tag,chainId,addresses.Genesis].join('/')
  const filter = previous = {scope,collection:'',query:'',...(previous.scope===scope?previous:{}),
    ...(options.focus ? {...options.focus,query:'',selected:''} : {})}
  const scan = chainId===84532 ? 'https://sepolia.basescan.org/' : ''
  const ids = new Map(rows.map(r=>[key(r),r]))
  const counts = rows.filter(is721).length
  const collections = Object.keys(labels).filter(c=>addresses[c])
  const auditEnabled = session.inlineOnly && !!session.auditBlock
  root.innerHTML = '<section class="panel tm-panel"><div class="tm-bar"><div><strong>'+esc(tag)+'</strong> · '+
    esc(chainId===84532?'Base Sepolia':chainId)+' · '+link(scan && scan+'block/'+block,'区块 #'+block)+
    '<small>ERC-721 · '+counts+' 件　ERC-1155 · '+(rows.length-counts)+' 种</small></div>'+
    '<div class="tm-actions">'+(auditEnabled?action('audit-all','核对筛选结果'):'')+
    (session.prepareBatch?action('bulk','批量编辑','primary'):'')+action('reload','刷新链上数据')+
    '</div></div><section id="tm-audit" hidden></section><section id="tm-sync" hidden></section><div class="tm-grid"><aside class="tm-rail">'+
    '<select aria-label="筛选 NFT 集合" id="tm-collection"><option value="">全部集合</option>'+
    collections.map(c=>'<option value="'+c+'">'+labels[c]+' · '+c+' ('+rows.filter(x=>x.collection===c).length+')</option>').join('')+
    '</select><input type="search" id="tm-query" aria-label="查找 Token" placeholder="完整 Token ID 或名称" autocomplete="off">'+
    '<div class="tm-bar"><small id="tm-total"></small>'+action('clear','清除筛选','flat')+'</div>'+
    '<div id="tm-list" aria-label="Token 列表"></div><div class="tm-actions">'+action('index','导出筛选清单')+action('bundle','批量导出 JSON 与路径')+'</div><small id="tm-export" role="status"></small></aside>'+
    '<div id="tm-detail" aria-live="polite"></div></div></section>'
  $('#tm-collection').value = filter.collection
  $('#tm-query').value = filter.query
  let current, matches, request=0, exporting=false, auditing=false, auditResult=[]
  const sync=createEditor({host:$('#tm-sync'),session,signal,collectMetadata,validateDraft,auditToken,reload,notify})
  const detail = $('#tm-detail')
  const audit = $('#tm-audit')
  async function review(selected,repair=false) {
    if (!auditEnabled || auditing || !selected.length) return
    if (!$('#tm-sync').hidden) return notify('请先关闭编辑区再核对，保留未提交的内容。')
    auditing=true
    audit.hidden=false
    auditResult=[]
    const controls=root.querySelectorAll('[data-tm="reload"],[data-tm="bulk"],[data-tm="audit-all"]')
    for (const el of controls) el.disabled=true
    $('.tm-grid').inert=true
    const title=repair?'重新核对':'核对元数据'
    const progress=(n,total)=>{if(active())audit.innerHTML=hint(title+' · '+n+' / '+total)}
    try {
      progress(0,selected.length)
      audit.scrollIntoView({block:'nearest'})
      auditResult=await auditRows(session,selected,{signal,repair},progress)
      if (!active()) return
      const failed=auditResult.filter(x=>!x.ok)
      const detail=({row,block,ok,error,url,directory,dimensions,matched,image})=>
        '<li class="'+(ok?'':'tm-error')+'"><b>'+esc(labels[row.collection]+' #'+row.id)+'</b>'+
        '<span>'+esc([block?'区块 #'+block:'',directory===false?'链上内联':'',
          matched?'JSON 一致':'',dimensions,error].filter(Boolean).join(' · '))+'</span>'+
        '<span>'+(url?link(url,'JSON'):'')+' '+(repositoryPNG(image)?link(image,'图片'):'')+'</span></li>'
      audit.innerHTML='<div class="tm-bar"><strong>'+title+' · 通过 '+(selected.length-failed.length)+
        ' / '+selected.length+'　待处理 '+failed.length+'</strong><div class="tm-actions">'+
        (!repair || failed.length?action('repair',failed.length?'复核异常项':'复核本批'):'')+
        action('hide-audit','收起')+'</div></div>'+
        '<small>按快照区块核对链上原文与图片。复核不会发起交易，也不会清除钱包或市场缓存。</small>'+
        '<ol>'+[...failed,...auditResult.filter(x=>x.ok)].map(detail).join('')+'</ol>'
    } finally {
      auditing=false
      if (active()) {
        for (const el of controls) el.disabled=false
        $('.tm-grid').inert=false
      }
    }
  }
  function drawList() {
    $('#tm-total').textContent = (filter.design==null?'':'款式 #'+filter.design+' · ')+matches.length+' 条'
    $('#tm-list').innerHTML = matches.map(r=>'<button type="button" data-tm="select" data-key="'+esc(key(r))+
      '" aria-pressed="'+(filter.selected===key(r))+'"><small>'+labels[r.collection]+' · #'+esc(r.id)+'</small><b>'+
      esc(r.name || r.collection)+'</b></button>').join('')
  }
  function search() {
    matches = filterRows(rows,filter)
    const row = matches.find(r=>key(r)===filter.selected) || matches[0]
    if (!row) {
      request++
      current = null
      filter.selected = ''
      drawList()
      detail.innerHTML = hint('本轮没有符合条件的编号。ERC-721 仅列出已铸造且存续的个体。')+action('clear','查看全部')
    } else if (current && key(row)===key(current.row)) drawList()
    else select(row)
  }
  async function select(row) {
    const n = ++request
    filter.selected = key(row)
    current = null
    drawList()
    detail.innerHTML = hint('正在读取 '+row.collection+' #'+row.id+'…')
    let result, resolved, error, json
    try {
      result = await session.read(row)
      resolved = resolveURI(row,result.uri)
      json = session.inlineOnly ? await inlineDocument(row,result,signal) : await readJSON(result.liveURI || resolved,signal)
    } catch (e) { error = e.message }
    if (!active() || n!==request) return
    if (!result) {
      detail.innerHTML = hint('合约读取失败 · '+error,true)+action('retry','重新读取')
      return
    }
    current = {row,result,resolved,json}
    const {base,uri,imageOverride,holder,template,art,design} = {...row,...result}
    const doc = json?.doc
    const image = typeof doc?.image==='string' ? doc.image : ''
    const inline = isData(uri)
    const addr = addresses[row.collection]
    const attributes = Array.isArray(doc?.attributes) ? doc.attributes : []
    const preview = session.inlineOnly ? previewable(row,image) : safeImage(image)
    const artPreview = preview ? '<img alt="当前 JSON 图片" referrerpolicy="no-referrer" src="'+esc(image)+'">' : ''
    const editable = canEdit(session,row)
    const manage = canManageDirectory(session,row) && typeof base==='string'
    const info = [
      field('合约地址',addr),holder ? field('持有人',holder) : '',
      field(is721(row)?'tokenURI('+row.id+')':'uri('+row.id+')',uri,'合约返回空值'),
      ...(result.liveURI ? [field('链上原始 JSON',result.liveURI)] : []),
      field(result.directory?'动态 JSON 地址':'JSON 保存位置',!inline ? resolved : '',inline ? '链上生成 · 无独立文件' : '无法解析'),
      field(session.inlineOnly?'external_url 前缀':'Base URI',base,base===null?'合约无此接口':'未设置'),
      field('image URL',image,doc?'JSON 未提供图片地址':'未取得 JSON'),
      field('图片覆盖值',imageOverride,imageOverride===null?'不支持单件换图':'未覆盖'),
      doc?.external_url ? field('external_url',doc.external_url) : '',
      template ? field('Studio 模板',template) : '',art ? field('Studio 默认图',art) : '',
      field('建议导出路径',exportPath(row,session)),
    ]
    detail.innerHTML = '<div class="tm-head"><div class="tm-art">'+(artPreview || '<span>暂无预览</span>')+'</div><div>'+
      '<small>'+esc(row.collection)+' · '+row.standard+(design!=null?' · 款式 #'+esc(design):'')+'</small>'+
      '<h2>'+esc(displayName(row,doc))+' <span>#'+row.id+'</span></h2>'+
      '<div class="tm-actions"><b class="tm-pill">'+(result.directory?'固定 URI · 链上动态 JSON':inline?'链上内联':'外部文档')+'</b>'+
      (scan?link(scan+'token/'+addr+'?a='+row.id,'BaseScan ↗'):'')+'</div></div></div>'+
      (error?hint('未读取 JSON · '+error,true)+action('retry','重试'):'')+
      '<div class="tm-actions">'+(json? (editable?action('edit','编辑并同步','primary'):'')+action('json','查看 JSON')+action('draft','本地副本')+action('download','下载原文'):'')+
      (manage && (session.inlineOnly||['Farm','Items','GenesisCharacters'].includes(row.collection)||base)?action('base','管理集合目录'):'')+
      (auditEnabled?action('audit','核对本件'):'')+'</div>'+
      '<div id="tm-work"></div><div class="tm-fields">'+info.join('')+'</div>'+
      (session.inlineOnly&&row.collection==='Wildlife'?hint('宠物个体图按网络、宠物合约地址与完整 Token ID 定位。物种模板和个体图分开。'):'')+
      (session.inlineOnly&&row.collection==='GenesisCharacters'?hint('角色图片与属性由合约按当前穿戴生成。首次配装与手动换装使用同一规则。'):'')+
      (result.directory?hint('固定 URI · 当前面板直接读取快照区块的链上 JSON。外部地址按请求时的最新区块生成，确认游戏交易后即可重新读取。'):
        !inline ? hint('外部文件 · 保存后自动提交并核对公开地址。路径不变时无需链上交易。'):
        !editable ? hint('该集合的原文由合约生成，未开放单件换图。'):hint('属性由链上游戏状态生成。这里只能调整对应编号的图片。'))+
      (attributes.length?'<h3>属性 · '+attributes.length+'</h3><div class="tm-traits">'+attributes.map(a=>'<div><small>'+esc(a?.trait_type || '属性')+'</small><b>'+
        esc(typeof a?.value==='object'?JSON.stringify(a.value):a?.value)+'</b></div>').join('')+'</div>':'')
    const img = detail.querySelector('img')
    if (img) img.onerror = () => { img.parentElement.textContent = '图片未加载' }
    if (json) {
      try { if (localStorage.getItem(draftKey(session,row))!==null) $('#tm-work').innerHTML = hint('此编号有本地草稿，可在“编辑本地草稿”中继续。') } catch {}
    }
  }
  function work(mode) {
    const {row,result,json} = current
    const area = $('#tm-work')
    const done = action('close','收起')
    if (mode==='json') {
      area.innerHTML = '<div class="tm-actions"><strong>原始 JSON</strong>'+action('raw','复制原文')+done+'</div><pre tabindex="0">'+esc(json.raw)+'</pre>'
    } else if (mode==='draft') {
      area.innerHTML = hint('草稿保存在当前浏览器，按链、合约和完整编号隔离。保存或导出不会发布文件，也不会改变链上属性。')+
        '<textarea aria-label="编辑草稿 JSON" spellcheck="false"></textarea><div class="tm-actions">'+
        action('save','仅保存到本机')+action('export','导出草稿')+action('reset','载入当前原文')+done+'</div>'
      area.querySelector('textarea').value = localStorage.getItem(draftKey(session,row)) ?? json.raw
    } else area.replaceChildren()
  }
  $('#tm-query').oninput = e => { filter.query=e.target.value;filter.design=null;search() }
  $('#tm-collection').onchange = e => { filter.collection=e.target.value;filter.design=null;search() }
  root.onclick = async event => {
    const el = event.target.closest('button[data-tm]')
    if (!el || sync.busy() || auditing || !active()) return
    const code = el.dataset.tm
    try {
      if (code==='reload') return await reload()
      if (code==='audit' && current) return await review([current.row])
      if (code==='audit-all') return await review(matches.slice())
      if (code==='hide-audit') {auditResult=[];audit.hidden=true;audit.replaceChildren();return}
      if (code==='repair') {
        const failed=auditResult.filter(x=>!x.ok)
        return await review((failed.length?failed:auditResult).map(x=>x.row),true)
      }
      if (code==='bulk') return await sync.open('batch',matches.slice())
      if (code==='edit' && current) return await sync.open('one',[current.row],current)
      if (code==='base' && current) return await sync.open('directory',[current.row],current)
      if (code==='clear') {
        filter.design = null
        filter.query = $('#tm-query').value = ''
        filter.collection = $('#tm-collection').value = ''
        return search()
      }
      if (code==='select') return await select(ids.get(el.dataset.key))
      if (code==='retry') return await select(ids.get(filter.selected))
      if (code==='bundle') {
        if (!matches.length || exporting) return
        const selected = matches.slice()
        const status = $('#tm-export')
        const progress = (n,total) => { status.textContent='正在导出所选记录 · '+n+' / '+total }
        exporting = el.disabled = true
        try {
          progress(0,selected.length)
          const out = await collectMetadata(session,selected,signal,progress)
          if (!active()) return
          save(tag+'-'+block+'-metadata.json',JSON.stringify(out,null,2))
          status.textContent='已导出 '+out.entries.length+' 条'+(out.failed?'，其中 '+out.failed+' 份 JSON 无法读取，详见 error 字段。':'，包括原文与路径。')
        } catch(e) { if (active()) status.textContent='导出中断，请刷新重试 · '+e.message }
        finally { exporting = el.disabled = false }
        return
      }
      if (code==='index') {
        const entries = matches.map(row=>({contract:addresses[row.collection],collection:row.collection,standard:row.standard,
          token_id:row.id,design:row.design,name:row.name,template:row.template,defaultImage:row.art,exportPath:exportPath(row,session)}))
        return save(tag+'-'+block+'-index.json',{chainId,tag,block,entries})
      }
      if (!current) return
      const {row,json} = current
      if (code==='copy' || code==='raw') {
        await navigator.clipboard.writeText(code==='raw'?json.raw:el.dataset.copy)
        return notify('已复制')
      }
      if (code==='download') return save(row.id+'.json',json.raw)
      if (code==='reset') { $('#tm-work textarea').value=json.raw;return }
      if (code==='export'||code==='save') {
        const text = $('#tm-work textarea').value
        validateDraft(text,row)
        if (code==='export') return save(row.id+'.json',text)
        localStorage.setItem(draftKey(session,row),text)
        return notify('已保存到当前浏览器')
      }
      work(code)
    } catch (e) { if (active()) notify(e.message) }
  }
  search()
}
