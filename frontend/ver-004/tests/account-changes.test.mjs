import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createAccountWatch} from '../game/account-changes.mjs'

const address=n=>'0x'+n.toString(16).padStart(40,'0')
const topic=n=>'0x'+n.toString(16).padStart(64,'0')
const addr={Seed:address(14),Farm:address(15),Items:address(16),Homestead:address(17),
  Marketplace:address(18),RoundPolicy:address(18),Apparel:address(19),USDC:address(20),Wildlife:address(21)}
const account=address(7777),me=topic(7777),other=topic(7778)
const single='0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62'
const batch='0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb'
const dressed='0xd60e5c069a5e203f92c10920de1e7933fc45aeb0cfb8d1e6b47fcb121f8214b6'
function log(address,topics,hash=3,block=101){
  return {address,topics,transactionHash:topic(hash),blockNumber:'0x'+block.toString(16)}
}
function fixture(){
  const f={requests:[],results:[]}
  const c=f.c={account,a:addr,state:{playing:true,blockTag:100,journey:{draws:[{held:[4n]}]}},
    provider:{async send(method,[filter]){
      assert.equal(method,'eth_getLogs')
      f.requests.push(filter)
      if(f.error)throw Error('unsupported')
      return f.results
    }}}
  f.watch=createAccountWatch()
  f.watch.applied(c,c.state)
  f.scan=height=>f.watch.scan(c,{blockTag:height})
  return f
}

test('range is pinned and deduplicated, excluding unrelated users, operator-only actions and public USDC',async()=>{
  const f=fixture()
  f.results=[log(addr.Farm,[batch,me,other,other]),log(addr.Items,[single,me,other,other]),
    log(addr.Homestead,[topic(3),other]),log(addr.Seed,[topic(4),other,other]),
    log(addr.USDC,[topic(4),me,other]),log(addr.Apparel,[dressed,topic(100)])]
  assert.equal(await f.scan(100),null)
  assert.equal(await f.scan(103),null)
  assert.equal(await f.scan(103),null)
  assert.equal(f.requests.length,1)
  const query=f.requests[0]
  assert.equal(query.fromBlock,'0x65')
  assert.equal(query.toBlock,'0x67')
  assert.equal(query.address.length,new Set(query.address).size)
  assert.ok(!query.address.includes(addr.USDC))
})

test('incoming holdings, other tabs, trade, pet and clothing changes request a verified snapshot only',async()=>{
  for(const event of [
    log(addr.Seed,[topic(8),other,me]),log(addr.Farm,[batch,other,other,me]),
    log(addr.Items,[single,other,me,other]),log(addr.Homestead,[topic(6),me]),
    log(addr.Marketplace,[topic(1),topic(80),me,other]),log(addr.Wildlife,[topic(1),me]),
    log(addr.Apparel,[dressed,topic(4)])]){
    const f=fixture(),before=structuredClone(f.c.state)
    f.results=[event]
    assert.deepEqual(await f.scan(101),{scope:'account',blockNumber:101})
    assert.deepEqual(f.c.state,before)
    assert.deepEqual(await f.scan(105),{scope:'account',blockNumber:105})
    assert.equal(f.requests.length,1)
    f.watch.applied(f.c,{...before,blockTag:105},{scope:'account'})
    assert.equal(await f.scan(105),null)
    f.results=[]
    assert.equal(await f.scan(106),null)
    assert.equal(f.requests.at(-1).fromBlock,'0x6a')
  }
})

test('partial patches suppress exact mined actions only and preserve unrelated events in the same block',async()=>{
  const f=fixture()
  f.results=[log(addr.Seed,[topic(8),other,me],10)]
  f.watch.applied(f.c,{blockTag:101},{hashes:[topic(10)]})
  assert.equal(await f.scan(101),null)
  f.results=[log(addr.Homestead,[topic(1),me],11,102),log(addr.Items,[single,other,other,me],12,102)]
  f.watch.applied(f.c,{blockTag:102},{hashes:[topic(11)]})
  assert.deepEqual(await f.scan(102),{scope:'account',blockNumber:102})
  f.watch.applied(f.c,{blockTag:103},{scope:'vitals'})
  assert.equal((await f.scan(103)).scope,'account')
  f.watch.applied(f.c,{blockTag:103})
  assert.equal(await f.scan(103),null)
})

test('in-flight read cannot overwrite a newer full read or cross accounts',async()=>{
  for(const action of ['applied','reset','switch']){
    const f=fixture()
    let finish
    f.results=new Promise(r=>finish=r)
    const first=f.scan(101)
    assert.equal(await f.scan(102),null)
    assert.equal(f.requests.length,1)
    if(action==='applied')f.watch.applied(f.c,{blockTag:102})
    if(action==='reset')f.watch.reset()
    if(action==='switch')f.watch.applied(fixture().c,{blockTag:102})
    finish([log(addr.Seed,[topic(7),me,other])])
    assert.equal(await first,null)
  }
})

test('errors back off, retry the same uncovered range and use a single full snapshot after a long gap',async()=>{
  const f=fixture()
  f.error=true
  assert.equal(await f.scan(101),null)
  assert.equal(await f.scan(102),null)
  assert.equal(f.requests.length,1)
  f.error=false
  f.results=[log(addr.Seed,[topic(4),me])]
  assert.equal((await f.scan(103)).scope,'account')
  assert.equal(f.requests[1].fromBlock,'0x65')
  f.watch.applied(f.c,{blockTag:103})
  assert.deepEqual(await f.scan(1000),{scope:'account',blockNumber:1000})
  assert.equal(f.requests.length,2)
  f.watch.applied(f.c,{blockTag:1000},{scope:'account'})
  assert.equal(await f.scan(1000),null)
})

test('a slow entry scans contiguous ranges without triggering a second full load',async()=>{
  const f=fixture()
  f.results=[]
  for(const n of [209,212,217])assert.equal(await f.scan(n),null)
  assert.deepEqual(f.requests.map(q=>[Number(q.fromBlock),Number(q.toBlock)]),[[101,148],[149,196],[197,217]])
})
