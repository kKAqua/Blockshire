// Offline by default until explicitly run. No account, signing key, GitHub API or JSON writes.
// Run from the repository root after npm ci --ignore-scripts --prefix contracts/ver-004.
// Without --stage, the CLI only compares the finalized data with the local .site checkout.
import {createRequire} from 'node:module'
import {lstat, mkdir, readFile, readdir, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {renderPet} from '../../contracts/ver-005/admin/service/pet-portrait.mjs'

// The same token number can belong to distinct pets on different contracts.
export function petFolder(wildlife) {
  return 'nft/Wildlife/tokens/84532/' + address(wildlife) + '/images'
}
const pages = 'https://kkaqua.github.io/Blockshire/'
const inline = 'data:application/json;base64,'
const maxId = (1n << 256n) - 1n
const valid = (ok, message) => { if (!ok) throw Error(message) }
function address(value) {
  valid(typeof value === 'string' && /^0x[0-9a-f]{40}$/i.test(value) && BigInt(value) !== 0n, 'Missing or invalid contract')
  return value.toLowerCase()
}

// Only public, predetermined Base Sepolia JSON-RPC methods. Never fetch a token-provided URL.
export function baseClient(Interface, request = fetch) {
  const abi = new Interface([
    ...['reader','homestead','admission','wildlife','habitat','attributes','registry','houses','furniture','catalog','game'].map(k => 'function '+k+'() view returns(address)'),
    'function metadataDirectory(address) view returns(bool)',
    'function petDesignOf(uint256) view returns(uint64)',
    'function item(uint8,uint256) view returns(uint16,string,bytes)',
    'function issued() view returns(uint256)',
    'function ownerOf(uint256) view returns(address)',
    'function pets(uint256) view returns(address,uint32,uint8,uint16,uint256)',
    'function individual(uint256) view returns(uint64,uint64,uint16,bool)',
    'function tokenURI(uint256) view returns(string)',
    'function imageURI(address,uint256) view returns(string)',
    'error ERC721NonexistentToken(uint256)'
  ])
  let sequence = 0
  async function rpc(method, params) {
    const id = ++sequence
    const response = await request('https://sepolia.base.org', {
      method:'POST', redirect:'error', credentials:'omit', signal:AbortSignal.timeout(20000),
      headers:{'content-type':'application/json'}, body:JSON.stringify({jsonrpc:'2.0',id,method,params})
    })
    valid(response.ok, 'Base Sepolia HTTP error')
    const payload = await response.json()
    valid(payload.jsonrpc === '2.0' && payload.id === id, 'Unexpected RPC response')
    if (payload.error) throw Object.assign(Error('Base Sepolia RPC error'), {revert:payload.error.data})
    return payload.result
  }
  return {
    rpc,
    async call(block,to,name,...args) {
      const data = abi.encodeFunctionData(name,args)
      let answer
      try { answer = await rpc('eth_call',[{to,data},block]) }
      catch (err) {
        // A burned ID can leave a hole in 1..issued. Transport errors must fail the batch.
        if (name === 'ownerOf' && err.revert === abi.encodeErrorResult('ERC721NonexistentToken',args)) return null
        throw err
      }
      const values = abi.decodeFunctionResult(name,answer)
      return values.length === 1 ? values[0] : values
    }
  }
}

async function verifiedRound(client, env) {
  const genesis = address(env.BS005_GENESIS), wildlife = address(env.BS005_WILDLIFE)
  const habitat = address(env.BS005_HABITAT)
  valid(await client.rpc('eth_chainId',[]) === '0x14a34', 'Wrong chain')
  const header = await client.rpc('eth_getBlockByNumber',['finalized',false])
  valid(/^0x[1-9a-f][0-9a-f]*$/i.test(header?.number) && /^0x[0-9a-f]{64}$/i.test(header.hash), 'Invalid finalized block')
  const call = (...args) => client.call(header.number,...args)
  const home = address(await call(genesis,'homestead'))
  const attributes = address(await call(genesis,'attributes'))
  const houses = address(await call(home,'houses'))
  const furniture = address(await call(houses,'furniture'))
  const catalog = address(await call(furniture,'catalog'))
  const contracts = [genesis,home,wildlife,habitat,attributes,houses,furniture,catalog]
  valid(new Set(contracts).size === contracts.length, 'Repeated contract')
  for (const target of contracts) {
    const code = await client.rpc('eth_getCode',[target,header.number])
    valid(/^0x(?:[0-9a-f]{2})+$/i.test(code), 'Missing contract code')
  }
  for (const [from,key,to] of [[home,'admission',genesis],[home,'wildlife',wildlife],[wildlife,'reader',genesis],
      [wildlife,'habitat',habitat],[habitat,'wildlife',wildlife],[habitat,'registry',attributes],
      [attributes,'game',genesis],[houses,'reader',genesis],[furniture,'houses',houses],
      [furniture,'game',genesis],[catalog,'game',genesis]]) {
    valid(address(await call(from,key)) === to, 'Unverified round binding')
  }
  valid(await call(genesis,'metadataDirectory',wildlife) === false, 'Expected inline Wildlife metadata')
  const issued = await call(wildlife,'issued')
  valid(typeof issued === 'bigint' && issued >= 0n && issued <= maxId, 'Invalid issuance count')
  return {call,header,genesis,wildlife,habitat,attributes,catalog,issued}
}

// A batch always considers recent mints, older gaps and a rotating audit of published files.
// An operator can also start an explicit 64-ID repair window without supplying any path.
export function batch(issued, existing, height, start = '') {
  const ids = new Set()
  function range(first,count) {
    for (let id = first; id <= issued && id < first + count; ++id) ids.add(id)
  }
  if (start !== '') {
    valid(/^[1-9][0-9]{0,77}$/.test(start) && BigInt(start) <= issued, 'Invalid start ID')
    range(BigInt(start),64n)
  } else if (issued > 0n) {
    range(issued > 24n ? issued - 23n : 1n,24n)
    const windows = (issued + 15n) / 16n
    range(1n + ((height / 300n) % windows) * 16n,16n)
    for (let id = 1n; id <= issued && ids.size < 64; ++id) {
      if (!existing.has(id+'.png')) ids.add(id)
    }
  }
  return [...ids]
}

async function portrait(round,id) {
  const {wildlife,habitat,genesis,call} = round
  const owner = await call(wildlife,'ownerOf',id)
  if (owner === null) return // confirmed ERC-721 burn
  address(owner)
  const [,generation,species] = await call(wildlife,'pets',id)
  valid(generation > 0n && species > 0n, 'Invalid pet identity')
  const [serial,appearance] = await call(habitat,'individual',id)
  valid(serial > 0n && appearance >= 0n && appearance < (1n<<64n), 'Invalid appearance')
  const uri = await call(wildlife,'tokenURI',id)
  valid(typeof uri === 'string' && uri.startsWith(inline) && uri.length <= 524288, 'Expected inline JSON')
  const bytes = Buffer.from(uri.slice(inline.length),'base64')
  valid(inline + bytes.toString('base64') === uri, 'Invalid metadata encoding')
  const doc = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
  valid(doc.token_id === String(id), 'Unexpected token ID')
  if (doc.image !== pages + petFolder(wildlife) + '/' + id + '.png') {
    const override = await call(genesis,'imageURI',wildlife,id)
    valid(Boolean(override) && override === doc.image, 'Unexpected image path')
    return // respect explicit administrator overrides
  }
  // Unknown species retain their manually prepared artwork.
  if (species > 15n) {
    console.warn('Pet '+id+' species '+species+' requires an administrator-supplied BlockShire PNG')
    return
  }
  // A later generation may contain several designs of one species. Use the
  // recorded design, not the species or the individual token ID, for lookup.
  let pixels = '0x'
  if (generation > 1n) {
    const type = await call(round.attributes,'petDesignOf',id)
    valid(type > 0n && type <= 0xffffffffn,'Invalid pet design ID')
    const [base,name,data] = await call(round.catalog,'item',9n,(generation << 32n) | type)
    if (name) {
      valid(base === species,'Pet design does not match species')
      pixels = data
    } else valid(base === 0n && data === '0x','Invalid empty pet design')
  }
  return renderPet(Number(species),Number((appearance >> 11n) & 0xffffffn),(appearance & 256n) !== 0n,pixels)
}

async function info(path) {
  try { return await lstat(path) }
  catch (e) { if (e.code !== 'ENOENT') throw e }
}
async function imageDirectory(site,wildlife,create) {
  const folder = petFolder(wildlife)
  let dir = site
  const root = await info(dir)
  if (!root && !create) return
  valid(root?.isDirectory(), 'Expected a real Pages checkout')
  for (const part of folder.split('/')) {
    dir = join(dir,part)
    const current = await info(dir)
    if (current) valid(current.isDirectory(), 'Refusing a linked or invalid image directory')
    else if (create) await mkdir(dir)
    else return
  }
  return dir
}

export async function planImages(client,env,site) {
  const round = await verifiedRound(client,env)
  const dir = await imageDirectory(site,round.wildlife,false)
  const existing = new Set(dir ? await readdir(dir) : [])
  const ids = batch(round.issued,existing,BigInt(round.header.number),env.BS005_PET_START)
  const changes = new Map()
  for (const id of ids) {
    const png = await portrait(round,id)
    if (!png) continue
    const file = id + '.png'
    if (existing.has(file)) {
      const target = join(dir,file), old = await info(target)
      valid(old?.isFile() && old.nlink === 1, 'Refusing a linked or invalid PNG')
      if (old.size === png.length && png.equals(await readFile(target))) continue
    }
    changes.set(id,png)
  }
  const check = await client.rpc('eth_getBlockByNumber',[round.header.number,false])
  valid(check?.hash === round.header.hash && check.number === round.header.number, 'Finalized block changed')
  return {wildlife:round.wildlife,header:round.header,issued:round.issued,examined:ids.length,changes}
}

export async function stageImages(site,{wildlife,changes}) {
  if (!changes.size) return
  const dir = await imageDirectory(site,wildlife,true)
  for (const [id,png] of changes) {
    valid(typeof id === 'bigint' && id > 0n && id <= maxId && Buffer.isBuffer(png)
      && png.toString('hex',0,8) === '89504e470d0a1a0a', 'Invalid PNG or token ID')
    const target = join(dir,id+'.png'), old = await info(target)
    valid(!old || (old.isFile() && old.nlink === 1), 'Refusing a linked or invalid PNG')
    await writeFile(target,png,{flag:old ? 'w' : 'wx'})
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stage = process.argv[2] === '--stage'
  valid(process.argv.length === (stage ? 3 : 2), 'Usage: publish-pet-images.mjs [--stage]')
  if (stage) valid(process.env.BS005_PET_IMAGES === 'enabled','Publishing not enabled')
  const {Interface} = createRequire(new URL('../../contracts/ver-004/package.json',import.meta.url))('ethers')
  const site = fileURLToPath(new URL('../../.site',import.meta.url))
  const result = await planImages(baseClient(Interface),process.env,site)
  if (stage) await stageImages(site,result)
  console.log(stage ? 'Staged' : 'Dry run', 'block',result.header.number,result.header.hash,
    'issued',String(result.issued),'checked',result.examined,'changed IDs',[...result.changes.keys()].join(',') || 'none')
}
