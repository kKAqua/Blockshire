// Stage shared 005 geometry and the same import graph in both the practice
// game and standalone Pages edition. Keep query pins consistent across imports.
import {mkdirSync,readFileSync,writeFileSync,readdirSync,cpSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import published from '../../frontend/ver-005/game/design/published.mjs'
import {buildRiverMesh} from '../../tools/ver-005/editor/world/river-mesh.build.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const world=join(root,'tools/ver-005/editor/world')
const text=p=>readFileSync(p,'utf8')
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,12)
export function stageWorld(out,standalone=false){
 stageAssembly(join(out,standalone?'../../assembly':'../../editor/005/assembly'))
 mkdirSync(out,{recursive:true})
 const aliases={
  'scripts/furniture/hearth.mjs':'interior-hearth.mjs','scripts/furniture/forest.mjs':'interior-forest.mjs',
  'frontend/ver-005/game/world/farm-paint.mjs':'farm-paint.mjs',
  'frontend/ver-005/game/design/published.mjs':'genesis-cast.mjs'
 }
 for(const [src,dst] of Object.entries(aliases)){
  if(dst==='genesis-cast.mjs'){
   const cast=published.cast.map(({cell,anchor,clips})=>({cell,anchor,clips}))
   writeFileSync(join(out,dst),'export default '+JSON.stringify({cast})+'\n')
  }else cpSync(join(root,src),join(out,dst))
 }
 const crops=join(out,'farm-paint.mjs'),source=text(crops),end='return {plots,drawBed,drawCrop,drawProduce}'
 if(!source.includes(end))throw Error('Review single crop painting')
 writeFileSync(crops,source.replace(end,"drawCrop.single=(ctx,k,phase)=>cropSprite(nameOf(k),phase).render(ctx,0,0,false,0)\n"+end))
 writeFileSync(join(out,'river-mesh.mjs'),buildRiverMesh())
 for(const name of readdirSync(world)){
  if(name.startsWith('plaza')||!name.endsWith('.mjs')||/\.(test|build)\.mjs$/.test(name))continue
  let code=text(join(world,name))
  if(name==='interior-art.mjs'){
   const inn=text(join(root,'tools/toolbox/studio/buildings/inn.js'))
   const start=inn.indexOf('let tavernPixels'),end=inn.indexOf('// Keep the original maid',start)
   if(start<0||end<0)throw Error('Review staff poses')
   code=code.replace('/* studio staff */',()=>inn.slice(start,end))
  }
  for(const [src,dst] of Object.entries(aliases))code=code.replaceAll('../../../../'+src,'./'+dst)
  writeFileSync(join(out,name),code)
 }
 const css=text(join(world,'editor.css'))
 writeFileSync(join(out,'editor.css'),css)
 function page(base,type){
  const imports={}
  for(const name of readdirSync(out).filter(f=>f.endsWith('.mjs')&&!f.startsWith('plaza'))){
   imports[base+name]=base+name+'?v='+hash(text(join(out,name)))
  }
  const title=type==='player'?'世界试玩':'世界编辑器'
  const mode=type==='realm'?' data-realm="1" data-runtime="'+(standalone?'./':'../../')+'"':type==='player'?' data-player="1"':standalone?' data-plaza="../../"':''
  return '<!doctype html>\n<html lang="zh-CN"><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>BlockShire · 005 '+title+'</title>\n'+
   '<link rel="stylesheet" href="'+base+'editor.css?v='+hash(css)+'"><div id="studio"'+mode+'>正在加载 BlockShire…</div>\n'+
   '<script type="importmap">'+JSON.stringify({imports})+'</script>\n<script type="module" src="'+base+'editor.mjs"></script></html>\n'
 }
 writeFileSync(join(out,'index.html'),page('./','grid'))
 return {editor:page(standalone?'./editor/world/':'../../editor/world/','realm'),player:page('../../editor/world/','player')}
}
export function publishWorld(site,standalone){
 const pages=stageWorld(join(site,'editor/world'),standalone)
 writeFileSync(join(site,standalone?'index.html':'editor/005/index.html'),pages.editor)
 writeFileSync(join(site,'ver-005/scenes/index.html'),pages.player)
}

// Independent model workshop
function stageAssembly(dest){
 const source=join(world,'../assembly')
 mkdirSync(dest,{recursive:true})
 const imports={}
 for(const name of ['kit','solids','market','harbor','tavern','workshop']){
  const key='./'+name+'.mjs',code=text(join(source,key))
  imports[key]=key+'?v='+hash(code)
  writeFileSync(join(dest,key),code)
 }
 const css=text(join(source,'workshop.css'))
 writeFileSync(join(dest,'workshop.css'),css)
 cpSync(join(source,'tour.mp4'),join(dest,'tour.mp4'))
 const page=text(join(source,'index.html')).replace('href="./workshop.css"','href="./workshop.css?v='+hash(css)+'"')
  .replace('<script type="module"','<script type="importmap">'+JSON.stringify({imports})+'</script>\n<script type="module"')
 writeFileSync(join(dest,'index.html'),page)
}
