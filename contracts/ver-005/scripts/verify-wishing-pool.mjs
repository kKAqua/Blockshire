// Run after npm run build, from contracts/ver-004. No signer, publication or file writes.
// node scripts/verify-wishing-pool.mjs --rpc https://... --base-sha256 <trusted digest> --tx <creation hash> --furniture-tx <furniture creation hash> manifest.json
// The base manifest MUST already have been verified independently, including its
// deployer, build and receipt history. Pin its exact bytes from that review.
// Use the reviewed source tree, a clean build and a trusted Base Sepolia RPC.
// stdout is a candidate for manual review, never input to the old release importer.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {Contract, ContractFactory, JsonRpcProvider, ZeroAddress, getAddress, getCreateAddress,
  isHexString, keccak256, sha256, zeroPadValue} from 'ethers'
import {publicRound} from '../admin/round-link.mjs'
import {kitData} from './browser-kit.mjs'
import {chains,check,network,releaseTag,verifyLive} from './deploy-core.mjs'
import {artifactPath,json} from './rounds.mjs'

export function trustedBase(bytes, digest) {
  check(/^[0-9a-f]{64}$/i.test(digest) && sha256(bytes).slice(2)===digest.toLowerCase(),
    'Expected the independently reviewed base manifest SHA-256')
  const m=JSON.parse(bytes.toString('utf8'))
  check(!Object.hasOwn(m,'wishingPool') && m.profile==='sepolia' && m.tag===releaseTag, 'Expected a base round only')
  publicRound(m)
  const {abiText,plan}=kitData(m.tag,m.deployer,m.genesis,m.speed)
  for(const key of ['abiSha256','buildSha256','genesisDigest','abiPath','randomness'])
    check(m[key]===plan[key], 'Base does not match the reviewed local build: '+key)
  const abi=JSON.parse(abiText)
  check(abi.Seed.some(x=>x.name==='MAX_SUPPLY') && abi.Seed.some(x=>x.name==='monetary') && abi.Genesis.some(x=>x.name==='wishingPool'),
    'Expected capped SEED and a bindable pool')
  return {m,abi}
}

// Only the five constructor-bound addresses may differ from solc's template.
// The private recipeVault must be the fifth address. The other four are also
// verified through public getters. Unknown immutable layouts fail closed.
export function checkPoolRuntime(artifact, code, a) {
  const {object,immutableReferences}=artifact.deployedBytecode
  const expected=new Set([a.Genesis,a.Homestead,a.Seed,a.OfficialStore,a.ItemVault]
    .map(x=>zeroPadValue(x,32).toLowerCase().slice(2)))
  const refs=Object.values(immutableReferences??{})
  check(isHexString(code) && code!=='0x' && object.length===code.length &&
    expected.size===5 && refs.length===5,'Unsupported WishingPool runtime layout')
  const runtime=Buffer.from(code.slice(2),'hex'), template=Buffer.from(object.slice(2),'hex')
  for(const group of refs) {
    let word
    for(const {start,length} of group) {
      check(Number.isSafeInteger(start) && start>=0 && length===32 && start+length<=runtime.length,
        'Invalid immutable offset')
      const value=runtime.subarray(start,start+length).toString('hex')
      if(word===undefined) word=value
      check(value===word,'Inconsistent pool immutable')
      runtime.copy(template,start,start,start+length)
    }
    check(expected.delete(word),'Unexpected pool immutable')
  }
  check(runtime.equals(template),'WishingPool runtime differs from build')
  return keccak256(code)
}

export async function checkCreation(provider, artifact, args, address, hash, height) {
  check(isHexString(hash,32),'Expected the direct contract creation transaction hash')
  const [tx,r]=await Promise.all([provider.getTransaction(hash),provider.getTransactionReceipt(hash)])
  check(tx?.hash===hash && tx.to===null && tx.chainId===BigInt(chains.sepolia) && tx.value===0n &&
    getCreateAddress(tx)===address,'Unexpected creation origin or chain')
  check(r?.hash===hash && r.status===1 && r.to===null && r.from===tx.from && r.contractAddress===address &&
    tx.blockNumber===r.blockNumber && tx.blockHash===r.blockHash && r.blockNumber>0 && r.blockNumber<=height &&
    (await provider.getBlock(r.blockNumber))?.hash===r.blockHash,'Missing or inconsistent creation receipt')
  const factory=new ContractFactory(artifact.abi,artifact.bytecode.object)
  const expected=await factory.getDeployTransaction(...args)
  check(tx.data.toLowerCase()===expected.data.toLowerCase(),'Unexpected initcode or Genesis argument')
}

// A pre-bind review cannot be used as a published manifest. All three links
// must be empty before binding, and must match the deployments afterwards.
export function checkLinks(beforeBind, actual, expected) {
  check(actual.length===3 && expected.length===3 && new Set(expected).size===3 &&
    expected.every((addr,i)=>addr!==ZeroAddress && actual[i]===(beforeBind?ZeroAddress:addr)),
    beforeBind?'Round already linked or partially linked':'Missing or inconsistent collection links')
}

export async function candidate(provider, bytes, digest, creationHash, furnitureHash, beforeBind=false) {
  const {m,abi}=trustedBase(bytes,digest)
  const a=m.addresses
  const artifact=json(artifactPath('WishingPool.sol','WishingPool'))
  await network(provider,m.profile)
  const final=await provider.getBlock('finalized')
  check(final?.hash && final.number>0,'Finalized snapshot unavailable')
  const blockTag=final.number
  const pinned={
    getBlockNumber:async()=>blockTag,
    getCode:addr=>provider.getCode(addr,blockTag),
    call:tx=>provider.call({...tx,blockTag})
  }
  await verifyLive(pinned,m.profile,m,abi)
  const origin=m.receipts.find(r=>r.action==='Genesis')
  const receipt=await provider.getTransactionReceipt(origin.hash)
  check(receipt?.status===1 && receipt.hash===origin.hash && receipt.blockHash===origin.blockHash &&
    receipt.contractAddress===a.Genesis && receipt.blockNumber===origin.block && origin.block<=blockTag,
    'Unconfirmed Genesis creation')
  const game=new Contract(a.Genesis,abi.Genesis,pinned)
  const linked=getAddress(await game.wishingPool())
  const address=beforeBind?getAddress((await provider.getTransactionReceipt(creationHash))?.contractAddress??ZeroAddress):linked
  check(address!==ZeroAddress && !Object.values(a).some(v=>getAddress(v)===address),'Missing or aliased pool')
  const codeHash=checkPoolRuntime(artifact,await pinned.getCode(address),a)
  const pool=new Contract(address,artifact.abi,pinned)
  for(const [getter,name] of Object.entries({game:'Genesis',home:'Homestead',store:'OfficialStore',seed:'Seed'}))
    check(await pool[getter]()===a[name],'WishingPool binding mismatch: '+getter)
  const closet=json(artifactPath('src/Apparel.sol','Apparel'))
  const roomAddress=getAddress(await pool.wardrobe())
  const room=new Contract(roomAddress,closet.abi,pinned)
  const collection=new Contract(a.GenesisCharacters,abi.GenesisCharacters,pinned)
  check(roomAddress===getCreateAddress({from:address,nonce:1}) &&
    await pinned.getCode(roomAddress)===closet.deployedBytecode.object && await room.game()===a.Genesis &&
    await room.characters()===a.GenesisCharacters,'Apparel binding mismatch')
  const decor=json(artifactPath('src/Furniture.sol','Furniture'))
  const furnitureAddress=getAddress(await pool.furniture())
  const furniture=new Contract(furnitureAddress,decor.abi,pinned)
  const houses=new Contract(a.Houses,abi.Houses,pinned)
  await checkCreation(provider,decor,[a.Houses,a.Genesis],furnitureAddress,furnitureHash,blockTag)
  await checkCreation(provider,artifact,[a.Genesis,furnitureAddress],address,creationHash,blockTag)
  checkLinks(beforeBind,[linked,await collection.wardrobe(),await houses.furniture()],[address,roomAddress,furnitureAddress])
  check(furnitureAddress!==roomAddress &&
    await pinned.getCode(furnitureAddress)===decor.deployedBytecode.object && await furniture.game()===a.Genesis &&
    await furniture.houses()===a.Houses,'Furniture binding mismatch')
  if(beforeBind) {
    // eth_call against the same finalized block. No signer, no state change.
    await game.bindWishingPool.staticCall(address,{from:await game.owner()})
  }
  check(await pool.DISCARD_VERSION()===1n && (await provider.getBlock(blockTag))?.hash===final.hash,
    'Unexpected discard version or changed snapshot')
  if(beforeBind) return {stage:'before-bind',chainId:m.chainId,blockTag,blockHash:final.hash,
    genesis:a.Genesis,pool:address,apparel:roomAddress,furniture:furnitureAddress,codeHash}
  return {...m,wishingPool:{address,codeHash}}
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  let provider
  try {
    const {positionals,values}=parseArgs({allowPositionals:true,options:{
      rpc:{type:'string'},'base-sha256':{type:'string'},tx:{type:'string'},'furniture-tx':{type:'string'},
      'before-bind':{type:'boolean',default:false}
    }})
    check(positionals.length===1 && values.rpc && values['base-sha256'] && isHexString(values.tx,32) && isHexString(values['furniture-tx'],32),
      'Usage: node scripts/verify-wishing-pool.mjs [--before-bind] --rpc https://... --base-sha256 <digest> --tx <creation hash> --furniture-tx <furniture creation hash> manifest.json')
    const url=new URL(values.rpc)
    check(url.protocol==='https:' && !url.username && !url.password,'Use a trusted HTTPS RPC')
    provider=new JsonRpcProvider(url.href,undefined,{batchMaxCount:1})
    const result=await candidate(provider,readFileSync(positionals[0]),values['base-sha256'],values.tx.toLowerCase(),values['furniture-tx'].toLowerCase(),values['before-bind'])
    console.log(JSON.stringify(result,null,2))
  } catch(error) {
    // RPC failures may include request URLs and credentials.
    console.error('No candidate produced.',error.code ? 'Check local inputs and finalized RPC data.' : error.message)
    process.exitCode=1
  } finally { provider?.destroy() }
}
