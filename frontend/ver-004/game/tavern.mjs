// One wallet can have one order in effect. Times are real UTC seconds, not
// crop ticks, and each order keeps the recipe in force at the time of sale.
export const mealNames=['Bread','Omelette','Milk bun','Berry pie','Feast']
export const mealGoods=[4000,6000,6001,4006]
const labels=['wheat','egg','milk','strawberry']
export const menuDefaults=()=>[
  [[1,0,0,0],[2500,0,0,0],21600,1000],
  [[0,1,0,0],[0,2000,0,0],21600,1000],
  [[1,0,1,0],[0,0,400,0],21600,1000],
  [[1,0,0,1],[0,0,0,1000],21600,1000],
  [[1,1,1,1],[2500,2000,400,1000],21600,1000]
]
export const currentSecond=()=>Math.floor(Date.now()/1000)
export const activeMeal=(meal,now=currentSecond())=>meal?.until>now?meal:null
export const mealBonus=(meal,i)=>activeMeal(meal)?.buffs[i]??0
// Snapshot the chance at the feeding action. Animation time cannot alter it.
export function feedPercent(visit,meal,now=currentSecond()){
  const n=activeMeal(meal,now)?.tame
  if(!Number.isInteger(n)||n<=0||n>3000)return visit.percent
  const multiplier=Math.floor(visit.tamingMultiplier*(10000+n)/10000)
  return Math.min(10000,Math.floor(visit.chance*multiplier/10000))/100
}
export const drawCost=(cost,meal)=>cost-Math.floor(cost*mealBonus(meal,1)/10000)
export const ingredients=units=>units.map((n,i)=>n?n+' × '+labels[i]:'').filter(Boolean).join(' · ')
export const benefits=([wear,well,growth,tame])=>[
  wear&&wear/100+'% less can & bucket wear',
  well&&well/100+'% less well water',
  growth&&'+'+growth/100+'% crop progress on first watering',
  tame&&'+'+tame/100+'% relative taming chance'
].filter(Boolean).join(' · ')
const duration=t=>t%3600===0?t/3600+'h':t%60===0?t/60+'m':t+'s'
export const effectText=meal=>mealNames[meal.id]+' · '+benefits(meal.buffs)+' · Until '+new Date(meal.until*1000).toLocaleString()
export const orderText=(q,vitals)=>{
  const r=vitals?.rules,i=30+2*q.id
  const food=r&&(r[i]||r[i+1])?' · +'+r[i]+' satiety, +'+r[i+1]+' stamina now':''
  return mealNames[q.id]+' · '+duration(q.seconds)+' · '+benefits(q.buffs)+food
}
export const priceText=q=>q.price==null?'Insufficient market stock or service unavailable.':
  'Ingredients '+q.cost+' + service '+((Math.round(q.price*100)-Math.round(q.cost*100))/100)+' = '+q.price+' SEED'

// Reuse the existing pixel panel controls on mobile and desktop. Only
// the currently selected dish takes up vertical space in the tavern.
export function renderMenu(host,{menu,meal,vitals,available=true,onBuy,refresh}){
  const add=(parent,tag,text,cls='')=>{
    const item=document.createElement(tag)
    item.className=cls
    item.textContent=text
    parent.append(item)
    return item
  }
  const line=(text,cls='muted')=>add(host,'p',text,cls)
  add(host,'h3','Tavern menu')
  if(meal)line(effectText(meal),'study-note')
  line('One meal at a time. Ingredients come from the market. Effects last in real time.')
  const controls=add(host,'div','','actions study-controls')
  const select=add(controls,'select','')
  select.setAttribute('aria-label','Choose a meal')
  for(const q of menu){
    const name=mealNames[q.id]
    add(select,'option',name+(q.price==null?' · unavailable':' · '+q.price+' SEED')).value=String(q.id)
  }
  const info=line('','study-note'),stock=line(''),total=line('')
  info.setAttribute('aria-live','polite')
  const buttons=add(host,'div','','actions study-controls')
  const order=add(buttons,'button','Review order')
  const reload=add(buttons,'button','Refresh menu','secondary')
  reload.type=order.type='button'
  reload.onclick=refresh
  let selected=menu.findIndex(q=>q.price!=null)
  select.selectedIndex=Math.max(0,selected)
  function show(){
    selected=select.selectedIndex
    const q=menu[selected]
    info.textContent=orderText(q,vitals)
    stock.textContent=ingredients(q.units)
    total.textContent=priceText(q)
    order.disabled=!!meal||q.price==null||!available
    order.textContent=meal?'Meal active':!available?'Equip a farm & house':q.price==null?'Unavailable':'Review · '+q.price+' SEED'
  }
  select.onchange=show
  show()
  order.onclick=async()=>{
    if(order.disabled)return
    const q=menu[selected]
    select.disabled=order.disabled=true
    try{await onBuy(q)}
    catch{total.textContent='Order unavailable. Check your SEED balance and refresh the menu.'}
    finally{select.disabled=order.disabled=false}
  }
}
