import {installDesigns,originals} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {prepareFurniture} from './catalog-furniture.mjs?v=d04b8ba9a86d74f4'

const link=['function catalog() view returns(address)']
const abi=['function game() view returns(address)','function counts() view returns(uint256[13])',
  'function idAt(uint8,uint256) view returns(uint256)',
  'function item(uint8,uint256) view returns(uint16,string,bytes)']

// The verified Furniture contract pins the catalog. No URL, storage key,
// wallet suggestion or third-party indexer can select a live definition.
export function catalogReader(provider,Contract,{codeHash,game,digest}){
  let pinned,closed=false
  const close=()=>{
    closed=true
    installDesigns([])
  }
  async function sync(room,at,apparel){
    const address=await new Contract(room.target,link,provider).catalog(at)
    const source=new Contract(address,abi,provider)
    if(!pinned||pinned.address!==address){
      const [code,parent,closet]=await Promise.all([provider.getCode(address,at.blockTag),
        source.game(at),new Contract(apparel.target,link,provider).catalog(at)])
      if(!codeHash||code==='0x'||digest(code)!==codeHash||parent!==game||closet!==address)
        throw Error('The design catalog does not match this round.')
    }
    const counts=Array.from(await source.counts(at),Number)
    if(counts.length!==13||counts.some((n,i)=>!Number.isSafeInteger(n)||n<(i<4?originals[i+1]:0)))
      throw Error('Invalid design catalog counts.')
    // Reuse append-only entries only while their snapshot is canonical.
    const prior=pinned&&pinned.address===address&&pinned.number<=at.blockTag&&
      pinned.counts.every((n,i)=>n<=counts[i])&&
      (!pinned.rows.length||(await provider.getBlock(pinned.number))?.hash===pinned.hash)?pinned:null
    if(prior&&prior.counts.every((n,i)=>n===counts[i]))return false
    const before=(await provider.getBlock(at.blockTag))?.hash
    const rows=prior?.rows.slice()??[]
    for(let i=0;i<counts.length;i++){
      const kind=i+1
      for(let j=prior?.counts[i]??(kind<=4?originals[kind]:0);j<counts[i];j+=8){
        rows.push(...await Promise.all(Array.from({length:Math.min(8,counts[i]-j)},async(_,k)=>{
          const id=await source.idAt(kind,j+k,at)
          const [base,name,pixels]=await source.item(kind,id,at)
          return {kind,id:String(id),base:Number(base),name,pixels}
        })))
      }
    }
    const ready=await prepareFurniture(rows)
    const hash=(await provider.getBlock(at.blockTag))?.hash
    if(closed||!hash||hash!==before)throw Error('Catalog snapshot unavailable. Reconnect your wallet.')
    installDesigns(ready)
    pinned={rows:ready,address,counts,number:at.blockTag,hash}
    return true
  }
  return {sync,close}
}

// The practice entry point is the only caller. A bad or unfinished draft
// cannot replace the last valid set, and exiting practice clears all rows.
export function practiceDesigns(changed,host=window){
  const key='blockshire:ver-005-dev:catalog:v1'
  let revision=0
  async function refresh(event){
    if(event?.type==='storage'&&event.key!==key&&event.key!==null)return
    const stamp=++revision
    try{
      const rows=JSON.parse(host.localStorage.getItem(key)||'[]')
      const ready=await prepareFurniture(rows)
      if(stamp!==revision)return
      installDesigns(ready)
      changed()
    }catch(error){console.warn('Cannot load local Studio designs.',error)}
  }
  host.addEventListener('storage',refresh)
  host.addEventListener('blockshire:catalog',refresh)
  refresh()
  return ()=>{
    revision++
    host.removeEventListener('storage',refresh)
    host.removeEventListener('blockshire:catalog',refresh)
    installDesigns([])
  }
}
