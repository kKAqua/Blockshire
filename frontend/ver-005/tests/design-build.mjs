// Verified Editor → game handoff. Read JSON as data, never execute imported scripts.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {verifyReview} from '../game/design/review.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {existsSync} from 'node:fs'

const root=['../game/', '../ver-004/play/'].map(dir=>new URL(dir,import.meta.url)).find(dir=>existsSync(new URL('design.mjs',dir)))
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
  // Keep existing collection order when the toolbox appends new tool designs.
  const order=new Map(current.catalog.map((c,i)=>[c.key,i]))
  catalog.sort((a,b)=>(order.get(a.key)??Infinity)-(order.get(b.key)??Infinity))
  return {snapshot:{cast,paths,previous,latest,project,marketActors,files,catalog},wildlife}
}
const editorFile=new URL('../../../tools/editor/app.html',import.meta.url)
const releaseFile=new URL('release.json',editorFile)
const studioFile=new URL('../../../tools/toolbox/catalog.js',import.meta.url)
const output=new URL('design/published.mjs',root)
const wildlifeOutput=new URL('design/wildlife.mjs',root)
function release(html,id){
  const bytes=Buffer.from(html)
  const build=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex').slice(0,16)
  return {build,project:id}
}
const [mode,file,extra]=process.argv.slice(2)
if(extra||!['--check','--patch','--studio'].includes(mode)||Boolean(file)!==(mode==='--patch'))
  throw Error('Use --check, --patch reviewed.json or --studio for a reviewed Studio catalog.')
const {snapshot,wildlife}=build(editorFile,studioFile)
const html=read(editorFile)
assert.deepEqual(release(html,snapshot.project.id),JSON.parse(read(releaseFile)),'Editor release mismatch')
assert.deepEqual(snapshot.project,current.project,'Editor scene differs from published game')
if(mode==='--studio'){
  // A reviewed art update can change the cast and catalog, never the scene layout.
  writeFileSync(output,header+JSON.stringify(snapshot)+'\n')
  writeFileSync(wildlifeOutput,cards+JSON.stringify(wildlife)+'\n')
}else{
  assert.deepEqual(snapshot,current,'Editor / Studio and game snapshot differ')
  assert.equal(read(wildlifeOutput),cards+JSON.stringify(wildlife)+'\n','Wildlife artwork differs')
  if(mode==='--patch'){
    const delta=await verifyReview(current,JSON.parse(read(resolve(file))))
    const next=cleanProject(applyChanges(current.project,delta))
    if(JSON.stringify(next)===JSON.stringify(current.project))throw Error('No supported scene changes')
    // Reopening a release must not silently put a different local draft over this seed.
    next.id='ver003-'+createHash('sha256').update(JSON.stringify(next)).digest('hex').slice(0,16)
    const updated=html.replace(/(id="seed">)(.+?)(<\/script>)/,(_,a,b,c)=>
      a+JSON.stringify(next).replaceAll('<','\\u003c')+c)
    assert.deepEqual(JSON.parse(updated.match(/id="seed">(.+?)<\/script>/)[1]),next)
    snapshot.project=next
    writeFileSync(editorFile,updated)
    writeFileSync(releaseFile,JSON.stringify(release(updated,next.id))+'\n')
    writeFileSync(output,header+JSON.stringify(snapshot)+'\n')
  }
}
console.log(fileURLToPath(output),snapshot.project.id,snapshot.project.scenes.length,'scenes',snapshot.catalog.length,'Studio records')
