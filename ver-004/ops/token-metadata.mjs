import {createEditor} from './token-editor.mjs?v=f8b83b3c31f4'
import {canEdit} from './token-sync.mjs?v=f8b83b3c31f4'
import {resolver} from './token-endpoints.mjs?v=f8b83b3c31f4'
import {openSession} from './token-session.mjs?v=f8b83b3c31f4'

const labels = {
  GenesisCharacters:'角色', Houses:'房屋', Farms:'农场', Wildlife:'宠物', Livestock:'活体动物',
  Farm:'农牧物品', Items:'道具', Apparel:'服装', Furniture:'家具',
}
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const key = row => row.collection + ':' + row.id
const is721 = row => row.standard === 'ERC-721'
const filename = row => (is721(row) ? row.id : BigInt(row.id).toString(16).padStart(64,'0')) + '.json'
export const exportPath = row => 'metadata/' + row.collection + '/' + filename(row)
export const draftKey = (session, row) => ['blockshire.metadata.v1',session.chainId,session.addresses[row.collection].toLowerCase(),row.id].join(':')
const isData = uri => /^data:application\/json(?:;[^,]*)?,/i.test(uri)
const https = s => {
  try {
    const u = new URL(s)
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''
  } catch { return '' }
}
const safeImage = s => typeof s === 'string' && (https(s) || /^data:image\/(?:jpeg|png|gif|webp|svg\+xml)(?:;[^,]*)?,/i.test(s))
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

export async function readJSON(uri,signal) {
  let raw
  if (isData(uri)) {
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
        token_id:row.id,design,holder,uri,baseURI:base,imageOverride,directory:results[n].directory,template,defaultImage:art,exportPath:exportPath(row)}
      try {
        const resolved = resolveURI(row,uri)
        const inline = isData(uri)
        record.storage = inline ? 'inline' : 'external'
        record.jsonURL = inline ? null : resolved
        const {doc,raw} = await readJSON(results[n].liveURI || resolved,signal)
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
  root.innerHTML = '<section class="panel tm-panel"><div class="tm-bar"><div><strong>'+esc(tag)+'</strong> · '+
    esc(chainId===84532?'Base Sepolia':chainId)+' · '+link(scan && scan+'block/'+block,'区块 #'+block)+
    '<small>ERC-721 · '+counts+' 件　ERC-1155 · '+(rows.length-counts)+' 种</small></div>'+
    '<div class="tm-actions">'+(session.prepareBatch?action('bulk','批量编辑','primary'):'')+action('reload','刷新链上数据')+
    '</div></div><section id="tm-sync" hidden></section><div class="tm-grid"><aside class="tm-rail">'+
    '<select aria-label="筛选 NFT 集合" id="tm-collection"><option value="">全部集合</option>'+
    collections.map(c=>'<option value="'+c+'">'+labels[c]+' · '+c+' ('+rows.filter(x=>x.collection===c).length+')</option>').join('')+
    '</select><input type="search" id="tm-query" aria-label="查找 Token" placeholder="完整 Token ID 或名称" autocomplete="off">'+
    '<div class="tm-bar"><small id="tm-total"></small>'+action('clear','清除筛选','flat')+'</div>'+
    '<div id="tm-list" aria-label="Token 列表"></div><div class="tm-actions">'+action('index','导出筛选清单')+action('bundle','批量导出 JSON 与路径')+'</div><small id="tm-export" role="status"></small></aside>'+
    '<div id="tm-detail" aria-live="polite"></div></div></section>'
  $('#tm-collection').value = filter.collection
  $('#tm-query').value = filter.query
  let current, matches, request=0, exporting=false
  const sync=createEditor({host:$('#tm-sync'),session,signal,collectMetadata,validateDraft,readJSON,reload,notify})
  const detail = $('#tm-detail')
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
      json = await readJSON(result.liveURI || resolved,signal)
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
    const artPreview = safeImage(image) ? '<img alt="当前 JSON 图片" referrerpolicy="no-referrer" src="'+esc(image)+'">' : ''
    const editable = canEdit(session,row)
    const manage = editable && typeof base==='string'
    const info = [
      field('合约地址',addr),holder ? field('持有人',holder) : '',
      field(is721(row)?'tokenURI('+row.id+')':'uri('+row.id+')',uri,'合约返回空值'),
      ...(result.liveURI ? [field('链上原始 JSON',result.liveURI)] : []),
      field(result.directory?'动态 JSON 地址':'JSON 保存位置',!inline ? resolved : '',inline ? '链上生成 · 无独立文件' : '无法解析'),
      field('Base URI',base,base===null?'合约无此接口':'未设置'),
      field('image URL',image,doc?'JSON 未提供图片地址':'未取得 JSON'),
      field('图片覆盖值',imageOverride,imageOverride===null?'合约无此接口':'未覆盖'),
      doc?.external_url ? field('external_url',doc.external_url) : '',
      template ? field('Studio 模板',template) : '',art ? field('Studio 默认图',art) : '',
      field('建议导出路径',exportPath(row)),
    ]
    detail.innerHTML = '<div class="tm-head"><div class="tm-art">'+(artPreview || '<span>暂无预览</span>')+'</div><div>'+
      '<small>'+esc(row.collection)+' · '+row.standard+(design!=null?' · 款式 #'+esc(design):'')+'</small>'+
      '<h2>'+esc(displayName(row,doc))+' <span>#'+row.id+'</span></h2>'+
      '<div class="tm-actions"><b class="tm-pill">'+(result.directory?'固定 URI · 链上动态 JSON':inline?'链上内联':'外部文档')+'</b>'+
      (scan?link(scan+'token/'+addr+'?a='+row.id,'BaseScan ↗'):'')+'</div></div></div>'+
      (error?hint('未读取 JSON · '+error,true)+action('retry','重试'):'')+
      '<div class="tm-actions">'+(json? (editable?action('edit','编辑并同步','primary'):'')+action('json','查看 JSON')+action('draft','本地副本')+action('download','下载原文'):'')+
      (manage && (session.inlineOnly||['Farm','Items','GenesisCharacters'].includes(row.collection)||base)?action('base','管理集合目录'):'')+'</div>'+
      '<div id="tm-work"></div><div class="tm-fields">'+info.join('')+'</div>'+
      (result.directory?hint('固定 URI · 当前面板直接读取快照区块的链上 JSON。外部地址按请求时的最新区块生成，确认游戏交易后即可重新读取。'):
        !inline ? hint('外部文件 · 保存后自动提交并核对公开地址。路径不变时无需链上交易。'):
        !editable ? hint('该集合由独立合约生成 JSON，没有可直接设置的图片或目录接口。'):hint('属性由链上游戏状态生成。这里只能调整对应编号的图片。'))+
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
    if (!el || sync.busy() || !active()) return
    const code = el.dataset.tm
    try {
      if (code==='reload') return await reload()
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
          token_id:row.id,design:row.design,name:row.name,template:row.template,defaultImage:row.art,exportPath:exportPath(row)}))
        return save(tag+'-'+block+'-index.json',{chainId,tag,block,entries})
      }
      if (!current) return
      const {row,json} = current
      if (code==='copy' || code==='raw') {
        await navigator.clipboard.writeText(code==='raw'?json.raw:el.dataset.copy)
        return notify('已复制')
      }
      if (code==='download') return save(filename(row),json.raw)
      if (code==='reset') { $('#tm-work textarea').value=json.raw;return }
      if (code==='export'||code==='save') {
        const text = $('#tm-work textarea').value
        validateDraft(text,row)
        if (code==='export') return save(filename(row),text)
        localStorage.setItem(draftKey(session,row),text)
        return notify('已保存到当前浏览器')
      }
      work(code)
    } catch (e) { if (active()) notify(e.message) }
  }
  search()
}
