// Shared design templates. Token snapshots and public compatibility routes are
// not inputs. The allowlist is also the publication boundary for GitHub Pages.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const here=fileURLToPath(import.meta.url)
export const library=fileURLToPath(new URL('../nft/',import.meta.url))
export const publicRoot='https://kkaqua.github.io/Blockshire/nft/'
const range=(first,last)=>Array.from({length:last-first+1},(_,i)=>String(first+i))
const launch={
  GenesisCharacters:range(0,12),Houses:range(0,2),Farms:range(0,2),
  Wildlife:range(1,15),Livestock:range(0,10),
  Farm:[...range(3000,3015),...range(4000,4015),...range(5000,5010),...range(6000,6010),'6100'],
  Items:range(7000,7006),Apparel:[...range(1,11),...range(101,105)],Furniture:range(1001,1064)
}
const standards=new Set(['Farm','Items','Apparel','Furniture'])
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const order=(a,b)=>a.length-b.length||a.localeCompare(b)
const directory=p=>assert(lstatSync(p).isDirectory(),'Expected directory '+p)
function files(root,folder,suffix){
  const path=join(root,folder)
  directory(path)
  const result=new Map()
  for(const entry of readdirSync(path,{withFileTypes:true})){
    const id=entry.name.slice(0,-suffix.length)
    assert(entry.isFile()&&entry.name.endsWith(suffix)&&/^(0|[1-9]\d*)$/.test(id)&&
      id.length<=78&&BigInt(id)<2n**256n,'Invalid design filename '+folder+'/'+entry.name)
    result.set(id,readFileSync(join(path,entry.name)))
  }
  return result
}

export function inventory(root=library){
  directory(root)
  const outputs=new Map(), entries=[], used=new Set()
  for(const collection of Object.keys(launch)){
    directory(join(root,collection))
    const folder=collection+'/images'
    if(collection==='Livestock'&&!existsSync(join(root,folder)))continue
    for(const [id,png] of files(root,folder,'.png')){
      const path=folder+'/'+id+'.png'
      assert(png.length>44&&png.subarray(0,16).toString('hex')==='89504e470d0a1a0a0000000d49484452'&&
        png.readUInt32BE(16)>0&&png.readUInt32BE(20)>0&&png.subarray(-8).toString('hex')==='49454e44ae426082',
        'Invalid PNG '+path)
      outputs.set(path,png)
    }
  }
  for(const [collection,initial] of Object.entries(launch)){
    const docs=files(root,collection+'/metadata','.json')
    for(const id of initial)assert(docs.has(id),'Missing launch design '+collection+' #'+id)
    const standard=standards.has(collection)?'ERC-1155':'ERC-721'
    for(const id of [...docs.keys()].sort(order)){
      const metadata=collection+'/metadata/'+id+'.json', bytes=docs.get(id), doc=JSON.parse(bytes)
      const field=k=>doc.attributes.filter(a=>a.trait_type===k).map(a=>a.value)
      assert(typeof doc.name==='string'&&doc.name.trim()&&typeof doc.description==='string'&&
        doc.description.trim()&&Array.isArray(doc.attributes),metadata)
      for(const [name,value] of [['Collection',collection],['Design ID',id],['Standard',standard]])
        assert.deepEqual(field(name),[value],metadata+' '+name)
      let image=collection+'/images/'+id+'.png'
      if(collection==='Livestock'){
        const voucher=initial.includes(id)?String(5000n+BigInt(id)):field('Voucher ID')[0]
        assert(typeof voucher==='string'&&/^[1-9]\d*$/.test(voucher),metadata+' missing Voucher ID')
        image='Farm/images/'+voucher+'.png'
      }
      assert.equal(doc.image,publicRoot+image,metadata+' image')
      assert(outputs.has(image),'Missing PNG '+image)
      used.add(image)
      outputs.set(metadata,bytes)
      entries.push({collection,standard,id,name:doc.name,metadata,image,
        sha256:{metadata:digest(bytes),image:digest(outputs.get(image))}})
    }
  }
  for(const path of outputs.keys())if(path.endsWith('.png'))assert(used.has(path),'Orphan PNG '+path)
  return {outputs,entries,images:used.size}
}

// Overlay only validated files. Never copy whole nft/ trees, clean the site,
// or stage a user's independently generated backups or pet images.
export function stageLibrary(site,root=library){
  const {outputs,entries,images}=inventory(root)
  const target=resolve(site,'nft')
  assert.notEqual(target,resolve(root),'Use a separate output directory')
  outputs.set('index.json',Buffer.from(JSON.stringify({root:publicRoot,entries},null,2)+'\n'))
  const paths=[]
  for(const [path,bytes] of outputs){
    let dir=target
    for(const segment of ['.',...path.split('/').slice(0,-1)]){
      dir=join(dir,segment)
      if(!existsSync(dir))mkdirSync(dir,{recursive:true})
      directory(dir)
    }
    const file=join(target,path)
    if(existsSync(file)){
      assert(lstatSync(file).isFile(),file)
      const old=readFileSync(file)
      if(old.equals(bytes))continue
      assert(!path.endsWith('.png'),'Published image changed. Use a new design ID for '+path)
    }
    paths.push([file,bytes])
  }
  for(const [file,bytes] of paths)writeFileSync(file,bytes)
  return {templates:entries.length,images,changed:paths.length}
}
if(process.argv[1]&&resolve(process.argv[1])===here){
  if(process.argv.length===3)console.log(stageLibrary(process.argv[2]))
  else{
    assert.equal(process.argv.length,2,'Usage: node scripts/nft-library.mjs [site]')
    const {entries,images}=inventory()
    console.log('Verified',entries.length,'NFT templates and',images,'PNG files')
  }
}
