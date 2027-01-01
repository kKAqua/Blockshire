import {getDesign as styleOf} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {registered as styleList} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
// Farm #5000–5010 are stackable vouchers. An adopted animal has its own
// permanent serial and expiry, including when it is sold or leaves the pen.
import {realSeconds} from './clock.mjs?v=d04b8ba9a86d74f4'
const unit=10n**18n, pageSize=8n
const check=(ok,reason='Animal details changed. Refresh to review them again.')=>{if(!ok)throw Error(reason)}
const same=(x,y)=>typeof x==='string'&&typeof y==='string'&&x.toLowerCase()===y.toLowerCase()
const present=address=>/^0x[0-9a-f]{40}$/i.test(address)&&BigInt(address)!==0n
const step=(method,...args)=>({target:'RoundPolicy',method,args})
const location=(s,p)=>'Pen '+(s+1)+' · spot '+(p+1)
const full=n=>typeof n==='bigint'&&n>0n&&n%unit===0n
const price=n=>String(n/unit)+(n%unit?'.'+String(n%unit).padStart(18,'0').replace(/0+$/,''):'')+' SEED'
const dataFor=(ctx,breed)=>ctx.rows.find(r=>r.collection==='Farm'&&Number(r.id)===5000+breed)
const title=(ctx,item)=>(styleOf(12,item.voucher)?.name||dataFor(ctx,item.breed)?.name||'Animal')+' #'+item.id
const stages=['Healthy','Hungry','Production paused','Critical','Dead']
const validSpot=n=>Number.isSafeInteger(n)&&n>=0&&n<=2
const unsigned=x=>typeof x==='bigint'&&x>=0n&&x<1n<<256n
export const supportsAnimals=c=>typeof c?.RoundPolicy?.animalView==='function'
export const supportsAnimalBuyback=c=>supportsAnimals(c)&&typeof c?.OfficialStore?.animalQuote==='function'
export function lifetime(ticks,speed){
  const t=realSeconds(ticks,speed)
  return [Math.floor(t/86400)+'d',Math.floor(t/3600)%24+'h',Math.floor(t/60)%60+'m',t%60+'s']
    .filter(n=>n[0]!=='0').slice(0,2).join(' ')||'0s'
}
export async function voucherStep(ctx,slot,position,breed,id=5000+breed){
  const {c,a,account}=ctx
  check(validSpot(slot)&&validSpot(position)&&Number.isInteger(breed)&&breed>=0&&breed<=10)
  check(id===5000+breed||styleOf(12,id)?.base===5000+breed)
  const life=await c.RoundPolicy.maxLifespan(5000+breed)
  check(life>0n&&life<1n<<32n&&present(a.RoundPolicy))
  const payload='0x'+[slot,position,life].map(n=>n.toString(16).padStart(64,'0')).join('')
  return {life,step:{target:'Farm',method:'safeTransferFrom',args:[account,a.RoundPolicy,id,1n,payload]}}
}

async function snapshot(ctx){
  const height=await ctx.provider.getBlockNumber()
  check(Number.isSafeInteger(height)&&height>0)
  const at={blockTag:height}
  const [tick,speed]=await Promise.all([ctx.c.Homestead.gameTick(at),ctx.c.RoundPolicy.speed(at)])
  check(unsigned(tick)&&speed>0n&&speed<=100n)
  return {at,tick,speed:Number(speed),height:BigInt(height)}
}
export async function animalRecord(c,id,at){
  check(unsigned(id)&&id>0n)
  const [owner,breed,slot,position,born,lastFed,expiresAt,stage,ready,nonce]=await c.RoundPolicy.animalView(id,at)
  if(!present(owner)){
    check(/^0x0{40}$/i.test(owner))
    return null
  }
  check([breed,slot,position,born,lastFed,expiresAt,stage,ready,nonce].every(unsigned)&&
    breed<=10n&&slot<=3n&&(slot===3n||position<=2n)&&stage<=4n&&expiresAt>born)
  let farmKey
  if(slot!==3n&&c.RoundPolicy.animalFarm){
    const key=await c.RoundPolicy.animalFarm(id,at)
    check(unsigned(key)&&Number.isSafeInteger(Number(key)))
    farmKey=Number(key)
  }
  const voucher=styleList(12).length&&c.RoundPolicy.animalVoucher?Number(await c.RoundPolicy.animalVoucher(id,at)):0
  return {id,owner,farmKey,...(voucher>=8000?{voucher}:{}),breed:Number(breed),slot:Number(slot),position:Number(position),born,lastFed,expiresAt,
    stage:Number(stage),ready,nonce,dead:stage===4n,inBag:slot===3n}
}
export async function animalListing(c,animal,at){
  const [price,expiry,bps,nonce]=await c.RoundPolicy.animalSale(animal.id,at)
  check([price,expiry,bps,nonce].every(unsigned)&&nonce===animal.nonce)
  const open=price>0n&&expiry>BigInt(at.blockTag)
  if(open)check(full(price)&&bps>0n&&bps<10000n&&price/unit*(10000n-bps)>=10000n)
  return {price,expiry,bps,nonce,open}
}
async function traits(c,animal,at){
  if(!c.RoundPolicy.animalCareTraits)return
  const [hungry,stop,critical,starve,water,food,amount,period]=await c.RoundPolicy.animalCareTraits(animal.id,at)
  check([hungry,stop,critical,starve,water,food,amount,period].every(unsigned)&&
    hungry>0n&&hungry<stop&&stop<critical&&critical<starve&&water>0n&&food<=15n&&amount>0n&&period>0n)
  return {hungry,stop,critical,starve,water,food,amount,period}
}
async function sale(ctx,animal,frame){
  const {c}=ctx
  const listing=await animalListing(c,animal,frame.at)
  const fee=animal.dead?await c.Wildlife.disposalFee(animal.breed,frame.at):0n
  check(!animal.dead||full(fee))
  return {...animal,listing,fee}
}

// Scan only the requested eight serials, at a single block. No unbounded
// wallet enumeration, and gaps left by disposals never shift the next page.
export async function animalPage(ctx,mine,end,focus){
  const frame=await snapshot(ctx)
  const count=await ctx.c.RoundPolicy.liveCount(frame.at)
  check(unsigned(count))
  if(focus!=null)check(unsigned(focus)&&focus>0n&&focus<=count)
  const last=focus??(end==null||end>count?count:end)
  check(unsigned(last))
  const first=focus??(last>=pageSize?last-pageSize+1n:1n)
  const animals=[]
  for(let i=last;i>=first;i-=4n){
    const block=await Promise.all(Array.from({length:Number(i-first>=3n?4n:i-first+1n)},(_,j)=>animalRecord(ctx.c,i-BigInt(j),frame.at)))
    const rows=await Promise.all(block.filter(x=>x&&(!mine||same(x.owner,ctx.account))).map(x=>sale(ctx,x,frame)))
    const visible=rows.filter(x=>mine||x.listing.open)
    animals.push(...await Promise.all(visible.map(async x=>({...x,care:await traits(ctx.c,x,frame.at)}))))
  }
  return {animals,frame,count,first,last}
}
const unchanged=(shown,current)=>current&&same(shown.owner,current.owner)&&
  ['id','farmKey','slot','position','breed','born','expiresAt','nonce','stage','lastFed','ready'].every(k=>shown[k]===current[k])

const buybackReasons=[
  '',
  'Only living animals can be sold here.',
  'Cancel the player listing before selling here.',
  'Collect this production cycle before selling here.',
  'The value rounds down to less than 1 SEED.',
  'The daily buyback budget or quantity limit has been reached.',
  'The treasury has too little available SEED for this purchase.'
]
// The store may retain a poorer grade for a recently fed animal. Read its
// actual grade and integer payout together at the same block as animalView.
export async function animalBuybackQuote(c,x,at){
  const [amount,version,grade,reason]=await c.OfficialStore.animalQuote(x.id,at)
  check([amount,version,grade,reason].every(unsigned)&&version<1n<<64n&&grade<=4n&&reason<=6n)
  const blocked=x.dead?1:x.listing.open?2:x.ready?3:Number(reason)
  if(!blocked)check(full(amount)&&amount<=240000n*unit&&grade>=BigInt(x.stage)&&grade<4n,
    'Invalid animal quote. Refresh the shop.')
  return {amount,version,grade,reason,condition:stages[Number(grade)],message:buybackReasons[blocked]}
}

export async function planAnimalBuyback(ctx,npc,shown,quote){
  const {c,account}=ctx
  check(unsigned(npc)&&npc>0n&&supportsAnimalBuyback(c)&&same(shown.owner,account)&&!quote.message)
  const {at,tick}=await snapshot(ctx)
  const [x,vendor,active]=await Promise.all([animalRecord(c,shown.id,at),c.NpcBoard.npcs(npc,at),
    c.Genesis.active(account,at),c.Genesis.checkOpen(4,at),c.Genesis.requireService(npc,6,1,at)])
  check(active&&vendor.enabled&&(BigInt(vendor.categories)&64n)&&(BigInt(vendor.actions)&2n),
    'This merchant cannot buy animals now.')
  check(unchanged(shown,x)&&!x.dead&&!x.ready&&x.expiresAt>tick)
  x.listing=await animalListing(c,x,at)
  const current=await animalBuybackQuote(c,x,at)
  check(!current.message,current.message)
  check(['amount','version','grade','reason'].every(k=>current[k]===quote[k]),
    'The buyback quote changed. Refresh the shop before selling.')
  const {amount,version,condition}=current
  const name=title(ctx,x)
  return {
    title:'Sell '+name+' to the shop',
    summary:'Receive at least '+price(amount)+' for '+name+' from '+(x.inBag?'your bag':location(x.slot,x.position))+
      '. Condition · '+stages[x.stage]+'. Buyback grade · '+condition+
      '. The shop permanently destroys this animal and its backing voucher. No produce or voucher is returned.',
    steps:[{target:'OfficialStore',method:'sellAnimalAt',args:[npc,x.id,amount,version]}],
    validate:async()=>{await planAnimalBuyback(ctx,npc,x,current)}
  }
}

async function exact(ctx,total,at){
  check(full(total)&&total<=240000n*unit)
  const {c,a,account}=ctx
  const [balance,allowance]=await Promise.all([c.Seed.balanceOf(account,at),c.Seed.allowance(account,a.RoundPolicy,at)])
  check(balance>=total,'You need '+price(total)+' for this transaction.')
  return allowance<total?[{target:'Seed',method:'approve',args:[a.RoundPolicy,total]}]:[]
}
function split(gross,bps){
  check(full(gross)&&bps>0n&&bps<10000n)
  const fee=(gross/unit*bps+99n)/100n*(unit/100n)
  check(gross>fee,'The price must leave at least 0.01 SEED for the seller.')
  return 'Seller receives '+price(gross-fee)+'. Treasury receives '+price(fee)+'.'
}
export function availableSpots(ctx,x){
  const garden=ctx.state.journey?.garden
  if(!ctx.state.playing||!garden||x.dead||!x.inBag)return []
  const {pens,breeds}=ctx.state.ranch
  return pens.filter(p=>!p.locked&&p.slot<garden.unlockedPens&&
    (p.count?p.animal===x.breed:breeds[x.breed][garden.climate]>0))
    .flatMap(p=>p.animals.filter(v=>!v.occupied).map(v=>[p.slot,v.position]))
}

export async function planAnimal(ctx,shown,kind,params={}){
  const {c,account}=ctx
  const frame=await snapshot(ctx),{at,tick,height,speed}=frame
  const x=await animalRecord(c,shown.id,at)
  check(unchanged(shown,x))
  const mine=same(x.owner,account)
  check(kind==='buy'?!mine:mine)
  const current=await sale(ctx,x,frame),offer=current.listing
  if(shown.listing)check(['price','expiry','bps','nonce','open'].every(k=>shown.listing[k]===offer[k]))
  if(kind==='dispose'&&shown.fee!=null)check(shown.fee===current.fee)
  if(offer.open)check(kind==='buy'||kind==='cancel','Cancel the listing before moving or disposing of this animal.')
  const name=title(ctx,x),steps=[]
  let label,summary
  const settings={...params}
  if(kind==='list'||kind==='buy'){
    await c.Genesis.checkOpen(3,at)
    check(!await c.RoundPolicy.paused(3,at),'Trading is paused.')
  }
  if(kind==='buy'){
    check(offer.open)
    const total=offer.price
    const left=x.expiresAt>tick?x.expiresAt-tick:0n
    // Bind the actual amount, condition and order nonce. A buyer can lose at
    // most 30 seconds of the displayed maximum life (or 5% if less).
    const room=left/20n<BigInt(speed*15)?left/20n:BigInt(speed*15)
    settings.minimum??=x.dead?0n:left-room
    check(x.dead?settings.minimum===0n:settings.minimum>0n&&left>=settings.minimum,
      'This animal is closer to its lifespan limit. Review a fresh quote.')
    steps.push(...await exact(ctx,total,at),step('buyAnimal',x.id,offer.nonce,x.stage,total,settings.minimum))
    label=(x.dead?'Buy dead ':'Buy ')+name
    summary=(x.dead?'Dead animal. The NFT moves to your bag and remains dead. Disposal is optional and costs extra.':stages[x.stage]+'. Moves to your bag. At least '+settings.minimum+
      ' life ticks at settlement. Hunger continues and can kill it sooner.')+' Total '+price(total)+'. '+split(offer.price,offer.bps)
  }else if(kind==='list'){
    const rate=await c.Marketplace.FEE_BPS(at)
    check(!offer.open&&settings.bps===rate&&full(settings.price)&&settings.price<=240000n*unit&&
      [1800n,43200n,302400n].includes(settings.duration))
    settings.expiry??=height+settings.duration
    check(settings.expiry>height)
    label='List '+name
    summary=(x.dead?'Dead. Ownership transfers with this status intact.':x.inBag?'In bag. Hunger and age continue without care.':
      'In pen. Completed produce goes to you and unfinished production ends on sale.')+' Asking '+price(settings.price)+'. '+
      split(settings.price,rate)+' Expires at block '+settings.expiry+'.'
    steps.push(step('listAnimal',x.id,settings.price,settings.expiry,rate))
  }else if(kind==='cancel'){
    check(offer.price>0n)
    label='Cancel listing for '+name
    summary='Keep this animal and remove its offer.'
    steps.push(step('cancelAnimal',x.id))
  }else if(kind==='dispose'){
    check(x.dead&&(!params.fee||params.fee===current.fee))
    label='Dispose of '+name
    summary='Pay '+price(current.fee)+' to permanently remove this dead animal. No produce is returned.'
    steps.push(...await exact(ctx,current.fee,at),step('disposeAnimal',x.id,current.fee))
  }else if(kind==='withdraw'){
    check(!x.inBag&&ctx.state.playing&&
      (x.farmKey===undefined||x.farmKey===ctx.state.farmRoster?.active),'Visit the farm holding this animal first.')
    label='Return '+name+' to your bag'
    summary=x.dead?'Keep this dead NFT in your bag. No disposal fee.':
      'Age and hunger continue without food or water. Collect eligible completed produce and end unfinished production.'
    steps.push(step('withdrawAnimal',x.id))
  }else{
    const {slot,position}=params
    check(kind==='restable'&&availableSpots(ctx,x).some(([s,p])=>s===slot&&p===position))
    check(await c.RoundPolicy.serialAt(account,slot,position,at)===0n)
    label='House '+name
    summary=location(slot,position)+'. The original lifespan and hunger clock carry over.'
    steps.push(step('restable',x.id,slot,position))
  }
  return {title:label,summary,steps,validate:async()=>{
    const next=await planAnimal(ctx,current,kind,settings)
    check(next.steps.length===steps.length&&next.summary===summary)
  }}
}
