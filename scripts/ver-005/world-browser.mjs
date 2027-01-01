// Run from the checkout: node scripts/ver-005/world-browser.mjs [repo-root]
// Set CHROMIUM_PATH when the local Chromium binary lives outside the usual paths.
// Serve the same isolated Editor and player routes as the static 005 package.
// No web server, cloud scene API, wallet or external connection is involved.
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

const repo=resolve(process.argv[2]||'.')
const origin='https://blockshire.test'
const editor='/editor/world/',scenes='/ver-005/scenes/'
const temp=mkdtempSync(join(tmpdir(),'blockshire-world-005-'))
const {stageWorld}=await import(pathToFileURL(join(repo,'scripts/ver-005/authoring.mjs')))
const {player}=stageWorld(temp)
const files=new Map([[editor,join(temp,'index.html')]])
for(const name of readdirSync(temp))files.set(editor+name,join(temp,name))
for(const name of readdirSync(join(repo,'frontend/ver-005/game/furniture-items')))files.set('/ver-005/play/furniture-items/'+name,join(repo,'frontend/ver-005/game/furniture-items',name))
for(const key of Object.values((await import(pathToFileURL(join(repo,'tools/ver-005/editor/world/homestead-models.mjs')))).homesteadFiles)){
 const path=new URL(key,origin+editor).pathname
 files.set(path,join(repo,path.startsWith('/editor/')?'tools':'',path))
}
for(const name of ['plains','cabin-plains','hall-plains','tree-plains','2000']){
  const file='/editor/art/estate/'+name+'.webp'
  files.set(file,'tools'+file)
}
for(const name of ['scenery.webp','walker.png'])files.set('/editor/005/'+name,'tools/toolbox/studio/buildings/'+name)
files.set('/editor/art/qa-002/characters/elowen/1-sheet.png','tools/editor/art/qa-002/characters/elowen/1-sheet.png')
for(const name of readdirSync(join(repo,'tools/editor/art/qa-002/characters'))){
 const dir='/editor/art/qa-002/characters/'+name+'/'
 for(const f of readdirSync(join(repo,'tools',dir)))if(f.endsWith('-sheet.png'))files.set(dir+f,'tools'+dir+f)
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||
  ['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>existsSync(p))})
async function check(viewport,mobile){
  const options={viewport,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'}
  const context=await browser.newContext(options)
  const errors=[]
  let offline
  function observe(tab){
    tab.setDefaultTimeout(7000)
    tab.on('pageerror',error=>errors.push(error.message))
    tab.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  }
  context.on('page',observe)
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin===origin&&url.pathname===scenes)return route.fulfill({body:player,contentType:'text/html; charset=utf-8'})
    const file=url.origin===origin&&files.get(url.pathname)
    if(!file||route.request().method()!=='GET'){
      errors.push('Unexpected request '+url.href)
      return route.abort()
    }
    if(/\.(png|webp)$/.test(file))return route.fulfill({path:resolve(repo,file)})
    const contentType=file.endsWith('.mjs')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'
    return route.fulfill({path:resolve(repo,file),contentType:contentType+'; charset=utf-8'})
  })
  const page=await context.newPage()
  const tap=(node,position)=>mobile?node.tap({position}):node.click({position})
  const action=(key,scope='')=>tap(page.locator(scope+' [data-act="'+key+'"]'))
  const menu=async key=>{
    await action('menu','header')
    if(key)await action(key,'#dialog')
  }
  const download=async key=>{
    const [file]=await Promise.all([page.waitForEvent('download'),menu(key)])
    assert.equal(await file.failure(),null)
    return file
  }
  const exportedMap=async()=>{
    const file=await download('export')
    const project=JSON.parse(readFileSync(await file.path(),'utf8'))
    assert.equal(project.format,'blockshire.world.005')
    const map=project.maps.find(row=>row.id===project.start)
    assert.ok(map,'Export is missing the starting map')
    return map
  }
  const change=async (key,value)=>{
    const field=page.locator('[data-prop="'+key+'"]')
    await field.fill(value)
    await field.blur()
  }
  const title='松溪客栈 · '+viewport.width
  const draft='待审草稿 · '+viewport.width
  const name='旅人驿站'
  // The literal closing tag must survive both HTML serialization and playback.
  const dialogue='欢迎！ </script> <松果> & 热汤'
  const count=async n=>assert.match(await page.locator('#count').textContent(),new RegExp('·\\s*'+n+' 个组件'))
  async function fits(tab,selector){
    const box=await tab.locator(selector).boundingBox()
    assert.ok(box&&box.width>0&&box.height>0&&box.x>=-1&&box.y>=-1&&
      box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,
      selector+' outside '+viewport.width+'px viewport: '+JSON.stringify(box))
  }
  async function stagePoint(tab,x,y){
    const canvas=tab.locator('#stage')
    const zoom=parseInt(await tab.locator('#scale').textContent(),10)/100
    const box=await canvas.boundingBox()
    await tap(canvas,{x:box.width/2+x*zoom,y:box.height/2+y*zoom})
  }
  async function play(tab){
    await tab.locator('#studio.play #level').waitFor()
    assert.equal(await tab.locator('#level').textContent(),title)
    assert.equal(await tab.locator('header').isVisible(),false)
    assert.equal(await tab.locator('[data-act="edit"]').isVisible(),false)
    await fits(tab,'#level')
    await fits(tab,'#stage')
    // A nonempty canvas plus a real pointer hit tests both rendering and the
    // picking buffer. The inn is 3.5 cells north of the centred traveller.
    await tab.waitForFunction(()=>{
      const el=document.querySelector('#stage'),ctx=el.getContext('2d')
      const data=new Uint32Array(ctx.getImageData(0,0,el.width,el.height).data.buffer)
      const colors=new Set()
      for(let i=0;i<data.length;i+=37)if(colors.add(data[i]).size>40)return true
      return false
    })
    await stagePoint(tab,56,-40)
    await tab.locator('#dialog[open] h2').waitFor()
    assert.equal(await tab.locator('#dialog h2').textContent(),name)
    assert.equal(await tab.locator('#dialog p').textContent(),dialogue)
    await tap(tab.getByRole('button',{name:'继续',exact:true}))
    await tab.keyboard.press('Escape')
    assert.ok(await tab.locator('#studio.play').isVisible(),'Player cannot escape to Editor')
  }
  try{
    await page.goto(origin+editor)
    await page.locator('#stage').waitFor()
    await fits(page,'header [data-act="publish"]')
    await fits(page,'#stage')
    await menu('new')
    await page.locator('#mapname').fill(title)
    await page.locator('#length').selectOption('16')
    await action('create','#dialog')
    await menu('start')
    await count(1)
    if(mobile)await action('assets','header')
    await action('item:inn','#assets')
    if(mobile)await action('properties','header')
    await change('name',name)
    await change('text',dialogue)
    await page.locator('select[data-prop="v"]').selectOption('2')
    await action('model','#right')
    await page.locator('#cutoff').fill('24')
    await action('turnRight','#dialog')
    assert.equal(await page.locator('#deg').textContent(),'90°')
    assert.match(await page.locator('#height').textContent(),/^24 \/ /)
    await action('applyCut','#dialog')
    if(mobile)await action('properties','header')
    // Cell (8,5) on a 16x16 map, then retry the identical footprint.
    await stagePoint(page,48,-16)
    await count(2)
    await stagePoint(page,48,-16)
    await count(2)
    await menu('undo')
    await count(1)
    await menu('redo')
    await count(2)
    const m=await exportedMap()
    assert.equal(m.title,title)
    const inn=m.objs.find(row=>row.kind==='inn')
    assert.deepEqual([inn.name,inn.text,inn.x,inn.y,inn.v,inn.slice],[name,dialogue,6,3,2,24])

    await action('publish','header')
    await action('confirmPublish','#dialog')
    await page.locator('#dialog[open] h2').filter({hasText:'试玩已更新 v1'}).waitFor()
    const link=await page.locator('#dialog a').first().evaluate(a=>a.href)
    assert.equal(link,origin+scenes)
    await tap(page.getByRole('button',{name:'继续编辑',exact:true}))
    const html=await download('offline')
    const path=join(temp,'offline-'+viewport.width+'.html')
    await html.saveAs(path)
    // Update a field inside the only interactive object too. Showing the
    // right title alone would not catch leaked object-level draft edits.
    if(mobile)await action('properties','header')
    await change('text',draft)
    if(mobile)await action('properties','header')
    await menu()
    await page.locator('#title').fill(draft)
    await action('rename','#dialog')
    await action('save','header')
    assert.match(await page.locator('#status').textContent(),/已保存 · v2/)
    await page.reload()
    await page.locator('#maps option:checked').filter({hasText:draft}).waitFor({state:'attached'})
    const saved=await exportedMap()
    assert.equal(saved.title,draft)
    assert.equal(saved.objs.find(row=>row.kind==='inn')?.text,draft)
    const player=await context.newPage()
    await player.goto(link)
    await play(player)

    // A new profile has no scene revisions or HTTP cache to mask a broken
    // export. Chromium must execute the downloaded file with its network off.
    offline=await browser.newContext({...options,offline:true})
    offline.on('page',observe)
    offline.on('request',request=>{
      if(/^https?:/.test(request.url()))errors.push('Network dependency '+request.url())
    })
    const local=await offline.newPage()
    await local.goto(pathToFileURL(path).href)
    await play(local)
    assert.deepEqual(errors,[])
    console.log('World 005 '+viewport.width+'×'+viewport.height+' · edit, collision, undo/redo, publish, draft isolation, offline playback passed')
  }catch(error){
    console.error('World 005 regression at '+viewport.width+'px',errors)
    throw error
  }finally{
    await offline?.close()
    await context.close()
  }
}
try{
  await check({width:1366,height:860},false)
  await check({width:390,height:844},true)
}finally{
  await browser.close()
  rmSync(temp,{recursive:true,force:true})
}
