import {readPens} from './board-ranch.mjs?v=d04b8ba9a86d74f4'
import {refreshField,readTool,readPlot} from './field-refresh.mjs?v=d04b8ba9a86d74f4'
import {refreshBoard,refreshCamp} from './board-refresh.mjs?v=d04b8ba9a86d74f4'
import {readWardrobe,clothing,readLook} from './wardrobe-wallet.mjs?v=d04b8ba9a86d74f4'
import {readInterior} from './interior.mjs?v=d04b8ba9a86d74f4'
import {readVitals} from './vitality.mjs?v=d04b8ba9a86d74f4'
import {readMealEffect} from './commodity.mjs?v=d04b8ba9a86d74f4'
import {readBeer} from './beer.mjs?v=d04b8ba9a86d74f4'
import {clockFrame} from './clock.mjs?v=d04b8ba9a86d74f4'
import {hasMail} from './release.mjs?v=d04b8ba9a86d74f4'

async function refreshLook({c,account,state,at},id){
  const j=state.journey,gear=j.wardrobe
  if(!gear)return {...state,journey:{...j,wardrobe:await readWardrobe(c,account,j,at)}}
  const room=c.Apparel
  const [stock,characters]=await Promise.all([
    room.balanceOfBatch(clothing.map(()=>account),clothing,at),
    Promise.all(gear.characters.map(async row=>{
      if(row.id!==id)return row
      const [look,issued,revision]=await Promise.all([room.look(id,at),room.issued(id,at),room.revision(id,at)])
      return {...row,...readLook(look),issued,revision}
    }))
  ])
  const inventory=Object.fromEntries(clothing.map((k,i)=>[k,stock[i]]))
  return {...state,journey:{...j,wardrobe:{...gear,inventory,characters}}}
}

async function refreshHouse({c,account,state,at},id){
  const j=state.journey
  const [interior,hasWardrobe,issued]=await Promise.all([
    j.interior?.token===id?readInterior(c.Furniture,id,at):j.interior,
    c.Furniture.hasWardrobe(account,at),
    j.interior?.token!==id&&c.Furniture.issued(id,at)
  ])
  const claimed=interior?.token===id?interior.issued:issued
  return {...state,journey:{...j,interior,hasWardrobe,
    unclaimedFurniture:claimed?j.unclaimedFurniture?.filter(t=>BigInt(t)!==id):j.unclaimedFurniture}}
}
async function refreshName({c,account,state,at},id,paid){
  const j=state.journey
  const [name,balance]=await Promise.all([c.PaidDraw.characterName(id,at),paid?c.Seed.balanceOf(account,at):state.balance])
  if(!/^[A-Za-z0-9]{1,10}$/.test(name))throw Error('Invalid character name.')
  const wardrobe=j.wardrobe&&{...j.wardrobe,characters:j.wardrobe.characters.map(row=>row.id===id?{...row,name}:row)}
  return {...state,balance,journey:{...j,wardrobe,characterNames:{...j.characterNames,[id]:name}}}
}
async function refreshPayment({c,a,account,state,at}){
  const j=state.journey
  if(!j.payment)return null
  const allowance=await c.USDC.allowance(account,a.Genesis,at)
  return {...state,blockTag:at.blockTag,journey:{...j,payment:{...j.payment,allowance}}}
}
async function refreshDelivery(ctx){
  const {state,account,a,c,at}=ctx
  const [balance,mail]=await Promise.all([c.Seed.balanceOf(account,at),
    hasMail({account,a,c},state.journey.draws?.[1]?.equippedToken,at)])
  return {...state,blockTag:at.blockTag,balance,mail}
}
async function refreshStarter(ctx){
  const {c,account,state,at,refreshOwnership}=ctx
  const [next,tools]=await Promise.all([refreshOwnership(state),
    Promise.all(state.tools.map(t=>readTool(c,account,t.id,at,t,true)))])
  if(!next)return null
  const items=Array.from(next.items)
  for(const tool of tools)items[tool.id-7000]=tool.held
  return {...next,tools,items}
}
async function refreshDraws(ctx){
  const {c,account,state,at,refreshOwnership}=ctx
  const waiting=state.journey.draws?.filter(e=>e.state===2)??[]
  if(waiting.length){
    const changed=await Promise.all(waiting.map(async e=>{
      const [status,request,stale]=await Promise.all([c.Genesis.status(account,e.pool,at),
        c.RoundRandomness.requests(e.key,at),c.RoundRandomness.stale(e.key,at)])
      return Number(status)!==e.state||stale!==e.stale||(request.state===2n)!==e.relayReady
    }))
    if(!changed.some(Boolean))return state
  }
  return refreshOwnership(state)
}

// Called only after receipt verification, or by the matching read-only poll.
// Keep the original well snapshot's clock anchor until the next well read.
export async function refreshAction(ctx){
  const {c,a,account,state,at,steps=[],scope,refreshOwnership}=ctx
  if(!scope&&!steps.length)return null
  const grants=s=>s.method==='approve'||s.method==='setApprovalForAll'
  const actions=steps.filter(s=>!grants(s))
  const first=actions[0]
  const core=s=>s.target==='Genesis'||s.target==='FarmRoster'||s.target==='Homestead'&&['equip','unequip'].includes(s.method)
  if(first?.target==='UnlockCatalog'&&!state.playing)return {...state,blockTag:at.blockTag,balance:await c.Seed.balanceOf(account,at)}
  async function readFrame(){
    const [calendar,weather]=await c.Homestead.currentWorld(state.journey.draws[2].equipped,at)
    return clockFrame(state,at.blockTag,calendar,weather)
  }
  if(scope==='draws'||actions.some(core)){
    const next=await (scope==='draws'?refreshDraws(ctx):refreshOwnership(state))
    // Polls with no new result keep their identity. A changed ownership
    // snapshot needs a matching clock, even when the selected farm stayed.
    if(!next||next===state||!next.playing)return next
    return {...next,blockTag:at.blockTag,live:await readFrame()}
  }
  if(!state.playing){
    if(!actions.length&&steps.some(s=>s.target==='USDC'))return refreshPayment(ctx)
    if(first?.target==='PaidDraw'&&first.method!=='claimPaid')return refreshDelivery(ctx)
    return refreshOwnership(state)
  }
  async function patch(){
    if(scope==='starter')return refreshStarter(ctx)
    if(scope==='camp')return refreshCamp(ctx)
    if(scope?.plot!=null){
      const index=scope.plot
      if(!Number.isInteger(index)||index<0||index>=state.journey.garden.unlockedPlots)return null
      const garden=state.journey.garden,plots=garden.plots.slice()
      plots[index]=await readPlot(c,account,index,at)
      return {...state,journey:{...state.journey,garden:{...garden,plots}}}
    }
    if(scope?.pen!=null){
      const pen=Number(scope.pen)
      if(!Number.isInteger(pen)||pen<0||pen>=3)return null
      return {...state,ranch:{...state.ranch,...await readPens(ctx,new Set([pen]))}}
    }
    if(scope==='vitals'){
      const [vitals,meal,beer]=await Promise.all([readVitals(c,account,at),readMealEffect(c,account,at),readBeer(c,account,at)])
      return {...state,vitals,meal,beer}
    }
    if(scope)return null
    const field=await refreshField(ctx)
    if(field)return field
    if(!first)return state
    if(first.target==='PaidDraw'){
      if(['renameCharacter','paidRename'].includes(first.method))return refreshName(ctx,first.args[0],first.method==='paidRename')
      const delivery=await refreshDelivery(ctx)
      return first.method==='claimPaid'?refreshOwnership(delivery):delivery
    }
    if(actions.some(s=>s.target==='Apparel'||s.target==='Furniture')){
      let next=state
      for(const s of actions){
        if(s.target==='Apparel')next=await refreshLook({...ctx,state:next},s.method==='buy'?null:s.args[0])
        else if(s.target==='Furniture'){
          if(s.method!=='buy')next=await refreshHouse({...ctx,state:next},s.args[0])
        }else{
          next=await refreshField({...ctx,state:next,steps:[s]})
          if(!next)return null
        }
        if(s.method==='buy')next={...next,balance:await c.Seed.balanceOf(account,at)}
      }
      return next
    }
    const board=await refreshBoard(ctx)
    if(board)return board
    if(first.target==='RoundRandomness')return refreshOwnership(await refreshDelivery(ctx))
    return null
  }
  const [live,next]=await Promise.all([readFrame(),patch()])
  if(!next)return null
  return {...next,blockTag:at.blockTag,live,
    ...(next.ranch?.pens!==state.ranch?.pens?{ranch:{...next.ranch,tick:Number(live.tick)}}:{}),
    ...(actions.some(s=>s.method==='drawWater')?{tick:live.tick,calendar:live.calendar,weather:live.weather}:{})}
}
