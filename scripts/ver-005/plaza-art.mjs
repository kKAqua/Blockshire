// Build-time overlay for 005 only. Keep the original mesh, hit map, saved
// transforms and v2 paving coordinates intact in both native consumers.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const read=name=>readFileSync(name,'utf8')
const material=name=>read(new URL('../../tools/ver-005/editor/world/plaza-'+name+'.js',import.meta.url))
const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,16)
const digest=data=>createHash('sha256').update(data).digest('base64')
function sub(text,source,target){
  assert.equal(text.split(source).length,2,'Check native market integration: '+source)
  return text.replace(source,()=>target)
}
function poolArt(engine){
 const change=(a,b)=>engine=sub(engine,a,b)
 change("const radius=31+47*night+sin(x*s+f)*4","const radius=18+34*night+sin(x*s+f)*3")
 change("glow(c,1156,500,174,'#aaff72a6');glow(c,1156,654,238,'#53e4fd91')","glow(c,1156,500,94,'#aaff7268');glow(c,1156,654,182,'#62cbe168')")
 // Scope colour changes to the 005 pool. The player's selected statue,
 // splashes and its original animated silhouette are still composited there.
 const pool=engine.indexOf('globalThis.makeWishingPool='),end=engine.indexOf('globalThis.plazaRipples=',pool)>0?engine.indexOf('globalThis.plazaRipples=',pool):engine.length
 assert(pool>=0&&end>pool)
 let water=engine.slice(pool,end)
 for(const [before,after] of Object.entries({
  '#229c9b':'#316d82','#3bbdb1':'#4b8fa0','#56cdc0':'#65a5aa','#279a9c':'#42778d','#19747e':'#34586e',
  '#dfbb8e':'#bc977c','#ffde97':'#ecc079','#ffe4af':'#deba91','#eac89d':'#c9a787','#e8c6a1':'#d1b19a',
  '#d6b998':'#c19b82','#e0b994':'#b89986','#dab79c':'#b59a86','#ffdfab':'#ddbc9e','#ffcf79':'#d9a463'
 }))water=water.replaceAll(before,after)
 return engine.slice(0,pool)+water+engine.slice(end)
}
export function marketArt(engine,game=false){
 const change=(a,b)=>engine=sub(engine,a,b)
 const materials=['light','lanes','facades'].map(material).join('\n')
 change('function shadeLot(c,site){',materials+'\nfunction shadeLot(c,site){')
 change('return {prepare,paint,stroke,pack,parse,apply}', 'return {prepare:()=>{},paint:c=>paintMarketLanes(c,stones),stroke,pack,parse,apply,count:()=>stones.size}')
 change("const result={canvas,ox,oy,w,h,alpha:", "if(['tree','oak','shrub','berry','flowers'].includes(s.kind))canvas=marketPigment(canvas,true)\n  const result={canvas,ox,oy,w,h,alpha:")
 change('for(const s of facades)shadeLot(c,s)\n}', 'for(const s of facades)shadeLot(c,s)\n for(const s of scenery)marketShade(c,s)\n}')
 change('   drawLots(c)','   for(const s of scenery)marketShade(c,s)\n   drawLots(c)')
 change("c.fillStyle='rgba(16,25,77,.52)'","c.fillStyle='rgba(18,18,66,.61)'")
 change("for(const s of scenery)if(s.kind==='lamp')glowSpot", "for(const s of scenery)if(s.kind==='lamp')lanternPool(c,s.x,s.y)\n for(const s of scenery)if(s.kind==='lamp')glowSpot")
 change(" paintPaving(c)\n for(const s of facades)", " for(const s of scenery)marketVerge(c,s)\n paintPaving(c)\n for(const s of facades)")
 change("   paintPaving(c)\n   for(const s of facades)", "   for(const s of scenery)marketVerge(c,s)\n   paintPaving(c)\n   for(const s of facades)")
 change("function glowSpot(c,x,y,r,color){","function glowSpot(c,x,y,r,color){\n r*=.74")
 change("gradient.addColorStop(0,color);gradient.addColorStop(1,'rgba(255,142,57,0)')","gradient.addColorStop(0,color);gradient.addColorStop(.46,'rgba(255,134,38,.14)');gradient.addColorStop(1,'rgba(255,142,57,0)')")
 if(!game)engine=poolArt(engine)
 if(game){
  change("  pave()\n  textures.ground=null","  if(readable)textures.ground=marketPigment(textures.ground)\n  pave()\n  textures.ground=null")
  change("    lots.set(s,lot)","    finishMarketLot(v,s)\n    lots.set(s,lot)")
  change("      for(const bulb of bulbs)glowSpot(c,...bulb)","      for(const s of scenery)if(s.kind==='lamp')lanternPool(c,s.x,s.y)\n      for(const bulb of bulbs)glowSpot(c,...bulb)")
 }else{
  change('  cam.zoom=clamp(old*q,.68,2.4)','  cam.zoom=clamp(old*q,.50,2.4)')
  change(" if(!arranging)player(c,x,y,2,", " if(!printing)counterPeople(c,time)\n if((!arranging||previewCast&&!edit.drag&&!edit.brush&&!edit.stamp)&&!printing)player(c,x,y,2,")
  change('    lots.set(s,v)','    finishMarketLot(v,s)\n    lots.set(s,v)')
  change(' preparePaving()\n await loadPublishedPlan()', ' textures.ground=marketPigment(textures.ground)\n preparePaving()\n await loadPublishedPlan()')
 }
 return engine
}
// Only the wallet-free practice frame is given these references. Include
// parent pins so a cached version of the scene cannot mask a new build.
export function installMarketArt(dir){
 const world=join(dir,'world'),file=name=>join(world,name),get=name=>read(file(name))
 const raw=get('river-street.js')
 if(raw.includes('function finishMarketLot('))return
 const ink=marketArt(raw,true),fountain=poolArt(get('fountain.js'))
 let runtime=get('runtime.js'),scene=get('scene.html'),host=get('index.mjs')
 runtime=sub(runtime,'const z=base*zoom','const z=base*(w<650?1:.66)*zoom')
 const pin=(text,name,body)=>{
  const previous=text.match(new RegExp(name.replace('.','\\.')+'\\?v=[a-f0-9]{16}'))?.[0]
  assert(previous,'Missing pinned '+name)
  return sub(text,previous,name+'?v='+hash(body))
 }
 scene=pin(pin(scene,'river-street.js',ink),'runtime.js',runtime)
 scene=sub(scene,'fountain.js?v=glow3','fountain.js?v='+hash(fountain))
 host=pin(host,'scene.html',scene)
 let html=read(join(dir,'editor.html')),game=read(join(dir,'editor-game.mjs'))
 const map=html.match(/<script type="importmap">(.+?)<\/script>/)?.[1]
 assert(map,'Practice gate import map must be installed first')
 const next=JSON.parse(map)
 const spec=Object.keys(next.imports).find(k=>k.startsWith('./world/index.mjs?v='))
 assert(spec,'Missing world import')
 next.imports[spec]='./world/index.mjs?v='+hash(host)
 const encoded=JSON.stringify(next)
 html=sub(sub(html,map,encoded),digest(map),digest(encoded))
 // Give readDesign a storage-free environment so it still supplies the
 // full selection and sync defaults for a fresh 005 preview.
 const original="editorMode?startingDesign(await readDesign(assets.data.rows))"
 game=sub(game,original,"editorMode?startingDesign(await readDesign(assets.data.rows,new URLSearchParams(location.search).has('atlas')?{}:globalThis))")
 game=sub(game,'if(editorMode)watchDesign(', "if(editorMode&&!new URLSearchParams(location.search).has('atlas'))watchDesign(")
 html=pin(html,'editor-game.mjs',game)
 for(const [name,body] of Object.entries({'fountain.js':fountain,'river-street.js':ink,'runtime.js':runtime,'scene.html':scene,'index.mjs':host}))writeFileSync(file(name),body)
 writeFileSync(join(dir,'editor-game.mjs'),game)
 writeFileSync(join(dir,'editor.html'),html)
}
