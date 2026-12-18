import { Contract, ContractFactory, Interface, keccak256, ZeroAddress } from './ethers.min.js'

export const chains = { local: 31337, sepolia: 84532 }
export const wrapper = '0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed'
export function genesisInput(abi,genesis) {
  check(genesis,'Choose a Genesis configuration with BLOCKSHIRE_GENESIS')
  const data = new Interface(abi).encodeFunctionData('prepare',[genesis])
  return {genesis,genesisDigest:keccak256('0x'+data.slice(10))}
}
function checkPlan(abi,m) {
  check(genesisInput(abi,m.genesis).genesisDigest===m.genesisDigest,'Genesis configuration mismatch')
}
const managedFiles = { TalentLogic:'TalentLogic', GenesisPlan:'GenesisPlan',TalentBook:'TalentBook', MintController:'MintController', OfficialStore:'OfficialStore',
  BuybackTreasury:'OfficialStore',TriggerRegistry:'TriggerRegistry', Habitat:'Wildlife',Workshop:'Workshop',
  ItemVault:'MintController',CharacterVault:'MintController',HouseVault:'MintController',FarmVault:'MintController',PetVault:'MintController' }
const vaults=['CharacterVault','HouseVault','FarmVault','PetVault']
export const files = {
  ...managedFiles,
  AttributeRegistry: 'AttributeRegistry', GameEngine: 'GameEngine',
  RoundRandomness: 'RoundRandomness', Genesis: 'Genesis', Homestead: 'Homestead',
  Wildlife: 'Wildlife', Marketplace: 'Marketplace', Seed: 'GenesisAssets',
  GenesisCharacters: 'GenesisAssets', Houses: 'GenesisAssets', Farms: 'GenesisAssets',
  Farm:'GenesisAssets', Items:'GenesisAssets', Treasury: 'Admission', MockUSDC: 'TestDollar', MockUSDT: 'TestDollar'
}
export function check(ok, message) { if (!ok) throw Error(message) }
export async function network(provider, profile) {
  const chain = Number(await provider.send('eth_chainId', []))
  check(chain === chains[profile], 'Wrong chain for ' + profile)
  if (profile === 'local') {
    check(/anvil/i.test(await provider.send('web3_clientVersion', [])), 'Local requires Anvil')
  } else {
    check(await provider.getCode(wrapper) !== '0x', 'Missing Base Sepolia VRF wrapper')
    const vrf = new Contract(wrapper, ['function typeAndVersion() view returns (string)'], provider)
    check((await vrf.typeAndVersion()).startsWith('VRFV2PlusWrapper '), 'Unexpected wrapper version')
  }
}

const collectionLinks = {
  Genesis: { source: 'RoundRandomness', homestead: 'Homestead', characters: 'GenesisCharacters',
    houses: 'Houses', farms: 'Farms', treasury: 'Treasury', seed: 'Seed' },
  Homestead: { admission: 'Genesis', wildlife: 'Wildlife', items: 'FarmItems', currency: 'Seed',
    characters: 'GenesisCharacters', houses: 'Houses', farms: 'Farms', shop: 'Treasury' },
  Wildlife: { home: 'Homestead', source: 'RoundRandomness', reader: 'Genesis' },
  RoundRandomness: { genesis: 'Genesis', wildlife: 'Wildlife', i_vrfV2PlusWrapper: 'Wrapper' },
  Marketplace: { game: 'Genesis', pets: 'Wildlife', items: 'FarmItems', seed: 'Seed',
    treasury: 'Treasury', characters: 'GenesisCharacters', houses: 'Houses', farms: 'Farms' },
  Seed: { issuer: 'Genesis' }, FarmItems: { issuer: 'Homestead', reader: 'Genesis' },
  Houses: { issuer: 'Homestead', reader: 'Genesis' }, Farms: { issuer: 'Homestead', reader: 'Genesis' },
  GenesisCharacters: { issuer: 'Homestead', reader: 'Genesis' }
}

const priorLinks = {
  ...collectionLinks,
  Genesis: {...collectionLinks.Genesis, attributes:'AttributeRegistry', engine:'GameEngine'},
  Homestead: {...collectionLinks.Homestead, attributes:'AttributeRegistry', engine:'GameEngine'},
  AttributeRegistry: {game:'Genesis'},
  GameEngine: {attributes:'AttributeRegistry'}
}

const links = JSON.parse(JSON.stringify(priorLinks))
delete links.FarmItems
for(const mod of ['Homestead','Marketplace']) Object.assign(links[mod],{farmGoods:'Farm',items:'Items'})
for(const name of ['Farm','Items']) links[name]={issuer:'Homestead',reader:'Genesis'}
links.Wildlife.workshop='Workshop'
links.Workshop={home:'Homestead',ranch:'Wildlife'}

// Older, already deployed manifests keep their original addresses and ABI.
// Only a read-only selection may use this path. All new builds require six collections.
function oldLinks() {
  const old = JSON.parse(JSON.stringify(collectionLinks))
  delete old.Houses
  delete old.Farms
  old.GenesisProperties = { issuer: 'Homestead' }
  for (const key of ['GenesisCharacters', 'FarmItems', 'Wildlife']) delete old[key].reader
  for (const key of ['Genesis', 'Homestead', 'Marketplace']) {
    delete old[key].houses
    delete old[key].farms
    old[key].properties = 'GenesisProperties'
  }
  return old
}

async function codeHashes(provider, addresses, legacy = false, prior = false) {
  const result = {}
  const keys = Object.keys(files).filter(k=>addresses.TalentLogic || k!=='TalentLogic').filter(k=>addresses.GenesisPlan || !['GenesisPlan','TalentBook'].includes(k)).filter(k=>addresses.MintController || !(k in managedFiles)).filter(n => !prior || !['AttributeRegistry','GameEngine'].includes(n))
  if (!addresses.Items) {
    for (const k of ['Items','Farm','Workshop']) if(keys.includes(k)) keys.splice(keys.indexOf(k),1)
    keys.push('FarmItems')
  }
  const names = legacy ? [...keys.filter(n => n !== 'Houses' && n !== 'Farms'), 'GenesisProperties'] : keys
  for (const name of [...names, 'Wrapper']) {
    const code = await provider.getCode(addresses[name])
    check(code !== '0x', 'No deployed code for ' + name)
    result[name] = keccak256(code)
  }
  return result
}

export async function verifyLive(provider, profile, m, abis) {
  const a = m.addresses
  check(profile === 'local' || a.Wrapper === wrapper, 'Wrong Base Sepolia wrapper')
  const contract = name => new Contract(a[name], abis[name], provider)
  check(await contract('RoundRandomness').roundId() === m.roundId, 'Stale round ID')
  const legacy = !!a.GenesisProperties && !a.Houses && !a.Farms && !!abis.GenesisProperties
  const prior = !a.GameEngine && !a.AttributeRegistry && !abis.GameEngine && !abis.AttributeRegistry &&
    !abis.Genesis.some(e=>e.type==='function' && e.name==='engine')
  check(!legacy || prior,'Inconsistent collection layout')
  const managed=abis.AttributeRegistry?.some(e=>e.name==='bindEconomy')
  check(!!managed===!!a.MintController,'Missing or unexpected economy')
  const plans=!!abis.Seed.some(e=>e.name==='plan')
  check(plans===!!a.GenesisPlan && plans===!!a.TalentBook,'Unexpected configuration layout')
  if(plans){
    const extended = abis.Homestead.some(e=>e.name==='talentLogic')
    check(extended===!!a.TalentLogic,'Unexpected conditional talent layout')
    if(extended) check(await contract('Homestead').talentLogic()===a.TalentLogic &&
      await contract('TalentLogic').home()===a.Homestead,'Wrong talent resolver')
    checkPlan(abis.GenesisPlan,m)
    const plan=contract('GenesisPlan'), book=contract('TalentBook')
    check(await contract('Seed').plan()===a.GenesisPlan && await plan.game()===a.Genesis &&
      await plan.digest()===m.genesisDigest && await plan.finalized(),'Wrong Genesis plan')
    check(await contract('MintController').talents()===a.TalentBook && await contract('AttributeRegistry').talents()===a.TalentBook &&
      await book.registry()===a.AttributeRegistry && await book.home()===a.Homestead && await book.controller()===a.MintController,'Wrong TalentBook')
  }
  if(managed){
    const reg=contract('AttributeRegistry'), controller=contract('MintController'), store=contract('OfficialStore')
    check(await reg.controller()===a.MintController && await controller.game()===a.Genesis &&
      await controller.registry()===a.AttributeRegistry && await controller.triggers()===a.TriggerRegistry &&
      await contract('TriggerRegistry').controller()===a.MintController &&
      await reg.inventory()===a.OfficialStore && await controller.store()===a.OfficialStore &&
      await store.game()===a.Genesis && await store.pool()===a.BuybackTreasury &&
      await contract('BuybackTreasury').store()===a.OfficialStore && await contract('BuybackTreasury').seed()===a.Seed &&
      await contract('Wildlife').habitat()===a.Habitat,'Economy binding mismatch')
    check(await controller.vault(9)===a.ItemVault && await contract('ItemVault').store()===a.OfficialStore,'Item vault mismatch')
    for(const [i,name] of vaults.entries())check(await controller.vault(i)===a[name] &&
      await contract(name).store()===a.OfficialStore,'Recipe vault mismatch')
  }
  const split = !!abis.Homestead.some(e=>e.name==='farmGoods')
  check(split===!!a.Farm && split===!!a.Items && split===!!a.Workshop && split!==!!a.FarmItems, 'Inconsistent inventory layout')
  if(split){
    check(!(await contract('Farm').tools()) && await contract('Items').tools(), 'Inventory kinds swapped')
    check(await contract('GameEngine').factory()===a.RoundRandomness,'Inventory factory mismatch')
  }
  const hashes = await codeHashes(provider, a, legacy, prior)
  if (!legacy) {
    const collections = ['GenesisCharacters', 'Houses', 'Farms', 'Wildlife', ...(split?['Farm','Items']:['FarmItems'])]
    check(new Set(collections.map(name => a[name].toLowerCase())).size === collections.length, 'Collections must be distinct')
    check(!(await contract('Houses').isFarm()) && await contract('Farms').isFarm(), 'Collection kind mismatch')
    for (const name of collections) {
      const standard = ['GenesisCharacters', 'Wildlife'].includes(name) ? '0x80ac58cd' : '0xd9b67a26'
      check(await contract(name).supportsInterface(standard), 'Unexpected token standard for ' + name)
    }
  }
  for (const [name, digest] of Object.entries(hashes)) {
    check(digest === m.codeHashes[name], 'Runtime code changed at ' + name)
  }
  for (const [name, pairs] of Object.entries(legacy ? oldLinks() : prior ? collectionLinks : split ? links : priorLinks)) {
    const client = contract(name)
    for (const [getter, target] of Object.entries(pairs)) {
      check(await client[getter]() === a[target], name + '.' + getter + ' mismatch')
    }
  }
  check(await contract('MockUSDC').symbol() === 'MockUSDC' &&
    await contract('MockUSDT').symbol() === 'MockUSDT' && a.MockUSDC !== a.MockUSDT, 'Invalid faucets')
  check(await contract('RoundRandomness').maxFee() === BigInt(m.maxFeeWei), 'Fee cap mismatch')
  return m
}

export const publicActions = ['RoundRandomness','MockUSDC','MockUSDT','Genesis','prepareGenesis','finalizeGenesis','Homestead','linkHomestead','Wildlife',
  'linkWildlife','bind','Marketplace','MintController','bindEconomy','fund','open MockUSDC','open MockUSDT']

// A wallet can relay administrative calls. Authenticate the expected contract's
// event and postcondition instead of treating a bundler as the player.
export async function verifyEffect(action, receipt, m, clients) {
  const {addresses:a,roundId,deployer} = m
  const {game,home,relay} = clients
  function event(target, name, args) {
    const expected = target.interface.encodeEventLog(target.interface.getEvent(name),args)
    const ok = receipt.logs.some(log => log.address.toLowerCase() === target.target.toLowerCase()
      && log.data === expected.data && log.topics.length === expected.topics.length
      && expected.topics.every((topic,i)=>topic === log.topics[i]))
    check(ok,'Missing or incorrect '+name+' event')
  }
  switch (action) {
    case 'prepareGenesis':
      event(clients.plan,'Prepared',[m.genesisDigest])
      check(await clients.plan.digest()===m.genesisDigest,'Wrong plan digest')
      break
    case 'finalizeGenesis':
      event(clients.plan,'Finalized',[m.genesisDigest])
      check(await clients.plan.finalized(),'Genesis is not finalized')
      break
    case 'linkHomestead':
      event(game,'HomesteadLinked',[a.Homestead])
      check(await game.homestead() === a.Homestead,'Homestead binding mismatch')
      break
    case 'linkWildlife':
      event(home,'WildlifeLinked',[a.Wildlife])
      check(await home.wildlife() === a.Wildlife,'Wildlife binding mismatch')
      break
    case 'bind':
      event(relay,'Bound',[roundId,a.Genesis,a.Wildlife])
      check(await relay.genesis() === a.Genesis && await relay.wildlife() === a.Wildlife,'Relay binding mismatch')
      break
    case 'bindEconomy':
      event(clients.registry,'EconomyBound',[a.MintController,a.OfficialStore])
      check(await clients.registry.controller()===a.MintController,'Wrong controller')
      break
    case 'fund':
      event(relay,'Funded',[deployer,BigInt(m.budgetWei)])
      break
    case 'open MockUSDC':
    case 'open MockUSDT': {
      const token = a[action.slice(5)]
      event(game,'QuoteChanged',[token,1000000n,1n])
      const [price,version] = await game.quotes(token)
      check(price===1000000n && version===1n,'Unexpected opening quote')
      break
    }
    default: throw Error('Unexpected non-creation action')
  }
}

function confirmed(rec, mined) {
  check(mined?.status===1 && mined.hash===rec.hash,'Invalid receipt for '+rec.action)
  if (rec.blockHash) check(rec.blockHash===mined.blockHash,'Receipt block changed')
  return {action:rec.action,hash:rec.hash,block:mined.blockNumber,blockHash:mined.blockHash,
    gas:mined.gasUsed.toString(),sender:mined.from}
}

async function gameAddresses(a, game) {
  Object.assign(a,{Seed:await game.seed(),Treasury:await game.treasury(),
    AttributeRegistry:await game.attributes(),GameEngine:await game.engine()})
  a.GenesisPlan=await new Contract(a.Seed,['function plan() view returns(address)'],game.runner).plan()
}
async function economyAddresses(a,controller,artifacts,provider) {
  a.TalentBook=await controller.talents()
  a.OfficialStore=await controller.store()
  a.ItemVault=await controller.vault(9)
  a.TriggerRegistry=await controller.triggers()
  a.BuybackTreasury=await new Contract(a.OfficialStore,artifacts.OfficialStore.abi,provider).pool()
  const pets=new Contract(a.Wildlife,artifacts.Wildlife.abi,provider)
  a.Habitat=await pets.habitat()
  a.Workshop=await pets.workshop()
  for(const [i,name] of vaults.entries())a[name]=await controller.vault(i)
}
async function homeAddresses(a, home) {
  a.TalentLogic=await home.talentLogic()
  Object.assign(a,{Farm:await home.farmGoods(),Items:await home.items(),GenesisCharacters:await home.characters(),
    Houses:await home.houses(),Farms:await home.farms()})
}

// Rebuild a prefix using canonical receipts and exact constructor inputs.
// Imported addresses are never used to construct a transaction.
export async function restorePrefix(provider, artifacts, meta, prior, notify=()=>{}) {
  checkPlan(artifacts.GenesisPlan.abi,meta)
  const records=prior.receipts
  check(meta.profile==='sepolia' && meta.chainId===84532,'Base Sepolia only')
  for (const k of ['schema','chainId','profile','deployer','tag','buildSha256','abiSha256','genesisDigest']) {
    check(prior[k]===meta[k],'Wrong checkpoint '+k)
  }
  check(Array.isArray(records) && records.length>=10 && records.length<=17,'Expected 10–17 receipts')
  check(/^0x[0-9a-f]{64}$/.test(prior.roundId),'Invalid round ID')
  check(BigInt(prior.maxFeeWei)>0n && BigInt(prior.budgetWei)>=BigInt(prior.maxFeeWei),'Invalid fee settings')
  await network(provider,'sepolia')
  const {roundId,budgetWei,maxFeeWei,created}=prior
  const m={...meta,roundId,budgetWei,maxFeeWei,created,addresses:{Wrapper:wrapper},receipts:[]}
  const a=m.addresses
  const clients={}
  const tip=await provider.getBlockNumber()
  for (const [i,rec] of records.entries()) {
    const action=publicActions[i]
    notify(action,i)
    check(rec.action===action && /^0x[0-9a-f]{64}$/.test(rec.hash),'Invalid checkpoint sequence')
    const mined=await provider.getTransactionReceipt(rec.hash)
    check(mined && tip>mined.blockNumber,'等待原交易确认，禁止重复发出 '+action)
    const verified=confirmed(rec,mined)
    if (['RoundRandomness','MockUSDC','MockUSDT','Genesis','Homestead','Wildlife','Marketplace','MintController'].includes(action)) {
      check(mined.from===m.deployer && mined.to===null && mined.contractAddress,'Invalid creation '+action)
      const params={
        RoundRandomness:[wrapper,roundId,BigInt(maxFeeWei)], MockUSDC:[true], MockUSDT:[false],
        Genesis:[m.deployer,a.RoundRandomness],Homestead:[m.deployer,a.Seed,a.Treasury,a.Genesis],Wildlife:[a.Homestead,a.RoundRandomness],Marketplace:[a.Genesis],MintController:[a.Genesis]
      }[action]
      const artifact=artifacts[action]
      const expected=await new ContractFactory(artifact.abi,artifact.bytecode.object).getDeployTransaction(...params)
      const tx=await provider.getTransaction(rec.hash)
      check(tx && tx.hash===rec.hash && tx.data===expected.data && tx.value===0n &&
        tx.from===m.deployer && tx.to===null && tx.blockHash===mined.blockHash,'Unexpected creation input '+action)
      a[action]=mined.contractAddress
      if (action==='RoundRandomness') clients.relay=new Contract(a[action],artifact.abi,provider)
      if (action==='Genesis') {
        clients.game=new Contract(a.Genesis,artifact.abi,provider)
        await gameAddresses(a,clients.game)
        clients.plan=new Contract(a.GenesisPlan,artifacts.GenesisPlan.abi,provider)
        clients.registry=new Contract(a.AttributeRegistry,artifacts.AttributeRegistry.abi,provider)
      }
      if(action==='MintController') {
        await economyAddresses(a,new Contract(a.MintController,artifact.abi,provider),artifacts,provider)
      }
      if (action==='Homestead') {
        clients.home=new Contract(a.Homestead,artifact.abi,provider)
        await homeAddresses(a,clients.home)
      }
    } else await verifyEffect(action,mined,m,clients)
    m.receipts.push(verified)
  }
  for (const [name,address] of Object.entries(a)) {
    if(records.length===13 && !prior.addresses[name] && name in managedFiles && name!=='MintController') continue
    check(prior.addresses[name]===address,'Unexpected checkpoint address '+name)
  }
  const {relay,game,home}=clients
  check(await relay.roundId()===roundId && await relay.maxFee()===BigInt(maxFeeWei),'Wrong relay round')
  const pets=new Contract(a.Wildlife,artifacts.Wildlife.abi,provider)
  check(await game.source()===a.RoundRandomness && await pets.source()===a.RoundRandomness
    && await pets.home()===a.Homestead && await home.admission()===a.Genesis,'Wrong game wiring')
  for(const c of [game,home,relay]) check(await c.owner()===m.deployer,'Unexpected owner')
  await checkRemaining(provider,m,clients)
  if (records.length===17) {
    m.codeHashes=await codeHashes(provider,a)
    await verifyLive(provider,'sepolia',m,Object.fromEntries(Object.entries(artifacts).map(([k,v])=>[k,v.abi])))
  }
  return m
}

async function checkRemaining(provider,m,{game,relay}) {
  const n=m.receipts.length
  if (n===10) check(await relay.genesis()===ZeroAddress && await relay.wildlife()===ZeroAddress,
    '绑定已经完成，请使用更新的进度记录。')
  if (n<15) check(await provider.getBalance(m.addresses.RoundRandomness)===0n,'随机数合约已有余额，停止重复拨款。')
  for (const [i,name] of ['MockUSDC','MockUSDT'].entries()) {
    if (n<16+i) check((await game.quotes(m.addresses[name]))[1]===0n,'报价已设置，请使用更新的进度记录。')
  }
}


// Shared executor for Anvil, encrypted test keystores and browser wallets.
// The caller saves each transaction hash before waiting for confirmations.
export async function deployContracts(signer, artifacts, m, options) {
  checkPlan(artifacts.GenesisPlan.abi,m)
  const provider = signer.provider
  const { profile, roundId, deployer, addresses: a, receipts } = m
  const local = profile === 'local'
  const budget = BigInt(m.budgetWei)
  const maxFee = BigInt(m.maxFeeWei)
  check(budget >= maxFee && maxFee > 0n, 'Invalid funding')
  const resumed = !local && options.verifiedResume===true
  const prefix=receipts.length
  check(m.chainId===chains[profile] && (resumed ? prefix>=10 && prefix<17 : prefix===0),'Unexpected deployment state')
  const clients={}
  check(await signer.getAddress() === deployer, 'Wrong deployer')
  await network(provider, profile)
  const abis = Object.fromEntries(Object.entries(artifacts).map(([k,v]) => [k,v.abi]))
  async function record(action, tx) {
    const rec = { action, hash: tx.hash }
    receipts.push(rec)
    options.save(m)
    options.log?.(action + ' ' + tx.hash)
    const mined = await tx.wait(local ? 1 : 2, local ? 30000 : 180000)
    const fields=confirmed(rec,mined)
    if (Object.hasOwn(a,action)) {
      check(mined.from===deployer && mined.contractAddress===a[action],'Unexpected creation receipt')
    } else await verifyEffect(action,mined,m,clients)
    Object.assign(rec,fields)
    options.save(m)
  }
  async function create(name, ...args) {
    const artifact = artifacts[name]
    const factory = new ContractFactory(artifact.abi, artifact.bytecode.object, signer)
    const contract = await factory.deploy(...args)
    a[name] = await contract.getAddress()
    await record(name, contract.deploymentTransaction())
    return contract
  }
  if (!resumed) {
    if (local) await create('Wrapper')
    else a.Wrapper = wrapper
    clients.relay=await create('RoundRandomness',a.Wrapper,roundId,maxFee)
    await create('MockUSDC',true)
    await create('MockUSDT',false)
    clients.game=await create('Genesis',deployer,a.RoundRandomness)
    await gameAddresses(a,clients.game)
    clients.plan=new Contract(a.GenesisPlan,abis.GenesisPlan,signer)
    await record('prepareGenesis',await clients.plan.prepare(m.genesis))
    await record('finalizeGenesis',await clients.game.finalizeGenesis(m.genesisDigest))
    clients.home=await create('Homestead',deployer,a.Seed,a.Treasury,a.Genesis)
    await homeAddresses(a,clients.home)
    await record('linkHomestead',await clients.game.linkHomestead(a.Homestead))
    await create('Wildlife',a.Homestead,a.RoundRandomness)
    await record('linkWildlife',await clients.home.linkWildlife(a.Wildlife))
  } else {
    clients.relay=new Contract(a.RoundRandomness,abis.RoundRandomness,signer)
    clients.game=new Contract(a.Genesis,abis.Genesis,signer)
    clients.home=new Contract(a.Homestead,abis.Homestead,signer)
    await checkRemaining(provider,m,clients)
  }
  const {relay,game}=clients
  if (prefix<11) await record('bind',await relay.bind(a.Genesis,a.Wildlife))
  if (prefix<12) await create('Marketplace',a.Genesis)
  clients.registry=new Contract(a.AttributeRegistry,abis.AttributeRegistry,signer)
  if(prefix<13){
    const controller=await create('MintController',a.Genesis)
    await economyAddresses(a,controller,artifacts,provider)
    options.save(m)
  }
  if(prefix<14) await record('bindEconomy',await clients.registry.bindEconomy(a.MintController))
  for (const name of ['Genesis', 'Homestead', 'Treasury', 'RoundRandomness']) {
    const owner = await new Contract(a[name], artifacts[name].abi, provider).owner()
    check(owner === deployer, name + ' unexpected initial owner')
  }
  m.codeHashes = await codeHashes(provider, a)
  await verifyLive(provider, profile, m, abis)
  if (prefix<15) {
    if (resumed) check(await provider.getBalance(a.RoundRandomness)===0n,'Relay already funded')
    await record('fund',await signer.sendTransaction({to:a.RoundRandomness,value:budget}))
  }
  for (const [i,name] of ['MockUSDC','MockUSDT'].entries()) {
    if (prefix<16+i) {
      if (resumed) check((await game.quotes(a[name]))[1]===0n,'Admission already open')
      await record('open '+name,await game.setPrice(a[name],1000000n))
    }
  }
  await verifyLive(provider, profile, m, abis)
  return m
}
