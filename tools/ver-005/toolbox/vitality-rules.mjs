// Personal vitality uses 42 on-chain rule slots. Displayed rates and
// action costs use percentages / points, while drafts keep the integer ABI.
export const defaultVitality = Object.freeze([
  100,100,90,12,10000,12500,15000,90,30,10,30,500,2000,12500,15000,
  150,60,140,100,100,1200,6000,
  6,0,8,0,6,2,12,5,7,3,16,8,68,12,34,15,100,20,
  50,20,
])
// The brewery has its own revision. These four values never change meal or vitality slots.
export const defaultBeer = Object.freeze([3,12,12,1800])
export const beerLabels = ['每杯小麦 · 份','恢复饱腹 · 点','恢复体力 · 点','饮用间隔 · 秒']
export function checkedBeer(values){
  if(!Array.isArray(values)||values.length!==4)throw Error('请核对啤酒配方与饮用设置。')
  const rules=Array.from(values,(v,i)=>{
    const lo=i===0?1:0,hi=[100,1000,1000,86400][i]
    if(!['number','bigint','string'].includes(typeof v)||!/^\d+$/.test(String(v))||Number(v)<lo||Number(v)>hi)
      throw Error(beerLabels[i]+' 须填 '+lo+'–'+hi+' 的整数。')
    return Number(v)
  })
  if(!rules[1]&&!rules[2])throw Error('小麦啤酒至少要恢复一项数值。')
  return rules
}
export function beerSummary([wheat,satiety,stamina,cooldown]){
  const wait=cooldown?(cooldown%60?cooldown+' 秒':cooldown/60+' 分钟'):'不限'
  return '每杯用 '+wheat+' 份小麦，饮用后饱腹 +'+satiety+'、体力 +'+stamina+'。同一钱包饮用间隔'+(cooldown?'为 ':'')+wait+'。'
}
export const foodIds = [4001,4004,4006,6001]
export const mealItems = ['胡萝卜','玉米','草莓','牛奶','小麦面包','煎蛋','牛奶面包','莓果派','盛宴']
// Derive labels from the actual draft or live effects, including custom blends.
export function dishRole(buffs){
  const tasks=buffs.flatMap((n,i)=>n?[['浇水与补槽','取水与灌溉','播种与首浇','野外驯服'][i]]:[])
  return tasks.length===4?'跨农场连续劳动':tasks.join('、')
}
export function dishEffect(buffs,seconds){
  const labels=['水壶与水桶磨损 −','井水消耗 −','首浇进度 +','驯服概率相对 +']
  const effects=buffs.flatMap((bps,i)=>bps?[labels[i]+bps/100+(i===2?' 个百分点':'%')]:[])
  const time=seconds%60?seconds+' 秒':seconds%3600?seconds/60+' 分钟':seconds/3600+' 小时'
  return effects.join('、')+' · '+time
}
export const groups = [
  [0,4,'体力与饱腹 · Vitality','首次装配角色、劳动、进食或睡眠即开始计时。清醒时按现实秒数消耗体力，离线照计。秒数越少，体力变化越快。饱腹自然消耗填 0 可关闭，劳动仍可扣至 0。',[40,41]],
  [4,7,'睡眠 · Sleep','房屋倍率 10–500%，只影响睡眠恢复。满体力也能入睡，回满后继续睡眠。起床、劳动、进食或撤下睡眠所用的房屋会结束睡眠。睡眠期间仍会消耗饱腹。'],
  [7,15,'人物状态 · Conditions','精力充沛时工具减损。疲劳时额外消耗体力，精疲力尽时暂停开垦和开栏。饥饿和空腹会加快清醒消耗，倍率为 100–500%，不影响睡眠。'],
  [15,22,'劳动消耗 · Work','每次扣除 0–100 点体力。饱腹消耗按基础体力的 0–200% 计算，不计疲劳加耗。'],
  [22,30,'直接进食 · Food','每份恢复 0–1,000 点。两项都填 0 可关闭该食物的直接进食。'],
  [30,40,'酒馆餐点 · Meals','每份恢复 0–1,000 点。餐点原有的限时加成在酒馆菜单中调整。'],
]
const labels = [
  '体力上限','饱腹上限','清醒消耗体力 · 秒/点','睡眠恢复体力 · 秒/点',
  '小木屋 · %','洋房 · %','树屋 · %','精力充沛 ≥','疲劳 <','精疲力尽 <','饥饿 <',
  '工具减损 · %','疲劳加耗 · %','饥饿时清醒消耗 · %','空腹时清醒消耗 · %',
  '播种 · 点','浇水每格 · 点','收割或清理 · 点','手动喂养 · 点','补充水槽 · 点','开地或开栏 · 点','劳动饱腹消耗 · %',
  ...mealItems.flatMap(name=>[name+' · 饱腹',name+' · 体力']),
  '饱腹自然消耗 · 点/小时','饱腹自然消耗下限 · 点',
]
const limits=[
  [10,1000],[10,1000],[1,86400],[1,86400],...[4,5,6].map(()=>[1000,50000]),
  ...[7,8,9,10].map(()=>[1,1000]),[0,5000],[0,10000],[10000,50000],[10000,50000],
  ...Array.from({length:6},()=>[0,10000]),[0,20000],
  ...Array.from({length:18},()=>[0,1000]),[0,10000],[0,1000],
]
const places=i=>i>=4&&i<=6||i>=11&&i<=21||i===40?2:0
const scale=i=>places(i)?100:1
export const ruleName=i=>labels[i]
export const displayRule=(v,i)=>String(v/scale(i))
export function checkedVitality(values){
  if(!Array.isArray(values)||values.length!==labels.length)throw Error('人物状态需要完整的 42 项设置。')
  const result=Array.from(values,(v,i)=>{
    const [lo,hi]=limits[i]
    if(!['bigint','number'].includes(typeof v)||!Number.isSafeInteger(Number(v))||v<lo||v>hi)
      throw Error(labels[i]+' 应在 '+lo/scale(i)+'–'+hi/scale(i)+' 之间。')
    return Number(v)
  })
  const [cap,sat]=result,[energized,tired,exhausted,hungry]=result.slice(7)
  if(!(exhausted<=tired&&tired<energized&&energized<=cap))throw Error('体力阈值须满足 0 < 精疲力尽 ≤ 疲劳 < 精力充沛 ≤ 体力上限。')
  if(hungry>sat)throw Error('饥饿阈值不得超过饱腹上限。')
  if(result[41]>sat)throw Error('自然消耗下限不得超过饱腹上限。')
  if(result[14]<result[13])throw Error('空腹时的清醒消耗倍率不得低于饥饿时。')
  return result
}
export function parseVitality(read){
  return checkedVitality(labels.map((label,i)=>{
    const s=String(read(i)).trim()
    if(!(places(i)?/^\d+(?:\.\d{1,2})?$/:/^\d+$/).test(s))throw Error(label+(places(i)?' 最多保留两位小数。':' 请填整数。'))
    const [whole,dec='']=s.split('.')
    return Number(whole)*scale(i)+Number(dec.padEnd(2,'0'))
  }))
}
export function formGroups(row,wrap){
  return groups.map(([lo,hi,title,hint,extra=[]])=>wrap(title,hint,Array.from({length:hi-lo},(_,k)=>lo+k).concat(extra).map(i=>{
    const [min,max]=limits[i]
    return row(i,labels[i],'inputmode="'+(places(i)?'decimal':'numeric')+'" autocomplete="off" maxlength="9" placeholder="'+min/scale(i)+'–'+max/scale(i)+'"')
  }).join(''))).join('')
}
export function fullMinutes(values,house){
  return Math.ceil(values[0]*values[3]*10000/values[4+house]/60)
}
export function satietyPreview(v,en=false){
  if(!v[40]||v[41]===v[1])return en?'No passive satiety loss':'饱腹度不会随时间下降'
  const rate=displayRule(v[40],40)
  return en?'Satiety −'+rate+'/hour, including sleep and offline time · Stops at '+v[41]:
    '饱腹每现实小时下降 '+rate+' 点，降至 '+v[41]+' 点停止'
}
export function staminaPreview(v,en=false){
  return en?'Awake and fed · −1 stamina every '+v[2]+' real seconds':
    '清醒且饱腹充足时，现实中每 '+v[2]+' 秒消耗 1 点体力'
}
// Project a full wallet without work, from a fresh clock with no satiety carry.
// The second that crosses either threshold uses the opening rate.
export function awakeAfter(v,seconds){
  const above=limit=>!v[40]||v[41]*100>=limit?seconds:
    Math.min(seconds,Math.ceil(((v[1]*100-limit)+1)*3600/v[40]))
  const fed=above(v[10]*100),nonempty=above(1)
  const weighted=fed*10000+(nonempty-fed)*v[13]+(seconds-nonempty)*v[14]
  return Math.max(0,100*v[0]-Math.ceil(weighted/(100*v[2])))/100
}
export function vitalitySummary(v){
  const after=hours=>Math.max(100*v[41],100*v[1]-hours*v[40])/100
  return '每钱包体力 '+v[0]+'，饱腹 '+v[1]+'。'+satietyPreview(v)+'。'+
    (after(24)<v[1]?'从满饱腹离线 8 小时后剩 '+after(8)+' 点，24 小时后剩 '+after(24)+' 点。':'')+
    staminaPreview(v)+'。从满体力、满饱腹开始，清醒 30 分钟且未劳动时，体力剩 '+awakeAfter(v,1800)+' 点。'+
    '小木屋、洋房、树屋从零回满约需 '+[0,1,2].map(i=>fullMinutes(v,i)).join(' / ')+' 分钟。回满后继续睡眠。'
}
export function nutrition(values,index){
  const [s,e]=values.slice(22+index*2,24+index*2)
  return s||e?'饱腹 +'+s+' · 体力 +'+e:index<4?'不可直接进食':'无即时恢复'
}

