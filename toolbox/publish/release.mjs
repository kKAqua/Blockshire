const candidate = new URL(location.href).searchParams.get('version') === '004'
const root = candidate ? '../../ver-004/play/' : '../../ver-003/play/'
if (candidate) {
  document.title = 'Ver. 004 RC3 定稿核对 · BlockShire 工具箱'
  document.querySelector('h1').textContent = 'Ver. 004 RC3 定稿核对'
  document.querySelector('header a[href="../../editor/"]').href = '../../editor/?version=004'
  const practice = document.getElementById('practice')
  practice.href = '../../editor/?view=play&version=004'
  practice.textContent = 'Ver. 004 试玩'
  document.getElementById('review-version').textContent = '004'
}
const [{freezeReview},{publishedDesign,readDesign},{designChanges},{default:baseline}] = await Promise.all([
  import(root+'design/review.mjs?v=editor7'), import(root+'design.mjs?v=editor7'),
  import(root+'design/changes.mjs'), import(root+'design/published.mjs?v=editor7')
])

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
  $('copy').disabled=$('approved').disabled=!changed
}
let revision=0
async function refresh(){
  const ticket=++revision
  $('result').textContent=''
  $('approved').checked=false
  $('refresh').disabled=$('approved').disabled=$('download').disabled=$('copy').disabled=true
  try{
    const base=publishedDesign(rows),design=await readDesign(rows)
    if(ticket===revision)listChanges(design,designChanges(base,design))
  }catch{
    if(ticket!==revision)return
    $('summary').textContent='读取失败，请检查本站的存储权限并重新核对。'
    for(const el of ['source','scenes','finals'])$(el).replaceChildren()
    $('diff').value=''
  }finally{if(ticket===revision)$('refresh').disabled=false}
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
$('approved').onchange=()=>{$('download').disabled=!$('approved').checked}
$('download').onclick=async()=>{
  if(!$('approved').checked||$('approved').disabled)return
  const ticket=revision
  $('approved').disabled=$('download').disabled=true
  try{
    const delta=designChanges(publishedDesign(rows),await readDesign(rows))
    if(ticket!==revision)return
    if(JSON.stringify(delta)!==$('diff').value){
      await refresh()
      $('result').textContent='内容已更改，请重新试玩并核对。'
      return
    }
    const payload=await freezeReview(baseline,delta)
    if(ticket!==revision)return
    const link=document.createElement('a')
    link.download=candidate?'BlockShire-Ver004-RC3-Scenes.json':'BlockShire-Ver003-Scenes.json'
    link.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),2000)
    $('result').textContent=delta.finals.length||delta.media.length?
      '请一并交付新增素材及 Studio 定稿。核验前不会导入场景。':'已导出定稿，等待测试和发布。'
  }catch{
    if(ticket===revision)$('result').textContent='导出失败，请重新核对。'
  }finally{
    if(ticket===revision)$('approved').disabled=$('download').disabled=false
  }
}
void refresh()
