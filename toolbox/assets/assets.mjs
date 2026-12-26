import {goods,designKey,imageOf,starterHome} from '../studio/shop-catalog.mjs?v=f7e9a0fd0273'
import {groups as coreGroups,node,icon,assetLink} from '../ui.mjs?v=f7e9a0fd0273'
import {defaultBeer} from '../vitality-rules.mjs?v=f7e9a0fd0273'
import {ruleTraits,subscribeRules} from '../pet-rules.mjs?v=f7e9a0fd0273'
import {release,operatingView,displayTraits} from './operating.mjs?v=f7e9a0fd0273'
const groups={...coreGroups,Apparel:'服饰 Apparel',Furniture:'家具 Furniture'}
const merchandise=new Map(goods.map(item=>[designKey(item),{
  ...item,key:designKey(item),image:imageOf(item),standard:'ERC-1155'
}]))
const bs=window.BS
await bs.ready
const q=s=>document.querySelector(s)
const grid=q('#grid'),detail=q('#detail'),dialog=q('#change'),form=q('#edit'),search=q('#search')
const hasStudio=a=>['GenesisCharacters','Houses','Wildlife'].includes(a.collection)
const fields={image:'卡面',source:'原始画稿',exterior:'独立建筑',portrait:'头像',sheet:'动作图集',front:'正面',side:'侧面',back:'背面'}
const requested=merchandise.get(new URL(location.href).searchParams.get('asset'))
const state={key:requested?.key||bs.selected||bs.list()[0].key,filter:requested?.collection||bs.get(bs.selected)?.collection||'',rev:null}
let editing, busy=false, timeout
function toast(message){
  clearTimeout(timeout)
  q('#feedback').textContent=message
  q('#feedback').hidden=false
  timeout=setTimeout(()=>q('#feedback').hidden=true,3400)
}
function button(text,action,cls='action'){
  const b=node('button',text,cls)
  b.type='button';b.onclick=action
  return b
}
function label(a){return a.nameZh&&a.nameZh!==a.name?a.nameZh:a.name}
function show(key){
  state.key=key
  state.rev=null
  const url=new URL(location.href)
  url.searchParams.set('asset',key)
  history.replaceState(null,'',url)
  refresh()
  detail.scrollTop=0
  if(matchMedia('(max-width:850px)').matches)detail.scrollIntoView({block:'start'})
}
function renderGrid(){
  const all=bs.list().concat([...merchandise.values()]), s=search.value.toLowerCase().trim()
  const matches=all.filter(a=>(!state.filter||a.collection===state.filter)&&
    (!s||[a.name,a.nameZh,a.collection,groups[a.collection],a.kind,a.key,'#'+a.id].join(' ').toLowerCase().includes(s)))
  q('#series').replaceChildren(...Object.entries({'':'全部',...groups}).map(([key,name])=>{
    const items=all.filter(a=>!key||a.collection===key)
    const b=button(name,()=>{state.filter=key;search.value='';show(items[0].key)},'')
    b.append(node('small',items.length))
    b.setAttribute('aria-pressed',String(key===state.filter))
    return b
  }))
  const cards=matches.map(a=>{
    const b=button('',()=>show(a.key),'')
    b.setAttribute('aria-pressed',String(a.key===state.key))
    const im=icon(a.image);im.loading='lazy'
    if(merchandise.has(a.key))im.style.objectFit='contain'
    b.append(im,node('b',label(a)),node('small',groups[a.collection]+' #'+a.id+(a.revision?' · v'+a.revision:'')))
    if(bs.read('draft',a.key))b.append(node('em','草稿'))
    b.title=a.name+' · '+a.key
    return b
  })
  grid.replaceChildren(...(cards.length?cards:[node('p','没有匹配项，请调整系列或关键词。')]))
}
function facts(rows){
  const dl=node('dl')
  for(const {trait_type,value} of rows)dl.append(node('dt',trait_type),node('dd',String(value)))
  return dl
}
function section(title,subtitle,child,open=false){
  const box=node('details'),summary=node('summary',title)
  summary.append(node('span',subtitle));box.open=open
  box.append(summary,child)
  return box
}
function download(name,source,caption){
  const link=node('a',caption,'textlink')
  link.download=name;link.href=source
  return link
}
function media(a){return {image:a.image,...a.assets,...(a.sheet?{sheet:a.sheet}:{})}}
function showOperating(root,view){
  if(view.error){
    root.append(node('p',view.error,'warning'))
    return
  }
  const subtitle=view.source+' · 只读'
  root.append(section(view.hoe?'农田开拓':view.voucher?'领养券参数':'种子参数',subtitle,facts(view.rows),true))
  if(view.voucher){
    const terms=node('div')
    terms.append(facts(view.buyback),node('p','酒馆只收领养后的空闲活体。按领养时牧场券价、当前牧场券价和商店券标价中的最低价，乘以实际状态与恢复记录中较差一档的比例及剩余寿命占比。最后向下取整，低于 1 SEED 不收。'))
    root.append(section('酒馆收购',view.paused?'额度为零 · 暂停收购':subtitle,terms,true))
  }
}
function shopPreview(a){
  bs.select('')
  const isProp=a.collection==='Furniture'
  const root=node('div'),title=node('div','','row title'),text=node('div')
  text.append(node('small',a.collection+' · #'+a.id),node('h2',a.name),node('p',a.kind+' · '+a.standard))
  const im=icon(a.image,a.name)
  im.style.objectFit='contain'
  title.append(im,text)
  const actions=node('div','','buttons')
  const links=[
    [isProp?'四面展示':'服饰展示','../studio/?studio=shops&item='+a.id],
    ['上架与发行','../../ver-004/?goods='+a.id+'#wardrobe'],
    ['商店试玩','../../editor/?view=play&version=004&plaza=1&spot='+(isProp?'furnisher':'tailor')]
  ]
  for(const [caption,href] of links){
    const link=node('a',caption,'action')
    link.href=href
    actions.append(link)
  }
  const offer=bs.read('boutique',String(a.id))
  const rows=[['集合',a.collection],['类型',a.kind],['建议价',a.price+' SEED'],['试玩上架',offer?(offer.active?(offer.sold>=offer.cap?'售罄':'开放'):'关闭'):'未配置']]
  if(offer)rows.push(['试玩定价',offer.price+' SEED'],['累计销量 / 销售上限',offer.sold+' / '+offer.cap])
  if(isProp&&starterHome(a.id))rows.push(['首次随房配发',a.id===1002?'三类创世房屋':starterHome(a.id)])
  root.append(title,actions,section('款式与上架','本机预览',facts(rows.map(([trait_type,value])=>({trait_type,value}))),true))
  root.append(node('p',isProp?
    '装修时可逐件绑定。已绑定家具随房屋转移，保留房间、位置和朝向。未绑定的家具留在原钱包。':
    '衣物和头饰属于同一个集合。已绑定服饰随角色转移，未绑定的服饰留在原钱包。'))
  detail.replaceChildren(root)
}
function preview(){
  if(merchandise.has(state.key))return shopPreview(merchandise.get(state.key))
  const key=state.key, history=bs.history(key), live=history[0], a=history.find(r=>r.revision===state.rev)||live
  bs.select(key)
  const view=operatingView(bs,a)
  const op=(view?bs.read('admin',release):bs.read('admin'))?.assets?.[key], scenes=bs.read('editor')?.usage?.[key]||[]
  const draft=bs.read('draft',key), root=node('div'), title=node('div','','row title'), text=node('div')
  text.append(node('small',a.collection+' · #'+a.id+' · v'+a.revision),node('h2',label(a)),node('p',a.name+' · '+a.standard))
  title.append(icon(a.image,a.name),text);root.append(title)
  const actions=node('div','','buttons')
  const edit=hasStudio(a)?assetLink('studio',key,draft?'继续设计':a.collection==='Houses'?'房屋设计':a.collection==='Wildlife'?'宠物设计':'角色设计','action primary'):button(draft?'继续草稿':'编辑素材',()=>openEdit(live,draft),'action primary')
  if(a!==live){
    root.append(node('p','正在查看历史版。Editor 和 Dashboard 始终引用最新定稿。','warning'))
    if(!hasStudio(a))actions.append(button('以此版编辑',()=>openEdit(live,{item:a,baseRevision:live.revision})))
    else {edit.textContent='历史版本'; edit.href+='&library=1&revision='+a.revision;actions.append(edit)}
  }else actions.append(edit)
  actions.append(assetLink('editor',key,'场景预览'),assetLink('admin',key,'运营配置'))
  if(a.collection==='Wildlife'){
    const rules=node('a','遭遇配置 ↗','action')
    rules.href='../admin/pet-rules.html?asset='+encodeURIComponent(a.key)
    actions.append(rules)
  }
  root.append(actions)
  if(a===live&&key==='Farm/1/6100'){
    const draft=bs.read('economy')?.beer
    const [wheat,satiety,stamina,cooldown]=draft??defaultBeer
    const recipe=[['酿造材料','小麦 × '+wheat],['饮用效果','饱腹 +'+satiety+' · 体力 +'+stamina],
      ['钱包冷却',cooldown?(cooldown%60?cooldown+' 秒':cooldown/60+' 分钟'):'关闭'],
      ['使用方式','背包饮用，每次一杯。可与酒馆餐点同用。'],['流通','玩家市场 · 自主定价']]
    root.append(section('酒馆酿造',draft?'Dashboard 试算 · 只读':'默认参数 · 只读',
      facts(recipe.map(([trait_type,value])=>({trait_type,value}))),true))
  }
  if(a===live && /^Farm\/1\/(?:400[0-9]|401[0-5]|600[0-9]|6010)$/.test(key)){
    const prices=document.createElement('bs-economy')
    prices.setAttribute('mode','asset')
    prices.setAttribute('asset',key)
    root.append(prices)
  }
  if(a===live&&['GenesisCharacters','Houses'].includes(a.collection)){
    const rules=document.createElement('bs-vitality')
    rules.setAttribute('asset',key)
    root.append(rules)
  }
  const revisions=node('div','','row versions'), select=node('select')
  select.setAttribute('aria-label','历史版本')
  history.forEach((v,i)=>select.add(new Option('定稿 v'+v.revision+(i===0?' · 当前':''),v.revision,false,v===a)))
  select.onchange=()=>{state.rev=Number(select.value);preview()}
  const file=a.collection+'-'+a.generation+'-'+a.id+'-v'+a.revision
  revisions.append(select,download(file+'.json','data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(a.metadata,null,2)),view?'导出定稿原文 ↓':'导出元数据 ↓'))
  root.append(revisions)
  const gallery=node('div','','gallery')
  for(const [part,url] of Object.entries(media(a))){
    const ext=/\.svg(?:\?|$)/i.test(url)?'svg':url.startsWith('data:image/webp')||/\.webp$/i.test(url)?'webp':'png'
    const link=download(file+'-'+part+'.'+ext,url,fields[part]||a.composition?.layers.find(l=>l.id===part)?.name||part)
    link.prepend(icon(url));gallery.append(link)
  }
  if(a.rawMotion)gallery.append(download(file+'-motion.json','data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(a.rawMotion,null,2)),'动作参数 ↓'))
  if(a.collection==='Wildlife'){
    const rules=ruleTraits(Number(a.id),bs,'zh').map(([trait_type,value])=>({trait_type,value}))
    root.append(section('遭遇条件与投喂','只读',facts(rules),true))
  }
  if(view)showOperating(root,view)
  if(['Houses','Farms'].includes(a.collection)){
    const house=a.collection==='Houses',batch=bs.read('draw'),c=house?1:2
    const rows=house?[['创世代发行上限',[24,12,3][a.id]+' 份'],['房型','固定，不支持升级或扩建'],['装配','每栋仅可绑定一座已装配农场']]:[]
    rows.push(['资产标准','ERC-721 · 同款不同编号'])
    if(batch?.category===c){
      rows.push(['付费批次','#'+batch.id+(batch.open?' · 开放中':' · 已关闭')],
        ['本款权重',batch.weights[a.id]],['每抽',batch.price+' '+batch.currency],
        ['全批已售 / 供应量',batch.sold+' / '+batch.supply],['玩家入口','广场许愿池'])
    }
    root.append(section('发行与装配',batch?.category===c?'Dashboard 预览 · 只读':'默认规则 · 只读',
      facts(rows.map(([trait_type,value])=>({trait_type,value}))),true))
  }
  if(a.collection==='Farms'){
    const rules=bs.read('farms')
    const maps=rules?.types??[]
    const rows=[
      ['同时装配',(rules?.limit??3)+' 个 / 钱包，角色不叠加'],
      ['同款装配',(rules?.perType??1)+' 个 / 钱包'],
      ['房屋绑定','每座农场独占一栋房屋'],
      ...(Number(a.generation)===1&&Number(a.id)<=2?[['创世代发行上限','13 份'],['永久进度','开耕、牧栏、喂食槽、路线跟随农场转让'],['卸下','作物保留并自然生长，动物出栏']]:[]),
      ...maps.filter(t=>t.id>2).map(t=>['地图预览 #'+t.id,t.name+' · '+['平原','海岸','高地'][t.region]+'气候'])
    ]
    const summary=facts(rows.map(([trait_type,value])=>({trait_type,value})))
    const preview=node('a','在 Editor 查看全部农场 ↗','textlink')
    const ids=maps.length?maps.map(t=>t.id):[0,1,2]
    preview.href='../../editor/?version=004&view=play&map=1&farms='+ids.slice(0,rules?.limit??3).join(',')+'&owned='+ids.slice(0,64).join(',')
    const block=node('div')
    block.append(summary,preview)
    root.append(section('农场与牧场',rules?'Dashboard 预览 · 只读':'默认规则 · 只读',block,true))
  }
  root.append(section('图片素材','点击下载',gallery,true))
  const usage=node('p',scenes.length?scenes.join(' · '):'在 Editor 保存项目后显示引用位置。','usage')
  root.append(section('场景引用',scenes.length+' 个',usage,scenes.length>0))
  const sync=op?(op.revision===live.revision?'v'+op.revision:'源自 v'+op.revision+' · 待复核'):'尚未保存'
  if(key!=='Farm/1/6100')root.append(section(view?'Genesis 部署草稿':'运营草稿',sync,op?facts(displayTraits(op.attributes,view)):node('p','在 Dashboard 保存 Genesis 部署草稿后，此处会显示相关配置。')))
  const effect=bs.talent(key)
  if(['GenesisCharacters','Houses','Farms','Wildlife'].includes(a.collection)){
    const values=effect.list.map(t=>({trait_type:t.name,value:t.bps/100+'%'}))
    root.append(section('天赋 · 只读',effect.saved?'Dashboard 草稿':'Dashboard 预设',values.length?facts(values):node('p','无加成'),true))
  }
  const listed=['GenesisCharacters','Houses','Farms','Wildlife'].includes(a.collection)?a.metadata.attributes.filter(t=>!bs.isTalent(t.trait_type)):displayTraits(a.metadata.attributes,view)
  root.append(section('定稿属性',listed.length+' 项',facts(listed),true))
  const opened=[...detail.querySelectorAll('details')].map(el=>el.open)
  if(detail.dataset.key===key)root.querySelectorAll('details').forEach((e,i)=>{if(i<opened.length)e.open=opened[i]})
  detail.dataset.key=key
  detail.replaceChildren(root)
}
function refresh(){renderGrid();preview()}
function openEdit(live,draft){
  editing={key:live.key,item:structuredClone(draft?.item||live),baseRevision:draft?.baseRevision??live.revision,seq:bs.version('draft',live.key)}
  const a=editing.item
  q('#identity').textContent=live.collection+' · Genesis #'+live.id+' · v'+live.revision
  q('#name').value=a.name;q('#localName').value=label(a);q('#desc').value=a.metadata.description||''
  q('#note').textContent=editing.baseRevision!==live.revision?'已有较新的定稿。请保留草稿内容，再核对最新版本。':''
  q('#media').replaceChildren(...Object.entries(media(a)).map(([part,src])=>{
    const im=icon(src), field=node('input')
    field.type='file';field.accept='image/png,image/webp'
    const b=button(fields[part]+' · 更换',()=>field.click(),'')
    b.prepend(im)
    field.onchange=async()=>{
      const file=field.files[0];if(!file)return
      lock(true)
      try{
        if(!['image/png','image/webp'].includes(file.type)||file.size>4194304)throw Error('请选择 4 MB 以内的 PNG 或 WebP。')
        const value=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file)})
        const test=icon(value);await test.decode()
        if(Math.max(test.naturalWidth,test.naturalHeight)>4096)throw Error('图片单边不能超过 4096 像素。')
        if(part==='image')a.metadata.image=a.image=value
        else a.assets[part]=value
        im.src=value;q('#note').textContent=''
      }catch(err){q('#note').textContent=err.message}
      finally{lock(false)}
    }
    return b
  }))
  dialog.showModal()
}
function lock(value){busy=value;for(const e of form.elements)e.disabled=value}
form.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  const {item:a,key,baseRevision,seq}=editing, publish=e.submitter?.value==='final'
  a.name=q('#name').value.trim();a.nameZh=q('#localName').value.trim()
  a.metadata.name=a.name;a.metadata.description=q('#desc').value.trim()
  lock(true)
  try{
    if(!a.name||!a.nameZh||/[<>"'&]/.test(a.name+a.nameZh))throw Error('请填写不含 HTML 特殊字符的名称。')
    if(bs.version('draft',key)!==seq||bs.get(key).revision!==baseRevision)throw Error('另一页已更新，请关闭后再打开核对。')
    if(publish){
      const latest=bs.get(key)
      if(['name','nameZh','metadata','assets','image'].every(k=>JSON.stringify(latest[k])===JSON.stringify(a[k])))throw Error('与当前定稿相同。')
      await bs.finalize(a,baseRevision,seq)
    }else await bs.save('draft',{item:a,baseRevision,name:a.name,updatedAt:Date.now()},key,seq)
    state.rev=null;dialog.close();refresh()
    toast(publish?'已定稿，其他工具已收到更新。':'草稿已保存，场景仍使用当前定稿。')
  }catch(err){q('#note').textContent=err.message}
  finally{lock(false)}
}
q('#close').onclick=()=>dialog.close()
dialog.oncancel=e=>{if(busy)e.preventDefault()}
search.oninput=renderGrid
subscribeRules(topic=>{if(topic==='rules'&&bs.get(state.key)?.collection==='Wildlife')preview()})
bs.on(({topic,key,remote})=>{
  if(remote&&dialog.open&&key===editing?.key)q('#note').textContent='另一页已更新，请先保留当前修改再重新打开。'
  if(topic==='draft'||topic==='final')renderGrid()
  if(topic==='boutique'&&String(merchandise.get(state.key)?.id)===key)return preview()
  if((topic==='economy'&&state.key==='Farm/1/6100')||topic==='admin'||topic==='editor'||topic==='farms'||topic==='draw'||(topic==='operating'&&key===release)||key===state.key)preview()
})
refresh()
