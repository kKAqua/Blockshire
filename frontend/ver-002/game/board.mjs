import {readGarden} from '../garden.mjs'
import {check} from '../deploy-core.mjs'

const ids = [7002, 7003]
const methods = {
  accept: ['NpcBoard', 'accept'],
  deliver: ['NpcBoard', 'deliver'],
  claim: ['Workshop', 'claimToolAt'],
  approve: ['Seed', 'approve'],
  buy: ['Workshop', 'buyToolAt'],
}
export function vendors(npcs, id) {
  check(ids.includes(id), 'Unknown tool.')
  const bit = 1 << (id === 7002 ? 11 : 12)
  return npcs.filter(n => n.enabled && (Number(n.categories) & bit) && (Number(n.actions) & 1))
}

export async function readBoard(c, a, account, provider, onboarding) {
  const board = c.NpcBoard, blockTag = Number(await provider.send('eth_blockNumber', [])), at = {blockTag}
  const [header, day, count, slots, active, playing, balance, allowance, mint, trade, jobs, room] = await Promise.all([
    provider.getBlock(blockTag), board.currentDay(at), board.npcCount(at), board.activeTasks(account, at),
    c.Genesis.active(account, at), c.Homestead.canPlay(account, at), c.Seed.balanceOf(account, at),
    c.Seed.allowance(account, a.Workshop, at), ...[2,4,5].map(i => c.RoundPolicy.paused(i, at)),
    board.availability(account, at),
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
      progress = await holdings.get(key)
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
    const [held, claimed, wear, uses, [, , terms]] = await Promise.all([
      c.Items.balanceOf(account,id,at), c.Workshop.claimed(account,id,at), c.Workshop.wear(account,id,at),
      c.Workshop.usesLeft(account,id,at), c.OfficialStore.quote(a.Items,id,at),
    ])
    return {id, held, claimed, wear, uses, price:terms.sale, version:terms.version}
  }))
  check(header && (await provider.getBlock(blockTag))?.hash === header.hash, 'The chain changed. Refresh the board.')
  return {blockTag, day, journey, npcs, offers, tasks, tools, active, playing, balance, allowance, mint, trade, jobs,
    available: room.globalAvailable < room.walletAvailable ? room.globalAvailable : room.walletAvailable}
}

export function operation(action, entry, seller, addresses) {
  check(Object.hasOwn(methods, action), 'Unsupported player action.')
  const [target, method] = methods[action]
  if (target === 'NpcBoard') return {target, method, args:[entry.npcId, entry.day]}
  const {id, price, version} = entry
  check(ids.includes(id) && seller > 0n, 'Choose a tool provider.')
  if (action === 'claim') return {target, method, args:[seller, id]}
  check(price > 0n && version >= 0n, 'Invalid tool quote.')
  const args = action === 'approve' ? [addresses.Workshop, price] : [seller, id, price, version]
  return {target, method, args}
}

