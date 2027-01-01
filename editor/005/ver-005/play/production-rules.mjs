// Ver. 005 production policy. A UI quote is never an input to a transaction.
// The saved two-day window is a read-only preview. The wallet always goes
// through FarmBalance at the same blockTag as Homestead.inspect.
export const DAY_TICKS=900
export const DROUGHT_MODE=6
export const productionDefaults=Object.freeze([
  [10000,0],[12000,0],[7000,500],[6000,800],[7500,300],[12000,0],[7500,0]
].map(pair=>Object.freeze(pair)))
const safe=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max
const validRates=table=>Array.isArray(table)&&table.length===7&&Array.from(table).every((row,i)=>
  Array.isArray(row)&&row.length===2&&safe(row[0],i===DROUGHT_MODE?10000:30000)&&safe(row[1],i===DROUGHT_MODE?0:10000))
export function validProduction(r){
  return !!r&&typeof r==='object'&&Object.keys(r).length===6&&
    (r.block===null||safe(r.block))&&safe(r.day)&&safe(r.elapsed,DAY_TICKS-1)&&
    typeof r.revision==='string'&&/^(0|[1-9][0-9]{0,19})$/.test(r.revision)&&BigInt(r.revision)<2n**64n&&
    validRates(r.current)&&validRates(r.next)
}
export function productionSnapshot(s){
  const next=productionDefaults.map((_,i)=>[...s.world['productionRates-'+i]])
  const current=next.map((v,i)=>[...(s.activeWeather?.['productionRates-'+i]??v)])
  const out={block:s.block??null,day:s.day,elapsed:s.clock?.dayBlock??0,revision:s.weatherRevision,current,next}
  if(!validProduction(out))throw Error('产量参数或生效日无效，请重新同步。')
  return out
}
export const fraction=bps=>(bps/100)+'%'
export const penaltyLabel=retained=>retained===10000?'0%':'−'+fraction(10000-retained)
export function sourceLabel(r){
  if(!r)return '默认产量规则'
  return (r.block==null?'沙盒':'区块 #'+r.block)+' · 第 '+(r.day+1)+' 天 · 天气 v'+r.revision
}
// Editor clocks advance independently. The confirmed window begins at its
// captured within-day offset. Sandbox changes start at the next local dawn.
export function previewRates(s,tick){
  const r=s.production
  if(!r)return productionDefaults
  return tick<s.productionDawn?r.current:r.next
}
export function previewHarvest(s,p){
  const rows=previewRates(s,p.ready)
  let rate=rows[s.rain?1:0][0]
  if(p.damaged)rate=Math.floor(rate*rows[DROUGHT_MODE][0]/10000)
  // The demonstration rounds to nearest. Only the contract knows the
  // mortality and fractional rounding draws and the final inventory quantity.
  return Math.round(p.baseUnits*rate/10000)
}
export async function readDroughtRate(c,at,finish,epoch){
  if(!c.FarmBalance?.productionRates||at?.blockTag==null||finish==null)return null
  const origin=epoch??await c.Homestead.epochBlock(at)
  if(finish<origin)return null
  const day=(BigInt(finish)-BigInt(origin))/BigInt(DAY_TICKS)
  const [yieldBps,deathBps]=await c.FarmBalance.productionRates(DROUGHT_MODE,day,at)
  const retained=Number(yieldBps)
  if(!safe(retained,10000)||Number(deathBps)!==0)throw Error('Invalid drought production rule.')
  return {block:at.blockTag,day,retained}
}

// FarmBalance.planting rounds local growth duration upward at planting.
// A zero climate factor means this seed cannot be planted in the region.
export const cropDurations=rule=>[rule.plains,rule.coast,rule.highlands].map(f=>Math.ceil(rule.baseBlocks*f/10))
export function validCropRules(rows){
  const fields=['baseBlocks','seedCost','buyback','units','plains','coast','highlands','water']
  return Array.isArray(rows)&&rows.length===16&&Array.from(rows).every(r=>{
    if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==fields.length||
      !fields.every(k=>Object.hasOwn(r,k)&&safe(r[k])))return false
    if(!r.baseBlocks||r.baseBlocks>0xffffffff||r.seedCost<5||r.seedCost>65535||!r.buyback||r.buyback>65535||
       !r.units||r.units>255||!r.water||r.water>3||Math.max(r.plains,r.coast,r.highlands)>255)return false
    const durations=cropDurations(r)
    return durations.some(Boolean)&&durations.every(t=>t===0||t>=900&&t<=324000)
  })
}
