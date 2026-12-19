// Local build only. No wallet, network, contract call or pinning service.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {makeCar,rawCID} from './car.mjs'

const [out,claimsPath] = process.argv.slice(2)
if (!out) throw Error('Usage: node nft/ver-001/export.mjs NEW_DIRECTORY [verified-pets.json]')
const root = new URL('../../frontend/web/art/',import.meta.url)
const read = path => JSON.parse(readFileSync(path,'utf8'))
const {nft,genesis,runtime,extras} = read(new URL('manifest.json',root))
const {chainId,roundId,addresses,entries} = nft
const assets = {...runtime,...extras}
for (const entry of genesis) assets['genesis.'+entry.id] = entry
const claims = claimsPath ? read(claimsPath) : []
assert(Array.isArray(claims),'Expected a JSON array of verified pet records')
const index = {chainId,roundId,addresses,entries:[]}
const files = new Map(), species = new Map()
const json = object => Buffer.from(JSON.stringify(object,null,2)+'\n')
const attr = (trait_type,value) => ({trait_type,value})
const code = n => 'M'+String(n).padStart(3,'0')
const contracts = {
  house:['GenesisProperties','ERC-1155'],farm:['GenesisProperties','ERC-1155'],
  item:['FarmItems','ERC-1155'],character:['GenesisCharacters','ERC-721'],
  pet:['Wildlife','ERC-721']
}
function uint(x,bits,min = 0) {
  assert(typeof x==='string' || Number.isSafeInteger(x),'Use a decimal string for large integers')
  const s = String(x)
  assert(/^(0|[1-9][0-9]*)$/.test(s) && BigInt(s)>=BigInt(min) && BigInt(s)<(1n<<BigInt(bits)),s)
  return s
}
function image(key) {
  const a = assets[key]
  assert(a && /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.(png|webp)$/i.test(a.path),key)
  const path = 'images/'+a.path
  if (!files.has(path)) {
    const data = readFileSync(new URL(a.path,root))
    const sha = createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')
    assert.equal(sha,a.sha,path)
    files.set(path,data)
  }
  return {imagePath:path,imageCID:rawCID(files.get(path))}
}
function emit(e,pet) {
  const {kind,contract,standard,id,name,nameZh} = e
  assert.deepEqual([contract,standard],contracts[kind])
  assert(/^0x[a-fA-F0-9]{40}$/.test(addresses[contract]),contract)
  const template = kind==='pet' && !pet
  const tokenId = template ? undefined : uint(pet ? pet.tokenId : id,256,pet?1:0)
  const file = template ? code(id) : standard==='ERC-1155'
    ? BigInt(tokenId).toString(16).padStart(64,'0') : tokenId
  const path = (template?'templates/':'metadata/')+contract+'/'+file+'.json'
  assert(!files.has(path),'Duplicate metadata path '+path)
  const {imagePath,imageCID} = image(e.image)
  const attributes = [attr('Type',kind),attr('Standard',standard)]
  if (kind==='pet') attributes.push(attr('Species',code(id)))
  if (pet) {
    assert(/^0x[a-fA-F0-9]{40}$/.test(pet.tamer) && !/^0x0{40}$/.test(pet.tamer),'Invalid tamer')
    attributes.push(attr('Generation',Number(uint(pet.generation,32,1))),
      attr('Tamer',pet.tamer),attr('Bonus (bps)',Number(uint(pet.bonus,16))),
      attr('Born block',uint(pet.born,256,1)))
  }
  const meta = {
    name:pet ? name+' #'+tokenId : name,
    description:template ? 'Blockshire pet species '+code(id)+'. Artwork template for claimed pets.'
      : 'Blockshire · '+name+' · '+nameZh,
    image:'ipfs://'+imageCID,
    attributes
  }
  const bytes = json(meta)
  files.set(path,bytes)
  index.entries.push({kind,contract,standard,tokenId,
    ...(kind==='pet'?{species:code(id),template}:{}),name:meta.name,nameZh,
    metadataPath:path,metadataCID:rawCID(bytes),imagePath,imageCID})
}
for (const e of entries) {
  if (e.kind==='pet') {
    const id = Number(uint(e.id,8,1))
    assert(id<=15 && !species.has(id),'Duplicate or invalid pet species')
    species.set(id,e)
  }
  emit(e)
}
assert.equal(species.size,15,'Missing pet species')
for (const pet of claims) {
  const e = species.get(Number(uint(pet.species,8,1)))
  assert(e,'Unknown pet species')
  emit(e,pet)
}
files.set('index.json',json(index))
const {root:cid,car} = makeCar(files)
if (!claims.length) assert.equal(cid,nft.carRoot,'Unexpected QA-001 archive CID')
const dest = resolve(out)
mkdirSync(dest)
for (const [path,data] of files) {
  const target = join(dest,path)
  mkdirSync(dirname(target),{recursive:true})
  writeFileSync(target,data,{flag:'wx'})
}
writeFileSync(join(dest,'blockshire.car'),car,{flag:'wx'})
writeFileSync(join(dest,'root.cid'),cid+'\n',{flag:'wx'})
console.log(index.entries.length,'records,',species.size,'pet templates,',claims.length,'pet tokens')
console.log('Offline CAR root:',cid)
