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
  for(const image of ['https://example.com/nft.png',website+'../file.png',website+'cover.png?a',website+relative+'Farms/images/1.png']) {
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
  await symlink(join(site,'unsafe'),join(site,'ver-005'))
  await assert.rejects(plan,/Unsafe directory/)
  assert.throws(()=>decodeRecord('Farm','3000',uri('Farm','3001',website+'cover.png')),/Wrong ID/)
  assert.throws(()=>decodeRecord('Houses','0',uri('Houses',large,website+'cover.png')),/Wrong ID/)
  assert.throws(()=>decodeRecord('Houses','0',prefix+'YWJj#'),/encoding/)
  assert.throws(()=>decodeRecord('Other','1',''),/collection/)
})

test('resumable 721 discovery, stable repeated runs and coverage of every type including new Items',async t=>{
  const {site,chain,plan}=await setup(t)
  assert.equal(typeKeys('7007').length,333)
  assert.equal(new Set(typeKeys('7007')).size,333)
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
