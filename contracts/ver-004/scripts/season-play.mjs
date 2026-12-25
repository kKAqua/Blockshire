// A separate closed-ledger crop load test, not a forecast of the annual budget.
// Start with developed land, one set of free tools and working capital. No grants,
// new issuance, refill, livestock, quests or land purchases during the test.
// Monetary outputs are integer hundredths of SEED. The decision model
// reprices pantry goods at opportunity cost, matches one seller per fill
// and picks crops using current quotes. It neither predicts future prices
// nor schedules precise wallet transactions or player travel. Its choices
// and user profiles are experiment inputs, not measured demand.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {cropWater,productPrices,toolPrices} from './economy-data.mjs'
import {currentMenu,releaseDefaults,pickServing,order,quote,waterToolAfterTap,seasonRule,consume} from './pilot-balance.mjs'
import {beerDefaults,drink,exert,fresh,recover,restore,vitalsDefaults} from './pilot-balance-vitals.mjs'

const cfg=JSON.parse(readFileSync(new URL('../config/genesis.dashboard.json',import.meta.url)))
const opening=[1600,400,800,240,500,80,300,824,260,135,60,90,300,110,65,80,441,80,85,80,160,60,45,55,50,50,50]
const demand=[600,250,400,200,300,100,200,500,200,100,50,75,250,100,50,50,400,75,100,80,100,60,50,50,50,50,50]
const prices=[...cfg.crops,...productPrices].map(c=>c.buyback)
const BPS=10000, COIN=100, DAY=43200, STEP=150, LIFE=864000
const zones=['plains','coast','highlands']
const zeros=()=>opening.map(()=>0)
const sum=a=>a.reduce((x,y)=>x+y,0)
const repeat=i=>i===6||i===12||i===13
const regionRoster=[0,1,2,0,1,2,0,1,2,0,1,2,0]
const houses=[0,1,0,2,0,0,1,0,1,0,0,1,0]
const modes=[
  {name:'grower',keep:1,foodBudget:50,maxBill:100,tripCost:2},
  {name:'collector',keep:10,foodBudget:24,maxBill:40,tripCost:4},
  {name:'diner',keep:0,foodBudget:75,maxBill:125,tripCost:0}
]
function integer(n,min,max) {
  assert.ok(Number.isSafeInteger(n)&&n>=min&&n<=max,'Value outside the scenario range')
  return n
}
// Weather is repeatable by game day and climate; trade order cannot change it.
function draw(seed,a,b) {
  let v=seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b)
  v=Math.imul(v^(v>>>16),0x7feb352d)
  v=Math.imul(v^(v>>>15),0x846ca68b)
  return ((v^(v>>>16))>>>0)/4294967296
}
function weather(seed,z,d) {
  const p=draw(seed,z,d),season=Math.floor(d/90)%4
  return p<.20?1:z!==2&&season===1&&p<.30?2:
    z===2&&p<.50||z===0&&season===3&&p<.45?3:0
}
function traits(id,z,h,i){
  const c=cfg.crops[i],hero=cfg.characters[id],bonus=cfg.special[id],tag=cfg.cropTags[i]
  const climate=c[zones[z]],base=Math.ceil(c.baseBlocks*climate/10)
  const rate=BPS+hero.growth+(z===1?hero.coastGrowth+cfg.farms[z].coastGrowth:0)
    +((tag&1)?bonus[0]:0)+((tag&2)?bonus[4]:0)+((tag&4)?bonus[6]:0)
  const water=Math.floor(cfg.wateringBps*(BPS+hero.firstWater+cfg.houses[h].firstWater)/BPS)
  return {i,z,base,rate,night:bonus[3],water,hardy:z===2&&climate===8}
}
function maturity(spec,start,duration,credit){
  let tick=start,remaining=duration*(BPS-credit)
  if(!spec.night)return start+Math.ceil(remaining/spec.rate)
  while(remaining>0){
    const rate=spec.rate+(tick%900>=450?spec.night:0)
    const steps=Math.min(Math.ceil(remaining/rate),450-tick%450)
    tick+=steps;remaining-=steps*rate
  }
  return tick
}
function plant(spec,now,expiry=now+LIFE,second=false){
  const duration=second?Math.ceil(spec.base*1.25):spec.base
  return {spec,duration,start:now,expiry,second,wet:now,checked:now,watered:false,
    ripe:maturity(spec,now,duration,0),damaged:false,dead:false}
}
// This advances through unattended days too. Drought stops at maturity, age does not.
function advanceBed(p,now,seed) {
  if(now>=p.expiry)p.dead=true
  const last=Math.min(now,p.ripe)
  while(!p.dead&&p.checked<last){
    const d=Math.floor(p.checked/900),end=Math.min(last,(d+1)*900)
    const mode=weather(seed,p.spec.z,d)
    if(mode===1||mode===2)p.wet=end
    else {
      if((end-p.wet)*2>=p.duration)p.damaged=true
      if((end-p.wet)*4>=3*p.duration)p.dead=true
    }
    p.checked=end
  }
}
function yieldUnits(p,id,key,seed){
  if(p.dead)return 0
  const {z,i,hardy}=p.spec,m=weather(seed,z,Math.floor(p.ripe/900))
  const mode=m<3?m:z===0?3:hardy?5:4
  if(draw(seed,key,p.ripe)<[0,0,.05,.08,.03,0][mode])return 0
  const expected=cfg.crops[i].units*[1,1.2,.7,.6,.75,1.2][mode]*(p.damaged ? .75 : 1)
  return Math.floor(expected+draw(seed+1,key,p.ripe))+(draw(seed+2,key,p.ripe)<cfg.special[id][1]/BPS?1:0)
}

// Whole-SEED listings, single seller-side fee rounded up to cents. A posted
// price that fails either party's limit leaves the order unmatched.
export function matchListing(ask,units,limit,feeBps=200) {
  integer(ask,1,1000000);integer(units,1,100000);integer(limit,0,Number.MAX_SAFE_INTEGER)
  integer(feeBps,1,BPS-1)
  if(Math.ceil(ask*feeBps/COIN)>=ask*COIN)return null
  const paid=ask*COIN*units,fee=Math.ceil(ask*units*feeBps/COIN)
  return paid<=limit&&paid>fee ? {paid,fee,proceeds:paid-fee} : null
}

export function simulateSeason({
  days=14,seed=2312,sessions=2,farms=1,plots=9,peerTrade=true,workingCapital=500,hours,
  feastUnits=releaseDefaults.feastUnits,feastSeconds=currentMenu.seconds[4],marketFeeBps=200
}={}) {
  integer(days,1,360);integer(seed,0,0xffffffff);integer(sessions,1,3)
  integer(farms,1,3);integer(plots,1,9);integer(workingCapital,0,1000000)
  if(hours!==undefined)integer(hours,1,6)
  integer(feastSeconds,60,86400);integer(marketFeeBps,1,BPS-1)
  assert.equal(typeof peerTrade,'boolean')
  assert.ok(Array.isArray(feastUnits)&&feastUnits.length===4&&
    [...feastUnits].every(n=>Number.isInteger(n)&&n>=0&&n<=20)&&sum(feastUnits)>0)
  const plan={...currentMenu,seconds:currentMenu.seconds.with(4,feastSeconds)}
  const menu={plan,rules:vitalsDefaults,raw:true,shopFood:true,meals:true,
    tax:100,margin:1000,feastUnits,beer:beerDefaults,pantry:55}
  const x=opening.slice(),y=x.map((stock,i)=>stock*prices[i]*COIN)
  const gathered=zeros(),used=zeros(),sold=zeros(),bought=zeros(),served=zeros()
  const carry=zeros(),rot=zeros(),local=zeros(),spoil=zeros()
  const stats={sown:0,harvests:0,crossDay:0,offlineRipe:0,secondHarvests:0,
    strawberries:0,secondStrawberries:0,cleared:0,manualWater:0,waterBlocked:0,
    actions:0,tired:0,peerFills:0,peerUnits:0,peerPaid:0,peerFees:0,officialFees:0,
    beer:0,raw:0,menu:[0,0,0,0,0],mealPaid:0,menuFees:0,seeds:0,tools:0}
  const wallets=regionRoster.map((z,id)=>{
    const fields=Array.from({length:farms},(_,k)=>{
      const region=(z+k)%3,h=k===0?houses[id]:0
      const specs=cfg.crops.map((_,i)=>traits(id,region,h,i)).filter(c=>c.base)
      return Array.from({length:plots},(_,n)=>({key:id*27+k*9+n,specs,p:null,busy:-1}))
    }).flat()
    const profile=modes[(id+Math.floor(id/3))%3]
    return {id,fields,f:{fields:fields.length},state:fresh(),house:houses[id],
      policy:{...menu,...profile},cash:workingCapital*COIN,bag:zeros(),ask:zeros(),
      at:0,well:10800,can:100,sickle:100,charge:0,beer:0,until:0,meal:-1,
      hours:hours??(id<7?2:4),elapsed:0,active:0}
  })
  const openingCash=sum(y)+sum(wallets.map(w=>w.cash))
  assert.equal(sum(y),73000*COIN)
  const receipts=()=>stats.peerFees+stats.officialFees+stats.menuFees+stats.tools+stats.seeds
  const active=(w,id,tick)=>(w.meal===id||w.meal===4)&&tick*2<w.until
  function work(w,id) {
    if(w.state.stamina<100*vitalsDefaults[8])stats.tired++
    assert.ok(exert(w.state,id))
    stats.actions++
  }
  function tool(w,key,token) {
    if(w[key]>0)return true
    const price=COIN*toolPrices[token]
    if(w.cash<price)return false
    w.cash-=price;stats.tools+=price;w[key]=100
    return true
  }
  function water(w,p,tick) {
    const sky=weather(seed,p.spec.z,Math.floor(tick/900))
    if(sky===1||sky===2)return
    if(p.watered&&(tick-p.wet)*4<p.duration)return
    const need=cropWater[p.spec.i]
    const missing=w.charge<need ? cfg.can.uses-w.charge : 0
    const draw=missing*10800*cfg.can.costBps/BPS/cfg.can.uses
    const cost=draw-(active(w,1,tick)?Math.floor(draw*plan.effects[1]/BPS):0)
    if(cost>w.well){stats.waterBlocked++;return}
    if(!tool(w,'can',7002))return
    w.well-=cost; w.charge+=missing-need
    const wear=(1-cfg.special[w.id][5]/BPS)*(active(w,0,tick)?1-plan.effects[0]/BPS:1)*
      (w.state.stamina>=100*vitalsDefaults[7]?1-vitalsDefaults[11]/BPS:1)
    w.can=waterToolAfterTap(w.can,wear)
    if(!w.can)w.charge=0
    if(!p.watered){
      const credit=p.spec.water+(active(w,2,tick)?plan.effects[2]:0)
      p.ripe=Math.max(tick,maturity(p.spec,p.start,p.duration,credit))
    }
    p.wet=tick;p.watered=true;stats.manualWater++;work(w,1)
  }
  // Self-supply first. Look for one fully matching posted lot, then fall
  // back to a fresh official quote for only the remaining quantity.
  function take(w,i,count) {
    const own=Math.min(count,w.bag[i]),units=count-own
    w.bag[i]-=own
    if(!units)return
    const fallback=quote(x[i],y[i],units,true,menu.tax)
    assert.ok(fallback&&fallback.net<=w.cash)
    if(peerTrade){
      let best
      for(const seller of wallets){
        if(seller===w||seller.bag[i]<units||!seller.ask[i])continue
        const bid=matchListing(seller.ask[i],units,fallback.net,marketFeeBps)
        if(bid&&(!best||bid.paid<best.bid.paid))best={seller,bid}
      }
      if(best){
        const {seller,bid}=best
        seller.bag[i]-=units;seller.cash+=bid.proceeds;w.cash-=bid.paid
        stats.peerFills++;stats.peerUnits+=units;stats.peerFees+=bid.fee;stats.peerPaid+=bid.paid
        return
      }
    }
    x[i]-=units;y[i]+=fallback.gross;w.cash-=fallback.net
    stats.officialFees+=fallback.tax;bought[i]+=units
  }
  // Count one decision per visit tick where this player needs food or
  // stamina and is not already under a meal. Split stock vs willingness.
  const feast={opportunities:0,short:0,lowCash:0,priceLimit:0,passed:0,paid:0,bills:0}
  function dine(w,tick,end){
    const now=tick*2
    const needs=w.state.satiety<100*vitalsDefaults[10]||
      (tick<end&&w.state.stamina<100*vitalsDefaults[8])
    if(!needs)return
    const choice=(source,qty)=>pickServing(w,w.policy,x,y,opening,now,(end-tick)*2,source,qty)
    let d=choice(-1,0)
    // A stored unit is worth its forgone proceeds; even an empty cash
    // balance can cover a snack from the pantry or beer from spare wheat.
    for(const i of [0,1,4,6]){
      if(!w.bag[i])continue
      const candidate=choice(i,w.bag[i])
      if(candidate&&(!d||candidate.rate<d.rate))d=candidate
    }
    if(now>=w.until){
      feast.opportunities++
      const t=order(x,y,4,menu.margin,opening,feastUnits)
      if(!t)feast.short++
      else if(t.bill>w.cash-55*COIN)feast.lowCash++
      else if(t.bill>w.policy.maxBill*COIN)feast.priceLimit++
      else if(d?.kind==='meal'&&d.id===4){feast.paid++;feast.bills+=t.bill}
      else feast.passed++
    }
    if(!d)return
    if(d.kind==='meal'){
      const {ticket,id}=d
      ticket.items.forEach((i,j)=>{
        x[i]-=ticket.units[j];y[i]+=ticket.costs[j];served[i]+=ticket.units[j]
      })
      stats.menu[id]++;stats.mealPaid+=ticket.bill;stats.menuFees+=ticket.fee
      w.cash-=ticket.bill;w.meal=id;w.until=now+plan.seconds[id]
      restore(w.state,id+4)
    }else if(d.kind==='shop'||d.kind==='own'){
      take(w,d.i,d.n);used[d.i]+=d.n;stats.raw+=d.n;restore(w.state,d.food,d.n)
    }else{
      assert.equal(d.kind,'beer')
      take(w,0,beerDefaults[0]);used[0]+=beerDefaults[0]
      w.beer++;stats.beer++;assert.ok(drink(w,now))
    }
  }
  function store(w,i,units){
    w.bag[i]+=units;gathered[i]+=units
    const qty=w.bag[i]-w.policy.keep
    const offer=qty>0?quote(x[i],y[i],qty,false,menu.tax):null
    if(offer){
      w.bag[i]-=qty;x[i]+=qty;y[i]-=offer.gross;w.cash+=offer.net
      sold[i]+=qty;stats.officialFees+=offer.tax
    }
    // Retained lots can be repriced on harvest. Keep asks in whole SEED.
    w.ask[i]=Math.max(1,Math.round(y[i]/x[i]/COIN))
  }
  function select(w,field,tick){
    let best,high=0
    for(const s of field.specs){
      const c=cfg.crops[s.i]
      if(w.cash<c.seedCost*COIN)continue
      const rounds=repeat(s.i)?2:1
      const gross=quote(x[s.i],y[s.i],rounds*c.units,false,menu.tax)?.net??0
      const net=gross-(c.seedCost+rounds)*COIN
      // Two full yields per repeat seed, without requiring either to fit
      // in the remaining session. Divide earnings by time before applying preference.
      const time=s.base*(rounds===2?2.25:1)/s.rate
      const score=net*(.65+.7*draw(seed+field.key,tick,s.i))/time
      if(score>high){high=score;best=s}
    }
    return best
  }
  function visit(w,tick,end,day,first) {
    const dt=tick-w.at
    const sleeping=first&&day>0&&tick%DAY===0&&draw(seed+99,w.id,day)<.7
    recover(w.state,dt*2,sleeping,w.house)
    w.elapsed+=dt;w.well=Math.min(10800,w.well+dt)
    dine(w,tick,end)
    for(const f of w.fields){
      const p=f.p
      if(p){
        advanceBed(p,tick,seed)
        if(p.dead||tick>=p.ripe){
          if(!tool(w,'sickle',7006))continue
          const n=yieldUnits(p,w.id,f.key,seed)
          w.sickle--;f.p=null;work(w,2)
          if(n){
            store(w,p.spec.i,n);stats.harvests++
            if(f.busy!==day){f.busy=day;w.active++}
            if(Math.floor(p.start/DAY)<day)stats.crossDay++
            if(first&&w.at<p.ripe&&p.ripe<=tick)stats.offlineRipe++
            if(p.second)stats.secondHarvests++
            if(p.spec.i===6){
              stats.strawberries+=n
              if(p.second)stats.secondStrawberries+=n
            }
            if(!p.second&&repeat(p.spec.i))f.p=plant(p.spec,tick,p.expiry,true)
          }else stats.cleared++
        }
      }
      if(!f.p&&tick<end){
        const spec=select(w,f,tick)
        if(!spec)continue
        const cost=cfg.crops[spec.i].seedCost*COIN
        w.cash-=cost;stats.seeds+=cost;stats.sown++
        work(w,0);f.p=plant(spec,tick)
      }
      if(f.p)water(w,f.p,tick)
    }
    w.at=tick
  }
  const busy=[]
  for(let day=0;day<days;day++){
    for(const w of wallets)w.active=0
    for(let session=0;session<sessions;session++){
      const at=day*DAY+session*DAY/sessions
      for(let t=0;t<=(hours??4)*1800/sessions;t+=STEP){
        // Rotate priority daily. No wallet gets extra elapsed time per plot.
        for(let k=0;k<13;k++){
          const w=wallets[(k+day)%13],duration=w.hours*1800/sessions
          if(t<=duration)visit(w,at+t,at+duration,day,t===0)
        }
      }
    }
    busy.push(sum(wallets.map(w=>w.active)))
    const population=Math.max(91,sum(busy.slice(-7)))
    for(let i=0;i<x.length;i++){
      const seasonal=seasonRule(i)
      const result=consume(Math.max(0,x[i]-opening[i]),population,demand[i],
        seasonal[Math.floor((day+1)*DAY/81000)%4],seasonal[4],carry[i],rot[i])
      carry[i]=result.carry;rot[i]=result.remainder
      x[i]-=result.village+result.spoil;local[i]+=result.village;spoil[i]+=result.spoil
      const stored=sum(wallets.map(w=>w.bag[i]))
      assert.equal(opening[i]+gathered[i],x[i]+stored+used[i]+served[i]+local[i]+spoil[i])
      assert.equal(x[i],opening[i]+sold[i]-bought[i]-served[i]-local[i]-spoil[i])
      assert.ok(x[i]>0&&y[i]>0)
    }
    assert.ok(wallets.every(w=>w.cash>=0&&w.well>=0&&w.bag.every(n=>n>=0)))
    assert.equal(openingCash,sum(y)+sum(wallets.map(w=>w.cash))+receipts())
  }
  const held=wallets.map(w=>sum(w.bag)),funds=wallets.map(w=>w.cash)
  const profiles=modes.map(mode=>{
    const group=wallets.filter(w=>w.policy.name===mode.name)
    return {name:mode.name,wallets:group.length,held:sum(group.map(w=>sum(w.bag))),cash:sum(group.map(w=>w.cash))}
  })
  assert.equal(stats.menu[4],feast.paid)
  assert.equal(feast.opportunities,feast.paid+feast.short+feast.lowCash+feast.priceLimit+feast.passed)
  return {days,seed,sessions,hours:hours??'7x2+6x4',feast,farms,plots,peerTrade,workingCapital,feastUnits,feastSeconds,marketFeeBps,
    wallets:wallets.length,land:13*farms*plots,meanActive:sum(busy)/days,...stats,
    profiles,elapsedTicks:wallets.map(w=>w.elapsed),village:sum(local),spoil:sum(spoil),
    openingCash,endingCash:sum(funds),reserves:sum(y),treasury:receipts(),
    harvested:sum(gathered),stored:sum(held),foodUnits:sum(used),mealUnits:sum(served),
    stockChange:sum(x)-sum(opening),officialBought:sum(bought),officialSold:sum(sold)}
}
// Cases 2 and 3 vary only the ability to trade. Extra farms require
// hypothetical later-generation supply. They are not an issuance proposal.
const archivedCases={
  single:{sessions:1},split:{sessions:2},noPeer:{sessions:2,peerTrade:false},threeVisits:{sessions:3},
  twoFarms:{farms:2},threeFarms:{farms:3},
  regularTrial:{feastUnits:[4,2,0,1],feastSeconds:10800},
  long:{farms:3,sessions:1,hours:6},
  longTrial:{farms:3,sessions:1,hours:6,feastUnits:[4,2,0,1],feastSeconds:10800},
  lightSingle:{feastUnits:[3,1,0,1],feastSeconds:10800},
  middleSingle:{feastUnits:[4,1,0,1],feastSeconds:10800},
  longMiddle:{farms:3,sessions:1,hours:6,feastUnits:[4,1,0,1],feastSeconds:10800},
  basic3h:{farms:3,sessions:1,hours:6,feastSeconds:10800},
  trial6h:{farms:3,sessions:1,hours:6,feastUnits:[4,2,0,1],feastSeconds:21600},
  longLight:{farms:3,sessions:1,hours:6,feastUnits:[3,1,0,1],feastSeconds:10800}
}
// Pin the historical split-session report even when the live recipe changes.
export const cases={release:{},...Object.fromEntries(Object.entries(archivedCases).map(([k,v])=>
  [k,{feastUnits:[1,1,1,1],feastSeconds:21600,...v}]))}
export function stressCase(name,paths=24){
  assert.ok(Object.hasOwn(cases,name))
  integer(paths,1,100)
  const runs=Array.from({length:paths},(_,i)=>simulateSeason({...cases[name],seed:2312+7919*i}))
  const median=fn=>runs.map(fn).sort((a,b)=>a-b)[Math.floor((paths-1)/2)]
  const total=fn=>sum(runs.map(fn))
  const summary={name,paths,days:runs[0].days,land:runs[0].land}
  for(const key of ['meanActive','harvests','crossDay','offlineRipe','secondHarvests','strawberries',
      'secondStrawberries','tired','cleared','peerFills','peerPaid','peerFees','waterBlocked','stored']){
    summary[key]=median(r=>r[key])
  }
  summary.menu=Array.from({length:5},(_,i)=>total(r=>r.menu[i]))
  // Treatment effects on sales, meal inputs and fees must use totals over
  // the same paths; never multiply a median path's bill by all diners.
  summary.totalOrders=sum(summary.menu)
  for(const key of ['mealPaid','menuFees','mealUnits','beer','raw','tools']){
    summary['total'+key[0].toUpperCase()+key.slice(1)]=total(r=>r[key])
  }
  summary.feast=Object.fromEntries(Object.keys(runs[0].feast).map(key=>[key,total(r=>r.feast[key])]))
  summary.sellingPaths=runs.filter(r=>r.feast.paid>0).length
  return summary
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [count='24',...names]=process.argv.slice(2)
  for(const name of names.length?names:Object.keys(cases))
    console.log(JSON.stringify(stressCase(name,Number(count))))
}
