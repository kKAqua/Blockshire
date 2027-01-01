import {villageDefaults} from '../../../tools/toolbox/economy.mjs'
import {defaultVitality} from '../../../tools/ver-005/toolbox/vitality-rules.mjs'
import {mealBreakdown,paymentArgs,villageAbi} from './fiscal.mjs'
import {deceasedAnimal} from './world.mjs'
import { mechanics, presetRows, provenance, isSuggested } from './presets.mjs'
import { bonusFields, specialFields, allFields, effectIds } from '../scripts/talents.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { Interface, JsonRpcProvider, ZeroAddress } from 'ethers'
import { json, catalog, deployRound } from '../scripts/rounds.mjs'
import {
  metadata, animalTermsArgs, custody,
  requireReleaseCatalog, farmRule, validateFarmRule, farmStats, farmChange, itemChange, petChange,
  pathOf,
  validatePlan,
  cropCare,
  validateTerms,
  validateNpc,
  pauseModules,
  applyDemo, burnPlan, isProduce,
  draftPreview, vaultLabel, vaults,
  design,
  initial,
  emptyTerms,
  emptyRules,
  current,
  seed,
  zeros,
  units,
} from './model.mjs'
import { worldChange } from './world.mjs'
import { openRound, readAnimalTerms, readFarmRules, readItemRules, readPetRules, indexEvents, wishingAbi } from './chain.mjs'
import { initialSpawnRule, spawnChange, spawnWarnings } from './spawn.mjs'
const sample = () => ({
  plan: json('config/genesis.example.json'),
  rows: json('admin/catalog.json').map(([collection, id, category, name, zh]) => ({
    collection,
    id,
    name,
    category,
    zh,
  })),
})
test('catalog, token units and zero override', () => {
  const s = initial(sample()),
    r = s.rows[0]
  assert.equal(s.rows.length, 95)
  assert.equal(r.c, 0)
  s.race[0] = { fertilize: 2000 }
  r.over.fertilize = 0
  assert.equal(current(s, r).fertilize, 0)
  delete r.over.fertilize
  assert.equal(current(s, r).fertilize, 2000)
  assert.equal(units(seed('100.000000000000000001')), '100.000000000000000001')
  assert.throws(() => seed('1e3'))
})
test('NPC services, retired IDs, exact daily caps, pauses and all inventory types in the sandbox', async () => {
  const s = draftPreview(sample())
  const board = (method, ...args) => applyDemo(s, { target: 'NpcBoard', method, args })
  assert.deepEqual(s.npcs.map((x) => [x.id, x.categories, x.actions]), [
    [1, 192, 3], [2, 0xff00, 7], [3, 1 << 5, 3],
  ])
  validateNpc('店'.repeat(32), 'a'.repeat(512), 65535, 7)
  assert.throws(() => validateNpc('店'.repeat(33), '', 1, 1))
  assert.throws(() => validateNpc('x', 'a'.repeat(513), 1, 1))
  assert.throws(() => validateNpc('x', '', 65536, 1))
  assert.throws(() => validateNpc('x', '', 1, 8))
  board('addNpc', '独立任务', '', 0, 0)
  board('editNpc', 4, '商人', 'art', 4096, 1, false)
  assert.deepEqual(s.npcs.at(-1), {
    id: 4, name: '商人', art: 'art', categories: 4096, actions: 1, enabled: false,
  })
  board('removeNpc', 4)
  assert.throws(() => board('editNpc', 4, '商人', '', 0, 0, true))
  board('addNpc', '新店', '', 1, 3)
  assert.equal(s.npcs.at(-1).id, 5)
  const global = seed(2345, 256)
  s.questBudget.globalSpent = seed(8)
  board('setBudgets', global, '0')
  assert.equal(s.questBudget.globalLimit, global)
  assert.equal(s.questBudget.globalSpent, seed(8))
  assert.equal(s.questBudget.walletLimit, '0')
  const mint = (r) => applyDemo(s, { key: r.key, method: 'mintStock', args: [r.c, r.g, r.id] })
  for (const [id] of pauseModules) {
    applyDemo(s, { method: 'setPaused', args: [id, true] })
    assert.equal(s.paused[id], true)
    if (id === 2) assert.throws(() => mint(s.rows.at(-1)), /暂停/)
    applyDemo(s, { method: 'setPaused', args: [id, false] })
  }
  for (const r of s.rows.filter((r) => r.c >= 4)) {
    const before = BigInt(r.inventory[r.id] ?? 0)
    mint(r)
    assert.equal(r.inventory[r.id], String(before+1n))
    if (r.c < 11) continue
    r.price.sale = seed(4)
    const facts = JSON.stringify(mechanics(s, r).facts)
    assert.match(facts, /4 SEED/)
    assert.match(facts, /销毁/)
    assert.doesNotMatch(facts, /免费维护/)
    const { doc } = await metadata(s, r, { attributes: [] })
    assert.equal(doc.attributes.find((a) => a.trait_type === 'Durability').value, r.c === 14 ? 1 : 100)
  }
})
test('living animal terms are independent of voucher pricing, retain UTC usage and reject stale versions',async()=>{
  const s=draftPreview(sample())
  assert.equal(s.animalTerms.length,11)
  assert.equal(s.budgets[6],seed(120))
  const rates=[5000,3500,2000,500]
  const vouchers=s.rows.filter(r=>r.c===6)
  const initial=structuredClone(vouchers.map(r=>r.price))
  assert.ok(initial.every(p=>!p.enabled))
  for(let i=0;i<11;i++){
    const terms=s.animalTerms[i]
    assert.deepEqual(terms,{rates,units:1,budget:120,version:'0',used:'0',spent:'0'})
    const args=animalTermsArgs(i,[10000,8000,2500,0],i===0?0:65535,i===1?0:4294967295,'0')
    const op={target:'OfficialStore',method:'setAnimalTerms',args}
    applyDemo(s,op)
    assert.throws(()=>applyDemo(s,op),/已被更新/)
    assert.deepEqual(terms.rates,args[1])
    assert.equal(terms.units,args[2])
    assert.equal(terms.budget,args[3])
    assert.equal(terms.version,'1')
  }
  assert.deepEqual(vouchers.map(r=>r.price),initial)
  for(const bad of [[10001,3500,2000,500],[5000,5000,2000,500],[5000,400,2000,500],
    [5000,3000,1000,-1],[5000,1000,0,0],[1,2],[5000.5,3500,2000,500]])
    assert.throws(()=>animalTermsArgs(0,bad,12,600,0))
  for(const [i,u,b] of [[-1,1,1],[11,1,1],[0,65536,1],[0,1,4294967296],[0,1,'1.0'],[0,'1e3',1]])
    assert.throws(()=>animalTermsArgs(i,rates,u,b,0))
  const at={blockTag:120},calls=[]
  const store={
    pricing:(c,g,id,block)=>{assert.deepEqual([c,g,id],[6,1,5000]);assert.equal(block,at);return [{},BigInt(seed(2100)),0n,0n,BigInt(seed(87))]},
    animalTerms:(i,block)=>{assert.equal(block,at);calls.push(i);return [rates.map(BigInt),BigInt(i),257n,50n,2n,87n]},
  }
  await readAnimalTerms(s,store,at)
  assert.equal(new Set(calls).size,11)
  assert.equal(s.budgets[6],seed(2100))
  assert.equal(s.animalCategorySpent,seed(87))
  assert.deepEqual(s.animalTerms[10],{rates,units:10,budget:257,version:'50',used:'2',spent:'87'})
  applyDemo(s,{target:'OfficialStore',method:'setAnimalTerms',args:[10,rates,0,0,50]})
  assert.deepEqual(s.animalTerms[10],{rates,units:0,budget:0,version:'51',used:'2',spent:'87'})
  const category={target:'OfficialStore',method:'setBudgetChecked',args:[6,seed(1200),seed(2100)]}
  applyDemo(s,category)
  assert.equal(s.budgets[6],seed(1200))
  assert.throws(()=>applyDemo(s,category),/已被更新/)
  assert.deepEqual(vouchers.map(r=>r.price),initial)
  await assert.rejects(readAnimalTerms(s,{...store,animalTerms:()=>{throw Error('RPC unavailable')}},at),/RPC unavailable/)
  await readAnimalTerms(s,{},at)
  assert.equal(s.animalTerms,null)
})

test('produce retirement uses unlisted units first and preserves cumulative issuance and SEED', () => {
  const s = draftPreview(sample()), totals = { ...s.totals }
  const burn = (r, args) => applyDemo(s, { target: 'OfficialStore', method: 'burnProduce', key: r.key, args })
  const wheat = s.rows.find(r => r.key === '5-1-4000')
  const egg = s.rows.find(r => r.key === '7-1-6000')
  assert.equal(s.rows.filter(isProduce).length, 27)
  for (const r of s.rows.filter(r => !isProduce(r)))
    assert.throws(() => burn(r, [r.id, 1, 1, 1]), /仅可销毁/)
  for (const n of ['', '0', '0.5', '1e2', '-1', '6', 2n ** 256n])
    assert.throws(() => burnPlan(wheat, wheat.id, n))
  assert.throws(() => burnPlan(wheat, egg.id, 1), /仅可销毁/)
  const before = { ...wheat.inventory }
  for (const args of [[4000,1,4,3], [4000,1,5,2], [4000,1]])
    assert.throws(() => burn(wheat, args), /重新预览/)
  assert.deepEqual(wheat.inventory, before)
  const supply = BigInt(wheat.supply), issued = wheat.issued
  const first = burnPlan(wheat, '4000', '2')
  assert.deepEqual(first, { args: ['4000','2','5','3'], held: '3', listed: '3' })
  burn(wheat, first.args)
  assert.throws(() => burn(wheat, first.args), /重新预览/)
  assert.equal(wheat.listed[4000], '3')
  burn(wheat, burnPlan(wheat, 4000, 1).args)
  assert.deepEqual([wheat.inventory[4000], wheat.listed[4000]], ['2', '2'])
  assert.equal(wheat.supply, String(supply - 3n))
  assert.equal(wheat.issued, issued)
  burn(egg, burnPlan(egg, 6000, 3).args)
  assert.deepEqual([egg.inventory[6000], egg.listed[6000]], ['0', '0'])
  assert.equal(s.history[0].key, egg.key)
  assert.deepEqual(s.totals, totals)
})

test('the shared recipe vault handles both NFT and SEED payments without duplicate UI balances', () => {
  const s = draftPreview(sample())
  const wheat = s.rows.find(r => r.key === '5-1-4000')
  assert.deepEqual(s.vaultRoles, ['CharacterVault'])
  assert.equal(vaultLabel(s,s.vaultRoles[0]), '共享配方金库')
  s.vaultBalances.CharacterVault = seed(100)
  const pay = (target, token, id, qty) => applyDemo(s, {
    method:'forward', target, token, key:wheat.key, args:[ZeroAddress, id, qty],
  })
  assert.throws(()=>pay('FarmVault', 'Farm', 4000, 1), /配方金库/)
  pay('CharacterVault', 'Farm', 4000, 1)
  pay('CharacterVault', 'Seed', 0, seed(20))
  assert.deepEqual(wheat.vaults, { CharacterVault: { 4000: '1' } })
  assert.equal(wheat.inventory[4000], '6')
  assert.deepEqual(s.vaultBalances, { CharacterVault: seed(80) })
  assert.equal(s.totals.reserve, seed(2000))
  assert.equal(s.totals.receipts, seed(20))
  assert.equal(s.totals.availableReserve, seed(1964))
  assert.equal(s.totals.seed, seed(77000))
})
test('shared custody is attributed once and historical vaults keep their own balances', () => {
  const address = n => '0x' + n.toString(16).padStart(40, '0')
  const contracts = { Farm:{ interface:new Interface([
    'event TransferSingle(address indexed operator,address indexed from,address indexed to,uint256 id,uint256 value)',
  ]) } }
  for (const shared of [true, false]) {
    const s = initial(sample())
    const addresses = { Farm:address(1) }
    for (const [i,v] of [...vaults].reverse().entries()) addresses[v] = address(shared ? 2 : 2+i)
    const move = (to, n) => ({ address:addresses.Farm, ...contracts.Farm.interface.encodeEventLog(
      'TransferSingle',[address(20), ZeroAddress, to, 4000, n]) })
    indexEvents(s,[move(addresses.ItemVault, 3), move(addresses.FarmVault, 2)],contracts,addresses)
    const wheat = s.rows.find(r => r.key === '5-1-4000')
    assert.equal(wheat.supply,'5')
    assert.deepEqual(s.vaultRoles, shared ? ['CharacterVault'] : vaults)
    assert.deepEqual(wheat.vaults, shared ? { CharacterVault: {4000:'5'} } :
      { ItemVault:{4000:'3'}, FarmVault:{4000:'2'} })
    if (!shared) assert.equal(vaultLabel(s,'FarmVault'), '农场配方金库')
  }
})
test('vitality statistics separate work and sleep from meals and account for tiled actions once',()=>{
  const s=initial(sample())
  const address='0x'+'4'.repeat(40), player='0x'+'6'.repeat(40)
  const abi=new Interface(villageAbi)
  const log=(name,...args)=>({address,...abi.encodeEventLog(name,[player,...args])})
  indexEvents(s,[
    log('Activity',1,9800,9900),log('Activity',1,9740,9864),log('Activity',5,8540,9144),
    log('Rested',0,true),log('Rested',0,false),log('Ate',4001,2),
    log('Brewed',3,9),log('Brewed',2,8),log('BeerDrunk',2000)
  ],{VillageEconomy:{interface:abi}},{VillageEconomy:address})
  assert.deepEqual(s.activityStats,{work:[0,2,0,0,0,1],sleeps:1,brewWheat:'17'})
  assert.equal(s.history.filter(x=>x.event==='Brewed'&&x.label.includes('小麦')).length,2)
  assert.equal(s.history.filter(x=>x.event==='BeerDrunk'&&x.label.includes('饮用')).length,1)
  assert.equal(s.history.filter(x=>x.event==='Ate').length,1)
  assert.equal(s.history.filter(x=>x.event==='Activity').length,0)
})
test('paid servings reconcile to the signed ledger at sale prices, excluding beer and direct food',()=>{
  const s=initial(sample())
  const address='0x'+'4'.repeat(40),player='0x'+'6'.repeat(40)
  const abi=new Interface(villageAbi)
  const log=(name,...args)=>({address,...abi.encodeEventLog(name,[player,...args])})
  indexEvents(s,[
    log('MealSold',0,442,401,3600),log('Ate',6001,3),log('Brewed',3,9),log('BeerDrunk',1800),
    log('MealSold',4,6881,6255,26000),log('MealSold',0,399,300,7200)
  ],{VillageEconomy:{interface:abi}},{VillageEconomy:address})
  const wei=n=>String(BigInt(n)*10n**16n)
  const totals={count:'3',sales:wei(7722),cost:wei(6956)}
  const rows=mealBreakdown(s.dishSales,totals)
  assert.equal(rows.length,5)
  assert.deepEqual(rows[0],{count:'2',sales:wei(841),cost:wei(701),profit:wei(140)})
  assert.deepEqual(rows[4],{count:'1',sales:wei(6881),cost:wei(6255),profit:wei(626)})
  assert.deepEqual(rows[1],{count:'0',sales:'0',cost:'0',profit:'0'})
  for(const k of Object.keys(totals))assert.equal(mealBreakdown(s.dishSales,{...totals,[k]:'0'}),null)
})
test('brewing, transfers, drinking and vault custody never put beer into an official pool',()=>{
  const s=initial(sample())
  const Farm='0x'+'1'.repeat(40),Treasury='0x'+'2'.repeat(40),player='0x'+'3'.repeat(40)
  const VillageEconomy='0x'+'4'.repeat(40),buyer='0x'+'5'.repeat(40)
  const farm=new Interface([
    'event TransferSingle(address indexed operator,address indexed from,address indexed to,uint256 id,uint256 value)',
    'event TransferBatch(address indexed operator,address indexed from,address indexed to,uint256[] ids,uint256[] values)',
  ])
  const move=(from,to,n)=>({address:Farm,...farm.encodeEventLog('TransferSingle',[player,from,to,6100,n])})
  const batch={address:Farm,...farm.encodeEventLog('TransferBatch',[player,player,Treasury,[6100],[2]])}
  indexEvents(s,[move(ZeroAddress,player,8),move(player,buyer,3),move(buyer,ZeroAddress,1),batch],
    {Farm:{interface:farm}},{Farm,Treasury,VillageEconomy})
  assert.equal(s.beerStock.issued,'8')
  assert.equal(s.beerStock.supply,'7')
  assert.equal(isProduce(s.beerStock),false)
  assert.equal(s.rows.some(r=>r.id==='6100'),false)
  const held=custody(s,'Treasury').find(x=>x.id==='6100')
  assert.deepEqual([held.token,held.held,held.available,held.method],['Farm','2','2','withdraw1155'])
})
test('dashboard records the last complete day of village and kitchen use separately from transfers',()=>{
  const s=initial(sample())
  const address='0x'+'3'.repeat(40)
  const abi=new Interface([
    'event Consumed(uint256 indexed id,uint256 units)',
    'event Closed(uint256 indexed day,uint256 receipts,uint256 burn,uint256 activity,uint256 mintLimit)',
    'event KitchenClosed(uint256 indexed day,uint256 meals,uint256 wheat,uint256 eggs,uint256 milk)',
    'event KitchenChanged(uint16 cap,uint16 wheat,uint16 eggs,uint16 milk)',
  ])
  const log=(name,...args)=>({address,...abi.encodeEventLog(name,args)})
  indexEvents(s,[
    log('Consumed',4000,87),log('KitchenClosed',19,2,4,2,2),log('Closed',20,0,0,0,0),
    log('Consumed',4000,7),log('Consumed',6000,9),log('KitchenClosed',20,3,6,3,3),log('Closed',21,0,0,0,0),
    log('KitchenChanged',6,4,2,1),
  ],{MonetaryPolicy:{interface:abi}},{MonetaryPolicy:address})
  assert.deepEqual(s.lastUse,{kitchen:{4000:'6',6000:'3',6001:'3'},village:{4000:'7',6000:'9'}})
  assert.ok(s.history.every(e=>e.label&&!e.cash))
})

test('merged ABI event topics preserve audit roles without duplicating the log', () => {
  const s = initial(sample())
  const market='0x'+'1'.repeat(40), seed='0x'+'2'.repeat(40)
  const policy = 'event SpeedChanged(uint64 indexed revision,uint8 previous,uint8 speed,uint256 tick)'
  const life = 'event MaxLifespanChanged(uint256 indexed tokenId,uint64 indexed revision,uint32 ticks)'
  const plan = 'event Finalized(bytes32 indexed digest)'
  const contracts = {
    RoundPolicy:{interface:new Interface([policy,life])},
    Marketplace:{interface:new Interface([policy,life,'event FeeChanged(uint64 indexed revision,uint256 bps)'])},
    GenesisPlan:{interface:new Interface([plan])},
    Seed:{interface:new Interface([plan])},
  }
  const addresses = { GenesisPlan:seed, RoundPolicy:market, Marketplace:market, Seed:seed }
  const log = (name,event,...args) => ({ address:addresses[name],
    ...contracts[name].interface.encodeEventLog(event,args) })
  indexEvents(s,[
    log('Seed','Finalized','0x'+'1'.repeat(64)),
    log('Marketplace','FeeChanged',1,200),
    log('Marketplace','SpeedChanged',2,10,1,900),
    log('Marketplace','MaxLifespanChanged',5000,1,6000000),
  ],contracts,addresses)
  assert.deepEqual(s.history.map(x=>x.contract), ['RoundPolicy','RoundPolicy','Marketplace','GenesisPlan'])
})
test('official stock events count a repurchase, resale and burn exactly once', () => {
  const s = initial(sample())
  const farm = '0x'+'1'.repeat(40), store = '0x'+'2'.repeat(40), player = '0x'+'3'.repeat(40)
  const contracts = {
    Farm: { interface: new Interface([
      'event TransferSingle(address indexed operator,address indexed from,address indexed to,uint256 id,uint256 value)',
    ]) },
    OfficialStore: { interface: new Interface([
      'event Listed(address indexed asset,uint256 indexed id,uint256 units)',
      'event AnimalRepurchased(address indexed player,uint256 indexed id,uint8 indexed breed,uint8 grade,uint256 amount,uint64 version)',
      'event AnimalTermsChanged(uint8 indexed breed,uint16[4] rates,uint16 units,uint32 budget,uint64 version)',
      'event Settled(address indexed player,address indexed asset,uint256 indexed id,bool repurchase,uint256 units,uint256 amount,uint64 version)',
      'event ProduceBurned(uint256 indexed id,uint256 units,uint256 remaining)',
    ]) },
  }
  const move = (from, to, n) => ({ address: farm,
    ...contracts.Farm.interface.encodeEventLog('TransferSingle',[store, from, to, 4000, n]) })
  const event = (name, ...args) => ({ address: store,
    ...contracts.OfficialStore.interface.encodeEventLog(name,args) })
  indexEvents(s, [
    event('AnimalTermsChanged',7,[6000,3500,1000,0],20,800,1),
    event('AnimalRepurchased',player,15,7,1,seed(13),1),
    move(ZeroAddress, store, 3), event('Listed', farm, 4000, 1),
    move(ZeroAddress, player, 5), move(player, store, 5),
    event('Listed', farm, 4000, 6), event('Settled', player, farm, 4000, true, 5, 500, 1),
    move(store, player, 2), event('Settled', player, farm, 4000, false, 2, 200, 1),
    move(store, ZeroAddress, 1), event('ProduceBurned', 4000, 1, 5),
  ], contracts, { Farm: farm, OfficialStore: store })
  const r = s.rows.find(r => r.key === '5-1-4000')
  assert.deepEqual([r.inventory[4000], r.listed[4000], r.supply, r.issued], ['5', '4', '7', '8'])
  const paid=s.history.find(e=>e.event==='AnimalRepurchased')
  assert.equal(paid.key,'6-1-5007')
  assert.match(paid.label,/#15.*#5007.*饥饿.*13 SEED/)
  assert.equal(JSON.parse(paid.detail).amount,seed(13))
  assert.equal(s.history.find(e=>e.event==='AnimalTermsChanged').key,paid.key)
  assert.equal(s.history[0].event, 'ProduceBurned')
  assert.match(s.history[0].label, /#4000 × 1 · 剩余 5 份/)
  assert.equal(JSON.parse(s.history[0].detail).id, '4000')
})

test(
  'dashboard reads and writes against a verified Anvil round with injected RPC',
  { timeout: 300000 },
  async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'bs-admin-'))
    const server = createServer()
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const port = server.address().port
    server.close()
    await once(server, 'close')
    const proc = spawn('anvil', [
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--silent',
      '--hardfork',
      'cancun',
    ])
    t.after(() => {
      proc.kill()
      rmSync(root, { recursive: true, force: true })
    })
    const url = 'http://127.0.0.1:' + port
    for (let i = 0; i < 80; i++) {
      try {
        await fetch(url)
        break
      } catch {
        await new Promise((done) => setTimeout(done, 50))
      }
    }
    const p = new JsonRpcProvider(url, 31337, { cacheTimeout: -1, pollingInterval: 35 })
    t.after(() => p.destroy())
    const admin = await p.getSigner(0),
      guest = await p.getSigner(1)
    const genesis = json('config/genesis.dashboard.json')
    const m = await deployRound(admin, 'local', 'ver-005-dev', { root, genesis, speed: 1 })
    const data = {
      ...sample(),
      abi: Object.fromEntries(Object.entries(catalog(true)).map(([name, a]) => [name, a.abi])),
    }
    let who = admin.address, changedCode = false, changedChain = false, sent = 0
    const wallet = {
      request: ({ method, params }) => {
        if (method === 'eth_accounts') return [who]
        if (method === 'eth_chainId' && changedChain) return '0x1'
        if (method === 'eth_getCode' && changedCode) return '0x6000'
        if (method === 'eth_sendTransaction') sent++
        return p.send(method, params || [])
      },
    }
    const extra = structuredClone(m)
    extra.addresses.Other = m.addresses.Seed
    await assert.rejects(openRound(wallet, data, extra, who), /地址/)
    const wrong = structuredClone(m)
    wrong.genesis.characters[0].growth++
    await assert.rejects(openRound(wallet, data, wrong, who), /configuration mismatch/)
    who = guest.address
    const user = await openRound(wallet, data, m, guest.address)
    await assert.rejects(
      user.prepare({ target: 'AttributeRegistry', method: 'setGeneration', args: [2, 2] }),
      /权限/,
    )
    await assert.rejects(user.prepare({ target: 'NpcBoard', method: 'removeNpc', args: [1] }), /权限/)
    await assert.rejects(user.prepare({ target: 'RoundPolicy', method: 'setPaused', args: [4, true] }), /权限/)
    await assert.rejects(user.prepare({target:'OfficialStore',method:'setAnimalTerms',args:[0,[5000,4000,2500,0],12,700,0]}),/权限/)
    await assert.rejects(user.prepare({target:'OfficialStore',method:'burnProduce',args:[4000,1,1,0]}),/权限/)
    await assert.rejects(user.prepare({target:'FarmBalance',method:'setCropRule',args:[]}),/权限/)
    await assert.rejects(user.prepare({target:'VillageEconomy',method:'setVitalityRules',args:[[...defaultVitality],'1'],block:user.state.block}),/权限/)
    await assert.rejects(user.prepare({target:'VillageEconomy',method:'setDemandRules',args:[100,100,'1'],block:user.state.block}),/权限/)
    await assert.rejects(user.prepare({target:'VillageEconomy',method:'setBeerRules',args:[2,15,22,600,'1'],block:user.state.block}),/权限/)
    await assert.rejects(user.prepare({target:'VillageEconomy',method:'setMeal',args:[],block:user.state.block}),/权限/)
    await assert.rejects(user.prepare({target:'MonetaryPolicy',method:'fundEvent',args:[],block:user.state.block}),/权限/)
    await assert.rejects(user.prepare({target:'FarmRoster',method:'setLimits',args:[4,1],block:user.state.block}),/权限/)
    await assert.rejects(user.prepare({target:'TalentLogic',method:'setMaterialCost',args:[]}),/权限/)
    await assert.rejects(user.prepare({target:'Habitat',method:'setPetRule',args:[]}),/权限/)
    await assert.rejects(user.prepare({target:'Habitat',method:'setSpawnRule',args:[]}),/权限/)
    await assert.rejects(user.prepare({target:'Habitat',method:'setScoutCooldown',args:[]}),/权限/)
    await assert.rejects(user.prepare({target:'Habitat',method:'setRepairPrice',args:[150,0]}),/权限/)
    for(const [target,method] of [['FarmBalance','setDisposalRule'],['Marketplace','setFee'],['RoundPolicy','setSpeed'],['NpcBoard','setQuestScale']])
      await assert.rejects(user.prepare({target,method,args:[]}),/权限/)
    user.close()
    who = admin.address
    const x = await openRound(wallet, data, m, who)
    t.after(() => x.close())
    assert.deepEqual(x.state.farmLimits,[3,1])
    assert.deepEqual(x.state.regrowth[6],[2,12500])
    assert.deepEqual(x.state.regrowth[0],[1,10000])
    assert.deepEqual(x.state.starterWeights,[['70','25','5'],['34','33','33']])
    assert.deepEqual(x.state.starterLeft,[13,13,13])
    assert.deepEqual(x.state.availableByDesign,{1:[24,12,3],2:[13,13,13]})
    assert.equal(x.state.batch,null)
    assert.deepEqual(x.state.fiscal.kitchen,[3,2,1,0])
    const v=x.state.fiscal.village
    assert.deepEqual(v.balances,[seed(1400),seed(400),seed(200)])
    assert.deepEqual(v.weights,[6000,3000,1000])
    assert.deepEqual(v.menu.map(m=>m.values),villageDefaults([]).menu.map(d=>d.flat()))
    assert.ok(v.menu.every(m=>m.quote&&BigInt(m.quote[1])>BigInt(m.quote[0])))
    assert.equal(v.cpi,null)
    assert.deepEqual(v.demandRules,{values:[100,100],revision:'1'})
    assert.deepEqual(v.beer.values,[3,12,12,1800])
    assert.equal(v.beer.brewed,'0')
    assert.equal(v.beer.drunk,'0')
    assert.deepEqual(v.vitality.values,defaultVitality)
    assert.deepEqual(v.vitality.consumed,['0','0','0','0'])
    const vitality=[...defaultVitality]
    vitality[2]=420
    vitality[21]=6050
    vitality[22]=7
    vitality[40]=125
    vitality[41]=15
    const changes=[
      ['setDemandRules',[0,0,v.demandRules.revision]],
      ['setBeerRules',[4,10,20,900,v.beer.revision]],
      ['setVitalityRules',[vitality,v.vitality.revision]],
      ['setMeal',[0,[2,0,0,0],[2000,0,0,0],18000,1100,v.menu[0].revision]],
      ['setWeights',[[7500,1500,1000],v.revision]],
      ['setSeasonRule',[4000,[10000,9000,11000,11000],25,x.state.fiscal.pools[4000].cycle.revision]],
    ]
    for(const [method,args] of changes){
      const op={target:'VillageEconomy',method,block:x.state.block,args}
      await x.send(op,await x.prepare(op))
      await assert.rejects(x.prepare(op),/已变化/)
    }
    const grant={target:'MonetaryPolicy',method:'fundEvent',block:x.state.block,args:paymentArgs(guest.address,'5','村庄庆典',v.balances[2])}
    await assert.rejects(x.prepare(grant),/已变化/)
    grant.block=Number(await p.send('eth_blockNumber',[]))
    await x.send(grant,await x.prepare(grant))
    const kitchen={target:'MonetaryPolicy',method:'setKitchen',block:x.state.block,args:[4,3,2,1]}
    await x.send(kitchen,await x.prepare(kitchen))
    await assert.rejects(x.prepare(kitchen),/已变化/)
    const cycle={target:'FarmRoster',method:'setRegrowth',block:x.state.block,args:[12,3,11750]}
    const weights={target:'PaidDraw',method:'setWeights',block:x.state.block,args:[2,['30','40','30']]}
    await x.send(cycle,await x.prepare(cycle))
    await x.send(weights,await x.prepare(weights))
    await assert.rejects(x.prepare({...cycle,args:[12,4,11800]}),/已变化/)
    await assert.rejects(x.prepare({...weights,args:[2,['1','1','1']]}),/已变化/)
    await assert.rejects(x.prepare({target:'PaidDraw',method:'openBatch',block:x.state.block,args:[2,m.addresses.Seed,seed(1),2,[1,1,1]],currency:'SEED',priorBatch:0}),/13/)
    const feeChange={target:'PaidDraw',method:'setRenameFee',block:x.state.block,args:[seed(60)]}
    assert.equal(x.state.renameFee,100)
    await assert.rejects(x.prepare({...feeChange,args:[seed(10001)]}),/10,000/)
    await x.send(feeChange,await x.prepare(feeChange))
    await assert.rejects(x.prepare({...feeChange,args:[seed(75)]}),/已变化/)
    const configured=await x.reload()
    assert.deepEqual(configured.fiscal.village.weights,[7500,1500,1000])
    assert.deepEqual(configured.fiscal.village.balances,[seed(1400),seed(400),seed(195)])
    assert.deepEqual(configured.fiscal.pools[4000].cycle.values,[10000,9000,11000,11000,25])
    assert.deepEqual(configured.fiscal.village.menu[0].values,[2,0,0,0,2000,0,0,0,18000,1100])
    assert.deepEqual(configured.fiscal.village.demandRules,{values:[0,0],revision:'2'})
    assert.deepEqual(configured.fiscal.village.beer.values,[4,10,20,900])
    assert.equal(BigInt(configured.fiscal.village.beer.revision),BigInt(v.beer.revision)+1n)
    assert.deepEqual(configured.fiscal.village.vitality.values,vitality)
    assert.deepEqual(Array.from(await x.contracts.VillageEconomy.satietyClock(guest.address,{blockTag:configured.block})),
      [false,125n,15n,10000n,420n])
    assert.equal(BigInt(configured.fiscal.village.vitality.revision),BigInt(v.vitality.revision)+1n)
    for(const name of ['DemandRulesChanged','BeerRulesChanged','VitalityChanged','WeightsChanged','SeasonChanged','MealChanged','EventFunded'])
      assert.ok(configured.history.some(e=>e.event===name&&e.label))
    assert.deepEqual(configured.fiscal.kitchen,[4,3,2,1])
    assert.ok(configured.history.some(e=>e.event==='KitchenChanged'&&e.label.includes('酒馆配方')))
    assert.equal(configured.renameFee,60)
    assert.ok(configured.history.some(e=>e.event==='RenameFeeChanged'))
    assert.deepEqual(configured.regrowth[12],[3,11750])
    assert.deepEqual(configured.starterWeights[1],['30','40','30'])
    assert.ok(configured.history.some(e=>e.event==='CropCycles'&&e.contract==='FarmRoster'))
    const limits={target:'FarmRoster',method:'setLimits',block:x.state.block,args:[4,2]}
    await assert.rejects(x.prepare({...limits,args:[3,4]}),/同款上限/)
    const approvedLimits=await x.prepare(limits)
    assert.equal(approvedLimits.to,await x.contracts.Homestead.farmRoster())
    await x.send(limits,approvedLimits)
    await assert.rejects(x.prepare({...limits,args:[5,1]}),/已变化/)
    assert.deepEqual(x.state.vaultRoles,['CharacterVault'])
    assert.deepEqual(Object.keys(x.state.vaultBalances),x.state.vaultRoles)
    await assert.rejects(x.prepare({target:'ItemVault',method:'forward',args:[]}), /配方金库/)
    assert.deepEqual(x.state.plan, genesis)
    const at = { blockTag: x.state.block }
    const tick = await x.contracts.Homestead.gameTick(at)
    assert.equal(x.state.tick, String(tick))
    assert.equal(x.state.speed, m.speed)
    const calendar = await x.contracts.Homestead.calendarAt(tick, at)
    assert.deepEqual(x.state.clock, {
      night: calendar.night,
      minute: Number(calendar.minuteOfDay),
      dayBlock: Number(calendar.dayBlock),
    })
    for (const r of x.state.rows.filter((r) => r.c < 4)) {
      const special = await x.contracts.TalentLogic.specialAt(r.c, 1, r.id, 0)
      assert.deepEqual(
        Array.from(special, Number),
        specialFields.map((k) => r.base[k]),
      )
      const { bonuses } = await x.contracts.AttributeRegistry.profile(r.c, 1, r.id)
      for (const k of bonusFields) assert.equal(Number(bonuses[k]), r.base[k], r.key + ' ' + k)
    }
    for (const r of presetRows(x.state, 0)) {
      const t = await x.contracts.Genesis.assetTraits(m.addresses.Items, r.id)
      if (r.c === 8 || r.c === 10)
        assert.equal(Number(t.bonusBps), r.c === 8 ? genesis.fertilizerBps : genesis.feedBps)
      else if (r.c >= 13) {
        assert.equal(Number(t.category), r.c)
        assert.equal(Number(t.usesPerFill), 0)
      } else {
        const tool = r.c === 11 ? genesis.can : genesis.bucket
        assert.deepEqual([Number(t.wellCostBps), Number(t.usesPerFill)], [tool.costBps, tool.uses])
      }
    }
    for (const [input, output, n] of [
      [6000, 7000, 2],
      [6001, 7000, 1],
      [4000, 7001, 2],
      [4004, 7001, 1],
    ]) {
      assert.deepEqual(Array.from(await x.contracts.Workshop.recipe(input), Number), [output, n])
    }
    const write = async (target, method, ...args) => {
      const op = { target, method, args },
        review = await x.prepare(op)
      await x.send(op, review)
    }
    const crop = farmChange(x.state,true,0,{...farmRule(x.state,true,0),seedCost:7,water:2})
    const breed = farmChange(x.state,false,0,{...farmRule(x.state,false,0),units:2})
    await write('FarmBalance',crop.method,...crop.args)
    await assert.rejects(x.prepare({target:'FarmBalance',...breed}),/已被更新/)
    const updated = await x.reload()
    assert.equal(updated.plan.crops[0].seedCost,7)
    assert.equal(updated.cropWater[0],2)
    assert.equal(x.manifest.genesis.crops[0].seedCost,5)
    const fresh = farmChange(updated,false,0,{...farmRule(updated,false,0),units:2})
    await write('FarmBalance',fresh.method,...fresh.args)
    await write('TalentLogic','setDurability',7006,80,0)
    await assert.rejects(x.prepare({target:'TalentLogic',method:'setMaterialCost',args:[4000,0,0]}),/已被更新/)
    await write('TalentLogic','setEffectBps',7002,900,1)
    await write('TalentLogic','setFill',7002,200,6,2)
    await write('TalentLogic','setMaterialCost',4001,3,3)
    const pet=petChange(x.state,5,{...x.state.petRules[5],chance:800,price:60000})
    await write('Habitat',pet.method,...pet.args)
    await assert.rejects(x.prepare({target:'Habitat',...pet}),/已被更新/)
    const liveRules=await x.reload()
    assert.equal(liveRules.petRules[5].chance,800)
    assert.equal(liveRules.petRules[5].price,60000)
    assert.equal(liveRules.history.filter(e=>e.event==='PetRuleChanged').length,1)
    for(let i=1;i<=15;i++)assert.deepEqual(liveRules.spawnRules[i],initialSpawnRule(i))
    const gate=spawnChange(liveRules,5,{...liveRules.spawnRules[5],harvests:675,weight:8,maxFeeds:4})
    await write('Habitat',gate.method,...gate.args)
    await assert.rejects(x.prepare({target:'Habitat',...gate}),/已被更新/)
    const scout=await x.reload()
    assert.deepEqual(scout.spawnRules[5],gate.args[1])
    assert.equal(scout.history.filter(e=>e.event==='SpawnRuleChanged').length,1)
    assert.equal(scout.petRules[5].chance,800)
    assert.equal(liveRules.plan.wateringBps,900)
    assert.equal(liveRules.breedUnits[0],2)
    assert.equal(liveRules.plan.can.uses,6)
    assert.equal(liveRules.durability[7006],80)
    assert.equal(liveRules.materialCost[4001],3)
    assert.equal(liveRules.history.filter(e=>['FarmBalance','TalentLogic'].includes(e.contract)).length,6)
    const old = { block: x.state.block, target: 'NpcBoard' }
    assert.equal(x.state.npcCount, 3)
    assert.equal(x.state.totals.supplyCap, seed(240000))
    assert.equal(x.state.totals.seed, seed(77000))
    assert.equal(x.state.totals.reservedRewards, '0')
    assert.equal(x.state.totals.availableReserve, x.state.totals.reserve)
    assert.equal(x.state.questBudget.globalLimit, seed(65))
    assert.equal(x.state.questBudget.walletLimit, seed(36))
    await write('NpcBoard', 'addNpc', 'Scout', 'scout', 1, 1)
    await assert.rejects(x.prepare({ ...old, method: 'addNpc', args: ['Two', '', 0, 0] }), /链上设置/)
    await write('NpcBoard', 'editNpc', 4, 'Vendor', '', 32, 3, false)
    const snapshot = await x.reload()
    assert.equal(snapshot.npcs.at(-1).enabled, false)
    assert.equal(snapshot.npcs.at(-1).name, 'Vendor')
    await write('NpcBoard', 'removeNpc', 4)
    await assert.rejects(x.prepare({ ...old, block: snapshot.block, method: 'removeNpc', args: [4] }), /链上设置/)
    await assert.rejects(x.prepare({target:'NpcBoard',method:'setBudgets',args:[seed('75.5'),seed(25)]}))
    await write('NpcBoard', 'setBudgets', seed(75), seed(25))
    await assert.rejects(x.prepare({ ...old, method: 'setBudgets', args: [0, 0] }), /链上设置/)
    await write('RoundPolicy', 'setPaused', 5, true)
    await assert.rejects(x.prepare({
      ...old, target: 'RoundPolicy', method: 'setPaused', args: [5, true],
    }), /链上设置/)
    const op = { target: 'AttributeRegistry', method: 'setGeneration', args: [2, 2] }
    const tx = await x.prepare(op)
    const sentBefore = sent
    changedChain = true
    await assert.rejects(x.send(op, tx), /网络已变更/)
    changedChain = false
    changedCode = true
    await assert.rejects(x.send(op, tx), /合约代码有变/)
    changedCode = false
    who = guest.address
    await assert.rejects(x.send(op, tx), /变更/)
    who = admin.address
    await assert.rejects(x.send(op, { ...tx, data: '0x' }), /有变/)
    await assert.rejects(x.prepare({ target: 'Seed', method: 'transfer', args: [who, 100] }), /不支持/)
    assert.equal(sent, sentBefore)
    await x.send(op, tx)
    assert.equal(sent, sentBefore + 1)
    await write('AttributeRegistry', 'setDesignCapacity', 2, 2)
    await assert.rejects(x.prepare({ ...op, block: x.state.block }), /链上设置/)
    await write('Homestead', 'registerPropertyWithBonuses', 2, 2, 1, Object.values(zeros()))
    const rename={target:'FarmRoster',method:'nameFarm',args:[3,'Volcano Ridge'],block:(await x.reload()).block}
    await x.send(rename,await x.prepare(rename))
    await assert.rejects(x.prepare(rename),/已变化/)
    await write('TalentBook', 'editRaceChecked', 0, 3, 2000, true, 0)
    await write('TalentBook', 'editDesignChecked', 0, 1, 0, 3, 0, true, 1)
    await write('TalentBook', 'editDesignChecked', 2, 2, 3, 12, 1500, true, 2)
    await write('TalentBook', 'editRaceChecked', 0, 15, 1250, true, 3)
    assert.equal((await x.contracts.TalentLogic.specialAt(2, 2, 3, 4))[3], 1500n)
    await write(
      'MintController',
      'configureChecked',
      2,
      2,
      3,
      { ...emptyTerms(), enabled: true, maxSupply: '9' },
      { ...emptyRules(), seasons: '2' },
      [{ asset: m.addresses.Seed, id: '0', amount: seed(100) }],
      0,
    )
    await write('MintController', 'mintStock', 2, 2, 3)
    const [farmToken]=await x.contracts.Farms.tokensOf(m.addresses.OfficialStore)
    assert.equal(await x.contracts.Farms.designOf(farmToken),3n)
    await write('MintController', 'mintStock', 0, 1, 0)
    await write('MintController', 'mintStock', 3, 1, 5)
    await write('MintController', 'mintStock', 4, 1, 3000)
    await write('MintController', 'mintStock', 5, 1, 4000)
    const burn = { target: 'OfficialStore', method: 'burnProduce', args: [4000,1,1,0] }
    const prior = await x.prepare(burn)
    const [terms] = await x.contracts.OfficialStore.pricing(5, 1, 4000)
    await write('OfficialStore', 'listChecked', m.addresses.Farm, 4000, 1, 0, terms.version)
    await assert.rejects(x.send(burn, prior), /在售数量已变化/)
    await write('OfficialStore', 'burnProduce', 4000, 1, 1, 1)
    await assert.rejects(x.prepare(burn), /库存或在售数量已变化/)
    await write('MintController', 'mintStock', 12, 1, 7003)
    await write('MintController', 'mintStock', 13, 1, 7004)
    await write('MintController', 'mintStock', 14, 1, 7005)
    await write('MintController', 'mintStock', 15, 1, 7006)
    await write('OfficialStore', 'setPriceChecked', 2, 2, 3, seed(200), seed(100), true, 3, seed(300), 0)
    await write('OfficialStore', 'setBudgetChecked', 2, seed(900), 0)
    assert.equal(x.state.budgets[6],seed(120))
    assert.equal(x.state.npcs.find(n=>n.name==='Tavern Maid').categories,192)
    assert.deepEqual(x.state.animalTerms[0],{rates:[5000,3500,2000,500],units:1,budget:120,version:'0',used:'0',spent:'0'})
    const trade={target:'OfficialStore',method:'setAnimalTerms',args:[0,[5500,3800,2100,0],10,420,'0']}
    await write(trade.target,trade.method,...trade.args)
    await assert.rejects(x.prepare(trade),/已被更新/)
    await write('OfficialStore','setBudgetChecked',6,seed(2400),seed(120))
    await write('OfficialStore', 'listChecked', m.addresses.Farms, farmToken, 1, 0, 1)
    await write('Genesis', 'setImageURI', m.addresses.Farms, farmToken, 'ipfs://example/3.png')
    await write('Genesis', 'setBaseURI', m.addresses.Farms, 'ipfs://example/')
    await write('Genesis', 'setPrice', m.addresses.USDC, 0)
    await write('AttributeRegistry', 'setGeneration', 9, 2)
    await write('AttributeRegistry', 'setDesignCapacity', 9, 1)
    await write('AttributeRegistry', 'registerItem', 2)
    await write('MintController', 'mintStock', 9, 2, 7007)
    const s = await x.reload()
    const row = (id) => s.rows.find((r) => r.key === id)
    assert.equal(s.imageUris['Farms/'+farmToken],'ipfs://example/3.png')
    assert.ok(s.history.some(e=>e.event==='ImageChanged'&&e.key==='2-2-3'))
    const r = row('2-2-3')
    await x.detail(r, s)
    assert.equal(r.inventory[farmToken], '1')
    assert.equal(r.issued, '1')
    assert.equal(r.supply, '1')
    assert.equal(r.listed[farmToken], '1')
    assert.equal(r.price.buyback, seed(100))
    assert.equal(s.budgets[2], seed(900))
    assert.equal(s.budgets[6], seed(2400))
    assert.deepEqual(s.animalTerms[0],{rates:[5500,3800,2100,0],units:10,budget:420,version:'1',used:'0',spent:'0'})
    assert.equal(s.animalTerms[1].version,'0')
    assert.ok(s.history.some(e=>e.event==='AnimalTermsChanged'&&e.key==='6-1-5000'))
    const voucher=row('6-1-5000')
    await x.detail(voucher,s)
    assert.equal(voucher.price.enabled,false)
    assert.equal(r.terms.maxSupply, '9')
    assert.equal(r.recipe[0].amount, seed(100))
    assert.equal(r.rules.seasons, '2')
    assert.equal(s.uris.Farms, 'ipfs://example/')
    assert.equal(row('0-1-0').inventory[0], '1')
    assert.equal(row('3-1-5').inventory[1], '1')
    assert.equal(s.race[0].fertilize, 2000)
    assert.equal(row('0-1-0').over.fertilize, 0)
    assert.equal(s.quotes.USDC, '0')
    assert.equal(row('9-2-7007').inventory[7007], '1')
    assert.equal(row('4-1-3000').inventory[3000], '1')
    const wheat = row('5-1-4000')
    assert.deepEqual([wheat.inventory[4000], wheat.listed[4000], wheat.issued, wheat.supply], ['0','0','1601','1600'])
    assert.ok(s.history.some(e => e.event === 'ProduceBurned'))
    assert.equal(row('12-1-7003').inventory[7003], '1')
    assert.equal(row('13-1-7004').inventory[7004], '1')
    assert.equal(row('14-1-7005').inventory[7005], '1')
    assert.equal(row('15-1-7006').inventory[7006], '1')
    assert.equal(s.npcCount, 4)
    assert.equal(s.npcs.length, 3)
    assert.equal(s.paused[5], true)
    assert.equal(s.questBudget.globalLimit, seed(75))
    assert.equal((await x.questBudget(guest.address, s.block)).walletLimit, seed(25))
    for (const name of ['NpcChanged', 'NpcRemoved', 'BudgetsChanged', 'PauseChanged'])
      assert.ok(s.history.some((e) => e.event === name))
    await write('RoundPolicy', 'setPaused', 5, false)
    assert.equal((await x.reload()).paused[5], false)
    assert.equal(s.rows.length, 97) // 95 Genesis designs + 1 new farm and 1 new item
    assert.equal(s.latest[2], 2)
    assert.equal(s.history.filter((e) => e.event === 'TalentChanged').length, 4)
    assert.equal(s.race[0].coldGrowth, 1250)
    assert.equal(row('2-2-3').over.nightGrowth, 1500)
    // Exercise every new route through the same owner, ABI and simulation flow as the dashboard.
    const rules = [
      ['cropCare-0',[2000,4500,8000,5]], ['animalCare-1',[15000,27500,500000,1500000,60]], ['feederPrice',[150]],
      ['disposalRule',[1000,1,20]], ['wellRecovery',[12000]], ['troughRule',[1100000,10]],
      ['actionWear-7006',[3]], ['expansion-false-1',[650,7]], ['expansion-true-0',[400,1]],
      ['starterCounts',[12,0,4]], ['scoutCooldown',[510]], ['equipLimit',[4]], ['petTuning',[...s.world.petTuning.slice(0,12),370,180,490,6500,3]], ['repairPrice',[125]], ['encounterRate',[2500]], ['weights-1-1',[25,15,0]],
      ['maxLifespan-3000',[900000]], ['maxLifespan-5000',[6000000]],
      ['productionRates-2',[8000,200]], ['speed',[7]], ['wishLimits',[2,9]], ['FEE_BPS',[100]], ['questScale',[9000]], ['questTerms-4000',[8,30]],
    ]
    const preview=structuredClone(s)
    for (const [id,values] of rules) {
      const change=worldChange(preview,id,values)
      await write(change.target,change.method,...change.args)
      await assert.rejects(x.prepare(change),/已被更新/)
      applyDemo(preview,change)
    }
    const edited=await x.reload()
    for (const [id,values] of rules) assert.deepEqual(edited.world[id],values,id)
    await write('FarmBalance','setPalette',2,10000n<<14n,0x123456,edited.balanceRevision)
    const colors=(await x.reload()).palettes
    assert.deepEqual(colors[2],[[0,0],[0x123456,10000]])
    assert.equal(colors[1].length,5)
    assert.equal(edited.speed,7)
    for (const name of ['ScoutCooldownChanged','PetTuningChanged','RepairPriceChanged','SpeedChanged','MaxLifespanChanged','StarterCountsSet','ExpansionSet','CropCareSet','AnimalCareSet','FeederPriceSet','WeightsChanged','FeeChanged','QuestScaleChanged','QuestTermsChanged'])
      assert.ok(edited.history.some(e=>e.event===name),name)
    const take={target:'BuybackTreasury',method:'withdraw',token:'Seed',outgoing:true,args:[m.addresses.Seed,guest.address,seed(1)]}
    await assert.rejects(x.prepare({...take,args:[m.addresses.USDC,guest.address,1]}),/资产/)
    await assert.rejects(x.prepare(take),/运营资金/)
    const budget={target:'MonetaryPolicy',method:'withdrawOperations',block:edited.block,
      args:[guest.address,seed('0.01'),'0x'+'01'.repeat(32)]}
    await x.send(budget,await x.prepare(budget))
    const after=await x.reload()
    assert.equal(after.fiscal.ops,seed('499.99'))
    await assert.rejects(x.prepare(budget),/已变化/)
    const pull721={target:'OfficialStore',method:'withdraw721',token:'Farms',outgoing:true,args:[m.addresses.Farms,guest.address,farmToken]}
    await x.send(pull721,await x.prepare(pull721))
    await assert.rejects(x.prepare(pull721),/已转出/)
    const pull1155={target:'OfficialStore',method:'withdraw1155',token:'Farm',outgoing:true,args:[m.addresses.Farm,guest.address,3000,1]}
    await x.send(pull1155,await x.prepare(pull1155))
    await assert.rejects(x.prepare(pull1155),/余额/)
    const reopened=await openRound(wallet,data,m,who)
    const moved=reopened.state.rows.find(r=>r.key==='2-2-3')
    assert.equal(moved.inventory[farmToken],'0')
    assert.equal(moved.listed[farmToken],'0')
    assert.equal(await x.contracts.Farms.ownerOf(farmToken),guest.address)
    assert.ok(reopened.state.history.filter(e=>e.event==='Withdrawn').length>=2)
    assert.deepEqual(reopened.state.farmLimits,[4,2])
    assert.equal(reopened.state.rows.find(r=>r.key==='2-2-3').mapName,'Volcano Ridge')
    assert.ok(reopened.state.history.some(x=>x.contract==='FarmRoster'&&x.event==='LimitsChanged'))
    assert.deepEqual(reopened.state.world.wishLimits,[2,9])
    assert.deepEqual(reopened.state.world['maxLifespan-3000'],[900000])
    assert.deepEqual(reopened.state.world['maxLifespan-5000'],[6000000])
    assert.equal(reopened.state.lifespanRevision,edited.lifespanRevision)
    assert.equal(reopened.state.speed,7)
    assert.equal(reopened.manifest.speed,1)
    reopened.close()
  },
)

test('Genesis draft validation also rejects an impossible climate, feed cycle and tool', () => {
  const { plan } = sample()
  validatePlan(plan, plan)
  for (const change of [
    (p) => (p.races[2] = 13),
    (p) => p.houses.pop(),
    (p) => (p.climates[0] = 0),
    (p) => (p.feedBps = 10000),
    (p) => (p.thirst[2] = 0),
    (p) => (p.crops[0].waterDays = 9),
    (p) => (p.breeds[0].blocks = 0),
    (p) => (p.can.costBps = 201),
    (p) => (p.can.uses = 2),
  ]) {
    const other = structuredClone(plan)
    change(other)
    assert.throws(() => validatePlan(other, plan))
  }
})

test('sandbox respects inherited talents, metadata routes and design overrides', async () => {
  const s = draftPreview(sample()),
    r = s.rows[0]
  applyDemo(s, { target: 'TalentBook', method: 'editRaceChecked', args: [0, 3, 1200, true, 0] })
  const { doc } = await metadata(s, r, { name: 'Aqua', image: 'ipfs://portrait', attributes: [] })
  assert.equal(doc.image, 'ipfs://portrait')
  assert.equal(doc.attributes.find((x) => x.trait_type === 'Fertilizing (bps)').value, 1200)
  assert.equal(doc.attributes.find((x) => x.trait_type === 'Growth (bps)').value, 500)
  applyDemo(s, {
    target: 'TalentBook',
    method: 'editDesignChecked',
    key: r.key,
    args: [0, 1, 0, 3, 0, true, 1],
  })
  assert.equal(current(s, r).fertilize, 0)
  applyDemo(s, {
    target: 'TalentBook',
    method: 'editDesignChecked',
    key: r.key,
    args: [0, 1, 0, 3, 0, false, 2],
  })
  assert.equal(current(s, r).fertilize, 1200)
  for (const [collection, id, , , , , path] of json('admin/catalog.json')) {
    const row = s.rows.find((x) => x.collection === collection && x.id === String(id))
    assert.equal(pathOf(row, id), path)
  }
})

test('a frozen cap, overissuance and duplicate material block the recipe preview', () => {
  const r = design(2, 2, 3),
    t = { ...emptyTerms(), enabled: true, maxSupply: '8' }
  const rules = emptyRules(),
    part = { asset: 'Farm', id: 4000, amount: '25' }
  for(const key of ['maxSupply','perWallet']){
    validateTerms(r,{...t,[key]:String(2**21)},rules,[part])
    assert.throws(()=>validateTerms(r,{...t,[key]:String(2**21+1)},rules,[part]),/2,097,152/)
  }
  validateTerms(r, t, rules, [part])
  assert.throws(() => validateTerms(r, t, rules, [part, part]))
  r.issued = '9'
  assert.throws(() => validateTerms(r, t, rules, [part]))
  r.issued = '2'
  r.terms = { ...t, frozen: true }
  assert.throws(() => validateTerms(r, t, rules, [part]))
  assert.throws(() => validateTerms(r, { ...r.terms, maxSupply: '9' }, rules, [part]))
})

test('dashboard restores all original talents and documents each of the 95 designs', async () => {
  const data = { ...sample(), original: sample().plan, plan: json('config/genesis.dashboard.json') }
  validatePlan(data.plan, data.original)
  const s = draftPreview(data),
    draft = structuredClone(data.plan)
  for (const [i, id] of [2, 3, 4, 5, 9, 10, 11].entries()) {
    const r = s.rows[id]
    assert.deepEqual(
      allFields.filter((k) => r.base[k]),
      [specialFields[i]],
    )
    assert.equal(r.base[specialFields[i]], [1500, 500, 1000, 1500, 2000, 2000, 1500][i])
    assert.equal(effectIds[6 + i], i + 9)
    const { doc } = await metadata(s, r, { attributes: [] })
    assert.equal(doc.attributes.find((a) => a.trait_type === 'Bonus (bps)').value, r.base[specialFields[i]])
  }
  const invalid = structuredClone(draft)
  invalid.special[3][1] = 10001
  assert.throws(() => validatePlan(invalid, draft))
  assert.deepEqual(draft.cropTags, [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 4, 4, 6, 0])
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => presetRows(s, i).length),
    [7, 13, 3, 3, 15, 32, 22, 6],
  )
  assert.equal(new Set([0, 1, 2, 3, 4, 5, 6].flatMap((i) => presetRows(s, i)).map((x) => x.key)).size, 95)
  for (const r of s.rows) {
    const { facts, value } = mechanics(s, r)
    assert.ok(
      facts.length && value && !/NaN|undefined|无额外加成/.test(JSON.stringify([facts, value])),
      r.key,
    )
    assert.equal(provenance(data, s, r, false), isSuggested(r) ? '建议' : '原定')
    assert.equal(provenance(data, s, r, true), '链上')
    if (isSuggested(r)) {
      const field = ['characters', 'houses', 'farms'][r.c]
      assert.deepEqual(data.original[field][r.id], zeros())
      draft[field][r.id] = zeros()
      const { doc } = await metadata(s, r, { attributes: [] })
      assert.ok(doc.attributes.find((x) => x.trait_type === 'Bonus (bps)').value > 0)
    }
  }
  assert.deepEqual(draft, data.original)
  assert.deepEqual(
    presetRows(s, 0).map((r) => mechanics(s, r).value),
    ['增加 20% 作物进度', '缩短 20% 生产周期', '取水 1% · 可装 3 份水', '取水 1.5% · 可补满 1 个水槽',
      '开拓农田 · 100 点耐久', '解锁牧栏 · 1 点耐久', '收获与清理 · 100 点耐久'],
  )
  assert.equal(mechanics(s, s.rows[10]).value, '工具损耗 −20%')
  const kael = s.rows[2]
  kael.over.tropicalGrowth = 1000
  assert.equal(provenance(data, s, kael, false), '已调整')
  assert.equal(mechanics(s, kael).value, '热带生长 +10%')
  const old = draftPreview({ ...data, plan: data.original })
  assert.equal(old.rows.filter((r) => provenance(data, old, r, false) === '原定').length, 95)
})

test('crop care uses the planted duration, including rounding and prohibited climates', async () => {
  const {plan} = sample()
  const s = initial(sample())
  assert.equal(plan.crops.length,16)
  assert.ok(plan.crops.every(c => !Object.hasOwn(c,'waterDays')))
  const wheat = plan.crops[0]
  assert.deepEqual(cropCare(wheat,'Plains'),{duration:1800,due:450,damage:900,death:1350})
  assert.deepEqual(cropCare({...wheat,baseBlocks:101},'Plains'),{duration:81,due:21,damage:41,death:61})
  assert.equal(cropCare({...wheat,coast:0},'Coast'),null)
  for (const r of s.rows.filter(r => r.c === 4)) {
    const crop = plan.crops[Number(r.id)-3000]
    const {doc} = await metadata(s,r,{attributes:[{trait_type:'Water interval (blocks)',value:129600}]})
    const attrs = Object.fromEntries(doc.attributes.map(a=>[a.trait_type,a.value]))
    assert.equal(attrs['Water interval (blocks)'],undefined)
    assert.equal(attrs['Water capacity'],Math.ceil(crop.baseBlocks/4))
    assert.equal(attrs['Water per block'],1)
    for (const region of ['Plains','Coast','Highlands']) {
      const ticks = Math.ceil(crop.baseBlocks * crop[region.toLowerCase()] / 10)
      assert.equal(attrs[region+' watering due (ticks)'], ticks ? Math.ceil(ticks/4) : 'Unavailable')
      assert.equal(attrs[region+' drought damage (ticks)'], ticks ? Math.ceil(ticks/2) : 'Unavailable')
      assert.equal(attrs[region+' withering (ticks)'], ticks ? Math.ceil(ticks*3/4) : 'Unavailable')
    }
    assert.match(JSON.stringify(mechanics(s,r).facts),/提醒.*减产.*枯死/)
  }
})

test('legacy metadata and new deployment drafts cannot silently exchange water rules', async () => {
  const data = sample(), old = structuredClone(data.plan)
  for (const crop of old.crops) crop.waterDays = 3
  validatePlan(old,old)
  assert.throws(()=>validatePlan(old,data.plan),/合约版本/)
  assert.throws(()=>validatePlan(data.plan,old),/合约版本/)
  const legacy = initial(data,old)
  const row = legacy.rows.find(r=>r.key==='4-1-3000')
  const newer = await metadata(initial(data),row,{attributes:[]})
  const {doc} = await metadata(legacy,row,newer.doc)
  const attrs = Object.fromEntries(doc.attributes.map(a=>[a.trait_type,a.value]))
  assert.equal(attrs['Water interval (blocks)'],129600)
  assert.equal(attrs['Water capacity'],3628800)
  assert.equal(attrs['Water per block'],28)
  assert.equal(attrs['Water capacity basis'],undefined)
  assert.equal(attrs['Plains watering due (ticks)'],undefined)
  assert.match(JSON.stringify(mechanics(legacy,row).facts),/72 小时后减产/)
})

test('all 95 catalog IDs and paths agree, all care and tool files reproduce their attributes', async () => {
  const { assetPath } = await import('../../../scripts/asset-paths-v3.mjs')
  const index = json('../../nft/ver-003/index.json')
  const s = draftPreview(sample())
  assert.equal(index.release,'ver-003-rc5')
  const artwork = json('../../nft/ver-003/manifest.json')
  assert.equal(artwork.release,index.release)
  for (const id of [7004,7005,7006]) {
    const key = 'nft/icons/'+id+'.svg'
    const image = readFileSync('../../'+assetPath('ver-003/'+key))
    const info = artwork.files[key]
    assert.equal(info.bytes,image.length)
    assert.equal(info.sha256,createHash('sha256').update(image).digest('hex'))
    assert.equal(info.gitBlob,createHash('sha1').update('blob '+image.length+'\0').update(image).digest('hex'))
  }
  assert.equal(index.entries.length,95)
  assert.equal(new Set(index.entries.map(e=>e.path)).size,95)
  assert.equal(s.speed,1)
  assert.throws(()=>assetPath('ver-003/nft/icons/../7004.svg'))
  for (const [collection,id,category,name,zh,imagePath,path] of json('admin/catalog.json')) {
    const e = index.entries.find(x=>x.path===path)
    assert.deepEqual([e.collection,e.tokenId??e.species,e.category,e.imagePath],[collection,id,category,imagePath])
    assert.equal(assetPath('ver-003/nft/'+path),'nft/ver-003/'+path)
    if (id>=7004 && id<=7006) assert.equal(assetPath(imagePath),'nft/ver-003/icons/'+id+'.svg')
    const r = s.rows.find(x=>x.collection===collection && Number(x.id)===id)
    if (![4,6,11,12,13,14,15].includes(r.c)) continue
    const legacy = json('../../nft/ver-003/'+path)
    // The immutable Ver. 003 files retain their own care terms. Export only
    // the current values for Ver. 004, then re-export to verify idempotence.
    const {doc,diff} = await metadata(s,r,structuredClone(legacy))
    if (r.c===4) {
      const repeat=[3006,3012,3013].includes(id)
      const props=Object.fromEntries(doc.attributes.map(a=>[a.trait_type,a.value]))
      assert.equal(props['Game speed'],1)
      assert.equal(props['Harvest limit'],repeat?2:1)
      assert.equal(props['Regrowth duration (bps)'],repeat?12500:10000)
      assert.equal(props['Maximum Lifespan (ticks)'],864000)
      legacy.attributes.push({trait_type:'Harvest limit',value:repeat?2:1},
        {trait_type:'Regrowth duration (bps)',value:repeat?12500:10000})
      legacy.attributes.find(a=>a.trait_type==='Game speed').value=1
      const {lifespanSnapshot}=await import('../scripts/nft-catalog.mjs')
      const published=lifespanSnapshot(legacy,id,s.plan)
      assert.deepEqual(lifespanSnapshot(published,id,s.plan),published)
      assert.deepEqual((await metadata(s,r,published)).diff,[],name)
    } else if (id===7004 || id===7005) {
      // Only the opening prices changed. Keep the original durability of each tool.
      const hoe=id===7004
      const old=hoe?[550,900,1400,2100,3000,4200,5600,7500]:[350,1200,3200]
      const next=hoe?[250,500,1200,1800,2500,3400,4500,6000]:[120,800,2000]
      const wear=hoe?[5,10,15,20,25,30,40,55]:[1,1,1]
      const value=(cost,i)=>cost+' SEED, '+wear[i]+' durability'
      assert.deepEqual(diff,next.map((cost,i)=>[(hoe?'Plot ':'Pen ')+(i+(hoe?2:1)),value(old[i],i),value(cost,i)]),name)
    } else if (r.c!==6) assert.deepEqual(diff,[],name)
    else {
      assert.ok(diff.some(([key])=>key==='Care basis'))
      assert.ok(diff.some(([key,,value])=>key==='Maximum Lifespan (ticks)' && value===6048000))
      const {livestockSnapshot}=await import('../scripts/nft-catalog.mjs')
      legacy.attributes.find(a=>a.trait_type==='Game speed').value=1
      const published=livestockSnapshot(legacy,id,s.plan)
      const archived=livestockSnapshot(published,id,s.plan,false)
      assert.ok(!archived.attributes.some(a=>a.trait_type==='Maximum Lifespan (ticks)'))
      assert.ok(archived.attributes.some(a=>a.trait_type.endsWith(' critical (ticks)') && a.value===432000))
      assert.deepEqual(livestockSnapshot(archived,id,s.plan),published)
      assert.deepEqual(livestockSnapshot(published,id,s.plan),published)
      const prior=structuredClone(published)
      prior.attributes.find(a=>a.trait_type==='Feeder capacity per pen (meals)').trait_type='Feeder capacity (meals)'
      assert.deepEqual(livestockSnapshot(prior,id,s.plan),published)
      const updated=(await metadata(s,r,prior)).doc
      assert.ok(!updated.attributes.some(a=>a.trait_type==='Feeder capacity (meals)'))
      assert.equal(updated.attributes.find(a=>a.trait_type==='Feeder capacity per pen (meals)').value,48)
      assert.deepEqual((await metadata(s,r,published)).diff,[],name)
    }
    const attrs = Object.fromEntries(doc.attributes.map(a=>[a.trait_type,a.value]))
    assert.equal(doc.name,name)
    assert.ok(doc.description.includes(zh))
    if (id===7006) {
      assert.deepEqual([r.c,r.price.sale,attrs.Durability,attrs['Wear per harvested plot']],[15,seed(20),100,1])
      assert.equal(attrs['Clear dead crops'],'Sickle required')
      assert.equal(attrs['Wear per cleared plot'],1)
      assert.equal(attrs['Dead crop yield (units)'],0)
      assert.equal(attrs['Free claims per wallet'],1)
      assert.equal(attrs['Mint route'],'Tool claim')
      assert.equal(attrs['Well cost (bps)'],undefined)
      assert.equal(attrs['Uses per fill'],undefined)
    }
    assert.equal(attrs.Category,category)
    assert.equal(attrs['Design ID'],String(id))
    assert.equal(new Set(doc.attributes.map(a=>a.trait_type)).size,doc.attributes.length)
    assert.deepEqual((await metadata(s,r,doc)).diff,[],name)
    if (r.c === 4) {
      assert.equal(attrs['Water per plot'],s.cropWater[id-3000])
      assert.equal(attrs['Harvest and cleanup tool'],'Sickle #7006')
      assert.equal(attrs['Sickle wear per plot'],1)
      assert.equal(attrs['Dead crop yield (units)'],0)
    }
    if (r.c === 6) {
      const {cost,food,amount}=s.plan.breeds[id-5000]
      assert.equal(attrs['Feed item ID'],4000+food)
      assert.equal(attrs['Feed units'],amount)
      assert.equal(attrs['Water capacity'],s.world.troughRule[0])
      assert.equal(attrs['Water per block'],s.plan.thirst[id-5000])
      assert.equal(attrs['Water per tick'],s.plan.thirst[id-5000])
      assert.equal(attrs['Mint route'],'Animal adoption voucher')
      assert.deepEqual(['Hunger','Production stop','Critical','Starvation'].map(k=>attrs[k+' (ticks)']),[9000,18000,540000,1296000])
      assert.equal(attrs['Base production (units)'],s.breedUnits[id-5000])
      assert.equal(attrs['Disposal fee (SEED)'],Math.min(10,Math.max(2,Math.floor(cost*5/100))))
      assert.equal(attrs['Dead animals'],deceasedAnimal)
      assert.equal(attrs['Feed interval (blocks)'],undefined)
      assert.match(attrs['Automatic feeding'], /Shared pen stock.*hunger.*until collection.*critical health when idle.*rotates/)
      assert.equal(attrs['Feeder capacity (meals)'],undefined)
      assert.equal(attrs['Feeder capacity per pen (meals)'],48)
      assert.equal(attrs['Feeder unlock per pen (SEED)'],80)
      assert.match(attrs['Care basis'], /since adoption or last meal/)
      for (const climate of ['Plains','Coast','Highlands']) {
        const cycle = attrs[climate+' duration (blocks)']
        for(const [k,ticks] of Object.entries({hunger:9000,'production stop':18000,critical:540000,starvation:1296000}))
          assert.equal(attrs[climate+' '+k+' (ticks)'],cycle==='Unavailable'?cycle:ticks)
      }
    }
  }
})

test('prices and UTC caps follow the selected plan with independent tool prices', async () => {
  const data = sample()
  const { cropPrices,productPrices,toolPrices,limits } = await import('../scripts/economy-data.mjs')
  const s = draftPreview(data)
  assert.equal(s.totals.supplyCap,seed(240000))
  assert.equal(s.totals.reserve,seed(2000))
  for (const r of s.rows.filter(r=>r.c===5 || r.c===7)) {
    const price = (r.c===5 ? cropPrices : productPrices)[Number(r.id)%1000]
    const caps = limits[r.c]
    assert.deepEqual(r.price,{sale:seed(price.sale),buyback:seed(price.buyback),enabled:true,
      dailyUnits:String(caps.units),dailyBudget:seed(caps.budget),version:'1'})
    assert.equal(s.budgets[r.c],seed(caps.dailyCategoryBudget))
  }
  for (const r of s.rows.filter(r=>r.c>=11)) {
    assert.equal(r.price.sale,seed(toolPrices[r.id]))
    assert.equal(r.price.enabled,false)
  }
  data.plan.crops[0].buyback=123
  const wheat = draftPreview(data).rows.find(r=>r.key==='5-1-4000')
  assert.equal(wheat.price.buyback,seed(123))
  assert.equal(wheat.price.sale,seed(246))
})

const balancesAbi = {
  Genesis:['function setImageURI(address,uint256,string)','function imageURI(address,uint256) view returns (string)',
    'event ImageChanged(address indexed collection,uint256 indexed id,string uri)'],
  OfficialStore: ['function burnProduce(uint256,uint256,uint256,uint256)',
    'event ProduceBurned(uint256 indexed id,uint256 units,uint256 remaining)'],
  RoundPolicy:['function setSpeed(uint8,uint64)','function speed()','function speedRevision()'],
  Marketplace:['function setFee(uint256,uint64)','function FEE_BPS()','function feeRevision()'],
  NpcBoard:['function questTerms(uint256)','function setQuestTerms(uint256,uint16,uint16,uint64)','function setQuestScale(uint16,uint64)','function questScale()','function questRevision()'],
  Habitat: ['function petRevision() view returns (uint64)',
    'function spawnRule(uint8) view returns ((uint32,uint8,uint16,uint16,uint8,uint8,uint8,uint16,uint8,bool))',
    'function setSpawnRule(uint8,(uint32,uint8,uint16,uint16,uint8,uint8,uint8,uint16,uint8,bool),uint64)',
    'event SpawnRuleChanged(uint8 indexed species,uint64 indexed revision,(uint32,uint8,uint16,uint16,uint8,uint8,uint8,uint16,uint8,bool) rule)',
    'function scoutCooldown() view returns (uint16)','function setScoutCooldown(uint16,uint64)',
    'event ScoutCooldownChanged(uint64 indexed revision,uint16 ticks)',
    'function petOdds() view returns (uint256)','function petTuning() view returns (uint48)','function setPetTuning(uint256,uint48,uint64)',
    'function equipLimit() view returns (uint8)','function setEquipLimit(uint8,uint64)','event EquipLimitChanged(uint64,uint8)',
    'function repairPrice() view returns (uint256)','function setRepairPrice(uint256,uint64)',
    'event RepairPriceChanged(uint64 indexed revision,uint256 price)',
    'function petRule(uint8) view returns ((uint8,uint8,uint8,uint8),uint16,uint16,uint256)',
    'function setPetRule(uint8,(uint8,uint8,uint8,uint8),uint16,uint16,uint256,uint64)'],
  Wildlife: ['function disposalFee(uint8) view returns (uint256)','function clearDeadAnimalAt(uint8,uint8,uint256)'],
  FarmBalance: [
    'function paletteAt(uint8,uint64) view returns (uint112,uint168)','function setPalette(uint8,uint112,uint168,uint64)',
    'function balanceRevision() view returns (uint64)',
    'function weatherRevision()', 'function weights(uint8,uint8,uint256)', 'function productionRates(uint8,uint256)',
    'function setWeights(uint8,uint8,uint8,uint8,uint8,uint64)', 'function setProductionRates(uint8,uint16,uint16,uint64)',
    'function cropCare(uint8)', 'function setCropCare(uint8,uint16,uint16,uint16,uint8,uint64)',
    'function animalCare(uint8) view returns(uint32,uint32,uint32,uint32,uint16)',
    'function setAnimalCare(uint8,uint32,uint32,uint32,uint32,uint16,uint64)',
    'function feederPrice() view returns(uint32)', 'function setFeederPrice(uint32,uint64)',
    'function feedStock(address,uint8) view returns(uint16,uint256,uint8)',
    'function feederState(address,uint8,uint8) view returns(uint8,uint256,uint256)',
    'function withdrawFeed(uint8)',
    'event FeedStored(address indexed player,uint8 indexed slot,uint256 units)',
    'function disposalRule()', 'function setDisposalRule(uint16,uint16,uint16,uint64)',
    'function troughRule()', 'function setTroughRule(uint32,uint16,uint64)',
    'function wellRecovery()', 'function setWellRecovery(uint32,uint64)',
    'function expansion(bool,uint8)', 'function setExpansion(bool,uint8,uint256,uint256,uint64)',
    'function actionWear(uint256)', 'function setActionWear(uint256,uint16,uint64)',
    'function starterCounts() view returns(uint8,uint8,uint8)', 'function setStarterCounts(uint8,uint8,uint8,uint64)',
    'function encounterRate()', 'function setEncounterRate(uint16,uint64)',
    'function cropRule(uint8) view returns ((uint32,uint16,uint16,uint8,uint8,uint8,uint8),uint8)',
    'function breedRule(uint8) view returns ((uint16,uint16,uint8,uint8,uint8,uint8,uint8,uint8),uint16,uint8)',
    'function setCropRule(uint8,(uint32,uint16,uint16,uint8,uint8,uint8,uint8),uint8,uint64)',
    'function setBreedRule(uint8,(uint16,uint16,uint8,uint8,uint8,uint8,uint8,uint8),uint16,uint8,uint64)',
  ],
  TalentLogic: [
    'function itemRevision() view returns (uint64)','function effectBps(uint256) view returns (uint16)',
    'function fill(uint256) view returns (uint16,uint8)','function durability(uint256) view returns (uint32)',
    'function materialCost(uint256) view returns (uint16)','function setEffectBps(uint256,uint16,uint64)',
    'function setFill(uint256,uint16,uint8,uint64)','function setDurability(uint256,uint32,uint64)',
    'function setMaterialCost(uint256,uint16,uint64)',
  ],
}

test('RC7 refuses stale catalogs without feeding, stock retirement, full balance, item and livestock methods',()=>{
  const rows=sample().rows, abi=balancesAbi
  const animalMethods=[
    'function animalTerms(uint8) view returns(uint16[4],uint16,uint32,uint64,uint256,uint256)',
    'function setAnimalTerms(uint8,uint16[4],uint16,uint32,uint64)',
    'event AnimalTermsChanged(uint8 indexed breed,uint16[4] rates,uint16 units,uint32 budget,uint64 version)',
    'event AnimalRepurchased(address indexed player,uint256 indexed id,uint8 indexed breed,uint8 grade,uint256 amount,uint64 version)',
    'function setBudgetChecked(uint8,uint256,uint256)',
  ]
  const checkAnimals=methods=>requireReleaseCatalog({abi:{...abi,OfficialStore:[...abi.OfficialStore,...methods]},rows})
  assert.doesNotThrow(()=>checkAnimals(animalMethods))
  for(const missing of animalMethods)assert.throws(()=>checkAnimals(animalMethods.filter(x=>x!==missing)),/动物收购接口/)
  assert.throws(()=>checkAnimals(animalMethods.map(x=>x.replace('uint16[4]','uint16[]'))),/动物收购接口/)
  const lifespan=[
    'function setMaxLifespan(uint256,uint32,uint64)',
    'function maxLifespan(uint256) view returns(uint32)',
    'function lifespanRevision() view returns(uint64)',
    'event MaxLifespanChanged(uint256 indexed tokenId,uint64 indexed revision,uint32 ticks)',
  ]
  const checkLife=methods=>requireReleaseCatalog({abi:{...abi,RoundPolicy:[...abi.RoundPolicy,...methods]},rows})
  assert.doesNotThrow(()=>checkLife(lifespan))
  for (const missing of lifespan)
    assert.throws(()=>checkLife(lifespan.filter(f=>f!==missing)),/极限寿命/)
  assert.throws(()=>checkLife(lifespan.map(f=>f.replace('indexed revision','revision'))),/极限寿命/)
  assert.doesNotThrow(()=>requireReleaseCatalog({abi,rows}))
  for (const [method,legacy] of [
    ['function animalCare(', 'function animalCare(uint8) view returns(uint32,uint32)'],
    ['function setAnimalCare(', 'function setAnimalCare(uint8,uint32,uint32,uint64)'],
    ['function feederPrice(', 'function feederPrice() view returns(uint256)'],
    ['function feedStock(', 'function feedStock(address,uint8) view returns(uint16,uint256)'],
    ['function feederState(', 'function feederState(address,uint8,uint8) view returns(uint8,uint256,uint16,uint256)'],
    ['function withdrawFeed(', 'function withdrawFeed(uint8,uint8)'],
    ['event FeedStored(', 'event FeedStored(address indexed player,uint8 indexed slot,uint8 indexed position,uint256 units)'],
    ['function feederState(', 'function feederState(address,uint8,uint8) view returns(uint8,uint256,uint16,uint256,bool)'],
    ['event FeedStored(', 'event FeedStored(address indexed player,uint8 indexed slot,uint8 indexed position,uint256 units,bool conserve)'],
    ['function setFeederPrice(', 'function setFeederPrice(uint256,uint64)'],
  ]) {
    const FarmBalance=abi.FarmBalance.map(f=>f.startsWith(method)?legacy:f)
    assert.throws(()=>requireReleaseCatalog({abi:{...abi,FarmBalance},rows}),/RC7/)
  }
  for (const [key, methods] of Object.entries(abi))
    for (const missing of methods)
      assert.throws(()=>requireReleaseCatalog({abi:{...abi,[key]:methods.filter(f=>f!==missing)},rows}),/RC7/)
  assert.throws(()=>requireReleaseCatalog({abi,rows:rows.filter(r=>r.id!==7006)}),/RC7/)
})

test('farm rules retain the Genesis record, validate all 27 defaults, pin revisions and preserve at least one habitat',()=>{
  const data=sample(),s=draftPreview(data)
  const original=structuredClone(data.plan)
  for (const crop of [true,false]) for(let i=0;i<(crop?16:11);i++) {
    const x=farmRule(s,crop,i)
    validateFarmRule(crop,x,x,s.plan.can.uses)
    assert.throws(()=>farmChange(s,crop,i,x),/没有变化/)
  }
  const wheat=farmRule(s,true,0)
  assert.deepEqual(farmStats(true,wheat)[0], {duration:'60:00',care:'15:00'})
  assert.equal(farmStats(false,farmRule(s,false,10))[2].care,'77.1%')
  const chicken=farmRule(s,false,0)
  const change=farmChange(s,true,0,{...wheat,seedCost:10,units:3,water:3})
  const old=farmChange(s,false,0,{...chicken,units:2})
  applyDemo(s,change)
  assert.equal(s.plan.crops[0].seedCost,10)
  assert.equal(s.cropWater[0],3)
  assert.equal(s.plan.crops[0].water,undefined)
  assert.throws(()=>applyDemo(s,old),/版本/)
  const next=farmChange(s,false,0,{...chicken,units:2,thirst:17})
  applyDemo(s,next)
  assert.equal(s.breedUnits[0],2)
  assert.equal(s.plan.thirst[0],17)
  assert.equal(s.balanceRevision,'2')
  assert.deepEqual(data.plan,original)
  for(const patch of [{water:4},{water:0},{plains:0,coast:0,highlands:0},{buyback:123},{units:0},{units:256},{baseBlocks:100},{seedCost:4}])
    assert.throws(()=>farmChange(s,true,0,{...wheat,...patch}))
  for(const patch of [{units:21},{food:16},{amount:0},{thirst:7},{thirst:500},{feedHours:1},{blocks:900}])
    assert.throws(()=>farmChange(s,false,0,{...chicken,...patch}))
  const ice=farmRule(s,true,14)
  assert.doesNotThrow(()=>farmChange(s,true,14,{...ice,plains:8}))
  assert.throws(()=>farmChange(s,false,0,{...chicken,plains:0,coast:0,highlands:0}),/适用地区/)
})

test('item rules have an independent version and update effects, durability, fills and recipe previews',async()=>{
  const data=sample(),s=draftPreview(data)
  const original=structuredClone(data.plan)
  const bump=(method,id,...values)=>itemChange(s,method,id,values)
  const stale=bump('setDurability',7006,90)
  applyDemo(s,bump('setEffectBps',7002,0))
  assert.equal(s.plan.wateringBps,0)
  assert.throws(()=>applyDemo(s,stale),/版本/)
  applyDemo(s,bump('setFill',7002,200,6))
  assert.deepEqual(s.plan.can,{costBps:200,uses:6})
  applyDemo(s,bump('setDurability',7006,80))
  assert.equal(s.durability[7006],80)
  applyDemo(s,bump('setMaterialCost',4000,0))
  applyDemo(s,bump('setMaterialCost',4001,3))
  const feed=s.rows.find(r=>r.key==='10-1-7001')
  const {doc}=await metadata(s,feed,{attributes:[]})
  assert.equal(doc.attributes.find(a=>a.trait_type==='Recipe').value,'3 x Farm #4001 or 1 x Farm #4004')
  assert.ok(mechanics(s,feed).facts.some(([k,v])=>k==='合成配方' && v.includes('胡萝卜 × 3')))
  assert.equal(s.balanceRevision,'0')
  assert.equal(s.itemRevision,'5')
  assert.deepEqual(data.plan,original)
  for(const args of [
    ['setEffectBps',7001,10000],['setEffectBps',7003,0],['setFill',7002,100,2],
    ['setFill',7002,100,7],['setFill',7003,100,11],['setDurability',7004,54],
    ['setDurability',7005,0],['setMaterialCost',5001,3],['setMaterialCost',4001,-1],
  ]) assert.throws(()=>bump(...args))
})

test('species-specific Scout gates work without a tier prefix and serialize identically across generations',async()=>{
  const data=sample(), s=draftPreview(data)
  assert.deepEqual([1,6,11].map(n=>s.spawnRules[n].harvests),[10,8,6])
  assert.deepEqual([5,10,15].map(n=>s.spawnRules[n].matureCrop),[15,10,14])
  assert.deepEqual([1,2,3,4,5].map(n=>s.petRules[n].window),[900,600,450,450,450])
  const before=structuredClone(s.spawnRules[5])
  assert.throws(()=>spawnChange(s,0,before))
  assert.throws(()=>spawnChange(s,16,before))
  assert.throws(()=>spawnChange(s,5,before),/没有变化/)
  for(const patch of [{harvests:-1},{harvests:1000001},{kinds:10},{phases:4096},{clearPhases:4096},
    {phases:0,clearPhases:0},{seasons:0},{seasons:16},{weather:0},{weather:16},{enabled:1},
    {weight:0},{weight:10001},{maxFeeds:0},{maxFeeds:6},{matureCrop:16},{matureCrop:256},{matureCrop:1.5}])
    assert.throws(()=>spawnChange(s,5,{...before,...patch}),undefined,JSON.stringify(patch))
  const next={harvests:0,kinds:0,phases:0,clearPhases:3,seasons:2,weather:1,
    matureCrop:255,weight:10000,maxFeeds:5,enabled:true}
  const edit=spawnChange(s,5,next), stale=worldChange(s,'scoutCooldown',[310])
  assert.deepEqual(edit.args,[5,next,'0'])
  applyDemo(s,edit)
  assert.throws(()=>applyDemo(s,stale),/版本/)
  assert.deepEqual(s.spawnRules[5],next)
  assert.deepEqual(s.spawnRules[4],initialSpawnRule(4))
  const r=s.rows.find(x=>x.c===3&&x.variant===5)
  assert.equal(provenance(data,s,r,false),'已调整')
  assert.match(JSON.stringify(mechanics(s,r)),/雨后转晴/)
  for (const row of [r,{...r,id:'1',g:2}]) {
    const {doc}=await metadata(s,row,{attributes:[]})
    const attrs=Object.fromEntries(doc.attributes.map(a=>[a.trait_type,a.value]))
    assert.equal(attrs['Scout hours'],'None')
    assert.match(attrs['After-rain bonus hours'],/06:00–10:00/)
    assert.equal(attrs.Seasons,'Summer')
    assert.equal(attrs.Weather,'Clear')
    assert.equal(attrs['Mature crop'],'None')
    assert.equal(attrs['Encounter weight'],10000)
    assert.equal(attrs['Max feed attempts'],5)
    assert.equal(attrs['Visit (ticks)'],450)
    assert.deepEqual((await metadata(s,row,doc)).diff,[])
  }
  assert.equal(spawnWarnings(s,5,next).length,0)
  assert.match(spawnWarnings(s,5,{...next,weather:2}).join(''),/雨后/)
  assert.match(spawnWarnings(s,10,{...before,weather:8}).join(''),/季节与天气/)
  assert.match(spawnWarnings(s,15,{...before,enabled:false}).join(''),/关闭/)
  const cooldown=worldChange(s,'scoutCooldown',[550])
  applyDemo(s,cooldown)
  assert.deepEqual(s.world.scoutCooldown,[550])
  assert.equal(s.petRevision,'2')
  assert.throws(()=>applyDemo(s,edit),/版本/)
})

test('every Habitat read is pinned to one block and cannot fall back to a draft if one call fails',async()=>{
  const s=draftPreview(sample()), at={blockTag:998}
  const pin=(tag,v)=>{assert.equal(tag,at);return v}
  const habitat={
    petRevision:t=>pin(t,12n),
    petRule:(i,t)=>pin(t,[{crop:1,units:5,extra:0,extraUnits:0},450n,5500n,10n**18n]),
    spawnRule:(i,t)=>pin(t,Object.values({...initialSpawnRule(i),weight:i+20})),
  }
  await readPetRules(s,habitat,at)
  for(let i=1;i<=15;i++)assert.equal(s.spawnRules[i].weight,i+20)
  assert.equal(s.petRevision,'12')
  await assert.rejects(readPetRules(s,{...habitat,spawnRule:()=>{throw Error('missing gate')}},at),/missing gate/)
})

test('each species has independent live terms and protects its food combination and legacy quote',()=>{
  const s=draftPreview(sample())
  const pet=s.rows.find(r=>r.key==='3-1-5')
  assert.equal(s.petRules[5].extra,14)
  const edit=petChange(s,5,{...s.petRules[5],chance:750,window:155,price:60000})
  assert.equal(edit.args[4],seed(60000))
  applyDemo(s,edit)
  assert.equal(s.petRevision,'1')
  assert.equal(s.petRules[10].chance,1000)
  assert.match(JSON.stringify(mechanics(s,pet)),/7.5%/)
  assert.throws(()=>applyDemo(s,edit),/版本/)
  for(const patch of [{crop:14},{extra:15},{price:0},{price:1.5},{window:65536},{chance:10001},{units:0}])
    assert.throws(()=>petChange(s,5,{...s.petRules[5],...patch}))
})

test('pinned operating reads include every rule, reject failures and never change launch values',async()=>{
  const data=sample(), s=initial(data), at={blockTag:879}
  const pin=(tag,v)=>{assert.equal(tag,at);return v}
  const farm={
    balanceRevision:t=>pin(t,9n),
    cropRule:(i,t)=>pin(t,[{...data.plan.crops[i],seedCost:123n},2n]),
    breedRule:(i,t)=>pin(t,[data.plan.breeds[i],19n,2n]),
  }
  const items={
    itemRevision:t=>pin(t,7n),effectBps:(id,t)=>pin(t,400n),fill:(id,t)=>pin(t,[200n,3n]),
    durability:(id,t)=>pin(t,50n),materialCost:(id,t)=>pin(t,4n),
  }
  await Promise.all([readFarmRules(s,farm,at),readItemRules(s,items,at)])
  assert.equal(s.balanceRevision,'9')
  assert.equal(s.itemRevision,'7')
  assert.ok(s.plan.crops.every(x=>x.seedCost===123))
  assert.equal(data.plan.crops[0].seedCost,5)
  assert.equal(s.plan.thirst[10],19)
  assert.equal(s.breedUnits[10],2)
  assert.equal(s.plan.wateringBps,400)
  assert.equal(s.durability[7006],50)
  assert.equal(s.materialCost[6010],4)
  assert.equal(Object.keys(s.materialCost).length,27)
  await assert.rejects(readFarmRules(s,{...farm,breedRule:()=>{throw Error('read failure')}},at),/read failure/)
})

test('disposal follows the configured breed cost, including rounding and limits, without using shop prices',async()=>{
  const s=draftPreview(sample())
  const animal=s.rows.find(r=>r.key==='6-1-5000')
  animal.price.sale=seed(500)
  for (const [cost,expected] of [[5,2],[59,2],[60,3],[99,4],[119,5],[199,9],[200,10],[65535,10]]) {
    s.plan.breeds[0].cost=cost
    const {doc}=await metadata(s,animal,{attributes:[]})
    assert.equal(doc.attributes.find(a=>a.trait_type==='Disposal fee (SEED)').value,expected)
    assert.ok(mechanics(s,animal).facts.some(([name,text])=>name==='死亡清理费'&&text.startsWith(expected+' SEED')))
  }
})

test('same-design ERC-721s retain independent listings, owners and withdrawal history across vaults',()=>{
  const s=initial(sample())
  const token='event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)'
  const contracts={
    Farms:{interface:new Interface([token])},Animals:{interface:new Interface([token])},
    OfficialStore:{interface:new Interface(['event Listed(address indexed asset,uint256 indexed id,uint256 listed)'])},
    Treasury:{interface:new Interface(['event AssetWithdrawn(address indexed token,address indexed recipient,uint256 indexed id,uint256 amount,bool unique)'])},
  }
  const addresses=Object.fromEntries(Object.keys(contracts).map((name,i)=>[name,'0x'+String(i+1).padStart(40,'0')]))
  const {Farms,Animals,OfficialStore,Treasury}=addresses
  const log=(name,event,...args)=>({address:addresses[name],...contracts[name].interface.encodeEventLog(event,args)})
  const other=4n,user='0x'+'19'.repeat(20)
  indexEvents(s,[
    log('Farms','Transfer',ZeroAddress,OfficialStore,1),
    log('Farms','Transfer',ZeroAddress,Treasury,other),
    log('OfficialStore','Listed',Farms,1,1),
    log('Animals','Transfer',ZeroAddress,user,19),
    log('Animals','Transfer',user,Treasury,19),
    log('Farms','Transfer',Treasury,user,other),
    log('Treasury','AssetWithdrawn',Farms,user,other,1,true),
    log('Animals','Transfer',Treasury,user,19),
    log('Treasury','AssetWithdrawn',Animals,user,19,1,true),
  ],contracts,addresses,{Farms:{1:1n,[other]:1n}})
  const row=s.rows.find(r=>r.key==='2-1-1')
  assert.equal(row.issued,'2')
  assert.deepEqual(row.tokens,['1',String(other)])
  assert.deepEqual(row.inventory,{1:'1'})
  assert.equal(row.vaults.Treasury[other],'0')
  assert.deepEqual(row.listed,{1:'1'})
  assert.equal(s.history.filter(e=>e.cash).length,2)
  assert.deepEqual(s.livestock.Treasury,{})
})

test('pool outflows and payment transfers are indexed once, retaining full property serials',()=>{
  const s=initial(sample())
  const address=n=>'0x'+String(n).padStart(40,'0')
  const a={Farms:address(1),WishingPool:address(2),Treasury:address(3),USDC:address(4)}
  const c={
    Farms:{interface:new Interface(['event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)'])},
    WishingPool:{interface:new Interface(wishingAbi)},
    USDC:{interface:new Interface(['event Transfer(address indexed from,address indexed to,uint256 amount)'])},
  }
  const event=(role,name,...args)=>({address:a[role],...c[role].interface.encodeEventLog(name,args)})
  const farm=0n
  indexEvents(s,[
    event('Farms','Transfer',ZeroAddress,a.WishingPool,farm),
    event('Farms','Transfer',ZeroAddress,a.WishingPool,2n),
    event('WishingPool','Withdrawn',a.Farms,a.Treasury,farm,1),
    event('Farms','Transfer',a.WishingPool,a.Treasury,farm),
    event('WishingPool','Withdrawn',a.USDC,address(6),0,250000),
    event('USDC','Transfer',a.WishingPool,address(6),250000),
  ],c,a,{Farms:{[farm]:2n,2:2n}})
  const row=s.rows.find(r=>r.key==='2-1-2')
  assert.equal(s.wishingPool,true)
  assert.equal(row.issued,'2')
  assert.deepEqual(row.vaults,{WishingPool:{2:'1',[farm]:'0'},Treasury:{[farm]:'1'}})
  assert.equal(s.history.filter(e=>e.cash).length,2)
  assert.ok(s.history.some(e=>e.label.includes('#'+farm+' × 1')))
  assert.ok(s.history.some(e=>e.label.includes('USDC × 0.25')))
})

test('first equip, naming and planting have independent histories with no cash flow',async()=>{
  const {drawAbi}=await import('./draw.mjs')
  const interfaces={PaidDraw:{interface:new Interface(drawAbi)}},draw='0x'+'1'.repeat(40),alice='0x'+'2'.repeat(40),bob='0x'+'3'.repeat(40)
  const event=(name,...args)=>({address:draw,...interfaces.PaidDraw.interface.encodeEventLog(name,args)})
  const s=initial(sample())
  indexEvents(s,[event('FirstEquipped',alice,0),event('StarterUsed',alice,0,9,0,5),
    event('CharacterRenamed',alice,0,'Aqua'),event('FirstEquipped',bob,7)],interfaces,{PaidDraw:draw})
  assert.equal(s.starterUses,1)
  assert.deepEqual(s.equippedCharacters,{0:true,7:true})
  assert.equal(s.history.filter(e=>e.cash).length,0)
  assert.match(s.history[0].label,/#7/)
  assert.match(s.history[2].label,/剩余 5 次/)
  assert.equal(s.characterNames[0],'Aqua')
  const {doc}=await metadata(s,s.rows[0],{name:'Aqua',attributes:[]})
  assert.deepEqual(doc.attributes.slice(-5).map(t=>t.value),['Yes','Aqua','Yes','Named',0])
})

test('paid renames update the same token while name counts and treasury receipts remain separate',async()=>{
  const {drawAbi,renameCost,renameValue}=await import('./draw.mjs')
  const abi=new Interface(drawAbi),draw='0x'+'1'.repeat(40),alice='0x'+'2'.repeat(40)
  const event=(name,...args)=>({address:draw,...abi.encodeEventLog(name,args)})
  const s=initial(sample())
  indexEvents(s,[event('CharacterRenamed',alice,0,'Aqua'),event('RenameFeeChanged',seed(75)),
    event('RenamePaid',alice,0,seed(75)),event('CharacterRenamed',alice,0,'River7')],
    {PaidDraw:{interface:abi}},{PaidDraw:draw})
  assert.deepEqual(s.renameStats,{named:1,paid:1,income:seed(75)})
  assert.equal(s.characterNames[0],'River7')
  assert.equal(s.history.filter(e=>e.cash).length,0)
  for(const f of [0,1,10000])assert.equal(renameValue(renameCost(f)),f)
  for(const f of [-1,0.5,'1e2',10001])assert.throws(()=>renameCost(f))
  assert.throws(()=>renameValue(1n))
  assert.equal(s.history[1].event,'RenamePaid')
})
