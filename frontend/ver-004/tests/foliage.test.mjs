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
      for(let i=1;i<160*82;i++){
        const [r,g,b]=at(next,i%160,Math.floor(i/160))
        assert.ok(r>215&&r>g+18&&b>140&&b>g)
      }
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
test('cherry and gold replace the full leaf range while snow leaves dark summer greens intact',()=>{
  for(const rgb of [[13,39,60],[24,83,58],[69,141,75],[218,211,70]]){
    const tile=s=>recolor(board(32,32,rgb),'tree',s)
    const [r,g,b]=at(tile(0),4,2)
    assert.ok(r>g&&b>g)
    const [red,green,blue]=at(tile(2),4,2)
    assert.ok(red>green&&red>blue)
    if(rgb[1]<100)assert.deepEqual(at(tile(3),4,2),[...rgb,255])
    for(const s of [0,1,2,3])assert.deepEqual(at(tile(s),4,26),[...rgb,255])
  }
})
test('seasonal groves have stable neighbours and respect original ground cover',()=>{
  const sites=[
    ['plaza',1071,576,[[51,58],[24,329],[860,356]],[[42,365],[294,64],[656,122],[155,114],[222,92],[247,108],[507,136],[295,511],[705,215]]],
    ['atlas',1536,1024,[[231,326],[282,726],[638,780],[697,903],[1026,622]],[[317,833],[138,824],[376,844],[459,779],[844,153],[584,525],[686,487],[858,543],[1153,683],[1345,441],[1416,400],[1200,776]]],
    ['farm0',768,512,[[72,40],[525,440]],[[26,192],[381,58],[119,367],[594,394],[699,478],[119,130]]],
    ['ranch0',768,512,[[37,303],[697,32]],[[282,57],[276,145],[590,391],[647,479]]],
    ['hall0',768,512,[[66,35]],[[130,64],[222,27],[238,55]]],
    ['tree0',768,512,[[36,9]],[[96,95],[170,43],[55,67]]]
  ]
  const rgb=[68,164,70]
  for(const [kind,w,h,trees,stable] of sites)for(const s of [0,2,3]){
    const a=recolor(board(w,h,rgb),kind,s)
    for(const [x,y] of trees)assert.notDeepEqual(at(a,x,y),[...rgb,255],kind+' tree '+x+','+y)
    for(const [x,y] of stable)assert.deepEqual(at(a,x,y),[...rgb,255],kind+' original '+x+','+y)
  }
})
test('evergreens, berries, shrubs, coasts and highlands bypass canvas creation entirely',()=>{
  const a=board(96,64,[40,148,72]),original=a.data.slice()
  const {foliage}=makeFoliage()
  for(const kind of ['shrub','bush','berry','farm1','farm2','ranch1','ranch2','evergreen']){
    for(const season of [0,1,2,3]){
      assert.equal(foliage(a,kind,season),a)
      assert.deepEqual(recolor(a,kind,season).data,original)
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
  for(const line of ["BS.foliage(s.customBG??art.bg,'farm'+r,BS.season(),BS.hasFacade?-1:id)","bg:leaves,weather","BS.foliage(s.customBG??art.ranch,'ranch'+r,BS.season())","season:()=>live.season??1"])assert.ok(code.includes(line))
})

test('native estate trees separate wood, leaves and scenery at the three exposed silhouettes',()=>{
  const {splitTrees,assemble,crown}=makeFoliage()
  const art=board(1536,1024,[59,151,77])
  const wood=[99,728]
  const i=4*(wood[1]*1536+wood[0])
  art.data.set([84,51,54,255],i)
  const original=art.data.slice()
  const grove=splitTrees(art,'farm0')
  const expected=[[180,627],[199,659],[474,903],[957,913],[1189,873]]
  const keep=[[104,701],[114,707],[240,716],[301,926],[515,962],[410,860]]
  const west=grove.trees.find(tree=>tree.id==='farm-west')
  const j=4*((wood[1]-west.y-west.dy)*west.width+wood[0]-west.x-west.dx)
  assert.equal(west.wood[j+3],255)
  assert.equal(grove.base[i+3],0)
  for(const season of [0,2,3,1]){
    const leaves=crown(west,season)
    assert.equal(leaves[j+3],0)
    assemble(art,grove,season)
    assert.deepEqual(at(art,...wood),[84,51,54,255])
    for(const p of keep)assert.deepEqual(at(art,...p),[59,151,77,255])
    if(season===1)assert.deepEqual(art.data,original)
    else for(const p of expected)assert.notDeepEqual(at(art,...p),[59,151,77,255])
  }
  // The pen post occludes the western tree only in the ranch.
  const pen=splitTrees(art,'ranch0')
  assemble(art,pen,0)
  for(const p of [[180,627],[199,659],[37,721],[151,639],[144,581]])assert.deepEqual(at(art,...p),[59,151,77,255])
})

test('isolating the cart-side tree never takes pixels from its neighbour below',()=>{
  const {splitTrees,assemble}=makeFoliage()
  const art=board(1536,1024,[42,132,67])
  for(const kind of ['farm0','cabin0','hall0','tree0','ranch0']){
    const grove=splitTrees(art,kind)
    const tree=grove.trees.find(t=>t.id.endsWith('-west'))
    const isolated={width:art.width,height:art.height,data:new Uint8ClampedArray(art.data.length)}
    assemble(isolated,{trees:[tree],base:isolated.data},0)
    assert.notEqual(at(isolated,65,622)[3],0)
    assert.equal(at(isolated,48,825)[3],0)
    assert.equal(grove.base[(825*1536+48)*4+3],0)
    const copy={...art,data:art.data.slice()}
    assemble(copy,grove,1)
    assert.deepEqual(copy.data,art.data)
  }
})
