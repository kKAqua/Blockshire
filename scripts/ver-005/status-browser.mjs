// Exercise the shipped panel, styles, fonts and Editor actions without a wallet.
// All requests stay inside the test. No server, accounts or external assets.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright-core'

const base=join(process.argv[2]||'.','frontend/ver-005/game')
const pageSource=readFileSync(join(base,'index.html'),'utf8')
const css=pageSource.match(/<link rel="stylesheet" href="\.\/[^"]+">/g).join('\n')
const panel=pageSource.match(/<dialog id="panel"[\s\S]*?<\/dialog>/)[0]
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${css}${panel}
<script type="module">
import {newVitals,rest,wakeUp,projected} from './vitality.mjs'
import {statusPanel} from './vitality-ui.mjs'
const state=newVitals(undefined,100)
wakeUp(state,100)
let now=100
window.foodSubmissions=0
function paint(){
  const host=document.querySelector('#body')
  host.replaceChildren()
  statusPanel(host,{v:projected(state,now),house:0,sceneId:'room-0-0',rows:[],stock:()=>3,heldItem:()=>window.held??null,bed:true,practice:true,
    submit(method){
      if(method==='eat')window.foodSubmissions++
      if(method==='sleep')rest(state,0,now)
      else if(method==='wake')wakeUp(state,now)
      else throw Error('Unexpected action')
      paint()
    }})
}
document.querySelector('#heading').textContent='Character status'
document.querySelector('#panel').showModal()
paint()
window.advance=seconds=>{now+=seconds;paint()}
</script>`

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(path=>existsSync(path)),headless:true})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.pathname.slice(1)
    if(url.hostname!=='blockshire.test'||file.includes('..'))return route.abort()
    if(!file)return route.fulfill({body:html,contentType:'text/html'})
    const path=join(base,file)
    if(!existsSync(path)||!/[.](?:css|js|mjs|woff2?)$/.test(path))return route.abort()
    return route.fulfill({path,contentType:path.endsWith('.css')?'text/css':path.endsWith('.woff')?'font/woff':'text/javascript'})
  })
  page.setDefaultTimeout(5000)
  for(const [width,height] of [[1280,800],[390,844]]){
    await page.setViewportSize({width,height})
    await page.goto('https://blockshire.test/')
    const sleep=page.getByRole('button',{name:'Sleep here'}),wake=page.getByRole('button',{name:'Wake up'})
    const body=page.locator('#body')
    await sleep.waitFor()
    await page.evaluate(()=>document.fonts.ready.then(()=>true))
    const verify=async message=>{
      const result=await body.evaluate(e=>({text:e.textContent,overflow:e.scrollWidth-e.clientWidth}))
      assert.match(result.text,message)
      assert.ok(result.overflow<=1,'Horizontal overflow at '+width+'px: '+result.overflow)
    }
    await verify(/Awake · −40 stamina/)
    await verify(/Meal in 1h 30m · Sleep in 1h 30m/)
    await sleep.click()
    await page.evaluate(()=>window.advance(28800))
    await verify(/Fully rested/)
    await verify(/Satiety · 92 \/ 100/)
    await verify(/Awake time paused · Rest counted/)
    await wake.click()
    await page.evaluate(()=>window.advance(1800))
    await verify(/Stamina · 80 \/ 100/)
    const food=page.getByRole('tab',{name:'Food'}),eat=page.getByRole('button',{name:'Eat',exact:true})
    await food.click()
    await verify(/Select food in the hotbar/)
    assert.equal(await eat.count(),0,'Empty hands cannot eat from stock')
    await page.evaluate(()=>{window.held=4006;window.advance(0)})
    await food.click()
    assert.equal(await eat.count(),1)
    await verify(/Strawberry/)
    // A stale control after a stock update cannot submit a different food.
    await page.evaluate(()=>{window.held=6001})
    await eat.click()
    assert.equal(await page.evaluate(()=>window.foodSubmissions),0)
    await verify(/Stamina · 80 \/ 100/)
    await page.getByRole('tab',{name:'Rest',exact:true}).click()
    await sleep.click()
    await page.evaluate(()=>window.advance(240))
    await verify(/Fully rested/)
    await wake.click()
    await verify(/Stamina · 100 \/ 100/)
    await page.evaluate(()=>window.advance(3600))
    await verify(/Meal due · Sleep in 30m 0s/)
    await verify(/Awake · −50 stamina/)
    await page.evaluate(()=>window.advance(1800))
    await verify(/Meal due · Sleep due/)
    await sleep.click()
    await page.evaluate(()=>window.advance(59))
    await verify(/Rest counts in 1s/)
    await page.evaluate(()=>window.advance(1))
    await verify(/Rest counted/)
    await wake.click()
    await verify(/Meal due · Sleep in 1h 30m/)
    console.log('Passed character panel sleep and wake at '+width+' x '+height)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
