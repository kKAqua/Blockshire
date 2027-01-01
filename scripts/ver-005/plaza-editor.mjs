import {marketArt,installMarketArt} from './plaza-art.mjs'
import {installPracticeGates} from './plaza-gates.mjs'
// Build the 005 Editor directly from the same mesh, navigation and painting
// sources used by river-street. No 004 page, storage writer or game is deployed.
import assert from 'node:assert/strict'
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'

const root=fileURLToPath(new URL('../../',import.meta.url))
const world=join(root,'tools/ver-005/editor/world'),studio=join(root,'tools/toolbox/studio')
const street=join(studio,'buildings')
const read=(dir,file)=>readFileSync(join(dir,file),'utf8')
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,12)
function change(source,before,after){
  assert.equal(source.split(before).length,2,'Review upstream plaza hook '+before)
  return source.replace(before,()=>after)
}
export function buildPlaza(out,standalone=false){
  mkdirSync(out,{recursive:true})
  const put=(name,value)=>writeFileSync(join(out,name),value)
  for(const f of ['ground.webp','rail.png','scenery.webp','walker.png','BlockShire-Plaza-Layout.json'])
    cpSync(join(street,f),join(out,f))
  for(const f of ['brand.png','blockshire-pixel.woff'])cpSync(join(studio,f),join(out,f))
  put('studio.css',change(read(street,'studio.css'),'../blockshire-pixel.woff','blockshire-pixel.woff'))
  const css=read(world,'plaza.css'),storage=read(world,'plaza-storage.mjs')
  const workspace=read(world,'plaza-workspace.mjs')
  const atlasCSS=read(world,'plaza-atlas.css'),directory=read(world,'../scenes.mjs')
  const atlas=change(read(world,'plaza-atlas.mjs'),"'./plaza-directory.mjs'","'./plaza-directory.mjs?v="+hash(directory)+"'")
  put('plaza-atlas.css',atlasCSS)
  put('plaza-atlas.mjs',atlas)
  put('plaza-directory.mjs',directory)
  put('plaza-workspace.mjs',workspace)
  put('plaza.css',css)
  put('plaza-storage.mjs',storage)
  const modules=['core','shops','stalls','smithyard','heritage','inn','workshops','rooms','path','water',
    'board','plaza','plan','placement','scenery-atlas','paving','scenery','palette','arrange']
  const sources=modules.map(n=>read(street,n+'.js'))
  // Use the rendering and event functions, with the Editor's own bootstrap.
  const app=read(street,'app.js').split('// Old bookmarks and shared v1/v2 links')
  assert.equal(app.length,2)
  let engine=sources.concat(app[0]).join('\n')
  engine=change(engine,"const inEditor=parent!==window&&new URLSearchParams(location.search).get('workspace')==='editor'",'const inEditor=true')
  engine=marketArt(engine)
  engine=change(engine,"blockshire.studio.plaza.004.1","blockshire.studio.plaza.005.1")
  engine=change(engine,'blockshire.plaza.004.log.','blockshire.plaza.005.log.')
  engine=change(engine,"version:'004'","version:'005'")
  engine=change(engine,'BS-004 /','BS-005 /')
  engine=change(engine,"new URL('../../../editor/?version=004&view=design&scene=layout',location.href)","new URL(location.pathname,location.origin)")
  engine=change(engine,'if(!ui.ready)return\n const dt=',"if(!ui.ready)return\n if(!el('practice').hidden||!el('worldFrame').hidden){requestAnimationFrame(animate);return}\n const dt=")
  const entry=change(read(world,'plaza.mjs'),"'./plaza-storage.mjs'","'./plaza-storage.mjs?v="+hash(storage)+"'")
  const script=engine+'\n'+change(entry,"'./plaza-workspace.mjs'","'./plaza-workspace.mjs?v="+hash(workspace)+"'")
  const bundle=change(script,"'./plaza-atlas.mjs'","'./plaza-atlas.mjs?v="+hash(atlas)+"'")
  put('river-editor.mjs',bundle)
  let page=change(read(world,'plaza.html'),'src="./river-editor.mjs"','src="./river-editor.mjs?v='+hash(bundle)+'"')
  page=change(page,'href="plaza.css"','href="plaza.css?v='+hash(css)+'"')
  page=change(page,'href="plaza-atlas.css"','href="plaza-atlas.css?v='+hash(atlasCSS)+'"')
  if(!standalone)page=change(page,'data-runtime="./"','data-runtime="../../"')
  put('index.html',page)
}
// The public pilot lives entirely under editor/005. Copy the wallet-free
// practice renderer only. Asset trees may be shared by Git object ID on Pages.
export function exportPlaza(site,out){
  assert(!existsSync(out),'Use a new directory')
  const game=join(site,'ver-005/play'),target=join(out,'ver-005/play')
  assert(read(game,'editor-session.mjs').includes("'manifest.json': 'editor'"))
  assert(read(game,'world/index.mjs').includes('blockshire.studio.plaza.005.1'))
  assert(read(game,'world/river-street.js').includes(JSON.stringify(JSON.parse(read(street,'BlockShire-Plaza-Layout.json')))))
  buildPlaza(out,true)
  cpSync(game,target,{recursive:true,filter:path=>!['index.html','manifest.json','testnet.html','wallet.js'].includes(path.slice(game.length+1))})
  installPracticeGates(target)
  installMarketArt(target)
  for(const file of ['ver-005/data.json','ver-005/scenes',
    ...['deploy-core.mjs','economy-data.mjs','ethers.min.js','ethers-LICENSE.md','garden.mjs','onboarding.mjs','property-ids.mjs','talents.mjs'].map(f=>'ver-005/'+f),
    'nft','editor/art','editor/trails/gate.mjs','toolbox/pet-motion.mjs','toolbox/pet-rules.mjs'])
    cpSync(join(site,file),join(out,file),{recursive:true})
  for(const icon of ['map.png','cottage-key.png'])cpSync(join(site,'editor/art/items/icons',icon),join(out,'art/items/icons',icon))
  for(const f of readdirSync(world)){
    if(f.startsWith('plaza')||f.endsWith('.test.mjs'))continue
    cpSync(join(world,f),join(out,'editor/world',f))
  }
  cpSync(join(root,'frontend/ver-005/scenes/index.html'),join(out,'ver-005/scenes/index.html'))
  const samples=join(out,'editor/world')
  writeFileSync(join(samples,'index.html'),change(read(samples,'index.html'),'<div id="studio">','<div id="studio" data-plaza="../../">'))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
  exportPlaza(resolve(process.argv[2]),resolve(process.argv[3]))
