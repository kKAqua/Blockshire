// Same display labels and phase clock as the player Collection.
import { scoutTraits, scoutHours, cropName } from '../../../frontend/ver-004/game/scout-rules.mjs'

export const spawnTuple = '(uint32,uint8,uint16,uint16,uint8,uint8,uint8,uint16,uint8,bool)'
export const spawnLabels = {
  harvests:'本农场累计成功收获', kinds:'当前存活作物种类', phases:'常规时段', clearPhases:'雨后转晴额外时段',
  seasons:'季节', weather:'天气', matureCrop:'在田成熟作物', weight:'相对权重', maxFeeds:'每次来访投喂上限', enabled:'开放侦察',
}
const keys = Object.keys(spawnLabels)
const ranges = {
  harvests:[0,1000000], kinds:[0,9], phases:[0,4095], clearPhases:[0,4095],
  seasons:[1,15], weather:[1,15], weight:[1,10000], maxFeeds:[1,5],
}
const index = i => {
  if (!Number.isInteger(i) || i<1 || i>15) throw Error('未知宠物品种')
  return Math.floor((i-1)/5)
}

// Species, not token ID, identifies the rule across generations. Only the sandbox uses these defaults.
export function initialSpawnRule(i) {
  const region=index(i), tier=(i-1)%5
  return {
    harvests:[10,8,6][region]*[1,5,15,35,70][tier], kinds:tier+1, phases:[4095,4095,63,15,3][tier],
    clearPhases:tier===4?12:0, seasons:15, weather:15, matureCrop:tier===4?[15,10,14][region]:255,
    weight:[54,25,12,6,3][tier], maxFeeds:3, enabled:true,
  }
}

export function validateSpawnRule(x) {
  for (const [k,[lo,hi]] of Object.entries(ranges))
    if(!Number.isSafeInteger(x[k]) || x[k]<lo || x[k]>hi)
      throw Error(spawnLabels[k]+(['seasons','weather'].includes(k)?'至少选择一项':'必须是 '+lo+' 至 '+hi+' 的整数'))
  if (!(x.phases || x.clearPhases)) throw Error('常规时段和雨后转晴时段至少选择一个时段')
  if (x.matureCrop!==255 && (!Number.isInteger(x.matureCrop)||x.matureCrop<0||x.matureCrop>15))
    throw Error('请选择有效的在田成熟作物')
  if (typeof x.enabled!=='boolean') throw Error('请选择是否开放侦察')
}

export function decodeSpawnRule(tuple) {
  const value = Object.fromEntries(keys.map((k,i)=>[k,k==='enabled'?tuple[i]:Number(tuple[i])]))
  validateSpawnRule(value)
  return value
}

export function spawnChange(s,i,next) {
  index(i)
  validateSpawnRule(next)
  const fields=keys.filter(k=>next[k]!==s.spawnRules[i][k])
  if(!fields.length) throw Error('数值没有变化')
  const rule=Object.fromEntries(keys.map(k=>[k,next[k]]))
  return {method:'setSpawnRule',args:[i,rule,s.petRevision],fields}
}

// Warn about combinations that cannot occur with the configured climate and planting rules.
// A change in another policy can make them viable later, so the warning does not override the contract.
export function spawnWarnings(s,i,x) {
  const region=index(i), area=['plains','coast','highlands'][region], warnings=[]
  if (!x.enabled) return ['该物种已关闭，不参与新侦察。']
  if (!s.world.encounterRate[0]) warnings.push('全局基础遭遇率为零。')
  const local=s.plan.crops.filter(c=>c[area]>0)
  if (local.length<x.kinds) warnings.push('本地可种植的作物种类不足。')
  if (x.matureCrop!==255 && !s.plan.crops[x.matureCrop][area]) warnings.push('本地无法种植指定成熟作物。')
  let reachable=false, clear=false
  const rain=[]
  for(let j=0;j<4;++j) {
    const [r,t,snow]=s.world['weights-'+(region+1)+'-'+j]
    rain.push(r+t>0)
    if (!(x.seasons & (1<<j))) continue
    const fair=100-r-t-snow
    if ([fair,r,t,snow].some((p,b)=>p>0 && (x.weather & (1<<b)))) reachable=true
    if (fair>0 && (x.weather & 1)) clear=true
  }
  if (x.phases && !reachable) warnings.push('本地所选季节与天气没有可触发的组合。')
  if (x.clearPhases && (!clear || !rain.some((v,j)=>v && (x.seasons & ((1<<j)|(1<<((j+1)%4)))))))
    warnings.push('雨后时段需要前一日有雨或雷雨，且当日允许晴天。')
  if (x.clearPhases && !(x.clearPhases & ~x.phases)) warnings.push('所选雨后时段已被常规时段覆盖。')
  return warnings
}

const selected = (bits,names) => bits===15?'不限':names.filter((_,i)=>bits & (1<<i)).join('、')
export const hoursText = mask => !mask?'无':mask===4095?'全天':scoutHours(mask)
export function spawnText(x,crop) {
  return {
    enabled:x.enabled?'开放':'关闭', harvests:x.harvests+' 次', kinds:x.kinds+' 种',
    phases:hoursText(x.phases), clearPhases:hoursText(x.clearPhases),
    seasons:selected(x.seasons,['春','夏','秋','冬']), weather:selected(x.weather,['晴','雨','雷雨','雪']),
    matureCrop:x.matureCrop===255?'不限':crop(x.matureCrop), weight:String(x.weight), maxFeeds:x.maxFeeds+' 次',
  }
}
export function spawnFacts(x,crop) {
  const v=spawnText(x,crop)
  return [
    ['侦察 · '+v.enabled,'收获 ≥ '+v.harvests+' · 活作物 ≥ '+v.kinds],
    ['游戏时间',v.phases+(x.clearPhases?' · 雨后转晴另开 '+v.clearPhases:'')],
    ['季节与天气','季节 '+v.seasons+' · 天气 '+v.weather],
    ['在田成熟作物',v.matureCrop],
    ['相对权重 / 投喂上限',v.weight+' / '+v.maxFeeds],
  ]
}

export function petTraits(s,i) {
  const t=s.petRules[i]
  return {
    ...scoutTraits(s.spawnRules[i]),
    'Visit (ticks)':t.window, 'Taming chance (bps)':t.chance,
    'Taming meal':cropName(t.crop)+' × '+t.units+(t.extraUnits?' + '+cropName(t.extra)+' × '+t.extraUnits:''),
  }
}
