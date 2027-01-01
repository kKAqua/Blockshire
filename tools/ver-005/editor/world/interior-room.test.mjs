import test from 'node:test'
import assert from 'node:assert/strict'
import {scenes} from '../scenes.mjs'
import {interiorMaps,snapFurnishing,interiorShell} from './interiors.mjs'
import {interiorModels,interiorTerrain,layeredPair} from './interior-models.mjs'
import {validate,makeMap,obj,hero,spot,reach,nearby} from './world.mjs'
const rooms=interiorMaps()
const project={format:'blockshire.world.005',start:'market',maps:[...rooms,...['market','farm-0-0','farm-0-1','farm-0-2'].map(id=>{
  const map=makeMap(id,id,16)
  map.objs.push(obj('hero',2,2))
  return map
})]}
test('shops and residences are editable floor plans with reachable doors',()=>{
  const roomIds=Array.from(scenes.keys()).filter(id=>/^(?:fishery|tavern|tailor|furnisher|forge|room)-/.test(id))
  assert.deepEqual(rooms.map(m=>m.id).sort(),roomIds.sort())
  assert.equal(rooms.length,19)
  assert.doesNotThrow(()=>validate(project,true))
  assert.equal(new Set(rooms.map(m=>JSON.stringify(m.objs.map(({kind,x,y})=>[kind,x,y])))).size,19)
  for(const m of rooms){
    assert.equal(m.title,scenes.get(m.id).label)
    assert.ok(m.tiles.some(k=>Object.hasOwn(interiorTerrain,k)))
    assert.ok(m.objs.filter(o=>o.kind.startsWith('ft')).length>=8,m.title)
    assert.ok(m.objs.some(o=>o.target))
    const reachability=reach(m,hero(m))
    for(const o of m.objs){
      assert.equal(o.locked,false)
      assert.ok(spot(m,o),m.id+' '+o.name)
      if(o.target||o.panel||o.text)assert.ok(nearby(m,reachability,o))
    }
  }
})
test('the same 64 furniture footprints are used by the four-way furnishing editor',async()=>{
  const {FURNITURE}=await import('../../../../frontend/ver-005/game/furniture.mjs')
  for(const {id,span,deep} of FURNITURE.slice(0,64)){
    const item=interiorModels['ft'+id]
    assert.equal(item.w,span)
    assert.equal(item.d,deep)
  }
})
test('a rug, table, place setting and wall trim have distinct collision layers',()=>{
  const rug=obj('ft10',0,0),desk=obj('ft51',0,0),candle={...obj('ft54',0,0),h:26}
  assert.ok(layeredPair(rug,desk)&&layeredPair(desk,rug))
  assert.ok(layeredPair(desk,candle)&&layeredPair(candle,desk))
  assert.equal(layeredPair(desk,{...candle,h:0}),false)
  assert.equal(layeredPair(desk,desk),false)
  assert.equal(layeredPair(rug,{...rug,solid:true}),false)
})
test('tabletop sockets respect both rotations and return a carried candle to ground',async()=>{
  const {project,unproject}=await import('./renderer.mjs')
  const m=makeMap('loft','阁楼',20)
  const desk=obj('ft51',8,8)
  m.objs.push(desk)
  for(let r=0;r<4;r++)for(let turn=0;turn<4;turn++){
   desk.r=turn
   const candle=obj('ft54',1,1,0,0,2)
   const [dx,dy]=unproject(0,-26,r),gx=9.5+dx,gy=9.5+dy
   snapFurnishing(m,candle,desk,{gx,gy,x:Math.floor(gx),y:Math.floor(gy)},project,r,1.5)
   assert.deepEqual([candle.x,candle.y,candle.h],[9,9,26])
   assert.equal(spot(m,candle),true)
   snapFurnishing(m,candle,null,{x:1,y:2},project,r,1.5)
   assert.deepEqual([candle.x,candle.y,candle.h],[1,2,0])
  }
})
test('empty room shells keep dimensions, floor, light, walls and one unlinked doorway',()=>{
  for(const n of [16,24,32,40,48,64]){
    const map=interiorShell('room','工作室',n,'L')
    assert.equal(map.n,n)
    assert.equal(map.tiles.filter(t=>t==='L').length,(n-4)**2)
    assert.equal(map.objs.filter(o=>o.kind==='roomDoor').length,1)
    assert.ok(map.objs.some(o=>o.kind==='fanlight'))
    assert.ok(map.objs.every(o=>!o.target&&!o.locked))
    validate({format:'blockshire.world.005',start:'room',maps:[map]},true)
  }
})

test('room structures stay on the native lattice and full-size doors clear the 40px foot anchor',()=>{
 for(const kind of ['wainscot','beamPost','fanlight','hearthFire','roomSteps','roomDoor','barOak','ironBlock','tailorForm','fishIce']){
  const spec=interiorModels[kind]
  for(const v of [0,1,2]){
   const parts=[]
   spec.make((...args)=>parts.push(args),v,19)
   for(const [x,y,z,w,d,h,c] of parts){
    assert.ok([x,y,z,w,d,h].every(Number.isInteger),kind)
    assert.ok(x>=0&&y>=0&&z>=0&&w>0&&d>0&&h>0&&x+w<=spec.w*16&&y+d<=spec.d*16,kind+' '+[x,y,z,w,d,h])
    assert.match(c,/^#[0-9a-f]{6}$/i)
    if(kind==='roomDoor'&&x<25&&x+w>7)assert.ok(z>=46||z+h<=6,'door headroom')
   }
  }
 }
})
test('the carpet hem follows exposed sides and never divides neighbouring rug tiles',async()=>{
 const {runnerEdges}=await import('./interior-art.mjs')
 const first=runnerEdges('N',['J','N','N','O'])
 assert.deepEqual(first,[true,false,false,true])
 assert.deepEqual(runnerEdges('O',['O','O','O','O']),[false,false,false,false])
 assert.deepEqual(runnerEdges('J',['K','M','O','O']),[false,false,false,false])
})
