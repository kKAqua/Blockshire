// The catalog key selects graphics and rules only. An instance number comes
// from the verified wallet, an exact mint receipt or a verified public profile.
import {baseSlot,characterDesign} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'

const valid=n=>typeof n==='bigint'&&n>=0n&&n<1n<<256n
const sorted=ids=>[...new Set(ids.filter(valid))].sort((a,b)=>a<b?-1:a>b?1:0)
const collections=['GenesisCharacters','Houses','Farms']

export function drawCopies(entry,id){
  if(!valid(id)||!entry?.held?.includes(id))return []
  if(entry.pool===0)return [id]
  return sorted((entry.tokens??[]).filter(token=>entry.designs?.[token]===id))
}

// A reserved design has no minted ID. A transferred award can share its
// artwork with another item still in the wallet. Never substitute that item.
export function drawToken(entry,id,selected){
  const ids=drawCopies(entry,id)
  if(selected!=null)return ids.includes(selected)?selected:undefined
  if(entry?.tokenId===id&&entry.state>=3){
    const awarded=entry.pool===0?id:entry.mintedToken
    return entry.state===4&&!entry.transferred&&ids.includes(awarded)?awarded:undefined
  }
  if(entry?.equipped===id&&ids.includes(entry.equippedToken))return entry.equippedToken
  if(ids.length===1)return ids[0]
}

export function packHoldings(entries,pools,practice){
  return entries.flatMap(({e,v})=>e.held.filter(id=>id<pools[e.pool].count).flatMap(id=>{
    const copies=practice?[undefined]:drawCopies(e,id)
    return copies.map(token=>{
      const wrapped=v.canOpen&&e.tokenId===id&&(practice||e.pool===0||e.mintedToken===token)
      return {e,id,token,wrapped}
    })
  })).filter(({e,wrapped})=>!e.bundled||!wrapped)
}

export const suffix=token=>valid(token)?' #'+token:''
export const caption=card=>(card.edition??'Genesis '+card.category)+(valid(card.tokenId)?' · #'+card.tokenId:'')
export function tokenTraits(token,traits){
  const result=valid(token)?[['Token ID',String(token)]]:[]
  for(const [label,value] of traits){
    const key=String(label).toLowerCase().replace(/[\s_-]/g,'')
    if(['tokenid','designid','variantid'].includes(key))continue
    if((key==='design'||key==='variant')&&/^#?\d+$/.test(String(value)))continue
    result.push([label,value])
  }
  return result
}

export function walletRows(catalog,state){
  const {draws=[],characterProfiles={},characterNames={}}=state?.journey??{}
  const pets=state?.ranch?.pets??[]
  const entries=collections.map((_,i)=>draws.find(e=>e.pool===i))
  const rows=catalog.flatMap(source=>{
    const row={...source,tokenId:undefined}
    const pool=collections.indexOf(row.collection)
    if(pool<0&&row.collection!=='Wildlife')return [row]
    const id=BigInt(row.id)
    if(pool===0)row.name=characterNames[id]||row.name
    const copies=pool>=0?drawCopies(entries[pool],id):
      sorted(pets.filter(p=>Number(p.generation)===1&&String(p.design)===String(id)).map(p=>p.id))
    if(!copies.length)return [row]
    return copies.map(tokenId=>({...row,tokenId,
      pet:pool===-1?pets.find(p=>p.id===tokenId):undefined}))
  })
  // Later characters and pets reuse an existing sprite, never its number.
  for(const tokenId of sorted(entries[0]?.held??[])){
    const profile=characterProfiles[tokenId]
    if(!profile||profile.generation<2||rows.some(r=>r.collection===collections[0]&&r.tokenId===tokenId))continue
    const sprite=catalog.find(r=>r.collection===collections[0]&&Number(r.id)===baseSlot(13,profile.race))
    if(sprite)rows.push({...sprite,id:String(tokenId),tokenId,character:{...profile,id:tokenId},
      name:characterNames[tokenId]||characterDesign(profile)?.name||'Character',metadata:undefined,visualTraits:[]})
  }
  for(const pet of pets){
    if(!(pet.generation>1)||!valid(pet.id))continue
    const sprite=catalog.find(r=>r.collection==='Wildlife'&&Number(r.id)===pet.species)
    if(sprite)rows.push({...sprite,pet,tokenId:pet.id,name:pet.name||sprite.name,metadata:undefined})
  }
  return rows
}

export function petTraits(pet){
  if(!pet?.traits)return []
  const t=pet.traits
  const rows=[['Gender',t.gender],['Personality',t.personality],['Size',t.size],
    ['Color',t.color],['Mutation',t.shimmer?'Shimmer':'None'],['Potential',t.potential],
    ['Talent value',(t.talentValue/1000).toFixed(3)],['Effects',pet.effects]]
  if(pet.serial!=null)rows.unshift(['Serial number','#'+pet.serial])
  return rows.filter(([,value])=>value!=null)
}
