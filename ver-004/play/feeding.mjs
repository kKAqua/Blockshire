import {feedData} from './actions.mjs?v=eac1cb0283659b62'
import {checkRules,feedingTerms} from './balance.mjs?v=eac1cb0283659b62'

const check=(ok,message='Feeder changed. Refresh your ranch.')=>{if(!ok)throw Error(message)}
const index=n=>Number.isInteger(n)&&n>=0&&n<3
const wei=n=>BigInt(n)*10n**18n
const action=(method,...args)=>({target:'FarmBalance',method,args})

export async function readFeedStock(c,player,slot,at={}){
  const result=await c.FarmBalance.feedStock(player,slot,at)
  const meals=Number(result[0]),revision=result[1],eligible=Number(result[2])
  check(result.length===3&&Number.isInteger(meals)&&meals>=0&&meals<=144&&
    typeof revision==='bigint'&&revision>=0n&&revision<(1n<<256n)&&Number.isInteger(eligible)&&eligible>=0&&eligible<8)
  return {meals,revision,eligible}
}
export async function readFeeder(c,player,slot,spot,at={}){
  const result=await c.FarmBalance.feederState(player,slot,spot,at)
  const [stage,lastFed,nextMeal]=result.map(Number)
  check(result.length===3&&[stage,lastFed,nextMeal].every(n=>Number.isSafeInteger(n)&&n>=0)&&stage<=4)
  return {stage,lastFed,nextMeal}
}

// Compare all three positions before signing. A change in one animal's cycle
// can move the next shared meal to a different spot.
async function checkSpot(c,player,slot,pen,p){
  const [breed,occupied,ready]=await c.Wildlife.animalAt(player,slot,p.position)
  check(occupied===p.occupied)
  if(!occupied)return
  check(Number(breed)===pen.animal&&Number(ready)===p.ready)
  const live=await readFeeder(c,player,slot,p.position)
  check(Object.keys(live).every(k=>live[k]===p[k]))
}

export async function planFeeder(ctx,slot,kind,meals=1){
  const {c,a,account,state,rows}=ctx
  const pen=state.ranch?.pens[slot]
  check(state.playing&&state.account===account&&index(slot)&&pen&&!pen.locked&&a.FarmBalance)
  const [unlocked,open,playing]=await Promise.all([
    c.FarmBalance.feederUnlocked(account,slot),c.Workshop.unlockedPens(account),c.Homestead.canPlay(account),
  ])
  check(playing&&Number(open)>slot&&pen.feeder===unlocked)
  const validate=()=>planFeeder(ctx,slot,kind,meals)
  const location='Pen '+(slot+1)
  if(kind==='unlock'){
    check(!unlocked,'This feeder is already unlocked.')
    const [price,allowed,balance,paused]=await Promise.all([
      c.FarmBalance.feederPrice(),c.Seed.allowance(account,a.FarmBalance),c.Seed.balanceOf(account),c.RoundPolicy.paused(4),
    ])
    check(!paused,'The shop is paused.')
    const cost=wei(price),units=Number(price)
    check(units===state.rules.feederPrice&&units>=1&&units<=65535,'Unlock price changed. Refresh your ranch.')
    check(balance>=cost,'You need '+units+' SEED for this feeder.')
    const steps=[]
    if(allowed<cost)steps.push({target:'Seed',method:'approve',args:[a.FarmBalance,cost]})
    steps.push(action('unlockFeeder',slot,units))
    const warning=balance-cost<wei(55)?' This leaves less than the suggested 55 SEED reserve.':''
    return {title:'Unlock automatic feeder',summary:location+' · '+
      (allowed<cost?'Approve FarmBalance for exactly '+units+' SEED. ':'')+
      'Pay '+units+' SEED once for all three spots. Supply your own crops.'+warning,steps,
      validate:async()=>check((await validate()).steps.length===steps.length,'Allowance changed. Review the unlock again.')}
  }
  check(unlocked&&pen.count&&pen.rules&&pen.care&&pen.stock)
  const [live,care,rule]=await Promise.all([
    readFeedStock(c,account,slot),c.FarmBalance.penFeeding(account,slot),c.Workshop.penRules(account,slot),
    ...pen.animals.map(p=>checkSpot(c,account,slot,pen,p)),
  ])
  check(Object.keys(live).every(k=>live[k]===pen.stock[k]))
  checkRules(pen.care,feedingTerms(care))
  const {food,amount}=pen.rules
  check(Number(rule[2])===food&&Number(rule[3])===amount)
  const id=4000+food
  const crop=rows.find(r=>r.collection==='Farm'&&Number(r.id)===id)?.name||'Farm #'+id
  if(kind==='withdraw'){
    check(live.meals>0,'No meals left to withdraw.')
    return {title:'Withdraw all unused meals',summary:location+' · Return up to '+(live.meals*amount)+' × '+crop+
      ' to your bag. Automatic feeding stops for the entire pen until you add food.',
      steps:[action('withdrawFeed',slot)],validate}
  }
  check(ctx.heldItem?.()===id,'Select '+crop+' in the hotbar.')
  check(kind==='deposit'&&live.eligible,'No animal can take a meal yet. Check the pen before adding food.')
  check(Number.isInteger(meals)&&meals>0&&live.meals+meals<=pen.care.mealCapacity,'Check the number of meals.')
  const units=BigInt(meals*amount)
  check(await c.Farm.balanceOf(account,id)>=units,'Not enough '+crop+' in your bag.')
  const data=feedData(slot,live.revision,live.meals,amount)
  return {title:'Stock shared feeder',summary:location+' · Move '+units+' × '+crop+' from your bag into '+
    meals+' shared meal'+(meals===1?'':'s')+'. Meals go to the earliest deadline. When food runs short, tied animals take turns.'+
    ' Collect and start new cycles by hand. Unused meals can be withdrawn.',
    steps:[{target:'Farm',method:'safeTransferFrom',args:[account,a.FarmBalance,id,units,data]}],validate}
}
