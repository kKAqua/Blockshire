import {chooseRound, publishRound, watchStudio} from './round-link.mjs?v=usdc1'
import {checkFile, readCatalog, connectAccount, checkTargets, approvalSpender, confirmWalletTx} from './wallet-check.mjs?v=usdc1'
import {readGarden, prepareGarden, gardenView} from './garden.mjs?v=v4rc4'
import {drawAbi} from './draw.mjs'
import {rosterAbi} from './farm-roster.mjs'
import {readOnboarding, prepareStart, onboardingView} from './onboarding.mjs?v=usdc1'
import { BrowserProvider, Contract, formatEther, getAddress, keccak256, ZeroAddress } from 'ethers'
import { network, verifyLive, chains, check, physicalRoles, circleUSDC, publicActions } from '../scripts/deploy-core.mjs?v=usdc1'
import { icon } from './icons.mjs'

// No user-provided ABIs, RPC endpoints, arbitrary calls or unrestricted approvals.
const ids = [7002, 7003, 7004, 7005, 7006]
const methods = {
  accept: ['NpcBoard', 'acceptAtTerms'],
  deliver: ['NpcBoard', 'deliver'],
  claim: ['Workshop', 'claimToolAt'],
  approve: ['Seed', 'approve'],
  buy: ['Workshop', 'buyToolAt'],
}
const money = n => formatEther(n).replace(/\.0$/, '')
const short = a => a.slice(0, 6) + '…' + a.slice(-4)
const esc = x => String(x ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
const networkName = m => m.profile === 'local' ? 'Local Anvil' : 'Base Sepolia'

export function validateManifest(m, abi) {
  check(m?.schema === 1 && ['local','sepolia'].includes(m.profile) && m.chainId === chains[m.profile]
    && m.speed === 1 && m.tag === 'ver-004-rc6' && m.addresses?.RoundPolicy && m.addresses.NpcBoard
    && m.addresses.USDC && (m.profile === 'local' || m.addresses.USDC === circleUSDC)
    && m.addresses.EstateFactory && m.addresses.FarmSupport && m.addresses.BalanceFactory && m.addresses.FarmBalance && m.addresses.RoundFactory && m.addresses.WorkshopFactory && m.codeHashes
    && Array.isArray(m.receipts) && m.receipts.length === publicActions.length + (m.profile === 'local' ? 1 : 0)
    && (m.profile === 'local' ? ['Wrapper',...publicActions] : publicActions).every((action,i)=>m.receipts[i]?.action===action && m.receipts[i]?.hash),
    'Choose a completed Ver. 004 RC6 round manifest for Base Sepolia or local Anvil.')
  const keys = Object.keys(abi)
  const addresses = keys.map(key => getAddress(m.addresses[key]))
  check(keys.length === Object.keys(m.addresses).length && !addresses.includes(ZeroAddress),
    'The manifest has missing or unexpected contracts.')
  physicalRoles(m.addresses)
}

export function vendors(npcs, id) {
  check(ids.includes(id), 'Unknown tool.')
  const bit = 1 << (11 + ids.indexOf(id))
  return npcs.filter(n => n.enabled && (Number(n.categories) & bit) && (Number(n.actions) & 1))
}

export async function readBoard(c, a, account, provider, onboarding) {
  const board = c.NpcBoard, blockTag = Number(await provider.send('eth_blockNumber', [])), at = {blockTag}
  const [header, day, count, slots, active, playing, balance, allowance, mint, trade, jobs, room, speed] = await Promise.all([
    provider.getBlock(blockTag), board.currentDay(at), board.npcCount(at), board.activeTasks(account, at),
    c.Genesis.active(account, at), c.Homestead.canPlay(account, at), c.Seed.balanceOf(account, at),
    c.Seed.allowance(account, a.Workshop, at), ...[2,4,5].map(i => c.RoundPolicy.paused(i, at)),
    board.availability(account, at), c.RoundPolicy.speed(at),
  ])
  const journey = onboarding ? await onboarding(c, a, account, at, active) : null
  if (playing && journey?.draws) journey.garden = await readGarden(c,a,account,at,journey.draws)
  const npcs = [], offers = [], holdings = new Map()
  async function task(t) {
    let progress = t.progress
    if (t.kind === 0n) {
      const key = t.item.toString(), collection = t.item >= 7000n ? 'Items' : 'Farm'
      check(t.asset === a[collection], 'Unexpected delivery collection.')
      if (!holdings.has(key)) holdings.set(key, c[collection].balanceOf(account, t.item, at))
      const owned=await holdings.get(key)
      // In monetary rounds, pre-existing stock alone never satisfies a job.
      progress = c.MonetaryPolicy && t.progress<owned ? t.progress : owned
    }
    return {npcId:t.npcId, day:t.day, expiresDay:t.expiresDay, item:Number(t.item), water:t.kind===1n,
      units:t.units, reward:t.reward, progress, lastWaterDay:t.lastWaterDay}
  }
  for (let first=1; first<=Number(count); first+=6) {
    const batch = await Promise.all(Array.from({length:Math.min(6,Number(count)-first+1)}, async (_,i) => {
      const id = BigInt(first+i), [name, art, categories, actions, enabled] = await board.npcs(id, at)
      if (!name || !enabled) return
      const [offer, taken] = await Promise.all([board.dailyTask(id, at), board.accepted(account,id,day,at)])
      return [{id,name,art,categories,actions,enabled}, {...await task(offer), taken}]
    }))
    for (const row of batch) if (row) { npcs.push(row[0]); offers.push(row[1]) }
  }
  const tasks = await Promise.all(slots.map(task))
  const tools = await Promise.all(ids.map(async id => {
    const [held, claimed, wear, uses, [, , terms], max, points] = await Promise.all([
      c.Items.balanceOf(account,id,at), c.Workshop.claimed(account,id,at), c.Workshop.wear(account,id,at),
      id < 7004 ? c.Workshop.usesLeft(account,id,at) : 0n, c.OfficialStore.quote(a.Items,id,at), c.TalentLogic.durability(id,at),
      [7002,7003,7006].includes(id)?c.FarmBalance.actionWear(id,at):null,
    ])
    return {id, held, claimed, wear, uses, max, points, price:terms.sale, version:terms.version}
  }))
  check(header && (await provider.getBlock(blockTag))?.hash === header.hash, 'The chain changed. Refresh the board.')
  return {day, speed, journey, npcs, offers, tasks, tools, active, playing, balance, allowance, mint, trade, jobs,
    available: room.globalAvailable < room.walletAvailable ? room.globalAvailable : room.walletAvailable}
}

export function operation(action, entry, seller, addresses) {
  check(Object.hasOwn(methods, action), 'Unsupported player action.')
  const [target, method] = methods[action]
  if (target === 'NpcBoard') {
    const args=[entry.npcId,entry.day]
    if(action==='accept'){
      check(entry.units>0n&&entry.reward>=0n,'Refresh this task to check the offer.')
      args.push(entry.units,entry.reward)
    }
    return {target,method,args}
  }
  const {id, price, version} = entry
  check(ids.includes(id) && seller > 0n, 'Choose a tool provider.')
  if (action === 'claim') return {target, method, args:[seller, id]}
  check(price > 0n && version >= 0n, 'Invalid tool quote.')
  const args = action === 'approve' ? [addresses.Workshop, price] : [seller, id, price, version]
  return {target, method, args}
}

async function openPlayer(wallet, data, manifest) {
  validateManifest(manifest, data.abi)
  manifest = Object.freeze({...manifest, addresses:Object.freeze({...manifest.addresses}), codeHashes:Object.freeze({...manifest.codeHashes})})
  const account = await connectAccount(wallet, manifest.chainId), a = manifest.addresses, chainId = manifest.chainId
  const provider = new BrowserProvider(wallet, undefined, {cacheTimeout:-1, pollingInterval:1000})
  let closed = false
  const close = () => { closed = true; provider.destroy() }
  async function assertSession() {
    const [id, accounts] = await Promise.all(['eth_chainId','eth_accounts'].map(method => wallet.request({method})))
    check(!closed && Number(id) === chainId && accounts[0] && getAddress(accounts[0]) === account,
      'The account or network changed. Reconnect your wallet.')
  }
  try {
    await network(provider, manifest.profile)
    await verifyLive(provider, manifest.profile, manifest, data.abi)
    const creation = manifest.receipts.find(r => r.action === 'Genesis')
    const receipt = await provider.getTransactionReceipt(creation.hash)
    check(receipt?.status === 1 && receipt.contractAddress === a.Genesis, 'The Genesis deployment receipt does not match.')
    const c = Object.fromEntries(Object.keys(data.abi).map(n => [n,new Contract(a[n], data.abi[n], provider)]))
    // Resolve child contracts from verified parents. Onboarding reads these
    // at the same block as the primary ERC-721 selections.
    const [roster,paid]=await Promise.all([c.Homestead.farmRoster(),c.Genesis.paidDraw()])
    physicalRoles({...a,FarmRoster:roster,PaidDraw:paid})
    c.FarmRoster=new Contract(roster,rosterAbi,provider)
    c.PaidDraw=new Contract(paid,drawAbi,provider)
    check(await c.FarmRoster.home()===a.Homestead&&await c.PaidDraw.game()===a.Genesis,
      'Farm or draw contract belongs to another round.')
    const drawCode=await provider.getCode(paid)
    check(drawCode!=='0x','Missing PaidDraw contract.')
    const targets={...manifest,addresses:{...a,PaidDraw:paid},codeHashes:{...manifest.codeHashes,PaidDraw:keccak256(drawCode)}}
    const reload = async () => {
      await assertSession()
      const state = await readBoard(c, a, account, provider, (...args) => readOnboarding(...args, chainId))
      await assertSession()
      return state
    }
    async function prepare({action, entry, seller}) {
      await assertSession()
      if(action==='onboard'&&entry.garden)
        check(entry.farmKey!=null&&entry.farmKey===await c.Homestead.farmKey(account),
          'The active farm changed. Refresh before continuing.')
      let {target,method,args} = action === 'onboard' ? (entry.garden ? await prepareGarden(entry,c,a,account) : await prepareStart(entry,c,a,account)) : operation(action, entry, seller, a)
      if(action==='onboard'&&entry.garden&&['Homestead','Workshop'].includes(target)){
        args=[entry.farmKey,c[target].interface.encodeFunctionData(method,args)]
        method='atFarm'
      }
      if (action === 'approve' || action === 'buy') {
        const [, , current] = await c.OfficialStore.quote(a.Items, entry.id)
        check(current.sale === entry.price && current.version === entry.version,
          'The price changed. Refresh for a new quote.')
        await c.NpcBoard.requireService(seller, 11 + ids.indexOf(entry.id), 0)
        await Promise.all([2,4].map(i => c.RoundPolicy.checkOpen(i)))
        if (action === 'approve') check(await c.Seed.allowance(account,a.Workshop) < entry.price,
          'Your allowance is already sufficient. Refresh to buy.')
      }
      const call = c[target][method]
      const relay = target === 'RoundRandomness' && method === 'deliver'
      const options = relay ? {from:account, gasLimit:2500000n} : {from:account}
      const result = await call.staticCall(...args, options)
      if (relay) check(result === true, 'The relay cannot finish this request yet.')
      const gas = relay ? options.gasLimit : await call.estimateGas(...args, options)
      const tx = await call.populateTransaction(...args)
      check(tx.to === targets.addresses[target], 'Unexpected transaction destination.')
      let spender
      if (method === 'approve') {
        spender = approvalSpender({action,entry}, manifest, tx, !!(c.Seed.MAX_SUPPLY||c.Seed.FIXED_SUPPLY))
        check(result === true && await c[target].balanceOf(account) >= args[1],
          'Token approval failed or your balance changed. Refresh before approving.')
      }
      return {target, method, spender, from:account, to:tx.to, data:tx.data, gas, chainId:'0x'+chainId.toString(16)}
    }
    async function send(op, approved, submitted) {
      const {gas, target, method, spender, ...tx} = await prepare(op)
      check(target === approved.target && method === approved.method && spender === approved.spender &&
        Object.keys(tx).every(key => tx[key] === approved[key]), 'Transaction changed. Review it again.')
      if(target==='PaidDraw')check(await c.Genesis.paidDraw()===paid,'The PaidDraw contract changed.')
      const related=spender?[spender]:method==='activate'?['USDC']:
        target==='PaidDraw'?['Genesis','Seed','GenesisCharacters','Homestead']:method==='equip'?['PaidDraw']:[]
      await checkTargets(provider, targets, tx, target, related)
      await assertSession()
      if (op.action === 'onboard' && op.entry.action === 'relay') tx.gas = '0x'+gas.toString(16)
      const hash = await wallet.request({method:'eth_sendTransaction', params:[tx]})
      submitted(hash)
      await confirmWalletTx(provider, tx, hash)
    }
    const state = await reload()
    return {account, manifest, wallet, state, reload, prepare, send, close}
  } catch (err) { close(); throw err }
}

// A static sample only. No wallet action exists until a verified round has loaded.
const preview = {
  day:0n, tasks:[], npcs:['Tavern Maid','Workshop Master','Produce Vendor'].map((name,i) =>
    ({id:BigInt(i+1), name, categories:i===1?0xff00:0, actions:7, enabled:true})),
  offers:[[6000,3,3000],[0,3,600],[4000,5,2000]].map(([item,n,cents],i) => ({
    npcId:BigInt(i+1), item, water:!item, units:BigInt(n), reward:BigInt(cents)*10n**16n,
    progress:0n, expiresDay:7n, day:0n,
  })),
  tools:ids.map(id => ({id})),
}

function mount(data) {
  const $ = id => document.getElementById(id), modal = $('modal'), wallets = new Map()
  const events = ['chainChanged','accountsChanged','disconnect']
  const item = id => data.rows.find(r => Number(r.id) === id && ['Farm','Items'].includes(r.collection))
  const title = id => item(id)?.name || 'Item #'+id
  const image = id => {
    const row = item(id)
    return '<span class="tile">'+(row?.image ? '<img src="'+esc(row.image)+'" alt="">' : icon('box',30))+'</span>'
  }
  const description = t => t.water ? t.units===1n?'Water crops for one day':'Water crops on '+t.units+' game days' : 'Deliver '+t.units+' × '+title(t.item)
  const notify = msg => { $('notice').textContent = msg; $('notice').hidden = !msg }
  const fail = e => e?.code === 4001 ? 'Wallet request declined.' : (e?.shortMessage || e?.message || 'Please refresh and try again.')
  let live, busy = false, timer, ticket = 0
  const selected = new Map()
  let startOps = []
  const selection = {plot:0, crop:0}

  function draw() {
    const s = live?.state || preview, m = live?.manifest
    $('connect').disabled = false
    $('connect').textContent = live ? short(live.account) : 'Connect wallet'
    $('account').textContent = live ? money(s.balance)+' SEED' : 'Player portal'
    $('round').textContent = live ? networkName(m)+' · '+m.tag : 'Ver. 004 RC6'
    $('intro').textContent = live ? 'Game day '+(s.day+1n)+'  ·  '+s.speed+'× speed  ·  '+money(s.balance)+' SEED'
      : 'Grow crops, help your neighbors and earn SEED.'
    $('day').textContent = !live ? 'Sample board · Connect to a verified round for live jobs and inventory.'
      : !s.active ? 'Activate this wallet below to claim tools and start playing.'
      : !s.playing ? 'Equip a character, house and farm to take or deliver jobs.'
      : s.jobs ? 'New jobs are paused. You can still deliver accepted jobs.'
      : 'Up to '+money(s.available)+' SEED available for new jobs.'
    $('refresh').hidden = !live
    function button(action, i, label, reason = '', style = '') {
      const enabled = live && !reason
      return '<button class="'+style+'" data-act="'+action+'" data-index="'+i+'"'+(enabled?'':' disabled')+'>'
        +esc(live && reason ? reason : label)+'</button>'
    }
    function job(t, i, active) {
      const npc = s.npcs.find(n => n.id === t.npcId)
      const remaining = t.expiresDay-s.day, ready = t.progress >= t.units
      const reason = !live ? '' : active
        ? (!s.playing ? 'Unavailable' : ready ? '' : 'In progress')
        : t.taken ? 'Accepted' : !s.playing ? 'Unavailable' : s.jobs ? 'Paused' : s.tasks.length>=5 ? 'Log full'
          : t.reward>s.available ? 'Budget full' : ''
      const progress = active ? '<progress max="'+t.units+'" value="'+(ready?t.units:t.progress)+'"></progress>' : ''
      const note = t.water ? (active ? t.progress+' / '+t.units+' days'+(t.progress && t.lastWaterDay===s.day?' · Watered today':'')
        : 'One watering task advances per game day') : live && active ? t.progress+' / '+t.units+' eligible units in your bag' : 'Produce these items after accepting the job.'
      return '<article><div><div class="label">NPC '+t.npcId+' · '+(active?remaining+' game day'+(remaining===1n?'':'s')+' left':'Daily offer')+'</div>'
        +'<h3>'+esc(npc?.name || 'Former resident')+'</h3></div>'
        +'<div class="job">'+image(t.water?7002:t.item)+'<div><strong>'+esc(description(t))+'</strong>'+progress+'<small>'+esc(note)+'</small></div></div>'
        +'<div class="price"><b>'+money(t.reward)+' SEED</b>'
        +button(active?'deliver':'accept',i,active?'Deliver':'Accept',reason)+'</div></article>'
    }
    function tool(t, i) {
      const sellers = vendors(s.npcs, t.id)
      const chosen = sellers.find(n => selected.get(t.id)===n.id) || sellers[0]
      if (chosen) selected.set(t.id,chosen.id)
      const select = sellers.length>1 ? '<label>Provider<select data-tool="'+t.id+'">'+sellers.map(n =>
        '<option value="'+n.id+'"'+(chosen.id===n.id?' selected':'')+'>'+esc(n.name)+' · #'+n.id+'</option>').join('')+'</select></label>'
        : '<small>'+esc(chosen?.name || 'No provider available')+'</small>'
      const locked = !live ? '' : !chosen ? 'Unavailable' : !s.active ? 'Inactive' : s.mint ? 'Issuance paused' : ''
      const pay = live && s.allowance < t.price ? 'approve' : 'buy'
      const max = Number(t.max ?? (t.id === 7005 ? 1 : 100))
      const wear = Number(t.wear ?? 0) / (t.id < 7004 ? 10000 : 1)
      const remaining = (wear>=max?1:Number((max-wear).toFixed(4)))+' / '+max+' durability'+(t.id < 7004 ? ' · '+t.uses+' charges' : '')
      const detail = live ? t.held+' owned · '+(t.held?remaining:max+' durability')+(t.points?' · Base wear '+t.points+' per use':'')
        : t.id===7006 ? '100 durability · 1 per harvest or crop cleanup'
        : t.id===7005 ? 'Single use · Unlock one pen' : t.id===7004 ? '100 durability · Expand farmland' : '100 standard uses per tool'
      return '<article><div class="job">'+image(t.id)+'<div><h3>'+esc(title(t.id))+'</h3><small>'+esc(detail)+'</small>'
        +(live?'<small>New tool · '+money(t.price)+' SEED</small>':'')+'</div></div>'
        +select+'<div class="actions">'+button('claim',i,'Claim free',t.claimed?'Claimed':locked)
        +button(pay,i,live?(pay==='buy'?'Buy · ':'Approve · ')+money(t.price)+' SEED':'Buy with SEED',
          locked || (s.trade?'Shop paused':s.balance<t.price?'Low SEED':''),'gold')+'</div></article>'
    }
    const section = (name, n, text, html, cls='') => '<section><div class="line"><h2>'+name+'</h2>'
      +(n?'<span class="count">'+n+'</span>':'')+'<small>'+text+'</small></div>'
      +(html?'<div class="cards '+cls+'">'+html+'</div>':'<p class="empty">'+(name==='In progress'
        ? 'No active jobs. Accept an offer to start tracking it here.' : 'No townsfolk have offers right now.')+'</p>')+'</section>'
    const journey = onboardingView(s, data.rows)
    startOps = journey.ops
    const draws = s.journey?.draws
    const house = draws?.[1].equipped, farm = draws?.[2].equipped
    const cover = house !== undefined && farm !== undefined && house < 3n && farm < 3n
      ? data.homesteads?.[Number(house)*3+Number(farm)] : null
    const scene = $('scene')
    if (scene.getAttribute('src') !== (cover || data.scene)) {
      scene.src = cover || data.scene
      scene.hidden = false
    }
    const welcome = $('welcome')
    welcome.hidden = !!live
    $('townTitle').textContent = live && s.playing ? 'Your homestead' : 'River Market'
    if (live) journey.html += gardenView(s, m.genesis, data.rows, startOps, selection)
    $('board').innerHTML = journey.html + section('Today’s offers',String(s.offers.length),'One job per resident each game day.',s.offers.map((t,i)=>job(t,i,false)).join(''))
      +section('In progress',s.tasks.length+' / 5','Deliver within seven game days. Items are consumed on delivery.',s.tasks.map((t,i)=>job(t,i,true)).join(''))
      +section('Workshop','','One free claim per tool. Buy extras with SEED.',s.tools.map(tool).join(''),'tools')
    $('board').inert = busy
  }

  function disconnect() {
    ++ticket
    clearTimeout(timer)
    for (const event of events) live?.wallet.removeListener?.(event, disconnect)
    live?.close()
    live = null
    selection.plot = selection.crop = 0
    busy = false
    selected.clear()
    modal.close()
    notify('Disconnected. Reconnect to verify the round and account.')
    draw()
  }
  function schedule() {
    clearTimeout(timer)
    if (live) timer = setTimeout(async () => {
      if (!busy && !modal.open && !document.hidden) await reload()
      schedule()
    }, 15000)
  }
  async function reload() {
    const session = live
    if (!session || busy) return
    try {
      const state = await session.reload()
      if (live===session && !busy && !modal.open) { session.state=state; draw() }
    } catch (e) { if (live===session) notify('Refresh failed. '+fail(e)) }
  }
  function show(heading, html, confirm, action) {
    modal.innerHTML = '<h2 id="modalTitle">'+esc(heading)+'</h2>'+html+'<p class="err" role="status"></p>'
      +'<div class="actions"><button class="quiet" id="cancel">Close</button>'
      +(action ? '<button id="confirm">'+esc(confirm)+'</button>' : '')+'</div>'
    const confirmBtn = $('confirm'), status=modal.querySelector('.err')
    $('cancel').onclick=()=>modal.close()
    if (action) confirmBtn.onclick=async()=>{
      if (busy) return
      busy=true
      confirmBtn.disabled=true
      $('cancel').disabled=true
      try { await action(status) }
      catch (e) { status.textContent=fail(e) }
      finally {
        busy=false
        if (modal.open) { confirmBtn.disabled=false; $('cancel').disabled=false }
        $('board').inert = false
      }
    }
    if (!modal.open) modal.showModal()
  }
  modal.oncancel = e => { if (busy) e.preventDefault() }
  function connect() {
    if (live) return show('Connected wallet','<p>'+networkName(live.manifest)+' · '+esc(live.manifest.tag)+'</p><p><code>'+live.account+'</code></p>','Disconnect',disconnect)
    if (!wallets.size && window.ethereum)
      for (const w of window.ethereum.providers || [window.ethereum]) wallets.set(w,'Browser wallet '+(wallets.size+1))
    const choices = [...wallets]
    if (!choices.length) return show('Connect wallet','<p>Open this page in a browser with a wallet extension. Select Base Sepolia to join the published round.</p>')
    show('Connect wallet','<p>Select the published round or choose a trusted manifest. Check the Genesis address before connecting.</p>'
      +'<label>Wallet<select id="wallet">'+choices.map(([,n],i)=>'<option value="'+i+'">'+esc(n)+'</option>').join('')+'</select></label>'
      +'<label>Round manifest<input id="file" type="file" accept=".json"></label><p id="details"></p>',
      'Connect and verify',async status=>{
        const wallet=choices[Number($('wallet').value)][0]
        const m=await readFile()
        status.textContent='Verifying the account and round…'
        const session=await openPlayer(wallet,data,m)
        if (!modal.open) { session.close(); return }
        live=session
        publishRound(session.manifest)
        for (const event of events) wallet.on?.(event,disconnect)
        modal.close()
        notify('')
        draw()
        schedule()
      })
    async function readFile() {
      const m=await getManifest()
      validateManifest(m,data.abi)
      return m
    }
    const details=$('details')
    const getManifest=chooseRound($('file'), details, 'en', text => checkFile(text, '__WALLET_ROUND__'))
    $('file').onchange=async()=>{
      try {
        const m=await readFile()
        details.textContent=networkName(m)+' · '+m.tag+' · Genesis '+m.addresses.Genesis
      } catch (e) { details.textContent=fail(e) }
    }
  }

  async function review(action, index) {
    const starting = action === 'onboard'
    if (!live || busy || (!starting && !Object.hasOwn(methods,action))) return
    const session=live, key=++ticket, {state:s}=session
    let entry=starting ? startOps[index] : (action==='accept'?s.offers:action==='deliver'?s.tasks:s.tools)[index]
    if (!entry) return
    if(starting&&entry.action==='renameCharacter'){
      const name=$('renameCharacter').value
      entry={...entry,name,heading:'Rename #'+entry.id+' to '+name}
    }
    const seller=selected.get(entry.id), op={action,entry,seller}
    const provider=s.npcs.find(n=>n.id===(entry.npcId ?? seller))
    const label=provider?.name || 'NPC '+entry.npcId
    const jobText=starting ? '' : entry.id ? title(entry.id) : description(entry)
    const copy={
      claim:'Mint one free tool. This uses your one-time claim.',
      approve:'Allow the Workshop to spend exactly '+(entry.price?money(entry.price):'')+' SEED. Return here and select Buy to purchase the tool.',
      buy:'Mint one new tool for '+(entry.price?money(entry.price):'')+' SEED. The Workshop sends the payment to the buyback pool.',
      accept:'Reserve this reward for seven game days. Complete the job before it expires.',
      deliver:entry.water?'Collect the reward for your watering streak.':'Delivery permanently burns the requested items in exchange for SEED.',
    }
    const summary=starting ? '<p>'+esc(entry.summary)+'</p>'
      + (entry.action==='seedApproval' ? '<p>Spender · Homestead<br><code>'+esc(session.manifest.addresses.Homestead)+'</code></p>' : entry.action==='authorize' ? '<p>Spender · Genesis<br><code>'+esc(session.manifest.addresses.Genesis)+'</code></p>' : '')
      + (entry.action==='activate' ? '<p>Payment · '+esc(entry.token)+'<br><code>'+esc(session.manifest.addresses[entry.token])+'</code></p>' : '')
      : '<p><strong>'+esc(label)+' · '+esc(jobText)+'</strong></p><p>'+copy[action]+'</p>'
      +(entry.reward?'<p>Reward · '+money(entry.reward)+' SEED</p>':'')
      +(action==='approve'||action==='buy'?'<p>Quote version '+entry.version+' · Workshop<br><code>'+session.manifest.addresses.Workshop+'</code></p>':'')
    busy=true
    $('board').inert=true
    notify('Simulating the transaction…')
    try {
      const approved=await session.prepare(op)
      if (ticket!==key || session!==live) return
      notify('')
      const heading=starting ? entry.heading : {accept:'Accept job', deliver:'Deliver job', claim:'Claim tool', approve:'Approve SEED', buy:'Buy tool'}[action]
      show(heading,summary+'<p>'+networkName(session.manifest)+' · '+approved.gas+(starting && entry.action==='relay'?' gas limit':' estimated gas')+'</p>'
        +'<p>'+esc(approved.target+'.'+approved.method)+' · '+esc(approved.data.slice(0,10))+' · 0 ETH plus gas</p>'
        +(approved.spender?'<p>The spending limit stays active until spent or revoked. Check the amount and spender in your wallet.</p>':'')
        +'<p>From<br><code>'+session.account+'</code></p><p>To<br><code>'+approved.to+'</code></p>',
        'Review in wallet',async status=>{
          status.textContent='Rechecking and waiting for your wallet…'
          let pending
          try {
            await session.send(op,approved,hash=>{
              pending=hash
              status.textContent='Submitted. Waiting for confirmation…'
            })
          } catch (e) {
            if (!pending) throw e
            if (live===session) {
              modal.close()
              notify('Check the transaction in your wallet before retrying. '+pending)
            }
            return
          }
          if (live!==session) return
          modal.close()
          notify(action==='approve'?'Approval confirmed. Select Buy to complete the purchase.':'Transaction confirmed. Refreshing the board…')
          try {
            const state=await session.reload()
            if (live!==session) return
            session.state=state
            draw()
            if(action!=='approve') notify('Transaction confirmed.')
          } catch (e) { if (live===session) notify('Transaction confirmed. Refresh to see your updated balance.') }
        })
    } catch (e) { if (key===ticket) notify('Unable to simulate. '+fail(e)+' Refresh and check the current offer.') }
    finally { if (key===ticket) { busy=false; $('board').inert=false } }
  }

  window.addEventListener('eip6963:announceProvider',({detail})=>{
    if (typeof detail?.provider?.request==='function' && detail.info?.name) wallets.set(detail.provider,detail.info.name)
  })
  window.dispatchEvent(new Event('eip6963:requestProvider'))
  $('connect').onclick=()=>{ if (!busy) connect() }
  $('refresh').onclick=async()=>{ if (!busy) { notify(''); await reload() } }
  $('board').onclick=e=>{
    const tile=e.target.closest('button[data-plot]')
    if (tile && !busy && live && !modal.open) {
      const next=Number(tile.dataset.plot)
      if (Number.isInteger(next) && next>=0 && next<9) {
        selection.plot=next
        draw()
        document.querySelector('[data-plot="'+next+'"]')?.focus({preventScroll:true})
      }
      return
    }
    const b=e.target.closest('button[data-act]')
    if (b && !b.disabled) review(b.dataset.act,Number(b.dataset.index))
  }
  $('board').onchange=e=>{
    if (e.target.id === 'cropChoice' && !busy) {
      selection.crop=Number(e.target.value)
      draw()
      $('cropChoice')?.focus({preventScroll:true})
    }
    if (e.target.matches('select[data-tool]')) selected.set(Number(e.target.dataset.tool),BigInt(e.target.value))
  }
  document.addEventListener('error',e=>{
    if (e.target.tagName!=='IMG') return
    if (e.target===$('scene')) e.target.hidden=true
    else e.target.parentElement.innerHTML=icon(e.target.parentElement.id==='leaf'?'sprout':'box',30)
  },true)
  $('leaf').innerHTML='<img src="'+esc(data.logo)+'" alt="">'
  $('begin').onclick=()=>{ if (!busy) connect() }
  $('scene').src=data.scene
  $('scene').hidden=false
  watchStudio(data.rows, () => { if (!busy && !modal.open) draw() })
  draw()
}

if (typeof document !== 'undefined') {
  readCatalog('__WALLET_CATALOG__')
    .then(mount).catch(()=>{document.getElementById('day').textContent='Could not load the player catalog. Refresh the page.'})
}

