import {readGarden} from '../ops/garden.mjs?v=f3d03dad000bbb7a'
import {check} from '../ops/deploy-core.mjs?v=f3d03dad000bbb7a'

import {ids} from './tool-actions.mjs?v=f3d03dad000bbb7a'
import {explainPausedOrders} from './commodity.mjs?v=f3d03dad000bbb7a'
export {vendors,operation} from './tool-actions.mjs?v=f3d03dad000bbb7a'

export async function readBoard(c, a, account, provider, onboarding, snapshot) {
  const board = c.NpcBoard, blockTag = snapshot ?? Number(await provider.send('eth_blockNumber', [])), at = {blockTag}
  const [header, day, count, slots, active, playing, balance, allowance, mint, trade, jobs, room] = await Promise.all([
    provider.getBlock(blockTag), board.currentDay(at), board.npcCount(at), board.activeTasks(account, at),
    c.Genesis.active(account, at), c.Homestead.canPlay(account, at), c.Seed.balanceOf(account, at),
    c.Seed.allowance(account, a.Workshop, at), ...[2,4,5].map(i => c.RoundPolicy.paused(i, at)),
    board.availability(account, at),
  ])
  const journey = onboarding ? await onboarding(c, a, account, at, active) : null
  if (playing && journey?.draws) journey.garden = await readGarden(c,a,account,at,journey.draws,{skipRules:true})
  const npcs = [], offers = [], holdings = new Map()
  async function task(t) {
    let progress = t.progress
    if (t.kind === 0n) {
      const key = t.item.toString(), collection = t.item >= 7000n ? 'Items' : 'Farm'
      check(t.asset === a[collection], 'Unexpected delivery collection.')
      if (!holdings.has(key)) holdings.set(key, c[collection].balanceOf(account, t.item, at))
      const owned=await holdings.get(key)
      progress=c.Monetary&&t.progress<owned?t.progress:owned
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
  const [tasks] = await Promise.all([Promise.all(slots.map(task)),explainPausedOrders(c,offers,at)])
  const tools = await Promise.all(ids.map(async id => {
    const [held, claimed, wear, uses, [, , terms]] = await Promise.all([
      c.Items.balanceOf(account,id,at), c.Workshop.claimed(account,id,at), c.Workshop.wear(account,id,at),
      id < 7004 ? c.Workshop.usesLeft(account,id,at) : 0n, c.OfficialStore.quote(a.Items,id,at),
    ])
    return {id, held, claimed, wear, uses, price:terms.sale, version:terms.version}
  }))
  check(header && (await provider.getBlock(blockTag))?.hash === header.hash, 'The chain changed. Refresh the board.')
  return {blockTag, day, journey, npcs, offers, tasks, tools, active, playing, balance, allowance, mint, trade, jobs,
    available: room.globalAvailable < room.walletAvailable ? room.globalAvailable : room.walletAvailable}
}
