// Public qa-001 ABI, Marketplace.sol at 3b43a64. The connected wallet is always the buyer and recipient.
const PAGE = 6n
const MAX128 = (1n << 128n) - 1n
const ZERO = '0x0000000000000000000000000000000000000000'
const UNIT = 10n ** 18n
const states = ['未知','在售','售罄','已撤单','已过期','资产已动用','授权暂停']
const collections = {FarmItems:'背包', GenesisProperties:'房屋与农场', GenesisCharacters:'角色', Wildlife:'宠物'}
const groups = [
  [3000, '小麦 胡萝卜 土豆 番茄 玉米 南瓜 草莓 甘蔗 香蕉 菠萝 椰子 咖啡豆 蓝莓 蔓越莓 冰晶花 四叶草'.split(' ')],
  [5000, '鸡 奶牛 绵羊 猪 鸭 蜜蜂 孔雀 水牛 羊驼 牦牛 驯鹿'.split(' ')],
  [6000, '鸡蛋 牛奶 羊毛 松露 鸭蛋 蜂蜜 彩羽 水牛奶 羊驼毛 牦牛奶 鹿角'.split(' ')],
  [7000, ['肥料']]
]
const names = {FarmItems:{}, GenesisProperties:{1000:'小木屋',1001:'洋房',1002:'神秘树屋',2000:'翠绿平原',2001:'阳光海岸',2002:'霜雪高地'},
  GenesisCharacters:'Aster Elowen Kael Luna Orion Nyx Flint Marina Fenrir Flora Zero Yuki Void'.split(' ')}
for (const [start,labels] of groups) labels.forEach((name,i) => {
  names.FarmItems[start+i] = start === 3000 ? name+'种子' : name
  if (start === 3000) names.FarmItems[start+1000+i] = name
})
const species = '萌芽史莱姆 四叶兔 蜜糖熊 翡翠神鹿 大地幼龙 椰子蟹 芒果鹦鹉 泡泡龟 珊瑚凤凰 利维坦幼兽 雪团子 霜雪狐 极光猫头鹰 水晶狼 极寒幼龙'.split(' ')
const petSlug = 'sprout-slime clover-bunny honey-bear emerald-stag gaia-dragon coconut-crab mango-parrot bubble-turtle coral-phoenix leviathan-cub snow-puff frost-fox aurora-owl crystal-wolf glacial-dragon'.split(' ')
const is721 = key => key === 'Wildlife' || key === 'GenesisCharacters'
const same = (a,b) => a.toLowerCase() === b.toLowerCase()
const money = x => String(x/UNIT)+(x%UNIT?'.'+(x%UNIT).toString().padStart(18,'0').replace(/0+$/,''):'')
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const trim = x => x.slice(0,6)+'…'+x.slice(-4)
const integer = x => /^[0-9]{1,78}$/.test(x) && BigInt(x)<(1n<<256n) ? BigInt(x) : null
const amount = x => {
  if (!/^[0-9]{1,21}(?:\.[0-9]{1,18})?$/.test(x)) return 0n
  const [whole,frac=''] = String(x).split('.')
  const y = BigInt(whole)*UNIT+BigInt(frac.padEnd(18,'0'))
  return y<=MAX128 ? y : 0n
}
function describe(key,id,pet) {
  let name = names[key]?.[id] || collections[key] || '未知资产'
  let path = 'items/icons/backpack.png'
  if (key === 'FarmItems' && names[key][id]) path = 'nft/items/'+id+'.png'
  if (key === 'GenesisProperties') path = 'items/icons/'+(id<2000n?'cottage':'map')+'.png'
  if (key === 'GenesisCharacters' && names[key][id]) path = 'characters/'+name.toLowerCase()+'/front.png'
  if (key === 'Wildlife') {
    const index = Number(pet?.species)-1
    name = species[index] || '宠物'
    path = petSlug[index] ? 'nft/pets/'+petSlug[index]+'.png' : 'items/icons/dragon-egg.png'
  }
  return {name,path}
}
const icon = p => '<img loading="lazy" width="40" height="40" alt="" src="./art/'+p+'">'
const input = (key,value,title,dec=false) => '<label>'+title+'<input data-choice-key="'+key+'" inputmode="'+(dec?'decimal':'numeric')+'" type="text" maxlength="'+(dec?'40':'78')+'" autocomplete="off" value="'+escape(value)+'"></label>'
const pick = (key,val,title,choices) => '<label>'+title+'<select data-choice-key="'+key+'">'+choices.map(([v,l]) => '<option value="'+v+'"'+(String(v)===String(val)?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'

async function browse(ctx,ui) {
  const {account,addresses,contracts:{Marketplace:market,Seed,Wildlife}} = ctx
  const at={blockTag:ctx.block}
  const [total,allowance] = await Promise.all([market.orderCount(at),Seed.allowance(account,addresses.Marketplace,at)])
  const pages = (total+PAGE-1n)/PAGE || 1n
  const requested = integer(ui.get('mkPage','1')) || 1n
  const page = requested>pages ? pages : requested
  const end = total-(page-1n)*PAGE
  const first = end>PAGE ? end-PAGE+1n : 1n
  const [records,statuses] = total ? await market.page(first,end-first+1n,at) : [[],[]]
  const focus = integer(ui.get('mkOrder','0'))
  const rows = await Promise.all(records.map(async (o,index) => {
    const id = first+BigInt(index), mine=same(o.seller,account)
    const state=Number(statuses[index]), selected=focus===id
    const key=Object.keys(collections).find(k=>same(addresses[k],o.asset))
    const pet=key==='Wildlife' ? await Wildlife.pets(o.tokenId,at) : null
    const row={o,id,mine,state,selected,key,pet,...describe(key,o.tokenId,pet)}
    if (!selected || mine || state!==1 || !key) return row
    const field = 'mkUnits'+id
    const raw = is721(key)?'1':ui.get(field,'1')
    const units = integer(raw)
    Object.assign(row,{field,raw,units})
    if (units && units<=o.remaining) {
      try {
        const [quote,slots] = await Promise.all([market.quote(id,units,at), key==='Wildlife'?Wildlife.slotsUsed(account,at):0n])
        if (quote.paid!==o.unitPrice*units || quote.fee+quote.proceeds!==quote.paid) throw Error('报价不一致')
        Object.assign(row,{quote,slots})
      } catch { row.quoteError=true }
    }
    return row
  }))
  return {mode:'browse',total,pages,page,allowance,rows:rows.reverse()}
}

async function sell(ctx,ui) {
  const {account,contracts,addresses,block}=ctx
  const mode='sell'
  const k=ui.get('mkCollection','FarmItems')
  const key=Object.hasOwn(collections,k)?k:'FarmItems'
  const token=contracts[key],market=contracts.Marketplace,operator=addresses.Marketplace
  const unique=is721(key), field='mkToken'+key
  const at={blockTag:block}
  const [all,fee]=await Promise.all([token.isApprovedForAll(account,operator,at),market.FEE_BPS(at)])
  const d={mode,key,field,unique,all,fee}
  let id
  if (unique) {
    const initial=key==='GenesisCharacters' ? String(ctx.equipment?.character??0) : '1'
    d.raw=ui.get(field,initial)
    id=integer(d.raw)
    if (id===null || (key==='Wildlife' && !id)) return {...d,problem:'请填写有效的 NFT 编号。'}
    let owner
    try {owner=await token.ownerOf(id,at)} catch(e) {
      if (e.code==='CALL_EXCEPTION') return {...d,problem:'该编号尚未铸造或已被回收。'}
      throw e
    }
    if(!same(owner,account)) return {...d,problem:'这个编号不在当前钱包中。'}
    const approved=await token.getApproved(id,at)
    d.single=same(approved,operator)
    d.other=!d.single && !same(approved,ZERO)
    d.balance=1n
    if (key==='Wildlife') d.pet=await token.pets(id,at)
  } else {
    const ids=Object.keys(names[key]).map(BigInt)
    const bals=await token.balanceOfBatch(ids.map(()=>account),ids,at)
    d.assets=ids.map((id,i)=>({id,balance:bals[i]})).filter(p=>p.balance>0n)
    if (!d.assets.length) return {...d,problem:'当前钱包中没有可出售的'+(key==='FarmItems'?'背包物品':'房屋或农场')+'。'}
    const selected=integer(ui.get(field,'0'))
    const match=d.assets.find(x=>x.id===selected)
    if (selected && !match) return {...d,problem:'上次选择的资产已不在背包，请重新选择。'}
    const item=match||d.assets[0]
    id=item.id
    d.balance=item.balance
  }
  const prior=await market.latest(account,addresses[key],id,at)
  const priorState=prior ? Number(await market.status(prior,at)) : 0
  const suffix=key+id
  const quantity=unique?'1':ui.get('mkQty'+suffix,'1')
  const price=ui.get('mkPrice'+suffix,'')
  const duration=ui.get('mkDuration','1800')
  const blocks=['300','1800','43200'].includes(duration)?BigInt(duration):1800n
  return {...d,id,prior,priorState,suffix,quantity,price,units:integer(quantity),unitPrice:amount(price),blocks,
    expiry:BigInt(block)+blocks, approved:all||d.single,...describe(key,id,d.pet)}
}

export async function loadMarket(ctx,ui) {
  return ui.get('mkMode','browse')==='sell' ? sell(ctx,ui) : browse(ctx,ui)
}

function cancel(ui,id,remaining='') {
  return ui.action('撤销余单','Marketplace','cancel',[id],{className:'secondary',detail:'撤销订单 #'+id+' 未成交的部分'+(remaining?'（'+remaining+' 份）':'')+'。成交记录保留，授权需单独撤销。'})
}

function checkout(ctx,d,row,ui) {
  const {o,id,key,quote,units,state}=row
  if (row.mine) return state===1||state===6 ? cancel(ui,id,o.remaining) : ''
  if (!key || state!==1) return ''
  let s=is721(key)?'':input(row.field,row.raw,'购买数量')
  if (row.quoteError) return s+'<p>暂时无法取得报价，请刷新订单。</p>'
  if (!quote || !units) return s+'<p>请输入 1 到 '+o.remaining+' 的整数。</p>'
  const {paid,fee,proceeds}=quote
  s+='<p>实付 <b>'+money(paid)+' SEED</b>，其中手续费 '+money(fee)+'，卖家实收 '+money(proceeds)+'。</p>'
  if (row.slots>=3n) return s+'<p>宠物栏已满，需先腾出一个位置。</p>'
  if (ctx.seed<paid) return s+'<p>余额不足，还需 '+money(paid-ctx.seed)+' SEED。</p>'
  const recipient=ctx.account
  const detail='订单 #'+id+' · '+row.name+' #'+o.tokenId+' × '+units+'，最高支付 '+money(paid)+' SEED。收货地址 '+recipient+'。'
  if (d.allowance<paid) return s+ui.action('授权 '+money(paid)+' SEED','Seed','approve',[ctx.addresses.Marketplace,paid],{detail:'将市场额度设为本次应付金额。授权后需另行购买。'+detail})
  return s+ui.action('确认购买','Marketplace','buy',[id,units,paid,recipient],{detail})
}

function listing(ctx,d,r,ui) {
  const {o,id,mine,state,selected,name,path}=r
  const label=mine?'我的订单':'订单'
  const meta=label+' #'+id+' · '+states[state]
  const seller=mine?'我':trim(o.seller)
  return '<article class="mk-order'+(state===1?' mk-open':'')+'">'+
    '<div class="mk-line">'+icon(path)+'<div><strong>'+name+' <small>#'+o.tokenId+'</small></strong><span>'+meta+'</span></div>'+
    '<div class="mk-right"><b>'+money(o.unitPrice)+' SEED</b><span>余 '+o.remaining+' / '+o.quantity+'</span></div></div>'+
    '<div class="mk-line mk-tail"><small>截止区块 '+o.expiry+'</small>'+ui.choose(selected?'收起':mine?'管理':state===1?'购买':'详情','mkOrder',selected?'0':String(id),selected)+'</div>'+
    (selected ? '<div class="mk-detail"><small title="'+o.seller+'">卖家 '+seller+'</small>'+checkout(ctx,d,r,ui)+'</div>':'')+'</article>'
}

function showBrowse(ctx,d,ui) {
  let s='<div class="mk-line mk-head"><span>最近订单 · 共 '+d.total+' 笔</span><small>每份单价</small></div>'
  if(!d.rows.length) s+='<div class="mk-empty">'+icon('items/icons/market.png')+'<strong>集市还没有挂单</strong><p>收获后，试着挂出一份小麦。另一位已激活的玩家可以用 SEED 买走它。</p>'+ui.choose('去摆摊','mkMode','sell')+'</div>'
  else s+=d.rows.map(r=>listing(ctx,d,r,ui)).join('')
  if (d.pages>1n) s+='<div class="mk-line mk-pagination">'+(d.page>1n?ui.choose('较新','mkPage',String(d.page-1n)):'<span></span>')+'<span>'+d.page+' / '+d.pages+'</span>'+(d.page<d.pages?ui.choose('较早','mkPage',String(d.page+1n)):'<span></span>')+'</div>'
  if (d.allowance>0n) s+='<div class="mk-note">剩余市场额度 '+money(d.allowance)+' SEED '+ui.action('清零额度','Seed','approve',[ctx.addresses.Marketplace,0n],{className:'secondary',detail:'将市场的 SEED 支付额度设为 0。'})+'</div>'
  return s
}
function revoke(ctx,d,ui) {
  let s=''
  if (d.single) s+=ui.action('撤销单件授权',d.key,'approve',[ZERO,d.id],{className:'secondary',detail:'撤销 '+d.name+' #'+d.id+' 的单件授权。若存在全系列授权，挂单仍然有效。'})
  if (d.all) s+=ui.action('撤销系列授权',d.key,'setApprovalForAll',[ctx.addresses.Marketplace,false],{className:'secondary',detail:'撤销市场对整个「'+collections[d.key]+'」系列的操作权限。已有单件授权仍然有效。暂停授权不会永久撤单。'})
  return s?'<div class="mk-note"><p>管理市场授权 · '+collections[d.key]+'</p>'+s+'</div>':''
}

function showSell(ctx,d,ui) {
  const {key,id,balance,unique,units,unitPrice,name}=d
  let s=pick('mkCollection',key,'出售类别',Object.entries(collections))
  if (unique) s+=input(d.field,d.raw,'NFT 编号')
  else if (d.assets.length) {
    const stocks=d.assets.map(x=>[x.id,names[key][x.id]+'  × '+x.balance+'  ·  #'+x.id])
    if (d.problem) stocks.unshift(['0','选择物品'])
    s+=pick(d.field,id??0n,'钱包库存',stocks)
  }
  const management=()=>revoke(ctx,d,ui)
  if (d.problem) return s+'<p class="mk-note">'+d.problem+'</p>'+management()
  s+='<div class="mk-line mk-picked">'+icon(d.path)+'<strong>'+name+' #'+id+'</strong><span>持有 '+balance+'</span></div>'
  if (d.pet) s+='<p>第 '+d.pet.generation+' 代 · 生长加成 '+Number(d.pet.bonus)/100+'%</p>'
  if (d.priorState===1 || d.priorState===6) {
    return s+'<p>已有订单 #'+d.prior+'（'+states[d.priorState]+'）。请先撤销余单，再调整数量或价格。</p>'+cancel(ui,d.prior)+management()
  }
  s+='<div class="mk-grid">'+(unique?'':input('mkQty'+d.suffix,d.quantity,'出售数量'))+input('mkPrice'+d.suffix,d.price,'单价 · SEED',true)+'</div>'+
    pick('mkDuration',d.blocks,'有效期 · 区块',[['300','300 块'],['1800','1,800 块'],['43200','43,200 块']])
  if (!units || units>balance || units>MAX128) return s+'<p>出售数量必须是 1 到 '+(balance<MAX128?balance:MAX128)+' 的整数。</p>'+management()
  if (!unitPrice) return s+'<p>填入每份的 SEED 价格，点击输入框外查看预计收入。价格须大于 0，最多保留 18 位小数。</p>'+management()
  const gross=units*unitPrice, fee=gross*d.fee/10000n
  s+='<p>全部售出可得 <b>'+money(gross-fee)+' SEED</b>，已扣除 '+money(fee)+' 手续费。<br>截止区块 '+d.expiry+'。挂单期间转出或消耗同编号资产，余单将失效。</p>'
  if (key==='GenesisProperties' && Number(id)===ctx.equipment?.farm && balance===units) s+='<p>在用农场的最后一份在生产或遭遇期间无法交割。</p>'
  if (key==='GenesisCharacters' && Number(id)===ctx.equipment?.character) s+='<p>成交后，当前装配的角色将自动卸下。</p>'
  const detail=name+' #'+id+' × '+units+'，每份 '+money(unitPrice)+' SEED。截止区块 '+d.expiry+'。'
  if (d.approved) s+=ui.action('确认挂单','Marketplace','list',[ctx.addresses[key],id,units,unitPrice,d.expiry],{detail})
  else if (unique) {
    const warning=d.other?'此操作将替换这件 NFT 的原有单件授权。':'仅授权这件 NFT。'
    s+='<p>'+warning+'</p>'+ui.action('授权此 NFT',key,'approve',[ctx.addresses.Marketplace,id],{detail:warning+'授权市场操作 '+name+' #'+id+'，授权后再确认挂单。'})
  } else {
    const warning='市场将获得整个「'+collections[key]+'」系列的转移权限。重新授权可能恢复其他暂停的订单。'
    s+='<p class="mk-note">'+warning+'</p>'+ui.action('授权整个系列',key,'setApprovalForAll',[ctx.addresses.Marketplace,true],{detail:warning+'授权后再确认挂单。'})
  }
  return s+management()
}

export function renderMarket(ctx,data,ui) {
  const sell=data.mode==='sell'
  return '<section class="mk"><div class="mk-switch">'+ui.choose('逛集市','mkMode','browse',!sell)+ui.choose('摆摊出售','mkMode','sell',sell)+'</div>'+
    (sell?showSell(ctx,data,ui):showBrowse(ctx,data,ui))+'</section>'
}
