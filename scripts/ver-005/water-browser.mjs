// Test the plot panel against a deterministic clock. No wallet or public RPC.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright-core'

const base='frontend/ver-004/game',overlay='frontend/ver-005/game'
const source=readFileSync(join(base,'index.html'),'utf8')
const css=source.match(/<link rel="stylesheet" href="\.\/[^"]+">/g).join('\n')
const dialog=source.match(/<dialog id="panel"[\s\S]*?<\/dialog>/)[0]
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${css}${dialog}
<script type="module">
import {renderField} from './field.mjs'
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
  renderField(host,{account,state,c,section:'plot',detail:{site:'farm',plot:0},onClock:fn=>refresh=fn,
    rows:[{collection:'Farm',id:4000,name:'Wheat'}],send:async plan=>{
      await plan.validate()
      window.reviews++
      plot.hydratedAt=tick
      paint()
    }})
}
document.querySelector('#heading').textContent='Plot 1'
document.querySelector('#panel').showModal()
paint()
window.advance=()=>{tick=729n;refresh(frame())}
window.rain=()=>{weather=2;refresh(frame())}
</script>`
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true})
try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.pathname.slice(1)
    if(url.hostname!=='blockshire.test'||file.includes('..'))return route.abort()
    if(!file)return route.fulfill({body:html,contentType:'text/html'})
    const path=[join(overlay,file),join(base,file)].find(p=>existsSync(p))
    if(!path||!/[.](?:css|js|mjs|woff2?)$/.test(file))return route.abort()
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
    await verify('Watered · 5m 22s',true)
    await button.evaluate(b=>b.click())
    assert.equal(await page.evaluate(()=>window.reviews),0)
    await page.evaluate(()=>window.advance())
    await verify('Water plot',false)
    await button.click()
    await verify('Fully watered',true)
    assert.equal(await page.evaluate(()=>window.reviews),1)
    await page.evaluate(()=>window.rain())
    await verify('Rain · Watered',true)
    console.log('Passed plot countdown, manual action, safe maturity and rain at '+width+' x '+height)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
