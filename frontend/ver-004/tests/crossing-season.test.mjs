import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const script=readFileSync(new URL('../game/crossing.js',import.meta.url),'utf8')
test('only plains forest uses the seasonal atlas, on both depth passes',()=>{
  const terrain={},boards=[{},terrain,{},{}],calls=[]
  const paint=layer=>(ctx,img)=>calls.push([layer,boards.indexOf(img)])
  const window={forestTrail:{front:paint('leaves'),back:paint('forest')},
    coastTrail:{front:paint('deck'),back:paint('island')},stoneBridge:paint('bridge')}
  const vm={window,performance,location:{origin:'https://game.example'},addEventListener(){},parent:{postMessage(){}}}
  runInNewContext(script,vm)
  const state={art:{terrain,bg:{}},region:0,reduced:true}
  const draw=()=>{for(const front of [false,true])
    window.Crossing.paint({save(){},restore(){}},state,{x:700,w:700},0,front)}
  draw()
  assert.ok(calls.every(([,key])=>key===1),'the standalone editor still uses its original terrain')
  for(const region of [0,1,2]){
    state.region=region
    const pass=region===1?['island','deck']:['forest','bridge','bridge','leaves']
    for(const season of [0,1,2,3,1]){
      calls.length=0
      vm.BS={season:()=>season,foliage(source,kind,index){
        assert.equal(source,terrain)
        assert.equal(region,0)
        assert.equal(kind,'farm0')
        return boards[index]
      }}
      draw()
      assert.deepEqual(calls,pass.map(layer=>[layer,region===0&&layer!=='bridge'?season:1]))
    }
    assert.equal(window.Crossing.free(701,317,region),region===1)
    assert.equal(window.Crossing.fixed,false)
  }
})

test('only the outer trees of Firefly Forest get the arriving season',()=>{
  const file=readFileSync(new URL('../game/expedition/forest.mjs',import.meta.url),'utf8')
  const source={naturalWidth:1536,naturalHeight:1024},changes=[]
  const paths=[]
  const map={getContext:()=>({
    drawImage:image=>changes.push(image),
    scale:(x,y)=>changes.push([x,y]),
    beginPath(){paths.length=0},moveTo:(x,y)=>paths.push([[x,y]]),
    lineTo:(x,y)=>paths.at(-1).push([x,y]),closePath(){},
    clip:()=>changes.push('clip')
  })}
  const frame={document:{createElement:()=>map},
    foliage(image,kind,season){
      assert.equal(image,source)
      assert.equal(kind,'firefly')
      return season
    }}
  runInNewContext(file.replace(/^import .*\n/,'').replace('export function','function'),frame)
  for(const season of [0,1,2,3]){
    for(const region of [1,2])assert.equal(frame.encounterMap(source,region,season),source)
  }
  for(const season of [1,4,-1,undefined,'0'])assert.equal(frame.encounterMap(source,0,season),source)
  assert.deepEqual(changes,[])
  for(const season of [0,2,3]){
    assert.equal(frame.encounterMap(source,0,season),map)
    assert.deepEqual([map.width,map.height],[1536,1024])
    assert.deepEqual(changes.splice(0),[source,[1,1],'clip',season])
  }
  const covered=(x,y)=>paths.some(path=>{
    let inside=false
    for(let k=0;k<path.length;k++){
      const [a,b]=path[k],[c,d]=path.at(k-1)
      if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))inside=!inside
    }
    return inside
  })
  // Sample tree crowns, then the berry bushes, undergrowth, lamp and river.
  for(const p of [[125,47],[777,82],[1344,66],[82,483],[99,745],[382,933],[1194,895]])
    assert.ok(covered(...p),String(p))
  for(const p of [[893,209],[233,845],[1055,864],[74,344],[646,195],[108,599],
    [947,918],[221,944],[385,95],[595,132],[1419,397],[779,599]])
    assert.ok(!covered(...p),String(p))
})
