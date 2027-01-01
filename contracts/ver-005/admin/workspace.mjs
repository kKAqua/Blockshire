import {validProduction,productionSnapshot,validCropRules} from '../../../frontend/ver-005/game/production-rules.mjs'
import {initial, metadata, animalTermsArgs, seed} from './model.mjs?v=usdc1'
import {longestCycle,tiers} from './world.mjs?v=usdc1'
import {releaseTag} from '../scripts/deploy-core.mjs?v=tv1'
import {saveDraft} from './round-link.mjs?v=tv1'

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
    '<div class="tools">'+(x.stale?'<button class="mini" data-act="stale">查看待复核</button>':'')+'<a href="../toolbox/studio/">NFT Studio ↗</a><a href="../editor/?version=005">Editor ↗</a><a href="../toolbox/assets/">资产库 ↗</a></div></div></section>'
}
export function studioPanel(bs,r,esc) {
  if(!bs?.stats||r.g!==1)return ''
  const key=keyFor(r), item=bs.get(key)
  if(!item)return ''
  const plan=bs.read('admin',releaseTag)?.assets?.[key]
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

// Operating simulations have a dedicated version clock. They must never
// enter Genesis ABI input, wallet requests, the Studio draft or player usage.
const breeds=Array.from({length:11},(_,i)=>i)
const designs=[...Array.from({length:16},(_,i)=>3000+i),...breeds.map(i=>5000+i)]
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const guard=(valid,note='工具箱农牧参数格式无效')=>{if(!valid)throw Error(note)}
const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
const list=(a,n)=>Array.isArray(a)&&a.length===n&&Object.keys(a).length===n
const voucher=(s,i)=>s.rows.find(r=>r.key==='6-1-'+(5000+i))
const hoe=s=>s.rows.find(r=>r.key==='13-1-7004')
function whole(wei) {
  const n=Number(BigInt(wei)/10n**18n)
  guard(integer(n)&&BigInt(n)*10n**18n===BigInt(wei),'金额超出工具箱可精确表示的整 SEED 范围')
  return n
}
export const operatingVersion=bs=>bs?.version?.('operating',releaseTag)??0
export function checkOperating(record,s) {
  if(record?.cultivation!==undefined){
    const land=record.cultivation
    guard(exact(land,['tiers','life','price'])&&integer(land.life,55,10000)&&integer(land.price,1,Math.floor(Number.MAX_SAFE_INTEGER/100)))
    guard(list(land.tiers,8)&&Array.from(land.tiers).every(x=>list(x,2)&&integer(x[0],1,1000000)&&integer(x[1],1,land.life)))
  }
  if(record?.renameFee!==undefined)guard(integer(record.renameFee,0,10000))
  if(record?.starterCounts!==undefined)guard(list(record.starterCounts,3)&&Array.from(record.starterCounts).every(v=>integer(v,0,12)))
  if(record?.production!==undefined)guard(validProduction(record.production),'产量倍率、死亡概率或生效日无效')
  if(record?.cropRules!==undefined){
    guard(validCropRules(record.cropRules),'作物周期、产量、用水量或适生区设置无效')
    if(s)record.cropRules.forEach((r,i)=>{
      guard(r.buyback===s.plan.crops[i].buyback&&r.water<=s.plan.can.uses,'作物回购基准或水壶容量与沙盒不匹配')
    })
  }
  if(record?.cropCare!==undefined){
    guard(list(record.cropCare,16)&&Array.from(record.cropCare).every(row=>
      list(row,4)&&integer(row[0],1,9998)&&integer(row[1],row[0]+1,9999)&&
      integer(row[2],row[1]+1,10000)&&integer(row[3],0,7)),'作物补水间隔、减产、枯死或标签无效')
  }
  if(record?.regrowth!==undefined) {
    guard(list(record.regrowth,16)&&record.regrowth.every(v=>list(v,2)&&integer(v[0],1,8)&&integer(v[1],5000,20000)))
  }
  guard(exact(record,[...['cultivation','renameFee','starterCounts','regrowth','cropCare','production','cropRules'].filter(k=>record?.[k]!==undefined),'schema','release','savedAt','lifespans','animalCare','animalTerms','animalCategoryBudget','voucherPrices','ranchPrices','feederPrice']))
  guard(record.schema===1&&record.release===releaseTag&&integer(record.savedAt,1,8640000000000000),'农牧快照版本或时间无效')
  guard(exact(record.lifespans,designs)&&integer(record.feederPrice,1,65535)&&integer(record.animalCategoryBudget))
  for(const id of designs) {
    const life=record.lifespans[id]
    guard(integer(life,1,31536000))
    if(s)guard(life>longestCycle(id<5000?(record.cropRules??s.plan.crops)[id-3000]:s.plan.breeds[id-5000]),
      '#'+id+' 极限寿命须长于当前沙盒最长适生区周期')
  }
  for(const k of ['animalCare','animalTerms','ranchPrices','voucherPrices'])guard(list(record[k],11))
  for(const i of breeds) {
    const care=record.animalCare[i],terms=record.animalTerms[i]
    guard(list(care,5)&&integer(care[4],1,144))
    for(let j=0;j<4;j++)guard(integer(care[j],1,31536000)&&(!j||care[j]>care[j-1]))
    if(s)guard(care[0]>longestCycle(s.plan.breeds[i]),'#'+(5000+i)+' 饥饿时间须晚于当前沙盒最长适生区周期')
    guard(exact(terms,['rates','units','budget'])&&list(terms.rates,4)&&Array.from(terms.rates).every(x=>integer(x))&&integer(terms.units)&&integer(terms.budget))
    animalTermsArgs(i,terms.rates,terms.units,terms.budget,0)
    guard(integer(record.voucherPrices[i],1)&&integer(record.ranchPrices[i],5,65535))
  }
  return record
}
export function operatingSnapshot(s,savedAt=Date.now()) {
  guard(s.animalTerms?.length===11&&s.lifespanRevision!=null,'本轮不支持完整农牧快照')
  return checkOperating({
    schema:1,release:releaseTag,savedAt,production:productionSnapshot(s),
    cultivation:{tiers:tiers(s,false).map(x=>[...x]),life:s.durability[7004],price:whole(hoe(s).price.sale)},
    ...(s.renameFee==null?{}:{renameFee:s.renameFee}),
    ...(s.world.starterCounts?{starterCounts:[...s.world.starterCounts]}:{}),
    ...(s.regrowth?{regrowth:s.regrowth.map(v=>[...v])}:{}),
    lifespans:Object.fromEntries(designs.map(id=>[id,s.world['maxLifespan-'+id]?.[0]])),
    cropRules:s.plan.crops.map((r,i)=>({...r,water:s.cropWater[i]})),
    cropCare:Array.from({length:16},(_,i)=>[...s.world['cropCare-'+i]]),
    animalCare:breeds.map(i=>[...s.world['animalCare-'+i]]),
    animalTerms:s.animalTerms.map(({rates,units,budget})=>({rates:[...rates],units,budget})),
    animalCategoryBudget:whole(s.budgets[6]),
    voucherPrices:breeds.map(i=>whole(voucher(s,i).price.sale)),
    ranchPrices:breeds.map(i=>s.plan.breeds[i].cost),
    feederPrice:s.world.feederPrice[0],
  },s)
}

// A local what-if only. Reuse the checked operating snapshot path. No
// transactions, publishing, supply changes, or changes to the release plan.
export function ninePlotPreview(s){
  guard(s.account==null&&s.block==null,'九地试算只在沙盒中开放')
  const next=operatingSnapshot(s)
  next.cultivation={
    tiers:[200,200,175,150,150,20,100,50].map((fee,i)=>[fee,[5,10,15,20,25,30,40,55][i]]),
    price:60,life:100
  }
  if(next.starterCounts)next.starterCounts=[9,6,4]
  return checkOperating(next,s)
}

export function operatingDiff(before,after) {
  const rows=[]
  const add=(name,a,b)=>{if(!same(a,b))rows.push([name,a??'—',b])}
  if(after.renameFee!=null)add('公告牌改名费用 · SEED',before?.renameFee,after.renameFee)
  if(after.cultivation){
    const a=before?.cultivation,b=after.cultivation
    add('锄头价格 · SEED',a?.price,b.price)
    add('锄头最大耐久',a?.life,b.life)
    b.tiers.forEach((v,i)=>add('地块 '+(i+2)+' · SEED / 锄头耐久',a?.tiers[i].join(' / '),v.join(' / ')))
  }
  after.starterCounts?.forEach((v,i)=>add(['平原','海岸','高地'][i]+'免费播种 · 次',before?.starterCounts?.[i],v))
  if(after.production){
    const labels=['晴天','雨天','雷雨','平原降雪','雪山降雪','适应雪山','缺水后保留比例']
    for(const key of ['current','next'])after.production[key].forEach((pair,i)=>{
      const label=(key==='current'?'当前日':'下一日')+' · '+labels[i]+(i===6?'（基点）':'产量 / 死亡（基点）')
      const show=v=>v&&(i===6?String(v[0]):v.join(' / '))
      add(label,show(before?.production?.[key]?.[i]),show(pair))
    })
  }
  after.cropRules?.forEach((r,i)=>{
    const show=v=>v&&[v.seedCost,v.baseBlocks,v.units,v.water,v.plains,v.coast,v.highlands].join(' / ')
    add('#'+(3000+i)+' 种价 / 周期 / 产量 / 水量 / 平原 / 海岸 / 高地',show(before?.cropRules?.[i]),show(r))
  })
  after.cropCare?.forEach((rule,i)=>add('#'+(3000+i)+' 补水间隔 / 减产 / 枯死（基点）/ 标签',
    before?.cropCare?.[i]?.join(' / '),rule.join(' / ')))
  after.regrowth?.forEach((rule,i)=>add('#'+(3000+i)+' 采收上限 / 再生周期基点',before?.regrowth?.[i]?.join(' / '),rule.join(' / ')))
  for(const id of designs)add('#'+id+' 极限寿命 · 刻',before?.lifespans[id],after.lifespans[id])
  for(const i of breeds) {
    const id='#'+(5000+i)+' ',a=before?.animalTerms[i],b=after.animalTerms[i]
    add(id+'照料 · 刻 / 餐',before?.animalCare[i]?.join(' / '),after.animalCare[i].join(' / '))
    add(id+'活体四档 · 基点',a?.rates.join(' / '),b.rates.join(' / '))
    add(id+'每日只数 / SEED',a&&[a.units,a.budget].join(' / '),[b.units,b.budget].join(' / '))
    add(id+'商城券价 · SEED',before?.voucherPrices[i],after.voucherPrices[i])
    add(id+'牧场券价 · SEED',before?.ranchPrices[i],after.ranchPrices[i])
  }
  add('分类日预算 · SEED',before?.animalCategoryBudget,after.animalCategoryBudget)
  add('喂食槽解锁 · SEED',before?.feederPrice,after.feederPrice)
  return rows
}

export async function publishOperating(bs,s,record,expected) {
  guard(bs?.writable&&bs.saveOperating,'工具箱存储不可写')
  guard(operatingVersion(bs)===expected,'其他页面已更新农牧快照，请重新预览')
  const copy=operatingSnapshot(s,record.savedAt)
  guard(same(copy,record),'当前配置已变化，请重新预览')
  await bs.saveOperating(copy,expected)
}

// Capture the last acknowledged snapshot before a review. A newer tab's
// edits, divergent local scenarios and a switch between live and sandbox
// require the explicit diff dialog. Never let a preview failure affect a tx.
export function previewTicket(bs,s){
  if(!bs?.writable||!bs.saveOperating||!s.animalTerms)return null
  try{
    const before=operatingSnapshot(s),expected=operatingVersion(bs)
    const prior=bs.read('operating',releaseTag)
    const source=before.production.block
    if(expected&&(!prior||!prior.production))return null
    if(prior){
      checkOperating(prior)
      const block=prior.production?.block
      if((source==null)!==(block==null)||block>source||operatingDiff(prior,before).length)return null
    }
    return {before,expected}
  }catch{return null}
}
export async function syncOperating(bs,s,ticket){
  if(!ticket)return false
  const record=operatingSnapshot(s)
  const old=ticket.before.production.block,block=record.production.block
  if((old==null)!==(block==null)||old>block)throw Error('请重新核对农牧快照来源')
  if(!operatingDiff(ticket.before,record).length)return false
  await publishOperating(bs,s,record,ticket.expected)
  return true
}

// Validate every change against the destination before swapping any state.
// Preserve local stock, buyback switches, other rule groups and UTC counters.
export function restoreOperating(s,record) {
  guard(s.account==null&&s.block==null,'请先断开钱包，快照只能载入沙盒')
  checkOperating(record,s)
  const old=operatingSnapshot(s),next=structuredClone(s)
  const bump=v=>String(BigInt(v)+1n)
  for(const id of designs)next.world['maxLifespan-'+id]=[record.lifespans[id]]
  if(designs.some(id=>old.lifespans[id]!==record.lifespans[id]))
    next.lifespanRevision=bump(s.lifespanRevision)
  if(record.renameFee!=null)next.renameFee=record.renameFee
  if(record.starterCounts!=null)next.world.starterCounts=[...record.starterCounts]
  if(record.production){
    for(const [i,rate] of record.production.next.entries()){
      next.world['productionRates-'+i]=[...rate]
      if(!same(old.production.current[i],record.production.current[i])||!same(old.production.next[i],rate))
        next.activeWeather['productionRates-'+i]=[...record.production.current[i]]
    }
    if(!same(old.production.next,record.production.next)||!same(old.production.current,record.production.current))
      next.weatherRevision=bump(s.weatherRevision)
  }
  // Older snapshots carry no crop rules. Leave the destination intact.
  record.cropRules?.forEach(({water,...spec},i)=>{
    next.plan.crops[i]=spec
    next.cropWater[i]=water
  })
  record.cropCare?.forEach((rule,i)=>{
    next.world['cropCare-'+i]=[...rule]
    next.plan.cropTags[i]=rule[3]
  })
  if(record.regrowth)next.regrowth=record.regrowth.map(v=>[...v])
  const land=record.cultivation,changed=land&&!same(land.tiers,old.cultivation.tiers)
  if(changed)land.tiers.forEach((v,i)=>next.world['expansion-false-'+(i+1)]=[...v])
  if(land&&land.life!==old.cultivation.life){
    next.durability[7004]=land.life
    next.itemRevision=bump(s.itemRevision)
  }
  if(land&&land.price!==old.cultivation.price){
    const price=hoe(next).price,sale=seed(land.price)
    guard(BigInt(sale)>=BigInt(price.buyback),'锄头快照价格低于沙盒已有回购价')
    Object.assign(price,{sale,version:bump(price.version)})
  }
  next.world.feederPrice=[record.feederPrice]
  next.budgets[6]=seed(record.animalCategoryBudget,256)
  if(changed||(record.cropRules!==undefined&&!same(old.cropRules,record.cropRules))||
      (record.cropCare!==undefined&&!same(old.cropCare,record.cropCare))||
      (record.starterCounts!=null&&!same(old.starterCounts,record.starterCounts))||old.feederPrice!==record.feederPrice||!same(old.animalCare,record.animalCare)||!same(old.ranchPrices,record.ranchPrices))
    next.balanceRevision=bump(s.balanceRevision)
  for(const i of breeds) {
    next.world['animalCare-'+i]=[...record.animalCare[i]]
    next.plan.breeds[i].cost=record.ranchPrices[i]
    const price=voucher(next,i).price,terms=next.animalTerms[i],incoming=record.animalTerms[i]
    if(old.voucherPrices[i]!==record.voucherPrices[i]){
      const sale=seed(record.voucherPrices[i])
      guard(BigInt(sale)>=BigInt(price.buyback),'#'+(5000+i)+' 快照券价低于沙盒已有回购价，请先核对领养券定价')
      price.sale=sale
      price.version=bump(price.version)
    }
    if(terms.units!==incoming.units||terms.budget!==incoming.budget||!same(terms.rates,incoming.rates)){
      Object.assign(terms,{rates:[...incoming.rates],units:incoming.units,budget:incoming.budget,version:bump(terms.version)})
    }
  }
  const diff=operatingDiff(old,record)
  if(diff.length)next.history.unshift({cash:false,contract:'Dashboard',event:'从工具箱载入农牧快照',
    detail:JSON.stringify(diff),time:new Date().toLocaleTimeString()})
  return next
}
