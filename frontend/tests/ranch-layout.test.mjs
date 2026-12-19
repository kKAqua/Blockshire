import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {startFor,routePlanner,walkable,dist,entrances,furniture,fields} from '../web/src/estate/geometry.mjs'
import {backGate,ranches,onTrail,gateHit,atRanchExit,pickRanch,ranchWalkable,ranchFrame} from '../web/src/estate/ranch.mjs'

test('the riverside gateway stays clear of every farm interaction and return point',()=>{
  for(let region=0;region<3;region++)for(let house=0;house<3;house++){
    const state={region,house},path=backGate(state)
    const free=walkable(state)
    assert.deepEqual(routePlanner(state)(startFor(house),path.at).at(-1),path.at)
    assert.ok(free(path.landing.x,path.landing.y)&&!gateHit(state,path.landing))
    assert.ok(gateHit(state,path.at)&&onTrail(state,path.at))
    assert.ok(!onTrail({...state,indoor:true},path.at))
    for(const p of [...fields,...entrances(state).map(h=>h.at),...furniture(region,house).map(([,x,y])=>({x,y}))]){
      assert.ok(!gateHit(state,p))
    }
  }
})
test('climate art, livestock and destinations match the three farm IDs',async()=>{
  const animals=new Set()
  for(const [region,spec] of ranches.entries()){
    const data=await readFile(new URL('../web/art/estate/'+spec.file,import.meta.url))
    assert.equal(data.toString('ascii',8,16),'WEBPVP8L')
    assert.equal(1+(data.readUInt32LE(21)&16383),1536)
    assert.equal(1+(data.readUInt32LE(21)>>>14&16383),1024)
    assert.equal(spec.pens.length,3)
    const s={region,ranch:true}
    assert.equal(pickRanch(s,spec.exit.at),spec.exit)
    for(const p of spec.pens){
      animals.add(p.species)
      for(const [x,y] of [p.center,p.gate])assert.equal(pickRanch(s,{x,y}),p)
    }
  }
  assert.equal(animals.size,9)
})
test('a visitor can walk between every gate and the south path without crossing rails',()=>{
  for(const [region,r] of ranches.entries()){
    const s={region,ranch:true},free=ranchWalkable(region),nav=routePlanner(s,free)
    const points=[r.start,...r.pens.map(p=>p.at),r.exit.at]
    for(const p of r.pens)assert.ok(!free(...p.center))
    for(const p of points){
      assert.ok(free(p.x,p.y))
      assert.equal(atRanchExit(s,p),p===r.exit.at)
      for(const q of points){
        if(q===p)continue
        const route=nav(p,q)
        assert.deepEqual(route.at(-1),q)
        let a=p
        for(const b of route){
          const n=Math.ceil(dist(a,b)*4)
          for(let k=0;k<n;k++)assert.ok(free(a.x+(b.x-a.x)*k/n,a.y+(b.y-a.y)*k/n))
          a=b
        }
      }
    }
  }
})
test('ranch framing fits players on phone, tablet and desktop, including the far end of the path',()=>{
  for(const r of ranches)for(const actor of [r.start,...r.pens.map(p=>p.at),r.exit.at]){
    for(const ratio of [.42,.75,1,1.6,16/9,21/9,3.5]){
      const frame=ranchFrame({actor,zoom:1},ratio,null,0)
      assert.ok(frame.x>=0&&frame.y>=0&&frame.x+frame.w<=768&&frame.y+frame.h<=512)
      assert.ok(actor.x>frame.x+15&&actor.x<frame.x+frame.w-15&&actor.y>=frame.y+40&&actor.y<=frame.y+frame.h)
    }
  }
})
