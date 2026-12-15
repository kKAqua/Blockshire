// Serve this module with manifest.json and its sibling folders.
export function bindAssets(manifest,manifestURL) {
  const root = new URL(manifestURL,import.meta.url)
  const table = new Map()
  const entries = {...manifest.runtime,...manifest.extras}
  for(const g of manifest.genesis) entries['genesis.'+g.id] = g
  function register(key,entry,flipX=false) {
    if(!entry || !entry.path || !/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.(png|webp|html)$/i.test(entry.path))
      throw Error('Invalid path for '+key)
    if(!/^[A-Za-z0-9 ._-]+$/.test(key))throw Error('Invalid asset key '+key)
    const id=key.toLowerCase()
    if(table.has(id))throw Error('Duplicate asset '+key)
    const url=new URL(entry.path,root)
    url.searchParams.set('v',entry.sha.slice(0,12))
    table.set(id,Object.freeze({...entry,url:url.href,flipX}))
  }
  for(const [key,item] of Object.entries(entries))register(key,item)
  for(const [kind,group] of Object.entries(manifest.catalog)){
    for(const item of group){
      // Localized labels are display data, never lookup keys.
      const ids = [String(item.id),item.slug]
      if(kind==='monster')ids.push(item.code,item.name,...(item.aliases??[]))
      const labels = new Set(ids.map(v=>v.toLowerCase()))
      for(const label of labels){
        const key=kind+'.'+label
        if(item.genesis)register(key+".genesis",entries[item.genesis])
        if(item.portrait)register(key+".portrait",entries[item.portrait])
        if(item.views){
          for(const [view,code] of Object.entries(item.views))register(key+'.'+view,entries[code])
          for(const side of ['left','right'])register(key+'.'+side,entries[item.views.side],side!==item.sideFaces)
        }else register(key,entries[item.key])
      }
    }
  }
  function get(key) {
    const asset=table.get(key.toLowerCase())
    if(!asset)throw new Error('Unknown Blockshire asset '+key)
    return asset
  }
  // Contract IDs may come from a select element (string) or a wallet (bigint).
  function byId(list,id) {
    if(!['number','string','bigint'].includes(typeof id))return
    return list.find(item=>String(item.id)===String(id))
  }
  // These describe the catalog. Actual pet token IDs must be resolved from Wildlife.pets(tokenId).
  function nft(kind,id) {
    if(!manifest.nft)throw Error('NFT catalog missing')
    const e=byId(manifest.nft.entries.filter(a=>a.kind===kind),id)
    if(!e)throw RangeError('Unknown NFT catalog entry')
    const {chainId,roundId,addresses}=manifest.nft
    return {...e, chainId, roundId, address:addresses[e.contract], image:get(e.image),
      metadataURL:new URL(e.metadata,root).href, metadataURI:"ipfs://"+e.metadataCID,
      ...(kind==='pet'?{species:e.id,template:true}:{tokenId:e.id})}
  }
  function house(houseId,farmId,roomId) {
    const housing=manifest.housing
    if(!housing)throw Error('Housing data missing from asset manifest')
    const model=byId(housing.houses,houseId)
    const farm=byId(housing.farms,farmId)
    if(!model || !farm)throw RangeError('Unknown house or farm ID')
    const key='house.'+model.id+'.'+farm.id
    const placement=housing.placements[key]
    if(!placement)throw Error('Missing placement for '+key)
    const id=roomId??model.entryRoom
    if(typeof id!=='string'||!Object.hasOwn(model.rooms,id))throw RangeError('Unknown room for '+key)
    const room=model.rooms[id]
    return {
      base:get(farm.key), exterior:get(key), interior:get(room.asset),
      rect:[...placement.rect], visibleRect:[...placement.visibleRect], portrait:nft("house",model.id).image, collision:[...placement.collision],
      door:[...(placement.door??farm.door)], world:[...housing.world], grid:model.grid,
      roomId:id, roomIds:Object.keys(model.rooms), plannedScenes:{...model.plannedScenes},
      room:structuredClone(room)
    }
  }
  // Resolve all three spaces with one contract farm ID. No ownership is inferred here.
  function region(farmId){
    if(!['number','string','bigint'].includes(typeof farmId))throw RangeError('Unknown farm ID')
    const record=manifest.regions?.farms.find(f=>String(f.farmId)===String(farmId))
    if(!record)throw RangeError('Unknown farm ID')
    const {farm,ranch,encounter,...layout}=record
    return {...structuredClone(layout),world:[...manifest.regions.world],
      farm:get(farm),ranch:get(ranch),encounter:get(encounter)}
  }
  return {get,house,nft,region,url:key=>get(key).url,keys:()=>[...table.keys()]}
}
export async function loadAssets(location=new URL('./manifest.json',import.meta.url)){
  const url=new URL(location,import.meta.url)
  const response=await fetch(url,{cache:'no-cache'})
  if(!response.ok)throw Error('Asset manifest HTTP '+response.status)
  return bindAssets(await response.json(),response.url||url)
}
