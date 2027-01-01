import {AbiCoder,Contract,Wallet,TypedDataEncoder,getAddress,hexlify,isHexString,keccak256,randomBytes,verifyTypedData} from '../ethers.min.js'
import {batchTypes,callsType,grantTypes,sessionABI,sessionDomain} from './game-session-types.mjs?v=d04b8ba9a86d74f4'
import {createWorkQueue} from './game-session-queue.mjs?v=d04b8ba9a86d74f4'
import {sessionRelay} from './game-session-relay.mjs?v=d04b8ba9a86d74f4'

const check=(ok,reason)=>{if(!ok)throw Error(reason)}
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase()
const modules=['Homestead','Workshop','Wildlife','Habitat','Village','NpcBoard','Monetary','WishingPool','OfficialStore']
const positive=n=>typeof n==='bigint'&&n>0n
const slot=n=>Number.isInteger(n)&&n>=0&&n<3
const plot=n=>Number.isInteger(n)&&n>=0&&n<9
export const durations=[1800,7200,28800,86400]
const invalid='Session ended or changed. Open Wallet to check your limits.'
const unit=10n**18n

// Match both the contract and inner method. Never sign atFarm, arbitrary
// calldata, token approvals or an individual leg of a manual purchase.
function permission({target,method,args:v},tasks,a){
  if(!Array.isArray(v)||!modules.includes(target)||typeof method!=='string')return 0
  const [x,y,z]=v
  switch(target+'.'+method){
    case 'Workshop.drawWater':return v.length===1&&[7002,7003].includes(x)?1:0
    case 'Homestead.plant':return v.length===2&&plot(x)&&Number.isInteger(y)&&y>=0&&y<16?1:0
    case 'Homestead.water':
    case 'Homestead.harvest':
    case 'Homestead.fertilize':return v.length===1&&plot(x)?1:0
    case 'Workshop.fillTrough':return v.length===1&&slot(x)?2:0
    case 'Wildlife.feedAnimalAt':
    case 'Wildlife.feedAcceleratedAt':
    case 'Wildlife.collectAt':return v.length===2&&slot(x)&&slot(y)?2:0
    case 'Habitat.setEquipped':return v.length===2&&positive(x)&&typeof y==='boolean'?2:0
    case 'Village.eat':return v.length===3&&[4001n,4004n,4006n,6001n].includes(x)&&positive(y)&&positive(z)?4:0
    case 'Village.sleep':return v.length===2&&typeof x==='bigint'&&x>=0n&&positive(y)?4:0
    case 'Village.wake':return !v.length?4:0
    case 'Village.brew':return v.length===2&&positive(x)&&positive(y)?4:0
    case 'Village.drinkBeer':return v.length===1&&positive(x)?4:0
    case 'NpcBoard.acceptAtTerms':return v.length===4&&positive(x)&&positive(z)&&positive(v[3])?8:0
    case 'NpcBoard.recordRain':return !v.length?8:0
    case 'NpcBoard.deliver':
      if(v.length!==2||!positive(x)||typeof y!=='bigint'||y<0n)return 0
      return tasks?.some(t=>t.npcId===x&&t.day===y&&t.water===true)?8:64
    case 'Workshop.craftAtCost':return v.length===3&&v.every(positive)?64:0
    case 'Wildlife.scout':return !v.length?16:0
    case 'Homestead.buyAtPrice':return v.length===3&&Number.isInteger(x)&&x>=3000&&x<=3015&&y===1&&positive(z)?16:0
    case 'Monetary.buyMeal':return v.length===4&&Number.isInteger(x)&&x>=0&&x<5&&positive(z)?16:0
    case 'Workshop.buyToolAt':return v.length===4&&[7002,7003,7004,7005,7006].includes(y)&&positive(z)?16:0
    case 'OfficialStore.buyAt':return v.length===6&&positive(x)&&positive(z)&&positive(v[4])&&
      (same(y,a?.Items)&&[7000n,7001n].includes(z)||same(y,a?.Farm)&&z>=3000n&&z<=3015n)?16:0
    case 'WishingPool.wish':return v.length===1&&[1,5,10].includes(x)?48:0
    default:return 0
  }
}

export function sessionRoute(plan,permissions,farm,tasks,a){
  const steps=plan?.steps
  if(!Array.isArray(steps)||!steps.length||steps.length>9||plan.starter||plan.preference||
    plan.farm!==undefined||!Number.isSafeInteger(farm)||farm<0)return null
  let required=0
  for(const step of steps){
    if(!step||step.farmKey!==undefined&&step.farmKey!==farm)return null
    const flag=permission(step,tasks,a)
    if(!flag||(Number(permissions)&flag)!==flag)return null
    required|=flag
  }
  if(required&112)return 'review'
  if(steps.length===1&&['Homestead','Workshop','Wildlife'].includes(steps[0].target))return 'queue'
  return 'quick'
}

// Estimate from the same live quotes used to create these steps. The
// gateway independently computes consumption when the batch executes.
export function budgetWarning(state,steps,grant){
  let seed=0n,items=0n
  for(const {method,args:[x,y,z,,payment]} of steps){
    switch(method){
      case 'plant':case 'fertilize':case 'drinkBeer':items++;break
      case 'eat':items+=y;break
      case 'brew':items+=BigInt(state.beer.rules[0])*x;break
      case 'feedAcceleratedAt':case 'feedAnimalAt':
        items+=BigInt(state.ranch.pens[x].rules.amount)+(method==='feedAcceleratedAt'?1n:0n)
        break
      case 'deliver':{
        const task=state.tasks?.find(t=>t.npcId===x&&t.day===y)
        if(!task)throw Error('Check the active task before delivery.')
        if(!task.water)items+=task.units
        break
      }
      case 'craftAtCost':items+=z;break
      case 'buyAtPrice':case 'buyMeal':case 'buyToolAt':seed+=z;break
      case 'buyAt':seed+=payment;break
      case 'wish':seed+=BigInt(x)*unit;break
    }
  }
  const reason=grant.actionsUsed+BigInt(steps.length)>grant.actionLimit?'Action':
    grant.seedSpent+seed>grant.seedLimit?'SEED':grant.itemsUsed+items>grant.itemLimit?'Item':''
  return reason&&reason+' limit exceeded. Use your wallet for this action outside the session, or cancel.'
}

function checkLimits(choice,policy){
  const {duration,permissions,seedLimit,itemLimit,actionLimit}=choice
  check(durations.includes(duration)&&duration<=policy.maxDuration,'Choose an available session length.')
  check(Number.isInteger(permissions)&&permissions>0&&permissions<=127&&
    (permissions&Number(policy.permissions))===permissions&&(!(permissions&32)||(permissions&16)),
    'Check the selected permissions. Wishes also require SEED spending.')
  check(typeof seedLimit==='bigint'&&seedLimit>=0n&&seedLimit<=policy.maxSeed&&seedLimit<=1000n*unit&&
    (permissions&16?seedLimit>0n:seedLimit===0n),'Check your SEED cap and spending permissions.')
  check(typeof itemLimit==='bigint'&&itemLimit>=0n&&itemLimit<=policy.maxItems&&itemLimit<=10000n&&
    positive(actionLimit)&&actionLimit<=policy.maxActions&&actionLimit<=2000n,'Check your item and action limits.')
}
const contractSignature=['function isValidSignature(bytes32 digest,bytes signature) view returns(bytes4)']

// Only the typed Grant goes to the main wallet. Keep both secrets in this
// closure. A public session summary never contains a signer or a signature.
export function createGameSession({config,account,provider,state,addresses,contracts,identity,request,verify,
    blocked,canonical,confirmed,revokeTransaction,transport}){
  const {gateway,gatewayHash,relayURL}=config
  if(!isHexString(gateway,20)||!isHexString(gatewayHash,32))return null
  const contract=new Contract(gateway,sessionABI,provider)
  const domain=sessionDomain(gateway)
  const queue=createWorkQueue()
  let active,expiry,authorizing=false,submitting=false,revision=0
  const relay=sessionRelay({gateway,relayURL,account,provider,abi:contract.interface,identity,canonical,transport,
    finish:(record,steps,block,verified)=>{
      if(!verified)stop()
      else if(active?.id===record.grantId)active.next=BigInt(record.nonce)+1n
      confirmed(record.id,block,steps,active?.grant.farm,verified)
    }})
  let paint
  function showWork(){
    // A detached scene must never affect a submitted operation.
    try{
      if(!paint)return
      const id=active?.grant.farm===state().farmRoster?.active?active?.id:null
      paint(id?queue.plotWork(id,relay.submitted(id)):[])
    }catch{}
  }
  const stop=()=>{
    clearTimeout(expiry)
    active=undefined
    revision++
    queue.cancel()
    showWork()
  }
  function current(){
    if(!active)return
    const {grant,id,used}=active
    if(grant.validUntil<=Math.floor(Date.now()/1000)){stop();return}
    return {id,...grant,...used}
  }
  function route(plan){
    const grant=current()
    if(!grant||!state().playing||authorizing||grant.farm!==state().farmRoster?.active||
      plan?.gameBatch&&plan.gameBatch!==grant.id)return null
    return sessionRoute(plan,grant.permissions,grant.farm,state().tasks,addresses)
  }
  async function budget(plan){
    const grant=current()
    check(grant,invalid)
    const {seedSpent,itemsUsed,actionsUsed}=await contract.usage(grant.id)
    check(active?.id===grant.id,invalid)
    return budgetWarning(state(),plan.steps,{...grant,seedSpent,itemsUsed,actionsUsed})
  }
  async function checkCode(){
    await identity()
    const head=await provider.getBlock('latest')
    check(head?.number>0&&head?.timestamp>0,'Missing Base Sepolia block.')
    const code=await provider.getCode(gateway,head.number)
    check(code&&code!=='0x'&&same(keccak256(code),gatewayHash),'Session contract unavailable. Use manual wallet confirmation.')
    return head
  }
  async function inspect(){
    const head=await checkCode()
    const at={blockTag:head.number},entry=active
    const [policy,epoch,used]=await Promise.all([contract.policy(at),contract.epoch(account,at),
      entry&&contract.usage(entry.id,at)])
    if(entry&&active===entry){
      const g=entry.grant
      if(g.epoch!==epoch||g.revision!==policy.revision||g.validUntil<=head.timestamp)stop()
      else entry.used={nonce:used.nonce,seedSpent:used.seedSpent,itemsUsed:used.itemsUsed,actionsUsed:used.actionsUsed}
    }
    return {head,policy,epoch,session:current()}
  }
  async function start(choice,valid=()=>true){
    check(!active&&!authorizing&&!submitting&&!blocked()&&relayURL,'Session unavailable. Check Wallet first.')
    authorizing=true
    const ticket=++revision,roster=state().farmRoster
    const farm=roster?.active
    const ready=()=>ticket===revision&&valid()&&!blocked()&&state().playing&&state().farmRoster===roster&&
      Number.isSafeInteger(farm)&&roster.equipped.includes(farm)
    try{
      const {head,epoch,policy}=await inspect()
      check(ready(),'Select an equipped farm first.')
      checkLimits(choice,policy)
      check(same(await contract.modules(0,{blockTag:head.number}),addresses.Homestead),
        'The session contract belongs to a different world.')
      const key=new Wallet(hexlify(randomBytes(32)))
      const {permissions,itemLimit,actionLimit,seedLimit,duration}=choice
      const grant={player:account,key:key.address,farm,permissions,seedLimit,itemLimit,actionLimit,
        validAfter:head.timestamp,validUntil:head.timestamp+duration,epoch,revision:policy.revision}
      const id=TypedDataEncoder.hash(domain,grantTypes,grant)
      const payload=TypedDataEncoder.getPayload(domain,grantTypes,grant)
      await identity()
      check(ready(),invalid)
      const approval=await request('eth_signTypedData_v4',[account,JSON.stringify(payload)])
      check(ready()&&isHexString(approval,true),invalid)
      let signed=false
      try{signed=same(verifyTypedData(domain,grantTypes,grant,approval),account)}catch{}
      if(!signed&&await provider.getCode(account)!=='0x'){
        signed=await new Contract(account,contractSignature,provider).isValidSignature(id,approval)==='0x1626ba7e'
      }
      check(signed,'The wallet signature did not match this game session.')
      const latest=await inspect()
      check(ready()&&latest.epoch===epoch&&latest.policy.revision===grant.revision&&latest.head.timestamp<grant.validUntil,invalid)
      active={grant,key,approval,id,next:0n,used:{nonce:0n,seedSpent:0n,itemsUsed:0n,actionsUsed:0n}}
      expiry=setTimeout(stop,Math.max(0,grant.validUntil*1000-Date.now()))
      expiry.unref?.()
      return current()
    }finally{authorizing=false}
  }
  async function revoke(){
    check(!authorizing,'Check your wallet first.')
    stop()
    authorizing=true
    try{
      await checkCode()
      const call={to:gateway,data:contract.interface.encodeFunctionData('revokeAll',[])}
      await provider.call({...call,from:account})
      await identity()
      return await revokeTransaction(call)
    }finally{authorizing=false}
  }
  async function execute(plan,reviewed,notify){
    check(!submitting&&!authorizing&&!blocked(),'Check the previous request before continuing.')
    const entry=active,roster=state().farmRoster,steps=structuredClone(plan.steps)
    const checked={...plan,steps}
    const ready=()=>entry&&entry===active&&state().farmRoster===roster&&!blocked()&&
      (reviewed?route(checked)==='review':['queue','quick'].includes(route(checked)))
    check(ready(),invalid)
    submitting=true
    try{
      notify('Checking session permissions and farm supplies…')
      await plan.validate?.()
      check(ready(),invalid)
      const [{head,session}]=await Promise.all([inspect(),verify(steps,roster)])
      check(ready()&&session?.id===entry.id&&session.nonce===entry.next,invalid)
      const warning=budgetWarning(state(),steps,session)
      check(!warning,warning)
      const targets=[...new Set(steps.map(step=>step.target))]
      await Promise.all(targets.map(async name=>{
        const destination=await contract.modules(modules.indexOf(name),{blockTag:head.number})
        check(same(destination,addresses[name]),'Game session module mismatch. Reconnect your wallet.')
      }))
      const calls=steps.map(({target,method,args})=>({
        target:getAddress(addresses[target]),data:contracts[target].interface.encodeFunctionData(method,args)
      }))
      const callsHash=keccak256(AbiCoder.defaultAbiCoder().encode([callsType],[calls]))
      const {grant,id:grantId,key,approval}=entry
      const deadline=Math.min(head.timestamp+75,grant.validUntil),nonce=session.nonce
      check(ready()&&deadline>head.timestamp,invalid)
      const signature=await key.signTypedData(domain,batchTypes,{grantId,nonce,deadline,callsHash})
      const data=contract.interface.encodeFunctionData('execute',[grant,approval,nonce,deadline,calls,signature])
      // Simulate the complete atomic batch, including item use, allowance,
      // service policy, farm ownership and aggregate budgets, before relaying.
      await provider.call({to:gateway,data})
      await identity()
      check(ready(),invalid)
      await relay.submit({grantId,nonce,deadline,data,work:steps},notify)
    }finally{submitting=false}
  }
  return {start,stop,revoke,route,current,inspect,execute,budget,relayURL,gateway,
    offer:plan=>!!relayURL&&!current()&&state().playing&&!!sessionRoute(plan,15,state().farmRoster?.active,state().tasks,addresses),
    watchWork:fn=>{paint=fn},showWork,
    enqueue(plan,send,notify){
      const result=queue.enqueue(plan,active.id,send,notify)
      showWork()
      return result.finally(showWork)
    },
    queued:queue.busy,pending:relay.pending,resume:()=>relay.reconcile().finally(showWork),busy:()=>authorizing||submitting}
}
