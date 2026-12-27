import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {backupChain} from './backup-chain.mjs'

const {Interface} = createRequire(process.env.BS005_TEST_PACKAGE ??
  fileURLToPath(new URL('../../contracts/ver-004/package.json', import.meta.url)))('ethers')
const addr = n => '0x'+BigInt(n).toString(16).padStart(40,'0')
const word = n => '0x'+BigInt(n).toString(16).padStart(64,'0')
const genesis = addr(10), home = addr(11), policy = addr(12), habitat = addr(13), attributes = addr(14)
const catalog = addr(15)
const names = ['GenesisCharacters','Houses','Farms','Wildlife','Livestock','Farm','Items','Apparel','Furniture']
const c = Object.fromEntries(names.map((name,i)=>[name,addr(i+21)]))
const env = {
  BS005_GENESIS:genesis.toUpperCase().replace('0X','0x'), BS005_WILDLIFE:c.Wildlife,
  BS005_HABITAT:habitat, BS005_DEPLOY_BLOCK:'20'
}
const block = {number:'0x80',hash:word(765)}
const data = id => 'data:application/json;base64,'+Buffer.from('{"token_id":"'+id+'"}').toString('base64')
const wide = (1n<<200n)+13n
const abi = new Interface([
  ...['homestead','admission','wildlife','reader','habitat','policy','animalNFT','game','characters',
    'houses','farms','farmGoods','items','wardrobe','furniture','attributes','registry','catalog'].map(
    n=>'function '+n+'() view returns(address)'),
  'function counts() view returns(uint256[13])',
  'function idAt(uint8,uint256) view returns(uint256)',
  'function item(uint8,uint256) view returns(uint16,string,bytes)',
  'function nextItem() view returns(uint256)',
  'function tools() view returns(bool)','function isFarm() view returns(bool)',
  'function supportsInterface(bytes4) view returns(bool)','function metadataDirectory(address) view returns(bool)',
  'function tokenURI(uint256) view returns(string)','function uri(uint256) view returns(string)',
  'function ownerOf(uint256) view returns(address)','error ERC721NonexistentToken(uint256)',
  'event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)',
  'event MetadataUpdate(uint256 tokenId)'
])
const transfer = abi.getEvent('Transfer').topicHash, update = abi.getEvent('MetadataUpdate').topicHash
const mint = {
  address:c.GenesisCharacters,blockNumber:'0x14',blockHash:word(22),transactionHash:word(111),
  removed:false,topics:[transfer,word(0),word(45),word(0)],data:'0x'
}
const changed = {...mint,address:c.Wildlife,blockNumber:'0x80',blockHash:block.hash,topics:[update],data:word(wide)}
const retired = {...mint,address:c.Livestock,topics:[transfer,word(77),word(0),word(22)]}

function mock(opts={}) {
  const bindings = {
    [genesis]:{homestead:home,policy,characters:c.GenesisCharacters,houses:c.Houses,farms:c.Farms,
      attributes,metadataDirectory:false},
    [home]:{admission:genesis,characters:c.GenesisCharacters,houses:c.Houses,farms:c.Farms,
      farmGoods:c.Farm,items:c.Items,wildlife:c.Wildlife},
    [policy]:{animalNFT:c.Livestock,game:genesis},
    [attributes]:{nextItem:opts.nextItem ?? 7011n,game:genesis},
    [habitat]:{wildlife:c.Wildlife,registry:attributes},
    [c.GenesisCharacters]:{reader:genesis,wardrobe:c.Apparel},
    [c.Houses]:{reader:genesis,isFarm:false,furniture:c.Furniture},
    [c.Farms]:{reader:genesis,isFarm:true},
    [c.Wildlife]:{reader:genesis,habitat},
    [c.Livestock]:{policy},
    [c.Farm]:{reader:genesis,tools:false},
    [c.Items]:{reader:genesis,tools:true},
    [catalog]:{game:genesis,counts:[12,5,11,8,1,0,0,0,1,0,0,0,0]},
    [c.Apparel]:{catalog,characters:c.GenesisCharacters,game:genesis},
    [c.Furniture]:{catalog,houses:c.Houses,game:genesis}
  }
  if (opts.patch) Object.assign(bindings[opts.patch[0]],opts.patch[1])
  const seen = []
  const request = async (url,init) => {
    assert.equal(url,'https://sepolia.base.org')
    assert.equal(init.credentials,'omit')
    assert.equal(init.redirect,'error')
    const {id,method,params} = JSON.parse(init.body)
    seen.push({method,params})
    const payload = {id,jsonrpc:'2.0'}
    if (method === 'eth_chainId') payload.result = opts.chain ?? '0x14a34'
    else if (method === 'eth_getBlockByNumber') {
      assert.ok(params[0] === 'finalized' || params[0] === block.number)
      payload.result = params[0] !== 'finalized' && opts.reorg ? {...block,hash:word(111)} : block
    } else if (method === 'eth_getCode') {
      if (params[1] !== block.number) {
        assert.equal(params[0],genesis)
        payload.result = BigInt(params[1]) >= 20n ? '0x6001' : '0x'
      } else payload.result = params[0] === opts.noCode ? '0x' : '0x6001'
    } else if (method === 'eth_getLogs') {
      payload.result = opts.logs ?? [mint,changed,retired]
    } else {
      assert.equal(method,'eth_call')
      assert.equal(params[1],block.number)
      const {to} = params[0]
      const {name,args} = abi.parseTransaction(params[0])
      const index = Object.values(c).indexOf(to)
      let value = bindings[to][name]
      if (name === 'supportsInterface') {
        assert.notEqual(index,-1)
        value = to !== opts.badStandard && args[0] === (index<5 ? '0x80ac58cd' : '0xd9b67a26')
      }
      if (name === 'tokenURI' || name === 'uri' || name === 'ownerOf') {
        assert.ok(index>=0)
        if (name !== 'ownerOf') assert.equal(name,index<5 ? 'tokenURI' : 'uri')
        if (opts.failure && !(name === 'ownerOf' && opts.stillOwned)) {
          payload.error = {code:3,data:opts.failure === 'other' ? '0xdeadbeef' :
            abi.encodeErrorResult('ERC721NonexistentToken',[args[0]+(opts.failure === 'wrongId' ? 1n : 0n)])}
        } else value = name === 'ownerOf' ? addr(99) : (opts.uri || data(args[0]))
      }
      if (name === 'idAt') value = args[0] === 9n ? 0xfffffffffffffffen : args[1]+1n
      if (name === 'item') value = [2n,'New Design','0x800001222222']
      if (!payload.error) payload.result = abi.encodeFunctionResult(name,name==='item'?value:[value])
    }
    return {ok:true,json:async()=>payload}
  }
  return {seen,open:(config=env)=>backupChain(Interface,config,request)}
}

test('nine bound collections, live item registry and exact URI bytes at one finalized height',async()=>{
  const state = mock()
  const chain = await state.open()
  assert.equal(chain.genesis,genesis)
  assert.deepEqual(chain.block,{number:'128',hash:block.hash})
  assert.equal(chain.nextItem,'7011')
  assert.equal(chain.catalog,catalog)
  assert.equal(chain.sizes[0],12)
  assert.deepEqual(await chain.designAt(1,11),{kind:1,id:'12',base:2,name:'New Design',pixels:'0x800001222222'})
  assert.equal((await chain.designAt(9,0)).id,String(0xfffffffffffffffen))
  for (const [k,i] of [[0,0],[14,0],[1,12],[9,1],[3,-1]])await assert.rejects(chain.designAt(k,i))
  assert.deepEqual(chain.collections,c)
  for (const name of names) assert.equal(await chain.read(name,String(wide)),data(wide))
  assert.equal(await chain.read('Houses','0'),data(0))
  assert.equal(await chain.verify(),true)
  assert.deepEqual(state.seen.find(x=>x.method === 'eth_getCode').params,[genesis,'0x13'])
  await mock().open({...env,BS005_DEPLOY_BLOCK:'1'})
  for (const key of ['__proto__','constructor','Character','']) await assert.rejects(chain.read(key,'1'))
  for (const bad of [0,'01','-1','0x1','1e9',String(1n<<256n)]) await assert.rejects(chain.read('Items',bad))
})

test('only same-ID ERC721NonexistentToken confirmed by ownerOf means an absent NFT',async()=>{
  const state = mock({failure:'missing'})
  const chain = await state.open()
  assert.equal(await chain.read('Wildlife','9'),null)
  await assert.rejects(chain.read('Apparel','9'))
  for (const options of [{failure:'wrongId'},{failure:'other'},{failure:'missing',stillOwned:true},
    {uri:'https://invalid.example/1.json'}]) {
    const other = await mock(options).open()
    await assert.rejects(other.read('Livestock','9'))
  }
})

test('reject wrong chain, late start, missing bytecode, swapped role, bad standard and stale hash',async()=>{
  for (const opts of [{chain:'0x1'},{noCode:attributes},{noCode:catalog},{patch:[catalog,{game:c.Farms}]},
    {patch:[c.Apparel,{catalog:c.Farms}]},{patch:[c.Items,{tools:false}]},
    {patch:[c.Furniture,{houses:c.Farms}]},{patch:[habitat,{wildlife:c.Farm}]},
    {patch:[policy,{game:c.Wildlife}]},{patch:[c.Farms,{reader:addr(999)}]},
    {badStandard:c.Livestock},{patch:[genesis,{metadataDirectory:true}]},{nextItem:7006n}]) {
    await assert.rejects(mock(opts).open())
  }
  for (const start of ['','0','01','21','129']) await assert.rejects(mock().open({...env,BS005_DEPLOY_BLOCK:start}))
  const opts = {}
  const chain = await mock(opts).open()
  opts.reorg=true
  await assert.rejects(chain.verify(),/block changed/)
})

test('one inclusive log query selects five collections, Transfer and unindexed MetadataUpdate',async()=>{
  const state = mock()
  const chain = await state.open()
  assert.deepEqual(await chain.transfers('20','128'),[
    {name:'GenesisCharacters',id:'0'},{name:'Wildlife',id:String(wide)},{name:'Livestock',id:'22'}
  ])
  assert.deepEqual(state.seen.filter(x=>x.method==='eth_getLogs'),[{method:'eth_getLogs',params:[{
    fromBlock:'0x14',toBlock:'0x80',address:names.slice(0,5).map(n=>c[n]),topics:[[transfer,update]]
  }]}])
  for (const pair of [['21','20'],['20','129'],['0x14','128']]) await assert.rejects(chain.transfers(...pair))
})

test('fail closed on foreign contracts, removed events, mismatched block hashes or malformed logs',async()=>{
  const options = {}
  const chain = await mock(options).open()
  for (const patch of [{address:c.Farm},{removed:true},{blockNumber:'0x13'},{blockNumber:'0x81'},
    {blockNumber:'0x80',blockHash:word(999)},{topics:[word(7)]},{topics:[update,word(1)]},
    {topics:[transfer,word(1),word(0)]},{topics:[transfer,word(0),word(1),'0x00']},{data:word(4)}]) {
    options.logs = [{...mint,...patch}]
    await assert.rejects(chain.transfers('20','128'))
  }
})
