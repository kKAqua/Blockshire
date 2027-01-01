// Test the plot panel against a deterministic clock. No wallet or public RPC.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright-core'

const base=join(process.argv[2]||'.','frontend/ver-005/game')
const source=readFileSync(join(base,'index.html'),'utf8')
const css=source.match(/<link rel="stylesheet" href="\.\/[^"]+">/g).join('\n')
const dialog=source.match(/<dialog id="panel"[\s\S]*?<\/dialog>/)[0]
const dock=source.match(/<nav id="dock"[\s\S]*?<\/nav>/)[0]
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${css}${dialog}<main id="game">${dock}</main>
<script type="module">
import {renderField} from './field.mjs'
import {mountHotbar} from './hotbar.mjs'
const panel=document.querySelector('#panel')
document.querySelector('#dock').hidden=false
const bar=mountHotbar(document.querySelector('#hotbar'),{enabled:()=>!panel.open,changed:()=>{},focus:()=>{}})
bar.update(new Map([[7002,{id:7002,name:'Watering can',uses:2,capacity:3,count:'1'}]]))
const plot={used:true,crop:0,plantedAt:0n,hydratedAt:279n,watered:true,dead:false,mature:false,percent:42}
const account='test'
const state={account,playing:true,speed:1,rules:{wear:{7002:1n}},gearRules:{wateringBps:1000,can:{uses:3}},
  journey:{garden:{plots:[plot],unlockedPlots:1,climate:'plains'},draws:[{},{},{equipped:0n}]}}
let tick=568n,weather=0,refresh
const frame=()=>state.live={tick,weather,blockTag:Number(tick)}
const c={
  Homestead:{interface:{hasFunction:()=>true},epochBlock:()=>0n,currentWorld:()=>[{},weather],
    inspect:()=>[{...plot,crop:0n,waterCost:1n,weatherDead:false,intervalBps:2500,damageBps:5000,deathBps:7500,
      clock:{duration:1800n,lastBlock:tick,progress:(tick+189n)*10000n}},false]},
  Items:{balanceOf:()=>1n},Workshop:{usesLeft:()=>2n},FarmBalance:{actionWear:()=>1n},
  TalentLogic:{ratesForTags:()=>[10000n,10000n]}}
const host=document.querySelector('#body')
window.reviews=0
function paint(){
  frame()
  renderField(host,{account,state,c,heldItem:bar.heldItem,section:'plot',detail:{site:'farm',plot:0},onClock:fn=>refresh=fn,
    rows:[{collection:'Farm',id:4000,name:'Wheat'}],send:async plan=>{
      await plan.validate()
      window.reviews++
      plot.hydratedAt=tick
      paint()
    }})
}
document.querySelector('#heading').textContent='Plot 1'
window.openPlot=()=>{panel.showModal();paint()}
window.openPlot()
window.advance=()=>{tick=729n;refresh(frame())}
window.rain=()=>{weather=2;refresh(frame())}
window.dry=()=>{weather=0;refresh(frame())}
</script>`
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(path=>existsSync(path)),headless:true})
try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.pathname.slice(1)
    if(url.hostname!=='blockshire.test'||file.includes('..'))return route.abort()
    if(!file)return route.fulfill({body:html,contentType:'text/html'})
    const path=join(base,file)
    if(!existsSync(path)||!/[.](?:css|js|mjs|woff2?)$/.test(file))return route.abort()
    return route.fulfill({path,contentType:file.endsWith('.css')?'text/css':file.endsWith('.woff')?'font/woff':'text/javascript'})
  })
  page.setDefaultTimeout(6000)
  for(const [width,height] of [[1280,800],[390,844]]){
    await page.setViewportSize({width,height})
    await page.goto('https://blockshire.test/')
    const button=page.locator('#body .actions button')
    async function verify(label,disabled){
      await page.waitForFunction(([value,off])=>{
        const b=document.querySelector('#body .actions button')
        return b&&b.textContent===value&&b.disabled===off
      },[label,disabled])
      await page.evaluate(()=>document.fonts.ready.then(()=>true))
      assert.ok(await page.locator('#body').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Horizontal overflow at '+width)
      assert.ok(await button.evaluate(b=>b.scrollWidth<=b.clientWidth+1))
    }
    await page.locator('.growth-eta').filter({hasText:/Matures/}).waitFor()
    assert.equal(await button.count(),0,'No watering without a selected tool')
    await page.keyboard.press('1')
    assert.equal(await page.locator('.quick-slot[aria-pressed=true]').count(),0)
    await page.keyboard.press('Escape')
    await page.locator('#panel').waitFor({state:'hidden'})
    assert.equal(await page.locator('.quick-slot').count(),9)
    assert.ok(await page.locator('.quick-slot').evaluateAll(slots=>slots.every(b=>{
      const bounds=b.getBoundingClientRect()
      return bounds.width>=28&&bounds.left>=0&&bounds.right<=innerWidth&&bounds.bottom<=innerHeight
    })),'Nine hotbar slots fit the viewport at '+width)
    await page.keyboard.press('9')
    assert.equal(await page.locator('.quick-slot').nth(8).getAttribute('aria-pressed'),'true')
    await page.keyboard.press('1')
    assert.equal(await page.locator('.quick-slot').first().getAttribute('aria-pressed'),'true')
    await page.evaluate(()=>window.openPlot())
    await verify('Watered · 5m 22s',true)
    await button.evaluate(b=>b.click())
    assert.equal(await page.evaluate(()=>window.reviews),0)
    await page.evaluate(()=>window.advance())
    await verify('Water plot',false)
    await button.click()
    await verify('Fully watered',true)
    assert.equal(await page.evaluate(()=>window.reviews),1)
    await page.evaluate(()=>window.rain())
    await page.locator('.rain-note').filter({hasText:'Rain keeps the soil moist'}).waitFor()
    assert.equal(await button.count(),0)
    assert.equal(await page.evaluate(()=>window.reviews),1)
    await page.getByRole('tab',{name:'Crop details'}).click()
    await page.getByText(/Full · Rain is watering this crop/).waitFor()
    const timeline=page.locator('.soil-timeline')
    await timeline.waitFor()
    assert.equal(await timeline.locator('strong').count(),3)
    assert.ok(await page.locator('#body').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
    await page.getByRole('tab',{name:'Care'}).click()
    await page.evaluate(()=>window.dry())
    await verify('Fully watered',true)
    console.log('Passed plot countdown, manual action, safe maturity and rain at '+width+' x '+height)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
