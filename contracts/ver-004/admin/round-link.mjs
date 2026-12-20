// A shared record is only a candidate. Every connection still goes through
// network, verifyLive, the Genesis receipt and the caller's own ABI.
import { physicalRoles } from '../scripts/deploy-core.mjs?v=fixed1'

export const roundKey = 'blockshire:ver-004-rc4:completed:v1'
const workspace = 'blockshire:qa002:toolbox:v1'
const contracts = ('FarmBalance TalentLogic GenesisPlan TalentBook MintController OfficialStore BuybackTreasury TriggerRegistry ' +
  'Habitat Workshop ItemVault CharacterVault HouseVault FarmVault PetVault BalanceFactory RoundFactory WorkshopFactory RoundPolicy ' +
  'NpcBoard AttributeRegistry GameEngine RoundRandomness Genesis Homestead Wildlife Marketplace Seed ' +
  'GenesisCharacters Houses Farms Farm Items Treasury MockUSDC MockUSDT Wrapper').split(' ')
const steps = ('BalanceFactory|RoundFactory|RoundRandomness|Genesis|prepareGenesis|finalizeGenesis|Homestead|Wildlife|' +
  'linkHomestead|linkWildlife|bind|Marketplace|MintController|bindEconomy|' +
  'configureRound|fund|open MockUSDC|open MockUSDT').split('|')
const hash = x => typeof x === 'string' && /^0x[0-9a-fA-F]{64}$/.test(x)
const address = x => typeof x === 'string' && /^0x[0-9a-fA-F]{40}$/.test(x) && !/^0x0+$/.test(x)
const wei = x => typeof x === 'string' && /^[1-9][0-9]{0,77}$/.test(x)
function expect(ok) {
  if (!ok) throw Error('Select a completed Ver. 004 RC4 deployment manifest.')
}

// Retain only contract configuration integers. Never copy arbitrary JSON,
// provider URLs, accounts, signatures, drafts, bytecode or wallet session data.
const boost = 'growth firstWater fertilize coastGrowth taming petAmplifier'
const configShape = {
  races:[13], characters:[13,boost], houses:[3,boost], farms:[3,boost], climates:[3], petGrowth:[15],
  crops:[16,'baseBlocks seedCost buyback units plains coast highlands'],
  breeds:[11,'cost blocks food amount plains coast highlands feedHours'],
  thirst:[11], fertilizerBps:null, feedBps:null, wateringBps:null, can:'costBps uses', bucket:'costBps uses',
  special:[34,[7]], cropTags:[16],
}
function project(value, shape) {
  if (!shape) {
    expect(Number.isSafeInteger(value) && value >= 0)
    return value
  }
  if (Array.isArray(shape)) {
    expect(Array.isArray(value) && value.length === shape[0])
    return Array.from(value, item => project(item, shape[1]))
  }
  const fields = typeof shape === 'string' ? shape.split(' ').map(k => [k,null]) : Object.entries(shape)
  expect(value && typeof value === 'object' && !Array.isArray(value))
  return Object.fromEntries(fields.map(([k,t]) => [k,project(value[k],t)]))
}

export function publicRound(m) {
  if (typeof m?.tag === 'string' && /^ver-(?:003-rc[1-5]|004-rc[1-3])$/.test(m.tag))
    throw Error('此记录属于 Ver. ' + m.tag.slice(4,7) + ' ' + m.tag.slice(-3).toUpperCase() + '，无法导入 Ver. 004 RC4。请保留原进度，勿重发已提交的交易。')
  const local = m?.profile === 'local'
  expect(m?.schema === 1 && (local || m.profile === 'sepolia') && m.chainId === (local ? 31337 : 84532))
  expect(m.tag === 'ver-004-rc4')
  expect(m.speed === 10 && hash(m.roundId) && hash(m.genesisDigest) && wei(m.maxFeeWei))
  const addresses = {}, codeHashes = {}
  expect(m.addresses && Object.keys(m.addresses).length === contracts.length)
  for (const name of contracts) {
    expect(address(m.addresses[name]) && hash(m.codeHashes?.[name]))
    addresses[name] = m.addresses[name]
    codeHashes[name] = m.codeHashes[name]
  }
  physicalRoles(addresses)
  const hashes = new Map()
  for (const name of contracts) {
    const key = addresses[name].toLowerCase()
    const digest = codeHashes[name].toLowerCase()
    expect(!hashes.has(key) || hashes.get(key) === digest)
    hashes.set(key, digest)
  }
  const order = local ? ['Wrapper', ...steps] : steps
  expect(Array.isArray(m.receipts) && m.receipts.length === order.length)
  const receipts = order.map((action,i) => {
    const r = m.receipts[i]
    expect(r?.action === action && hash(r.hash) && hash(r.blockHash) && Number.isSafeInteger(r.block) && r.block > 0)
    return {action, hash:r.hash, block:r.block, blockHash:r.blockHash}
  })
  // An atomic wallet batch records one confirmed transaction per complete group.
  // A partially completed group resumed with standalone calls has distinct hashes.
  const allowed = new Set([
    'prepareGenesis|finalizeGenesis',
    'linkHomestead|linkWildlife|bind',
    'bindEconomy|configureRound',
    'fund|open MockUSDC|open MockUSDT',
  ])
  const byHash = new Map()
  for (const receipt of receipts) {
    const key = receipt.hash.toLowerCase()
    if (!byHash.has(key)) byHash.set(key, [])
    byHash.get(key).push(receipt)
  }
  for (const group of byHash.values()) {
    if (group.length === 1) continue
    expect(allowed.has(group.map(r => r.action).join('|')))
    expect(group.every(r => r.block === group[0].block && r.blockHash.toLowerCase() === group[0].blockHash.toLowerCase()))
  }
  expect(Array.isArray(m.genesis?.crops) && m.genesis.crops.every(c => c && !Object.hasOwn(c, 'waterDays')))
  const {schema,profile,chainId,speed,tag,roundId,genesisDigest,maxFeeWei} = m
  return {schema,profile,chainId,speed,tag,roundId,genesisDigest,maxFeeWei,
    genesis:project(m.genesis,configShape),addresses,codeHashes,receipts}
}

export function publishRound(manifest, env = globalThis) {
  try {
    const value = JSON.stringify(publicRound(manifest))
    if (env.localStorage.getItem(roundKey) !== value) {
      env.localStorage.setItem(roundKey, value)
      env.dispatchEvent?.(new Event(roundKey))
    }
    return true
  } catch { return false } // Blocked storage must not invalidate a successful deployment.
}

export function storedRound(env = globalThis) {
  try {
    const text = env.localStorage.getItem(roundKey)
    return text && text.length < 200000 ? publicRound(JSON.parse(text)) : null
  } catch { return null }
}

export function chooseRound(file, label, locale = 'en', checkPublished = () => {}) {
  const cn = locale === 'zh'
  const online = document.createElement('button')
  online.type = 'button'
  online.textContent = cn ? '使用已发布轮次 · Base Sepolia' : 'Use published round · Base Sepolia'
  const box = document.createElement('div'), info = document.createElement('p')
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.textContent = cn ? '使用本机保存的轮次' : 'Use round from this browser'
  const clear = document.createElement('button')
  clear.type = 'button'
  clear.textContent = cn ? '移除本机记录' : 'Forget saved round'
  clear.className = 'quiet'
  const note = document.createElement('p')
  note.textContent = cn ? '连接成功后，仅在本机保存公开合约信息。每次连接均重新核验。' :
    'After verification, public contract details are saved in this browser. Each connection is verified again.'
  box.append(info,toggle,clear)
  const host = file.closest('label') || file
  host.before(online,box)
  host.after(note)
  const describe = m => m.tag + ' · ' + m.chainId + ' · ' + m.speed + '× · Genesis ' + m.addresses.Genesis
  let selected = null, published = null, revision = 0
  function reset() {
    revision++
    selected = published = null
    online.disabled = false
  }
  online.onclick = async () => {
    reset()
    const turn = revision
    file.value = ''
    online.disabled = true
    label.textContent = cn ? '正在读取已发布轮次…' : 'Loading the published round…'
    try {
      const response = await fetch('./manifest.json', {
        mode:'same-origin', credentials:'omit', redirect:'error', cache:'no-store',
      })
      expect(response.ok)
      const text = await response.text()
      expect(text.length < 200000)
      checkPublished(text)
      const candidate = publicRound(JSON.parse(text))
      expect(candidate.profile === 'sepolia')
      if (turn !== revision) return
      published = candidate
      label.textContent = (cn ? '已发布 · 待核验 · ' : 'Published · To verify · ') + describe(candidate)
    } catch {
      if (turn === revision) label.textContent = cn ? '无法读取已发布轮次，请重试或选择其他来源。' :
        'Published round unavailable. Retry or choose another source.'
    } finally {
      if (turn === revision) online.disabled = false
    }
  }
  function refresh() {
    const candidate = storedRound()
    box.hidden = !candidate
    if (selected && JSON.stringify(selected) !== JSON.stringify(candidate)) {
      selected = null
      label.textContent = cn ? '轮次已更新，请重新选择。' : 'Round changed. Review and select again.'
    }
    if (!candidate) return
    info.textContent = (cn ? '本机记录 · ' : 'Saved here · ') + describe(candidate)
    toggle.onclick = () => {
      reset()
      selected = candidate
      file.value = ''
      label.textContent = (cn ? '待核验 · ' : 'To verify · ') + describe(candidate)
    }
    clear.onclick = () => {
      try { localStorage.removeItem(roundKey); refresh() }
      catch { label.textContent = cn ? '无法访问本机存储。' : 'Browser storage is unavailable.' }
    }
  }
  file.addEventListener('change', reset)
  function onStorage(event) { if (event.key == null || event.key === roundKey) refresh() }
  window.addEventListener('storage',onStorage)
  window.addEventListener(roundKey,refresh)
  const close = () => {
    reset()
    window.removeEventListener('storage',onStorage)
    window.removeEventListener(roundKey,refresh)
    observer.disconnect()
  }
  const observer = new MutationObserver(() => { if (!box.isConnected) close() })
  const dialog = file.closest('dialog')
  if (dialog) {
    dialog.addEventListener('close',close,{ once:true })
    observer.observe(dialog,{ childList:true,subtree:true })
  }
  refresh()
  return async () => {
    const upload = file.files[0]
    if (upload && upload.size <= 3000000) return publicRound(JSON.parse(await upload.text()))
    if (!upload && published) return published
    if (!upload && selected && JSON.stringify(selected) === JSON.stringify(storedRound())) return selected
    throw Error(cn ? '请选择已发布轮次、本机轮次或导入完成部署的 manifest.json。' :
      'Choose the published round, a saved round or a completed manifest.json.')
  }
}

// Use read-only requests to the same toolbox store. Never create a new store
// in an empty profile or load third-party wallet scripts into the player.
async function records(ids) {
  if (!globalThis.indexedDB) return []
  const db = await new Promise((resolve,reject) => {
    const request = indexedDB.open(workspace)
    request.onupgradeneeded = () => request.transaction.abort()
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction('records','readonly')
      const requests = ids.map(id => tx.objectStore('records').get(id))
      tx.oncomplete = () => resolve(requests.map(q => q.result))
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}

const draftKey = 'blockshire:ver-004-rc4:draft:v1'

// Persist only the reviewed deployment configuration. No wallet, receipts or session state.
export function saveDraft(plan, digest) {
  const snapshot = structuredClone(plan)
  const value = {schema:1, plan:snapshot, digest:digest(snapshot)}
  globalThis.localStorage.setItem(draftKey, JSON.stringify(value))
  return value.digest
}

export async function sharedDraft(digest) {
  let local
  try { local = globalThis.localStorage?.getItem(draftKey) } catch {}
  if (local != null) {
    const saved = JSON.parse(local)
    if (saved?.schema !== 1 || digest(saved.plan) !== saved.digest)
      throw Error('Ver. 004 RC4 草稿与摘要不一致，请到运营后台核对并重新保存。')
    return saved.plan
  }
  // Only art is shared with older workspaces. Deployment plans use a versioned record.
  const [record] = await records(['admin:ver-004-rc4']).catch(() => [])
  const saved = record?.value
  if (record?.topic !== 'admin' || record.key !== 'ver-004-rc4' || saved?.schema !== 1 || digest(saved.plan) !== saved.digest)
    throw Error('本机没有可用的 Ver. 004 RC4 工具箱草稿。可导入 Ver. 004 RC4 的 genesis.json。')
  return saved.plan
}

export function applyFinal(rows, record) {
  if (record?.topic !== 'final' || !Array.isArray(record.value)) return false
  const item = record.value.at(-1)
  if (!item || item.key !== record.key || item.generation !== 1 ||
      item.key !== [item.collection,1,item.id].join('/') || !Number.isSafeInteger(item.revision)) return false
  const row = rows.find(x => x.collection === item.collection && Number(x.g ?? 1) === 1 && String(x.id) === String(item.id))
  if (!row || typeof item.image !== 'string' || item.image.length > 3000000 ||
      !/^data:image\/(?:png|webp);base64,[a-z0-9+/]+=*$/i.test(item.image)) return false
  if (item.image === row.image) return false
  row.image = item.image
  return true
}

export function watchStudio(rows, notify) {
  const ids = rows.map(r => 'final:' + [r.collection,1,r.id].join('/'))
  let epoch = 0
  async function refresh() {
    const turn = ++epoch
    const saved = await records(ids).catch(() => [])
    if (turn !== epoch) return
    const changed = saved.filter(record => applyFinal(rows,record))
    if (changed.length) notify(changed)
  }
  let channel
  try {
    channel = new BroadcastChannel(workspace)
    channel.onmessage = e => { if (Array.isArray(e.data) && e.data.some(id => ids.includes(id))) refresh() }
  } catch {}
  window.addEventListener('storage', e => { if (!channel && e.key === workspace) refresh() })
  window.addEventListener('pageshow', e => { if (e.persisted) refresh() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() })
  refresh()
}
