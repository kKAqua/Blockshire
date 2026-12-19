import {publishedDesign,readDesign} from '../../ver-002/play/design.mjs?v=2f4fe60e'
import {designChanges} from '../../ver-002/play/design/changes.mjs'
import baseline from '../../ver-002/play/design/published.mjs?v=2f4fe60e'

const $=id=>document.getElementById(id)
const rows=baseline.catalog.map(({key,id,collection})=>({key,id,collection}))
function row(parent,key,desc){
  const li=document.createElement('li')
  if(key){
    const code=document.createElement('code')
    code.textContent=key
    li.append(code,' · ')
  }
  li.append(desc)
  $(parent).append(li)
}
function listChanges(design,delta){
  $('scenes').replaceChildren()
  $('finals').replaceChildren()
  const layouts=Object.keys(delta.scenes)
  const changed=!!(layouts.length||delta.flags||delta.finals.length||delta.media.length)
  $('summary').textContent='共 '+design.project.scenes.length+' 个场景，'+layouts.length+' 个场景有变更，'+delta.finals.length+' 项 NFT 定稿有更新'
  $('source').textContent='游戏基线 '+delta.source+' · '+(design.sync.editor?'已读取本机 Editor 场景':'未读取到本机 Editor 项目，沿用线上场景')+' · '+(design.sync.studio?'已读取本机 Studio 定稿记录':'未读取到本机 Studio 记录，沿用线上定稿')
  for(const [id,patch] of Object.entries(delta.scenes)){
    const scene=design.project.scenes.find(s=>s.id===id)
    const desc=[scene.name]
    const props=scene.settings.props
    if(patch.settings){
      desc.push('场景设置')
      for(const [name,n] of Object.entries(props))desc.push(name+(n.deleted?' 已删除':n.hidden?' 已隐藏':' 已调整'))
    }
    if(patch.layers)desc.push(patch.layers.length+' 个图层')
    if(patch.links)desc.push('当前交互 '+(patch.links.map(l=>l.key+' → '+l.to+(l.disabled?'（停用）':'')).join('，')||'无'))
    row('scenes',id,desc.join(' · '))
  }
  if(delta.flags)row('scenes','flags','场景条件有调整')
  if(delta.media.length)row('scenes','图片待补充',delta.media.join('，'))
  if(!layouts.length&&!delta.flags&&!delta.media.length)row('scenes','','未发现布局或交互差异。')
  for(const f of delta.finals)row('finals',f.key,'定稿版本 '+f.revision+' · '+(f.files.join('，')||'定稿信息有更新'))
  if(!delta.finals.length)row('finals','','未发现更新的定稿。')
  $('diff').value=JSON.stringify(delta)
  $('copy').disabled=$('download').disabled=!changed
}
async function refresh(){
  $('result').textContent=''
  $('refresh').disabled=$('download').disabled=$('copy').disabled=true
  try{
    const base=publishedDesign(rows),design=await readDesign(rows)
    listChanges(design,designChanges(base,design))
  }catch{
    $('summary').textContent='读取失败，请检查本站的存储权限并重新核对。'
    for(const el of ['source','scenes','finals'])$(el).replaceChildren()
    $('diff').value=''
  }finally{$('refresh').disabled=false}
}
$('refresh').onclick=refresh
$('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText($('diff').value)
    $('result').textContent='已复制'
  }catch{
    $('diff').focus()
    $('diff').select()
    $('result').textContent='已选中全部内容，请使用系统复制。'
  }
}
$('download').onclick=()=>{
  const link=document.createElement('a')
  link.download='BlockShire-Scenes.json'
  link.href=URL.createObjectURL(new Blob([$('diff').value],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
void refresh()
