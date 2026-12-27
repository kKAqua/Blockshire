// Optional read-only Base Sepolia resolver. Importing this module starts no server.
// Run from contracts/ver-005/admin after installing the project's dependencies.
// Copy this template to a local untracked file and supply the verified 005 addresses.
// BLOCKSHIRE_RPC_URL=https://sepolia.base.org
// BLOCKSHIRE_GENESIS=<Genesis address>
// BLOCKSHIRE_COLLECTIONS_JSON='{"GenesisCharacters":"<address>","Houses":"<address>","Farms":"<address>","Wildlife":"<address>","Farm":"<address>","Items":"<address>","Livestock":"<address>","Furniture":"<address>","Apparel":"<address>"}'
// BLOCKSHIRE_ART_ROOT=https://metadata.example.org/ver-005/nft/
// PORT=8788
// node --env-file=.env.resolver service/resolver.mjs
// Reverse proxy the exact /ver-005/nft/ prefix over HTTPS to 127.0.0.1:8788.
// Disable JSON caching at the proxy. Test a minted ID and the image redirect
// before activating a collection's .../<Collection>/metadata/ directory.
// This process needs no private key, publication access or wallet connection.
import {renderPortrait} from './portrait.mjs'
import {renderPet} from './pet-portrait.mjs'
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {getAddress, Interface, ZeroAddress} from 'ethers'

const prefix = '/ver-005/nft/'
const studio = 'https://kkaqua.github.io/Blockshire/ver-004/nft/images/'
const inline = 'data:application/json;base64,'
const decimal = /^(0|[1-9][0-9]{0,77})$/
const token721 = new Set(['GenesisCharacters','Houses','Farms','Wildlife','Livestock'])
const homeSlots = {GenesisCharacters:'characters',Houses:'houses',Farms:'farms',Wildlife:'wildlife',Farm:'farmGoods',Items:'items'}
const abi = new Interface([
  ...['homestead','reader','policy','animalNFT','game','wardrobe','furniture',...Object.values(homeSlots)]
    .map(name => 'function ' + name + '() view returns (address)'),
  'function metadataDirectory(address) view returns (bool)',
  'function metadataURI(address,uint256) view returns (string)',
  'function metadataJSON(uint256) view returns (string)',
])

// Only finalized Studio artwork is exposed. Livestock shares the illustration
// of its voucher, with the breed number in the public Livestock path.
const designs = {
  GenesisCharacters:[[0,12]], Houses:[[0,2]], Farms:[[0,2]], Wildlife:[[1,15]], Livestock:[[0,10]],
  Farm:[[3000,3015],[4000,4015],[5000,5010],[6000,6010],[6100,6100]],
  Items:[[7000,7006]], Apparel:[[1,11],[101,105]], Furniture:[[1001,1064]],
}
function originalArt(c, design) {
  if (!decimal.test(design) || !designs[c].some(([min,max]) => +design >= min && +design <= max)) return
  return studio + (c === 'Livestock' ? 'Farm/' + (5000 + Number(design)) : c + '/' + design) + '.png'
}

class Missing extends Error {}
function requireValue(ok) {
  if (!ok) throw Error('Invalid resolver configuration or chain response')
}

function documentFor(uri, c, id) {
  // Never fetch a URI supplied by a contract. An external URI here could
  // refer to this very endpoint, or to a private network.
  requireValue(uri.startsWith(inline) && uri.length <= 512 * 1024)
  const body = uri.slice(inline.length)
  const bytes = Buffer.from(body,'base64')
  requireValue(bytes.length && bytes.toString('base64') === body)
  const source = new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  const doc = JSON.parse(source)
  requireValue(typeof doc?.name === 'string' && doc.name && Array.isArray(doc.attributes))
  if (token721.has(c)) requireValue(doc.token_id === id)
  else requireValue(doc.attributes.some(t=>t?.trait_type==='Design ID' && String(t.value)===id))
  // Preserve the original image field and full-precision uint256 attributes.
  return source
}

// v1. The 8-byte key is produced by Apparel._visual. It includes the rig,
// outfit, headwear, hairstyle, RGB dye and eyes. Every valid URL is immutable.
function recipe(key) {
  const b = Buffer.from(key,'hex')
  const design = b[0] & 15
  const look = {outfit:b[1],headwear:b[2],hair:b[3],dye:b.readUIntBE(4,3),iris:b[7]}
  if (b[0]>>4 !== 1 || design > 12 || look.outfit > 11 || look.headwear > 5 ||
    (design === 10 ? look.hair || look.dye || look.iris :
      !look.hair || look.hair > 11 || !look.iris || look.iris > 8)) throw new Missing()
  return {design,look}
}

// Pet v1 uses species, RGB coat, then a four-byte mutation flag.
function petRecipe(key) {
  const b = Buffer.from(key,'hex')
  const design = b[0] & 15, flag = b.readUInt32BE(4)
  if (b[0]>>4 !== 1 || !design || flag > 1) throw new Missing()
  return {design,look:{rgb:b.readUIntBE(1,3),shimmer:flag === 1}}
}

// Bound memory and concurrent renders even if someone requests many dye colors.
// Failed renders never poison the cache. Retries reuse the same public URL.
function portraitCache() {
  const ready = new Map(), pending = new Map()
  return async (c, encoded, force) => {
    const pet = c === 'Wildlife', key = c+':'+encoded
    const {design,look} = pet ? petRecipe(encoded) : recipe(encoded)
    if (pending.has(key)) return pending.get(key)
    if (!force && ready.has(key)) {
      const image = ready.get(key)
      ready.delete(key)
      ready.set(key,image)
      return image
    }
    if (pending.size >= 8) return null
    const job = (pet ? renderPet(design,look.rgb,look.shimmer) : renderPortrait(design,look)).then(image=>{
      if (ready.size >= 256 && !ready.has(key)) ready.delete(ready.keys().next().value)
      ready.set(key,image)
      return image
    }).finally(()=>pending.delete(key))
    pending.set(key,job)
    return job
  }
}

function parseRoute(url, targets) {
  const look = /^\/ver-005\/nft\/(GenesisCharacters|Wildlife)\/images\/looks\/([0-9a-f]{16})\.png$/.exec(url)
  if (look && targets.has(look[1])) return {c:look[1],key:look[2]}
  const match = /^\/ver-005\/nft\/([A-Za-z]+)\/(metadata|images)\/([0-9a-f]{1,78})\.(json|png)$/.exec(url)
  if (!match || !targets.has(match[1])) throw new Missing()
  const [,c,kind,file,ext] = match
  if (kind === 'images') {
    const image = ext === 'png' && originalArt(c,file)
    if (!image) throw new Missing()
    return {image}
  }
  if (ext !== 'json' || !(token721.has(c) ? decimal : /^[0-9a-f]{64}$/).test(file)) throw new Missing()
  const id = BigInt(token721.has(c) ? file : '0x' + file)
  if (id >= 1n << 256n) throw new Missing()
  return {c,id:String(id)}
}

export function createResolver({rpc,genesis,collections,artRoot}) {
  const root = new URL(artRoot)
  requireValue(typeof rpc === 'function' && root.protocol === 'https:' && artRoot === root.origin + prefix)
  genesis = getAddress(genesis)
  requireValue(genesis !== ZeroAddress && collections && typeof collections === 'object' && !Array.isArray(collections))
  const targets = new Map(), seen = new Set([genesis,ZeroAddress])
  for (const [c,value] of Object.entries(collections)) {
    const address = getAddress(value)
    requireValue(Object.hasOwn(designs,c) && !seen.has(address))
    targets.set(c,address)
    seen.add(address)
  }
  requireValue(targets.size > 0)

  const portrait = portraitCache()
  async function render(c,id) {
    const [chain,head] = await Promise.all([rpc('eth_chainId',[]),rpc('eth_getBlockByNumber',['latest',false])])
    requireValue(/^0x14a34$/i.test(chain) && /^0x[0-9a-f]+$/i.test(head?.number) && /^0x[0-9a-f]{64}$/i.test(head.hash))
    const target = targets.get(c), block = head.number
    const view = async (to,method,...args) => {
      requireValue(to !== ZeroAddress)
      const data = abi.encodeFunctionData(method,args)
      const raw = await rpc('eth_call',[{to,data},block])
      return abi.decodeFunctionResult(method,raw)[0]
    }
    const binding = async () => {
      if (c === 'Livestock') {
        const policy = await view(genesis,'policy')
        const [animal,back,game] = await Promise.all([view(policy,'animalNFT'),view(target,'policy'),view(policy,'game')])
        return animal === target && back === policy && game === genesis
      }
      const home = await view(genesis,'homestead')
      if (c === 'Apparel' || c === 'Furniture') {
        const slot = c === 'Apparel' ? 'characters' : 'houses'
        const parent = await view(home,slot)
        const [shop,back] = await Promise.all([view(parent,c === 'Apparel' ? 'wardrobe' : 'furniture'),view(target,slot)])
        return shop === target && back === parent
      }
      const [token,reader] = await Promise.all([view(home,homeSlots[c]),view(target,'reader')])
      return token === target && reader === genesis
    }
    // A 004 address may expose the same collection getters but lacks this 005
    // capability. False is valid while previewing a directory before activation.
    const [bound,enabled] = await Promise.all([binding(),view(genesis,'metadataDirectory',target)])
    requireValue(bound && typeof enabled === 'boolean')
    let uri
    try {
      // Genesis renders the live traits directly. Calling the collection's
      // tokenURI/uri for these six would return the external directory.
      uri = Object.hasOwn(homeSlots,c)
        ? await view(genesis,'metadataURI',target,id)
        : await view(target,'metadataJSON',id)
    } catch (err) {
      if (err?.code === 3 || err?.code === 'CALL_EXCEPTION') throw new Missing()
      throw err
    }
    const text = documentFor(uri,c,id)
    const check = await rpc('eth_getBlockByNumber',[block,false])
    requireValue(check?.hash === head.hash)
    return {text,block:BigInt(block).toString(),hash:head.hash}
  }

  return async function resolve(req,res) {
    res.setHeader('Access-Control-Allow-Origin','*')
    res.setHeader('Access-Control-Expose-Headers','X-BlockShire-Block, X-BlockShire-Block-Hash, X-BlockShire-Collection')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-store')
    const reply = (status,body) => {
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(body)})
      res.end(req.method === 'HEAD' ? undefined : body)
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow','GET, HEAD')
      return reply(405,'{"error":"Method not allowed"}')
    }
    try {
      const {c,id,image,key} = parseRoute(req.url,targets)
      if (key) {
        const refresh = /(?:no-cache|max-age=0)/i.test(req.headers['cache-control'] || '')
        const png = await portrait(c,key,refresh)
        if (!png) {
          res.setHeader('Retry-After','2')
          return reply(503,'{"error":"Render capacity reached"}')
        }
        res.setHeader('Cache-Control','public, max-age=31536000, immutable')
        res.setHeader('Content-Type','image/png')
        res.setHeader('Content-Length',png.length)
        res.writeHead(200)
        return res.end(req.method === 'HEAD' ? undefined : png)
      }
      if (image) {
        res.writeHead(302,{Location:image,'Cache-Control':'public, max-age=3600'})
        return res.end()
      }
      const {text,block,hash} = await render(c,id)
      res.setHeader('X-BlockShire-Collection',targets.get(c))
      res.setHeader('X-BlockShire-Block',block)
      res.setHeader('X-BlockShire-Block-Hash',hash)
      reply(200,text)
    } catch (err) {
      if (err instanceof Missing) return reply(404,'{"error":"Unknown collection or token"}')
      reply(502,'{"error":"Unable to verify current metadata"}')
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env
  const port = Number(env.PORT || 8788)
  requireValue(Number.isInteger(port) && port > 0 && port <= 65535)
  const url = new URL(env.BLOCKSHIRE_RPC_URL)
  requireValue(url.protocol === 'https:' && !url.username && !url.password && !url.hash)
  let seq = 0
  const rpc = async (method,params) => {
    const id = ++seq
    const response = await fetch(url,{
      method:'POST',redirect:'error',headers:{'content-type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0',id,method,params}),signal:AbortSignal.timeout(10000),
    })
    requireValue(response.ok)
    const payload = await response.json()
    requireValue(payload.id === id)
    if (payload.error) throw Object.assign(Error('RPC error'),{code:payload.error.code})
    return payload.result
  }
  createServer(createResolver({
    rpc,genesis:env.BLOCKSHIRE_GENESIS,collections:JSON.parse(env.BLOCKSHIRE_COLLECTIONS_JSON),
    artRoot:env.BLOCKSHIRE_ART_ROOT,
  })).listen(port,'127.0.0.1')
}
