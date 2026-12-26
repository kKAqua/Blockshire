import {feedPercent} from '../../ver-004/play/tavern.mjs'
import {encounterMap} from '../../ver-004/play/expedition/forest.mjs?v=leaves1'
import {paletteFor,effective,individual,tinted,samplePet,previewRules,sparkle} from '../../ver-004/play/pet-profile.mjs?v=tv1'
import {study,decodeMotion,drawPose,cadence,flying,flightStep,altitude} from '../../toolbox/pet-motion.mjs?v=flight1'
import {profile,encounterPlan,bonus,growth,sample} from './balance.mjs?v=estate4'
import {trialFor,saveTrial,subscribeRules,practiceParty,saveParty,draft,rulesFor,cropName,localCrop} from '../../toolbox/pet-rules.mjs?v=estate4'
const $=id=>document.getElementById(id),bs=window.BS
const world=$('world'),ctx=world.getContext('2d'),W=768,H=512
const areas=['Firefly Forest','Tidal Cavern','Aurora Ruins']
const previewSeason=['spring','summer','autumn','winter'].indexOf(new URLSearchParams(location.search).get('season')?.toLowerCase())
const code=id=>'M'+String(id).padStart(3,'0')
const img=async src=>{const node=new Image();node.src=src;await node.decode();return node}
const key=id=>'Wildlife/1/'+id,heroKey=()=>'GenesisCharacters/1/'+Number($('hero').value)
const native=a=>a.revision===1&&!a.composition
const cache=new Map()
function art(a){
  if(!native(a))return a.assets
  if(!cache.has(a.id))cache.set(a.id,study(a.id))
  return cache.get(a.id)
}
const defaults={size:100,sx:465,sy:272}
let config,hero,pet,id=1,region=0,recipe,loaded=false,epoch=0,paused=false,visible=true
let stage,attempts,elapsed,stageTime,remaining,avatar,visitor,aim,approaching,keys=new Set()
let atlas,sheet,map,camX,camY,lastFrame
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v))
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const actor=(x,y,dir)=>({x,y,dir,walking:false,time:0})
const size=()=>[57,64,76,82,83,65,62,65,82,78,60,70,67,80,88][id-1]*config.size/200
const layoutKey=()=> 'blockshire:encounters:layout:v2:'+id
function layout(reset=false){
  config={...defaults}
  if(!reset)try{
    const v=JSON.parse(localStorage.getItem(layoutKey()))
    for(const k of Object.keys(defaults))if(Number.isFinite(v?.[k]))config[k]=clamp(v[k],+$(k).min,+$(k).max)
  }catch{}
  for(const k of Object.keys(defaults))$(k).value=config[k]
  $('percent').value=config.size+'%'
  $('layoutState').textContent=reset?'Defaults · Save to keep':'Per species · This browser only'
}
for(const k of Object.keys(defaults))$(k).oninput=()=>{
  config[k]=+$(k).value
  $('percent').value=config.size+'%'
  $('layoutState').textContent='Unsaved layout'
  if(loaded)restart()
}
$('initial').onclick=()=>{layout(true);if(loaded)restart()}
$('save').onclick=()=>{
  try{localStorage.setItem(layoutKey(),JSON.stringify(config));$('layoutState').textContent='Saved '+code(id)+' in this browser'}
  catch{$('layoutState').textContent='Storage unavailable'}
}
function pickers(){
  for(const [i,b] of [...$('regions').children].entries())b.setAttribute('aria-pressed',String(i===region))
  const group=[]
  for(let i=region*5+1;i<=region*5+5;i++){
    const a=bs.get(key(i)),b=document.createElement('button'),pic=new Image()
    pic.src=art(a).front;pic.alt='';b.title=code(i)+' · '+a.name
    b.append(pic,document.createTextNode(a.name));b.setAttribute('aria-pressed',String(i===id))
    b.onclick=()=>{if(!expedition){$('result').value='success';select(i)}}
    group.push(b)
  }
  $('species').replaceChildren(...group)
}
// Only this preview tab owns the practice loadout. No writes to a player's wallet.
const savedParty=practiceParty(),party=savedParty.members
let collection=savedParty.collection,ids=savedParty.ids,caught=0
let tuning=previewRules(),locked=tuning,lockedPalette
const followers=()=>following<0?[]:[following,...ids.flatMap((n,i)=>n&&i!==following?[i]:[])].slice(0,tuning[16])
const strips=new Map()
function loadFollowers(){
  for(const i of followers().slice(1)){
    const n=party[i]
    if(!strips.has(n)){
      strips.set(n,null)
      decodeMotion(art(bs.get(key(n)))).then(a=>strips.set(n,a)).catch(()=>strips.delete(n))
    }
  }
}
function capture(rules=tuning,colors=paletteFor(id)){
  const serial=1+collection.filter(x=>x.species===id).length
  const number=collection.push({species:id,...samplePet(rules,Math.random,colors),serial,tick:Math.floor(elapsed/2)})
  storeParty()
  return number
}
function roster(){
  const sel=$('roster'),picked=Number(sel.value)||collection.length
  if(sel.options.length!==collection.length){
    sel.replaceChildren(...collection.map(({species},i)=>new Option('#'+(i+1)+' · '+bs.get(key(species)).name,i+1)).reverse())
    sel.value=String(picked)
  }
  const n=Number(sel.value),x=collection[n-1]
  $('owned').textContent=collection.length+' owned'
  $('wear').disabled=!x||ids.includes(n)||party.every(Boolean)
  $('identity').textContent=x?bs.get(key(x.species)).name+' · '+individual(x.seed,x.talentValue).text+' · Serial Number '+(x.serial||n)+' · Birth Tick '+(x.tick??'—')+' · '+describe(effects(x)):'Tame or preview a visitor to start your practice collection.'
}
$('roster').onchange=roster
$('wear').onclick=()=>equip(Number($('roster').value))
let activeSlot=0,following=savedParty.slot,trial,trialRegion=-1,liveVisit,writing=false
function storeParty(){
  writing=true
  try{if(!saveParty(party,following,collection,ids))$('toast').textContent='Practice storage full. Changes are temporary.'}finally{writing=false}
}
const num=(field,max)=>Math.max(0,Math.min(max,Math.floor(Number($(field).value)||0)))
const pct=value=>Number((value*100).toFixed(3))+'%'
function readTrial(){
  const v=trialFor(region)
  trialRegion=region
  for(const k of ['kinds','phase','season','weather'])$(k).value=v[k]
  $('harvests').value=v.count
  $('clear').checked=v.clear
  const fields=$('matureCrops')
  fields.replaceChildren()
  const crops=new Set([localCrop[region]])
  for(let i=1;i<=5;i++){
    const crop=rulesFor(region*5+i).matureCrop
    if(crop!==255)crops.add(crop)
  }
  for(const crop of crops){
    const check=document.createElement('input'),label=document.createElement('label')
    check.type='checkbox';check.value=crop
    check.checked=!!(v.matureMask&(1<<crop))
    label.append(check,document.createTextNode(cropName(crop,bs)))
    fields.append(label)
  }
}
function parameters(){
  let matureMask=0
  for(const el of $('matureCrops').querySelectorAll('input:checked'))matureMask|=1<<Number(el.value)
  const weather=num('weather',3)
  $('clear').disabled=weather!==0
  if(weather!==0)$('clear').checked=false
  return {count:num('harvests',1000000),kinds:num('kinds',9),phase:num('phase',11),
    season:num('season',3),weather,matureMask,mature:!!(matureMask&(1<<localCrop[region])),
    clear:$('clear').checked}
}
function calculate(){
  const input=parameters()
  trial=encounterPlan(region,input,recipe.rate)
  const old=profile(bs,id,Number($('hero').value),true)
  const baseline=encounterPlan(region,input,old.rate,true),tier=(id-1)%5
  $('spawn').textContent=pct(trial.odds[tier])
  $('feedLimit').textContent='Within '+recipe.maxFeeds+(recipe.maxFeeds===1?' feed':' feeds')
  $('three').textContent=pct(recipe.overall)
  $('compare').textContent='RC2 at this time · '+pct(baseline.odds[tier])+' per scout · '+pct(old.three)+' in 3 feeds. Meal value '+old.cost+' → '+recipe.cost+' SEED at preset buyback rates.'
  const ready=!expedition&&!!trial.eligible&&loaded
  $('roll').disabled=$('scout').disabled=!ready
  const target=trial.problems[tier],hint=trial.blocked||target
  $('scoutStatus').dataset.ready=String(ready)
  $('scoutStatus').textContent=ready?'Scout ready · '+trial.eligible+(trial.eligible===1?' eligible visitor':' eligible visitors'):
    !loaded?'Reading the trail…':'Scout locked'
  $('trailHint').textContent=ready?(target?pet.name+' · '+target:'Any visit '+pct(recipe.rate/10000)+' · '+pet.name+' '+pct(trial.odds[tier])):
    (hint||'Check the calculator')+'.'
  if(!expedition&&loaded&&stage==='empty'){
    $('act').textContent='Scout'
    $('act').disabled=!ready
  }
  Array.from($('species').children).forEach((b,j)=>{
    b.dataset.open=String(!!trial.odds[j])
    b.title=bs.get(key(region*5+1+j)).name+' · '+(trial.problems[j]||pct(trial.odds[j])+' per scout')
  })
  $('rolled').textContent=!trial.eligible?hint:
    trial.odds[tier]?'Any visitor · '+recipe.rate/100+'%. Selected species · '+pct(trial.odds[tier]*recipe.overall)+' to tame per scout with up to '+recipe.maxFeeds+' feeds.':target+'. Other visitors are still eligible.'
}
function effects(x){
  return Object.fromEntries(bs.talent(key(x.species)).list.map(t=>[t.name,effective(t.bps,x.talentValue)]))
}
const describe=m=>Object.entries(m).map(([name,n])=>name+' +'+n/100+'%').join(' · ')||'No bonus'
function team(){
  const sum={}
  for(const n of ids)if(n)for(const [name,value] of Object.entries(effects(collection[n-1])))
    sum[name]=(sum[name]||0)+value
  return sum
}
function showParty(){
  if(!tuning[16])following=-1
  loadFollowers()
  const slots=party.length,count=party.filter(Boolean).length
  if(activeSlot>=slots)activeSlot=0
  $('slots').style.gridTemplateColumns='repeat('+slots+',1fr)'
  roster()
  const bonuses=team(),terrain=['Plains growth','Coastal growth','Highlands growth'][region]
  const total=growth([bonuses.Growth||0,bonuses[terrain]||0],tuning[15])
  const amp=(bonuses['Pet amplifier']||0)+bonus(bs,[heroKey()],'Pet amplifier')
  for(const k of ['Growth','Plains growth','Coastal growth','Highlands growth'])delete bonuses[k]
  if(recipe&&loaded)recipe=profile(bs,id,Number($('hero').value),false,team())
  $('capacity').textContent='Equipped · '+count+' / '+slots
  $('growth').textContent='+'+total/100+'% growth · '+tuning[15]/100+'% cap · '+Math.floor(total*(10000+amp)/10000)/100+'% amplified'+(Object.keys(bonuses).length?' · '+describe(bonuses):'')
  $('slots').replaceChildren(...party.map((n,i)=>{
    const b=document.createElement('button')
    b.setAttribute('aria-pressed',String(activeSlot===i))
    b.title='Slot '+(i+1)
    if(n){
      const a=bs.get(key(n)),pic=new Image()
      pic.src=art(a).front;pic.alt=a.name
      const x=collection[ids[i]-1];pic.style.filter=individual(x.seed,x.talentValue).filter
      b.title+=' · #'+ids[i]
      b.append(pic);b.title+=' · '+a.name
      if(followers().includes(i)){
        const mark=document.createElement('i');mark.textContent='★';b.append(mark);b.title+=' · Following'
      }
    }else b.textContent='+'
    b.setAttribute('aria-label',b.title)
    b.onclick=()=>{activeSlot=i;showParty()}
    return b
  }))
  $('equip').disabled=!!expedition||!loaded||count===slots
  $('remove').disabled=!!expedition||!party[activeSlot]
  $('follow').disabled=!tuning[16]||!!expedition||!loaded||!party[activeSlot]
  $('slotStatus').textContent=(following>=0?'★ '+bs.get(key(party[following])).name+' · ':'')+
    (count===slots?'Party full. You can still scout and collect pets.':'Choose a lead pet. Following '+followers().length+' / '+Math.min(slots,tuning[16])+'.')
  if(stage==='tamed'){
    $('act').disabled=false
    $('act').textContent=count===slots||ids.includes(caught)?'New encounter':(tuning[16]?'Equip & follow':'Equip')
  }
  calculate()
  if(expedition)journeyHUD()
}
function equip(number){
  if(!loaded||party.every(Boolean))return false
  if(party[activeSlot])activeSlot=party.indexOf(0)
  if(!number)number=capture()
  if(ids.includes(number)||!collection[number-1])return false
  party[activeSlot]=collection[number-1].species
  ids[activeSlot]=number
  storeParty()
  showParty()
  return true
}
$('equip').onclick=()=>{equip()}
$('remove').onclick=()=>{
  party[activeSlot]=0;ids[activeSlot]=0
  if(following===activeSlot){
    following=-1
    if(loaded&&stage==='follow')restart()
  }
  storeParty()
  showParty()
}
$('follow').onclick=async()=>{
  const slot=activeSlot,n=party[slot]
  if(!n||!loaded)return
  await select(n)
  if(!loaded||id!==n||party[slot]!==n)return
  following=slot
  storeParty()
  change('follow');showParty();world.focus({preventScroll:true})
}
$('scout').onclick=$('roll').onclick=async()=>{
  if(expedition||!loaded||!trial.eligible)return
  const result=sample(trial.odds)
  $('result').value=result?'random':'empty'
  if(!result){restart();$('rolled').textContent='Empty trail. Try an independent scout.';return}
  await select(region*5+result)
  if(loaded)$('rolled').textContent='Found '+pet.name+'! Use the real feed odds in this preview.'
}
for(let i=0;i<12;i++)$('phase').add(new Option(String((6+2*i)%24).padStart(2,'0')+':00',i))
for(const field of ['harvests','kinds','phase','season','weather','matureCrops','clear'])$(field).oninput=()=>{
  if(!recipe)return
  writing=true
  try{saveTrial(region,parameters())}finally{writing=false}
  calculate()
}
function conditions(){
  if(trialRegion!==region)readTrial()
  recipe=profile(bs,id,Number($('hero').value),false,team())
  $('dashboard').href='../../toolbox/admin/pet-rules.html?asset='+encodeURIComponent(key(id))
  $('cadence').textContent='1× preview · One scout per 600s interval. Cooldown after the encounter · '+draft().cooldown*2+'s. No waiting in practice.'
  const visiting=loaded&&['wild','approach','feeding','retry'].includes(stage)
  const display=visiting?liveVisit:recipe
  $('odds').textContent=feedPercent(display,expedition?.meal)+'% per feed'
  $('rarity').textContent=code(id)+' · '+recipe.tier
  $('conditions').textContent=recipe.requirement+' · '+recipe.ticks*2+'s visit at 1×'
  $('food').replaceChildren(...display.food.map(({name,count,image})=>{
    const row=document.createElement('div'),im=new Image(),n=document.createElement('b')
    im.src=image;im.alt='';n.textContent='× '+count
    row.append(im,document.createTextNode(name),n)
    return row
  }))
  showParty()
}
async function select(next,keep=false,visit=null){
  if(expedition!==visit)return
  const n=++epoch
  loaded=false;keys.clear();id=next;
  for(const k of ['equip','scout','roll','follow'])$(k).disabled=true
  region=Math.floor((id-1)/5)
  $('act').disabled=true;$('toast').textContent='Loading the trail…'
  $('clock').hidden=true;ctx.clearRect(0,0,world.width,world.height)
  try{
    bs.select(key(id));pet=bs.get(key(id));hero=bs.get(heroKey())
    if(!keep)layout()
    if(paused)toggle()
    pickers();conditions()
    $('map').textContent=areas[region];$('name').textContent=pet.name
    $('version').textContent=native(pet)?'Motion study':'Final · Studio v'+pet.revision
    $('studio').href=bs.link('studio',key(id))
    const u=new URL(location.href);u.searchParams.set('asset',key(id));history.replaceState(null,'',u)
    if(parent!==window)parent.postMessage({type:'blockshire:encounter:selected',asset:key(id)},location.origin)
    const slug=areas[region].toLowerCase().replace(' ','-')
    const assets=await Promise.all([img('../art/encounters/'+slug+'.png'),img(hero.sheet),decodeMotion(art(pet))])
    if(n!==epoch)return
    ;[map,sheet,atlas]=assets
    map=encounterMap(map,region,visit?.season??previewSeason)
    loaded=true;restart(visit);showParty()
  }catch(err){
    if(n!==epoch)return
    $('toast').textContent='Could not load this scene. Restart to retry.'
    console.error(err)
  }
}
function restart(visit=null){
  if(expedition!==visit)return
  locked=tuning;lockedPalette=paletteFor(id)
  liveVisit=recipe
  elapsed=0;attempts=0;remaining=$('result').value==='timeout'?5:recipe.ticks*2
  avatar=expedition?actor(361,414,'back'):actor(313,302,'right')
  const start=inside({x:config.sx,y:config.sy})
  visitor=actor(start.x,start.y,'front')
  camX=clamp(avatar.x,vw/(2*zoom),W-vw/(2*zoom));camY=clamp(avatar.y-30,vh/(2*zoom),H-vh/(2*zoom))
  aim=expedition?{x:363,y:333}:null;approaching=false;keys.clear();leaving=false
  change($('result').value==='empty'?'empty':'wild')
  conditions()
  paint()
}
function change(value){
  stage=value;stageTime=0
  const [message,cta]={
    empty:['No tracks this time.','Find visitor'],
    wild:[pet.name+' appeared!','Approach & feed'],
    approach:['Approaching '+pet.name+'…','Cancel approach'],
    feeding:['Offering '+liveVisit.food[0].name+'…','Feeding…'],
    retry:['Still wary. Try another meal.','Feed again'],
    fled:['The visitor slipped away.','Try again'],
    tamed:['A new bond with '+pet.name+'!',(tuning[16]?'Equip & follow':'Equip')],
    follow:[pet.name+' is following you.','New encounter']
  }[value]
  $('toast').textContent=message
  $('act').textContent=cta
  $('act').disabled=value==='feeding'
  if(value==='tamed')showParty()
  $('attempt').textContent=value==='empty'?'':attempts+' / '+liveVisit.maxFeeds+' feeds'
  $('clock').hidden=!['wild','retry','approach','feeding'].includes(stage)
  if(expedition)journeyHUD()
}
function approach(){
  if(!['wild','retry'].includes(stage))return
  approaching=true;aim=null;keys.clear();change('approach')
}
function cancel(){
  if(approaching){approaching=false;change(attempts?'retry':'wild')}
}
$('act').onclick=()=>{
  if(expedition&&(!loaded||finished()))return leave()
  if(!loaded)return
  if(paused)toggle()
  if(stage==='approach'){cancel();return}
  if(stage==='tamed'){if(!expedition&&(party.every(Boolean)||ids.includes(caught)))return restart();if(equip(caught)){if(!tuning[16]){if(expedition)return leave();return restart()}following=activeSlot;storeParty();change('follow');showParty();world.focus({preventScroll:true})}return}
  if(stage==='empty'){$('scout').click();return}
  if(stage==='fled'||stage==='follow'){restart();return}
  approach()
}
function toggle(){paused=!paused;$('pause').textContent=paused?'Resume':'Pause';keys.clear()}
$('pause').onclick=toggle
$('reset').onclick=()=>{if(expedition)return;if(paused)toggle();loaded?restart():select(id)}
$('hero').onchange=()=>select(id,true)
$('result').onchange=()=>{
  if(!loaded||expedition)return
  if(paused)toggle()
  if(stage==='retry'&&['random','success','fail'].includes($('result').value))return
  restart()
}
// Shorelines sampled on the 768 × 512 farm grid.
const shores=[
 [[78,246,306],[130,222,375],[221,195,394],[300,174,406],[388,152,395],[505,140,379],[580,157,342],[634,239,275]],
 [[88,238,317],[158,201,354],[264,163,393],[349,148,398],[476,176,390],[552,193,361],[611,199,329],[654,235,257]],
 [[106,269,320],[148,204,361],[234,153,382],[370,157,392],[520,163,383],[635,174,353],[696,233,304]]
]
function inside(p){
  if(p.y>=387&&p.x>=331&&p.x<=389)return {x:p.x,y:Math.min(475,p.y)}
  const profile=shores[region],x=clamp(p.x,profile[0][0],profile.at(-1)[0])
  const i=profile.findIndex((k,i)=>i>0&&k[0]>=x),a=profile[i-1],b=profile[i],t=(x-a[0])/(b[0]-a[0])
  return {x,y:clamp(p.y,a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2]))}
}
let zoom=1,expedition=null,leaving=false,overRoad=false,vw=W,vh=H
// Keep the farm visit separate from the sandbox. A visit has one immutable roll.
const finished=()=>['empty','fled','follow'].includes(stage)||(stage==='tamed'&&party.every(Boolean))
function journeyHUD(){
  const feeding=loaded&&['wild','retry','approach','feeding'].includes(stage)
  document.body.toggleAttribute('data-meal',feeding)
  $('scoutStatus').textContent=expedition.blocked?'Scout unavailable':'Scout complete'
  $('scoutStatus').dataset.ready=String(!expedition.blocked)
  $('trailHint').textContent=expedition.blocked||'Return to the farm before scouting again.'
  if(expedition.blocked)$('toast').textContent=expedition.blocked
  if(loaded&&finished()){
    $('act').disabled=false
    $('act').textContent='Return to farm'
  }
}
// Widen the same pixel grid to fit the viewport without stretching the art.
function fitWindow(){
  vw=W;vh=H
  if(expedition&&zoom>1){
    const aspect=innerWidth/Math.max(1,innerHeight)
    vw=Math.floor(clamp(H*aspect,W,W*zoom))
    vh=Math.floor(clamp(W/aspect,H,H*zoom))
  }
  if(world.width!==2*vw||world.height!==2*vh){
    world.width=2*vw;world.height=2*vh
  }
  document.body.style.setProperty('--stage-width',(100*vw/vh)+'svh')
  if(!loaded)return
  camX=clamp(camX,vw/(2*zoom),W-vw/(2*zoom))
  camY=clamp(camY,vh/(2*zoom),H-vh/(2*zoom))
  paint()
}
addEventListener('resize',fitWindow)
function camera(follow){
  zoom=follow?W/530:1
  $('camera').textContent=follow?'Full map':'Follow'
  if(!follow){camX=W/2;camY=H/2}
  fitWindow()
}
$('camera').onclick=()=>camera(zoom===1)
function leave(){
  if(leaving)return
  leaving=true;keys.clear();aim=null
  if(parent!==window)parent.postMessage({type:'blockshire:encounter:return',region},location.origin)
  else location.assign('../?version=004&scene=farm-'+region+'-0')
}
$('farm').onclick=leave
function ground(e){
  const r=world.getBoundingClientRect()
  return {x:camX+((e.clientX-r.left)*vw/r.width-vw/2)/zoom,y:camY+((e.clientY-r.top)*vh/r.height-vh/2)/zoom}
}
const atExit=p=>p.x>313&&p.x<414&&p.y>404
world.onpointermove=e=>{
  const p=ground(e),road=atExit(p)
  const onPet=loaded&&['wild','retry'].includes(stage)&&distance(p,{x:visitor.x,y:visitor.y-size()*.34})<size()*.58
  world.title=road?'Farm':onPet?pet.name:''
  world.style.cursor=road||onPet?'pointer':'crosshair'
  if(road!==overRoad){overRoad=road;if(loaded)paint()}
}
world.onpointerleave=()=>{overRoad=false;if(loaded)paint()}
world.onpointerdown=e=>{
  if(!loaded||leaving||e.button!==0||stage==='feeding')return
  world.focus({preventScroll:true})
  const p=ground(e)
  if(paused)toggle()
  if(atExit(p)){cancel();aim={x:360,y:460};return}
  if(['wild','retry'].includes(stage)&&distance(p,{x:visitor.x,y:visitor.y-size()*.34})<size()*.52)return approach()
  cancel();aim=inside(p)
}
const keyMap={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]}
addEventListener('keydown',e=>{
  if(!loaded||leaving||paused||e.altKey||e.ctrlKey||e.metaKey||['INPUT','SELECT','BUTTON','SUMMARY'].includes(e.target.tagName))return
  const k=e.key.length===1?e.key.toLowerCase():e.key
  if(!Object.hasOwn(keyMap,k))return
  e.preventDefault();cancel();keys.add(k);aim=null
})
addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key))
addEventListener('blur',()=>keys.clear())
const arrivals=new Set()
let readyToTravel
const mounted=new Promise(resolve=>{readyToTravel=resolve})
addEventListener('message',async e=>{
  if(e.origin!==location.origin||e.source!==parent)return
  if(e.data?.type==='blockshire:encounter:arrive'){
    await mounted
    const {region:r,hero:h,tripId,scouted}=e.data
    if(scouted!==true||!Number.isInteger(r)||r<0||r>2||!Number.isInteger(h)||h<0||h>12)return
    if(tripId!=null?arrivals.has(tripId):expedition&&!leaving)return
    if(tripId!=null)arrivals.add(tripId)
    const input=trialFor(r)
    const plan=encounterPlan(r,input,profile(bs,r*5+1,h,false,team()).rate)
    const roll=plan.eligible?sample(plan.odds):0
    const visit={tripId,meal:e.data.meal,season:e.data.season,blocked:plan.eligible?'':plan.blocked||plan.problems[0]||'No available visitors.'}
    expedition=visit;leaving=false;trialRegion=-1
    tuning=previewRules()
    const current=practiceParty()
    collection=current.collection;ids=current.ids
    following=current.slot
    party.splice(0,party.length,...current.members)
    $('hero').value=String(h);$('result').value=roll?'random':'empty'
    document.body.dataset.expedition=String(r)
    document.body.style.setProperty('--landscape','url("../art/encounters/'+areas[r].toLowerCase().replace(' ','-')+'.png")')
    window.scrollTo(0,0)
    camera(true)
    await select(r*5+(roll||1),false,visit)
    if(expedition!==visit)return
    if(!loaded){
      $('toast').textContent='Could not load the trail. Return to the farm to try again.'
      $('act').textContent='Return to farm';$('act').disabled=false
    }else{
      journeyHUD();paint()
      world.focus({preventScroll:true})
    }
    parent.postMessage({type:'blockshire:encounter:landed',region:r,tripId},location.origin)
    return
  }
  if(e.data?.type!=='blockshire:encounter:visible')return
  visible=!!e.data.visible;keys.clear()
  if(visible&&leaving){
    expedition=null;leaving=false
    delete document.body.dataset.expedition
    document.body.removeAttribute('data-meal')
    document.body.style.removeProperty('--landscape')
    $('result').value='success'
    camera(false)
    select(id)
  }
})
function look(a,dx,dy){
  if(Math.abs(dx)+Math.abs(dy)>.1)a.dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'front':'back'
}
function move(a,target,speed,dt,gap=0){
  const len=distance(a,target)
  if(len<=gap+.5)return true
  const dx=target.x-a.x,dy=target.y-a.y,r=Math.min(len-gap,speed*dt)/len
  const p=inside({x:a.x+dx*r,y:a.y+dy*r})
  look(a,dx,dy);a.walking=distance(a,p)>.02
  a.x=p.x;a.y=p.y
  return false
}
function update(dt){
  elapsed+=dt;stageTime+=dt
  avatar.walking=visitor.walking=false
  if(!$('clock').hidden){
    remaining=Math.max(0,remaining-dt)
    if(!remaining){approaching=false;change('fled')}
  }
  if(stage!=='feeding'){
    if(approaching){
      if(move(avatar,visitor,104,dt,37)){
        approaching=false;look(avatar,visitor.x-avatar.x,visitor.y-avatar.y)
        look(visitor,avatar.x-visitor.x,avatar.y-visitor.y)
        liveVisit.feedChance=feedPercent(liveVisit,expedition?.meal)
        $('odds').textContent=liveVisit.feedChance+'% per feed'
        attempts++;change('feeding')
      }
    }else if(keys.size){
      let dx=0,dy=0
      for(const k of keys){dx+=keyMap[k][0];dy+=keyMap[k][1]}
      move(avatar,{x:avatar.x+dx*25,y:avatar.y+dy*25},110,dt)
    }else if(aim){
      const goal=aim.y>403&&(avatar.y<380||avatar.x<331||avatar.x>389)?{x:360,y:385}:aim
      if(move(avatar,goal,110,dt)&&goal===aim)aim=null
    }
    if(avatar.y>446&&!leaving){leave();return}
  }
  if(stage==='wild'&&!$('position').open&&!leaving){
    const phase=stageTime%12
    if(phase>1.6&&phase<4.5)move(visitor,inside({x:config.sx-88,y:config.sy+20}),48,dt)
    if(phase>4.5&&phase<6)visitor.dir='front'
    if(phase>=6&&phase<10)move(visitor,inside({x:config.sx,y:config.sy}),46,dt)
    if(phase>=10)visitor.dir='front'
  }
  if(stage==='feeding'&&stageTime>1.1){
    const mode=$('result').value,win=mode==='success'||(mode==='random'&&Math.random()*100<liveVisit.feedChance)
    if(win){
      caught=capture(locked,lockedPalette)
      roster();$('roster').value=String(caught)
    }
    change(win?'tamed':attempts>=liveVisit.maxFeeds?'fled':'retry')
  }
  if(stage==='follow'){
    if(distance(visitor,avatar)>38)move(visitor,avatar,129,dt,30)
    else if(!avatar.walking)visitor.dir='front'
  }
  const blend=1-Math.exp(-dt*9.5)
  camX+=(clamp(avatar.x-.012*vw/zoom,vw/(2*zoom),W-vw/(2*zoom))-camX)*blend
  camY+=(clamp(avatar.y-.087*vh/zoom,vh/(2*zoom),H-vh/(2*zoom))-camY)*blend
  for(const a of [avatar,visitor]){
    a.lift=flightStep(a.lift||0,a.walking,dt)
    if(a.walking!==a.prev)a.time=0;a.prev=a.walking;a.time+=dt*1000}
}
function paint(){
  ctx.imageSmoothingEnabled=false
  ctx.setTransform(2*zoom,0,0,2*zoom,Math.round(vw-2*camX*zoom),Math.round(vh-2*camY*zoom))
  ctx.drawImage(map,0,0,W,H)
  const t=elapsed
  for(let i=0;i<37;i++){
    const x=(127*i+Math.sin(i*21+t*.9)*15+20)%W
    const y=(i*73+(region===2?1:-1)*t*(8+i%9)%H+H)%H
    ctx.globalAlpha=.36+.28*Math.sin(i+t*2)
    ctx.fillStyle=['#fcff86','#8eeeff','#ffffff'][region]
    ctx.fillRect(Math.round(x),Math.round(y),i%3+1,i%3+1)
  }
  ctx.globalAlpha=1
  if(overRoad){
    ctx.fillStyle='#241e30ee';ctx.fillRect(338,415,47,21)
    ctx.font='14px "BlockShire Pixel",monospace';ctx.fillStyle='#ffe4a4';ctx.fillText('Farm',344,430)
  }
  if(aim){
    ctx.strokeStyle='#ffeaae';ctx.lineWidth=2;ctx.beginPath()
    ctx.ellipse(aim.x,aim.y,9,4,0,0,Math.PI*2);ctx.stroke()
  }
  if(stage==='follow')for(const [k,i] of followers().slice(1).entries()){
    const strip=strips.get(party[i])
    if(!strip)continue
    const x=collection[ids[i]-1],traits=individual(x.seed,x.talentValue)
    const a=Math.atan2(visitor.y-avatar.y,visitor.x-avatar.x)+(k%2?1:-1)*(.82+Math.floor(k/2)*.84)
    const px=Math.round(avatar.x+Math.cos(a)*42),py=Math.round(avatar.y+Math.sin(a)*39)
    const lift=flying(x.species)?altitude(avatar.lift||0):0
    const act=avatar.walking||lift>.18?'walk':'idle',dir=avatar.dir==='right'||avatar.dir==='left'?'side':avatar.dir
    ctx.save();ctx.translate(px,py)
    if(lift){ctx.fillStyle='#1b193958';ctx.beginPath();ctx.ellipse(0,0,8,3,0,0,Math.PI*2);ctx.fill();ctx.translate(0,-Math.round(lift*11))}
    if(avatar.dir==='left')ctx.scale(-1,1)
    drawPose(ctx,tinted(strip,traits.rgb),dir,act,Math.floor(t*1000/cadence(x.species,act))%8,-17,-30,34)
    if(traits.shimmer)sparkle(ctx,t,0,-15,34)
    ctx.restore()
  }
  const visiblePet=!['empty','fled'].includes(stage)
  for(const a of (visiblePet?[avatar,visitor]:[avatar]).sort((a,b)=>a.y-b.y)){
    const player=a===avatar,lift=!player&&flying(id)?altitude(a.lift||0):0
    const action=a.walking||lift>.18?'walk':'idle',x=Math.round(a.x),y=Math.round(a.y)
    ctx.fillStyle='#1b193958'
    ctx.beginPath();ctx.ellipse(x,y,player?10:size()*.29,3,0,0,Math.PI*2);ctx.fill()
    if(player){
      const clip=hero.motion.clips[a.dir+'-'+action]
      const [sx,sy]=clip.stops.find(k=>a.time%clip.length<k[2])||clip.stops[0]
      ctx.drawImage(sheet,sx,sy,32,42,x-16,y-40,32,42)
    }else{
      const s=Math.round(size()),side=['left','right'].includes(a.dir)
      const frame=Math.floor((lift?t*1000:a.time)/cadence(id,action))%8
      const rise=Math.round(s*lift*(.33+.035*Math.cos(frame*Math.PI/4)))
      ctx.save();ctx.translate(x,y-rise)
      if(a.dir==='left')ctx.scale(-1,1)
      const shownPet=collection[(stage==='follow'?ids[following]:stage==='tamed'?caught:0)-1]
      drawPose(ctx,shownPet?tinted(atlas,Math.floor(shownPet.seed/2048)):atlas,side?'side':a.dir,action,frame,-s/2,-s*.9,s)
      if(shownPet&&individual(shownPet.seed).shimmer)sparkle(ctx,t,0,-s*.4,s)
      ctx.restore()
      const top=y-rise-s+Math.round(Math.sin(t*4)*3)
      if(stage==='tamed'||stage==='feeding'){
        ctx.fillStyle='#ff6a86'
        for(const [j,line] of ['0110110','1111111','1111111','0111110','0011100','0001000'].entries()){
          for(let i=0;i<7;i++)if(line[i]==='1')ctx.fillRect(x+3*i-10,top-12+j*3,3,3)
        }
      }else if(stage!=='follow'){
        ctx.fillStyle='#382039';ctx.fillRect(x-5,top-10,10,14);ctx.fillRect(x-4,top+4,8,7)
        ctx.fillStyle='#ffdc77';ctx.fillRect(x-3,top-8,6,10);ctx.fillRect(x-2,top+5,4,4)
      }
    }
  }
  ctx.resetTransform()
  const n=Math.ceil(remaining),clock=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
  if($('clock').textContent!==clock)$('clock').textContent=clock
}
function loop(now){
  const dt=Math.min(.05,(now-(lastFrame||now))/1000)
  lastFrame=now
  if(loaded&&!leaving&&!paused&&visible&&!document.hidden){update(dt);paint()}
  requestAnimationFrame(loop)
}
await bs.ready
for(let i=0;i<3;i++){
  const btn=document.createElement('button')
  btn.textContent=bs.get('Farms/1/'+i).name
  btn.onclick=()=>{if(!expedition)select(i*5+1)}
  $('regions').append(btn)
}
for(let i=0;i<13;i++)$('hero').add(new Option(bs.get('GenesisCharacters/1/'+i).name,i))
bs.on(e=>{
  if(e.topic==='admin'&&pet)conditions()
  if(e.topic!=='final'||expedition)return
  strips.clear()
  if([key(id),heroKey()].includes(e.key))select(id,true)
  else if(e.key.startsWith('Wildlife/')){pickers();showParty()}
  else if(e.key.startsWith('Farm/'))conditions()
})
subscribeRules((topic,r)=>{
  if(writing||!recipe)return
  if(topic==='trial'&&r!==region)return
  if(topic==='party'){
    $('roster').replaceChildren()
    tuning=previewRules()
    const current=practiceParty()
    collection=current.collection;ids=current.ids
    following=current.slot
    party.splice(0,party.length,...current.members)
    if(loaded&&stage==='follow'&&(!tuning[16]||party[following]!==id))expedition?change('empty'):restart()
    showParty()
    return
  }
  readTrial()
  conditions()
  if(topic==='rules'&&loaded&&['wild','retry','approach','feeding'].includes(stage)){
    $('rolled').textContent='Dashboard updated · Existing visitor keeps its meal, timer and feed limit. Restart for the new visit.'
  }
})
readyToTravel()
const initial=bs.get(bs.selected)
select(initial?.collection==='Wildlife'?initial.id:1)
requestAnimationFrame(loop)
