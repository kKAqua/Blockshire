import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const base=process.argv[2]
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']})
const context=await browser.newContext()
const pages=[],errors=[]

async function checkBoutiqueGrid(page,store,shop,requireScroll=true){
  const original=page.viewportSize()
  try{
    for(const [width,height] of [[1156,790],[390,844],[320,568]]){
      await page.setViewportSize({width,height})
      const report=await store.evaluate(async (panel,requireScroll)=>{
        await document.fonts.ready
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        const grid=panel.querySelector('.bt-grid')
        const cards=[...grid.querySelectorAll('.bt-card:not([hidden])')]
        const issues=[]
        const rect=e=>e.getBoundingClientRect()
        const fits=(r,b)=>r.width>0&&r.height>0&&r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1
        let last=null
        for(const card of cards){
          const box=rect(card)
          const parts=['img, canvas','span','small'].map(selector=>rect(card.querySelector(selector)))
          if(!parts.every(r=>fits(r,box))||parts[0].bottom>parts[1].top+1||parts[1].bottom>parts[2].top+1)
            issues.push([card.textContent,'overlapping content',box.height])
          if(last&&box.left<last.right-1&&box.top<last.bottom-1)issues.push([card.textContent,'overlapping rows'])
          last=box
        }
        if(!grid.clientHeight||(requireScroll&&grid.scrollHeight<=grid.clientHeight)||grid.scrollWidth>grid.clientWidth+1)
          issues.push(['scroll area',grid.clientWidth,grid.scrollWidth,grid.clientHeight,grid.scrollHeight])
        return {issues,frame:innerWidth,rows:new Set(cards.map(c=>Math.round(rect(c).top))).size,cardHeight:rect(cards[0]).height}
      },requireScroll)
      console.log(shop,width,height,report)
      assert.deepEqual(report.issues,[],shop+' at '+width+'×'+height)
    }
    const result=await store.evaluate(panel=>{
      const list=()=>panel.querySelector('.bt-grid')
      // Furniture repaints the list. The fitting room keeps both categories
      // mounted, and the last visible item can belong to the first group.
      const last=()=>[...list().querySelectorAll('.bt-card:not([hidden])')].at(-1)
      const title=last().querySelector('span').textContent
      const overflow=list().scrollHeight>list().clientHeight
      list().scrollTop=list().scrollHeight
      last().click()
      return (!overflow||list().scrollTop>0)&&last().getAttribute('aria-pressed')==='true'&&
        panel.querySelector('.bt-details strong,.fit-summary strong').textContent===title
    })
    assert(result,shop+' lost the last item when scrolling and selecting')
  }finally{if(original)await page.setViewportSize(original)}
}

async function checkInteriors(){
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  try{
    page.on('pageerror',e=>{console.error('Room error:',e.message,e.stack);errors.push(e.message)})
    page.on('console',m=>{if(m.type()==='error')console.log('Room console:',m.text().slice(0,210))})
    page.on('framenavigated',f=>console.log('Editor navigation',f.url().slice(0,160)))
    const loaded=new Set()
    page.on('response',r=>{if(r.ok())loaded.add(new URL(r.url()).pathname)})
    await page.goto(base+'/editor/?version=004&view=design&scene=room-0-0&layers=1',{waitUntil:'domcontentloaded'})
    const design=page.frameLocator('#design iframe[src*="app-004.html"]')
    const link=design.locator('#arrange-room[href*="interior=0-0"]')
    await link.waitFor({timeout:45000})
    await design.locator('#loading').waitFor({state:'hidden'})
    for(const name of ['interiors/hearth-room.webp','furniture-items/1001.png','furniture-items/1002.png']){
      assert(loaded.has('/ver-004/play/'+name),'Editor DESIGN did not load '+name)
    }
    const href=await link.evaluate(el=>el.href)
    assert.equal(new URL(href).origin,new URL(base).origin)
    await page.goto(href,{waitUntil:'domcontentloaded'})
    const game=page.frameLocator('iframe[src*="ver-004/play/editor.html"]')
    const scene=game.frameLocator('iframe[src*="world/scene.html"]')
    const button=(root,name)=>root.getByRole('button',{name,exact:true})
    const closet=scene.locator('#placed [aria-label="Dressing Room"]')
    await closet.click({timeout:25000})
    const wardrobe=game.locator('#panel[open][data-section=wardrobe]')
    await wardrobe.locator('.wd-room').waitFor()
    await wardrobe.locator('#dismiss').click()
    await wardrobe.waitFor({state:'hidden'})
    const original=await game.locator('iframe[src*="world/scene.html"]').elementHandle()
    const stillHere=async()=>assert(await original.evaluate(f=>f.isConnected),'Replaced the active room')
    const arrange=game.locator('#decorate-room')
    await arrange.click()
    const decorate=game.locator('#game.arranging > #room-layout')
    const count=async n=>{
      const stage=decorate.locator('.home-stage')
      await stage.waitFor()
      const pieces=stage.locator('.home-piece')
      await pieces.nth(1).waitFor({state:n?'attached':'detached'})
      assert.equal(await pieces.count(),n)
    }
    await count(2)
    assert.equal(await game.locator('dialog[open]').count(),0)
    assert.equal(await decorate.locator('.home-shell,.home-resident,iframe').count(),0)
    await stillHere()
    const save=button(decorate,'Save layout')
    const tiles=decorate.locator('.home-list .home-tile:visible')
    // The old grid compressed every row to button height. Its thumbnails
    // overlapped even though the expected number of DOM nodes was present.
    async function checkFurnitureLayout(width,height){
      await page.setViewportSize({width,height})
      const result=await save.evaluate(async commit=>{
        await document.fonts.ready
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
        await frame();await frame()
        const panel=commit.closest('#room-layout')
        const stage=panel.querySelector('.home-stage'),list=panel.querySelector('.home-list')
        const box=el=>el.getBoundingClientRect()
        const inside=(inner,outer)=>inner.width>0&&inner.height>0&&inner.left>=outer.left-1&&
          inner.top>=outer.top-1&&inner.right<=outer.right+1&&inner.bottom<=outer.bottom+1
        const viewport={left:0,top:0,right:innerWidth,bottom:innerHeight}
        const failures=[]
        for(const [name,el] of [['room',stage],['list',list],['save',commit]]){
          const r=box(el)
          if(!inside(r,viewport)||!inside(r,box(panel)))failures.push([name,r.toJSON()])
        }
        if(innerWidth>=520){
          if(box(list).right>box(stage).left)failures.push(['drawer should sit on the left'])
          if(innerHeight>=630&&list.clientHeight<190)failures.push(['drawer fits too few cards',list.clientHeight])
        }
        const cards=[]
        for(const tile of list.querySelectorAll('.home-tile')){
          const r=box(tile),img=tile.querySelector('img'),id=tile.dataset.sku
          if(!img||!inside(box(img),r))failures.push(['thumbnail outside card',id,r.toJSON(),img&&box(img).toJSON()])
          for(const other of cards){
            const horizontal=Math.min(other.r.right,r.right)-Math.max(other.r.left,r.left)
            const vertical=Math.min(other.r.bottom,r.bottom)-Math.max(other.r.top,r.top)
            if(horizontal>1&&vertical>1)failures.push(['overlapping cards',other.id,id,horizontal,vertical])
          }
          cards.push({r,id})
        }
        const before=panel.scrollTop,top=list.scrollTop,stageY=box(stage).y
        list.scrollTo({top:top?0:list.scrollHeight,behavior:'instant'})
        await frame()
        const overflow=getComputedStyle(list).overflowY
        if(!['auto','scroll'].includes(overflow)||list.scrollTop===top||
          panel.scrollTop!==before||Math.abs(box(stage).y-stageY)>1){
          failures.push(['list must scroll independently',overflow,list.clientHeight,list.scrollHeight,top,list.scrollTop])
        }
        list.scrollTo({top,behavior:'instant'})
        return {width:innerWidth,height:innerHeight,tiles:cards.length,failures:failures.slice(0,4)}
      })
      assert.ok(Math.abs(result.width-width)<=1&&result.tiles>2&&!result.failures.length,
        'Furniture layout at '+width+'×'+height+' '+JSON.stringify(result))
    }
    await checkFurnitureLayout(1440,900)
    await checkFurnitureLayout(607,750)
    await checkFurnitureLayout(390,844)
    await checkFurnitureLayout(1440,900)
    const cabinet=decorate.locator('.home-stage .home-piece[data-index="1"]')
    const rotate=button(decorate.locator('.home-side'),'Rotate')
    await cabinet.click()
    const bond=decorate.locator('.home-pop .home-bond')
    assert.equal(await cabinet.getAttribute('data-bound'),'true')
    await bond.click()
    assert.equal(await cabinet.getAttribute('data-bound'),'false')
    await bond.click()
    assert.equal(await cabinet.getAttribute('data-bound'),'true')
    for(const turn of [1,2,3,0]){
      await rotate.click()
      assert.equal(await cabinet.getAttribute('data-turn'),String(turn),
        'Wardrobe turn '+turn+' · '+await decorate.locator('.home-note').innerText())
    }
    const search=decorate.locator('.home-search'),total=await tiles.count()
    await search.fill('Candle')
    await tiles.nth(total-1).waitFor({state:'hidden',timeout:4000})
    await decorate.locator('.home-list .home-tile[data-sku="54"]').waitFor({state:'visible'})
    assert.ok(await tiles.count()<total,'Candle search did not narrow the catalogue')
    await search.fill('')
    await tiles.nth(total-1).waitFor({state:'visible'})
    assert.equal(await tiles.count(),total)
    await decorate.locator('.home-tile[data-sku="3"]').click()
    const board=decorate.locator('.home-stage')
    const point=await board.evaluate(el=>({x:el.clientWidth*500/768,y:el.clientHeight*350/512}))
    await board.hover({position:point})
    await decorate.locator('.home-ghost').waitFor({state:'visible'})
    await board.click({position:point})
    await count(3)
    await button(decorate,'Undo').click()
    await count(2)
    await button(decorate,'Redo').click()
    await count(3)
    console.log('Desktop and mobile furniture grid, scrolling, four directions, search, preview, placement and undo verified')
    await button(decorate,'Clear room').click()
    await count(0)
    await button(decorate,'Restore basics').click()
    await count(2)
    await button(decorate,'Clear room').click()
    await button(decorate,'Save layout').click()
    await decorate.waitFor({state:'hidden'})
    await stillHere()
    await closet.waitFor({state:'hidden'})
    await arrange.click()
    await count(0)
    await button(decorate,'Restore basics').click()
    await count(2)
    await button(decorate,'Save layout').click()
    await decorate.waitFor({state:'hidden'})
    await closet.waitFor()
    await stillHere()
    await page.emulateMedia({reducedMotion:'no-preference'})
    await arrange.click()
    await count(2)
    await button(decorate,'Clear room').click()
    await count(0)
    await button(decorate,'Cancel').click()
    await decorate.waitFor({state:'detached'})
    await closet.waitFor()
    await stillHere()
    console.log('Same live room across Decorate, save, reopen and cancel, no dialog or second player')
    console.log('Editor DESIGN → cabin → curtain wardrobe → clear, save and restore starter furniture verified')
  }catch(error){
    for(const f of page.frames())console.log(f.url().slice(0,150),await f.evaluate(()=>({
      text:document.body.innerText.slice(0,350),
      panel:document.querySelector('#panel')?.outerHTML.slice(0,480),
      decor:document.querySelector('.home-note')?.textContent,
      turn:document.querySelector('.home-stage .home-piece[data-index="1"]')?.dataset.turn,
      catalog:document.querySelector('.home-list')?.childElementCount,
      viewport:[innerWidth,innerHeight],
      name:document.querySelector('#world')?.getAttribute('aria-label'),
      actions:Array.from(document.querySelectorAll('#placed [role=button]'),n=>n.getAttribute('aria-label')),
      scene:window.BS?.scene?.id
    })).catch(()=>null))
    throw error
  }finally{await page.close()}
}

// Each entry gets a fresh context: no saved Editor draw, game or toolbox draft.
async function checkGrove(editor){
  const path=editor?'/editor/?view=play&version=004':'/ver-004/play/'
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  try{
    page.setDefaultTimeout(10000)
    page.on('pageerror',e=>{console.error(path,e.message);errors.push(e.message)})
    await page.addInitScript(()=>{
      window.walletCalls=[]
      addEventListener('eip6963:requestProvider',()=>window.walletCalls.push('discovery'))
      window.ethereum={request:async({method})=>{window.walletCalls.push(method);return []}}
    })
    await page.goto(base+path,{waitUntil:'domcontentloaded'})
    const view=editor?page.frameLocator('iframe[src*="ver-004/play/editor.html"]'):page
    const splash=view.locator('#splash')
    const click=selector=>splash.locator(selector).click()
    const fit=async selectors=>{
      const clipped=await splash.evaluate(async(root,list)=>{
        await document.fonts.ready
        return list.filter(selector=>{
          const el=root.querySelector(selector)
          if(!el)return true
          const r=el.getBoundingClientRect()
          return !r.width||!r.height||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1
        })
      },selectors)
      assert.deepEqual(clipped,[],path+' missing or clipped: '+clipped.join(', '))
    }
    const welcome=view.locator('body[data-arrival=welcome] #splash #play:enabled')
    await welcome.waitFor({timeout:50000})
    assert.equal((await splash.locator('#network').textContent()).trim(),editor?'Editor · No wallet':'Local practice · No wallet')
    assert.equal((await splash.locator('#play span').textContent()).trim(),editor?'Try activation':'Practice Farm')
    const farm=await view.locator('#game[inert] #world iframe').elementHandle()
    const sameFarm=async()=>assert.ok(await farm.evaluate(frame=>
      frame.isConnected&&document.querySelector('#world iframe')===frame),path+' replaced the welcome farm')
    const collection='.buttons [data-open="album"]'
    const intro=['h1','#play',collection,'#theme']
    const openNav=async()=>{
      const menu=splash.locator('.hamburger')
      if(await menu.isVisible()&&await menu.getAttribute('aria-expanded')==='false')await menu.click()
    }
    for(const mobile of [false,true]){
      if(mobile)await page.setViewportSize({width:390,height:844})
      await fit(mobile?[...intro,'.hamburger']:intro)
      await click(collection)
      const album=view.locator('dialog#panel[open][data-section=album]')
      await album.locator('.book-tab[aria-pressed=true]').filter({hasText:'Equipment'}).waitFor()
      await album.getByRole('button',{name:'Characters',exact:true}).click()
      await album.locator('.book-tile').first().waitFor()
      await album.locator('#dismiss').click()
      await album.waitFor({state:'hidden'})
      await click('#theme[aria-checked=false]')
      await view.locator('#splash[data-theme=night] #theme[aria-checked=true]').waitFor()
      await click('#theme')
      await view.locator('#splash[data-theme=day] #theme[aria-checked=false]').waitFor()
      await openNav()
      await click('[aria-controls=seasons]')
      const choice=mobile?'[data-season="0"]':'[data-season="3"]'
      await click(choice)
      assert.equal(await splash.locator(choice).getAttribute('aria-pressed'),'true')
      await openNav()
      await click('[aria-controls=seasons]')
      await click('#seasons #explore')
      await splash.locator('#play').waitFor({state:'hidden'})
      await fit(['#wind','#regrow','#leave'])
      await click('#wind')
      await click('#regrow')
      await click('#leave')
      await welcome.waitFor()
    }
    await openNav()
    await click('[data-guide=start]')
    await view.locator('#grove-info[open]').waitFor()
    await view.locator('#grove-close').click()
    await view.locator('#grove-info').waitFor({state:'hidden'})
    // Sampling the bitmap catches a missing renderer even when the CSS sky is visible.
    assert.ok(await splash.locator('#garden').evaluate(canvas=>{
      const {width,height}=canvas
      const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data
      const colors=new Set()
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+3])colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2])
        if(colors.size>=8)return true
      }
      return false
    }),path+' empty grove canvas')
    await page.setViewportSize({width:1440,height:900})
    const action=(panel,name)=>panel.getByRole('button',{name,exact:true}).click()
    const offer=view.locator('body[data-arrival=activation] #admission')
    const draw=view.locator('body[data-arrival=draw] #draw')
    await click('#play')
    await action(offer,'Back to menu')
    await welcome.waitFor()
    await sameFarm()
    await click('#play')
    await action(offer,'Try Genesis Draw')
    await action(draw,'Draw Genesis')
    for(const name of ['Houses','Characters','Farms']){
      await action(draw,name+', Open pack')
      await draw.getByRole('button',{name:new RegExp('^'+name+', pack ')}).first().press('Enter')
      await action(draw,'Open pack')
      await action(draw,'Reveal card')
      if(name!=='Farms')await action(draw,'Next collection')
    }
    await sameFarm()
    await action(draw,'Enter Game')
    await splash.waitFor({state:'hidden'})
    await view.locator('body[data-arrival=playing] #game:not([inert]) #dock [data-open=album]').waitFor()
    const slots=view.locator('#hotbar .quick-slot')
    await slots.nth(8).waitFor({state:'visible'})
    assert.equal(await slots.count(),9)
    assert.equal(await view.locator('#hotbar [aria-pressed=true]').count(),0)
    const sizes=editor?[1440]:[1440,860,768,390,320,1440]
    for(const width of sizes){
      if(!editor)await page.setViewportSize({width,height:900})
      const ok=await view.locator('#dock').evaluate(async dock=>{
        await document.fonts.ready
        const rects=Array.from(dock.querySelectorAll('button'),el=>el.getBoundingClientRect()).filter(r=>r.width)
        return rects.every((r,i)=>r.left>=-0.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5&&
          !rects.slice(i+1).some(v=>v.left<r.right&&v.right>r.left&&v.top<r.bottom&&v.bottom>r.top))
      })
      assert(ok,path+' dock did not fit '+width)
    }
    await slots.first().click()
    await view.locator('#hotbar .quick-slot:first-child[aria-pressed=true]').waitFor()
    await view.frameLocator('iframe[src*="world/scene.html"]').locator('#world').press('Digit2')
    await view.locator('#hotbar .quick-slot:nth-child(2)[aria-pressed=true]').waitFor()
    await slots.nth(1).click()
    assert.equal(await view.locator('#hotbar [aria-pressed=true]').count(),0)
    await sameFarm()
    await farm.dispose()
    await view.locator('#user').click()
    const info=view.locator('#panel[open][data-section=profile]')
    await info.locator('.study-strip').waitFor()
    assert.equal(await info.locator('#body :is(button,input,select,.wd-room,.farm-bag)').count(),0)
    await info.locator('#dismiss').click()
    await view.locator('#money').click()
    await view.locator('#panel[open][data-section=account] #dismiss').click()
    assert.deepEqual(await splash.evaluate(()=>window.walletCalls),[],path+' contacted a wallet during practice')

    // Open the real wardrobe in a fixed cabin, independent of the drawn house.
    await page.goto(base+path+(editor?'&':'?')+'interior=0-0',{waitUntil:'domcontentloaded'})
    const closet=view.frameLocator('iframe[src*="world/scene.html"]').locator('#placed [aria-label="Dressing Room"]')
    await closet.waitFor({state:'visible',timeout:30000})
    const screen=await view.locator('#world iframe').first().elementHandle()
    const room=view.locator('dialog#panel[open][data-section=wardrobe]')
    async function dress(){
      await closet.click()
      await room.locator('.wd-sprite').waitFor()
    }
    await dress()
    const origin=await room.locator('.wd-species').textContent()
    assert.match(origin,/Fixed$/)
    const hat=room.locator('[aria-label^="Golden Eggshell"]')
    const selected=await hat.getAttribute('aria-pressed')==='true'
    const choice=selected?room.locator('[aria-label="Remove headwear"]'):hat
    await choice.click()
    if(!selected)await room.locator('[aria-label="Bind headwear"]').click()
    await room.locator('.wd-save').click()
    await room.waitFor({state:'hidden'})
    await dress()
    assert.equal(await room.locator('.wd-species').textContent(),origin)
    assert.equal(await choice.getAttribute('aria-pressed'),'true')
    assert.ok(await screen.evaluate(el=>el.isConnected),'Changing clothes replaced the current farm')
    await screen.dispose()
    if(!selected)await room.locator('[aria-label="Unbind headwear"]').waitFor()
    console.log(path,'Dressing room · preview, save, reopen and locked race verified')
    assert.deepEqual(await splash.evaluate(()=>window.walletCalls),[],path+' contacted a wallet during practice')
    console.log(path,'Collection, Grove, activation and three-pack entry on a single farm verified')
  }finally{await page.close()}
}

// Exercise the wallet build in a fresh phone tab with no connected wallet.
// Serve the released input, retry and checkout functions to this test only.
async function checkPendingHotbar(){
  const phone=await browser.newContext({viewport:{width:402,height:676},isMobile:true,hasTouch:true,deviceScaleFactor:3})
  try{
    const page=await phone.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    const root=base+'/ver-004/play/'
    const read=async name=>(await page.request.get(root+name)).text()
    const [game,checkout]=await Promise.all([read('chain-game.mjs'),read('rc7-checkout.mjs')])
    const slots=game.match(/^    hotbar\?\?=mountHotbar\([\s\S]*?^    \}\)$/m)?.[0]
    const send=game.match(/^let retryTimer[\s\S]*?(?=^async function performMany)/m)?.[0]
    const recover=checkout.match(/^export async function checkout\([\s\S]*?^\}/m)?.[0]
    const reconcile=(await read('rc7-session.mjs')).match(/^  async function recoverRequest\([\s\S]*?^  \}/m)?.[0]
    assert.ok(slots&&send&&recover&&reconcile,'Check the deployed wallet entry')
    await page.route('**/chain-game.mjs?*',route=>route.fulfill({contentType:'text/javascript',body:`
      import {mountHotbar} from './hotbar.mjs'
      const $=id=>document.getElementById(id),panel=$('panel'),review=$('review')
      const notices=[],notice=text=>notices.push(text),message=e=>e.message,arranging=()=>false
      const world={update(){},focus(){}}
      let hotbar,packs=false,refreshing,submitting=false,dialog,checks=0,writes=0,pending=true
      const session={state:{playing:true},pending:()=>pending?{hash:'test'}:null,changes:()=>null,
        async resume(){
          checks++
          await new Promise(done=>setTimeout(done,500))
          if(checks<5)throw Object.assign(Error('Waiting'),{pending:true})
          pending=false
        },execute(){writes++}}
      document.body.dataset.arrival='playing'
      $('splash').hidden=true
      $('game').hidden=$('dock').hidden=false
      ${slots}
      hotbar.update(new Map([[7002,{id:7002,name:'Watering can',count:'1',uses:1}],[3000,{id:3000,name:'Seed',count:'1'}]]))
      ${recover}
      ${send}
      window.checks=()=>({checks,writes,pending,notices,held:hotbar.heldItem()})
      window.reviewGroup=async()=>{
        const {reviewStored,pendingBatch,resumeBatch}=await import('./rc7-batch.mjs')
        const {inspectRequest,sameRequest}=await import('./wallet-recovery.mjs')
        const account='0x'+'ab'.repeat(20),id='expired-test-group',session={state:{blockTag:11}}
        const pending=()=>pendingBatch(account),identity=async()=>{},provider={}
        const check=(ok,reason)=>{if(!ok)throw Error(reason)}
        let flight,dirty,status=100,applied=0
        const wallet={async request({method}){
          if(method==='eth_chainId')return '0x14a34'
          if(method==='eth_accounts')return [account]
          if(method!=='wallet_getCallsStatus'){writes++;throw Error('Unexpected wallet request')}
          if(status===100)return {id,status,chainId:'0x14a34',atomic:true,version:'2.0.0'}
          throw Object.assign(Error('Unknown bundle ID'),{code:5730})
        }}
        ${reconcile}
        await resumeBatch(wallet,account,id,{timeoutMs:0}).catch(()=>{})
        const prior=pending()
        check(prior?.id===id,'Lost the original group')
        const apply=async change=>{applied++;return change.full&&change.reviewed&&change.blockNumber===11}
        await recoverRequest(prior,apply).catch(e=>check(e.review==='pending','Expected pending status'))
        check(!applied&&pending()?.id===id,'Active group was cleared')
        status=5730
        await recoverRequest(prior,async()=>false).catch(()=>{})
        check(pending()?.id===id,'Failed sync cleared a group')
        await recoverRequest(prior,apply)
        return {applied,pending:pending(),writes}
      }
      void send()
    `}))
    await page.clock.install({time:new Date('2026-12-27T13:00:00Z')})
    await page.clock.pauseAt(new Date('2026-12-27T13:00:01Z'))
    await page.goto(root+'testnet.html',{waitUntil:'domcontentloaded'})
    const status=()=>page.evaluate(()=>window.checks())
    const tap=async id=>{
      const box=await page.locator('#hotbar [data-item="'+id+'"]').boundingBox({timeout:5000})
      assert.ok(box&&box.y+box.height<=676)
      await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
      assert.equal((await status()).held,id)
    }
    await tap(7002)
    await page.clock.runFor(800)
    await tap(3000)
    await page.clock.runFor(10000)
    const waiting=await status()
    assert.ok(waiting.pending&&waiting.checks>=3)
    assert.equal(waiting.notices.length,1)
    await page.clock.runFor(20000)
    const done=await status()
    assert.equal(done.pending,false)
    assert.equal(done.writes,0)
    assert.equal(done.held,3000)
    assert.equal(done.notices.length,2)
    console.log('Mobile wallet hotbar verified during and between receipt checks')
    assert.deepEqual(await page.evaluate(()=>window.reviewGroup()),{applied:1,pending:null,writes:0})
    console.log('Expired group recovery verified after full sync, without a wallet write')
  }finally{await phone.close()}
}

// Exercise the published RC7 gallery with an outstanding house draw. Supply
// only a test snapshot, without a wallet, provider or live transaction.
async function checkPendingPack(){
  const page=await browser.newPage({viewport:{width:1280,height:760}})
  try{
    const root=base+'/ver-004/play/'
    const game=await (await page.request.get(root+'chain-game.mjs')).text()
    const path=game.match(/from '([.]\/draw\/rc7-index[.]mjs[?]v=[a-f0-9]{16})'/)?.[1]
    assert.ok(path,'Missing or unversioned wallet gallery')
    await page.route(root+'pack-test.html',route=>route.fulfill({contentType:'text/html',body:`
      <main id="draw"></main><script type="module">
      import {renderDraw} from '${path}'
      const draws=[0,1,2].map(pool=>({pool,state:2,request:BigInt(pool+1),bundled:true,held:[]}))
      const host=document.getElementById('draw')
      window.writes=window.reads=0
      const opts={account:'Smoke',state:{journey:{draws}},arrival:true,bundle:true,rows:[],
        perform(){window.writes++},performMany(){window.writes++},
        refresh(force,key,change){
          if(change?.scope==='draws'&&++window.reads===2){
            Object.assign(draws[1],{state:4,tokenId:0n,held:[0n]})
            renderDraw(host,opts)
          }
        }}
      renderDraw(host,opts)
      </script>`}))
    await page.goto(root+'pack-test.html')
    await page.locator('.pool[data-kind="1"]').click()
    await page.locator('.wheel .packet').first().press('Enter')
    const pack=await page.locator('.float:not([inert]) .booster').boundingBox({timeout:5000})
    const y=pack.y+pack.height*.1
    await page.mouse.move(pack.x+pack.width*.05,y)
    await page.mouse.down()
    await page.mouse.move(pack.x+pack.width*.95,y,{steps:12})
    await page.mouse.up()
    await page.locator('.slot:disabled .back').waitFor({timeout:3000})
    assert.equal(await page.locator('.slot .front').count(),0)
    await page.locator('[data-op=check]').click()
    await page.locator('[data-op=reveal]').click({timeout:3000})
    await page.locator('.slot.shown .front').waitFor({timeout:3000})
    assert.equal(await page.locator('.slot').count(),1)
    assert.deepEqual(await page.evaluate(()=>[window.reads,window.writes]),[2,0])
    console.log('RC7 pending pack opens once and unlocks without a wallet request')
  }finally{await page.close()}
}

// Load the exact plaza import from the staged wallet entry, with no provider or
// public connection. Check that both buttons are usable above the real dock.
async function checkWalletPlaza(){
  const page=await browser.newPage()
  try{
    const root=base+'/ver-004/play/'
    const game=await (await page.request.get(root+'chain-game.mjs')).text()
    const path=game.match(/from '([.]\/plaza[.]mjs[?]v=[a-f0-9]{16})'/)?.[1]
    assert.ok(path,'Missing wallet plaza import or stale cache pin')
    await page.route('**/chain-game.mjs?*',route=>route.fulfill({contentType:'text/javascript',body:`
      import {createPlaza} from '${path}'
      const $=id=>document.getElementById(id)
      const panel=$('panel')
      document.body.dataset.arrival='playing'
      $('splash').hidden=true
      $('game').hidden=$('dock').hidden=false
      const plaza=createPlaza({
        session:{},worldFocus(){},back(){},
        sheet(title,section){
          $('heading').textContent=title
          panel.dataset.section=section
          const host=document.createElement('div')
          host.className='stack'
          $('body').replaceChildren(host)
          panel.showModal()
          return host
        },
        close(){panel.close();$('body').replaceChildren()}
      })
      plaza.join(()=>{})
    `}))
    await page.goto(root+'testnet.html',{waitUntil:'domcontentloaded'})
    const rail=page.locator('.plaza-chat')
    const local=rail.getByRole('button',{name:'Local · 1',exact:true})
    const join=rail.getByRole('button',{name:'Join online',exact:true})
    await local.waitFor({timeout:12000})
    for(const [width,height] of [[1440,900],[390,844],[320,568]]){
      await page.setViewportSize({width,height})
      const rect=await join.boundingBox({timeout:5000})
      assert.ok(rect&&rect.x>=0&&rect.x+rect.width<=width&&rect.y>=0&&rect.y+rect.height<=height)
      await join.click({timeout:5000})
      const panel=page.locator('#panel[open][data-section=online]')
      assert.match(await panel.innerText({timeout:5000}),/wallet address/)
      await panel.getByRole('button',{name:'Stay local',exact:true}).click({timeout:5000})
      assert.ok(await local.isVisible())
      assert.equal(await panel.count(),0)
    }
    console.log('Wallet plaza Join online and Stay local verified at 1440, 390 and 320px')
  }finally{await page.close()}
}

// Use the deployed renderer and its actual dependency pins. No wallet, RPC,
// signing or chain writes. The only callbacks here record explicit intent.
async function checkCollection(){
  const page=await browser.newPage()
  const root=base+'/ver-004/play/'
  try{
    const game=await (await page.request.get(root+'chain-game.mjs')).text()
    const panels=game.match(/from '([.]\/rc7-panels[.]mjs[?]v=[a-f0-9]{16})'/)?.[1]
    assert.ok(panels)
    await page.route('**/chain-game.mjs?*',route=>route.fulfill({contentType:'text/javascript',body:''}))
    await page.goto(root+'testnet.html',{waitUntil:'domcontentloaded'})
    await page.evaluate(async path=>{
      const {renderPanel}=await import(path)
      const panel=document.querySelector('#panel'),host=document.createElement('div')
      panel.dataset.section='album'
      host.className='stack'
      document.querySelector('#body').replaceChildren(host)
      panel.showModal()
      const rows=['GenesisCharacters','Farms'].map(collection=>({collection,category:collection,
        id:'0',image:'./sprout.svg',name:collection}))
      const state={active:true,playing:true,journey:{draws:[
        {pool:0,held:[0n,1n],equipped:1n},{pool:2,held:[0n],tokens:[0n,4294967296n]}]},
        farmRoster:{character:1,active:0,equipped:[0],bindings:[{key:0,house:0}],limit:3,perType:1,
          owned:[{id:0,tokens:[0,4294967296]}],houses:[{id:0,name:'Cabin'}]}}
      window.intents=[]
      const open=(section,detail={})=>{
        host.replaceChildren()
        return renderPanel(host,{section,detail,rows,state,c:{},open,
          perform:op=>window.intents.push([op.action,String(op.id)]),
          replaceFarm:(...args)=>window.intents.push(args)})
      }
      window.equipmentHome=()=>open('album')
      window.card=collection=>open('album',{collection,id:'0'})
    },panels)
    for(const width of [1280,390,320]){
      await page.setViewportSize({width,height:800})
      await page.evaluate(()=>{window.intents=[];return window.equipmentHome()})
      const home=page.locator('#panel .book-tab').first()
      assert.equal(await home.textContent(),'Equipment')
      assert.equal(await home.getAttribute('aria-pressed'),'true')
      assert.ok(await page.locator('#panel').evaluate(p=>p.scrollWidth<=p.clientWidth+1))
      await page.locator('#panel .book-slot').filter({hasText:'#4294967296'}).click({timeout:5000})
      assert.equal(await page.getByLabel('Choose farm ID').inputValue(),'4294967296')
      await page.locator('#panel .book-back').click()
      await page.getByRole('button',{name:'Characters',exact:true}).click()
      await page.locator('#panel .book-tile.owned').click({timeout:5000})
      await page.getByRole('button',{name:'Equip now',exact:true}).click({timeout:5000})
      await page.evaluate(()=>window.card('Farms'))
      await page.getByLabel('Choose farm ID').selectOption('4294967296')
      await page.getByLabel('Choose a farm to replace').selectOption('0')
      await page.getByLabel('Choose a house').selectOption('0')
      assert.deepEqual(await page.evaluate(()=>window.intents),[['equip','0']])
      await page.getByRole('button',{name:'Review replacement'}).click({timeout:5000})
      assert.deepEqual(await page.evaluate(()=>window.intents),[['equip','0'],[4294967296,0,0]])
      assert.ok(await page.locator('#panel').evaluate(p=>p.scrollWidth<=p.clientWidth+1))
    }
    console.log('RC7 Collection verified at 1280, 390 and 320px')
  }finally{await page.close()}
}

try{
  await checkCollection()
  await checkPendingHotbar()
  await checkPendingPack()
  await checkWalletPlaza()
  await checkInteriors().catch(error=>{console.error(error);errors.push(error.message)})
  await checkGrove(false)
  await checkGrove(true)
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
  const [admin,assets,editor,studio]=pages
  await admin.getByText('同步到工具箱',{exact:true}).first().waitFor({state:'attached',timeout:15000})
  await admin.evaluate(async()=>{
    const v=BS.operatingDefaults()
    v.savedAt=Date.now()
    v.animalTerms[0].budget=115
    await BS.saveOperating(v,0)
  })
  for(const page of pages.slice(1)){
    await page.waitForFunction(()=>BS.read('operating','ver-004-rc4')?.animalTerms[0].budget===115,null,{timeout:10000})
  }
  await assets.getByText(/115 SEED/).first().waitFor({state:'attached',timeout:10000})
  const play=editor.frames().find(f=>f.url().includes('ver-004/play/editor.html'))
  assert(play,'Missing Ver. 004 Editor frame')
  await play.waitForLoadState('load')
  // A missing face can otherwise go unnoticed behind the browser's fallback.
  const checkPixel = async (frame, selector) => {
    const face = await frame.locator(selector).first().evaluate(async element => {
      const loaded = await document.fonts.load('16px "BlockShire Pixel"', 'PIXEL 0123456789')
      return [loaded.some(font => font.status === 'loaded'), getComputedStyle(element).fontFamily]
    })
    assert.equal(face[0], true, 'BlockShire Pixel unavailable on '+selector)
    assert.match(face[1], /BlockShire Pixel/)
  }
  await checkPixel(play, '#play')
  await checkPixel(play, '#clock')
  await checkPixel(play.frameLocator('iframe[src*="world/scene.html"]'), '#talk')
  await checkPixel(studio, 'html')
  console.log('BlockShire Pixel loaded in player, HUD, sandboxed world and Studio')
  const startup=await play.evaluate(async()=>{
    const {createPractice,act,advance,planting,tradeProduce}=await import('./practice.mjs')
    const {practiceFarms}=await import('./practice-farms.mjs')
    return [0,1,2].map(region=>{
      const s=createPractice(true,{character:null})
      const f=practiceFarms(s,{region,hero:13})
      const opening=s.seed,spec=planting(s)
      act(s,'claim')
      act(s,'plant')
      act(s,'rain')
      advance(s,spec.duration)
      act(s,'harvest')
      const harvested=s.seed
      tradeProduce(s,spec.key,'sell')
      return [f.playable,opening,spec.free,spec.crop,harvested,s.seed>0]
    })
  })
  assert.deepEqual(startup,[[true,0,6,0,0,true],[true,0,4,7,0,true],[true,0,3,2,0,true]])
  // Verify that the two administrator surfaces use precisely the same masks
  // and token IDs as the player, while a preview cannot authorize a mint.
  await admin.goto(base+'/ver-004/#wardrobe',{waitUntil:'domcontentloaded'})
  await admin.waitForFunction(()=>{
    const tiles=[...document.querySelectorAll('canvas[data-garment]')]
    return tiles.length===16&&tiles.every(tile=>tile.getContext('2d').getImageData(0,0,32,32).data.some(x=>x))
  },null,{timeout:15000})
  assert.equal(await admin.locator('[data-act=issueGarment]').count(),0)
  const catalog=await admin.locator('canvas[data-garment]').evaluateAll(tiles=>tiles.map(tile=>[tile.dataset.garment,tile.toDataURL()]))
  await studio.goto(base+'/toolbox/studio/?asset=GenesisCharacters%2F1%2F0',{waitUntil:'domcontentloaded'})
  await studio.waitForFunction(()=>document.querySelector('#wardrobeCatalog')?.hidden===false)
  await studio.locator('#wardrobeCatalog').evaluate(panel=>{panel.open=true})
  await studio.waitForFunction(()=>document.querySelectorAll('#wardrobeItems canvas').length===16)
  assert.deepEqual(await studio.locator('#wardrobeItems li').evaluateAll(list=>list.map(el=>[
    el.querySelector('small').textContent.slice(1),el.querySelector('canvas').toDataURL()])),catalog)
  console.log('All 16 wardrobe IDs and pixel tiles agree in Dashboard and NFT Studio')
  const prop=admin.locator('img[data-prop="1002"]')
  await prop.evaluate(img=>img.decode())
  const furnitureCount=await admin.locator('img[data-prop]').count()
  assert.ok(furnitureCount>=64)
  assert.equal(await admin.locator('[data-act=offerGoods]').count(),16+furnitureCount)
  await studio.goto(base+'/toolbox/studio/?studio=shops&item=1002',{waitUntil:'domcontentloaded'})
  const article=studio.locator('.shop-stage img')
  await article.evaluate(img=>img.decode())
  assert.equal(await article.getAttribute('src'),await prop.getAttribute('src'))
  assert.equal(await studio.locator('.shop-pieces button').count(),furnitureCount)
  // Check the pixels, not just the number of controls. A missing or out-of-bounds
  // atlas crop can leave a correctly sized, fully transparent thumbnail.
  const cards=studio.locator('.shop-pieces button[data-id]')
  const ids=await cards.evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.id)))
  assert.deepEqual(ids,Array.from({length:furnitureCount},(_,i)=>1001+i))
  for(const id of ids){
    await studio.locator('.shop-pieces button[data-id="'+id+'"]').evaluate(b=>b.click())
    await studio.waitForFunction(id=>Number(new URL(location.href).searchParams.get('item'))===id&&
      document.querySelectorAll('.shop-views button[data-turn] canvas[data-ready="true"]').length===4,id,{timeout:10000})
    const rendered=await studio.locator('.shop-views button[data-turn]').evaluateAll(buttons=>buttons.map(button=>{
      const canvas=button.querySelector('canvas')
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
      const visible=pixels.some((value,i)=>i%4===3&&value===255)
      return visible?Number(button.dataset.turn):-1
    }))
    assert.deepEqual(rendered.sort(),[0,1,2,3],'Missing furniture view for #'+id)
  }
  const facing=studio.locator('.shop-views button[data-turn="2"]')
  const verifyFacing=async id=>{
    await studio.locator('.shop-sprite canvas[data-ready="true"]').waitFor({state:'visible'})
    assert.equal(await facing.getAttribute('aria-pressed'),'true')
    const query=new URL(studio.url()).searchParams
    assert.equal(query.get('item'),String(id))
    assert.equal(query.get('turn'),'2')
  }
  await studio.locator('.shop-pieces button[data-id="1002"]').click()
  await facing.click()
  await verifyFacing(1002)
  await studio.getByRole('button',{name:'Next furniture',exact:true}).click()
  await verifyFacing(1003)
  await studio.reload({waitUntil:'domcontentloaded'})
  await verifyFacing(1003)
  await studio.getByRole('button',{name:'Previous furniture',exact:true}).click()
  await verifyFacing(1002)
  await studio.locator('.shop-views button[data-turn="0"]').click()
  await article.evaluate(img=>img.decode())
  assert.equal(await article.getAttribute('src'),await prop.getAttribute('src'))
  console.log('NFT Studio verified '+furnitureCount+' furniture items × 4 rendered views, selection, navigation and deep links')
  await admin.evaluate(()=>BS.saveBoutique('1002',{price:73,cap:5,sold:1,active:true},0))
  await studio.getByText(/Editor listing.*73 SEED/).waitFor({timeout:12000})
  for(const [spot,shop] of [['tailor','Clothing Shop'],['furnisher','Furniture Shop']]){
    await editor.goto(base+'/editor/?view=play&version=004&plaza=1&spot='+spot,{waitUntil:'domcontentloaded'})
    const game=editor.frameLocator('iframe[src*="ver-004/play/editor.html"]')
    const scene=game.frameLocator('iframe[src*="world/scene.html"]')
    await scene.locator('body[data-plaza="published"]').waitFor({state:'attached',timeout:30000})
    const talk=scene.locator('#talk').filter({hasText:shop})
    await talk.waitFor({state:'visible',timeout:30000})
    await talk.evaluate(el=>el.click())
    const floor=scene.locator('body[data-interior="'+spot+'"][data-floor="ground"]')
    await floor.waitFor({state:'attached',timeout:20000})
    const section=spot==='tailor'?'fitting':'boutique'
    const store=game.locator('#panel[open][data-section="'+section+'"]')
    assert.equal(await store.count(),0,'Entering a shop must not start a purchase')
    if(spot==='tailor'){
      await scene.locator('[data-room-stop="stair"]').click()
      await scene.locator('body[data-floor="upper"]').waitFor({state:'attached',timeout:20000})
      assert.equal(await scene.locator('[data-room-stop="merchant"]').count(),0)
      await scene.locator('[data-room-stop="stair"]').click()
      await floor.waitFor({state:'attached',timeout:20000})
    }
    await scene.locator('[data-room-stop="merchant"]').click()
    await store.locator('.bt-card').first().waitFor({timeout:20000})
    assert.equal(await store.locator('.bt-card').count(),spot==='tailor'?16:furnitureCount)
    if(spot==='tailor'){
      const rack=store.getByRole('group',{name:'Clothing category'})
      const mirror=store.locator('.fit-stage .wd-sprite')
      await mirror.waitFor({state:'visible'})
      assert.ok(await store.locator('.bt-buy').isHidden())
      const picks=[]
      for(const [label,count] of [['Outfits',11],['Headwear',5]]){
        const tab=rack.getByRole('button',{name:label,exact:true})
        if(label==='Headwear')await tab.click()
        assert.equal(await tab.getAttribute('aria-pressed'),'true')
        assert.equal(await store.locator('.bt-card:visible').count(),count)
        // The smaller headwear category can fit without scrolling.
        await checkBoutiqueGrid(editor,store,shop+' · '+label,label==='Outfits')
        picks.push(await store.locator('.fit-summary strong').textContent())
        const preview=await mirror.getAttribute('aria-label')
        for(const name of picks)assert.ok(preview.includes(name),'Missing preview for '+name)
      }
      await store.getByRole('button',{name:'Original',exact:true}).click()
      assert.match(await mirror.getAttribute('aria-label'),/^Original/)
      assert.ok(await store.locator('.bt-buy').isHidden())
    }else{
      await checkBoutiqueGrid(editor,store,shop)
      const curtains=store.locator('.bt-card').filter({hasText:'Curtain wardrobe'})
      assert.match(await curtains.textContent(),/73 SEED/)
    }
  }
  console.log('Two-storey shops, merchant interactions, furniture artwork and Dashboard sync verified')
  await editor.goto(base+'/editor/?view=play&version=004&wardrobe=1',{waitUntil:'domcontentloaded'})
  const fitting=editor.frameLocator('iframe[src*="ver-004/play/editor.html"]').locator('#panel[open][data-section=wardrobe]')
  await fitting.locator('.wd-room').waitFor({timeout:30000})
  assert.equal(await fitting.locator('.wd-selector option').count(),13)
  await fitting.getByRole('tab',{name:'Characters'}).click()
  await fitting.getByRole('button',{name:'Unequip character'}).waitFor({state:'visible'})
  assert.equal(await fitting.locator('.wd-room').isVisible(),false)
  await fitting.getByRole('tab',{name:'Farms'}).click()
  await fitting.locator('.farm-bag').waitFor({state:'visible'})
  await fitting.getByRole('tab',{name:'Outfits'}).click()
  await fitting.locator('.wd-room').waitFor({state:'visible'})
  // Compare one saved pool across all three tools before simulating a trade.
  await admin.goto(base+'/ver-004/?economy=1#treasury',{waitUntil:'domcontentloaded'})
  await assets.goto(base+'/toolbox/assets/?asset=Farm%2F1%2F4000',{waitUntil:'domcontentloaded'})
  await editor.goto(base+'/editor/?view=play&version=004&plaza=1&economy=1',{waitUntil:'domcontentloaded'})
  const pane=page=>page.locator('bs-economy')
  for(const page of [admin,assets,editor])await pane(page).locator('#revision').waitFor({state:'attached',timeout:15000})
  const input=pane(admin), trial=pane(editor)
  assert.equal(await input.locator('#item option').count(),27)
  assert.equal(await input.locator('#paidMenu .dish').count(),5)
  assert.match(await input.locator('#quote0').textContent(),/饱腹 \+7 · 体力 \+3/)
  assert.match(await input.locator('#quote1').textContent(),/井水消耗 −30% · 2 小时/)
  assert.match(await input.locator('#quote2').textContent(),/首浇进度 \+8 个百分点 · 6 小时/)
  assert.match(await input.locator('#quote3').textContent(),/驯服概率相对 \+25% · 3 小时/)
  assert.match(await input.locator('#quote4').textContent(),/饱腹 \+100 · 体力 \+100/)
  assert.match(await input.locator('#compare').textContent(),/胡萝卜 · [\d.]+ SEED · 饱腹 \+6 · 体力 \+0/)
  assert.match(await input.locator('#compare').textContent(),/小麦啤酒 · 12.16 SEED/)
  await input.locator('#item').selectOption('Farm/1/4000')
  await input.locator('#stock').fill('1000')
  await input.locator('#reserve').fill('4400')
  await admin.locator('[data-act="vitality"]').first().click()
  assert.equal(await input.locator('#vitality input').count(),42)
  assert.ok(await input.locator('#vitality0').isVisible())
  await input.locator('#vitality0').fill('1')
  assert.ok(await input.locator('#save').isDisabled())
  assert.ok(await input.locator('#saveVitality').isDisabled())
  await input.locator('#vitality0').fill('100')
  await input.locator('#vitality41').fill('101')
  assert.ok(await input.locator('#saveVitality').isDisabled())
  await input.locator('#vitality41').fill('17')
  await input.locator('#vitality40').fill('0.75')
  assert.match(await input.locator('#vitalityHint').textContent(),/8 小时后剩 94 点，24 小时后剩 82 点/)
  for(const [selector,value] of [['#dish0-0','2'],['#dish0-4','1250'],['#dish0-8','2700'],['#cycle0','12222'],['#vitality4','105'],['#vitality21','62.5'],['#vitality22','7'],['#vitality30','32'],['#beer0','4'],['#beer1','14']]){
    const field=input.locator(selector)
    await field.evaluate(el=>{for(let a=el.parentElement;a;a=a.parentElement)if(a.tagName==='DETAILS')a.open=true})
    await field.fill(value)
  }
  await input.locator('#save').click()
  for(const page of [admin,assets,editor]){
    await page.waitForFunction(()=>BS.read('economy')?.pools['Farm/1/4000']?.reserve===4400,null,{timeout:10000})
    assert.equal(await pane(page).locator('#revision').textContent(),'1')
    // Editing the bread and a pool must preserve the new shared defaults.
    assert.deepEqual(await page.evaluate(()=>{
      const {menu,kitchen,demandRules}=BS.read('economy')
      return [menu[4][0],menu[4][2],menu[4][3],kitchen,demandRules]
    }),[[3,1,0,1],10800,1000,[3,2,1,0],[100,100]])
  }
  for(const page of [admin,assets,editor]){
    assert.deepEqual(await page.evaluate(()=>{
      const v=BS.read('economy')
      return [v.menu[0][0][0],v.seasonRules[4000][0],...v.budget,...v.beer,...[4,21,22,30,40,41].map(i=>v.vitality[i])]
    }),[2,12222,6000,3000,1000,4,14,12,1800,10500,6250,7,32,75,17])
    assert.ok((await pane(page).locator('#season').textContent()).includes('122.22%'))
  }
  for(const [site,selector] of [[assets,'#usage'],[editor,'#quote0']]){
    const text=await pane(site).locator(selector).textContent()
    assert.match(text,/水壶与水桶磨损 −12.5% · 45 分钟/)
    assert.match(text,/饱腹 \+32/)
    assert.match(text,/售价 9.71/)
  }
  assert.match(await trial.locator('#vitalityHint').textContent(),/每现实小时下降 0.75 点，降至 17 点停止/)
  assert.ok((await pane(assets).locator('#usage').textContent()).includes('× 2'))
  assert.ok((await trial.locator('#quote0').textContent()).includes('9.71'))
  assert.equal(await pane(assets).locator('#reserve').textContent(),'4400')
  assert.equal(await trial.locator('#total').textContent(),'396')
  await trial.locator('#trade').click()
  assert.equal(await trial.locator('#reserve').textContent(),'4000')
  assert.equal(await trial.locator('#stock').textContent(),'1100')
  assert.equal(await pane(assets).locator('#stock').textContent(),'1000')
  assert.equal(await editor.evaluate(()=>BS.read('economy').pools['Farm/1/4000'].reserve),4400)
  await trial.locator('#reset').click()
  assert.equal(await trial.locator('#reserve').textContent(),'4400')
  await trial.locator('#side').selectOption('buy')
  assert.equal(await trial.locator('#total').textContent(),'493.78')
  assert.match(await pane(assets).locator('#usage').textContent(),/饱腹 \+32/)
  assert.match(await trial.locator('#quote0').textContent(),/饱腹 \+32/)
  await assets.goto(base+'/toolbox/assets/?asset=Farm%2F1%2F4001',{waitUntil:'domcontentloaded'})
  await pane(assets).locator('#food').waitFor({state:'visible',timeout:10000})
  assert.match(await pane(assets).locator('#food').textContent(),/饱腹 \+7/)
  assert.match(await trial.locator('#beerHint').textContent(),/4 份小麦.*饱腹 \+14/)
  await assets.goto(base+'/toolbox/assets/?asset=Farm%2F1%2F6100',{waitUntil:'domcontentloaded'})
  await assets.getByText(/小麦 × 4/).first().waitFor({state:'attached',timeout:12000})
  await assets.getByText(/饱腹 \+14 · 体力 \+12/).first().waitFor({state:'attached',timeout:12000})
  await studio.waitForFunction(()=>BS.read('economy')?.vitality?.[4]===10500,null,{timeout:10000})
  await studio.goto(base+'/toolbox/studio/?asset=Houses%2F1%2F0',{waitUntil:'domcontentloaded'})
  await studio.waitForFunction(()=>document.querySelector('bs-vitality')?.textContent.includes('105%'),null,{timeout:15000})
  assert.match(await studio.locator('bs-vitality').textContent(),/96 min.*0.75.*17/)
  console.log('Economy draft shared across three tools, both quote directions and reset verified')
  // Use the real Editor iframe and its own example inventory. A bottle is a
  // stackable good, so the second serving must remain after the first drink.
  await editor.goto(base+'/editor/?view=play&version=004&beer=1',{waitUntil:'domcontentloaded'})
  const tavern=editor.frameLocator('iframe[src*="ver-004/play/editor.html"]')
  const batch=tavern.locator('.beer-card select')
  await batch.waitFor({state:'visible',timeout:25000})
  await batch.selectOption('2')
  await tavern.getByRole('button',{name:/^Brew ·/}).click()
  await tavern.locator('.beer-card').getByRole('button',{name:'Open bag'}).click()
  const cup=tavern.locator('.beer-card').getByRole('button',{name:'Drink 1'})
  const pickBeer=tavern.locator('.bag-inspect .quick-picker button:enabled')
  await pickBeer.first().waitFor({state:'visible'})
  assert.equal(await cup.count(),0)
  await pickBeer.last().click()
  await tavern.locator('#hotbar [data-item="6100"][aria-pressed=true]').waitFor()
  await tavern.locator('#dock [data-open=bag]').click()
  await tavern.locator('.bag-slot').filter({hasText:'Wheat Beer'}).click()
  await cup.click()
  await tavern.locator('.beer-card').getByText(/Ready in/).first().waitFor({state:'visible',timeout:8000})
  assert.ok(await cup.isDisabled())
  assert.match(await tavern.locator('.beer-card').first().textContent(),/Wheat Beer × 1/)
  console.log('Wheat Beer draft, Studio recipe, brewing, bag and drink cooldown verified')
  await editor.goto(base+'/editor/?view=play&version=004&menu=1',{waitUntil:'domcontentloaded'})
  const dishes=editor.frameLocator('iframe[src*="ver-004/play/editor.html"]').locator('.dish-row')
  await dishes.first().waitFor({state:'visible',timeout:25000})
  assert.equal(await dishes.count(),5)
  console.log('Tavern menu and dish-specific prices, restoration and duration verified')
  const tabs=tavern.locator('#panel [role=tablist]')
  const visiblePane=tavern.locator('#panel [role=tabpanel]:visible')
  async function checkPanel(label){
    const original=editor.viewportSize()
    try{
      for(const [width,height] of [[1156,790],[390,844],[320,568]]){
        await editor.setViewportSize({width,height})
        const size=await tavern.locator('#panel[open]').evaluate(async panel=>{
          await document.fonts.ready
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
          const body=panel.querySelector('#body')
          const visible=el=>el.getClientRects().length>0
          const tabs=[...panel.querySelectorAll('[role=tab]')].filter(visible)
          return {width:innerWidth,height:innerHeight,overflow:body.scrollWidth-body.clientWidth,
            cutOff:tabs.filter(tab=>tab.scrollWidth>tab.clientWidth+1).map(tab=>tab.textContent)}
        })
        console.log(label,width,height,size)
        assert(size.overflow<=1,label+' scrolls horizontally')
        assert.deepEqual(size.cutOff,[])
        assert.equal(await visiblePane.count(),1)
      }
    }finally{await editor.setViewportSize(original)}
  }
  await checkPanel('Tavern')
  await dishes.nth(2).click()
  await tabs.getByRole('tab',{name:'Brew'}).click()
  assert.equal(await dishes.first().isVisible(),false)
  await tabs.getByRole('tab',{name:'Menu'}).click()
  assert.equal(await dishes.nth(2).getAttribute('aria-pressed'),'true')
  await tavern.locator('#dismiss').click()
  await tavern.locator('#dock [data-open=bag]').click()
  await tavern.locator('.bag-slot').first().waitFor({state:'visible'})
  assert.equal(await tavern.locator('.farm-bag:visible,.beer-card:visible,.kit-meter:visible').count(),0)
  assert.deepEqual(await tabs.getByRole('tab').allTextContents(),['All','Seeds','Goods','Tools','Animals'])
  await checkPanel('Bag')
  await tabs.getByRole('tab',{name:'Goods'}).click()
  await tavern.locator('.bag-slot').filter({hasText:'Wheat Beer'}).click()
  await tavern.locator('.bag-inspect .quick-picker').waitFor({state:'visible'})
  assert.equal(await cup.count(),0)
  await tavern.locator('.bag-back').click()
  assert.equal(await cup.isVisible(),false)
  assert.equal(await tabs.getByRole('tab',{name:'Goods'}).getAttribute('aria-selected'),'true')
  await tavern.locator('#dismiss').click()
  await tavern.locator('#user').click()
  await tavern.locator('#panel[open][data-section=profile] .study-strip').waitFor({state:'visible'})
  assert.equal(await tavern.locator('#panel #body :is(button,input,select,.farm-bag,.wd-room)').count(),0)
  console.log('Tavern, bag, read-only profile and wardrobe verified')
  const kit=await context.newPage()
  kit.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  pages.push(kit)
  await kit.goto(base+'/ver-004/usdc-deploy/')
  await kit.waitForFunction(()=>document.querySelector('#usdc')?.textContent.includes('0x036CbD53842c5426634e7929541eC2318f3dCF7e'),null,{timeout:12000})
  assert.equal(await kit.locator('#steps li').count(),25)
  assert.equal(await kit.locator('#progress').getAttribute('max'),'25')
  assert.match(await kit.locator('#extensionHash').textContent(),/^[a-f0-9]{64}$/)
  assert.match(await kit.locator('#steps li').nth(22).textContent(),/家具/)
  assert.match(await kit.locator('#steps li').nth(23).textContent(),/许愿池.*服装/)
  assert.match(await kit.locator('#steps li').nth(24).textContent(),/绑定/)
  assert.equal(await kit.locator('#start').isDisabled(),true)
  assert.equal(await kit.locator('#results').isVisible(),false)
  for(const width of [1280,390,320]){
    await kit.setViewportSize({width,height:800})
    assert.equal(await kit.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Deployment page width '+width)
  }
  assert.equal(await kit.locator('#earlyBind').isChecked(),false)
  assert.equal(await kit.locator('#resumeOnly').isVisible(),false)
  const restore=await context.newPage()
  pages.push(restore)
  const hint=['a','b'].map(x=>'0x'+x.repeat(64)).join(',')
  await restore.goto(base+'/ver-004/usdc-deploy/#resume='+hint)
  await restore.locator('#resumeOnly').waitFor({state:'visible',timeout:12000})
  assert.match(await restore.locator('#resumeOnly').textContent(),/只核对原轮次/)
  assert.equal(await restore.locator('#start').isDisabled(),true)
  console.log('Verified 25-action deployment page and extension fingerprint at 1280, 390 and 320px')
  assert.doesNotMatch(await kit.locator('body').innerText(),/MockUSDC|USDT/)
  assert.deepEqual(errors,[])
  console.log('Browser confirmed Dashboard to Studio and Editor sync and a running Ver. 004 frame')
} catch(error){
  for(const page of pages)console.log(page.url(),(await page.locator('body').innerText()).slice(0,650))
  throw error
} finally {await browser.close()}
