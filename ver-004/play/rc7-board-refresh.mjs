import {readTool,readHoldings} from './rc7-field-refresh.mjs?v=61cc6b2997d5'
import {readCamp,readPens} from './rc7-board-ranch.mjs?v=39c34b65332f'
import {readBeer} from './beer.mjs?v=3dbdbf28b02f0a67'
import {readVitals} from './vitality.mjs?v=3dbdbf28b02f0a67'
import {readMealEffect,explainPausedOrders} from './commodity.mjs?v=3dbdbf28b02f0a67'

const check=ok=>{if(!ok)throw Error('Could not verify the latest inventory.')}
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase()

export async function refreshCamp(ctx){
  const {state}=ctx
  if(!state.playing||!state.ranch)return null
  return {...state,ranch:{...state.ranch,...await readCamp(ctx,true)}}
}

// An inventory quest is limited by both production since acceptance and the
// goods still held. Holdings can change without any change to the task itself.
function task(a,state,t){
  let progress=t.progress
  const item=Number(t.item),water=t.kind===1n
  if(!water){
    check(t.kind===0n&&same(t.asset,item>=7000?a.Items:a.Farm))
    const held=item>=7000?state.items[item-7000]:
      item>=6000?state.goods[11+item-6000]:state.journey.garden.stock[16+item-4000]
    check(typeof held==='bigint')
    if(held<progress)progress=held
  }
  return {npcId:t.npcId,day:t.day,expiresDay:t.expiresDay,item,water,units:t.units,
    reward:t.reward,progress,lastWaterDay:t.lastWaterDay}
}

// Stock and prices live in the shop panel itself. Only the matching wallet
// balances, task offers, equipped possessions or pen are cached on this board.
export async function refreshBoard(ctx){
  const {c,a,account,state,at,steps,refreshOwnership}=ctx
  const actions=steps?.filter(s=>s.method!=='approve'&&s.method!=='setApprovalForAll')
  if(!actions?.length)return null
  const ids=new Set(),pens=new Set(),offers=new Set(),lookups=[]
  let money=false,workshop=false,wildlife=false,expand=false,trough=false
  let vitals=false,meal=false,beer=false,camp=false,pets=false,ownership=false
  let tasks=false,budget=false
  function item(value){
    const id=Number(value)
    if(id===6100){beer=true;return}
    check(Number.isInteger(id)&&(id>=3000&&id<3016||id>=4000&&id<4016||
      id>=5000&&id<5011||id>=6000&&id<6011||id>=7000&&id<7007))
    ids.add(id)
  }
  function transfer(asset,token){
    if(same(asset,a.Farm)||same(asset,a.Items))item(token)
    else if(same(asset,a.Wildlife))camp=pets=true
    else if([a.Houses,a.Farms,a.GenesisCharacters].some(x=>same(x,asset)))ownership=true
    else check(false)
  }
  function pen(slot){
    const i=Number(slot)
    check(Number.isInteger(i)&&i>=0&&i<3&&state.ranch?.pens[i])
    pens.add(i)
    return state.ranch.pens[i]
  }
  function exit(p){
    // The last occupant's unused feeder stock is returned to the wallet.
    if(p?.count===1&&p.stock?.meals)item(4000+p.rules.food)
  }
  function resident(serial){
    return state.ranch?.pens.find(p=>p.animals.some(x=>x.individual?.id===BigInt(serial)))
  }
  async function wish(request){
    const id=request??await c.WishingPool.latest(account,at)
    if(!id)return
    const [player,,stage,asset,token]=await c.WishingPool.wishes(id,at)
    if(same(player,account)&&stage===3n)transfer(asset,token)
  }
  for(const {target,method,args,farmKey} of actions){
    if(farmKey!=null&&Number(farmKey)!==state.farmRoster?.active)return null
    const [x,y,z]=args
    switch(target+'.'+method){
      case 'Village.eat':item(x);vitals=true;break
      case 'Village.sleep':case 'Village.wake':vitals=true;break
      case 'Village.brew':item(4000);beer=true;break
      case 'Village.drinkBeer':vitals=beer=true;break
      case 'Monetary.trade':case 'Monetary.buyMeal':
        money=budget=true
        // MonetaryPolicy can also settle inventory pools on a trade. Only
        // unaccepted delivery offers are repriced. Accepted terms are locked.
        for(const t of state.offers??[])if(!t.water&&!t.taken)offers.add(t.npcId)
        if(method==='trade')item(x)
        else vitals=meal=true
        break
      case 'NpcBoard.acceptAtTerms':offers.add(x);tasks=budget=true;break
      case 'NpcBoard.recordRain':tasks=true;break
      case 'NpcBoard.deliver':{
        const delivered=state.tasks?.find(t=>t.npcId===x&&t.day===y)
        if(!delivered)return null
        if(!delivered.water)item(delivered.item)
        tasks=budget=money=true
        break
      }
      case 'Marketplace.listAtFee':case 'Marketplace.cancel':break
      case 'Marketplace.buy':{
        lookups.push(async()=>{
          const order=await c.Marketplace.order(x,at)
          transfer(order.asset,order.tokenId)
        })
        money=true
        break
      }
      case 'OfficialStore.buyAt':case 'OfficialStore.sellAt':
        transfer(y,z);money=true;break
      case 'OfficialStore.sellAnimalAt':{
        const p=resident(y)
        if(p)exit(pen(p.slot))
        money=true;break
      }
      case 'WishingPool.discard':
        for(const [asset,token] of x)transfer(asset,token)
        break
      case 'WishingPool.wish':case 'WishingPool.settle':
        money=true;lookups.push(()=>wish());break
      case 'WishingPool.claim':lookups.push(()=>wish(x));break
      case 'RoundRandomness.deliver':{
        if(state.ranch?.camp.visit.key===x){camp=true;break}
        const request=await c.RoundRandomness.requests(x,at)
        if(same(request.consumer,a.Wildlife)){camp=true;break}
        if(!same(request.consumer,a.Genesis)||request.localId<(1n<<255n)||!c.WishingPool)return null
        await wish();break
      }
      case 'Habitat.repair':money=camp=true;break
      case 'Habitat.setEquipped':case 'Wildlife.claimPet':camp=pets=true;break
      case 'Wildlife.expire':case 'Wildlife.scout':camp=true;break
      case 'Wildlife.feed':
        for(const [crop] of state.ranch.camp.visit.meal)item(4000+crop)
        camp=true;break
      case 'Wildlife.buyAnimalAtPrice':
        money=wildlife=true;item(5000+Number(x));break
      case 'Wildlife.stableAnimalAt':pen(x);item(5000+Number(z));break
      case 'Wildlife.collectAt':item(6000+pen(x).animal);break
      case 'Wildlife.clearDeadAnimalAt':exit(pen(x));money=wildlife=true;break
      case 'Wildlife.removeAnimalAt':{
        const p=pen(x)
        exit(p);item(5000+p.animal);item(6000+p.animal);break
      }
      case 'Wildlife.feedAnimalAt':case 'Wildlife.feedAcceleratedAt':
        item(4000+pen(x).rules.food)
        if(method==='feedAcceleratedAt')item(7001)
        vitals=true;break
      case 'Farm.safeTransferFrom':
        if(!same(y,a.RoundPolicy)&&!same(y,a.FarmBalance))return null
        pen(BigInt(args[4].slice(0,66)));item(z);break
      case 'FarmBalance.unlockFeeder':pen(x);money=true;break
      case 'FarmBalance.withdrawFeed':item(4000+pen(x).rules.food);break
      case 'Workshop.fillTrough':trough=vitals=true;item(7003);break
      case 'Workshop.unlockChecked':
        if(x!==true)return null
        pen(y);expand=workshop=money=vitals=true;item(7005);break
      case 'RoundPolicy.buyAnimal':money=true;break
      case 'RoundPolicy.restable':pen(y);break
      case 'RoundPolicy.listAnimal':case 'RoundPolicy.cancelAnimal':
      case 'RoundPolicy.withdrawAnimal':case 'RoundPolicy.disposeAnimal':{
        const p=resident(x)
        if(p){
          pen(p.slot)
          if(method==='withdrawAnimal')item(6000+p.animal)
          if(method==='withdrawAnimal'||method==='disposeAnimal')exit(p)
        }else if(method==='withdrawAnimal')return null
        if(method==='disposeAnimal')money=true
        break
      }
      default:return null
    }
  }
  if(ownership&&!refreshOwnership)return null
  const next={...state},reads=[]
  function get(promise,apply){reads.push(Promise.resolve(promise).then(apply))}
  function patchRanch(data){next.ranch={...next.ranch,...data}}
  function patchGarden(data){next.journey={...next.journey,garden:{...next.journey.garden,...data}}}
  if(lookups.length){
    // The final wallet balance is independent of order or prize discovery.
    const [balance]=await Promise.all([money?c.Seed.balanceOf(account,at):state.balance,...lookups.map(fetch=>fetch())])
    if(ownership&&!refreshOwnership)return null
    if(money)next.balance=balance
  }else if(money)get(c.Seed.balanceOf(account,at),value=>next.balance=value)
  if(beer)get(readBeer(c,account,at),value=>{check(value);next.beer=value})
  if(state.playing){
    if(workshop)get(c.Seed.allowance(account,a.Workshop,at),value=>next.allowance=value)
    if(wildlife)get(c.Seed.allowance(account,a.Wildlife,at),allowance=>patchRanch({allowance}))
    if(meal)get(readMealEffect(c,account,at),value=>next.meal=value)
    if(vitals&&state.vitals)get(readVitals(c,account,at),value=>{check(value);next.vitals=value})
    if(camp)get(readCamp(ctx,pets),patchRanch)
    if(pens.size||trough)get((async()=>{
      if(expand){
        const count=Number(await c.Workshop.unlockedPens(account,at))
        check(count>0&&count<=3)
        patchGarden({unlockedPens:count})
      }
      return readPens({...ctx,state:next},pens)
    })(),patchRanch)

    const farmRead=readHoldings(c.Farm,account,[...ids].filter(id=>id<7000),at)
    const itemRead=readHoldings(c.Items,account,[...ids].filter(id=>id>=7000),at)
    for(const id of ids){
      if(id<7002)get(id<7000?farmRead(id):itemRead(id),value=>update(id,value))
      else {
        const i=state.tools.findIndex(t=>t.id===id)
        check(i>=0)
        if(next.tools===state.tools)next.tools=state.tools.slice()
        get(readTool(c,account,id,at,state.tools[i],false,itemRead(id)),t=>{next.tools[i]=t;update(id,t.held)})
      }
    }
    function update(id,value){
      check(typeof value==='bigint'&&value>=0n)
      if(id<5000){
        if(next.journey.garden.stock===state.journey.garden.stock)patchGarden({stock:Array.from(state.journey.garden.stock)})
        next.journey.garden.stock[id<4000?id-3000:16+id-4000]=value
      }else if(id<7000){
        if(next.goods===state.goods)next.goods=Array.from(state.goods)
        next.goods[id<6000?id-5000:11+id-6000]=value
        if(id<6000){
          if(next.ranch.animals===state.ranch.animals)patchRanch({animals:Array.from(state.ranch.animals)})
          next.ranch.animals[id-5000]=value
        }
      }else{
        if(next.items===state.items)next.items=Array.from(state.items)
        next.items[id-7000]=value
        if(id===7001)patchRanch({feed:value})
      }
    }
    if(budget)get(c.NpcBoard.availability(account,at),room=>{
      next.available=room.globalAvailable<room.walletAvailable?room.globalAvailable:room.walletAvailable
    })
    let slots,changed
    if(tasks||state.tasks?.some(t=>ids.has(t.item)))get(c.NpcBoard.activeTasks(account,at),v=>slots=v)
    const readOffer=async(id,day,known)=>{
      const [live,taken]=await Promise.all([known??c.NpcBoard.dailyTask(id,at),c.NpcBoard.accepted(account,id,day,at)])
      check(live.npcId===id)
      return {live,taken}
    }
    if(offers.size)get(Promise.all(Array.from(offers,id=>readOffer(id,state.day))),v=>changed=v)
    await Promise.all(reads)
    if(changed){
      // If the signature crossed midnight, all daily offers have rotated.
      // Never apply an old accepted flag to a new task.
      if(changed[0].live.day!==state.day){
        next.day=changed[0].live.day
        ;[changed,slots]=await Promise.all([
          Promise.all(state.offers.map(t=>readOffer(t.npcId,next.day,changed.find(x=>x.live.npcId===t.npcId)?.live))),
          slots??c.NpcBoard.activeTasks(account,at)
        ])
      }
      changed=changed.map(({live,taken})=>({...task(a,next,live),taken}))
      check(changed.every(t=>t.day===next.day))
      await explainPausedOrders(c,changed,at)
      next.offers=state.offers.map(t=>changed.find(x=>x.npcId===t.npcId)??t)
    }
    if(slots)next.tasks=slots.map(t=>task(a,next,t))
  }else await Promise.all(reads)
  return ownership?refreshOwnership(next):next
}
