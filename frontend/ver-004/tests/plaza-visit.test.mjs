import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {sharedProfile,visitOptions,releaseStatue} from '../game/plaza.mjs'
import {mountWorld} from '../game/world/index.mjs'

test('plaza walk graph goes around the fountain to the market, smithy, bin, stalls and exits',()=>{
  const js=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
  const start=js.indexOf('const streets=(()=>')
  const nav=runInNewContext(js.slice(start,js.indexOf('})();',start)+5)+';streets')
  assert.equal(nav.can(1156,680),false)
  assert.equal(nav.can(1156,890),true)
  for(const [x,y] of [[20,580],[322,530],[466,656],[653,957],[1665,958],[1936,474],[2060,525],[1510,889],[1788,676],[943,350],[1147,350],[1592,1292],[1352,359],[2040,615],[2260,704],[2700,755],[1156,402]]){
    const path=nav.route(1156,872,x,y)
    assert.ok(path.length,'missing route '+x+' '+y)
    assert.ok(Math.hypot(path.at(-1)[0]-x,path.at(-1)[1]-y)<24)
    let a=1156,b=872
    for(const [u,v] of path){
      for(let i=0;i<=100;i++)assert.ok(nav.can(a+(u-a)*i/100,b+(v-b)*i/100),'left the walk graph towards '+x+', '+y)
      a=u;b=v
    }
  }
})

test('guest retains own avatar with the owner’s buildings, crops and paid route',()=>{
  const owner=sharedProfile({hero:0,house:2,region:1,repaired:true,plots:[{used:true,crop:2,percent:70}],pens:[{species:'pig',count:3}]})
  const snapshot=visitOptions(owner,{hero:4},{})
  assert.equal(snapshot.hero,4)
  assert.equal(snapshot.house,2)
  assert.equal(snapshot.region,1)
  assert.equal(snapshot.plots[0].crop,2)
  assert.equal(snapshot.pens[0].species,'pig')
  assert.ok(snapshot.visiting&&owner.repaired)
  assert.equal(snapshot.session,undefined)
})

function mockFrames(t){
  const handlers={},no=()=>{}
  const win={document:{createElement:()=>({style:{},contentWindow:{focus:no,postMessage:no},addEventListener:no,setAttribute:no,remove:no})},
    addEventListener:(type,fn)=>{handlers[type]=fn},removeEventListener:no}
  for(const [k,v] of Object.entries(win)){
    const prior=globalThis[k]
    globalThis[k]=v
    t.after(()=>{if(prior)globalThis[k]=prior;else delete globalThis[k]})
  }
  let frame
  const container={style:{zIndex:'2'},replaceChildren:f=>{frame=f}}
  const send=data=>handlers.message({source:frame.contentWindow,origin:'null',data:{...data,channel:'blockshire:world:3'}})
  return {container,send}
}

test('self inspection follows the player across scenes, commerce stays at the farm cart',t=>{
  const {container,send}=mockFrames(t)
  const events=[],others=[]
  const scenes=[{id:'farm-0-0',kind:'farm'},{id:'ranch-0',kind:'ranch'},{id:'room-0-0',kind:'room'},
    {id:'market',kind:'market'},{id:'tavern-0',kind:'tavern'},{id:'custom',kind:'custom'}]
  const plaza={inspectSelf:()=>events.push('self'),join(){},setVenue(){},leave(){},destroy(){},
    receive:m=>others.push(m.id),syncLight(){}}
  const world=mountWorld(container,{project:{scenes},cast:[{}],hero:0,region:0,house:0,plaza},
    (kind,d)=>{if(kind!=='scene')events.push([kind,d])})
  const inspect=id=>send({type:'plaza',cmd:'inspect',id})
  inspect('self')
  assert.deepEqual(events,[])
  for(const {kind,id} of scenes){
    world.travel(id,'stairs')
    send({type:'ready'})
    if(kind==='market')send({type:'venue',id:'tailor'})
    inspect('self')
    inspect('peer')
    send({type:'seed-cart',price:0,id:3099})
    assert.deepEqual(events.splice(0),kind==='farm'?['self',['seeds',{}]]:['self'])
  }
  assert.deepEqual(others,['peer'])
  container.closest=()=>true
  inspect('self')
  assert.deepEqual(events,[])
  world.destroy()
})

test('a guest can only open their own read-only profile, never the host shop or player selectors',t=>{
  const {container,send}=mockFrames(t)
  const events=[]
  const world=mountWorld(container,{project:{scenes:[{id:'farm-0-0',kind:'farm'}]},cast:[{}],
    hero:0,region:0,house:0,visiting:true,inspectSelf:()=>events.push('guest')},
    kind=>events.push(kind))
  send({type:'ready'})
  send({type:'seed-cart'})
  send({type:'plaza',cmd:'inspect',id:'other'})
  send({type:'plaza',cmd:'inspect',id:'self'})
  world.destroy()
  assert.deepEqual(events,['scene','guest'])
})

test('the bulletin hides the plaza HUD only while the board is open',t=>{
  const {container,send}=mockFrames(t)
  const scenes=[{id:'market',kind:'market'},{id:'farm-0-0',kind:'farm'}]
  const world=mountWorld(container,{project:{scenes},cast:[{}],hero:0,region:0,house:0,startPlaza:true},()=>{})
  const board=visible=>send({type:'bulletin',visible})
  send({type:'ready'})
  board(true)
  assert.ok(Number(container.style.zIndex)>2)
  board(false)
  assert.equal(container.style.zIndex,'2')
  board(true)
  world.travel('farm')
  assert.equal(container.style.zIndex,'2')
  send({type:'ready'})
  board(true)
  assert.equal(container.style.zIndex,'2')
  world.destroy()
})

test('visit rejects actions, links to commerce and forged room and plaza messages',t=>{
  const {container,send}=mockFrames(t)
  const events=[]
  const links=[{id:'home',trigger:'native',to:'room'},{id:'outside',trigger:'native',to:'market'}]
  const scenes=[{id:'farm-0-0',kind:'farm',links},{id:'room-0-0',kind:'room'},{id:'market',kind:'market'}]
  const world=mountWorld(container,
    {project:{scenes},cast:[{}],hero:0,region:0,house:0,visiting:true},
    (kind,d)=>events.push([kind,d.kind]))
  send({type:'ready'})
  for(const action of ['well','market','bag','camp','tasks','profile','plot','pen','npc'])send({type:'action',action,detail:{plot:0,pen:0,npcId:1}})
  send({type:'plaza',cmd:'wish'})
  send({type:'link',id:'outside'})
  assert.equal(world.travel('market'),false)
  assert.equal(world.travel('tavern'),false)
  send({type:'link',id:'home'})
  send({type:'ready'})
  world.destroy()
  assert.deepEqual(events,[['scene','farm'],['scene','room']])
})

test('sculpture export only includes the selected design and rejects external image URLs',()=>{
  const selected={id:'one',name:'First',png:'data:image/png;base64,iVBORw0KGgo='}
  const saved=[selected,{id:'two',name:'Other',png:'https://untrusted.invalid/image.png'}]
  const release=releaseStatue({figure:'one',saved})
  assert.deepEqual(release,{figure:'import',saved:[{...selected,id:'import'}]})
  assert.deepEqual(releaseStatue(release),release)
  assert.deepEqual(releaseStatue({figure:'two',saved}),{figure:'sprout',saved:[]})
  assert.deepEqual(releaseStatue({figure:'crystal',saved}),{figure:'crystal',saved:[]})
})
