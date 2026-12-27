import {Contract, getAddress, Interface, keccak256, ZeroAddress} from './ethers.min.js'
import {prepareTransport, validateURL} from './token-transport.mjs?v=6daf04f78db3'

const groups = ['GenesisCharacters', 'Houses', 'Farms', 'Wildlife', 'Farm', 'Items']
const shops = ['Apparel', 'Furniture']
const views = [
  'function ownerOf(uint256) view returns(address)',
  'function tokenURI(uint256) view returns(string)',
  'function uri(uint256) view returns(string)',
  'function baseURI(address) view returns(string)',
  'function imageURI(address,uint256) view returns(string)',
  'function metadataDirectory(address) view returns(bool)',
  'function metadataURI(address,uint256) view returns(string)',
  'function liveCount() view returns(uint256)',
  'function holder(uint256) view returns(address)',
  'function animalView(uint256) view returns(address,uint8,uint8,uint8,uint256,uint256,uint256,uint8,uint256,uint256)',
]
const abi = new Interface([
  ...views,
  'function owner() view returns(address)',
  'function setBaseURI(address,string)',
  'function setMetadataBaseURI(address,string)',
  'function setImageURI(address,uint256,string)',
  'event BaseURIChanged(address indexed collection,string uri)',
  'event ImageChanged(address indexed collection,uint256 indexed id,string uri)',
])

function check(ok, message) {
  if (!ok) throw Error(message)
}

function decimal(value) {
  const id = String(value)
  check((typeof value !== 'number' || Number.isSafeInteger(value)) &&
    /^(0|[1-9][0-9]{0,77})$/.test(id) && BigInt(id) < 2n ** 256n, '无效的 Token ID')
  return id
}

function path(row, base) {
  const stem = row.standard === 'ERC-721' ? row.id : BigInt(row.id).toString(16).padStart(64,'0')
  return base + stem + '.json'
}

// A direct call to Genesis always returns the current JSON, including when
// tokenURI/uri exposes a stable URL. Never trust a cached HTTP response here.
function verifyDocument(uri, row, kind, next) {
  const prefix = 'data:application/json;base64,'
  check(uri.startsWith(prefix), '未读到预期的链上内联 JSON')
  const bytes = Uint8Array.from(atob(uri.slice(prefix.length)), c => c.charCodeAt(0))
  const doc = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes))
  const unique = row.standard === 'ERC-721'
  if (unique) check(doc.token_id === row.id, '链上 JSON 的 Token ID 不一致')
  if (kind !== 'image') {
    check(doc.external_url === (next ? path(row, next) : undefined), '链上 external_url 回读不一致')
  } else if (next) check(doc.image === next, '链上 image 回读不一致')
}

function editor({live, tag, chainId, block, owner, addresses, resolve, signal}) {
  const genesis = addresses.Genesis
  const codeHashes = {...live.manifest.codeHashes}
  // openRound validated this receipt, including session-factory deployments.
  const deployment = {...live.manifest.receipts?.find(r => r.action === 'Genesis')}
  return async function prepareBatch(changes, provider) {
    signal?.throwIfAborted()
    check(Array.isArray(changes) && changes.length, '没有可提交的修改')
    check(owner !== ZeroAddress && getAddress(live.account) === owner, '请使用本轮 Genesis 所有者钱包')
    check(Number.isSafeInteger(deployment.block) && deployment.block <= block && deployment.hash &&
      deployment.blockHash, '缺少已核验的 Genesis 部署收据')
    const rpc = (method, params = []) => provider.request({method, params})
    async function view(to, name, args, height) {
      const data = abi.encodeFunctionData(name, args)
      return abi.decodeFunctionResult(name, await rpc('eth_call', [{to, data}, height]))[0]
    }
    const seen = new Set()
    const steps = changes.map(({row:selected, kind, next, prior, priorDirectory = false}) => {
      const row = resolve(selected)
      const {collection, id} = row
      check(groups.includes(collection), '该集合没有 Genesis 管理入口')
      const directory = kind === 'directory'
      validateURL(directory ? 'base' : kind, next)
      const base = directory || kind === 'base'
      const enabled = directory && next !== ''
      check(typeof prior === 'string' && typeof priorDirectory === 'boolean' &&
        (prior !== next || (base && priorDirectory !== enabled)), '值未变化或当前值未知')
      const key = collection + ':' + (base ? 'base' : id)
      check(!seen.has(key), '重复修改同一字段 · ' + key)
      seen.add(key)
      const target = addresses[collection]
      const params = base ? [target] : [target, id]
      const args = [...params, next]
      const setter = directory ? 'setMetadataBaseURI' : base ? 'setBaseURI' : 'setImageURI'
      const data = abi.encodeFunctionData(setter, args)
      const event = abi.encodeEventLog(base ? 'BaseURIChanged' : 'ImageChanged', args)
      const value = height => view(genesis, base ? 'baseURI' : 'imageURI', params, height)
      const mode = height => view(genesis, 'metadataDirectory', [target], height)
      return {
        collection, to:genesis, data,
        matches(log) {
          return log.address?.toLowerCase() === genesis.toLowerCase() && log.data === event.data &&
            log.topics?.length === event.topics.length && event.topics.every((t,i) => t === log.topics[i])
        },
        async simulate(height) {
          check(await value(height) === prior, '链上设置已变化，请刷新 · ' + key)
          if (base) check(await mode(height) === priorDirectory, '目录模式已变化，请刷新 · ' + key)
          signal?.throwIfAborted()
          const tx = {from:owner, to:genesis, data, value:'0x0'}
          check(await rpc('eth_call', [tx, 'latest']) === '0x', '交易模拟失败 · ' + key)
        },
        async verify({blockNumber}) {
          check(await value(blockNumber) === next, '设置回读不一致 · ' + key)
          const method = row.standard === 'ERC-721' ? 'tokenURI' : 'uri'
          const stable = await mode(blockNumber)
          if (base) check(stable === enabled, '目录模式回读不一致 · ' + key)
          let uri = await view(target, method, [id], blockNumber)
          if (stable) {
            const root = base ? next : await view(genesis, 'baseURI', [target], blockNumber)
            check(root && uri === path(row, root), '固定 JSON 地址回读不一致 · ' + key)
            uri = await view(genesis, 'metadataURI', [target, id], blockNumber)
          }
          verifyDocument(uri, row, kind, next)
        },
      }
    })
    async function recheck(indices) {
      const m = live.manifest
      check(m.tag === tag && m.chainId === chainId && getAddress(live.account) === owner, '管理会话已变化')
      const [receipt, height] = await Promise.all([
        rpc('eth_getTransactionReceipt', [deployment.hash]), rpc('eth_blockNumber'),
      ])
      check(receipt?.status === '0x1' && receipt.transactionHash === deployment.hash &&
        receipt.blockHash === deployment.blockHash && Number(receipt.blockNumber) === deployment.block &&
        BigInt(height) >= BigInt(block), '钱包与已核验的部署轮次不符')
      const roles = new Set(['Genesis', ...indices.map(i => steps[i].collection)])
      await Promise.all([...roles].map(async role => {
        const target = addresses[role]
        check(getAddress(m.addresses[role]) === target && getAddress(live.contracts[role].target) === target &&
          getAddress(live.custodyAddresses[role]) === target, '合约地址已变化 · ' + role)
        const code = await rpc('eth_getCode', [target, height])
        check(code !== '0x' && keccak256(code) === codeHashes[role], '本轮合约代码不符 · ' + role)
      }))
      check(await view(genesis, 'owner', [], height) === owner, 'Genesis 管理员已变更')
      for (let i = 0; i < indices.length; i += 6) {
        signal?.throwIfAborted()
        await Promise.all(indices.slice(i, i + 6).map(index => steps[index].simulate(height)))
      }
    }
    const {mode, count, send} = await prepareTransport({provider, chainId, owner, signal, steps, recheck})
    return {mode, count, send}
  }
}

// Use only the reader and addresses already checked by openRound. The Dashboard
// can reload its snapshot without changing the wallet or the live session.
export async function openSession({live, state, data, releaseTag, signal}) {
  signal?.throwIfAborted()
  const {tag, chainId, addresses: declared} = live?.manifest ?? {}
  const runner = live?.contracts?.Genesis?.runner
  check(runner?.call && live.custodyAddresses && Array.isArray(state?.rows), '请先连接已验证的轮次')
  check(tag && tag === releaseTag && [31337, 84532].includes(chainId), '部署版本或网络与当前管理台不符')
  const block = state.block
  check(Number.isSafeInteger(block) && block >= 0, '缺少已核验的快照区块')
  const at = {blockTag:block}
  const owner = getAddress(state.owners.Genesis)
  const addresses = {...live.custodyAddresses}
  const readers = new Map()
  function bind(role, key = role) {
    const target = getAddress(addresses[role])
    check(target !== ZeroAddress && getAddress(live.contracts[role].target) === target &&
      (!declared?.[role] || getAddress(declared[role]) === target), role + ' 与本轮已验证地址不符')
    addresses[key] = target
    readers.set(key, new Contract(target, views, runner))
  }
  bind('Genesis')
  for (const key of groups) bind(key)
  for (const key of shops) if (live.contracts[key]) bind(key)
  if (live.contracts.Animals) {
    bind('RoundPolicy')
    bind('Animals', 'Livestock')
  }
  Object.freeze(addresses)

  const index = new Map()
  function add(collection, value, standard, info) {
    const id = decimal(value)
    const key = collection + ':' + id
    check(!index.has(key), '重复的 Token ID · ' + key)
    index.set(key, Object.freeze({collection, id, standard, ...info}))
  }
  for (const source of state.rows) {
    const {collection, c} = source
    check(collection === groups[c < 4 ? c : c < 8 ? 4 : 5], '快照中的 NFT 集合不匹配')
    const design = decimal(source.id)
    const name = source.zh || source.name
    if (c < 4) {
      for (const token of source.tokens ?? []) {
        const custom = c === 0 && state.characterNames?.[token]
        add(collection, token, 'ERC-721', {design, source, name:custom || name})
      }
    } else add(collection, design, 'ERC-1155', {design, source, name})
  }
  for (const {id, collection, name} of data?.wardrobe?.goods ?? []) {
    if (shops.includes(collection) && readers.has(collection))
      add(collection, id, 'ERC-1155', {design:decimal(id), name})
  }

  // The custody table only covers vaults. liveCount is a high-water mark,
  // and holder returns zero for retired IDs. Keep page concurrency bounded.
  const animals = readers.get('Livestock')
  if (animals) {
    const last = await readers.get('RoundPolicy').liveCount(at)
    for (let start = 1n; start <= last; start += 8n) {
      signal?.throwIfAborted()
      const lookups = []
      for (let id = start; id < start + 8n && id <= last; ++id)
        lookups.push(animals.holder(id, at))
      const holders = await Promise.all(lookups)
      holders.forEach((holder, i) => {
        const id = start + BigInt(i)
        if (holder !== ZeroAddress) add('Livestock', id, 'ERC-721', {holder, name:'活体动物 #' + id})
      })
    }
  }
  signal?.throwIfAborted()

  function resolve({collection, id}) {
    const row = index.get(collection + ':' + decimal(id))
    check(row && row.collection === collection, '本轮未找到指定 Token ID')
    return row
  }
  async function read(selected) {
    signal?.throwIfAborted()
    const row = resolve(selected)
    const {collection} = row
    const nft = readers.get(collection)
    const genesis = readers.get('Genesis')
    const unique = row.standard === 'ERC-721'
    const managed = groups.includes(collection)
    const [uri, base, imageOverride, holder, animal, directory] = await Promise.all([
      unique ? nft.tokenURI(row.id, at) : nft.uri(row.id, at),
      managed ? genesis.baseURI(addresses[collection], at) : null,
      managed ? genesis.imageURI(addresses[collection], row.id, at) : null,
      unique ? row.holder ?? nft.ownerOf(row.id, at) : undefined,
      collection === 'Livestock' ? readers.get('RoundPolicy').animalView(row.id, at) : undefined,
      inlineOnly && managed ? genesis.metadataDirectory(addresses[collection], at) : false,
    ])
    signal?.throwIfAborted()
    if (animal) check(animal[0] === holder, '动物归属与当前快照不符，请刷新')
    const design = animal ? decimal(animal[1]) : row.design
    const result = {uri, base, imageOverride, design, directory, ...(holder && {holder})}
    if (directory) {
      check(base && uri === path(row, base), '固定 JSON 地址与链上目录不符')
      result.liveURI = await genesis.metadataURI(addresses[collection], row.id, at)
      signal?.throwIfAborted()
      check(result.liveURI.startsWith('data:application/json;base64,'), '未取得链上实时 JSON')
    }
    return result
  }
  const inlineOnly = tag === 'ver-005-dev'
  const session = {tag, chainId, block, owner, addresses, rows:[...index.values()], read, inlineOnly}
  if (inlineOnly) session.prepareBatch = editor({...session, live, resolve, signal})
  return session
}
