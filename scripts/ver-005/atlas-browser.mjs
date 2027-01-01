// node scripts/ver-005/atlas-browser.mjs <exported editor/005 directory>
// Exercise the installed editor and both real game frames in isolated profiles.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {scenes} from '../../tools/ver-005/editor/scenes.mjs'

const root=resolve(process.argv[2]),prefix='https://kkaqua.github.io/Blockshire/editor/005/'
const places=[...scenes.keys()].filter(id=>id!=='layout')
assert.equal(places.length,39)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})

function expectedBoot(id){
  const [kind,i,j]=id.split('-')
  if(kind==='farm')return [kind,id,+i,+j,'']
  if(kind==='ranch')return [kind,id,+i,0,'']
  if(kind==='room')return [kind,id,0,+i,'']
  const spot=i===undefined?id:['inside','upper'][i]+'-'+kind
  return ['market','market',0,0,id==='market'?'':spot]
}
async function preview(page,id,index){
  const frame=page.locator('#atlasFrame'),game=page.frameLocator('#atlasFrame')
  assert.equal(await page.locator('#atlasChoice').inputValue(),id)
  assert.equal(await frame.getAttribute('src'),prefix+'ver-005/play/editor.html?'+scenes.get(id).params+'&atlas=1')
  assert.equal(await frame.getAttribute('credentialless'),'')
  if(id==='entry'){
    await game.locator('#splash #play:not([disabled])').waitFor()
    assert.match(await game.locator('#play').innerText(),/Try activation/i)
  }else if(id==='draw'){
    await game.locator('#draw:not([hidden])').waitFor()
  }else{
    const scene=game.frameLocator('iframe[src*="scene.html"]').first()
    await scene.locator('#world').waitFor()
    await scene.locator('#cover').waitFor({state:'hidden'})
    assert.deepEqual(await scene.locator('#world').evaluate(()=>window.atlasBoot),expectedBoot(id))
  }
  assert.equal(await game.locator('#network').textContent(),'Editor · No wallet')
  await page.locator('#atlasStatus').filter({hasText:new RegExp('^'+(index+1)+' / 39 ')}).waitFor()
}
async function check(mobile){
  const name=mobile?'mobile':'desktop',issues=[]
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    const file=resolve(root,url.pathname.slice(new URL(prefix).pathname.length)+(url.pathname.endsWith('/')?'index.html':''))
    if(!url.href.startsWith(prefix)||!file.startsWith(root+sep)||!existsSync(file)){
      issues.push(url.href)
      return route.abort()
    }
    return route.fulfill({path:file,headers:{'access-control-allow-origin':'*'}})
  })
  await context.routeWebSocket('**/*',socket=>{issues.push(socket.url());socket.close()})
  // Observe the renderer's actual incoming boot message, including the shop floor.
  await context.addInitScript(()=>{
    if(location.pathname.endsWith('/world/scene.html'))addEventListener('message',event=>{
      if(event.source!==parent||event.data?.type!=='boot')return
      const {gear,scene,arrival}=event.data
      window.atlasBoot=[scene.kind,scene.id,gear.region,gear.house,arrival]
    })
  })
  const page=await context.newPage()
  page.setDefaultTimeout(24000)
  page.on('pageerror',error=>issues.push(error.stack))
  const click=selector=>mobile?page.locator(selector).tap():page.locator(selector).click()
  const state=()=>page.evaluate(()=>[document.querySelector('#game').src,
    ...Object.keys(localStorage).sort().filter(key=>key.startsWith('blockshire.studio.')).map(key=>[key,localStorage.getItem(key)])])
  await page.goto(prefix+'classic.html')
  await page.locator('#openAtlas:enabled').waitFor()
  const original=await state()
  await click('#openAtlas')
  const choice=page.locator('#atlasChoice')
  assert.deepEqual(await choice.locator('option').evaluateAll(options=>options.map(o=>o.value)),[...scenes.keys()])
  assert.ok(await page.locator('#sceneAtlas').evaluate(d=>d.open&&d.scrollWidth<=innerWidth))
  // Visit the farm family early on touchscreens too. It relies on preserving
  // route-specific house and district when the editor's draft is bypassed.
  const firstFarm=places.indexOf('farm-0-0')
  const order=mobile?[places[0],...places.slice(firstFarm),...places.slice(1,firstFarm)]:places
  for(const [step,id] of order.entries()){
    try{
      if(step===1&&!mobile)await click('#atlasNext')
      else if(step>0)await choice.selectOption(id)
      await preview(page,id,places.indexOf(id))
      if((step+1)%10===0)console.log(name+' '+(step+1)+'/39')
      assert.deepEqual(issues,[])
    }catch(error){
      throw new Error(name+' '+id+' '+issues.join(', '),{cause:error})
    }
  }
  await click('#atlasClose')
  await page.locator('#atlasFrame').waitFor({state:'detached'})
  await click('#openAtlas')
  await choice.selectOption('layout')
  await page.locator('#sceneAtlas').waitFor({state:'hidden'})
  await page.locator('#atlasFrame').waitFor({state:'detached'})
  assert.equal(await page.locator('#sceneChoice').inputValue(),'')
  assert.deepEqual(await state(),original)
  assert.deepEqual(issues,[])
  await context.close()
  console.log(name+': all 39 no-wallet previews and return to layout passed')
}
try{
  await Promise.all([check(false),check(true)])
}finally{
  await browser.close()
}
