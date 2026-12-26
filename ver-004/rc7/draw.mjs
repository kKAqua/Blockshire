// Founder allocations use ERC-721 token IDs. Supply and draw weights always use
// the low 32-bit design. Strings keep weights, token IDs and payments lossless.
import {formatUnits,parseUnits} from './ethers.min.js'

export const caps = [[1],[24,12,3],[13,13,13]]
export const supplyLimit = c => c===0 ? 13 : caps[c].reduce((a,b)=>a+b,0)
export const starterDefaults = () => [['70','25','5'],['34','33','33']]
export const propertyToken = (id,serial) => String(BigInt(id) | (BigInt(serial)<<32n))
export const drawKinds = [1,2]
const guard=(v,m)=>{if(!v)throw Error(m)}
export const drawRows=(s,c)=>[0,1,2].map(id=>s.rows.find(r=>r.c===c&&r.g===1&&String(r.id)===String(id)))
export const drawStock=(s,c)=>s.availableByDesign?.[c]??drawRows(s,c).map((r,i)=>caps[c][i]-Number(r.issued))

export function weightsFor(category,weights,starter=false) {
  guard(drawKinds.includes(category),'仅可选择 Genesis 房屋或农场')
  guard(Array.isArray(weights)&&weights.length===3,'请填写三个款式的权重')
  const result=Array.from(weights,x=>{
    guard(/^\d{1,20}$/.test(String(x))&&BigInt(x)<1n<<64n&&(!starter||BigInt(x)>0n),
      starter?'首抽权重须为正整数且不超过 uint64 上限':'权重须为非负整数且不超过 uint64 上限')
    return String(BigInt(x))
  })
  guard(result.some(x=>x!=='0'),'至少选择一种款式')
  return result
}
export function renameCost(value){
  guard(/^\d{1,5}$/.test(String(value))&&Number(value)<=10000,'请输入 0 至 10,000 的整数 SEED')
  return String(parseUnits(String(value),18))
}
export function renameValue(wei){
  const n=Number(formatUnits(wei,18))
  guard(renameCost(n)===String(wei),'改名费用须为整数 SEED')
  return n
}
export function drawPrice(currency,value) {
  const isSeed=currency==='SEED'
  guard(isSeed||currency==='USDC','本轮仅支持 SEED 或 USDC')
  guard((isSeed?/^\d{1,6}$/:/^\d{1,4}(?:\.\d{1,6})?$/).test(value),
    isSeed?'请输入整 SEED':'USDC 价格最多 6 位小数')
  const units=parseUnits(String(value),isSeed?18:6)
  guard(units>0n&&units<=(isSeed?160000n*10n**18n:1000000000n),
    '单价须大于 0，最高 160,000 SEED 或 1,000 USDC')
  return String(units)
}

export function eligibleSupply(s,category,weights) {
  const remaining=drawStock(s,category)
  const picked=remaining.reduce((n,left,i)=>n+(BigInt(weights[i])?left:0),0)
  const spare=(s.free?.[category]??remaining.reduce((n,v)=>n+v,0))-s.starterLeft[category]
  return Math.max(0,Math.min(spare,picked))
}

export function batchArgs(s,addresses,category,currency,price,supply,weights) {
  const values=weightsFor(category,weights)
  const cost=drawPrice(currency,price)
  const cap=eligibleSupply(s,category,values)
  guard(s.assigned===13,'请先完成 13 个创世角色的分配')
  guard(!s.batch?.pending&&!s.batch?.open&&!s.drawPending?.[category],'前一批仍在开放或有抽卡等待结算')
  guard(drawStock(s,category).every((n,i)=>n>0||values[i]==='0'),'该款已满额，请将其权重设为 0')
  guard(/^\d{1,2}$/.test(String(supply))&&+supply>0&&+supply<=cap,
    '本批供应量须为正整数，所选款式当前可用 '+cap+' 份')
  const token=addresses[currency==='SEED'?'Seed':'USDC']
  guard(token,'本轮缺少对应付款合约')
  return [category,token,cost,Number(supply),values]
}

export async function readDraw(s,c,a,at) {
  if(!c.PaidDraw) {
    s.starterLeft=null
    s.starterWeights=null
    return
  }
  const d=c.PaidDraw
  const [id,starter,weights,assigned,stock]=await Promise.all([
    d.currentBatch(at),
    Promise.all([0,1,2].map(i=>d.starterLeft(i,at))),
    Promise.all(drawKinds.map(i=>d.starterWeights(i,at))),
    c.Genesis.assigned(at),c.Genesis.administrativeFounders(at),
  ])
  if(d.renameFee)s.renameFee=renameValue(await d.renameFee(at))
  s.assigned=Number(assigned)+Number(stock)
  s.starterLeft=Array.from(starter,Number)
  s.starterWeights=weights.map((w,i)=>weightsFor(i+1,Array.from(w,String),true))
  if(!BigInt(id))return
  const [kind,token,units,supply,sold,pending,open,w]=await d.batch(id,at)
  const currency=token===a.Seed?'SEED':token===a.USDC?'USDC':null
  const price=formatUnits(units,currency==='SEED'?18:6).replace(/\.0$/,'')
  guard(drawPrice(currency,price)===String(units),'抽卡币种或价格不符合本轮规则')
  s.batch={id:Number(id),category:Number(kind),currency,price,supply:Number(supply),
    sold:Number(sold),pending:Number(pending),open,weights:weightsFor(Number(kind),Array.from(w,String))}
}

export function previewBatch(s){
  if (!s.batch) return null
  return {...s.batch,available:drawStock(s,s.batch.category),starterWeights:structuredClone(s.starterWeights)}
}

export function demoDraw(s,op) {
  guard(op.target==='PaidDraw','不支持的抽卡操作')
  const [category,,price,supply,weights]=op.args
  if(op.method==='setRenameFee'){
    s.renameFee=renameValue(category)
    return
  }
  if (op.method==='setWeights') {
    s.starterWeights[category-1]=weightsFor(category,op.args[1],true)
    return
  }
  if (op.method==='closeBatch') {
    guard(s.batch?.open&&String(s.batch.id)===String(category),'该批次已关闭或变更')
    s.batch.open=false
    return
  }
  guard(op.method==='openBatch','不支持的抽卡操作')
  const currency=op.currency
  const value=formatUnits(price,currency==='SEED'?18:6).replace(/\.0$/,'')
  const [, ,verified,count,w]=batchArgs(s,{Seed:op.args[1],USDC:op.args[1]},category,currency,value,supply,weights)
  guard(verified===String(price),'单价精度不符')
  s.batch={id:(s.batch?.id??0)+1,category,currency,price:value,supply:count,sold:0,pending:0,open:true,weights:w}
}

// Discovered from the verified Genesis contract, never from form fields.
export const drawAbi=[
  'function canStart(address player,uint8 category) view returns(bool)',
  'function game() view returns(address)',
  'function currentBatch() view returns(uint256)',
  'function renameFee() view returns(uint256)',
  'function setRenameFee(uint256 amount)',
  'event RenameFeeChanged(uint256 amount)',
  'event RenamePaid(address indexed player,uint256 indexed tokenId,uint256 fee)',
  'function characterName(uint256 tokenId) view returns(string)',
  'function renameCharacter(uint256 tokenId,string name)',
  'event CharacterRenamed(address indexed player,uint256 indexed tokenId,string name)',
  'function everEquipped(uint256 tokenId) view returns(bool)',
  'function starterPlanting(uint256 tokenId) view returns(address player,uint256 farm,uint8 crop,uint8 remaining,bool assigned)',
  'function starterRecovery(uint256 tokenId) view returns(uint64 expiresAt,uint8 pending,bool harvested,bool used)',
  'event StarterReplanted(address indexed player,uint256 indexed tokenId,uint256 indexed farm)',
  'event FirstEquipped(address indexed player,uint256 indexed tokenId)',
  'event StarterUsed(address indexed player,uint256 indexed tokenId,uint256 indexed farm,uint8 crop,uint8 remaining)',
  'function starterWeights(uint8 category) view returns(uint64[3])',
  'function starterLeft(uint8 category) view returns(uint256)',
  'function batch(uint256 id) view returns(uint8 category,address token,uint256 price,uint8 supply,uint8 sold,uint8 pending,bool open,uint64[3] weights)',
  'function setWeights(uint8 category,uint64[3] weights)',
  'function openBatch(uint8 category,address token,uint256 price,uint8 supply,uint64[3] weights)',
  'function closeBatch(uint256 id)',
  'event BatchOpened(uint256 indexed id,uint8 indexed category,address indexed token,uint256 price,uint8 supply,uint64[3] weights)',
  'event BatchClosed(uint256 indexed id)',
  'event WeightsChanged(uint8 indexed category,uint64[3] weights)',
  'event Purchased(uint256 indexed ticket,uint256 indexed batchId,address indexed player)',
  'event Reserved(uint256 indexed ticket,uint256 design)',
  'event Delivered(uint256 indexed ticket,uint256 tokenId)',
]
