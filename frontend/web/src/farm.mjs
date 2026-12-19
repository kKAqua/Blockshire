// Base Sepolia qa-001. Only the immutable catalogue is cached. Every balance,
// plot, allowance, and growth adjustment is read at the same confirmed block.
const names = ['小麦','胡萝卜','土豆','番茄','玉米','南瓜','草莓','甘蔗','香蕉','菠萝','椰子','咖啡豆','蓝莓','蔓越莓','冰晶花','四叶草']
const items = [...names.map((_,i)=>3000+i), ...names.map((_,i)=>4000+i), 7000]
const SEED = 10n ** 18n
const SCALE = 10_000
const catalogues = new WeakMap()
const ceil = (n,d) => Math.ceil(n/d)
const icons = id => `<img src="./art/nft/items/${id}.png" width="40" height="40" alt="" draggable="false">`

function catalogue(home, opts) {
  if (!catalogues.has(home)) {
    const task = Promise.all([
      Promise.all(names.map((_,i)=>home.crops(i,opts))),
      home.FERTILIZER_PRICE(opts)
    ]).catch(error => { catalogues.delete(home); throw error })
    catalogues.set(home,task)
  }
  return catalogues.get(home)
}

// Homestead._rate and Growth.atRate. Estimates apply only to future blocks.
// The contract has already settled any earlier rate changes and credits.
function rateAt(race,climate,boost) {
  let bps = Number(boost)
  if (race===12) bps = Math.floor(bps*110/100)
  if (race===0) bps += 500
  if (race===7 && climate===2) bps += 1200
  return SCALE+bps
}

function readPlot({bed,mature},index,rate) {
  const duration = Number(bed.clock.duration)
  const empty = duration===0
  const crop = empty ? null : Number(bed.crop)
  const progress = Number(bed.clock.progress)
  const target = duration*SCALE
  const remaining = empty || mature ? 0 : ceil(target-progress,rate)
  return {
    index, empty, crop, name:empty?'空地':names[crop], mature, duration,
    watered:bed.watered, fertilized:bed.fertilized,
    progress:empty?0:progress/target, remaining,
    matureAt:remaining ? Number(bed.clock.lastBlock)+remaining : null
  }
}

export async function loadFarm({account,addresses,contracts,block,equipment}) {
  if (!equipment?.farm) return {plots:[]}
  const {Homestead:home, FarmItems:bag, Seed:token, Wildlife:wildlife} = contracts
  const opts = {blockTag:block}
  const [[specs,fertilizerPrice], info, raceId, boost, harvests, reserve, allowance, counts, beds] = await Promise.all([
    catalogue(home,opts), home.propertyInfo(equipment.farm,opts), home.raceOf(account,opts),
    wildlife.boost(account,opts), home.harvests(account,equipment.farm,opts),
    token.balanceOf(addresses.Homestead,opts), token.allowance(account,addresses.Homestead,opts),
    bag.balanceOfBatch(items.map(()=>account),items,opts),
    Promise.all(Array.from({length:9},(_,i)=>home.inspect(account,i,opts)))
  ])
  const climate = Number(info.climate)
  if (Number(info.kind)!==2 || ![1,2,3].includes(climate)) throw Error('农场气候读取失败')
  const race = raceId > 12n ? null : Number(raceId)
  const rate = rateAt(race,climate,boost)
  const crops = specs.map((c,i)=>{
    const factor = Number([c.plains,c.coast,c.highlands][climate-1])
    const duration = ceil(Number(c.baseBlocks)*factor,10)
    return {id:i,name:names[i],duration,blocks:ceil(duration*SCALE,rate),
      seedCost:c.seedCost*SEED,buyback:c.buyback*SEED,units:Number(c.units)}
  })
  return {plots:beds.map((bed,i)=>readPlot(bed,i,rate)),harvests,inventory:Object.fromEntries(items.map((id,i)=>[id,counts[i]])),
    crops,allowance,reserve,fertilizerPrice,race,rate,climate}
}

const fmt = wei => (wei/SEED).toString() + (wei%SEED ? '.'+(wei%SEED).toString().padStart(18,'0').replace(/0+$/,'') : '')
const choose = (ui,key,value,active,label) => ui.choose(label,key,String(value),String(value)===String(active))

function purchase(ctx,data,ui,id,name,price,amount=1) {
  const total = price*BigInt(amount)
  const insufficient = ctx.seed < total
  const approve = data.allowance < total
  const act = approve
    ? ui.action(`授权 ${fmt(total)} SEED`,'Seed','approve',[ctx.addresses.Homestead,total],
        {disabled:insufficient,detail:`允许 Homestead 使用 ${fmt(total)} SEED，购买 ${name} × ${amount} 还需单独确认。`})
    : ui.action(`购买${name} · ${fmt(total)} SEED`,'Homestead','buy',[id,amount],
        {disabled:insufficient,detail:`支付 ${fmt(total)} SEED，获得 ${name} × ${amount}。`})
  const hint = insufficient ? 'SEED 余额不足' : approve ? `授权后再购买${name} × ${amount}` : `本次购买 ${name} × ${amount}`
  return `<div class="fm-cta">${act}<small>${hint}</small></div>`
}

function picker(ui,key,choices,selected) {
  return `<div class="fm-picker">${choices.map(({id,name,image,count})=>
    `<div class="fm-tile${id===selected?' current':''}">${icons(image)}${choose(ui,key,id,selected,name)}
    ${count>0n?`<small>×${count}</small>`:''}</div>`).join('')}</div>`
}

function seeds(ctx,data,ui,plot) {
  const shopping = !plot
  const choices = data.crops.filter(c=>c.duration).map(c=>({...c,image:3000+c.id,count:data.inventory[3000+c.id]}))
  if (shopping) choices.push({id:7000,name:'肥料',image:7000,seedCost:data.fertilizerPrice,count:data.inventory[7000]})
  const key = shopping?'stock':'sow'
  const c = choices.find(c=>c.id===Number(ui.get(key,'0'))) || choices[0]
  const name = c.id===7000?'肥料':c.name+'种子'
  const amount = shopping && [3,9].includes(Number(ui.get('orderUnits','1'))) ? Number(ui.get('orderUnits','1')) : 1
  const details = c.id===7000 ? '每季每块田限用一份' : `约 ${c.blocks} 个区块成熟 · 收获 ${c.units} 份`
  const buy = shopping || !c.count
  const controls = shopping ? `<div class="fm-row"><span>购买数量</span><div class="fm-options">
    ${[1,3,9].map(n=>choose(ui,'orderUnits',n,amount,`× ${n}`)).join('')}</div></div>` : ''
  const action = buy ? purchase(ctx,data,ui,c.image,name,c.seedCost,amount)
    : ui.action(`播种${c.name} · 第 ${plot.index+1} 块田`,'Homestead','plant',[plot.index,c.id],
        {detail:`消耗 1 份${name}，种在第 ${plot.index+1} 块田。预计 ${c.blocks} 个区块后成熟。`})
  return `<div class="fm-card"><div class="fm-info">${icons(c.image)}
    <div><strong>${name} × ${c.count}</strong><small>${details}</small></div><b>单价 ${fmt(c.seedCost)} SEED</b>
    </div>${controls}${action}</div>
    <div class="fm-row"><strong>适宜本地种植 · ${choices.length-(shopping?1:0)} 种</strong><small>角标为库存</small></div>
    ${picker(ui,key,choices,c.id)}`
}

function field(ctx,data,ui) {
  const p = data.plots[Number(ui.get('plot','0'))] || data.plots[0]
  const tiles = data.plots.map(plot=>`<div title="第 ${plot.index+1} 块田 · ${plot.name}" class="${plot.mature?'ripe':plot.empty?'empty':'growing'}">
    ${choose(ui,'plot',plot.index,p.index,String(plot.index+1))}</div>`).join('')
  const ready = data.plots.filter(p=>p.mature).length
  let html = `<div class="fm-row"><strong>第 ${p.index+1} 块田 · ${p.name}</strong><small>${ready?'可采摘 '+ready+' 块':'累计采摘 '+data.harvests+' 次'}</small></div>
    <div class="fm-field">${tiles}</div>`
  if (p.empty) return html+seeds(ctx,data,ui,p)
  const c = data.crops[p.crop]
  const pct = Math.floor(p.progress*100)
  const status = p.mature ? '可以采摘了' : `还需 ${p.remaining} 个区块`
  html += `<div class="fm-card"><div class="fm-info">${icons(4000+c.id)}
    <div><strong>${status}</strong><small>${p.mature?`收获 ${c.units} 份${p.name}`:`预计成熟区块 #${p.matureAt}`}</small></div><b>${pct}%</b></div>
    <progress aria-label="生长进度" value="${p.progress}" max="1"></progress>`
  if (p.mature) return html + ui.action(`采摘${p.name} × ${c.units}`,'Homestead','harvest',[p.index],{
    detail:`收获第 ${p.index+1} 块田的${p.name}并存入背包。`}) + '</div>'
  const water = data.race===1?12:10, fertilizer = data.race===6?24:20
  const stock = data.inventory[7000]
  html += `<div class="fm-options">
    ${ui.action(p.watered?'已浇水':`浇水 +${water}%`,'Homestead','water',[p.index],{disabled:p.watered,detail:`为第 ${p.index+1} 块田浇水，不消耗 SEED。`})}
    ${ui.action(p.fertilized?'已施肥':`施肥 +${fertilizer}%`,'Homestead','fertilize',[p.index],{
       disabled:p.fertilized || !stock,detail:`为第 ${p.index+1} 块田施肥，消耗肥料 × 1。`})}</div>
    <small>每季可各用一次。肥料剩余 ${stock} 份，当前生长速度 ${data.rate/100}%。</small></div>`
  if (!p.fertilized && !stock) html+=purchase(ctx,data,ui,7000,'肥料',data.fertilizerPrice)
  return html
}

function bag(data,ui) {
  const stock = [...data.crops.map(c=>({id:3000+c.id,name:c.name+'种子',local:!!c.duration})),
    {id:7000,name:'肥料',local:true}].filter(c=>data.inventory[c.id])
  const inventory = stock.length?`<strong>种子与肥料</strong><div class="fm-stock">${stock.map(item=>
    `<div>${icons(item.id)}<span>${item.name} × ${data.inventory[item.id]}${item.local?'':'<small>当前气候不适宜播种</small>'}</span></div>`).join('')}</div>`:''
  const held = data.crops.filter(c=>data.inventory[4000+c.id]>0n)
    .map(c=>({...c,image:4000+c.id,count:data.inventory[4000+c.id]}))
  const c = held.find(c=>c.id===Number(ui.get('sellCrop','-1'))) || held[0]
  const reserve = `<div class="fm-row"><strong>作物回收池</strong><b>${fmt(data.reserve)} SEED</b></div>`
  if (!c) return reserve+`<div class="fm-card"><strong>还没有收获物</strong><small>采摘后可在这里回收作物，也可以留作投喂材料。</small></div>${inventory}`
  const capacity = data.reserve/c.buyback
  const limit = capacity<c.count?capacity:c.count
  const units = ui.get('sellUnits','1')==='max' && limit>0n ? limit : 1n
  const amount = fmt(c.buyback*units)
  const act = ui.action(limit?`回收 ${units} 份 · +${amount} SEED`:'回收池余额不足','Homestead','redeem',[c.id,units],
    {disabled:!limit,detail:`交出 ${units} 份${c.name}，获得 ${amount} SEED。回收后不能撤销。`})
  return `${reserve}<div class="fm-card"><div class="fm-info">${icons(c.image)}
    <div><strong>${c.name} × ${c.count}</strong><small>每份 ${fmt(c.buyback)} SEED · 当前可回收 ${limit} 份</small></div></div>
    ${limit>1n?`<div class="fm-options">${choose(ui,'sellUnits','1',units===1n?'1':'max','1 份')}${choose(ui,'sellUnits','max',units===1n?'1':'max',`最多 ${limit} 份`)}</div>`:''}
    ${act}${!limit?'<small>作物保留在背包里，仍可用于投喂或交易。</small>':''}</div>
    <strong>我的收获物</strong>${picker(ui,'sellCrop',held,c.id)}${inventory}`
}

export function renderFarm(ctx,data,ui) {
  if (!data?.plots?.length) return '<p>装配农场后即可开始种植。</p>'
  const tab = ui.get('farmView','field')
  const content = tab==='shop'?seeds(ctx,data,ui):tab==='bag'?bag(data,ui):field(ctx,data,ui)
  return `<section class="fm-panel"><div class="fm-options">
    ${[['field','我的田地'],['shop','种子商店'],['bag','背包与回收']].map(([k,v])=>choose(ui,'farmView',k,tab,v)).join('')}
    </div>${content}</section>`
}
