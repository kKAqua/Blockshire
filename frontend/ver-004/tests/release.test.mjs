import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {readInteraction} from '../game/world/index.mjs'
import {readPaidRename,paidRenamePlan,renderPaidRename,canOpenPool,readRelease,releasePlan,bindPaidDraw,renderRelease,renderMail,hasMail} from '../game/release.mjs'
import {validPlan,playerAction,verifyTargets} from '../game/actions.mjs'
import {farmView} from '../game/farm-wallet.mjs'
import {showWish} from '../game/plaza-wish.mjs'
import {createPractice} from '../game/practice.mjs'
import {practiceFarms} from '../game/practice-farms.mjs'
import {practiceRelease} from '../game/practice-release.mjs'

const addr=n=>'0x'+n.repeat(40)
const account=addr('a'),unit=10n**18n
const rows=['Cottage','Manor','Treehouse'].map((name,id)=>({id,collection:'Houses',name}))
const at={blockTag:42}
function setup(){
  const a={Genesis:addr('1'),PaidDraw:addr('2'),Seed:addr('3'),USDC:addr('4'),RoundRandomness:addr('5')}
  const m={id:3n,category:1n,token:a.Seed,price:250n*unit,supply:10n,sold:2n,pending:1n,open:true,paused:false,weights:[10n,6n,1n],
    free:[12n,0n,2n],balance:450n*unit,allowance:0n,latest:0n,settled:0n,received:false,owner:account,stage:2n,result:0n}
  const token={balanceOf:()=>m.balance,allowance:(owner,spender)=>{
    assert.equal(owner,account);assert.equal(spender,a.PaidDraw);return m.allowance
  }}
  const c={
    Genesis:{active:()=>true,interface:{hasFunction:key=>key==='paidDraw'},paidDraw:()=>a.PaidDraw},
    RoundPolicy:{paused:()=>m.paused===true},
    PaidDraw:{
      currentBatch:p=>{assert.deepEqual(p,at);return m.id},
      paidRequest:()=>m.latest,
      batch:(id,p)=>{assert.deepEqual(p,at);return [m.category,m.token,m.price,m.supply,m.sold,m.pending,m.open,m.weights]},
      tickets:()=>[m.owner,m.id,m.stage,m.result],settled:()=>m.settled,received:id=>{
        assert.equal(id,m.settled+1n);return m.received
      }
    },
    AttributeRegistry:{genesisAvailability:()=>[{},m.free]},
    RoundRandomness:{
      vrfId:(consumer,local)=>{assert.equal(consumer,a.Genesis);assert.equal(local,(1n<<254n)|(m.settled+1n));return 88n},
      requests:()=>({consumer:a.Genesis,localId:(1n<<254n)|(m.settled+1n),state:2n})},
    Seed:token,USDC:token,
  }
  const provider={getBlockNumber:()=>at.blockTag,getCode:(address,block)=>{assert.equal(block,42);return address+'code'}}
  return {c,a,m,provider,rows,account}
}

test('Genesis alone identifies the paid service. The child, parent and token are checked before signing',async()=>{
  const {a,c,provider}=setup()
  let game=a.Genesis
  function Contract(target,abi){
    assert.equal(target,a.PaidDraw)
    assert.ok(abi.includes('function settlePaid()'))
    assert.ok(abi.includes('function claimGrant()'))
    for(const name of ['grantAmount','pendingGrant','characterName','renameCharacter','characterGranted','renameFee','paidRename'])assert.ok(abi.some(line=>line.startsWith('function '+name+'(')))
    return {game:()=>game}
  }
  const digest=x=>x
  const child=await bindPaidDraw(c,a,provider,Contract,digest)
  assert.equal(child.address,a.PaidDraw)
  const manifest={paidDraw:child,addresses:{Genesis:a.Genesis,Seed:a.Seed},codeHashes:{Genesis:a.Genesis+'code',Seed:a.Seed+'code'}}
  const steps=[{target:'PaidDraw',method:'buyDraw',args:[1n,a.Seed,unit]}]
  await verifyTargets(a,manifest,steps,provider,digest)
  for(const bad of [a.Seed,a.Genesis,a.PaidDraw]){
    const damaged={...provider,getCode:(id,n)=>id===bad?'0x':provider.getCode(id,n)}
    await assert.rejects(verifyTargets(a,manifest,steps,damaged,digest),/Contract changed/)
  }
  game=addr('9')
  await assert.rejects(bindPaidDraw(c,a,provider,Contract,digest),/Unexpected/)
  game=a.Genesis
  await assert.rejects(bindPaidDraw(c,a,{...provider,getCode:()=> '0x'},Contract,digest),/Missing/)
  assert.equal(await bindPaidDraw({Genesis:{interface:{hasFunction:()=>false}}}),undefined)
})

test('each release binds exactly one payment, category, token, price, remaining stock and odds',async()=>{
  for(const currency of ['Seed','USDC']){
    const ctx=setup(),{a,m}=ctx
    if(currency==='USDC'){m.token=a.USDC;m.price=125001n;m.balance=250002n}
    const b=await readRelease(ctx)
    const plan=releasePlan(ctx,b)
    assert.deepEqual(plan.steps,[
      {target:currency,method:'approve',args:[a.PaidDraw,m.price]},
      {target:'PaidDraw',method:'buyDraw',args:[m.id,a[currency],m.price]}])
    assert.ok(validPlan(a,plan.steps,account))
    assert.match(plan.summary,currency==='Seed'?/250 SEED/:/0.125001 test USDC/)
    assert.match(plan.summary,/Cottage, Treehouse/)
    assert.doesNotMatch(plan.summary,/Manor/)
    await plan.validate()
    for(const patch of [{id:2n},{category:2n},{token:addr('8')},{price:unit},{supply:9n},{sold:3n},{pending:0n},
      {weights:[2n,3n,4n]},{free:[12n,1n,2n]},{paused:true},{balance:0n},{allowance:m.price},{open:false}]){
      const old={...m}
      Object.assign(m,patch)
      await assert.rejects(plan.validate)
      Object.assign(m,old)
    }
    const altered=structuredClone(plan.steps)
    altered[0].args[1]+=unit
    assert.ok(!validPlan(a,altered,account))
    assert.ok(!validPlan(a,[plan.steps[0]],account))
    assert.ok(!playerAction(a,{target:'PaidDraw',method:'openBatch',args:[]},account))
    m.allowance=m.price
    assert.equal(releasePlan(ctx,await readRelease(ctx)).steps.length,1)
    m.sold=m.supply
    assert.throws(()=>releasePlan(ctx,{...b,sold:b.supply}),/Sold out/)
  }
})

test('paid FIFO waits on earlier draws, then resolves or claims without double charging',async()=>{
  const ctx=setup(),{m,a}=ctx
  m.latest=9n
  m.settled=4n
  m.open=false
  m.balance=0n
  const relay=releasePlan(ctx,await readRelease(ctx))
  assert.deepEqual(relay.steps,[{target:'RoundRandomness',method:'deliver',args:[88n]}])
  assert.ok(validPlan(a,relay.steps,account))
  m.received=true
  await assert.rejects(relay.validate)
  const resolve=releasePlan(ctx,await readRelease(ctx))
  assert.deepEqual(resolve.steps,[{target:'PaidDraw',method:'settlePaid',args:[]}])
  assert.ok(validPlan(a,resolve.steps,account))
  m.stage=3n
  m.result=2n
  await assert.rejects(resolve.validate)
  const claim=releasePlan(ctx,await readRelease(ctx))
  assert.deepEqual(claim.steps,[{target:'PaidDraw',method:'claimPaid',args:[]}])
  assert.match(claim.title,/Treehouse/)
  assert.ok(validPlan(a,claim.steps,account))
  m.owner=addr('9')
  await assert.rejects(claim.validate)
})

function harness(t){
  const old=globalThis.document,storage=globalThis.localStorage
  t.after(()=>{globalThis.document=old;globalThis.localStorage=storage})
  const records=new Map()
  globalThis.localStorage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v)}
  const createElement=tag=>({tag,children:[],isConnected:true,dataset:{},style:{},
    removeAttribute(k){delete this[k]},closest(){return null},append(...elements){this.children.push(...elements)},setAttribute(k,v){this[k]=v},
    replaceChildren(...nodes){this.children=nodes},all(){return [this,...this.children.flatMap(n=>n.all())]},
    text(){return this.all().map(el=>el.textContent||'').join(' ')},
    async click(label){
      const button=this.all().find(n=>n.tag==='button'&&label.test(n.textContent))
      assert.ok(button&&!button.disabled,'Missing '+label+' in '+this.text())
      await button.onclick()
      await new Promise(resolve=>setImmediate(resolve))
    }})
  globalThis.document={createElement}
  return createElement('section')
}

test('mail belongs to the assigned house, never authorizes payment, and receipts stay wallet-specific',async t=>{
  const host=harness(t),ctx=setup()
  const house=2n<<32n
  ctx.state={farmRoster:{active:0},journey:{draws:[{},{equippedToken:house}]}}
  ctx.c.FarmRoster={houseOf:()=>house,mailCount:()=>1n,mailAt:(_,id,i)=>{assert.equal(id,house);assert.equal(i,0);return 3n}}
  let entered=false
  ctx.goToPool=()=>{entered=true}
  assert.ok(await hasMail(ctx,house,at))
  await renderMail(host,ctx)
  assert.match(host.text(),/Cottage · Manor · Treehouse.*250 SEED per draw · 10 offered · 8 \/ 10 left/)
  assert.equal(await hasMail(ctx,house,at),false)
  assert.ok(await hasMail(ctx,0n,at))
  assert.ok(await hasMail({...ctx,account:addr('8')},house,at))
  await host.click(/Go to Wishing Pool/)
  assert.equal(entered,true)
  ctx.c.FarmRoster.houseOf=()=>0n
  await assert.rejects(renderMail(host,ctx))
})

test('Editor rehearsal goes from house mail to the fountain to a separate release screen and receives one NFT',async t=>{
  const host=harness(t),s=createPractice(),farms=practiceFarms(s)
  const release=practiceRelease(s,farms,{query:new URLSearchParams('draw=house'),random:()=>0})
  const before=farms.roster().bindings
  let page='mailbox'
  const openRelease=()=>{
    page='release'
    host.replaceChildren()
    return renderRelease(host,{...release,practice:true,rows,open:next=>{page=next}})
  }
  const goToPool=()=>{
    page='wish'
    host.replaceChildren()
    return showWish({host,design:{rows},practice:s,openRelease})
  }
  await renderMail(host,{...release,practice:true,rows,goToPool})
  assert.doesNotMatch(host.text(),/Practice draw/)
  await host.click(/Go to Wishing Pool/)
  assert.equal(page,'wish')
  assert.equal(s.seed,1000)
  await host.click(/Genesis draw/)
  assert.equal(page,'release')
  assert.match(host.text(),/3 \/ 3 left.*70%.*25%.*5%/)
  await host.click(/Practice draw/)
  assert.match(host.text(),/2 \/ 3 left.*Delivered to your practice bag.*Cottage #/)
  assert.equal(s.seed,900)
  assert.deepEqual(farms.roster().bindings,before)
  await host.click(/^Bag$/)
  assert.equal(page,'bag')
})

test('a farm view observes an optional Wishing Pool installed after the snapshot',()=>{
  const c={FarmRoster:{}}
  const view=farmView(c,account,0)
  assert.equal(view.WishingPool,undefined)
  c.WishingPool={target:'pool'}
  assert.equal(view.WishingPool,c.WishingPool)
})

test('active wallets without any equipment can visit the fountain, review a draw and pay once',async t=>{
  const host=harness(t),ctx=setup()
  const state=ctx.state={active:true,playing:false,journey:{draws:[{held:[]},{held:[]},{held:[]}]}}
  assert.ok(canOpenPool(state,null))
  assert.ok(!canOpenPool({...state,active:false},null))
  assert.ok(!canOpenPool({...state,playing:true},'farm'))
  assert.ok(canOpenPool({...state,playing:true},'market'))
  let reviewed
  const openRelease=async()=>{
    host.replaceChildren()
    await renderRelease(host,{...ctx,send:async plan=>{await plan.validate();reviewed=plan}})
  }
  await showWish({host,design:{rows},session:ctx,openRelease})
  await host.click(/Genesis draw/)
  assert.match(host.text(),/even without a character/)
  await host.click(/Draw one/)
  assert.equal(reviewed.steps.at(-1).method,'buyDraw')
  ctx.c.Genesis.active=()=>false
  await assert.rejects(reviewed.validate)
})

test('pending starter grant can only be collected with a dedicated unbatched self-claim',async()=>{
  const {a,provider}=setup()
  const grant={target:'PaidDraw',method:'claimGrant',args:[]}
  assert.ok(validPlan(a,[grant],account))
  assert.ok(!validPlan(a,[{...grant,args:[account]}],account))
  assert.ok(!validPlan(a,[grant,grant],account))
  assert.ok(!validPlan(a,[{...grant,target:'Seed'}],account))
  const manifest={paidDraw:{address:a.PaidDraw,codeHash:a.PaidDraw+'code'},addresses:a,
    codeHashes:{Genesis:a.Genesis+'code',Seed:a.Seed+'code'}}
  await verifyTargets(a,manifest,[grant],provider,x=>x)
  manifest.codeHashes.Seed='different code'
  await assert.rejects(verifyTargets(a,manifest,[grant],provider,x=>x))
})

test('free first names target one equipped token and cannot be bundled with approvals',()=>{
  const {a}=setup()
  const rename=(id,name)=>({target:'PaidDraw',method:'renameCharacter',args:[id,name]})
  for(const id of [0n,13n,10000n])assert.ok(validPlan(a,[rename(id,'Aqua123')],account))
  for(const name of ['',null,3,'Aqua!','a b','Aqua🫧','12345678901','x\n'])assert.ok(!validPlan(a,[rename(0n,name)],account))
  assert.ok(!validPlan(a,[rename(-1n,'Aqua')],account))
  assert.ok(!validPlan(a,[rename(0n,'Aqua'),rename(1n,'Aqua')],account))
})

function renameSetup(){
  const ctx=setup(),{c,m,a}=ctx
  const id=13n
  ctx.state={active:true,playing:true,journey:{draws:[{equipped:id}]}}
  Object.assign(m,{name:'Pip',fee:100n*unit,owner:account,hero:id,used:true})
  Object.assign(a,{Homestead:addr('6'),GenesisCharacters:addr('7')})
  c.GenesisCharacters={ownerOf:()=>m.owner}
  c.Homestead={equipped:()=>({hasCharacter:true,character:m.hero})}
  Object.assign(c.PaidDraw,{
    characterGranted:()=>m.used,characterName:()=>m.name,
    renameFee:p=>{assert.deepEqual(p,at);return m.fee}
  })
  return ctx
}
test('a paid name change binds one exact SEED allowance, name, cost, owner and equipped character',async()=>{
  const ctx=renameSetup(),{a,m}=ctx
  const q=await readPaidRename(ctx)
  const plan=paidRenamePlan(ctx,q,'PIP')
  assert.deepEqual(plan.steps,[
    {target:'Seed',method:'approve',args:[a.PaidDraw,m.fee]},
    {target:'PaidDraw',method:'paidRename',args:[13n,'PIP',m.fee]}
  ])
  assert.ok(validPlan(a,plan.steps,account))
  await plan.validate()
  for(const patch of [{fee:1n},{fee:0n},{fee:10001n*unit},{fee:101n*unit},{name:'PIP'},{name:''},{balance:0n},{used:false},{owner:a.Genesis},{hero:2n},{allowance:unit}]){
    const prior={...m}
    Object.assign(m,patch)
    await assert.rejects(plan.validate)
    Object.assign(m,prior)
  }
  for(const value of ['Pip','🧁','11 chars OK?','A_B','',null])assert.throws(()=>paidRenamePlan(ctx,q,value))
  const attack=structuredClone(plan.steps)
  attack[0].args[1]+=unit
  assert.ok(!validPlan(a,attack,account))
  attack[0].target='USDC'
  assert.ok(!validPlan(a,attack,account))
  m.allowance=m.fee
  assert.equal(paidRenamePlan(ctx,await readPaidRename(ctx),'X').steps.length,1)
  for(const fee of [0n,1n,10001n*unit])assert.ok(!validPlan(a,[{target:'PaidDraw',method:'paidRename',args:[13n,'X',fee]}],account))
})

test('the board offers paid review for named tokens only, with a separate non-paying path for unused names',async t=>{
  const host=harness(t),ctx=renameSetup()
  const display=async()=>{host.replaceChildren();await renderPaidRename(host,ctx)}
  let reviewed,opened
  ctx.send=plan=>{reviewed=plan;return true}
  ctx.open=section=>{opened=section}
  ctx.m.name=''
  await display()
  await host.click(/Open Account/)
  assert.equal(opened,'profile')
  assert.ok(!reviewed&&!host.all().some(el=>el.tag==='input'))
  ctx.m.name='Pip'
  for(const patch of [{fee:0n},{balance:0n}]){
    const prior={...ctx.m}
    Object.assign(ctx.m,patch)
    await display()
    assert.ok(!host.all().some(el=>el.tag==='input'))
    Object.assign(ctx.m,prior)
  }
  await display()
  const input=host.all().find(el=>el.tag==='input')
  const review=host.all().find(el=>el.tag==='button'&&el.textContent.includes('Review'))
  for(const invalid of ['Pip','a b','aaa_','🍎']){
    input.value=invalid
    input.oninput()
    assert.ok(review.disabled)
    await review.onclick()
    assert.equal(reviewed,undefined)
  }
  input.value='Sprout01'
  input.oninput()
  await host.click(/Review · 100 SEED/)
  assert.equal(reviewed.steps.at(-1).method,'paidRename')
  assert.match(host.text(),/Sprout01/)
})

test('the plaza noticeboard keeps the changelog and sends only a panel request, never a draw, name or payment',()=>{
  const createElement=tag=>({tag,children:[],listeners:{},append(el){this.children.push(el)},setAttribute(){},
    getContext:()=>({fillRect(){}}),addEventListener(key,fn){this.listeners[key]=fn},close(){this.open=false},showModal(){this.open=true}})
  const body=createElement('body')
  const source=readFileSync(new URL('../game/world/notice.js',import.meta.url),'utf8')
  const make=runInNewContext(source+'\ncreateNoticeBoard',{document:{createElement,body}})
  const events=[]
  const board=make(visible=>events.push(visible),()=>events.push('rename'))
  const dialog=body.children[0]
  const btn=dialog.children.find(el=>el.className==='rename')
  assert.equal(btn.textContent,'Rename character')
  assert.ok(dialog.children.find(el=>el.tag==='section').children.length>=10)
  btn.listeners.click()
  assert.deepEqual(events,[])
  board.open()
  btn.listeners.click()
  assert.deepEqual(events,[true,false,'rename'])
  assert.deepEqual(readInteraction({action:'paidRename',detail:{id:77,fee:1,name:'fake'}}),['paidRename',{}])
  assert.equal(readInteraction({action:'release'}),undefined)
  const runtime=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
  assert.ok(runtime.includes("createNoticeBoard(visible=>send({type:'bulletin',visible}),()=>action('paidRename'))"))
})

test('Editor noticeboard charges only the named practice character, never the wallet',async t=>{
  const host=harness(t)
  const s=createPractice(),f=practiceFarms(s)
  f.renameCharacter(0,'Aqua')
  await renderPaidRename(host,{practice:true,previewRename:f.previewRename,buyRename:f.buyRename})
  assert.match(host.text(),/Practice · No wallet/)
  const input=host.all().find(el=>el.tag==='input')
  input.value='NewName'
  input.oninput()
  await host.click(/Review · 100 SEED/)
  assert.equal(s.seed,900)
  assert.equal(s.renameReceipts,100)
  assert.equal(f.characterName(0),'NewName')
})
