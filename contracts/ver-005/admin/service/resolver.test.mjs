import test from 'node:test'
import assert from 'node:assert/strict'
import {ServerResponse} from 'node:http'
import {Interface, ZeroAddress} from 'ethers'
import {createResolver} from './resolver.mjs'
import {renderPortrait} from './portrait.mjs'
import {initialLook} from '../../../../frontend/ver-005/game/wardrobe-art.mjs'

const address = i => '0x' + String(i).padStart(40,'0')
const genesis = address(1), home = address(2), policy = address(3)
const artRoot = 'https://metadata.example.org/nft/'
const original = 'https://kkaqua.github.io/Blockshire/nft/'
const roles = ['GenesisCharacters','Houses','Farms','Wildlife','Farm','Items','Livestock','Furniture','Apparel']
const collections = Object.fromEntries(roles.map((c,i) => [c,address(10+i)]))
const slots = ['characters','houses','farms','wildlife','farmGoods','items']
const abi = new Interface([
  ...['homestead','reader','wardrobe','furniture','animalNFT','policy','game',...slots]
    .map(name => 'function ' + name + '() view returns(address)'),
  'function metadataDirectory(address) view returns(bool)',
  'function metadataURI(address,uint256) view returns(string)',
  'function metadataJSON(uint256) view returns(string)',
])
const hex = n => BigInt(n).toString(16).padStart(64,'0')
const path = (c,id) => '/nft/' + c + '/metadata/' + id + '.json'
const picture = (c,id) => '/nft/' + c + '/images/' + id + '.png'
const dataURI = text => 'data:application/json;base64,' + Buffer.from(text).toString('base64')
const hash = '0x' + 'ab'.repeat(32)
const huge = String(2n ** 200n + 1n)

function setup() {
  const state = {block:'0x42',chain:'0x14a34',calls:[],renders:[]}
  const links = new Map([
    [genesis,{homestead:home,policy}],
    [home,Object.fromEntries(slots.map((slot,i) => [slot,collections[roles[i]]]))],
    [policy,{animalNFT:collections.Livestock,game:genesis}],
    [collections.Livestock,{policy}],
    [collections.Apparel,{characters:collections.GenesisCharacters}],
    [collections.Furniture,{houses:collections.Houses}],
    ...roles.slice(0,6).map(c => [collections[c],{reader:genesis}]),
  ])
  links.get(collections.Houses).furniture = collections.Furniture
  links.get(collections.GenesisCharacters).wardrobe = collections.Apparel
  const rpc = async (method,params) => {
    state.calls.push({method,params})
    if (method === 'eth_chainId') return state.chain
    if (method === 'eth_getBlockByNumber') {
      assert.ok(params[0] === 'latest' || params[0] === state.block)
      return {number:state.block,hash:state.fork && params[0] !== 'latest' ? '0x0' : hash}
    }
    assert.equal(method,'eth_call')
    const [{to,data},block] = params
    assert.deepEqual(params[0],{to,data})
    assert.equal(block,state.block)
    const {name,args} = abi.parseTransaction({data})
    if (name === 'metadataDirectory') {
      assert.equal(to,genesis)
      assert.ok(Object.values(collections).includes(args[0]))
      return state.legacy ? '0x' : abi.encodeFunctionResult(name,[state.block === '0x43'])
    }
    if (args.length === 0) {
      const binding = links.get(to)?.[name]
      assert.ok(binding)
      return abi.encodeFunctionResult(name,[state.wrong === name ? address(99) : binding])
    }
    const target = name === 'metadataURI' ? args[0] : to
    const c = roles.find(role => collections[role] === target)
    const id = String(args[args.length-1])
    state.renders.push({c,to,name,id})
    if (state.failure) throw state.failure
    const unique = ['GenesisCharacters','Houses','Farms','Wildlife'].includes(c)
    const design = c === 'Livestock' ? '3' : unique ? '1' : id
    const image = state.image ?? original + (c === 'Livestock' ? 'Farm/images/5003' : c + '/images/' + design) + '.png'
    const doc = {
      name:'BlockShire #' + id, image, token_id:unique || c === 'Livestock' ? state.token ?? id : undefined,
      attributes:[{trait_type:c === 'Livestock' ? 'Breed' : 'Design ID',value:design},
        {trait_type:'Height',value:state.block},{trait_type:'Assigned House',value:'LARGE_NUMBER'}],
    }
    const body = JSON.stringify(doc).replace('"LARGE_NUMBER"',huge)
    return abi.encodeFunctionResult(name,[state.uri ?? dataURI(body)])
  }
  const handler = createResolver({rpc,genesis,collections,artRoot})
  const get = async (url,method = 'GET') => {
    const req = {url,method,headers:{origin:'https://kkaqua.github.io'}}
    const res = new ServerResponse(req)
    let response
    res.end = body => { response = new Response(body,{status:res.statusCode,headers:res.getHeaders()}) }
    await handler(req,res)
    return response
  }
  return {state,get}
}

test('renders the full ERC-721 ID at a consistent block, with fresh state on every request', async t => {
  const {state,get} = await setup(t)
  for (const height of ['0x42','0x43']) {
    state.block = height
    const result = await get(path('Houses',huge))
    assert.equal(result.status,200)
    assert.equal(result.headers.get('cache-control'),'no-store')
    assert.equal(result.headers.get('access-control-allow-origin'),'*')
    assert.equal(result.headers.get('x-blockshire-block'),String(Number(height)))
    const text = await result.text()
    assert.ok(text.includes('"value":' + huge))
    const doc = JSON.parse(text)
    assert.equal(doc.token_id,huge)
    assert.equal(doc.attributes[1].value,height)
    assert.equal(doc.image,original + 'Houses/images/1.png')
    assert.deepEqual(state.renders.at(-1),{to:genesis,c:'Houses',name:'metadataURI',id:huge})
  }
})

test('uses Genesis for six collections and independent inline renderers for the remaining three', async t => {
  const {state,get} = await setup(t)
  for (const [i,c] of roles.entries()) {
    const id = ['0',huge,'32','9','3001','7002','9','1064','105'][i]
    const unique = i < 4 || c === 'Livestock'
    const res = await get(path(c,unique ? id : hex(id)))
    assert.equal(res.status,200,c)
    assert.equal(res.headers.get('x-blockshire-collection'),collections[c])
    assert.match(res.headers.get('access-control-expose-headers'),/X-BlockShire-Collection/)
    const image = (await res.json()).image
    assert.equal(image,original + (c==='Livestock' ? 'Farm/images/5003' : c + '/images/' + (i < 4 ? '1' : id)) + '.png')
    assert.deepEqual(state.renders.at(-1),{c,id,to:i < 6 ? genesis : collections[c],
      name:i < 6 ? 'metadataURI' : 'metadataJSON'})
  }
})

test('default, custom and reserved artwork remain exactly as returned by the contract', async t => {
  const {state,get} = await setup(t)
  for (const image of ['ipfs://example/custom','https://cdn.example.org/foo.png',original+'Houses/images/2.png',
    original+'Houses/images/1.png?custom=1',original+'Farms/images/1.png']) {
    state.image = image
    const res = await get(path('Houses',huge))
    assert.equal((await res.json()).image,image)
  }
  state.image = original + 'Furniture/images/1065.png'
  assert.equal((await (await get(path('Furniture',hex(1065)))).json()).image,state.image)
})

test('only known Studio designs redirect and no RPC is made for images or malformed paths', async t => {
  const {state,get} = await setup(t)
  for (const [c,id,source] of [['Livestock',3,'Farm/images/5003'],['Farm',6100,'Farm/images/6100'],['Apparel',101,'Apparel/images/101']]) {
    const response = await get(picture(c,id),'HEAD')
    assert.equal(response.status,302)
    assert.equal(response.headers.get('location'),original + source + '.png')
  }
  for (const route of [path('Houses','01'),path('Houses',1n << 256n),path('Houses','-1'),path('Genesis','1'),
    path('constructor','1'),path('Items','7002'),path('Items',hex(7002).toUpperCase()),path('Items','f'.repeat(65)),
    path('Houses','%2F'),path('Houses','1') + '?url=https://example.com',picture('Apparel',12),
    picture('Furniture',1065),picture('Livestock',11),picture('Farm',3016),picture('Items','0007001')])
    assert.equal((await get(route)).status,404,route)
  assert.equal((await get(path('Houses',0),'POST')).status,405)
  assert.deepEqual(state.calls,[])
})

test('fails closed on chain, binding, reorg, bad identity, invalid or recursive URI and RPC errors', async t => {
  const {state,get} = await setup(t)
  for (const [key,value,c = 'Houses'] of [
    ['chain','0x1'],['legacy',true],['wrong','reader'],['wrong','houses'],['wrong','game','Livestock'],
    ['wrong','wardrobe','Apparel'],['fork',true],['token','42'],['uri',artRoot + 'Houses/metadata/0.json'],
    ['uri','data:application/json;base64,???'],['failure',Error('sensitive node details')],
  ]) {
    const prior = state[key]
    state[key] = value
    const r = await get(path(c,c === 'Apparel' ? hex(1) : '0'))
    assert.equal(r.status,502,key)
    assert.doesNotMatch(await r.text(),/sensitive/)
    state[key] = prior
  }
  state.failure = Object.assign(Error('nonexistent'),{code:3})
  assert.equal((await get(path('Houses',1))).status,404)
})

test('fixed JSON follows changing on-chain looks and old PNG URLs remain reproducible',async()=>{
  const {state,get} = setup()
  const file = path('GenesisCharacters','11')
  const dir = 'GenesisCharacters/images/looks/'
  const initial = '1b0b0206d4f6ff03'
  const first = '1b020206d4f6ff03'
  const second = '1b010206d4f6ff03'
  const png = key=>'/nft/'+dir+key+'.png'
  for (const [n,key] of [initial,first,second,initial].entries()) {
    const url=artRoot+dir+key+'.png'
    state.block='0x'+(100+n).toString(16)
    state.image=url
    const res=await get(file)
    assert.equal(res.status,200)
    assert.equal((await res.json()).image,url)
    assert.equal(res.headers.get('x-blockshire-block'),String(100+n))
  }
  state.calls=[]
  const issued=Buffer.from(await (await get(png(initial))).arrayBuffer())
  assert.deepEqual(issued,await renderPortrait(11,initialLook(11)))
  const a=await get(png(first)), b=await get(png(second))
  assert.equal(a.headers.get('content-type'),'image/png')
  assert.match(a.headers.get('cache-control'),/immutable/)
  const bytes=Buffer.from(await a.arrayBuffer())
  assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a')
  assert.notDeepEqual(bytes,issued)
  assert.notDeepEqual(bytes,Buffer.from(await b.arrayBuffer()))
  assert.deepEqual(bytes,Buffer.from(await (await get(png(first))).arrayBuffer()))
  assert.equal((await (await get(png(first),'HEAD')).arrayBuffer()).byteLength,0)
  for (const bad of [first+'00',first.toUpperCase(),'1d020206d4f6ff03','1a020206d4f6ff03',
      '2b020206d4f6ff03','1bff0206d4f6ff03','1b020600d4f6ff03','1b020206d4f6ff00'])
    assert.equal((await get(png(bad))).status,404,bad)
  assert.deepEqual(state.calls,[])
})

test('pet recipe follows the individual coat and mutation without using the character renderer',async()=>{
  const {get} = setup()
  const png = key => '/nft/Wildlife/images/looks/'+key+'.png'
  const ruby = await get(png('15e11f4100000000'))
  const shimmer = await get(png('15e11f4100000001'))
  assert.equal(ruby.status,200)
  assert.equal(shimmer.headers.get('content-type'),'image/png')
  assert.notDeepEqual(Buffer.from(await ruby.arrayBuffer()),Buffer.from(await shimmer.arrayBuffer()))
  for (const key of ['1500000000000002','10e11f4100000001','25e11f4100000001','15E11F4100000001'])
    assert.equal((await get(png(key))).status,404,key)
})

test('invalid configuration never starts a resolver', () => {
  for (const patch of [{genesis:ZeroAddress},{collections:{}},{collections:{Unexpected:address(9)}},
    {collections:{Houses:genesis}},{collections:{Houses:address(10),Farms:address(10)}},
    {artRoot:'http://example.org/nft/'},{artRoot:artRoot + '?other=1'}])
    assert.throws(() => createResolver({genesis,collections,artRoot,rpc:async () => {},...patch}))
})
