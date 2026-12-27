// Public reads only. A marketplace link cannot pick the RPC, supply an image,
// send per-item hints or replace the NFT's own wardrobe/furniture contract.
const address = s => /^0x[0-9a-f]{40}$/i.test(s) && !/^0x0{40}$/i.test(s)
const hash = s => /^0x[0-9a-f]{64}$/i.test(s)
const empty = s => /^0x0{64}$/i.test(s)
const check = (ok, why) => { if (!ok) throw new Error(why) }

export function parseTarget(query) {
  const params = new URLSearchParams(query)
  const keys = ['chain','collection','id','source','kind']
  const error = 'Open a complete BlockShire preview link for a house or character on Base Sepolia.'
  check(keys.every(key => params.getAll(key).length === 1),error)
  const {chain,collection,id,source,kind} = Object.fromEntries(params)
  check(chain === '84532' && (kind === 'house' || kind === 'character'),error)
  check(address(collection) && address(source) && collection.toLowerCase() !== source.toLowerCase(),error)
  check(/^(?:0|[1-9][0-9]{0,77})$/.test(id) && BigInt(id) < 2n ** 256n,error)
  return {kind,id:BigInt(id),collection:collection.toLowerCase(),source:source.toLowerCase()}
}

export const abi = [
  'function supportsInterface(bytes4) view returns(bool)',
  'function ownerOf(uint256) view returns(address)',
  ...['reader','game','houses','characters','furniture','wardrobe'].map(fn => 'function '+fn+'() view returns(address)'),
  'function saleLock(uint256) view returns(bytes32,uint256)',
  'function saleDigest(uint256) view returns(bytes32)',
  'function layout(uint256) view returns(uint256,uint32[])',
  'function look(uint256) view returns((uint8,uint8,uint8,uint24,uint8,bool,bool))',
  'function salePortrait(uint256) view returns(string)'
]

// Use a fixed endpoint and explicit block tags, without injected wallet APIs.
export function reader({Interface,AbiCoder,keccak256,ZeroHash}) {
  const codec = new Interface(abi)
  let sequence = 0
  async function rpc(method,params = []) {
    const id = ++sequence
    const response = await fetch('https://sepolia.base.org',{
      method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',
      headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(18000),
      body:JSON.stringify({jsonrpc:'2.0',id,method,params})
    })
    const result = await response.json()
    check(response.ok && result.id === id && !result.error && result.result != null,
      'The chain read failed. Check the NFT link and refresh.')
    return result.result
  }
  return {
    // Same ABI as Furniture.saleDigest / Apparel.saleDigest. Version and
    // owner are not part of the digest. Empty bundles cannot take a lock.
    digest(kind,source,id,payload) {
      const house = kind === 'house'
      if (house ? !payload.length : !payload[0] && !payload[1]) return ZeroHash
      const type = house ? 'uint32[]' : '(uint8,uint8,uint8,uint24,uint8,bool,bool)'
      return keccak256(AbiCoder.defaultAbiCoder().encode(
        ['uint256','address','uint256',type],[84532,source,id,payload]))
    },
    chain:() => rpc('eth_chainId'),
    block:tag => rpc('eth_getBlockByNumber',[tag,false]),
    async call(to,fn,args,tag) {
      const data = codec.encodeFunctionData(fn,args)
      const result = await rpc('eth_call',[{to,data},tag])
      const values = codec.decodeFunctionResult(fn,result)
      return values.length === 1 ? values[0] : values
    }
  }
}

const outfits = ['','Maid Dress','Overalls','Farmer','Fairy Dress','Grand Robe','Dragonscale Armor',
  'Moon Silk','High Collar Cloak','Shell Bikini','Leaf Dress','Snow Robe']
const hats = ['','Golden Eggshell','Snowflake','Crescent','Halo','Flower Crown']

export function apparel([outfit,hat,,,,boundOutfit,boundHat]) {
  check(!!outfit === boundOutfit && !!hat === boundHat,
    'Apparel bindings are inconsistent. Transfer preview unavailable.')
  const items = []
  if (boundOutfit && outfit) items.push({id:Number(outfit),type:'Outfit',name:outfits[outfit]})
  if (boundHat && hat) items.push({id:100+Number(hat),type:'Headwear',name:hats[hat]})
  check(items.every(item => item.name),'Unrecognized apparel number.')
  return items
}

export function lockState({digest,locked,until,timestamp},now) {
  if (until === 0n && empty(locked)) return 'Unlocked'
  if (empty(locked) || empty(digest) || digest !== locked) return 'Mismatch'
  if (until <= timestamp || until <= now) return 'Expired'
  return 'Locked'
}

// Accept only the bounded, path-only SVG grammar emitted by StudioPortrait.
// Even this verifies the format only. A matching pair of contracts is not a
// trusted publisher. The buyer still needs to compare the collection address.
function studioImage(uri) {
  const prefix = 'data:image/svg+xml;base64,'
  if (typeof uri !== 'string' || uri.length>60110 || !uri.startsWith(prefix)) return false
  let svg
  try {svg = atob(uri.slice(prefix.length))} catch {return false}
  const start = '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#'
  if (!svg.startsWith(start) || !svg.endsWith('</svg>')) return false
  const parts = svg.slice(start.length,-6).split('<path fill="#')
  return parts.length>1 && parts.length<=512 && /^[a-f0-9]{6}"\/>$/.test(parts.shift()) &&
    parts.every(part => /^[a-f0-9]{6}" d="(?:M[0-9]{1,4} [0-9]{1,4}H[0-9]{1,4}V[0-9]{1,4}H[0-9]{1,4}Z)*"\/>$/.test(part))
}

export async function snapshot({kind,id,collection,source},io,minimum = 0n) {
  check(BigInt(await io.chain()) === 84532n,'The RPC is not on Base Sepolia.')
  const {number,hash:blockHash,timestamp} = await io.block('latest')
  check(/^0x[0-9a-f]+$/i.test(number) && BigInt(number) >= minimum && hash(blockHash) &&
    /^0x[0-9a-f]+$/i.test(timestamp),'Waiting for a current block. Refresh to retry.')
  const read = (to,fn,...args) => io.call(to,fn,args,number)
  const house = kind === 'house', parent = house ? 'houses' : 'characters'
  const [erc721,erc1155,owner,linked,inverse,game,registry] = await Promise.all([
    read(collection,'supportsInterface','0x80ac58cd'),read(source,'supportsInterface','0xd9b67a26'),
    read(collection,'ownerOf',id),read(collection,house?'furniture':'wardrobe'),read(source,parent),
    read(collection,'reader'),read(source,'game')
  ])
  const same = (a,b) => address(a) && a.toLowerCase() === b.toLowerCase()
  check(erc721 && erc1155 && address(owner) && same(linked,source) && same(inverse,collection) &&
    same(game,registry) && same(await read(game,parent),collection),
    'Collection and inventory contracts do not match.')
  const [lock,digest,data,portrait] = await Promise.all([
    read(source,'saleLock',id),read(source,'saleDigest',id),read(source,house?'layout':'look',id),
    house ? null : read(source,'salePortrait',id)
  ])
  const [locked,until] = lock
  check(hash(locked) && hash(digest) && typeof until === 'bigint' &&
    until <= BigInt(timestamp)+2592000n,'Invalid sale lock.')
  const end = await io.block(number)
  check(end.number === number && end.hash === blockHash && end.timestamp === timestamp,
    'The block changed during the read. Refresh to retry.')
  const common = {kind,id,collection,source,owner,game,block:BigInt(number),blockHash,
    timestamp:BigInt(timestamp),locked,until,digest}
  if (house) {
    const design = Number(id & 0xffffffffn)
    check(design <= 2 && data[1].length <= 64,'This house layout is not supported.')
    // Never silently drop a copy or invent a transfer right for older layouts.
    const words = Array.from(data[1],Number)
    check(words.every(n => (n >>> 31) === 1 && (n & 255) && ((n >>> 27) & 7) <= design*2),
      'Furniture bindings are inconsistent. Transfer preview unavailable.')
    check(io.digest(kind,source,id,words)===digest,'The furniture does not match the sale digest.')
    return {...common,design,words}
  }
  check(studioImage(portrait),'Invalid on-chain sale portrait.')
  const items = apparel(data)
  check(io.digest(kind,source,id,data)===digest,'The outfit does not match the sale digest.')
  return {...common,items,portrait}
}
