// Exercises only the local, unsigned Editor preview in a fresh Chromium context.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const root='http://127.0.0.1:8147/'
async function verify(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true})
  const ctx=await browser.newContext({viewport:{width:1370,height:930}})
  ctx.setDefaultTimeout(20000)
  const errors=[]
  ctx.on('page',p=>p.on('pageerror',e=>{errors.push(e.message);console.log('Client error:',String(e))}))
  const page=async path=>{
    const p=await ctx.newPage()
    await p.goto(root+path,{waitUntil:'domcontentloaded'})
    return p
  }
  try{
    const asset='asset=Wildlife%2F1%2F5'
    const dashboard=await page('toolbox/admin/pet-rules.html?'+asset)
    await dashboard.locator('#details').waitFor()
    assert.equal(await dashboard.locator('#harvests').inputValue(),'700')
    assert.equal(await dashboard.locator('#window').inputValue(),'450')
    assert.equal(await dashboard.locator('#roster button').count(),15)
    console.log('Dashboard loaded 15 species')
    const studio=await page('toolbox/studio/?library=1&'+asset)
    const library=studio.locator('#assets .petRuleBook')
    await library.filter({hasText:'700'}).waitFor()
    const editor=await page('editor/?view=encounters&version=004&'+asset)
    const trail=editor.frameLocator('#encounters iframe')
    await trail.locator('#scout:enabled').waitFor()
    await trail.locator('#rarity').filter({hasText:'M005'}).waitFor()
    assert.notEqual(await trail.locator('#spawn').innerText(),'0%')
    const game=await page('editor/?view=play&version=004')
    const farm=game.frameLocator('#play iframe')
    await farm.locator('#play:enabled').waitFor()
    await farm.locator('[data-open=album]:visible').first().click()
    await farm.locator('.book-tab').filter({hasText:'Pets'}).click()
    await farm.locator('.book-tile').filter({hasText:'Gaia Dragon'}).click()
    const card=farm.locator('.book-detail')
    await card.filter({hasText:'700'}).waitFor()
    console.log('Collection, Pet Studio and encounters all read the same species')
    await dashboard.locator('#harvests').fill('717')
    await dashboard.locator('#save').click()
    await dashboard.locator('#status').filter({hasText:'已保存'}).waitFor()
    await library.filter({hasText:'717'}).waitFor()
    await card.filter({hasText:'717'}).waitFor()
    await trail.locator('#spawn').filter({hasText:/^0%$/}).waitFor()
    await dashboard.reload()
    await dashboard.locator('#details').waitFor()
    assert.equal(await dashboard.locator('#harvests').inputValue(),'717')
    await dashboard.locator('#reset').click()
    await dashboard.locator('#save').click()
    await library.filter({hasText:'700'}).waitFor()
    console.log('Verified cross-tab save, reload, individual eligibility and reset')
    await game.bringToFront()
    await farm.locator('#dismiss').click()
    await farm.locator('#play').click()
    const badge=farm.getByRole('button',{name:/Scout ready/})
    await badge.waitFor()
    await dashboard.locator('#rate').fill('0')
    await dashboard.locator('#save').click()
    await badge.waitFor({state:'hidden'})
    await dashboard.locator('#resetRate').click()
    await dashboard.locator('#save').click()
    await badge.click()
    const gate=game.frameLocator('#encounters iframe')
    await gate.locator('#toast').filter({hasText:/Choose Scout/}).waitFor()
    assert.equal(await gate.locator('#rolled').innerText().then(t=>/Empty trail|Found /.test(t)),false)
    await gate.locator('#scout').click()
    await gate.locator('#rolled').filter({hasText:/Empty trail|Found /}).waitFor()
    console.log('Verified farm prompt, pause at the gate and explicit Scout')
    assert.deepEqual(errors,[])
  } catch(e){
    for(const p of ctx.pages())for(const f of p.frames()){
      if(!f.url().startsWith(root))continue
      console.log(f.url(),(await f.locator('body').innerText({timeout:1000}).catch(()=>'' )).slice(0,540))
    }
    throw e
  }finally{await browser.close()}
}
verify().catch(e=>{console.error(e);process.exitCode=1})
