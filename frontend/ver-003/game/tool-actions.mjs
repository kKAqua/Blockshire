const check=(ok,message)=>{if(!ok)throw Error(message)}
export const ids = [7002, 7003, 7004, 7005, 7006]
const methods = {
  accept: ['NpcBoard', 'acceptAtTerms'],
  deliver: ['NpcBoard', 'deliver'],
  claim: ['Workshop', 'claimToolAt'],
  approve: ['Seed', 'approve'],
  buy: ['Workshop', 'buyToolAt'],
}
export function vendors(npcs, id) {
  check(ids.includes(id), 'Unknown tool.')
  const bit = 1 << (11 + id - 7002)
  return npcs.filter(n => n.enabled && (Number(n.categories) & bit) && (Number(n.actions) & 1))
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

