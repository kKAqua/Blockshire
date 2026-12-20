import {lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual as equal} from 'node:util'
import {getAddress, keccak256, ZeroAddress} from 'ethers'
import {publicRound} from '../admin/round-link.mjs'
import {validatePlan} from '../admin/model.mjs'
import {kitData} from './browser-kit.mjs'
import {balanceProxyRuntime, check, checkRoleLayout, circleUSDC, fundingPlan, releaseTag, validateGroups, wrapper} from './deploy-core.mjs'
import {directory, json} from './rounds.mjs'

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
    const blocks=new Map()
    return rows.map((row,i)=>{
      const {gas,sender}=m.receipts[i]
      const previous=rows[i-1]
      const repeated=row.hash===previous?.hash
      const batched=repeated || row.hash===rows[i+1]?.hash
      publicAddress(sender)
      check(batched || sender===m.deployer,'Unexpected transaction sender')
      check(typeof gas==='string' && (repeated ? gas==='0' && sender===m.receipts[i-1].sender :
        /^[1-9]\d{0,15}$/.test(gas)),'Invalid receipt gas or batch sender')
      check(nonzero(row.hash) && nonzero(row.blockHash) && (!previous || row.block>=previous.block) &&
        (row.block!==previous?.block || row.blockHash===previous.blockHash) &&
        (!blocks.has(row.blockHash) || blocks.get(row.blockHash)===row.block),'Inconsistent receipt blocks')
      blocks.set(row.blockHash,row.block)
      return {...row,gas,sender}
    })
  }
  function checkDownload(m,abi,reviewed) {
    const clean=publicRound(m)
    check(m.profile==='sepolia' && releaseTag==='ver-004-rc4' && m.addresses.Wrapper===wrapper,'Expected Ver. 004 RC4 Base Sepolia wrapper')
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
    const {abiText,plan:{bytecode,...plan}}=kitData(releaseTag,m.deployer,clean.genesis,10)
    check(m.buildSha256===release.buildSha256 && m.abiSha256===release.abiSha256,
      'Manifest differs from published Ver. 004 RC4 kit')
    check(plan.buildSha256===release.buildSha256 && plan.abiSha256===release.abiSha256 &&
      (preset==='custom' || plan.genesisDigest===release[preset]),'Local build differs from published Ver. 004 RC4 kit')
    check(abi===undefined || Buffer.from(abi).equals(Buffer.from(abiText)),'ABI differs from Ver. 004 RC4 kit')
    checkRoleLayout(clean.addresses, JSON.parse(abiText))
    // Never copy a caller-supplied object into the publication directory.
    const manifest={...plan,created:m.created,roundId:clean.roundId,addresses:clean.addresses,receipts,
      budgetWei:m.budgetWei,maxFeeWei:clean.maxFeeWei,codeHashes:clean.codeHashes}
    check(equal(m,manifest),'Unexpected manifest fields, metadata or release digests')
    return {manifest,abiText,preset}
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
    const result=checkDownload(readJSON(manifest),abi===undefined ? undefined : read(abi,2**20),
      plan===undefined ? undefined : readJSON(plan))
    const paths=directory('sepolia',releaseTag,destination)
    const abiFile=join(paths.dir,'abi.json')
    for(const path of [destination,paths.base,paths.dir]) {
      const stat=lstatSync(path,{throwIfNoEntry:false})
      if(stat) check(stat.isDirectory(),'Unsafe deployment directory')
      else if(!write) return {...result,status:'checked'}
      else mkdirSync(path)
      if(path===paths.dir && stat) {
        check(equal(readdirSync(path).sort(),['abi.json','manifest.json']) &&
          equal(readJSON(paths.manifest),result.manifest) && read(abiFile,2**20).equals(Buffer.from(result.abiText)),
          'Existing deployment differs or is incomplete. No files replaced.')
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
