// Run from the repository root. Render with 004's own draw function and
// compare only the body at every published stop, anchored to the same soles.
// Include a second check for instance overrides carried in older drafts.
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {resolve,sep} from 'node:path'
import assert from 'node:assert/strict'
const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH})

// Pass an exported Editor 005 directory for cross-map and inspector checks.
const origin='https://kkaqua.github.io/Blockshire/editor/005/'
async function check(mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(45000)
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()),base=new URL(origin)
  if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return r.abort()
  const root=resolve(process.argv[2]),path=resolve(root,u.pathname.slice(base.pathname.length)||'index.html')
  return path.startsWith(root+sep)&&fs.existsSync(path)?r.fulfill({path}):r.abort()
 })
 await page.addInitScript(()=>{
  const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage
  const cells=new WeakMap()
  proto.drawImage=function(image,x,y,w,h){
   if(image instanceof Image&&image.src.includes('/yuki/11-sheet'))cells.set(this.canvas,'Yuki')
   if(this.canvas.id==='stage'&&cells.has(image)){
    window.seen??=new Set();window.seen.add(document.querySelector('#level').textContent)
   }
   return draw.apply(this,arguments)
  }
 })
 await page.goto(origin+'?scene=room-0-0')
 await page.locator('#studio[data-art=ready]:not([inert])').waitFor()
 if(!await page.isVisible('#left'))await page.click('header [data-act=assets]')
 await page.click('[data-act="tab:层级"]')
 await page.fill('#query','hero')
 await page.click('[data-act^="focus:"]:has([data-art=hero])')
 if(!await page.isVisible('#right'))await page.click('header [data-act=properties]')
 await page.selectOption('select[data-prop=actor]','11')
 await page.click('[data-act=poses]')
 await page.waitForFunction(()=>document.querySelectorAll('.poses canvas').length===4&&[...document.querySelectorAll('.poses canvas')].every(c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer).some(Boolean)))
 const n=await page.locator('.poses canvas').evaluateAll(els=>els.map(c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer).filter(x=>x).length))
 assert(n.length===4&&n.every(x=>x>1000))
 await page.click('[data-pose=idle]')
 await page.click('#dialog [data-act=close]')
 await page.evaluate(()=>{window.seen=new Set()})
 await page.click('header [data-act=play]')
 await page.waitForFunction(()=>window.seen?.has('小木屋 · 起居室'))
 await page.click('[data-act=route]')
 await page.locator('#dialog button[data-act^="path:"]').last().click()
 await page.waitForFunction(()=>window.seen?.has('平原 · 小木屋'))
 console.log('Yuki continued across scenes',mobile,n)
 assert.deepEqual(errors,[])
 await page.close()
}

try{
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'})
 const src=fs.readFileSync('frontend/ver-004/game/world/runtime.js','utf8')
 const orig=src.match(/function drawGenesis\([\s\S]*?\n}/)?.[0]
 assert.ok(orig)
 await page.route('**/*',route=>{
  const {origin,pathname}=new URL(route.request().url())
  if(origin!=='http://walktest.local')return route.abort()
  if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>pose tester</title>'})
  if(pathname==='/original.mjs')return route.fulfill({contentType:'text/javascript',body:"import published from '/frontend/ver-004/game/design/published.mjs';export const roster=published.cast;export "+orig})
  if(!/^\/(frontend|tools)\/[a-zA-Z0-9_.\/-]+\.(mjs|png)$/.test(pathname))return route.abort()
  return route.fulfill({path:process.cwd()+pathname,contentType:pathname.endsWith('.mjs')?'text/javascript':'image/png'})
 })
 await page.goto('http://walktest.local/')
 const result=await page.evaluate(async()=>{
   const {estateNature}=await import('/tools/ver-005/editor/world/estate-nature.mjs')
   const {roster,drawGenesis}=await import('/original.mjs')
   const art={}
   const images=await Promise.all(roster.map(async({sheet},id)=>{const im=new Image();im.src='/tools/editor/art/'+sheet;await im.decode();art['actor'+id]=im;return im}))
   const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;return g}
   const a=canvas(160,256),b=canvas(160,256)
   const pixels=(g,w,h)=>new Uint32Array(g.getImageData(0,0,w,h).data.buffer)
   let count=0,walk=0,idle=0,mismatch=0,details=null
   for(const [id,item] of roster.entries())for(const [r,face] of ['front','left','back','right'].entries())for(const moving of [true,false]){
    const {distance,stops}=item.clips[face+(moving?'-walk':'-idle')]
    let start=0
    for(const [sx,sy,end] of stops){
     const t=distance?0:(start+end)/2, stride=distance?(start+end)/2:0
     const plain=estateNature({kind:'hero',r,actor:id,moving,stride},0,t,art)
     const sprite=estateNature({kind:'hero',r,actor:id,moving,stride,tint:'#ffd900',slice:8},0,t,art)
     const read=s=>pixels(s.dest.getContext('2d'),s.dest.width,s.dest.height)
     const expected=read(plain),actual=read(sprite)
     if(actual.length!==expected.length||actual.some((v,i)=>v!==expected[i]))throw Error('legacy override changed '+id)
     for(const z of [1,2,4]){
       const x=80,y=230
       a.clearRect(0,0,160,256);b.clearRect(0,0,160,256)
       drawGenesis(a,images,id,{x,y,face,walk:moving,stride:stride*z},t/1000,z,false,false)
       b.drawImage(sprite.dest,x-z*sprite.ax,y-z*(sprite.ay+8),sprite.width*z,sprite.height*z)
       const pa=pixels(a,160,256),pb=pixels(b,160,256)
       if(pa.some((v,i)=>v!==pb[i])){mismatch++;details??={id,r,sx,sy,z,t,stride}}
       count++
       if(moving)walk++;else idle++
     }
     start=end
    }
   }
   return {count,walk,idle,mismatch,details}
 })
 console.log(result)
 assert.equal(result.walk,13*4*8*3)
 assert.equal(result.idle,2148)
 assert.equal(result.mismatch,0)
 await page.close()
 if(process.argv[2])for(const mobile of [false,true])await check(mobile)
}finally{await browser.close()}
