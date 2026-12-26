import {lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual as equal} from 'node:util'
import {getAddress, getCreateAddress, keccak256, zeroPadValue, ZeroAddress} from 'ethers'
import {publicRound} from '../admin/round-link.mjs'
import {validatePlan} from '../admin/model.mjs'
import {kitData} from './browser-kit.mjs'
import {balanceProxyRuntime, check, checkRoleLayout, circleUSDC, deploymentSession, fundingPlan, releaseTag, validateGroups, wrapper} from './deploy-core.mjs'
import {predict} from './solo-addresses.mjs'
import {artifactPath, directory, json} from './rounds.mjs'

// WishingPool embeds its five constructor links in declaration order.
// Rebuild them from the reviewed base roles, never from extension input.
function extensionHashes(addresses) {
  const code=name=>json(artifactPath(name+'.sol',name)).deployedBytecode
  const pool=code('WishingPool')
  const runtime=Buffer.from(pool.object.slice(2),'hex')
  const roles=['Genesis','OfficialStore','ItemVault','Homestead','Seed']
  const groups=Object.values(pool.immutableReferences)
  check(groups.length===roles.length,'Unexpected pool layout')
  for(const [index,refs] of groups.entries()) {
    const word=Buffer.from(zeroPadValue(addresses[roles[index]],32).slice(2),'hex')
    for(const {start,length} of refs) {
      check(length===32 && start>=0 && start+length<=runtime.length,'Invalid pool immutable')
      word.copy(runtime,start)
    }
  }
  return {WishingPool:keccak256(runtime),Furniture:keccak256(code('Furniture').object),
    Apparel:keccak256(code('Apparel').object)}
}

// Bind the expected hashes once. The CLI uses only the published pins, never a manifest or environment override.
export function offlineImporter(expected,root) {
  const release=Object.freeze({...expected})
  const nonzero = x => !/^0x0+$/.test(x)
  function publicAddress(x) {
    check(typeof x==='string' && /^0x[\da-fA-F]{40}$/.test(x) && x!==ZeroAddress,'Invalid public address')
    try { check(getAddress(x)===x,'Address checksum') } catch { throw Error('Invalid address checksum') }
  }
  function receiptDetails(m,rows) {
    validateGroups(rows)
    const session=deploymentSession(m)
    if (session) {
      const expected=predict(session)
      const payer=m.receipts[0].sender
      publicAddress(payer)
      check(payer!==m.deployer && session!==payer.toLowerCase() && session!==m.deployer.toLowerCase() &&
        !Object.values(m.addresses).includes(payer),'Invalid session gas payer')
      for (const [name,address] of Object.entries(expected)) {
        if (['Furniture','WishingPool','Apparel'].includes(name)) continue
        check(m.addresses[name]===address,'Unexpected session address for '+name)
      }
    }
    const blocks=new Map()
    return rows.map((row,i)=>{
      const {gas,sender}=m.receipts[i]
      const previous=rows[i-1]
      const repeated=row.hash===previous?.hash
      const batched=repeated || row.hash===rows[i+1]?.hash
      publicAddress(sender)
      check(session ? !batched && sender===m.receipts[0].sender : batched || sender===m.deployer,
        'Unexpected transaction sender or repeated session step')
      check(typeof gas==='string' && (repeated ? gas==='0' && sender===m.receipts[i-1].sender :
        /^[1-9]\d{0,15}$/.test(gas)),'Invalid receipt gas or batch sender')
      check(nonzero(row.hash) && nonzero(row.blockHash) && (!previous || row.block>=previous.block) &&
        (row.block!==previous?.block || row.blockHash===previous.blockHash) &&
        (!blocks.has(row.blockHash) || blocks.get(row.blockHash)===row.block),'Inconsistent receipt blocks')
      blocks.set(row.blockHash,row.block)
      return {...row,gas,sender}
    })
  }
  function sessionExtras(m,base) {
    const session=deploymentSession(base)
    const digest=release.extensionsSha256
    check(session && digest && m.extension?.digest===digest && Array.isArray(m.extension.receipts) &&
      m.extension.receipts.length===3,'Unexpected or incomplete session extension')
    const {Furniture:furniture,WishingPool:pool,Apparel:apparel}=predict(session)
    const hashes=new Set(base.receipts.map(r=>r.hash))
    const blocks=new Map(base.receipts.map(r=>[r.blockHash,r.block]))
    let previous=base.receipts.at(-1)
    const receipts=['Furniture','WishingPool','bindWishingPool'].map((action,i)=>{
      const {hash,block,blockHash,gas}=m.extension.receipts[i]
      check([hash,blockHash].every(v=>typeof v==='string' && /^0x[0-9a-f]{64}$/.test(v) && nonzero(v)) &&
        !hashes.has(hash) && Number.isSafeInteger(block) && block>=previous.block &&
        (block!==previous.block || blockHash===previous.blockHash) &&
        (!blocks.has(blockHash) || blocks.get(blockHash)===block) &&
        typeof gas==='string' && /^[1-9]\d{0,15}$/.test(gas),'Invalid session extension receipt')
      hashes.add(hash)
      blocks.set(blockHash,block)
      previous={action,hash,block,blockHash,gas,sender:base.receipts[0].sender}
      return previous
    })
    const codeHashes=extensionHashes(base.addresses)
    const animalNFT=getCreateAddress({from:base.addresses.RoundPolicy,nonce:1})
    return {wishingPool:{address:pool,codeHash:codeHashes.WishingPool},
      extension:{digest,receipts,furniture,pool,apparel,blockTag:previous.block,
        blockHash:previous.blockHash,animalNFT,codeHashes}}
  }
  function checkDownload(m,abi,reviewed) {
    const clean=publicRound(m)
    check(m.profile==='sepolia' && releaseTag==='ver-004-rc7' && m.addresses.Wrapper===wrapper,'Expected Ver. 004 RC7 Base Sepolia wrapper')
    check(clean.addresses.USDC===circleUSDC,'Expected Circle USDC on Base Sepolia')
    publicAddress(m.deployer)
    for(const value of Object.values(clean.addresses)) publicAddress(value)
    check(!Object.values(clean.addresses).includes(m.deployer) && nonzero(m.roundId) &&
      Object.values(clean.codeHashes).every(nonzero),'Unexpected deployer, ID or code hashes')
    check(clean.codeHashes.FarmBalance===keccak256(balanceProxyRuntime(clean.addresses.BalanceFactory)),
      'Invalid FarmBalance proxy hash')
    check(typeof m.created==='string' && Number.isFinite(Date.parse(m.created)) &&
      new Date(m.created).toISOString()===m.created,'Invalid creation time')
    check(typeof m.budgetWei==='string' && /^[1-9]\d{0,16}$/.test(m.budgetWei) &&
      BigInt(m.budgetWei)<=10n**16n,'Invalid VRF budget')
    fundingPlan(BigInt(m.budgetWei),BigInt(m.maxFeeWei))
    const receipts=receiptDetails(m,clean.receipts)
    const dashboard=json('config/genesis.dashboard.json')
    const preset=equal(clean.genesis,dashboard) ? 'dashboard' :
      equal(clean.genesis,json('config/genesis.example.json')) ? 'original' : 'custom'
    check(reviewed===undefined ? preset!=='custom' : equal(reviewed,clean.genesis),
      'Unrecognized Genesis configuration. Supply the separately reviewed --plan file.')
    validatePlan(clean.genesis,dashboard)
    const {abiText,plan:{bytecode,...plan}}=kitData(releaseTag,m.deployer,clean.genesis,1)
    check(m.buildSha256===release.buildSha256 && m.abiSha256===release.abiSha256,
      'Manifest differs from published Ver. 004 RC7 kit')
    check(plan.buildSha256===release.buildSha256 && plan.abiSha256===release.abiSha256 &&
      (preset==='custom' || plan.genesisDigest===release[preset]),'Local build differs from published Ver. 004 RC7 kit')
    check(abi===undefined || Buffer.from(abi).equals(Buffer.from(abiText)),'ABI differs from Ver. 004 RC7 kit')
    checkRoleLayout(clean.addresses, JSON.parse(abiText))
    // Never copy a caller-supplied object into the publication directory.
    const manifest={...plan,created:m.created,roundId:clean.roundId,addresses:clean.addresses,receipts,
      budgetWei:m.budgetWei,maxFeeWei:clean.maxFeeWei,codeHashes:clean.codeHashes}
    // The complete session download includes three additional receipts. Only
    // publish the original base schema after checking every extra field.
    const full=Object.hasOwn(m,'extension') || Object.hasOwn(m,'wishingPool')
    check(equal(m,full ? {...manifest,...sessionExtras(m,manifest)} : manifest),
      'Unexpected manifest fields, metadata or release digests')
    return {manifest,abiText,preset,transactions:new Set(receipts.map(r=>r.hash)).size+(full?3:0)}
  }

  function read(path,max=256*1024) {
    const file=lstatSync(path)
    check(file.isFile() && file.size>0 && file.size<=max,'Expected a regular file within size limits')
    return readFileSync(path)
  }
  function readJSON(path) {
    const bytes=read(path)
    try { return JSON.parse(bytes) } catch { throw Error('Malformed JSON') }
  }
  function importDeployment({manifest,abi,plan,write=false},destination=root) {
    const input=readJSON(manifest)
    const result=checkDownload(input,abi===undefined ? undefined : read(abi,2**20),
      plan===undefined ? undefined : readJSON(plan))
    const paths=directory('sepolia',releaseTag,destination)
    const abiFile=join(paths.dir,'abi.json')
    for(const path of [destination,paths.base,paths.dir]) {
      const stat=lstatSync(path,{throwIfNoEntry:false})
      if(stat) check(stat.isDirectory(),'Unsafe deployment directory')
      else if(!write) return {...result,status:'checked'}
      else mkdirSync(path)
      if(path===paths.dir && stat) {
        const files=readdirSync(path).sort()
        const archived=files.includes('deployment.json')
        check(equal(files,archived?['abi.json','deployment.json','manifest.json']:['abi.json','manifest.json']) &&
          equal(readJSON(paths.manifest),result.manifest) && read(abiFile,2**20).equals(Buffer.from(result.abiText)),
          'Existing deployment differs or is incomplete. No files replaced.')
        // Preserve the two-file public interface. A separate, optional archive
        // must reproduce this very manifest and all three validated extensions.
        if(archived) {
          const record=readJSON(join(path,'deployment.json'))
          check(equal(record,{...result.manifest,...sessionExtras(record,result.manifest)}) &&
            (!input.extension || equal(input,record)), 'Existing deployment archive differs. No files replaced.')
        }
        return {...result,status:'unchanged'}
      }
    }
    // Exclusive writes, with manifest last so interruption cannot bind a partial package.
    writeFileSync(abiFile,result.abiText,{flag:'wx'})
    writeFileSync(paths.manifest,JSON.stringify(result.manifest,null,2)+'\n',{flag:'wx'})
    return {...result,status:'imported'}
  }
  return {checkDownload,importDeployment}
}
