import {createGameSDK} from './game-sdk.mjs?v=d04b8ba9a86d74f4'
import {readMined,reconcileRequest,sameRequest} from './wallet-recovery.mjs?v=d04b8ba9a86d74f4'
import {connectUnlocks,checkUnlockIntent} from './unlock-player.mjs?v=d04b8ba9a86d74f4'
import {readStyleStock} from './catalog-goods.mjs?v=d04b8ba9a86d74f4'
import {baseSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {catalogReader} from './catalog-reader.mjs?v=d04b8ba9a86d74f4'
import {readConfirmedSnapshot,verifyBlock} from './confirmed-refresh.mjs?v=d04b8ba9a86d74f4'
import {createGameSession} from './game-session.mjs?v=d04b8ba9a86d74f4'
import {gateway,gatewayHash,relayURL} from './game-session-config.mjs?v=d04b8ba9a86d74f4'
import {createWalletSealed} from './sealed-wallet.mjs?v=d04b8ba9a86d74f4'
import {createSocial} from './social.mjs?v=d04b8ba9a86d74f4'
import {verifyMinedCall} from './receipt.mjs?v=d04b8ba9a86d74f4'
import {refreshAction} from './refresh.mjs?v=d04b8ba9a86d74f4'
import {sameKit} from './first-equip.mjs?v=d04b8ba9a86d74f4'
import {ids as toolIds} from './tool-actions.mjs?v=d04b8ba9a86d74f4'
import {readInterior} from './interior.mjs?v=d04b8ba9a86d74f4'
import {bindWardrobe,bindFurniture,readWardrobe} from './wardrobe-wallet.mjs?v=d04b8ba9a86d74f4'
import {readBeer} from './beer.mjs?v=d04b8ba9a86d74f4'
import {readVitals} from './vitality.mjs?v=d04b8ba9a86d74f4'
import {bindMonetary,readMealEffect} from './commodity.mjs?v=d04b8ba9a86d74f4'
import {readCounts,readPlanting} from './starter.mjs?v=d04b8ba9a86d74f4'
import {walletReads,readFailure,authorize} from './wallet-reads.mjs?v=d04b8ba9a86d74f4'
import {aggregate} from './rpc-aggregate.mjs?v=d04b8ba9a86d74f4'
import {validPlan,verifyTargets} from './actions.mjs?v=d04b8ba9a86d74f4'
import {BrowserProvider, Contract, hexlify, toUtf8Bytes, getAddress, sha256, keccak256} from '../ethers.min.js'
import {verifyLive, validGenesisReceipt, network, check, circleUSDC, publicActions} from '../deploy-core.mjs?v=d04b8ba9a86d74f4'
import {readOnboarding, startOperation, prepareStart, enabledPrice} from '../onboarding.mjs?v=d04b8ba9a86d74f4'
import {bindFarmRoster,readFarmRoster,farmView,farmSteps,checkFarmIntent} from './farm-wallet.mjs?v=d04b8ba9a86d74f4'
import {bindPaidDraw,hasMail} from './release.mjs?v=d04b8ba9a86d74f4'
import {readBoard} from './board.mjs?v=d04b8ba9a86d74f4'
import {readFarmRules,readGearRules} from './balance.mjs?v=d04b8ba9a86d74f4'
import {validSpeed} from './clock.mjs?v=d04b8ba9a86d74f4'
import {readRanch} from './ranch.mjs?v=d04b8ba9a86d74f4'
import {capability, pendingBatch, sendBatch, resumeBatch, acknowledgeUnknown, reviewBatch} from './batch.mjs?v=d04b8ba9a86d74f4'

const chain = '0x14a34'
const pins = {
  'manifest.json': 'practice',
  'data.json': '32ae76c7f4b42186476fa816e83c2697385a6fcb39f9cfe32bb055ca7c77559c',
}
async function load(name) {
  const resp = await fetch(new URL('../'+name,import.meta.url), {mode:'same-origin',redirect:'error',cache:'no-cache'})
  if (!resp.ok) throw Error('Cannot load game data. Check your connection.')
  const bytes = new Uint8Array(await resp.arrayBuffer())
  check(sha256(bytes).slice(2)===pins[name],'The game files changed. Refresh the page to continue.')
  return JSON.parse(new TextDecoder().decode(bytes))
}
// Practice is a separate build target. Never fall back on an RPC, wallet or verification failure.
export const editorMode=pins['manifest.json']==='editor'
export const practiceOnly=pins['manifest.json']==='practice'||editorMode
function catalog(data){
  check(data.rows.some(row=>row.collection==='Items'&&Number(row.id)===7006&&row.category==='Sickle'),
    'The sickle catalog entry is missing. Refresh the game.')
  if(data.beer){
    check(data.beer.collection==='Farm'&&String(data.beer.id)==='6100'&&data.beer.category==='Product'&&
      !data.rows.some(r=>r.collection==='Farm'&&Number(r.id)===6100),'Unexpected Wheat Beer catalog entry.')
    data.rows.push(data.beer)
  }
  for (const row of data.rows) for (const key of ['image','metadata'])
    row[key]=new URL('../'+row[key],import.meta.url).href
  return data
}
export async function resources() {
  if(practiceOnly)return {data:catalog(await load('data.json'))}
  check(Object.values(pins).every(hash=>/^[a-f0-9]{64}$/.test(hash)),'Ver. 005 is waiting for a verified deployment.')
  const [m,data] = await Promise.all([load('manifest.json'),load('data.json')])
  check(m.chainId===84532 && m.speed===1 && m.tag==='ver-005-dev' && m.receipts.length===publicActions.length &&
    m.addresses?.BalanceFactory && m.addresses.USDC===circleUSDC,'Unsupported game configuration.')
  return {m,data:catalog(data)}
}

export function paymentPlan(payment, addresses) {
  const {token,balance,allowance,price}=payment
  check(token==='USDC'&&addresses.USDC===circleUSDC&&enabledPrice(price),'USDC activation is unavailable.')
  check(balance>=price,'Get test USDC from the Circle faucet and refresh.')
  const activation=startOperation({...payment,action:'activate'},addresses)
  return [...(allowance<price?[startOperation({...payment,action:'authorize'},addresses)]:[]),
    {...activation,method:'activateAndDraw'}]
}

// All reads for one verification use a single block. Parallel reads are
// bounded to avoid flooding the extension, with no external RPC or signer.
async function verify(provider, m, c, abi, report) {
  await network(provider,'sepolia')
  const blockTag=await provider.getBlockNumber()
  const calls=new Map(),codes=new Map()
  const key=tx=>tx.to.toLowerCase()+tx.data
  const pinned={
    getBlockNumber:async()=>blockTag,
    getCode:addr=>codes.get(addr.toLowerCase())??provider.getCode(addr,blockTag),
    call:tx=>calls.get(key(tx))??provider.call({...tx,blockTag})
  }
  // Prefetch only public, caller-independent configuration getters. verifyLive
  // still validates each reply, and reads any unlisted getter directly.
  const getters={
    Genesis:'policy npcBoard source homestead characters houses farms treasury seed attributes engine playTime',
    RoundFactory:'workshopFactory balanceFactory usdc',BalanceFactory:'usdc',
    RoundPolicy:'game initialSpeed gameTick',NpcBoard:'game currentDay',
    FarmBalance:'home',TalentLogic:'home',TalentBook:'registry home controller',GenesisPlan:'game digest finalized',
    MintController:'game talents registry triggers store',OfficialStore:'game pool',BuybackTreasury:'store seed',
    TriggerRegistry:'controller',GameEngine:'attributes factory inventories',AttributeRegistry:'game talents controller inventory',
    RoundRandomness:'roundId roundFactory genesis wildlife i_vrfV2PlusWrapper maxFee',
    Homestead:'balanceRules epochBlock gameTick admission wildlife items currency characters houses farms shop attributes engine farmGoods talentLogic',
    Seed:'issuer plan MAX_SUPPLY totalSupply monetary',Wildlife:'habitat home source reader workshop',Marketplace:'game pets items seed treasury characters houses farms farmGoods launchPolicy launchBoard',
    Workshop:'home ranch',Farm:'tools issuer reader',Items:'tools issuer reader',Houses:'isFarm issuer reader',Farms:'isFarm issuer reader',
    GenesisCharacters:'issuer reader',USDC:'symbol decimals',
    Habitat:'wildlife registry',CharacterVault:'store',HouseVault:'store',FarmVault:'store',PetVault:'store',ItemVault:'store',
  }
  const uniqueQueries=new Map()
  function add(target,name,...args){
    const contract=c[target]
    if(contract.interface.hasFunction(name)){
      const tx={to:m.addresses[target],data:contract.interface.encodeFunctionData(name,args)}
      uniqueQueries.set(key(tx),tx)
    }
  }
  for(const [target,names] of Object.entries(getters))for(const name of names.split(' '))add(target,name)
  for(const i of [0,1])add('Genesis','paymentTokens',i)
  add('AttributeRegistry','edition',9,1)
  add('Items','traits',7006)
  add('FarmBalance','breedRule',0)
  add('FarmBalance','disposalRule')
  add('Wildlife','disposalFee',0)
  for(const id of [9,0,1,2,3])add('MintController','vault',id)
  for(const name of ['GenesisCharacters','Houses','Farms','Wildlife','Farm','Items'])
    add(name,'supportsInterface',name==='Farm'||name==='Items'?'0xd9b67a26':'0x80ac58cd')
  // A wallet may disallow constructor simulations. In that case the very
  // same getters are fetched directly at the same height, never skipped.
  const queries=[...uniqueQueries.values()]
  let grouping=true
  for(let i=0;i<queries.length;i+=36){
    const group=queries.slice(i,i+36)
    let results
    if(grouping){
      try{results=await aggregate(provider,group,blockTag)}
      catch(error){
        if(['wallet','temporary'].includes(readFailure(error)))throw error
        grouping=false
      }
    }
    results??=await Promise.all(group.map(tx=>provider.call({...tx,blockTag})))
    group.forEach((tx,index)=>calls.set(key(tx),results[index]))
    report('Checking contracts… '+Math.floor(55*calls.size/queries.length)+'%')
  }
  const addresses=[...new Set(Object.values(m.addresses).map(address=>address.toLowerCase()))]
  await Promise.all(addresses.map(async addr=>{
    codes.set(addr.toLowerCase(),await provider.getCode(addr,blockTag))
    if(codes.size%4===0)report('Checking contracts… '+(55+Math.floor(40*codes.size/addresses.length))+'%')
  }))
  await verifyLive(pinned,'sepolia',m,abi)
  // Earlier rounds do not have serialised livestock. For a lifecycle round
  // the trading policy itself takes payment and receives the exact voucher.
  const policy=c.RoundPolicy.interface
  const store=c.OfficialStore.interface
  if(store.hasFunction('animalQuote')||store.hasFunction('sellAnimalAt'))
    check(policy.hasFunction('animalView')&&store.hasFunction('animalQuote(uint256)')&&
      store.hasFunction('sellAnimalAt(uint256,uint256,uint256,uint64)'),
      'The animal buyback interface is incomplete.')
  if(policy.hasFunction('animalView')||policy.hasFunction('maxLifespan')||c.Homestead.interface.hasFunction('cropExpiresAt')){
    const methods=['animalView','animalSale','animalCareTraits','serialAt','liveCount','maxLifespan','animalNFT',
      'listAnimal','buyAnimal','cancelAnimal','disposeAnimal','restable','withdrawAnimal']
    check(m.addresses.RoundPolicy===m.addresses.Marketplace&&m.codeHashes.RoundPolicy===m.codeHashes.Marketplace&&
      methods.every(name=>policy.hasFunction(name))&&c.Homestead.interface.hasFunction('cropExpiresAt')&&
      c.Farm.interface.hasFunction('safeTransferFrom(address,address,uint256,uint256,bytes)'),
      'The animal market and farm contracts do not match this round.')
  }
  check(c.Seed.interface.hasFunction('MAX_SUPPLY')&&c.Seed.interface.hasFunction('monetary'),
    'This game requires the SEED commodity market.')
  const [cap,supply]=await Promise.all([c.Seed.MAX_SUPPLY({blockTag}),c.Seed.totalSupply({blockTag})])
  check(cap===240000n*10n**18n&&supply>0n&&supply<=cap,'The published SEED supply could not be confirmed.')
  const creation=m.receipts.find(r=>r.action==='Genesis')
  const receipt=await provider.getTransactionReceipt(creation.hash)
  check(validGenesisReceipt(m,receipt),'The game deployment could not be verified.')
}

async function readAssets(c,a,account,at,active,mint,rows,selection){
  const journey=await readOnboarding(c,a,account,at,active)
  // Individual rights may be zero until the founder is reserved in this batch.
  if(active&&!mint&&journey.adminSupply&&c.PaidDraw?.starterLeft&&journey.draws.every(e=>e.state===4))
    journey.adminStock=await Promise.all([0,1,2].map(i=>c.PaidDraw.starterLeft(i,at)))
  if(active&&c.PaidDraw&&journey.draws?.[0]){
    const ids=journey.draws[0].held
    const [limits,records]=await Promise.all([readCounts(c,at),Promise.all(ids.map(id=>readPlanting(c,account,id,at)))])
    journey.starterCounts=limits
    journey.starters=Object.fromEntries(ids.map((id,i)=>[id,records[i]]))
  }
  if(c.Apparel)journey.wardrobe=await readWardrobe(c,account,journey,at)
  // On the first snapshot of a completed bundle follow the on-chain focus.
  // Subsequent manual visits keep their selected key.
  if(!selection?.strict&&journey.draws?.every(e=>e.bundled&&e.state===4)&&
      selection?.previous?.some((e,i)=>e.state!==4||e.request!==journey.draws[i].request))
    selection=undefined
  const farmRoster=await readFarmRoster(c,account,at,journey.draws?.[2],rows,selection,journey.draws)
  const equippedHome=journey.draws?.[1]?.equippedToken
  if(c.Furniture?.layout&&equippedHome!=null&&baseSlot(7,journey.draws[1].equipped)<3){
    journey.interior=await readInterior(c.Furniture,equippedHome,at)
  }
  if(c.Furniture&&active){
    journey.hasWardrobe=await c.Furniture.hasWardrobe(account,at)
    // House-issued NFTs can be claimed without first equipping this house.
    const tokens=farmRoster?.houses?.map(h=>h.id)??journey.draws?.[1]?.tokens??[]
    const due=[]
    for(let n=0;n<tokens.length;n+=8){
      const group=tokens.slice(n,n+8)
      const flags=await Promise.all(group.map(id=>id===equippedHome&&journey.interior?
        journey.interior.issued:c.Furniture.issued(id,at)))
      group.forEach((id,i)=>{if(!flags[i])due.push(id)})
    }
    journey.unclaimedFurniture=due
  }
  return {journey,farmRoster}
}

export async function loadState(c,a,account,provider,rows,selection,pinnedAt) {
  const at=pinnedAt??{blockTag:Number(await provider.send('eth_blockNumber',[]))}
  const [active,playingNow,balance,mint] = await Promise.all([
    c.Genesis.active(account,at),c.Homestead.canPlay(account,at),c.Seed.balanceOf(account,at),c.RoundPolicy.paused(2,at)])
  const {journey,farmRoster}=await readAssets(c,a,account,at,active,mint,rows,selection)
  c=farmView(c,account,farmRoster?.active)
  const playing=farmRoster?.active!==undefined?await c.Homestead.canPlay(account,at):playingNow
  if(!playing) {
    const beer=active?await readBeer(c,account,at):null
    const setup={}
    // A skipped automatic equip can leave the player in packs, before the
    // normal farm board has loaded its vendors and tool entitlements.
    if(active&&!mint&&farmRoster&&journey.draws?.every(e=>e.state===4)){
      const [[,,categories,actions,enabled],...claimed]=await Promise.all([
        c.NpcBoard.npcs(2n,at),...toolIds.map(id=>c.Workshop.claimed(account,id,at))])
      setup.npcs=[{id:2n,categories,actions,enabled}]
      setup.tools=toolIds.map((id,i)=>({id,claimed:claimed[i]}))
    }
    return {account,active,playing,balance,mint,journey,beer,blockTag:at.blockTag,...setup,...(farmRoster?{farmRoster}:{})}
  }
  if(farmRoster)check(farmRoster.active!==undefined,'No equipped farm. Refresh your farms.')
  const state=await readBoard(c,a,account,provider,()=>journey,at.blockTag)
  if(farmRoster)state.farmRoster=farmRoster
  state.account=account
  if(!state.playing)return state
  const pinned={blockTag:state.blockTag}
  const farm=state.journey.draws[2].equipped
  const [tick,rules,gearRules,speed,wellPeriod]=await Promise.all([
    c.Homestead.gameTick(pinned),readFarmRules(c,pinned),readGearRules(c,pinned),
    c.RoundPolicy.speed(pinned),c.Workshop.wellPeriod(account,pinned)
  ])
  state.speed=validSpeed(speed)
  check(wellPeriod>0n,'Invalid well schedule.')
  state.journey.garden.wellPeriod=wellPeriod
  state.rules=rules
  state.gearRules=gearRules
  for(const tool of state.tools)tool.limit=gearRules.limits[tool.id]
  const [styleStock,[calendar,weather],ranch,items,goods,mail,meal,vitals,beer]=await Promise.all([
    readStyleStock(c,account,pinned),c.Homestead.worldAt(farm,tick,pinned),
    readRanch({c,a,account,state,rows,at:pinned}),
    c.Items.balanceOfBatch(Array(7).fill(account),[7000,7001,7002,7003,7004,7005,7006],pinned),
    c.Farm.balanceOfBatch(Array(22).fill(account),Array.from({length:22},(_,i)=>i<11?5000+i:6000+i-11),pinned),
    hasMail({account,a,c},state.journey.draws[1].equippedToken,pinned),readMealEffect(c,account,pinned),readVitals(c,account,pinned),readBeer(c,account,pinned),
  ])
  return Object.assign(state,{styleStock,calendar,weather:Number(weather),ranch,items,goods,tick,mail,meal,vitals,beer})
}

const txKey=who=>'bs:84532:005-dev:tx:'+who.toLowerCase()
// Persist only the hash, target and commitment to the reviewed calldata.
// A request recovered after a reload is never used to submit further calls.
const last=new Map()
function rememberTx(account,hash,call){
  const record=hash?{hash,expected:{to:call.to,digest:keccak256(call.data)}}:null
  if(record)last.set(account,record)
  else last.delete(account)
  try{
    if(record)localStorage.setItem(txKey(account),JSON.stringify(record))
    else localStorage.removeItem(txKey(account))
    last.delete(account)
  }catch{}
}
function lastTx(account){
  if(last.has(account))return last.get(account)
  try{
    const raw=localStorage.getItem(txKey(account))
    if(/^0x[0-9a-f]{64}$/i.test(raw))return {hash:raw}
    const record=JSON.parse(raw)
    if(/^0x[0-9a-f]{64}$/i.test(record?.hash)&&/^0x[0-9a-f]{40}$/i.test(record.expected?.to)&&
      /^0x[0-9a-f]{64}$/i.test(record.expected?.digest))return record
  }catch{}
  return null
}

export async function connect(wallet, assets, report, changed) {
  check(!practiceOnly && assets?.m?.tag==='ver-005-dev','Wallet play is unavailable in practice.')
  const {data}=assets, m={...assets.m}, a={...m.addresses}
  let session
  const req=(method,params=[])=>wallet.request({method,params})
  let opening=true,account
  const reads=walletReads(wallet,{onRetry:()=>{if(opening)report('Syncing with Base Sepolia…')}})
  try{
    const first=await authorize(wallet,reads,chain)
    check(first,'Select an account in your wallet.')
    account=getAddress(first)
  }catch(error){reads.close();throw error}
  const provider=new BrowserProvider(reads,84532,{cacheTimeout:-1,pollingInterval:1800})
  const c=Object.fromEntries(Object.keys(data.abi).map(k=>[k,new Contract(a[k],data.abi[k],provider)]))
  const events=['chainChanged','accountsChanged','disconnect']
  const recipes=catalogReader(provider,Contract,{codeHash:data.designCatalog?.codeHash,game:a.Genesis,digest:keccak256})
  let closed=false
  const close=()=>{
    if(closed)return
    session?.gameSession?.stop()
    closed=true
    recipes.close()
    session?.social?.disconnect().catch(()=>{})
    for(const e of events)wallet.removeListener?.(e,changed)
    opening=false
    reads.close()
    provider.destroy()
  }
  async function identity(){
    check(!closed,'Reconnect your wallet.')
    const [id,accounts]=await Promise.all(['eth_chainId','eth_accounts'].map(method=>reads.request({method,params:[]})))
    check(!closed && Number(id)===84532 && accounts?.[0] && getAddress(accounts[0])===account,
      'The account or network changed. Reconnect your wallet.')
  }
  let flight,dirty
  const pending=()=>session?.gameSession?.pending()||pendingBatch(account)||lastTx(account)||(dirty?{sync:true,unverified:dirty.unverified}:null)
  const changes=()=>dirty
  const applied=change=>{if(dirty===change)dirty=undefined}
  // Hold the affected reads until they succeed. A slow node neither unlocks
  // a duplicate write nor turns an already confirmed call into a new request.
  function confirmed(id,blockNumber){
    const plan=flight?.id===id?flight:null
    flight=undefined
    if(!plan&&blockNumber<=session.state.blockTag)return
    dirty={blockNumber:Math.max(dirty?.blockNumber??0,blockNumber),
      steps:plan?[...(dirty?.steps??[]),...plan.steps]:[],farm:plan?.farm}
  }
  const canonical=(height,hash)=>verifyBlock(provider,height,hash)
  async function receipt(record){
    const {hash,expected}=record
    for(let i=0;i<8&&!closed;i++){
      if(i)await new Promise(r=>setTimeout(r,1050))
      if(closed)break
      const result=await readMined(provider,hash,identity,i>1)
      if(!result)continue
      const {receipt:r,transaction}=result
      await canonical(r.blockNumber,r.blockHash)
      if(r.status===0){
        if(lastTx(account)?.hash===hash)rememberTx(account,null)
        flight=undefined
        throw Error('The transaction reverted. No game changes were applied.')
      }
      try{verifyMinedCall({transaction,receipt:r,hash,account,expected})}
      catch(e){
        // This hash has a definitive result, but does not prove the reviewed
        // action. Do not credit it or keep polling it indefinitely.
        if(e.code==='CALL_MISMATCH'&&lastTx(account)?.hash===hash)rememberTx(account,null)
        flight=undefined
        throw e
      }
      if(lastTx(account)?.hash===hash)rememberTx(account,null)
      confirmed(hash,r.blockNumber)
      return
    }
    throw Object.assign(Error('Waiting for Base Sepolia.'),{pending:true})
  }
  function batchOptions(onStatus,steps){
    let id=pendingBatch(account)?.id,blockNumber
    return {onStatus,timeoutMs:10000,pollMs:1200,
      onId:value=>{
        id=value
        flight={id,steps,farm:session.state.farmRoster?.active}
        onStatus('Confirming on Base Sepolia…',true)
      },
      onMined:async receipts=>{
        await Promise.all(receipts.map(r=>canonical(Number(r.blockNumber),r.blockHash)))
        blockNumber=Math.max(...receipts.map(r=>Number(r.blockNumber)))
        await identity()
      },
      finish:()=>confirmed(id,blockNumber)}
  }
  async function resume(onStatus){
    await identity()
    const p=pending()
    if(p?.session)return session.gameSession.resume()
    if(p?.hash)return receipt(p)
    if(p?.id){
      const options=batchOptions(onStatus)
      await resumeBatch(wallet,account,p.id,options)
      options.finish()
    }else if(p?.id===null)return acknowledgeUnknown(account)
  }
  async function reviewRequest(prior,visible){
    const current=()=>visible()&&!session.sdk.snapshot().busy&&!session.gameSession?.busy()&&
      !session.gameSession?.queued()&&pending()
    const review=()=>reconcileRequest(prior,{provider,wallet,identity,current,reload:session.reload,canonical,
      async verifyTransaction(record){
        const result=await readMined(provider,record.hash,identity,true)
        check(result,'Waiting for the reviewed transaction.')
        if(result.receipt.status===1)verifyMinedCall({...result,hash:record.hash,account,expected:record.expected})
      }})
    const next=prior.hash?await review():await reviewBatch(account,prior.id,review)
    if(prior.hash){
      check(sameRequest(prior,current()),'Wallet activity changed. Review the current request.')
      rememberTx(account,null)
    }else session.mode='unsupported'
    flight=undefined
    return next
  }
  async function execute(steps,mode,onStatus,starter=false,manualOverride=false) {
    await identity()
    check(!session?.gameSession?.busy()&&(manualOverride||!session?.gameSession?.queued()),'Check your game session before proceeding.')
    check(!pending(),'Check your previous wallet request before continuing.')
    check(validPlan(a,steps,account,session.state.journey?.draws?.[1]?.designs),'Unknown action or approval. Check the amount and recipient.')
    check(mode==='unsupported'||mode==='supported'&&session.mode==='supported','Separate confirmations are required.')
    const redraw=steps.length>1&&steps.some(s=>s.method==='requestAdminDraw')
    if(redraw)check(starter==='redraw'&&mode==='supported','This redraw requires a grouped wallet request.')
    if(starter)check(sameKit(session.state,steps,redraw),'Starter items changed. Refresh and review again.')
    const activation=steps.find(s=>s.method==='activateAndDraw')
    check(!steps.some(s=>s.method==='activate'),'Use the combined activation and draw.')
    if(activation){
      check(steps.length===1||mode==='supported','Atomic approval is required. No transaction sent.')
      check(c.Genesis.interface.hasFunction('activateAndDraw(address,uint256,uint256)')&&
        c.Apparel&&c.Furniture&&c.PaidDraw&&c.FarmRoster,'The complete starter set is unavailable.')
      await c.RoundPolicy.checkOpen(2)
    }
    if(activation){
      const [,price,version]=activation.args
      check(a.USDC===circleUSDC,'Unexpected USDC address.')
      await prepareStart({action:steps.length===2?'authorize':'activate',token:'USDC',price,version},c,a,account)
    }
    const selected=session.state.farmRoster
    const routed=farmSteps(c,a,selected,steps)
    const calls=await Promise.all(routed.map(async({target,method,args})=>{
      check(Object.hasOwn(c,target),'Unknown game action.')
      const tx=await c[target][method].populateTransaction(...args)
      check(tx.to===a[target] && !tx.value,'Invalid transaction.')
      return {to:tx.to,data:tx.data}
    }))
    if(mode==='supported' && (calls.length>1||starter||['drawGenesisBundle','requestAdminDraw'].includes(steps[0].method))) {
      // Later batch calls can require state created by an earlier one.
      // The wallet simulates the atomic batch. Check the first call here.
      const {target,method,args}=routed[0]
      const result=await c[target][method].staticCall(...args,{from:account})
      if(target==='USDC')check(result===true,'USDC approval failed. Refresh before retrying.')
      // The first administrator call books the rights consumed by the other
      // two in this atomic request. Only the wallet can simulate the whole group.
      if(starter&&!redraw){
        for(let i=1;i<routed.length;i+=4)await Promise.all(routed.slice(i,i+4).map(step=>
          c[step.target][step.method].staticCall(...step.args,{from:account})))
      }
      await Promise.all([checkFarmIntent(c,account,selected,routed,provider),
        checkUnlockIntent(c,account,selected,routed,provider),
        verifyTargets(a,m,steps,provider,keccak256)])
      await identity()
      check(session.state.farmRoster===selected,'Farm selection changed. Review your action again.')
      const options=batchOptions(onStatus,steps)
      await sendBatch(wallet,account,calls,{...options,expectedCapability:mode})
      return options.finish()
    }
    let expectedRoster=selected
    for(const [i,call] of calls.entries()){
      const {target,method,args}=routed[i]
      const relay=target==='RoundRandomness' && method==='deliver'
      const options=relay?{from:account,gasLimit:2500000n}:{from:account}
      onStatus('Checking action '+(i+1)+' of '+steps.length+'…')
      const result=await c[target][method].staticCall(...args,options)
      if(target==='USDC')check(result===true,'USDC approval failed. Refresh before retrying.')
      if(relay)check(result===true,'The result is not ready yet.')
      // Verify approval recipients as well as the asset contract itself.
      await Promise.all([checkFarmIntent(c,account,expectedRoster,routed.slice(i),provider),
        checkUnlockIntent(c,account,expectedRoster,routed.slice(i),provider),
        verifyTargets(a,m,steps.slice(i),provider,keccak256)])
      await identity()
      check(session.state.farmRoster===selected,'Farm selection changed. Review your action again.')
      onStatus('Confirm action '+(i+1)+' of '+steps.length+' in your wallet.')
      const tx={from:account,chainId:chain,...call}
      if(relay)tx.gas='0x2625a0'
      const hash=await req('eth_sendTransaction',[tx])
      check(/^0x[0-9a-f]{64}$/i.test(hash),'Check your wallet activity before continuing.')
      flight={id:hash,steps:[steps[i]],farm:selected?.active}
      rememberTx(account,hash,call)
      onStatus('Confirming on Base Sepolia…',i===calls.length-1)
      await receipt({hash,expected:call})
      if(starter && target==='Homestead' && method==='equip' && expectedRoster)
        expectedRoster={...expectedRoster,character:Number(args[1])}
    }
  }
  async function reload(key,change){
    await identity()
    const selected=session?.state?.farmRoster
    const selection={key:key??selected?.active,strict:key!==undefined,previous:session?.state?.journey?.draws}
    if(selection.strict)check(c.FarmRoster&&Number.isSafeInteger(key)&&key>=0,'Unknown farm.')
    const state=session?.state
    const next=await readConfirmedSnapshot({provider,state,change,pending:dirty},async at=>{
      if((!c.Apparel||!c.Furniture)&&data.apparel&&data.furniture){
        if(!c.Apparel)m.apparel=await bindWardrobe({c,a,provider},data.apparel,Contract,keccak256,at)
        if(!c.Furniture)m.furniture=await bindFurniture({c,a,provider},data.furniture,Contract,keccak256,at)
        check(!!m.apparel===!!m.furniture,'The two inventory collections are not both installed.')
      }
      const updatedCatalog=c.Furniture&&await recipes.sync(c.Furniture,at,c.Apparel)
      if(!updatedCatalog&&change&&(!dirty||change===dirty)&&!change.full&&state&&(key===undefined||key===selected?.active)&&
        (change.farm===undefined||change.farm===selected?.active)){
        const {blockTag}=at
        async function refreshOwnership(prior){
          const [active,mint]=await Promise.all([c.Genesis.active(account,at),c.RoundPolicy.paused(2,at)])
          if(active!==prior.active)return null
          const {journey,farmRoster}=await readAssets(c,a,account,at,active,mint,data.rows,selection)
          const view=farmView(c,account,farmRoster?.active)
          const playing=await view.Homestead.canPlay(account,at)
          // A new world needs its own garden, rules, tools and livestock.
          if(playing!==prior.playing||farmRoster?.active!==selected?.active||
             journey.draws?.some((e,i)=>e.equipped!==prior.journey.draws?.[i].equipped||
                e.equippedToken!==prior.journey.draws?.[i].equippedToken))return null
          if(prior.journey.garden)journey.garden=prior.journey.garden
          const updated={...prior,journey,farmRoster,mint,blockTag}
          if(!playing&&active&&!mint&&farmRoster&&journey.draws?.every(e=>e.state===4)){
            const [[,,categories,actions,enabled],...claimed]=await Promise.all([
              c.NpcBoard.npcs(2n,at),...toolIds.map(id=>c.Workshop.claimed(account,id,at))])
            updated.npcs=[{id:2n,categories,actions,enabled}]
            updated.tools=toolIds.map((id,i)=>({id,claimed:claimed[i]}))
          }
          return updated
        }
        const updated=await refreshAction({refreshOwnership,c:farmView(c,account,selected?.active),a,account,state,
          rows:data.rows,at,steps:change.steps,scope:change.scope,selection,provider})
        if(updated)return updated
      }
      return loadState(c,a,account,provider,data.rows,selection,at)
    })
    await identity()
    if(session?.social?.unread)next.mail=true
    return next
  }
  try {
    await identity()
    report('Checking game contracts…')
    const [mode]=await Promise.all([capability(reads,account),verify(provider,m,c,data.abi,report)])
    m.monetary=await bindMonetary(c,a,provider,Contract,keccak256)
    m.paidDraw=await bindPaidDraw(c,a,provider,Contract,keccak256)
    m.farmRoster=await bindFarmRoster(c,a,provider,Contract,keccak256)
    m.unlockCatalog=await connectUnlocks(c,a,provider,Contract,keccak256)
    report('Loading your farm…')
    const state=await reload()
    opening=false
    for(const e of events)wallet.on?.(e,changed)
    async function discoverWish(at){
      const {bindWish}=await import('./plaza-wish.mjs?v=d04b8ba9a86d74f4')
      await identity()
      const code=await bindWish({a,c,provider},Contract,at)
      m.wishingPool={address:a.WishingPool,codeHash:keccak256(code)}
    }
    // 'ready' requires a wallet upgrade. Never propose changing account type.
    const social=createSocial({account,genesis:a.Genesis,chainId:m.chainId,signMessage:async text=>{
      await identity()
      const signature=await req('personal_sign',[hexlify(toUtf8Bytes(text)),account])
      await identity()
      return signature
    }})
    const sealedFor=valid=>createWalletSealed({wallet,account,genesis:a.Genesis,provider,identity,chainId:m.chainId,
      allowed:()=>!closed&&valid()&&!pending()})
    const sdk=createGameSDK({initial:state,account,read:reload,submit:execute,recover:resume,disconnect:close,changes})
    session={sdk,sealedFor,social,getAddress,get c(){return farmView(c,account,session.state.farmRoster?.active)},
      a,account,provider,get state(){return sdk.snapshot().state},set state(value){sdk.commit(value)},mode:mode==='supported'?mode:'unsupported',identity,close:sdk.close,pending,reviewRequest,resume:sdk.resume,reload:sdk.reload,execute:sdk.execute,discoverWish,changes,applied}
    session.gameSession=createGameSession({
      config:{gateway,gatewayHash,relayURL},account,provider,addresses:a,contracts:c,
      state:()=>session.state,identity,request:req,blocked:pending,canonical,
      async verify(steps,roster){
        check(c.FarmRoster&&roster?.equipped.includes(roster.active)&&
          validPlan(a,steps,account,session.state.journey?.draws?.[1]?.designs),'Invalid farm action.')
        const routed=farmSteps(c,a,roster,steps)
        // All sessions are farm-bound, even when the original method also
        // works without atFarm (e.g. eating or accepting a task).
        await Promise.all([
          checkFarmIntent(c,account,roster,routed,provider,true),
          verifyTargets(a,m,steps,provider,keccak256)
        ])
      },
      confirmed:(id,blockNumber,steps,farm,verified)=>{
        flight={id,steps:steps||[],farm}
        confirmed(id,blockNumber)
        if(!verified)dirty.unverified=true
      },
      async revokeTransaction(call){
        // Owner revocation stays available during relay outages and even
        // while a sponsored transaction is unconfirmed.
        const hash=await req('eth_sendTransaction',[{from:account,chainId:chain,...call}])
        check(/^0x[0-9a-f]{64}$/i.test(hash),'Check the revocation in your wallet.')
        for(let i=0;i<24&&!closed;i++){
          if(i)await new Promise(resolve=>setTimeout(resolve,1250))
          const receipt=await provider.getTransactionReceipt(hash)
          if(!receipt)continue
          const [transaction]=await Promise.all([provider.getTransaction(hash),
            canonical(receipt.blockNumber,receipt.blockHash),identity()])
          if(!transaction)continue
          check(receipt.status===1,'Revocation failed. Check your wallet.')
          verifyMinedCall({transaction,receipt,hash,account,expected:call})
          return hash
        }
        throw Error('Revocation is still pending. Check your wallet before taking further action.')
      }
    })
    if(social.connected)social.refresh().then(()=>{
      if(!closed&&social.unread)session.state.mail=true
    }).catch(()=>{})
    return session
  }catch(e){close();throw e}
}
