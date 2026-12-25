import {goods,byId,collections,collectionItems,imageOf,designKey} from './studio/shop-catalog.mjs?v=collections1'
import {groups,node,icon,assetLink} from './ui.mjs'
const $=s=>document.querySelector(s)
const bs=window.BS
await bs.ready
function render(){
  const all=bs.list()
  const x=bs.stats()
  $('#count').textContent=(x.total+goods.length)+' 款 · 本机定稿 '+x.finals+' · 素材草稿 '+x.drafts+' · 场景引用 '+x.linked+' 款 · 待复核 '+x.stale+' 款'
  const party=[4,7,0].map(i=>bs.get('GenesisCharacters/1/'+i)).map(a=>icon(a.image))
  $('#party').replaceChildren(...party)
  const chosen=['GenesisCharacters/1/7','Houses/1/0','Farms/1/1','Wildlife/1/1','Farm/1/4000','Items/1/7002']
  $('#shelves').replaceChildren(...chosen.map(key=>{
    const a=bs.get(key),c=a.collection
    const link=assetLink('assets',key,'','shelf')
    link.append(icon(a.image),node('b',groups[c]),node('small',all.filter(x=>x.collection===c).length+' 款'))
    return link
  }))
  for(const name of collections){
    const items=collectionItems(name),first=items[0],link=node('a','','shelf')
    link.href='assets/?asset='+encodeURIComponent(designKey(first))
    link.append(icon(imageOf(first)),node('b',name==='Apparel'?'服饰 Apparel':'家具 Furniture'),node('small',items.length+' 款'))
    $('#shelves').append(link)
  }
  const editor=bs.read('editor')
  const items=bs.activity().slice(0,5).map(({topic,key,at})=>{
    const a=bs.get(key)
    const item=topic==='boutique'?byId(key):null
    const name={boutique:'Dashboard',economy:'Dashboard',farms:'Dashboard',draw:'Dashboard',operating:'Dashboard',final:'NFT Studio',draft:'Studio 草稿',editor:'Editor',admin:'Dashboard'}[topic]
    const summary={
      boutique:item?.collection+' #'+key+' · '+item?.name+' · 已更新上架配置',
      economy:'Ver. 004 · 经济参数已更新',
      farms:'Ver. 004 · 农场配置已更新',
      draw:'Ver. 004 · 抽卡配置已更新',
      operating:'Ver. 004 · 已同步 11 种动物和 16 种作物的参数',
      final: a?.name+' · '+groups[a?.collection]+' #'+a?.id+' · 已定稿 v'+a?.revision,
      draft: (bs.read('draft',key)?.name||a?.name)+' · 已保存草稿',
      admin: (key==='ver-004-rc4'?'Ver. 004':'旧版')+' 运营配置 · '+Object.keys(bs.read('admin',key)?.assets||{}).length+' 款资产',
      editor: (editor?.currentName||typeof editor?.project==='string'&&editor.project||'场景项目')+' · '+(editor?.sceneCount??'—')+' 个场景'
    }[topic]
    const row=assetLink(topic==='operating'?'admin':topic==='final'?'assets':topic==='draft'?'studio':topic,key,'','update')
    if(item)row.href='studio/?studio=shops&item='+item.id
    row.append(node('b',name),node('span',summary),node('time',new Date(at).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})))
    return row
  })
  if(!items.length){
    const row=node('div','','update')
    row.append(node('b','仓库定稿'),node('span',bs.writable?'已载入 8 个系列，后续保存会在这里显示。':'本机存储不可用，当前仅可预览。'))
    items.push(row)
  }
  $('#updates').replaceChildren(...items)
}
render()
bs.on(render)
