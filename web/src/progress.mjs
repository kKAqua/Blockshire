import {check,same,roundId} from './chain.mjs'

export const propIds=[1000,1001,1002,2000,2001,2002]
export const labels=['创世角色','小屋','农场']
const keys=['character','house','farm']

export async function snapshot(ctx){
  const {contracts:c,provider,account,addresses:a}=ctx
  const block=await provider.getBlockNumber()
  const at={blockTag:block}
  const [active,seed,eth,e,round]=await Promise.all([
    c.Genesis.active(account,at),c.Seed.balanceOf(account,at),provider.getBalance(account,block),
    c.Homestead.equipped(account,at),c.RoundRandomness.roundId(at)
  ])
  check(round===roundId,'轮次校验失败，请重新连接。')
  const equipment={character:e.hasCharacter?Number(e.character):null,house:Number(e.house),farm:Number(e.farm)}
  check((!equipment.farm||[2000,2001,2002].includes(equipment.farm)) && (!equipment.house||[1000,1001,1002].includes(equipment.house)) && (equipment.character===null||equipment.character<=12),'装配的资产不在本轮图鉴中，请核对版本。')
  return {...ctx,active,seed,block,eth,equipment}
}
export async function admission(ctx,token){
  const {account,contracts:c,addresses:a,block}=ctx
  const at={blockTag:block}
  check(['MockUSDC','MockUSDT'].includes(token),'未知入场币种')
  const [seats,quote,balance,allowance,claimed,grant]=await Promise.all([
    c.Genesis.seatsLeft(at),c.Genesis.quotes(a[token],at),c[token].balanceOf(account,at),
    c[token].allowance(account,a.Genesis,at),c[token].claimed(account,at),c.Seed.STARTER_GRANT(at)
  ])
  const price=quote.price,version=quote.version
  const next=seats===0n?'full':price!==1000000n?'closed':balance<price?claimed?'short':'faucet':allowance<price?'approve':'activate'
  return {token,seats,price,version,balance,allowance,claimed,grant,next}
}
export async function loadDraw(ctx,i){
  const {contracts:{Genesis:g,RoundRandomness:r,GenesisProperties:p,GenesisCharacters:c},addresses:a,account,block}=ctx
  const at={blockTag:block}
  const [local,status]=await Promise.all([g.requestOf(account,i,at),g.status(account,i,at)])
  const d={i,local,status:Number(status),owned:false}
  if(!local){check(d.status===1,'抽卡状态暂时不一致');return {...d,next:'requestDraw'}}
  const [draw,key]=await Promise.all([g.draws(local,at),r.vrfId(a.Genesis,local,at)])
  check(same(draw.player,account)&&Number(draw.category)===i&&status===draw.state&&key>0n,'请求与钱包不一致，已暂停。')
  const req=await r.requests(key,at)
  check(same(req.consumer,a.Genesis)&&req.localId===local&&req.state>0n,'随机数请求编号不一致，已暂停。')
  Object.assign(d,{key,relay:Number(req.state),received:draw.received})
  if(d.status===2){
    if(d.relay===1)return {...d,next:'pending'}
    if(d.relay===2)return {...d,next:'deliver'}
    check(i===0&&draw.received,'等待链上状态更新，请刷新。')
    // The queue is private, while assigned and every draw are public. Never suggest paying
    // for an empty settle transaction if an earlier character lacks a delivered word.
    const assigned=Number(await g.assigned(at))
    const earlier=await Promise.all(Array.from({length:Number(local)-1},(_,j)=>g.draws(j+1,at)))
    const blocked=earlier.filter(v=>v.category===0n).slice(assigned).some(v=>!v.received)
    return {...d,next:blocked?'queue':'settleCharacters'}
  }
  check([3,4].includes(d.status)&&d.relay===3,'抽卡记录不完整，请稍后刷新。')
  d.id=Number(draw.tokenId)
  check(i===0 ? d.id>=0&&d.id<13 : Math.floor(d.id/1000)===i && propIds.includes(d.id),'资产种类与请求不匹配')
  if(d.status===3)return {...d,next:'claim'}
  d.owned=i===0?same(await c.ownerOf(d.id,at),account):(await p.balanceOf(account,d.id,at))>0n
  return {...d,next:d.owned?'owned':'moved'}
}
export async function drawRoom(ctx){
  const [draws,budget]=await Promise.all([
    Promise.all([0,1,2].map(i=>loadDraw(ctx,i))),ctx.provider.getBalance(ctx.addresses.RoundRandomness,ctx.block)
  ])
  return {draws,budget}
}
export async function wardrobe(ctx){
  const {contracts:{GenesisCharacters:c,GenesisProperties:p,Homestead:h,Wildlife:w},account,block,equipment}=ctx
  const at={blockTag:block}
  const [count,balances,planted,locked]=await Promise.all([
    c.balanceOf(account,at),p.balanceOfBatch(propIds.map(()=>account),propIds,at),h.planted(account,at),w.locked(account,at)
  ])
  const ids=Array.from({length:13},(_,i)=>i)
  const chars=count===0n?[]:await Promise.all(ids.map(async id=>{
    try{return same(await c.ownerOf(id,at),account)?id:null}
    catch(e){if(e.revert?.name==='ERC721NonexistentToken'||e.data?.startsWith('0x7e273289'))return null;throw e}
  }))
  const inventory=[chars.filter(i=>i!==null),...([1,2].map(i=>propIds.filter((id,j)=>Math.floor(id/1000)===i && balances[j]>0n)))]
  for(const [i,field] of keys.entries()){
    const id=equipment[field]
    check((i===0?id===null:!id)||inventory[i].includes(id),'钱包和装配记录不同步，请稍后重试。')
  }
  return {inventory,locked:locked||planted>0n,balances}
}
export async function publicStatus(ctx){
  const {contracts:c,addresses:a,provider}=ctx
  check(Number(await provider.send('eth_chainId',[]))===84532,'公共节点网络不匹配')
  const block=await provider.getBlockNumber()
  const at={blockTag:block}
  const [id,seats,admitted,orders,budget,quote]=await Promise.all([
    c.RoundRandomness.roundId(at),c.Genesis.seatsLeft(at),c.Genesis.admitted(at),
    c.Marketplace.orderCount(at),provider.getBalance(a.RoundRandomness,block),c.Genesis.quotes(a.MockUSDC,at)
  ])
  check(id===roundId && seats+admitted===13n,'公共节点返回的轮次不匹配')
  return {block,seats,admitted,orders,budget,price:quote.price}
}
