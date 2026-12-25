// Public pricing suggestions. Neither the wallet nor the admin signer accepts
// these as chain quotes. A listing always starts closed on the Wardrobe.
import {FURNITURE} from './furniture.mjs?v=365fa87df8d7a506'
const outfitPrices=[36,36,36,72,144,144,144,72,72,72,72]
const hatPrices=[24,12,24,48,12]
export function shopItems(outfits,headwear){
  const rows=[
    ...outfits.map(({id,name})=>({id,name,kind:'Outfit',price:outfitPrices[id-1]})),
    ...headwear.map(({id,name})=>({id:100+id,name,kind:'Headwear',price:hatPrices[id-1]})),
    ...FURNITURE.map(({id,name,kind,price,art})=>({id:1000+id,name,kind,price,art})),
  ]
  if(new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>!Number.isInteger(r.price)||r.price<1||
    r.price>240000||!r.name||!Number.isInteger(r.id)||r.id>1255||r.id<1))throw Error('Invalid published shop catalog.')
  return rows
}
export function listing([price,cap,sold,active]){
  return {price:Number(price),cap:Number(cap),sold:Number(sold),active:active===true}
}
export const orderable=offer=>offer?.active===true&&Number.isInteger(offer.price)&&offer.price>0&&offer.price<=240000&&
  Number.isInteger(offer.cap)&&offer.cap<=4294967295&&Number.isInteger(offer.sold)&&offer.sold>=0&&offer.sold<offer.cap

const unit=10n**18n
const expired=()=>Error('Offer changed. Refresh the shop before buying.')
export async function purchasePlan({c,a,account,provider},item,offer){
  const {id,name}=item
  if(!orderable(offer)||!a.Wardrobe||!c.Wardrobe)throw expired()
  const token=BigInt(id),price=BigInt(offer.price),cost=price*unit
  const check=async()=>{
    const at={blockTag:await provider.getBlockNumber()}
    const [terms,funds,allowance]=await Promise.all([
      c.Wardrobe.listings(token,at),c.Seed.balanceOf(account,at),c.Seed.allowance(account,a.Wardrobe,at)])
    if(!orderable(listing(terms))||terms[0]!==price)throw expired()
    if(funds<cost)throw Error('Not enough SEED.')
    return allowance<cost
  }
  const grant=await check()
  const steps=grant?[{target:'Seed',method:'approve',args:[a.Wardrobe,cost]}]:[]
  steps.push({target:'Wardrobe',method:'buy',args:[token,price]})
  return {title:'Mint '+name,summary:'One ERC-1155 #'+id+' · Pay '+price+' SEED to the game treasury. No gameplay bonus.',
    steps,validate:async()=>{if(await check()!==grant)throw expired()}}
}

// The session owns demo quantities. They do not become chain balances and
// purchasing in practice never mutates an Editor offer or its circulation.
export function practiceOffer(demo,item){
  const {state,bridge}=demo
  const offer=bridge?.read('boutique',String(item.id))
  const used=state.shopPurchased?.[item.id]??0
  return offer?{...offer,sold:offer.sold+used}:
    {price:item.price,cap:999,sold:used,active:true,sample:true}
}
export function practicePurchase(demo,item,quoted){
  const {state,wardrobe}=demo,offer=practiceOffer(demo,item)
  if(!orderable(offer)||quoted.price!==offer.price||offer.sample!==quoted.sample)throw expired()
  if(!Number.isFinite(state.seed)||state.seed<offer.price)throw Error('Not enough practice SEED.')
  if(item.id>1000){
    const id=item.id-1000
    state.furniture??={}
    state.furniture[id]=(state.furniture[id]??0)+1
  }else wardrobe.acquire(item.id)
  state.shopPurchased??={}
  state.shopPurchased[item.id]=(state.shopPurchased[item.id]??0)+1
  state.seed-=offer.price
  if(Number.isFinite(state.market?.ops))state.market.ops+=offer.price
  state.shopReceipts=(state.shopReceipts??0)+offer.price
}
