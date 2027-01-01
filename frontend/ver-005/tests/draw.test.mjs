import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pools, view, drawOp, batchFor, equipOp, cardFor, revealKey} from '../game/draw/pools.mjs'
import {shell, front, deal, sleeve, booster} from '../game/draw/markup.mjs'
import {publishedDesign} from '../game/design.mjs'
import {wheelMarkup, packPose} from '../game/draw/wheel.mjs'
import {renderDraw} from '../game/draw/index.mjs'

const rows=pools.map(({collection,label,kind})=>({collection,id:0,name:label+' Zero',image:'/'+kind+'.png',visualTraits:[['Role',label]]}))
const free=pool=>({pool,state:1,held:[],request:0n})
const pending=pool=>({...free(pool),state:2,request:BigInt(pool+1),key:BigInt(pool+100)})
const reserved=pool=>({...pending(pool),state:3,tokenId:0n})
const minted=pool=>({...reserved(pool),state:4,held:[0n]})
const describe=(e,seen=true,paused=false)=>({e,v:view(e,seen,paused)})

test('the three collections use independent zero-based IDs and published Studio data',()=>{
  for(const {kind,label,count} of pools){
    const c=cardFor(rows,kind,0n)
    assert.equal(c.name,label+' Zero')
    assert.equal(c.url,'/'+kind+'.png')
    assert.deepEqual(c.traits,[['Role',label]])
    assert.equal(c.standard,'ERC-721')
    assert.equal(cardFor(rows,kind,BigInt(count)),null)
    assert.doesNotMatch(front(c),/<span>#\d|No\. 0|Design 0/)
    assert.match(front({...c,tokenId:0n}),/<span>#0<\/span>/)
    assert.match(deal(c),/data-op="flip"/)
    assert.equal(equipOp(minted(kind),0n).id,0n)
  }
  const injected=front({...cardFor(rows,0,0n),name:'<img src=x>',url:'a" onclick="x'})
  assert.ok(!injected.includes('<img src=x>')&&!injected.includes(' onclick="'))
})

test('the gallery shows no mock game labels and the Editor wheel has eight selectable packs',()=>{
  assert.equal(typeof renderDraw,'function')
  assert.doesNotMatch(shell(),/\b(?:preview|manifest|demo|round)\b(?!")/i)
  for(const {kind} of pools){
    const html=wheelMarkup(kind)
    assert.equal(html.match(/class="packet"/g).length,8)
    assert.ok(!html.includes('tokenId'))
  }
  assert.equal(packPose(0).reveal,1)
  assert.ok(packPose(4).z<packPose(0).z)
})

test('the shelf, rotating wheel, tear strip and card share the finalized Editor designs',()=>{
  const count=s=>s.match(/class="pack-logo"/g)?.length
  for(const {kind} of pools){
    assert.equal(count(sleeve(kind)),1)
    assert.equal(count(wheelMarkup(kind)),8)
    assert.equal(count(booster(kind)),2)
    assert.match(sleeve(kind),new RegExp('data-foil="'+kind+'"'))
    assert.match(sleeve(kind),/game\/sprout\.svg\?v=3/)
  }
  const {rows}=publishedDesign([{collection:'GenesisCharacters',name:'Luna',id:'3'}])
  const luna=front(cardFor(rows,0,3n))
  assert.match(luna,/--portrait-bg:#a88aba/i)
  assert.match(luna,/editor\/art\/pack\/03-luna.png/)
  assert.match(luna,/viewBox="0 0 128 181"/)
  assert.doesNotMatch(luna,/<span>#\d|No\. 0/)
  const tainted=front({kind:3,url:'"',name:'<svg>',id:'<b>',edition:'<html>',standard:'<script>',traits:[]})
  assert.doesNotMatch(tainted,/<(?:script|html|b)>/i)
})

test('pending, delayed and queued requests cannot redraw or reveal, regardless of saved preferences',()=>{
  assert.equal(drawOp(free(0)).action,'draw')
  assert.equal(drawOp(free(0),true),null)
  assert.ok(view(free(0),true,true).disabled)
  for(const e of [pending(0),{...pending(0),stale:true},{...pending(0),received:true}]){
    const v=view(e,true)
    assert.ok(v.pending&&!v.canOpen&&v.featured==null)
    assert.equal(drawOp(e),null)
  }
  const relay=drawOp({...pending(1),relayReady:true})
  assert.deepEqual([relay.action,relay.key,relay.request,relay.pool],['relay',101n,2n,1])
  assert.equal(drawOp({...pending(1),relayReady:true,key:0n}),null)
  const e=reserved(2)
  assert.equal(drawOp(e,true).action,'claimDraw')
  assert.equal(drawOp(e).request,3n)
  assert.ok(view(e,false).canOpen)
  assert.equal(view(e,true).featured,0n)
  assert.equal(equipOp(e,0n),null)
})

test('a transfer invalidates equipment but a replacement remains usable, including when a pool is empty',()=>{
  const lost={...minted(2),held:[]}
  assert.equal(view(lost,true).status,'Transferred')
  assert.equal(equipOp(lost,0n),null)
  const replacement={...lost,held:[2n]}
  assert.equal(view(replacement,false).featured,2n)
  assert.equal(equipOp(replacement,2n).id,2n)
  assert.equal(view({...free(1),state:0,held:[0n]},false).featured,0n)
  assert.equal(view({...free(1),state:0},false).status,'Sold out')
  assert.equal(equipOp({...minted(0),equipped:0n},0n),null)
})

test('managed properties direct the player to Collection without an equip operation',()=>{
  for(const pool of [1,2]){
    const card=view({...minted(pool),managed:true},true)
    assert.equal(card.status,'Manage in Collection')
    assert.equal(card.operation,null)
  }
})

test('reveal preferences are isolated by account, request and collection',()=>{
  const key=revealKey('ALICE',minted(0))
  assert.equal(key,revealKey('alice',minted(0)))
  assert.notEqual(key,revealKey('bob',minted(0)))
  assert.notEqual(key,revealKey('alice',{...minted(0),pool:1}))
  assert.notEqual(key,revealKey('alice',{...minted(0),request:2n}))
  assert.equal(view(minted(0),false).featured,undefined)
  assert.equal(view(minted(0),true).featured,0n)
  assert.ok(!view({...minted(0),equipped:0n},false).canOpen)
})

test('batch requests are disjoint and skip paused, pending, unseen, ambiguous and equipped assets',()=>{
  const all=fn=>pools.map(({kind})=>describe(fn(kind)))
  const draws=batchFor(all(free))
  assert.deepEqual(draws.map(o=>[o.action,o.pool]),[['draw',0],['draw',1],['draw',2]])
  assert.equal(batchFor([describe(free(0)),describe(pending(1)),describe(minted(2))]).length,0)
  assert.equal(batchFor([describe(free(0)),describe(free(1),true,true),describe({...free(2),held:[0n]})]).length,0)
  assert.deepEqual(batchFor(all(minted)).map(o=>o.id),[0n,0n,0n])
  const known=[describe(minted(0)),describe(minted(1))]
  assert.deepEqual(batchFor([...known,describe(minted(2),false)]),[])
  assert.deepEqual(batchFor([...known,describe(pending(2))]),[])
  for(const last of [describe({...minted(2),held:[0n,1n]}),describe({...minted(2),equipped:0n})]){
    assert.deepEqual(batchFor([...known,last]).map(o=>o.pool),[0,1])
  }
})

function mountGallery(t,draws=[free(0),free(1),free(2)],options={}){
  // Minimal in-memory DOM with no rendering engine, network or wallet.
  class El {
    children=[]; nodes={}; handlers={}; dataset={}; innerHTML=''
    classList={add(){},remove(){},toggle(){}}
    style={setProperty(){},removeProperty(){}}
    querySelector(sel){
      const node=this.nodes[sel]??=new El()
      if(sel==='.wheel'&&this.innerHTML.includes('class="wheel ')){
        node.children=Array.from({length:8},(_,i)=>Object.assign(new El(),{dataset:{i:String(i)}}))
      }
      return node
    }
    querySelectorAll(){return []}
    get firstElementChild(){return this.querySelector('button')}
    attachShadow(){return this.querySelector('shadow')}
    getContext(){return null}
    getBoundingClientRect(){return {top:10,left:10,width:200,height:260}}
    closest(){return this}
    addEventListener(name,handler){this.handlers[name]=handler}
    replaceChildren(child){this.innerHTML='';if(child)child.parentNode=this;this.child=child}
    insertAdjacentHTML(_,str){this.innerHTML+=str}
    setAttribute(){}
    setPointerCapture(){}
    showModal(){this.open=true}
    close(){this.open=false}
    focus(){}
    remove(){this.parentNode=null}
  }
  const mock={document:{createElement:()=>new El(),fonts:{load:()=>Promise.resolve()}},window:new El(),
    matchMedia:()=>({matches:true}),requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},
    ResizeObserver:class {observe(){}disconnect(){}}}
  Object.assign(globalThis,mock)
  const host=new El(),calls=[]
  const state={journey:{draws}}
  const props={state,rows,account:'Alice',perform:async op=>{calls.push(op);state.journey.draws[0]=pending(0)},
    performMany:async ops=>calls.push(ops),...options}
  const release=renderDraw(host,props)
  t.after(()=>{
    release()
    for(const key of Object.keys(mock))delete globalThis[key]
  })
  const root=host.child.attachShadow()
  const $=sel=>root.querySelector(sel)
  const click=(op,kind='0',id='0')=>root.handlers.click({target:Object.assign(new El(),{dataset:{op,kind,id}})})
  const pick=()=>{
    const ring=$('main').querySelector('.wheel')
    ring.onclick({target:ring.children[0],detail:0})
  }
  const phase=()=>$('.scene').dataset.phase
  return {host,props,state,release,calls,$,click,pick,phase}
}

// Drain the wallet promise, then the gallery's reduced-motion timers.
async function settle(){
  await new Promise(resolve=>setImmediate(resolve))
  await new Promise(resolve=>setTimeout(resolve,0))
}

test('tearing a pending bundle deals a locked back once and unlocks it on verified delivery',async t=>{
  const reads=[],draws=[0,1,2].map(pool=>({...pending(pool),bundled:true}))
  const {host,props,calls,$,click,pick,phase}=mountGallery(t,draws,{bundle:true,refresh:async (...args)=>reads.push(args)})
  const sync=()=>renderDraw(host,props)
  click('pool','1')
  pick()
  const pack=$('.booster'),pointer={button:0,isPrimary:true,pointerId:8,clientX:15,clientY:36}
  pack.onpointerdown(pointer)
  pack.onpointermove({...pointer,clientX:190})
  assert.equal(phase(),'opening')
  pack.onpointerup({...pointer,type:'pointerup'})
  await settle()
  assert.equal(phase(),'cards')
  const slot=$('[data-op="flip"]')
  assert.ok(slot.disabled)
  assert.match($('main').innerHTML,/class="face back"/)
  click('flip')
  click('reveal')
  assert.equal(slot.querySelector('.result').innerHTML,'')
  assert.match($('.actions').innerHTML,/data-op="check"/)
  assert.equal(reads.length,1)
  click('check')
  click('check')
  await settle()
  assert.equal(reads.length,2)
  for(const args of reads)assert.deepEqual(args,[false,undefined,{scope:'draws'}])
  draws[0]={...minted(0),bundled:true}
  sync()
  assert.ok(slot.disabled)
  draws[1]={...minted(1),bundled:true}
  sync()
  sync()
  await settle()
  assert.equal(phase(),'cards')
  assert.equal($('main').innerHTML.match(/class="spread"/g)?.length,1)
  assert.equal(slot.disabled,false)
  assert.equal(slot.querySelector('.result').innerHTML,'')
  click('reveal')
  assert.match(slot.querySelector('.result').innerHTML,/House Zero/)
  assert.deepEqual(calls,[])
})

test('a relay becoming available cannot turn an open gesture into a wallet request',async t=>{
  const draws=[0,1,2].map(pool=>({...pending(pool),bundled:true}))
  const writes=[]
  const {host,props,$,click,pick,phase}=mountGallery(t,draws,{bundle:true,perform:async op=>writes.push(op)})
  click('pool')
  pick()
  draws[0].relayReady=true
  renderDraw(host,props)
  click('open')
  await settle()
  assert.deepEqual(writes,[])
  assert.match($('.actions').innerHTML,/data-op="deliver"/)
  click('deliver')
  click('deliver')
  await settle()
  assert.deepEqual(writes,[drawOp(draws[0])])
  click('back')
  assert.equal(phase(),'lobby')
  click('pool','2')
  pick()
  click('open')
  draws[0]={...reserved(0),bundled:true}
  renderDraw(host,props)
  await settle()
  assert.equal(phase(),'cards')
  assert.ok($('[data-op="flip"]').disabled)
  draws[2]={...reserved(2),bundled:true}
  renderDraw(host,props)
  click('flip')
  assert.match($('[data-op="flip"]').querySelector('.result').innerHTML,/Farm Zero/)
  assert.equal(writes.length,1)
})

test('a replaced request or a transferred mint cannot unlock the pending back',async t=>{
  const draws=[0,1,2].map(pool=>({...pending(pool),bundled:true}))
  const {host,props,$,click,pick,phase,calls}=mountGallery(t,draws,{bundle:true})
  for(const change of [{request:99n},{transferred:true}]){
    draws[0]={...pending(0),bundled:true}
    renderDraw(host,props)
    click('pool')
    pick()
    click('open')
    await settle()
    assert.ok($('[data-op="flip"]').disabled)
    draws[0]={...minted(0),bundled:true,...change}
    renderDraw(host,props)
    assert.equal(phase(),'lobby')
    click('reveal')
    assert.equal($('[data-op="flip"]').querySelector('.result').innerHTML,'')
  }
  assert.deepEqual(calls,[])
})

test('a pending request survives polling, flips only its confirmed card and equips via wallet actions',async t=>{
  const {host,props,state,release,calls,$,click,pick,phase}=mountGallery(t)
  assert.match($('.actions').innerHTML,/Draw 3 packs/)
  assert.match($('.heading').innerHTML,/Choose a Collection/)
  assert.match($('main').innerHTML,/13 designs/)
  click('album')
  assert.equal($('.album').innerHTML.match(/class="locked"/g).length,19)
  click('view')
  assert.match($('.zoom').innerHTML,/Character Zero/)
  assert.equal(phase(),'lobby')
  assert.deepEqual(calls,[])
  $('.zoom').close()
  $('.album').close()
  click('pool')
  assert.equal(phase(),'wheel')
  pick()
  assert.equal(phase(),'sealed')
  click('open')
  click('open')
  await settle()
  assert.equal(calls.length,1)
  assert.equal(calls[0].action,'draw')
  assert.equal(phase(),'cards')
  assert.ok($('[data-op="flip"]').disabled)
  assert.equal(renderDraw(host,props),release)
  assert.match($('main').innerHTML,/class="face back"/)
  state.journey.draws[0]=minted(0)
  renderDraw(host,props)
  await settle()
  assert.equal(phase(),'cards')
  click('reveal')
  assert.match($('[data-op="flip"]').querySelector('.result').innerHTML,/Character Zero/)
  assert.match($('.actions').innerHTML,/Equip Character/)
  click('next')
  assert.equal(phase(),'lobby')
  assert.match($('.actions').innerHTML,/Draw 2 packs/)
  click('batch')
  await new Promise(r=>setImmediate(r))
  assert.deepEqual(calls[1].map(x=>x.pool),[1,2])
  state.journey.draws=[minted(0),minted(1),minted(2)]
  renderDraw(host,props)
  for(const kind of ['1','2']){
    click('pool',kind)
    pick()
    click('open')
    await settle()
    click('reveal')
    if(kind==='1')click('next')
  }
  assert.match($('.actions').innerHTML,/Equip 3 cards/)
  click('batch')
  await new Promise(r=>setImmediate(r))
  assert.deepEqual(calls[2].map(x=>[x.action,x.pool,x.id]),[['equip',0,0n],['equip',1,0n],['equip',2,0n]])
})

test('later-generation holdings equip by their actual ID while the Genesis gallery stays at thirteen',()=>{
  const entry={...minted(0),held:[97n]}
  assert.equal(equipOp(entry,97n).id,97n)
  assert.equal(equipOp(entry,0n),null)
  assert.equal(cardFor(rows,0,97n),null)
})

test('admin repeats reveal each new copy without proposing equipment or changing old assignments',async t=>{
  const draws=[0,1,2].map(pool=>({...minted(pool),request:9n+BigInt(pool),bundled:false,
    ...(pool?{managed:true,mintedToken:23n,equipped:0n,equippedToken:14n,tokens:[14n,23n],designs:{14:0n,23:0n}}:{})}))
  const before=structuredClone(draws),opened=[]
  const {host,props,calls,$,click,pick,phase}=mountGallery(t,draws,{openBag:()=>opened.push('Collection')})
  props.state.journey.adminSupply=[1n,1n,1n]
  renderDraw(host,props)
  for(const pool of [0,1,2]){
    click('pool',String(pool))
    pick()
    click('open')
    await settle()
    assert.equal(phase(),'cards')
    click('reveal')
    if(pool)assert.match($('[data-op="flip"]').querySelector('.result').innerHTML,/<span>#23<\/span>/)
    assert.doesNotMatch($('.actions').innerHTML,/data-op="(?:batch|equip|setup)"/)
    click('equip')
    if(pool<2)click('next')
  }
  assert.match($('.actions').innerHTML,/Open Collection/)
  click('bag')
  assert.deepEqual(opened,['Collection'])
  assert.deepEqual(calls,[])
  assert.deepEqual(draws,before)
})
