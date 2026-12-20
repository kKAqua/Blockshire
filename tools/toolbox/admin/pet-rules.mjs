import {presetFor,draft,rulesFor,saveCandidate,subscribeRules,validateRule,trialFor,scoutPlan,validWeather,phaseText,cropName} from '../pet-rules.mjs?v=pet6'

const $=s=>document.getElementById(s),bs=window.BS,key=i=>'Wildlife/1/'+i
const regions=['翠绿平原','阳光海岸','霜雪高地'],tiers=['普通','稀有','史诗','传说','神话']
const code=i=>'M'+String(i).padStart(3,'0')
const masks={seasons:['春','夏','秋','冬'],weather:['晴','雨','雷雨','雪']}
masks.phases=masks.clearPhases=Array.from({length:12},(_,i)=>String((i*2+6)%24).padStart(2,'0')+':00')
const fields=['enabled','harvests','kinds','matureCrop','weight','maxFeeds','window','chance','crop','units','extra','extraUnits']
const pct=n=>Number((n*100).toFixed(3))+'%'
const integer=id=>{
  const el=$(id)
  if(!el.value||el.validity&&!el.validity.valid)throw Error('请检查输入框的范围和小数位')
  return id==='chance'||id==='rate'?Math.round(Number(el.value)*100):Number(el.value)
}
let id=1,record,dirty=false,busy=false,reset=false
function status(message,fail=false){
  $('status').textContent=message
  $('status').dataset.error=String(fail)
}
function populate(){
  for(const [field,values] of Object.entries(masks)){
    for(const [i,title] of values.entries()){
      const label=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span')
      input.type='checkbox';input.value=1<<i;span.textContent=title
      if(values.length===12)label.title=phaseText(1<<i,true)
      label.append(input,span);$(field).append(label)
    }
  }
  $('matureCrop').add(new Option('无需成熟作物','255'))
  for(let i=0;i<16;i++)for(const field of ['crop','matureCrop','extra'])$(field).add(new Option(cropName(i,bs,true),String(i)))
}
function catalog(){
  const roster=$('roster'),scroll=roster.scrollTop
  roster.replaceChildren()
  let active
  for(let i=1;i<=15;i++){
    if(i%5===1){
      const header=document.createElement('h3')
      header.textContent=regions[Math.floor(i/5)]
      roster.append(header)
    }
    const a=bs.get(key(i)),button=document.createElement('button'),image=new Image()
    const wrap=document.createElement('div'),title=document.createElement('b'),line=document.createElement('small')
    button.setAttribute('aria-pressed',String(id===i))
    image.src=a.assets?.front||a.image;image.alt=''
    title.textContent=a.nameZh||a.name
    const rule=rulesFor(i,record)
    line.textContent=code(i)+' · '+(rule.enabled?(record.rules[i]?'已存':'预设'):'关闭')
    wrap.append(title,line);button.append(image,wrap)
    button.onclick=()=>{
      if(id===i||busy||(dirty&&!confirm('切换将放弃未保存的修改，继续吗？')))return
      show(i)
    }
    roster.append(button)
    if(id===i)active=button
  }
  roster.scrollTop=scroll
  const b=active.getBoundingClientRect(),r=roster.getBoundingClientRect()
  if(b.x<r.x||b.right>r.right)roster.scrollLeft+=b.x-r.x-7
  if(b.y<r.y||b.bottom>r.bottom)roster.scrollTop+=b.y-r.y-7
}
function fill(rule){
  for(const k of fields){
    if(k==='enabled')$(k).checked=rule.enabled
    else $(k).value=k==='chance'?rule[k]/100:rule[k]
  }
  for(const key of Object.keys(masks))for(const el of $(key).querySelectorAll('input'))el.checked=!!(rule[key]&Number(el.value))
}
function show(i){
  id=i
  record=draft()
  dirty=reset=false
  const pet=bs.get(key(id))
  bs.select(key(id))
  const url=new URL(location.href)
  url.searchParams.set('asset',key(id));history.replaceState(null,'',url)
  $('details').hidden=false
  $('portrait').src=pet.assets?.front||pet.image
  $('code').textContent='GENESIS  /  '+code(id)+'  ·  '+tiers[(id-1)%5]
  $('pet').textContent=pet.nameZh||pet.name
  $('place').textContent=pet.name+' · '+regions[Math.floor((id-1)/5)]
  $('trail').href=bs.link('editor',key(id))
  fill(rulesFor(id,record))
  $('rate').value=record.rate/100
  $('cooldown').value=record.cooldown
  status(record.rules[id]?'当前物种已保存本机草稿':'当前物种使用候选预设')
  catalog()
  preview()
}
function readRule(){
  const rule={}
  for(const k of fields)rule[k]=k==='enabled'?$(k).checked:integer(k)
  for(const k of Object.keys(masks)){
    rule[k]=0
    for(const el of $(k).querySelectorAll('input:checked'))rule[k]|=+el.value
  }
  return validateRule(rule)
}
function warning(region,rule){
  if(!rule.enabled)return '该物种已关闭，其他符合条件的物种将重新分配权重。'
  if(!rule.phases&&!(rule.weather&1))return '仅配置了雨后放晴时段，但未勾选晴天。此配置无法遇见。'
  let combo=false
  for(let s=0;s<4;s++)for(let w=0;w<4;w++){
    if((rule.seasons&(1<<s))&&(rule.weather&(1<<w))&&validWeather(region,s,w))combo=true
  }
  if(!combo)return '此地区无法同时满足选定的季节和天气。'
  if(rule.clearPhases&&!(rule.weather&1))return '未勾选晴天，雨后转晴时段不会生效。'
  if(rule.window<75*rule.maxFeeds)return '10× 下平均每次投喂少于 15 秒，请留足钱包确认和回调时间。'
  return ''
}
function preview(){
  let valid=false
  try{
    const rule=readRule(),rate=integer('rate'),cooldown=integer('cooldown'),region=Math.floor((id-1)/5)
    const trial=trialFor(region)
    const plan=scoutPlan(region,trial,rate,{...record,rules:{...record.rules,[id]:rule}})
    $('seconds').textContent=rule.window/5+' 秒'
    $('single').textContent=pct(plan.odds[(id-1)%5])
    $('capture').textContent=pct(1-(1-rule.chance/10000)**rule.maxFeeds)
    $('assumption').textContent='10× 下结束冷却 '+cooldown/5+' 秒。按 Editor 最近一次试算，未计天赋。'+trial.count+' 次收获 · '+trial.kinds+' 种活作物 · '+phaseText(1<<trial.phase,true)+' · 当前可遇 '+plan.eligible+' 种。'+(trial.full?'试装已满，请先在 Editor 移除一只。':'')
    $('warning').textContent=warning(region,rule)
    valid=true
  }catch(e){
    $('warning').textContent=e.message
    for(const k of ['seconds','single','capture'])$(k).textContent='—'
    $('assumption').textContent='请检查参数。'
  }
  $('save').disabled=busy||!valid||!dirty
}
function change(keepReset=false){
  if(!keepReset)reset=false
  dirty=true
  status(reset?'恢复预设待保存':'有未保存的修改')
  preview()
}
$('details').oninput=e=>change(['rate','cooldown'].includes(e.target.id))
$('reload').onclick=()=>{if(!busy&&(!dirty||confirm('重新载入将放弃未保存的修改，继续吗？')))show(id)}
$('reset').onclick=()=>{if(busy)return;fill(presetFor(id));reset=true;change(true)}
$('resetRate').onclick=()=>{if(busy)return;$('rate').value='20';$('cooldown').value=300;change(true)}
$('save').onclick=async()=>{
  if(busy||!dirty)return
  busy=true
  $('details').inert=true
  try{
    const rate=integer('rate')
    await saveCandidate(id,reset?null:readRule(),rate,record.version,integer('cooldown'))
    show(id)
    status('已保存 · Editor 与图鉴已同步')
  }catch(e){status(e.message,true)}
  finally{busy=false;$('details').inert=false;preview()}
}
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
await bs.ready
populate()
const choice=bs.get(bs.selected)
show(choice?.collection==='Wildlife'&&choice.id>=1&&choice.id<=15?choice.id:1)
subscribeRules(topic=>{
  if(busy)return
  if(topic!=='rules'){preview();return}
  if(!dirty)show(id)
  else status('另一页已保存。当前编辑已保留，请重新载入。',true)
})
bs.on(e=>{if(e.topic==='final'&&e.key?.startsWith('Wildlife/')&&!dirty&&!busy)show(id)})
