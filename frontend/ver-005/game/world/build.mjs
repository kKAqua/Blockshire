import {withRiverWalk} from '../../../../scripts/ver-005/river-walk.mjs'
import {makeFoliage} from './foliage.mjs'
import {treeAtlas} from './tree-atlas.mjs'
import {withDaylight} from './daylight-build.mjs'
import {installHomeFrame,installHomeVoid,roomMotion} from './room-camera.mjs'
import {extendPlaza} from '../../../../tools/editor/plaza/patch.mjs'
import {extendFarm} from '../../../../tools/editor/trails/patch.mjs'
// Run node build.mjs /path/to/editor/runtime to rebuild the static player from
// the project's own scene engines. There are no third-party dependencies.
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
const dir=dirname(fileURLToPath(import.meta.url))
// The world renderer shares the Editor's scene engine, independently of
// any release's contract addresses, wallet storage or deployment records.
const engine=join(dir,'../../engine')
const src=resolve(process.argv.slice(2).find(arg=>arg!=='--farm-preview')||(existsSync(engine)?engine:join(dir,'../../../ver-002/engine')),'src')
const read=name=>readFileSync(join(src,name),'utf8')
const patched=(s,old,replacement)=>{
  if(typeof old==='string'?!s.includes(old):!old.test(s))throw Error('Editor runtime changed at '+old)
  return s.replace(old,replacement)
}
const modules=new Map()
function source(name){
  if(name==='paths.mjs')return 'export const asset=p=>BS.art(p)\nexport const params=()=>new URLSearchParams(BS.query)\nexport const storage=BS.storage'
  let s=read(name).replaceAll('.preview','.active')
  if(name==='genesis.mjs'){
    s=patched(s,/^import[^\n]+\nexport const roster=[^\n]+/,'export const roster=BS.cast')
    // An unrelated character sheet should never keep a player out of the farm.
    s=patched(s,'async({sheet,width,height})=>{','async({sheet,width,height},i)=>{\n    if(!BS.needed.has(i))return null')
    // All scenes draw from this array. Swap a single decoded sheet in place.
    s=patched(s,'    return image\n  }))','    return image\n  })).then(images=>BS.sprites=images)')
  }
  if(name==='estate/controller.mjs'){
    s=installHomeFrame(s,'BS.scene.interior?.props')
    // Editing locks input without pausing the render loop or invoking the
    // Studio's own fit camera. Rebuild only the walk graph on layout changes.
    s=patched(s,'const editing=()=>!!studio?.editing()','const editing=()=>s.hideControls||!!studio?.editing()')
    s=patched(s,'s.editing=editing()','s.editing=!!studio?.editing()')
    s=patched(s,'view=s.indoor?{...frame,','view=s.indoor?{...(hooks.roomView?.(frame,w,h)??frame),')
    // Each loaded estate handles just its next doorway. Use the same hit,
    // collision planner and arrival callback as a tap on that doorway.
    s=patched(s,'return {state,load,pause,dispose,',`function walkToMarket(){
    if(!studio||blocked()||editing()||!s.actor||s.climbing||BS.visiting||BS.scene.interior?.sleeping)return false
    stop()
    // House rooms are numbered outwards from the entry hall. The treehouse
    // study also has its own exterior door, so prefer that over the stairs.
    const paths=s.indoor&&roomFor(s).paths
    const hit=paths?paths.find(p=>p.to<0)||paths.find(p=>p.to<s.room):
      s.ranch?ranches[s.region].exit:marketExit
    if(!hit)return false
    const key=s.indoor&&hit.to>=0?'room-'+hit.to:s.indoor||s.ranch?'return':'market'
    if(!BS.scene.links?.some(l=>l.trigger==='native'&&l.key===key&&!l.disabled))return false
    go(hit.at,hit)
    if(arrival===hit)return true
    // A partial path to a blocked exit must not advance the itinerary.
    stop()
    return false
  }
  return {state,load,pause,stop,rebuild,walkToMarket,dispose,`)
    s=patched(s,/  \/\/ The preview alone[\s\S]*?  const canVisit=/,'  const canVisit=')
    s=patched(s,'  function pick(p){',"  const marketExit={kind:'market',at:{x:355,y:469}}\n  function pick(p){")
    s=patched(s,'if(canVisit()&&gateHit(s,p))',"if(canVisit()&&x>=321&&x<=389&&y>445)return marketExit\n    if(canVisit()&&gateHit(s,p))")
    s=patched(s,'all.push(...entrances(s))',"all.push(...entrances(s),{kind:'market',at:{x:355,y:475}})")
    s=patched(s,'else if(canVisit()&&onTrail(s,a))',"else if(canVisit()&&a.y>460&&Math.abs(a.x-355)<27)studio.link('market')\n      else if(canVisit()&&onTrail(s,a))")
    s=patched(s,'  function previewAt', '  function setPosition')
    s=patched(s,'dispose,previewAt,','dispose,setPosition,')
    s=patched(s,'hooks.onTick?.(dt,s)','hooks.onTick?.(dt,s,nearby())')
    // Pick in the controller's own world coordinates, using the same pitch
    // as its renderer. A drag starting on the avatar is still a joystick.
    s=patched(s,'  function hover(e){',`  const onHero=({x,y})=>s.actor&&!s.heroHidden&&BS.heroAt(x,y,s.actor.x,s.actor.y,s.actorScale)
  function hover(e){`)
    s=patched(s,'const h=e?pick(proj(e)):null',`const p=e&&proj(e)
    const h=p&&onHero(p)?{kind:'hero'}:p?pick(p):null`)
    s=patched(s,'start:proj(e)}','start:proj(e)}\n    drag.inspect=onHero(drag.start)')
    s=patched(s,'const {active,start}=drag','const {active,start,inspect}=drag')
    s=patched(s,'if(!active&&!blocked())go(start,pick(start))',`if(active||blocked()||editing())return
    if(inspect){stop();hover(null);return BS.inspectSelf()}
    go(start,pick(start))`)
  }
  // Share precipitation with the plaza without drawing farm-specific
  // splash rings, butterflies or river glints over the street.
  if(name==='estate/ambient.mjs'){
    s=patched(s,'function particles(', 'export function particles(')
  }
  if(name==='estate/scene.mjs'){
    s=installHomeVoid(s)
    // Feed the very same painted board to the ground, wind and foreground.
    s=patched(s,'ctx.drawImage(s.customBG??art.bg,0,0,768,512)',`const leaves=BS.foliage(s.customBG??art.bg,'farm'+r,BS.season(),BS.hasFacade?-1:id)
  ctx.drawImage(leaves,0,0,768,512)`)
    s=patched(s,'view:v,bg:art.bg,weather','view:v,bg:leaves,weather')
    s=patched(s,'ctx.drawImage(s.art.bg,0,0,768,512)',"ctx.drawImage(BS.foliage(s.art.bg,'farm'+s.region,BS.season(),BS.hasFacade?-1:s.house),0,0,768,512)")
    s=patched(s,'const item=s.stageItems?.[i]', 'const item=i<room.fixedLights?s.stageItems?.[i]:undefined')
    s=patched(s,'if(scale===1)return drawProp(ctx,type,x,y,r,t)',"if(type==='mailbox')drawLetter(ctx,x,y,scale)\n    if(scale===1)return drawProp(ctx,type,x,y,r,t)")
    s=patched(s,/    const img=new Image\(\)[\s\S]*?cache.set\(path,img\.decode\(\).then\(\(\)=>img\)/,'    cache.set(path,BS.raster(path)')
    s=patched(s,'return {bg:home?landscape(home,house,region,terrain):terrain,rooms:null,sprite}',[
      'let bg=terrain',
      '  if(home){',
      "    try{bg=landscape(home,house,region,terrain)}catch(error){if(error?.name!=='SecurityError')throw error;bg=home}",
      '  }',
      '  return {bg,rooms:null,sprite}'
    ].join('\n'))
    s=patched(s,'if(!s.heroHidden&&s.actor&&s.art.sprite)drawGenesis', 'if(!s.heroHidden&&s.actor)BS.follow(ctx,s.actor,s.time,s.actorScale||scale)\n  if(!s.heroHidden&&s.actor&&s.art.sprite)drawGenesis')
    s=patched(s,'drawCrop(ctx,u,v,b.kind,b.phase,t)',"if(b.dead){ctx.save();ctx.filter='grayscale(1) brightness(.7)';drawCrop(ctx,u,v,b.kind,2,0);ctx.restore()}else drawCrop(ctx,u,v,b.kind,b.phase,t)")
    s=patched(s,'add(y,()=>layer(()=>{', 'add(y,()=>layer(()=>{\n      if(b.locked)return drawLock(ctx,u,v,b.next)')
    s=patched(s,'if(b.phase===3&&s.fx)sparkle', 'drawBedTag(ctx,u,v,b,t,i)\n      if(b.phase===3&&s.fx)sparkle')
    s=patched(s,'    roomLights(c,s,room,t)',`    BS.paintFurniture?.(c,s,false)
    if(!BS.paintFurniture)roomLights(c,s,room,t)`)
    s=patched(s,'  // A foreground silhouette',`  if(BS.paintFurniture){
    BS.paintFurniture(c,s,true)
    roomLights(c,s,room,t)
  }
  // A foreground silhouette`)
    s=patched(s,'board?load(', 'board&&!BS.hasFacade?load(')
  }
  if(name==='estate/studio.mjs'){
    s=patched(s,'function clearSpawn(', 'export function clearSpawn(')
    s=patched(s,'const art=path?await imageFor(path):null','const art=BS.hasFacade?await BS.facade(path,imageFor):path?await imageFor(path):null')
  }
  if(name==='estate/ranch-scene.mjs'){
    s=patched(s,'bg=s.customBG??art.ranch',"bg=BS.foliage(s.customBG??art.ranch,'ranch'+r,BS.season())")
    s=patched(s,'function inhabitant(c,s,pen,t){','function inhabitant(c,s,pen,t,bias){')
    s=patched(s,'phase=i*4.7+s.region*1.9','phase=i*4.7+s.region*1.9+bias*.8')
    s=patched(s,'+lane*span,y=', '+lane*span*.62+bias*35,y=')
    s=patched(s,'+lane*(i===1?', '+bias*(i===1?-15:15)+lane*(i===1?')
    s=patched(s,'for(const pen of ranches[r].pens)inhabitant(c,s,pen,t)', [
      'for(const pen of ranches[r].pens){',
      '    const actual=s.pens?.[pen.pen]',
      '    const item=s.stageItems?.[pen.pen]',
      '    if(!actual||item?.hidden)continue',
      '    const x=item?.x??pen.center[0],y=item?.y??pen.center[1]',
      '    if(actual.locked){',
      '      drawLock(c,x,y,pen.pen===s.pens.findIndex(p=>p?.locked),1.5)',
      '      continue',
      '    }',
      '    if(!actual.species){penMarker(c,x,y,actual);continue}',
      '    const spots=actual.animals?.filter(a=>a.occupied)??Array(Math.min(3,actual.count??0)).fill({})',
      '    for(let j=0;j<spots.length;j++){',
      '      const bias=j-(spots.length-1)/2',
      '      if(spots[j].dead)drawLossMarker(c,x+bias*35,y+bias*(pen.pen===1?-15:15),item?.scale??1)',
      '      else inhabitant(c,s,{...pen,species:actual.species},t,bias)',
      '    }',
      '    penMarker(c,x,y,actual)',
      '  }'
    ].join('\n'))
  }
  if(name==='estate/ranch-animals.mjs'){
    s=patched(s,'const artists={',[
      'const pig=tile(ink, "....###............##....##.. ....#on###########on####no#.. ..##nnnnnnnnnnnnnnnnnnnon#.. .#onnnniiiiiinnnnnnnnnnnnn#.. #onnnniiiiiiiiiinnnnnknnnnk#. #onnnnnnnnninnnnnnnnnnooooo#. #onnnnnnnnnnnnnnnnnnoooooooo# #oonnnnnnnnnnnnnnnnnoopooopo# .#oonnnnnnnnnnnnnnnnnnooooo#. ..##ooooooooooooooooooooo##.. ....#######oooooo########....")',
      'const bee=tile(ink, "...##...##.... ..#ww#.#ww#... ..#iw###iw#... ...#######.... ..#rr#rr#qq##. .#rrr#rr#qqqk# ##srr#rr#qqqq# ..#ss#ss#rrr#. ...#########..")',
      'const artists={',
      '  pig:(c,p)=>{for(const x of [-10,-6,4,8]){c.fillStyle=ink.o;c.fillRect(x,-6,3,5);c.fillStyle=ink.k;c.fillRect(x,-2+(x%4?p.step:-p.step),3,2)}pig(c,-14,-14+p.bob)},',
      '  bee:(c,p)=>bee(c,-7,-20-p.bob*2),'
    ].join('\n'))
  }
  if(name==='npc.mjs'){
    // Plaza service sprites are distinct from the collection and visitors.
    s=`export const npc={
  seeds:{name:'Produce Stall',row:0,x:434,y:727,size:68},
  trade:{name:'Player Market',row:1,x:1078,y:553,size:67},
  camp:{name:'Caravan Camp',row:2,x:1125,y:885,size:66}
}
`+s.slice(s.indexOf('export function residentVisible'))
  }
  if(name==='walk.mjs'){
    s=patched(s,'stride=0,shadow=true){\n    drawGenesis(c,people,id,',
      'stride=0,shadow=true,dressed){\n    drawGenesis(c,dressed||people,dressed?0:id,')
    s=patched(s,'if(streets.can(x,y))return',"if(inside(areas.home,x,y))return 'home'\n  if(streets.can(x,y))return")
    s=patched(s,'const n=nearest()', "if(player.walk&&!pending&&player.y<293&&player.x>=839&&player.x<=1029){stop();open('home');return}\n    const n=nearest()")
    s=patched(s,'if(!path.length)return\n    pending=id;', "if(!path.length){if(id&&hypot(player.x-x,player.y-y)<80)open(id);return}\n    pending=id;")
    s=patched(s,'p.hidden=!residentVisible(id,studio)', "p.hidden=id==='home'||!residentVisible(id,studio)")
    s=patched(s,'name:p.name,actor:p.actor,x:p.x','name:p.name,x:p.x')
    s=patched(s,'pets,paintLocals,tip','pets,tip')
    s=patched(s,'if(showHero)cast(state.hero', 'if(showHero)BS.follow(c,player,t,2*heroScale)\n    if(showHero)cast(state.hero')
  }
  if(name==='lantern.mjs'){
    // Older Editor backgrounds use a separate scene for each tavern floor.
    s=patched(s,"    if(what==='maid'&&hasMaid()", "    if(what==='exit'&&!floor&&dist(xy(),exitPoint)<4)return studio.link('market')\n    if(what==='maid'&&hasMaid()")
    s=patched(s,'  function walkTo(pos){',`  const exitPoint=world(175,446)
  function walkToNpc(id){
    if(!studio||editing()||paused||(!floor&&id===1&&!hasMaid()))return false
    endTour();stop()
    action=floor?'stairs':id===1?'maid':'exit'
    const target=floor?stairs[floor]:id===1?approach():exitPoint
    route=path(valid,xy(),target)
    if(dist(route.at(-1)||xy(),target)>2){stop();return false}
    if(!route.length)use(action)
    return true
  }
  function walkTo(pos){`)
    s=patched(s,'    update,valid','    update,valid,walkToNpc,stop')
    s=patched(s,"    if(hasMaid()&&Math.abs(x-maid.x)",`    const self=BS.heroAt(x,y,actor.x,actor.y,pixel*heroScale)
    if(self&&actor.y>=maid.y)return 'self'
    if(hasMaid()&&Math.abs(x-maid.x)`)
    s=patched(s,'    if(dist([x,y],arrows[floor])',"    if(self)return 'self'\n    if(dist([x,y],arrows[floor])")
    s=patched(s,'    action=hit(pos)',"    action=hit(pos)\n    if(action==='self'){action=null;return BS.inspectSelf()}")
    s=patched(s,"if(e.pointerType==='mouse')return walkTo(point(e))","if(e.pointerType==='mouse'&&hit(point(e))!=='self')return walkTo(point(e))")
    s=patched(s,/      if\(!requests\.hidden\)\{clearSpeech\(\);return interact\(\)\}[\s\S]*?      return render\(0\)/,'      clearSpeech();return interact()')
    s=patched(s,"near==='maid'?'Talk'", "near==='maid'?'Tavern Maid'")
  }
  if(name==='custom.mjs'){
    s=patched(s,'BS.ready()','')
    s=patched(s,"c.addEventListener('pointerdown',e=>{",`let pressSelf
function onHero(e){
 const r=c.getBoundingClientRect()
 return BS.heroAt((e.clientX-r.x)*w/r.width,(e.clientY-r.y)*h/r.height,a.x,a.y,BS.settings.heroScale)
}
c.addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse')c.style.cursor=onHero(e)?'pointer':''
 if(pressSelf?.id===e.pointerId&&Math.hypot(e.clientX-pressSelf.x,e.clientY-pressSelf.y)>10)pressSelf=null
})
c.addEventListener('pointercancel',()=>{pressSelf=null})
c.addEventListener('pointerup',e=>{
 if(pressSelf?.id!==e.pointerId)return
 pressSelf=null;BS.inspectSelf()
})
c.addEventListener('pointerdown',e=>{
 if(e.button!==0||!e.isPrimary)return
 pressSelf=null
 if(onHero(e)){
   target=null;c.focus();c.setPointerCapture(e.pointerId)
   pressSelf={id:e.pointerId,x:e.clientX,y:e.clientY}
   return
 }`)
    s=patched(s,'if(BS.visible(\'hero\'))drawGenesis', "if(BS.visible('hero'))BS.follow(ctx,a,now/1000,BS.settings.heroScale||1)\n if(BS.visible('hero'))drawGenesis")
  }
  return s
}
// All source modules have static, named imports, and no cycles. Wrapping
// functions upfront keeps the sandbox compatible with CSP without eval.
function compile(name){
  if(modules.has(name))return
  const exports=new Set()
  let text=source(name)
  text=text.replace(/^import\s*\{([^}]+)\}\s*from ['"]([^'"]+)['"];?/gm,(_,decl,id)=>{
    const target=join(dirname(name),id)
    compile(target)
    return 'const {'+decl.replaceAll(' as ',':')+'}=use('+JSON.stringify(target)+')'
  })
  text=text.replace(/^export ((?:async )?(?:const|function) (\w+))/gm,(_,decl,id)=>{
    exports.add(id)
    return decl
  })
  if(name==='inn-map.mjs')for(const id of ['H','unit','left'])exports.add(id)
  modules.set(name,JSON.stringify(name)+':'+(name==='custom.mjs'?'async ':'')+'()=>{\n'+text+'\nreturn {'+[...exports].join(',')+'}\n}')
}
for(const entry of ['estate/controller.mjs','walk.mjs','lantern.mjs','custom.mjs'])compile(entry)
const original=extendPlaza(extendFarm([
  '// Blockshire world · generated by world/build.mjs. Scene engines from Editor runtime.',
  "(()=>{'use strict'",
  read('ambient.js'),read('nav.js'),
  'const factories={'+[...modules.values()].join(',\n')+'}',
  'const instances=new Map()',
  'function use(id){if(!instances.has(id))instances.set(id,factories[id]());return instances.get(id)}',
  roomMotion.toString(),treeAtlas.toString(),makeFoliage.toString(),
  readFileSync(join(dir,'player.js'),'utf8'),
  '})()'
].join('\n')))
const bundle=withRiverWalk(withDaylight(original,readFileSync(join(dir,'sunlight.mjs'),'utf8')))
new Script(bundle)
if(Buffer.byteLength(bundle)>398000)throw Error('Split runtime before publication')
if(!process.argv.includes('--farm-preview'))writeFileSync(join(dir,'runtime.js'),bundle)

// The static NFT viewer cannot use the sandbox's animated controller. Ship
// just the same terrain, plots, scenery and crossing artists as a lazy module.
// Isolate the three classic script exports from the wallet's real window.
function previewPainters(){
  const geometry=source('estate/geometry.mjs')
  const take=(text,pattern)=>{
    const part=text.match(pattern)?.[0]
    if(!part)throw Error('Update the farm preview for '+pattern)
    return part.replaceAll('export ','')
  }
  const base=['architecture','field','props'].map(name=>modules.get('estate/'+name+'.mjs'))
  const painters=['forest','bridge','coast'].map(name=>readFileSync(join(dir,'..',name+'.js'),'utf8'))
  return [
    '// Generated by world/build.mjs from the playable farm. No input or wallet hooks.',
    'const factories={'+base.join(',\n')+'}',
    "export const {landscape}=factories['estate/architecture.mjs']()",
    "export const {plots,drawBed,drawCrop}=factories['estate/field.mjs']()",
    "export const {drawProp}=factories['estate/props.mjs']()",
    ...['kinds','fields','spawn','startFor'].map(key=>take(geometry,new RegExp('^export const '+key+'=.*','m'))),
    take(geometry,/export const props=\[[\s\S]*?export function furniture\([\s\S]*?\n}/),
    take(readFileSync(join(dir,'player.js'),'utf8'),/^function drawLock\([\s\S]*?\n}/m),
    'export {kinds,fields,furniture,drawLock}',
    'export const {forestTrail,stoneBridge,coastTrail}=(()=>{const window={};',
    ...painters,
    'return window})()',''
  ].join('\n')
}
writeFileSync(join(dir,'farm-paint.mjs'),previewPainters())
console.log(modules.size+' modules, '+Buffer.byteLength(bundle)+' bytes')
