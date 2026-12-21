import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const base=process.argv[2]
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']})
const context=await browser.newContext()
const pages=[],errors=[]
try{
  for(const path of ['/ver-004/?asset=Farm%2F1%2F5000#nfts','/toolbox/assets/?asset=Farm%2F1%2F5000','/editor/?view=play&version=004&plaza=1&spot=fishery','/toolbox/studio/']){
    const page=await context.newPage()
    pages.push(page)
    page.on('pageerror',e=>{console.error(path,e.message);errors.push(e.message)})
    page.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url())})
    page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,220))})
    await page.goto(base+path,{waitUntil:'domcontentloaded'})
    await page.evaluate(()=>window.BS.ready)
    console.log(path,(await page.locator('body').innerText()).slice(0,100))
  }
  const [admin,assets,editor]=pages
  await admin.getByText('同步到工具箱',{exact:true}).first().waitFor({state:'attached',timeout:15000})
  await admin.evaluate(async()=>{
    const v=BS.operatingDefaults()
    v.savedAt=Date.now()
    v.animalTerms[0].budget=615
    await BS.saveOperating(v,0)
  })
  for(const page of pages.slice(1)){
    await page.waitForFunction(()=>BS.read('operating','ver-004-rc4')?.animalTerms[0].budget===615,null,{timeout:10000})
  }
  await assets.getByText(/615 SEED/).first().waitFor({state:'attached',timeout:10000})
  const play=editor.frames().find(f=>f.url().includes('ver-004/play/editor.html'))
  assert(play,'Missing Ver. 004 Editor frame')
  await play.waitForLoadState('load')
  const kit=await context.newPage()
  kit.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  pages.push(kit)
  await kit.goto(base+'/ver-004/usdc-deploy/')
  await kit.waitForFunction(()=>document.querySelector('#usdc')?.textContent.includes('0x036CbD53842c5426634e7929541eC2318f3dCF7e'),null,{timeout:12000})
  assert.equal(await kit.locator('#steps li').count(),19)
  assert.doesNotMatch(await kit.locator('body').innerText(),/MockUSDC|USDT/)
  assert.deepEqual(errors,[])
  console.log('Browser confirmed Dashboard to Studio and Editor sync and a running Ver. 004 frame')
} catch(error){
  for(const page of pages)console.log(page.url(),(await page.locator('body').innerText()).slice(0,650))
  throw error
} finally {await browser.close()}
