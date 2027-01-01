import {interiorModels,interiorTerrain,interiorLights,interiorSoft,layeredPair} from './interior-models.mjs'
import {riverModels,riverParts,riverLights} from './river-models.mjs'
import {homesteadModels,homesteadTerrain,crops,herds,fauna} from './homestead-models.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {buildings} from './models-buildings.mjs'
import {props} from './models-props.mjs'
import {nature} from './models-nature.mjs'
import {model,project,unproject} from './renderer.mjs'
import {
  items,groups,panels,terrain,R,size,cells,idx,inside,land,spot,obj,tiles,hero,
  grid,reach,nearby,validate,makeMap,initial
} from './world.mjs'

function scene(id='start',n=12){
  const m=makeMap(id,id,n)
  m.objs.push(obj('hero',1,1))
  return m
}
function world(...maps){
  return {format:'blockshire.world.005',start:maps[0].id,maps}
}
function add(m,kind,x,y,attributes={}){
  const o={...obj(kind,x,y,0,0,m.objs.length+1),...attributes}
  m.objs.push(o)
  return o
}
function walk(m,start,route){
  const pass=grid(m)
  let p=start
  assert.ok(Array.isArray(route),'expected a route')
  for(const q of route){
    assert.ok(inside(m,q.x,q.y))
    assert.equal(pass[idx(m,q.x,q.y)],true,'route crosses a blocked cell')
    assert.equal(Math.abs(q.x-p.x)+Math.abs(q.y-p.y),1,'expected cardinal steps')
    p=q
  }
  return p
}

test('the sample project survives JSON export, with playable links out and back',()=>{
  const original=initial()
  const copy=JSON.parse(JSON.stringify(original))
  assert.deepEqual(validate(copy,true),original)
  const links=new Map()
  for(const m of copy.maps){
    const p=hero(m),graph=reach(m,p)
    assert.equal(m.objs.filter(o=>o.kind==='hero').length,1)
    const exits=[]
    for(const o of m.objs){
      assert.ok(spot(m,o),m.id+' / '+o.kind)
      if(!o.target&&!o.text&&!o.panel)continue
      const end=walk(m,p,nearby(m,graph,o))
      assert.ok(cells(o).some(([x,y])=>Math.abs(x-end.x)+Math.abs(y-end.y)<=1))
      if(o.target)exits.push(o.target)
    }
    links.set(m.id,exits)
  }
  assert.deepEqual(links.get(original.start).sort(),['hall','mine'])
  for(const start of links.keys()){
    const seen=new Set([start])
    for(const from of seen)for(const to of links.get(from))seen.add(to)
    assert.equal(seen.size,links.size,'unreachable sample scene from '+start)
  }
  copy.maps[0].tiles[0]='v'
  copy.maps[0].objs.length=0
  assert.deepEqual(initial(),original,'editing the loaded copy must not alter the template')
})

test('placement tests the complete rotated footprint and ignores only the moving instance',()=>{
  const m=scene(),inn=add(m,'inn',3,3)
  assert.deepEqual(size(inn),[5,4])
  assert.equal(cells(inn).length,20)
  assert.equal(spot(m,{...inn,x:4}),true)
  assert.equal(spot(m,{...inn,id:99}),false)
  assert.equal(spot(m,obj('chest',7,6,0,0,10)),false)
  assert.equal(spot(m,obj('chest',8,6,0,0,10)),true)
  for(const r of [0,1,2,3]){
    const [w,d]=r%2?[4,5]:[5,4]
    const o={...inn,x:m.n-w,y:m.n-d,r}
    assert.deepEqual(size(o),[w,d])
    assert.ok(spot(m,o))
    assert.equal(spot(m,{...o,x:o.x+1}),false)
    assert.equal(spot(m,{...o,y:o.y+1}),false)
    for(const type of ['w','v']){
      tiles(m,11,11,type)
      assert.equal(spot(m,o),false)
    }
    tiles(m,11,11,'b')
    assert.ok(spot(m,o))
  }
})

test('distinct soft decorations may share a tile, duplicate or solid overlaps cannot publish',()=>{
  for(const [first,second,allowed] of [
    ['grass','flowers',true],['flowers','grass',true],['grass','grass',false],
    ['flowers','log',false],['log','flowers',false],['log','rock',false]
  ]){
    const m=scene()
    add(m,first,3,3)
    const next=obj(second,3,3,0,0,3)
    assert.equal(spot(m,next),allowed)
    m.objs.push(next)
    const data=world(m)
    if(allowed)assert.doesNotThrow(()=>validate(data,true))
    else assert.throws(()=>validate(data,true),first+' + '+second)
  }
})

test('terrain boundaries, water, void, and bridges agree with the routing grid',()=>{
  const m=scene('start',32)
  const untouched=m.tiles.slice()
  for(const [x,y] of [[-1,1],[m.n,0],[0,-1],[0,m.n]]){
    tiles(m,x,y,'w')
    assert.equal(inside(m,x,y),false)
    assert.equal(land(m,x,y),false)
  }
  assert.deepEqual(m.tiles,untouched)
  for(const [x,t] of Object.keys(terrain).entries()){
    tiles(m,x,0,t)
    const pass=!['w','v'].includes(t)
    assert.equal(land(m,x,0),pass)
    assert.equal(grid(m)[idx(m,x,0)],pass)
  }
})

test('routes are shortest cardinal paths, never cutting corners or wrapping across rows',()=>{
  const m=scene(),p=hero(m)
  for(let y=0;y<m.n;y++)tiles(m,5,y,'w')
  let graph=reach(m,p)
  assert.deepEqual(graph.path(1,1),[])
  assert.equal(graph.path(7,1),null)
  assert.equal(graph.has(7,1),false)
  assert.equal(graph.has(-1,1),false)
  assert.equal(graph.path(m.n,0),null)
  tiles(m,5,4,'b')
  graph=reach(m,p)
  const route=graph.path(7,1)
  assert.equal(route.length,12)
  assert.ok(route.some(q=>q.x===5&&q.y===4))
  assert.deepEqual(walk(m,p,route),{x:7,y:1})
  for(const [x,y] of [[1,0],[0,1],[1,2],[2,1]])tiles(m,x,y,'v')
  assert.equal(reach(m,p).path(2,2),null)
})

test('invalid and blocked starting cells cannot seed a path into the map',()=>{
  const m=scene()
  tiles(m,5,5,'v')
  assert.equal(reach(m,null).path(1,1),null)
  for(const p of [{x:-1,y:1},{x:m.n,y:2},{x:5,y:5},{x:1.5,y:1}]){
    const graph=reach(m,p)
    assert.equal(graph.has(p.x,p.y),false)
    assert.equal(graph.path(1,1),null)
  }
})

test('all four arch rotations block the pillars and leave the central gate passable',()=>{
  for(const r of [0,1,2,3]){
    const m=makeMap('gate','Gate',12,'v')
    const arch=add(m,'arch',4,4,{r})
    const [a,center,b]=cells(arch)
    assert.deepEqual(center,r%2?[4,5]:[5,4])
    const [x,y]=center,dx=r%2?1:0,dy=r%2?0:1
    const p=add(m,'hero',x-dx,y-dy)
    for(const [u,v] of [...cells(arch),[p.x,p.y],[x+dx,y+dy]])tiles(m,u,v,'s')
    const pass=grid(m)
    assert.equal(pass[idx(m,...a)],false)
    assert.equal(pass[idx(m,...b)],false)
    assert.equal(pass[idx(m,x,y)],true)
    assert.deepEqual(reach(m,p,pass).path(x+dx,y+dy),[{x,y},{x:x+dx,y:y+dy}])
    arch.solid=true
    assert.equal(reach(m,p).path(x+dx,y+dy),null)
  }
})

test('nearby chooses a reachable edge of a building and handles already adjacent and isolated targets',()=>{
  const m=scene(),inn=add(m,'inn',4,1,{text:'Talk'})
  const p=hero(m)
  const route=nearby(m,reach(m,p),inn)
  assert.equal(route.length,2)
  assert.deepEqual(walk(m,p,route),{x:3,y:1})
  assert.deepEqual(nearby(m,reach(m,{x:3,y:1}),inn),[])
  for(let x=4;x<=8;x++)for(const y of [0,5])tiles(m,x,y,'w')
  for(let y=1;y<=4;y++)for(const x of [3,9])tiles(m,x,y,'w')
  assert.equal(nearby(m,reach(m,p),inn),null,'a diagonal corner is not an interaction cell')
  assert.throws(()=>validate(world(m),true),/无法走到/)
  inn.text=''
  assert.doesNotThrow(()=>validate(world(m),true))
  inn.panel='tasks'
  assert.throws(()=>validate(world(m),true),/无法走到/)
  inn.panel=''
  inn.target='other'
  assert.throws(()=>validate(world(m,scene('other')),true),/无法走到/)
})

test('drafts may be unfinished, but each published map needs one free spawn and dry footprints',()=>{
  for(const mutate of [
    m=>m.objs.pop(),m=>add(m,'hero',3,3),m=>{hero(m).solid=true},
    m=>add(m,'arch',1,1),m=>tiles(m,1,1,'w'),
    m=>{add(m,'inn',3,3);tiles(m,7,6,'v')}
  ]){
    const other=scene('other')
    mutate(other)
    const data=world(scene(),other)
    assert.doesNotThrow(()=>validate(data))
    assert.throws(()=>validate(data,true))
  }
})

test('project imports reject bad versions, identities, dimensions, terrain and dangling exits',()=>{
  const bad=[
    d=>{d.format='blockshire.world.004'},d=>{d.start='missing'},
    d=>{d.maps=[]},d=>{d.maps=Array.from({length:73},(_,i)=>scene(i?'map-'+i:'start'))},
    d=>d.maps.push(scene()),d=>{d.start=d.maps[0].id=42},d=>{d.start=d.maps[0].id=null},
    d=>{d.start=d.maps[0].id='Bad Name'},d=>{d.start=d.maps[0].id='x'.repeat(37)},
    (_,m)=>{m.title='x'.repeat(37)},(_,m)=>{m.light='morning'},
    (_,m)=>{m.n=11;m.tiles.length=121},(_,m)=>{m.n=65;m.tiles=Array(4225).fill('g')},
    (_,m)=>m.tiles.pop(),(_,m)=>{m.tiles[0]='?'},(_,m)=>{m.tiles[0]='constructor'},
    (_,m)=>{m.objs=null},(_,m)=>m.objs.push(obj('oak',6,6)),
    (_,m)=>{m.objs=Array.from({length:1201},(_,i)=>obj('grass',0,0,0,0,i+1))},
    (_,m)=>add(m,'arch',2,2,{target:'missing'}),(_,m)=>add(m,'inn',8,7)
  ]
  for(const mutate of bad){
    const data=world(scene())
    mutate(data,data.maps[0])
    assert.throws(()=>validate(data),String(mutate))
  }
  const maximum=world(...Array.from({length:72},(_,i)=>scene('map-'+i,i===0?64:12)))
  assert.doesNotThrow(()=>validate(maximum,true))
})

test('component imports check editor limits, types, and catalog membership',()=>{
  const bad={
    kind:['constructor','__proto__','absent'],id:[0,1e8+1,1.5,'1'],
    x:[-1,12,2.5],y:[-1,12,NaN],h:[-1,41,2.5],v:[-1,3],r:[-1,4,0.5],
    name:[null,'x'.repeat(33)],text:[1,'x'.repeat(241)],target:[null,1],
    locked:[1,'true'],solid:[0,null],tint:['red','#fff','#eeeeeeff',0,false,null,['#123456']],
    slice:[0,141,'3',1.5],panel:['market','account','gameSession','plot','__proto__',null,1]
  }
  for(const [key,values] of Object.entries(bad))for(const value of values){
    const m=scene()
    hero(m)[key]=value
    assert.throws(()=>validate(world(m)),key+'='+JSON.stringify(value))
  }
  const m=scene()
  const o=add(m,'sign',6,5,{name:'x'.repeat(32),text:'x'.repeat(240),
    id:1e8,h:40,r:3,v:2,slice:140,tint:'#B00b1e',locked:true})
  assert.doesNotThrow(()=>validate(world(m),true))
  // Clearing overrides in the inspector deletes those fields on export.
  delete o.slice
  delete o.tint
  assert.doesNotThrow(()=>validate(world(m),true))
})

test('scene interactions are limited to the seven practice views and keep their optional dialog',()=>{
  const allowed=['profile','bag','album','tasks','forecast','vitals','journal']
  assert.deepEqual(Object.keys(panels).sort(),allowed.sort())
  const m=scene()
  for(const [i,panel] of allowed.entries())add(m,'sign',i+1,3,{panel,text:'A local hint'})
  const copy=JSON.parse(JSON.stringify(world(m)))
  assert.deepEqual(validate(copy,true),world(m))
})

test('the library exposes each model exactly once, including the two character rigs',()=>{
  const kinds=[...Object.keys(buildings),...Object.keys(props),...Object.keys(nature),...Object.keys(riverModels),...Object.keys(homesteadModels),...Object.keys(interiorModels)]
  assert.deepEqual(Object.keys(items).sort(),kinds.sort())
  assert.deepEqual(Object.values(groups).flat().sort(),kinds)
  assert.deepEqual([...groups['人物']].sort(),['hero','villager'])
  for(const [kind,t] of Object.entries(items)){
    assert.ok(Number.isInteger(t.w)&&t.w>0&&Number.isInteger(t.d)&&t.d>0,kind)
    const m=scene('start',32)
    const o=add(m,kind,4,3,{r:1})
    assert.equal(o.name,t.name)
    assert.ok(o.name.trim())
    assert.equal(new Set(cells(o).map(([x,y])=>idx(m,x,y))).size,t.w*t.d)
    assert.doesNotThrow(()=>validate(world(m)))
  }
})

function boxes(kind,v=0,seed=18,frame=0){
  const result=[]
  items[kind].make((...args)=>result.push(args),v,seed,frame)
  return result
}

test('all palettes and renderer seeds emit valid, bounded 3D geometry with a grounded base',()=>{
  for(const [kind,t] of Object.entries(items)){
    const palettes=[]
    for(let v=0;v<3;v++)for(let seed=18;seed<=21;seed++){
      const geometry=boxes(kind,v,seed)
      const label=kind+' variant '+v+' seed '+seed
      assert.ok(geometry.length,label)
      let minZ=Infinity,top=0
      for(const [x,y,z,w,d,h,color] of geometry){
        assert.ok([x,y,z,w,d,h].every(Number.isInteger),label)
        assert.ok(w>0&&d>0&&h>0,label)
        assert.match(color,/^#[0-9a-f]{6}$/i,label)
        // Five voxels of clearance accommodate canopies and roof eaves.
        assert.ok(x>=-5&&y>=-5&&x+w<=16*t.w+5&&y+d<=16*t.d+5,label)
        minZ=Math.min(minZ,z)
        top=Math.max(top,z+h)
      }
      assert.equal(minZ,0,label)
      assert.ok(top>1&&top<=140,label)
      if(seed===18)palettes.push([...new Set(geometry.map(b=>b[6]))].sort().join(','))
    }
    assert.equal(new Set(palettes).size,3,kind+' palette choices')
    assert.deepEqual(boxes(kind),boxes(kind),kind+' same seed')
  }
  for(const kind of ['hero','villager']){
    const poses=[0,1,2].map(frame=>JSON.stringify(boxes(kind,0,18,frame)))
    assert.equal(new Set(poses).size,3,kind+' idle and two walking poses')
  }
})

test('the isometric grid round trips through every camera rotation',()=>{
  for(let r=-5;r<=5;r++){
    assert.ok(R(r)>=0&&R(r)<4)
    for(const [x,y] of [[0,0],[3,9],[63,63],[1.5,2.25],[-1,3]]){
      const screen=project(x,y,r)
      assert.deepEqual(screen,project(x,y,r+4))
      const [u,v]=unproject(...screen,r)
      assert.ok(x===u&&y===v)
    }
  }
})

test('the depth renderer rotates the geometry and isolates section cuts and tints in its cache',t=>{
  // model() writes pixels directly into ImageData. No browser or GPU is needed.
  const prior=globalThis.document
  t.after(()=>{if(prior===undefined)delete globalThis.document;else globalThis.document=prior})
  globalThis.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}
  })})}
  const o=obj('inn',0,0),full=model(o)
  const rotated=model(o,1)
  assert.equal(model({...o,r:1}),rotated)
  assert.equal(model(o,-3),rotated)
  assert.equal(rotated.top,full.top)
  assert.notEqual(rotated.ax,full.ax)
  assert.notDeepEqual(rotated.buf,full.buf)
  const cut=model({...o,slice:12})
  assert.equal(cut.top,12)
  assert.ok(cut.boxes<full.boxes&&cut.buf.some(Boolean))
  for(const tint of ['#ed6752','#000000']){
    const painted=model({...o,tint})
    assert.ok(painted.buf.some((pixel,i)=>pixel!==full.buf[i]),'tint '+tint)
    assert.deepEqual(painted.buf.map(Boolean),full.buf.map(Boolean))
  }
  assert.equal(model(o),full)
})
