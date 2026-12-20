// Independent, browser-only candidate. Never mix these examples into a wallet read or transaction.
const KEY='blockshire:toolbox:pet-rules:v1'
const TRIAL='blockshire:toolbox:pet-trial:v1:'
const clamp=(n,max,fallback=0)=>Number.isInteger(n)&&n>=0&&n<=max?n:fallback
export const harvests=[[10,50,150,350,700],[8,40,120,280,560],[6,30,90,210,420]]
export const weights=[54,25,12,6,3]
export const ingredients=[0,1,6,15,15,7,8,9,10,10,2,12,13,14,14]
export const secondary=[14,15,10]
export const localCrop=[15,10,14]
const names=['Wheat','Carrot','Potato','Tomato','Corn','Pumpkin','Strawberry','Sugarcane','Banana','Pineapple','Coconut','Coffee','Blueberry','Cranberry','Frost Flower','Clover']
const cn=['小麦','胡萝卜','土豆','番茄','玉米','南瓜','草莓','甘蔗','香蕉','菠萝','椰子','咖啡豆','蓝莓','蔓越莓','冰晶花','四叶草']
export const cropName=(i,bs,zh=false)=>bs?.get?.('Farm/1/'+(4000+i))?.[zh?'nameZh':'name']||(zh?cn:names)[i]
function regionOf(id){
  if(!Number.isInteger(id)||id<1||id>15)throw RangeError('Unknown species')
  return Math.floor((id-1)/5)
}
export function presetFor(id){
  const r=regionOf(id),t=(id-1)%5
  return {enabled:true,harvests:harvests[r][t],kinds:t+1,phases:[4095,4095,63,15,3][t],
    clearPhases:t===4?12:0,seasons:15,weather:15,matureCrop:t===4?localCrop[r]:255,weight:weights[t],
    maxFeeds:3,window:[900,600,450,450,450][t],chance:[8000,5000,3000,2000,1000][t],
    crop:ingredients[id-1],units:[5,10,15,20,25][t],extra:t===4?secondary[r]:0,extraUnits:t===4?5:0}
}
const limits={harvests:[0,1000000],kinds:[0,9],phases:[0,4095],clearPhases:[0,4095],
  seasons:[1,15],weather:[1,15],weight:[1,10000],maxFeeds:[1,5],window:[1,65535],
  chance:[0,10000],crop:[0,15],units:[1,255],extra:[0,15],extraUnits:[0,255]}
export function validateRule(rule){
  if(typeof rule?.enabled!=='boolean')throw Error('请选择是否开放遭遇')
  if(rule.matureCrop!==255&&clamp(rule.matureCrop,15,-1)<0)throw Error('请选择成熟作物')
  const result={enabled:rule.enabled,matureCrop:rule.matureCrop}
  for(const [field,[min,max]] of Object.entries(limits)){
    const value=rule[field]
    if(clamp(value,max,-1)<min)throw Error(({seasons:'季节',weather:'天气',window:'停留刻数',maxFeeds:'投喂上限',weight:'权重',harvests:'收获次数',kinds:'存活作物种数',units:'主料数量',extraUnits:'副料数量',chance:'驯服概率'})[field]+' 应在 '+min+'–'+max+' 范围内')
    result[field]=value
  }
  if(!rule.phases&&!rule.clearPhases)throw Error('至少选择一个开放时段')
  if(rule.extraUnits&&rule.crop===rule.extra)throw Error('主料和副料不能相同')
  if(!result.extraUnits)result.extra=0
  return result
}
function read(key){
  try{return JSON.parse(globalThis.localStorage?.getItem(key)||'null')}catch{return null}
}
export function draft(){
  const raw=read(KEY)
  const record={version:0,rate:2000,cooldown:300,rules:{}}
  if(!raw)return record
  record.version=clamp(raw.version,Number.MAX_SAFE_INTEGER)
  record.rate=clamp(raw.rate,10000,2000)
  record.cooldown=clamp(raw.cooldown,65535,300)||300
  for(let i=1;i<=15;i++){
    try{if(raw.rules?.[i])record.rules[i]=validateRule(raw.rules[i])}catch{/* Ignore malformed local data. */}
  }
  return record
}
export function rulesFor(id,record=draft()){
  regionOf(id)
  return {...(record.rules[id]||presetFor(id))}
}
const updates=KEY+':updated'
const signal=key=>globalThis.dispatchEvent?.(new CustomEvent(updates,{detail:key}))
export function subscribeRules(callback){
  const changed=event=>{
    const key=event.type===updates?event.detail:event.key
    if(key===null||key===KEY)callback('rules')
    else if(key==='blockshire:pet-tuning:2'||key==='blockshire:pet-design:2'||key===PARTY||key===TRIAL+'limit')callback('party')
    else if(key?.startsWith(TRIAL))callback('trial',Number(key.slice(TRIAL.length)))
  }
  const events=['storage',updates]
  events.forEach(name=>globalThis.addEventListener?.(name,changed))
  return ()=>events.forEach(name=>globalThis.removeEventListener?.(name,changed))
}
export async function saveCandidate(id,rule,rate,version,cooldown=draft().cooldown){
  regionOf(id)
  if(clamp(rate,10000,-1)<0)throw Error('基础遭遇率应为 0–100%')
  if(!clamp(cooldown,65535))throw Error('结束冷却应为 1–65,535 刻')
  const commit=()=>{
    const record=draft()
    if(record.version!==version)throw Error('另一页已更新参数。请重新载入后再编辑。')
    if(rule===null)delete record.rules[id]
    else record.rules[id]=validateRule(rule)
    record.rate=rate
    record.cooldown=cooldown
    record.version++
    try{globalThis.localStorage.setItem(KEY,JSON.stringify(record))}catch{throw Error('无法保存。请允许此站点使用浏览器存储。')}
    signal(KEY)
    return record
  }
  return globalThis.navigator?.locks?.request?globalThis.navigator.locks.request(KEY,commit):commit()
}
const clock=p=>String((6+2*p)%24).padStart(2,'0')+':00'
export function phaseText(mask,zh=false){
  if(!mask)return zh?'无':'None'
  if(mask===4095)return zh?'全天':'All day'
  const spans=[]
  for(let i=0;i<12;i++){
    if(!(mask&(1<<i)))continue
    const first=i
    while(i<11&&mask&(1<<(i+1)))i++
    spans.push(clock(first)+'–'+clock(i+1))
  }
  return spans.join(' / ')
}
export function maskText(mask,type,zh=false){
  const all=type==='weather'?(zh?['晴','雨','雷雨','雪']:['Clear','Rain','Thunderstorm','Snow']):
    (zh?['春','夏','秋','冬']:['Spring','Summer','Autumn','Winter'])
  if(mask===15)return zh?(type==='weather'?'全天气':'四季'):'Any'
  return all.filter((a,i)=>mask&(1<<i)).join(' / ')
}
export function ruleTraits(id,bs,language='en'){
  const zh=language.startsWith('zh'),record=draft(),rule=rulesFor(id,record)
  const local=!!record.rules[id]||record.rate!==2000||record.cooldown!==300
  const name=i=>cropName(i,bs,zh)
  const meal=name(rule.crop)+' × '+rule.units+(rule.extraUnits?' + '+name(rule.extra)+' × '+rule.extraUnits:'')
  const value=(en,cn)=>zh?cn:en
  return [
    [value('Rule source','参数来源'),local?value('Dashboard draft','Dashboard 草稿'):value('Candidate preset','候选预设')],
    [value('Scout','侦察'),rule.enabled?value('Enabled','开放'):value('Disabled','关闭')],
    [value('Farm harvests','本农场累计收获'),'≥ '+rule.harvests],
    [value('Live crop types','田中存活作物种数'),'≥ '+rule.kinds],
    [value('Game time','游戏时段'),phaseText(rule.phases,zh)],
    [value('After rain','雨或雷雨后转晴额外开放'),rule.clearPhases?value('Clear after rain or thunder · ','')+phaseText(rule.clearPhases,zh):value('None','无')],
    [value('Seasons','季节'),maskText(rule.seasons,'seasons',zh)],
    [value('Weather','天气'),maskText(rule.weather,'weather',zh)],
    [value('Mature crop','田中成熟未收作物'),rule.matureCrop===255?value('None','无需'):name(rule.matureCrop)],
    [value('Pool weight','相对权重'),String(rule.weight)],
    [value('Scout base rate','全局基础遭遇率'),record.rate/100+'%'],
    [value('Scout cooldown','全局侦察冷却'),record.cooldown+value(' ticks · ',' 刻 · ')+record.cooldown/5+value(' s at 10×',' 秒（10×）')],
    [value('Visit duration','停留时间'),rule.window+value(' ticks · ',' 刻 · ')+rule.window/5+value(' s at 10×',' 秒（10×）')],
    [value('Feeding limit','投喂上限'),String(rule.maxFeeds)],
    [value('Taming per feed','单次基础驯服率'),rule.chance/100+'%'],
    [value('Meal','单次投喂'),meal]
  ]
}

const PARTY=TRIAL+'party'
export function equipLimit(){
  return clamp(read(TRIAL+'limit'),5,3)||3
}
export function resizeParty(n){
  if(!Number.isInteger(n)||n<1||n>5)throw Error('Invalid equipment limit')
  const old=practiceParty()
  const keep=old.ids.filter(Boolean).slice(0,n)
  const slot=keep.indexOf(old.ids[old.slot])
  const members=keep.map(k=>old.collection[k-1].species)
  if(!saveParty(members,slot,old.collection,keep))throw Error('无法保存试装队伍')
  globalThis.localStorage.setItem(TRIAL+'limit',String(n))
  signal(PARTY)
}
export function practiceParty(){
  const row=read(PARTY)
  const collection=Array.isArray(row?.collection)?row.collection.filter(x=>x&&clamp(x.species,15)&&Number.isSafeInteger(x.seed)&&(x.talentValue==null?clamp(x.factor,200)>0:Number.isInteger(x.talentValue)&&x.talentValue>=0&&x.talentValue<1000))
    .map(x=>x.talentValue!=null?x:{...x,seed:(x.seed&2047)+2048*[0,0xe11f41,0xf9930a,0x14c178,0x1e8eff,0x8943ee,0xfb5fb3,0x99e4fa][x.seed>>5&7],
      talentValue:Math.max(0,Math.min(999,(x.factor-100)*10))}):[]
  const ids=[],members=[]
  for(let i=0;i<5;i++){
    const species=clamp(row?.members?.[i],15)
    let id=clamp(row?.ids?.[i],collection.length)
    if(species&&!row?.ids)id=collection.push({species,seed:0,talentValue:0})
    if(i>=equipLimit())continue
    if(!species||collection[id-1]?.species!==species||ids.includes(id))id=0
    ids.push(id);members.push(id?species:0)
  }
  const slot=clamp(row?.slot,4,-1)
  return {members,slot:members[slot]?slot:-1,collection,ids}
}
export function saveParty(members,slot,collection,ids){
  try{globalThis.localStorage.setItem(PARTY,JSON.stringify({members,slot,collection,ids}))}catch{return false}
  signal(PARTY)
  return true
}
function sanitize(region,v){
  const kinds=clamp(v?.kinds,9,5)
  const matureMask=kinds?clamp(v?.matureMask,65535,1<<localCrop[region]):0
  const weather=clamp(v?.weather,3)
  return {count:clamp(v?.count,1000000,700),kinds,phase:clamp(v?.phase,11),season:clamp(v?.season,3),
    weather,clear:weather===0&&v?.clear===true,mature:!!(matureMask&(1<<localCrop[region])),matureMask}
}
export function trialFor(region){
  return {...sanitize(region,read(TRIAL+region))}
}
export function saveTrial(region,values){
  try{globalThis.localStorage.setItem(TRIAL+region,JSON.stringify(sanitize(region,values)))}catch{return false}
  signal(TRIAL+region)
  return true
}
export function validWeather(region,season,weather){
  return weather===2?season===1&&region!==2:weather===3?region===2||region===0&&season===3:true
}
// Zero-based regions, seasons, weather and phases match the Editor selectors.
// Check each species independently. A blocked common visitor never suppresses the rarer ones.
export function scoutPlan(region,input,rate,record=draft()){
  if(!Number.isInteger(region)||region<0||region>2)throw RangeError('Unknown region')
  const {count,kinds,phase,mature,season=0,weather=0,clear=false}=input
  const matureMask=input.matureMask??(mature?1<<localCrop[region]:0)
  const blocked=!validWeather(region,season,weather)?'This weather cannot occur here in this season':
    (matureMask.toString(2).match(/1/g)||[]).length>kinds?'More mature crops than live types':
    (rate??record.rate)===0?'The base encounter rate is zero':''
  const problems=[]
  const pool=Array.from({length:5},(_,t)=>{
    const rule=rulesFor(region*5+t+1,record)
    const phases=rule.phases|(clear&&weather===0?rule.clearPhases:0)
    const reason=blocked||(!rule.enabled?'Disabled by Dashboard':
      count<rule.harvests?(rule.harvests-count)+' more harvests needed':
      kinds<rule.kinds?rule.kinds+' live crop types needed':
      !(rule.seasons&(1<<season))?'Check the season':
      !(rule.weather&(1<<weather))?'Check the weather':
      !(phases&(1<<phase))?'Outside the open hours':
      rule.matureCrop!==255&&(!kinds||!(matureMask&(1<<rule.matureCrop)))?'Leave a mature '+names[rule.matureCrop]+' in the field':'')
    problems.push(reason)
    return reason?0:rule.weight
  })
  const total=pool.reduce((a,b)=>a+b,0)
  const odds=pool.map(w=>total?w*(rate??record.rate)/10000/total:0)
  return {eligible:pool.filter(Boolean).length,odds,problems,blocked}
}
