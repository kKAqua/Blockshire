// Farm #6100 is a crafted ERC-1155, kept separate from the 27 commodity pools,
// the four raw foods and the five meals. It shares only the wallet's two bars.
import {nowSeconds,projected,restorePoints,readVitals} from './vitality.mjs?v=59168fbcf837e261'

export const beerId=6100
export const beerDefaults=Object.freeze([3,12,12,1800])
export const beerAbi=[
  'function beerRules() view returns(uint16,uint16,uint16,uint32,uint64)',
  'function nextDrink(address) view returns(uint256)',
  'function brew(uint256,uint64)',
  'function drinkBeer(uint64)'
]
const check=(ok,reason='Refresh the Wheat Beer recipe.')=>{if(!ok)throw Error(reason)}
const positive=(n,max)=>Number.isSafeInteger(n)&&n>=1&&n<=max
export function validBeer(r){
  return Array.isArray(r)&&r.length===4&&r.every(n=>Number.isSafeInteger(n)&&n>=0)&&
    positive(r[0],100)&&r[1]<=1000&&r[2]<=1000&&r[1]+r[2]>0&&r[3]<=86400
}
export function updateBeer(beer,rules=beerDefaults){
  check(validBeer(rules))
  if(!beer.rules?.every((n,i)=>n===rules[i])){
    beer.rules=[...rules]
    beer.revision=(beer.revision??0)+1
  }
}
export function practiceBeer(rules){
  const beer={units:0,next:0,brewed:0,drunk:0}
  updateBeer(beer,validBeer(rules)?rules:beerDefaults)
  return beer
}
export const beerTime=seconds=>seconds===0?'None':seconds%3600===0?seconds/3600+' hr':
  seconds%60===0?seconds/60+' min':Math.floor(seconds/60)?Math.floor(seconds/60)+' min '+seconds%60+' s':seconds+' s'
export const beerBenefits=([,satiety,stamina])=>[
  stamina&&'+'+stamina+' stamina',satiety&&'+'+satiety+' satiety'
].filter(Boolean).join(' · ')
export const beerTraits=([wheat,satiety,stamina,seconds])=>[
  ['Recipe',wheat+' × Wheat'],['Stamina',String(stamina)],['Satiety',String(satiety)],['Drink cooldown',beerTime(seconds)]
]
export function drinkBlock(beer,v,now=nowSeconds()){
  if(!beer?.units)return 'No Wheat Beer in your bag.'
  if(!v)return 'Enter an equipped farm first.'
  if(beer.next>now)return 'Ready in '+beerTime(beer.next-now)
  if(!(beer.rules[1]&&v.satiety<v.rules[1]*100||beer.rules[2]&&v.stamina<v.rules[0]*100))
    return 'No recovery needed.'
  return ''
}
export function brewWheat(s,n,revision){
  const b=s.beer
  check(s.character!=null&&s.canPlay!==false,'Equip a character, farm and house.')
  check(b.revision===revision)
  check(positive(n,100),'Brew between 1 and 100 cups.')
  const cost=n*b.rules[0]
  check(s.wheat>=cost,'Bring more wheat from your bag.')
  s.wheat-=cost
  b.units+=n
  b.brewed+=n
  return 'Brewed '+n+' × Wheat Beer with '+cost+' wheat. Drink or list it from your bag.'
}
export function drinkBeer(s,revision,now=nowSeconds()){
  const b=s.beer
  check(s.character!=null&&s.canPlay!==false,'Equip a character, farm and house.')
  check(b.revision===revision)
  const reason=drinkBlock(b,projected(s.vitals,now),now)
  check(!reason,reason)
  restorePoints(s.vitals,b.rules[1],b.rules[2],now)
  b.units--
  b.drunk++
  b.next=now+b.rules[3]
  // Consumption changes the seller's ERC-1155 outflow counter on chain.
  delete b.sale
  return 'Drank 1 Wheat Beer.'
}

export async function readBeer(c,account,at){
  if(!c.Village?.beerRules)return null
  let terms
  try{terms=await c.Village.beerRules(at)}
  catch(error){
    if(['CALL_EXCEPTION','BAD_DATA'].includes(error.code))return null
    throw error
  }
  const rules=Array.from(terms.slice(0,4),Number),revision=terms[4]
  check(validBeer(rules)&&typeof revision==='bigint'&&revision>0n&&revision<1n<<64n)
  const [units,deadline]=await Promise.all([
    c.Farm.balanceOf(account,beerId,at),c.Village.nextDrink(account,at)
  ])
  check(typeof units==='bigint'&&units>=0n&&typeof deadline==='bigint'&&deadline>=0n&&Number.isSafeInteger(Number(deadline)))
  return {rules,revision,units,next:Number(deadline)}
}

// Check the rules, service and wallet at the same block before each signature.
// No ERC-1155 operator permission is needed for brewing or drinking.
export async function beerPlan(ctx,shown,method,n=1){
  const {c,account,provider}=ctx,brew=method==='brew'
  check(shown&&validBeer(shown.rules)&&(brew?positive(n,100):method==='drinkBeer'&&n===1))
  const cost=shown.rules[0]*n
  const validate=async()=>{
    if(!brew)check(ctx.heldItem?.()===beerId,'Select Wheat Beer in the hotbar.')
    const at={blockTag:await provider.getBlockNumber()}
    const [b,active,playing,stock]=await Promise.all([
      readBeer(c,account,at),c.Genesis.active(account,at),c.Homestead.canPlay(account,at),
      brew?c.Farm.balanceOf(account,4000,at):readVitals(c,account,at),
      c.Genesis.checkOpen(4,at),brew&&c.NpcBoard.requireService(1,7,0,at)
    ])
    check(active&&playing,'Equip a character, farm and house.')
    check(b&&b.revision===shown.revision&&b.rules.every((x,i)=>x===shown.rules[i]))
    if(brew)check(stock>=BigInt(cost),'Not enough wheat. Check your bag.')
    else{
      check(ctx.heldItem?.()===beerId,'Select Wheat Beer in the hotbar.')
      const reason=drinkBlock(b,stock)
      check(!reason,reason)
    }
  }
  await validate()
  const [,satiety,stamina,cooldown]=shown.rules
  return {title:brew?'Brew Wheat Beer':'Drink Wheat Beer',
    summary:(brew?'Consume '+cost+' wheat to receive '+n+' × Wheat Beer in your bag. No SEED fee.':
      'Consume 1 Wheat Beer. Recover up to '+stamina+' stamina and '+satiety+' satiety. This wakes you up.'+
      (cooldown?' Drink again in '+beerTime(cooldown)+'.':''))+
      ' Spending an item cancels its outstanding player listing.',
    steps:[{target:'Village',method,args:brew?[BigInt(n),shown.revision]:[shown.revision]}],validate}
}
