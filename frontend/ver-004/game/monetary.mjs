// Genesis 13. External balances are SEED. Settle in cents, never binary fractions.
const stock = [1600,400,800,240,500,80,220,1000,260,135,60,90,300,110,65,80,441,80,85,80,160,60,45,55,50,50,50]
const price = [4,6,7,9,8,25,11,5,9,18,42,26,8,20,37,34,10,37,21,26,11,27,33,33,30,39,46]
const demand = [600,250,400,200,300,100,200,500,200,100,50,75,250,100,50,50,400,75,100,80,100,60,50,50,50,50,50]
export const goodsIds = stock.map((_,i)=>i<16?4000+i:5984+i)
const dayNow = ()=>Math.floor(Date.now()/86400000)
const cents = x=>Math.round(x*100)
const valid = (v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max
const check = ok=>{if(!ok)throw new RangeError('Invalid market terms or insufficient stock.')}
export function defaultPlan(){
  return {schema:1,cap:240000,supply:77000,rateBps:75,activityBps:10000,target:13,
    cpiBps:10000,dayLimit:1000,taxBps:100,p2pBps:200,income:10000,
    shares:[7500,1000,500,500,500],pools:Object.fromEntries(goodsIds.map((id,i)=>
      ['Farm/1/'+id,{stock:stock[i],reserve:stock[i]*price[i]}]))}
}
export function updateMarket(m,p){
  if(!p)return m
  const v={...defaultPlan(),...p}
  check(valid(v.taxBps,9999)&&valid(v.p2pBps,9999)&&valid(v.rateBps,10000)&&valid(v.dayLimit,240000)
    &&valid(v.target,65535)&&v.target>0&&v.shares.length===5&&v.shares.every(x=>valid(x,10000))&&v.shares.reduce((a,b)=>a+b,0)===10000)
  for(const k of ['taxBps','rateBps','dayLimit','p2pBps','target'])m[k]=v[k]
  m.shares=[...v.shares]
  return m
}
export function createMarket(plan=globalThis.BS?.read?.('economy'),day=dayNow()){
  const m=updateMarket({cap:240000,supply:77000,market:0,ops:500,npc:2000,strategy:1500,unallocated:0,
    minted:0,burned:0,day,active:{},plots:{},pools:{},limit:0,spent:0,slot:-1},plan||defaultPlan())
  for(const [i,id] of goodsIds.entries()){
    const x=stock[i],y=x*price[i]
    m.pools[id]={stock:x,reserve:y,x,y,demand:demand[i],carry:0,bought:0,sold:0,need:0,paused:false}
  }
  return m
}
export function quote(m,id,side,units,now=Math.floor(Date.now()/1000)){
  const p=m.pools[id],buy=side==='buy'
  check(p&&(buy||side==='sell')&&valid(units)&&units>0&&(!buy||units<p.stock))
  const x=BigInt(p.stock), y=BigInt(cents(p.reserve)), q=BigInt(units)
  const g=buy?(y*q+x-q-1n)/(x-q):y*q/(x+q),t=(g*BigInt(m.taxBps)+9999n)/10000n
  const n=buy?g+t:g-t
  check(n>0n&&valid(Number(n))&&valid(Number(q+x)))
  return {gross:Number(g)/100,tax:Number(t)/100,total:Number(n)/100,deadline:now+120,
    limit:Number(buy?(n*102n+99n)/100n:n*98n/100n||1n)/100,
    impactBps:Number(q*10000n/(buy?x-q:x+q))}
}
export function revenue(m,amount){
  check(valid(cents(amount))&&Math.abs(cents(amount)/100-amount)<1e-7)
  m.unallocated=(cents(m.unallocated)+cents(amount))/100
}
export function trade(m,id,side,units,order){
  const r=quote(m,id,side,units),p=m.pools[id],buy=side==='buy'
  if(order)check(order.deadline>=Math.floor(Date.now()/1000)&&(buy?r.total<=order.limit:r.total>=order.limit))
  p.stock+=buy?-units:units
  p.reserve=(cents(p.reserve)+(buy?1:-1)*cents(r.gross))/100
  p[buy?'bought':'sold']+=units
  revenue(m,r.tax)
  return r
}
const count=(days,d)=>Object.keys(days[d]||{}).length
function settle(m,day){
  let farms=0,plots=0
  for(let i=1;i<=7;i++){farms+=count(m.active,day-i);plots+=count(m.plots,day-i)}
  m.activityBps=Math.min(10000,Math.floor(farms*10000/(7*m.target)))
  m.limit=Math.min(m.dayLimit,Math.floor((m.cap-Math.ceil(m.supply))*m.rateBps*m.activityBps/1e8))
  m.spent=0;m.slot=-1;m.day=day
  const a=cents(m.unallocated),b=m.shares.map(w=>Math.floor(a*w/10000))
  m.unallocated=(a-b.reduce((n,x)=>n+x,0))/100
  for(const [name,i,max] of [['npc',1,200000],['strategy',2,500000],['ops',3,Infinity]]){
    const add=Math.max(0,Math.min(b[i],max-cents(m[name])))
    b[0]+=b[i]-add
    m[name]=(cents(m[name])+add)/100
  }
  m.market=(cents(m.market)+b[0])/100
  m.burned=(cents(m.burned)+b[4])/100
  m.supply=(cents(m.supply)-b[4])/100
  for(const p of Object.values(m.pools)){
    const amount=Math.max(91,plots)*p.demand+p.carry
    p.carry=amount%700
    p.stock-=Math.max(0,Math.min(p.stock-p.x,Math.floor(amount/700)))
    if(Math.min(p.bought,p.sold)*100>(p.bought+p.sold)*30)p.paused=true
    p.bought=p.sold=0
    p.need=p.paused||p.stock*10<p.x||p.reserve*10<p.y?0:Math.max(0,Math.min(p.y*15,p.y*100-cents(p.reserve)))
  }
  for(const days of [m.active,m.plots])for(const d in days)if(+d<day-7)delete days[d]
}
function refill(m,slot){
  if(slot<=m.slot)return
  m.slot=slot
  const pools=Object.values(m.pools)
  let need=0
  for(const p of pools){
    p.due=p.paused||p.stock*10<p.x||p.reserve*10<p.y?0:Math.max(0,Math.min(p.need,p.y*100-cents(p.reserve)))
    need+=p.due
  }
  if(!need)return
  const fresh=Math.min(Math.floor(m.limit*(slot+1)/4)-m.spent,Math.floor(Math.max(0,need-cents(m.market))/100))
  m.spent+=fresh;m.minted+=fresh;m.supply=(cents(m.supply)+fresh*100)/100
  let cash=cents(m.market)+fresh*100, left=Math.min(need,cash)
  for(const p of pools)if(p.due){
    const delta=Math.floor(left*p.due/need)
    p.reserve=(cents(p.reserve)+delta)/100;p.need-=delta;cash-=delta;left-=delta;need-=p.due
  }
  m.market=cash/100
}
export function advance(m,farmId=0,day=dayNow(),plotId=0,slot=day===dayNow()?Math.floor(Date.now()/21600000)%4:0){
  check(valid(day)&&valid(slot,3))
  if(day<m.day)return m
  if(day>m.day)settle(m,day)
  refill(m,slot)
  if(farmId){
    ;(m.active[day]??={})[farmId]=true
    if(plotId!==null)(m.plots[day]??={})[farmId+'/'+plotId]=true
  }
  return m
}
