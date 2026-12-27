// GitHub is a recovery copy. No NFT points at these files. Only read the
// verified finalized block and existing project PNGs in the Pages checkout.
import {createHash} from 'node:crypto'
import {lstat,mkdir,readFile,writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {parsePixels} from '../../frontend/ver-005/game/catalog-definitions.mjs'
import {characterFiles,checkPNG} from './backup-art.mjs'

export const root = 'nft/backups/84532'
const pages = 'https://kkaqua.github.io/Blockshire/'
const prefix = 'data:application/json;base64,'
const unique = ['GenesisCharacters','Houses','Farms','Wildlife','Livestock']
const names = [...unique,'Farm','Items','Apparel','Furniture']
const hash = data => createHash('sha256').update(data).digest('hex')
const check = (ok,why) => { if (!ok) throw Error(why) }
const address = v => typeof v==='string' && /^0x[0-9a-f]{40}$/.test(v) && BigInt(v)!==0n
const decimal = v => typeof v==='string' && /^(0|[1-9][0-9]{0,77})$/.test(v) && BigInt(v)<(1n<<256n)
const tokenKey = (name,id) => {
  check(names.includes(name) && decimal(id),'Invalid collection or ID')
  return name+'/'+id
}

// A catalog index is an append position, not a token ID. Initial apparel
// appears in both the original set and catalog. Skin IDs can have gaps.
function inventoryKey(kind,id,nextItem) {
  if(kind===1 || kind===2)return tokenKey('Apparel',String(BigInt(id)+(kind===2?100n:0n)))
  if(kind===5)return tokenKey('Furniture',String(1000n+BigInt(id)))
  if(kind===10 || kind===12)return tokenKey('Farm',id)
  // A preview can be registered before its native Items type exists.
  if(kind===11 && BigInt(id)<BigInt(nextItem))return tokenKey('Items',id)
}
export function typeKeys(nextItem,ids=[]) {
  check(decimal(nextItem) && BigInt(nextItem)>=7007n && BigInt(nextItem)<=107007n,'Invalid Items registry size')
  const keys=[]
  function add(name,first,last) {
    for(let i=first;i<=last;i++) keys.push(tokenKey(name,String(i)))
  }
  add('Farm',3000,3015)
  add('Farm',4000,4015)
  add('Farm',5000,5010)
  add('Farm',6000,6010)
  add('Farm',6100,6100)
  add('Items',7000,Number(nextItem)-1)
  add('Apparel',1,11)
  add('Apparel',101,105)
  add('Furniture',1001,1064)
  for(const [i,row] of ids.entries())for(const id of row){
    const key=inventoryKey(i+1,id,nextItem)
    if(key)keys.push(key)
  }
  return [...new Set(keys)]
}

// Validate identity before using the metadata. Preserve exact JSON bytes,
// including embedded image, attribute order and the full decimal token ID.
export function decodeRecord(name,id,uri) {
  const key=tokenKey(name,id)
  check(typeof uri==='string' && uri.startsWith(prefix) && uri.length<=2*1024*1024,'Expected inline JSON for '+key)
  const bytes=Buffer.from(uri.slice(prefix.length),'base64')
  check(prefix+bytes.toString('base64')===uri,'Invalid encoding for '+key)
  const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
  check(typeof doc?.name==='string' && doc.name && Array.isArray(doc.attributes),'Invalid NFT '+key)
  const isNFT=unique.includes(name)
  const field=isNFT?'Token ID':'Design ID'
  const ids=doc.attributes.filter(t=>t?.trait_type===field)
  check((!isNFT || doc.token_id===id) && ids.length===1 && ids[0].value===id,'Wrong ID for '+key)
  return {bytes,image:doc.image}
}

async function info(path) {
  try { return await lstat(path) } catch (err) { if(err.code!=='ENOENT') throw err }
}

// Inputs are repository-relative and cannot escape the checkout through links.
async function localFile(site,relative,create=false) {
  const parts=relative.split('/')
  check(parts.every(p=>/^[\w-]+(?:\.(?:png|svg|json))?$/.test(p)),'Invalid backup path')
  let dir=site
  check((await info(dir))?.isDirectory(),'Missing Pages checkout')
  for(const p of parts.slice(0,-1)) {
    dir=join(dir,p)
    const stat=await info(dir)
    if(stat) check(stat.isDirectory(),'Unsafe directory '+p)
    else if(create) await mkdir(dir)
    else return {}
  }
  const file=join(dir,parts.at(-1))
  const stat=await info(file)
  check(!stat || (stat.isFile() && stat.nlink===1),'Unsafe file '+relative)
  return {file,stat}
}
async function read(site,path,max=8*1024*1024) {
  const {file,stat}=await localFile(site,path)
  if(!stat)return null
  check(stat.size<=max,'File too large '+path)
  return readFile(file)
}
async function imageFiles(site,name,image) {
  if(name==='GenesisCharacters')return characterFiles(image)
  if(image===undefined || image==='')return {}
  check(typeof image==='string' && image.length<=512 && image.startsWith(pages),'Untrusted image')
  const relative=image.slice(pages.length)
  check(/^(?:[\w-]+\/)*[\w-]+\.png$/.test(relative) && !/^(?:ver-\d+\/)?nft\/backups\//i.test(relative),'Invalid image path')
  const png=await read(site,relative)
  if(!png)return {}
  checkPNG(png)
  return {png}
}

function rotate(keys,counter,count) {
  if(keys.length<=count)return keys
  const pos=Number(counter*BigInt(count)%BigInt(keys.length))
  return [...keys.slice(pos,pos+count),...keys.slice(0,Math.max(0,pos+count-keys.length))]
}

// Every definition, including hair, eyes and character rigs without their
// own tokenURI, gets a recovery file. Rotate older recipes as well so a
// damaged file or a missing property cover can be repaired on a later run.
async function archiveCatalog(chain,index,site,folder,stage,warnings,epoch) {
  const {catalog,sizes}=chain
  check(address(catalog) && sizes.length===13,'Invalid design catalog')
  index.catalog??={address:catalog,ids:Array.from({length:13},()=>[])}
  const {ids}=index.catalog
  check(index.catalog.address===catalog && Array.isArray(ids) && ids.length===13,'Mismatched design catalog')
  const previous=[],pending=[],newTypes=[]
  for(const [i,row] of ids.entries()){
    check(Array.isArray(row) && row.length<=sizes[i] && new Set(row).size===row.length &&
      row.every(id=>decimal(id) && BigInt(id)>0n && BigInt(id)<=0xffffffffffffffffn),'Invalid design cursor')
    for(let j=0;j<row.length;j++)previous.push([i+1,j])
  }
  // Round robin keeps large runs of e.g. furniture from delaying new hats.
  for(let offset=0;offset<48 && pending.length<48;offset++){
    for(let i=0;i<13 && pending.length<48;i++){
      const j=ids[i].length+offset
      if(j<sizes[i])pending.push([i+1,j])
    }
  }
  for(const [kind,j] of [...pending,...rotate(previous,epoch,4)]){
    const design=await chain.designAt(kind,j)
    const {id,base,name,pixels}=design
    check(design.kind===kind && decimal(id) && BigInt(id)>0n && BigInt(id)<=0xffffffffffffffffn &&
      Number.isInteger(base) && base>=0 && base<=65535 && typeof name==='string' && name.length>0 &&
      name.length<=48,'Invalid design')
    parsePixels(pixels)
    const row=ids[kind-1]
    if(j===row.length){
      check(!row.includes(id),'Duplicate design ID')
      row.push(id)
      const key=inventoryKey(kind,id,chain.nextItem)
      if(key)newTypes.push(key)
    }else check(row[j]===id,'Catalog order changed')
    const path=folder+'catalog/'+kind+'/'+id
    const json=Buffer.from(JSON.stringify({kind,id,base,name,pixels},null,2)+'\n')
    if(!(await read(site,path+'.json'))?.equals(json))stage(path+'.json',json)
    // A property or item design can be published long before its first token.
    if(kind===7 || kind===8 || kind===11){
      const collection=kind===7?'Houses':kind===8?'Farms':'Items'
      const png=await read(site,'nft/'+collection+'/images/'+id+'.png')
      if(!png)warnings.push('catalog/'+kind+'/'+id)
      else if(!(await read(site,path+'.png'))?.equals(checkPNG(png)))stage(path+'.png',png)
    }
  }
  return {ids,newTypes}
}

// A new deployment gets a separate namespace. Never silently advance past a
// missed log window. Save the cursor only with completed, verified work.
export async function planBackup(chain,site,deployed) {
  const {genesis,collections,block}=chain
  check(address(genesis) && names.every(n=>address(collections[n])) &&
    new Set(names.map(n=>collections[n])).size===names.length,'Invalid round')
  check(decimal(deployed) && BigInt(deployed)>0n && decimal(block.number) && BigInt(deployed)<=BigInt(block.number)
    && /^0x[\da-f]{64}$/i.test(block.hash),'Invalid block')
  const folder=root+'/'+genesis+'/'
  const manifest=folder+'index.json'
  const old=await read(site,manifest,32*1024*1024)
  const index=old ? JSON.parse(old.toString('utf8')) : {
    format:1,chainId:84532,genesis,collections,deployed,through:String(BigInt(deployed)-1n),records:{}
  }
  const tip=BigInt(block.number)
  check(index.format===1 && index.chainId===84532 && index.genesis===genesis && index.deployed===deployed &&
    names.every(n=>index.collections?.[n]===collections[n]) && decimal(index.through) &&
    BigInt(index.through)>=BigInt(deployed)-1n && BigInt(index.through)<=tip &&
    index.records && typeof index.records==='object' && !Array.isArray(index.records),'Mismatched or stale backup index')
  const records=index.records
  for(const [key,row] of Object.entries(records)) {
    check(tokenKey(...key.split('/'))===key && ['queued','complete','waiting','burned'].includes(row?.status)
      && (!row.block || (decimal(row.block.number) && BigInt(row.block.number)<=tip)),'Invalid backup record')
  }
  const previous=BigInt(index.through), notified=new Set()
  let end=previous
  for(let i=0;i<32 && end<tip;i++) {
    const from=end+1n
    end=tip-end>1800n?end+1800n:tip
    const events=await chain.transfers(String(from),String(end))
    for(const {name,id} of events) {
      check(unique.includes(name),'Unexpected change log')
      const key=tokenKey(name,id)
      notified.add(key)
      records[key]??={status:'queued'}
    }
  }

  // Prioritize changed individuals, then rotate through all known NFTs.
  // This additionally covers batch notifications, clock-based changes, image
  // repairs and a previously missing PNG that appeared without another mint.
  const changes=new Map()
  const warnings=[]
  let total=0
  const stage=(path,data)=>{
    total+=data.length
    check(total<=128*1024*1024,'Backup too large for one run')
    changes.set(path,data)
  }
  const epoch=tip/900n
  const {ids,newTypes}=await archiveCatalog(chain,index,site,folder,stage,warnings,epoch)
  const types=typeKeys(chain.nextItem,ids)
  const individuals=Object.keys(records).filter(k=>unique.includes(k.split('/')[0]))
  const audits=individuals.filter(k=>records[k].status!=='burned').sort()
  const queue=new Set([
    ...individuals.filter(k=>records[k].status==='queued').slice(0,32),
    ...rotate([...notified],epoch,32),
    ...rotate(audits,epoch,24),
    ...[...new Set([...newTypes,...types])].filter(k=>!records[k]).slice(0,48),
    ...rotate(types,epoch,24)
  ])
  for(const key of queue) {
    const [name,id]=key.split('/')
    const prior=records[key]
    const uri=await chain.read(name,id)
    if(uri===null) {
      check(unique.includes(name),'Missing type '+key)
      // Retain the last known pair for recovery. Never present it as a live NFT.
      if(prior?.status!=='burned')records[key]={...prior,status:'burned',burnObserved:block}
      continue
    }
    check(prior?.status!=='burned','Unexpected ID reuse '+key)
    const {bytes:json,image}=decodeRecord(name,id,uri)
    const art=await imageFiles(site,name,image)
    const status=art.png?'complete':'waiting'
    if(status==='waiting') {
      warnings.push(key)
      // Keep the last matching pair intact until a replacement image arrives.
      if(prior?.sha256?.png) {
        if(prior.status!=='waiting')records[key]={...prior,status,missingObserved:block}
        continue
      }
    }
    const sha256={}
    for(const [ext,data] of Object.entries({json,...art})) {
      const path=folder+name+(ext==='json'?'/metadata/':'/images/')+id+'.'+ext
      sha256[ext]=hash(data)
      if(!(await read(site,path))?.equals(data))stage(path,data)
    }
    if(prior?.status!==status || Object.keys(sha256).some(k=>prior?.sha256?.[k]!==sha256[k]))
      records[key]={status,block,sha256}
  }
  await chain.verify()
  // Avoid empty commits. When idle, checkpoint roughly once per Base day
  // so future runs never need to rescan the entire deployment history.
  const encode=()=>Buffer.from(JSON.stringify(index,null,2)+'\n')
  if(!old || !old.equals(encode()) || changes.size || end-previous>=43200n || end<tip) {
    index.through=String(end)
    stage(manifest,encode())
  }
  return {changes,warnings,checked:queue.size,through:String(end),finalized:block.number,index}
}

export async function writeBackup(site,plan) {
  check(address(plan.index.genesis) && plan.index.chainId===84532,'Invalid backup destination')
  for(const [path,data] of plan.changes) {
    check(path.startsWith(root+'/'+plan.index.genesis+'/'),'Outside backup directory')
    const {file,stat}=await localFile(site,path,true)
    await writeFile(file,data,{flag:stat?'w':'wx'})
    check((await read(site,path,32*1024*1024))?.equals(data),'Backup readback failed '+path)
  }
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const stage=process.argv[2]==='--stage'
  check(process.argv.length===(stage?3:2),'Usage: backup-nfts.mjs [--stage]')
  if(stage)check(process.env.BS005_NFT_BACKUP==='enabled','Backup writes disabled')
  const {Interface}=createRequire(new URL('../../contracts/ver-004/package.json',import.meta.url))('ethers')
  const {backupChain}=await import('./backup-chain.mjs')
  const site=fileURLToPath(new URL('../../.site',import.meta.url))
  const chain=await backupChain(Interface,process.env)
  const plan=await planBackup(chain,site,process.env.BS005_DEPLOY_BLOCK)
  if(stage)await writeBackup(site,plan)
  const counts={}
  for(const row of Object.values(plan.index.records)) counts[row.status]=(counts[row.status]??0)+1
  console.log(stage?'Staged':'Dry run',{through:plan.through,finalized:plan.finalized,checked:plan.checked,
    files:plan.changes.size,counts})
  if(plan.warnings.length)console.warn('Waiting for original images:',plan.warnings.join(', '))
}
