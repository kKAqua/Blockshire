import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { getCreateAddress } from 'ethers'
import { artifactPath, catalog, json } from './rounds.mjs'
import { kitData } from './browser-kit.mjs'
import { publicCreations, publicActions, atomicGroups, circleUSDC, previousTags, releaseTag, checkStoreRuntime, checkFeederRuntime, checkBalanceBinding, balanceProxyRuntime } from './deploy-core.mjs'

test('public Ver. 004 RC6 matches the base CLI and pins all three extensions before wallet access',async t=>{
  const base=mkdtempSync(join(tmpdir(),'blockshire-check-'))
  const dest=join(base,'deploy')
  t.after(()=>rmSync(base,{recursive:true,force:true}))
  const run=(script,path)=>execFileSync(process.execPath,[script,path],{
    env:{...process.env,BLOCKSHIRE_ASSET_LIST:join(base,'assets.json')}
  })
  run('admin/build.mjs',base)
  run('scripts/public-kit.mjs',dest)
  const instructions=readFileSync(join(dest,'index.html'),'utf8')
  assert.match(instructions,/自动喂食槽初始价为每栏 80 SEED/)
  assert.doesNotMatch(instructions,/另行创建|本页仅部署基础轮次/)
  for(const label of ['家具','许愿池','服装','绑定','核验'])assert.ok(instructions.includes(label),label)
  assert.equal(readdirSync(dest).some(f=>f.startsWith('kit-')),false)
  const {default:release}=await import(pathToFileURL(join(dest,'release.mjs')))
  const {decodeKit,checkPrior,actionLabels,extensionLabels}=await import(pathToFileURL(join(dest,'release-check.mjs')))
  const data=JSON.parse(readFileSync(join(base,'data.json')))
  const animals=data.rows.filter(r=>r.category==='Livestock')
  assert.equal(animals.length,11)
  for(const row of animals) {
    const snapshot=JSON.parse(readFileSync(join(base,row.metadata)))
    const values=Object.fromEntries(snapshot.attributes.map(a=>[a.trait_type,a.value]))
    assert.equal(values['Feeder capacity per pen (meals)'],48)
    assert.equal(values['Feeder unlock per pen (SEED)'],80)
    assert.equal(values['Feeder capacity (meals)'],undefined)
    assert.match(values['Automatic feeding'],/^Shared pen stock/)
    for(const region of ['Plains','Coast','Highlands']){
      const enabled=values[region+' duration (blocks)']!=='Unavailable'
      assert.deepEqual(['hunger','production stop','critical','starvation'].map(key=>values[region+' '+key+' (ticks)']),
        enabled?[9000,18000,540000,1296000]:Array(4).fill('Unavailable'))
    }
  }
  const play=path=>readFileSync(join(base,'play',path),'utf8')
  const bundle=play('game.mjs').match(/panels\.mjs\?v=([0-9a-f]{16})/)[1]
  assert.ok(play('editor-game.mjs').includes('panels.mjs?v='+bundle))
  assert.ok(play('editor-game.mjs').includes('editor-training.mjs?v='+bundle))
  assert.ok(play('editor-training.mjs').includes('training.mjs?v='+bundle))
  assert.ok(play('ranch.mjs').includes('balance.mjs?v='+bundle))
  assert.ok(play('editor.html').includes('care.css?v='+bundle))
  assert.ok(play('index.html').includes('care.css?v='+bundle))
  const read=name=>readFileSync(join(dest,'contracts',name+'.json'),'utf8')
  const page=name=>readFileSync(join(dest,name),'utf8')
  const version=page('index.html').match(/page\.mjs\?v=([a-f0-9]{16}-[a-f0-9]{12})/)[1]
  assert.ok(version.startsWith(release.buildSha256.slice(0,16)+'-'))
  assert.ok(page('page.mjs').includes('./wallet.mjs?v='+version))
  for(const p of ['atomic-deploy.mjs','extension.mjs','verify-extension.mjs','receipt-watch.mjs','recover-receipt.mjs']){
    assert.ok((page('page.mjs')+page('extension.mjs')).includes('./'+p+'?v='+version))
    assert.doesNotMatch(page(p),/from ['"](?:ethers|node:)/)
    await import(pathToFileURL(join(dest,p)))
  }
  assert.ok(page('index.html').includes('style.css?v='+version))
  assert.match(page('index.html'),/<h1>部署 Ver\. 004 RC6<\/h1>/)
  assert.doesNotMatch(page('index.html')+page('page.mjs'),/ver-003|RC[123457]|\.\/rc\d+\/deploy|showPrevious|recover-links/)
  assert.ok(page('page.mjs').includes('/Blockshire/ver-004/rc6/usdc-deploy/'))
  assert.doesNotMatch(page('page.mjs'),/ver-004\/(?:rc[1-5]\/)?usdc-deploy\//)
  assert.ok(page('page.mjs').includes("['BlockShire','ver-004','usdc-deploy',plan.chainId,plan.tag,account]"))
  assert.match(page('index.html'),/<progress id="progress" max="25"/)
  assert.doesNotMatch(page('index.html')+page('page.mjs'),/USDT|MockUSDC/)
  assert.equal(publicActions.length,22)
  assert.deepEqual(Object.keys(extensionLabels),['Furniture','WishingPool','bindWishingPool'])
  assert.deepEqual(Object.keys(actionLabels).sort(),[...publicActions].sort(),'Each wallet request needs a display label')
  for(const action of publicActions)assert.ok(actionLabels[action].trim())
  assert.deepEqual(atomicGroups[3],['fund','open USDC'])
  assert.equal(publicActions.length-atomicGroups.reduce((n,g)=>n+g.length-1,0),16)
  assert.equal(release.tag,'ver-004-rc6')
  assert.equal(release.usdc,circleUSDC)
  assert.equal(data.abi.USDC.find(e=>e.name==='decimals').outputs[0].type,'uint8')
  assert.equal(data.abi.USDC.some(e=>['faucet','claimed','mint'].includes(e.name)),false)
  assert.ok(!data.abi.MockUSDC && !data.abi.MockUSDT)
  for(const role of ['BalanceFactory','RoundFactory'])assert.equal(data.abi[role].find(e=>e.name==='usdc').outputs[0].type,'address')
  assert.equal(data.abi.OfficialStore.some(e=>e.type==='event' && e.name==='ProduceBurned'),true)
  const kit=await decodeKit(release,data,read)
  const cli=kitData(releaseTag,'0x0000000000000000000000000000000000000001',data.plan,1)
  const plan={...cli.plan}
  const progress={...plan,budgetWei:'3900000000000000',maxFeeWei:'100000000000000',addresses:{USDC:circleUSDC},
    receipts:publicActions.map((action,i)=>({action,hash:'0x'+(i+1).toString(16).padStart(64,'0')}))}
  assert.equal(checkPrior(progress,plan,kit),progress)
  for(const count of [1,2,3])checkPrior({...progress,addresses:{},receipts:progress.receipts.slice(0,count)},plan,kit)
  for(const addresses of [{},{USDC:plan.deployer},{USDC:circleUSDC,MockUSDT:plan.deployer}])
    assert.throws(()=>checkPrior({...progress,addresses},plan,kit),/USDC/)
  assert.throws(()=>checkPrior({...progress,receipts:[...progress.receipts,{action:'open USDT'}]},plan,kit),/22/)
  for(const usdc of [undefined,plan.deployer])await assert.rejects(decodeKit({...release,usdc},data,read),/USDC/)
  const mock={...data.abi,USDC:[...data.abi.USDC,{type:'function',name:'faucet'}]}
  const mockHash=createHash('sha256').update(JSON.stringify(mock,null,2)+'\n').digest('hex')
  await assert.rejects(decodeKit({...release,abiSha256:mockHash},{...data,abi:mock},read),/USDC/)
  delete cli.plan.deployer
  assert.deepEqual(kit.plan,cli.plan)
  assert.equal(kit.abiText,cli.abiText)
  assert.equal(Object.keys(kit.artifacts).length,39)
  assert.equal(kit.artifacts.USDC.bytecode.object,'0x')
  assert.equal(readdirSync(join(dest,'contracts')).length,12)
  const hash=text=>createHash('sha256').update(text).digest('hex')
  assert.equal(hash(read('extensions')),release.extensionsSha256)
  assert.deepEqual(Object.keys(kit.extensions),['Furniture','WishingPool','Apparel'])
  for(const [name,a] of Object.entries(kit.extensions)){
    const compiled=json(artifactPath(name+'.sol',name))
    assert.deepEqual(a.abi,compiled.abi)
    assert.equal(a.bytecode.object,compiled.bytecode.object)
    assert.equal(a.deployedBytecode.object,compiled.deployedBytecode.object)
    assert.deepEqual(a.deployedBytecode.immutableReferences,compiled.deployedBytecode.immutableReferences??{})
  }
  const readChanged=text=>name=>name==='extensions'?text:read(name)
  await assert.rejects(decodeKit(release,data,readChanged(read('extensions')+' ')),/扩展合约摘要/)
  await assert.rejects(decodeKit({...release,extensionsSha256:undefined},data,read),/扩展合约摘要/)
  for(const change of [
    x=>{x.tag='ver-004-rc3'},
    x=>{x.buildSha256='0'.repeat(64)},
    x=>{x.abiSha256='0'.repeat(64)},
    x=>{delete x.artifacts.Apparel},
    x=>{x.artifacts.Furniture=x.artifacts.Apparel},
    x=>{x.artifacts.WishingPool.deployedBytecode.immutableReferences={}},
    x=>{x.artifacts.Furniture.bytecode.object='0x'}
  ]){
    const altered=JSON.parse(read('extensions'))
    change(altered)
    const next=JSON.stringify(altered)
    await assert.rejects(decodeKit({...release,extensionsSha256:hash(next)},data,readChanged(next)),/扩展合约/)
  }
  const compiled=catalog(false)
  const store=compiled.OfficialStore.deployedBytecode.object
  checkStoreRuntime(store)
  const factory='0x'+'ab'.repeat(20)
  const implementation=getCreateAddress({from:factory,nonce:1})
  const proxy=balanceProxyRuntime(factory),logic=compiled.FarmBalance.deployedBytecode.object
  assert.equal(proxy.length,2+45*2)
  assert.equal(proxy.slice(22,62),implementation.slice(2).toLowerCase())
  checkBalanceBinding(factory,implementation,proxy,logic)
  assert.throws(()=>checkBalanceBinding(factory,factory,proxy,logic),/implementation origin/)
  assert.throws(()=>checkBalanceBinding(factory,implementation,proxy+'00',logic),/proxy/)
  assert.throws(()=>checkBalanceBinding(factory,implementation,proxy,logic+'00'),/implementation code/)
  assert.throws(()=>checkFeederRuntime(store),/FarmBalance runtime/)
  assert.equal(data.abi.FarmBalance.find(e=>e.name==='animalCare').outputs.length,5)
  assert.deepEqual(data.abi.FarmBalance.find(e=>e.name==='feederState').outputs.map(o=>o.type),['uint8','uint256','uint256'])
  assert.deepEqual(data.abi.FarmBalance.find(e=>e.name==='feedStock').outputs.map(o=>o.type),['uint16','uint256','uint8'])
  assert.deepEqual(data.abi.FarmBalance.find(e=>e.name==='FeedStored').inputs.map(o=>o.type),['address','uint8','uint256'])
  assert.throws(()=>checkStoreRuntime(compiled.Marketplace.deployedBytecode.object),/OfficialStore runtime/)
  assert.throws(()=>checkStoreRuntime(store.replaceAll('5d6db412','00000000')),/OfficialStore runtime/)
  for(const [key,obj] of Object.entries(kit.artifacts)){
    const target=publicCreations[key]
    assert.equal(obj.bytecode.object,target?compiled[key].bytecode.object:'0x')
    if(target) assert.deepEqual(Object.keys(JSON.parse(read(target[1]))).sort(),
      ['bytecode','compiler','contractName','evmVersion','optimizer','sourceKeccak256','sourceName','viaIR'])
  }
  await assert.rejects(decodeKit(release,data,name=>read(name)+' '))
  for (const tag of [...previousTags,'ver-004-rc7','qa-002']){
    await assert.rejects(decodeKit({...release,tag},data,read))
    assert.throws(()=>checkPrior({...kit.plan,tag},kit.plan,kit),/Ver\. 004 RC6/)
  }
  const abi={...data.abi,OfficialStore:data.abi.OfficialStore.filter(e=>e.name!=='burnProduce')}
  const abiSha256=createHash('sha256').update(JSON.stringify(abi,null,2)+'\n').digest('hex')
  await assert.rejects(decodeKit({...release,abiSha256},{...data,abi},read),/OfficialStore\.burnProduce/)
  const stale={...data.abi,FarmBalance:data.abi.FarmBalance.filter(e=>e.name!=='unlockFeeder')}
  const staleHash=createHash('sha256').update(JSON.stringify(stale,null,2)+'\n').digest('hex')
  await assert.rejects(decodeKit({...release,abiSha256:staleHash},{...data,abi:stale},read),/FarmBalance\.unlockFeeder/)
  await assert.rejects(decodeKit(release,{...data,abi:{...data.abi,FarmBalance:[]}},read))
  await assert.rejects(decodeKit({...release,buildSha256:'bad'},data,read))
  await assert.rejects(decodeKit(release,{...data,plan:{...data.plan,crops:[]}},read))
  await assert.rejects(decodeKit(release,{...data,abi:{...data.abi,Wildlife:[]}},read))
})
