import test from 'node:test'
import assert from 'node:assert/strict'
import {Interface, ZeroAddress} from 'ethers'
import {openSession} from './token-session.mjs'

const abi = new Interface([
  'function baseURI(address) view returns(string)',
  'function imageURI(address,uint256) view returns(string)',
  'function uri(uint256) view returns(string)',
  'function tokenURI(uint256) view returns(string)',
  'function ownerOf(uint256) view returns(address)',
  'function liveCount() view returns(uint256)',
  'function holder(uint256) view returns(address)',
  'function animalView(uint256) view returns(address,uint8,uint8,uint8,uint256,uint256,uint256,uint8,uint256,uint256)',
])
const address = n => '0x' + String(n).padStart(40,'0')
const packed = String(2n ** 200n + 3n)

function fixture() {
  const roles = ['Genesis','GenesisCharacters','Houses','Farms','Wildlife','Farm','Items',
    'Apparel','Furniture','RoundPolicy','Animals']
  const addresses = Object.fromEntries(roles.map((role, i) => [role, address(i+1)]))
  const calls = []
  const runner = {
    async call(tx) {
      const {name, args} = abi.parseTransaction(tx)
      const role = roles.find(key => tx.to === addresses[key])
      assert.ok(role)
      assert.equal(tx.blockTag, 456)
      calls.push({role, name, args:[...args]})
      let result
      if (name === 'liveCount' && role === 'RoundPolicy') result = 11n
      else if (name === 'animalView' && role === 'RoundPolicy')
        return abi.encodeFunctionResult(name, [address(71),3,0,0,10,11,20,1,0,0])
      else if (name === 'holder' && role === 'Animals') result = [2n, 9n].includes(args[0]) ? ZeroAddress : address(71)
      else if (name === 'ownerOf') result = address(72)
      else if (name === 'baseURI' && role === 'Genesis') result = args[0] === addresses.Houses ? 'ipfs://houses/' : ''
      else if (name === 'imageURI' && role === 'Genesis') result = args[1] === BigInt(packed) ? 'ipfs://image' : ''
      else if (name === 'uri' || name === 'tokenURI') result = name + '/' + role + '/' + args[0]
      else throw Error('unexpected call')
      return abi.encodeFunctionResult(name, [result])
    },
  }
  const releaseTag = 'ver-005-dev'
  const live = {
    contracts:Object.fromEntries(roles.map(role => [role, {target:addresses[role], runner}])),
    custodyAddresses:{...addresses},
    manifest:{tag:releaseTag, chainId:84532, addresses},
  }
  const state = {
    block:456, owners:{Genesis:address(70)}, characterNames:{0:'小麦'},
    rows:[
      {c:0, collection:'GenesisCharacters', id:'4', tokens:['0'], zh:'角色'},
      {c:1, collection:'Houses', id:'3', tokens:['3', packed]},
      {c:2, collection:'Farms', id:'3'},
      {c:3, collection:'Wildlife', id:'7', tokens:['3']},
      {c:6, collection:'Farm', id:'5000', supply:'0'},
      {c:8, collection:'Items', id:'1', supply:'4'},
    ],
  }
  const data = {wardrobe:{goods:[
    {collection:'Apparel', id:1, name:'衣服'}, {collection:'Furniture', id:1001, name:'椅子'},
  ]}}
  return {live, state, data, releaseTag, calls}
}

test('indexes issued ERC-721 IDs and all ERC-1155 designs without conflating collections', async () => {
  const inputs = fixture()
  const session = await openSession(inputs)
  assert.equal(session.tag, inputs.releaseTag)
  assert.equal(session.owner, inputs.state.owners.Genesis)
  assert.equal(session.chainId, 84532)
  assert.equal(session.block, 456)
  const {rows, read} = session
  assert.deepEqual(rows.slice(0, 8).map(r => [r.collection, r.id, r.standard]), [
    ['GenesisCharacters','0','ERC-721'], ['Houses','3','ERC-721'], ['Houses',packed,'ERC-721'],
    ['Wildlife','3','ERC-721'], ['Farm','5000','ERC-1155'], ['Items','1','ERC-1155'],
    ['Apparel','1','ERC-1155'], ['Furniture','1001','ERC-1155'],
  ])
  assert.equal(rows[0].name, '小麦')
  assert.equal(rows[2].source, inputs.state.rows[1])
  assert.equal(rows[6].source, undefined)
  assert.deepEqual(await read({...rows[2], standard:'ERC-1155'}), {
    uri:'tokenURI/Houses/' + packed, base:'ipfs://houses/', imageOverride:'ipfs://image',
    holder:address(72), design:'3',
  })
  assert.deepEqual(await read(rows[4]), {uri:'uri/Farm/5000', base:'', imageOverride:'', design:'5000'})
  assert.deepEqual(await read(rows[6]), {uri:'uri/Apparel/1', base:null, imageOverride:null, design:'1'})
})

test('checks live animal holders including non-custodied IDs and omits retired serials', async () => {
  const inputs = fixture()
  const {addresses, rows, read} = await openSession(inputs)
  assert.equal(addresses.Livestock, inputs.live.custodyAddresses.Animals)
  const animals = rows.filter(r => r.collection === 'Livestock')
  assert.deepEqual(animals.map(r => r.id), ['1','3','4','5','6','7','8','10','11'])
  assert.equal(inputs.calls.filter(x => x.name === 'holder').length, 11)
  assert.deepEqual(await read(animals.at(-1)), {
    uri:'tokenURI/Animals/11', base:null, imageOverride:null, holder:address(71), design:'3',
  })
  const before = inputs.calls.length
  await assert.rejects(read({collection:'Livestock', id:'9'}))
  await assert.rejects(read({collection:'Genesis', id:'1'}))
  assert.equal(inputs.calls.length, before)
})

test('missing optional bindings never cause fallback requests', async () => {
  const inputs = fixture()
  for (const key of ['Animals','Apparel','Furniture']) delete inputs.live.contracts[key]
  const {rows} = await openSession(inputs)
  assert.equal(rows.length, 6)
  assert.deepEqual(inputs.calls, [])
})

test('refuses unknown rounds, address mismatches, unsafe IDs and duplicate tokens before RPC', async () => {
  for (const change of [
    x => {x.live = null},
    x => {x.live.manifest.tag = 'other'},
    x => {x.live.manifest.chainId = 1},
    x => {x.live.custodyAddresses.Animals = address(99)},
    x => {x.live.contracts.Items.target = address(90)},
    x => {x.state.rows[1].tokens.push(Number.MAX_SAFE_INTEGER + 1)},
    x => {x.state.rows[1].tokens.push(packed)},
  ]) {
    const inputs = fixture()
    change(inputs)
    await assert.rejects(openSession(inputs))
    assert.deepEqual(inputs.calls, [])
  }
})

test('aborting a page prevents subsequent requests and rejects stale reads', async () => {
  const inputs = fixture()
  const controller = new AbortController()
  const runner = inputs.live.contracts.Genesis.runner
  const call = runner.call
  runner.call = tx => {
    if (inputs.calls.length === 1) controller.abort()
    return call(tx)
  }
  await assert.rejects(openSession({...inputs, signal:controller.signal}), {name:'AbortError'})
  assert.equal(inputs.calls.filter(x => x.name === 'holder').length, 8)
  const next = new AbortController()
  const {read, rows} = await openSession({...fixture(), signal:next.signal})
  next.abort()
  await assert.rejects(read(rows[0]), {name:'AbortError'})
})
