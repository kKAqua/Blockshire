// Browser-only rehearsal. No wallet, live RPC, Supabase or browser profile.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright-core'

const game=join(process.argv[2],'frontend/ver-005/game')
const source=readFileSync(join(game,'index.html'),'utf8')
const css=source.match(/<link rel="stylesheet" href="\.\/[^"]+">/g).join('\n')
const dialog=source.match(/<dialog id="panel"[\s\S]*?<\/dialog>/)[0]
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${css}${dialog}<script type="module">
import {renderMailbox} from './mailbox.mjs'
import {deviceKeys} from './sealed-service.mjs'
import {generateBackup,recoverBackup,seal,unseal} from './sealed-crypto.mjs'
const account='0x'+'1'.repeat(40),peer='0x'+'2'.repeat(40)
const keys=deviceKeys(),scope='browser-005:'+account
let current=null,pending,recovery,ready=false
const check=v=>{if(!v)throw Error('Fixture invariant failed')}
async function verifyDevice(id){
  const stored=await keys.get(scope+id)
  check(stored instanceof CryptoKey&&!stored.extractable&&stored.usages.includes('deriveBits'))
  let blocked=false
  try{await crypto.subtle.exportKey('pkcs8',stored)}catch{blocked=true}
  check(blocked)
}
const sealed={account,configured:true,
  status:async()=>({keyIndex:current,ready,localKeys:ready?[current]:[]}),
  page:async()=>({items:[],total:0,next:null}),
  async prepareKey(){
    pending=await generateBackup(scope)
    check(!pending.backup.includes(pending.code))
    return {backup:pending.backup,code:pending.code,keyIndex:pending.keyIndex}
  },
  async publishKey(id){
    check(id===pending.keyIndex&&recovery===pending.code)
    await keys.put(scope+id,pending.privateKey)
    await verifyDevice(id)
    current=id
    ready=true
    return true
  },
  async forgetKey(id){
    await keys.delete(scope+id)
    check(!await keys.get(scope+id))
    ready=false
  },
  async restore(file,code){
    check(file===pending.backup)
    const restored=await recoverBackup(scope,file,code)
    check(restored.keyIndex===current)
    await keys.put(scope+current,restored.privateKey)
    await verifyDevice(current)
    const sender=await generateBackup('peer')
    const meta={from:peer,to:account,keyIndex:current,scope,sessionId:'0x'+'a'.repeat(64)}
    const sample=crypto.randomUUID()
    const envelope=await seal(meta,sender,pending,sample,sample)
    const result=await unseal(meta,envelope,await keys.get(scope+current),false)
    check(result.body===sample&&result.subject===sample)
    ready=true
    pending=recovery=null
    return current
  }
}
// The recovery code never leaves the test page.
window.enterCode=confirm=>{
  if(confirm)recovery=document.querySelector('.bs-secret').textContent
  const input=document.querySelector('input[type="password"]')
  input.value=confirm?recovery.slice(-6):recovery
  input.dispatchEvent(new Event('input'))
}
const panel=document.querySelector('#panel')
panel.dataset.section='mailbox'
document.querySelector('#heading').textContent='Mailbox'
panel.showModal()
await renderMailbox(document.querySelector('#body'),{
  account,sealed,a:{PaidDraw:'test'},provider:{getBlockNumber:()=>1},social:{configured:false,connected:false}
},async()=>({house:1,count:0}))
</script>`

const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true})
try{
  for(const [width,height] of [[1280,800],[390,844]]){
    const page=await browser.newPage({viewport:{width,height},acceptDownloads:true})
    let errors=0
    page.on('pageerror',()=>errors++)
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.origin!=='https://blockshire.test')return route.abort()
      if(url.pathname==='/')return route.fulfill({body:html,contentType:'text/html'})
      if(!/^\/[\w.-]+\.(?:mjs|css)$/.test(url.pathname))return route.abort()
      const path=join(game,url.pathname.slice(1))
      if(!existsSync(path))return route.abort()
      return route.fulfill({path,contentType:path.endsWith('.css')?'text/css':'text/javascript'})
    })
    page.setDefaultTimeout(8000)
    const btn=name=>page.getByRole('button',{name,exact:true})
    const fit=async()=>{
      await page.evaluate(()=>document.fonts.ready.then(()=>true))
      const fits=await page.evaluate(()=>['#panel','#body','.mail-tabs','.bs-sealed','.bs-surface'].every(selector=>{
        const el=document.querySelector(selector)
        return el&&el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1
      }))
      assert.ok(fits,'Horizontal overflow at '+width)
    }
    await page.goto('https://blockshire.test/')
    await btn('Sealed').click()
    await btn('Create key').click()
    const publish=btn('Register on-chain')
    await publish.waitFor()
    assert.ok(await publish.isDisabled())
    await fit()
    const [download]=await Promise.all([page.waitForEvent('download'),btn('Download encrypted backup').click()])
    assert.match(download.suggestedFilename(),/^BlockShire-Sealed-[0-9a-f]{12}\.json$/)
    assert.ok(await publish.isDisabled())
    await page.evaluate(()=>window.enterCode(true))
    await publish.click()
    await btn('Forget on device').click()
    await btn('Confirm removal').click()
    await btn('Restore backup').click()
    await page.locator('input[type=file]').setInputFiles(await download.path())
    await page.evaluate(()=>window.enterCode(false))
    await fit()
    await btn('Restore on device').click()
    await btn('Write sealed').click()
    await page.getByLabel('Recipient wallet',{exact:true}).waitFor()
    await fit()
    assert.equal(errors,0)
    await page.close()
    console.log('Passed sealed registration, backup, device restore, decryption and layout at '+width+' x '+height)
  }
}finally{await browser.close()}
