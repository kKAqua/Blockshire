const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const home='http://127.0.0.1:8147/editor/'
async function shot(p,name,clip){
 const data=(await p.screenshot({type:'jpeg',quality:clip?90:74,clip})).toString('base64')
 const lines=[]
 for(let i=0;i<data.length;i+=3500)lines.push('FRAME'+name+' '+data.slice(i,i+3500))
 console.log(lines.join('\n'))
}
async function run(browser,r){
 const context=await browser.newContext(r===4?{viewport:{width:402,height:836},deviceScaleFactor:1,hasTouch:true,isMobile:true}:{viewport:{width:1120,height:742},deviceScaleFactor:1})
 const p=await context.newPage()
 const log=(...v)=>console.log('T'+r,...v)
 const errors=[]
 p.setDefaultTimeout(13500)
 p.on('pageerror',e=>{errors.push(e.message);log('ERROR',e.message,e.stack?.slice(0,350))})
 p.on('console',m=>{if(['error','warning'].includes(m.type())||m.text().includes('gate'))log('console',m.text().slice(0,240))})
 p.on('response',res=>{if(res.status()>=400)log('HTTP',res.status(),res.url().slice(-160))})
 try{
 if(r===4){
   await p.goto(home+'?view=play&trail=1')
   const game=p.frameLocator('#play iframe')
   await game.locator('button').filter({hasText:'Find the skiff'}).first().tap()
   const act=game.frameLocator('#world iframe').locator('#talk')
   await act.filter({hasText:'Repair skiff'}).waitFor({timeout:40000})
   await shot(p,'mobile')
   await act.tap()
   await game.locator('#pay-repair').tap()
   await act.filter({hasText:'Scout'}).waitFor()
   await p.waitForTimeout(700);await shot(p,'mobiledone')
   await act.tap()
   await p.frameLocator('#encounters iframe').locator('#farm').waitFor()
   assert.deepEqual(errors,[])
   log('mobile PASS')
   return
 }
 if(r===3){
   await p.goto(home+'?scene=farm-0-0')
   const editor=p.frameLocator('#design iframe')
   await editor.locator('#host iframe').first().waitFor()
   await p.waitForTimeout(2200)
   log('design',await editor.locator('body').evaluate(el=>[window.BS_SCENE?.scene?.id,!!document.querySelector('#host iframe')?.contentWindow?.Crossing,document.getElementById('loading')?.innerText]))
   await editor.locator('button[data-cmd="run"]').first().click()
   await p.waitForTimeout(1600)
   await shot(p,'design')
   log('preview',await editor.locator('body').evaluate(()=>[window.BS_SCENE?.preview,window.BS_SCENE?.scene.id]))
   assert(await editor.locator('body').evaluate(()=>!!document.querySelector('#host iframe')?.contentWindow?.Crossing))
   const work=editor.frameLocator('#host iframe')
   const walk=()=>work.locator('body').evaluate(()=>window.dispatchEvent(new Event('crossing-walk')))
   const interact=()=>work.locator('canvas').first().press('e')
   await work.locator('body').evaluate(()=>{
     const c=window.Crossing,paint=c.paint
     c.paint=(ctx,s,v,t,fg)=>{
       window.here=[s.region,s.editing,s.actor.x,s.actor.y,c.fixed,!!c.near(s),location.protocol,parent.location.origin]
       return paint(ctx,s,v,t,fg)
     }
     addEventListener('message',e=>{if(e.data.channel==='bs:crossing:1')console.log('state from gate',e.origin,e.source===parent,e.source===parent.parent,e.data.type,e.data.region)})
   })
   const where=async()=>log('actor',await work.locator('body').evaluate(()=>window.here))
   await editor.locator('body').evaluate(()=>addEventListener('message',e=>{if(e.data.channel==='bs:crossing:1')console.log('gate from scene',e.origin,e.source===document.querySelector('#host iframe').contentWindow,e.data.type,e.data.region)}))
   await walk()
   await p.waitForTimeout(6300)
   await where();await interact()
   await editor.locator('#pay-repair').waitFor()
   await editor.locator('#pay-repair').click()
   await p.waitForTimeout(300)
   await walk()
   await p.waitForTimeout(9200)
   await where();await interact()
   await p.frameLocator('#encounters iframe').locator('#farm').waitFor()
   log('design PASS')
   assert.deepEqual(errors,[])
   return
 }
 await p.goto(home+'?view=play&trail='+r)
 const game=p.frameLocator('#play iframe')
 const world=game.frameLocator('#world iframe')
 const canvas=world.locator('#world')
 await canvas.waitFor()
 const state=()=>canvas.evaluate(el=>window.detail)
 await canvas.evaluate(el=>{
   const paint=window.Crossing.paint
   window.Crossing.paint=(c,s,v,t,front)=>{
     window.detail={r:s.region,x:s.actor?.x,y:s.actor?.y,cam:v.x,w:v.w,h:v.h,scale:s.actorScale,ready:!!window.Crossing.near(s),fixed:window.Crossing.fixed,view:v.y}
     return paint(c,s,v,t,front)
   }
 })
 const until=async fn=>{
   for(let j=0;j<180;j++){
     const st=await state()
     if(st&&fn(st))return st
     await p.waitForTimeout(105)
   }
   throw Error('Timed out '+String(fn)+' at '+JSON.stringify(await state()))
 }
 const start=await until(v=>v.x)
 log('start',start)
 assert.equal(start.r,r)
 const guide=game.locator('button').filter({hasText:r===1?'Find the skiff':'Repair the bridge'}).first()
 await guide.click()
 const near=await until(v=>v.ready)
 log('at repair',near)
 await p.waitForTimeout(440)
 await shot(p,'broken'+r)
 if(r!==2){
   const b=await canvas.boundingBox()
   const v=await state()
   const left=r===0?623:1033,top=r===0?282:135
   const area={x:Math.round(b.x+(left-v.cam)*b.width/v.w),y:Math.round(b.y+(top-v.view)*b.height/v.h),width:Math.round((r===0?193:204)*b.width/v.w),height:Math.round((r===0?108:97)*b.height/v.h)}
   for(let i=0;i<4;i++){
     await shot(p,'wave'+r+i,area)
     await p.waitForTimeout(150)
   }
 }
 const key=k=>canvas.press(k)
 if(r!==1){
   await canvas.focus();await p.keyboard.down('d');await p.waitForTimeout(650);await p.keyboard.up('d')
   assert((await state()).x<=674)
 }
 await key('e')
 const pay=game.locator('#pay-repair')
 await pay.waitFor()
 if(!r)await shot(p,'price')
 await game.locator('#cancel-repair').click()
 assert(!(await state()).fixed)
 if(!r){
   await p.locator('#routes').click()
   await p.locator('#repair-fee').fill('1020')
   await p.locator('#dismiss-routes').click()
   await key('e')
   assert(await pay.isDisabled())
   await game.locator('#cancel-repair').click()
   await p.locator('#routes').click()
   await p.locator('#repair-fee').fill('100')
   await p.locator('#dismiss-routes').click()
   await key('e')
 }else await key('e')
 await pay.click()
 await until(v=>v.fixed)
 assert.equal(await game.locator('#money').textContent(),'900 SEED')
 await p.waitForTimeout(600)
 await shot(p,'fixed'+r)
 if(r!==1){
   await canvas.focus();await p.keyboard.down('d')
   if(r===0){
     await until(v=>v.x>697)
     await p.keyboard.up('d')
     await shot(p,'onbridge')
     await p.keyboard.down('d')
   }
   const middle=await until(v=>v.x>913)
   log('middle',middle)
   await shot(p,'mid'+r)
   await until(v=>v.ready)
   await p.keyboard.up('d')
 }
 await p.waitForTimeout(650)
 const dest=await state()
 log('end',dest)
 assert.equal(dest.scale,start.scale)
 assert.equal(dest.w,start.w)
 assert(dest.x>1130&&dest.cam>start.cam)
 if(r!==1)await shot(p,'end'+r)
 const bounds=await canvas.boundingBox()
 await canvas.click({position:{x:((r===1?1212:1170)-dest.cam)*bounds.width/dest.w,y:(315-dest.view)*bounds.height/dest.h}})
 await p.waitForTimeout(230)
 if(!await p.locator('#veil').isVisible())await key('e')
 const realm=p.frameLocator('#encounters iframe')
 await realm.locator('body[data-expedition="'+r+'"]').waitFor({state:'attached'})
 await p.locator('#veil').waitFor({state:'hidden'})
 log('landed',await realm.locator('#scoutStatus').textContent())
 assert(await realm.locator('#scout').isHidden())
 assert.match(await realm.locator('#scoutStatus').textContent(),/Scout complete/)
 if(r===1)await shot(p,'realm')
 await realm.locator('#farm').click()
 await canvas.waitFor()
 assert.equal(await game.locator('#money').textContent(),'900 SEED')
 await until(v=>v.fixed)
 await p.waitForTimeout(900)
 await key('e')
 await realm.locator('body[data-expedition="'+r+'"]').waitFor({state:'attached'})
 await p.locator('#veil').waitFor({state:'hidden'})
 await realm.locator('#farm').click()
 await canvas.waitFor()
 assert.equal(await game.locator('#money').textContent(),'900 SEED')
 await p.locator('#routes').click()
 await p.locator('#trail-list button').nth(r).click()
 await p.locator('#dismiss-routes').click()
 await until(v=>!v.fixed)
 assert.equal(await game.locator('#money').textContent(),'1,000 SEED')
 assert.deepEqual(errors,[])
 log('PASS')
 }catch(e){log('FAIL',e.message.slice(0,680),p.frames().map(f=>f.url().slice(-80)));await shot(p,'err'+r);process.exitCode=1}
 finally{await context.close()}
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true})
 try{await Promise.all([0,1,2,3].map(r=>run(browser,r)));await run(browser,4)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
