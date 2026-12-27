import assert from 'node:assert/strict'
import test from 'node:test'
import {funded} from './helpers/equipped.mjs'
import {act,advance} from '../game/practice.mjs'
import {practiceFarms} from '../game/practice-farms.mjs'

test('Editor rain follows climate across farm serials, designs and inactive farms',()=>{
  const s=funded()
  const farms=practiceFarms(s,{query:new URLSearchParams('farms=0,0,1,2,9'),
    bridge:{read:()=>({limit:5,perType:2,types:[{id:9,name:'New Plains',region:0}]})}})
  act(s,'claim')
  act(s,'plant')
  act(s,'unlockPen')
  advance(s,100)
  const field=s.plots[0],pen=s.pens[0]
  farms.select(1)
  act(s,'marketRain')
  assert.equal(s.rain,false)
  assert.equal(field.lastWater,s.tick)
  assert.equal(pen.level,pen.capacity)
  for(const id of [0,2**32,9]){
    farms.select(id)
    assert.equal(s.rain,true)
  }
  act(s,'rain')
  assert.equal(s.marketRain,false)
  assert.equal(s.lands.get(0).rain,false)
  farms.select(2)
  act(s,'rain')
  assert.equal(s.marketRain,false)
  assert.equal(s.lands.get(1).rain,false)
})
