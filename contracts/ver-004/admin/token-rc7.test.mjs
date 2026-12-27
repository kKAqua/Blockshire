import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

import {keccak256, sha256} from 'ethers'
const ethersPath = import.meta.resolve('ethers')

// Keep the real RC7 contracts, Studio designs and round. Only substitute the
// bytecode hashes in this in-memory test module. No RPCs or wallets are used.
const original = readFileSync(new URL('../../../nft/ver-004/rc7/designs.json', import.meta.url))
const source = readFileSync(new URL('./token-rc7.mjs', import.meta.url), 'utf8')
const catalog = JSON.parse(original), a = catalog.addresses
const code = '0x6001', height = '0x5000000', chain = '0x14a34'
const hash = '0x' + 'ab'.repeat(32), owner = '0x' + '1'.repeat(40)
const high = 2n ** 192n + 1n
const path = 'https://example.com/items/'
for (const k of Object.keys(catalog.codeHashes)) catalog.codeHashes[k] = keccak256(code)
const fixture = Buffer.from(JSON.stringify(catalog))
assert.ok(source.includes(sha256(original)), 'RC7 Studio catalog pin is stale')
const script = source.replace(sha256(original), sha256(fixture))
  .replace("from 'ethers'", "from '" + ethersPath + "'")
  .replace("'./token-transport.mjs'", "'" + new URL('./token-transport.mjs',import.meta.url).href + "'")
  + '\nexport {abi, multi, events}\n//# sourceURL=mock-rc7.mjs'
const {openPublic, abi, multi, events} = await import('data:text/javascript;base64,' + Buffer.from(script).toString('base64'))

function mocks(t) {
  const state = {catalog:fixture, chain, code, owner, hash, account:owner, base:path, image:'', writes:[], simulations:[], changes:new Map(), batches:[]}
  const lookup = (target, data) => {
    const {name, args:[id,token]} = abi.parseTransaction({data})
    if (target === a.GenesisCharacters && name === 'ownerOf' && id === 1n)
      return [false, '0x7e273289' + '1'.padStart(64,'0')]
    const responses = {
      owner:[state.owner], ownerOf:[owner], holder:[owner], issued:[1], nextCharacter:[2],
      totalSupply:[2], tokenByIndex:[id === 0n ? 0n : high], liveCount:[1],
      animalNFT:[a.Livestock], policy:[a.RoundPolicy], wardrobe:[a.Apparel], furniture:[a.Furniture],
      pets:[owner,1,3,2,0], petDesignOf:[5], designOf:[1,0], animalView:[owner,3,0,0,0,0,0,0,0,0],
      baseURI:[state.changes.get(id) ?? (id === a.Items || id === a.GenesisCharacters ? state.base : '')],
      imageURI:[state.changes.get(id+':'+token) ?? state.image],
      tokenURI:['data:application/json;base64,e30='], uri:['ipfs://directory/{id}.json'],
    }
    return [true, abi.encodeFunctionResult(name, responses[name])]
  }
  const request = async ({method, params}) => {
    switch (method) {
      case 'eth_chainId': return state.chain
      case 'eth_accounts': return [state.account]
      case 'eth_blockNumber': return height
      case 'eth_getBlockByNumber': assert.equal(params[0],height); return {hash:state.hash}
      case 'eth_getCode': assert.equal(params[1],height); return state.code
      case 'wallet_getCapabilities':
        assert.deepEqual(params,[owner,[chain]])
        if (!state.capability) throw Object.assign(Error('unsupported'), {code:-32601})
        return {'0x14A34':{atomic:{status:state.capability}}}
      case 'wallet_sendCalls':
        state.batches.push(params[0])
        return {id:'0xbeef'}
      case 'wallet_getCallsStatus':
        assert.deepEqual(params,['0xbeef'])
        return {id:'0xbeef',chainId:chain,status:state.status ?? 200,atomic:true,receipts:[{transactionHash:hash}]}
      case 'eth_sendTransaction':
        state.writes.push(params[0])
        return state.writes.length === 1 ? hash : '0x' + String(state.writes.length).padStart(64,'0')
      case 'eth_getTransactionByHash': {
        const tx = state.writes.at(-1)
        return {...tx,hash:params[0],blockHash:hash,input:state.badInput ? '0x' : tx.data}
      }
      case 'eth_getTransactionReceipt': {
        if (state.hang) return new Promise(() => {})
        const calls = state.batches.at(-1)?.calls ?? [state.writes.at(-1)]
        const logs = calls.map(({data}) => {
          const {name,args} = abi.parseTransaction({data})
          const base = name === 'setBaseURI'
          if (!state.badRead) state.changes.set(base ? args[0] : args[0]+':'+args[1],args[base ? 1 : 2])
          const ev = events.getEvent(base ? 'BaseURIChanged' : 'ImageChanged')
          return {address:a.Genesis,...events.encodeEventLog(ev,[...args])}
        })
        return {transactionHash:params[0],status:state.receiptStatus ?? '0x1',blockNumber:height,
          blockHash:hash,logs:state.badLog ? [] : logs}
      }
      case 'eth_call': {
        const [{to, data}, block] = params
        if (block === 'latest') {
          state.simulations.push(params[0])
          if (state.revert) throw Error('reverted')
          return '0x'
        }
        assert.equal(block,height)
        if (to === a.Genesis) return lookup(to,data)[1]
        if (Object.values(a).includes(to)) {
          const {name,args:[id]} = abi.parseTransaction({data})
          const base = state.changes.get(to), image = state.changes.get(to+':'+id)
          const doc = {image,external_url:base ? base + id + '.json' : undefined}
          const inline = 'data:application/json;base64,' + Buffer.from(JSON.stringify(doc)).toString('base64')
          const uri = name === 'uri' && base ? base + id.toString(16).padStart(64,'0') + '.json' : inline
          return abi.encodeFunctionResult(name,[state.badURI ? 'invalid' : uri])
        }
        assert.equal(to,'0xca11bde05977b3631167028862be2a173976ca11')
        const [calls] = multi.decodeFunctionData('aggregate3', data)
        return multi.encodeFunctionResult('aggregate3',[calls.map(([target,allow,d]) => {
          const result = lookup(target,d)
          assert.ok(result[0] || allow)
          return result
        })])
      }
      default: throw Error('Unexpected request ' + method)
    }
  }
  t.mock.method(globalThis,'fetch',async (url, options) => {
    if (url === './nft/designs.json') return new Response(state.catalog)
    const body = JSON.parse(options.body)
    assert.ok(['eth_chainId','eth_getBlockByNumber','eth_blockNumber','eth_getCode','eth_call'].includes(body.method))
    return Response.json({id:body.id,result:await request(body)})
  })
  return Object.assign(state,{provider:{request}})
}

test('pinned catalog, chain and bytecode are mandatory', async t => {
  const state = mocks(t)
  state.catalog = original
  await assert.rejects(openPublic(), /Studio/)
  state.catalog = fixture
  state.chain = '0x1'
  await assert.rejects(openPublic(), /Base Sepolia/)
  state.chain = chain
  state.code = '0x00'
  await assert.rejects(openPublic(), /合约代码/)
})

test('single-block reads use real 721 IDs and every approved 1155 type, with no wallet', async t => {
  const state = mocks(t)
  const {tag, block, rows, read, readMany} = await openPublic()
  assert.equal(tag, 'ver-004-rc7')
  assert.equal(block, Number(height))
  assert.equal(rows.filter(r => r.standard === 'ERC-1155').length,142)
  assert.deepEqual(rows.filter(r => r.collection === 'GenesisCharacters').map(r => r.id), ['0'])
  const houses = rows.filter(r => r.collection === 'Houses')
  assert.deepEqual(houses.map(r => r.id), ['0', String(high)])
  assert.equal(houses[1].design,'1')
  assert.equal(houses[1].holder,owner)
  assert.equal((await read(houses[1])).uri,'data:application/json;base64,e30=')
  assert.equal((await read(houses[1])).imageOverride,'')
  assert.equal(rows.find(r => r.collection === 'Wildlife').design,'5')
  assert.equal(rows.find(r => r.collection === 'Livestock').design,'3')
  const type = await read({collection:'Furniture', id:'1001'})
  assert.equal(type.uri,'ipfs://directory/{id}.json')
  const mixed = await readMany([houses[1],type,houses[0]])
  assert.deepEqual(mixed.map(x=>x.id),[String(high),'1001','0'])
  assert.deepEqual(mixed.map(x=>x.imageOverride),['',null,''])
  assert.equal(type.base,null)
  assert.equal(type.imageOverride,null)
  assert.equal(type.art,catalog.artRoot + 'images/Furniture/1001.png')
  assert.ok(type.template.endsWith('3e9.json'))
  await assert.rejects(read({collection:'Houses',id:'1'}), /Token ID/)
  await assert.rejects(read({collection:'Houses',id:Number(high)}), /十进制字符串/)
  state.hash = '0x' + '12'.repeat(32)
  await assert.rejects(read(houses[0]), /区块/)
  assert.deepEqual(state.writes,[])
})

test('preflight only simulates, explicit send rechecks and submits exactly one Genesis write', async t => {
  const state = mocks(t)
  const {prepare} = await openPublic()
  const next = 'https://example.org/data/'
  const send = await prepare({collection:'Items',id:'7002'},'base',next,path,state.provider)
  const tx = {to:a.Genesis,from:owner,chainId:chain,value:'0x0',data:abi.encodeFunctionData('setBaseURI',[a.Items,next])}
  assert.deepEqual(state.simulations,[tx])
  assert.deepEqual(state.writes,[])
  assert.equal(await send(),hash)
  assert.deepEqual(state.simulations,[tx,tx])
  await assert.rejects(send(),/已使用/)
  assert.deepEqual(state.writes,[tx])
})

test('rejects invalid targets and URLs, and image overrides hidden by external metadata', async t => {
  const state = mocks(t)
  const {prepare} = await openPublic()
  const item = {collection:'Items',id:'7002',base:''}
  const image = 'https://example.com/image.png'
  for (const uri of ['http://insecure/','javascript:alert(1)','https://name:pass@example.com/','https://example.com/dir','https://example.com/?foo=/'])
    await assert.rejects(prepare(item,'base',uri,path,state.provider))
  await assert.rejects(prepare(item,'image',image,'',state.provider),/外部 JSON/)
  await assert.rejects(prepare({collection:'Furniture',id:'1001'},'image',image,'',state.provider),/管理入口/)
  await assert.rejects(prepare({collection:'Genesis',id:'0'},'base',path,'',state.provider),/Token ID/)
  assert.deepEqual(state.simulations,[])
  await prepare({collection:'GenesisCharacters',id:'0'},'image',image,'',state.provider)
  assert.equal(state.simulations[0].data, abi.encodeFunctionData('setImageURI',[a.GenesisCharacters,0,image]))
  assert.deepEqual(state.writes,[])
})

test('account, owner, fork, network, bytecode, stale metadata and revert stop a pending send', async t => {
  const state = mocks(t)
  const {prepare} = await openPublic()
  for (const [key,value] of Object.entries({account:a.Houses,owner:a.Houses,hash:'0x',chain:'0x1',code:'0xff',base:'',image:'old',revert:true})) {
    const prior = state[key]
    const send = await prepare({collection:'GenesisCharacters',id:'0'},'image','https://example.com/new.png','',state.provider)
    state[key] = value
    await assert.rejects(send())
    state[key] = prior
  }
  assert.deepEqual(state.writes,[])
})

const itemBase = {row:{collection:'Items',id:'7001'},prior:path,kind:'base',next:'https://example.org/metadata/'}
const character = {row:{collection:'GenesisCharacters',id:'0'},prior:'',kind:'image',next:'https://example.org/0.png'}
const house = {row:{collection:'Houses',id:'0'},prior:'',kind:'image',next:'https://example.org/home.png'}

test('batch plans deduplicate identical settings, reject conflicts and protect dynamic ERC-721 metadata', async t => {
  const state = mocks(t)
  const {prepareBatch} = await openPublic()
  const plan = list => prepareBatch(list,state.provider)
  await assert.rejects(plan([]))
  for (const collection of ['Houses','Farms','Wildlife']) {
    const row = {collection,id:collection === 'Wildlife' ? '1' : '0'}
    await assert.rejects(plan([{...itemBase,row,prior:''}]), /动态属性/)
  }
  await assert.rejects(plan([itemBase,{...itemBase,next:'https://elsewhere.test/'}]), /冲突/)
  await assert.rejects(plan([character,{...itemBase,row:character.row}]), /同时修改/)
  assert.deepEqual(state.simulations,[])
  const batch = await plan([itemBase,{...itemBase,row:{collection:'Items',id:'7002'}}])
  assert.equal(batch.mode,'single')
  assert.equal(batch.count,1)
  assert.equal((await batch.send()).results[0].status,'confirmed')
  assert.equal(state.writes.length,1)
})

test('supported wallet submits one atomic request and verifies each event and value', async t => {
  const state = mocks(t)
  state.capability = 'supported'
  const {prepareBatch} = await openPublic()
  const batch = await prepareBatch([itemBase,character],state.provider)
  assert.equal(batch.mode,'atomic')
  assert.equal(batch.count,2)
  assert.deepEqual(state.batches,[])
  const updates = []
  const {results,batchId} = await batch.send(p => updates.push(p))
  assert.equal(batchId,'0xbeef')
  assert.deepEqual(results.map(r => r.status), ['confirmed','confirmed'])
  assert.ok(results.every(r => r.hash === hash && r.block === Number(height) && r.batchId === '0xbeef'))
  assert.deepEqual(updates.filter(p => p.status === 'confirmed').map(p => p.index), [0,1])
  assert.deepEqual(state.batches,[{version:'2.0.0',chainId:chain,from:owner,atomicRequired:true,
    calls:state.simulations.slice(0,2).map(({data,to,value}) => ({data,to,value}))}])
  await assert.rejects(batch.send(),/已使用/)
  assert.deepEqual(state.writes,[])
})

test('unsupported and upgrade-only wallets use explicit sequential mode and stop at stale data', async t => {
  const state = mocks(t)
  const {prepareBatch} = await openPublic()
  const plan = () => prepareBatch([itemBase,character,house],state.provider)
  assert.equal((await plan()).mode,'sequential')
  state.capability = 'ready'
  const batch = await plan()
  assert.equal(batch.mode,'sequential')
  const {results} = await batch.send(p => {
    if (p.status === 'confirmed') state.image = 'stale'
  })
  assert.deepEqual(results.map(r => r.status),['confirmed','failed','skipped'])
  assert.match(results[1].error,/设置已变化/)
  assert.equal(state.writes.length,1)
  assert.deepEqual(state.batches,[])
})

test('atomic failures or uncertain receipts never trigger a sequential retry', async t => {
  const state = mocks(t)
  const {prepareBatch} = await openPublic()
  state.capability = 'supported'
  for (const [setting,expected] of [
    [{status:500},'failed'], [{status:600},'unknown'], [{badLog:true},'unknown'], [{badRead:true},'unknown'],
    [{badURI:true},'unknown'],
  ]) {
    state.changes.clear()
    Object.assign(state,{status:200,badLog:false,badRead:false},setting)
    const batch = await prepareBatch([itemBase,character],state.provider)
    const {results} = await batch.send()
    assert.ok(results.every(r => r.status === expected && r.hash === hash))
  }
  assert.equal(state.batches.length,5)
  assert.deepEqual(state.writes,[])
})

test('sequential mode verifies every hash, including inline character external_url and ERC-1155 URI', async t => {
  const state = mocks(t)
  const {prepareBatch} = await openPublic()
  const batch = await prepareBatch([itemBase,{...itemBase,row:character.row},house],state.provider)
  const {results} = await batch.send()
  assert.deepEqual(results.map(r => r.status),['confirmed','confirmed','confirmed'])
  assert.equal(new Set(results.map(r => r.hash)).size,3)
  assert.equal(state.writes.length,3)
  assert.deepEqual(state.batches,[])
})

test('wrong transaction input or cancelled receipt wait preserves hash and stops subsequent sends', async t => {
  const state = mocks(t)
  for (const key of ['badInput','hang']) {
    const controller = new AbortController()
    state.changes.clear()
    state[key] = true
    const {prepareBatch} = await openPublic({signal:controller.signal})
    const batch = await prepareBatch([itemBase,character],state.provider)
    const {results} = await batch.send(p => {
      if (key === 'hang' && p.status === 'submitted') setTimeout(() => controller.abort(), 5)
    })
    assert.deepEqual(results.map(r => r.status), ['unknown','skipped'])
    assert.ok(results[0].hash)
    assert.match(results[0].error, key === 'hang' ? /中止/ : /交易与本次确认不符/)
    state[key] = false
  }
  assert.equal(state.writes.length,2)
})
