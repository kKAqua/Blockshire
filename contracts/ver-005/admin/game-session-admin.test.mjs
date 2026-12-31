import assert from 'node:assert/strict'
import test from 'node:test'
import {Interface,keccak256,parseEther,getAddress,ZeroAddress} from 'ethers'
import {
  gameSessionAbi, defaultPolicy, policyChange, policyReadback, bindGateway,
  inspectSession, policyArgs, grantNames
} from './game-session-admin.mjs'

const address=n=>getAddress('0x'+n.toString(16).padStart(40,'0'))
const modules=['Homestead','Workshop','Wildlife','Habitat','VillageEconomy','NpcBoard','MonetaryPolicy','WishingPool','OfficialStore']
const addresses=Object.fromEntries(modules.map((m,i)=>[m,address(i+1)]))
const fixture={gateway:address(100),gatewayHash:keccak256('0x6001')}
const tag={blockTag:23}
const getCode=async(a,block)=>{assert.equal(a,fixture.gateway);assert.equal(block,23);return '0x6001'}
const gateway={
  target:fixture.gateway,
  policy:async at=>{assert.equal(at,tag);return [...defaultPolicy]},
  owner:async at=>{assert.equal(at,tag);return address(99)},
  modules:async (i,at)=>{assert.equal(at,tag);return address(i+1)}
}

test('only setPolicy can write through Dashboard, and requires a fresh explicit change',()=>{
  const writes=new Interface(gameSessionAbi).fragments.filter(x=>x.type==='function'&&!x.constant)
  assert.deepEqual(writes.map(w=>w.name),['setPolicy'])
  assert.deepEqual(defaultPolicy,[86400n,parseEther('100'),500n,500n,127n,1n])
  assert.throws(()=>policyChange(defaultPolicy,defaultPolicy),/未变化/)
  assert.throws(()=>policyChange(defaultPolicy,[1800n,...defaultPolicy.slice(1,5),2n]),/版本/)
  const args=policyArgs(['1800','0.01','1','1'],0,1n)
  const change=policyChange(defaultPolicy,args)
  assert.equal(change.target,'GameSessions')
  assert.equal(change.method,'setPolicy')
  assert.match(change.impact,/失效/)
  assert.equal(grantNames(0n),'已暂停')
  assert.deepEqual(change.args,[1800n,10n**16n,1n,1n,0n,1n])
  const confirmed=[...args.slice(0,5),2n]
  assert.deepEqual(policyReadback(change.args,confirmed),confirmed)
  assert.throws(()=>policyReadback(args,defaultPolicy))
  assert.throws(()=>policyReadback(args,confirmed.with(2,2n)))
  assert.throws(()=>policyReadback(args,confirmed.with(5,3n)))
})

test('reject malformed or unsafe permissions, units and caps',()=>{
  assert.deepEqual(policyArgs(['86400','1000','10000','2000'],127,4n),[86400n,parseEther('1000'),10000n,2000n,127n,4n])
  const values=['7200','100','100','100']
  for(const [i,v] of [[0,'1799'],[0,'86401'],[0,'1e4'],[1,'-1'],[1,''],[1,'1000.1'],[1,'0.1234567890123456789'],
    [2,'0'],[2,'1.05'],[2,'10001'],[3,'0'],[3,'2001']])
    assert.throws(()=>policyArgs(values.with(i,v),127,1n))
  for(const mask of [128,32,33,-1])assert.throws(()=>policyArgs(values,mask,1n))
})

test('gateway requires its code and all nine linked modules at the displayed block',async()=>{
  const load=(cfg=fixture,map=addresses,stub=gateway)=>bindGateway(cfg,map,{getCode},tag,class{constructor(){return stub}})
  assert.equal(await load({gateway:'',gatewayHash:''}),null)
  assert.equal((await load()).owner,address(99))
  await assert.rejects(load({...fixture,gatewayHash:keccak256('0x6002')}))
  await assert.rejects(load({...fixture,gateway:ZeroAddress}))
  await assert.rejects(load(fixture,addresses,{...gateway,owner:()=>ZeroAddress}))
  for(const mod of modules){
    await assert.rejects(load(fixture,{...addresses,[mod]:address(12)}),/轮次/)
    await assert.rejects(load(fixture,{...addresses,[mod]:undefined}))
  }
})

test('independent epoch and grant queries stay pinned to the selected snapshot',async()=>{
  const id='0x'+'ab'.repeat(32),player=address(44)
  const stub={
    epoch:async (who,at)=>{assert.equal(who,player);assert.equal(at,tag);return 3n},
    usage:async (key,at)=>{assert.equal(id,key);assert.equal(at,tag);return [2n,parseEther('12.55'),6n,7n]}
  }
  assert.deepEqual(await inspectSession(stub,tag,player,''),{player,epoch:3n})
  assert.deepEqual(await inspectSession(stub,tag,'',id),{id,nonce:2n,spent:'12.55',items:6n,actions:7n})
  for(const pair of [['',''],[ZeroAddress,''],[player,id],['','0x12'],['invalid','']])
    await assert.rejects(inspectSession(stub,tag,...pair))
})
