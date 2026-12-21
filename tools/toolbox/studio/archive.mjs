// Static Pages adapter for the v29 Studio. The shared store commits the
// design, artwork, recipe and motion data in a single revision.
import {cleanName,editionFor,normalizeBackground,tokenFor} from './generations.mjs'
import {describe,normalize} from './model.mjs'
import {metadataFor} from './traits.mjs?v=names1'
import {frontIcon,renderSnapshot} from './snapshot.mjs'
import {packFiles} from './bundle.mjs'

export const assetKey=(generation,id)=>'GenesisCharacters/'+generation+'/'+id
const encode=value=>new TextEncoder().encode(JSON.stringify(value,null,2)+'\n')
function url(bytes,type='image/png'){
  let data=''
  for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return 'data:'+type+';base64,'+btoa(data)
}
export function asLook(item){
  const {id,generation,recipe,revision,image,sheet,rawMotion}=item
  return {...recipe,id,generation,revision,traits:recipe.attributes,archive:{image,sheet,recipe,rawMotion}}
}
export function recordsFor(store,generation){
  return editionFor(generation).tokens.flatMap(({id})=>store.history(assetKey(generation,id)).map(asLook))
}
function ensure(test,message,status=400){
  if(!test)throw Object.assign(new Error(message),{status})
}
function runtimeMotion({cell,anchor,width,height,animations}){
  const clips={}
  for(const face of ['front','left','back','right'])for(const action of ['idle','walk']){
    const key=face+'-'+action
    let length=0
    const stops=animations[key].frames.map(({x,y,durationMs})=>{
      ensure(x>=0&&y>=0&&x+cell[0]<=width&&y+cell[1]<=height&&durationMs>0,'Invalid animation frame.')
      return [x,y,length+=durationMs]
    })
    ensure(stops.length,'Missing animation.')
    clips[key]={distance:false,length,stops}
  }
  return {cell,anchor,width,height,clips}
}
export async function saveDesign(store,input,timing){
  const {generation,id,baseRevision}=input
  const edition=editionFor(generation),token=tokenFor(generation,id)
  ensure(edition&&token,'Choose a valid generation and token.')
  const previous=store.get(assetKey(generation,id))
  ensure(previous&&previous.revision===baseRevision,'A newer revision exists. Review it before saving.',409)
  const name=cleanName(input.name),backgroundColor=normalizeBackground(input.backgroundColor)
  ensure(name&&backgroundColor,'Check the name and background.')
  const components=token.fixed?{race:{code:token.code,name:token.race}}:describe(normalize(input.components))
  ensure(JSON.stringify(components)===JSON.stringify(input.components),'Check the component selection.')
  ensure(components.race.code===token.code||input.acceptedBase===true,'Review the selected race.')
  const revision=baseRevision+1
  const recipe=metadataFor(edition,token,{name,components,backgroundColor,revision,
    savedAt:new Date().toISOString(),catalogVersion:29})
  const [art,icon]=await Promise.all([renderSnapshot(components,backgroundColor,timing,token),frontIcon(components,token)])
  const rawMotion={...art.layout,filename:recipe.sprite_sheet}
  const image=url(art.portrait),sheet=url(art.sheet)
  // Only Studio-owned appearance traits are replaced. Gameplay traits and
  // the standard come from the selected design, never from its new art.
  const prior=new Set([...previous.recipe.attributes,...recipe.attributes].map(t=>t.trait_type))
  const retained=previous.metadata.attributes.filter(t=>!prior.has(t.trait_type))
  const attributes=[...recipe.attributes.slice(0,5),...retained.filter(t=>t.trait_type==='Standard'),
    ...recipe.attributes.slice(5),...retained.filter(t=>t.trait_type!=='Standard')]
  const metadata={...previous.metadata,name,description:'BlockShire · '+edition.label+' · '+name,
    image,sprite_sheet:sheet,motion:url(encode(rawMotion),'application/json'),attributes,components,
    background_color:recipe.background_color,studio:{...previous.metadata.studio,revision,catalogVersion:29}}
  const item={...previous,name,nameZh:name,image,sheet,recipe,metadata,rawMotion,
    motion:runtimeMotion(rawMotion),assets:{...previous.assets,portrait:url(icon)}}
  return asLook(await store.finalize(item,baseRevision))
}

// Reconstruct even the oldest bundles from their original bytes. Never
// re-render a historic revision against the current component library.
async function pngData(source){
  if(source.startsWith('data:image/png;base64,'))return Uint8Array.from(atob(source.split(',')[1]),c=>c.charCodeAt(0))
  const response=await fetch(source,{mode:'same-origin'})
  ensure(response.ok,'Could not load the archived artwork.')
  const bytes=new Uint8Array(await response.arrayBuffer())
  ensure(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71,'Missing PNG artwork.')
  return bytes
}
export async function zipFor({archive:{image,sheet,recipe,rawMotion}}){
  const [portraitBytes,sheetBytes]=await Promise.all([pngData(image),pngData(sheet)])
  return packFiles({[recipe.image]:portraitBytes,[recipe.sprite_sheet]:sheetBytes,
    [recipe.motion]:encode(rawMotion),[recipe.tokenId+'.json']:encode(recipe)})
}
export function fileLinks(record){
  const {archive:{image,sheet,recipe},id,generationLabel,revision}=record
  return {
    portrait:[id+'.png',image],
    sheet:[id+'-sheet.png',sheet],
    metadata:[id+'.json',url(encode(recipe),'application/json')],
    bundle:['BlockShire-'+generationLabel+'-'+id+'-r'+revision+'.zip',null]
  }
}
