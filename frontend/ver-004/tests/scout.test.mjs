import test from 'node:test'
import assert from 'node:assert/strict'
import {trailNotice,trailBadge,atCrossing,connectTrail} from '../game/scout.mjs'
import {practiceRoutes} from '../game/practice-trail.mjs'
test('the three crossings only accept their own nearby action, without an automatic Scout',()=>{
  const channel='bs:crossing:1'
  for(const region of [0,1,2]){
    const a={channel,region,type:'repair',x:region===1?1162:652,y:317}
    assert.ok(atCrossing(a,region,false))
    assert.ok(!atCrossing(a,region,true))
    const b={...a,type:'scout',x:1162}
    assert.ok(atCrossing(b,region,true))
    for(const patch of [{type:'repair'},{region:(region+1)%3},{channel:'x'},{x:686},{y:NaN},{y:355}])
      assert.ok(!atCrossing({...b,...patch},region,true))
    assert.ok(!atCrossing(b,region,false))
  }
})
test('only the current renderer can request a view and practice starts with no paid routes',()=>{
  let listener,paid=false,active=true
  const visits=[],target={postMessage(){},focus(){}}
  const win={location:{origin:'https://game.example'},addEventListener(_,fn){listener=fn},removeEventListener(){listener=null}}
  const gate=connectTrail({win,frame:()=>({contentWindow:target}),region:()=>0,active:()=>active,fixed:()=>paid,interact:t=>visits.push(t)})
  const emit=(type,x=1162,source=target,origin='null')=>listener({source,origin,data:{channel:'bs:crossing:1',region:0,x,y:317,type}})
  emit('scout');emit('init');emit('repair',652,{});emit('repair',652,target,'https://other.example')
  emit('scout');gate.walk();gate.sync()
  assert.deepEqual(visits,[])
  emit('repair',652);paid=true;gate.sync();emit('repair',652);active=false;emit('scout')
  active=true;emit('scout')
  assert.deepEqual(visits,['repair','scout'])
  gate.destroy();assert.equal(listener,null)
  const one=practiceRoutes()
  one.record(0,one.cost())
  assert.equal(one.paid(0),100);assert.equal(one.paid(1),0);assert.equal(practiceRoutes().paid(0),0)
})
test('show ready only when an active, unreserved slot and an eligible visitor coincide',()=>{
  const camp={repaired:true,slots:5,visit:{stage:0},eligible:1,mask:8,chance:2000n,pause:false,until:300}
  assert.equal(trailNotice({...camp,repaired:false,region:1},4,300n),'Find the skiff')
  assert.equal(trailNotice({...camp,repaired:false,region:2},4,300n),'Repair the bridge')
  assert.equal(trailNotice(camp,4,300n),'Scout ready')
  assert.equal(trailNotice(camp,5,300n),'Follow trail')
  assert.equal(trailNotice(camp,4,299n),'Follow trail')
  for(const delta of [{eligible:0},{mask:0},{pause:true},{chance:0n},{slots:3}])
    assert.equal(trailNotice({...camp,...delta},4,300n),'Follow trail')
  const hint=visit=>trailNotice({...camp,visit},4,300n)
  assert.equal(hint({stage:1}),'Scouting…')
  assert.equal(hint({stage:2,deadline:301}),'Visitor waiting')
  assert.equal(hint({stage:2,deadline:300}),'Visit ended')
  assert.equal(hint({stage:3,cached:true}),'Reveal result')
  assert.equal(hint({stage:4}),'Claim pet')
})
test('the prompt only navigates on explicit input, with no automatic trigger on refresh',t=>{
  const old=globalThis.document
  globalThis.document={createElement:()=>({style:{},setAttribute(){},append(){}})}
  t.after(()=>{globalThis.document=old})
  let node,visits=0
  const badge=trailBadge({append:n=>{node=n}},()=>visits++)
  badge.set('Scout ready','Firefly Forest')
  badge.set('Scout ready','Firefly Forest')
  assert.equal(visits,0)
  node.onclick()
  assert.equal(visits,1)
  badge.set('')
  node.onclick()
  assert.equal(visits,1)
})
