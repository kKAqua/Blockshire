import {Contract, getAddress, ZeroAddress} from './ethers.min.js'

const groups = ['GenesisCharacters', 'Houses', 'Farms', 'Wildlife', 'Farm', 'Items']
const shops = ['Apparel', 'Furniture']
const views = [
  'function ownerOf(uint256) view returns(address)',
  'function tokenURI(uint256) view returns(string)',
  'function uri(uint256) view returns(string)',
  'function baseURI(address) view returns(string)',
  'function imageURI(address,uint256) view returns(string)',
  'function liveCount() view returns(uint256)',
  'function holder(uint256) view returns(address)',
  'function animalView(uint256) view returns(address,uint8,uint8,uint8,uint256,uint256,uint256,uint8,uint256,uint256)',
]

function check(ok, message) {
  if (!ok) throw Error(message)
}

function decimal(value) {
  const id = String(value)
  check((typeof value !== 'number' || Number.isSafeInteger(value)) &&
    /^(0|[1-9][0-9]{0,77})$/.test(id) && BigInt(id) < 2n ** 256n, '无效的 Token ID')
  return id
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

  async function read({collection, id}) {
    signal?.throwIfAborted()
    const row = index.get(collection + ':' + decimal(id))
    check(row && row.collection === collection, '本轮未找到指定 Token ID')
    const nft = readers.get(collection)
    const genesis = readers.get('Genesis')
    const unique = row.standard === 'ERC-721'
    const managed = groups.includes(collection)
    const [uri, base, imageOverride, holder, animal] = await Promise.all([
      unique ? nft.tokenURI(row.id, at) : nft.uri(row.id, at),
      managed ? genesis.baseURI(addresses[collection], at) : null,
      managed ? genesis.imageURI(addresses[collection], row.id, at) : null,
      unique ? row.holder ?? nft.ownerOf(row.id, at) : undefined,
      collection === 'Livestock' ? readers.get('RoundPolicy').animalView(row.id, at) : undefined,
    ])
    signal?.throwIfAborted()
    if (animal) check(animal[0] === holder, '动物归属与当前快照不符，请刷新')
    const design = animal ? decimal(animal[1]) : row.design
    return {uri, base, imageOverride, design, ...(holder && {holder})}
  }
  return {tag, chainId, block, owner, addresses, rows:[...index.values()], read}
}
