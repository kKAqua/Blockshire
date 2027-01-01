// node scripts/ver-005/realm-browser.mjs <exported editor/005 directory>
// Use a new profile for each viewport. Serve the staged files without a network.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright-core'

const root=resolve(process.argv[2]),prefix='https://kkaqua.github.io/Blockshire/editor/005/'
const base=new URL(prefix).pathname, pending='BlockShire:005:blueprint:pending'
const protectedKeys=['blockshire.studio.plaza.004.1','blockshire.studio.plaza.005.1','BlockShire:005:world:versions','BlockShire:005:world:pending']
const shops=['tavern','forge','tailor','furnisher','fishery']
const maps=['market',...shops.flatMap(k=>[k+'-0',k+'-1']),
 ...[0,1,2].flatMap(i=>Array.from({length:2*i+1},(_,j)=>'room-'+i+'-'+j)),
 ...[0,1,2].flatMap(i=>['farm-'+i+'-0','farm-'+i+'-1','farm-'+i+'-2','ranch-'+i,'wild-'+i])]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
// Sample the rendered stage after the editor has had a frame to paint.
// The title and count alone would also pass for a broken canvas.
async function inspectMap(){
 await new Promise(resolve=>requestAnimationFrame(resolve))
 const sample=document.createElement('canvas')
 sample.width=sample.height=32
 const ctx=sample.getContext('2d')
 ctx.imageSmoothingEnabled=false
 ctx.drawImage(document.querySelector('#stage'),0,0,32,32)
 return {
  id:document.querySelector('#maps').value,
  title:document.querySelector('#right input[data-map=title]')?.value,
  count:document.querySelector('#count').textContent,
  colors:new Set(new Uint32Array(ctx.getImageData(0,0,32,32).data.buffer)).size
 }
}
// Observe the actual pair of draws (Aqua sheet -> cached cell -> stage).
// Measure the feet relative to the floor so a camera pan cannot fake a walk.
function observeWalk(){
 const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage
 const cells=new WeakMap(),frames=new Set()
 let origin,zoom
 const state={frames,restore(){proto.drawImage=draw}}
 proto.drawImage=function(image,x,y,w,h){
  if(image instanceof Image&&image.src.endsWith('/aqua/0-sheet.png'))cells.set(this.canvas,[x,y])
  if(this.canvas.id==='stage'){
   if(image.resolution){
    origin=x+w/2
    zoom=w*image.resolution/image.width
   }
   if(cells.has(image)){
    const [sx,sy]=cells.get(image)
    state.x=(x+w/2-origin)/zoom
    state.row=sy/42
    if(state.row===1)frames.add(sx)
   }
  }
  return draw.apply(this,arguments)
 }
 return state
}
async function checkWalk(page,mobile,click,select){
 const near=percent=>page.waitForFunction(min=>parseInt(document.querySelector('#scale').textContent)>=min,percent)
 const play=async(id,min)=>{
  await select(id)
  await click('header [data-act=play]')
  await page.locator('#studio.play #level').waitFor()
  await near(min)
 }
 const back=()=>click('[data-act=edit]')
 await play('farm-0-0',mobile?180:245)
 await back()
 const watch=await page.evaluateHandle(observeWalk)
 try{
  const min=mobile?139:187
  await play('market',min)
  await page.waitForFunction(s=>Number.isFinite(s.x),watch)
  const start=await watch.evaluate(s=>s.x)
  await page.keyboard.press('0')
  await page.waitForFunction(limit=>parseInt(document.querySelector('#scale').textContent)<limit,min/2)
  // One keydown, no OS key repeats. The old one-tile step stopped at 32 px.
  await page.keyboard.down('a')
  try{
   await near(min)
   await page.waitForFunction(({s,start})=>s.x<start-65&&s.frames.size>=4,{s:watch,start})
  }finally{await page.keyboard.up('a')}
  await page.waitForFunction(s=>s.row===5,watch) // Aqua's left idle row
  const stopped=await watch.evaluate(s=>s.x)
  await page.waitForTimeout(350)
  assert(Math.abs(await watch.evaluate(s=>s.x)-stopped)<2,'Walk continued after keyup')
 }finally{
  await watch.evaluate(s=>s.restore())
  await watch.dispose()
 }
 await back()
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),pending),null)
}
async function check(mobile){
 const viewport=mobile?{width:390,height:844}:{width:1440,height:900}
 const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
 const issues=[]
 context.setDefaultTimeout(12000)
 context.on('page',page=>page.on('pageerror',e=>issues.push(e.stack||e.message)))
 await context.route('**/*',r=>{
  const url=new URL(r.request().url())
  const file=resolve(root,url.pathname.slice(base.length)+(url.pathname.endsWith('/')?'index.html':''))
  if(!url.href.startsWith(prefix)||!file.startsWith(root+sep)||!existsSync(file)||r.request().method()!=='GET'){
   issues.push(r.request().method()+' '+url.href)
   return r.abort()
  }
  return r.fulfill({path:file})
 })
 if(context.routeWebSocket)await context.routeWebSocket('**/*',ws=>{issues.push(ws.url());return ws.close()})
 const page=await context.newPage()
 await page.addInitScript(keys=>{
  if(sessionStorage.getItem('seeded'))return
  for(const key of keys)localStorage.setItem(key,'untouched '+key)
  sessionStorage.setItem('seeded','yes')
 },protectedKeys)
 const ready=async()=>{
  await page.locator('#studio[data-realm][data-art=ready]:not([inert])').waitFor({timeout:30000})
  const box=await page.locator('#stage').boundingBox()
  assert(box.width>300&&box.height>300&&box.x>=0&&box.x+box.width<=viewport.width)
 }
 const click=selector=>mobile?page.tap(selector):page.click(selector)
 const properties=async()=>{
  if(!await page.isVisible('#right'))await click('header [data-act=properties]')
 }
 const menu=async action=>{
  await click('header [data-act=menu]')
  await click('#dialog [data-act='+action+']')
 }
 const history=action=>mobile?menu(action):click('header [data-act='+action+']')
 const select=id=>page.selectOption('#maps',id)
 const roof=page.locator('#right [data-part=roof]'),color=page.locator('#right [data-part-color=roof]')
 const focusShop=async()=>{
  await select('market')
  await properties()
  await click('#right .door:has([data-act="go:tavern-0"]) [data-act^="focus:"]')
  await properties()
  assert(await roof.isChecked())
 }
 const welcome=page.locator('#right [data-caption=text]')
 const custom='河岸工作间',caption='河畔新章',tint='#3377aa'
 try{
  await page.goto(prefix,{timeout:50000})
  await ready()
  const choices=await page.locator('#maps option').evaluateAll(els=>els.map(el=>[el.value,el.textContent]))
  assert.deepEqual(choices.map(([id])=>id).sort(),[...maps,'entry','draw'].sort())
  for(const [id,title] of choices){
   await select(id)
   const view=await page.evaluate(inspectMap)
   assert.equal(view.id,id)
   assert(view.colors>8,id+' missing artwork')
   if(!maps.includes(id)){
    assert(await page.isVisible('#screenLayers .caption.selected'),id)
    continue
   }
   assert.equal(view.title,title,id)
   assert.match(view.count,/\b[1-9]\d* 个组件/,id)
  }
  await select('farm-0-0')
  const scale=()=>page.textContent('#scale')
  const close=await scale()
  if(mobile)assert(parseInt(close)>=80)
  await click('#fit')
  assert(parseInt(await scale())<parseInt(close))
  await click('#fit')
  assert.equal(await scale(),close)
  await checkWalk(page,mobile,click,select)
  await focusShop()
  const original=await color.inputValue()
  assert.notEqual(original,tint)
  await click('#right [data-part=roof]')
  assert(!await roof.isChecked())
  await history('undo')
  assert(await roof.isChecked())
  // Playwright cannot operate the native OS color picker.
  await color.evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}))},tint)
  assert.equal(await color.inputValue(),tint)
  await history('undo')
  assert.equal(await color.inputValue(),original)
  await history('redo')
  assert.equal(await color.inputValue(),tint)

  await page.selectOption('[data-part-select]','chimney')
  await page.fill('[data-axis="1"]','9')
  await page.locator('[data-axis="1"]').blur()
  assert.equal(await page.inputValue('[data-axis="1"]'),'9')
  await select('entry')
  await properties()
  await welcome.fill(caption)
  await welcome.blur()
  assert.equal(await page.textContent('#screenLayers .caption.selected'),caption)
  await select('market')
  await menu('new')
  await page.fill('#mapname',custom)
  await page.selectOption('#recipe','room')
  await page.selectOption('#length','16')
  await page.selectOption('#floor','J')
  await page.check('#connectMap')
  await click('#dialog [data-act=create]')
  const room=await page.inputValue('#maps')
  assert.match(room,/^scene-/)
  const shell=await page.evaluate(inspectMap)
  assert.match(shell.count,/^16 × 16 格/)
  assert(shell.colors>8&&parseInt(shell.count.split('·')[1])>12,'Missing room structure')
  assert.equal(await page.locator('#right [data-act="go:market"]').count(),1)
  await menu('start')
  assert(await page.evaluate(k=>!!localStorage.getItem(k),pending))
  await click('header [data-act=save]')
  await page.waitForFunction(k=>!localStorage.getItem(k)&&document.querySelector('#status').textContent.includes('v1'),pending)
  await page.reload({timeout:50000})
  await ready()
  assert.equal(await page.inputValue('#maps'),room)
  assert.equal(await page.inputValue('#right input[data-map=title]'),custom)
  await select('entry')
  assert.equal(await welcome.inputValue(),caption)
  await focusShop()
  assert.equal(await color.inputValue(),tint)
  await page.selectOption('[data-part-select]','chimney')
  assert.equal(await page.inputValue('[data-axis="1"]'),'9')
  await select('market')
  assert.equal(await page.locator('#right [data-act="go:'+room+'"]').count(),1)
  const practice=prefix+'ver-005/scenes/?realm=1'
  const player=await context.newPage()
  await player.goto(practice,{timeout:50000})
  const level=player.locator('#studio.play #level')
  await level.waitFor()
  assert.equal(await level.textContent(),new Map(choices).get('market'))
  await click('header [data-act=publish]')
  await click('#dialog [data-act=confirmPublish]')
  await page.locator('#dialog h2',{hasText:'试玩已更新 v2'}).waitFor()
  assert.equal(await page.locator('#dialog a[href*="realm=1"]').getAttribute('href'),practice)
  await player.reload({timeout:50000})
  await level.waitFor()
  assert.equal(await level.textContent(),custom)
  assert.deepEqual(await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),protectedKeys),protectedKeys.map(k=>'untouched '+k))
  assert.deepEqual(issues,[])
  console.log(viewport.width+'px · '+maps.length+' maps, screens, follow camera, walk, parts, room, draft and local player OK')
 }catch(error){
  console.error(viewport.width,issues,await page.locator('#status,#toast,#dialog h2').allTextContents())
  throw error
 }finally{await context.close()}
}
try{await check(false);await check(true)}finally{await browser.close()}
