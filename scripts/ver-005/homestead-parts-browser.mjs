// node scripts/ver-005/homestead-parts-browser.mjs <exported editor/005 directory>
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright-core'

const root=resolve(process.argv[2]),prefix='https://kkaqua.github.io/Blockshire/editor/005/'
const base=new URL(prefix).pathname
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})

async function inspectParts(){
 const {homesteadSprite}=await import('./editor/world/homestead-art.mjs')
 const {riverParts}=await import('./editor/world/river-models.mjs')
 const counts={},extremes=[]
 for(const x of [-24,24])for(const y of [-24,24])for(const z of [-24,24])extremes.push([x,y,z])
 const axes=[[8,0,0],[0,8,0],[0,0,8]]
 let cases=0,where
 function check(ok,reason){
  if(!ok)throw new Error(where+' — '+reason)
 }
 // Store opaque pixels in scan order relative to the renderer's anchor.
 // Extra canvas padding is invisible and must not count as part movement.
 function capture(o,angle){
  const {dest,width,height,ax,ay,buf}=homesteadSprite(o,angle)
  const data=dest.getContext('2d').getImageData(0,0,width,height).data
  const rgba=new Uint32Array(data.buffer),points=new Int32Array(buf.length*2)
  check(buf.length===width*height,'invalid picking mask size')
  let n=0
  for(let i=0;i<buf.length;i++){
   // The contact shadow is translucent and must never be selectable.
   if(!!buf[i] !== (data[4*i+3]>128))check(false,'paint and picking mask disagree')
   if(!buf[i])continue
   const x=i%width,y=(i-x)/width
   if(!x||!y||x===width-1||y===height-1)check(false,'artwork touches canvas edge')
   points[n++]=(y-ay)*65536+x-ax
   points[n++]=rgba[i]
  }
  check(n>0,'nothing left to pick')
  return points.subarray(0,n)
 }
 function same(a,b,maskOnly=false){
  if(a.length!==b.length)return false
  for(let i=0;i<a.length;i+=maskOnly?2:1)if(a[i]!==b[i])return false
  return true
 }
 for(const kind of ['spire','barn','skiff','feeder','waterer','reef','waystone']){
  where=kind
  const parts=riverParts({kind}),keys=parts.map(([key])=>key)
  check(keys.length>0&&new Set(keys).size===keys.length,'missing or duplicate parts')
  check(parts.every(([key,label])=>key&&label?.trim()),'missing part label')
  counts[kind]=keys.length
  for(let v=0;v<3;v++)for(let angle=0;angle<4;angle++){
   const o={kind,id:1,v,r:0},view=kind+' v'+v+' turn '+angle
   where=view
   const draw=changes=>capture({...o,...changes},angle)
   const original=draw(),base=draw({hiddenParts:keys})
   check(!same(original,base),'hiding every part had no effect')
   for(const key of keys){
    cases++
    where=view+' '+key
    const hidden=draw({hiddenParts:[key]})
    check(!same(original,hidden),'hide had no effect')
    check(same(draw(),original),'hide changed the original')
    const partTints={[key]:'#11f0da'}
    const tinted=draw({partTints})
    check(same(original,tinted,true)&&!same(original,tinted),'tint missing or changed the silhouette')
    check(same(draw(),original),'tint changed the original')
    const move=xyz=>({partOffsets:{[key]:xyz}})
    for(const xyz of axes){
     const moved=draw(move(xyz))
     check(!same(original,moved)&&!same(hidden,moved),'no visible movement at '+xyz)
     check(same(draw(),original),'movement changed the original')
    }
    const others=keys.filter(k=>k!==key)
    const isolated=draw({hiddenParts:others})
    for(const xyz of extremes){
     where=view+' '+key+' at '+xyz
     // Isolate the part so another component cannot conceal clipping.
     const shifted=draw({...move(xyz),hiddenParts:others})
     check(!same(shifted,base),'part disappeared at maximum offset')
     // Equal steps along X, height and Z cancel in this projection.
     const stationary=xyz[0]===xyz[1]&&xyz[1]===xyz[2]
     check(same(isolated,shifted)===stationary,'unexpected projection at maximum offset')
     check(same(draw({...move(xyz),partTints,hiddenParts:keys}),base),'hidden part moved or recoloured the base')
    }
    check(same(draw({...move([0,0,0]),hiddenParts:[],partTints:{}}),original),'reset did not restore pixels')
   }
  }
 }
 return {counts,cases}
}

try{
 const context=await browser.newContext({serviceWorkers:'block'})
 const issues=[]
 context.on('page',page=>page.on('pageerror',e=>issues.push(e.stack||e.message)))
 await context.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url())
  const file=resolve(root,url.pathname.slice(base.length)+(url.pathname.endsWith('/')?'index.html':''))
  if(!url.href.startsWith(prefix)||!file.startsWith(root+sep)||!existsSync(file)||req.method()!=='GET'){
   issues.push(req.method()+' '+url.href)
   return route.abort()
  }
  return route.fulfill({path:file})
 })
 if(context.routeWebSocket)await context.routeWebSocket('**/*',ws=>{issues.push(ws.url());return ws.close()})
 const page=await context.newPage()
 await page.goto(prefix,{timeout:50000})
 await page.locator('#studio[data-realm][data-art=ready]:not([inert])').waitFor({timeout:30000})
 const result=await page.evaluate(inspectParts)
 assert.deepEqual(issues,[])
 console.log(result.counts,result.cases+' part/variant/turn checks passed · hide, tint, XYZ, ±24, pick and reset')
}finally{await browser.close()}
