import {foodNames,serving,routine} from './vitality.mjs?v=d04b8ba9a86d74f4'
import {beerTime,drinkBlock} from './beer.mjs?v=d04b8ba9a86d74f4'

// One wallet can have one order in effect. Times are real UTC seconds, not
// crop ticks, and each order keeps the recipe in force at the time of sale.
export const mealNames=['Bread','Omelette','Milk bun','Berry pie','Feast']
export const mealGoods=[4000,6000,6001,4006]
const labels=['wheat','egg','milk','strawberry']
export const menuDefaults=()=>[
  [[1,0,0,0],[2000,0,0,0],3600,1000],
  [[0,1,0,0],[0,3000,0,0],7200,1000],
  [[1,0,1,0],[0,0,800,0],21600,1000],
  [[1,0,0,1],[0,0,0,2500],10800,1000],
  [[3,1,0,1],[2000,3000,800,2500],10800,1000]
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
// Vitals are in hundredths, recovery and capacity in whole points.
export function usable(v,satiety,stamina){
  return [Math.min(satiety*100,v.rules[1]*100-v.satiety)/100,
    Math.min(stamina*100,v.rules[0]*100-v.stamina)/100]
}
export const recovery=(q,v)=>usable(v,...v.rules.slice(30+2*q.id,32+2*q.id))
const pair=([food,energy])=>'+'+food+' satiety · +'+energy+' stamina'
export const orderText=(q,v)=>{
  const base=mealNames[q.id]+' · '+duration(q.seconds)+' · '+benefits(q.buffs)
  if(!v)return base
  const points=recovery(q,v)
  const full=v.rules.slice(30+2*q.id,32+2*q.id)
  const lost=full.map((n,i)=>(100*n-Math.round(points[i]*100))/100)
  const unused=[lost[0]&&lost[0]+' satiety',lost[1]&&lost[1]+' stamina'].filter(Boolean)
  return base+' · '+(points.some(Boolean)?pair(points)+' now':'Effect only. No recovery.')+
    (unused.length?' · Unused at cap · '+unused.join(', '):'')+
    (routine(v).mealDue?(full[0]?' Counts as a meal.':' Does not count as a meal.'):'')+
    (v.sleeping?' Eating wakes you up.':'')
}
export const priceText=q=>q.price==null?'Insufficient market stock or service unavailable.':
  'Ingredients '+q.cost+' + service '+((Math.round(q.price*100)-Math.round(q.cost*100))/100)+' = '+q.price+' SEED'

// Recommend only when the player needs relief. The four effects are not
// interchangeable and are intentionally not converted to a made-up SEED value.
function cheapest(menu,v,balance,food,energy){
  if(!food&&!energy)return null
  let best=null
  for(const dish of menu){
    if(dish.price==null||dish.price>balance)continue
    const [f,e]=recovery(dish,v)
    if(Math.round(100*f)<food||Math.round(100*e)<energy)continue
    if(!best||dish.price<best.price||dish.price===best.price&&dish.seconds<best.seconds)best=dish
  }
  return best
}
const gap=(v,full)=>[Math.max(0,v.rules[full?1:10]*100-v.satiety),
  Math.max(0,v.rules[full?0:8]*100-v.stamina)]
export function relief(menu,v,balance=Infinity){
  return v?cheapest(menu,v,balance,...gap(v,false)):null
}
// A stored snack can be more useful than a second meal. At most one serving
// is compared here. No future purchase, effect value or resale value is assumed.
export function menuAdvice(menu,v,bag,balance=Infinity,now=currentSecond()){
  const missing=gap(v,true),low=gap(v,false)
  const full=cheapest(menu,v,balance,...missing)
  const target=low.some(Boolean)?low:missing
  const task=low.some(Boolean)?'clear hunger or fatigue':'fill both bars'
  let snack=''
  if(bag&&target.some(Boolean)){
    const enough=(s,e)=>s*100>=target[0]&&e*100>=target[1]
    for(const [i,name] of foodNames.entries()){
      if(!bag.stock[i])continue
      const {satiety,stamina}=serving(v.rules,i)
      if(enough(satiety,stamina)){snack=name;break}
    }
    const b=bag.beer
    if(!snack&&!drinkBlock(b,v,now)&&enough(b.rules[1],b.rules[2]))snack='Wheat Beer'
  }
  return {full,snack:snack?'One '+snack+' from your bag can '+task+'.':''}
}
// Small, original 16-pixel menu glyphs. Their order follows mealNames.
const dishIcons=[
  ['.....#####','...##ywwyy##','..#ywoyyooyy#','.#ywyooyyaoyy#','#ywoyyaoyyyoyo#','#yyooyyaoyyyyoy#','#oyyaoyyyyyyooo#','#oyyyyyyoooooaa#','.#oooooooaaaaa#','..#aaaaaaabb##','...#########'],
  ['......####','....##gggg##','..##wwyyyyww##','.#wwyyrrgyyyww#','#wwygryyyyyyyyw#','#woyyyyyyyooyyw#','#waoyyyoooyyoow#','.#waooooyyyoaw#','..#wwwwoooaww#','...#ssssssss#','....########'],
  ['.....######','...##wwwwww##','..#wwyoowwwyw#','.#wwwyowwwwyyw#','.#wywwwwyowwyy#','#wwyyywwwwyyyyo#','#wyyyyyyyyyyooo#','#oyyyyyyoooooao#','#oooooooaaaaaaa#','.##aaaaaaabbb##','...##########'],
  ['......#####','....##yyryy##','..##yypyypryy#','.#yyryypryypro#','#yryyrpoyyrryo#','#oyyooyyoyyooo#','#yoooooooaoaaa#','#arrrrrppprrpb#','.#pyppprrpppb#','..#aoyyyyyya#','...#########'],
  ['..........##.##','.........#ww#ww#','.....####.#www#','...##yyyo##ww#','..#oywwyyoow#','..#oyyyyoora#','.#gooyyyooaa#g#','#ggrroooaaabggg#','#wwggbaabbggrrw#','#wswwwggggwwwsw#','.#wssssssssssw#','..#ssssssssss#','...##########']
].map(lines=>{
  const palette={'#':'3c2430',y:'ffd474',o:'e28a3e',a:'b45129',b:'763132',w:'fff4c9',s:'a3cfbf',r:'f95557',p:'ab2447',g:'76b955'}
  let art=''
  lines.forEach((row,y)=>[...row].forEach((key,x)=>{
    if(palette[key])art+='<rect x="'+x+'" y="'+(y+Math.floor((16-lines.length)/2))+'" width="1" height="1" fill="#'+palette[key]+'"/>'
  }))
  return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">'+art+'</svg>')
})
function add(parent,tag,text='',cls=''){
  const item=document.createElement(tag)
  item.className=cls
  item.textContent=text
  parent.append(item)
  return item
}

function bagCompare(host,v,bag,openBag){
  const box=add(host,'details','','dish-bag')
  add(box,'summary','Compare food & beer')
  add(box,'small','Per serving at current levels. Prices include tax if you buy the ingredients. Using your own stock keeps your meal effect.')
  for(const [i,name] of foodNames.entries()){
    const {satiety,stamina}=serving(v.rules,i)
    const item=add(box,'div')
    add(item,'strong',name+' × '+bag.stock[i])
    add(item,'small',bag.prices[i]==null?'No quote':bag.prices[i]+' SEED')
    add(item,'small',pair(usable(v,satiety,stamina)),'dish-points')
  }
  const b=bag.beer
  if(b){
    const [wheat,food,energy,delay]=b.rules
    const item=add(box,'div')
    add(item,'strong','Wheat Beer × '+b.units)
    add(item,'small',bag.wheat==null?'No wheat quote':bag.wheat+' SEED in wheat')
    add(item,'small',pair(usable(v,food,energy)),'dish-points')
    add(item,'small',wheat+' wheat per cup · '+(b.next>currentSecond()?'Cooling down':delay?beerTime(delay)+' cooldown':'No cooldown'))
  }
  if(openBag){
    const button=add(box,'button','Food & rest','secondary')
    button.type='button'
    button.onclick=openBag
  }
}

// Use the same pinned menu snapshot for the comparison and the selected
// quote. The transaction builder checks the revision and total again.
export function renderMenu(host,{menu,meal,vitals,bag,openBag,balance,available=true,onBuy,refresh}){
  const box=add(host,'section','','dish-menu')
  const title=add(box,'header')
  const stats=add(title,'div','','meal-status')
  if(vitals){
    const {rules:r,satiety,stamina}=vitals
    add(stats,'span','Satiety '+satiety/100+'/'+r[1])
    add(stats,'span','Stamina '+stamina/100+'/'+r[0])
  }
  if(balance!=null)add(title,'strong',balance+' SEED')
  const {mealDue,restDue}=vitals?routine(vitals):{}
  const pick=available&&!meal&&!mealDue&&!restDue&&relief(menu,vitals,balance)
  if(meal)add(box,'small',effectText(meal),'study-note')
  const list=add(box,'div','','dish-list')
  const buttons=menu.map(q=>{
    const row=add(list,'button','','dish-row')
    row.type='button'
    const icon=add(row,'img')
    icon.alt=''
    icon.src=dishIcons[q.id]
    add(row,'strong',mealNames[q.id])
    add(row,'b',q.price==null?'Unavailable':q.price+' SEED')
    return row
  })
  const info=add(box,'div','','dish-info')
  info.setAttribute('aria-live','polite')
  const effect=add(info,'strong'),points=add(info,'small','','dish-points')
  const controls=add(box,'div','','actions study-controls')
  const order=add(controls,'button','Review order')
  const reload=add(controls,'button','Refresh','secondary')
  reload.type=order.type='button'
  reload.onclick=refresh
  const message=add(box,'small','','warn')
  message.setAttribute('role','status')
  message.hidden=true
  const recipe=add(box,'details','','dish-bag')
  add(recipe,'summary','Recipe & price')
  const stock=add(recipe,'small'),total=add(recipe,'small'),bonuses=add(recipe,'small')
  add(recipe,'small','One meal at a time. Effects use real time. Refresh for current prices and recovery.')
  if(vitals&&available){
    const {full,snack}=menuAdvice(menu,vitals,bag,balance)
    if(mealDue)add(recipe,'small','Meal due. Choose bag food or a dish with satiety. Beer does not count.','dish-hint')
    if(restDue)add(recipe,'small','Sleep due. Eating does not count as sleep.','dish-hint')
    if(snack&&!mealDue&&!restDue)add(recipe,'small',snack,'dish-hint')
    if(pick)add(recipe,'small',mealNames[pick.id]+' is the lowest-priced option for hunger or fatigue.','dish-hint')
    if(full&&!meal)add(recipe,'small','Lowest full refill · '+mealNames[full.id]+' · '+full.price+' SEED','dish-hint')
  }
  if(vitals&&bag)bagCompare(box,vitals,bag,openBag)
  let selected
  function show(q){
    selected=q
    message.hidden=true
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(menu[i]===q)))
    effect.textContent=[benefits(q.buffs),duration(q.seconds)].filter(Boolean).join(' · ')
    if(vitals){
      const [food,energy]=recovery(q,vitals)
      points.textContent=([food&&'+'+food+' satiety',energy&&'+'+energy+' stamina'].filter(Boolean).join(' · ')||'No recovery. Effect only.')+
        (vitals.sleeping?' Eating wakes you up.':'')
    }else points.hidden=true
    stock.textContent=mealNames[q.id]+' · '+ingredients(q.units)
    total.textContent=priceText(q)
    bonuses.textContent=orderText(q,vitals)
    const problem=meal?'Meal active':!available?'Equip a farm & house':q.price==null?'Unavailable':
      q.price>balance?'Not enough SEED':''
    order.disabled=!!problem
    order.textContent=problem||'Review · '+q.price+' SEED'
  }
  buttons.forEach((b,i)=>{b.onclick=()=>show(menu[i])})
  show(pick||menu.find(q=>q.price!=null&&(balance==null||q.price<=balance))||menu.find(q=>q.price!=null)||menu[0])
  order.onclick=async()=>{
    if(order.disabled)return
    const q=selected
    for(const control of [...buttons,order,reload])control.disabled=true
    try{await onBuy(q)}
    catch{message.hidden=false;message.textContent='Order unavailable. Check your SEED balance and refresh the menu.'}
    finally{for(const control of [...buttons,order,reload])control.disabled=false}
  }
}
