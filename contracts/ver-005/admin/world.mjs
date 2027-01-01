import {productionDefaults} from '../../../frontend/ver-005/game/production-rules.mjs'
import {categories, directory, renderRows} from './directory.mjs?v=usdc1'
// One descriptor drives the sandbox, the pinned chain reads and the signed operation.
// All UI values here are integral. Expansion prices use wei in the ABI.
export const automaticFeeding = 'Shared pen stock. One meal at hunger until collection or at critical health when idle. Earliest due first. Priority rotates when a tie exceeds stock.'
const regions = ['','平原','海岸','高地']
const seasons = ['春季','夏季','秋季','冬季']
const weather = ['晴天','降雨','雷雨','平原降雪','高地降雪','高地降雪 · 适性系数 8','照料不足']
const tags = ['无','热带','花卉','热带、花卉','耐寒','热带、耐寒','花卉、耐寒','热带、花卉、耐寒']
const wei = 10n ** 18n
const n = (x) => x.toLocaleString('en-US')
const pct = bps => bps / 100 + '%'
const nextDay = '天气参数从交易确认后的下一个游戏日生效。当天与历史天气保留原值。同一项再次提交会覆盖尚未生效的设置。'
const limits = (name,min,max,fmt=n) => ({name,min,max,fmt})
const points = (name,min=0,max=10000) => limits(name + ' · 基点',min,max,pct)
const roleOf = x => x.target === 'RoundPolicy' ? 'Genesis' : 'Homestead'
const canEdit = ({s,live},x) => !live || s.owners[roleOf(x)] === s.account
const same = (a,b) => a.length === b.length && a.every((v,i)=>v===b[i])
const validate = (ok,error) => { if (!ok) throw Error(error) }
const list = (count,f) => Array.from({length:count},(_,i)=>f(i))
const spec = (getter,group,title,impact,defaults,fields,params=[],extra={}) => ({
  id:[getter,...params].join('-'), getter, params, title, group, defaults, fields, impact,
  target:'FarmBalance', revision:'balanceRevision', method:'set'+getter[0].toUpperCase()+getter.slice(1),
  ...extra,
})
const weatherOptions = {revision:'weatherRevision'}
const areas = (pen) => (pen?[120,800,2000]:[250,500,1200,1800,2500,3400,4500,6000]).map((cost,i)=>{
  const id = pen ? 7005 : 7004
  const index = pen ? i : i+1
  return spec('expansion',pen?'牧栏解锁':'农田开拓',(pen?'牧栏 ':'地块 ')+(index+1),
    '所有玩家下一次解锁该等级时按新价格和耐久结算。已解锁的区域保留。',[cost,pen?1:[5,10,15,20,25,30,40,55][i]],
    [limits('解锁价格 · SEED',1,1000000), limits((pen?'锤子':'锄头')+'消耗 · 点',1,10000)],[pen,index],{tool:id})
})
const quests=[
  [0,'累计浇水',3,6], [4000,'小麦',5,20], [6000,'鸡蛋',3,30], [7001,'饲料',2,16],
  [7000,'肥料',2,36], [4001,'胡萝卜',2,12], [4002,'土豆',2,14], [6001,'牛奶',1,36], [4004,'玉米',1,8],
].map(([id,name,count,reward])=>spec('questTerms','委托模板',name+(id?' #'+id:''),
  '影响所有 NPC 的同类新委托，已接受的委托沿用接取时的条件。基础奖励与倍率确定上限，交付类还要按近七日估值和采购成本取较低值。接单时预留奖励。',[count,reward],
  [limits(id?'交付数量 · 份':'累计浇水天数',1,id?65535:7),limits('基础奖励 · SEED',1,65535)],[id],
  {target:'NpcBoard',revision:'questRevision'}))
// Keep all choices visible in the form, even when the contract derives the last weight.
const distributions=[[0,3,'潜力'],[3,5,'性别'],[5,9,'性格'],[9,12,'体型']]
const lanes=[0,1,3,5,6,7,9,10,12]
export function encodeTuning(v) {
  const odds=lanes.reduce((a,k,i)=>a|(BigInt(v[k])<<BigInt(112+16*i)),0n)
  const tuning=[0,10,24,40].reduce((a,k,i)=>a|(BigInt(v[13+i])<<BigInt(k)),0n)
  return [String(odds),String(tuning)]
}
export function decodeTuning(odds,tuning) {
  const v=[]
  lanes.forEach((k,i)=>v[k]=Number((BigInt(odds)>>BigInt(112+16*i))&65535n))
  for(const [a,b] of distributions)v[b-1]=10000-v.slice(a,b-1).reduce((s,x)=>s+x,0)
  return v.concat([0,10,24,40].map(k=>Number((BigInt(tuning)>>BigInt(k))&(k===24?65535n:1023n))))
}
const tv=n=>(n/1000).toFixed(3)
const tuningFields=['B','A','S','雄性','雌性','沉稳','勇敢','好奇','活泼','小型','中型','大型','金色闪光 Shimmer'].map(k=>points(k))
export const basePalette=()=>[[0,6000],[0xe11f41,1400],[0xf9930a,1100],[0x14c178,800],[0x1e8eff,700]]
export function packPalette(rows){
  validate(rows.length>0&&rows.length<=8&&rows[0][0]===0,'每个物种保留原色，最多 8 色')
  let sum=0,weights=0n,colors=0n
  const used=new Set()
  rows.forEach(([rgb,w],i)=>{
    validate(Number.isInteger(rgb)&&rgb>=0&&rgb<=0xffffff&&!used.has(rgb),'色值重复或无效，纯黑保留给原色')
    validate(Number.isInteger(w)&&w>=0&&w<=10000,'概率须在 0–100% 之间')
    used.add(rgb);sum+=w
    weights|=BigInt(w)<<BigInt(14*i)
    if(i)colors|=BigInt(rgb)<<BigInt(24*(i-1))
  })
  validate(sum===10000,'颜色概率合计 '+pct(sum)+'，应为 100%')
  return [String(weights),String(colors)]
}
export function unpackPalette(weights,colors){
  const rows=[]
  for(let i=0;i<8;i++){
    const rgb=i?Number((BigInt(colors)>>BigInt(24*(i-1)))&0xffffffn):0
    const w=Number(BigInt(weights)>>BigInt(14*i)&16383n)
    if(!i||rgb||w)rows.push([rgb,w])
  }
  packPalette(rows)
  return rows
}
const resources = [
  spec('petTuning','宠物与秘境','潜力、个体概率与跟随','Talent Value 为三位小数，越大越稀有。每项基础值乘以 1 + Talent Value，潜力不重复加成。侦察锁定本次分布。颜色和基础天赋在下方各物种行配置。',
    [7000,2500,500,5000,5000,2500,2500,2500,2500,3333,3334,3333,200,200,500,7500,1],
    [...tuningFields,limits('A 档起点',1,998,tv),limits('S 档起点',2,999,tv),points('生长加成叠加上限'),limits('跟随数量 · 只',0,5)],[],{target:'Habitat',revision:'petRevision'}),
  spec('speed','时间与水源','游戏速度','修改后游戏时钟从当前进度以新倍率运行。进行中的作物和动物也会受影响。现实时间的每日预算、激活等待和抽卡冷却保持原规则。',[1],
    [limits('时钟倍率 · 1 至 100',1,100,x=>x+'×')],[],{target:'RoundPolicy',revision:'speedRevision'}),
  spec('starterCounts','时间与激活','免费播种次数','按农场地形分配，每档 0 至 12 次。仅限直接播种，不发放 SEED 或可交易种子。调整不影响已分配的次数。',[6,4,3],
    ['平原','海岸','高地'].map(region=>limits(region+' · 次',0,12))),
  spec('equipLimit','宠物与秘境','宠物装配上限','持有和捕捉不限数量。已装配宠物的天赋仅作用于各自所属的农场。下调后按装配顺序保留前几只，超额宠物留在收藏中。',[3],
    [limits('每位玩家可装配 · 只',1,5)],[],{target:'Habitat',revision:'petRevision'}),
  spec('repairPrice','市场与奖励','秘境路线修复费','每座农场首次修复时支付一次。修复进度跟随该农场转让。平原和雪地分别修复石桥，海边修复小船。已修复的路线无需补差价，之后侦察不再收取修复费。',[100],
    [limits('每条路线 · 整 SEED',1,9999)],[],{target:'Habitat',revision:'petRevision'}),
  spec('scoutCooldown','市场与奖励','侦察结果冷却','每个钱包共享侦察冷却。每 300 刻为一个固定侦察周期，每周期最多一次。此处调整结果后的冷却时长，按发起侦察时的值锁定。下一次侦察须同时满足周期和冷却要求。',[300],
    [limits('冷却 · 游戏刻',1,65535)],[],{target:'Habitat',revision:'petRevision'}),
  spec('encounterRate','市场与奖励','野生动物遭遇率','作用于下一次侦察。天赋仍会提高基础概率，最终概率不超过 100%。',[2000],
    [points('基础概率')]),
  spec('FEE_BPS','市场与奖励','玩家交易手续费','默认 2%。每笔成交从卖款中扣除手续费并转入金库，向上取整，至少 1 SEED。卖家至少获得 1 SEED。调整只影响新订单。',[200],
    [points('手续费率',1,9999)],[],{target:'Marketplace',revision:'feeRevision',method:'setFee'}),
  spec('wishLimits','市场与任务','许愿池每月限额',
    '激活超过 30 个游戏日后可许愿。全服从创世区块起每 27,000 刻重置，三个捐赠档共用次数。每月默认每个钱包 1 次，全服共 13 件。全服填 0 表示仅受库存和个人限额约束。调整立即生效，保留本月用量及在途请求。退款归还原月份额度。每次发放一件金库库存，空池不收取 SEED。',[1,13],
    [limits('每个钱包 · 次',1,4294967295,v=>n(v)+' 次'),limits('全服发奖 · 件',0,4294967295,v=>v?n(v)+' 件':'不限')],[],{target:'RoundPolicy',revision:'wishRevision'}),
  spec('questScale','市场与奖励','委托奖励','新委托按新倍率计算，已接任务的奖励保持不变。实际支付仍受委托预算约束。',[10000],
    [points('奖励倍率',1,65535)],[],{target:'NpcBoard',revision:'questRevision'}),
  spec('wellRecovery','时间与水源','水井恢复','调整空井恢复至满井所需的游戏刻数。每次取水后按当时的恢复周期回水。水壶和水桶取水比例在对应道具内调整。',[10800],
    [limits('恢复时长 · 游戏刻',900,1944000)]),
  spec('troughRule','时间与水源','牧栏蓄水槽','容量与蒸发量适用于所有品种，现有牧栏按入栏时的规则结算。须确保各适生地区满栏单轮需水量不超过容量的 80%。',[1036800,8],
    [limits('每栏容量',900,2073600),limits('空栏每刻蒸发',8,65535)]),
  spec('feederPrice','时间与水源','自动喂食槽解锁','每位玩家按栏支付一次，该栏 3 个位置共用一个储粮上限。已解锁的栏不补扣费用。解锁不附送动物或食物，也不影响手动喂食。',[80],
    [limits('每栏解锁价 · SEED',1,65535)]),
  spec('disposalRule','时间与水源','动物死亡处理费','各品种基于当前购价计算，向下取整后限制在最低和最高费用之间。已死亡但尚未清理的动物也适用。',[500,2,10],
    [points('购价比例'),limits('最低费用 · SEED',1,65535),limits('最高费用 · SEED',1,65535)]),
  ...[7002,7003,7006].map((id,i)=>spec('actionWear','工具消耗',['水壶 · 浇一格','水桶 · 补一栏','镰刀 · 收获或清理一格'][i],
    '下一次操作按新消耗结算。已有磨损保留。水壶和水桶仍受减损天赋影响。',[1],[limits('每次消耗 · 点',1,10000)],[id],{tool:id})),
  ...areas(false),...areas(true),...quests,
  ...weather.map((name,mode)=>spec('productionRates','产量与死亡率',name,nextDay,
    productionDefaults[mode],
    [points(mode===6?'减产后保留比例':'产量倍率',0,mode===6?10000:30000),points('死亡概率',0,mode===6?0:10000)],
    [mode], weatherOptions)),
  ...[1,2,3].flatMap(climate=>seasons.map((season,i)=>{
    const thunder = i===1 && climate!==3, snow = climate===3 || (climate===1 && i===3)
    return spec('weights','季节天气 · '+regions[climate],season,nextDay+' 晴天概率为扣除其他天气后的余量，三项之和不能超过 100%。',
      [20,thunder?10:0,snow?climate===3?30:25:0],
      ['雨','雷雨','雪'].map((v,j)=>limits(v+' · %',0,[100,thunder?100:0,snow?100:0][j],x=>x+'%')),
      [climate,i],weatherOptions)
  })),
]
// Care uses elapsed game ticks. Keep the current real-time estimates out of transaction arguments.
export const initialAnimalCare = Object.freeze([9000,18000,540000,1296000,48])
export const longestCycle = b => Math.ceil((b.baseBlocks ?? b.blocks)*Math.max(b.plains,b.coast,b.highlands)/10)
export function elapsedText(ticks,speed=1) {
  const seconds = ticks * 2 / speed
  const hours=Math.floor(seconds/3600)
  const days=hours>72?Math.floor(hours/24):0
  const h=hours-days*24, m=Math.floor(seconds/60)%60, sec=Number((seconds%60).toFixed(3))
  return [days && n(days)+' 天',h && h+' 小时',m && m+' 分钟',sec && sec+' 秒'].filter(Boolean).join(' ')
}
const care = [
  ...list(16,i=>spec('cropCare','作物照料','浇水、缺水与标签','播种时锁定比例。首次可直接浇水，再次补水须等满间隔。间隔、减产和枯死按本茬生长周期计算，分别向上取整到游戏刻。标签用于匹配作物天赋。',[2500,5000,7500,0],
    [points('最短补水间隔',1),points('连续缺水减产',2),points('连续缺水枯死',3),limits('作物标签',0,7,x=>tags[x])],[i])),
  ...list(11,i=>spec('animalCare','动物照料','照料与自动喂食','各阶段均从领养或上次进食起算。首只动物入栏时锁定全栏规则，清空再入栏后才使用新值。同栏共享储粮，每只独立计时。先到进食时间的先吃。同一刻余粮不足时，首次从位置 1 开始，之后从上次最后吃到的下一位开始。从启动生产到收取产物，动物在饥饿时自动进食。空闲时到濒死门槛才进食。漏餐不追补。若生产中的动物已饥饿，先收取产物。空闲且已濒死的动物需手动喂食。收取不会重置进食时间。喂食槽不启动生产、不收取产物、不补水，天气风险仍在。',initialAnimalCare,
    [limits('饥饿减产 · 游戏刻',1,31535997),limits('停止生产 · 游戏刻',2,31535998),
     limits('濒死 · 游戏刻',3,31535999),limits('饿死 · 游戏刻',4,31536000),limits('每栏共享上限 · 餐',1,144)],[i])),
]
// Maximum age is separate from hunger, drought and harvest timers. Only
// seeds and adoption vouchers have a setting, keyed by the actual Farm ID.
export const lifespanTrait = 'Maximum Lifespan (ticks)'
export const deceasedAnimal = 'No production. Free withdrawal, sale or paid disposal.'
export const voucherRoute = 'Animal adoption voucher'
export const legacyAnimalRoute = 'Animal purchase or live return'
// Share numeric care keys with the individual ERC-721. The voucher describes
// current breed defaults. The individual uses the rules locked by its pen.
export function voucherTraits(care,water) {
  return [
    ['Hunger (ticks)',Number(care[0])], ['Production stop (ticks)',Number(care[1])],
    ['Critical (ticks)',Number(care[2])], ['Starvation (ticks)',Number(care[3])],
    ['Water per tick',Number(water)],
  ]
}
const lifespan = (seed) => list(seed ? 16 : 11, i => spec('maxLifespan',
  seed ? '种子' : '动物领养券', '极限寿命',
  seed ? '播种时锁定寿命。背包种子不计时，浇水不会重置寿命。已收获的作物不会枯萎。'
       : '兑换领养券铸造动物 NFT 时锁定寿命。出栏后照常计时。未兑换的券不计时。喂食和转让不会重置寿命。',
  [seed ? 864000 : 6048000], [limits('极限寿命 · 游戏刻',1,31536000)], [(seed ? 3000 : 5000)+i],
  {target:'RoundPolicy',revision:'lifespanRevision'}))
const lifespans = [...lifespan(true),...lifespan(false)]
export const worldRules = [...resources,...care,...lifespans]
const byId = new Map(worldRules.map(x=>[x.id,x]))
// Use the verified round's capabilities. Archived rounds retain their original
// bounds and decimal reward previews, even when opened from the new dashboard.
function forRound(s,x) {
  if (x?.getter==='maxLifespan') {
    const id=x.params[0], rule=id<5000 ? s.plan.crops[id-3000] : s.plan.breeds[id-5000]
    return {...x,fields:[{...x.fields[0],min:longestCycle(rule)+1}]}
  }
  if (!x || (s.totals?.supplyCap??s.totals?.fixedSupply) != null) return x
  if (x.id==='FEE_BPS') return {...x,fields:[points('手续费率',1)],impact:'调整只影响新订单。'}
  if (x.id==='disposalRule') return {...x,fields:x.fields.map(f=>({...f,min:0}))}
  if (x.getter==='questTerms') return {...x,impact:'旧版委托先加 0 至 0.99 SEED 的浮动额，再应用奖励倍率。'}
  return x
}
const minimumListing = bps => Math.ceil(10000 / (10000 - bps))
const reward = (base,bps) => Math.max(1, Math.floor(base * bps / 10000))
export const worldMethods = [...new Set(worldRules.filter(x=>x.target==='FarmBalance').map(x=>x.method))]
export const revisionFor = method => worldRules.find(x=>x.method===method)?.revision
export function worldDefaults(plan) {
  const world = Object.fromEntries(worldRules.map(x => [x.id,[...x.defaults]]))
  for (let i=0;i<16;i++) world['cropCare-'+i][3] = plan.cropTags[i]
  return {world, activeWeather:{}, speedRevision:'0', weatherRevision:'0', feeRevision:'0', questRevision:'0', wishRevision:'0', lifespanRevision:'0'}
}
export function cleanupFee(cost,rule=[500,2,10]) {
  return Math.min(rule[2],Math.max(rule[1],Math.floor(cost*rule[0]/10000)))
}
export function tiers(s,pen) {
  return resources.filter(x=>x.getter==='expansion' && x.params[0]===pen).map(x=>s.world[x.id])
}
export const scale = (ticks,bps) => Math.ceil(ticks*bps/10000)
export async function readWorld(s,c,at) {
  const f=c.FarmBalance, p=c.RoundPolicy
  // Older RC4 releases may lack quota or lifespan rules. Never show draft defaults as live values.
  const [speedRevision,weatherRevision,feeRevision,questRevision,wishRevision,lifespanRevision]=await Promise.all([
    p.speedRevision(at),f.weatherRevision(at),c.Marketplace.feeRevision(at),c.NpcBoard.questRevision(at),
    p.wishRevision ? p.wishRevision(at) : null,
    p.lifespanRevision ? p.lifespanRevision(at) : null,
  ])
  s.lifespanRevision=lifespanRevision===null ? null : String(lifespanRevision)
  if (lifespanRevision===null) for (const x of lifespans) delete s.world[x.id]
  s.wishRevision=wishRevision===null?null:String(wishRevision)
  if(wishRevision===null)delete s.world.wishLimits
  s.feeRevision=String(feeRevision)
  s.questRevision=String(questRevision)
  s.speedRevision=String(speedRevision)
  s.weatherRevision=String(weatherRevision)
  const read=async(x,day)=>{
    const args=day===undefined?x.params:[...x.params,day]
    if(x.id==='petTuning')return decodeTuning(...await Promise.all([c.Habitat.petOdds(at),c.Habitat.petTuning(at)]))
    const values=await c[x.target][x.getter](...args,at)
    const raw=x.fields.length===1?[values]:Array.from(values)
    if (x.getter==='expansion') {
      validate(raw[0]%wei===0n,'链上价格需要使用整数 SEED')
      raw[0]/=wei
    }
    const output=raw.map(Number)
    validate(output.length===x.fields.length && output.every(Number.isSafeInteger),'链上规则与当前管理台不匹配')
    return output
  }
  const jobs = []
  for(const x of worldRules) {
    if(x.getter==='speed') {s.world.speed=[s.speed];continue}
    if(x.id==='starterCounts'&&!f.starterCounts){delete s.world.starterCounts; continue}
    if(x.id==='wishLimits'&&wishRevision===null)continue
    if(x.getter==='maxLifespan'&&lifespanRevision===null)continue
    const weatherRule=x.revision==='weatherRevision'
    jobs.push(async()=>{
      const v=await read(x,weatherRule ? s.day+1 : undefined)
      s.world[x.id]=v
      if(x.getter==='cropCare') s.plan.cropTags[x.params[0]]=v[3]
      if(weatherRule) s.activeWeather[x.id]=weatherRevision===0n?v:await read(x,s.day)
    })
  }
  for(let start=0;start<jobs.length;start+=6) await Promise.all(jobs.slice(start,start+6).map(job=>job()))
}
function validateRule(s,x,values) {
  validate(values.length===x.fields.length,'缺少规则参数')
  values.forEach((v,i)=>{
    const f=x.fields[i]
    validate(Number.isSafeInteger(v) && v>=f.min && v<=f.max, f.name+'须为 '+f.min+' 至 '+f.max+' 的整数')
  })
  if(x.id==='petTuning'){
    for(const [start,end,title] of distributions){
      const total=values.slice(start,end).reduce((s,n)=>s+n,0)
      validate(total===10000,title+'合计为 '+pct(total)+'，应为 100%')
    }
    const [B,A,S]=values, a=values[13], h=values[14], mass=(i,j)=>(j-i)*(2001-i-j)/2
    validate(a<h,'S 档起点须高于 A 档')
    validate(S>0&&B*(1001-a)*mass(a,h)>A*(1000-a)*mass(0,a)&&A*(1001-h)*mass(h,1000)>S*(1000-h)*mass(a,h),'请调整档位概率或边界，保证高值更稀有且各档都有机会出现')
  }
  const [a,b,d] = values
  if(x.tool) validate(values.at(-1)<=s.durability[x.tool],'单次耐久消耗不能超过工具耐久上限')
  if(x.getter==='weights') validate(a+b+d<=100,'雨、雷雨与雪的概率之和不能超过 100%')
  if(x.getter==='disposalRule') validate(b<=d,'最低费用不能高于最高费用')
  if(x.getter==='cropCare') validate(a<b&&b<d,'补水间隔、减产和枯死的比例需依次升高')
  if(x.getter==='animalCare') {
    const longest=longestCycle(s.plan.breeds[x.params[0]])
    validate(a>longest,'开始饥饿须晚于各适生地最长基础周期（'+n(longest)+' 刻）')
    validate(a<b && b<d && d<values[3],'饥饿、停产、濒死和饿死的时间须严格递增')
  }
  if(x.getter==='troughRule') {
    s.plan.breeds.forEach((breed,i)=>{
      for(const key of ['plains','coast','highlands']) {
        const ticks=Math.ceil(breed.blocks*breed[key]/10)
        validate(ticks*3*s.plan.thirst[i]*5<=a*4,'动物 #'+(5000+i)+' 满栏需水超过 80%，请调整容量或先降低耗水')
      }
    })
  }
}
function careSummary(s,i,values) {
  const [hunger,,critical,,capacity] = values
  const amount=s.plan.breeds[i].amount
  const fullRounds=Math.floor(capacity/3), extra=capacity%3
  const shared='每栏存满需 '+n(capacity*amount)+' 份作物。'
  if(!fullRounds)return shared+'若 3 只同时进食，首轮仅够 '+capacity+' 只。'
  const lifespan=s.world['maxLifespan-'+(5000+i)]?.[0]
  const idleRounds=lifespan==null?null:Math.floor((lifespan-1)/critical)
  const limit=idleRounds!=null && idleRounds*3<capacity
    ? '按当前极限寿命 '+elapsedText(lifespan,s.speed)+' 计算，3 只同批入栏后一直空闲，最多进食 '+idleRounds+' 轮，共 '+idleRounds*3+' 餐。'
    : ''
  return shared+'按 '+s.speed+'× 计算，3 只同步进食可供 '+fullRounds+' 轮。'+
    (extra?'下一轮还够 '+extra+' 只。':'')+
    '仅按存粮估算，一直未收取时约 '+elapsedText(hunger*fullRounds,s.speed)+'，一直空闲时约 '+
    elapsedText(critical*fullRounds,s.speed)+'。'+limit
}
function display(s,x,i,v) {
  const formatted=x.fields[i].fmt(v)
  if (x.getter==='maxLifespan') return formatted+' 刻（'+(s.speed??1)+'× 下约 '+elapsedText(v,s.speed)+'）'
  return (x.getter==='animalCare' && i<4 || x.getter==='scoutCooldown') ? formatted+' 刻（约 '+elapsedText(v,s.speed)+'）' : formatted
}
function format(s,x,v) {
  if(x.getter==='maxLifespan')return '极限寿命 '+display(s,x,0,v[0])
  if(x.id==='petTuning')return 'B / A / S '+v.slice(0,3).map(pct).join(' / ')+' · A ≥ '+tv(v[13])+' · S ≥ '+tv(v[14])+' · 金色闪光 '+pct(v[12])+' · 加成上限 '+pct(v[15])+' · 跟随 '+Math.min(v[16],s.world.equipLimit[0])+' 只'
  const parts = x.fields.flatMap((f,i)=>{
    if (!f.max) return []
    const [name,unit]=f.name.split(' · ')
    if (x.getter==='animalCare' && i<4 || x.getter==='scoutCooldown') return [name+' '+display(s,x,i,v[i])]
    const suffix=unit==='整 SEED'?' SEED':['SEED','游戏刻','份','点','餐'].includes(unit)?' '+unit:''
    return [name+' '+f.fmt(v[i])+suffix]
  })
  if (x.getter==='animalCare') parts.push(careSummary(s,x.params[0],v))
  if (x.getter==='weights') parts.unshift('晴 '+(100-v[0]-v[1]-v[2])+'%')
  if ((s.totals?.supplyCap??s.totals?.fixedSupply) && x.id==='FEE_BPS') parts.push('最低单价 '+n(minimumListing(v[0]))+' SEED')
  if ((s.totals?.supplyCap??s.totals?.fixedSupply) && x.getter==='questTerms') parts.push('奖励上限 '+n(reward(v[1],s.world.questScale[0]))+' SEED')
  if (x.getter==='speed') parts.push('每游戏日约 '+Number((1800/v[0]).toFixed(1))+' 秒')
  return parts.join(' · ')
}
export function worldChange(s,id,values) {
  const x=forRound(s,byId.get(id))
  validate(x&&s.world[id],'本轮不支持此规则')
  validateRule(s,x,values)
  const before=s.world[id]
  const diff=x.fields.flatMap((f,i)=>values[i]===before[i]?[]:[[f.name,display(s,x,i,before[i]),display(s,x,i,values[i])]])
  validate(diff.length,'数值没有变化')
  if (x.getter==='animalCare' && [0,2,4].some(i=>before[i]!==values[i]))
    diff.push(['每栏满槽',careSummary(s,x.params[0],before),careSummary(s,x.params[0],values)])
  const encoded=id==="petTuning"?encodeTuning(values):values.map((v,i)=>x.getter==='expansion'&&i===0 ? String(BigInt(v)*wei) : v)
  if(x.getter==='weights') diff.push(['晴天概率',100-before.reduce((a,b)=>a+b)+'%',100-values.reduce((a,b)=>a+b)+'%'])
  if(x.getter==='speed') diff.push(['每游戏日 · 约秒数',Number((1800/before[0]).toFixed(1)),Number((1800/values[0]).toFixed(1))])
  if ((s.totals?.supplyCap??s.totals?.fixedSupply) && x.id==='FEE_BPS')
    diff.push(['最低单价 · SEED', minimumListing(before[0]), minimumListing(values[0])])
  if ((s.totals?.supplyCap??s.totals?.fixedSupply) && x.getter==='questTerms') {
    const scale=s.world.questScale[0]
    diff.push(['奖励上限 · SEED',reward(before[1],scale),reward(values[1],scale)])
  } else if(x.getter==='questTerms') {
    const range=([,base])=>[base,base+.99].map(n=>Number((n*s.world.questScale[0]/10000).toFixed(6))).join('–')
    diff.push(['含倍率奖励范围 · SEED',range(before),range(values)])
  }
  if ((s.totals?.supplyCap??s.totals?.fixedSupply) && x.id==='questScale') {
    for (const q of quests) {
      const base = s.world[q.id][1]
      const previous = reward(base,before[0]), updated = reward(base,values[0])
      if (previous!==updated) diff.push([q.title+' · SEED',previous,updated])
    }
  }
  if(x.getter==='disposalRule') {
    s.plan.breeds.forEach((b,i)=>{
      const old=cleanupFee(b.cost,before), next=cleanupFee(b.cost,values)
      if(old!==next) diff.push(['动物 #'+(5000+i)+' · SEED',old,next])
    })
  }
  const revision=s[x.revision]
  diff.push(['参数版本',revision,String(BigInt(revision)+1n)])
  return {target:x.target, method:x.method, args:[...x.params,...encoded,revision], diff}
}
export function applyWorld(s,op) {
  const x=worldRules.find(x=>x.method===op.method && x.params.every((p,i)=>p===op.args[i]))
  validate(x && (!op.target||op.target===x.target),'无效的规则调用')
  validate(String(op.args.at(-1))===s[x.revision],'参数版本已更新，请刷新后重试')
  const values=x.id==="petTuning"?decodeTuning(...op.args):op.args.slice(x.params.length,-1)
  if(x.getter==='expansion') {
    validate(BigInt(values[0])%wei===0n,'SEED 数量须为整数')
    values[0]=Number(BigInt(values[0])/wei)
  }
  worldChange(s,x.id,values)
  if (x.revision==='weatherRevision') s.activeWeather[x.id] ??= s.world[x.id]
  s.world[x.id]=values
  if(x.getter==='speed') s.speed=values[0]
  if(x.getter==='cropCare') s.plan.cropTags[x.params[0]]=values[3]
  s[x.revision]=String(BigInt(s[x.revision])+1n)
}

// Shared by the asset inspector and global settings. Reuse the dashboard's
// review dialog, permission checks and wallet flow for every write.
function section(scope,title,items,open=true,key='') {
  const {s,btn,esc,tag,table,tr}=scope
  if(!items.length) return ''
  const rows=items.map(x=>{
    if(scope.live?.contracts?.UnlockCatalog&&x.id==='repairPrice')
      return tr(['秘境路线','按区域独立管理',btn('unlockManager','解锁管理','mini')])
    const v=s.world[x.id], active=s.activeWeather[x.id]
    const queued=active&&!same(v,active)
    const notes=queued
      ? '今日 '+esc(format(s,x,active))+'<small>'+tag('次日生效','amber')+' '+esc(format(s,x,v))+'</small>'
      : esc(format(s,x,v))
    return tr([esc(x.title),notes,btn('worldEdit',canEdit(scope,x)?'调整':'查看','mini',x.id+(key?'|'+key:''))])
  }).join('')
  const body=table(['参数','当前设置','操作'],rows,'diff')
  const marker='world-'+items[0].id
  if (!key) open=globalThis.document?.getElementById?.(marker)?.open ?? open
  return '<section class="panel pad"><details id="'+marker+'"'+(open?' open':'')+'><summary>'+esc(title)+' · '+items.length+'</summary>'+body+'</details></section>'
}
export function entries(scope) {
  const {s}=scope
  return directory(scope,worldRules.filter(x=>s.world[x.id]!=null).map(x=>{
    const next=s.world[x.id], active=s.activeWeather[x.id]
    let text=format(s,x,next)
    if(active&&!same(active,next)) text='今日 '+format(s,x,active)+' → 次日 '+text
    if(x.getter==='animalCare') text=['饥饿','停产','濒死','饿死'].map((k,i)=>k+' '+elapsedText(next[i],s.speed)).join(' · ')+' · 每栏 '+next[4]+' 餐'
    return {x:forRound(s,x),text,allowed:canEdit(scope,x)}
  }))
}
export function worldPage(scope) {
  const {s,title,tag,btn,esc}=scope
  const rows=entries(scope)
  return title('游戏参数','按业务展开。修改前核对差异和生效时间，天气与产量调整次日生效。',
    tag(s.speed+'× · 每天约 '+Number((1800/s.speed).toFixed(1))+' 秒')+btn('unlockManager','解锁管理')+btn('search','查找参数','primary'))+
    '<div class="settings panel">'+categories.map(([name,icon,note],i)=>{
      const id='rules-'+i, open=globalThis.document?.getElementById?.(id)?.open
      const list=rows.filter(row=>row.group===i)
      return '<details id="'+id+'"'+(open?' open':'')+'><summary><span class="setting-icon">'+(scope.icon?.(icon,20)||'')+
        '</span><span><b>'+esc(name)+'</b><small>'+esc(note)+'</small></span><span class="count">'+list.length+' 项</span></summary>'+
        renderRows(scope,list)+'</details>'
    }).join('')+'</div><p class="hint scope-note">按品种调整生产与照料。单款定价、天赋、库存及发行可在 <a href="#nfts">资产管理 ↗</a> 中查看。</p>'
}
export function worldFor(scope,r) {
  if (!r || r.g!==1) return ''
  const i=Number(r.id)%1000
  let items=[]
  if(r.c===2) items=resources.filter(x=>x.getter==='weights'&&x.params[0]===Number(r.climate))
  if(r.c===3) items=[byId.get('petTuning'),byId.get('equipLimit'),byId.get('encounterRate'),byId.get('scoutCooldown'),byId.get('repairPrice')]
  if([4,5].includes(r.c)) items=[byId.get('cropCare-'+i),byId.get('productionRates-6')]
  if([6,7].includes(r.c)) items=[byId.get('animalCare-'+i),byId.get('feederPrice'),byId.get('troughRule'),byId.get('disposalRule')]
  if(r.c>=11 && r.c<=15) {
    items=resources.filter(x=>x.tool===Number(r.id))
    if(r.c<=12) items.push(byId.get('wellRecovery'))
    if(r.c===12) items.push(byId.get('troughRule'))
  }
  if ([4,6].includes(r.c) && scope.s.world['maxLifespan-'+r.id]) items.push(byId.get('maxLifespan-'+r.id))
  const quest=byId.get('questTerms-'+(r.c===11 ? 0 : r.id))
  if(quest && r.c>=4) items.push(quest)
  return section(scope,'关联规则',items.filter(Boolean),true,r.key)
}
function heading(s,x) {
  if(['cropCare','animalCare','maxLifespan'].includes(x.getter)){
    const id=x.getter==='maxLifespan'?x.params[0]:(x.getter==='cropCare'?3000:5000)+x.params[0]
    const r=s.rows.find(r=>r.collection==='Farm'&&Number(r.id)===id)
    return (r?.zh??'')+' #'+id+' · '+x.title
  }
  return x.group+' · '+x.title
}
export function worldEdit(scope,payload) {
  const {s,field,sel,label,show,editor,notice,formOp,esc,value}=scope
  const [id,key]=payload.split('|')
  const x=forRound(s,byId.get(id))
  validate(x&&s.world[id],'本轮不支持此参数')
  const before=s.world[id]
  const allowed=canEdit(scope,x)
  const name=heading(s,x)
  const impact=(x.getter==='cropCare'||x.getter==='animalCare'||x.getter==='maxLifespan'?'当前品种。':x.getter==='weights'?x.group+'。':'全服生效。')+x.impact
  const queued=s.activeWeather[x.id]&&!same(s.activeWeather[x.id],before)
  const previewRule = x.getter==='animalCare'||id==='petTuning'||x.getter==='maxLifespan'
  const content=notice(esc(impact),!care.includes(x))+
    (queued ? notice('今日 '+esc(format(s,x,s.activeWeather[x.id]))+'。下方为已排定的次日设置。') : '')+
    '<p class="hint">'+roleOf(x)+' 管理员 · 版本 '+s[x.revision]+(id==='petTuning'?' · 概率直接填百分数，可保留两位小数':x.fields.some(f=>f.name.includes('基点'))?' · 100 基点等于 1%':'')+'</p>'+
    (x.getter==='animalCare'?'<p class="hint">各适生地最长基础周期为 '+n(longestCycle(s.plan.breeds[x.params[0]]))+' 刻，须在此之后才开始饥饿。</p>':'')+
    (x.getter==='maxLifespan'?'<p class="hint">最长适生区基础周期为 '+n(x.fields[0].min-1)+' 刻，极限寿命必须更长。调整只影响之后的播种或入栏。</p>':'')+
    '<div class="grid two" id="rule-fields">'+x.fields.map((f,i)=>{
      const k='rule'+i,extra=allowed && f.max?'inputmode="numeric"':'disabled'
      if(x.getter==='cropCare'&&i===3)
        return label(f.name,sel(k,tags.map((tag,j)=>[j,tag]),before[i],extra))
      const range=f.max ? ' <small>'+n(f.min)+'–'+n(x.tool&&i===x.fields.length-1?s.durability[x.tool]:f.max)+'</small>' : ' · 固定'
      if(id==='petTuning'){
        const title=({0:'潜力概率',3:'性别',5:'性格',9:'体型',12:'独立变异',13:'Talent Value · 分档边界',15:'队伍规则'})[i]
        return (title?'<b style="grid-column:1/-1;margin-top:10px">'+title+'</b>':'')+
          field(k,esc(f.name.replace(' · 基点',' · %'))+(i===16?range:''),i===13||i===14?tv(before[i]):i===16?before[i]:before[i]/100,extra.replace('numeric','decimal'))
      }
      return field(k,esc(f.name)+range,before[i],extra)
    }).join('')+'</div>'+
    (previewRule?'<p class="hint" id="care-preview" aria-live="polite">'+esc(format(s,x,before))+'</p>':'')
  if(!allowed) return show(name,content)
  const numbers=()=>x.fields.map((f,i)=>{
    const v=value('rule'+i)
    if(id==='petTuning'&&(i===13||i===14)){
      validate(/^0?\.\d{1,3}$/.test(v),'请填写 0.001 至 0.999 之间的小数')
      return Math.round(Number(v)*1000)
    }
    if(id==='petTuning'&&i!==16){
      validate(/^\d+(?:\.\d{1,2})?$/.test(v),f.name.split(' · ')[0]+'请填写百分比，最多两位小数')
      return Math.round(Number(v)*100)
    }
    validate(/^\d+$/.test(v),f.name+'需填写非负整数')
    return Number(v)
  })
  const result=editor(name,content,()=>{
    const op=worldChange(s,id,numbers())
    return formOp(op.target,op.method,op.args,name,op.diff,{key,impact})
  })
  if(previewRule) globalThis.document?.getElementById?.('rule-fields')?.addEventListener('input',()=>{
    const preview=document.getElementById('care-preview')
    try {
      const v=numbers()
      validateRule(s,x,v)
      preview.textContent=format(s,x,v)
    } catch(error) { preview.textContent=error.message }
  })
  return result
}
