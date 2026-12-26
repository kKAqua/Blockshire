import test from 'node:test'
import assert from 'node:assert/strict'
import {makeFoliage,recolor} from '../game/world/foliage.mjs'
import {readFileSync} from 'node:fs'

function board(width,height,rgb){
  const data=new Uint8ClampedArray(width*height*4)
  for(let i=0;i<width*height;i++)data.set([...rgb,255],i*4)
  return {width,height,data}
}
function at({data,width},x,y){
  const i=4*(x+width*y)
  return Array.from(data.slice(i,i+4))
}
test('deciduous trees keep their original silhouette and show pink, gold or cool snow over green',()=>{
  for(const season of [0,2,3]){
    const art=board(160,160,[22,101,89])
    for(let y=0;y<82;y++)for(let x=0;x<160;x++)art.data.set([88,183,74,153],(160*y+x)*4)
    art.data.set([111,62,50,255],128*160*4)
    art.data.set([0,0,0,0],0)
    const next=recolor(art,'tree',season)
    assert.deepEqual(at(next,0,0),[0,0,0,0])
    assert.deepEqual(at(next,0,128),[111,62,50,255])
    const [r,g,b,alpha]=at(next,83,45)
    assert.equal(alpha,153)
    if(season===0){
      const canopy=Array.from({length:160*16},(_,i)=>at(next,i%160,Math.floor(i/160)*10))
      assert.ok(canopy.some(([r,g,b])=>r>215&&r>g+18&&b>140))
      assert.ok(canopy.some(([r,g,b])=>g>r&&g>b))
    }
    if(season===2)assert.ok(r>230&&g>150&&b<170)
    if(season===3){
      assert.ok(r>200&&g>220&&b>230)
      const [u,v,z]=at(next,40,150)
      assert.ok(v>u&&v>z&&v<140)
    }
  }
})
test('foliage does not paint similarly colored meadows, water or snow',()=>{
  for(const kind of ['farm0','farm1','farm2','ranch0','ranch1','ranch2','plaza']){
    for(const rgb of [[22,109,89],[36,147,195],[229,243,255]]){
      const art=board(384,256,rgb)
      const next=recolor(art,kind,3)
      assert.deepEqual(at(next,176,128),[...rgb,255])
      if(rgb[2]>160)assert.deepEqual(at(next,25,8),[...rgb,255])
    }
  }
})
test('only changing season repaints, summer reuses the exact original and CORS failures fall back once',t=>{
  const old=globalThis.document
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old})
  let reads=0,tainted=false
  const source={width:12,height:12}
  const ctx={drawImage:img=>assert.equal(img,source),getImageData:()=>{
    reads++
    if(tainted)throw Object.assign(Error(),{name:'SecurityError'})
    return board(12,12,[9,147,65])
  },putImageData:()=>{}}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const {foliage}=makeFoliage()
  for(const season of [1,4,undefined,'0'])assert.equal(foliage(source,'tree',season),source)
  assert.equal(reads,0)
  const spring=foliage(source,'tree',0)
  for(let n=0;n<120;n++)assert.equal(foliage(source,'tree',0),spring)
  assert.equal(reads,1)
  assert.notEqual(foliage(source,'tree',3),spring)
  assert.equal(foliage(source,'tree',1),source)
  assert.equal(reads,2)
  tainted=true
  for(const season of [0,0,2,3])assert.equal(foliage(source,'tree',season),source)
  assert.equal(reads,3)
})
test('the packaged player uses the seasonal artwork for the ground, wind and ranch',()=>{
  const code=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
  for(const line of ["BS.foliage(s.customBG??art.bg,'farm'+r,BS.season())","bg:leaves,weather","BS.foliage(s.customBG??art.ranch,'ranch'+r,BS.season())","season:()=>live.season??1"])assert.ok(code.includes(line))
})
