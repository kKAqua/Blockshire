import {bindUnlocks,unlockHash} from './unlock-catalog.mjs'
import {checkUnlock,recordUnlock} from './unlock-admin.mjs'
import {bindGateway,policyChange} from './game-session-admin.mjs'
import {gateway,gatewayHash} from './game-session-config.mjs'
import {readCatalog,registration,labelEditions} from './catalog-read.mjs'
import {shopId} from './catalog-codec.mjs'
import {adminSession} from './mail.mjs'
import {createSocial} from './social.mjs'
import {demandArgs,readFiscal,policyState,villageAbi,mealNames,vitalityArgs,beerArgs} from './fiscal.mjs'
// No arbitrary contract calls or keys. A verified manifest and the app's own ABI
// identify allowed destinations. The target contracts always enforce permissions.
import { checkTargets, confirmWalletTx } from './wallet-check.mjs?v=usdc1'
import {readDraw,weightsFor,batchArgs,caps,drawAbi,renameValue} from './draw.mjs'
import {checkFarmUnlock} from './farm-unlocks.mjs'
import { rosterAbi, farmLimits, farmName, regrowthArgs } from './farm-roster.mjs'
import { BrowserProvider, Contract, ZeroAddress, formatUnits, AbiCoder, keccak256, getAddress, getCreateAddress, zeroPadValue, id as topicHash } from 'ethers'
import { verifyLive, validGenesisReceipt, network, check, physicalRoles, circleUSDC } from '../scripts/deploy-core.mjs?v=usdc1'
import {
  initial, animalTermsArgs, animalStages, units, decimal,
  holders,custody,withdrawalMethods,custodyUnits,
  itemEffects, waterTools, materialIds,
  design,
  uid,
  key,
  groups,
  managed,
  pauseModules,
  vaults,
  identity,
  unique,
  ll,
  readable,
  addr,
} from './model.mjs?v=usdc1'
import { allFields, effectIds } from '../scripts/talents.mjs?v=tv1'

import { unpackPalette, readWorld, worldMethods, revisionFor } from './world.mjs?v=usdc1'
import { decodeSpawnRule } from './spawn.mjs?v=pet5'
// Discovered only from a verified Genesis. Most releases leave this address
// unset. Unbound games need neither a manifest entry nor a dummy contract.
export const wishingAbi=[
  'function wardrobe() view returns(address)', 'function furniture() view returns(address)',
  'function checkOutflow(address asset,uint256 token,uint256 units) view',
  'function game() view returns(address)','function home() view returns(address)',
  'function store() view returns(address)','function seed() view returns(address)',
  'function assigned(address asset,uint256 id) view returns(uint256)',
  'function escrowedSeed() view returns(uint256)',
  'function withdraw(address token,address recipient,uint256 amount)',
  'function withdraw721(address token,address recipient,uint256 id)',
  'function withdraw1155(address token,address recipient,uint256 id,uint256 amount)',
  'event Withdrawn(address indexed token,address indexed recipient,uint256 id,uint256 amount)',
]
const boutiqueRoles=['Apparel','Furniture']
export const isBoutique=name=>boutiqueRoles.includes(name)
export function boutiqueFor(id){
  if(!Number.isInteger(id))return null
  if(id>=1&&id<=355)return 'Apparel'
  return id>=1001&&id<=1255?'Furniture':null
}

// Discover both contracts together at one pinned block. Only layouts and
// bindings may change after the immutable round connections are installed.
export async function verifyBoutiques(c,addresses,data,provider,Reader=Contract){
  const pool=addresses.WishingPool
  const blockTag=await provider.getBlockNumber(),at={blockTag}
  const [registered,apparel,furniture,wearables,props]=await Promise.all([
    c.Genesis.wishingPool(at),c.GenesisCharacters.wardrobe(at),c.Houses.furniture(at),
    c.WishingPool.wardrobe(at),c.WishingPool.furniture(at)
  ])
  check(registered===pool&&apparel===wearables&&furniture===props&&apparel!==furniture,
    '本轮服饰或家具未正确绑定，请核对角色与房屋合约')
  // Apparel is the pool's first CREATE. Furniture is deployed independently
  // and pinned by both House and pool links, its runtime hash and its round.
  const pairs=await Promise.all(boutiqueRoles.map(async key=>{
    const outfit=key==='Apparel',address=outfit?apparel:furniture,spec=outfit?data.apparel:data.furniture
    check(address!==ZeroAddress&&(!outfit||address===getCreateAddress({from:pool,nonce:1}))&&
      ((!c[key]&&!addresses[key])||addresses[key]===address),
      key+' 地址与本轮许愿池不符')
    const contract=new Reader(address,spec.abi,provider)
    const [code,game,parent]=await Promise.all([
      provider.getCode(address,blockTag),contract.game(at),outfit?contract.characters(at):contract.houses(at)
    ])
    check(code!=='0x'&&keccak256(code)===spec.codeHash&&game===addresses.Genesis&&
      parent===addresses[outfit?'GenesisCharacters':'Houses'],key+' 版本或所属轮次不符')
    return [key,contract]
  }))
  physicalRoles({...addresses,Apparel:apparel,Furniture:furniture})
  return Object.fromEntries(pairs)
}
const allowed = {
  UnlockCatalog: ['create','setTerms','grant'],
  GameSessions: ['setPolicy'],
  AttributeRegistry: [
    'setGeneration',
    'setDesignCapacity',
    'registerCharacter',
    'registerPet',
    'registerItem',
  ],
  Homestead: ['registerPropertyWithBonuses','grantUnlock'],
  FarmRoster: ['setLimits','nameFarm','setRegrowth'],
  PaidDraw: ['setRenameFee','openBatch','setWeights','closeBatch'],
  Habitat: ['setPetRule','setSpawnRule','setScoutCooldown','setEquipLimit','setPetTuning','setRepairPrice'],
  FarmBalance: ['setPalette','setCropRule', 'setBreedRule',...worldMethods],
  TalentLogic: ['setEffectBps', 'setFill', 'setDurability', 'setMaterialCost'],
  TalentBook: ['editRaceChecked', 'editDesignChecked'],
  MintController: ['configureChecked', 'mintStock'],
  DesignCatalog: ['register'],
  Apparel: ['mint','configure'],
  Furniture: ['mint','configure'],
  OfficialStore: [...withdrawalMethods,'listChecked', 'burnProduce', 'setPriceChecked', 'setBudgetChecked','setAnimalTerms'],
  NpcBoard: ['addNpc', 'editNpc', 'removeNpc', 'setBudgets', 'setQuestScale', 'setQuestTerms'],
  RoundPolicy: ['setPaused','setSpeed','setWishLimits','setMaxLifespan'],
  Marketplace: ['setFee'],
  Genesis: ['setBaseURI', 'setImageURI', 'setPrice'],
  VillageEconomy:['setDemandRules','setBeerRules','setMeal','setSeasonRule','setWeights','setVitalityRules'],
  MonetaryPolicy:['fundEvent','configure','setKitchen','setConsumption','settle','withdrawOperations','queueReserve','cancelReserve','releaseReserve'],
  Treasury: withdrawalMethods, BuybackTreasury: withdrawalMethods, WishingPool:withdrawalMethods,
  ...Object.fromEntries(vaults.map((k) => [k, ['forward',...withdrawalMethods]])),
}
const role = (target) => target==='GameSessions'?target:
  ['VillageEconomy','MonetaryPolicy'].includes(target) ? 'MonetaryPolicy' : ['PaidDraw','RoundPolicy','Genesis','Apparel','Furniture','DesignCatalog'].includes(target) ? 'Genesis' : target === 'Treasury' ? 'Treasury' : 'Homestead'
const plain = (x) => JSON.parse(readable(x.toObject(true)))
const hash = (types, args) => keccak256(AbiCoder.defaultAbiCoder().encode(types, args))
const isZero = (x) => x === ZeroAddress
const tokenKey = (asset, id) => asset + '/' + id
const add = (x, n) => String(BigInt(x || 0) + BigInt(n))

// Restrict scans to contracts created for the selected round. Split requests when
// an RPC enforces shorter ranges. Never display a partial result as the full supply.
async function scan(provider, addresses, from, to, topics) {
  const result = []
  let range = 10000
  while (from <= to) {
    const end = Math.min(to, from + range - 1)
    try {
      const logs = await provider.getLogs({ address: addresses, fromBlock: from, toBlock: end, topics })
      result.push(...logs)
      from = end + 1
    } catch (err) {
      if (range <= 1) throw err
      range = Math.floor(range / 2)
    }
  }
  return result
}
// Circle USDC is shared by every application on the test network. Query
// only transfers to or from this round's custodians and count internal moves once.
export async function usdcTransfers(provider,a,from,to) {
  const holders=[...new Set(['Treasury','BuybackTreasury','OfficialStore','WishingPool',...vaults]
    .filter(k=>a[k]).map(k=>zeroPadValue(a[k],32).toLowerCase()))]
  check(holders.length>0 && a.USDC,'缺少本轮 USDC 或金库地址')
  const transfer=topicHash('Transfer(address,address,uint256)')
  const [outgoing,incoming]=await Promise.all([
    scan(provider,a.USDC,from,to,[transfer,holders]),
    scan(provider,a.USDC,from,to,[transfer,null,holders]),
  ])
  return outgoing.concat(incoming.filter(log=>!holders.includes(log.topics[1].toLowerCase())))
}

export async function readActivation(c,a,at) {
  const [currency,other,decimals,quote,balance]=await Promise.all([
    c.Genesis.paymentTokens(0,at), c.Genesis.paymentTokens(1,at), c.USDC.decimals(at),
    c.Genesis.quotes(a.USDC,at), c.USDC.balanceOf(a.Treasury,at),
  ])
  check(getAddress(currency)===addr(a.USDC) && other===ZeroAddress && decimals===6n,'激活币种或 USDC 精度与本轮不符')
  return {price:String(quote.price),balance:formatUnits(balance,6)}
}

import {propertyHistory} from './property-ids.mjs'
export function indexEvents(s, logs, contracts, addresses, designs={}) {
  // One balance per physical holder, regardless of manifest key order.
  const physical = physicalRoles(addresses)
  const byAddress = Object.fromEntries(physical.map(n => [ll(addresses[n]), n]))
  s.vaultRoles = vaults.filter(n => physical.includes(n))
  s.livestock={}
  s.wishingPool=!!addresses.WishingPool
  if(addresses.Apparel||addresses.Furniture)s.boutiqueIssued={Apparel:{},Furniture:{}}
  if(addresses.VillageEconomy)s.dishSales=mealNames.map(()=>({count:'0',sales:'0',cost:'0'}))
  if(addresses.VillageEconomy)s.activityStats={sleeps:0,work:Array(6).fill(0),brewWheat:'0'}
  if(addresses.PaidDraw){
    s.starterUses=0
    s.renameStats={named:0,paid:0,income:'0'}
    s.equippedCharacters={}
    s.characterNames={}
  }
  const custodians=holders(s)
  // A merged address may emit events from both interfaces. Resolve the
  // logical source by topic before parsing, so each log is applied once.
  const eventRoles = new Map()
  for (const [role, names] of [
    ['RoundPolicy', ['SpeedChanged', 'PauseChanged', 'WishLimitsChanged', 'MaxLifespanChanged']],
    ['GenesisPlan', ['Prepared', 'Finalized']],
  ]) {
    if (!addresses[role] || physical.includes(role)) continue
    for (const name of names) {
      const event = contracts[role].interface.getEvent(name)
      if (event) eventRoles.set(ll(addresses[role]) + '/' + event.topicHash, role)
    }
  }
  const rows = new Map(s.rows.map((r) => [r.key, r])),
    ids = new Map(),
    changes = [],
    moves = []
  const byDesign = new Map(s.rows.map((r) => [key(r), r]))
  // Only the row lookup uses a design. Ownership and listings retain the token ID.
  const token = (asset,id) => ids.get(tokenKey(asset,
    [groups[1],groups[2]].includes(asset)?designs[asset]?.[id]:id))
  for (const r of s.rows) if (!unique(r.c)||[1,2].includes(r.c)) ids.set(tokenKey(r.collection, r.id), r)
  // #6100 is issued directly by the brewery. It has a supply and can enter
  // custody, but has no Genesis sale preset or livestock-product pool.
  if(addresses.VillageEconomy&&addresses.Farm){
    s.beerStock=design(7,1,6100,undefined,100,{zh:'小麦啤酒',name:'Wheat Beer'})
    ids.set(tokenKey('Farm',6100),s.beerStock)
  }
  // Index physical use independently of ERC-1155 burn logs. Each Closed
  // terminates one settlement, including a day without any ingredient use.
  let used={kitchen:{},village:{}}
  for (const log of logs) {
    const contract = eventRoles.get(ll(log.address) + '/' + log.topics[0]) ?? byAddress[ll(log.address)],
      event = contracts[contract].interface.parseLog(log)
    // Marketplace.Listed is a player order. Only OfficialStore.Listed can
    // modify the official inventory, even though both events share a name.
    if (!event || (contract==='Marketplace' && event.name!=='FeeChanged')) continue
    const { args: a, name } = event
    // Cosmetic balances are never market inventory or wishing-pool prizes.
    // Include both starter sets and individual issues in the edition totals.
    if(isBoutique(contract)){
      if(!['TransferSingle','TransferBatch'].includes(name)||!isZero(a[1]))continue
      const ids=name==='TransferSingle'?[a[3]]:a[3]
      const quantities=name==='TransferSingle'?[a[4]]:a[4]
      ids.forEach((id,i)=>{
        check(boutiqueFor(Number(id))===contract,'发行记录与集合不匹配')
        const counts=s.boutiqueIssued[contract]
        counts[id]=add(counts[id],quantities[i])
        s.history.push({contract,event:name,block:log.blockNumber,tx:log.transactionHash,
          item:Number(id),recipient:a[2],quantity:String(quantities[i]),operator:a[0],
          label:contract+' 发行 · #'+id+' × '+quantities[i]+' → '+a[2],detail:readable(a.toObject(true))})
      })
      continue
    }
    if(contract==='VillageEconomy'){
      if(name==='MealSold'){
        const row=s.dishSales[Number(a[1])]
        if(row){
          row.count=String(BigInt(row.count)+1n)
          row.sales=String(BigInt(row.sales)+a[2])
          row.cost=String(BigInt(row.cost)+a[3])
        }
      }
      // The recipe may have changed between batches. Sum the actual wheat debits.
      if(name==='Brewed')s.activityStats.brewWheat=String(BigInt(s.activityStats.brewWheat)+a[2])
      if(name==='Rested'&&a[2])s.activityStats.sleeps++
      if(name==='Activity'){
        if(a[1]<6n)s.activityStats.work[Number(a[1])]++
        // Avoid placing each tile watered in the admin change list.
        continue
      }
    }
    if (name === 'Registered') {
      const c = Number(a[0]),
        g = Number(a[1]),
        id = String(a[2])
      if (g === 1) continue
      const r = design(c, g, id, plain(a[4]), Number(a[3]))
      if (rows.has(r.key)) throw Error('重复的款式登记')
      s.rows.push(r)
      rows.set(r.key, r)
      byDesign.set(key(r), r)
      if (!unique(c)||[1,2].includes(c)) ids.set(tokenKey(r.collection, id), r)
    }
    if (name === 'CharacterBound') ids.set(tokenKey('GenesisCharacters', a[0]), rows.get(uid(0, a[1], a[2])))
    if (name === 'Tamed' && a[3] === 1n) ids.set(tokenKey('Wildlife', a[1]), rows.get(uid(3, 1, a[2])))
    if (contract === 'MintController' && name === 'Issued') {
      const r = byDesign.get(a[0])
      if (r && [0,3].includes(r.c)) ids.set(tokenKey(r.collection, a[2]), r)
    }
    if (name === 'PropertyRegistered') {
      const r = rows.get(uid(a[1], a[2], a[0]))
      if (r) r.climate = Number(a[3])
      else changes.push({ property: uid(a[1], a[2], a[0]), climate: Number(a[3]) })
    }
    if (name === 'Configured') {
      const r = byDesign.get(a[0])
      if (r) {
        r.terms = plain(a[2])
        r.version = String(a[1])
        r.recipe = a[3].map(plain)
      }
    }
    if (name === 'Priced') {
      const r = byDesign.get(a[0])
      if (r) r.price = plain(a[1])
    }
    if (name === 'Budget') s.budgets[Number(a[0])] = String(a[1])
    if (name==='Transfer'&&contract==='Animals'){
      const from=byAddress[ll(a[0])],to=byAddress[ll(a[1])]
      if(custodians.includes(from))delete (s.livestock[from]??={})[a[2]]
      if(custodians.includes(to))(s.livestock[to]??={})[a[2]]='1'
    }
    if (name === 'Transfer' && groups.includes(contract)) moves.push([contract, a[0], a[1], a[2], 1n])
    if (name === 'TransferSingle') moves.push([contract, a[1], a[2], a[3], a[4]])
    if (name === 'TransferBatch') a[3].forEach((id, i) => moves.push([contract, a[1], a[2], id, a[4][i]]))
    // A repurchase emits the absolute new Listed count. Its Settled event
    // must not add it again. ProduceBurned is an audit record only, since
    // TransferSingle and (if needed) Listed already updated both balances.
    if (contract === 'OfficialStore' && (name === 'Listed' || (name === 'Settled' && !a[3])))
      changes.push({
        stock: true,
        asset: name === 'Listed' ? a[0] : a[1],
        id: name === 'Listed' ? a[1] : a[2],
        listed: name === 'Listed' ? a[2] : -a[4],
      })
    const cash =
      name === 'Transfer' &&
      ['Seed','USDC'].includes(contract) &&
      [a[0], a[1]].some((x) =>
        (custodians.includes(byAddress[ll(x)])||byAddress[ll(x)]==='MonetaryPolicy'),
      )
    if (
      cash ||
      contract === 'RoundPolicy' ||
      (contract === 'Marketplace' && name==='FeeChanged') ||
      (contract === 'Habitat' && ['PetRuleChanged','SpawnRuleChanged','ScoutCooldownChanged','EquipLimitChanged','PetTuningChanged','RepairPriceChanged'].includes(name)) ||
      contract === 'FarmBalance' ||
      contract === 'VillageEconomy' || contract === 'MonetaryPolicy' ||
      contract === 'PaidDraw' ||
      (contract==='Homestead' && name==='UnlockGranted') ||
      (contract==='UnlockCatalog'&&(name!=='Unlocked'||a.granted)) ||
      contract === 'FarmRoster' ||
      (contract === 'TalentLogic' && ['EffectSet','FillSet','DurabilitySet','MaterialSet'].includes(name)) ||
      (contract === 'NpcBoard' && ['NpcChanged', 'NpcRemoved', 'BudgetsChanged', 'QuestScaleChanged', 'QuestTermsChanged'].includes(name)) ||
      [
        'Registered',
        'Configured',
        'Priced',
        'Listed',
        'ProduceBurned',
        'AnimalTermsChanged',
        'AnimalRepurchased',
        'Budget',
        'TalentChanged',
        'BaseURIChanged',
        'ImageChanged',
        'QuoteChanged',
        'Settled',
        'Withdrawn','AssetWithdrawn',
        'EditionOpened',
        'DesignCapacity',
        'Prepared',
        'Finalized',
      ].includes(name) ||
      (name === 'Issued' && contract === 'MintController')
    ) {
      const item = {
        event: name,
        contract,
        detail: readable(a.toObject(true)),
        block: log.blockNumber,
        tx: log.transactionHash,
        cash,
      }
      if(contract==='OfficialStore'&&name==='Settled'&&!a[3]){
        const r=token(byAddress[ll(a[1])],a[2])
        if(r)item.sale={key:r.key,units:String(a[4])}
      }
      if(contract==='VillageEconomy'){
        if(name==='BeerRulesChanged')item.label='调整小麦啤酒规则 · 版本 '+a[0]
        if(name==='Brewed')item.label='酿造小麦啤酒 '+a[1]+' 杯 · 消耗小麦 '+a[2]+' 份'
        if(name==='BeerDrunk')item.label='饮用小麦啤酒 1 杯 · '+a[0]
        if(name==='VitalityChanged')item.label='调整人物状态规则 · 版本 '+a[0]
        if(name==='Rested')item.label=(a[2]?'入睡':'起床')+' · 小屋 #'+a[1]
        if(name==='Ate')item.label='直接进食 · #'+a[1]+' × '+a[2]
        if(name==='MealSold')item.label='酒馆出售 '+mealNames[Number(a[1])]+' · 收入 '+formatUnits(a[2],2)+' SEED · 成本 '+formatUnits(a[3],2)+' SEED'
        if(name==='DemandRulesChanged')item.label='村庄需求 · 库存缓冲 '+a[0]+' 基点 · 最低成交量 '+a[1]+' 基点 · 版本 '+a[2]
        if(name==='MealChanged')item.label='调整酒馆菜单 · '+mealNames[Number(a[0])]+' · 版本 '+a[1]
        if(name==='Spoiled')item.label='商品池腐损 · #'+a[0]+' × '+a[1]
        if(name==='SeasonChanged')item.label='调整季节需求与腐损 · #'+a[0]+' · 版本 '+a[1]
        if(name==='WeightsChanged')item.label='调整公共预算权重 · 版本 '+a[0]
        if(name==='BudgetChanged')item.label='公共预算余额 · 委托 / 回收 / 活动 '+[...a].map(n=>formatUnits(n,2)).join(' / ')+' SEED'
      }
      if(contract==='MonetaryPolicy'){
        if(['Filled','RefillControl','LiquidityAdded'].includes(name))item.poolId=String(a[name==='Filled'?1:0])
        if(name==='RefillControl')item.label='商品池 #'+a[0]+' · '+(a[2]?'暂停补池':'未暂停补池')+' · 日人均需求 '+formatUnits(a[1],2)+' 份'
        if(name==='LiquidityAdded')item.label='商品池 #'+a[0]+' · 补入 '+formatUnits(a[1],2)+' SEED'
        if(name==='EventFunded')item.label='活动拨款 · '+units(a[1])+' SEED · '+a[0]

        if(name==='KitchenChanged')item.label='酒馆配方 · 每日上限 '+a[0]+' 餐 · 小麦 '+a[1]+'、鸡蛋 '+a[2]+'、牛奶 '+a[3]
        if(name==='KitchenClosed'){
          used.kitchen={4000:String(a[2]),6000:String(a[3]),6001:String(a[4])}
          item.label='酒馆出餐 '+a[1]+' 份 · 小麦 '+a[2]+'、鸡蛋 '+a[3]+'、牛奶 '+a[4]
        }
        if(name==='Consumed'){
          used.village[a[0]]=add(used.village[a[0]]??'0',a[1])
          item.label='村庄日用 · #'+a[0]+' × '+a[1]
        }
        if(name==='Closed'){
          s.lastUse=used
          used={kitchen:{},village:{}}
        }
        if(name==='TreasuryAction')item.label=['运营提取','战略储备申请','取消划拨','储备补入市场'][a[0]]+' · '+units(a[2])+' SEED · '+a[1]
        if(name==='Filled')item.label='商品池 #'+a[1]+' · '+(a[2]?'买入':'卖出')+' × '+a[3]+' · 税款 '+units(a[5])+' SEED'
        if(name==='PolicyChanged')item.label='调整货币政策 · 交易税 '+a[0]+' 基点 · 日增发上限 '+a[2]+' SEED'
        if(name==='Supplied')item.label='商品补池 · 新增 '+a[2]+' SEED · 财政回流 '+formatUnits(a[1],2)+' SEED'
        if(name==='Closed')item.label='日结 · 销毁 '+formatUnits(a[2],2)+' SEED · 发行额度 '+a[4]+' SEED'
      }
      if(contract!=='MonetaryPolicy'&&(name==='Withdrawn'||name==='AssetWithdrawn')){
        const asset=byAddress[ll(a[0])]||a[0]
        const erc20=['Seed','USDC'].includes(asset)
        const qty=contract==='Treasury'&&name==='Withdrawn'?a[2]:a[3]
        item.label='管理员提取 · '+(asset==='Seed'?'SEED':asset)+(erc20?'':' #'+a[2])+' × '+custodyUnits(asset,qty)+' → '+a[1]
        // ERC20 transfers have one separately indexed cash movement.
        item.cash=!erc20
      }
      if (contract==='USDC' && name==='Transfer')
        item.label='USDC 划转 · '+formatUnits(a[2],6)+' USDC'
      if(contract==='PaidDraw'){
        if(name==='CharacterRenamed'){
          if(!s.characterNames[a[1]])++s.renameStats.named
          check(/^[A-Za-z0-9]{1,10}$/.test(a[2]),'人物命名事件无效')
          s.characterNames[a[1]]=a[2]
          item.label='人物 #'+a[1]+' · 已命名为 '+a[2]+' · '+a[0]
        }
        if(name==='RenamePaid'){
          ++s.renameStats.paid
          s.renameStats.income=add(s.renameStats.income,a[2])
          item.label='付费改名 · 人物 #'+a[1]+' · '+units(a[2])+' SEED · '+a[0]
        }
        if(name==='RenameFeeChanged')item.label='人物改名费用 · '+units(a[0])+' SEED'
        if(name==='FirstEquipped'){
          check(!s.equippedCharacters[a[1]],'人物首次装配记录重复，请核对本轮合约')
          s.equippedCharacters[a[1]]=true
          item.label='首次装配 · 人物 #'+a[1]+' · '+a[0]
        }
        if(name==='StarterReplanted')item.label='首次配给失收补种 · 人物 #'+a[1]+' · 农场 #'+a[2]
        if(name==='StarterUsed'){
          ++s.starterUses
          item.label='免费播种 · 人物 #'+a[1]+' · 农场 #'+a[2]+' · 剩余 '+a[4]+' 次'
        }
        if(name==='BatchOpened')item.label='开放第 '+a[0]+' 批 · '+(a[1]===1n?'房屋':'农场')+' × '+a[4]+
          ' · '+(a[2]===addresses.Seed?units(a[3])+' SEED':formatUnits(a[3],6)+' USDC')
        if(name==='BatchClosed')item.label='关闭第 '+a[0]+' 批'
        if(name==='Purchased')item.label='付费抽卡 · 第 '+a[1]+' 批 #'+a[0]
        if(name==='Reserved')item.label='已确定款式 · 抽卡 #'+a[0]+' 款式 #'+a[1]
        if(name==='Delivered')item.label='铸造到账 · 抽卡 #'+a[0]+' Token #'+a[1]
        if(name==='WeightsChanged')item.label='调整首抽权重 · '+(a[0]===1n?'房屋':'农场')
      }
      if(contract==='UnlockCatalog')recordUnlock(item,name,a)
      if(contract==='Homestead'&&name==='UnlockGranted'){
        item.grant=[a[0],a[1],String(a[2]),Number(a[3]),Number(a[4]),Number(a[5]),Number(a[6])]
        const label=['','农田','牧栏','牧栏 '+(Number(a[4])+1)+' 自动喂食槽','桥或船'][Number(a[3])]
        item.label='农场 #'+a[2]+' · '+label+' '+a[5]+' → '+a[6]+' · '+a[1]
      }
      if(contract==='FarmRoster'&&name==='FarmNamed'){
        const row=ids.get(tokenKey('Farms',a[0]))
        if(row){
          row.mapName=a[1]
          item.key=row.key
        }
      }
      if (contract==='OfficialStore' && name==='AnimalRepurchased') {
        item.key=uid(6,1,5000+Number(a[2]))
        item.label='收购活体 #'+a[1]+' · 品种 #'+(5000+Number(a[2]))+' · '+animalStages[Number(a[3])]+' · '+units(a[4])+' SEED'
      }
      if (contract==='OfficialStore' && name==='AnimalTermsChanged') {
        item.key=uid(6,1,5000+Number(a[0]))
        item.label='活体动物收购 · #'+(5000+Number(a[0]))+' · 版本 '+a[4]
      }
      if (contract === 'OfficialStore' && name === 'ProduceBurned')
        item.label = '销毁库存 · #' + a.id + ' × ' + a.units + ' · 剩余 ' + a.remaining + ' 份'
      if (contract === 'Genesis' && name === 'ImageChanged') {
        const collection = byAddress[ll(a[0])]
        const row = token(collection,a[1])
        if (row) item.key = row.key
        s.imageUris[tokenKey(collection,a[1])] = a[2]
      }
      if (name === 'TalentChanged') changes.push({ event: item, args: a })
      s.history.push(item)
    }
  }
  const scopes = new Map()
  for (let i = 0; i < 13; i++)
    scopes.set(hash(['string', 'uint8'], ['race', i]), { race: i, over: (s.race[i] = {}) })
  for (const r of s.rows)
    if (r.c < 4)
      scopes.set(hash(['string', 'uint8', 'uint32', 'uint256'], ['design', ...identity(r)]), {
        key: r.key,
        over: r.over,
      })
  for (const change of changes) {
    if (change.property) {
      rows.get(change.property).climate = change.climate
      continue
    }
    if (change.stock) {
      const r = token(byAddress[ll(change.asset)], change.id)
      if (r)
        r.listed[change.id] =
          change.listed < 0 ? add(r.listed[change.id], change.listed) : String(change.listed)
      continue
    }
    const a = change.args,
      scope = scopes.get(a[0])
    check(scope, '天赋范围无法核对')
    const field = allFields[effectIds.indexOf(Number(a[2]))]
    check(field, '未知天赋事件')
    if (a[4]) scope.over[field] = Number(a[3])
    else delete scope.over[field]
    Object.assign(change.event, { key: scope.key, race: scope.race, field, bps: a[4] ? Number(a[3]) : null })
  }
  for (const [asset, from, to, id, n] of moves) {
    const r = token(asset, id)
    check(r, '缺少 ' + asset + ' #' + id + ' 的登记事件')
    if (isZero(from)) {
      r.issued = add(r.issued, n)
      r.supply = add(r.supply, n)
      if (unique(r.c)) (r.tokens ??= []).push(String(id))
    }
    if (isZero(to)) {
      r.supply = add(r.supply, -n)
      if (unique(r.c)) r.tokens = r.tokens.filter((t) => t !== String(id))
    }
    for (const [wallet, delta] of [
      [from, -n],
      [to, n],
    ]) {
      const name = byAddress[ll(wallet)]
      if (name === 'OfficialStore') r.inventory[id] = add(r.inventory[id], delta)
      if (name!=='OfficialStore' && custodians.includes(name)) {
        const bag = ((r.vaults ??= {})[name] ??= {})
        bag[id] = add(bag[id], delta)
      }
    }
  }
  s.history.reverse()
}

async function readBudget(board, account, at) {
  const [paid, room] = await Promise.all([board.budget(account, at), board.availability(account, at)])
  const [utcDay, globalLimit, walletLimit, globalSpent, walletSpent] = Array.from(paid, String)
  const [globalReserved, walletReserved, globalAvailable, walletAvailable] = Array.from(room, String)
  return { utcDay, globalLimit, walletLimit, globalSpent, walletSpent,
    globalReserved, walletReserved, globalAvailable, walletAvailable }
}

// IDs are never reused. Removed rows have an empty name, so the visible list
// cannot be used to predict the next ID. Bound concurrent requests per batch.
async function readNpcs(board, count, at) {
  const rows = []
  for (let first = 1; first <= count; first += 12) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(count - first + 1, 12) }, async (_, i) => {
        const id = first + i
        const [name, art, categories, actions, enabled] = await board.npcs(id, at)
        return { id, name, art, categories: Number(categories), actions: Number(actions), enabled }
      }),
    )
    rows.push(...batch.filter((x) => x.name))
  }
  return rows
}

// Pin every value and the shared revision to the same block. A failed read
// invalidates the entire snapshot, so no launch defaults leak into live edits.
export async function readAnimalTerms(s,store,at) {
  if(!store.animalTerms) {s.animalTerms=null;return}
  // Read UTC usage and category budget from the same block as all 11 breeds.
  const [[,shared,,,spent],...breeds]=await Promise.all([
    store.pricing(6,1,5000,at),
    ...Array.from({length:11},(_,breed)=>store.animalTerms(breed,at)),
  ])
  s.budgets[6]=String(shared)
  s.animalCategorySpent=String(spent)
  s.animalTerms=breeds.map(([rates,units,budget,version,used,spent])=>({
    rates:Array.from(rates,Number),units:Number(units),budget:Number(budget),
    version:String(version),used:String(used),spent:String(spent),
  }))
}

export async function readFarmRules(s, rules, at) {
  s.balanceRevision = String(await rules.balanceRevision(at))
  const reads = [
    ...s.plan.crops.map((_, i) => async () => {
      const [spec, water] = await rules.cropRule(i, at)
      s.plan.crops[i] = Object.fromEntries(Object.keys(s.plan.crops[i]).map(k => [k, Number(spec[k])]))
      s.cropWater[i] = Number(water)
    }),
    ...s.plan.breeds.map((_, i) => async () => {
      const [spec, thirst, units] = await rules.breedRule(i, at)
      s.plan.breeds[i] = Object.fromEntries(Object.keys(s.plan.breeds[i]).map(k => [k, Number(spec[k])]))
      s.plan.thirst[i] = Number(thirst)
      s.breedUnits[i] = Number(units)
    }),
  ]
  for (let start = 0; start < reads.length; start += 6)
    await Promise.all(reads.slice(start, start + 6).map(read => read()))
}

export async function readItemRules(s, rules, at) {
  s.itemRevision = String(await rules.itemRevision(at))
  const reads = [
    ...Object.entries(itemEffects).map(([id, field]) => async () => {
      s.plan[field] = Number(await rules.effectBps(Number(id), at))
    }),
    ...Object.entries(waterTools).map(([id, field]) => async () => {
      const [costBps, uses] = await rules.fill(Number(id), at)
      s.plan[field] = {costBps:Number(costBps), uses:Number(uses)}
    }),
    ...Object.keys(s.durability).map(id => async () => {
      s.durability[id] = Number(await rules.durability(Number(id), at))
    }),
    ...materialIds.map(id => async () => {
      s.materialCost[id] = Number(await rules.materialCost(id, at))
    }),
  ]
  for (let start = 0; start < reads.length; start += 6)
    await Promise.all(reads.slice(start, start + 6).map(read => read()))
}

export async function readPetRules(s, habitat, at) {
  s.petRevision=String(await habitat.petRevision(at))
  for (let first=1;first<=15;first+=5) {
    await Promise.all(Array.from({length:5}, async (_,offset) => {
      const i=first+offset
      const [food,window,chance,price]=await habitat.petRule(i,at)
      s.spawnRules[i]=decodeSpawnRule(await habitat.spawnRule(i,at))
      s.petRules[i]={crop:Number(food.crop),units:Number(food.units),extra:Number(food.extra),
        extraUnits:Number(food.extraUnits),window:Number(window),chance:Number(chance),price:Number(formatUnits(price,18))}
    }))
  }
}

export async function readPoolReservations(s,pool,a,at) {
  s.wishEscrow=String(await pool.escrowedSeed(at))
  s.wishAssigned={}
  const items=custody(s,'WishingPool').filter(x=>x.id!=null)
  for(let start=0;start<items.length;start+=12){
    await Promise.all(items.slice(start,start+12).map(async x=>{
      const reserved=await pool.assigned(a[x.token],x.id,at)
      check(reserved<=BigInt(x.held),'许愿池分配记录与库存不匹配')
      s.wishAssigned[x.token+'/'+x.id]=String(reserved)
    }))
  }
}
export async function snapshot(data, m, p, c, account) {
  const a = m.addresses,
    s = initial(data, m.genesis)
  const blockTag = Number(await p.send('eth_blockNumber', [])),
    at = { blockTag }
  const header = await p.getBlock(blockTag)
  const creation = m.receipts.find((x) => x.action === 'Genesis')
  const receipt = await p.getTransactionReceipt(creation.hash)
  check(validGenesisReceipt(m, receipt), '部署收据与轮次不符')
  const watched = [
    ...groups, 'UnlockCatalog', 'Homestead', 'Genesis', 'GenesisPlan', 'MintController', 'AttributeRegistry', 'TalentBook',
    'FarmBalance', 'Habitat', 'TalentLogic', 'OfficialStore', 'NpcBoard', 'RoundPolicy', 'Marketplace',
    'Seed', 'Treasury', 'MonetaryPolicy', 'VillageEconomy', 'FarmRoster','PaidDraw','Animals','BuybackTreasury','WishingPool',...vaults,
  ]
  const [gameLogs,transfers,cosmetics]=await Promise.all([
    scan(p,physicalRoles(a).filter(n=>watched.includes(n)).map(n=>a[n]),receipt.blockNumber,blockTag),
    usdcTransfers(p,a,receipt.blockNumber,blockTag),
    a.Apparel&&a.Furniture ? scan(p,[a.Apparel,a.Furniture],receipt.blockNumber,blockTag,[
      ['TransferSingle','TransferBatch'].map(name=>c.Apparel.interface.getEvent(name).topicHash),
      null,zeroPadValue(ZeroAddress,32)
    ]) : [],
  ])
  const logs=gameLogs.concat(transfers,cosmetics).sort((a,b)=>a.blockNumber-b.blockNumber||a.index-b.index)
  indexEvents(s, logs, c, a, await propertyHistory(gameLogs,c,a,at))
  // Earlier RC4 contracts used a flat 1 SEED price for all unquoted designs.
  if(!c.RoundPolicy.wishLimits)for(const row of s.rows)if(row.price.version==='0')row.price.sale=row.price.buyback
  s.block = blockTag
  s.custodyExtra={}
  await Promise.all(holders(s).filter(n=>n!=='Treasury').map(async n=>{
    const extra=s.custodyExtra[n]={}
    extra.USDC=String(await c.USDC.balanceOf(a[n],at))
    if(n==='OfficialStore'||n==='WishingPool')extra.Seed=String(await c.Seed.balanceOf(a[n],at))
    if(n==='WishingPool')await readPoolReservations(s,c.WishingPool,a,at)
  }))
  s.account = account
  s.owners = {}
  s.regrowth=c.FarmRoster?await Promise.all(s.plan.crops.map(async (_,i)=>
    regrowthArgs(i,...await c.FarmRoster.regrowth(i,at)).slice(1))):null
  s.farmLimits=c.FarmRoster?farmLimits(...await c.FarmRoster.limits(at)):null
  const [wallets, supply, reserve, treasury, activation, revision, tick, seats, speed, count, questBudget, vrf, outstanding] = await Promise.all([
    c.Genesis.admitted(at),
    c.Seed.totalSupply(at),
    c.Seed.balanceOf(a.BuybackTreasury, at),
    c.Seed.balanceOf(a.Treasury, at),
    readActivation(c,a,at),
    c.TalentBook.revision(at),
    c.Homestead.gameTick(at),
    c.Genesis.seatsLeft(at),
    c.RoundPolicy.speed(at),
    c.NpcBoard.npcCount(at),
    readBudget(c.NpcBoard, account, at),
    c.RoundRandomness.reserveStatus(at),
    c.RoundRandomness.outstanding(at),
  ])
  const day = await c.Homestead.calendarAt(tick, at)
  s.quotes.USDC=activation.price
  s.tick = String(tick)
  s.speed = Number(speed)
  s.npcCount = Number(count)
  s.questBudget = questBudget
  s.vrf = { balance: String(vrf[0]), atCap: String(vrf[1]), outstanding: String(outstanding) }
  s.paused = {}
  s.totals = {
    wallets: String(wallets),
    seed: String(supply),
    reserve: String(reserve),
    treasury: String(treasury),
    USDC: activation.balance,
  }
  if(c.Seed.MAX_SUPPLY){
    s.fiscal=await readFiscal(c,a,at,s.totals,header.timestamp)
    s.owners.MonetaryPolicy=s.fiscal.owner
    s.fiscal.sales=await salesWindow(p,s.history,receipt.blockNumber,header.timestamp)
  }else if (c.Seed.FIXED_SUPPLY) {
    const [cap, free, promised, pool] = await Promise.all([
      c.Seed.FIXED_SUPPLY(at), c.Seed.availableReserve(at), c.NpcBoard.reservedRewards(at), c.Seed.reservePool(at),
    ])
    check(supply === cap, 'SEED 实际发行量与固定总量不符')
    check(pool === a.BuybackTreasury && free + promised === reserve, 'SEED 储备地址或余额与任务预留不符')
    Object.assign(s.totals, {fixedSupply:String(cap), availableReserve:String(free), reservedRewards:String(promised)})
  }
  s.rev = String(revision)
  s.day = Number(day.dayIndex)
  s.clock = { night: day.night, minute: Number(day.minuteOfDay), dayBlock: Number(day.dayBlock) }
  s.free = [String(seats)]
  s.availableByDesign={}
  s.drawPending={}
  check(BigInt(s.history.filter((e) => e.event === 'TalentChanged').length) >= revision, '天赋事件记录不完整')
  await Promise.all([
    readDraw(s,c,a,at),
    readFarmRules(s, c.FarmBalance, at),
    readAnimalTerms(s,c.OfficialStore,at),
    Promise.all(Object.keys(s.palettes).map(async id=>{s.palettes[id]=unpackPalette(...await c.FarmBalance.paletteAt(id,2n**64n-1n,at))})),
    readWorld(s,c,at),
    readPetRules(s, c.Habitat, at),
    readItemRules(s, c.TalentLogic, at),
    readNpcs(c.NpcBoard, s.npcCount, at).then((rows) => { s.npcs = rows }),
    ...pauseModules.map(async ([id]) => {
      s.paused[id] = await c.RoundPolicy.paused(id, at)
    }),
    ...['Genesis', 'Homestead', 'Treasury'].map(async (n) => {
      s.owners[n] = await c[n].owner(at)
    }),
    ...groups.map(async (n) => {
      s.uris[n] = await c.Genesis.baseURI(a[n], at)
    }),
    ...s.vaultRoles.map(async (n) => {
      s.vaultBalances[n] = String(await c.Seed.balanceOf(a[n], at))
    }),
    ...[1, 2].map(async (i) => {
      const [supply,free,available]=await c.AttributeRegistry.genesisAvailability(i, at)
      check(String(supply.limits)===String(caps[i]),'创世发行上限与当前管理台不一致')
      s.free[i]=String(available)
      s.availableByDesign[i]=Array.from(free,Number)
      s.drawPending[i]=Number(supply.pending)
    }),
    ...managed.map(async (i) => {
      const g = Number(await c.AttributeRegistry.latest(i, at))
      s.latest[i] = g
      const { registered, quantity } = await c.AttributeRegistry.edition(i, g, at)
      s.editions[i + '-' + g] = { registered: String(registered), quantity: String(quantity) }
      check(
        BigInt(s.rows.filter((r) => r.g === g && (i === 9 ? r.collection === 'Items' : r.c === i)).length) ===
          registered,
        '登记数量和事件不符',
      )
    }),
  ])
  check((await p.getBlock(blockTag)).hash === header.hash, '区块有变，请刷新')
  return s
}

export async function openRound(wallet, data, m, account) {
  check(
    ['local', 'sepolia'].includes(m.profile) &&
      m.chainId === (m.profile === 'local' ? 31337 : 84532) &&
      m.schema === 1 && m.tag === 'ver-005-dev' && m.speed === 1 &&
      m.addresses?.FarmBalance && m.addresses.TalentBook &&
      m.addresses.NpcBoard && m.addresses.USDC &&
      (m.chainId===31337||addr(m.addresses.USDC)===circleUSDC) &&
      m.addresses.RoundPolicy,
    '仅支持 Ver. 005 部署清单',
  )
  account = addr(account)
  m = {...m, addresses:Object.freeze({...m.addresses}), codeHashes:Object.freeze({...m.codeHashes})}
  let closed = false
  const provider = new BrowserProvider(wallet, undefined, { cacheTimeout: -1, pollingInterval: 750 })
  try {
    await network(provider, m.profile)
    const a = m.addresses
    const keys = Object.keys(data.abi)
    check(
      Object.keys(a).length === keys.length && keys.every(n => Object.hasOwn(a, n)),
      '部署清单的合约地址缺失或多余',
    )
    physicalRoles(a)
    const c = Object.fromEntries(
      Object.keys(data.abi).map((n) => [n, new Contract(addr(a[n]), data.abi[n], provider)]),
    )
    await verifyLive(provider, m.profile, m, data.abi)
    // A child created by Homestead isn't a separately supplied manifest role.
    // Pin its identity and code for final wallet checks without changing the published manifest.
    let targets=m
    if(c.Homestead.farmRoster){
      const roster=addr(await c.Homestead.farmRoster())
      const code=await provider.getCode(roster)
      c.FarmRoster=new Contract(roster,rosterAbi,provider)
      check(code!=='0x'&&getAddress(await c.FarmRoster.home())===getAddress(a.Homestead),'农场装配合约与当前家园不符')
      targets={...m,addresses:{...a,FarmRoster:roster},codeHashes:{...m.codeHashes,FarmRoster:keccak256(code)}}
      physicalRoles(targets.addresses)
    }
    if(c.MonetaryPolicy?.village){
      const child=addr(await c.MonetaryPolicy.village())
      const code=await provider.getCode(child)
      c.VillageEconomy=new Contract(child,villageAbi,provider)
      check(code!=='0x'&&getAddress(await c.VillageEconomy.policy())===getAddress(a.MonetaryPolicy),'村庄经济合约与本轮财政不符')
      targets={...targets,addresses:{...targets.addresses,VillageEconomy:child},codeHashes:{...targets.codeHashes,VillageEconomy:keccak256(code)}}
      physicalRoles(targets.addresses)
    }
    if(c.Genesis.paidDraw){
      const paid=addr(await c.Genesis.paidDraw())
      const code=await provider.getCode(paid)
      c.PaidDraw=new Contract(paid,drawAbi,provider)
      check(code!=='0x'&&getAddress(await c.PaidDraw.game())===getAddress(a.Genesis),'抽卡合约与当前轮次不符')
      targets={...targets,addresses:{...targets.addresses,PaidDraw:paid},codeHashes:{...targets.codeHashes,PaidDraw:keccak256(code)}}
      physicalRoles(targets.addresses)
    }
    if(c.RoundPolicy.animalNFT){
      const animals=addr(await c.RoundPolicy.animalNFT())
      const code=await provider.getCode(animals)
      c.Animals=new Contract(animals,[
        'function policy() view returns(address)','function ownerOf(uint256 id) view returns(address)',
        'event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)',
      ],provider)
      check(code!=='0x'&&getAddress(await c.Animals.policy())===getAddress(a.RoundPolicy),'动物 NFT 与本轮不符')
      targets={...targets,addresses:{...targets.addresses,Animals:animals},codeHashes:{...targets.codeHashes,Animals:keccak256(code)}}
      physicalRoles(targets.addresses)
    }
    check(getAddress(await c.Homestead.balanceRules()) === getAddress(a.FarmBalance), '农牧配置合约与本轮部署不符')
    try {
      await c.OfficialStore.pricing(0, 1, 0)
    } catch {
      throw Error('读取新版管理接口失败，请核对部署版本和 RPC 连接')
    }
    const genesis = await c.GenesisPlan.read()
    // Never trust the JSON values or addresses for a transaction without reconciling the chain.
    const normalized = { ...m }
    // Only clean numbers from the decoded tuple are used for editing and metadata.
    function unpack(result, type) {
      if (type.baseType === 'array') return Array.from(result, (x) => unpack(x, type.arrayChildren))
      if (type.baseType === 'tuple')
        return Object.fromEntries(type.components.map((t, i) => [t.name, unpack(result[i], t)]))
      return Number(result)
    }
    normalized.genesis = unpack(genesis, c.GenesisPlan.interface.getFunction('read').outputs[0])
    let state
    const reload=async()=>{
      // Binding is optional and may occur after the initial deployment.
      if(c.Genesis.wishingPool){
        const address=await c.Genesis.wishingPool()
        if(c.WishingPool)check(address===targets.addresses.WishingPool,'许愿池地址已变化，请重新连接')
        else if(address!==ZeroAddress){
          const pool=new Contract(address,wishingAbi,provider)
          const [code,game,home,store,seed]=await Promise.all([
            provider.getCode(address),pool.game(),pool.home(),pool.store(),pool.seed(),
          ])
          check(code!=='0x'&&game===a.Genesis&&home===a.Homestead&&store===a.OfficialStore&&seed===a.Seed,
            '许愿池与本轮部署不符')
          const next={...targets.addresses,WishingPool:address}
          physicalRoles(next)
          targets={...targets,addresses:next,codeHashes:{...targets.codeHashes,WishingPool:keccak256(code)}}
          c.WishingPool=pool
        }
      }
      if(c.WishingPool&&data.apparel&&data.furniture){
        const rooms=await verifyBoutiques(c,targets.addresses,data,provider)
        targets={...targets,addresses:{...targets.addresses,Apparel:rooms.Apparel.target,Furniture:rooms.Furniture.target},
          codeHashes:{...targets.codeHashes,Apparel:data.apparel.codeHash,Furniture:data.furniture.codeHash}}
        Object.assign(c,rooms)
        if(data.designCatalog){
          const blockTag=await provider.getBlockNumber()
          const address=await rooms.Furniture.catalog({blockTag}),spec=data.designCatalog
          check(address!==ZeroAddress&&address===await rooms.Apparel.catalog({blockTag})&&(!c.DesignCatalog||targets.addresses.DesignCatalog===address),
            '设计目录地址已变化，请重新连接')
          const registry=new Contract(address,spec.abi,provider)
          const [code,game]=await Promise.all([provider.getCode(address,blockTag),registry.game({blockTag})])
          check(code!=='0x'&&keccak256(code)===spec.codeHash&&game===a.Genesis,'设计目录版本或轮次不符')
          const addresses={...targets.addresses,DesignCatalog:address}
          physicalRoles(addresses)
          targets={...targets,addresses,codeHashes:{...targets.codeHashes,DesignCatalog:spec.codeHash}}
          c.DesignCatalog=registry
        }
      }
      const unlocks=await bindUnlocks(c,{blockTag:await provider.getBlockNumber()},Contract,keccak256)
      if(c.UnlockCatalog)check(c.UnlockCatalog.target===unlocks?.target,'解锁目录地址已变化，请重新连接')
      if(unlocks){
        const addresses={...targets.addresses,UnlockCatalog:unlocks.target}
        physicalRoles(addresses)
        targets={...targets,addresses,codeHashes:{...targets.codeHashes,UnlockCatalog:unlockHash}}
        c.UnlockCatalog=unlocks
      }
      const next=await snapshot(data,{...normalized,addresses:targets.addresses},provider,c,account)
      if(c.DesignCatalog)labelEditions(next,await readCatalog(c.DesignCatalog,next.block))
      if(gateway||gatewayHash){
        // A missing or mismatched optional gateway disables only session management.
        try{
          const active=await bindGateway({gateway,gatewayHash},targets.addresses,provider,{blockTag:next.block})
          check(active.owner===next.owners.Homestead,'会话管理员与本轮家园不符')
          const address=active.contract.target
          physicalRoles({...targets.addresses,GameSessions:address})
          const receipt=await provider.getTransactionReceipt(m.receipts.find(r=>r.action==='Genesis').hash)
          const changes=await scan(provider,[address],receipt.blockNumber,next.block,
            [active.contract.interface.getEvent('PolicyChanged').topicHash])
          const history=changes.reverse().map(log=>{
            const {name,args}=active.contract.interface.parseLog(log)
            return {tx:log.transactionHash,block:log.blockNumber,contract:'GameSessions',event:name,
              label:'游戏会话规则 · 版本 '+args.revision,detail:readable(args.toObject(true))}
          })
          next.history=history.concat(next.history).sort((a,b)=>b.block-a.block)
          next.owners.GameSessions=active.owner
          next.gameSessionPolicy=active.policy
          c.GameSessions=active.contract
        }catch{
          delete c.GameSessions
          next.gameSessionIssue='无法核验游戏会话。请核对合约代码、轮次、关联模块及网络后刷新。会话管理已停用。'
        }
      }
      state=next
      return state
    }
    await reload()
    const assertSession = async () => {
      check(Number(await wallet.request({ method: 'eth_chainId' })) === m.chainId, '网络已变更，请重新连接')
      const who = (await wallet.request({ method: 'eth_accounts' }))[0]
      check(!closed && who && getAddress(who) === account, '钱包已变更，请重新连接')
    }
    async function prepare(op) {
      check(Object.hasOwn(allowed, op.target) && allowed[op.target].includes(op.method), '不支持的管理操作')
      if(withdrawalMethods.includes(op.method)){
        const tokens=op.method==='withdraw'?['Seed','USDC']:op.method==='withdraw721'?[...groups.slice(0,4),'Animals']:groups.slice(4)
        const [asset,to,id,qty]=op.args,token=op.token
        check(holders(state).includes(op.target)&&tokens.includes(token)&&asset&&asset===targets.addresses[token],
          '资产与本轮清单或预览不匹配')
        if(state.fiscal&&token==='Seed'&&op.target!=='WishingPool')
          throw Error('仅可提取已分配的运营资金')
        const from=targets.addresses[op.target]
        if(op.target==='WishingPool'){
          check(c.WishingPool&&from===await c.Genesis.wishingPool(),'许愿池地址已变化，请重新连接')
          if(token==='Seed')check(BigInt(id)+await c.WishingPool.escrowedSeed()<=await c.Seed.balanceOf(from),
            '不得动用待结算或退款的 SEED')
          if(op.method!=='withdraw')check(await c.WishingPool.assigned(asset,id)+BigInt(qty??1)<=
            (op.method==='withdraw721'?1n:await c[token].balanceOf(from,id)),'该资产已分配给许愿玩家')
        }
        check(addr(to)!==from,'请换用不同于转出金库的收款地址')
        if(op.method==='withdraw721'){
          check(await c[token].ownerOf(id)===from,'该 NFT 已转出')
        }else{
          const n=BigInt(op.method==='withdraw'?id:qty)
          check(n>0n&&n<=await c[token].balanceOf(from,...(op.method==='withdraw'?[]:[id])),'转出数量超过余额')
          if(token==='Seed'){
            check(n%10n**18n===0n,'请输入整数 SEED')
            if(op.target==='BuybackTreasury')check(n<=await c.Seed.availableReserve(),'不得动用已预留任务奖励')
            if(!op.outgoing)check(to===a.BuybackTreasury,'储备划转地址错误')
          }
        }
      }
      if (op.method==='setPrice') {
        const [token]=op.args
        const currency=token===a.USDC?'USDC':null
        check(currency&&(!op.token||op.token===currency),'资产与本轮清单或预览不匹配')
      }
      if (op.method === 'setMaxLifespan') check(c.RoundPolicy.lifespanRevision,'本轮不支持极限寿命')
      if (op.method === 'forward') check(state.vaultRoles.includes(op.target), '请使用当前轮次的配方金库')
      await assertSession()
      if(op.target==='GameSessions'){
        check(c.GameSessions&&state.gameSessionPolicy&&op.block===state.block,'请先刷新并核对会话规则')
        policyChange(state.gameSessionPolicy,op.args)
      }
      if(op.target==='VillageEconomy'||op.method==='fundEvent')
        check(state.fiscal?.village&&await c.MonetaryPolicy.village()===targets.addresses.VillageEconomy,'村庄经济合约已变更，请重新连接')
      if(op.target==='VillageEconomy'||op.target==='MonetaryPolicy')
        check(state.fiscal&&op.block!=null&&await c.Seed.monetary()===a.MonetaryPolicy,'货币合约已变更，请重新连接')
      if(!(op.target==='MonetaryPolicy'&&['settle','releaseReserve'].includes(op.method)))
        check((await c[role(op.target)].owner()) === account, '当前钱包没有该操作权限')
      if(op.target==='DesignCatalog'){
        check(c.DesignCatalog&&op.block===state.block&&await c.Furniture.catalog()===c.DesignCatalog.target,
          '请重新核对目录地址及当前轮次')
        registration(op.args,state.designCatalog)
      }
      if(isBoutique(op.target)){
        check(c[op.target]&&op.block===state.block,'请刷新并核对本轮商品合约')
        const known=id=>boutiqueFor(id)===op.target&&(data.wardrobe.goods?.some(x=>x.id===id&&x.collection===op.target)||state.designCatalog?.some(row=>shopId(row)===id))
        if(op.method==='configure'){
          const [item,price,cap,active]=op.args
          check(op.args.length===4&&known(item)&&Number.isInteger(price)&&price>0&&price<=240000&&
            Number.isInteger(cap)&&cap>0&&cap<=4294967295&&typeof active==='boolean','请核对款式、售价和销售上限')
        }else{
          const [to,item,quantity]=op.args
          check(op.method==='mint'&&op.args.length===3&&addr(to)===to&&known(item)&&
            decimal(quantity)===quantity&&quantity!=='0','收件地址、款式或铸造数量无效')
        }
        await verifyBoutiques(c,targets.addresses,data,provider)
      }
      if(op.target==='PaidDraw'){
        check(c.PaidDraw&&op.block!=null&&await c.Genesis.paidDraw()===targets.addresses.PaidDraw,'付费抽卡合约与本轮不符')
        if(op.method==='openBatch'){
          const [kind,token,price,supply,weights]=op.args
          const currency=token===a.Seed?'SEED':token===a.USDC?'USDC':null
          check(currency&&op.currency===currency,'币种与本轮清单或预览不匹配')
          const prev=await c.PaidDraw.currentBatch()
          check(String(prev)===String(op.priorBatch),'批次已变化，请刷新后重新预览')
          const shadow={}
          await readDraw(shadow,c,a,{})
          const [supplyInfo,free,available]=await c.AttributeRegistry.genesisAvailability(kind)
          shadow.free={[kind]:String(available)}
          shadow.drawPending={[kind]:Number(supplyInfo.pending)}
          shadow.availableByDesign={[kind]:Array.from(free,Number)}
          const cost=formatUnits(price,currency==='SEED'?18:6).replace(/\.0$/,'')
          const args=batchArgs(shadow,a,kind,currency,cost,supply,weights)
          check(String(args)===String(op.args),'抽卡参数与预览不符')
        }else if(op.method==='setRenameFee'){
          check(op.args.length===1&&renameValue(op.args[0])!==state.renameFee,'改名费用没有变化')
        }else if(op.method==='setWeights')weightsFor(...op.args,true)
        else check(String(await c.PaidDraw.currentBatch())===String(op.args[0]),'批次已变化')
      }
      if(c.UnlockCatalog&&(op.method==='setRepairPrice'||op.method==='grantUnlock'&&op.args[2]===4))
        throw Error('请在解锁管理中选择对应区域')
      if(op.target==='UnlockCatalog'){
        check(c.UnlockCatalog&&op.block===state.block,'请刷新并核对解锁目录')
        await checkUnlock(c,op,{blockTag:await provider.getBlockNumber()})
      }
      if(op.method==='grantUnlock'){
        check(op.block===state.block,'请重新查询农场并核对解锁进度')
        await checkFarmUnlock(c,op.args)
      }
      if(op.target==='FarmRoster'){
        check(c.FarmRoster&&op.args.length===(op.method==='setRegrowth'?3:2)&&op.block!=null,'本轮不支持农场装配设置')
        if(op.method==='setRegrowth')regrowthArgs(...op.args)
        else if(op.method==='setLimits')farmLimits(...op.args)
        else check(farmName(...op.args)===op.args[1],'请核对农场名称')
        check(getAddress(await c.Homestead.farmRoster())===targets.addresses.FarmRoster,'装配合约已变更，请重新连接')
      }
      if (op.method==='setAnimalTerms') {
        check(c.OfficialStore.animalTerms && op.args.length===5,'本轮不支持该活体收购操作')
        const [breed,,,,expected]=animalTermsArgs(...op.args)
        check(!op.key || op.key===uid(6,1,5000+breed),'预览品种与提交参数不一致')
        const terms=await c.OfficialStore.animalTerms(breed)
        check(String(terms[3])===expected,'动物收购参数已被更新，请刷新后重新预览')
      }
      if (op.method === 'burnProduce') {
        // prepare runs once for preview and again immediately before requesting a signature.
        const [id, units, expectedHeld, expectedListed] = op.args
        const [held, listed] = await c.OfficialStore.stock(a.Farm, id)
        check(String(held) === String(expectedHeld) && String(listed) === String(expectedListed),
          '库存或在售数量已变化，请刷新后重新预览')
        check(BigInt(units) > 0n && BigInt(units) <= held, '销毁数量必须大于 0 且不超过官方库存')
      }
      if(op.method==='listChecked'&&op.restock){
        const [asset,id,next,prior]=op.args
        check(BigInt(next)>BigInt(prior)&&BigInt(next)<=BigInt(op.limit),'本次补货超出建议数量')
        if(c.WishingPool)await c.WishingPool.checkOutflow(asset,id,next)
      }
      const revision=['PaidDraw','VillageEconomy'].includes(op.target)?null:revisionFor(op.method)
      if (revision) {
        check(String(await c[op.target][revision]())===String(op.args.at(-1)), '参数已被更新，请刷新后重新预览')
      } else if (op.target === 'FarmBalance') {
        check(String(await c.FarmBalance.balanceRevision()) === String(op.args.at(-1)),
          '农牧参数已被更新，请刷新后重新预览')
      }
      if (op.target === 'Habitat' && !revision) {
        check(String(await c.Habitat.petRevision()) === String(op.args.at(-1)),
          '宠物参数已被更新，请刷新后重新预览')
      }
      if (op.target === 'TalentLogic') {
        check(String(await c.TalentLogic.itemRevision()) === String(op.args.at(-1)),
          '道具参数已被更新，请刷新后重新预览')
      }
      // For legacy setters compare the relevant values with the displayed
      // block again before signing. Only Checked calls also guard inclusion.
      if (op.block != null && op.method!=='grantUnlock' && op.target!=='UnlockCatalog') {
        const [id] = op.args,
          reg = c.AttributeRegistry
        const context = async (at) => {
          if(op.target==='GameSessions')return c.GameSessions.policy(at)
          if(op.target==='DesignCatalog')return c.DesignCatalog.exists(id,op.args[1],at)
          if(isBoutique(op.target)&&op.method==='configure')return c[op.target].listings(id,at)
          if(isBoutique(op.target))return c[op.target].balanceOf(id,op.args[1],at)
          if(op.method==='listChecked'&&op.restock)return c.OfficialStore.stock(id,op.args[1],at)
          if(op.target==='VillageEconomy'){
            const v=c.VillageEconomy
            if(op.method==='setDemandRules'){
              check(state.fiscal.village.demandRules&&op.args.length===3,'本轮不支持这组村庄需求设置。')
              demandArgs(op.args.slice(0,2),op.args[2])
              return v.demandRules(at)
            }
            if(op.method==='setBeerRules'){
              check(state.fiscal.village.beer,'此轮暂未开放酒馆酿造。')
              beerArgs(op.args.slice(0,4),op.args[4])
              return v.beerRules(at)
            }
            if(op.method==='setVitalityRules'){
              check(state.fiscal.village.vitality,'此轮暂未开放人物状态管理。')
              check(await v.staminaVersion(at)===5n,'请连接 Ver. 005 人物状态合约。')
              vitalityArgs(...op.args)
              return v.vitalityRules(at)
            }
            if(op.method==='setMeal')return v.meal(id,at)
            if(op.method==='setSeasonRule')return v.seasonRule(id,at)
            return v.budgets(at)
          }
          if(op.target==='MonetaryPolicy'){
            const p=c.MonetaryPolicy
            if(op.method==='fundEvent')return c.VillageEconomy.budgets(at)
            if(op.method==='configure')return policyState(p,at)
            if(op.method==='setKitchen')return p.kitchen(at)
            if(op.method==='setConsumption')return p.terms(id,at)
            if(op.method==='settle')return p.lastSlot(at)
            if(op.method==='withdrawOperations')return p.ops(at)
            return Promise.all([p.strategy(at),p.pendingReserve(at)])
          }
          if(withdrawalMethods.includes(op.method)){
            const holder=targets.addresses[op.target],asset=c[op.token],id=op.args[2]
            if(op.method==='withdraw'){
              const checks=[asset.balanceOf(holder,at)]
              if(op.target==='BuybackTreasury'&&op.token==='Seed')checks.push(c.Seed.availableReserve(at))
              if(op.target==='WishingPool'&&op.token==='Seed')checks.push(c.WishingPool.escrowedSeed(at))
              return Promise.all(checks)
            }
            if(op.target==='OfficialStore'&&op.token!=='Animals')return c.OfficialStore.stock(op.args[0],id,at)
            const held=op.method==='withdraw721'?asset.ownerOf(id,at):asset.balanceOf(holder,id,at)
            return op.target==='WishingPool'?Promise.all([held,c.WishingPool.assigned(op.args[0],id,at)]):held
          }
          if(op.target==='PaidDraw'){
            if(op.method==='setRenameFee')return c.PaidDraw.renameFee(at)
            if(op.method==='setWeights')return c.PaidDraw.starterWeights(id,at)
            if(op.method==='closeBatch')return c.PaidDraw.batch(id,at)
            return Promise.all([c.PaidDraw.currentBatch(at),c.PaidDraw.starterLeft(id,at),c.AttributeRegistry.genesisAvailability(id,at)])
          }
          if(op.method==='setRegrowth')return c.FarmRoster.regrowth(id,at)
          if(op.target==='FarmRoster')return op.method==='nameFarm'?c.FarmRoster.typeName(id,at):c.FarmRoster.limits(at)
          if (op.method === 'setPaused') return c.RoundPolicy.paused(id, at)
          if (op.method === 'addNpc') return c.NpcBoard.npcCount(at)
          if (op.method === 'editNpc' || op.method === 'removeNpc') return c.NpcBoard.npcs(id, at)
          if (op.method === 'setBudgets') {
            // Payouts and UTC rollover may change usage without changing the configured limits.
            const { globalLimit, walletLimit } = await readBudget(c.NpcBoard, account, at)
            return [globalLimit, walletLimit]
          }
          if (op.method === 'setPrice') return c.Genesis.quotes(id, at)
          if (op.method === 'setImageURI')
            return Promise.all([c.Genesis.imageURI(id,op.args[1],at), c.Genesis.baseURI(id,at)])
          if (op.method === 'setBaseURI') return c.Genesis.baseURI(id, at)
          if (op.method === 'setGeneration' || op.method === 'setDesignCapacity') {
            const g = await reg.latest(id, at)
            return [g, ...(await reg.edition(id, g, at))]
          }
          if (op.method === 'mintStock' && Number(op.args[1]) > 1) {
            const [version, n] = await c.MintController.issuance(...op.args, at)
            return [version, n]
          }
        }
        check(
          readable(await context({ blockTag: op.block })) === readable(await context({})),
          '链上设置已变化，请刷新后重新预览',
        )
      }
      const method = c[op.target][op.method]
      await method.staticCall(...op.args, { from: account })
      const gas = await method.estimateGas(...op.args, { from: account })
      const tx = await method.populateTransaction(...op.args)
      return { to: tx.to, data: tx.data, gas: String(gas), chainId: m.chainId, from: account }
    }
    async function send(op, approved, submitted = () => {}) {
      const tx = await prepare(op)
      for (const k of ['chainId', 'from', 'data', 'to'])
        check(tx[k] === approved[k], '交易内容有变，请重新预览')
      const related = op.target==='MonetaryPolicy'?['Seed','OfficialStore','Farm']:[]
      if(op.target==='VillageEconomy')related.push('MonetaryPolicy')
      if(op.method==='fundEvent')related.push('VillageEconomy')
      if(op.method==='listChecked'&&op.restock&&c.WishingPool)related.push('WishingPool')
      if (op.method==='setAnimalTerms' || op.method==='setBudgetChecked') related.push('Homestead')
      if(withdrawalMethods.includes(op.method)){
        related.push(op.token)
        if(op.target!=='Treasury')related.push('Homestead')
        if(op.target==='WishingPool')related.push('Genesis','OfficialStore')
        if(op.token==='Animals')related.push('RoundPolicy')
        if(op.args[1]===a.BuybackTreasury)related.push('BuybackTreasury')
      }
      if (['forward', 'setPrice'].includes(op.method)) {
        const assets = op.method === 'forward' ? ['Seed', ...groups] : ['USDC']
        const name = assets.find(n => a[n] === op.args[0])
        check(name && (!op.token || op.token === name), '资产与本轮清单或预览不匹配')
        related.push(name)
        if (op.method === 'forward') related.push(name === 'Seed' ? 'BuybackTreasury' : 'OfficialStore')
      }
      if(op.target==='PaidDraw'){
        related.push('Genesis','AttributeRegistry')
        if(op.method==='openBatch')related.push(op.currency==='SEED'?'Seed':'USDC','Treasury')
      }
      if(op.target==='UnlockCatalog')related.push('Homestead','Farms','Genesis','RoundPolicy','Wildlife','Habitat')
      if(op.method==='grantUnlock')related.push('Farms','Workshop','Wildlife','Genesis','RoundPolicy','FarmBalance','Habitat')
      if(op.target==='FarmRoster')related.push('Homestead')
      if(op.target==='DesignCatalog')related.push('Genesis','GenesisCharacters','Houses','Furniture','WishingPool')
      if(isBoutique(op.target)&&c.DesignCatalog)related.push('DesignCatalog')
      if(isBoutique(op.target))related.push('Genesis','GenesisCharacters','Houses','WishingPool',op.target==='Apparel'?'Furniture':'Apparel')
      const pinned=op.target==='GameSessions'?{
        addresses:{GameSessions:getAddress(gateway)},codeHashes:{GameSessions:gatewayHash}
      }:targets
      await checkTargets(provider, pinned, tx, op.target, related)
      await assertSession()
      const id = await wallet.request({
        method: 'eth_sendTransaction',
        params: [{ from: account, to: tx.to, data: tx.data, chainId: '0x' + m.chainId.toString(16) }],
      })
      submitted(id)
      await confirmWalletTx(provider, tx, id)
      return id
    }
    async function detail(r, s) {
      const at = { blockTag: s.block }
      if (r.g > 1) {
        const [version, issued, limits, rules, payment] = await c.MintController.issuance(...identity(r), at)
        check(String(issued) === r.issued, '累计发行记录不一致')
        Object.assign(r, {
          version: String(version),
          terms: plain(limits),
          rules: plain(rules),
          recipe: payment.map(plain),
        })
      }
      const [price, budget, n, spent, total] = await c.OfficialStore.pricing(...identity(r), at)
      r.price = plain(price)
      s.budgets[r.c] = String(budget)
      r.usage = { units: String(n), spent: String(spent), category: String(total) }
    }
    await assertSession()
    const mail=adminSession(createSocial,{account,genesis:a.Genesis,chainId:m.chainId,contracts:c,provider,assertSession})
    return {
      ...mail,
      sealedFor:(create,valid)=>create({wallet,account,genesis:a.Genesis,provider,chainId:m.chainId,
        identity:async()=>{await mail.mailAt()},allowed:()=>!closed&&valid()}),
      state,
      contracts: c,
      get custodyAddresses(){return targets.addresses},
      manifest: normalized,
      account,
      reload,
      questBudget: (player, blockTag) => readBudget(c.NpcBoard, addr(player), { blockTag }),
      prepare,
      send,
      detail,
      close: () => { closed = true; provider.destroy(); mail.social?.disconnect()?.catch?.(()=>{}) },
    }
  } catch (e) {
    provider.destroy()
    throw e
  }
}

// History is reverse chronological. Locate the cutoff among sales, not among
// millions of chain blocks. Classify each sale only once, including equal dates.
export async function salesWindow(p,history,start,now){
  const events=history.filter(e=>e.sale),sold={},since=now-7*86400
  const first=(await p.getBlock(start)).timestamp
  const days=Math.min(7,Math.max(1,Math.ceil((now-first)/86400)))
  let i=0,end=events.length
  if(first<since){
    while(i<end){
      const mid=Math.floor((i+end)/2)
      if((await p.getBlock(events[mid].block)).timestamp>since)i=mid+1
      else end=mid
    }
  }
  for(const {sale} of events.slice(0,end))sold[sale.key]=add(sold[sale.key],sale.units)
  return {sold,days}
}
