// The same file is shipped to Dashboard and game. Never accept an endpoint
// from map data, an operating preview, a query string or browser storage.
export const unlockHash='0x9a4c7f8c4d6250967d0bb2892d9ab246258b16663c3ea72262ebe70a0dd81bea'
export const unlockAbi=[
  'function home() view returns(address)',
  'function owner() view returns(address)',
  'function count() view returns(uint32)',
  'function idOf(string key) view returns(uint32)',
  'function get(uint32 id) view returns(tuple(uint32 id,string key,string title,uint8 kind,uint8 scope,uint32 prerequisite,uint128 price,bool open,uint32 revision))',
  'function hasAccess(uint32 id,address player,uint256 farm) view returns(bool)',
  'function applicable(uint32 id,address player,uint256 farm) view returns(bool)',
  'function requireAccess(string key,address player,uint256 farm) view',
  'function purchase(uint32 id,uint256 farm,uint128 expectedPrice,uint32 expectedRevision)',
  'function create(string key,string title,uint8 kind,uint8 scope,uint32 prerequisite,uint128 price,bool open) returns(uint32)',
  'function setTerms(uint32 id,uint128 price,bool open,uint32 expectedRevision)',
  'function grant(uint32 id,address player,uint256 farm,uint32 expectedRevision)',
  'event Created(uint32 indexed id,string key,string title,uint8 kind,uint8 scope,uint32 prerequisite,uint128 price,bool open)',
  'event TermsChanged(uint32 indexed id,uint128 price,bool open,uint32 revision)',
  'event Unlocked(uint32 indexed id,address indexed player,uint256 indexed farm,address operator,uint128 paid,uint32 revision,bool granted)'
]
export const routeKeys=['plains-bridge','coast-skiff','highlands-bridge']
export async function bindUnlocks({Homestead:home},at,Contract,keccak256){
  if(!home?.unlockCatalog)return null
  const address=await home.unlockCatalog(at)
  if(/^0x0{40}$/i.test(address))return null
  const provider=home.runner
  const book=new Contract(address,unlockAbi,provider)
  const [source,code]=await Promise.all([book.home(at),provider.getCode(address,at.blockTag)])
  if(source!==home.target||code==='0x'||keccak256(code)!==unlockHash)
    throw Error('Unlock catalog does not match this round.')
  return book
}

export const pageSize=12
export async function readUnlockPage(contract,page,at){
  const total=Number(await contract.count(at))
  const pages=Math.max(1,Math.ceil(total/pageSize))
  if(!Number.isSafeInteger(page)||page<0||page>=pages)throw Error('Invalid unlock page.')
  const first=page*pageSize+1
  const items=await Promise.all(Array.from({length:Math.min(pageSize,total-first+1)},async(_,i)=>{
    const item=await contract.get(first+i,at)
    if(item.id!==BigInt(first+i)||item.revision<1n||(first+i<=3&&item.key!==routeKeys[first+i-1]))
      throw Error('Unexpected unlock record.')
    return item
  }))
  return {items,total,pages}
}

const seed=10n**18n
export function parsePrice(value){
  if(typeof value==='string'&&/^(0|[1-9][0-9]{0,20})(\.[0-9]{1,18})?$/.test(value)){
    const [whole,part='']=value.split('.')
    const wei=BigInt(whole)*seed+BigInt(part.padEnd(18,'0'))
    if(wei<2n**128n)return wei
  }
  throw Error('请输入有效的 SEED 价格，最多 18 位小数。')
}

export function formatPrice(wei){
  const value=BigInt(wei)
  const part=String(value%seed).padStart(18,'0').replace(/0+$/,'')
  return String(value/seed)+(part?'.'+part:'')
}
