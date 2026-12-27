import test from 'node:test'
import assert from 'node:assert/strict'
import {Interface, keccak256, ZeroAddress} from 'ethers'
import {openSession} from './token-session.mjs'

const abi = new Interface([
  ...['wardrobe','characters','furniture','houses','animalNFT','policy'].map(name=>'function '+name+'() view returns(address)'),
  'function metadataJSON(uint256) view returns(string)',
  'function owner() view returns(address)',
  'function setBaseURI(address,string)',
  'function setMetadataBaseURI(address,string)',
  'function setImageURI(address,uint256,string)',
  'function metadataDirectory(address) view returns(bool)',
  'function metadataURI(address,uint256) view returns(string)',
  'event BaseURIChanged(address indexed collection,string uri)',
  'event ImageChanged(address indexed collection,uint256 indexed id,string uri)',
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
      else if (name === 'metadataDirectory' && role === 'Genesis') result = Boolean(runner.stable && args[0] === addresses.Houses)
      else if (name === 'metadataURI' && role === 'Genesis') result = runner.liveURI
      else if (runner.stable && name === 'tokenURI' && role === 'Houses') result = 'ipfs://houses/' + args[0] + '.json'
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

test('registered styles and original types share one library without colliding with token IDs',async()=>{
  const inputs=fixture()
  inputs.state.designCatalog=[
    {kind:1,id:'12',name:'Coat'},{kind:2,id:'6',name:'Ribbon'},{kind:5,id:'65',name:'Lamp'},
    {kind:10,id:'8000',name:'Beans'},{kind:11,id:'8000',name:'Axe'},{kind:12,id:'8001',name:'Sheep'}]
  const {rows}=await openSession(inputs)
  for(const [collection,id] of [['Apparel',1],['Apparel',12],['Apparel',106],['Furniture',1001],['Furniture',1065],
    ['Farm',8000],['Items',8000],['Farm',8001]]){
    const matching=rows.filter(r=>r.collection===collection&&r.id===String(id))
    assert.equal(matching.length,1)
    const base='https://kkaqua.github.io/Blockshire/nft/'+collection+'/'
    assert.equal(matching[0].template,base+'metadata/'+id+'.json')
    assert.equal(matching[0].art,base+'images/'+id+'.png')
  }
  assert.equal(rows[2].template,rows[1].template)
  assert.notEqual(rows[2].id,rows[1].id)
})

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
    holder:address(72), design:'3', directory:false,
  })
  assert.deepEqual(await read(rows[4]), {uri:'uri/Farm/5000', base:'', imageOverride:'', design:'5000', directory:false})
  assert.deepEqual(await read(rows[6]), {uri:'uri/Apparel/1', base:'', imageOverride:null, design:'1', directory:false})
})

test('checks live animal holders including non-custodied IDs and omits retired serials', async () => {
  const inputs = fixture()
  const {addresses, rows, read} = await openSession(inputs)
  assert.equal(addresses.Livestock, inputs.live.custodyAddresses.Animals)
  const animals = rows.filter(r => r.collection === 'Livestock')
  assert.deepEqual(animals.map(r => r.id), ['1','3','4','5','6','7','8','10','11'])
  assert.equal(inputs.calls.filter(x => x.name === 'holder').length, 11)
  assert.deepEqual(await read(animals.at(-1)), {
    uri:'tokenURI/Animals/11', base:'', imageOverride:null, holder:address(71), design:'3', directory:false,
  })
  const before = inputs.calls.length
  await assert.rejects(read({collection:'Livestock', id:'9'}))
  await assert.rejects(read({collection:'Genesis', id:'1'}))
  assert.equal(inputs.calls.length, before)
})

test('include the brewery token in the Farm directory, without duplicating a future sale preset',async()=>{
  const inputs=fixture()
  const beer=inputs.state.beerStock={c:7,collection:'Farm',id:'6100',zh:'小麦啤酒'}
  for (const rows of [inputs.state.rows,[...inputs.state.rows,beer]]) {
    const s=await openSession({...inputs,state:{...inputs.state,rows}})
    const items=s.rows.filter(row=>row.id==='6100')
    assert.equal(items.length,1)
    assert.equal(items[0].collection,'Farm')
    assert.equal(items[0].standard,'ERC-1155')
  }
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

const hex = n => '0x' + n.toString(16)
const hash = n => '0x' + String(n).padStart(64,'0')

// Emulates an injected wallet and the two Genesis setters. No network access.
async function writer() {
  const inputs = fixture()
  const {live, state} = inputs
  const a = live.custodyAddresses
  const deployment = {action:'Genesis', hash:hash(1), blockHash:hash(2), block:300}
  const code = '0x6001'
  live.account = state.owners.Genesis
  live.manifest.receipts = [deployment]
  live.manifest.codeHashes = Object.fromEntries(Object.keys(a).map(k => [k, keccak256(code)]))
  live.manifest.addresses={...a}
  for (const role of ['Apparel','Furniture','Animals']) {
    delete live.manifest.addresses[role]
    delete live.manifest.codeHashes[role]
  }
  inputs.data.apparel=inputs.data.furniture={codeHash:keccak256(code)}
  const session = await openSession(inputs)
  const bases = new Map([[a.Houses,'ipfs://houses/']])
  const stable = new Set()
  const images = new Map([[a.Houses + ':' + packed,'ipfs://image']])
  const log = [], sent = [], simulated = []
  const mock = {
    chain:hex(84532), owner:live.account, account:live.account, code, creation:deployment.blockHash,
    async request({method,params:args}) {
      const [tx, at] = args
      log.push(method)
      if (method === 'eth_chainId') return mock.chain
      if (method === 'eth_accounts') return [mock.account]
      if (method === 'eth_blockNumber') return hex(state.block + sent.length)
      if (method === 'eth_getCode') return mock.code
      if (method === 'wallet_getCapabilities') return mock.atomic ? {[mock.chain]:{atomic:{status:'supported'}}} : {}
      if (method === 'eth_getTransactionReceipt' && tx === deployment.hash)
        return {transactionHash:tx, blockHash:mock.creation, blockNumber:hex(deployment.block), status:'0x1'}
      if (method === 'eth_call') {
        const {name,args:p} = abi.parseTransaction(tx)
        const result = value => abi.encodeFunctionResult(name,[value])
        const bindings={wardrobe:a.Apparel,characters:a.GenesisCharacters,furniture:a.Furniture,
          houses:a.Houses,animalNFT:a.Animals,policy:a.RoundPolicy}
        if (bindings[name]) return result(mock.badBinding===name?address(99):bindings[name])
        if (['tokenURI','uri','metadataURI','metadataJSON'].includes(name)) {
          assert.equal(at, hex(state.block + sent.length))
          const [collection, id] = name === 'metadataURI' ? p : [tx.to, p[0]]
          const base = bases.get(collection)
          const child = [a.Apparel, a.Furniture, a.Animals].includes(collection)
          if (name==='metadataURI' || name==='metadataJSON') assert.equal(child,name==='metadataJSON')
          const stem = [a.Farm, a.Items,a.Apparel,a.Furniture].includes(collection) ? id.toString(16).padStart(64,'0') : String(id)
          if ((name==='uri'||name==='tokenURI') && stable.has(collection)) return result(base + stem + '.json')
          const doc = {
            token_id:String(id),
            image:mock.badImage ? 'ipfs://wrong' : images.get(collection + ':' + id) || 'ipfs://default',
            external_url:base && !child ? base + stem + '.json' : undefined,
            attributes:[{trait_type:'Design ID',value:String(id)}],
          }
          return result('data:application/json;base64,' + Buffer.from(JSON.stringify(doc)).toString('base64'))
        }
        assert.equal(tx.to, a.Genesis)
        if (name === 'owner') return result(mock.owner)
        if (name === 'metadataDirectory') return result(stable.has(p[0]))
        if (name === 'baseURI') return result(bases.get(p[0]) || '')
        if (name === 'imageURI') return result(images.get(p[0] + ':' + p[1]) || '')
        assert.ok(['setBaseURI','setImageURI','setMetadataBaseURI'].includes(name))
        assert.equal(tx.from, live.account)
        assert.equal(tx.value, '0x0')
        assert.equal(at, 'latest')
        simulated.push(tx.data)
        if (mock.revert) throw Error('simulation reverted')
        return '0x'
      }
      if (method === 'eth_sendTransaction' || method === 'wallet_sendCalls') {
        assert.equal(tx.from, live.account)
        assert.equal(tx.chainId, mock.chain)
        if (tx.calls) assert.equal(tx.atomicRequired, true)
        const logs = (tx.calls || [tx]).map(call => {
          assert.equal(call.to, a.Genesis)
          assert.equal(call.value, '0x0')
          assert.ok(simulated.filter(data => data === call.data).length >= 2)
          const {name,args:p} = abi.parseTransaction(call)
          const base = name !== 'setImageURI'
          if (base) {
            bases.set(p[0], p[1])
            if (name === 'setMetadataBaseURI' && p[1]) stable.add(p[0])
            else stable.delete(p[0])
          }
          else images.set(p[0] + ':' + p[1], p[2])
          const event = abi.encodeEventLog(base ? 'BaseURIChanged' : 'ImageChanged', p)
          return {address:mock.badEvent ? a.Farm : a.Genesis, ...event}
        })
        sent.push({tx,logs})
        return tx.calls ? {id:'batch'} : hash(100 + sent.length)
      }
      const transactionHash = hash(100 + sent.length)
      const blockHash = hash(500 + sent.length)
      if (method === 'wallet_getCallsStatus')
        return {id:tx, chainId:mock.chain, status:200, atomic:true, receipts:[{transactionHash}]}
      if (method === 'eth_getBlockByNumber') return {hash:blockHash}
      assert.equal(tx, transactionHash)
      const entry = sent.at(-1)
      if (method === 'eth_getTransactionReceipt')
        return {transactionHash, blockHash, blockNumber:hex(state.block + sent.length),
          from:entry.tx.from, to:entry.tx.to, status:'0x1', logs:entry.logs}
      if (method === 'eth_getTransactionByHash')
        return {...entry.tx, hash:transactionHash, blockHash, input:entry.tx.data}
      throw Error('unexpected RPC ' + method)
    },
  }
  const row = session.rows[2]
  const base = {row, kind:'base', prior:'ipfs://houses/', next:'ipfs://directory/'}
  const image = {row, kind:'image', prior:'ipfs://image', next:'https://example.org/house.png'}
  return {mock, session, sent, simulated, images, bases, stable, log, base, image, a}
}

const projectImage='https://kkaqua.github.io/Blockshire/nft/Houses/images/'+packed+'.png'
test('005 atomic mode verifies independent external_url and image, full IDs and ERC-1155 padding', async () => {
  const {mock, session, sent, simulated, images, bases, base, image, a} = await writer()
  image.next=projectImage
  assert.equal(session.inlineOnly, true)
  mock.atomic = true
  const prepared = await session.prepareBatch([base, image,
    {row:session.rows[4], kind:'base', next:'ipfs://farm/', prior:''}], mock)
  assert.equal(prepared.mode, 'atomic')
  assert.equal(prepared.count, 3)
  assert.equal(sent.length, 0)
  assert.equal(simulated.length, 3)
  image.next = 'ipfs://changed-after-preflight'
  const updates = []
  const {results} = await prepared.send(p => updates.push(p))
  assert.deepEqual(results.map(x => x.status), ['confirmed','confirmed','confirmed'])
  assert.equal(updates.filter(x => x.status === 'confirmed').length, 3)
  assert.equal(sent.length, 1)
  assert.equal(simulated.length, 6)
  assert.equal(images.get(a.Houses + ':' + packed), projectImage)
  assert.equal(bases.get(a.Houses), base.next)
  await assert.rejects(prepared.send())
})

test('005 sequential mode stops on a stale URI and preserves confirmed results', async () => {
  const {mock, session, sent, base, image, images, a} = await writer()
  image.next=projectImage
  const prepared = await session.prepareBatch([base, image,
    {row:session.rows[3], kind:'image', prior:'', next:'https://kkaqua.github.io/Blockshire/nft/Wildlife/images/3.png'}], mock)
  assert.equal(prepared.mode, 'sequential')
  const {results} = await prepared.send(({status}) => {
    if (status === 'confirmed') images.set(a.Houses + ':' + packed, 'ipfs://changed')
  })
  assert.deepEqual(results.map(x => x.status), ['confirmed','failed','skipped'])
  assert.equal(sent.length, 1)
})

test('005 preflight rejects invalid scope, duplicate slots and malformed URLs before contacting the wallet', async () => {
  const {mock, session, base, image, log} = await writer()
  image.next=projectImage
  for (const changes of [
    [base, {...base, row:session.rows[1]}], [image,image], [{...base, row:session.rows[6]}],
    [{...image, row:{collection:'Houses',id:'0'}}], [{...image, next:'http://example.org/x'}],
    [{...base, next:'ipfs://no-slash'}], [{...image, prior:null}], [{...base, kind:'owner'}],
  ]) await assert.rejects(session.prepareBatch(changes,mock))
  assert.deepEqual(log, [])
  const old = fixture()
  old.releaseTag = old.live.manifest.tag = 'historical'
  const prior = await openSession(old)
  assert.equal(prior.inlineOnly, false)
  assert.equal(prior.prepareBatch, undefined)
})

test('005 rechecks network, owner, account, deployment, code and simulation before signing', async () => {
  for (const change of [{chain:'0x1'}, {account:address(97)}, {owner:address(99)}, {creation:hash(7)},
    {code:'0x6002'}, {revert:true}]) {
    const {mock, session, image, sent} = await writer()
    image.next=projectImage
    const prepared = await session.prepareBatch([image], mock)
    assert.equal(prepared.mode, 'single')
    Object.assign(mock, change)
    const {results} = await prepared.send()
    assert.equal(results[0].status, 'failed')
    assert.equal(sent.length, 0)
    await assert.rejects(session.prepareBatch([image], mock))
  }
})

test('005 requires genuine event and rendered JSON, permits clearing to defaults', async () => {
  for (const change of [{badEvent:true},{badImage:true},{}]) {
    const {mock, session, image} = await writer()
    const valid = !change.badEvent && !change.badImage
    image.next = valid ? '' : projectImage
    Object.assign(mock, change)
    const {results} = await (await session.prepareBatch([image], mock)).send()
    assert.equal(results[0].status, valid ? 'confirmed' : 'unknown')
    assert.equal(results[0].hash, hash(101))
  }
})

test('historical fixed URI inspection still reads directly from the same block', async () => {
  const inputs = fixture()
  const runner = inputs.live.contracts.Genesis.runner
  runner.stable = true
  runner.liveURI = 'data:application/json;base64,' + Buffer.from(JSON.stringify({token_id:packed})).toString('base64')
  const {rows, read} = await openSession(inputs)
  const result = await read(rows[2])
  assert.equal(result.directory, true)
  assert.equal(result.uri, 'ipfs://houses/' + packed + '.json')
  assert.equal(result.liveURI, runner.liveURI)
  assert.deepEqual(inputs.calls.at(-1), {
    role:'Genesis', name:'metadataURI', args:[inputs.live.custodyAddresses.Houses,BigInt(packed)],
  })
})

test('005 rejects all fixed JSON directories and character overrides before wallet calls',async()=>{
  const {mock,session,image,log}=await writer()
  for(const row of session.rows) {
    const next='https://meta.example/nft/'+row.collection+'/metadata/'
    await assert.rejects(session.prepareBatch([{row,kind:'directory',prior:'',next}],mock),/外部 JSON/)
    if(['Apparel','Furniture','Livestock','GenesisCharacters'].includes(row.collection))
      await assert.rejects(session.prepareBatch([{...image,row,prior:'',next:projectImage}],mock),/角色图片|不开放/)
  }
  for(const next of [image.next,'ipfs://unset','https://kkaqua.github.io/Blockshire/../outside.png'])
    await assert.rejects(session.prepareBatch([{...image,next}],mock),/PNG/)
  assert.deepEqual(log,[])
})

test('005 reads at the snapshot or the receipt, whichever is newer, without a metadata mirror',async()=>{
  const inputs=fixture(),runner=inputs.live.contracts.Genesis.runner
  const session=await openSession(inputs)
  runner.getBlock=async height=>({number:height,hash:hash(height)})
  for(const minimum of [0,456,510]) {
    const height=Math.max(session.block,minimum)
    assert.deepEqual(await session.auditBlock(minimum),{height,hash:hash(height)})
  }
  await assert.rejects(session.auditBlock(-1))
  runner.getBlock=async()=>null
  await assert.rejects(session.auditBlock(),/区块/)
})

test('audit raw reads use the specified block and guard against stale or reorganized chain results',async()=>{
  const inputs=fixture(),runner=inputs.live.contracts.Genesis.runner
  const session=await openSession(inputs)
  const inline='data:application/json;base64,e30='
  let mismatch=false,checked=0
  runner.getBlock=async h=>({number:h,hash:hash(mismatch && ++checked>1?100:99)})
  runner.call=async tx=>{
    assert.equal(tx.blockTag,555)
    const {name}=abi.parseTransaction(tx)
    const child=['Apparel','Furniture','Animals'].some(role=>tx.to===inputs.live.custodyAddresses[role])
    if (name==='metadataJSON') assert.equal(child,true)
    if (name==='metadataURI') assert.equal(tx.to,inputs.live.custodyAddresses.Genesis)
    return abi.encodeFunctionResult(name,[name==='metadataDirectory'?true:name.startsWith('metadata')?inline:'https://test.example/doc'])
  }
  for(const row of session.rows) {
    assert.deepEqual(await session.atBlock(row,555,hash(99)),{uri:'https://test.example/doc',liveURI:inline,directory:true})
  }
  const row=session.rows[0]
  await assert.rejects(session.atBlock(row,455,hash(99)),/落后/)
  await assert.rejects(session.atBlock(row,555,'bad'),/哈希/)
  mismatch=true
  await assert.rejects(session.atBlock(row,555,hash(99)),/重组/)
})
