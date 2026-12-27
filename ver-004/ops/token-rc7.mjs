// RC7 is a separately deployed round. Never use the Dashboard's practice addresses,
// a URL parameter or the user's connected chain to select an RPC or a write target.
import {Interface, ZeroAddress, getAddress, keccak256, sha256} from './ethers.min.js'
import {prepareTransport, validateURL} from './token-transport.mjs?v=f8b83b3c31f4'

const pin = '0x95eb4cf5177549169d0c7b35908909dbd99ffdafdf34db58b5a4dae930d64ba1'
export const endpoints = Object.freeze(['https://base-sepolia-rpc.publicnode.com', 'https://sepolia.base.org'])
const controlled = ['GenesisCharacters', 'Houses', 'Farms', 'Wildlife', 'Farm', 'Items']
const network = 84532n
const abi = new Interface([
  'owner() view returns(address)', 'ownerOf(uint256) view returns(address)',
  'nextCharacter() view returns(uint256)', 'issued() view returns(uint256)',
  'totalSupply() view returns(uint256)', 'tokenByIndex(uint256) view returns(uint256)',
  'holder(uint256) view returns(address)', 'liveCount() view returns(uint256)',
  'animalNFT() view returns(address)', 'policy() view returns(address)',
  'wardrobe() view returns(address)', 'furniture() view returns(address)',
  'designOf(uint256) view returns(uint32,uint256)', 'petDesignOf(uint256) view returns(uint64)',
  'pets(uint256) view returns(address,uint32,uint8,uint16,uint256)',
  'animalView(uint256) view returns(address,uint8,uint8,uint8,uint256,uint256,uint256,uint8,uint256,uint256)',
  'baseURI(address) view returns(string)', 'imageURI(address,uint256) view returns(string)',
  'tokenURI(uint256) view returns(string)', 'uri(uint256) view returns(string)',
  'setBaseURI(address,string)', 'setImageURI(address,uint256,string)',
].map(s => 'function ' + s))
const multi = new Interface(['function aggregate3((address,bool,bytes)[]) payable returns((bool,bytes)[])'])
const multicall = '0xca11bde05977b3631167028862be2a173976ca11'
const check = (ok, message) => { if (!ok) throw Error(message) }
const encode = (name, ...args) => abi.encodeFunctionData(name, args)
const same = (a, b) => typeof a === 'string' && getAddress(a) === getAddress(b)
const hex = n => '0x' + n.toString(16)

export function publicRPC(url, signal) {
  let seq = 0
  return async (method, params = []) => {
    const id = ++seq
    const timeout = AbortSignal.timeout(11000)
    const r = await fetch(url, {
      method:'POST', credentials:'omit', redirect:'error', headers:{'content-type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0', id, method, params}),
      signal:signal ? AbortSignal.any([signal,timeout]) : timeout,
    })
    check(r.ok, 'RPC HTTP ' + r.status)
    const data = await r.json()
    check(data.id === id && !data.error && data.result != null, data.error?.message || '节点返回异常')
    return data.result
  }
}

export async function validateCode(send, catalog, block, keys) {
  for (let start = 0; start < keys.length; start += 3) {
    await Promise.all(keys.slice(start,start + 3).map(async key => {
      const code = await send('eth_getCode', [catalog.addresses[key], block])
      check(keccak256(code) === catalog.codeHashes[key], 'RC7 合约代码不匹配 · ' + key)
    }))
  }
}

// Each call is [contract key, method, ...parameters]. Only sparse ERC-721
// series may have holes. Missing metadata or contract bindings must fail.
function batchReader(send, addresses, block) {
  return async calls => {
    const results = []
    for (let i = 0; i < calls.length; i += 32) {
      const part = calls.slice(i, i + 32)
      const inputs = part.map(([key, method, ...args]) => [
        addresses[key], method === 'ownerOf', encode(method, ...args),
      ])
      const data = multi.encodeFunctionData('aggregate3', [inputs])
      const raw = await send('eth_call', [{to:multicall, data}, block])
      const [output] = multi.decodeFunctionResult('aggregate3', raw)
      check(output.length === part.length, '节点批量读取不完整')
      output.forEach(([ok, reply], k) => {
        const method = part[k][1]
        if (!ok) {
          check(method === 'ownerOf' && reply.startsWith('0x7e273289'), '读取失败 · ' + method)
          results.push(null)
        } else results.push(abi.decodeFunctionResult(method, reply))
      })
    }
    return results
  }
}

const events = new Interface([
  'event BaseURIChanged(address indexed collection,string uri)',
  'event ImageChanged(address indexed collection,uint256 indexed id,string uri)',
])

function admin(catalog, snapshot, signal, resolve) {
  const {addresses:a} = catalog
  return async function prepareBatch(changes, provider) {
    check(Array.isArray(changes) && changes.length > 0, '没有可提交的修改')
    const kinds = new Map(), unique = new Map()
    const send = (method, params = []) => provider.request({method, params})
    const view = async (block, name, ...args) => abi.decodeFunctionResult(name,
      await send('eth_call', [{to:a.Genesis, data:encode(name, ...args)}, block]))[0]

    for (const {row:selected, kind, next, prior} of changes) {
      const row = resolve(selected), {collection:c,id} = row
      check(controlled.includes(c), '该集合没有 Genesis 管理入口')
      validateURL(kind,next)
      check(typeof prior === 'string' && next !== prior, '值未变化或当前值未知')
      const base = kind === 'base'
      // Character metadata stays inline. RC7 properties and pets would
      // otherwise fall back to a shared static file keyed by design.
      check(!base || !next || c === 'GenesisCharacters' || row.standard === 'ERC-1155',
        '该目录会遮蔽动态属性，只允许清空目录恢复内联 JSON')
      check(base || c === 'GenesisCharacters' || row.base === '', '外部 JSON 生效中，请管理 JSON 的 image 字段')
      check(!kinds.has(c) || kinds.get(c) === kind, '同一集合不能同时修改目录和图片')
      kinds.set(c,kind)
      const key = base ? c : c + ':' + id
      const previous = unique.get(key)
      if (previous) {
        check(previous.next === next && previous.prior === prior, '同一设置存在冲突修改')
        continue
      }
      const data = base ? encode('setBaseURI',a[c],next) : encode('setImageURI',a[c],id,next)
      const expected = events.encodeEventLog(events.getEvent(base ? 'BaseURIChanged' : 'ImageChanged'),
        base ? [a[c],next] : [a[c],id,next])
      unique.set(key,{
        c, data, next, prior, to:a.Genesis,
        async checkAt(block, after) {
          const path = await view(block,'baseURI',a[c])
          const current = base ? path : await view(block,'imageURI',a[c],id)
          check((base && after || path === row.base) && current === (after ? next : prior),
            after ? '设置回读不符，请核对链上记录' : '链上设置已变化，请刷新')
        },
        matches(log) {
          return same(log.address,a.Genesis) && log.data?.toLowerCase() === expected.data &&
            log.topics?.length === expected.topics.length &&
            expected.topics.every((v,i) => log.topics[i]?.toLowerCase() === v)
        },
        async verify({blockNumber}) {
          await this.checkAt(blockNumber,true)
          const method = row.standard === 'ERC-721' ? 'tokenURI' : 'uri'
          const raw = await send('eth_call',[{to:a[c],data:encode(method,id)},blockNumber])
          const [uri] = abi.decodeFunctionResult(method,raw)
          if (base && next && c !== 'GenesisCharacters') {
            const file = BigInt(id).toString(16).padStart(64,'0') + '.json'
            check(uri === next + file, 'ERC-1155 元数据路径回读不符')
            return
          }
          const prefix = 'data:application/json;base64,'
          check(uri.startsWith(prefix), '未读到预期的内联 JSON')
          const bytes = Uint8Array.from(atob(uri.slice(prefix.length)), ch => ch.charCodeAt(0))
          const doc = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
          if (base && c === 'GenesisCharacters') {
            check(doc.external_url === (next ? next + id + '.json' : undefined), 'external_url 回读不符')
          } else if (!base && next) check(doc.image === next, '内联 image 回读不符')
        },
      })
    }
    const steps = [...unique.values()]
    async function recheck(indices) {
      const header = await send('eth_getBlockByNumber', [snapshot.height, false])
      check(header?.hash === snapshot.hash, '钱包与查询区块不一致，请刷新')
      const block = await send('eth_blockNumber')
      check(BigInt(block) >= BigInt(snapshot.height), '钱包节点区块落后')
      await validateCode(send, catalog, block, ['Genesis', ...new Set(indices.map(i => steps[i].c))])
      check(same(await view(block,'owner'), snapshot.owner), 'Genesis 管理员已变更')
      for (let k = 0; k < indices.length; k += 4) {
        signal?.throwIfAborted()
        await Promise.all(indices.slice(k,k+4).map(async i => {
          const step = steps[i]
          await step.checkAt(block,false)
          signal?.throwIfAborted()
          const tx = {chainId:hex(network),from:snapshot.owner,to:a.Genesis,value:'0x0',data:step.data}
          check(await send('eth_call', [tx, 'latest']) === '0x', '交易模拟失败')
        }))
      }
    }
    return prepareTransport({provider,chainId:catalog.chainId,owner:snapshot.owner,signal,steps,recheck})
  }
}

async function openAt(catalog, send, progress, signal) {
  const {addresses:a, templates, artRoot} = catalog
  const [chain,height] = await Promise.all([send('eth_chainId'), send('eth_blockNumber')])
  check(BigInt(chain) === network && BigInt(height) >= BigInt(catalog.firstBlock), '节点未连接到本轮 Base Sepolia')
  const header = async () => (await send('eth_getBlockByNumber', [height, false])).hash
  const hash = await header()
  check(/^0x[a-f0-9]{64}$/i.test(hash), '未获取有效区块哈希')
  await validateCode(send, catalog, height, Object.keys(catalog.codeHashes))
  const block = Number(BigInt(height))
  progress('已核对 RC7 合约 · 区块 ' + block + ' · 正在读取实际 Token ID')
  const batch = batchReader(send, a, height)
  const [[owner],[n],[h],[f],[p],[l],[animals],[policy],[apparel],[furniture],...bases] = await batch([
    ['Genesis','owner'], ['GenesisCharacters','nextCharacter'], ['Houses','totalSupply'],
    ['Farms','totalSupply'], ['Wildlife','issued'], ['RoundPolicy','liveCount'],
    ['RoundPolicy','animalNFT'], ['Livestock','policy'], ['GenesisCharacters','wardrobe'], ['Houses','furniture'],
    ...controlled.map(c => ['Genesis','baseURI',a[c]]),
  ])
  check(animals === a.Livestock && policy === a.RoundPolicy && apparel === a.Apparel && furniture === a.Furniture,
    '集合绑定与本轮不符')
  const baseOf = c => bases[controlled.indexOf(c)]?.[0] ?? null
  const designs = new Map(templates.map(t => [t.collection + ':' + t.design, t]))
  const rows = []
  function add(collection, id, standard, design, holder, generation) {
    const t = (generation == null || generation === 1n) && designs.get(collection + ':' + design)
    rows.push(Object.freeze({
      collection, id:String(id), standard, holder, design:String(design),
      ...(generation != null && {generation:String(generation)}),
      base:baseOf(collection), ...(t && {name:t.name, template:artRoot + t.path, art:artRoot + t.image}),
    }))
  }
  const calls = []
  for (const [key, count, method, offset] of [
    ['GenesisCharacters', n, 'ownerOf', 0], ['Houses', h, 'tokenByIndex', 0], ['Farms', f, 'tokenByIndex', 0],
    ['Wildlife', p, 'ownerOf', 1], ['Livestock', l, 'holder', 1],
  ]) {
    check(count <= 100000n, '逐件查询范围超限，请分批读取')
    for (let i = 0; i < Number(count); ++i) calls.push([key,method,i+offset])
  }
  const index = await batch(calls)
  const details = [], issued = []
  calls.forEach(([key,method,i], k) => {
    const value = index[k]?.[0]
    if (value == null || value === ZeroAddress) return
    const id = method === 'tokenByIndex' ? value : BigInt(i)
    const slot = details.length
    if (method === 'tokenByIndex') details.push([key,'ownerOf',id])
    if (key === 'GenesisCharacters') details.push([key,'designOf',id])
    if (key === 'Wildlife') details.push([key,'pets',id], ['AttributeRegistry','petDesignOf',id])
    if (key === 'Livestock') details.push(['RoundPolicy','animalView',id])
    issued.push({key,id,slot,value})
  })
  const attrs = await batch(details)
  for (const {key,id,slot,value} of issued) {
    const extra = attrs[slot]
    if (key === 'GenesisCharacters') add(key,id,'ERC-721',extra[1],value,extra[0])
    else if (key === 'Wildlife') add(key,id,'ERC-721',attrs[slot+1][0],value,extra[1])
    else if (key === 'Livestock') add(key,id,'ERC-721',extra[1],value)
    else {
      check(extra?.[0] && extra[0] !== ZeroAddress, '房产缺少持有人')
      add(key,id,'ERC-721',id & 0xffffffffn,extra[0])
    }
  }
  for (const t of templates) if (t.standard === 'ERC-1155') add(t.collection,t.design,t.standard,t.design)
  check(await header() === hash, '链上区块已变化，请刷新')
  const byId = new Map(rows.map(row => [row.collection + ':' + row.id, row]))
  check(byId.size === rows.length, 'RC7 Token ID 重复，请刷新')
  const resolve = ({collection,id}) => {
    check(typeof id !== 'number' || Number.isSafeInteger(id), '请用十进制字符串传入 Token ID')
    const row = byId.get(collection + ':' + id)
    check(row && collection === row.collection && String(id) === row.id, '本轮未找到指定 Token ID')
    return row
  }
  const manage = admin(catalog, {height,hash,owner}, signal, resolve)
  async function readMany(selected) {
    const items = selected.map(resolve)
    const calls = []
    const positions = items.map(({collection:c, id, standard})=>{
      const at = calls.length
      calls.push([c,standard === 'ERC-721' ? 'tokenURI' : 'uri',id])
      if (controlled.includes(c)) calls.push(['Genesis','imageURI',a[c],id])
      return at
    })
    const values = await batch(calls)
    check(await header() === hash, '区块已变化，请重新读取')
    return items.map((row,i)=>{
      const at = positions[i]
      const imageOverride = controlled.includes(row.collection) ? values[at+1][0] : null
      return {...row,uri:values[at][0],imageOverride}
    })
  }
  return {
    tag:catalog.round, chainId:catalog.chainId, block, owner, addresses:a, rows, readMany,
    async read(selected) { return (await readMany([selected]))[0] },
    async prepare(row,kind,next,prior,provider) {
      return (await manage([{row,kind,next,prior}],provider)).sendHash
    },
    async prepareBatch(changes,provider) {
      const {mode,count,send} = await manage(changes,provider)
      return {mode,count,send}
    },
  }
}

export async function openPublic({progress = () => {}, signal} = {}) {
  const res = await fetch('./nft/designs.json', {cache:'no-store', credentials:'omit', redirect:'error', signal})
  check(res.ok, '无法读取 RC7 目录')
  const buf = new Uint8Array(await res.arrayBuffer())
  check(sha256(buf) === pin, 'Studio 目录与 RC7 不匹配')
  const catalog = JSON.parse(new TextDecoder().decode(buf))
  Object.freeze(catalog.addresses)
  const errors = []
  for (const url of endpoints) {
    signal?.throwIfAborted()
    progress('正在核验 Base Sepolia · ' + new URL(url).hostname)
    try { return await openAt(catalog, publicRPC(url, signal), progress, signal) }
    catch (err) {
      signal?.throwIfAborted()
      errors.push(err.message)
    }
  }
  throw Error('无法读取 RC7 · ' + errors.join(' / '))
}
