import {DAY_TICKS,DROUGHT_MODE,fraction} from './production-rules.mjs?v=d04b8ba9a86d74f4'
import {realSeconds,dayLength} from './clock.mjs?v=d04b8ba9a86d74f4'
// Use the same game tick and pinned Base block as the HUD. The farm contract
// resolves its own climate for each future dawn, including season transitions.
const DAY=BigInt(DAY_TICKS)
const seasons=['Spring','Summer','Autumn','Winter']
const conditions=['Clear','Rain','Thunderstorm','Snow']
const date=c=>seasons[Number(c.season)]+' '+c.dayOfSeason
const two=x=>String(x).padStart(2,'0')

export async function readForecast(home,farm,frame){
  const {calendar,tick,blockTag}=frame
  const dawn=tick-calendar.dayBlock
  return Promise.all(Array.from({length:6},async(_,index)=>{
    const days=BigInt(index+1)
    try{
      const [next,w]=await home.worldAt(farm,dawn+DAY*days,{blockTag})
      if(next.dayIndex===calendar.dayIndex+days && next.dayBlock===0n && conditions[Number(w)])
        return {calendar:next,weather:Number(w)}
    }catch{
      // Leave only the unavailable day blank. Never substitute clear weather.
    }
    return null
  }))
}

function sprite(...parts){
  const paths=parts.map(([fill,d])=>'<path fill="#'+fill+'" d="'+d+'"/>').join('')
  return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges">'+paths+'</svg>')
}
const clouds=[
  ['334868','M2 8h2V6h4V4h2V2h7v2h2v3h3v2h1v5h-2v2H3v-2H1V9h1z'],
  ['93b1cf','M3 9h2V7h4V5h2V3h5v2h2v3h3v2h1v3h-2v2H4v-2H2v-3h1z'],
  ['e2f5fe','M3 10h2V8h4V6h2V4h5v2h2v3h2v2h-5V9h-4v3H7v1H3z'],
  ['fffcea','M11 4h5v2h-5zM5 8h4v2H5z'],
]
const icons=[
  sprite(['ffc247','M11 0h2v4h-2zM11 20h2v4h-2zM0 11h4v2H0zM20 11h4v2h-4zM3 3h2v2h2v2H5V5H3zM19 3h2v2h-2v2h-2V5h2zM3 19h2v-2h2v2H5v2H3zM17 17h2v2h2v2h-2v-2h-2z'],
    ['ef8d38','M9 5h6v2h2v2h2v6h-2v2h-2v2H9v-2H7v-2H5V9h2V7h2z'],
    ['ffdc59','M9 5h6v2h2v2h1v5h-2v2H8v-2H6V9h1V7h2z'],
    ['fff8b2','M9 7h5v2h-4v2H8V9h1z']),
  sprite(...clouds,['6ccbf7','M6 17h2v3H6v2H4v-3h2zM12 18h2v3h-2v2h-2v-3h2zM18 17h2v3h-2v2h-2v-3h2z'],
    ['d8faff','M6 17h2v2H6zM12 18h2v2h-2zM18 17h2v2h-2z']),
  sprite(...clouds,['5b769c','M2 12h4v-2h5V8h5v2h6v3h-2v2H4v-2H2z'],
    ['c87b2e','M12 10h6v2h-2v2h-1v1h3v2h-2v2h-2v2h-2v2H9v-3h1v-2H7v-3h2v-2h2v-2h1z'],
    ['ffed6e','M12 10h5v1h-2v2h-2v2h4v1h-2v2h-2v2h-2v2h-1v-3h1v-2H8v-2h2v-2h2z']),
  sprite(...clouds,['bdeefa','M5 17h2v2h2v2H7v2H5v-2H3v-2h2zM11 17h2v2h-2zM17 17h2v2h2v2h-2v2h-2v-2h-2v-2h2zM11 22h2v2h-2z'],
    ['fff','M5 19h2v2H5zM17 19h2v2h-2z']),
  sprite(['9fc2ed','M8 2h5v2h-2v7h2v2h2v2h7v2h-2v2h-2v2h-3v1H8v-2H5v-2H3v-3H2V8h2V5h2V3h2z'],
    ['fff5cd','M8 2h4v1h-2v8h2v2h2v2h6v2h-4v2H9v-2H6v-2H4V8h2V5h2zM17 3h2v2h2v2h-2v2h-2V7h-2V5h2zM21 10h2v2h-2z'])
]
export const weatherIcon=(weather,night=false)=>icons[night&&Number(weather)===0?4:Number(weather)]

function el(host,tag,cls,text){
  const node=document.createElement(tag)
  node.className=cls
  if(text!=null)node.textContent=text
  host.append(node)
  return node
}
function image(host,cls,src){
  const img=el(host,'img',cls)
  img.alt=''
  img.src=src
  return img
}

const notes=[
  'Check moisture on your plots.',
  'Rain waters crops and keeps troughs full all day. It does not accelerate growth.',
  'Storms water crops and keep troughs full all day.',
  'Snow does not provide water.'
]

// Reading by the maturity day also handles settings scheduled for tomorrow.
export async function weatherEffects(c,climate,day,blockTag){
  const key=day.calendar.dayIndex
  const modes=day.weather===3&&climate==='highlands'?[4,5]:[day.weather]
  const [ordinary,adapted,neglect]=await Promise.all([
    c.FarmBalance.productionRates(modes[0],key,{blockTag}),
    modes.length>1?c.FarmBalance.productionRates(modes[1],key,{blockTag}):null,
    c.FarmBalance.productionRates(DROUGHT_MODE,key,{blockTag})
  ])
  const line=([yieldBps,deathBps])=>fraction(Number(yieldBps))+' yield for survivors · '+fraction(Number(deathBps))+' loss risk.'
  return 'At maturity · '+line(ordinary)+(adapted?' Cold-adapted · '+line(adapted):'')+
    ' Drought or hunger leaves '+fraction(Number(neglect[0]))+' of that yield.'
}

export async function renderForecast(host,{state,rows,c,onClock,open}){
  const farm=state.journey.draws[2].equipped
  const place=rows.find(r=>r.collection==='Farms'&&String(r.id)===String(farm))
  let frame=state.live||state
  const banner=el(host,'div','forecast-now')
  if(place?.image)image(banner,'forecast-farm',place.image)
  const body=el(banner,'div','forecast-copy')
  el(body,'div','forecast-title',place?.name||'Your farm')
  const today=el(body,'div','forecast-date')
  const line=el(body,'div','forecast-line')
  const icon=image(line,'forecast-icon',weatherIcon(frame.weather,frame.calendar.night))
  const sky=el(line,'strong','forecast-sky')
  const until=el(body,'div','forecast-until')
  const heading=el(host,'div','forecast-heading')
  el(heading,'h3','','Next 6 days')
  el(heading,'small','','Dawn at 06:00 · ~'+dayLength(state.speed)+' per day')
  const grid=el(host,'div','forecast-grid')
  const tip=el(host,'div','forecast-tip')
  tip.setAttribute('aria-live','polite')
  const stamp=el(tip,'strong','gold')
  const note=el(tip,'p','')
  const retry=el(host,'button','secondary','Retry missing days')
  retry.type='button'
  retry.hidden=true
  retry.onclick=()=>open('forecast')
  let pick=0
  async function choose(day,button){
    const id=++pick
    for(const b of grid.children)b.setAttribute('aria-pressed',String(b===button))
    stamp.textContent=(button?date(day.calendar):'Today')+' · '+conditions[day.weather]
    note.textContent=notes[day.weather]
    try{
      const result=await weatherEffects(c,state.journey.garden.climate,day,day.blockTag??forecastBlock)
      if(pick===id)note.textContent+=' '+result
    }catch{if(pick===id)note.textContent+=' Yield data unavailable.'}
  }
  function update(next){
    const {calendar:cal,weather}=next
    const minutes=Number(cal.minuteOfDay),left=realSeconds(DAY-cal.dayBlock,state.speed)
    const src=weatherIcon(weather,cal.night)
    if(icon.getAttribute('src')!==src)icon.src=src
    sky.textContent=conditions[weather]
    today.textContent='Year '+cal.year+' · '+date(cal)+' · '+two(Math.floor(minutes/60))+':'+two(minutes%60)
    until.textContent='Next dawn in '+two(Math.floor(left/60))+':'+two(left%60)
    frame=next
  }
  let forecastBlock
  async function load(start){
    forecastBlock=start.blockTag
    choose(start,null)
    retry.hidden=true
    grid.replaceChildren()
    const status=el(grid,'p','muted','Reading the forecast…')
    status.setAttribute('role','status')
    const days=await readForecast(c.Homestead,farm,start)
    if(!grid.contains(status)||host.isConnected===false)return
    grid.replaceChildren()
    for(const [i,day] of days.entries()){
      const b=el(grid,'button','forecast-day')
      b.type='button'
      if(!day){
        b.disabled=true
        el(b,'span','','Day +'+(i+1))
        el(b,'span','','Unavailable')
        retry.hidden=false
        continue
      }
      b.setAttribute('aria-pressed','false')
      b.setAttribute('aria-label','Year '+day.calendar.year+' · '+date(day.calendar)+' · '+conditions[day.weather])
      el(b,'span','',date(day.calendar))
      image(b,'forecast-icon',weatherIcon(day.weather))
      el(b,'span','',day.weather===2?'Storm':conditions[day.weather])
      b.onclick=()=>b.getAttribute('aria-pressed')==='true'?choose(frame,null):choose(day,b)
    }
  }
  update(frame)
  onClock(next=>{
    const changed=next.calendar.dayIndex!==frame.calendar.dayIndex
    update(next)
    if(changed)void load(next)
  })
  await load(frame)
}
