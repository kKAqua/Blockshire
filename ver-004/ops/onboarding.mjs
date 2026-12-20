// Player-only entry to a verified Ver. 004 RC4 round. All reads use the same block as the town board.
const pools = ['Character', 'House', 'Farm']
const collections = ['GenesisCharacters', 'Houses', 'Farms']
const tokens = ['MockUSDC', 'MockUSDT']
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

async function payment(c, a, account, token, at) {
  const [quote, claimed, balance, allowance] = await Promise.all([
    c.Genesis.quotes(a[token], at), c[token].claimed(account, at),
    c[token].balanceOf(account, at), c[token].allowance(account, a.Genesis, at),
  ])
  return { token, claimed, balance, allowance, price:quote.price, version:quote.version }
}

async function ownership(c, account, pool, minted, at, entry) {
  const collection = c[collections[pool]]
  if (pool !== 0) {
    const ids = [0n,1n,2n]
    const stock = await collection.balanceOfBatch(ids.map(() => account), ids, at)
    entry.quantities = [...stock]
    return ids.filter((_,i) => stock[i] > 0n)
  }
  const count = await collection.balanceOf(account, at)
  if (!count) return []
  if (count === 1n && minted !== undefined && await collection.ownerOf(minted, at) === account) return [minted]
  // A wallet may have received a different founder by transfer. Skip only unissued IDs.
  const ids = Array.from({length:13}, (_,i) => BigInt(i))
  const owners = await Promise.all(ids.map(async id => {
    try { return await collection.ownerOf(id, at) }
    catch (e) {
      if (e?.revert?.name === 'ERC721NonexistentToken' || e?.data?.startsWith?.('0x7e273289')) return null
      // Some wallets omit revert data for unissued founders. Only ignore an
      // error after verifying the registry at the same block.
      if ((!e?.data || e.data==='0x') && c.AttributeRegistry?.minted &&
          await c.AttributeRegistry.minted(0,1,id,at)===false) return null
      throw e
    }
  }))
  return ids.filter((_,i) => owners[i] === account)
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
  return entry
}

// Only the live Genesis owner can request another mint. Supply includes
// reservations, so it must come from the same block as each draw.
export async function ownerSupply(c,account,at) {
  if (!c.Genesis.interface?.hasFunction('requestAdminDraw(uint8)') ||
      await c.Genesis.owner(at) !== account) return
  const [actors,houses,farms] = await Promise.all([
    c.Genesis.seatsLeft(at), c.AttributeRegistry.genesisAvailability(1,at),
    c.AttributeRegistry.genesisAvailability(2,at),
  ])
  return [actors,houses.available,farms.available]
}

// Recheck the actual backing before asking for even a token approval.
// Older verified rounds have neither a fixed supply nor this reserve API.
const shortfall = 'Activation is on hold. The SEED reserve cannot cover the starter grant yet.'
async function starter(c, at) {
  const fixed = Boolean(c.Seed?.FIXED_SUPPLY)
  const [grant, available] = await Promise.all([
    c.FarmBalance.starterGrant(at),
    fixed ? c.Seed.availableReserve(at) : null,
  ])
  if (fixed) {
    const unit = 10n ** 18n
    requireState(typeof grant === 'bigint' && grant > 0n && grant <= 1000n * unit &&
      grant % unit === 0n && typeof available === 'bigint', 'Invalid SEED reserve or starter grant.')
  }
  return {grant, available}
}

export async function readOnboarding(c, a, account, at, active) {
  if (!active) {
    const [paused, seats, houses, farms, payments, {grant, available}] = await Promise.all([
      c.RoundPolicy.paused(1,at), c.Genesis.seatsLeft(at),
      c.AttributeRegistry.genesisAvailability(1,at), c.AttributeRegistry.genesisAvailability(2,at),
      Promise.all(tokens.map(token => payment(c,a,account,token,at))),starter(c,at),
    ])
    return {paused, supply:[seats,houses.available,farms.available], grant, available, payments:payments.map(p=>({...p,grant}))}
  }
  const [equipment, draws, adminSupply] = await Promise.all([
    c.Homestead.equipped(account,at), Promise.all(pools.map((_,i) => loadPool(c,a,account,i,at))),
    ownerSupply(c,account,at),
  ])
  for (const entry of draws) {
    const name = pools[entry.pool]
    if (equipment['has'+name]) entry.equipped = equipment[name.toLowerCase()]
  }
  return {draws,adminSupply}
}

export function startOperation(entry, a) {
  const {action, token, price, version, pool, id, key} = entry
  if (['faucet','authorize','activate'].includes(action)) {
    requireState(tokens.includes(token) && enabledPrice(price) && version > 0n && a[token] && a.Genesis)
    if (action === 'faucet') return {target:token,method:'faucet',args:[]}
    if (action === 'authorize') return {target:token,method:'approve',args:[a.Genesis,price]}
    requireState(typeof entry.grant==='bigint'&&entry.grant>=0n&&entry.grant<=1000000n*10n**18n)
    return {target:'Genesis',method:'activateAtGrant',args:[a[token],price,version,entry.grant]}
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
  if (action === 'equip' && typeof id === 'bigint' && id >= 0n && id < (pool===0 ? 13n : 3n))
    return {target:'Homestead',method:'equip',args:[pool,id]}
  throw new Error('Unsupported onboarding action.')
}

// Called on simulation and again just before wallet submission.
export async function prepareStart(entry, c, a, account) {
  const op = startOperation(entry, a)
  if(entry.action==='bundle'){
    requireState(c.Genesis.interface?.hasFunction('drawGenesisBundle(uint8)'))
    const [active,paused,journey]=await Promise.all([
      c.Genesis.active(account),c.RoundPolicy.paused(2),readOnboarding(c,a,account,{},true)
    ])
    requireState(active&&!paused,'Draws are unavailable. Refresh your collections.')
    for(const e of journey.draws){
      if(entry.mask & (1<<e.pool))requireState(e.state===1 && e.request===0n &&
        !e.held.length && e.equipped==null,'Your inventory or the supply changed. Review the available packs again.')
    }
  }
  if (['faucet','authorize','activate'].includes(entry.action)) {
    const [live, active, {grant, available}] = await Promise.all([
      payment(c,a,account,entry.token,{}), c.Genesis.active(account), starter(c,{}), c.RoundPolicy.checkOpen(1),
    ])
    requireState(available === null || available >= grant, shortfall)
    requireState(!active && grant===entry.grant && live.price === entry.price && live.version === entry.version)
    if (entry.action === 'faucet') requireState(!live.claimed && live.balance < entry.price)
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
    const copy = 'Pick one test token. Each step needs a separate wallet confirmation.'
    const award=tokenAmount(j.grant,18)
    if (j.available != null && j.available < j.grant)
      return frame('Activate your wallet','On hold',shortfall,
        '<p class="callout">Available · '+tokenAmount(j.available,18)+' SEED<br>Required · '+award+' SEED</p>','tools')
    const cards = j.payments.map(e => {
      const {token,price,claimed,balance,allowance} = e
      const cost=tokenAmount(price)
      const heading = j.paused ? 'Activation paused' : !enabledPrice(price) ? 'Payment disabled'
        : balance < price ? claimed ? 'Faucet used' : 'Get 1,000 '+token
        : allowance < price ? 'Approve '+cost+' '+token : 'Activate with '+cost+' '+token
      const locked = j.paused || !enabledPrice(price) || (balance < price && claimed)
      const action = balance < price ? 'faucet' : allowance < price ? 'authorize' : 'activate'
      const low = j.supply.some(n => !n)
      const summary = {
        faucet:'Mint 1,000 test tokens to this wallet. Each faucet can be used once per account in this round.',
        authorize:'Allow Genesis to spend exactly '+cost+' '+token+' for activation. This approval does not activate your wallet.',
        activate:'Spend '+cost+' '+token+' to activate permanently for this round and receive '+award+' SEED. No draw is reserved by activation.',
      }[action]
      return '<article><div class="label">Test token · '+token+'</div><h3>'+heading+'</h3>'
        +'<small>Balance · '+tokenAmount(balance)+' '+token+'</small>'
        +'<div class="actions">'+(locked?'<small>Use the other mock token if available.</small>':button({...e,action,heading,summary:summary+(low?' A pool is empty. You may need to acquire assets from another player.':'')},heading,action==='activate'?'gold':''))+'</div></article>'
    }).join('')
    const supply = j.supply.map((n,i) => pools[i]+' · '+n+' left').join(' / ')
    const page = frame('Activate your wallet','Step 1',copy,cards,'tools')
    page.html += '<p class="callout">'+html(supply)+'<br>Activation gives '+award+' SEED. It does not reserve a draw. '+(j.supply.some(n=>!n)?'A pool has sold out. You may need to trade to enter the game. ':'')+'Only mock tokens are accepted. Keep test ETH for gas.</p>'
    return page
  }
  const cards = j.draws.map(e => {
    const {state,pool,request,equipped,tokenId,held} = e, name = pools[pool]
    const row = id => rows.find(r => r.collection === collections[pool] && String(r.id) === String(id))
    const label = id => (row(id)?.name || name)+' #'+id
    const featured = equipped ?? held[0] ?? tokenId
    const art = featured === undefined ? undefined : row(featured)?.image
    let controls='', hint=''
    if (state === 1) {
      if (s.mint) hint = 'Draws are paused.'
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
    } else if (state === 4) hint = held.includes(tokenId) ? 'Minted · '+label(tokenId) : 'Your drawn asset left this wallet.'
    else hint = 'No free draws left in this pool.'
    if (state === 3 && featured !== tokenId) hint += ' Reserved · '+label(tokenId)
    for (const id of held) if (id !== equipped) {
      const heading = 'Equip '+label(id)
      controls += button({action:'equip',id,pool,heading,summary:'Set this '+name.toLowerCase()+' as your active choice. Ownership stays in this wallet.'},heading)
    }
    if (!held.length && equipped===undefined && (state===4 || state===0)) hint += ' Acquire another Genesis asset to equip.'
    return '<article><div class="label">'+name+' · '+(equipped!==undefined?'Equipped':states[state])+'</div>'
      +'<div class="job">'+(art?'<span class="tile"><img src="'+html(art)+'" alt=""></span>':'')
      +'<div><h3>'+html(featured===undefined?name:label(featured))+'</h3><small>'+html(hint)+'</small></div></div>'
      +(controls?'<div class="actions">'+controls+'</div>':'')+'</article>'
  }).join('')
  const count = j.draws.filter(e => e.equipped !== undefined).length
  return frame(s.playing?'Your homestead':'Build your homestead', count+' / 3 equipped',
    s.playing ? 'Ready to play. Visit the Workshop below for your tools.' : 'Draw and equip one of each. Use Refresh to check pending draws.',cards)
}
