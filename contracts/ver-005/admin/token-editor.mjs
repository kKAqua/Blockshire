import {canEdit,canManageDirectory,editableEntry,executePlan,planEdits,planDirectory,directoryRoot} from './token-sync.mjs'
import {publisher,resolver} from './token-endpoints.mjs'

const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const button=(action,label,primary=false)=>'<button type="button" data-sync="'+action+'" class="btn '+(primary?'primary':'mini')+'">'+e(label)+'</button>'
const resultLabels={pending:'等待钱包',submitted:'已提交',confirmed:'已确认并回读',failed:'失败',unknown:'结果待核对',skipped:'未执行'}
const print=x=>JSON.stringify(x,null,2)
const link=(url,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+e(url)+'">'+e(text)+'</a>'
const nameOf=x=>x.row.collection+' #'+x.row.id
const check=(ok,message)=>{if(!ok)throw Error(message)}
const sameRow=(a,b)=>a.collection===b.collection && a.id===b.id
// A switch can activate dynamic images for the first time. Preflight sees the
// old state. Recheck every affected public URL after the wallet has finished.
// This function has no access to the wallet or the transaction submission path.
export async function reviewConfirmed(plan,results,audit,progress=()=>{}) {
  const checks=[]
  for(const {index,status,block} of results) {
    if(status!=='confirmed')continue
    const {kind,row,next,priorDirectory}=plan.changes[index]
    if(kind==='image' && priorDirectory)checks.push({row,block})
    if(kind==='directory' && next)
      for(const {token} of plan.verify)if(token.collection===row.collection)checks.push({row:token,block})
  }
  const failures=[]
  for(let i=0;i<checks.length;i+=3) {
    const outcomes=await Promise.all(checks.slice(i,i+3).map(async ({row,block})=>{
      const entry=await audit(row)
      if(!entry.ok)return nameOf({row})+' · '+entry.error
      if(!entry.directory || !Number.isSafeInteger(block) || !(entry.block>=block))
        return nameOf({row})+' · 公开地址尚未反映已确认的设置'
    }))
    failures.push(...outcomes.filter(Boolean))
    progress(Math.min(i+3,checks.length),checks.length)
  }
  return {total:checks.length,failures}
}

export function createEditor({host,session,signal,collectMetadata,validateDraft,auditToken,reload,notify}) {
  const $=s=>host.querySelector(s)
  let busy=false,currentPlan,commit,sources=[],kind,revision=0
  const alive=n=>n===revision && host.isConnected && !signal.aborted
  const status=(message,error=false)=>{
    const el=$('#sync-status')
    if(!el)return
    el.className='tm-note'+(error?' tm-error':'')
    el.hidden=false
    el.textContent=message
  }
  const active=()=>host.isConnected && !signal.aborted
  const currentRoot=host.closest('#token-browser')
  function lock(value) {
    busy=value
    const grid=currentRoot.querySelector('.tm-grid')
    if(grid)grid.inert=value
    for(const el of host.querySelectorAll('button,input,textarea,select'))el.disabled=value
    const head=currentRoot.querySelector('[data-tm="reload"]')
    if(head)head.disabled=value
  }
  function clearPreview() {
    currentPlan=commit=null
    $('#sync-preview').replaceChildren()
    $('#sync-status').hidden=true
  }
  function begin(title) {
    currentPlan=commit=null
    sources=[]
    host.hidden=false
    host.innerHTML='<div class="tm-bar"><strong>'+e(title)+'</strong>'+button('close','关闭')+'</div>'+
      '<div id="sync-fields"></div><div id="sync-preview"></div><div id="sync-commit"></div>'+
      '<div id="sync-status" role="status" hidden></div><div id="sync-results"></div>'
    host.scrollIntoView({block:'nearest'})
    return ++revision
  }
  const progress=(n,total)=>status('正在核对原文 · '+n+' / '+total)
  async function fetchRows(rows) {
    const out=await collectMetadata(session,rows,signal,progress)
    check(out.failed===0,'本次有 '+out.failed+' 份 JSON 读取失败，未保存。请重新读取或缩小筛选范围。')
    return out.entries
  }
  async function open(mode,rows,current) {
    if(busy||!active())return
    const batch=mode==='batch'
    const directory=mode==='directory'
    const n=begin(directory?'管理集合 Base URI':batch?'批量编辑元数据':'编辑并同步 · '+rows[0].collection+' #'+rows[0].id)
    kind=mode
    lock(true)
    try {
      const selected=rows.filter(row=>directory?canManageDirectory(session,row):canEdit(session,row))
      check(selected.length,'筛选结果中没有可编辑的编号。服装、家具与活体动物由独立合约生成。')
      if(directory) {
        const collection=selected[0].collection
        const all=session.rows.filter(row=>row.collection===collection)
        const records=await fetchRows(all)
        if(!alive(n))return
        sources=all.map((row,i)=>({row,record:records[i]}))
        const prior=records[0].baseURI
        const allowed=session.inlineOnly||['Farm','Items','GenesisCharacters'].includes(collection)
        const target=resolver && resolver+'/ver-005/nft/'+collection+'/metadata/'
        $('#sync-fields').innerHTML='<p>影响 '+e(collection)+' 全部 '+all.length+' 条。当前目录为 <code>'+e(prior||'未设置')+'</code></p>'+
          (!allowed?'<p class="tm-note">此版本按款式寻址，已阻止将不同个体切换到同一份文件。</p>':
           session.inlineOnly?'<p class="tm-note">'+(target?'启用动态读取 · '+e(target):'此部署尚未配置动态 JSON 服务，暂不能开启固定目录。')+'</p>':
           '<p>只改文件内容时，请使用“编辑并同步”。迁移时会先复制整个集合，逐份回读成功后再请求钱包更新目录。</p>'+
           '<label>新目录代号<input id="sync-slug" type="text" maxlength="48" placeholder="例如 launch-2"></label>')+
          '<div class="tm-actions">'+(allowed && (!session.inlineOnly||target)?button('directory','预览新目录',true):'')+
          (prior?button('unset','清空目录并恢复内联'):'')+'</div>'
      } else {
        let records
        if(!batch && current && current.json && sameRow(current.row,selected[0])) {
          const r=current.result
          records=[{rawJSON:current.json.raw,storage:current.resolved?.startsWith('data:')?'inline':'external',
            jsonURL:current.resolved,imageOverride:r.imageOverride,baseURI:r.base,directory:r.directory}]
        } else records=await fetchRows(selected)
        if(!alive(n))return
        sources=selected.map((r,i)=>editableEntry(session,r,records[i]))
        const first=sources[0]
        const files=sources.filter(x=>x.file).length
        const help=batch?(session.inlineOnly?'可删除不修改的条目。仅修改 image 覆盖值，留空恢复合约自动选图。游戏属性由相应的链上操作更新。':'可删除不修改的条目。metadata 是原路径文件，只有 image 的条目为合约图片设置。'):
          first.file?'原路径 · '+first.record.jsonURL:'仅设置此编号的链上图片覆盖值。留空恢复合约自动选图。'
        $('#sync-fields').innerHTML='<p>'+e(help)+'</p>'+
          '<p class="tm-note">外部文件 '+files+' 份 · 链上图片 '+(sources.length-files)+' 条'+
          (rows.length!==sources.length?' · 已排除 '+(rows.length-sources.length)+' 条独立合约只读记录':'')+
          '。游戏数值由合约决定，编辑展示文件不会改变结算。'+
          (session.inlineOnly && sources.some(x=>x.row.collection==='Farm'&&BigInt(x.row.id)>=5000n&&BigInt(x.row.id)<=5010n)?'领养券换图也会影响对应品种的活体默认图。':'')+'</p>'+
          (batch?'<details><summary>批量替换图片路径前缀</summary><label>原前缀<input id="sync-from"></label>'+
          '<label>新前缀<input id="sync-to"></label>'+button('replace','应用到编辑区')+'</details>':'')+
          (!batch&&!first.file?'<label>图片 URL<input id="sync-image" type="url"></label>':
          '<textarea id="sync-json" aria-label="编辑正式元数据" spellcheck="false"></textarea>')+
          '<div class="tm-actions">'+button('plan','预览变更',true)+button('restore','恢复原文')+'</div>'
        restore()
      }
      $('#sync-status').hidden=true
      host.scrollIntoView({block:'start'})
    }catch(err){if(alive(n))status(err.message,true)}
    finally{if(alive(n))lock(false)}
  }
  function restore() {
    const first=sources[0]
    if(kind==='batch')$('#sync-json').value=print(sources.map(x=>x.draft))
    else if(first.file)$('#sync-json').value=first.record.rawJSON
    else $('#sync-image').value=first.draft.image
    clearPreview()
  }
  function edits() {
    if(kind==='batch')return JSON.parse($('#sync-json').value)
    const first=sources[0]
    return [{...first.draft,...(first.file?{metadata:JSON.parse($('#sync-json').value)}:{image:$('#sync-image').value})}]
  }
  function showPlan(plan) {
    clearPreview()
    currentPlan=plan
    const {files,changes,summary}=plan
    const write=files.length>0
    const fields=summary.map(r=>'<li><b>'+e(r.id)+'</b> · '+e(r.label)+'<br><code>'+e(r.target)+'</code></li>').join('')
    $('#sync-preview').innerHTML='<h3>变更确认</h3><p>写入 '+files.length+' 份文件 · '+changes.length+' 项链上设置'+
      (changes.length?' · 钱包确认前会再次核对旧值':' · URI 保持不变，无链上交易')+'</p>'+
      '<ol>'+fields+'</ol>'+
      (write && !publisher?'<label>GitHub 临时写入授权<input id="sync-auth" type="password" autocomplete="off" spellcheck="false" placeholder="仅限此仓库的 fine-grained token"></label>'+
        '<small>仅在当前保存操作中使用，直接发往 api.github.com。请使用仅限 kKAqua/Blockshire 的 Contents 读写授权，勿输入钱包私钥。'+
        link('https://github.com/settings/personal-access-tokens/new','GitHub 授权设置')+'</small>':
        write?'<small>使用管理员钱包签署本次发布内容，不消耗 Gas。</small>':'')+
      '<div class="tm-actions">'+button('submit','保存并同步',true)+button('cancel','返回编辑')+'</div>'
    $('#sync-preview').scrollIntoView({block:'nearest'})
  }
  async function dynamic(checks,signal,report) {
    let count=0
    for(let i=0;i<checks.length;i+=3) {
      await Promise.all(checks.slice(i,i+3).map(async ({url,token})=>{
        const audit=await auditToken(session,token,{signal,activation:true})
        check(audit.url===url && audit.ok,'目录预检失败 · '+url+' · '+(audit.error||'服务路径不匹配'))
        report('正在核验动态目录 · '+(++count)+' / '+checks.length)
      }))
    }
  }
  async function submit() {
    const plan=currentPlan
    check(plan,'请重新预览变更')
    const auth=$('#sync-auth')
    let token=auth?.value.trim()
    if(plan.files.length && !publisher && !commit) {
      check(location.origin==='https://kkaqua.github.io'&&location.pathname.startsWith('/Blockshire/'),'仅可从正式 Dashboard 提交')
      check(/^github_pat_[A-Za-z0-9_]+$/.test(token||''),'请提供仅限项目仓库的临时 GitHub 授权')
    }
    if(auth)auth.value=''
    lock(true)
    const receipts=new Map()
    try {
      const result=await executePlan(plan,{session,provider:session.wallet||window.ethereum,signal,token,service:publisher,priorCommit:commit,
        checkDynamic:dynamic,review:async w=>window.confirm('共 '+w.count+' 项链上设置。'+
          (w.mode==='atomic'?'钱包支持原子批处理。':w.mode==='sequential'?'钱包将逐项请求确认。中断后可能部分完成。':'钱包将请求确认。')+
          (plan.files.length?'文件发布成功后才会提交链上交易。':'')+'继续保存？'),
        onCommit:value=>{
          commit=value
          if(active())$('#sync-commit').innerHTML=link('https://github.com/kKAqua/Blockshire/commit/'+value.sha,'已提交 · '+value.sha.slice(0,12))+' · '+value.changed+' 份变更'
        },
        onProgress:(message,row)=>{
          if(!active())return
          if(!row)return status(message)
          status('链上设置 · '+(row.index+1)+' / '+row.count)
          receipts.set(row.index,row)
          $('#sync-results').innerHTML=[...receipts.values()].map(v=>'<p>'+e(nameOf(plan.changes[v.index]))+' · '+
            e(resultLabels[v.status]||v.status)+' '+(v.hash?link('https://sepolia.basescan.org/tx/'+v.hash,v.hash.slice(0,14)+'…'):'')+
            (v.batchId?' 批次 '+e(v.batchId):'')+' '+e(v.error)+'</p>').join('')
        }})
      if(!active())return
      $('#sync-fields').replaceChildren()
      $('#sync-preview').innerHTML=button('reload','刷新并查看最新数据',true)
      currentPlan=null
      const partial='本批未全部确认。请核对钱包记录，刷新后只处理未完成的设置。'
      const checked=session.inlineOnly && result.outcome
        ?await reviewConfirmed(plan,result.outcome.results,row=>auditToken(session,row,{signal}),
          (n,total)=>{if(active())status('正在回读公开 JSON 和图片 · '+n+' / '+total)})
        :{total:0,failures:[]}
      if(!active())return
      if(checked.failures.length){
        status((result.ok?'链上操作已确认。':partial)+'公开回读待核对 '+checked.failures.length+' / '+checked.total+
          '。请刷新后核对异常项，无需重发已确认的交易。'+checked.failures.slice(0,3).join(' · '),true)
        return
      }
      if(!result.ok)status(partial,true)
      if(result.ok) {
        const summary='同步完成 · '+plan.changes.length+' 项链上设置，'+(session.inlineOnly?'已回读 '+checked.total+' 份公开 JSON 和图片':plan.files.length+' 份文件')+'。已请求最新数据。'
        lock(false)
        await reload()
        notify(summary)
      }
    }catch(error){
      if(active()){
        status((commit?'文件提交已保留。':'')+error.message,true)
        if(commit)$('#sync-preview').innerHTML=button('submit','继续回读与同步',true)+button('reload','重新读取')
      }
    }finally{token='';if(active())lock(false)}
  }
  host.oninput=event=>{if(!busy&&event.target.closest('#sync-fields'))clearPreview()}
  host.onclick=async event=>{
    const code=event.target.closest('button[data-sync]')?.dataset.sync
    if(!code||busy||!active())return
    try{
      if(code==='close'){revision++;host.replaceChildren();host.hidden=true;currentPlan=commit=null;sources=[];return}
      if(code==='reload')return await reload()
      if(code==='restore')return restore()
      if(code==='cancel')return clearPreview()
      if(code==='plan')return showPlan(planEdits(session,sources,edits(),validateDraft))
      if(code==='directory'||code==='unset'){
        const c=sources[0].row.collection
        const next=code==='unset'?'':session.inlineOnly?(resolver+'/ver-005/nft/'+c+'/metadata/'):directoryRoot(session,c,$('#sync-slug').value.trim())
        return showPlan(planDirectory(session,sources.map(s=>s.record),c,next))
      }
      if(code==='replace'){
        const from=$('#sync-from').value.trim(),to=$('#sync-to').value.trim(),items=edits()
        check(from&&to&&from!==to&&Array.isArray(items),'请填写不同的原前缀和新前缀')
        let n=0
        for(const item of items){
          const doc=item.metadata??item
          if(doc.image?.startsWith(from)){doc.image=to+doc.image.slice(from.length);n++}
        }
        $('#sync-json').value=print(items)
        clearPreview()
        return status('已替换 '+n+' 条 · 尚未保存')
      }
      if(code==='submit')return await submit()
    }catch(err){if(active())status(err.message,true)}
  }
  return {open,busy:()=>busy}
}
