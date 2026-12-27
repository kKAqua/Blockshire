// Immutable read snapshot for the Ver. 005 archive. No signer, transaction,
// filesystem writes, configurable RPC destination or token-supplied requests.
const endpoint = 'https://sepolia.base.org'
const nft = ['GenesisCharacters','Houses','Farms','Wildlife','Livestock']
const signatures = [
  ...['attributes','registry','homestead','admission','reader','policy','game','animalNFT','characters','houses','farms',
    'wildlife','farmGoods','items','habitat','wardrobe','furniture','catalog'].map(n=>'function '+n+'() view returns(address)'),
  'function counts() view returns(uint256[13])',
  'function idAt(uint8,uint256) view returns(uint256)',
  'function item(uint8,uint256) view returns(uint16,string,bytes)',
  'function nextItem() view returns(uint256)',
  'function isFarm() view returns(bool)',
  'function tools() view returns(bool)',
  'function metadataDirectory(address) view returns(bool)',
  'function supportsInterface(bytes4) view returns(bool)',
  'function ownerOf(uint256) view returns(address)',
  'function tokenURI(uint256) view returns(string)',
  'function uri(uint256) view returns(string)',
  'error ERC721NonexistentToken(uint256)',
  'event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)',
  'event MetadataUpdate(uint256 tokenId)'
]
function check(condition, message) {
  if (!condition) throw Error(message)
}
function uint(value) {
  check(typeof value === 'string' && /^(0|[1-9][0-9]{0,77})$/.test(value) &&
    BigInt(value) < (1n << 256n), 'Expected a canonical decimal uint256 string')
  return BigInt(value)
}
function quantity(value) {
  check(typeof value === 'string' && /^0x(0|[1-9a-f][0-9a-f]{0,63})$/i.test(value), 'Invalid RPC block height')
  return BigInt(value)
}
function address(value) {
  check(typeof value === 'string' && /^0x[0-9a-f]{40}$/i.test(value) && BigInt(value) !== 0n, 'Invalid contract address')
  return value.toLowerCase()
}
const word = value => typeof value === 'string' && /^0x[0-9a-f]{64}$/i.test(value)
const hex = value => '0x'+value.toString(16)
const indexedAddress = topic => word(topic) && /^0x0{24}/i.test(topic)

export async function backupChain(Interface, env, request = fetch) {
  const genesis = address(env.BS005_GENESIS), wildlife = address(env.BS005_WILDLIFE)
  const habitat = address(env.BS005_HABITAT), start = uint(env.BS005_DEPLOY_BLOCK)
  const abi = new Interface(signatures)
  let sequence = 0
  async function rpc(method,params) {
    const id = ++sequence
    const response = await request(endpoint, {
      method:'POST',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(30000),
      headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method,params})
    })
    check(response.ok,'Base Sepolia HTTP failure during '+method)
    const result = await response.json()
    check(result?.jsonrpc === '2.0' && result.id === id, 'Inconsistent RPC envelope')
    if (result.error) {
      const error = Error('Base Sepolia RPC error during '+method)
      if ((result.error.code === 3 || result.error.code === -32000) && typeof result.error.data === 'string')
        error.revert = result.error.data.toLowerCase()
      throw error
    }
    check(result.result != null,'Missing RPC result for '+method)
    return result.result
  }
  check(await rpc('eth_chainId',[]) === '0x14a34','Expected Base Sepolia')
  const tip = await rpc('eth_getBlockByNumber',['finalized',false])
  const height = quantity(tip.number), tag = hex(height)
  check(word(tip.hash) && BigInt(tip.hash) !== 0n,'Invalid finalized hash')
  const block = Object.freeze({number:String(height),hash:tip.hash.toLowerCase()})
  check(start > 0n && start <= height,'Invalid deployment start')
  // An earlier height is safe, but starting late would silently lose mint logs.
  // Never substitute latest state if the endpoint cannot serve historical code.
  const prior = await rpc('eth_getCode',[genesis,hex(start-1n)])
  check(prior === '0x','BS005_DEPLOY_BLOCK is after Genesis deployment')
  async function call(to,name,...args) {
    const data = abi.encodeFunctionData(name,args)
    const raw = await rpc('eth_call',[{to,data},tag])
    const result = abi.decodeFunctionResult(name,raw)
    return result.length === 1 ? result[0] : result
  }
  const link = async (from,name) => address(await call(from,name))
  const home = await link(genesis,'homestead'), policy = await link(genesis,'policy')
  const attributes = await link(genesis,'attributes')
  const characters = await link(home,'characters'), houses = await link(home,'houses')
  const collections = Object.freeze({
    GenesisCharacters:characters, Houses:houses, Farms:await link(home,'farms'),
    Wildlife:await link(home,'wildlife'), Livestock:await link(policy,'animalNFT'),
    Farm:await link(home,'farmGoods'), Items:await link(home,'items'),
    Apparel:await link(characters,'wardrobe'), Furniture:await link(houses,'furniture')
  })
  check(collections.Wildlife === wildlife,'Wrong Wildlife collection')
  const catalog = await link(collections.Furniture,'catalog')
  const targets = [genesis,home,policy,habitat,attributes,catalog,...Object.values(collections)]
  check(new Set(targets).size === targets.length,'Duplicate deployment address')
  for (const target of targets) {
    const code = await rpc('eth_getCode',[target,tag])
    check(typeof code === 'string' && /^0x(?:[0-9a-f]{2})+$/i.test(code),'Missing deployed code at '+target)
  }
  const links = [
    [catalog,'game',genesis],[collections.Apparel,'catalog',catalog],
    [attributes,'game',genesis],[habitat,'registry',attributes],
    [home,'admission',genesis],[policy,'game',genesis],[collections.Livestock,'policy',policy],
    [genesis,'characters',characters],[genesis,'houses',houses],[genesis,'farms',collections.Farms],
    [wildlife,'habitat',habitat],[habitat,'wildlife',wildlife],
    [collections.Apparel,'characters',characters],[collections.Furniture,'houses',houses],
    [collections.Apparel,'game',genesis],[collections.Furniture,'game',genesis]
  ]
  for (const key of ['GenesisCharacters','Houses','Farms','Wildlife','Farm','Items'])
    links.push([collections[key],'reader',genesis])
  for (const [from,method,expected] of links)
    check(await link(from,method) === expected,'Wrong contract binding for '+method)
  check(!await call(houses,'isFarm') && await call(collections.Farms,'isFarm') &&
    !await call(collections.Farm,'tools') && await call(collections.Items,'tools'),'Swapped collection roles')
  for (const [name,target] of Object.entries(collections)) {
    const standard = nft.includes(name) ? '0x80ac58cd' : '0xd9b67a26'
    check(await call(target,'supportsInterface',standard),'Wrong token standard for '+name)
    check(await call(genesis,'metadataDirectory',target) === false,'Expected inline metadata for '+name)
  }

  const limit = await call(attributes,'nextItem')
  check(typeof limit === 'bigint' && limit >= 7007n,'Invalid item registry')
  const nextItem = String(limit)

  // Discover immutable recipes by append order, never by scanning for the
  // next free ID. The caller pages new entries and periodically rereads old ones.
  const sizes = Array.from(await call(catalog,'counts'),(n,i)=>{
    check(typeof n==='bigint' && n>=BigInt([11,5,11,8][i]??0) && n<=BigInt(Number.MAX_SAFE_INTEGER),
      'Invalid design count')
    return Number(n)
  })
  async function designAt(kind,index) {
    check(Number.isSafeInteger(kind) && kind>=1 && kind<=13 && Number.isSafeInteger(index) &&
      index>=0 && index<sizes[kind-1],'Invalid design index')
    const id = await call(catalog,'idAt',kind,index)
    check(id>0n && id<=0xffffffffffffffffn,'Invalid design ID')
    const [base,name,pixels] = await call(catalog,'item',kind,id)
    check(typeof name==='string' && name.trim()===name && /^[ -~]{1,48}$/.test(name) &&
      !/[<>\\"]/.test(name) && /^0x(?:[0-9a-f]{2}){0,2657}$/.test(pixels),'Invalid design record')
    return {kind,id:String(id),base:Number(base),name,pixels}
  }

  async function read(name,id) {
    check(typeof name === 'string' && Object.hasOwn(collections,name),'Unknown collection')
    const target = collections[name], token = uint(id), single = nft.includes(name)
    let uri
    try {
      uri = await call(target,single ? 'tokenURI' : 'uri',token)
    } catch (err) {
      // A renderer can revert on a dependency. Confirm the same token really
      // does not exist at its own ERC-721 contract before treating it as gone.
      const absent = abi.encodeErrorResult('ERC721NonexistentToken',[token])
      if (!single || err.revert !== absent) throw err
      try { await call(target,'ownerOf',token) }
      catch (ownerError) {
        if (ownerError.revert === absent) return null
        throw ownerError
      }
      throw err
    }
    check(typeof uri === 'string' && uri.startsWith('data:application/json;base64,'),'Non-inline NFT response')
    return uri
  }

  const names = new Map(nft.map(name=>[collections[name],name]))
  const transfer = abi.getEvent('Transfer').topicHash
  const changed = abi.getEvent('MetadataUpdate').topicHash
  // Both bounds are inclusive. The caller owns paging, deduplication, and
  // periodic full rereads for batch notifications and time-based attributes.
  async function transfers(from,to) {
    const lo = uint(from), hi = uint(to)
    check(lo <= hi && hi <= height,'Invalid log range')
    const events = await rpc('eth_getLogs',[{
      address:[...names.keys()],topics:[[transfer,changed]],fromBlock:hex(lo),toBlock:hex(hi)
    }])
    check(Array.isArray(events),'Expected a log array')
    return events.map(log => {
      const name = names.get(address(log.address)), at = quantity(log.blockNumber)
      check(name && at >= lo && at <= hi && log.removed === false &&
        word(log.blockHash) && word(log.transactionHash) && (at !== height || log.blockHash.toLowerCase() === block.hash),
        'Foreign, removed or inconsistent log')
      const topics = log.topics
      check(Array.isArray(topics) && word(topics[0]),'Invalid NFT topics')
      if (topics[0].toLowerCase() === transfer) {
        check(topics.length === 4 && indexedAddress(topics[1]) && indexedAddress(topics[2]) &&
          (BigInt(topics[1]) !== 0n || BigInt(topics[2]) !== 0n) && word(topics[3]) && log.data === '0x',
          'Invalid ERC-721 Transfer')
        return {name,id:String(BigInt(topics[3]))}
      }
      check(topics[0].toLowerCase() === changed && topics.length === 1 && word(log.data),'Invalid MetadataUpdate')
      return {name,id:String(BigInt(log.data))}
    })
  }

  async function verify() {
    const current = await rpc('eth_getBlockByNumber',[tag,false])
    check(quantity(current.number) === height && word(current.hash) &&
      current.hash.toLowerCase() === block.hash,'Finalized block changed')
    return true
  }
  await verify()
  return {genesis,block,collections,nextItem,catalog,sizes,designAt,read,verify,transfers}
}
