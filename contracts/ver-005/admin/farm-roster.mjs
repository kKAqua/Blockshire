// Discovered through the verified Homestead. No preview value is used to resolve a wallet target.
export const rosterAbi = [
  'function houseOf(address player,uint256 key) view returns(uint256)',
  'event CropCycles(uint8 indexed crop,uint8 harvestLimit,uint16 durationBps)',
  'function home() view returns(address)',
  'function limits() view returns(uint8 total,uint8 perType)',
  'function setLimits(uint8 total,uint8 perType)',
  'function regrowth(uint8 crop) view returns(uint8 harvestLimit,uint16 durationBps)',
  'function setRegrowth(uint8 crop,uint8 harvestLimit,uint16 durationBps)',
  'function typeName(uint256 id) view returns(string)',
  'function nameFarm(uint256 id,string name)',
  'event LimitsChanged(uint8 total,uint8 perType)',
  'event FarmNamed(uint256 indexed id,string name)',
]
export function farmLimits(total, perType) {
  if(![total,perType].every(v=>/^[1-8]$/.test(String(v))) || Number(perType)>Number(total))
    throw Error('装配上限须为 1 到 8 的整数，同款上限不能大于总上限')
  return [Number(total),Number(perType)]
}
export function farmName(id,name){
  name=String(name??'').trim()
  if(!/^\d{1,10}$/.test(String(id))||Number(id)<3||Number(id)>0xffffffff)throw Error('请使用 3 至 4294967295 的后续款式 ID')
  if(!name||new TextEncoder().encode(name).length>64||/[<>\u0000-\u001f]/.test(name))
    throw Error('请输入可显示的名称，最多 64 个 UTF-8 字节')
  return name
}
export function farmSite(id,name,region,x,y){
  name=farmName(id,name)
  if(!/^[012]$/.test(String(region)))throw Error('请选择气候')
  if(![x,y].every(n=>/^\d{1,4}$/.test(String(n)))||x<70||x>1466||y<90||y>934)
    throw Error('请在地图留白处选点，X 为 70 至 1466，Y 为 90 至 934')
  return {id:Number(id),name,region:Number(region),x:Number(x),y:Number(y)}
}
export function mapCatalog(state,previous,farmPoint) {
  const [limit,perType]=farmLimits(...state.farmLimits)
  const types=new Map(previous?.types.map(t=>[t.id,t])??[])
  for(const row of state.rows.filter(r=>r.c===2)){
    const id=Number(row.id),site=types.get(id)
    const [x,y]=farmPoint(id)
    if(id<3)types.set(id,{id,name:row.name,region:id,x,y})
    else types.set(id,farmSite(id,row.mapName||site?.name||row.name,row.climate-1,site?.x??x,site?.y??y))
  }
  return {limit,perType,types:[...types.values()].sort((a,b)=>a.id-b.id)}
}

export function regrowthDefaults() {
  return Array.from({length:16},(_,i)=>[6,12,13].includes(i)?[2,12500]:[1,10000])
}

export function regrowthArgs(crop,limit,bps) {
  if (![crop,limit,bps].every(x=>/^\d{1,5}$/.test(String(x))) ||
      Number(crop)>15 || Number(limit)<1 || Number(limit)>8 || Number(bps)<5000 || Number(bps)>20000)
    throw Error('请选择有效作物，收获次数为 1 至 8 次，再生周期为 5,000 至 20,000 基点')
  return [Number(crop),Number(limit),Number(bps)]
}
