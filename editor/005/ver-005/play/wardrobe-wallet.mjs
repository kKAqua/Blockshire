import {onDesigns,registered,baseSlot,validSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
// The contract, not the preview, owns the wardrobe. Always read a single
// snapshot, including the native race of every held token (also later series).
const zero=/^0x0{40}$/i
const assert=(ok,message='The dressing room could not be verified.')=>{if(!ok)throw Error(message)}
// The collection reached from the NFT must match the round's registry,
// its own parent and game references, and the independently pinned code.
async function bindInventory({c,a,provider},spec,Contract,digest,at,key,parent,getter,inverse){
  if(!spec||!c[parent]?.[getter])return null
  const address=await c[parent][getter](at)
  if(zero.test(address))return null
  const pool=await c.Genesis.wishingPool(at)
  assert(!zero.test(pool)&&!Object.values(a).some(v=>String(v).toLowerCase()===address.toLowerCase()))
  const well=new Contract(pool,['function '+getter+'() view returns(address)'],provider)
  const room=new Contract(address,spec.abi,provider)
  const [installed,collection,game,code]=await Promise.all([
    well[getter](at),room[inverse](at),room.game(at),provider.getCode(address,at.blockTag)])
  assert(installed===address&&collection===a[parent]&&game===a.Genesis&&
    code!=='0x'&&digest(code)===spec.codeHash)
  c[key]=room
  a[key]=address
  return {address,codeHash:spec.codeHash}
}
export const bindWardrobe=(...args)=>bindInventory(...args,'Apparel','GenesisCharacters','wardrobe','characters')
export const bindFurniture=(...args)=>bindInventory(...args,'Furniture','Houses','furniture','houses')
export const clothing=[1,2,3,4,5,6,7,8,9,10,11,101,102,103,104,105]
onDesigns(()=>clothing.splice(16,clothing.length,...registered(1).map(x=>x.id),...registered(2).map(x=>100+x.id)))
export function readLook(v){
  const [outfit,headwear,hair,dye,iris,bindOutfit,bindHeadwear]=v
  assert(validSlot(1,Number(outfit))&&validSlot(2,Number(headwear))&&
    validSlot(3,Number(hair))&&validSlot(4,Number(iris)),'Unknown equipment. Refresh your wardrobe.')
  assert(bindOutfit===!!outfit&&bindHeadwear===!!headwear,'Inconsistent equipment. Refresh your wardrobe.')
  return {outfit:Number(outfit),headwear:Number(headwear),hair:Number(hair),dye:Number(dye),iris:Number(iris),bindOutfit,bindHeadwear}
}
export async function readWardrobe(c,account,journey,at){
  const room=c.Apparel,ids=journey.draws?.[0]?.held
  if(!room||!ids?.length)return null
  const amounts=await room.balanceOfBatch(clothing.map(()=>account),clothing,at)
  const inventory=Object.fromEntries(clothing.map((id,i)=>[id,amounts[i]]))
  const characters=[]
  for(let n=0;n<ids.length;n+=8){
    characters.push(...await Promise.all(ids.slice(n,n+8).map(async id=>{
      const [[,race],look,issued,revision]=await Promise.all([c.GenesisCharacters.identity(id,at),
        room.look(id,at),room.issued(id,at),room.revision(id,at)])
      const hero=baseSlot(13,race)
      assert(hero>=0&&hero<13)
      return {id,hero,...(hero!==Number(race)?{race:Number(race)}:{}),name:journey.characterNames?.[id],issued,revision,...readLook(look)}
    })))
  }
  return {characters,inventory,selected:journey.draws[0].equipped??ids[0]}
}
export function wardrobePlan(character,draft){
  const {id,revision}=character
  if(!draft)return {title:'Claim starter outfit',summary:'Receive the starter set for character #'+id+
    '. All worn items transfer with the character. This cancels any in-game listing for this character.',steps:[{target:'Apparel',method:'claim',args:[BigInt(id)]}]}
  const {outfit,headwear,hair,dye,iris}=draft
  const slot=id=>id?'#'+id:'None'
  return {title:'Save character #'+id,summary:'Outfit '+slot(outfit)+' · Headwear '+slot(headwear&&headwear+100)+
    '. Worn items transfer with this character. Removed items return to your bag. Saving invalidates the in-game listing. No SEED fee.',
    steps:[{target:'Apparel',method:'save',args:[BigInt(id),[outfit,headwear,hair,dye,iris,!!outfit,!!headwear],revision]}]}
}
