import {feedData} from './actions.mjs?v=e61a56a17ae127f1'
import {checkRules,feedingTerms} from './balance.mjs?v=e61a56a17ae127f1'

const check=(ok,message='Feeder changed. Refresh your ranch.')=>{if(!ok)throw Error(message)}
const index=n=>Number.isInteger(n)&&n>=0&&n<3
const wei=n=>BigInt(n)*10n**18n
const action=(method,...args)=>({target:'FarmBalance',method,args})

export async function readFeeder(c,player,slot,spot,at={}){
  const result=await c.FarmBalance.feederState(player,slot,spot,at)
  check(result.length===4)
  const values=result.map(Number)
  const [stage,lastFed,meals,nextMeal]=values
  check(values.every(n=>Number.isSafeInteger(n)&&n>=0)&&stage<=4&&meals<=144)
  return {stage,lastFed,meals,nextMeal}
}
// A nonzero ready tick covers the entire cycle through collection, even after maturity.
export const interval=(care,ready)=>ready?care.hungryAfter:care.criticalAfter
export const canDeposit=(stage,ready)=>stage<(ready?1:3)

// Reserve quantities are full meals. The Farm transfer contains only the
// exact crop units and the spot's current feeding terms. No blanket approval.
export async function planFeeder(ctx,slot,position,kind,meals=1){
  const {c,a,account,state,rows}=ctx
  const pen=state.ranch?.pens[slot]
  check(state.playing&&state.account===account&&index(slot)&&index(position)&&pen&&!pen.locked&&a.FarmBalance)
  const [unlocked,open,playing]=await Promise.all([
    c.FarmBalance.feederUnlocked(account,slot),c.Workshop.unlockedPens(account),c.Homestead.canPlay(account),
  ])
  check(playing&&Number(open)>slot&&pen.feeder===unlocked)
  const validate=()=>planFeeder(ctx,slot,position,kind,meals)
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
    const warning=balance-cost<wei(50)?' This leaves less than the suggested 50 SEED reserve.':''
    return {title:'Unlock automatic feeder',summary:location+' · '+
      (allowed<cost?'Approve FarmBalance for exactly '+units+' SEED. ':'')+
      'Pay '+units+' SEED once for all three spots. Supply your own crops.'+warning,steps,
      validate:async()=>check((await validate()).steps.length===steps.length,'Allowance changed. Review the unlock again.')}
  }
  const p=pen.animals[position]
  check(unlocked&&p.occupied&&pen.rules&&pen.care)
  const [live,[breed,occupied,ready],care,rule]=await Promise.all([
    readFeeder(c,account,slot,position),c.Wildlife.animalAt(account,slot,position),
    c.FarmBalance.penFeeding(account,slot),c.Workshop.penRules(account,slot),
  ])
  check(occupied&&Number(breed)===pen.animal&&Number(ready)===p.ready&&Object.keys(live).every(k=>live[k]===p[k]))
  checkRules(pen.care,feedingTerms(care))
  const {food,amount}=pen.rules
  check(Number(rule[2])===food&&Number(rule[3])===amount)
  const id=4000+food
  const crop=rows.find(r=>r.collection==='Farm'&&Number(r.id)===id)?.name||'Farm #'+id
  const spot=location+' · spot '+(position+1)
  if(kind==='withdraw'){
    check(live.meals>0,'No meals left to withdraw.')
    return {title:'Withdraw unused meals',summary:spot+' · Return up to '+(live.meals*amount)+' × '+crop+
      ' to your bag. Only unused meals are returned. Automatic feeding stops for this spot.',
      steps:[action('withdrawFeed',slot,position)],validate}
  }
  check(kind==='deposit'&&!p.dead&&canDeposit(live.stage,p.ready),
    'Check this animal’s condition before adding food.')
  check(Number.isInteger(meals)&&meals>0&&live.meals+meals<=pen.care.mealCapacity,'Check the number of meals.')
  const units=BigInt(meals*amount)
  check(await c.Farm.balanceOf(account,id)>=units,'Not enough '+crop+' in your bag.')
  const data=feedData(slot,position,live.lastFed,amount,p.ready)
  return {title:'Store food',summary:spot+' · Move '+units+' × '+crop+' from your bag into '+
    meals+' stored meal'+(meals===1?'':'s')+'. While stocked, the feeder uses one meal at hunger until you collect, then waits until critical.'+
    ' No new production starts. Unused meals can be withdrawn.',
    steps:[{target:'Farm',method:'safeTransferFrom',args:[account,a.FarmBalance,id,units,data]}],validate}
}
