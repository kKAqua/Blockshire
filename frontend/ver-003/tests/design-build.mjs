// Run in the repository, with a matching copy of the published Editor + Studio.
// node tests/design-build.mjs editor/app.html toolbox/catalog.js [BlockShire-Scenes.json]
// node tests/design-build.mjs --patch BlockShire-Scenes.json
// Review the generated diff before publishing. No imported file is executed.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {existsSync} from 'node:fs'

const root=['../game/', '../ver-003/play/'].map(dir=>new URL(dir,import.meta.url)).find(dir=>existsSync(new URL('design.mjs',dir)))
if(!root)throw Error('Cannot locate game design files')
const {cleanProject}=await import(new URL('design.mjs',root))
const {applyChanges}=await import(new URL('design/changes.mjs',root))
const {default:current}=await import(new URL('design/published.mjs',root))
const allowed=new Set(['Background Color','Race','Gender','Skin Tone','Hairstyle','Hair Color','Hair Color Hex','Eyes','Mouth','Eye Color','Outfit','Headwear','Species','Rarity','Origin','Climate'])
const header='// Snapshot of the published Editor and Studio. Rebuild with tests/design-build.mjs.\nexport default '
const cards='// Inline Wildlife card art from the Studio catalog.\nexport default '
const read=path=>readFileSync(path,'utf8')
function build(editor,studio){
  const html=read(editor),code=read(studio)
  const {cast,paths,previous,latest,marketActors,files}=JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1])
  const project=JSON.parse(html.match(/id="seed">([\s\S]*?)<\/script>/)[1])
  const items=JSON.parse(code.slice(code.indexOf('['),code.lastIndexOf(']')+1))
  if(project.format!=='blockshire-editor'||project.version!==1||!cast.length||!items.length||!paths.length)throw Error('Incomplete design input')
  const webpath=(file,key='')=>{
    if(['Items/1/7004','Items/1/7005','Items/1/7006'].includes(key)){
      const trusted='ver-003/nft/icons/'+key.split('/')[2]+'.svg'
      if(file==='../editor/art/'+trusted)return trusted
    }
    if(!/^\.\.\/editor\/art\/[\w./-]+\.(?:webp|png|jpe?g)$/.test(file)||file.slice(3).includes('..'))throw Error('Invalid catalog path')
    return file.slice('../editor/art/'.length)
  }
  if(paths.some(p=>!/^([\w-]+\/)+[\w.-]+$/.test(p)||p.includes('..')))throw Error('Invalid Editor path')
  for(const f of Object.values(files))webpath('../editor/art/'+f)
  const wildlife={}
  const catalog=items.map(({key,id,collection,revision,image,assets,metadata})=>{
    const pet=collection==='Wildlife'
    if(key!==collection+'/1/'+id)throw Error('Unexpected design identity')
    if(pet){
      if(!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))throw Error('Invalid Wildlife card')
      wildlife[key]=image
    }
    return {key,id,collection,revision,image:pet?'':webpath(image,key),
      assets:pet?Object.fromEntries(Object.entries(assets).map(([k,v])=>[k,webpath(v)])):{},
      traits:metadata.attributes.filter(t=>allowed.has(t.trait_type)).map(t=>[t.trait_type,t.value]),
      ...(metadata.components?{components:metadata.components}:{})}
  })
  return {snapshot:{cast,paths,previous,latest,project,marketActors,files,catalog},wildlife}
}
const [editor,studio,patch]=process.argv.slice(2)
if(!editor||!studio)throw Error('Pass editor/app.html toolbox/catalog.js [patch.json] or --patch patch.json')
const {snapshot,wildlife}=editor==='--patch'?{snapshot:structuredClone(current)}:build(resolve(editor),resolve(studio))
const file=editor==='--patch'?studio:patch
if(file){
  if(snapshot.project.id!==current.project.id)throw Error('Rebuild and review the new Editor seed first')
  const payload=JSON.parse(read(resolve(file)))
  snapshot.project=cleanProject(payload.format==='blockshire-editor'?payload:applyChanges(snapshot.project,payload))
}
const output=new URL('design/published.mjs',root)
writeFileSync(output,header+JSON.stringify(snapshot)+'\n')
if(wildlife)writeFileSync(new URL('design/wildlife.mjs',root),cards+JSON.stringify(wildlife)+'\n')
console.log(fileURLToPath(output),snapshot.project.scenes.length,'scenes',snapshot.catalog.length,'Studio records')
