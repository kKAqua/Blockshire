import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {Interface, Wallet, zeroPadValue} from 'ethers'
import {createPublisher} from './server.mjs'
import {challengeMessage} from '../token-challenge.mjs'

const views = new Interface([
  'function houses() view returns(address)',
  'function farms() view returns(address)',
  'function tokenURI(uint256) view returns(string)',
])
const houses='0x'+'2'.repeat(40),farms='0x'+'3'.repeat(40)
const genesis = '0x' + '1'.repeat(40)
const origin = 'https://kkaqua.github.io'
const sha = 'a'.repeat(40)
const wallet = Wallet.createRandom()
const other = Wallet.createRandom()
const pages = 'ver-004/nft/metadata/'
const trait = (trait_type,value) => ({trait_type,value})
function item(id = '7002', collection = 'Items') {
  const content = JSON.stringify({name:'Watering Can 🌱',image:'https://example.org/image.png', attributes:[
    trait('Generation ID',1), trait('Design ID',id), trait('Collection',collection), trait('Standard','ERC-1155')]})
  return {path:pages+collection+'/'+BigInt(id).toString(16).padStart(64,'0')+'.json', before:content+'\n', content}
}
function mirror(version,collection,id,design = id) {
  const doc = {name:'A',image:'ipfs://example/'+design+'.png',attributes:[]}
  if (version === '005') { doc.token_id = id; doc.attributes.push(trait('Token ID',id)) }
  else doc.attributes.push(trait('Design ID',design))
  return {path:'ver-'+version+'/nft/metadata/releases/test-V1_2/'+collection+'/'+id+'.json',before:null,content:JSON.stringify(doc)}
}

async function fixture(t, version = '004') {
  const state = {version, chain:'0x14a34', owner:wallet.address, published:[], reads:0, time:2000000000}
  const server = createPublisher({version, genesis, now:() => state.time,
    rpc:async (method,params) => {
      if (method === 'eth_chainId') return state.chain
      if (method === 'eth_blockNumber') return '0x99'
      assert.equal(method,'eth_call')
      if (params[1] === '0x99') {
        const {name,args} = views.parseTransaction(params[0])
        if (name === 'tokenURI') {
          const house = params[0].to === houses
          assert.equal(params[0].to,house ? houses : farms)
          assert.equal(args[0],house ? 5n : (1n<<160n)+2n)
          const file = mirror('005',house ? 'Houses' : 'Farms',String(args[0]),house ? (state.houseDesign??0) : 2)
          return views.encodeFunctionResult(name,['data:application/json;base64,'+Buffer.from(file.content).toString('base64')])
        }
        assert.equal(params[0].to,genesis)
        return views.encodeFunctionResult(name,[name === 'houses' ? houses : farms])
      }
      assert.deepEqual(params,[{to:genesis,data:'0x8da5cb5b'},'latest'])
      state.reads++
      return zeroPadValue(state.owner,32)
    },
    publish:async (files,{signal}) => {
      assert(signal instanceof AbortSignal)
      state.published.push(files)
      if (state.fail) throw Error('secret-upstream-value')
      return {sha, changed:files.length, private:'secret-upstream-value'}
    }})
  // Drive the HTTP handler in memory, without binding a socket or using credentials.
  const [handle] = server.listeners('request')
  state.request = async (path,body,options={}) => {
    const data = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
    const req = Object.assign(Readable.from(data), {url:path, method:'POST',
      headers:{origin,'content-type':'application/json'}, ...options})
    const headers = new Headers()
    let text = ''
    const res = {
      statusCode:200, setHeader:(k,v) => headers.set(k,v),
      writeHead(status) { this.statusCode = status; return this },
      end(value) { text = value || '' },
    }
    await handle(req,res)
    assert.doesNotMatch(text,/secret-upstream-value/)
    return {status:res.statusCode, headers, body:text && JSON.parse(text)}
  }
  state.sign = async (files, signer=wallet) => {
    const {status,body} = await state.request('/challenge',{files})
    assert.equal(status,200)
    assert.equal(body.chainId,84532)
    assert.equal(body.owner,wallet.address)
    assert.equal(body.genesis,genesis)
    assert.equal(body.version,version)
    assert.equal(body.expiresAt,state.time+180)
    const expected = challengeMessage({nonce:body.nonce,expiresAt:body.expiresAt,owner:wallet.address,genesis,version,files})
    assert.equal(body.message,expected.message)
    assert.equal(body.digest,expected.digest)
    return {nonce:body.nonce,signature:await signer.signMessage(body.message),files}
  }
  return state
}

test('only the approved origin, paths, methods and JSON schema are accepted',async t => {
  const s = await fixture(t)
  const request = {files:[item()]}
  const preflight = await s.request('/challenge',undefined,{method:'OPTIONS'})
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers.get('access-control-allow-origin'),origin)
  for (const headers of [{},{origin:origin+'.example.org'},{origin:'null'}]) {
    const response = await s.request('/challenge',request,{headers})
    assert.equal(response.status,403)
    assert.equal(response.headers.get('access-control-allow-origin'),null)
  }
  assert.equal((await s.request('/challenge',request,{headers:{origin}})).status,415)
  assert.equal((await s.request('/challenge',undefined,{method:'GET'})).status,405)
  assert.equal((await s.request('/challenge?version=005',request)).status,404)
  for (const invalid of [null,{}, {files:[]}, {...request, genesis}, {...request, token:'dummy'},
    {files:[item(),item()]}, {files:[{...item(),repo:'other'}]}, {files:Array(257).fill(item())}]) {
    assert.equal((await s.request('/challenge',invalid)).status,400)
  }
  assert.equal((await s.request('/challenge',{files:[{...item(),content:'x'.repeat(262145)}]})).status,413)
  assert.equal(s.reads,0)
})

test('004 authorizes only exact JSON paths and matching collection, standard, design and token IDs',async t => {
  const s = await fixture(t)
  const f = item(), doc = JSON.parse(f.content)
  const character = mirror('004','GenesisCharacters','0')
  const paths = [
    '../'+f.path, f.path+'/../index.html', f.path+'\n', f.path.replace('004','005'),
    f.path.replace('Items/','releases/%2e%2e/Items/'), f.path.replace('Items/','releases/../Items/'),
    f.path.replace('Items/','releases/'+ 'a'.repeat(49)+'/Items/'), f.path.replace('Items/','Farm/'),
    f.path.replace('1b5a','1B5A'), f.path.replace('0000','0'), character.path.replace('releases/test-V1_2/','')]
  for (const path of paths) assert.equal((await s.request('/challenge',{files:[{...f,path}]})).status,400,path)
  for (const content of ['{','null',JSON.stringify({...doc,token_id:'7003'}),JSON.stringify({...doc,image:'javascript:1'}),
    JSON.stringify({...doc,attributes:[trait('Design ID','7002')]}),
    ...['Generation ID','Design ID','Collection','Standard','Token ID'].map(k =>
      JSON.stringify({...doc,attributes:[...doc.attributes,trait(k,'wrong')]}))]) {
    assert.equal((await s.request('/challenge',{files:[{...f,content}]})).status,400)
  }
  for (const file of [item('7999'),mirror('004','Houses','1'),mirror('004','GenesisCharacters','13')]) {
    assert.equal((await s.request('/challenge',{files:[file]})).status,400)
  }
  assert.equal(s.reads,0)
  const files = [f,character,item('6100','Farm'),{...item('7001'),path:item('7001').path.replace('Items/','releases/v2/Items/'),before:null}]
  const signed = await s.sign(files)
  const result = await s.request('/publish',signed)
  assert.deepEqual(result.body,{sha,changed:4})
  assert.deepEqual(s.published,[files])
  assert.equal(s.reads,2)
})

test('005 preserves uint256 identity, rejects mixed versions and disallowed collections',async t => {
  const s = await fixture(t,'005')
  const big = String((1n<<160n)+2n)
  const farm = mirror('005','Farms',big,'2')
  const files = [farm,mirror('005','Houses','5','0'),mirror('005','Wildlife','123','7'),
    mirror('005','GenesisCharacters','1'), ...[item(),item('3000','Farm')].map(f=>({...f,path:f.path.replace('004','005')}))]
  const signed = await s.sign(files)
  assert.equal((await s.request('/publish',signed)).status,200)
  const pending = await s.sign(files)
  s.houseDesign = 1
  assert.equal((await s.request('/publish',pending)).status,400)
  s.houseDesign = 0
  assert.equal(s.published.length,1)
  const house = files[1]
  const record = JSON.parse(house.content)
  for (const content of [mirror('005','Houses','5','1').content,mirror('005','Houses','6','0').content,
    JSON.stringify({...record,attributes:[...record.attributes,trait('Design ID','0')]}),
    JSON.stringify({...record,attributes:[trait('Token ID','0')]}),
    JSON.stringify({...record,attributes:[]})]) {
    assert.equal((await s.request('/challenge',{files:[{...house,content}]})).status,400)
  }
  for (const file of [item(),mirror('005','Apparel','1'),mirror('005','Farms','01','1'),
    mirror('005','Houses',String(1n<<256n),'0'),{...farm,content:farm.content.replace(big,'2')},
    {...farm,content:farm.content.replace('token_id','missing')}, {...farm,content:farm.content.replace('"'+big+'"',big)}]) {
    assert.equal((await s.request('/challenge',{files:[files[1],file]})).status,400)
  }
})

test('one signature binds order, path, prior version, exact content and nonce across concurrent submissions',async t => {
  const s = await fixture(t)
  const a = item(), b = item('7003')
  const signed = await s.sign([a,b])
  for (const files of [[b,a], [a], [{...a,before:null},b], [{...a,content:a.content+' '},b],
    [{...a,path:a.path.replace('Items/','releases/Test/Items/')},b]]) {
    assert.equal((await s.request('/publish',{...signed,files})).status,409)
  }
  const fresh = await s.sign([a,b])
  assert.equal((await s.request('/publish',{...signed,nonce:fresh.nonce})).status,403)
  const results = await Promise.all([s.request('/publish',signed),s.request('/publish',signed)])
  assert.deepEqual(results.map(r=>r.status).sort(),[200,401])
  assert.equal(s.published.length,1)
})

test('wrong signer, expired challenge, owner transfer or network change cannot publish',async t => {
  const s = await fixture(t)
  const unauthorized = await s.sign([item()],other)
  assert.equal((await s.request('/publish',unauthorized)).status,403)
  const expired = await s.sign([item()])
  s.time += 180
  assert.equal((await s.request('/publish',expired)).status,401)
  const owner = await s.sign([item()])
  s.owner = other.address
  assert.equal((await s.request('/publish',owner)).status,403)
  s.owner = wallet.address
  const chain = await s.sign([item()])
  s.chain = '0x1'
  assert.equal((await s.request('/publish',chain)).status,503)
  assert.equal((await s.request('/challenge',{files:[item()]})).status,503)
  assert.equal(s.published.length,0)
})

test('upstream failure neither leaks credentials nor permits automatic resubmission',async t => {
  const s = await fixture(t)
  const signed = await s.sign([item()])
  s.fail = true
  assert.equal((await s.request('/publish',signed)).status,502)
  assert.equal((await s.request('/publish',signed)).status,401)
  assert.equal(s.published.length,1)
})
