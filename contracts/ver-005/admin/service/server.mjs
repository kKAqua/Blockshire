// Optional single-process publisher. Run explicitly behind HTTPS with a
// repository-scoped Contents write token. Importing never opens a listener.
import {randomBytes} from 'node:crypto'
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {Interface, getAddress, verifyMessage, ZeroAddress} from 'ethers'
import {challengeMessage} from '../token-challenge.mjs'

const propertyViews = new Interface([
  'function houses() view returns(address)',
  'function farms() view returns(address)',
  'function tokenURI(uint256) view returns(string)',
])
const ORIGIN = 'https://kkaqua.github.io'
const CHAIN = 84532
const MAX_BODY = 4 * 1024 * 1024
const MAX_FILE = 256 * 1024
const MAX_FILES = 256
const TTL = 180
const filePath = /^ver-(004|005)\/nft\/metadata\/(?:releases\/([A-Za-z0-9_-]{1,48})\/)?(Farm|Items|GenesisCharacters|Houses|Farms|Wildlife)\/([a-f0-9]{1,78})\.json$/
const decimal = /^(0|[1-9][0-9]{0,77})$/

class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
function requireValue(ok, status = 400, reason = 'Invalid publication request') {
  if (!ok) throw new RequestError(status, reason)
}
function exactKeys(value, keys) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k)))
}
function parseJSON(text) {
  try { return JSON.parse(text) } catch { throw new RequestError(400, 'Invalid JSON') }
}
function validID(value, id) {
  return value === id || (Number.isSafeInteger(value) && String(value) === id)
}
function validImage(value) {
  if (typeof value !== 'string' || !/^(https|ipfs):\/\/[^/?#]/.test(value) || /[\s\\]/.test(value)) return false
  try {
    const url = new URL(value)
    return url.hostname && !url.username && !url.password
  } catch { return false }
}

function validateFile(file, version, paths) {
  exactKeys(file, ['path','before','content'])
  const {path, before, content} = file
  requireValue(typeof path === 'string' && !paths.has(path))
  paths.add(path)
  const match = filePath.exec(path)
  requireValue(match && match[1] === version)
  const [, , release, collection, stem] = match
  const type = collection === 'Farm' || collection === 'Items'
  if (type) requireValue(stem.length === 64)
  else {
    requireValue(version === '005' || (collection === 'GenesisCharacters' && release))
    requireValue(decimal.test(stem) && BigInt(stem) < 2n ** 256n)
  }
  const id = type ? BigInt('0x' + stem).toString() : stem
  if (collection === 'Farm') requireValue(/^(?:[34]0(?:0\d|1[0-5])|[56]0(?:0\d|10)|6100)$/.test(id))
  if (collection === 'Items') requireValue(/^700[0-6]$/.test(id))
  if (collection === 'GenesisCharacters') requireValue(BigInt(id) < 13n)
  requireValue(typeof content === 'string' && (before === null || typeof before === 'string'))
  requireValue(Buffer.byteLength(content) <= MAX_FILE && (!before || Buffer.byteLength(before) <= MAX_FILE), 413, 'File too large')

  const doc = parseJSON(content)
  requireValue(typeof doc?.name === 'string' && doc.name.trim() && validImage(doc.image) && Array.isArray(doc.attributes))
  const traits = new Map()
  for (const attr of doc.attributes) {
    requireValue(typeof attr?.trait_type === 'string' && Object.hasOwn(attr, 'value'))
    if (['Design ID','Generation ID','Token ID','Collection','Standard'].includes(attr.trait_type)) {
      requireValue(!traits.has(attr.trait_type))
      traits.set(attr.trait_type, attr.value)
    }
  }
  if (Object.hasOwn(doc, 'token_id')) requireValue(validID(doc.token_id, id))
  if (traits.has('Token ID')) requireValue(validID(traits.get('Token ID'), id))
  if (version === '005' && !type) {
    requireValue(doc.token_id === id && traits.get('Token ID') === id && !traits.has('Design ID'))
  } else if (type || collection === 'GenesisCharacters') {
    requireValue(validID(traits.get('Design ID'), id))
  }
  const property = collection === 'Houses' || collection === 'Farms'
  if (version === '004' && type) requireValue(traits.get('Generation ID') === 1)
  for (const [key, expected] of [['Collection', collection], ['Standard', type ? 'ERC-1155' : 'ERC-721']]) {
    if (traits.has(key) || (version === '004' && type)) requireValue(traits.get(key) === expected)
  }
  if (property) return {name:collection.toLowerCase(),id,content}
}

async function readBody(req) {
  requireValue(/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] || '') &&
    !req.headers['content-encoding'], 415, 'Expected UTF-8 JSON')
  const chunks = []
  let total = 0
  requireValue(Number(req.headers['content-length'] || 0) <= MAX_BODY, 413, 'Request too large')
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    total += chunk.length
    requireValue(total <= MAX_BODY, 413, 'Request too large')
    chunks.push(chunk)
  }
  try { return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(chunks))) }
  catch { throw new RequestError(400, 'Invalid JSON') }
}

export function createPublisher({version, genesis, rpc, publish, now = () => Math.floor(Date.now()/1000)}) {
  genesis = getAddress(genesis)
  if (!['004','005'].includes(version) || genesis === ZeroAddress ||
      typeof rpc !== 'function' || typeof publish !== 'function') throw Error('Invalid service configuration')
  const pending = new Map()
  async function readOwner() {
    const chain = await rpc('eth_chainId', [])
    requireValue(typeof chain === 'string' && /^0x14a34$/i.test(chain), 503, 'Wrong network')
    const result = await rpc('eth_call', [{to:genesis, data:'0x8da5cb5b'}, 'latest'])
    requireValue(typeof result === 'string' && /^0x0{24}[\da-f]{40}$/i.test(result), 503, 'Invalid owner response')
    const owner = getAddress('0x' + result.slice(-40).toLowerCase())
    requireValue(owner !== ZeroAddress, 403, 'No active owner')
    return owner
  }
  // Resolve the collection through the verified round. Compare the original
  // JSON bytes so a different same-design token or stale assignment cannot
  // be published under this ID, even for values above the JS integer limit.
  async function checkProperties(properties) {
    if (!properties.length) return
    const block = await rpc('eth_blockNumber', [])
    requireValue(typeof block === 'string' && /^0x[0-9a-f]+$/i.test(block), 503, 'Invalid block')
    async function view(to,name,args) {
      const data = propertyViews.encodeFunctionData(name,args)
      const value = await rpc('eth_call', [{to,data},block])
      const [result] = propertyViews.decodeFunctionResult(name,value)
      return result
    }
    const targets = new Map()
    for (const name of new Set(properties.map(p=>p.name))) {
      const address = await view(genesis,name,[])
      requireValue(address !== ZeroAddress, 503, 'Invalid property collection')
      targets.set(name,address)
    }
    for (let i=0;i<properties.length;i+=8) {
      await Promise.all(properties.slice(i,i+8).map(async ({name,id,content})=>{
        const expected = 'data:application/json;base64,' + Buffer.from(content).toString('base64')
        requireValue(await view(targets.get(name),'tokenURI',[id]) === expected, 400, 'Incorrect property metadata')
      }))
    }
  }
  async function handle(req) {
    const challenge = req.url === '/challenge'
    const body = await readBody(req)
    exactKeys(body, challenge ? ['files'] : ['files','nonce','signature'])
    const {files, nonce, signature} = body
    requireValue(Array.isArray(files) && files.length > 0 && files.length <= MAX_FILES)
    const paths = new Set()
    const properties = files.map(file=>validateFile(file, version, paths)).filter(Boolean)
    const time = now()
    for (const [key, entry] of pending) if (entry.expiresAt <= time) pending.delete(key)
    if (challenge) {
      requireValue(pending.size < 256, 429, 'Too many pending challenges')
      const owner = await readOwner()
      await checkProperties(properties)
      const entry = {nonce:randomBytes(32).toString('hex'), expiresAt:now()+TTL,
        owner, genesis, version, chainId:CHAIN}
      Object.assign(entry, challengeMessage({...entry, files}))
      pending.set(entry.nonce, entry)
      return entry
    }

    const entry = pending.get(nonce)
    requireValue(entry, 401, 'Missing, expired or used challenge')
    const {message} = challengeMessage({...entry, files})
    requireValue(message === entry.message, 409, 'Files changed since preview')
    requireValue(typeof signature === 'string' && /^0x[\da-f]{130}$/i.test(signature), 403, 'Invalid signature')
    let signer
    try { signer = verifyMessage(message, signature) } catch {}
    requireValue(signer === entry.owner, 403, 'Invalid signature')
    // Claim synchronously, before awaiting RPC or GitHub. Even an uncertain
    // publication result needs a fresh review and signature before retrying.
    pending.delete(nonce)
    requireValue(await readOwner() === signer, 403, 'Owner changed')
    await checkProperties(properties)
    requireValue(now() < entry.expiresAt, 401, 'Expired challenge')
    const {sha, changed} = await publish(files, {signal:AbortSignal.timeout(90000)})
    requireValue(typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha) &&
      Number.isInteger(changed) && changed >= 0 && changed <= files.length, 502, 'Unverified publication')
    return {sha, changed}
  }

  const server = createServer({headersTimeout:10000, requestTimeout:20000}, async (req,res) => {
    res.setHeader('Vary', 'Origin')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    try {
      requireValue(req.headers.origin === ORIGIN, 403, 'Invalid origin')
      res.setHeader('Access-Control-Allow-Origin', ORIGIN)
      requireValue(['/challenge','/publish'].includes(req.url), 404, 'Unknown endpoint')
      if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'POST')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
        return res.writeHead(204).end()
      }
      requireValue(req.method === 'POST', 405, 'Expected POST')
      res.end(JSON.stringify(await handle(req)))
    } catch (err) {
      // Never echo raw errors, request bodies, RPC URLs or upstream headers.
      if (!req.complete) { res.setHeader('Connection', 'close'); req.resume() }
      res.statusCode = err instanceof RequestError ? err.status : 502
      res.end(JSON.stringify({error:err instanceof RequestError ? err.message : 'Service unavailable. Verify publication before retrying.'}))
    }
  })
  server.maxConnections = 16
  return server
}

function rpcClient(endpoint) {
  const url = new URL(endpoint)
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Expected HTTPS RPC')
  return async (method, params) => {
    const response = await fetch(url, {method:'POST', redirect:'error', signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json'}, body:JSON.stringify({jsonrpc:'2.0', id:1, method, params})})
    if (!response.ok) throw Error('RPC unavailable')
    const reply = await response.json()
    if (reply.jsonrpc !== '2.0' || reply.id !== 1 || reply.error) throw Error('Invalid RPC response')
    return reply.result
  }
}

async function start() {
  const {BLOCKSHIRE_VERSION:version, BLOCKSHIRE_GENESIS:genesis, BLOCKSHIRE_RPC_URL:url,
    BLOCKSHIRE_GITHUB_TOKEN:token, PORT = '8787'} = process.env
  if (!token?.trim() || !/^\d{1,5}$/.test(PORT) || Number(PORT) < 1 || Number(PORT) > 65535) throw Error()
  const {publishFiles} = await import('../token-publish.mjs')
  const server = createPublisher({version, genesis, rpc:rpcClient(url),
    publish:(files, options) => publishFiles(files, token, options)})
  server.listen(Number(PORT), '127.0.0.1')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch(() => { console.error('Unable to start metadata publisher. Check configuration.'); process.exitCode = 1 })
}
