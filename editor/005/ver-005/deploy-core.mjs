import { Contract, ContractFactory, Interface, getCreateAddress, id, keccak256, ZeroAddress } from './ethers.min.js'

export const releaseTag = 'ver-005-dev'
// The wallet creates only these eleven contracts. All other linked modules
// are reached through their public interfaces, including the existing wrapper.
export const publicCreations = Object.freeze({
  EstateFactory:['src/EstateFactory.sol','EstateFactory'],
  FarmSupport:['src/FarmSupport.sol','FarmSupport'],
  BalanceFactory:['src/FarmBalance.sol','BalanceFactory'],
  RoundFactory:['src/Launch.sol','LaunchFactory'],
  RoundRandomness:['src/testnet/RoundRandomness.sol','RoundRandomness'],
  Genesis:['src/Genesis.sol','Genesis'],
  Homestead:['src/Homestead.sol','Homestead'],
  Wildlife:['src/Wildlife.sol','Wildlife'],
  Marketplace:['src/Launch.sol','LaunchMarket'],
  MintController:['src/MintController.sol','MintController'],
  MonetaryPolicy:['src/MonetaryPolicy.sol','MonetaryPolicy'],
})
export function deploymentCode(artifacts,tag) {
  return Object.fromEntries(Object.entries(artifacts).map(([name,artifact])=>
    [name,tag===releaseTag && !Object.hasOwn(publicCreations,name)?'0x':artifact.bytecode.object]))
}
export const previousTags = Object.freeze(['ver-004-rc6','ver-004-rc5','ver-004-rc4','ver-004-rc3','ver-004-rc2','ver-004-rc1','ver-003-rc5','ver-003-rc4','ver-003-rc3','ver-003-rc2','ver-003-rc1'])
// Only local test worlds may use arbitrary labels. Browser signing, recovery
// and Base Sepolia deployment must all target this exact candidate.
export function checkDeploymentTag(tag,profile='sepolia') {
  if(tag===releaseTag) return
  if(previousTags.includes(tag)) throw Error('此记录属于 Ver. '+tag.slice(4,7)+' '+tag.slice(-3).toUpperCase()+
    '，无法导入 Ver. 005。请保留原进度，勿重发已提交的交易。')
  check(profile==='local' && typeof tag==='string' && !/^(?:ver|qa)-/i.test(tag),
    '此部署包仅支持 Ver. 005。请核对版本，勿重发已提交的交易。')
}
// This compiler emits both constants in the store runtime. Catch a mislabeled
// earlier deployment even when its own code hashes agree with its manifest.
// This is an additional version check, not authentication of arbitrary code.
export function checkStoreRuntime(code) {
  const runtime=code.toLowerCase()
  check(runtime.includes(id('burnProduce(uint256,uint256,uint256,uint256)').slice(2,10)) &&
    runtime.includes(id('ProduceBurned(uint256,uint256,uint256)').slice(2)),
    'OfficialStore runtime is incompatible with Ver. 005')
}
// The FarmBalance runtime must support both funding and recovering reserves.
// Its linked address and complete runtime hash are verified separately.
export function checkFeederRuntime(code) {
  const runtime=code.toLowerCase()
  check(runtime.includes(id('FeedStored(address,uint8,uint256)').slice(2)),
    'FarmBalance runtime is missing the RC7 automatic feeding event')
  for(const method of ['unlockFeeder(uint8,uint32)','withdrawFeed(uint8)','feedStock(address,uint8)','feederState(address,uint8,uint8)']) {
    check(runtime.includes(id(method).slice(2,10)), 'FarmBalance runtime is incompatible with Ver. 005')
  }
}
// The first CREATE inside BalanceFactory's constructor is the locked logic.
// The clone's 45-byte ERC-1167 runtime must point to this exact target. The
// logic contains no immutable substitutions, so its runtime is release-pinned.
// Linux, Foundry v1.11.0, solc 0.8.30. Includes the natural lifetime cutoff.
// Linked gameplay sources are included in the Solidity metadata, including IVitality.
const currentLogicHash = '0x0d673e25d6816f1b9fc50cbb533856c760040f60ce57d69f5a7b9e7ccdc1a0a3'
const appraisalHash = '0xa3389fd6692ede1d379a82149b6fa8f79f6d906b0f7c6cb084f7e7559a02893e'
const talentHash = '0xa3818d0af2cdf0b3d08948ebc29b5790d3abd400498e569a8880a714167bd089'
const fixedLogicHash = '0x51a4aa32bfa9ecb807f09e007983c03036d3e62df1691b4ce3a201822b19c849'
const legacyLogicHash = '0x38fec1dac5be39a75f496b3a151a3c0ff1feefcaf9add27198b241d184547930'
export function balanceProxyRuntime(factory) {
  const target = getCreateAddress({from:factory,nonce:1}).slice(2).toLowerCase()
  return '0x363d3d373d3d3d363d73'+target+'5af43d82803e903d91602b57fd5bf3'
}
export function checkBalanceBinding(factory,implementation,proxy,logic,fixed='monetary') {
  check(getCreateAddress({from:factory,nonce:1})===implementation,'Wrong FarmBalance implementation origin')
  check(proxy.toLowerCase()===balanceProxyRuntime(factory),'Wrong FarmBalance proxy')
  checkFeederRuntime(logic)
  check(keccak256(logic)===(fixed==='monetary'?currentLogicHash:fixed ? fixedLogicHash : legacyLogicHash),'Wrong FarmBalance implementation code')
}
async function verifyBalanceBinding(provider,a,proxy,fixed) {
  const factory = new Contract(a.BalanceFactory,['function implementation() view returns(address)'],provider)
  const implementation = await factory.implementation()
  checkBalanceBinding(a.BalanceFactory,implementation,proxy,await provider.getCode(implementation),fixed)
  const logic = new Contract(implementation,['function home() view returns(address)'],provider)
  check(await logic.home()===implementation,'FarmBalance implementation must be locked')
}
async function verifyFeedingTerms(rules,at,life,monetary) {
  const [revision,price]=await Promise.all([rules.balanceRevision(at),rules.feederPrice(at)])
  check(revision===0n ? price===(monetary?80n:120n) : price>0n && price<=65535n,'Invalid feeder unlock price')
  // Read from the same block as the disposal quote. Later revisions are valid
  // even when the current terms differ from the initial deployment defaults.
  for(let start=0;start<11;start+=3) {
    const reads=Array.from({length:Math.min(3,11-start)},(_,i)=>rules.animalCare(start+i,at))
    for(const [h,s,c,d,k] of await Promise.all(reads)) {
      check(revision===0n ? h===9000n && s===18000n && c===(life?540000n:432000n) && d===1296000n && k===48n :
        0n<h && h<s && s<c && c<d && d<=31536000n && k>0n && k<=144n,'Invalid animal care rules')
    }
  }
}
export function checkReleaseInterface(tag,modules,profile='sepolia') {
  checkDeploymentTag(tag,profile)
  if(tag!==releaseTag) return
  // Check the signed argument order and read shapes before a wallet is used.
  // Browser data contains ABI arrays, the CLI passes compiler artifacts.
  const types=args=>args?.map(p=>(p.type==='tuple'||p.baseType==='tuple')?'('+types(p.components)+')':p.type).join(',')
  function requireMethod(name,method,inputs,outputs='',mutability=outputs?'view':'nonpayable') {
    const abi=modules[name]?.abi ?? modules[name]
    const valid=abi?.some(e=>e.type==='function' && e.name===method &&
      e.stateMutability===mutability && types(e.inputs)===inputs && types(e.outputs)===outputs)
    check(valid,'Ver. 005 缺少或不兼容的接口 '+name+'.'+method+'，请重新构建部署包。')
  }
  requireMethod('OfficialStore','burnProduce','uint256,uint256,uint256,uint256')
  requireMethod('OfficialStore','animalTerms','uint8','uint16[4],uint16,uint32,uint64,uint256,uint256')
  requireMethod('OfficialStore','setAnimalTerms','uint8,uint16[4],uint16,uint32,uint64')
  requireMethod('OfficialStore','animalQuote','uint256','uint256,uint64,uint8,uint8')
  requireMethod('OfficialStore','sellAnimalAt','uint256,uint256,uint256,uint64')
  for(const vault of ['Treasury','OfficialStore','BuybackTreasury','CharacterVault']) {
    requireMethod(vault,'withdraw','address,address,uint256')
    requireMethod(vault,'withdraw721','address,address,uint256')
    requireMethod(vault,'withdraw1155','address,address,uint256,uint256')
  }
  requireMethod('Homestead','animalAppraisal','','address')
  requireMethod('RoundPolicy','retireForStore','uint256,address')
  const runtime=modules.OfficialStore.deployedBytecode?.object
  if(runtime) checkStoreRuntime(runtime)
  requireMethod('Genesis','activateAndDraw','address,uint256,uint256')
  requireMethod('Genesis','drawGenesisBundle','uint8')
  requireMethod('Genesis','requestAdminBundle','')
  requireMethod('Genesis','bundled','uint256','bool')
  requireMethod('Homestead','equipStarter','address,uint8,uint256')
  requireMethod('Genesis','activate','address,uint256,uint256')
  requireMethod('Seed','MAX_SUPPLY','','uint256')
  requireMethod('Seed','monetary','','address')
  requireMethod('Seed','bindMonetary','address')
  requireMethod('MonetaryPolicy','initialize','')
  requireMethod('MonetaryPolicy','initialized','','bool')
  requireMethod('MonetaryPolicy','npc','','uint256')
  requireMethod('MonetaryPolicy','village','','address')
  requireMethod('MonetaryPolicy','questCash','','uint256')
  requireMethod('MonetaryPolicy','consumeFood','address,uint256,uint256')
  requireMethod('Farm','issueBeer','address,uint256')
  requireMethod('MonetaryPolicy','buyMeal','uint8,uint64,uint256,uint256')
  requireMethod('MonetaryPolicy','fundEvent','address,uint256,bytes32')
  requireMethod('MonetaryPolicy','seed','','address')
  requireMethod('MonetaryPolicy','shop','','address')
  requireMethod('MonetaryPolicy','pools','uint256','uint128,uint128')
  for(const name of ['game','goods','owner'])requireMethod('MonetaryPolicy',name,'','address')
  for(const name of ['ops','strategy','market','liquidity','lastDay','lastSlot','dailyBudget','issuedToday','activityBps','unallocated'])
    requireMethod('MonetaryPolicy',name,'','uint256')
  for(const name of ['taxBps','rateBps','target'])requireMethod('MonetaryPolicy',name,'','uint16')
  requireMethod('MonetaryPolicy','dayLimit','','uint128')
  requireMethod('MonetaryPolicy','shares','uint256','uint16')
  requireMethod('MonetaryPolicy','terms','uint256','uint32,uint32,uint16,uint16,bool,uint64,uint64,uint32')
  requireMethod('MonetaryPolicy','pendingReserve','','uint256,uint256,bytes32')
  requireMethod('MonetaryPolicy','configure','uint16,uint16,uint128,uint16,uint16[5]')
  requireMethod('MonetaryPolicy','setConsumption','uint256,uint16,bool')
  requireMethod('MonetaryPolicy','withdrawOperations','address,uint256,bytes32')
  requireMethod('MonetaryPolicy','queueReserve','uint256,bytes32')
  for(const name of ['releaseReserve','cancelReserve','settle'])requireMethod('MonetaryPolicy',name,'')
  requireMethod('MonetaryPolicy','quote','uint256,bool,uint128','uint256,uint256,uint256')
  requireMethod('MonetaryPolicy','trade','uint256,bool,uint128,uint256,uint256')
  requireMethod('MonetaryPolicy','kitchen','','uint16,uint16,uint16,uint16')
  requireMethod('MonetaryPolicy','setKitchen','uint16,uint16,uint16,uint16')
  requireMethod('MonetaryPolicy','lastMealDay','','uint256')
  requireMethod('MonetaryPolicy','lastMeals','','uint256')
  requireMethod('TalentLogic','ratesForTags','address,uint8,uint64','uint256,uint256')
  requireMethod('Workshop','wellPeriod','address','uint32')
  requireMethod('EstateFactory','createPlots','','address','nonpayable')
  requireMethod('FarmSupport','estates','','address')
  requireMethod('Homestead','cropland','','address')
  requireMethod('Genesis','paidDraw','','address')
  for(const name of ['Houses','Farms']) {
    requireMethod(name,'ownerOf','uint256','address')
    requireMethod(name,'tokensOf','address','uint256[]')
    requireMethod(name,'designOf','uint256','uint32')
    requireMethod(name,'serialOf','uint256','uint32')
  }
  requireMethod('FarmSupport','createRoster','','address','nonpayable')
  requireMethod('BalanceFactory','support','','address')
  requireMethod('BalanceFactory','implementation','','address')
  requireMethod('Homestead','farmRoster','','address')
  requireMethod('Homestead','farmKey','address','uint256')
  for(const name of ['Homestead','Wildlife','Habitat','Workshop','RoundPolicy','FarmBalance','NpcBoard'])
    requireMethod(name,'atFarm','uint256,bytes','bytes','nonpayable')
  requireMethod('Habitat','petFarm','uint256','uint256')
  requireMethod('Habitat','visitFarm','address','uint256')
  requireMethod('Habitat','equippedForFarm','address','tuple[]')
  requireMethod('FarmBalance','initialize','address,address')
  requireMethod('FarmBalance','onERC1155Received','address,address,uint256,uint256,bytes','bytes4','nonpayable')
  requireMethod('BalanceFactory','usdc','','address')
  requireMethod('RoundFactory','usdc','','address')
  requireMethod('USDC','symbol','','string')
  requireMethod('USDC','decimals','','uint8')
  requireMethod('USDC','balanceOf','address','uint256')
  requireMethod('USDC','allowance','address,address','uint256')
  requireMethod('USDC','approve','address,uint256','bool','nonpayable')
  check(!modules.MockUSDC && !modules.MockUSDT,'Unsupported admission currency')
  if(profile==='sepolia')check(!(modules.USDC?.abi??modules.USDC).some(e=>['faucet','claimed','mint'].includes(e.name)),
    'Public USDC must use the external token interface')
  requireMethod('RoundFactory','balanceFactory','','address')
  requireMethod('Marketplace','feeRevision','','uint64')
  requireMethod('Marketplace','setFee','uint256,uint64')
  requireMethod('Marketplace','listAtFee','address,uint256,uint128,uint128,uint64,uint256','uint256','nonpayable')
  requireMethod('NpcBoard','acceptAtTerms','uint256,uint256,uint256,uint256')
  requireMethod('NpcBoard','questTerms','uint256','uint16,uint16')
  requireMethod('NpcBoard','setQuestTerms','uint256,uint16,uint16,uint64')
  requireMethod('NpcBoard','questRevision','','uint64')
  requireMethod('NpcBoard','setQuestScale','uint16,uint64')
  requireMethod('RoundPolicy','initialSpeed','','uint8')
  requireMethod('RoundPolicy','animalNFT','','address')
  requireMethod('RoundPolicy','maxLifespan','uint256','uint32')
  requireMethod('RoundPolicy','setMaxLifespan','uint256,uint32,uint64')
  requireMethod('RoundPolicy','lifespanRevision','','uint64')
  // A livestock page needs both the serial index and the individual care
  // tuple. Verify the complete reader and cancellation path before deployment.
  requireMethod('RoundPolicy','liveCount','','uint256')
  requireMethod('RoundPolicy','serialAt','address,uint8,uint8','uint256')
  requireMethod('RoundPolicy','animalCareTraits','uint256','(uint32,uint32,uint32,uint32,uint16,uint8,uint8,uint32)')
  requireMethod('RoundPolicy','animalView','uint256','address,uint8,uint8,uint8,uint256,uint256,uint256,uint8,uint256,uint256')
  requireMethod('RoundPolicy','animalSale','uint256','uint256,uint64,uint16,uint256')
  requireMethod('RoundPolicy','cancelAnimal','uint256')
  requireMethod('RoundPolicy','buyAnimal','uint256,uint256,uint8,uint256,uint256')
  requireMethod('RoundPolicy','listAnimal','uint256,uint256,uint64,uint256')
  requireMethod('RoundPolicy','disposeAnimal','uint256,uint256')
  requireMethod('RoundPolicy','withdrawAnimal','uint256')
  requireMethod('RoundPolicy','restable','uint256,uint8,uint8')
  requireMethod('RoundPolicy','onERC1155Received','address,address,uint256,uint256,bytes','bytes4','nonpayable')
  requireMethod('Homestead','cropExpiresAt','address,uint8','uint256')
  requireMethod('RoundPolicy','speedRevision','','uint64')
  requireMethod('RoundPolicy','setSpeed','uint8,uint64')
  requireMethod('Workshop','penCare','address,uint8','uint32,uint32,uint32,uint16')
  requireMethod('Homestead','unlockCatalog','','address')
  requireMethod('Homestead','grantUnlock','address,uint256,uint8,uint8,uint8,uint8')
  requireMethod('Workshop','expansionOf','uint256','uint8,uint8')
  requireMethod('Workshop','unlockChecked','bool,uint8,uint256,uint256')
  requireMethod('FarmBalance','weatherRevision','','uint64')
  requireMethod('FarmBalance','penFeeding','address,uint8','uint32,uint32,uint32,uint32,uint16')
  requireMethod('FarmBalance','feederUnlocked','address,uint8','bool')
  requireMethod('FarmBalance','feederState','address,uint8,uint8','uint8,uint256,uint256')
  requireMethod('FarmBalance','unlockFeeder','uint8,uint32')
  requireMethod('FarmBalance','withdrawFeed','uint8')
  requireMethod('FarmBalance','feedStock','address,uint8','uint16,uint256,uint8')
  requireMethod('Farm','safeTransferFrom','address,address,uint256,uint256,bytes')
  const feeder=modules.FarmBalance.deployedBytecode?.object
  if(feeder) checkFeederRuntime(feeder)
  for(const [name,key,values] of [
    ['cropCare','uint8','uint16,uint16,uint16,uint8'],
    ['animalCare','uint8','uint32,uint32,uint32,uint32,uint16'],
    ['feederPrice','','uint32'],
    ['disposalRule','','uint16,uint16,uint16'],
    ['expansion','bool,uint8','uint256,uint256'],
    ['actionWear','uint256','uint16'],
    ['wellRecovery','','uint32'],
    ['starterCounts','','uint8,uint8,uint8'],
    ['encounterRate','','uint16'],
    ['troughRule','','uint32,uint16'],
    ['weights','uint8,uint8','uint8,uint8,uint8'],
    ['productionRates','uint8','uint16,uint16']
  ]) {
    const history=name==='weights'||name==='productionRates'
    requireMethod('FarmBalance',name,history?key+',uint256':key,values)
    requireMethod('FarmBalance','set'+name[0].toUpperCase()+name.slice(1),[key,values,'uint64'].filter(Boolean).join(','))
  }
  requireMethod('Workshop','spendSickle','address')
  requireMethod('Workshop','craftAtCost','uint256,uint256,uint256')
  requireMethod('Wildlife','disposalFee','uint8','uint256')
  requireMethod('Wildlife','clearDeadAnimalAt','uint8,uint8,uint256')
  requireMethod('Workshop','penRules','address,uint8','uint32,uint16,uint8,uint8,uint8,uint8')
  requireMethod('Homestead','buyAtPrice','uint256,uint256,uint256')
  requireMethod('Wildlife','buyAnimalAtPrice','uint8,uint256')
  requireMethod('Homestead','balanceRules','','address')
  requireMethod('FarmBalance','home','','address')
  requireMethod('FarmBalance','balanceRevision','','uint64')
  const crop='(uint32,uint16,uint16,uint8,uint8,uint8,uint8)'
  const breed='(uint16,uint16,uint8,uint8,uint8,uint8,uint8,uint8)'
  requireMethod('FarmBalance','cropRule','uint8',crop+',uint8')
  requireMethod('FarmBalance','breedRule','uint8',breed+',uint16,uint8')
  requireMethod('FarmBalance','setCropRule','uint8,'+crop+',uint8,uint64')
  requireMethod('FarmBalance','setBreedRule','uint8,'+breed+',uint16,uint8,uint64')
  requireMethod('TalentLogic','itemRevision','','uint64')
  requireMethod('TalentLogic','effectBps','uint256','uint16')
  requireMethod('TalentLogic','fill','uint256','uint16,uint8')
  requireMethod('TalentLogic','durability','uint256','uint32')
  requireMethod('TalentLogic','materialCost','uint256','uint16')
  requireMethod('TalentLogic','setEffectBps','uint256,uint16,uint64')
  requireMethod('TalentLogic','setFill','uint256,uint16,uint8,uint64')
  requireMethod('TalentLogic','setDurability','uint256,uint32,uint64')
  requireMethod('TalentLogic','setMaterialCost','uint256,uint16,uint64')
  const food='(uint8,uint8,uint8,uint8)'
  requireMethod('FarmBalance','setPalette','uint8,uint112,uint168,uint64')
  requireMethod('FarmBalance','paletteAt','uint8,uint64','uint112,uint168')
  requireMethod('Habitat','individual','uint256','uint64,uint64,uint16,bool')
  requireMethod('Habitat','petOdds','','uint256')
  requireMethod('Habitat','petTuning','','uint48')
  requireMethod('Habitat','setPetTuning','uint256,uint48,uint64')
  requireMethod('Habitat','equipLimit','','uint8')
  requireMethod('Habitat','setEquipLimit','uint8,uint64')
  requireMethod('Habitat','setEquipped','uint256,bool','')
  requireMethod('Habitat','equipped','address','tuple[]')
  requireMethod('Habitat','repairPrice','','uint256')
  requireMethod('Habitat','repaired','address,uint8','bool')
  requireMethod('Habitat','repair','uint8,uint256')
  requireMethod('Habitat','setRepairPrice','uint256,uint64')
  requireMethod('Habitat','petRevision','','uint64')
  const spawn='(uint32,uint8,uint16,uint16,uint8,uint8,uint8,uint16,uint8,bool)'
  requireMethod('Habitat','spawnRule','uint8',spawn)
  requireMethod('Habitat','setSpawnRule','uint8,'+spawn+',uint64')
  requireMethod('Habitat','scoutPool','address','uint8,uint80')
  requireMethod('Habitat','visitLimit','address','uint8')
  requireMethod('Habitat','scoutCooldown','','uint16')
  requireMethod('Habitat','setScoutCooldown','uint16,uint64')
  requireMethod('Habitat','petAttributes','uint8','string')
  requireMethod('Habitat','petRule','uint8',food+',uint16,uint16,uint256')
  requireMethod('Habitat','setPetRule','uint8,'+food+',uint16,uint16,uint256,uint64')
  requireMethod('Habitat','visitMeal','address',food+',uint16')
}
export function disposalQuote(cost,rule=[500n,2n,10n]) {
  const [bps,minimum,maximum]=Array.from(rule,BigInt)
  const fee=BigInt(cost)*bps/10000n
  return (fee<minimum ? minimum : fee>maximum ? maximum : fee) * 10n ** 18n
}
export const circleUSDC='0x036CbD53842c5426634e7929541eC2318f3dCF7e'
export async function checkCircleUSDC(provider) {
  check(await provider.getCode(circleUSDC)!=='0x','Base Sepolia USDC has no code')
  const token=new Contract(circleUSDC,['function decimals() view returns(uint8)','function symbol() view returns(string)'],provider)
  check(await token.decimals()===6n && await token.symbol()==='USDC','Unexpected Base Sepolia USDC metadata')
}
export const chains = { local: 31337, sepolia: 84532 }
export const wrapper = '0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed'
// Each action has one independently verified effect. A compatible wallet may
// sign all calls in a group together. No creation is ever routed through a proxy.
export const atomicGroups = [
  ['prepareGenesis','finalizeGenesis'],
  ['linkHomestead','linkWildlife','bind'],
  ['bindEconomy','configureRound'],
  ['fund','open USDC'],
  ['bindMonetary','initializeMarket']
]
export const publicActions = ['EstateFactory','FarmSupport','BalanceFactory','RoundFactory','RoundRandomness','Genesis', ...atomicGroups[0],
  'Homestead','Wildlife',...atomicGroups[1],'Marketplace','MintController',...atomicGroups[2],'MonetaryPolicy',...atomicGroups[4],...atomicGroups[3]]
export function validateGroups(records) {
  const seen=new Set()
  for (let i=0;i<records.length;i++) {
    const {action,hash}=records[i]
    check(publicActions[i]===action && /^0x[0-9a-f]{64}$/.test(hash) && !seen.has(hash),'Invalid checkpoint sequence')
    seen.add(hash)
    if(records[i+1]?.hash!==hash) continue
    const group=atomicGroups.find(g=>g[0]===action)
    check(group?.every((step,j)=>records[i+j]?.action===step && records[i+j].hash===hash),'Incomplete atomic group')
    i+=group.length-1
  }
}
export const fundIndex = publicActions.indexOf('fund')
const pending = (count,action) => count <= publicActions.indexOf(action)
export const creationGasCeiling=16_777_216n
export function creationGasLimit(estimate) {
  const limit = creationGasCeiling
  check(estimate > 0n && estimate <= limit, 'Creation gas estimate outside 1–16,777,216')
  const padded = (estimate * 112n + 99n) / 100n
  return padded < limit ? padded : limit
}
// Bound the simulation as well as the transaction. A failed simulation must
// never fall back to a fixed maximum gas limit and a real wallet request.
export async function estimateCreation(provider,request,deployer) {
  const estimate=await provider.estimateGas({...request,from:deployer,gasLimit:creationGasCeiling})
  return creationGasLimit(estimate)
}
export function roundSpeed(value = 1) {
  check([1,10,100,'1','10','100'].includes(value),'BLOCKSHIRE_SPEED must be 1, 10 or 100')
  return Number(value)
}
export function checkSpeed(m) {
  check(m.speed === roundSpeed(m.speed),'Invalid or missing round speed')
  if(m.profile==='sepolia' && m.tag===releaseTag)
    check(m.speed===1,'Ver. 005 requires an initial Base Sepolia speed of 1×')
}
export function fundingPlan(budget,cap) {
  check(cap > 0n && budget >= cap, 'Supply a positive per-request limit and sufficient VRF budget')
  const minimum = cap * 39n // 13 characters, 13 houses, 13 farms
  return {minimum,covered:budget / cap,shortfall:budget < minimum ? minimum - budget : 0n}
}
export function genesisInput(abi,genesis,tag) {
  check(genesis,'Choose a Genesis configuration with BLOCKSHIRE_GENESIS')
  // ethers permits extra object keys. Reject a plan produced for a different
  // crop schema before computing its digest or asking for a transaction.
  const iface = new Interface(abi)
  const crop = iface.getFunction('prepare').inputs[0].components.find(p=>p.name==='crops').arrayChildren
  const legacy = crop.components.some(p=>p.name==='waterDays')
  check(Array.isArray(genesis.crops) && genesis.crops.length===16 &&
    genesis.crops.every(c=>c && Object.hasOwn(c,'waterDays')===legacy),'Crop configuration and contract version differ')
  if(tag===releaseTag) {
    check(Number(genesis.can?.uses)>=3,'Ver. 005 水壶容量至少为 3 份，才能浇灌全部作物。')
    // One normal production must fit before the first default hunger deadline.
    check(Array.isArray(genesis.breeds) && genesis.breeds.length===11 &&
      genesis.breeds.every(b=>b && Math.ceil(Number(b.blocks)*Math.max(b.plains,b.coast,b.highlands)/10)<9000),
      '所有动物在适生地区的基础生产周期必须短于首次饥饿期限 9,000 刻。')
  }
  const data = iface.encodeFunctionData('prepare',[genesis])
  return {genesis,genesisDigest:keccak256('0x'+data.slice(10))}
}
function checkPlan(abi,m) {
  check(genesisInput(abi,m.genesis,m.tag).genesisDigest===m.genesisDigest,'Genesis configuration mismatch')
}
const managedFiles = { FarmBalance:'FarmBalance', TalentLogic:'TalentLogic', GenesisPlan:'GenesisPlan',TalentBook:'TalentBook', MintController:'MintController', OfficialStore:'OfficialStore',
  BuybackTreasury:'OfficialStore',TriggerRegistry:'TriggerRegistry', Habitat:'Wildlife',Workshop:'Workshop',
  ItemVault:'MintController',CharacterVault:'MintController',HouseVault:'MintController',FarmVault:'MintController',PetVault:'MintController' }
const vaults=['CharacterVault','HouseVault','FarmVault','PetVault']
export const files = {
  ...managedFiles,MonetaryPolicy:'MonetaryPolicy',
  EstateFactory:'EstateFactory',FarmSupport:'FarmSupport',BalanceFactory:'FarmBalance',RoundFactory:'Launch',WorkshopFactory:'Workshop',RoundPolicy:'RoundPolicy',NpcBoard:'NpcBoard',
  AttributeRegistry: 'AttributeRegistry', GameEngine: 'GameEngine',
  RoundRandomness: 'RoundRandomness', Genesis: 'Genesis', Homestead: 'Homestead',
  Wildlife: 'Wildlife', Marketplace: 'Launch', Seed: 'GenesisAssets',
  GenesisCharacters: 'GenesisAssets', Houses: 'GenesisAssets', Farms: 'GenesisAssets',
  Farm:'GenesisAssets', Items:'GenesisAssets', Treasury: 'Admission', USDC:'IERC20Metadata'
}
export function check(ok, message) { if (!ok) throw Error(message) }

// A manifest names ABI roles. Only the groups below can share an endpoint.
// Keep their primary ABI independent of object insertion order (e.g. log scans).
const sharedRoles = [
  {names:['Seed', 'GenesisPlan'], marker:'prepare'},
  {names:['Marketplace', 'RoundPolicy'], marker:'setSpeed'},
  {names:['MintController', 'TriggerRegistry'], marker:'passes'},
  {names:[...vaults, 'ItemVault'], source:'MintController', marker:'passes'},
]
export function physicalRoles(addresses) {
  const owners = new Map()
  for (const [name, address] of Object.entries(addresses)) {
    check(typeof address === 'string' && /^0x[0-9a-f]{40}$/i.test(address) &&
      address.toLowerCase() !== ZeroAddress, 'Invalid contract address for ' + name)
    const key = address.toLowerCase()
    if (!owners.has(key)) owners.set(key, [])
    owners.get(key).push(name)
  }
  return [...owners.values()].map(names => {
    if (names.length === 1) return names[0]
    const group = sharedRoles.find(g => g.names.length === names.length && g.names.every(n => names.includes(n)))
    check(group, 'Unexpected shared contract address for ' + names.join(', '))
    return group.names[0]
  })
}

// An older round must retain its own layout and ABI. Never let a new artifact
// silently substitute a legacy role or a partly consolidated set of vaults.
export function checkRoleLayout(addresses, abis) {
  const roles = physicalRoles(addresses)
  for (const {names:[first, ...others], source=first, marker} of sharedRoles) {
    if (!abis[source]) continue
    const merged = abis[source].some(e => e.type === 'function' && e.name === marker)
    for (const other of others) {
      check(addresses[first] && addresses[other] &&
        (addresses[first].toLowerCase() === addresses[other].toLowerCase()) === merged,
        'Deployment layout mismatch for ' + other)
    }
  }
  return roles
}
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

async function codeHashes(provider, addresses, legacy = false, prior = false, tag, fixed) {
  const result = {}
  const keys = Object.keys(files).filter(k=>addresses.RoundPolicy || !['RoundFactory','WorkshopFactory','RoundPolicy','NpcBoard'].includes(k))
    .filter(k=>addresses.MonetaryPolicy || k!=='MonetaryPolicy')
    .filter(k=>addresses.EstateFactory || k!=='EstateFactory')
    .filter(k=>addresses.FarmSupport || k!=='FarmSupport')
    .filter(k=>addresses.BalanceFactory || k!=='BalanceFactory')
    .filter(k=>addresses.FarmBalance || k!=='FarmBalance')
    .filter(k=>addresses.TalentLogic || k!=='TalentLogic').filter(k=>addresses.GenesisPlan || !['GenesisPlan','TalentBook'].includes(k)).filter(k=>addresses.MintController || !(k in managedFiles)).filter(n => !prior || !['AttributeRegistry','GameEngine'].includes(n))
  if (!addresses.USDC && tag!==releaseTag && addresses.MockUSDC && addresses.MockUSDT)
    keys.splice(keys.indexOf('USDC'),1,'MockUSDC','MockUSDT')
  if (!addresses.Items) {
    for (const k of ['Items','Farm','Workshop']) if(keys.includes(k)) keys.splice(keys.indexOf(k),1)
    keys.push('FarmItems')
  }
  const names = legacy ? [...keys.filter(n => n !== 'Houses' && n !== 'Farms'), 'GenesisProperties'] : keys
  const fetched = new Map()
  for (const name of [...names, 'Wrapper']) {
    const address = addresses[name]
    const key = address.toLowerCase()
    if (!fetched.has(key)) fetched.set(key, await provider.getCode(address))
    const code = fetched.get(key)
    check(code !== '0x', 'No deployed code for ' + name)
    if(tag===releaseTag && name==='OfficialStore') checkStoreRuntime(code)
    if(tag===releaseTag && name==='FarmBalance') await verifyBalanceBinding(provider,addresses,code,fixed)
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
  if (managed) checkRoleLayout(a, abis)
  // Check a shared endpoint before calling it through either ABI.
  const fixed=abis.Seed.some(e=>e.type==='function' && e.name==='FIXED_SUPPLY')
  const monetary=abis.Seed.some(e=>e.type==='function' && e.name==='MAX_SUPPLY')
  check(monetary===!!a.MonetaryPolicy && monetary===!!abis.MonetaryPolicy,'Unexpected monetary layout')
  const hashes = await codeHashes(provider, a, legacy, prior, m.tag, monetary?'monetary':fixed)
  for (const [name, digest] of Object.entries(hashes)) {
    check(digest === m.codeHashes[name], 'Runtime code changed at ' + name)
  }
  const configured=abis.Genesis.some(e=>e.type==='function' && e.name==='configureRound')
  check(['RoundFactory','WorkshopFactory','RoundPolicy','NpcBoard'].every(name=>
    configured===!!a[name] && configured===!!abis[name]) && configured===Object.hasOwn(m,'speed'),
    'Unexpected round policy layout')
  if(configured) {
    checkSpeed(m)
    const dynamic = abis.RoundPolicy.some(e=>e.name==='initialSpeed')
    check(dynamic===!!a.BalanceFactory && dynamic===!!abis.BalanceFactory &&
      dynamic===abis.RoundFactory.some(e=>e.name==='balanceFactory') &&
      (m.tag!==releaseTag || dynamic),'Unexpected world balance layout')
    if(dynamic) {
      const factory=contract('BalanceFactory')
      check(await contract('RoundFactory').balanceFactory()===a.BalanceFactory &&
        (a.USDC ? await factory.usdc()===a.USDC :
          m.tag!==releaseTag && await factory.mockUSDC()===a.MockUSDC && await factory.mockUSDT()===a.MockUSDT),'Wrong balance factory')
    }
    check(await contract('RoundRandomness').roundFactory()===a.RoundFactory &&
      await contract('RoundFactory').workshopFactory()===a.WorkshopFactory,'Wrong round factory')
    const game=contract('Genesis'), policy=contract('RoundPolicy'), board=contract('NpcBoard')
    check(await game.policy()===a.RoundPolicy && await game.npcBoard()===a.NpcBoard &&
      await policy.game()===a.Genesis && await board.game()===a.Genesis,'Wrong round policy or NPC board')
    check((dynamic?await policy.initialSpeed():await policy.speed())===BigInt(m.speed),'Round speed mismatch')
    const home=contract('Homestead'), at={blockTag:await provider.getBlockNumber()}
    const tick=await policy.gameTick(at), epoch=await home.epochBlock(at)
    check(tick>=epoch && await home.gameTick(at)===tick && await game.playTime(at)===tick &&
      await board.currentDay(at)===(tick-epoch)/900n,'Game clock mismatch')
  }
  const multi=abis.Homestead.some(e=>e.type==='function' && e.name==='farmRoster')
  check(multi===!!a.EstateFactory && multi===!!abis.EstateFactory && multi===!!a.FarmSupport && multi===!!abis.FarmSupport &&
    multi===!!abis.BalanceFactory?.some(e=>e.type==='function' && e.name==='support') &&
    (multi || m.tag!==releaseTag),'Unexpected farm support layout')
  if(multi) {
    check(await contract('BalanceFactory').support()===a.FarmSupport,'Wrong farm support')
    check(await contract('FarmSupport').estates()===a.EstateFactory,'Wrong estate factory')
    const draw=new Contract(await contract('Genesis').paidDraw(),['function game() view returns(address)'],provider)
    check(await draw.game()===a.Genesis,'Wrong paid draw binding')
    await verifyRoster(provider,a,contract('Homestead'))
  }
  const hasBalance=abis.Homestead.some(e=>e.type==='function' && e.name==='balanceRules')
  check(hasBalance===!!a.FarmBalance && hasBalance===!!abis.FarmBalance &&
    (m.tag!==releaseTag || hasBalance),'Unexpected farm balance layout')
  if(hasBalance) {
    // Read-only selection reuses each older release's stored ABI. New signing
    // and recovery requests always pass checkDeploymentTag before execution.
    if(!previousTags.includes(m.tag)) checkReleaseInterface(m.tag,abis,profile)
    check(await contract('Homestead').balanceRules()===a.FarmBalance &&
      await contract('FarmBalance').home()===a.Homestead,'Wrong farm balance binding')
  }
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
    if(monetary){
      const seed=contract('Seed'), policy=contract('MonetaryPolicy'), at={blockTag:await provider.getBlockNumber()}
      const [cap,total,link,token,shop,ready,pool,cash,held,free,game,goods,backing,...accounts]=await Promise.all([
        seed.MAX_SUPPLY(at),seed.totalSupply(at),seed.monetary(at),policy.seed(at),policy.shop(at),
        policy.initialized(at),seed.reservePool(at),policy.npc(at),
        contract('NpcBoard').reservedRewards(at),seed.availableReserve(at),policy.game(at),policy.goods(at),
        seed.balanceOf(a.MonetaryPolicy,at),policy.ops(at),policy.market(at),policy.strategy(at),policy.liquidity(at),policy.unallocated(at)
      ])
      check(cap===240_000n*10n**18n && total<=cap && ready && link===a.MonetaryPolicy &&
        token===a.Seed && shop===a.OfficialStore && game===a.Genesis && goods===a.Farm,'Invalid monetary policy or SEED supply')
      check(accounts.reduce((sum,value)=>sum+value,cash)*10n**16n<=backing,'Unbacked SEED allocations')
      check(pool===a.BuybackTreasury && held+free===cash*10n**16n,'Inconsistent SEED commitments')
      if(policy.interface.hasFunction('village')){
        const child=await policy.village(at)
        check(child===getCreateAddress({from:a.MonetaryPolicy,nonce:1}),'Wrong village ledger origin')
        const village=new Contract(child,[
          'function policy() view returns(address)',
          'function staminaVersion() pure returns(uint8)',
          'function routineClock(address) view returns(uint64,uint64,uint64)',
          'function vitalityRules() view returns(uint32[48],uint64)',
          'function beerRules() view returns(uint16,uint16,uint16,uint32,uint64)',
          'function brewed() view returns(uint256)',
          'function drunk() view returns(uint256)',
          'function satietyClock(address) view returns(bool,uint32,uint32,uint32,uint32)',
          'function vitals(address) view returns(uint256,uint256,bool,uint256,uint256,uint64)',
          'function budgets() view returns(uint256[3],uint16[3],uint64)'
        ],provider)
        const [parent,[funds,weights,revision],quest]=await Promise.all([
          village.policy(at),village.budgets(at),policy.questCash(at)
        ])
        if(policy.interface.hasFunction('consumeFood')){
          if(m.tag===releaseTag) {
            check(await village.staminaVersion(at)===5n,'Incompatible stamina contract')
            check((await village.routineClock(ZeroAddress,at)).every(n=>n===0n),'Unexpected routine checkpoint')
          }
          const [[v,rev],[energy,food,sleeping,fullAt,,seen],[started,loss,floor,bps,period]]=await Promise.all([
            village.vitalityRules(at),village.vitals(ZeroAddress,at),village.satietyClock(ZeroAddress,at)
          ])
          check(v[42]>0n && v[42]<=86400n && v[43]>0n && v[43]<=365n &&
            v[44]>0n && v[44]<=365n && v[45]<=10000n && v[46]<=v[1] && v[47]>0n && v[47]<=86400n &&
            rev>0n && seen===rev && v[0]>=10n && v[1]>=10n && v[2]>0n && v[3]>0n &&
            v[9]>0n && v[9]<=v[8] && v[8]<v[7] && v[7]<=v[0] && v[10]<=v[1] &&
            !started && loss===v[40] && loss<=10000n && floor===v[41] && floor<=v[1] && bps===10000n && period===v[2] &&
            energy===v[0]*100n && food===v[1]*100n && !sleeping && fullAt===0n,
            'Invalid shared player vitality checkpoint')
          // Historical read-only manifests have no bottled drinks.
          if(contract('Farm').interface.hasFunction('issueBeer')){
            const [[wheat,food,energy,seconds,revision],brewed,drunk,issued]=await Promise.all([
              village.beerRules(at),village.brewed(at),village.drunk(at),contract('Farm').issued(6100,at)
            ])
            check(wheat>0n && wheat<=100n && food+energy>0n && food<=1000n && energy<=1000n &&
              seconds<=86400n && revision>0n && issued===brewed && drunk<=brewed,
              'Invalid wheat beer rules or inconsistent issuance')
          }
        }
        check(parent===a.MonetaryPolicy && revision>0n && weights.reduce((x,y)=>x+y)===10000n &&
          funds.reduce((x,y)=>x+y)===cash && funds.every((n,i)=>n<=[140000n,40000n,20000n][i]) &&
          quest===funds[0]*10n**16n && held<=quest,'Invalid public budget backing or village binding')
      }
    }else if(fixed){
      const seed=contract('Seed'), at={blockTag:await provider.getBlockNumber()}
      const [cap,total,pool,cash,held,free] = await Promise.all([
        seed.FIXED_SUPPLY(at),seed.totalSupply(at),seed.reservePool(at),seed.balanceOf(a.BuybackTreasury,at),
        contract('NpcBoard').reservedRewards(at),seed.availableReserve(at)
      ])
      check(cap===160_000n * 10n ** 18n && total===cap && pool===a.BuybackTreasury &&
        held+free===cash,'Inconsistent fixed supply or unbacked SEED commitments')
    }
    if (m.tag===releaseTag) {
      const {registered}=await reg.edition(9,1)
      check(registered===7n && (await contract('Items').traits(7006)).category===15n,
        'Ver. 005 requires seven initial items including Sickle #7006')
      // Operating prices can change after deployment. Compare both readers at
      // the same block and keep the signed Genesis digest immutable.
      const at={blockTag:await provider.getBlockNumber()}
      check(await contract('Habitat').wildlife()===a.Wildlife &&
        await contract('Habitat').registry()===a.AttributeRegistry,'Wrong habitat binding')
      const life=abis.RoundPolicy.some(e=>e.type==='function' && e.name==='animalNFT')
      await verifyFeedingTerms(contract('FarmBalance'),at,life,monetary)
      if(life){
        const policy=contract('RoundPolicy')
        const live=await policy.animalNFT(at)
        check(live===getCreateAddress({from:a.RoundPolicy,nonce:1}) && await provider.getCode(live,at.blockTag)!=='0x','Wrong livestock collection origin')
        const nft=new Contract(live,['function policy() view returns(address)'],provider)
        check(await nft.policy(at)===a.RoundPolicy,'Wrong livestock collection policy')
      }
      if(abis.OfficialStore.some(e=>e.type==='function' && e.name==='animalQuote')){
        const book = await contract('Homestead').animalAppraisal(at)
        const code = await provider.getCode(book, at.blockTag)
        if (abis.RoundFactory?.some(e=>e.type==='function' && e.name==='createAppraisal')) {
          // Public factories can serve several worlds. Never assume a factory nonce.
          // Both modules store their home once and have no runtime substitutions.
          const talent = await contract('Homestead').talentLogic(at)
          check(talent===a.TalentLogic,'Wrong talent reader')
          for (const [address,runtime,expected,name] of [
            [book,code,appraisalHash,'livestock appraisal'],
            [talent,await provider.getCode(talent,at.blockTag),talentHash,'talent reader']
          ]) {
            check(keccak256(runtime)===expected,'Wrong '+name+' code')
            const reader=new Contract(address,['function home() view returns(address)'],provider)
            check(await reader.home(at)===a.Homestead,'Wrong '+name+' home')
          }
        } else {
          // Earlier rounds constructed the appraisal directly after the founder collections.
          check(book===getCreateAddress({from:a.Homestead,nonce:4}) && code!=='0x','Wrong livestock appraisal origin')
        }
        const [rates]=await store.animalTerms(0,at)
        check(rates[0]<=10000n&&rates[0]>rates[1]&&rates[1]>rates[2]&&rates[2]>rates[3], 'Invalid livestock quote bands')
      }
      const [breed]=await contract('FarmBalance').breedRule(0,at)
      const rule=await contract('FarmBalance').disposalRule(at)
      check(await contract('Wildlife').disposalFee(0,at)===disposalQuote(breed.cost,rule),
        'Unexpected animal disposal fee')
    }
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
    if(configured) {
      const [goods,tools]=await contract('GameEngine').inventories()
      check(goods===a.Farm && tools===a.Items,'Engine inventories mismatch')
    }
  }
  if (!legacy) {
    const collections = ['GenesisCharacters', 'Houses', 'Farms', 'Wildlife', ...(split?['Farm','Items']:['FarmItems'])]
    check(new Set(collections.map(name => a[name].toLowerCase())).size === collections.length, 'Collections must be distinct')
    check(!(await contract('Houses').isFarm()) && await contract('Farms').isFarm(), 'Collection kind mismatch')
    for (const name of collections) {
      const standard = (['GenesisCharacters', 'Wildlife'].includes(name) || (a.EstateFactory && ['Farms','Houses'].includes(name))) ? '0x80ac58cd' : '0xd9b67a26'
      check(await contract(name).supportsInterface(standard), 'Unexpected token standard for ' + name)
    }
  }
  if(configured && abis.RoundFactory.some(e=>e.name==='usdc'||e.name==='mockUSDC')) {
    const expected={}
    await factoryAddresses(expected,contract('RoundFactory'),!a.USDC && m.tag!==releaseTag)
    await marketAddresses(expected,contract('Marketplace'))
    for (const [name,addr] of Object.entries(expected)) check(a[name]===addr,'Launch binding mismatch '+name)
  }
  for (const [name, pairs] of Object.entries(legacy ? oldLinks() : prior ? collectionLinks : split ? links : priorLinks)) {
    const client = contract(name)
    for (const [getter, target] of Object.entries(pairs)) {
      const key = name==='Homestead' && getter==='shop' && abis.Seed.some(e=>e.name==='fundBuybacks') ? 'BuybackTreasury' : target
      check(await client[getter]() === a[key], name + '.' + getter + ' mismatch')
    }
  }
  if (a.USDC) {
    check(!a.MockUSDC && !a.MockUSDT && (profile==='local'||a.USDC===circleUSDC),'Wrong admission currency')
    if(profile==='local')check(await contract('USDC').symbol()==='MockUSDC' && await contract('USDC').decimals()===6n,'Invalid local USDC')
    else await checkCircleUSDC(provider)
    const entry=contract('Genesis')
    const [first,second]=await Promise.all([entry.paymentTokens(0),entry.paymentTokens(1)])
    const opened=m.receipts?.some(r=>r.action==='open USDC')
    check(first===(opened?a.USDC:ZeroAddress) && second===ZeroAddress,'Unexpected admission token slots')
  } else {
    // Read-only historical rounds retain the original role bindings.
    check(m.tag!==releaseTag && await contract('MockUSDC').symbol() === 'MockUSDC' &&
      await contract('MockUSDT').symbol() === 'MockUSDT' && a.MockUSDC !== a.MockUSDT, 'Invalid historical faucets')
  }
  check(await contract('RoundRandomness').maxFee() === BigInt(m.maxFeeWei), 'Fee cap mismatch')
  return m
}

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
      a.GameEngine=await game.engine()
      check(a.GameEngine!==ZeroAddress,'Missing game engine after finalization')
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
    case 'configureRound':
      event(game,'RoundConfigured',[a.RoundPolicy,a.NpcBoard])
      if (clients.seed?.interface.hasFunction('fundBuybacks')&&!clients.seed.interface.hasFunction('MAX_SUPPLY')) {
        const from = clients.seed.interface.hasFunction('FIXED_SUPPLY') ? a.Seed : ZeroAddress
        event(clients.seed,'Transfer',[from,a.BuybackTreasury,160_000n * 10n ** 18n])
      }
      check(await game.policy()===a.RoundPolicy && await game.npcBoard()===a.NpcBoard,'Wrong round binding')
      break
    case 'bindMonetary':
      event(clients.seed,'MonetaryBound',[a.MonetaryPolicy])
      check(await clients.seed.monetary()===a.MonetaryPolicy,'Wrong monetary binding')
      break
    case 'initializeMarket':
      event(clients.monetary,'Initialized',[77_000n*10n**18n,73_000n*10n**18n])
      check(await clients.monetary.initialized(),'Market initialization failed')
      break
    case 'fund':
      event(relay,'Funded',[deployer,BigInt(m.budgetWei)])
      break
    case 'open USDC': {
      const token = a[action.slice(5)]
      event(game,'QuoteChanged',[token,1000000n,1n])
      const [price,version] = await game.quotes(token)
      // The opening event is immutable. Subsequent owner updates change the current quote.
      check(version>1n || (price===1000000n && version===1n),'Unexpected opening quote')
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

async function factoryAddresses(a,factory,historical=false) {
  if(a.BalanceFactory) check(await factory.balanceFactory()===a.BalanceFactory,'Wrong balance factory')
  a.WorkshopFactory=await factory.workshopFactory()
  if(historical) {
    a.MockUSDC=await factory.mockUSDC()
    a.MockUSDT=await factory.mockUSDT()
  } else a.USDC=await factory.usdc()
}
async function marketAddresses(a,market) {
  a.RoundPolicy=await market.launchPolicy()
  a.NpcBoard=await market.launchBoard()
}
async function gameAddresses(a, game) {
  Object.assign(a,{Seed:await game.seed(),Treasury:await game.treasury(),
    AttributeRegistry:await game.attributes()})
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
// Each Homestead creates its own roster. Discover it through the home only,
// and verify both directions before accepting a deployment or its checkpoint.
async function verifyRoster(provider,a,home) {
  const crops=new Contract(await home.cropland(),['function home() view returns(address)'],provider)
  check(await crops.home()===a.Homestead,'Wrong crop ledger binding')
  const address=await home.farmRoster()
  check(await provider.getCode(address)!=='0x','No deployed code for FarmRoster')
  const roster=new Contract(address,['function home() view returns(address)','function limits() view returns(uint8,uint8)'],provider)
  check(await roster.home()===a.Homestead,'Wrong farm roster binding')
  const [total,same]=await roster.limits()
  check(same>0n && same<=total && total<=8n,'Invalid farm limits')
}

async function homeAddresses(a, home) {
  a.FarmBalance=await home.balanceRules()
  a.TalentLogic=await home.talentLogic()
  Object.assign(a,{Farm:await home.farmGoods(),Items:await home.items(),GenesisCharacters:await home.characters(),
    Houses:await home.houses(),Farms:await home.farms()})
}

// Rebuild a prefix using canonical receipts and exact constructor inputs.
// Imported addresses are never used to construct a transaction.
export async function restorePrefix(provider, artifacts, meta, prior, notify=()=>{}) {
  checkDeploymentTag(prior.tag)
  checkReleaseInterface(meta.tag,artifacts)
  checkPlan(artifacts.GenesisPlan.abi,meta)
  checkSpeed(meta)
  const records=prior.receipts
  check(meta.profile==='sepolia' && meta.chainId===84532,'Base Sepolia only')
  for (const k of ['schema','chainId','profile','deployer','tag','buildSha256','abiSha256','genesisDigest','speed']) {
    check(prior[k]===meta[k],'Wrong checkpoint '+k)
  }
  check(Array.isArray(records) && records.length>=1 && records.length<=publicActions.length,'Expected 1–'+publicActions.length+' records')
  validateGroups(records)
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
    if(i>0 && records[i-1].hash===rec.hash) verified.gas='0' // one receipt, gas counted once
    if (Object.hasOwn(publicCreations,action)) {
      check(mined.from===m.deployer && mined.to===null && mined.contractAddress,'Invalid creation '+action)
      const params={
        EstateFactory:[],FarmSupport:[a.EstateFactory],BalanceFactory:[a.FarmSupport],RoundFactory:[a.BalanceFactory],RoundRandomness:[wrapper,roundId,BigInt(maxFeeWei),a.RoundFactory],
        Genesis:[m.deployer,a.RoundRandomness],Homestead:[m.deployer,a.Seed,a.Treasury,a.Genesis],Wildlife:[a.Homestead,a.RoundRandomness],Marketplace:[a.Genesis,m.speed],MintController:[a.Genesis],MonetaryPolicy:[a.Seed,a.OfficialStore]
      }[action]
      const artifact=artifacts[action]
      const expected=await new ContractFactory(artifact.abi,artifact.bytecode.object).getDeployTransaction(...params)
      const tx=await provider.getTransaction(rec.hash)
      check(tx && tx.hash===rec.hash && tx.data===expected.data && tx.value===0n &&
        tx.from===m.deployer && tx.to===null && tx.blockHash===mined.blockHash,'Unexpected creation input '+action)
      a[action]=mined.contractAddress
      if (action==='RoundFactory') await factoryAddresses(a,new Contract(a[action],artifact.abi,provider))
      if (action==='Marketplace') await marketAddresses(a,new Contract(a[action],artifact.abi,provider))
      if (action==='RoundRandomness') clients.relay=new Contract(a[action],artifact.abi,provider)
      if (action==='Genesis') {
        clients.game=new Contract(a.Genesis,artifact.abi,provider)
        await gameAddresses(a,clients.game)
        clients.plan=new Contract(a.GenesisPlan,artifacts.GenesisPlan.abi,provider)
        clients.seed=new Contract(a.Seed,artifacts.Seed.abi,provider)
        clients.registry=new Contract(a.AttributeRegistry,artifacts.AttributeRegistry.abi,provider)
      }
      if(action==='MonetaryPolicy') clients.monetary=new Contract(a[action],artifact.abi,provider)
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
    // A crash after a creation hash but before its getters were saved may leave
    // derived addresses absent. They are always discovered from the chain above.
    if (publicActions.includes(name) || prior.addresses[name]!==undefined)
      check(prior.addresses[name]===address,'Unexpected checkpoint address '+name)
  }
  const {relay,game,home}=clients
  if(a.EstateFactory) check(await provider.getCode(a.EstateFactory)!=='0x','No deployed code for EstateFactory')
  if(a.FarmSupport) check(await new Contract(a.FarmSupport,artifacts.FarmSupport.abi,provider).estates()===a.EstateFactory,
    'Wrong estate factory')
  if(a.FarmSupport) check(await provider.getCode(a.FarmSupport)!=='0x','No deployed code for FarmSupport')
  if(a.BalanceFactory) check(await new Contract(a.BalanceFactory,artifacts.BalanceFactory.abi,provider).support()===a.FarmSupport,
    'Wrong farm support')
  if (relay) check(await relay.roundId()===roundId && await relay.maxFee()===BigInt(maxFeeWei) &&
    await relay.roundFactory()===a.RoundFactory,'Wrong relay round')
  if(game) check(await game.source()===a.RoundRandomness,'Wrong game wiring')
  if(home) {
    check(await home.admission()===a.Genesis,'Wrong home wiring')
    if(await game.homestead()===a.Homestead) await verifyRoster(provider,a,home)
    else check((await home.farmRoster())===ZeroAddress && (await home.cropland())===ZeroAddress,'Unlinked farm already initialized')
    if(m.tag===releaseTag) await verifyBalanceBinding(provider,a,await provider.getCode(a.FarmBalance),'monetary')
    check(await new Contract(a.FarmBalance,artifacts.FarmBalance.abi,provider).home()===a.Homestead,
      'Wrong farm balance binding')
  }
  if(a.Wildlife) {
    const pets=new Contract(a.Wildlife,artifacts.Wildlife.abi,provider)
    check(await pets.source()===a.RoundRandomness && await pets.home()===a.Homestead,'Wrong wildlife wiring')
  }
  await verifyInitialOwners(provider,artifacts,a,m.deployer)
  await checkRemaining(provider,m,clients)
  if (records.length>=fundIndex) {
    m.codeHashes=await codeHashes(provider,a)
    await verifyLive(provider,'sepolia',m,Object.fromEntries(Object.entries(artifacts).map(([k,v])=>[k,v.abi])))
  }
  return m
}

async function checkRemaining(provider,m,{game,relay,registry,home,plan,seed,monetary}) {
  const n=m.receipts.length
  if(plan && pending(n,'prepareGenesis')) check(BigInt(await plan.digest())===0n,'创世草案已提交，请使用更新的进度记录。')
  if(plan && pending(n,'finalizeGenesis')) check(!(await plan.finalized()),'创世配置已生效，请使用更新的进度记录。')
  if(game && pending(n,'linkHomestead')) check(await game.homestead()===ZeroAddress,'家园已绑定，请使用更新的进度记录。')
  if (home && pending(n,'linkWildlife')) check(await home.wildlife()===ZeroAddress,'牧场已绑定，请使用更新的进度记录。')
  if (relay && pending(n,'bind')) check(await relay.genesis()===ZeroAddress && await relay.wildlife()===ZeroAddress,
    '绑定已经完成，请使用更新的进度记录。')
  if(registry && pending(n,'bindEconomy')) check(await registry.controller()===ZeroAddress,'发行机制已绑定，请使用更新的进度记录。')
  if(game && pending(n,'configureRound')) check(await game.policy()===ZeroAddress && await game.npcBoard()===ZeroAddress,
    '轮次配置已绑定，请使用更新的进度记录。')
  if(seed && pending(n,'bindMonetary')) check(await seed.monetary()===ZeroAddress,'货币合约已绑定，请使用更新的进度记录。')
  if(monetary && pending(n,'initializeMarket')) check(!await monetary.initialized(),'商品池已初始化，请使用更新的进度记录。')
  if (relay && n<=fundIndex) check(await provider.getBalance(m.addresses.RoundRandomness)===0n,'随机数合约已有余额，停止重复拨款。')
  if (game && n<=fundIndex+1) check((await game.quotes(m.addresses.USDC))[1]===0n,'报价已设置，请使用更新的进度记录。')
}


// The setup checkpoint is distinct from live play. Once a round is live,
// transfer of ownership remains a normal two-step operator action.
async function verifyInitialOwners(provider,artifacts,addresses,deployer) {
  const roles=['Genesis','Homestead','Treasury','RoundRandomness'].filter(k=>addresses[k])
  if (!roles.length) return
  const at={blockTag:await provider.getBlockNumber()}
  await Promise.all(roles.map(async name=>{
    const c=new Contract(addresses[name],artifacts[name].abi,provider)
    const [owner,pending]=await Promise.all([c.owner(at),c.pendingOwner(at)])
    check(owner===deployer,name+' unexpected initial owner')
    check(pending===ZeroAddress,name+' pending ownership transfer')
  }))
}

// Shared executor for Anvil, encrypted test keystores and browser wallets.
// The caller saves each transaction hash before waiting for confirmations.
export async function deployContracts(signer, artifacts, m, options) {
  checkReleaseInterface(m.tag,artifacts,m.profile)
  checkPlan(artifacts.GenesisPlan.abi,m)
  checkSpeed(m)
  const provider = signer.provider
  const { profile, roundId, deployer, addresses: a, receipts } = m
  const local = profile === 'local'
  const budget = BigInt(m.budgetWei)
  const maxFee = BigInt(m.maxFeeWei)
  fundingPlan(budget,maxFee)
  const resumed = !local && options.verifiedResume===true
  const prefix=receipts.length
  check(m.chainId===chains[profile] && (resumed ? prefix>=1 && prefix<publicActions.length : prefix===0),'Unexpected deployment state')
  const clients={}
  check(await signer.getAddress() === deployer, 'Wrong deployer')
  await network(provider, profile)
  if (!local) await checkCircleUSDC(provider)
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
    if (!local) {
      const request = await factory.getDeployTransaction(...args)
      args.push({gasLimit:await estimateCreation(provider,request,deployer)})
    }
    const contract = await factory.deploy(...args)
    a[name] = await contract.getAddress()
    await record(name, contract.deploymentTransaction())
    return contract
  }
  // Full atomic groups only. A prefix that ends midway through a group
  // resumes the remaining actions singly. Never retry an ambiguous wallet request.
  async function execute(group,requests) {
    const todo = group.filter(step=>pending(prefix,step))
    if (!todo.length) return
    if (!local && options.batch && todo.length===group.length) {
      const calls=await Promise.all(group.map(requests))
      const hash=await options.batch(group,calls)
      check(/^0x[0-9a-f]{64}$/.test(hash),'Invalid batch transaction hash')
      const rows=group.map(action=>({action,hash}))
      receipts.push(...rows)
      delete m.pendingBatch
      options.save(m)
      const mined=await provider.waitForTransaction(hash,2,180000)
      for (const [index,row] of rows.entries()) {
        const fields=confirmed(row,mined)
        await verifyEffect(row.action,mined,m,clients)
        Object.assign(row,fields)
        if(index) row.gas='0'
      }
      options.save(m)
      return
    }
    for (const action of todo) await record(action,await signer.sendTransaction(await requests(action)))
  }
  const at=name=>new Contract(a[name],abis[name],signer)
  if (resumed) {
    for(const [key,name] of Object.entries({relay:'RoundRandomness',game:'Genesis',home:'Homestead',
      registry:'AttributeRegistry',plan:'GenesisPlan',seed:'Seed',monetary:'MonetaryPolicy'})) if(a[name]) clients[key]=at(name)
    await checkRemaining(provider,m,clients)
  } else if (local) await create('Wrapper')
  else a.Wrapper=wrapper
  if(pending(prefix,'EstateFactory')) await create('EstateFactory')
  if(pending(prefix,'FarmSupport')) await create('FarmSupport',a.EstateFactory)
  if(pending(prefix,'BalanceFactory')) await create('BalanceFactory',a.FarmSupport)
  if(pending(prefix,'RoundFactory')) {
    await factoryAddresses(a,await create('RoundFactory',a.BalanceFactory))
    options.save(m)
  }
  check(local || a.USDC===circleUSDC,'Unexpected USDC address')
  if(pending(prefix,'RoundRandomness')) clients.relay=await create('RoundRandomness',a.Wrapper,roundId,maxFee,a.RoundFactory)
  if(pending(prefix,'Genesis')) {
    clients.game=await create('Genesis',deployer,a.RoundRandomness)
    await gameAddresses(a,clients.game)
    clients.plan=at('GenesisPlan')
    clients.seed=at('Seed')
    clients.registry=at('AttributeRegistry')
    options.save(m)
  }
  const {game,relay}=clients
  await execute(atomicGroups[0],action=>action==='prepareGenesis'
    ? clients.plan.prepare.populateTransaction(m.genesis)
    : game.finalizeGenesis.populateTransaction(m.genesisDigest))
  if(pending(prefix,'Homestead')) {
    clients.home=await create('Homestead',deployer,a.Seed,a.Treasury,a.Genesis)
    await homeAddresses(a,clients.home)
    options.save(m)
  }
  if(pending(prefix,'Wildlife')) await create('Wildlife',a.Homestead,a.RoundRandomness)
  await execute(atomicGroups[1],action=>{
    if(action==='linkHomestead') return game.linkHomestead.populateTransaction(a.Homestead)
    if(action==='linkWildlife') return clients.home.linkWildlife.populateTransaction(a.Wildlife)
    return relay.bind.populateTransaction(a.Genesis,a.Wildlife)
  })
  if (pending(prefix,'Marketplace')) {
    await marketAddresses(a,await create('Marketplace',a.Genesis,m.speed))
    options.save(m)
  }
  if(pending(prefix,'MintController')) {
    await economyAddresses(a,await create('MintController',a.Genesis),artifacts,provider)
    options.save(m)
  }
  await execute(atomicGroups[2],action=>action==='bindEconomy'
    ? clients.registry.bindEconomy.populateTransaction(a.MintController)
    : game.configureRound.populateTransaction(a.RoundPolicy,a.NpcBoard))
  if(pending(prefix,'MonetaryPolicy')) clients.monetary=await create('MonetaryPolicy',a.Seed,a.OfficialStore)
  await execute(atomicGroups[4],action=>action==='bindMonetary'
    ? clients.seed.bindMonetary.populateTransaction(a.MonetaryPolicy)
    : clients.monetary.initialize.populateTransaction())
  await verifyInitialOwners(provider,artifacts,a,deployer)
  m.codeHashes = await codeHashes(provider, a)
  await verifyLive(provider, profile, m, abis)
  await execute(atomicGroups[3],async action=>{
    if(action==='fund') {
      check(await provider.getBalance(a.RoundRandomness)===0n,'Relay already funded')
      return {to:a.RoundRandomness,value:budget}
    }
    const token=a[action.slice(5)]
    check((await game.quotes(token))[1]===0n,'Admission already open')
    return game.setPrice.populateTransaction(token,1000000n)
  })
  await verifyLive(provider, profile, m, abis)
  return m
}

// A direct deployment can have any bytes32 round ID. Only recognize a
// session when both the padded address and its sixth CREATE match Genesis.
export function deploymentSession(m) {
  if (!/^0x0{24}[0-9a-f]{40}$/i.test(m.roundId)) return null
  const session='0x'+m.roundId.slice(-40).toLowerCase()
  return session!==ZeroAddress && getCreateAddress({from:session,nonce:6})===m.addresses.Genesis ? session : null
}

// The admin's public round omits wallet metadata. The mined transaction
// and Step event still identify the session without another RPC request.
export function validGenesisReceipt(m, receipt) {
  const row=m.receipts.find(r=>r.action==='Genesis')
  if (!row || receipt?.status!==1 || receipt.hash!==row.hash ||
      receipt.blockHash!==row.blockHash || receipt.blockNumber!==row.block ||
      (row.sender!==undefined && receipt.from!==row.sender)) return false
  const session=deploymentSession(m)
  if (!session) return receipt.to===null && receipt.contractAddress===m.addresses.Genesis
  if (receipt.to?.toLowerCase()!==session || receipt.contractAddress!==null ||
      !receipt.from || receipt.from===ZeroAddress || receipt.from.toLowerCase()===session ||
      receipt.from===m.deployer || !m.receipts.every(r=>r.sender===row.sender)) return false
  const topic=id('Step(uint8,address)')
  const steps=receipt.logs?.filter(log=>log.address.toLowerCase()===session && log.topics[0]===topic)
  if (steps?.length!==1) return false
  const [step]=steps
  return !step.removed && step.data==='0x' && step.topics.length===3 &&
    (step.transactionHash===undefined || step.transactionHash===row.hash) &&
    (step.blockHash===undefined || step.blockHash===row.blockHash) &&
    (step.blockNumber===undefined || step.blockNumber===row.block) &&
    step.topics[1]==='0x'+'5'.padStart(64,'0') &&
    step.topics[2]==='0x'+m.addresses.Genesis.slice(2).toLowerCase().padStart(64,'0')
}

// Reuse the same role discovery, runtime checks and owner checks after
// internal CREATEs. The verified coordinator, not the payer, emits Funded.
export {codeHashes, factoryAddresses, gameAddresses, homeAddresses, marketAddresses,
  economyAddresses, verifyInitialOwners}
