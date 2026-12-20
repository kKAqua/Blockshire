import {initial, metadata} from './model.mjs?v=ops004'
import {releaseTag} from '../scripts/deploy-core.mjs?v=v4rc4-trails'
import {saveDraft} from './round-link.mjs?v=ops004'

export const keyFor=r=>[r.collection,r.g??1,r.id].join('/')
export function decorate(rows,bs) {
  if(!bs)return
  for(const r of rows){
    if((r.g??1)!==1)continue
    const a=bs.get(keyFor(r))
    if(!a)continue
    r.studioName=[a.nameZh,a.name].filter(Boolean).join(' ')
    r.studioRev=a.revision
    // Display art only. Chain-derived traits, token identity and contract URIs stay intact.
    if(typeof a.image==='string'&&/^data:image\/(?:png|webp);base64,[a-z0-9+/]+=*$/i.test(a.image)) r.image=a.image
  }
}
export async function projection(data,plan,bs,digest) {
  const hash=digest(plan)
  const state=initial(data,plan), assets={}
  for(const r of state.rows) {
    const key=keyFor(r), a=bs.get(key)
    if(!a||!Number.isSafeInteger(a.revision))throw Error('工具箱缺少定稿 '+key)
    const {doc}=await metadata(state,r,{name:r.name,attributes:[]})
    assets[key]={revision:a.revision,attributes:doc.attributes}
  }
  return {schema:1,plan,digest:hash,savedAt:Date.now(),assets}
}
export async function syncPlan(data,plan,bs,digest,expected) {
  const copy=structuredClone(plan)
  if(!bs?.savePlan) return saveDraft(copy,digest)
  if(!bs.writable)throw Error('浏览器存储不可用，可导出 JSON 备份')
  const record=await projection(data,copy,bs,digest)
  await bs.savePlan(record,expected)
  // Legacy deployment clients read this compatibility copy. The versioned database
  // remains the authoritative source for new clients, even if storage is full.
  try {saveDraft(copy,digest)} catch {throw Error('工具箱已保存，部署页副本写入失败。请导出配置，并核对摘要。')}
  return record.digest
}
export const versionOf=bs=>bs?.version('admin',releaseTag)||0
export function outstanding(bs,rows){
  const saved=bs?.read?.('admin',releaseTag)?.assets
  if(!saved)return []
  return rows.filter(r=>r.g===1&&saved[keyFor(r)]&&r.studioRev!==saved[keyFor(r)].revision)
}
export function workspaceStatus(bs,esc){
  if(!bs?.stats)return ''
  const x=bs.stats()
  const items=[['Genesis 款式',x.total],['本机定稿',x.finals],['素材草稿',x.drafts],['场景引用',x.linked+' 款'],['部署草稿',x.covered+' 款'],['待复核',x.stale+' 款']]
  return '<section class="panel sync-strip"><div class="row"><h2>工具箱同步</h2><small>'+
    (bs.writable?'当前浏览器':'只读')+' · '+(x.scenes===null?'暂无场景记录':esc(x.scenes)+' 个场景')+'</small></div>'+
    '<div class="sync-grid">'+items.map(([k,v])=>'<div><small>'+k+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>'+
    '<div class="row"><small>定稿与草稿按款式去重。定稿更新后，旧配置标为待复核。</small>'+
    '<div class="tools">'+(x.stale?'<button class="mini" data-act="stale">查看待复核</button>':'')+'<a href="../toolbox/studio/">NFT Studio ↗</a><a href="../editor/?version=004">Editor ↗</a><a href="../toolbox/assets/">资产库 ↗</a></div></div></section>'
}
export function studioPanel(bs,r,esc) {
  if(!bs?.stats||r.g!==1)return ''
  const key=keyFor(r), item=bs.get(key)
  if(!item)return ''
  const plan=bs.read('admin','ver-004-rc4')?.assets?.[key]
  const refs=bs.read('editor')?.usage?.[key]
  const scenes=Array.isArray(refs)?[...new Set(refs)]:[]
  const status=plan?(plan.revision===item.revision?'已核对':'定稿已变更，请复核'):'未保存'
  const url=new URL(bs.link('editor',key))
  if(r.c===1||r.c===2)url.searchParams.set('scene',r.c===1?'farm-0-'+r.id:'farm-'+r.id+'-0')
  const links=[[bs.link('studio',key),[0,1,3].includes(r.c)?'NFT Studio':'资产库'],[url.href,'Editor']]
  return '<div class="studio-line"><div><b>'+esc(r.studioName||item.nameZh||item.name)+'</b> · 定稿 v'+item.revision+
    (bs.read('draft',key)?' · 有未定稿修改':'')+'<small>部署草稿 · '+status+'　场景引用 '+scenes.length+
    (scenes.length?' · '+esc(scenes.join('、')):'')+'</small></div><div class="tools">'+
    links.map(([href,name])=>'<a target="_blank" rel="noopener" href="'+esc(href)+'">'+name+' ↗</a>').join('')+
    '<button class="mini" data-act="studioInfo" data-v="'+esc(r.key)+'">定稿属性</button></div></div>'
}
