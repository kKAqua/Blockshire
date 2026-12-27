import test from 'node:test'
import assert from 'node:assert/strict'
import {readSale,salePlan,showSaleLock,checkSaleEdit} from '../game/sale-lock.mjs'
import {validPlan} from '../game/actions.mjs'
import {pack} from '../game/furniture.mjs'

const adr=n=>'0x'+String(n).repeat(40),hash=n=>'0x'+String(n).repeat(64)
const now=Math.floor(Date.now()/1000)-5,ok=()=>true
const houseId=4294967297n
function fixture(){
  const a={Houses:adr(1),Furniture:adr(2),GenesisCharacters:adr(3),Apparel:adr(4),Genesis:adr(5)}
  const f={owner:adr(6),head:71,ts:now,digest:hash(1),lock:[hash(0),0n],calls:[],
    look:[0n,3n,6n,0xd4f6ffn,3n,false,true],
    words:[0,1].map(n=>BigInt(pack({id:2,room:2,x:320+64*n,y:210,bound:true,turn:n})))}
  const read=fn=>(...args)=>{f.calls.push(args);return fn()}
  const nft={ownerOf:read(()=>f.owner),reader:read(()=>a.Genesis)}
  const room={saleLock:read(()=>f.lock),saleDigest:read(()=>f.digest),game:read(()=>a.Genesis)}
  const c={Houses:{...nft,target:a.Houses,furniture:read(()=>a.Furniture)},
    GenesisCharacters:{...nft,target:a.GenesisCharacters,wardrobe:read(()=>a.Apparel)},
    Furniture:{...room,target:a.Furniture,houses:read(()=>a.Houses),layout:read(()=>[1n,f.words])},
    Apparel:{...room,target:a.Apparel,characters:read(()=>a.GenesisCharacters),look:read(()=>f.look)}}
  const provider={send:async method=>{assert.equal(method,'eth_blockNumber');return f.head},
    getBlock:async number=>({number,hash:hash(8),timestamp:f.ts})}
  const session={a,c,account:f.owner,provider,state:{blockTag:72,live:{blockTag:73}},
    identity:async()=>{if(f.changed)throw Error('Wallet changed')},
    pending:()=>f.pending,changes:()=>f.changes}
  return {f,session}
}

test('house review preserves the serial, duplicate pieces, placement and a receipt floor',async()=>{
  const {f,session}=fixture()
  f.changes={blockNumber:85}
  const s=await readSale(session,'house',Number(houseId))
  assert.equal(s.block,85)
  for(const args of f.calls){
    assert.deepEqual(args.at(-1),{blockTag:85})
    if(args.length===2)assert.equal(args[0],houseId)
  }
  assert.equal(s.title,'House #'+houseId)
  assert.equal(s.lines.length,2)
  assert.match(s.lines[0],/#1002 · Room 3 · \(320, 210\) · Facing 0/)
  assert.match(s.lines[1],/\(384, 210\) · Facing 1/)
  const plan=salePlan(session,s,2592000,ok)
  await plan.validate()
  assert.deepEqual(plan.steps,[{target:'Furniture',method:'lockSale',args:[houseId,f.digest,BigInt(now+2592000)]}])
  assert.equal(validPlan(session.a,plan.steps,session.account),true)
  assert.match(plan.summary,/entire layout/)
  f.words=[1n]
  await assert.rejects(readSale(session,'house',houseId))
  f.words=[]
  const empty=await readSale(session,'house',0n)
  assert.deepEqual(empty.lines,[])
  assert.throws(()=>salePlan(session,empty,86400,ok))
})

test('headwear alone can transfer and stale reviews fail',async()=>{
  const {f,session}=fixture()
  const id=(1n<<230n)+11n
  const s=await readSale(session,'character',String(id))
  assert.deepEqual(s.lines,['Crescent #103'])
  assert.match(s.appearance,/Short Bob · #D4F6FF · Sapphire/)
  assert.equal(s.title,'Character #'+id)
  const plan=salePlan(session,s,3600,ok)
  assert.equal(plan.steps[0].target,'Apparel')
  assert.equal(plan.steps[0].args[0],id)
  assert.equal(validPlan(session.a,plan.steps,session.account),true)
  assert.doesNotMatch(plan.saleLines.join(),/Overalls/)
  await plan.validate()
  f.digest=hash(2)
  await assert.rejects(plan.validate(),/changed/)
  f.digest=hash(1)
  f.lock=[hash(1),BigInt(now+60)]
  await assert.rejects(plan.validate())
  assert.throws(()=>salePlan(session,s,30,ok))
  f.lock=[hash(0),0n]
  f.ts+=3600
  await assert.rejects(plan.validate())
  f.look[1]=0n
  f.look[6]=false
  const empty=await readSale(session,'character',0n)
  assert.deepEqual(empty.lines,[])
  assert.throws(()=>salePlan(session,empty,86400,ok))
})

test('identity, parent and child links, invalid ids, active digest and block hash are checked',async()=>{
  const {f,session}=fixture()
  for(const id of [-1n,1n<<256n,2**54,'00','0xf','1.0',null])
    await assert.rejects(readSale(session,'character',id))
  f.owner=adr(8)
  await assert.rejects(readSale(session,'character',0n),/no longer owns/)
  f.owner=session.account
  f.lock=[hash(4),BigInt(now+1)]
  await assert.rejects(readSale(session,'house',houseId),/does not match/)
  f.lock[1]=BigInt(now)
  assert.equal((await readSale(session,'house',houseId)).active,false)
  session.c.Furniture.houses=()=>adr(7)
  await assert.rejects(readSale(session,'house',houseId))
  f.changed=true
  await assert.rejects(readSale(session,'character',0n),/Wallet changed/)
  f.changed=false
  let n=0
  session.provider.getBlock=async number=>({number,hash:hash(++n),timestamp:now})
  await assert.rejects(readSale(session,'character',0n),/matching/)
})

test('the allowlist accepts a single lock only with valid addresses, digest and deadline',()=>{
  const {session:s}=fixture()
  const until=BigInt(now+3600),good={target:'Apparel',method:'lockSale',args:[0n,hash(7),until]}
  const allowed=(...steps)=>validPlan(s.a,steps,s.account)
  assert(allowed(good))
  assert(!allowed(good,good))
  assert(!allowed({...good,farmKey:1}))
  assert(!allowed({...good,target:'Houses'}))
  assert(!validPlan(s.a,[good],adr(0)))
  for(const args of [[0,hash(7),until],[0n,hash(7),1n],[0n,hash(0),until],[0n,adr(4),until],
    [0n,hash(7),BigInt(now+2592100)],[0n,hash(7),Number(until)],[0n,hash(7),until,0n]])
    assert(!allowed({...good,args}))
})

test('locked layouts and wardrobe edits stop before checkout',async()=>{
  const {f,session}=fixture()
  const house=[{target:'Furniture',method:'arrange',args:[houseId,[],1n]}]
  await checkSaleEdit(session,house)
  f.lock=[hash(1),BigInt(now+300)]
  await assert.rejects(checkSaleEdit(session,house),/Room edits are locked/)
  const outfit=[{target:'Apparel',method:'save',args:[11n,f.look,1n]}]
  await assert.rejects(checkSaleEdit(session,outfit),/Sale lock active/)
  f.lock=[hash(0),0n]
  await checkSaleEdit(session,outfit)
})

function element(tag,textContent){
  return {tag,textContent,children:[],append(e){this.children.push(e)},replaceChildren(){this.children=[]},setAttribute(){}}
}
function node(parent,tag,text){const e=element(tag,text);parent.append(e);return e}
function button(parent,label,run){const e=node(parent,'button',label);e.onclick=run;return e}
function nodes(e){return [e,...e.children.flatMap(nodes)]}

test('seller reviews show transfer contents and lock controls without external links',async()=>{
  for(const [kind,id,label] of [['house',houseId,'2 placed'],['character',11n,'1 worn']]){
    const {session}=fixture()
    const host=element('div')
    await showSaleLock({host,node,button,session,kind,id,valid:ok})
    const view=nodes(host)
    assert(view.some(n=>n.textContent==='Transfers with this NFT · '+label))
    assert(view.some(n=>n.textContent==='Review lock'))
    assert(!view.some(n=>n.tag==='a'||n.href))
  }
})

test('recheck and post-submit recovery reread only, hide duplicate writes and show the confirmed lock',async()=>{
  const {f,session}=fixture()
  const host=element('div'),find=text=>nodes(host).find(n=>n.textContent===text)
  let sends=0
  const send=async plan=>{
    await plan.validate()
    sends++
    f.pending={hash:hash(4)}
    return false
  }
  await showSaleLock({host,node,button,session,kind:'house',id:houseId,valid:ok,send})
  assert.equal(sends,0)
  assert(find('House #'+houseId))
  await find('Review lock').onclick()
  assert(!find('Review lock'))
  f.pending=null
  session.state.blockTag=83
  f.lock=[hash(1),BigInt(now+86400)]
  await find('Recheck on chain').onclick()
  assert(nodes(host).some(n=>/^Locked until/.test(n.textContent)))
  assert(!find('Review lock'))
  f.changed=true
  await find('Recheck on chain').onclick()
  assert(!find('House #'+houseId))
  assert.equal(sends,1)
})
