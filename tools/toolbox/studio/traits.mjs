// The studio stores the design separately from any future mint or chain update.
import {backgroundOf} from './generations.mjs'
const entries=[
 ['race','Race'],['gender','Gender'],['skin','Skin Tone'],['hair','Hairstyle'],
 ['dye','Hair Color'],['eyes','Eyes'],['mouth','Mouth'],['iris','Eye Color'],
 ['outfit','Outfit'],['hat','Headwear']
]
export function designTraits(components){
 return entries.flatMap(([k,label])=>{
   const item=components[k]
   if(!item && (k!=='hat'&&k!=='outfit'||!components.gender))return []
   const trait={trait_type:label,value:item?.name??'None'}
   return k==='dye'&&item.hex?[trait,{trait_type:'Hair Color Hex',value:item.hex}]:[trait]
 })
}
// Defaults describe a newly minted token. A saved override consumes the
// naming right even if it has exactly the same spelling as the design.
export function identityTraits(original,everEquipped=false,override=''){
 if(typeof override!=='string'||(override&&!/^[A-Za-z0-9]{1,10}$/.test(override)))
   throw Error('Use 1–10 English letters or digits without spaces.')
 const renamed=override!==''
 return [
   ['Ever Equipped',everEquipped||renamed?'Yes':'No'],
   ['Character Name',override||original],
   ['Renamed',renamed?'Yes':'No'],
   ['Name Status',renamed?'Named':'Unnamed'],
   ['Free Renames Remaining',renamed?0:1],
 ].map(([trait_type,value])=>({trait_type,value}))
}
export function metadataFor(edition,token,look){
 const id=String(token.id),components=look.components
 const backgroundColor=backgroundOf(token,look)
 const attributes=[
   {trait_type:'Generation',value:edition.label},
   {trait_type:'Generation ID',value:edition.id},
   {trait_type:'Design ID',value:id},
   {trait_type:'Category',value:'Character'},
   {trait_type:'Variant',value:String(token.variant)},
   {trait_type:'Background Color',value:backgroundColor},
   ...designTraits(components),
   ...identityTraits(look.name||edition.label+' #'+id)
 ]
 return {name:look.name||edition.label+' #'+id,collection:'BlockShire',generation:edition.id,generationLabel:edition.label,
   tokenId:token.id,revision:look.revision,savedAt:look.savedAt,catalogVersion:look.catalogVersion,
   image:id+'.png',sprite_sheet:id+'-sheet.png',motion:id+'-motion.json',
   backgroundColor,background_color:backgroundColor.slice(1),attributes,components,
   parts:Object.entries(components).map(([category,part])=>({category,...part})),
   ...(token.code!==components.race.code?{plannedRace:token.race}:{}),
   ...(token.fixed?{fixed:true}:{})}
}
