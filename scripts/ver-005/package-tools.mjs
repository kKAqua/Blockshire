import {publishWorld} from './authoring.mjs'
import {installMarketArt} from './plaza-art.mjs'
import {installPracticeGates} from './plaza-gates.mjs'
import {buildPlaza} from './plaza-editor.mjs'
import {stageLibrary} from '../nft-library.mjs'
// Build an isolated practice site from the candidate. No wallet kit, round
// manifest, Pages checkout, signing credentials or deployment is involved.
import {execFileSync} from 'node:child_process'
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const repo=fileURLToPath(new URL('../../',import.meta.url))
const read=file=>readFileSync(file,'utf8')
function write(file,text){
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,text)
}

// Keep the Ver. 004 brewery artwork under its original path. Only navigation,
// editor shells and browser storage scopes switch to the candidate.
export function candidateLinks(source){
  return source.replaceAll('blockshire.studio.plaza.004.1','blockshire.studio.plaza.005.1')
    .replaceAll('ver-004-rc7','ver-005-dev').replaceAll('ver-004-rc4','ver-005-dev')
    .replaceAll('../ver-004/ops/art/','../ver-005/art/')
    .replaceAll('../ver-004/','../ver-005/').replaceAll('version=004','version=005')
    .replaceAll("'version','004'","'version','005'").replaceAll("candidate ? '003' : '004'","candidate ? '003' : '005'")
    .replaceAll('app-004.html','app-005.html').replaceAll(/Ver\. 004(?: RC[47])?/g,'Ver. 005')
    .replaceAll(/VER\. 004(?: RC[47])?/g,'VER. 005')
}
function supplement(root){
  // Resolve build-time data in this checkout without copying prior deployments.
  for(const name of ['asset-paths','asset-paths-v3','toolbox-interiors']){
    let text=read(join(repo,'scripts',name+'.mjs')).replaceAll('frontend/ver-004/','frontend/ver-005/')
    if(name==='toolbox-interiors')text=candidateLinks(text).replaceAll("'ver-004/play'","'ver-005/play'")
    write(join(root,'scripts',name+'.mjs'),text)
  }
  cpSync(join(repo,'tools/editor'),join(root,'tools/editor'),{recursive:true,
    filter:file=>!/(?:^|\/)(?:node_modules|\.git|\.env|deployments)$/.test(file)})
}
function copyTool(root,site,name){
  const input=join(root,'tools',name)
  for(const entry of readdirSync(input,{recursive:true,withFileTypes:true})){
    if(!entry.isFile()||/(?:\.test|^test|^build)\.mjs$/.test(entry.name)||entry.name.startsWith('.'))continue
    const path=join(entry.parentPath,entry.name)
    const out=join(site,name,path.slice(input.length+1))
    if(name==='editor'&&path.startsWith(join(input,'world')))continue
    if(/\.(?:html|m?js)$/.test(path)&&!path.endsWith('/app.html'))write(out,candidateLinks(read(path)))
    else{
      mkdirSync(dirname(out),{recursive:true})
      cpSync(path,out)
    }
  }
}
export function verifyTools(site){
  const admin=join(site,'ver-005'),play=join(admin,'play')
  assert(read(join(site,'toolbox/studio/buildings/arrange.js')).includes('blockshire.studio.plaza.005.1'))
  assert(read(join(play,'world/index.mjs')).includes('blockshire.studio.plaza.005.1'))
  assert(read(join(admin,'scenes/index.html')).includes('../../editor/world/editor.mjs'))
  for(const name of ['editor.mjs','editor.css','renderer.mjs','world.mjs','estate-layout.mjs','scene-templates.mjs','estate-art.mjs','estate-frame.mjs','estate-sprites.mjs','estate-nature.mjs','estate-ground.mjs','estate-street.mjs','terrain-tools.mjs','models-buildings.mjs','models-props.mjs','models-nature.mjs'])
    assert.equal(read(join(site,'editor/world',name)), read(join(repo,'tools/ver-005/editor/world',name)))
  assert(!existsSync(join(admin,'manifest.json')),'Unexpected round manifest')
  for(const folder of [admin,join(site,'toolbox')]){
    for(const name of ['catalog-codec.mjs','catalog-ui.mjs','catalog.css'])
      assert(existsSync(join(folder,name)),'Missing catalog file '+name)
  }
  for(const name of ['game-sdk','production-rules','soil','hotbar','market-weather','collection-equipment','catalog-definitions','catalog-furniture','catalog-goods','catalog-layers','catalog-reader','wardrobe-art'])
    assert(existsSync(join(play,name+'.mjs')),'Missing game module '+name)
  // The player build pins every import to the same release as editor-training.
  // Check that exact pin as well as the shared source, including the import path.
  const pin=read(join(play,'editor-training.mjs')).match(/from '\.\/training\.mjs(\?v=[0-9a-f]{16})'/)?.[1]
  assert(pin,'Missing player build revision')
  assert(read(join(play,'session.mjs')).includes("./game-sdk.mjs"+pin),"Missing pinned game SDK")
  assert.equal(read(join(site,'toolbox/production-rules.mjs')),read(join(play,'production-rules.mjs')),
    'Dashboard, Editor and Studio must use the same production rules')
  for(const file of ['workspace.mjs','world.mjs'])
    assert(read(join(admin,file)).includes('./play/production-rules.mjs'),'Missing Dashboard rules in '+file)
  for(const file of ['world/river-street.js','world/ground.webp','world/rail.png','world/farm-paint.mjs',
      'world/foliage.mjs','world/tree-atlas.mjs','woodlands-17fc43f72.webp'])
    assert(existsSync(join(play,file)),'Missing world asset '+file)
  for(const file of ['unlock-catalog.mjs','unlock-preview.mjs']){
    const source=read(join(admin,file))
    assert.equal(read(join(site,'toolbox',file)),source,'Unexpected toolbox module '+file)
    const bundled=source.replace("from './unlock-catalog.mjs'","from './unlock-catalog.mjs"+pin+"'")
    assert.equal(read(join(play,file)),bundled,'Unexpected player module '+file)
  }
  for(const file of ['unlock-admin.mjs','unlock-panel.mjs'])assert(existsSync(join(admin,file)))
  assert(existsSync(join(site,'toolbox/unlock-directory.mjs')))
  assert(existsSync(join(play,'unlock-player.mjs')))
  assert(read(join(admin,'app.mjs')).includes('launchCatalog()'))
  assert(read(join(admin,'chain.mjs')).includes('c.DesignCatalog'))
  assert(read(join(site,'editor/workspace.mjs')).includes('../ver-005/play/editor.html'))
  assert(read(join(site,'toolbox/bridge.js')).includes('catalog-ui.mjs'))
  assert(read(join(site,'toolbox/studio/shops.mjs')).includes('../../ver-005/play/wardrobe-art.mjs'))
  assert(read(join(play,'editor-session.mjs')).includes("'manifest.json': 'editor'"))
  const data=JSON.parse(read(join(admin,'data.json')))
  for(const row of [...data.rows,data.beer]){
    for(const [key,kind,suffix] of [['metadata','metadata','json'],['image','images','png']]){
      const file='nft/'+row.collection+'/'+kind+'/'+row.id+'.'+suffix
      assert.equal(row[key],'../'+file)
      assert(existsSync(join(site,file)),'Missing Dashboard file '+file)
    }
  }
  function requireMethod(abi,name,types){
    assert(abi.some(fn=>fn.type==='function'&&fn.name===name&&fn.inputs.map(p=>p.type).join(',')===types),
      'Missing '+name+'('+types+')')
  }
  requireMethod(data.abi.FarmBalance,'productionRates','uint8,uint256')
  requireMethod(data.abi.FarmBalance,'cropRule','uint8')
  requireMethod(data.abi.Farm,'exchangeDesign','uint256,uint256,bool')
  for(const key of ['apparel','furniture'])requireMethod(data[key].abi,'catalog','')
  assert.match(data.designCatalog.codeHash,/^0x[0-9a-f]{64}$/)
  requireMethod(data.designCatalog.abi,'register','uint8,uint256,uint16,string,bytes')
  requireMethod(data.designCatalog.abi,'counts','')
  requireMethod(data.designCatalog.abi,'item','uint8,uint256')
  requireMethod(data.designCatalog.abi,'idAt','uint8,uint256')
}
// Reuse the same artifacts in CI and the standalone build. The only output is
// the temporary practice site inside the isolated candidate tree.
export async function buildPracticeSite(root){
  const contracts=join(root,'contracts/ver-005'),site=join(root,'preview')
  const env={...process.env,BLOCKSHIRE_TOOLBOX:'0',BLOCKSHIRE_ASSET_LIST:'',BLOCKSHIRE_ART:'repo',BLOCKSHIRE_ASSET_ROOT:repo}
  supplement(root)
  cpSync(join(repo,'tools/ver-005/editor'),join(root,'tools/editor'),{recursive:true})
  stageLibrary(site)
  const admin=join(site,'ver-005')
  execFileSync(process.execPath,['admin/build.mjs',admin],{cwd:contracts,env,stdio:'inherit'})
  for(const name of ['toolbox','editor'])copyTool(root,site,name)
  cpSync(join(repo,'frontend/ver-005/scenes'),join(admin,'scenes'),{recursive:true})
  // Keep the compiled module graph together as a standalone practice site.
  const app=join(admin,'app.mjs')
  write(app,candidateLinks(read(app)))
  const revision=createHash('sha256').update(read(join(admin,'data.json'))).digest('hex').slice(0,12)
  const {stageInteriors}=await import(pathToFileURL(join(root,'scripts/toolbox-interiors.mjs')))
  stageInteriors(site,revision)
  buildPlaza(join(site,'editor/005'))
  installPracticeGates(join(admin,'play'))
  installMarketArt(join(admin,'play'))
  publishWorld(site,false)
  verifyTools(site)
  console.log('Verified Dashboard, NFT Studio, Editor and 005 catalog interfaces')
  return site
}
export async function packageTools(destination){
  assert(destination,'Usage: node scripts/ver-005/package-tools.mjs <new-site-directory>')
  const out=resolve(destination)
  assert(!existsSync(out),'Use a new output directory')
  const {stage}=await import('./stage.mjs')
  const root=stage(),contracts=join(root,'contracts/ver-005')
  try{
    const env={...process.env,BLOCKSHIRE_TOOLBOX:'0',BLOCKSHIRE_ASSET_LIST:'',BLOCKSHIRE_ART:'repo',BLOCKSHIRE_ASSET_ROOT:repo}
    const run=(command,args)=>execFileSync(command,args,{cwd:contracts,env,stdio:'inherit'})
    run('npm',['ci','--ignore-scripts'])
    run(process.execPath,['scripts/vrf-deps.mjs'])
    run('forge',['build','--skip','test','--skip','script'])
    const site=await buildPracticeSite(root)
    mkdirSync(dirname(out),{recursive:true})
    cpSync(site,out,{recursive:true,force:false,errorOnExist:true})
    console.log('Ver. 005 practice tools',out)
  }finally{rmSync(root,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
  await packageTools(process.argv[2])
