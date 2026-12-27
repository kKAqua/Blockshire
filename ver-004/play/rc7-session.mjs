import {readMined,getHeader,fastRefresh,inspectRequest,sameRequest} from './wallet-recovery.mjs?v=75f639fd9461a9c9'
import {snapshotContracts,disableSnapshotBatch} from './snapshot-reads.mjs?v=24a49547f54d'
import {createWorldFeed} from './world-feed.mjs?v=25789b3389a7'
import {verifyMinedCall} from './rc7-receipt.mjs?v=c1fa6180031a'
import {refreshAction} from './rc7-refresh.mjs?v=ee7e73ee8fc10bcb'
import {sameKit} from './rc7-first-equip.mjs?v=50a9b1f67dfdf7ff'
import {ids as toolIds} from './tool-actions.mjs?v=3dbdbf28b02f0a67'
import {readInterior} from './interior.mjs?v=3dbdbf28b02f0a67'
import {bindWardrobe,bindFurniture,readWardrobe} from './wardrobe-wallet.mjs?v=3dbdbf28b02f0a67'
import {readBeer} from './beer.mjs?v=3dbdbf28b02f0a67'
import {readVitals} from './vitality.mjs?v=3dbdbf28b02f0a67'
import {bindMonetary,readMealEffect,simulateTrade} from './commodity.mjs?v=2d16906bb0ff0f08'
import {readCounts,readPlanting} from './starter.mjs?v=3dbdbf28b02f0a67'
import {walletReads,readFailure,authorize} from './wallet-reads.mjs?v=adeb29aa7a02e60b'
import {aggregate} from './rpc-aggregate.mjs?v=3dbdbf28b02f0a67'
import {validPlan,verifyTargets} from './rc7-actions.mjs?v=d93cec4b8e40c245'
import {BrowserProvider, Contract, getAddress, sha256, keccak256} from '../ops/ethers.min.js'
import {verifyLive, validGenesisReceipt, network, check, circleUSDC, publicActions} from '../rc7-deploy-core.mjs?v=d12553c741a5'
import {readOnboarding, startOperation, prepareStart, enabledPrice} from '../ops/onboarding.mjs?v=3dbdbf28b02f0a67'
import {bindFarmRoster,readFarmRoster,farmView,farmSteps,checkFarmIntent} from './farm-wallet.mjs?v=3dbdbf28b02f0a67'
import {bindPaidDraw,hasMail} from './release.mjs?v=3dbdbf28b02f0a67'
import {readBoard} from './board.mjs?v=c999a9d5c00603c6'
import {readFarmRules,disableRuleBatch} from './rule-batch.mjs?v=24e178fe942e'
import {readGearRules} from './balance.mjs?v=3dbdbf28b02f0a67'
import {validSpeed} from './clock.mjs?v=3dbdbf28b02f0a67'
import {readRanch} from './ranch.mjs?v=3dbdbf28b02f0a67'
import {capability, pendingBatch, sendBatch, resumeBatch, acknowledgeUnknown, reviewStored} from './rc7-batch.mjs?v=0f8b957b76b1d1d9'

const chain = '0x14a34'
const pins = {
  'manifest.json': '264097cb192a8f697c1c487e464ce9adbbb0ab992bae7bff93e81f67aa6a1aea',
  'data.json': '0ed55cb9c236b5ffca2fdb709e525c5c60b506c6973c1e622992c0cbc27f2cdb',
}
async function load(name) {
  const resp = await fetch(new URL(name==='manifest.json'?'./manifest-rc7-0ac1a298.json?v=264097cb192a':'./data-rc7-0ac1a298.json?v=0ed55cb9c236',import.meta.url), {mode:'same-origin',redirect:'error',cache:'no-cache'})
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
  check(Object.values(pins).every(hash=>/^[a-f0-9]{64}$/.test(hash)),'Ver. 004 is waiting for a verified deployment.')
  const [m,data] = await Promise.all([load('manifest.json'),load('data.json')])
  check(m.chainId===84532 && m.speed===1 && m.tag==='ver-004-rc7' && m.receipts.length===publicActions.length &&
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
        disableRuleBatch(provider)
        disableSnapshotBatch(provider)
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
  if(c.Furniture?.layout&&equippedHome!=null&&Number(journey.draws[1].equipped)<3){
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
  const clockReadAt=performance.now()
  const at=pinnedAt??{blockTag:Number(await provider.send('eth_blockNumber',[]))}
  c=snapshotContracts(c,provider,at.blockTag,aggregate)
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
  const pinned=at
  const farm=journey.draws[2].equipped
  // The world and the board use the same pinned block. No inventory or
  // catalogue dependency on the calendar, or extra unpinned latest read.
  const [state,[calendar,weather],tick,rules,gearRules,speed,wellPeriod,items,goods,mail,meal,vitals,beer]=await Promise.all([
    readBoard(c,a,account,provider,()=>journey,at.blockTag),
    c.Homestead.currentWorld(farm,pinned),
    c.Homestead.gameTick(pinned),readFarmRules(c,pinned,aggregate),readGearRules(c,pinned),
    c.RoundPolicy.speed(pinned),c.Workshop.wellPeriod(account,pinned),
    c.Items.balanceOfBatch(Array(7).fill(account),[7000,7001,7002,7003,7004,7005,7006],pinned),
    c.Farm.balanceOfBatch(Array(22).fill(account),Array.from({length:22},(_,i)=>i<11?5000+i:6000+i-11),pinned),
    hasMail({account,a,c},journey.draws[1].equippedToken,pinned),readMealEffect(c,account,pinned),readVitals(c,account,pinned),readBeer(c,account,pinned),
  ])
  if(farmRoster)state.farmRoster=farmRoster
  state.account=account
  if(!state.playing)return state
  state.speed=validSpeed(speed)
  check(wellPeriod>0n,'Invalid well schedule.')
  state.journey.garden.wellPeriod=wellPeriod
  state.rules=rules
  state.gearRules=gearRules
  for(const tool of state.tools)tool.limit=gearRules.limits[tool.id]
  const ranch=await readRanch({c,a,account,state,rows,at:pinned})
  return Object.assign(state,{clockReadAt,calendar,weather:Number(weather),ranch,items,goods,tick,mail,meal,vitals,beer})
}

const txKey=who=>'bs:84532:004-rc7:tx:'+who.toLowerCase()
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
  check(!practiceOnly && assets?.m?.tag==='ver-004-rc7','Wallet play is unavailable in practice.')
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
  // A second read-only lane on the same authorized wallet keeps the HUD
  // out of the snapshot / receipt queue and its shared retry backoff.
  const clockReads=walletReads(wallet,{timeout:2600,retries:0})
  const clockProvider=new BrowserProvider(clockReads,84532,{cacheTimeout:-1})
  const clockSource={provider:clockProvider,home:c.Homestead.connect(clockProvider),readPublic:createWorldFeed(c.Homestead)}
  const readAt=blockTag=>farmView(snapshotContracts(c,provider,blockTag,aggregate),account,session.state.farmRoster?.active)
  const logReads=walletReads(wallet,{timeout:3000,retries:0})
  const logProvider={send:(method,params)=>logReads.request({method,params})}
  const events=['chainChanged','accountsChanged','disconnect']
  let closed=false
  const close=()=>{
    if(closed)return
    closed=true
    for(const e of events)wallet.removeListener?.(e,changed)
    opening=false
    logReads.close()
    clockReads.close()
    clockProvider.destroy()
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
  const pending=()=>pendingBatch(account)||lastTx(account)||(dirty?{sync:true}:null)
  const changes=()=>dirty
  const applied=change=>{if(dirty===change)dirty=undefined}
  // Hold the affected reads until they succeed. A slow node neither unlocks
  // a duplicate write nor turns an already confirmed call into a new request.
  function confirmed(id,blockNumber,receipts){
    const plan=flight?.id===id?flight:null
    flight=undefined
    const proofs=new Map(dirty?.proofs)
    for(const r of receipts)proofs.set(Number(r.blockNumber),r.blockHash)
    dirty={blockNumber:Math.max(dirty?.blockNumber??0,blockNumber),proofs,full:!plan||!!dirty?.full,
      hashes:[...(dirty?.hashes??[]),...receipts.map(r=>r.transactionHash)],
      steps:plan?[...(dirty?.steps??[]),...plan.steps]:[],farm:plan?.farm}
  }
  async function canonical(height,hash){
    check(Number.isSafeInteger(height)&&height>0&&/^0x[0-9a-f]{64}$/i.test(hash)&&
      (await getHeader(provider,height))?.hash?.toLowerCase()===hash.toLowerCase(),
      'Waiting for a matching Base Sepolia block.')
  }
  async function receipt(record){
    const {hash,expected}=record
    for(let i=0;i<9&&!closed;i++){
      if(i)await new Promise(r=>setTimeout(r,i===1?450:i===2?800:1050))
      if(closed)break
      const mined=await readMined(provider,hash,identity,i===2||i===8)
      if(!mined)continue
      const {transaction,receipt:r}=mined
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
      confirmed(hash,r.blockNumber,[{transactionHash:hash,blockNumber:r.blockNumber,blockHash:r.blockHash}])
      return
    }
    throw Object.assign(Error('Waiting for Base Sepolia.'),{pending:true})
  }
  function batchOptions(onStatus,steps){
    let id=pendingBatch(account)?.id,blockNumber,mined
    return {onStatus,timeoutMs:10000,pollMs:1200,
      onId:value=>{
        id=value
        flight={id,steps,farm:session.state.farmRoster?.active}
        onStatus('Confirming on Base Sepolia…',true)
      },
      onMined:async receipts=>{
        const blocks=new Map()
        for(const r of receipts){
          const n=Number(r.blockNumber)
          check(!blocks.has(n)||blocks.get(n)===r.blockHash,'Conflicting receipt blocks.')
          blocks.set(n,r.blockHash)
        }
        await Promise.all([identity(),...Array.from(blocks,([n,h])=>canonical(n,h))])
        blockNumber=Math.max(...blocks.keys())
        mined=receipts
      },
      finish:()=>confirmed(id,blockNumber,mined)}
  }
  // Only the two-step Wallet review calls this. Do not resume or execute
  // the previous plan. Apply a verified full snapshot before retiring its ID.
  async function recoverRequest(prior,apply){
    return reviewStored(account,prior,async retire=>{
      const match=()=>check(sameRequest(prior,pending()),'The previous wallet request changed.')
      await identity()
      match()
      const proofs=await inspectRequest(provider,wallet,prior)
      for(const [n,h] of dirty?.proofs??[]){
        check(!proofs.has(n)||proofs.get(n).toLowerCase()===h.toLowerCase(),'Conflicting wallet blocks.')
        proofs.set(n,h)
      }
      await identity()
      match()
      const change={reviewed:true,full:true,proofs,steps:[],
        blockNumber:Math.max(session.state.blockTag??0,dirty?.blockNumber??0,...proofs.keys())}
      check(await apply(change)===true,'Farm sync interrupted. Please try again.')
      await identity()
      match()
      retire()
      if(prior.hash)rememberTx(account,null)
      check(!sameRequest(prior,pending()),'Could not save the wallet review.')
      dirty=flight=undefined
      return true
    })
  }
  async function resume(onStatus){
    await identity()
    const p=pending()
    if(p?.hash)return receipt(p)
    if(p?.id){
      const options=batchOptions(onStatus)
      await resumeBatch(wallet,account,p.id,{...options,requireExisting:true})
      options.finish()
    }else if(p?.id===null&&await acknowledgeUnknown(account)){
      dirty={full:true,steps:[],blockNumber:session.state.blockTag}
    }
  }
  async function execute(steps,mode,onStatus,starter=false) {
    await identity()
    check(!pending(),'Check your previous wallet request before continuing.')
    check(validPlan(a,steps,account),'Unknown action or approval. Check the amount and recipient.')
    check(mode==='unsupported'||mode==='supported','Separate confirmations are required.')
    const redraw=steps.length>1&&steps.some(s=>s.method==='requestAdminDraw')
    if(redraw)check(starter==='redraw'&&mode==='supported','This redraw requires a grouped wallet request.')
    if(steps.length>1&&steps.some(s=>s.method==='replaceWithHouse'))check(starter===true,'Review the farm switch first.')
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
      if(starter&&!redraw){
        // For a redraw the first call creates both property rights. Only the
        // wallet can simulate the two dependent requests in the same batch.
        for(let i=1;i<routed.length;i+=4)await Promise.all(routed.slice(i,i+4).map(step=>
          c[step.target][step.method].staticCall(...step.args,{from:account})))
      }
      await Promise.all([checkFarmIntent(c,account,selected,routed,provider),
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
      const result=target==='Monetary'&&method==='trade'?
        await simulateTrade(c.Monetary,args,options,provider,session.state):
        await c[target][method].staticCall(...args,options)
      if(target==='USDC')check(result===true,'USDC approval failed. Refresh before retrying.')
      if(relay)check(result===true,'The result is not ready yet.')
      // Verify approval recipients as well as the asset contract itself.
      await Promise.all([checkFarmIntent(c,account,expectedRoster,routed.slice(i),provider),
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
    const state=session?.state
    const lastHeight=Math.max(state?.live?.blockTag??0,state?.blockTag??0,change?.blockNumber??0)
    // A verified receipt already identifies its block. Recheck that hash
    // after the reads. Obtain a fresh height on retries and full reloads.
    const fast=fastRefresh(change,lastHeight)
    const [,height]=await Promise.all([identity(),fast?lastHeight:provider.send('eth_blockNumber',[])])
    const blockTag=Math.max(Number(height),lastHeight)
    check(Number.isSafeInteger(blockTag)&&blockTag>0,'Missing confirmation block.')
    const at={blockTag}
    const selected=state?.farmRoster
    const selection={key:key??selected?.active,strict:key!==undefined,previous:session?.state?.journey?.draws}
    if(selection.strict)check(c.FarmRoster&&Number.isSafeInteger(key)&&key>=0,'Unknown farm.')
    if((!c.Apparel||!c.Furniture)&&data.apparel&&data.furniture){
      if(!c.Apparel)m.apparel=await bindWardrobe({c,a,provider},data.apparel,Contract,keccak256,at)
      if(!c.Furniture)m.furniture=await bindFurniture({c,a,provider},data.furniture,Contract,keccak256,at)
      check(!!m.apparel===!!m.furniture,'The two inventory collections are not both installed.')
    }
    let next
    const proofs=new Map(change?.proofs)
    if(state&&!proofs.has(blockTag)){
      const header=await getHeader(provider,blockTag)
      check(header?.hash,'Waiting for the confirmed block.')
      proofs.set(blockTag,header.hash)
    }
    if(change&&state&&!change.full&&change.scope!=='account'){
      if((key===undefined||key===selected?.active)&&
        (change.farm===undefined||change.farm===selected?.active)){
        const readers=snapshotContracts(c,provider,blockTag,aggregate)
        async function refreshOwnership(prior,c=readers){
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
        next=await refreshAction({refreshOwnership,c:farmView(readers,account,selected?.active),a,account,state,
          rows:data.rows,at,steps:change.steps,scope:change.scope,selection,provider})
      }
    }
    if(!next){
      next=await loadState(c,a,account,provider,data.rows,selection,at)
      if(change)change.full=true
    }
    await Promise.all([identity(),...Array.from(proofs,([n,h])=>canonical(n,h))])
    return next
  }
  try {
    await identity()
    report('Checking game contracts…')
    const [mode]=await Promise.all([capability(reads,account),verify(provider,m,c,data.abi,report)])
    // These bindings have separate parents. Keep all checks and the
    // shared wallet queue, but don't serialize independent lookups.
    const [monetary,paidDraw,farmRoster]=await Promise.all([
      bindMonetary(c,a,provider,Contract,keccak256),bindPaidDraw(c,a,provider,Contract,keccak256),
      bindFarmRoster(c,a,provider,Contract,keccak256)
    ])
    Object.assign(m,{monetary,paidDraw,farmRoster})
    report('Loading your farm…')
    const state=await reload()
    opening=false
    for(const e of events)wallet.on?.(e,changed)
    async function discoverWish(at){
      const {bindWish}=await import('./plaza-wish.mjs?v=008d5ce981d7')
      await identity()
      const code=await bindWish({a,c,provider},Contract,at)
      m.wishingPool={address:a.WishingPool,codeHash:keccak256(code)}
    }
    // 'ready' requires a wallet upgrade. Never propose changing account type.
    session={get c(){return farmView(c,account,session.state.farmRoster?.active)},
      a,account,provider,logProvider,clockSource,readAt,state,mode:mode==='supported'?mode:'unsupported',identity,close,pending,resume,recoverRequest,reload,execute,discoverWish,changes,applied}
    return session
  }catch(e){close();throw e}
}
