import test from 'node:test'
import assert from 'node:assert/strict'
import {trailNotice,trailBadge,withTrails,trailLink,realms} from '../game/scout.mjs'

test('a trail is an overlay on the equipped farm only and cannot change saved layouts',()=>{
  const project={scenes:[{kind:'market'},...[0,1,2].map(region=>({kind:'farm',region,layers:[],links:[]}))]}
  const copy=withTrails(project)
  assert.equal(copy.scenes[0],project.scenes[0])
  for(let i=0;i<3;i++){
    const farm=copy.scenes[i+1]
    assert.deepEqual(farm.links.map(l=>l.trigger),['enter','interact','click'])
    for(const link of farm.links){
      assert.equal(link.label,realms[i])
      assert.equal(link.to,'$stay')
      assert.equal(trailLink(link.id,i),true)
      assert.equal(trailLink(link.id,(i+1)%3),false)
    }
    assert.equal(project.scenes[i+1].links.length,0)
    assert.equal(project.scenes[i+1].layers.length,0)
  }
  assert.equal(trailLink('bs-trail-0-scout',0),false)
})
test('show ready only when an active, unreserved slot and an eligible visitor coincide',()=>{
  const camp={slots:5,visit:{stage:0},eligible:1,mask:8,chance:2000n,pause:false,until:300}
  assert.equal(trailNotice(camp,4,300n),'Scout ready')
  assert.equal(trailNotice(camp,5,300n),'')
  assert.equal(trailNotice(camp,4,299n),'')
  for(const delta of [{eligible:0},{mask:0},{pause:true},{chance:0n},{slots:3}])
    assert.equal(trailNotice({...camp,...delta},4,300n),'')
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
