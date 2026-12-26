// Exercise the real dashboard entrypoint, templates, event handlers and ABI
// encoding using a small DOM adapter. A sandbox change must never ask a wallet.
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { sha256, toUtf8Bytes } from 'ethers'
import { catalog, json } from '../scripts/rounds.mjs'
import { draftPreview } from './model.mjs'
import { farmPoint } from '../../../frontend/ver-004/game/atlas.mjs'

test('NFT hub routes all designs, linked resources, versions and activation prices', async t => {
  const data = {
    abi: Object.fromEntries(Object.entries(catalog(false)).map(([k,x])=>[k,x.abi])),
    rows: json('admin/catalog.json').map(([collection,id,category,name,zh,image])=>({collection,id,category,name,zh,image})),
    plan: json('config/genesis.dashboard.json'),
    original: json('config/genesis.example.json'),
    logo:'logo', scene:'scene',
  }
  const listeners = {}, elements = {}
  let fields = {}
  function el(key) {
    return elements[key] ??= {
      addEventListener(){}, childNodes:[], open:false,style:{},
      showModal(){this.open=true}, close(){this.open=false},
      querySelector:q=>q.startsWith('[name=') ? fields[q.split('"')[1]] : el(q),
      get innerHTML() {return this.value ?? ''},
      set innerHTML(html) {
        this.value=html
        if (key!=='#dialog') return
        fields={}
        el('.err').textContent=''
        for (const [,name,value] of html.matchAll(/<input name="(.*?)" value="(.*?)"/g))
          fields[name]={value}
        for (const [,name,tail] of html.matchAll(/<input type="checkbox" name="(.*?)"([^>]*)>/g))
          fields[name]={checked:tail.includes('checked')}
        for (const [,name,options] of html.matchAll(/<select name="(.*?)".*?>(.*?)<\/select>/g))
          fields[name]={value:(options.match(/<option value="([^"]*)" selected/) || options.match(/<option value="([^"]*)"/))?.[1]}
      },
    }
  }
  const app=el('#app'), panel=el('#hub-detail'), dialog=el('#dialog')
  const nextFrame = ()=>new Promise(resolve=>setImmediate(resolve))
  const location={hash:'#nfts'}
  const timer=globalThis.setTimeout
  const mocks = {
    location,
    history:{pushState:(_state,_label,hash)=>{location.hash=hash}},
    fetch: async url=>{assert.equal(url,'./data.json'); return Response.json(data)},
    window:{addEventListener(){},dispatchEvent(){}},
    document:{
      querySelector:q=>q==='aside.open'?null:el(q),
      querySelectorAll:()=>[],
      addEventListener:(k,fn)=>{listeners[k]=fn},
    },
    BroadcastChannel:undefined,
    scrollTo(){},
    setTimeout:(...args)=>timer(...args).unref(),
  }
  for (const [name,v] of Object.entries(mocks)) {
    const was=Object.getOwnPropertyDescriptor(globalThis,name)
    t.after(()=>{ if(was) Object.defineProperty(globalThis,name,was); else delete globalThis[name] })
    globalThis[name]=v
  }
  // As in build.mjs, pin the exact bytes served to the browser. The test
  // module keeps relative imports intact and never modifies the source.
  const entry = new URL('./.hub-'+randomUUID()+'.mjs',import.meta.url)
  const source = readFileSync(new URL('./app.mjs',import.meta.url),'utf8')
  const pin = sha256(toUtf8Bytes(JSON.stringify(data)))
  writeFileSync(entry, source.replace('__WALLET_CATALOG__',pin), {flag:'wx'})
  t.after(()=>unlinkSync(entry))
  await import(entry.href)
  assert.ok(!app.textContent,app.textContent)
  const click=async (act,v='',invalid=false) => {
    const target={dataset:{act,v},closest:q=>q==='[data-act]'?target:null}
    listeners.click({target})
    await nextFrame()
    if (!invalid) assert.ok(!el('.err').textContent,el('.err').textContent)
  }
  const page=hash=>{
    const link={getAttribute:()=>hash}
    listeners.click({target:{closest:q=>q.startsWith('a[')?link:null},preventDefault(){}})
    assert.equal(location.hash,hash)
  }
  const filter=(name,value)=>listeners.input({target:{name,value,closest:q=>q==='.hub-filters'}})
  const accept=async () => {
    await click('submit')
    assert.match(dialog.innerHTML,/变更预览/)
    assert.doesNotMatch(dialog.innerHTML,/NaN|undefined|Infinity/)
    await click('confirm')
    assert.equal(dialog.open,false)
  }
  const catalogRows=draftPreview(data).rows
  assert.equal(catalogRows.length,95)
  assert.equal((app.innerHTML.match(/data-act="selectAsset"/g)||[]).length,95)
  for (const r of catalogRows) {
    await click('selectAsset',r.key)
    const html=panel.innerHTML
    assert.ok(html.includes('<h2>'+r.zh+'</h2>'),r.key)
    assert.doesNotMatch(html,/NaN|undefined|Infinity/)
    for(const name of ['issue','stock','price','metadataOne','assetLog','info'])
      assert.ok(html.includes('data-act="'+name+'" class="mini" data-v="'+r.key+'"'),name+' '+r.key)
    if(r.c<4) assert.match(html,/data-act="talent"/)
    if(r.c===3) {
      assert.match(html,/data-act="petRule"/)
      assert.match(html,/data-act="spawnRule"/)
      assert.match(html,/scoutCooldown\|3-1-/)
      assert.match(html,/repairPrice\|3-1-/)
    }
    if(r.c>=4 && r.c<=7) {
      const crop=r.c<6, i=Number(r.id)%1000
      assert.ok(html.includes('data-v="'+(crop?'4-1-':'6-1-')+((crop?3000:5000)+i)+'"'))
      assert.ok(html.includes('setMaterialCost|'+(crop?'5-1-':'7-1-')+((crop?4000:6000)+i)))
      assert.ok(html.includes((crop?'cropCare-':'animalCare-')+i+'|'+r.key))
      assert.equal(html.includes('maxLifespan-'+r.id+'|'+r.key),[4,6].includes(r.c))
      if (!crop) assert.ok(html.includes('feederPrice|'+r.key))
    }
    assert.equal(html.includes('data-act="animalTerms"'),r.c===6)
    if(r.c>=11) assert.ok(html.includes('setDurability|'+r.key))
  }
  await click('linkedAsset','3-1-5')
  await click('spawnRule','3-1-5')
  assert.equal(fields.matureCrop.value,'15')
  assert.equal(fields['scout-clearPhases2'].checked,true)
  assert.equal(fields['scout-phases1'].checked,true)
  fields.weight.value='0'
  await click('submit','',true)
  assert.match(el('.err').textContent,/权重/)
  fields.weight.value='31'
  fields.harvests.value='671'
  fields['scout-phases1'].checked=false
  await accept()
  assert.match(app.innerHTML,/671 次/)
  await click('spawnRule','3-1-5')
  assert.equal(fields.weight.value,'31')
  assert.equal(fields['scout-phases1'].checked,false)
  await click('close')
  await click('assetLog','3-1-5')
  assert.match(dialog.innerHTML,/671/)
  await click('close')
  await click('worldEdit','repairPrice|3-1-5')
  assert.equal(fields.rule0.value,'100')
  assert.match(dialog.innerHTML,/石桥.*小船/)
  fields.rule0.value='125'
  await accept()
  assert.match(app.innerHTML,/125 SEED/)
  filter('collection','Items')
  assert.equal((el('#hub-list').innerHTML.match(/data-act="selectAsset"/g)||[]).length,7)
  filter('query','不存在的款式')
  assert.doesNotMatch(panel.innerHTML,/data-act="price"/)
  filter('query','sickle 7006')
  assert.match(panel.innerHTML,/镰刀/)
  await click('itemEdit','setDurability|15-1-7006')
  fields.item0.value='175'
  await accept()
  assert.match(app.innerHTML,/175 点/)
  await click('assetLog','15-1-7006')
  assert.match(dialog.innerHTML,/175/)
  await click('close')
  await click('linkedAsset','5-1-4000')
  await click('worldEdit','cropCare-0|5-1-4000')
  fields.rule0.value='2300'
  await accept()
  assert.match(app.innerHTML,/23%/)
  assert.ok(app.innerHTML.includes('<h2>'+catalogRows.find(r=>r.key==='5-1-4000').zh+'</h2>'))
  await click('linkedAsset','6-1-5000')
  let operating,version=0
  window.BS={writable:true,get:()=>null,read:topic=>topic==='operating'?structuredClone(operating):null,
    version:()=>version,savePlan:()=>assert.fail('Genesis draft must remain separate'),saveOperating:async(value,expected)=>{
      assert.equal(version,expected);version++;operating=structuredClone(value)
    }}
  await click('animalTerms','6-1-5000')
  assert.match(dialog.innerHTML,/健康.*饥饿.*停产.*濒死/)
  assert.equal(fields.enabled,undefined)
  assert.deepEqual([0,1,2,3].map(i=>fields['animalRate'+i].value),['5000','3500','2000','500'])
  assert.equal(fields.animalUnits.value,'1')
  assert.equal(fields.animalBudget.value,'120')
  fields.animalRate0.value='3500'
  await click('submit','',true)
  assert.match(el('.err').textContent,/严格递减/)
  fields.animalRate0.value='5200'
  fields.animalRate3.value='0'
  fields.animalBudget.value='123'
  await accept()
  assert.match(app.innerHTML,/52%.*35%.*20%.*0%/)
  await click('animalTerms','6-1-5000')
  assert.equal(fields.animalBudget.value,'123')
  await click('budget','6')
  assert.equal(fields.daily.value,'120')
  fields.daily.value='2400'
  await accept()
  await click('price','6-1-5000')
  assert.equal(fields.enabled.checked,false)
  assert.match(dialog.innerHTML,/未兑换领养券回购/)
  await click('close')
  assert.match(app.innerHTML,/同步到工具箱/)
  assert.equal(operating,undefined)
  await click('publishOperating')
  assert.match(dialog.innerHTML,/当前沙盒.*工具箱/)
  assert.equal(operating,undefined)
  await click('submit')
  assert.equal(version,1)
  assert.equal(operating.animalCategoryBudget,2400)
  assert.equal(operating.animalTerms[0].budget,123)
  assert.equal(operating.lifespans[5000],6048000)
  operating.animalTerms[0].budget=456
  version++
  await click('restoreOperating')
  assert.match(dialog.innerHTML,/123.*456/)
  version++
  await click('submit','',true)
  assert.match(el('.err').textContent,/已更新农牧快照/)
  await click('close','',true)
  await click('restoreOperating')
  await click('submit')
  await click('animalTerms','6-1-5000')
  assert.equal(fields.animalBudget.value,'456')
  await click('close')
  delete window.BS
  await click('worldEdit','maxLifespan-5000|6-1-5000')
  assert.match(dialog.innerHTML,/兑换领养券铸造动物 NFT/)
  assert.equal(fields.rule0.value,'6048000')
  fields.rule0.value='6000000'
  await accept()
  assert.match(app.innerHTML,/6,000,000 刻/)
  await click('worldEdit','animalCare-0|6-1-5000')
  assert.match(dialog.innerHTML,/5 小时.*10 小时.*12 天 12 小时.*30 天/)
  assert.match(dialog.innerHTML,/一直未收取.*3 天 8 小时.*一直空闲.*200 天.*11 轮，共 33 餐/)
  assert.match(dialog.innerHTML,/同栏共享储粮.*同一刻余粮不足.*位置 1/)
  assert.match(dialog.innerHTML,/每栏共享上限/)
  assert.match(dialog.innerHTML,/收取不会重置进食时间/)
  assert.doesNotMatch(dialog.innerHTML,/保活模式|照料模式|Survival/)
  assert.equal(fields.rule4.value,'48')
  fields.rule0.value='2250'
  await click('submit','',true)
  assert.match(el('.err').textContent,/最长基础周期/)
  fields.rule0.value='12000'
  fields.rule4.value='50'
  await accept()
  assert.match(app.innerHTML,/6 小时 40 分钟/)
  await click('linkedAsset','7-1-6000')
  assert.match(app.innerHTML,/6 小时 40 分钟/)
  await click('worldEdit','feederPrice|7-1-6000')
  fields.rule0.value='135'
  await accept()
  assert.match(app.innerHTML,/135 SEED/)
  page('#world')
  assert.match(app.innerHTML,/135 SEED/)
  page('#nfts')
  await click('linkedAsset','11-1-7002')
  assert.match(app.innerHTML,/questTerms-0\|11-1-7002/)
  await click('worldEdit','questTerms-0|11-1-7002')
  fields.rule0.value='4'
  await accept()
  await click('assetLog','11-1-7002')
  assert.match(dialog.innerHTML,/累计浇水天数/)
  await click('close')
  await click('linkedAsset','10-1-7001')
  await click('recipeList','10-1-7001')
  assert.equal((dialog.innerHTML.match(/setMaterialCost\|/g)||[]).length,16)
  await click('close')
  await click('linkedAsset','0-1-3')
  await click('race','3')
  assert.equal(fields.race.value,'3')
  await click('close')
  for (const p of ['#farm','#talents','#store','#metadata','#nfts']) {
    page(p)
    assert.match(app.innerHTML,/class="hub-nav"/)
  }
  assert.match(app.innerHTML,/<h2>Luna<\/h2>/)
  filter('query','#003 Lunari')
  assert.equal((el('#hub-list').innerHTML.match(/data-act="selectAsset"/g)||[]).length,1)
  await click('edition')
  assert.equal(fields.category.value,'0')
  await accept()
  await click('edition')
  fields.kind.value='1'
  fields.quantity.value='2'
  await accept()
  await click('register')
  fields.variant.value='3'
  fields.id.value='19'
  await accept()
  assert.match(app.innerHTML,/96 \/ 96 款/)
  assert.match(app.innerHTML,/data-act="issue".*?data-v="0-2-19"/)
  assert.match(app.innerHTML,/配置铸造/)
  filter('tier','2')
  assert.equal((el('#hub-list').innerHTML.match(/data-act="selectAsset"/g)||[]).length,1)
  await click('price','0-2-19')
  fields.sale.value='81.1'
  await click('submit','',true)
  assert.match(el('.err').textContent,/整数 SEED/)
  el('.err').textContent=''
  fields.sale.value='81'
  fields.buyback.value='32'
  await accept()
  assert.match(app.innerHTML,/<b>81<\/b>/)
  await click('assetLog','0-2-19')
  assert.match(dialog.innerHTML,/OfficialStore/)
  await click('close')
  await click('stock','1-1-0')
  assert.doesNotMatch(dialog.innerHTML,/销毁库存/)
  await click('close')
  await click('stock','5-1-4000')
  assert.match(dialog.innerHTML,/商品池实物分开核算/)
  assert.match(dialog.innerHTML,/data-act="burnProduce".*?5-1-4000\|4000/)
  await click('burnProduce','5-1-4000|4000')
  assert.match(dialog.innerHTML,/销毁后无法恢复/)
  assert.equal(fields.burnUnits.value,'')
  for (const invalid of ['0','-1','1.5','6']) {
    fields.burnUnits.value=invalid
    await click('submit','',true)
    assert.ok(el('.err').textContent)
    el('.err').textContent=''
  }
  fields.burnUnits.value='3'
  await click('submit')
  assert.match(dialog.innerHTML,/永久销毁 3 份/)
  assert.match(dialog.innerHTML,/官方库存<\/td><td>5<\/td><td>2/)
  assert.match(dialog.innerHTML,/在售数量<\/td><td>3<\/td><td>2/)
  assert.match(dialog.innerHTML,/销毁不可撤销/)
  assert.match(dialog.innerHTML,/在沙盒销毁/)
  await click('confirm')
  await click('stock','5-1-4000')
  assert.match(dialog.innerHTML,/#4000<\/td><td>2<\/td><td>2/)
  await click('close')
  await click('assetLog','5-1-4000')
  assert.match(dialog.innerHTML,/永久销毁 3 份/)
  await click('close')
  page('#world')
  assert.match(app.innerHTML,/游戏速度/)
  assert.match(app.innerHTML,/农场装配上限.*每位玩家 3 个 · 同款 1 个/s)
  await click('regrowth','4-1-3006')
  assert.deepEqual([fields.harvestLimit.value,fields.durationBps.value],['2','12500'])
  fields.harvestLimit.value='3'
  await accept()
  await click('drawSettings','1')
  assert.match(dialog.innerHTML,/许愿池/)
  await click('starterWeights','1')
  fields.weight0.value='75'
  await accept()
  await click('openBatch','1')
  assert.equal(fields.weight0.value,'75')
  fields.drawPrice.value='2.000001'
  fields.drawSupply.value='3'
  fields.currency.value='USDC'
  await accept()
  await click('drawSettings','1')
  assert.match(dialog.innerHTML,/2\.000001 USDC/)
  await click('closeBatch')
  await accept()
  await click('farmLimits')
  assert.equal(fields.totalFarms.value,'3')
  fields.totalFarms.value='2'
  fields.sameType.value='3'
  await click('submit','',true)
  assert.match(el('.err').textContent,/同款上限/)
  el('.err').textContent=''
  fields.totalFarms.value='4'
  fields.sameType.value='2'
  await accept()
  assert.match(app.innerHTML,/每位玩家 4 个 · 同款 2 个/)
  let rules,rev=0
  window.BS={
    writable:true, read:topic=>topic==='farms'?structuredClone(rules):null,
    get:()=>undefined, version:()=>rev,
    async saveFarms(value,expected){
      assert.equal(rev++,expected)
      rules=structuredClone(value)
    },
  }
  await click('farmMap')
  assert.match(dialog.innerHTML,/Emerald Plains/)
  await click('mapPin')
  fields.mapName.value='Volcano Ridge'
  fields.mapRegion.value='2'
  // The collision probe must follow the plains landmark when routes move.
  const [plainsX,plainsY]=farmPoint(0)
  fields.mapX.value=String(plainsX)
  fields.mapY.value=String(plainsY)
  await click('submit','',true)
  assert.match(el('.err').textContent,/已有地标/)
  fields.mapX.value='1080'
  fields.mapY.value='244'
  await click('submit')
  assert.match(dialog.innerHTML,/Volcano Ridge/)
  assert.deepEqual(rules.types.at(-1),{id:3,name:'Volcano Ridge',region:2,x:1080,y:244})
  assert.deepEqual([rules.limit,rules.perType],[4,2])
  await click('close')
  delete window.BS
  await click('worldEdit','speed')
  fields.rule0.value='5'
  await accept()
  assert.match(app.innerHTML,/360 秒/)
  page('#treasury')
  assert.match(app.innerHTML,/开服参数/)
  assert.match(app.innerHTML,/暂停补池 0 \/ 27/)
  assert.equal((app.innerHTML.match(/aria-label="查看[^"]+商品池"/g)||[]).length,27)
  await click('price','5-1-4000')
  assert.match(dialog.innerHTML,/实物 \/ 开池库存.*100%.*SEED \/ 开池储备.*100%/)
  assert.doesNotMatch(dialog.innerHTML,/name="paused"/)
  await click('close')
  assert.match(app.innerHTML,/1,964/)
  assert.equal((app.innerHTML.match(/data-act="quote"/g)||[]).length,1)
  assert.doesNotMatch(app.innerHTML,/MockUSD|USDT/)
  assert.equal((app.innerHTML.match(/data-act="takeAsset"/g)||[]).length,5)
  await click('renameFee')
  assert.equal(String(fields.renamePrice.value),'100')
  fields.renamePrice.value='10001'
  await click('submit','',true)
  assert.match(el('.err').textContent,/10,000/)
  fields.renamePrice.value='0'
  await accept()
  assert.match(app.innerHTML,/付费改名已关闭/)
  await click('takeAsset','OfficialStore')
  assert.match(dialog.innerHTML,/#4294967296/)
  fields.recipient.value='0x'+'99'.repeat(20)
  assert.equal(fields.qty.readOnly,true)
  await accept()
  await click('takeAsset','OfficialStore')
  assert.doesNotMatch(dialog.innerHTML,/#0 · 1/)
  await click('close')
  await click('withdraw')
  assert.equal(fields.coin,undefined)
  assert.match(dialog.innerHTML,/13 USDC/)
  fields.recipient.value='0x'+'99'.repeat(20)
  fields.qty.value='0.0000001'
  await click('submit','',true)
  assert.match(el('.err').textContent,/6 位小数/)
  fields.qty.value='0.000001'
  await accept()
  assert.match(app.innerHTML,/12\.999999/)
  assert.doesNotMatch(app.innerHTML,/data-act="reserve"|新手奖励|首装奖励/)
  assert.match(app.innerHTML,/77,000/)
  assert.match(app.innerHTML,/240,000/)
  await click('quote','USDC')
  for(const invalid of ['0.0000001','1000.000001','-1','1e2','']) {
    fields.quotePrice.value=invalid
    await click('submit','',true)
    assert.ok(el('.err').textContent)
    el('.err').textContent=''
  }
  for(const value of ['0.000001','1000','0']) {
    fields.quotePrice.value=value
    await accept()
    assert.ok(app.innerHTML.includes('>'+value+' USDC<'))
    assert.equal((app.innerHTML.match(/data-act="quote"/g)||[]).length,1)
    await click('quote','USDC')
  }
})
