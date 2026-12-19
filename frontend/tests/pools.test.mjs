import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../web/src/pack/catalog.mjs'
import {pools, drawExamples} from '../web/src/pack/pools.mjs'

test('three pools cover the original NFT catalog exactly once', () => {
  assert.deepEqual(pools.map(p => [p.kind, p.name, p.ids.length]), [
    [0, 'Characters', 13], [1, 'Cottages', 3], [2, 'Farms', 3]
  ])
  assert.deepEqual(pools.flatMap(p => p.ids).sort((a,b) => a-b), [...catalog.keys()].sort((a,b) => a-b))
  for (const {kind, ids} of pools) {
    for (const id of ids) assert.equal(catalog.get(id).kind, kind)
  }
})

test('each preview pack makes exactly one random draw from the chosen pool', () => {
  for (const {kind, ids} of pools) {
    const samples = [
      [0, ids[0]],
      [0.5, ids[Math.floor(ids.length/2)]],
      [1-Number.EPSILON, ids.at(-1)],
      [0, ids[0]] // The same card can be drawn again.
    ]
    for (const [sample,expected] of samples) {
      let calls = 0
      const pack = drawExamples(kind, () => { calls++; return sample })
      assert.equal(calls, 1)
      assert.deepEqual(pack, [expected])
    }
  }
})

test('invalid pools never silently fall back to a different collection', () => {
  for (const kind of [undefined, null, -1, 3, 0.5, '0', NaN]) {
    assert.throws(() => drawExamples(kind), RangeError)
  }
})

import {lobby, booster, sleeve, shell, back} from '../web/src/pack/markup.mjs'
import {wheelMarkup,packPose} from '../web/src/pack/wheel.mjs'
import {previewTraits} from '../web/src/pack/preview.mjs'

test('all 16 carousel packs and both sides of the seam reuse the selected cover',()=>{
  const home=lobby()
  const keys=html=>[...html.matchAll(/data-foil="(\d+)"/g)].map(m=>Number(m[1]))
  for(const {kind} of pools){
    assert.ok(home.includes('data-kind="'+kind+'"'))
    assert.ok(home.includes(sleeve(kind)))
    assert.deepEqual(keys(wheelMarkup(kind)),Array(16).fill(kind))
    assert.deepEqual(keys(booster(kind)),[kind,kind])
  }
})

test('each preview has archived Type and Standard plus English demo labels',()=>{
  for(const [id,card] of catalog){
    const tags=previewTraits(id)
    const values=Object.fromEntries(tags)
    assert.equal(values.Type,['character','house','farm'][card.kind])
    assert.equal(values.Standard,card.standard)
    assert.ok(tags.length>=3)
    assert.doesNotMatch(JSON.stringify(tags),/\p{Script=Han}/u)
  }
})

test('spokes share one circular axis, with only the display position pivoting face-on',()=>{
  const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8)
  const radius=-packPose(4).z
  for(let p=0;p<=8;p+=.05){
    const right=packPose(p),left=packPose(-p)
    close(Math.hypot(right.x,right.z+radius),radius)
    close(right.x,-left.x)
    close(right.angle,-left.angle)
    close(right.z,left.z)
    if(p>=.58){
      // The vector across the wrapper must be parallel to the radius.
      const yaw=right.angle*Math.PI/180
      close(Math.cos(yaw)*(right.z+radius)+Math.sin(yaw)*right.x,0)
      close(right.lift,0)
    }
  }
  for(const p of [-32,-16,0,16,32]){
    const centered=packPose(p)
    close(centered.angle,0)
    close(centered.x,0)
    close(centered.z,0)
    close(centered.reveal,1)
  }
  assert.ok(packPose(0).shade<packPose(3).shade)
})

test('the header uses the same sprout as the card back in both modes',()=>{
  const sprout=back(catalog.get(0)).match(/<img src="([^"]+)"/)[1]
  assert.ok(sprout.endsWith('/crops/sprout.png'))
  for(const demo of [true,false]){
    const header=shell(demo).split('</header>')[0]
    assert.ok(header.includes('class="sprout-logo" src="'+sprout+'"'))
  }
})
