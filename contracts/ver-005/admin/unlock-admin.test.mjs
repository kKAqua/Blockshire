import {test} from 'node:test'
import assert from 'node:assert/strict'
import {routeKeys,parsePrice} from './unlock-catalog.mjs'
import {createArgs,termsArgs,inspectPlayer,checkUnlock,recordUnlock,verifyUnlock} from './unlock-admin.mjs'
import {unlockPanel} from './unlock-panel.mjs'

const admin='0x'+'1'.repeat(40),player='0x'+'2'.repeat(40),large=String(2n**200n+1n)
const form={key:'island-2',title:'雾松岛',kind:'0',scope:'1',prerequisite:'2',price:'0.123456789123456789',open:true}
const item={id:4n,key:form.key,title:form.title,kind:0n,scope:1n,prerequisite:2n,price:parsePrice(form.price),open:true,revision:1n}
const entry=id=>id<=3?{...item,id:BigInt(id),key:routeKeys[id-1],price:parsePrice('100'),prerequisite:0n}:item
const at={blockTag:78}
function contracts(){
  return {Genesis:{active:async()=>true},Farms:{ownerOf:async()=>player},UnlockCatalog:{
    runner:{getBlockNumber:async()=>78},count:async()=>4n,idOf:async key=>key===item.key?item.id:0n,
    get:async id=>entry(Number(id)),hasAccess:async id=>Number(id)===2,applicable:async id=>Number(id)>1,
  }}
}

test('create validates exact wei, complete UTF-8 characters, stable keys, scope and prerequisites',async()=>{
  const args=createArgs(form),c=contracts()
  assert.deepEqual(args,[form.key,form.title,0,1,2,'123456789123456789',true])
  for(const invalid of [{key:'Fire'},{title:'山'.repeat(22)},{title:'a\tb'},{scope:'2'},{prerequisite:'-1'},{price:'0.0000000000000000001'}])
    assert.throws(()=>createArgs({...form,...invalid}))
  const check=args=>checkUnlock(c,{method:'create',args},at)
  await assert.rejects(check(args),/已经登记/)
  c.UnlockCatalog.idOf=async()=>0n
  await check(args)
  await assert.rejects(check(args.with(3,0)),/归属/)
  await assert.rejects(checkUnlock(c,{method:'purchase',args},at),/不支持/)
})

test('individual routes, wallet scope, zero and large farm IDs, prerequisites and duplicate grants',async()=>{
  const c=contracts(),read=(x=item,farm=large)=>inspectPlayer(c,x,player,farm,at)
  const request={method:'grant',args:(await read()).args}
  assert.deepEqual(request.args,['4',player,large,'1'])
  await checkUnlock(c,request,at)
  await assert.rejects(read(entry(1)),/地形/)
  assert.match((await read(entry(2),'0')).reason,/已解锁/)
  assert.equal((await read(entry(3),'0')).reason,'')
  await assert.rejects(read(item,'01'),/Token ID/)
  await assert.rejects(read(item,String(2n**256n)),/Token ID/)
  c.Farms.ownerOf=async()=>admin
  await assert.rejects(checkUnlock(c,request,at),/持有人/)
  const pass={...item,scope:0n}
  assert.equal((await read(pass,'0')).reason,'')
  await assert.rejects(read(pass,'1'),/Token ID/)
  c.UnlockCatalog.hasAccess=async()=>false
  assert.match((await read(pass,'0')).reason,/前置/)
  assert.match((await read({...pass,open:false},'0')).reason,/停售/)
})

test('terms use per-entry revisions and confirmed transaction data',async()=>{
  const c=contracts(),args=termsArgs(item,'0',false)
  const request={method:'setTerms',args}
  await checkUnlock(c,request,at)
  assert.throws(()=>termsArgs(item,form.price,true))
  c.UnlockCatalog.get=async()=>({...item,price:0n,open:false,revision:2n})
  await assert.rejects(checkUnlock(c,request,at),/变化/)
  const history=[{tx:'tx',contract:'UnlockCatalog',event:'TermsChanged'}]
  const verify=()=>verifyUnlock(c,{block:78,account:admin,history},'tx',request)
  recordUnlock(history[0],'TermsChanged',[4n,0n,false,2n])
  assert.match(await verify(),/停售/)
  history[0].unlock[2]=true
  await assert.rejects(verify(),/收据/)
})

test('create and free grant readbacks check event, signature wallet and resulting state',async()=>{
  const c=contracts(),args=createArgs(form)
  const history=[{tx:'tx',contract:'UnlockCatalog',event:'Created'}]
  const verify=(method,args)=>verifyUnlock(c,{block:78,account:admin,history},'tx',{method,args})
  recordUnlock(history[0],'Created',[4n,item.key,item.title,0n,1n,2n,item.price,true])
  assert.match(await verify('create',args),/项目 #4/)
  await assert.rejects(verify('create',args.with(1,'别的区域')),/收据/)
  history[0].event='Unlocked'
  recordUnlock(history[0],'Unlocked',[4n,player,0n,admin,0n,1n,true])
  const confirm=()=>verify('grant',['4',player,'0','1'])
  await assert.rejects(confirm(),/收据/)
  c.UnlockCatalog.hasAccess=async()=>true
  assert.match(await confirm(),/已授予/)
  history[0].unlock[3]=player
  await assert.rejects(confirm(),/收据/)
})

test('one panel displays all three routes, protects entries and reviews the selected farm grant',async()=>{
  const c=contracts(),nodes=new Map(),reviews=[]
  let html
  function get(selector){
    if(!nodes.has(selector))nodes.set(selector,{})
    return nodes.get(selector)
  }
  const opt={live:{contracts:c},canGrant:true,current:()=>true,show:(title,body)=>{nodes.clear();html=body},
    dialog:{querySelector:get,open:true,childNodes:[]},btn:(act,t,cl,v)=>'['+act+':'+v+']',esc:s=>String(s).replaceAll('<','&lt;'),
    worldRules:[{id:'repairPrice'},{id:'feederPrice'}],world:{repairPrice:[300],feederPrice:[80]},getAddress:String,
    formOp:(...args)=>args,review:op=>reviews.push(op)}
  const click=act=>get('[data-act="'+act+'"]').onclick({stopPropagation(){}})
  const set=(k,v)=>{get('[name="'+k+'"]').value=v}
  c.UnlockCatalog.get=async id=>Number(id)===4?{...item,title:'<em>bad</em>'}:entry(Number(id))
  await unlockPanel(opt)
  assert.match(html,/自动喂食槽/)
  assert.doesNotMatch(html,/300 SEED|repairPrice/)
  const list=get('#unlockList').innerHTML
  assert.match(list,/平原石桥.*海岸小船.*雪山石桥/)
  assert.doesNotMatch(list,/<em>/)
  await click('lookupEntry2')
  set('unlockWallet',player)
  set('unlockFarm',large)
  await click('accessLookup')
  await click('previewAccess')
  assert.deepEqual(reviews[0].slice(0,3),['UnlockCatalog','grant',['3',player,large,'1']])
  await unlockPanel({...opt,canGrant:false})
  assert.doesNotMatch(get('#unlockList').innerHTML,/editEntry/)
  assert.doesNotMatch(html,/catalogCreate/)
})
