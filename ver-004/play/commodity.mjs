// Only discover the round market through the verified SEED contract. A new
// session cannot use the earlier fixed-price store for pooled commodities.
import {beerAbi,readBeer} from './beer.mjs?v=1ac9799b443886eb'
import {vitalityAbi,readVitals,foodIds} from './vitality.mjs?v=1ac9799b443886eb'
import {mealNames} from './tavern.mjs?v=1ac9799b443886eb'
import {deliveryIds,deliveryThreshold} from './monetary.mjs?v=1ac9799b443886eb'
const villageAbi=[...vitalityAbi,...beerAbi,
  'function demandRules() view returns(uint16,uint16,uint64)',
  'function policy() view returns(address)',
  'function meal(uint8) view returns(uint16[4],uint16[4],uint32,uint16,uint64)',
  'function effects(address) view returns(uint16[4],uint64,uint8)',
  'function quoteMeal(uint8) view returns(uint256,uint256)'
]
const abi=[
  'function village() view returns(address)',
  'function buyMeal(uint8,uint64,uint256,uint256)',
  'function kitchen() view returns(uint16 cap,uint16 wheat,uint16 eggs,uint16 milk)',
  'function lastMealDay() view returns(uint256)',
  'function lastMeals() view returns(uint256)',
  'function seed() view returns(address)',
  'function game() view returns(address)',
  'function goods() view returns(address)',
  'function terms(uint256) view returns(uint32,uint32,uint16,uint16,bool,uint64,uint64,uint32)',
  'function pools(uint256) view returns(uint128 stock,uint128 reserve)',
  'function quote(uint256,bool,uint128) view returns(uint256 gross,uint256 tax,uint256 total)',
  'function trade(uint256,bool,uint128,uint256,uint256)'
]
const cent=10n**16n
const check=(ok,reason='Market quote changed. Review the trade again.')=>{if(!ok)throw Error(reason)}
export const commodity=id=>id>=4000n&&id<=4015n||id>=6000n&&id<=6010n
export async function bindMonetary(c,a,provider,Contract,digest){
  const blockTag=await provider.getBlockNumber()
  const address=await c.Seed.monetary({blockTag})
  check(/^0x[0-9a-f]{40}$/i.test(address)&&BigInt(address)&&(!a.Monetary||a.Monetary===address),'No linked commodity market.')
  const code=await provider.getCode(address,blockTag)
  check(code&&code!=='0x','No commodity market at the published address.')
  const market=new Contract(address,abi,provider)
  const [seed,game,goods]=await Promise.all([market.seed({blockTag}),market.game({blockTag}),market.goods({blockTag})])
  check(seed===a.Seed&&game===a.Genesis&&goods===a.Farm,'Unexpected commodity market binding.')
  // Old rounds have no village. Never take a menu address from UI data.
  let child
  if(market.village){
    let village
    try{village=await market.village({blockTag})}
    catch(error){if(error.code!=='CALL_EXCEPTION'&&error.code!=='BAD_DATA')throw error}
    if(village){
      check(/^0x[0-9a-f]{40}$/i.test(village)&&BigInt(village)&&await provider.getCode(village,blockTag)!=='0x','No linked tavern.')
      const menu=new Contract(village,villageAbi,provider)
      check(await menu.policy({blockTag})===address,'Unexpected tavern binding.')
      check(!a.Village||a.Village===village,'Unexpected home binding.')
      c.Village=menu
      a.Village=village
      child={address:village,codeHash:digest(await provider.getCode(village,blockTag))}
    }
  }
  c.Monetary=market
  a.Monetary=address
  return {address,codeHash:digest(code),...(child?{village:child}:{})}
}

// Monetary checks both ends of a 120-second window against block.timestamp.
// A phone can be a few seconds ahead of even the newest Base block. Read
// the height and timestamp together and never go behind the last receipt.
export async function quoteBlock({provider,state},minimum=0){
  const floor=Math.max(minimum,state?.blockTag??0,state?.live?.blockTag??0)
  const unavailable='Waiting for a current market block. Please try again.'
  let blockTag,timestamp
  if(provider?.send){
    const read=tag=>provider.send('eth_getBlockByNumber',[tag,false])
    let block=await read('latest')
    if(Number(block?.number)<floor){
      block=await read('0x'+floor.toString(16))
      check(Number(block?.number)===floor,unavailable)
    }
    blockTag=Number(block?.number)
    timestamp=Number(block?.timestamp)
    check(Number.isSafeInteger(blockTag)&&blockTag>0&&blockTag>=floor,unavailable)
    check(Number.isSafeInteger(timestamp)&&timestamp>0,unavailable)
  }else if(provider?.getBlockNumber){
    blockTag=await provider.getBlockNumber()
    check(blockTag>=floor,unavailable)
    if(provider.getBlock)timestamp=(await provider.getBlock(blockTag))?.timestamp
  }
  const now=Math.floor(Date.now()/1000)
  const deadline=Math.min(timestamp??now,now)+115
  check(deadline>Math.max(timestamp??now,now)+10,'Check your device clock and the Base Sepolia connection.')
  return {at:blockTag==null?{}:{blockTag},timestamp,deadline:BigInt(deadline)}
}

// A wallet RPC can serve an older "latest" for the simulation. Recheck the
// identical call at an explicit height once. No signer or send function here.
export async function simulateTrade(contract,args,options,provider,state){
  try{return await contract.trade.staticCall(...args,options)}
  catch(error){if(error?.code!=='CALL_EXCEPTION')throw error}
  const {at,timestamp}=await quoteBlock({provider,state})
  check(at.blockTag!=null&&timestamp!=null,'Could not sync the market. Review the price again.')
  const deadline=args[4]
  check(deadline>BigInt(timestamp)&&deadline<=BigInt(timestamp)+120n,'Quote expired. Review the latest price.')
  try{return await contract.trade.staticCall(...args,{...options,...at})}
  catch(error){
    if(error?.code!=='CALL_EXCEPTION')throw error
    throw Error('Trade unavailable after sync. Check the quantity and review the current price.')
  }
}

export async function curveTerms(ctx,id,buy,qty,snapshot){
  const {c}=ctx
  const {at,timestamp,deadline}=snapshot??await quoteBlock(ctx)
  const [[stock,reserve],[gross,tax,total]]=await Promise.all([c.Monetary.pools(id,at),c.Monetary.quote(id,buy,qty,at)])
  check(stock>0n&&reserve>0n&&qty>0n&&(!buy||qty<stock),'Not enough pool stock.')
  const denominator=buy?stock-qty:stock+qty
  const principal=(reserve*qty+(buy?denominator-1n:0n))/denominator*cent
  check(gross===principal&&tax>=0n&&tax%cent===0n&&total>0n&&total===(buy?gross+tax:gross-tax))
  const impact=qty*10000n/denominator
  const limit=((total/cent*(buy?102n:98n)+(buy?99n:0n))/100n||1n)*cent
  return {stock,reserve,gross,tax,total,impact,limit,deadline,timestamp}
}

// The board is the authority. A failed optional read or an older release
// leaves the generic zero-reward message in place and never enables acceptance.
export async function explainPausedOrders(c,offers,at){
  const paused=offers.filter(t=>!t.reward&&!t.taken&&deliveryIds.includes(t.item))
  if(!paused.length||!c.Village?.demandRules||!c.Monetary?.terms)return
  let rules
  try{rules=await c.Village.demandRules(at)}catch{return}
  if(!rules?.[0]||rules[0]>5000n)return
  await Promise.all([...new Set(paused.map(t=>t.item))].map(async id=>{
    try{
      const [[stock],[opening]]=await Promise.all([c.Monetary.pools(id,at),c.Monetary.terms(id,at)])
      const threshold=deliveryThreshold(id,opening,rules[0])
      if(opening>0n&&stock>=threshold)for(const t of paused)if(t.item===id)
        t.stockPause='Village stock is '+stock+'. New requests pause at '+threshold+'. Accepted tasks stay valid.'
    }catch{/* No inventory explanation without both readings. */}
  }))
}

// Keep the recipe and the last service count on the same board snapshot.
// Historical usage must not be inferred from a recipe edited after closing.
export async function readKitchen(market,blockTag){
  const at={blockTag}
  const [recipe,day,meals]=await Promise.all([market.kitchen(at),market.lastMealDay(at),market.lastMeals(at)])
  return {kitchen:Array.from(recipe,Number),lastMealDay:day?Number(day):null,lastMeals:Number(meals)}
}

export async function readMealEffect(c,account,at={}){
  if(!c.Village)return null
  const [buffs,until,id]=await c.Village.effects(account,at)
  return until?{id:Number(id),until:Number(until),buffs:Array.from(buffs,Number)}:null
}
export async function readDish(c,id,at={}){
  check(Number.isInteger(id)&&id>=0&&id<mealNames.length,'Invalid dish.')
  const [[units,buffs,seconds,rate,revision],sale]=await Promise.all([
    c.Village.meal(id,at),
    Promise.resolve().then(()=>c.Village.quoteMeal(id,at)).catch(()=>null)
  ])
  const q={id,units:Array.from(units,Number),buffs:Array.from(buffs,Number),seconds:Number(seconds),revision}
  if(!sale)return q
  const [cost,total]=sale
  check(cost>0n&&cost%cent===0n&&total===cost+((cost/cent*rate+9999n)/10000n)*cent&&total<=24000000n*cent)
  return {...q,cost:Number(cost/cent)/100,price:Number(total/cent)/100,total}
}
// A comparison uses one item's purchase price, or the wheat for one brew.
// It never constructs a trade or invents an official price for player beer.
export async function pantrySnapshot(c,account,at){
  async function charge(id,units=1){
    try{
      const [gross,tax,total]=await c.Monetary.quote(id,true,units,at)
      check(gross>0n&&tax>=0n&&total===gross+tax&&total%cent===0n&&total/cent<=BigInt(Number.MAX_SAFE_INTEGER))
      return Number(total/cent)/100
    }catch{return null}
  }
  const [stock,beer,prices]=await Promise.all([
    c.Farm.balanceOfBatch(foodIds.map(()=>account),foodIds,at),readBeer(c,account,at),
    Promise.all(foodIds.map(id=>charge(id)))
  ])
  const wheat=beer?await charge(4000,beer.rules[0]):null
  return {stock,beer,prices,wheat}
}
export async function menuSnapshot(ctx){
  const {c,account,provider}=ctx
  const at={blockTag:provider?.getBlockNumber?await provider.getBlockNumber():ctx.state.blockTag}
  const present=!!ctx.state?.vitals
  const [menu,meal,vitals,cash,bag]=await Promise.all([Promise.all(mealNames.map((_,id)=>readDish(c,id,at))),
    readMealEffect(c,account,at),present?readVitals(c,account,at):null,c.Seed.balanceOf(account,at),
    present?pantrySnapshot(c,account,at).catch(()=>null):null])
  check(!ctx.state?.vitals||vitals)
  return {menu,meal,vitals,balance:Number(cash/cent)/100,bag}
}
