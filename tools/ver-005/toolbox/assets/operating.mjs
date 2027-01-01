import {cropDurations,validCropRules,DROUGHT_MODE,fraction,sourceLabel,validProduction,productionDefaults} from '../production-rules.mjs'
// Display-only projection. Studio revisions and exported art metadata remain independent.
export const release='ver-005-dev'
const lifetime='Maximum Lifespan (ticks)'
const oldCare=/^(?:(?:Plains|Coast|Highlands) )?(?:Hunger|Production stop|Critical|Starvation) \(ticks\)$/i
const oldVoucher=new Set(['Mint route','Care basis','Automatic feeding','Feed interval (blocks)',
  'Feeder capacity (meals)','Feeder capacity per pen (meals)','Feeder unlock per pen (SEED)',
  'Dead animals','Disposal fee (SEED)'])
const row=(trait_type,value)=>({trait_type,value})
const ticks=n=>n.toLocaleString('zh-CN')+' 刻'
const price=n=>n.toLocaleString('zh-CN')+' SEED'
const count=n=>Number.isSafeInteger(n)&&n>=0
const positive=n=>count(n)&&n>0

// Apply to both the historical catalog and the saved Genesis projection. Neither is
// the source for RC4 operating terms. Keep unrelated traits such as production cycles.
export function displayTraits(rows,view){
  if(!view)return rows
  if(view.hoe)return rows.filter(({trait_type:k})=>k!=='Durability'&&!/^Plot [2-9]$/.test(k))
  return rows.filter(({trait_type:k})=>!['Game speed','Harvest limit','Regrowth duration (bps)',lifetime].includes(k)&&
    (!view.voucher||(!oldCare.test(k)&&!oldVoucher.has(k))))
}

export function operatingView(bs,asset){
  if(asset.collection==='Items'&&asset.generation===1&&Number(asset.id)===7004){
    const saved=bs.read('operating',release)
    const land=saved?.cultivation??bs.operatingDefaults?.().cultivation
    if(!land||!positive(land.price)||!positive(land.life)||!Array.isArray(land.tiers)||land.tiers.length!==8||
      !Array.from(land.tiers).every(t=>Array.isArray(t)&&t.length===2&&positive(t[0])&&positive(t[1])&&t[1]<=land.life))
      return {hoe:true,error:'无法读取开地参数，请前往 Dashboard 重新同步。'}
    return {hoe:true,source:saved?.cultivation?'Dashboard 同步':'默认参数',
      rows:[row('工坊锄头售价',price(land.price)),row('锄头耐久上限',land.life+' 点'),row('地块 1','免费'),
        ...land.tiers.map(([cost,wear],i)=>row('地块 '+(i+2),price(cost)+' · 基础耐久消耗 '+wear+' 点'))]}
  }
  if(asset.collection!=='Farm'||asset.generation!==1)return null
  const id=Number(asset.id),i=id-5000
  if(!Number.isInteger(id)||!((id>=3000&&id<=3015)||(i>=0&&i<=10)))return null
  const voucher=i>=0
  const saved=bs.read('operating',release)
  const data=saved||bs.operatingDefaults?.()
  const warning={voucher,error:'无法读取本版本的运营参数，请前往 Dashboard 重新同步。'}
  if(data?.schema!==1||data.release!==release||!positive(data.lifespans?.[id]))return warning
  if(data.cropRules!==undefined&&!validCropRules(data.cropRules))return warning
  if(data.production!==undefined&&!validProduction(data.production))return warning
  const source=saved?'Dashboard 同步'+(saved.production?' · '+sourceLabel(saved.production):''):'默认参数'
  const rows=[row('极限寿命',ticks(data.lifespans[id])),row('计时起点',voucher?'铸造动物 NFT':'播种')]
  if(!voucher){
    const r=data.production
    const now=r?.current??productionDefaults,next=r?.next??productionDefaults
    rows.push(row('缺水后保留 · 当前日',fraction(now[DROUGHT_MODE][0])),
      row('缺水后保留 · 下一日',fraction(next[DROUGHT_MODE][0])),
      row('产量结算','按作物成熟日，天气倍率与缺水倍率叠加'))
    if(!r&&saved)rows.push(row('提示','旧快照缺少产量规则，暂用默认值'))
    const crop=data.cropRules?.[id-3000]
    if(crop)rows.push(row('种子价格',price(crop.seedCost)),row('基础产量',crop.units+' 份'),row('每次用水',crop.water+' 点'),
      row('平原 / 海岸 / 高地周期',cropDurations(crop).map(v=>v?ticks(v):'不适用').join(' / ')))
    const care=data.cropCare?.[id-3000]
    if(care)rows.push(row('补水 / 减产 / 枯死',care.slice(0,3).map(fraction).join(' / ')))
    const [limit,bps]=data.regrowth?.[id-3000]||([6,12,13].includes(id-3000)?[2,12500]:[1,10000])
    rows.push(row('单次播种最多收获',limit+' 次'),row('再生周期',limit===1?'不再生':'首茬周期的 '+bps/100+'%'))
    const region=[3000,3007,3002].indexOf(id)
    if(region>=0){
      const counts=data.starterCounts??bs.operatingDefaults?.().starterCounts
      const allowance=counts?.[region]
      if(count(allowance)&&allowance<=12){
        rows.push(row(['平原','海岸','高地'][region]+'起步播种',allowance?allowance+' 次 · 不发放可交易种子':'关闭'))
        if(allowance)rows.push(row('失收补种','首次播种起 7 天内，全部失收可补种一次'))
      }
    }
    return {voucher,source,rows}
  }

  const care=data.animalCare?.[i],terms=data.animalTerms?.[i]
  const ranch=data.ranchPrices?.[i],store=data.voucherPrices?.[i]
  if(!Array.isArray(care)||care.length!==5||!care.every(positive)||
    !Array.isArray(terms?.rates)||terms.rates.length!==4||!terms.rates.every(count)||
    ![ranch,store,data.feederPrice,terms.units,terms.budget,data.animalCategoryBudget].every(count))return warning

  const stages=['健康','饥饿','停产','濒死']
  rows.push(row('牧场券价',price(ranch)),row('商店券标价',price(store)),
    row('照料计时','领养或最近一餐'),row('出栏','持续计时，停止生产'),row('死亡','可免费出栏并保留或转让，主动清理时才销毁'),
    ...['饥饿','停产','濒死','饿死'].map((stage,j)=>row(stage,ticks(care[j]))),
    row('自动进食','生产及待收时按饥饿间隔，空闲时按濒死间隔'),
    row('每栏共用容量',care[4]+' 餐'),row('每栏解锁费',price(data.feederPrice)))

  const paused=!terms.units||!terms.budget||!data.animalCategoryBudget
  const buyback=[
    ...stages.map((stage,j)=>row(stage,terms.rates[j]/100+'%')),
    row('每品种日限',terms.units+' 只 · '+price(terms.budget)),
    row('分类 6 共享日预算',price(data.animalCategoryBudget)),
    row('额度重置','每日 00:00 UTC')
  ]
  return {voucher,source,rows,buyback,paused}
}
