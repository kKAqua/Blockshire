import test from 'node:test'
import assert from 'node:assert/strict'
import {Interface, keccak256, parseEther} from 'ethers'
import {snapshot, prepareLimits, parseLimits} from './quest-rc7.mjs'

const unit = parseEther('1')
const board = '0x'+'1'.repeat(40), home = '0x'+'2'.repeat(40), owner = '0x'+'3'.repeat(40)
const code = '0x6000', hash = '0x'+'d'.repeat(64), blockHash = '0x'+'b'.repeat(64)
const manifest = {addresses:{NpcBoard:board,Homestead:home},codeHashes:{NpcBoard:keccak256(code),Homestead:keccak256(code)}}
const iface = new Interface([
  'function budget(address) view returns(uint256,uint256,uint256,uint256,uint256)',
  'function availability(address) view returns(uint256,uint256,uint256,uint256)',
  'function owner() view returns(address)', 'function setBudgets(uint256,uint256)',
  'event BudgetsChanged(uint256,uint256)',
])
const proposed = [78n*unit,72n*unit]
function setup() {
  const state = {chain:'0x14a34',account:owner,owner,code,limits:[65n*unit,36n*unit],writes:[],simulated:0}
  const send = async(method,params=[])=>{
    const [tx,tag] = params
    switch(method){
      case 'eth_chainId':return state.chain
      case 'eth_accounts':return [state.account]
      case 'eth_blockNumber':return '0x2'
      case 'eth_getBlockByNumber':return {hash:blockHash}
      case 'eth_getCode':return state.code
      case 'eth_call':{
        const {name,args}=iface.parseTransaction(tx)
        assert.equal(tx.to,name==='owner'?home:board)
        if(name==='setBudgets'){
          assert.equal(tx.from,owner)
          assert.deepEqual([...args],proposed)
          state.simulated++
          return '0x'
        }
        assert.ok(['0x2','0x3'].includes(tag))
        const values={owner:[state.owner],budget:[20814,...state.limits,20n*unit,20n*unit],
          availability:[14n*unit,14n*unit,state.limits[0]-34n*unit,state.limits[1]-34n*unit]}
        return iface.encodeFunctionResult(name,values[name])
      }
      case 'eth_sendTransaction':
        state.writes.push(tx)
        if(!state.skip)state.limits=proposed
        return hash
      case 'eth_getTransactionByHash':return {...state.writes[0],hash,blockHash,input:state.writes[0].data}
      case 'eth_getTransactionReceipt':return {transactionHash:hash,status:'0x1',blockNumber:'0x3',blockHash,
        logs:state.noEvent?[]:[{address:board,...iface.encodeEventLog(iface.getEvent('BudgetsChanged'),proposed)}]}
      default:throw Error(method)
    }
  }
  const provider={request:({method,params})=>send(method,params)}
  return {state,send,provider}
}
test('whole units at both boundaries, no blank, fractional or oversized limits',()=>{
  assert.deepEqual(parseLimits('78','72'),proposed)
  assert.deepEqual(parseLimits('0','0'),[0n,0n])
  assert.deepEqual(parseLimits('5000','100'),[5000n*unit,100n*unit])
  for(const pair of [['','1'],['1','1.5'],['5001','0'],['1','101'],['1','-3']])assert.throws(()=>parseLimits(...pair))
})
test('RC7 reads and preflight are read-only, setBudgets verifies the receipt and new limits',async()=>{
  const {state,provider,send}=setup()
  const old=await snapshot(manifest,send,owner)
  assert.equal(old.walletAvailable,2n*unit)
  const prepared=await prepareLimits(manifest,provider,old,proposed)
  assert.equal(state.writes.length,0)
  const {results}=await prepared.send()
  assert.equal(results[0].status,'confirmed',results[0].error)
  assert.equal(state.simulated,2)
  assert.equal(state.writes.length,1)
  assert.deepEqual(state.writes[0],{chainId:state.chain,from:owner,to:board,value:'0x0',data:iface.encodeFunctionData('setBudgets',proposed)})
  const current=await snapshot(manifest,send,owner)
  assert.equal(current.walletAvailable,38n*unit)
  assert.equal(current.globalAvailable,44n*unit)
  await assert.rejects(prepareLimits(manifest,provider,current,proposed))
})
test('wrong chain, stale inputs, account, owner or bytecode changes cannot submit',async()=>{
  for(const patch of [{chain:'0x1'},{limits:[77n*unit,36n*unit]},{account:home},{owner:home},{code:'0x60'}]){
    const {state,provider,send}=setup()
    const old=await snapshot(manifest,send,owner)
    const prepared=await prepareLimits(manifest,provider,old,proposed)
    Object.assign(state,patch)
    const {results}=await prepared.send()
    assert.equal(results[0].status,'failed')
    assert.equal(state.writes.length,0)
  }
})
test('missing budget event or mismatched readback never reports success',async()=>{
  for(const patch of [{noEvent:true},{skip:true}]){
    const {state,provider,send}=setup()
    const old=await snapshot(manifest,send,owner)
    const prepared=await prepareLimits(manifest,provider,old,proposed)
    Object.assign(state,patch)
    const {results}=await prepared.send()
    assert.equal(results[0].status,'unknown')
    assert.equal(state.writes.length,1)
  }
})
