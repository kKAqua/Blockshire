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
async function check(mobile){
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
  assert.deepEqual(await data(old),previous)
  assert.deepEqual(await data(key),previous)
  assert.deepEqual(issues,[])
  await context.close()
  console.log(mobile?'Mobile':'Desktop','· native plan, migration, edit, undo, versions, 005 practice and isolation passed')
}
try{await check(false);await check(true)}finally{await browser.close()}
