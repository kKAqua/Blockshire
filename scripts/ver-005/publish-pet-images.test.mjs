import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {renderPet} from '../../contracts/ver-005/admin/service/pet-portrait.mjs'
import {batch,petFolder,planImages,stageImages} from './publish-pet-images.mjs'

const addr = n => '0x'+String(n).repeat(40)
const [game,home,token,habitat] = [1,2,3,4].map(addr)
const [attributes,houses,furniture,catalog] = [5,6,7,8].map(addr)
const env = {BS005_GENESIS:game,BS005_WILDLIFE:token,BS005_HABITAT:habitat}
const header = {number:'0x100',hash:'0x'+'f'.repeat(64)}
const folder = 'nft/Wildlife/tokens/84532/'+token+'/images'
const pages = 'https://kkaqua.github.io/Blockshire/'
const root = pages + folder + '/'

async function site(t) {
  const path = await mkdtemp(join(tmpdir(),'bs-pet-images-'))
  t.after(()=>rm(path,{force:true,recursive:true}))
  return path
}

function fixture(options = {}) {
  const token = options.wildlife ?? env.BS005_WILDLIFE
  const bindings = new Map([
    [game,{homestead:home,attributes,metadataDirectory:false}],
    [home,{admission:game,wildlife:token,houses}],
    [token,{reader:game,habitat,issued:options.issued ?? 6n}],
    [habitat,{registry:attributes,wildlife:options.link || token}],
    [attributes,{game}],
    [houses,{reader:game,furniture}],
    [furniture,{game,houses,catalog}],
    [catalog,{game:options.catalogOwner || game}]
  ])
  return {
    async rpc(method,params) {
      if (method === 'eth_chainId') return options.chain || '0x14a34'
      if (method === 'eth_getCode') {
        assert.ok(bindings.has(params[0]))
        assert.equal(params[1],header.number)
        return options.code || '0x6080'
      }
      assert.equal(method,'eth_getBlockByNumber')
      assert.deepEqual(params,[params[0] === 'finalized' ? 'finalized' : header.number,false])
      if (options.reorg && params[0] === header.number) return {...header,hash:'0x'+'a'.repeat(64)}
      return header
    },
    async call(block,to,fn,...args) {
      assert.equal(block,header.number)
      if (Object.hasOwn(bindings.get(to),fn)) return bindings.get(to)[fn]
      const id = args.at(-1)
      assert.equal(typeof id,'bigint')
      if (fn === 'petDesignOf') {
        assert.equal(to,attributes)
        assert.equal(id,4n)
        return options.design ?? 30n
      }
      if (fn === 'item') {
        assert.equal(to,catalog)
        assert.equal(args[0],9n)
        assert.equal(id,(2n<<32n)|30n)
        return options.item ?? [0n,'','0x']
      }
      assert.equal(to,fn === 'individual' ? habitat : fn === 'imageURI' ? game : token)
      if (fn === 'ownerOf') {
        if (options.fail) throw Error('RPC error')
        return id === 3n ? null : addr(6)
      }
      if (fn === 'pets') return [addr(7),id === 4n ? 2n : 1n,options.species ?? 5n,0n,0n]
      if (fn === 'individual') return [id,id === 2n ? (0xe11f41n<<11n) | 256n : 0n,99n,true]
      if (fn === 'imageURI') return id === 5n ? 'ipfs://custom' : ''
      assert.equal(fn,'tokenURI')
      const doc = {token_id:options.wrongId || String(id),
        image:options.image || (id === 5n ? 'ipfs://custom' : root + id + '.png')}
      return 'data:application/json;base64,' + Buffer.from(JSON.stringify(doc)).toString('base64')
    }
  }
}

test('finalized ERC-721 pets render native and Shimmer coats, reuse later species, skip burns and overrides', async t => {
  const path = await site(t)
  const {changes} = await planImages(fixture(),env,path)
  assert.deepEqual(await readdir(path),[]) // dry run has no side effects
  assert.deepEqual([...changes.keys()],[1n,2n,4n,6n])
  assert.deepEqual(changes.get(1n),await renderPet(5,0,false))
  assert.deepEqual(changes.get(2n),await renderPet(5,0xe11f41,true))
  assert.deepEqual(changes.get(4n),changes.get(1n))
  assert.deepEqual(changes.get(6n),changes.get(1n))
  await stageImages(path,{wildlife:token,changes})
  const dir = join(path,folder)
  assert.deepEqual((await readdir(dir)).sort(),['1.png','2.png','4.png','6.png'])
  assert.equal((await planImages(fixture(),env,path)).changes.size,0)
  await writeFile(join(dir,'2.png'),'invalid')
  await writeFile(join(dir,'keep.json'),'untouched')
  const next = await planImages(fixture(),env,path)
  assert.deepEqual([...next.changes.keys()],[2n])
  await stageImages(path,next)
  assert.deepEqual(await readFile(join(dir,'2.png')),changes.get(2n))
  assert.equal(await readFile(join(dir,'keep.json'),'utf8'),'untouched')
})

test('same pet ID on two verified collections uses distinct folders, separate from design art',async t=>{
  const path = await site(t)
  const other = addr('a')
  const otherEnv = {...env,BS005_WILDLIFE:addr('A')}
  const dir = 'nft/Wildlife/tokens/84532/'+other+'/images'
  const options = {wildlife:other,issued:1n}
  assert.equal(petFolder(otherEnv.BS005_WILDLIFE),dir)
  await mkdir(join(path,'nft/Wildlife/images'),{recursive:true})
  const design = join(path,'nft/Wildlife/images/1.png')
  await writeFile(design,'unchanged')
  const first = await planImages(fixture({issued:1n}),env,path)
  await stageImages(path,first)
  await assert.rejects(planImages(fixture(options),otherEnv,path),/Unexpected image path/)
  const second = await planImages(fixture({...options,species:6n,image:pages+dir+'/1.png'}),otherEnv,path)
  assert.equal(second.wildlife,other)
  await stageImages(path,second)
  assert.notDeepEqual(first.changes.get(1n),second.changes.get(1n))
  assert.deepEqual(await readFile(join(path,folder,'1.png')),first.changes.get(1n))
  assert.deepEqual(await readFile(join(path,dir,'1.png')),second.changes.get(1n))
  assert.equal(await readFile(design,'utf8'),'unchanged')
  await assert.rejects(stageImages(path,{...first,wildlife:'../x'}),/invalid contract/)
})

test('later pet design uses its own artwork, preserves native coats, and never uses the token as design',async t=>{
  const path = await site(t)
  const pixels = '0x00014911bb77'
  const {changes} = await planImages(fixture({item:[5n,'Jade',pixels]}),env,path)
  const native = changes.get(1n), custom = changes.get(4n)
  assert.deepEqual(custom,await renderPet(5,0,false,pixels))
  assert.notDeepEqual(custom,native)
  assert.deepEqual(native,await renderPet(5,0,false))
  for (const options of [{catalogOwner:home},{design:0n},{design:0x100000000n},
      {item:[5n,'Invalid','0x00']},{item:[6n,'Wrong species',pixels]}])
    await assert.rejects(planImages(fixture(options),env,path))
  assert.deepEqual(await readdir(path),[])
})

test('unmapped species retain administrator PNGs and are never replaced with another species',async t => {
  const path = await site(t)
  const dir = join(path,folder)
  await mkdir(dir,{recursive:true})
  const manual = await renderPet(1,0,false)
  await writeFile(join(dir,'1.png'),manual)
  const {changes} = await planImages(fixture({issued:2n,species:16n}),env,path)
  assert.equal(changes.size,0)
  assert.deepEqual(await readdir(dir),['1.png'])
  assert.deepEqual(await readFile(join(dir,'1.png')),manual)
})

test('full-width decimal IDs are independent of the design and are never converted to Number',async t => {
  const id = (1n << 200n) + 12n
  const path = await site(t)
  const {changes} = await planImages(fixture({issued:id}),{...env,BS005_PET_START:String(id)},path)
  assert.deepEqual([...changes.keys()],[id])
  await stageImages(path,{wildlife:token,changes})
  assert.deepEqual(await readdir(join(path,folder)),[String(id)+'.png'])
  assert.ok(batch(id,new Set(),0x456n).length <= 64)
  assert.deepEqual(batch(0n,new Set(),0n),[])
  for (const value of ['../x','0','1e4','01','10']) assert.throws(()=>batch(9n,new Set(),0n,value))
})

test('connection, binding, metadata and finality errors fail before staging',async t => {
  const path = await site(t)
  for (const options of [{chain:'0x1'},{code:'0x'},{link:addr(9)},{reorg:true},{wrongId:'7'},
    {image:'https://untrusted.invalid/1.png'},{fail:true}]) {
    await assert.rejects(planImages(fixture(options),env,path))
  }
  await assert.rejects(planImages(fixture(),{},path))
  assert.deepEqual(await readdir(path),[])
})

test('the output path rejects directory links, file links and user-controlled names',async t => {
  const path = await site(t), elsewhere = await site(t)
  const {changes} = await planImages(fixture({issued:1n}),env,path)
  await symlink(elsewhere,join(path,'nft'),'dir')
  await assert.rejects(stageImages(path,{wildlife:token,changes}),/linked/)
  await rm(join(path,'nft'))
  const dir = join(path,folder)
  await mkdir(dir,{recursive:true})
  await symlink(join(elsewhere,'trap'),join(dir,'1.png'))
  await assert.rejects(stageImages(path,{wildlife:token,changes}),/linked/)
  await assert.rejects(stageImages(path,{wildlife:token,changes:new Map([['../x',changes.get(1n)]])}),/Invalid PNG/)
  assert.deepEqual(await readdir(elsewhere),[])
})
