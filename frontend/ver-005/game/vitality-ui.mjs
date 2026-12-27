import {hasBed} from './furniture.mjs'
import {renderDrink} from './beer-ui.mjs'
import {beerPlan} from './beer.mjs'
import {appetite,condition,foodIds,foodNames,foodKeys,serving,usefulUnits,roomId,roomName,nowSeconds,sleepRate,readVitals} from './vitality.mjs'

const show=n=>String(Math.round(n*100)/100)
const duration=seconds=>seconds>=3600?Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m':
  seconds>=60?Math.floor(seconds/60)+'m '+seconds%60+'s':seconds+'s'
const make=(box,tag,text,css)=>{
  const el=document.createElement(tag)
  if(css)el.className=css
  if(text!=null)el.textContent=text
  box.append(el)
  return el
}
function button(box,text,onclick,secondary=true){
  const b=make(box,'button',text,secondary?'secondary':'')
  b.type='button'
  b.onclick=onclick
  return b
}
const label=(v,i)=>i===0?'Stamina':'Satiety'
function meters(box){
  for(const i of [0,1]){
    const line=make(box,'span',null,'vital-meter')
    make(line,'span',null,'vital-icon')
    make(make(line,'span',null,'vital-track'),'i')
    make(line,'span',null,'vital-number')
  }
}
function paint(box,v,detail=false){
  const status=condition(v),numbers=[v.stamina,v.satiety]
  const lines=box.querySelectorAll('.vital-meter')
  for(let i=0;i<2;i++){
    const line=lines[i],current=numbers[i]/100,limit=v.rules[i]
    const warning=i?status.hunger!=='Fed':status.blocked||status.energy==='Tired'
    const value=detail?label(v,i)+' · '+show(current)+' / '+limit:String(Math.floor(current))
    const bar=line.querySelector('i')
    line.classList.toggle('warning',warning)
    bar.style.width=100*current/limit+'%'
    line.lastElementChild.textContent=value
  }
  return status
}
export function statusHud(v){
  const box=document.getElementById('vitals')
  if(!box)return
  box.hidden=!v
  if(!v)return
  if(!box.childElementCount){
    meters(box)
    make(box,'small')
  }
  const {energy,hunger}=paint(box,v)
  box.lastElementChild.textContent=v.sleeping?'Sleeping · Wake':[!['Energized','Rested'].includes(energy)&&energy,hunger!=='Fed'&&hunger].filter(Boolean).join(' · ')
  box.title='Stamina '+show(v.stamina/100)+' · Satiety '+show(v.satiety/100)+' · '+energy+' · '+hunger+(v.sleeping?' · Sleeping':'')
  box.setAttribute('aria-label','Character status · '+box.title)
}
export function satietyNote(v){
  const {floor,perHour}=appetite(v)
  if(!perHour)return 'No satiety loss over time.'
  if(!v.fresh&&v.satiety<=100*floor)return 'Passive loss has stopped at '+floor+' or below. Work may still use satiety.'
  const rate=show(perHour/100)
  return (v.fresh?'After equipping a character, satiety drops ':'Satiety drops ')+rate+' per real hour down to '+floor+', even during sleep.'
}
// Whole real hours preserve any fractional debit already on the clock.
export function awayPreview(v){
  const {floor,perHour}=appetite(v)
  if(!perHour||v.satiety<=100*floor)return ''
  const remaining=h=>show(Math.max(100*floor,v.satiety-h*perHour)/100)
  const intro=v.fresh?'Satiety from full once active':'Satiety without work or meals'
  return intro+' · 8h → '+remaining(8)+' · 24h → '+remaining(24)+' · 7d → '+remaining(168)
}
export function staminaNote(v,house,bed,now=nowSeconds()){
  if(v.sleeping){
    const time=v.fullAt?'Full in '+duration(Math.max(0,v.fullAt-now))+'.':'Fully rested.'
    return (v.houseDesign==null?'House #'+v.house:roomName(v.houseDesign))+' · '+time+' You stay asleep until you wake up or act.'
  }
  const r=v.rules,base=3600*condition(v).rate/(10000*(v.period??r[2]))
  const awake=v.fresh?'Equip a character to start the clock.':v.stamina===0?
    'Exhausted. Sleep or eat to recover.':'Awake · −'+show(base)+' stamina per real hour.'
  if(!bed)return awake+' Place a bed in this bedroom to sleep.'
  const speed=3600*sleepRate(r,house)/(10000*r[3])
  return awake+' '+roomName(house)+' · +'+show(speed)+' per real hour in bed.'
}
function stockOf(s,i){
  return i===3?s.goods[12]:s.journey.garden.stock[16+foodIds[i]-4000]
}
export function statusPanel(host,{v,house,houseToken,sceneId,rows,travel,submit,stock,preview,beer,bed=true,paused=false,practice=false}){
  const r=v.rules
  const box=make(host,'div',null,'vital-detail')
  meters(box)
  const st=paint(box,v,true)
  const effects=[]
  if(st.wear)effects.push(st.wear/100+'% less tool wear')
  if(st.extra)effects.push(st.extra/100+'% more stamina per action')
  if(st.blocked)effects.push('Rest or eat before opening new plots or pens. You can always care for your farm.')
  make(host,'strong',(v.sleeping?'Sleeping · ':'')+st.energy+' · '+st.hunger)
  if(effects.length)make(host,'small',effects.join(' · '),st.blocked?'warn':'muted')
  const home=roomId(house),asleep=v.sleeping
  const text=make(host,'p',staminaNote(v,house,bed),'study-note')
  const loss=make(host,'small',satietyNote(v),'muted')
  const controls=make(host,'div',null,'actions study-controls')
  const valid=()=>host.isConnected
  let pending=false
  const run=async(method,index,n)=>{
    if(!valid()||pending)return
    pending=true
    try{await submit(method,index,n)}
    catch(e){if(valid()){text.textContent=e.message;text.className='warn'}}
    finally{pending=false}
  }
  if(asleep)button(controls,'Wake up',()=>run('wake'),false)
  else if(bed&&sceneId===home)button(controls,'Sleep here',()=>run('sleep'),false)
  if(sceneId!==home&&(!asleep||v.house===houseToken))button(controls,bed?'Go to bed':'Go to bedroom',()=>travel(home),false)
  button(controls,'Visit tavern',()=>travel('tavern'))
  make(host,'small',practice?'Stamina and satiety use real time during practice. Skipping game ticks does not change them.':
    'Awake stamina loss and sleep continue offline. Work or eat to wake up.','muted')
  make(host,'h3','Food in your bag')
  const updateBeer=renderDrink(host,{rows,beer,paused,vitals:v,drink:()=>run('drinkBeer')})
  const list=make(host,'div',null,'vital-food')
  const limits=[]
  for(const [i,id] of foodIds.entries()){
    const available=stock(i)
    const food=serving(r,i),max=Math.min(Number(available),usefulUnits(v,i))
    limits.push(max)
    const item=make(list,'article')
    const row=rows.find(row=>row.collection==='Farm'&&Number(row.id)===id)
    if(row?.image){const icon=make(item,'img');icon.src=row.image;icon.alt=''}
    const details=make(item,'div')
    make(details,'strong',foodNames[i]+' × '+available)
    make(details,'small',[food.satiety&&'+'+food.satiety+' satiety',food.stamina&&'+'+food.stamina+' stamina'].filter(Boolean).join(' · ')||'Unavailable','muted')
    if(!max)continue
    let quantity=1
    if(max>1){
      const select=make(item,'select')
      select.setAttribute('aria-label',foodNames[i]+' portions')
      for(let n=1;n<=max;n++)make(select,'option','× '+n).value=n
      select.onchange=()=>{quantity=Number(select.value)}
    }
    button(item,'Eat',()=>run('eat',i,quantity),false)
  }
  make(host,'small','Eating consumes each item. Extra points above your maximum are lost. Get produce at the market or milk in the tavern.','muted')
  const learn=make(host,'details')
  make(learn,'summary','Stamina, work and sleep')
  const forecast=make(learn,'p',awayPreview(v),'study-note')
  forecast.hidden=!forecast.textContent
  make(learn,'p','Your wallet shares both bars across all characters and farms. Swapping equipment never refills them. Work costs extra stamina and can drain satiety to zero. Sleeping stops stamina loss, even at full stamina.','muted')
  const {floor,perHour}=appetite(v)
  if(floor!==r[41]||perHour!==r[40])make(learn,'p','After your next action, satiety will drop by '+show(r[40]/100)+' per real hour down to '+r[41]+'.','muted')
  const acts=['Plant','Water each plot','Harvest or clear','Feed by hand','Fill a trough','Open a plot or pen']
  acts.forEach((label,i)=>{
    const cost=r[i+15]
    make(learn,'p',label+' · −'+show(Math.ceil(cost*(10000+st.extra)/10000)/100)+' stamina · −'+show(Math.ceil(cost*r[21]/10000)/100)+' satiety','muted')
  })
  make(learn,'p','Below '+r[8]+' stamina, work costs '+r[12]/100+'% more energy. Below '+r[9]+' you need rest before expanding. At '+r[7]+' or higher, tool wear is reduced by '+r[11]/100+'% before rounding.','muted')
  make(learn,'p','Awake stamina loss rises to '+r[13]/100+'% of normal below '+r[10]+' satiety and '+r[14]/100+'% when empty. Hunger does not slow sleep.','muted')
  if(preview)button(learn,'Preview exhaustion in Editor',preview)
  return next=>{
    const current=paint(box,next,true)
    updateBeer?.(next)
    loss.textContent=satietyNote(next)
    forecast.textContent=awayPreview(next)
    forecast.hidden=!forecast.textContent
    if(text.className!=='warn')text.textContent=staminaNote(next,house,bed)
    if(!pending&&(next.fresh!==v.fresh||appetite(next).perHour!==perHour||appetite(next).floor!==floor||
      current.energy!==st.energy||current.hunger!==st.hunger||current.rate!==st.rate||next.sleeping!==asleep||
      limits.some((max,i)=>max!==Math.min(Number(stock(i)),usefulUnits(next,i)))||
      (next.stamina===100*r[0])!==(v.stamina===100*r[0])))return true
  }
}

export function liveStatus(host,ctx,sceneId){
  const {state:s,c,account,send,travel,rows}=ctx
  const homes=s.journey.draws[1],house=Number(homes.equipped),houseToken=Number(homes.equippedToken)
  const withDesign=v=>v?.sleeping?{...v,houseDesign:homes.designs[v.house]}:v
  const v=withDesign(s.vitals)
  const submit=async(method,i,n)=>{
    if(method==='drinkBeer')return send(await beerPlan(ctx,s.beer,method))
    const eating=method==='eat',resting=method==='sleep'
    const args=eating?[BigInt(foodIds[i]),BigInt(n),v.revision]:resting?[BigInt(houseToken),v.revision]:[]
    const title=eating?'Eat '+foodNames[i]:resting?'Sleep at home':'Wake up'
    const summary=eating?'Use '+n+' × '+foodNames[i]+' from your bag. Items are consumed immediately. Excess points are lost.':
      resting?'Sleep in '+roomName(house)+'. You stay asleep at full stamina. Crops and animals continue aging.':'Wake up and resume losing stamina over time.'
    const ok=await send({title,summary,steps:[{target:'Village',method,args}],
      validate:async()=>{
        const at={blockTag:await ctx.provider.getBlockNumber()}
        const next=await readVitals(c,account,at)
        if(!next||v.revision!==next.revision||v.sleeping!==next.sleeping||
          eating&&usefulUnits(next,i)<n)
          throw Error('Character status changed. Review again.')
      }})
    if(ok&&!eating)ctx.close()
  }
  const update=statusPanel(host,{v,house,houseToken,bed:hasBed(s.journey.interior?.decor,house),sceneId,rows,travel,submit,beer:s.beer,paused:s.trade,stock:i=>stockOf(s,i)})
  ctx.onClock(()=>{if(host.isConnected&&update(withDesign(s.vitals)))ctx.open('vitals')})
}
