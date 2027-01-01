// node scripts/ver-005/plaza-browser.mjs <exported editor/005 directory>
// Run without network, RPC or a real browser profile.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
const root=resolve(process.argv[2]),prefix='https://kkaqua.github.io/Blockshire/editor/005/'
const original=JSON.parse(readFileSync(root+'/BlockShire-Plaza-Layout.json','utf8'))
const previous=structuredClone(original)
previous.buildings.find(s=>s.id==='forge').x+=8
const old='blockshire.studio.plaza.004.1',key='blockshire.studio.plaza.005.1'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
// Read the rendered pixels, not a test coordinate or the sandbox's tainted canvas.
async function portalPoint(page){
  const game=page.locator('#game')
  for(let attempt=0;attempt<10;attempt++){
    const shot=await game.screenshot({scale:'css'})
    const position=await page.evaluate(async data=>{
      const image=await createImageBitmap(new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))],{type:'image/png'}))
      const {width,height}=image,canvas=document.createElement('canvas')
      canvas.width=width;canvas.height=height
      const ctx=canvas.getContext('2d')
      ctx.drawImage(image,0,0)
      const pixels=ctx.getImageData(0,0,width,height).data
      let x=0,y=0,n=0
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]===118&&pixels[i+1]===255&&pixels[i+2]===222){
        x+=(i/4)%width;y+=Math.floor(i/4/width);n++
      }
      return n>=10?{x:x/n,y:y/n}:null
    },shot.toString('base64'))
    if(position)return position
    await page.waitForTimeout(150)
  }
  assert.fail('The practice portal did not appear')
}
async function checkPortal(page,mobile,click){
  const world=page.frameLocator('#worldFrame'),title='萤火谷',versions='BlockShire:005:world:versions'
  await click('#addScene')
  await click('#blueprints [value=blank]')
  await page.locator('#newName').fill(title)
  await page.locator('#newSize').selectOption('24')
  await page.locator('#newTile').selectOption('a')
  assert(await page.locator('#connectPlaza').isChecked())
  await click('#createScene')
  await world.locator('#stage').waitFor()
  const id=await page.locator('#sceneChoice').inputValue()
  assert.match(id,/^scene-/)
  await click('#backPlaza')
  await click('#editGates')
  assert.match(await page.locator('.gateRow').first().textContent(),/萤火谷.*X \d+.*Y \d+/)
  await click('#gateSave')
  await page.locator('#gateSheet').waitFor({state:'hidden'})
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k))[0].project,versions)
  const map=saved.maps.find(m=>m.id===id)
  assert(map.plazaGate&&map.n===24&&map.tiles.includes('a'))
  assert(map.objs.some(o=>o.kind==='sign'&&o.target==='@plaza'))
  await page.reload()
  await page.locator('#sceneChoice option[value="'+id+'"]').waitFor({state:'attached'})
  await click('#testGame')
  const street=page.frameLocator('#game').frameLocator('iframe[src*="sceneGates=1"]')
  await street.locator('#world').waitFor()
  const frame=page.frames().find(f=>f.url().includes('/world/scene.html?'))
  const position=await portalPoint(page)
  const game=page.locator('#game')
  if(mobile)await game.tap({position})
  else await game.click({position})
  async function returnFromScene(byKeyboard){
    await world.locator('#studio.play #level').waitFor()
    assert.equal(await world.locator('#level').textContent(),title)
    if(byKeyboard){
      await page.waitForFunction(()=>document.activeElement.id==='worldFrame'&&document.activeElement.contentDocument.activeElement.id==='stage')
      await page.keyboard.press('e')
    }else{
      // Project the visible arrow on the saved sign, relative to the spawn.
      const hero=map.objs.find(o=>o.kind==='hero'),sign=map.objs.find(o=>o.target==='@plaza')
      const dx=sign.x-hero.x,dy=sign.y-hero.y
      const stage=world.locator('#stage'),box=await stage.boundingBox()
      const zoom=parseInt(await world.locator('#scale').textContent(),10)/100
      const position={x:box.width/2+(dx-dy)*16*zoom,y:box.height/2+((dx+dy)*8-12)*zoom}
      if(mobile)await stage.tap({position})
      else await stage.click({position})
    }
    await game.waitFor()
    assert.equal(page.frames().find(f=>f.url().includes('/world/scene.html?')),frame)
  }
  await returnFromScene(true)
  // The same player must still be near the door after returning.
  await page.waitForFunction(()=>document.activeElement.id==='game'&&document.activeElement.contentDocument.activeElement.tagName==='IFRAME')
  await page.keyboard.press('e')
  await returnFromScene(false)
  await click('#stopGame')
}
async function profile(mobile){
  const issues=[],seen=new Set()
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url())
    const file=resolve(root,url.pathname.slice(new URL(prefix).pathname.length)+(url.pathname.endsWith('/')?'index.html':''))
    if(!url.href.startsWith(prefix)||!file.startsWith(root+sep)||!existsSync(file)){
      issues.push(url.href)
      return route.abort()
    }
    seen.add(url.pathname)
    return route.fulfill({path:file,headers:{'access-control-allow-origin':'*'}})
  })
  const page=await context.newPage()
  page.setDefaultTimeout(24000)
  page.on('pageerror',e=>issues.push(e.stack))
  return {page,context,issues,seen}
}
// The cabin's blue tiles have a narrow band of slate colours. Measure the
// actual painted roof so this also exercises zoom, aspect ratio and picking.
async function roof(canvas,condition=point=>point.n>100){
  let point
  for(let retry=0;retry<30;retry++){
    point=await canvas.evaluate(c=>{
      const {width,height}=c,p=c.getContext('2d').getImageData(0,0,width,height).data
      let x=0,y=0,n=0
      for(let i=0;i<p.length;i+=4){
        const r=p[i],g=p[i+1],b=p[i+2]
        if(r>=98&&r<=128&&g-r>=28&&g-r<=33&&b-g>=32&&b-g<=40){
          x+=i/4%width;y+=Math.floor(i/4/width);n++
        }
      }
      return {x:x/Math.max(n,1),y:y/Math.max(n,1),n}
    })
    if(condition(point))return point
    await canvas.page().waitForTimeout(100)
  }
  assert.fail('Farm canvas did not update: '+JSON.stringify(point))
}
async function checkFarm(mobile){
  const {page,context,issues,seen}=await profile(mobile)
  const world=page.frameLocator('#worldFrame'),preview=page.locator('#scenePreview')
  const canvas=world.locator('#stage'),title='林下田庄',versions='BlockShire:005:world:versions'
  const press=locator=>mobile?locator.tap():locator.click()
  const tool=id=>press(world.locator('[data-act="'+id+'"]'))
  await page.goto(prefix+'?template=farm')
  await page.locator('#addSheet[open]').waitFor()
  assert(await page.locator('#blueprints [value=farm]').isChecked())
  await world.locator('#studio[data-art=ready]').waitFor({state:'attached'})
  const original=await roof(preview)
  await press(page.locator('#blueprints [value=blank]'))
  await roof(preview,p=>p.n<original.n/8)
  await press(page.locator('#blueprints [value=farm]'))
  await roof(preview,p=>p.n>=original.n*.95)
  await page.locator('#newName').fill(title)
  await press(page.locator('#createScene'))
  await canvas.waitFor()
  const id=await page.locator('#sceneChoice').inputValue()
  const stage=await roof(canvas)
  const style=world.locator('select[data-style]')
  assert.equal(await style.inputValue(),'estate')
  if(!mobile){
    await style.selectOption('model')
    await roof(canvas,p=>p.n<stage.n/8)
    await style.selectOption('estate')
    await roof(canvas,p=>p.n>=stage.n*.95)
    await tool('tab:地形')
    await tool('tile:s')
    const {width,height}=await canvas.boundingBox()
    await canvas.click({position:{x:width*.53,y:height*.44}})
    await tool('tab:层级')
    await world.locator('[data-act^="focus:"]:has([data-art="field"])').click()
    await world.locator('[data-prop=name]').fill('春麦田')
    await world.locator('[data-prop=name]').press('Tab')
  }
  await tool('save')
  await page.waitForFunction(k=>localStorage.getItem(k),versions)
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k))[0].project,versions)
  const map=saved.maps.find(m=>m.id===id)
  assert.equal(map.title,title)
  assert.equal(map.style,'estate')
  assert(map.tiles.includes('p')&&map.tiles.includes('g'))
  for(const kind of ['cottage','oak','well','field','hero'])assert(map.objs.some(o=>o.kind===kind),kind)
  if(!mobile){
    assert(map.tiles.includes('s'))
    assert.equal(map.objs.find(o=>o.kind==='field').name,'春麦田')
  }
  // Open the built-in read-only demo with an unrelated saved scene already
  // present. It must neither consume that scene nor write back to storage.
  const storage=()=>page.evaluate(()=>({...localStorage}))
  const before=await storage()
  await page.goto(prefix+'ver-005/scenes/?demo=farm')
  const demo=page.locator('#studio.play[data-player="1"][data-art=ready] #stage')
  await demo.waitFor()
  assert.equal(await page.locator('#level').textContent(),'平原农场')
  assert(await page.locator('[data-act=save]').isHidden())
  assert(await page.locator('[data-act=edit]').isHidden())
  for(const file of ['plains.webp','cabin-plains.webp','walker.png','scenery.webp']){
    assert([...seen].some(s=>s.endsWith('/'+file)),file)
  }
  const start=await roof(demo)
  await page.keyboard.press('a')
  const {x,y}=await roof(demo,p=>p.n>100&&p.x>start.x+8)
  if(mobile)await demo.tap({position:{x,y}})
  else await demo.click({position:{x,y}})
  const dialog=page.locator('#dialog[open]')
  await dialog.waitFor()
  assert.match(await dialog.textContent(),/蓝瓦小屋.*窗台/s)
  await press(dialog.locator('[data-act=close]').last())
  assert.deepEqual(await storage(),before)
  assert.deepEqual(issues,[])
  await context.close()
  console.log(mobile?'Mobile':'Desktop','· farm preview, editable objects, saved style, walking and read-only demo passed')
}
async function check(mobile){
  const {page,context,issues,seen}=await profile(mobile)
  await page.addInitScript(({old,previous})=>{
    if(window===parent&&!localStorage.getItem(old))localStorage.setItem(old,JSON.stringify(previous))
  },{old,previous})
  const load=()=>page.waitForSelector('#testGame:not(:disabled)')
  const at=sel=>page.locator(sel)
  const click=async sel=>mobile?at(sel).tap():at(sel).click()
  const data=k=>page.evaluate(name=>JSON.parse(localStorage.getItem(name)),k)
  await page.goto(prefix)
  await load()
  assert.equal(await at('#nTiles').textContent(),'1,054')
  assert.equal(await at('#outline button').count(),88)
  assert.equal(await data(key),null)
  await click('#files')
  await click('#migrate')
  assert.equal(await data(key),null)
  await click('#storePlan')
  await page.waitForFunction(k=>localStorage.getItem(k)!==null,key)
  assert.deepEqual(await data(key),previous)
  if(mobile)await click('#gallery')
  await click('#catalog [data-id=forge]')
  if(mobile)await click('#details')
  assert.equal(await at('#coordX').inputValue(),'1722')
  await at('#coordX').fill('1714')
  await at('#coordX').press('Enter')
  if(mobile)await click('#hideDetails')
  await click('#undoPlan')
  assert.equal(await at('#coordX').inputValue(),'1722')
  await click('#redoPlan')
  assert.equal(await at('#coordX').inputValue(),'1714')
  if(!mobile){
    await click('#toggleGrid')
    await click('#viewNight')
    await click('#modelInfo')
    await click('[data-mode=ground]')
    await click('[data-mode=upper]')
    await click('#arrange')
    assert.equal(await at('#coordX').inputValue(),'1714')
    await click('#verify')
    assert.match(await at('#status').textContent(),/通行检查通过/)
  }
  await click('#storePlan')
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).buildings.find(s=>s.id==='forge').x===1714,key)
  assert.deepEqual(await data(key),original)
  await page.reload()
  await load()
  if(mobile){await click('#files');await click('#mobileHistory')}
  else await click('#historyList')
  await click('#versions button:nth-child(2)')
  assert.deepEqual(await data(key),original)
  await click('#storePlan')
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).buildings.find(s=>s.id==='forge').x===1722,key)
  await click('#testGame')
  const game=page.frameLocator('#game')
  await game.locator('iframe[src*="scene.html"]').first().waitFor({state:'attached'})
  await page.waitForFunction(()=>document.querySelector('#game').contentWindow.location.search.includes('previewLayout=1'))
  await page.waitForTimeout(1500)
  assert([...seen].some(s=>s.endsWith('/world/river-street.js')))
  await click('#stopGame')
  await checkPortal(page,mobile,click)
  assert.deepEqual(await data(old),previous)
  assert.deepEqual(await data(key),previous)
  assert.deepEqual(issues,[])
  await context.close()
  console.log(mobile?'Mobile':'Desktop','· migration, edit, undo, versions, practice, scene creation and two plaza round trips passed')
}
try{
  for(const mobile of [false,true]){await check(mobile);await checkFarm(mobile)}
}finally{await browser.close()}
