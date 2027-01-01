import test from 'node:test'
import assert from 'node:assert/strict'
import {homesteadTile} from './homestead-art.mjs'
import {rand} from './world.mjs'

function swatch(type,seed){
 const cells=Array(512),pen={
  fillRect(x,y,w,h){
   assert.ok([x,y,w,h].every(Number.isInteger))
   for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)if(i>=0&&i<32&&j>=0&&j<16)cells[j*32+i]=this.fillStyle
  }
 }
 assert(homesteadTile(pen,type,i=>rand(i,seed,12)))
 return cells
}
test('native tilled earth uses one opaque ramp, with staggered ridges and repeatable loam clusters',()=>{
 const palettes=new Set(),samples=[]
 for(let seed=0;seed<16;seed++){
  const soil=swatch('c',seed)
  assert.deepEqual(swatch('c',seed),soil)
  for(const c of soil){assert.match(c,/^#[a-f0-9]{6}$/);palettes.add(c)}
  samples.push(soil.join())
 }
 assert.ok(palettes.size>=4&&palettes.size<=7)
 assert.ok(new Set(samples).size>8)
 assert.equal(homesteadTile({},'s'),false)
})
