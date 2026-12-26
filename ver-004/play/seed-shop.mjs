import {renderSeedCart} from './seed-cart.mjs?v=8e7c9b46398ede94'
import {checkRules,readCrop} from './balance.mjs?v=8e7c9b46398ede94'
const unit=10n**18n
function check(ok,reason='Refresh the farm to check seed prices.'){
  if(!ok)throw Error(reason)
}
export function seedOffers({state,rows}){
  const {climate,stock}=state.journey.garden
  return state.rules.crops.slice(0,16).map((spec,i)=>{
    const id=3000+i
    const row=rows.find(r=>r.collection==='Farm'&&Number(r.id)===id)
    const reason=state.trade?'Shop paused':!spec[climate]?'Other climate':''
    return {id,name:row?.name||'Seed #'+id,image:row?.image,cost:spec.seedCost,
      owned:stock[i],enabled:!reason,reason}
  })
}

// Use the same exact one-seed quote and approval as the empty-plot flow.
// Buying never consumes a starter planting or touches an unlocked plot.
export async function seedPurchase(session,rows,id){
  const {state,c,a,account}=session
  check(Number.isInteger(id)&&id>=3000&&id<=3015)
  check(state.playing&&state.account===account&&!state.trade)
  const crop=id-3000,item=seedOffers({state,rows})[crop]
  check(item?.enabled&&Number.isInteger(item.cost)&&item.cost>=5&&item.cost<=65535)
  const cost=BigInt(item.cost)*unit
  async function quote(){
    await session.identity()
    const at={blockTag:await session.provider.getBlockNumber()}
    const [paused,balance,allowance,rule]=await Promise.all([
      c.RoundPolicy.paused(4,at),c.Seed.balanceOf(account,at),
      c.Seed.allowance(account,a.Homestead,at),readCrop(c,crop,at)
    ])
    check(session.state===state,'Your farm changed. Review the seeds again.')
    check(!paused,'The seed shop is paused.')
    checkRules(state.rules.crops[crop],rule)
    check(balance>=cost,'Not enough SEED.')
    return allowance<cost
  }
  const approve=await quote(),steps=[]
  if(approve)steps.push({target:'Seed',method:'approve',args:[a.Homestead,cost]})
  steps.push({target:'Homestead',method:'buyAtPrice',args:[id,1,cost]})
  return {title:'Buy '+item.name,
    summary:(approve?'Approve exactly '+item.cost+' SEED. ':'')+'Pay '+item.cost+' SEED for 1 × '+item.name+' (#'+id+'). It goes into your bag.',
    steps,validate:async()=>check(await quote()===approve,'Allowance changed. Review your order again.')}
}
export function openSeedCart(host,{session,rows,send,openBag,detail}){
  renderSeedCart(host,{balance:session.state.balance/unit,items:seedOffers({state:session.state,rows}),
    selectedId:detail.selectedId,openBag,async buy(id){
      detail.selectedId=id
      const plan=await seedPurchase(session,rows,id)
      return send(plan)
    }})
}
