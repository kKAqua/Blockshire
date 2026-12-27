// Apply extension points only inside the disposable 005 staging tree.
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'

export function patchCatalogPlayer(root){
  function change(file,imports,edits){
    const path=join(root,file==='onboarding'?'contracts/ver-004/admin':'frontend/ver-004/game',file+'.mjs')
    let src=readFileSync(path,'utf8')
    for(const [old,next] of edits){
      if(src.split(old).length!==2)throw Error('Review catalog integration in '+file+' at '+old)
      src=src.replace(old,()=>next)
    }
    writeFileSync(path,(imports?"import {"+imports+"} from './catalog-definitions.mjs'\n":'')+src)
  }
  change('onboarding','',[['identity[1]<13n','identity[1]<=255n']])
  change('session','baseSlot',[
    ["import {readConfirmedSnapshot,verifyBlock}","import {catalogReader} from './catalog-reader.mjs'\nimport {readConfirmedSnapshot,verifyBlock}"],
    ['  let closed=false','  const recipes=catalogReader(provider,Contract,{codeHash:data.designCatalog?.codeHash,game:a.Genesis,digest:keccak256})\n  let closed=false'],
    ['    closed=true','    closed=true\n    recipes.close()'],
    ['      if(change&&state&&(key===undefined||key===selected?.active)&&',
     '      const updatedCatalog=c.Furniture&&await recipes.sync(c.Furniture,at,c.Apparel)\n      if(!updatedCatalog&&change&&state&&(key===undefined||key===selected?.active)&&'],
    ['Number(journey.draws[1].equipped)<3','baseSlot(7,journey.draws[1].equipped)<3'],
  ])
  change('training','',[
    ["import {renderWardrobe,practiceWardrobe}","import {practiceDesigns} from './catalog-reader.mjs'\nimport {renderWardrobe,practiceWardrobe}"],
    ['  const wardrobe=practiceWardrobe(design)','  const wardrobe=practiceWardrobe(design)\n  const stopCatalog=practiceDesigns(wardrobe.samples)'],
    ['    stopPreview()','    stopPreview()\n    stopCatalog()'],
  ])
  change('wardrobe-wallet','onDesigns,registered,baseSlot,validSlot',[
    ['  assert(bindOutfit===!!outfit',`  assert(validSlot(1,Number(outfit))&&validSlot(2,Number(headwear))&&
    validSlot(3,Number(hair))&&validSlot(4,Number(iris)),'Unknown equipment. Refresh your wardrobe.')
  assert(bindOutfit===!!outfit`],
    ['export function readLook(v){', `onDesigns(()=>clothing.splice(16,clothing.length,...registered(1).map(x=>x.id),...registered(2).map(x=>100+x.id)))
export function readLook(v){`],
    ['return {id,hero:Number(race),name:',`const hero=baseSlot(13,race)
      assert(hero>=0&&hero<13)
      return {id,hero,...(hero!==Number(race)?{race:Number(race)}:{}),name:`],
  ])
  change('wardrobe','baseSlot,getDesign',[
    ['const fixed=c=>Number(c.hero)===10','const fixed=c=>baseSlot(13,c.hero)===10'],
    ['  for(const {id} of outfits)inventory[id]=1\n  for(const {id} of headwear)inventory[100+id]=1',`  function samples(){
    for(const {id} of outfits)inventory[id]??=1
    for(const {id} of headwear)inventory[100+id]??=1
  }
  samples()`],
    ['return {get inventory(){','return {samples,get inventory(){'],
    ['paintLook(sprite,Number(character.hero),draft,','paintLook(sprite,Number(character.race??character.hero),draft,'],
    ['species.textContent=raceNames[Number(character.hero)]',"species.textContent=(getDesign(13,character.race??character.hero)?.name??raceNames[Number(character.hero)])"],
  ])
  change('wardrobe-art','baseSlot,getDesign,originals',[
    ["import {outfits,headwear,hairStyles,hairColors,eyeColors,paintItem,colorOf}",
     "import {choices,catalogLayers,customFrame,itemFrame,tile} from './catalog-layers.mjs'\nimport {outfits as firstOutfits,headwear as firstHats,hairStyles as firstHair,hairColors,eyeColors as firstEyes,paintItem as originalItem,colorOf}"],
    ['export {outfits,headwear,hairStyles,hairColors,eyeColors,paintItem}',`export {installDesigns} from './catalog-definitions.mjs'
export {prepareFurniture} from './catalog-furniture.mjs'
export {stock} from './furniture.mjs'
export {hairColors}
export const outfits=choices(1,firstOutfits),headwear=choices(2,firstHats),
  hairStyles=choices(3,firstHair),eyeColors=choices(4,firstEyes)
export function designFrame(slot,id,dye=hairColors[2].id){
  return itemFrame(slot,id,dye,{layers,genesis,normalize,colorOf,fixedPixels})
}
export function paintItem(canvas,slot,id,dye){
  const kind={outfit:1,headwear:2,hair:3,iris:4,race:13}[slot]
  if(slot!=='iris'&&slot!=='race'&&!getDesign(kind,id))return originalItem(canvas,slot,id,dye)
  tile(canvas,designFrame(slot,id,dye))
}`],
    ['export function initialLook(hero){\n  const id=Number(hero)','export function initialLook(hero){\n  const id=baseSlot(13,hero)'],
    ['function recipe(id,look){','function recipe(id,look,race){'],
    ['  t.outfit=fitted(look.outfit,outfits.length)\n  t.hat=fitted(look.headwear,headwear.length)',`  t.extensions=catalogLayers(look,race,id===automata)
  t.outfit=fitted(baseSlot(1,look.outfit),originals[1])
  t.hat=fitted(baseSlot(2,look.headwear),originals[2])`],
    ['fitted(look.hair,hairStyles.length','fitted(baseSlot(3,look.hair),originals[3]'],
    ['fitted(look.iris,eyeColors.length','fitted(baseSlot(4,look.iris),originals[4]'],
    ['  if(id!==automata)return pixels(t,dir,phase,moving)',`  if(Object.values(t.extensions).some(Boolean))
    return customFrame(t,dir,phase,moving,layers,id===automata?fixedPixels(id,dir,phase,moving):null)
  if(id!==automata)return pixels(t,dir,phase,moving)`],
    ['const id=Number(hero),t=recipe(id,look)','const id=baseSlot(13,hero),t=recipe(id,look,hero)'],
    ['  const id=Number(hero),base=genesis.get(id)','  const id=baseSlot(13,hero),base=genesis.get(id)'],
    ['  const t=recipe(id,look),signature=JSON.stringify(t)',`  const race=baseSlot(13,look.race)===id?look.race:hero
  const t=recipe(id,look,race),signature=JSON.stringify(t)`],
    ['...motion,race:raceNames[id]','...motion,race:t.extensions.race?.name??raceNames[id]'],
    ["  const names={outfit:'Outfit',hat:'Headwear'}",`  for(const [part,entry] of Object.entries(t.extensions)){
    if(entry)selected[part]={code:part.toUpperCase()+'-'+entry.id,name:entry.name}
  }
  const names={outfit:'Outfit',hat:'Headwear'}
  if(t.extensions.race)names.race='Race'`],
    ['// Only held tokens with a matching on-chain identity supply equipment.',`// Later generations can share a rig but always have distinct saved looks.
export function characterCard(row,token){
  const id=token?.hero
  if(!row||!token||!genesis.has(id))return row
  const t=recipe(id,token,token.race)
  return dressedRow(row,id,t,cardImage(id,t,published.cast[id].color))
}

// Only held tokens with a matching on-chain identity supply equipment.`],
  ])
  change('actions','validSlot,baseSlot',[
    ['item>=1n&&item<=11n||item>=101n&&item<=105n:item>=1001n&&item<=1255n',
     'item>0n&&item<=100n&&validSlot(1,Number(item))||item>100n&&validSlot(2,Number(item-100n)):item>1000n&&validSlot(5,Number(item-1000n))'],
    ['(id&0xffffffffn)<=2n','baseSlot(7,id&0xffffffffn)<=2'],
    ['(args[0]&0xffffffffn)<=2n','baseSlot(7,args[0]&0xffffffffn)<=2'],
    ['type=Number(house&0xffffffffn)','type=baseSlot(7,house&0xffffffffn)'],
    ['if(!id||(x>=768','if(!id||!validSlot(5,id)||(x>=768'],
    ['[1,17,33].includes(id)','[1,17,33].includes(baseSlot(5,id))'],
    ['range(outfit,11)&&range(hat,5)&&range(hair,11)&&range(dye,0xffffff)&&range(iris,8)',
     'validSlot(1,outfit)&&validSlot(2,hat)&&validSlot(3,hair)&&range(dye,0xffffff)&&validSlot(4,iris)'],
  ])
  change('boutique-catalog','baseSlot',[
    ['outfitPrices[id-1]','outfitPrices[baseSlot(1,id)-1]'],
    ['hatPrices[id-1]','hatPrices[baseSlot(2,id)-1]'],
  ])
  change('boutiques','',[
    ['const catalog=shopItems(outfits,headwear)',''],
    ['items=catalog.filter','items=shopItems(outfits,headwear).filter'],
    ['item.id%100','item.id>100?item.id-100:item.id'],
  ])
  change('furniture','onDesigns,registered,baseSlot',[
    ["const url=new URL('./furniture-items/'+name+'.png',import.meta.url)",
     "if(typeof name==='number'&&!import.meta.url.startsWith('file:'))return new URL('../../nft/Furniture/images/'+name+'.png',import.meta.url).href\n  const url=new URL('./furniture-items/'+name+'.png',import.meta.url)"],
    ['export const stock=id=>FURNITURE[id-1]',`onDesigns(()=>{
  FURNITURE.splice(64,FURNITURE.length,...registered(5).map(({id,base,name,angles})=>{
    const template=FURNITURE[base-1]
    // sku indexes the original atlas and physical sockets. id is always
    // the new inventory slot and is the only number written into a layout.
    return {...template,id,name,angles,art:angles?.[0]??template.art}
  }))
})
export const stock=id=>FURNITURE.find(row=>row.id===Number(id))`],
    ['  const turn=direction(p),i=p.sku-1','  const turn=direction(p),i=p.sku-1\n  if(p.angles)return {...p,turn,flip:!!(turn&1),art:p.angles[turn],crop:null}'],
    ['bedroom(Number(token)%2**32)','bedroom(baseSlot(7,Number(token)%2**32))'],
  ])
  change('decorate','',[
    ['1000+p.sku','1000+p.id'],
    ['b.dataset.sku=p.sku','b.dataset.sku=p.id'],
  ])
  change('sale-lock','baseSlot',[['(id&0xffffffffn)<=2n','baseSlot(7,id&0xffffffffn)<=2']])
  change('interior','baseSlot',[['const design=Number(BigInt(token)&0xffffffffn)','const design=baseSlot(7,BigInt(token)&0xffffffffn)']])
  change('vitality','baseSlot',[
    ["'room-2-3'][house%2**32]","'room-2-3'][baseSlot(7,house%2**32)]"],
    ["'Bough Bedroom'][house%2**32]","'Bough Bedroom'][baseSlot(7,house%2**32)]"],
  ])
  change('first-equip','baseSlot',[
    ['const property=id=>','const property=(id,kind)=>'],
    ['(id&0xffffffffn)<3n','baseSlot(kind,id&0xffffffffn)<3'],
    ['property(e.mintedToken)','property(e.mintedToken,e.pool===1?7:8)'],
    ['property(draws[i].tokenId)&&draws[i].tokenId<3n','property(draws[i].tokenId,i===1?7:8)&&draws[i].tokenId<2n**32n'],
    ['property(args[0])&&property(args[1])','property(args[0],8)&&property(args[1],7)'],
    ['property(replacement.args[0])','property(replacement.args[0],8)'],
    ['args.every(property)','property(args[0],8)&&property(args[1],7)'],
    ['!property(args[0])||edit','!property(args[0],7)||edit'],
  ])
  // Studio's compositing pass also supplies the original scene sprites.
  // Keep those sprites intact while retaining the canonical cover on cards.
  change('design','',[
    ['    const update=updates.get(key)',`    const update=updates.get(key)
    if(row.image===new URL('../../nft/'+row.collection+'/images/'+row.id+'.png',import.meta.url).href&&
       !(raster(revisions.get(key)?.image)&&update?.image===revisions.get(key).image)){
      art['studio/'+key+'/image']=row.image
      return {...row,...update,image:row.image}
    }`],
  ])
  change('game','baseSlot,propertyRows',[
    ['const hero=activeOutfit(s)?.hero??s.journey.characterProfiles?.[token]?.race??token',
     'const hero=activeOutfit(s)?.hero??baseSlot(13,s.journey.characterProfiles?.[token]?.race??token)'],
    ['return [hero,house<3?house:0,region]','const type=baseSlot(7,house)\n  return [hero,type<3?type:0,region]'],
    ['const verified=withGenesisCards(baseDesign,s.journey.wardrobe)',
     'const verified=withGenesisCards({...baseDesign,rows:propertyRows(baseDesign.rows)},s.journey.wardrobe)'],
  ])
  change('farm-wallet','propertyRows',[
    ['  if(!c.FarmRoster||!farms)return','  if(!c.FarmRoster||!farms)return\n  rows=propertyRows(rows)'],
  ])
  change('draw/pools','',[
    ['export function cardFor(rows,kind,id){',"import {getDesign} from '../catalog-definitions.mjs'\nexport function cardFor(rows,kind,id){"],
    ['||id>=pool.count)return null','||id>=pool.count&&!(kind&&getDesign(6+kind,id)))return null'],
    ['id>=pools[e.pool].count)','id>=pools[e.pool].count&&!getDesign(6+e.pool,id))'],
  ])
  change('album','baseSlot',[
    ['function estateTraits(kind,id){\n  const i=Number(id)','function estateTraits(kind,id){\n  const i=kind===1||kind===2?baseSlot(kind+6,id):Number(id)'],
  ])
  change('live-traits','getDesign',[
    ['generation=card.character?.generation??1',`generation=card.character?.generation??
    ((card.kind===1||card.kind===2)&&getDesign(card.kind+6,id)?
      Number((await c.Homestead.propertyInfo(card.kind,id,at))[1]):1)`],
  ])
  change('market','characterDesign,getDesign,baseSlot,petURL',[
    ["import {characterTransfer}", "import {characterCard} from './wardrobe-art.mjs'\nimport {readLook} from './wardrobe-wallet.mjs'\nimport {characterTransfer}"],
    [`  const row = (unique(key) && !traits) || (traits && traits.generation !== 1n) ? null :
    ctx.rows.find(r => r.collection === key && String(r.id) === String(design))`,
     `  const row=unique(key)&&!traits?null:listingRow(ctx,key,id,design,traits)`],
    ['function item(ctx,key,id,traits) {',`function listingRow(ctx,key,id,design,traits){
  const generation=traits?.generation
  const find=slot=>ctx.rows.find(r=>r.collection===key&&String(r.id)===String(slot))
  if(key==='Wildlife'&&generation){
    const entry=generation===1n?find(design):getDesign(9,(BigInt(generation)<<32n)|BigInt(design))
    return {name:entry?.name,image:petURL(ctx.a.Wildlife,id)??entry?.image}
  }
  if(!generation||generation===1n)return find(design)
  if(key==='GenesisCharacters'){
    const entry=characterDesign({generation,design})
    if(!entry)return
    return {name:entry.name}
  }
  return find(design)
}
async function listingPortrait(ctx,key,order){
  const {c,provider}=ctx
  if(key!=='GenesisCharacters'||!c.Apparel||!provider)
    return item(ctx,key,order.tokenId,await c.Genesis.assetTraits(order.asset,order.tokenId))
  const at={blockTag:await provider.getBlockNumber()}
  const [traits,look]=await Promise.all([
    c.Genesis.assetTraits(order.asset,order.tokenId,at),c.Apparel.look(order.tokenId,at)])
  const hero=baseSlot(13,traits.variant)
  const row=ctx.rows.find(r=>r.collection===key&&Number(r.id)===hero)
  const card=characterCard(row,{hero,race:Number(traits.variant),...readLook(look)})
  return {...item(ctx,key,order.tokenId,traits),image:card?.image}
}
function item(ctx,key,id,traits) {`],
    ['portraits.push(c.Genesis.assetTraits(order.asset,order.tokenId).then(traits=>{','portraits.push(listingPortrait(ctx,key,order).then(listed=>{'],
    ['product(header,item(ctx,key,order.tokenId,traits))','product(header,listed)'],
  ])
  change('panels','baseSlot,characterDesign',[
    ['const groups=[', "import {characterCard} from './wardrobe-art.mjs'\nconst groups=["],
    ['      const art=find(rows,groups[e.pool],profile?.race??id)',`      const template=find(rows,groups[e.pool],profile?baseSlot(13,profile.race):id)
      const token=e.pool===0&&s.journey.wardrobe?.characters.find(c=>c.id===id)
      const art=token?characterCard(template,token):template`],
    ["name:alias||'Character #'+id","name:alias||characterDesign(profile)?.name||'Character #'+id"],
  ])
  change('plaza-profile','baseSlot,characterDesign',[
    ['const hero=characterProfile?.race??Number(gear.character),house=Number(gear.house),farm=Number(gear.farm)',
     'const hero=baseSlot(13,characterProfile?.race??gear.character),house=baseSlot(7,gear.house),farm=baseSlot(8,gear.farm)'],
    ['Number(token&0xffffffffn)===house','baseSlot(7,token&0xffffffffn)===house'],
    ['{look:readLook(appearance)}','{look:{...readLook(appearance),...(characterProfile.race>12?{race:characterProfile.race}:{})}}'],
    ['name:p.name||(p.characterProfile?.generation>1?', 'name:p.name||characterDesign(p.characterProfile)?.name||(p.characterProfile?.generation>1?'],
  ])
  change('plaza','baseSlot',[
    ['displayPeer(id,Number(identity[1]),readLook(look))',
     'displayPeer(id,baseSlot(13,identity[1]),{...readLook(look),race:Number(identity[1])})'],
  ])
  change('plaza-network','validSlot',[
    ['integer(hair,11)','validSlot(3,hair)'],
    ['integer(iris,8)','validSlot(4,iris)'],
    ['integer(outfit,11)&&integer(headwear,5)','validSlot(1,outfit)&&validSlot(2,headwear)'],
  ])
}
