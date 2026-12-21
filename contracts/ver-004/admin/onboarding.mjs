// Player-only entry to a verified Ver. 004 RC4 round. All reads use the same block as the town board.
const pools = ['Character', 'House', 'Farm']
const collections = ['GenesisCharacters', 'Houses', 'Farms']
const maxTestPrice=1000000000n
export const enabledPrice=n=>typeof n==='bigint'&&n>0n&&n<=maxTestPrice
export function tokenAmount(n,places=6){
  const unit=10n**BigInt(places), fraction=String(n%unit).padStart(places,'0').replace(/0+$/,'')
  return (n/unit).toLocaleString('en-US')+(fraction?'.'+fraction:'')
}
const states = ['Sold out', 'Available', 'Requested', 'Reserved', 'Minted']
const html = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
function requireState(ok, msg = 'The round changed. Refresh to check your wallet.') {
  if (!ok) throw new Error(msg)
}

async function payment(c, a, account, at) {
  const [quote, balance, allowance] = await Promise.all([
    c.Genesis.quotes(a.USDC, at), c.USDC.balanceOf(account, at), c.USDC.allowance(account, a.Genesis, at),
  ])
  return { token:'USDC', balance, allowance, price:quote.price, version:quote.version }
}

const managed=c=>!!c.FarmRoster||!!c.Homestead?.interface?.hasFunction?.('farmRoster')
async function ownership(c, account, pool, minted, at, entry) {
  const collection = c[collections[pool]]
  if (pool !== 0) {
    // An owner may hold non-consecutive copies of any design. Never infer
    // an NFT number from the number of assets remaining in the wallet.
    const count=typeof c.Homestead.nextPropertyId==='function'
      ? Number(await c.Homestead.nextPropertyId(pool,at)) : 3
    requireState(Number.isSafeInteger(count)&&count>=3&&count<=2**32)
    if(managed(c))entry.managed=true
    const held=[]
    entry.quantities=[]
    if(typeof collection.tokensOf==='function'){
      const [tokens,balance]=await Promise.all([collection.tokensOf(account,at),collection.balanceOf(account,at)])
      requireState(BigInt(tokens.length)===balance&&new Set(tokens).size===tokens.length)
      entry.quantities=Array(count).fill(0n)
      entry.tokens=Array.from(tokens)
      for(const token of tokens){
        const design=Number(token&0xffffffffn)
        requireState(token>=0n&&token<=BigInt(Number.MAX_SAFE_INTEGER)&&design<count)
        ++entry.quantities[design]
      }
      entry.quantities.forEach((amount,id)=>{if(amount)held.push(BigInt(id))})
      return held
    }
    for(let first=0;first<count;first+=64){
      const ids=Array.from({length:Math.min(64,count-first)},(_,i)=>BigInt(first+i))
      const stock=await collection.balanceOfBatch(ids.map(()=>account),ids,at)
      requireState(stock.length===ids.length)
      entry.quantities.push(...stock)
      held.push(...ids.filter((_,i)=>stock[i]>0n))
    }
    return held
  }
  const count = await collection.balanceOf(account, at)
  if (!count) return []
  if (count === 1n && minted !== undefined && await collection.ownerOf(minted, at) === account) return [minted]
  // Founders have sparse IDs. Later generations are consecutive; page
  // through them only when the wallet has additional characters to find.
  const held=[]
  async function page(ids) {
    const owners=await Promise.all(ids.map(async id=>{
      try {return await collection.ownerOf(id,at)}
      catch(e) {
        if(id>=13n)throw e
        if(e?.revert?.name==='ERC721NonexistentToken'||e?.data?.startsWith?.('0x7e273289'))return null
        if((!e?.data||e.data==='0x')&&c.AttributeRegistry?.minted&&
          await c.AttributeRegistry.minted(0,1,id,at)===false)return null
        throw e
      }
    }))
    held.push(...ids.filter((_,i)=>owners[i]===account))
  }
  await page(Array.from({length:13},(_,i)=>BigInt(i)))
  if(BigInt(held.length)<count&&collection.nextCharacter){
    const end=await collection.nextCharacter(at)
    for(let first=13n;first<end&&BigInt(held.length)<count;first+=32n){
      const size=Number(end-first>32n?32n:end-first)
      await page(Array.from({length:size},(_,i)=>first+BigInt(i)))
    }
  }
  requireState(BigInt(held.length)===count,'Character inventory changed. Refresh to retry.')
  return held
}

async function loadPool(c, a, account, pool, at) {
  const [status, request] = await Promise.all([
    c.Genesis.status(account,pool,at), c.Genesis.requestOf(account,pool,at)
  ])
  const state = Number(status), entry = {pool, state, request}
  requireState(states[state] && ((state < 2) === (request === 0n)))
  if (request) {
    const draw = await c.Genesis.draws(request, at)
    if(c.Genesis.interface?.hasFunction('bundled(uint256)')) {
      entry.bundled=await c.Genesis.bundled(request,at)
      entry.genesis=a.Genesis
    }
    requireState(draw.player === account && Number(draw.category) === pool && draw.state === status)
    if (state >= 3) entry.tokenId = draw.tokenId
    if (state === 2) {
      const key = await c.RoundRandomness.vrfId(a.Genesis, request, at)
      const [req, stale] = await Promise.all([c.RoundRandomness.requests(key,at),c.RoundRandomness.stale(key,at)])
      requireState(key > 0n && req.consumer === a.Genesis && req.localId === request)
      Object.assign(entry, {key, stale, received:draw.received, relayReady:req.state === 2n})
    }
  }
  entry.held = await ownership(c,account,pool,state === 4 ? entry.tokenId : undefined,at,entry)
  if(entry.tokens&&state===4){
    entry.mintedToken=entry.tokenId
    entry.tokenId&=0xffffffffn
    entry.transferred=!entry.tokens.includes(entry.mintedToken)
  }
  return entry
}

// Only the live Genesis owner can request another mint. Supply includes
// reservations, so it must come from the same block as each draw.
async function starterSupply(c,pool,at,account){
  if(!c.PaidDraw?.starterLeft)return c.AttributeRegistry.genesisAvailability(pool,at)
  if(account&&!(await c.PaidDraw.canStart(account,pool,at)))return {available:0n}
  return {available:await c.PaidDraw.starterLeft(pool,at)}
}
export async function ownerSupply(c,account,at) {
  if (!c.Genesis.interface?.hasFunction('requestAdminDraw(uint8)') ||
      await c.Genesis.owner(at) !== account) return
  const [actors,houses,farms] = await Promise.all([
    c.Genesis.seatsLeft(at), starterSupply(c,1,at,account),starterSupply(c,2,at,account),
  ])
  return [actors,houses.available,farms.available]
}

// Activation locks the per-character offer. Each token can earn it once
// across all wallets. When reserves are low, one payment is claimed per call.
const unit = 10n ** 18n
const validGrant = grant => typeof grant === 'bigint' && grant > 0n && grant <= 1000n * unit && grant % unit === 0n
async function starter(c, at) {
  const [grant, available] = await Promise.all([c.FarmBalance.starterGrant(at), c.Seed.availableReserve(at)])
  requireState(validGrant(grant) && typeof available === 'bigint', 'Invalid SEED reserve or starter grant.')
  return {grant, available}
}

export const validName=name=>typeof name==='string'&&/^[A-Za-z0-9]{1,10}$/.test(name)
async function starterStatus(c, account, at, held) {
  const d=c.PaidDraw
  if(!d?.grantAmount)return {}
  const [grant,pendingGrant,available,renameFee]=await Promise.all([
    d.grantAmount(account,at),d.pendingGrant(account,at),c.Seed.availableReserve(at),d.renameFee?.(at),
  ])
  requireState((grant===0n||validGrant(grant))&&
    (pendingGrant===0n||(pendingGrant>0n&&grant>0n&&pendingGrant%grant===0n))&&typeof available==='bigint',
    'Invalid starter grant status.')
  const usedCharacters=[],characterNames={},characterProfiles={}
  for(let start=0;start<held.length;start+=12){
    const page=held.slice(start,start+12)
    const rows=await Promise.all(page.map(id=>Promise.all([
      d.characterGranted(id,at),d.characterName(id,at),
      ...(id<13n?[]:[c.GenesisCharacters.identity(id,at),c.GenesisCharacters.designOf(id,at)]),
    ])))
    for(const [i,id] of page.entries()){
      const [used,name,identity,design]=rows[i]
      requireState(typeof name==='string'&&(!name||validName(name)),'Invalid character name.')
      if(used)usedCharacters.push(id)
      characterNames[id]=name
      if(id<13n)continue
      requireState(identity[0]===design[0]&&identity[0]>=2n&&identity[1]>=0n&&identity[1]<13n&&
        Number.isSafeInteger(Number(design[1])),'Invalid character design.')
      characterProfiles[id]={generation:Number(identity[0]),race:Number(identity[1]),design:Number(design[1])}
    }
  }
  return {grant,pendingGrant,available,renameFee,usedCharacters,characterNames,characterProfiles}
}
export async function readOnboarding(c, a, account, at, active, chainId=84532) {
  if (!active) {
    const [paused, seats, houses, farms, offer, {grant, available}] = await Promise.all([
      c.RoundPolicy.paused(1,at), c.Genesis.seatsLeft(at),
      starterSupply(c,1,at), starterSupply(c,2,at),
      payment(c,a,account,at),starter(c,at),
    ])
    return {paused, supply:[seats,houses.available,farms.available], grant, available, chainId, payment:{...offer,grant}}
  }
  const [equipment, draws, adminSupply] = await Promise.all([
    c.Homestead.equipped(account,at), Promise.all(pools.map((_,i) => loadPool(c,a,account,i,at))),
    ownerSupply(c,account,at),
  ])
  for (const entry of draws) {
    if(c.PaidDraw&&entry.pool&&entry.state===1&&draws[0].request===0n){
      entry.needsFounder=true
      entry.waitForFounder=draws[0].held.length>0||entry.held.length>0
    }
    const name = pools[entry.pool]
    if (equipment['has'+name]) {
      entry.equipped = equipment[name.toLowerCase()]
      if(entry.tokens){
        const farm=await c.Homestead.farmKey(account,at)
        entry.equippedToken=entry.pool===2?farm:await c.FarmRoster.houseOf(account,farm,at)
        requireState(entry.tokens.includes(entry.equippedToken)&&entry.equipped===(entry.equippedToken&0xffffffffn))
      }
    }
  }
  return {draws,adminSupply,...await starterStatus(c,account,at,draws[0].held)}
}

export function startOperation(entry, a) {
  const {action, token, price, version, pool, id, key} = entry
  if (['authorize','activate'].includes(action)) {
    requireState(token === 'USDC' && enabledPrice(price) && typeof version === 'bigint' && version > 0n &&
      validGrant(entry.grant) && a.USDC && a.Genesis)
    if (action === 'authorize') return {target:'USDC',method:'approve',args:[a.Genesis,price]}
    return {target:'Genesis',method:'activateAtGrant',args:[a.USDC,price,version,entry.grant]}
  }
  if(action==='renameCharacter'){
    requireState(typeof id==='bigint'&&id>=0n&&id<2n**256n&&validName(entry.name),'Enter 1–10 letters A–Z, a–z or digits.')
    return {target:'PaidDraw',method:'renameCharacter',args:[id,entry.name]}
  }
  if(action==='claimGrant'){
    requireState(validGrant(entry.amount))
    return {target:'PaidDraw',method:'claimGrant',args:[]}
  }
  if(action==='bundle'){
    requireState(Number.isInteger(entry.mask)&&entry.mask>0&&entry.mask<=7)
    return {target:'Genesis',method:'drawGenesisBundle',args:[entry.mask]}
  }
  requireState(Number.isInteger(pool) && pool >= 0 && pool <= 2)
  if (action === 'draw') return {target:'Genesis',method:'requestDraw',args:[pool]}
  if (action === 'repeat' && typeof entry.request === 'bigint' && entry.request > 0n)
    return {target:'Genesis',method:'requestAdminDraw',args:[pool]}
  if (action === 'claimDraw') return {target:'Genesis',method:'claim',args:[pool]}
  if (action === 'relay' && key > 0n) return {target:'RoundRandomness',method:'deliver',args:[key]}
  if(action==='equip'&&entry.serialized&&typeof id==='bigint'&&id>=0n&&id<=BigInt(Number.MAX_SAFE_INTEGER)){
    requireState(pool===1||pool===2)
    return {target:'Homestead',method:'equip',args:[pool,id]}
  }
  const registered=entry.registered??3
  if (action === 'equip' && typeof id === 'bigint' && id >= 0n &&
      (pool===0 ? id<2n**256n : Number.isSafeInteger(registered)&&registered<=2**32&&id<registered))
    return {target:'Homestead',method:'equip',args:[pool,id]}
  throw new Error('Unsupported onboarding action.')
}

// Called on simulation and again just before wallet submission.
export async function prepareStart(entry, c, a, account) {
  const op = startOperation(entry, a)
  if(entry.action==='renameCharacter'||(entry.action==='equip'&&entry.pool===0)){
    requireState(await c.GenesisCharacters.ownerOf(entry.id)===account,'This character is no longer in the wallet.')
    if(entry.action==='renameCharacter'){
      const [equipped,name]=await Promise.all([c.Homestead.equipped(account),c.PaidDraw.characterName(entry.id)])
      requireState(equipped.hasCharacter&&equipped.character===entry.id&&!name,'Equip this character and check its remaining rename.')
    }
  }
  if(entry.action==='claimGrant'){
    const current=await starterStatus(c,account,{},[])
    requireState(current.grant===entry.amount&&current.pendingGrant>=entry.amount,'Refresh to check this starter grant.')
    requireState(current.available>=entry.amount,'The reserve cannot cover this starter grant yet.')
  }
  if(entry.action==='draw'&&entry.pool&&c.PaidDraw)
    requireState(await c.Genesis.requestOf(account,0)>0n,'Draw a founder first.')
  if(entry.action==='equip'&&entry.pool!==0){
    const {pool,id}=entry
    if(managed(c)){
      const live=await c.Homestead.equipped(account)
      if(pool===2)requireState(!live.hasFarm,'Manage existing farms in your bag.')
      else requireState(live.hasFarm&&live.farm===entry.farm&&!live.hasHouse,
        'Choose a farm first. Manage existing houses in your bag.')
    }
    const limit=typeof c.Homestead.nextPropertyId==='function'?await c.Homestead.nextPropertyId(pool):3n
    if(typeof c[collections[pool]].tokensOf==='function'){
      requireState((id&0xffffffffn)<limit&&await c[collections[pool]].ownerOf(id)===account)
      if(pool===1)requireState(await c.Homestead.farmKey(account)===entry.farmKey)
    }else requireState(!entry.serialized&&id<limit&&await c[collections[pool]].balanceOf(account,id)>0n)
  }
  if(entry.action==='bundle'){
    requireState(c.Genesis.interface?.hasFunction('drawGenesisBundle(uint8)'))
    const [active,paused,journey]=await Promise.all([
      c.Genesis.active(account),c.RoundPolicy.paused(2),readOnboarding(c,a,account,{},true)
    ])
    requireState(active&&!paused,'Draws are unavailable. Refresh your collections.')
    if(c.PaidDraw&&!(entry.mask&1))requireState(journey.draws[0].request>0n,'Draw a founder first.')
    for(const e of journey.draws){
      if(entry.mask & (1<<e.pool))requireState(e.state===1 && e.request===0n &&
        !e.held.length && e.equipped==null,'Your inventory or the supply changed. Review the available packs again.')
    }
  }
  if (['authorize','activate'].includes(entry.action)) {
    const [live, active, {grant}] = await Promise.all([
      payment(c,a,account,{}), c.Genesis.active(account), starter(c,{}), c.RoundPolicy.checkOpen(1),
    ])
    requireState(!active && grant===entry.grant && live.price === entry.price && live.version === entry.version)
    if (entry.action === 'authorize') requireState(live.balance >= entry.price && live.allowance < entry.price)
    if (entry.action === 'activate') requireState(live.balance >= entry.price && live.allowance >= entry.price)
  }
  if (entry.action === 'repeat') {
    const [supply,last,status,paused] = await Promise.all([
      ownerSupply(c,account,{}), c.Genesis.requestOf(account,entry.pool),
      c.Genesis.status(account,entry.pool), c.RoundPolicy.paused(2),
    ])
    requireState(!paused && status===4n && last===entry.request &&
      supply?.[entry.pool]>0n && supply[entry.pool]===entry.remaining,
      'Eligibility or supply changed. Refresh before drawing again.')
  }
  if (['claimDraw','relay'].includes(entry.action)) {
    const request = await c.Genesis.requestOf(account,entry.pool)
    requireState(entry.request === request && request > 0n)
    if (entry.action === 'relay') requireState(await c.RoundRandomness.vrfId(a.Genesis,request) === entry.key)
  }
  return op
}

export function onboardingView(s, rows) {
  const ops = []
  const button = (entry,label,style='') => '<button class="'+style+'" data-act="onboard" data-index="'+(ops.push(entry)-1)+'">'+html(label)+'</button>'
  const frame = (label,step,copy,body,cls='') => ({
    ops, html:'<section id="journey"><div class="line"><h2>'+label+'</h2><span class="count">'+step+'</span><small>'+copy+'</small></div>'
      +'<div class="cards '+cls+'">'+body+'</div></section>',
  })
  if (!s?.journey) return {html:'',ops}
  const j = s.journey
  if (!s.active) {
    const copy = 'Pay in test USDC. Each step needs a separate wallet confirmation.'
    const award=tokenAmount(j.grant,18)
    const terms='Activation records a starter grant of '+award+' SEED. Equip a character to earn it. Each character earns it once, across all owners. Every new eligible character can earn it for the same wallet. Payment waits if reserves are low.'
    const e = j.payment
    const {price,balance,allowance} = e
    const cost=tokenAmount(price)+' test USDC'
    const action = allowance < price ? 'authorize' : 'activate'
    const locked = j.paused ? 'Activation paused' : !enabledPrice(price) ? 'Payment disabled' : ''
    const heading = locked || (balance < price ? 'Insufficient USDC' : action==='authorize' ? 'Approve '+cost : 'Activate with '+cost)
    const summary = action==='authorize'
      ? 'Allow Genesis to spend exactly '+cost+' for activation. This approval does not activate your wallet.'
      : 'Spend '+cost+' to activate permanently for this round. '+terms+' No draw is reserved by activation.'
    const controls = locked ? '' : balance >= price
      ? button({...e,action,heading,summary:summary+(j.supply.some(n=>!n)?' A pool is empty. You may need to acquire assets from another player.':'')},heading,action==='activate'?'gold':'')
      : j.chainId===84532
        ? '<a href="https://faucet.circle.com/" target="_blank" rel="noopener noreferrer">Get test USDC from Circle ↗</a><small>Choose Base Sepolia, then return here and refresh.</small>'
        : '<small>Fund this local account with test USDC and refresh.</small>'
    const cards = '<article><div class="label">Activation · '+cost+'</div><h3>'+heading+'</h3>'
      +'<small>Balance · '+tokenAmount(balance)+' test USDC</small><div class="actions">'+controls+'</div></article>'
    const supply = j.supply.map((n,i) => pools[i]+' · '+n+' left').join(' / ')
    const page = frame('Activate your wallet','Step 1',copy,cards,'tools')
    page.html += '<p class="callout">'+html(supply)+'<br>'+terms+' Activation lets you join paid draws at the Wishing Pool without a character. It does not reserve a draw. '+(j.available<j.grant?'The reserve is currently short. ':'')+(j.supply.some(n=>!n)?'A pool has sold out. You may need to trade to enter the game. ':'')+'Keep test ETH for gas.</p>'
    return page
  }
  const farm=j.draws.find(e=>e.pool===2)?.equipped
  const cards = j.draws.map(e => {
    const {state,pool,request,equipped,tokenId,held} = e, name = pools[pool]
    const row = id => rows.find(r => r.collection === collections[pool] && String(r.id) === String(id))
    const label = id => ((pool===0&&j.characterNames?.[id])||row(id)?.name||name)+' #'+id
    const featured = equipped ?? held[0] ?? tokenId
    const art = featured === undefined ? undefined : row(featured)?.image
    let controls='', hint=''
    if (state === 1) {
      if (s.mint) hint = 'Draws are paused.'
      else if(e.needsFounder)hint='Draw a founder first.'
      else {
        hint = 'One free Genesis draw. Network gas applies.'
        controls = button({...e,action:'draw',heading:'Draw a '+name.toLowerCase(),summary:'Use the only free '+name.toLowerCase()+' draw for this wallet. The result arrives asynchronously and mints automatically when possible.'},'Draw '+name.toLowerCase(),'gold')
      }
    } else if (state === 2) {
      hint = 'Request #'+request+' · '+(e.received?'Waiting for earlier draws.':e.relayReady?'Randomness received. Finish delivery.':e.stale?'Callback delayed. Keep your request number.':'Waiting for the random result.')
      if (e.relayReady) controls = button({...e,action:'relay',heading:'Deliver result',summary:'Forward the existing random result for request #'+request+'. No new draw is requested.'},'Deliver result')
    } else if (state === 3) {
      hint = 'Your result is reserved. Claim it to finish minting.'
      controls = button({...e,action:'claimDraw',heading:'Claim '+label(tokenId),summary:'Mint your reserved '+name.toLowerCase()+' to this wallet. This does not use another draw.'},'Claim '+label(tokenId),'gold')
    } else if (state === 4) hint = !e.transferred&&held.includes(tokenId) ? 'Minted · '+label(tokenId) : 'Your drawn asset left this wallet.'
    else hint = 'No free draws left in this pool.'
    if (state === 3 && featured !== tokenId) hint += ' Reserved · '+label(tokenId)
    const needsFarm=e.managed&&pool===1&&farm==null
    const occupied=e.managed&&equipped!=null
    if(needsFarm&&held.length)hint+=' Equip a farm before assigning a house.'
    if(occupied&&held.length)hint+=' Manage farms and houses in your bag.'
    if(pool===0&&j.grant){
      const payout=tokenAmount(j.grant,18)+' SEED'
      if(j.pendingGrant>0n){
        hint+=' Pending rewards · '+tokenAmount(j.pendingGrant,18)+' SEED. '
        if(j.available>=j.grant)controls+=button({action:'claimGrant',amount:j.grant,
          heading:'Collect '+payout,summary:'Collect one earned reward. Repeat to collect any remaining payments.'},'Collect '+payout,'gold')
        else hint+='Collect when the reserve recovers.'
      }
      hint+=' First equip earns '+payout+' once per character across all owners.'
      if(equipped!=null)hint+=j.characterNames[equipped]?' Named · Renamed Yes.':' Unnamed · Renamed No.'
      if(equipped!=null&&j.characterNames[equipped]&&j.renameFee!=null)
        hint+=j.renameFee?' Rename at the Plaza noticeboard for '+tokenAmount(j.renameFee,18)+' SEED.':' Paid renaming is closed.'
      if(equipped!=null&&j.characterNames[equipped]===''){
        controls+='<label>First name · free <input id="renameCharacter" autocomplete="off" maxlength="10" pattern="[A-Za-z0-9]{1,10}" placeholder="A–Z, a–z, 0–9"></label>'+
          button({action:'renameCharacter',id:equipped,heading:'Rename character',summary:'The first name is free. Confirming the original name also uses this right. Later changes require SEED at the Plaza noticeboard.'},'Rename')
      }
    }
    for (const id of e.tokens??held) if (!needsFarm&&!occupied&&id!==(e.equippedToken??equipped)) {
      const used=pool===0&&j.usedCharacters?.includes(id)
      const grantHint=pool===0&&j.grant?(used?' This character already earned a grant.':' A low reserve can defer your grant.'):''
      const heading = 'Equip '+(e.tokens?(row(id&0xffffffffn)?.name||name)+' #'+id:label(id))
      controls += button({action:'equip',id,pool,serialized:!!e.tokens,farmKey:j.draws[2].equippedToken,registered:e.quantities?.length,farm,heading,summary:'Set this '+name.toLowerCase()+' as your active choice. Ownership stays in this wallet.'+grantHint},heading+(used?' · grant used':''))
    }
    if (!held.length && equipped===undefined && (state===4 || state===0)) hint += ' Acquire another Genesis asset to equip.'
    return '<article><div class="label">'+name+' · '+(equipped!==undefined?'Equipped':states[state])+'</div>'
      +'<div class="job">'+(art?'<span class="tile"><img src="'+html(art)+'" alt=""></span>':'')
      +'<div><h3>'+html(featured===undefined?name:label(featured))+'</h3><small>'+html(hint)+'</small></div></div>'
      +(controls?'<div class="actions">'+controls+'</div>':'')+'</article>'
  }).join('')
  const count = j.draws.filter(e => e.equipped !== undefined).length
  return frame(s.playing?'Your homestead':'Build your homestead', count+' / 3 equipped',
    s.playing ? 'Ready to play. Visit the Workshop below for your tools.' : j.draws.some(e=>e.managed)
      ? 'Equip a farm, then assign a house. Equip a character to play.'
      : 'Draw and equip one of each. Use Refresh to check pending draws.',cards)
}
