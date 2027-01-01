// Build a self-contained street for the opaque world iframe. Read only the
// published plan at build time. Only the Editor parent may request a draft.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'
import {bindRiverMarket} from '../../frontend/ver-005/game/world/river-market.mjs'
import {createRiverInterior} from '../../frontend/ver-005/game/world/river-interior.mjs'
import {renderRiverStreet,streetCanopies} from '../../frontend/ver-005/game/world/street-scene.mjs'

const studio=new URL('../../tools/toolbox/studio/buildings/',import.meta.url)
const game=new URL('../../frontend/ver-005/game/world/',import.meta.url)
const read=name=>readFileSync(new URL(name,studio))
const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,16)

export function buildRiverStreet(write){
  const plan=JSON.parse(read('BlockShire-Plaza-Layout.json'))
  if(plan.version!==2)throw Error('Expected Building Studio layout v2')
  const modules=['core','shops','stalls','smithyard','heritage','inn','workshops','rooms','path',
    'plaza','plan','placement','scenery-atlas','paving','scenery']
  // The atlas needs pixel reads in a sandbox with no same-origin access.
  // Keep the large woodland and bridge rail as separate, cached images.
  const uri='data:image/webp;base64,'+read('scenery.webp').toString('base64')
  let renderer=renderRiverStreet.toString()
  for(const name of ['ground.webp','rail.png']){
    const bytes=read(name)
    renderer=renderer.replaceAll(name,name+'?v='+hash(bytes))
    write('world/'+name,bytes)
  }
  const script=[
    "globalThis.createRiverStreet=async function(draft){'use strict'",
    'const plan='+JSON.stringify(plan)+',atlasURI='+JSON.stringify(uri),
    ...modules.map(name=>read(name+'.js').toString()),
    streetCanopies.toString(),renderer,bindRiverMarket.toString(),createRiverInterior.toString(),
    'const market=bindRiverMarket(await renderRiverStreet(draft))',
    'market.createInterior=createRiverInterior',
    'return market',
    '}'
  ].join('\n')
  new Script(script)
  write('world/river-street.js',script)
  const page=readFileSync(new URL('scene.html',game),'utf8')
  const frame=page.replace('src="plaza.js?', 'data-street="river-street.js?v='+hash(script)+'" src="plaza.js?')
    .replace(/runtime\.js\?v=[\w.-]+/,'runtime.js?v='+hash(readFileSync(new URL('runtime.js',game))))
  if(!frame.includes('data-street="river-street.js?v='))throw Error('Missing plaza script')
  write('world/scene.html',frame)
  const entry=readFileSync(new URL('index.mjs',game),'utf8')
  write('world/index.mjs',entry.replace(/scene\.html\?v=[\w.-]+/,'scene.html?v='+hash(frame)))
}
