import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readFile,symlink,writeFile,rm,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {characterFiles} from './backup-art.mjs'
import {decodeRecord,planBackup,root,typeKeys,writeBackup} from './backup-nfts.mjs'

const enc=data=>Buffer.from(data).toString('base64')
const art=color=>'data:image/svg+xml;base64,'+enc('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#112233"/><path fill="#'+color+'" d="M0 0H500V200H0Z"/></svg>')
const png=characterFiles(art('aabbcc')).png
const address=n=>'0x'+n.toString(16).padStart(40,'0')
const genesis=address(10)
const relative=root+'/'+genesis+'/'
const names=['GenesisCharacters','Houses','Farms','Wildlife','Livestock','Farm','Items','Apparel','Furniture']
const collections=Object.fromEntries(names.map((name,i)=>[name,address(i+1)]))
const large=String((1n<<200n)+11n)
const event=(name,id)=>({name,id})
const prefix='data:application/json;base64,'
const uri=(name,id,image)=>{
  const single=names.indexOf(name)<5
  return prefix+enc(JSON.stringify({name:name+' #'+id,...single?{token_id:id}:{},image,
    attributes:[{trait_type:single?'Token ID':'Design ID',value:id}]},null,2))
}
const website='https://kkaqua.github.io/Blockshire/'

async function setup(t) {
  const site=await mkdtemp(join(tmpdir(),'nft-backups-'))
  t.after(()=>rm(site,{recursive:true,force:true}))
  const file=path=>join(site,relative,path)
  const chain={genesis,collections,block:{number:'2345',hash:'0x'+'a'.repeat(64)},nextItem:'7008',
    catalog:address(20), definitions:Array.from({length:13},()=>[]),
    get sizes(){return this.definitions.map(rows=>rows.length)},
    async designAt(kind,index){return this.definitions[kind-1][index]},
    events:names.slice(0,5).map(name=>event(name,large)).concat(event('GenesisCharacters','0')),
    async transfers(lo,hi){return BigInt(lo)<=2000n && BigInt(hi)>=2000n?this.events:[]},
    color:'bbbbbb',
    async read(name,id){
      if(name==='GenesisCharacters')return uri(name,id,art(id==='0'?'0000aa':this.color))
      return uri(name,id,website+(name==='Wildlife'?'pet.png':'cover.png'))
    },
    async verify(){return true}}
  await writeFile(join(site,'cover.png'),png)
  const plan=()=>planBackup(chain,site,'1000')
  return {chain,site,file,plan}
}

test('archive original JSON and two character files, overwrite just changed assets, keep stable paths',async t=>{
  const {chain,site,file,plan}=await setup(t)
  const first=await plan()
  assert.equal((await readdir(site)).join(','),'cover.png')
  await writeBackup(site,first)
  const folder='GenesisCharacters/'
  const json=folder+'metadata/'+large+'.json'
  const svg=folder+'images/'+large+'.svg'
  const image=folder+'images/'+large+'.png'
  const payload=await chain.read('GenesisCharacters',large)
  const original=await readFile(file(json))
  assert.equal(prefix+original.toString('base64'),payload)
  assert.deepEqual(await readFile(file(svg)),characterFiles(art('bbbbbb')).svg)
  const before=await readFile(file(image))
  assert.equal(first.index.records['GenesisCharacters/'+large].sha256.png,
    createHash('sha256').update(before).digest('hex'))
  assert.deepEqual(await readFile(file('Farms/images/'+large+'.png')),png)
  assert.equal(first.index.records['Wildlife/'+large].status,'waiting')
  assert.equal(JSON.parse(await readFile(file('Wildlife/metadata/'+large+'.json'))).token_id,large)
  await writeFile(join(site,'pet.png'),png)
  chain.color='eeeeee'
  chain.block={number:'2346',hash:'0x'+'b'.repeat(64)}
  const second=await plan()
  for(const path of [json,svg,image])assert(second.changes.has(relative+path))
  assert(!second.changes.has(relative+'GenesisCharacters/images/0.png'))
  await writeBackup(site,second)
  assert.notDeepEqual(await readFile(file(image)),before)
  assert.equal(JSON.parse(await readFile(file(json))).image,art('eeeeee'))
  assert.deepEqual(await readFile(file('Wildlife/images/'+large+'.png')),png)
  assert.equal(second.index.records['Wildlife/'+large].status,'complete')
})

test('a shared design has a single public PNG and independent recovery copies for each deployment',async t=>{
  const {site,chain,plan,file}=await setup(t)
  chain.definitions[4].push({kind:5,id:'65',base:1,name:'New Bed',pixels:'0x'})
  const shared='nft/Furniture/images/1065.png'
  const read=chain.read.bind(chain)
  await mkdir(join(site,'nft/Furniture/images'),{recursive:true})
  await writeFile(join(site,shared),png)
  chain.read=async (name,id)=>name==='Furniture'&&id==='1065'?uri(name,id,website+shared):read(name,id)
  const first=await plan()
  await writeBackup(site,first)
  assert.equal(root,'nft/backups/84532')
  const copy='Furniture/images/1065.png'
  const metadata='Furniture/metadata/1065.json'
  assert.equal(JSON.parse(await readFile(file(metadata))).image,website+shared)
  assert.deepEqual(await readFile(file(copy)),png)
  chain.genesis=address(99)
  const second=await plan()
  assert([...second.changes.keys()].every(path=>path.startsWith(root+'/'+chain.genesis+'/')))
  await writeBackup(site,second)
  assert.deepEqual(await readFile(join(site,root,chain.genesis,copy)),png)
  await assert.rejects(writeBackup(site,{...second,index:first.index}),/Outside backup directory/)
  assert.deepEqual(await readFile(file(copy)),png)
  assert.deepEqual(await readFile(join(site,shared)),png)
})

test('preserve a matched pair if its image disappears, keep the last copy for a burn, repair corrupt files',async t=>{
  const {site,chain,plan,file}=await setup(t)
  await writeBackup(site,await plan())
  const path='Houses/metadata/'+large+'.json'
  const first=await readFile(file(path))
  const read=chain.read.bind(chain)
  chain.read=async (n,id)=>n==='Houses'?uri(n,id,website+'absent.png'):n==='Livestock'?null:read(n,id)
  await writeFile(file('Farms/images/'+large+'.png'),'invalid')
  const second=await plan()
  assert.equal(second.index.records['Livestock/'+large].status,'burned')
  assert.equal(second.index.records['Houses/'+large].status,'waiting')
  await writeBackup(site,second)
  assert.deepEqual(await readFile(file(path)),first)
  assert.deepEqual(await readFile(file('Livestock/images/'+large+'.png')),png)
  assert.deepEqual(await readFile(file('Farms/images/'+large+'.png')),png)
})

test('no write for a stale final block, unsafe path, link, wrong collection identity or malformed response',async t=>{
  const {site,chain,plan}=await setup(t)
  const read=chain.read.bind(chain)
  for(const image of ['https://example.com/nft.png',website+'../file.png',website+'cover.png?a',website+relative+'Farms/images/1.png',website+'ver-005/'+relative+'Farms/images/1.png']) {
    chain.read=async (n,id)=>n==='Farms'?uri(n,id,image):read(n,id)
    await assert.rejects(plan,/image/i)
  }
  chain.read=read
  chain.verify=async()=>{throw Error('Finalized block changed')}
  await assert.rejects(plan,/Finalized block changed/)
  assert.equal((await readdir(site)).join(','),'cover.png')
  chain.verify=async()=>true
  await symlink(join(site,'cover.png'),join(site,'pet.png'))
  await assert.rejects(plan,/Unsafe file/)
  await mkdir(join(site,'unsafe'))
  await symlink(join(site,'unsafe'),join(site,'nft'))
  await assert.rejects(plan,/Unsafe directory/)
  assert.throws(()=>decodeRecord('Farm','3000',uri('Farm','3001',website+'cover.png')),/Wrong ID/)
  assert.throws(()=>decodeRecord('Houses','0',uri('Houses',large,website+'cover.png')),/Wrong ID/)
  assert.throws(()=>decodeRecord('Houses','0',prefix+'YWJj#'),/encoding/)
  assert.throws(()=>decodeRecord('Other','1',''),/collection/)
})

test('resumable 721 discovery, stable repeated runs and coverage of every type including new Items',async t=>{
  const {site,chain,plan}=await setup(t)
  assert.equal(typeKeys('7007').length,142)
  assert.equal(new Set(typeKeys('7007')).size,142)
  chain.block={number:'78900',hash:'0x'+'c'.repeat(64)}
  chain.events=Array.from({length:98},(_,i)=>event('Farms',String(i)))
  const ranges=[]
  const transfers=chain.transfers.bind(chain)
  chain.transfers=async (lo,hi)=>{ranges.push([lo,hi]);return transfers(lo,hi)}
  const first=await plan()
  assert.equal(ranges.length,32)
  assert.equal(first.through,'58599')
  await writeBackup(site,first)
  for(let i=0;i<8;i++){
    const step=await plan()
    await writeBackup(site,step)
  }
  assert.equal(ranges[32][0],'58600')
  const final=await plan()
  assert.equal(final.changes.size,0)
  for(const k of [...typeKeys('7008'),...chain.events.map(e=>'Farms/'+e.id)])assert.equal(final.index.records[k]?.status,'complete',k)
  chain.block={number:'70000',hash:'0x'+'d'.repeat(64)}
  await assert.rejects(plan,/stale/)
})


test('catalog backup discovers sparse types, composite IDs, rig recipes and later property art',async t=>{
  const {site,chain,plan,file}=await setup(t)
  const add=(kind,id,base=1,pixels='0x00004c22bbcc')=>{
    chain.definitions[kind-1].push({kind,id:String(id),base,name:'New Design',pixels})
  }
  add(1,1,1,'0x')
  add(1,100)
  add(2,255)
  add(3,14)
  add(4,10)
  add(5,149)
  add(6,0xffffffffffffffffn,13,'0x')
  add(7,19)
  add(8,23)
  add(9,0xfffffffffffffffen)
  add(10,8250,3000)
  add(11,7007,7000)
  add(11,7032,7000)
  add(12,8289,5000)
  add(13,13,0)
  const dir=join(site,'nft/Houses/images')
  await mkdir(dir,{recursive:true})
  await writeFile(join(dir,'19.png'),png)
  const first=await plan()
  await writeBackup(site,first)
  assert(first.warnings.includes('catalog/8/23'))
  assert.deepEqual(await readFile(file('catalog/7/19.png')),png)
  assert.equal(JSON.parse(await readFile(file('catalog/9/18446744073709551614.json'))).pixels,'0x00004c22bbcc')
  assert.equal(JSON.parse(await readFile(file('catalog/13/13.json'))).base,0)
  for(const key of ['Apparel/100','Apparel/355','Furniture/1149','Farm/8250','Farm/8289','Items/7007'])
    assert.equal(first.index.records[key]?.status,'complete',key)
  assert(!first.index.records['Items/7032'])
  assert(first.warnings.includes('catalog/11/7032'))
  assert(!first.index.records['Apparel/14'] && !first.index.records['Furniture/1065'])
  add(1,12)
  const next=await plan()
  assert.equal(next.index.records['Apparel/12'].status,'complete')
  assert(next.changes.has(relative+'catalog/1/12.json'))
  chain.catalog=address(21)
  await assert.rejects(plan,/Mismatched design catalog/)
})

test('catalog discovery pages by position and aborts on duplicate or malformed definitions',async t=>{
  const {site,chain,plan}=await setup(t)
  const row=chain.definitions[4]
  for(let n=0;n<60;n++)row.push({kind:5,id:String(240-n),base:2,name:'Cup',pixels:'0x'})
  const first=await plan()
  assert.equal(first.index.catalog.ids[4].length,48)
  await writeBackup(site,first)
  const next=await plan()
  assert.equal(next.index.catalog.ids[4].length,60)
  assert.equal(next.index.records['Furniture/1181'].status,'complete')
  row[59].id='240'
  await assert.rejects(plan,/Duplicate/)
  row[59].pixels='0x00'
  await assert.rejects(plan,/Invalid design/)
})
