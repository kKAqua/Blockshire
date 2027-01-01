import test from 'node:test'
import assert from 'node:assert/strict'
import {cells,idx,makeMap,obj,tiles,validate} from './world.mjs'
import {grove,paintTerrain} from './terrain-tools.mjs'

const point=(x,y)=>({x,y})
const scene=(n=12)=>makeMap('test','地形',n)
const cell=(map,x,y)=>map.tiles[idx(map,x,y)]

test('a fast brush drag paints both endpoints and all intermediate cells, counting only changes',()=>{
  const m=scene()
  const stroke={from:point(1,5),to:point(10,5),shape:'brush',tile:'p',size:3}
  assert.deepEqual(paintTerrain(m,stroke),{changed:36,skipped:0})
  for(let x=0;x<12;x++)for(let y=0;y<12;y++)
    assert.equal(cell(m,x,y),y>=4&&y<=6?'p':'g')
  assert.deepEqual(paintTerrain(m,stroke),{changed:0,skipped:0})
  assert.deepEqual(paintTerrain(m,{from:point(0,0),size:5,tile:'a'}),{changed:9,skipped:0})
  assert.equal(m.tiles.length,144)
})

test('lines in either direction produce the same terrain and clip at the edge',()=>{
  for(const [x,y] of [[10,2],[3,10],[9,9],[0,11],[5,5]]){
    const a=scene(),b=scene(),from=point(5,5),to=point(x,y)
    const count=Math.max(Math.abs(x-5),Math.abs(y-5))+1
    assert.equal(paintTerrain(a,{from,to,shape:'line',tile:'s'}).changed,count)
    paintTerrain(b,{from:to,to:from,shape:'line',tile:'s'})
    assert.deepEqual(a.tiles,b.tiles)
    assert.equal(cell(a,5,5),'s')
    assert.equal(cell(a,x,y),'s')
  }
  const m=scene()
  assert.deepEqual(paintTerrain(m,{from:point(-1000000,4),to:point(1000000,4),shape:'line',tile:'b'}),{changed:12,skipped:0})
  assert.equal(m.tiles.length,144)
  for(let x=0;x<12;x++)assert.equal(cell(m,x,4),'b')
})

test('rectangle includes reversed corners without extending the bounds for brush width',()=>{
  const m=scene()
  assert.deepEqual(paintTerrain(m,{from:point(3,5),to:point(-2,1),tile:'f',shape:'rect',size:5}),{changed:20,skipped:0})
  for(let y=0;y<12;y++)for(let x=0;x<12;x++)
    assert.equal(cell(m,x,y),x<4&&y>=1&&y<=5?'f':'g')
})

test('fill traverses only four-connected matching terrain and never wraps around a row edge',()=>{
  const m=scene()
  for(const [x,y] of [[0,1],[0,2],[1,2],[2,3],[11,0]])tiles(m,x,y,'s')
  const fill={from:point(0,1),to:point(2,3),tile:'r',shape:'fill',size:5}
  assert.deepEqual(paintTerrain(m,fill),{changed:3,skipped:0})
  assert.deepEqual(paintTerrain(m,fill),{changed:0,skipped:0})
  assert.equal(cell(m,1,2),'r')
  assert.equal(cell(m,2,3),'s')
  assert.equal(cell(m,11,0),'s')
  assert.equal(cell(m,1,1),'g')
  assert.deepEqual(paintTerrain(scene(64),{from:point(63,63),shape:'fill',tile:'s'}),{changed:4096,skipped:0})
})

test('water and chasms protect the whole rotated footprint, soft decorations and spawn',()=>{
  for(const tile of ['w','v']){
    const m=scene()
    m.objs.push(obj('hero',1,1),obj('inn',3,3,1,0,2),obj('grass',9,9,0,0,3),obj('flowers',9,9,0,0,4))
    const before=structuredClone(m.objs)
    assert.deepEqual(paintTerrain(m,{from:point(0,0),shape:'fill',tile}),{changed:122,skipped:22})
    assert.equal(cell(m,1,1),'g')
    assert.equal(cell(m,9,9),'g')
    assert.equal(cell(m,7,6),tile)
    for(let y=3;y<8;y++)for(let x=3;x<7;x++)assert.equal(cell(m,x,y),'g')
    validate({format:'blockshire.world.005',maps:[m],start:m.id},true)
    assert.deepEqual(paintTerrain(m,{from:point(1,1),tile:'m'}),{changed:1,skipped:0})
    assert.deepEqual(m.objs,before)
  }
})

test('overlapping brush stamps skip the same protected cell only once',()=>{
  const m=scene()
  m.objs.push(obj('hero',5,5))
  assert.deepEqual(paintTerrain(m,{from:point(4,5),to:point(6,5),tile:'w',size:3}),{changed:14,skipped:1})
})

test('malformed or off-map commands never write a tile',()=>{
  const m=scene(),before=m.tiles.slice()
  for(const input of [{tile:'xyz'},{tile:'__proto__'},{size:2},{shape:'stripes'},{from:point(NaN,2)},
    {from:point(.5,2)},{to:point(Infinity,1)},{from:point(-1,1),shape:'fill'},{from:point(12,2)}]){
    assert.deepEqual(paintTerrain(m,{from:point(1,2),tile:'p',...input}),{changed:0,skipped:0})
    assert.deepEqual(m.tiles,before)
  }
})

test('a grove stroke protects the spawn ring, rotated footprints, soft objects and non-grass terrain',()=>{
  const m=scene(24)
  m.objs.push(obj('hero',3,5),{...obj('cottage',7,3,1,0,10),locked:true},obj('flowers',12,4,0,0,16))
  for(const [x,tile] of [[14,'s'],[15,'p'],[16,'b'],[17,'a'],[18,'w']])tiles(m,x,5,tile)
  for(let x=19;x<24;x++)for(let y=4;y<=5;y++)tiles(m,x,y,'m')
  const seed={...obj('pine',1,1,2,1),name:'雾松',form:2,tint:'#425d68',locked:true,target:'@plaza',panel:'bag',text:'入口'}
  const before=structuredClone(m),brush=grove(m,seed)
  brush.paint(point(-8,5),point(32,5))
  brush.paint(point(23,5),point(0,5))
  const added=m.objs.slice(before.objs.length)
  assert.equal(brush.finish(),added.length)
  assert(added.some(o=>o.x<7)&&added.some(o=>o.x>=19),'the stroke should plant on grass and moss')
  assert.deepEqual(m.tiles,before.tiles)
  assert.deepEqual(m.objs.slice(0,before.objs.length),before.objs)
  const used=new Set(before.objs.flatMap(o=>cells(o).map(([x,y])=>idx(m,x,y))))
  for(const tree of added){
    assert.equal(tree.kind,'pine')
    assert.equal(tree.form,2)
    assert.equal(tree.tint,seed.tint)
    assert.equal(tree.name,seed.name)
    assert(!tree.locked&&!tree.text&&!tree.target&&!tree.panel)
    for(const [x,y] of cells(tree)){
      assert(Math.max(Math.abs(3-x),Math.abs(5-y))>1)
      assert(['g','m'].includes(cell(m,x,y)))
      assert(!used.has(idx(m,x,y)))
      used.add(idx(m,x,y))
    }
  }
  validate({format:'blockshire.world.005',maps:[m],start:m.id},true)
})

test('the whole grove stroke rolls back if it cuts off a sign, dialogue or practice panel',()=>{
  for(const interaction of [{target:'@plaza'},{text:'问路'},{panel:'tasks'}]){
    const m=scene()
    m.tiles.fill('w')
    for(let x=0;x<m.n;x++)for(const y of [5,6])tiles(m,x,y,'g')
    m.objs.push(obj('hero',1,5),{...obj('sign',10,5,0,0,2),...interaction})
    const before=structuredClone(m),brush=grove(m,obj('oak',0,0))
    brush.paint(point(4,6),point(9,6))
    assert(m.objs.length>before.objs.length+1)
    assert.equal(brush.finish(),-1)
    assert.deepEqual(m,before)
  }
})
