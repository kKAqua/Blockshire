// Install the tools in the isolated candidate only. The 004 manifest and its
// wallet permissions, assets and preview storage remain unchanged.
import {copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchCatalogTools(root){
  function edit(file,pairs,prefix=''){
    const path=join(root,file)
    let source=readFileSync(path,'utf8')
    for(const [before,after,count=1] of pairs){
      if(source.split(before).length-1!==count)throw Error('Review catalog hook in '+file+' near '+before)
      source=source.replaceAll(before,()=>after)
    }
    writeFileSync(path,prefix+source)
  }
  const admin='contracts/ver-004/admin/',tool='tools/toolbox/'
  for(const name of ['catalog-codec.mjs','catalog-read.mjs','catalog-ui.mjs','catalog.css'])
    copyFileSync(join(root,tool,name),join(root,admin,name))
  // Both the player and Dashboard resolve ../nft from the site root.
  // Keep the admin's names and gameplay categories, use the shared art and
  // static JSON. Values for this round are applied by metadata() at export.
  const build=readFileSync(join(root,admin,'build.mjs'),'utf8')
  function section(start,end){
    const from=build.indexOf(start),to=build.indexOf(end,from)
    if(from<0||to<=from)throw Error('Review catalog build before '+end)
    return build.slice(from,to)
  }
  edit(admin+'build.mjs',[
    [section("const rows = json('admin/catalog.json')","import {shopItems}"),`function sharedDesign(collection,id) {
  const path='nft/'+collection+'/metadata/'+id+'.json'
  return {path,metadata:'../'+path,image:'../nft/'+collection+'/images/'+id+'.png'}
}
const rows = json('admin/catalog.json').map(([collection,id,category,name,zh])=>({
  collection,id:String(id),category,name,zh,...sharedDesign(collection,id)
}))
`],
    ["image:beverageAsset('items/6100.svg'),metadata:beverageAsset(beerPath),path:beerPath","...sharedDesign('Farm',6100)"],
    [section('// Snapshot the candidate defaults','if (assetList) writeFileSync'),''],
    ["import { initial, metadata } from './model.mjs'",""],
    ["import { livestockSnapshot } from '../scripts/nft-catalog.mjs'",""],
    [section('  if (animal !== undefined) {','  if (assetList) return artRoot'),''],
    ['function material(path,animal)', 'function material(path)'],
    ["  'image-uri.mjs',","  'image-uri.mjs',\n  'catalog-codec.mjs','catalog-read.mjs','catalog-ui.mjs','catalog.css',"],
    ["  const entries=goods.filter(","  if(name==='DesignCatalog')return {abi:compiled.abi,codeHash:keccak256(compiled.deployedBytecode.object)}\n  const entries=goods.filter("],
    ["  furniture:merchandise('Furniture'),","  furniture:merchandise('Furniture'),\n  designCatalog:merchandise('DesignCatalog'),"]
  ])
  edit(admin+'chain.mjs',[
    ['if((id>=1&&id<=11)||(id>=101&&id<=105))',"if(id>=1&&id<=355)"],
    ["  Apparel: ['mint','configure'],","  DesignCatalog: ['register'],\n  Apparel: ['mint','configure'],"],
    ["'Genesis','Apparel','Furniture'].includes(target)","'Genesis','Apparel','Furniture','DesignCatalog'].includes(target)"],
    ["        Object.assign(c,rooms)",catalogBinding],
    ["      state=await snapshot(data,{...normalized,addresses:targets.addresses},provider,c,account)",catalogSnapshot],
    ["      if(isBoutique(op.target)){",catalogPrepare],
    ["data.wardrobe.goods?.some(x=>x.id===id&&x.collection===op.target)",
      "(data.wardrobe.goods?.some(x=>x.id===id&&x.collection===op.target)||state.designCatalog?.some(row=>shopId(row)===id))"],
    ['        const context = async (at) => {',
      "        const context = async (at) => {\n          if(op.target==='DesignCatalog')return c.DesignCatalog.exists(id,op.args[1],at)"],
    ["      if(isBoutique(op.target))related.push(",
      "      if(op.target==='DesignCatalog')related.push('Genesis','GenesisCharacters','Houses','Furniture','WishingPool')\n      if(isBoutique(op.target)&&c.DesignCatalog)related.push('DesignCatalog')\n      if(isBoutique(op.target))related.push("]
  ],"import {readCatalog,registration,labelEditions} from './catalog-read.mjs'\nimport {shopId} from './catalog-codec.mjs'\n")
  edit(admin+'model.mjs',[
    ["if (r.c === 0) put('Race', races[r.variant])","if (r.c === 0) put('Race', races[r.variant]??s.designCatalog?.find(x=>x.kind===13&&Number(x.id)===r.variant)?.name??r.raceLabel??'Race #'+r.variant)"]
  ])
  edit(admin+'app.mjs',[
    ["btn('register',icon('plus')+'新增款式','primary')",
      "btn('catalog','设计目录')+btn('register',icon('plus')+'新增款式','primary')"],
    ["function wardrobePage(){",dashboardCatalog+"\nfunction wardrobePage(){"],
    ["  const goods=data.wardrobe?.goods","  const goods=allCatalogGoods()"],
    ["item=data.wardrobe?.goods.find","item=allCatalogGoods().find",2],
    ["    hubSection('发放与转让',","    btn('catalog','设计目录 · 新增或导入','primary')+hubSection('发放与转让',"],
    ["  const [{paintItem},{FURNITURE}]=await Promise.all([\n    import('./play/wardrobe-art.mjs?v=wardrobe1'),import('./play/furniture.mjs?v=shops1'),window.BS?.ready])",
      "  const [{paintItem,stock,installDesigns,prepareFurniture}]=await Promise.all([import('./play/wardrobe-art.mjs'),window.BS?.ready])\n  const rows=await prepareFurniture(catalogRows())\n  if(current())installDesigns(rows)"],
    ["const item=FURNITURE.find(x=>x.id+1000===Number(img.dataset.prop))","const item=stock(Number(img.dataset.prop)-1000)"],
    ["new Interface(isBoutique(next.target)?","new Interface(next.target==='DesignCatalog'?data.designCatalog.abi:isBoutique(next.target)?"],
    ["      const next = await session.reload()\n      if (session !== live) return\n      if(isBoutique(action.target)",
      "      const next = await session.reload()\n      if (session !== live) return\n      if(action.target==='DesignCatalog')confirmed(action.args,next.designCatalog)\n      if(isBoutique(action.target)"],
    ["    let synced=''\n    if(isBoutique(action.target)",
      "    let synced=action.target==='DesignCatalog'?catalogNext(action.args[0]):''\n    if(session&&action.target==='DesignCatalog'){\n      const [kind,id,base,name,pixels]=action.args\n      try{await shareConfirmed({kind,id,base,name,pixels})}catch{synced+=' · 本机预览未覆盖，请核对草稿。'}\n    }\n    if(isBoutique(action.target)"],
    ["      case 'register':","      case 'catalog':\n        return launchCatalog()\n      case 'register':"],
    ["    html += grid(\n      field('id', c === 0 ? '款式 ID'",
      "    html += notice('先在设计目录登记相应编号和模板，再在此配置加成。后续发行沿用本系列铸造设置。')\n    html += grid(\n      field('id', c === 0 ? '款式 ID'"],
    ["races.map((v, i) => [i, v])","raceChoices()"],
    ["races[r.variant]","raceLabel(r.variant)",6],
    ["races[variant]","raceLabel(variant)"],
    ["            'race',\n            races.map((x, n) => [n, x]),","            'race',\n            raceChoices(),"],
    ["all ? races[race]","all ? raceLabel(race)"],
    ["(x.key || races[x.race])","(x.key || raceLabel(x.race))"],
    ["    const row = design(c, g, id, b, c === 2 ? 0 : variant, { climate: c === 2 ? variant : 0 })",
      "    const definition=requiredEdition(catalogRows(),c,g,id,variant)\n        const row = design(c, g, id, b, c === 2 ? 0 : variant, { climate: c === 2 ? variant : 0, name:definition.name, zh:definition.name, raceLabel:c===0?raceLabel(variant):undefined })"]
  ],"import {openCatalog} from './catalog-ui.mjs'\nimport {draftKey,designPaths,editionKinds,kinds as designKinds,readDrafts,shareConfirmed,shopId,withGoods} from './catalog-codec.mjs'\nimport {confirmed,requiredEdition} from './catalog-read.mjs'\n")
  edit(tool+'bridge.js',[
    ["  if(script.dataset.bar==='off')return",launchHook],
    ["  const shopId=key=>/^(?:[1-9]|1[01]|10[1-5]|1[012]\\d\\d)$/.test(key)&&Number(key)<=1255&&key!=='1000'",
      "  const shopId=key=>/^[1-9][0-9]{0,3}$/.test(key)&&(Number(key)<=355||Number(key)>=1001&&Number(key)<=1255)"]
  ])
  edit(tool+'studio/shops.mjs',[
    ["import {paintItem} from './wardrobe-catalog.mjs'",studioCatalog],
    ["import {goods,collections,byId,collectionItems,starterHome} from './shop-catalog.mjs?v=collections1'",
      "import {goods as originalGoods,collections,starterHome} from './shop-catalog.mjs?v=collections1'"],
    ["item.id%100","item.id>100?item.id-100:item.id"],
    ['nav.replaceChildren()',"nav.replaceChildren()\nlaunchButton('studio')"],
    ['&version=004&plaza=1','&version=005&plaza=1']
  ])
  edit(tool+'studio/shop-catalog.mjs',[
    ['../../ver-004/play/','../../ver-005/play/',2]
  ])
  edit(tool+'studio/furniture-views.mjs',[
    ["import {FURNITURE,oriented,size} from '../../ver-004/play/furniture.mjs?v=iso5'",
      "import {oriented,size} from '../../ver-005/play/furniture.mjs'\nimport {stock} from '../../ver-005/play/wardrobe-art.mjs'"],
    ["const models=new Map(FURNITURE.map(p=>[1000+p.id,p]))",""],
    ["const spec=models.get(item.id)","const spec=stock(item.id-1000)"]
  ])
}

const catalogBinding=`        Object.assign(c,rooms)
        if(data.designCatalog){
          const blockTag=await provider.getBlockNumber()
          const address=await rooms.Furniture.catalog({blockTag}),spec=data.designCatalog
          check(address!==ZeroAddress&&address===await rooms.Apparel.catalog({blockTag})&&(!c.DesignCatalog||targets.addresses.DesignCatalog===address),
            '设计目录地址已变化，请重新连接')
          const registry=new Contract(address,spec.abi,provider)
          const [code,game]=await Promise.all([provider.getCode(address,blockTag),registry.game({blockTag})])
          check(code!=='0x'&&keccak256(code)===spec.codeHash&&game===a.Genesis,'设计目录版本或轮次不符')
          const addresses={...targets.addresses,DesignCatalog:address}
          physicalRoles(addresses)
          targets={...targets,addresses,codeHashes:{...targets.codeHashes,DesignCatalog:spec.codeHash}}
          c.DesignCatalog=registry
        }`
const catalogSnapshot=`      const next=await snapshot(data,{...normalized,addresses:targets.addresses},provider,c,account)
      if(c.DesignCatalog)labelEditions(next,await readCatalog(c.DesignCatalog,next.block))
      state=next`
const catalogPrepare=`      if(op.target==='DesignCatalog'){
        check(c.DesignCatalog&&op.block===state.block&&await c.Furniture.catalog()===c.DesignCatalog.target,
          '请重新核对目录地址及当前轮次')
        registration(op.args,state.designCatalog)
      }
      if(isBoutique(op.target)){`

const dashboardCatalog=`function catalogRows(){
  if(live)return s.designCatalog??[]
  try{return readDrafts()}catch{return []}
}
function raceChoices(){
  return [...races.map((name,i)=>[i,name]),...catalogRows().filter(r=>r.kind===13).map(r=>[Number(r.id),r.name])]
}
function raceLabel(id){
  return races[id]??catalogRows().find(r=>r.kind===13&&Number(r.id)===Number(id))?.name??'Race #'+id
}
function allCatalogGoods(){
  return withGoods(data.wardrobe?.goods??[],catalogRows())
}
function catalogNext(kind){
  if([1,2,5].includes(kind))return ' · 请在服装店或家具店设置售价、上限与销售状态。'
  if([6,7,8,9,11].includes(kind))return ' · 请在 NFT 管理中新增相应世代和款式，随后配置发行。'
  if([10,12].includes(kind))return ' · 可使用对应模板资产一比一转换。'
  if(kind===13)return ' · 可在新增角色时选择该种族。'
  return ' · 可在衣柜选择此款式。'
}
function launchCatalog(){
  const current=stillInspecting()
  function suggest(kind){
    const c=managed.find(c=>editionKinds[c]===kind)
    if(c==null)return
    const generation=Math.max(2,s.latest[c])
    const ids=s.rows.filter(r=>r.c===c&&(![0,3].includes(c)||r.g===generation)).map(r=>Number(r.id))
    return {generation,design:ids.reduce((a,b)=>Math.max(a,b),designKinds[kind].min-1)+1}
  }
  function register(record){
    if(!current()||!live?.contracts.DesignCatalog||!canMintBoutique())throw Error('请刷新本轮合约和钱包')
    const {kind,id,base,name,pixels}=record
    const impact='登记永久生效，同一编号不能覆盖。此交易只登记设计，不铸造或开启销售。'+catalogNext(kind)
    const changes=[
      ['类型','—',designKinds[kind].label],['目录 ID','—',id],['模板','—',base],
      ['名称','—',name],['像素数据','—',(pixels.length-2)/2+' 字节']
    ]
    if(shopId(record))changes.push(['ERC-1155 商品编号','—',shopId(record)])
    const paths=designPaths(record)
    if(paths)changes.push(['素材库封面','—',paths.image],['款式模板','—',paths.metadata])
    editor('登记设计 · '+name,notice(esc(impact),true)+dl(changes.map(([a,,b])=>[a,esc(b)])),()=>{
      if(!current())throw Error('会话已变化，请重新核对设计')
      return formOp('DesignCatalog','register',[kind,id,base,name,pixels],'登记设计 · '+name,changes,{impact,warning:true})
    })
  }
  return openCatalog({root:new URL('./',import.meta.url),data,published:live?s.designCatalog??[]:[],
    live:!!live,register:canMintBoutique()&&live.contracts.DesignCatalog?register:null,suggest,
    changed(){if(!live&&current())render()}})
}
window.addEventListener('storage',event=>{
  if(event.key===draftKey&&!live&&!dialog.open&&['nfts','wardrobe'].includes(page))render()
})
`
const launchHook=`  if(!legacy&&(tool==='editor'||tool==='studio')){
    const attach=()=>{
      if(!document.querySelector?.(tool==='editor'?'#routes':'.studioNav'))return
      import(url('catalog-ui.mjs')).then(m=>m.launchButton(tool))
        .catch(error=>console.error('Cannot open design catalog',error))
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach,{once:true})
    else attach()
  }
  if(script.dataset.bar==='off')return`
const studioCatalog=`import {paintItem,prepareFurniture,installDesigns,stock} from '../../ver-005/play/wardrobe-art.mjs'
import {draftKey,withGoods,readDrafts} from '../catalog-codec.mjs'
import {launchButton} from '../catalog-ui.mjs'
const goods=[]
const byId=id=>goods.find(r=>r.id===Number(id))
const collectionItems=name=>goods.filter(r=>r.collection===name)
let revision=0
async function syncDesigns(update){
  const ticket=++revision
  let rows
  try{rows=await prepareFurniture(readDrafts())}
  catch(error){console.warn('Cannot load local catalog.',error);if(update)return;rows=[]}
  if(ticket!==revision)return
  installDesigns(rows)
  goods.splice(0,goods.length,...withGoods(originalGoods,rows))
  for(const item of goods)if(item.base&&item.collection==='Furniture')item.art=stock(item.id-1000).art
  if(!update)return
  furniture.splice(0,furniture.length,...collectionItems('Furniture'))
  selected=byId(selected.id)??goods[0]
  for(const b of tools.querySelectorAll('[data-kind]'))b.textContent=b.dataset.kind+' · '+collectionItems(b.dataset.kind).length
  populate()
}
await syncDesigns(false)
window.addEventListener('blockshire:catalog',()=>syncDesigns(true))
window.addEventListener('storage',e=>{if(e.key===draftKey)syncDesigns(true)})
`
