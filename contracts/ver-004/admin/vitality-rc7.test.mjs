import test from 'node:test'
import assert from 'node:assert/strict'
import {Interface, getCreateAddress, keccak256} from 'ethers'
import {defaultVitality, displayRule, parseVitality} from '../../../tools/toolbox/vitality-rules.mjs'
import {readVitalityRound, snapshotVitality, prepareVitality} from './vitality-chain-rc7.mjs'

import {balancedVitality,vitalityChanges} from './vitality-rc7.mjs'
import {fresh, recover, exert} from '../scripts/pilot-balance-vitals.mjs'
import {effort,newVitals,projected,condition,rest,replenish} from '../../../frontend/ver-004/game/vitality.mjs'

const policy='0x'+'1'.repeat(40), owner='0x'+'2'.repeat(40), other='0x'+'3'.repeat(40)
const village=getCreateAddress({from:policy,nonce:1})
const code='0x6000', hash='0x'+'a'.repeat(64), blockHash='0x'+'b'.repeat(64)
const manifest={tag:'ver-004-rc7',chainId:84532,addresses:{MonetaryPolicy:policy},codeHashes:{MonetaryPolicy:keccak256(code)}}
const abi=new Interface([
  'function owner() view returns(address)', 'function village() view returns(address)',
  'function policy() view returns(address)', 'function vitalityRules() view returns(uint32[42],uint64)',
  'function setVitalityRules(uint32[42],uint64)', 'event VitalityChanged(uint64)',
])
const revision=2n**53n+1n
const current=defaultVitality.with(31,7) // Preserve a previously edited meal.
const next=parseVitality(i=>({2:'720',16:'1.25',21:'75.05',40:'7.91'})[i]??displayRule(current[i],i))
const data=abi.encodeFunctionData('setVitalityRules',[next,revision])

function setup(){
  const state={chain:'0x14a34',account:owner,owner,policy,village,code,childCode:'0x6001',values:current,
    revision,writes:[],simulations:0,readBlocks:[],eventAddress:village,eventRevision:revision+1n}
  const send=async(method,params=[])=>{
    const [tx,block]=params
    switch(method){
      case 'eth_chainId':return state.chain
      case 'eth_accounts':return [state.account]
      case 'eth_blockNumber':return '0x2'
      case 'eth_getBlockByNumber':return {hash:blockHash}
      case 'eth_getCode':return tx===policy?state.code:state.childCode
      case 'eth_call':{
        const {name}=abi.parseTransaction(tx)
        assert.equal(tx.to,['owner','village'].includes(name)?policy:village)
        if(name==='setVitalityRules'){
          assert.equal(tx.from,owner)
          assert.equal(tx.data,data)
          assert.equal(block,'latest')
          state.simulations++
          if(state.revert)throw Error('reverted')
          return '0x'
        }
        assert.ok(['0x2','0x3'].includes(block))
        if(name==='vitalityRules')state.readBlocks.push(block)
        return abi.encodeFunctionResult(name,name==='vitalityRules'?[state.values,state.revision]:[state[name]])
      }
      case 'eth_sendTransaction':
        state.writes.push(tx)
        state.revision=state.afterRevision??revision+1n
        state.values=state.afterValues??next
        return hash
      case 'eth_getTransactionByHash':return {...state.writes[0],hash,blockHash,input:state.writes[0].data}
      case 'eth_getTransactionReceipt':return {transactionHash:hash,status:'0x1',blockNumber:'0x3',blockHash,
        logs:state.noEvent?[]:[{address:state.eventAddress,...abi.encodeEventLog(abi.getEvent('VitalityChanged'),[state.eventRevision])}]}
      default:throw Error(method)
    }
  }
  return {state,send,provider:{request:({method,params})=>send(method,params)}}
}

test('RC7 rejects a substituted deployment file and an unbound VillageEconomy',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify(manifest)))
  await assert.rejects(readVitalityRound(new AbortController().signal))
  for(const patch of [{chain:'0x1'},{code:'0x60'},{childCode:'0x'},{policy:other},{village:other}]){
    const {state,send}=setup()
    Object.assign(state,patch)
    await assert.rejects(snapshotVitality(manifest,send))
    assert.equal(state.writes.length,0)
  }
})

test('RC7 preserves all untouched rules and uint64 precision, simulates twice and sends once',async()=>{
  const {state,send,provider}=setup()
  const prior=await snapshotVitality(manifest,send)
  assert.equal(prior.owner,owner)
  assert.equal(prior.village,village)
  assert.equal(prior.revision,revision)
  assert.deepEqual(prior.values,current)
  assert.deepEqual(next,current.with(2,720).with(16,125).with(21,7505).with(40,791))
  const plan=await prepareVitality(manifest,provider,prior,next)
  assert.equal(state.writes.length,0)
  const {results:[result]}=await plan.send()
  assert.equal(result.status,'confirmed',result.error)
  assert.equal(result.hash,hash)
  assert.equal(state.simulations,2)
  assert.equal(state.readBlocks.at(-1),'0x3')
  await assert.rejects(plan.send())
  assert.deepEqual(state.writes,[{chainId:state.chain,from:owner,to:village,value:'0x0',data}])
})

test('RC7 unchanged, incomplete or inconsistent vitality rules never reach simulation',async()=>{
  const {state,send,provider}=setup()
  const prior=await snapshotVitality(manifest,send)
  for(const values of [current,next.slice(1),next.with(40,10001),next.with(41,101),next.with(8,90)]){
    await assert.rejects(prepareVitality(manifest,provider,prior,values))
  }
  assert.equal(state.simulations,0)
  assert.equal(state.writes.length,0)
})

test('RC7 rechecks the chain, account, owner, code, revision, rules and simulation before signing',async()=>{
  for(const patch of [{chain:'0x1'},{account:other},{owner:other},{code:'0x60'},{childCode:'0x6002'},
    {revision:revision+1n},{values:current.with(31,9)},{revert:true}]){
    const {state,send,provider}=setup()
    const prior=await snapshotVitality(manifest,send)
    const plan=await prepareVitality(manifest,provider,prior,next)
    Object.assign(state,patch)
    const {results:[result]}=await plan.send()
    assert.equal(result.status,'failed')
    assert.equal(state.writes.length,0)
  }
})

test('RC7 requires the right event and exact post-transaction rules and revision',async()=>{
  for(const patch of [{noEvent:true},{eventAddress:other},{eventRevision:revision},
    {afterValues:next.with(31,9)},{afterRevision:revision+2n}]){
    const {state,send,provider}=setup()
    const prior=await snapshotVitality(manifest,send)
    const plan=await prepareVitality(manifest,provider,prior,next)
    Object.assign(state,patch)
    const {results:[result]}=await plan.send()
    assert.equal(result.status,'unknown')
    assert.equal(result.hash,hash)
    assert.equal(state.writes.length,1)
  }
})

test('three-day preset changes only the proposed slots and keeps other live settings',()=>{
  const custom=current.with(20,1500).with(9,8).with(22,11)
  const preset=balancedVitality(custom)
  assert.deepEqual(preset,custom.with(2,900).with(3,6).with(8,65).with(10,70).with(12,1000)
    .with(15,250).with(16,100).with(17,200).with(18,200).with(19,200).with(21,1000)
    .with(30,36).with(40,2000).with(41,40))
  assert.deepEqual(vitalityChanges(custom,preset).map(([,old,v])=>[old,v]),
    [['360','900'],['60','6'],['30','65'],['30','70'],['20','10'],
      ['1.5','2.5'],['0.6','1'],['1.4','2'],['1','2'],['1','2'],['60','10'],
      ['7','36'],['0.5','20'],['20','40']])
  assert.deepEqual(vitalityChanges(preset,balancedVitality(preset)),[])
  assert.throws(()=>balancedVitality(custom.slice(0,41)))
  assert.throws(()=>balancedVitality(custom.with(1,60)))
})

test('three game days of plains wheat match the pilot and player with fatigue and hunger',()=>{
  function run(r,n,animals=0){
    const model=fresh(r)
    let v=newVitals(r,0), time=0
    const labor=(id,count)=>{
      for(let i=0;i<count;i++){
        assert.ok(exert(model,id,r))
        v=effort(v,['plant','water','harvest','feed','trough'][id],time)
        assert.deepEqual([v.stamina,v.satiety],[model.stamina,model.satiety])
      }
    }
    const wait=seconds=>{
      recover(model,seconds,false,0,r)
      time+=seconds
    }
    labor(0,n)
    labor(3,animals)
    if(animals)labor(4,1)
    for(let i=0;i<4;i++){labor(1,n);wait(810)}
    labor(2,n)
    const first=[v.stamina/100,v.satiety/100]
    labor(0,n)
    for(const seconds of [810,810,540]){labor(1,n);wait(seconds)}
    assert.equal(time,5400)
    v=projected(v,time)
    assert.deepEqual([v.stamina,v.satiety],[model.stamina,model.satiety])
    return {first,end:[v.stamina/100,v.satiety/100],v}
  }
  const r=balancedVitality(defaultVitality)
  assert.deepEqual(run(defaultVitality,3,3).end,[85.2,81.37])
  assert.deepEqual(run(r,1).end,[91.86,68.6])
  assert.deepEqual(run(r,3).end,[63.51,65.8])
  assert.deepEqual(run(r,9,3).first,[14.2,73.55])
  const {v,end}=run(r,3,3)
  assert.deepEqual(end,[54.63,65])
  assert.equal(condition(v).energy,'Tired')
  assert.equal(condition(v).hunger,'Hungry')
  assert.equal(projected(v,86400).satiety,4000)
  replenish(v,4,1,5400)
  assert.deepEqual([v.stamina,v.satiety],[5763,10000])
  rest(v,0,5400)
  assert.equal(v.fullAt,5655)
  assert.equal(projected(v,5655).stamina,10000)
})
