import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createScene} from './scene-templates.mjs'
import {hero,grid,idx,nearby,reach,validate,obj,spot} from './world.mjs'

const read=file=>readFileSync(new URL('../../../toolbox/studio/buildings/'+file,import.meta.url),'utf8')
const plan=JSON.parse(read('BlockShire-Plaza-Layout.json'))
const create=(template,options={})=>createScene({id:'garden',title:'桥边花园',template,...options})
const check=m=>validate({format:'blockshire.world.005',start:m.id,maps:[m]},true)

test('blank maps start as editable, independent ground with a single spawn',()=>{
  for(const tile of 'gspbfrma'){
    const m=create('blank',{tile,n:23})
    assert.equal(m.id,'garden')
    assert.equal(m.title,'桥边花园')
    assert.equal(m.objs.length,1)
    assert.deepEqual(m.tiles,Array(23*23).fill(tile))
    m.tiles[0]='w'
    hero(m).name='first'
    const other=create('blank',{tile,n:23})
    assert.equal(other.tiles[0],tile)
    assert.notEqual(hero(other).name,'first')
  }
})

test('every size reserves space for a return sign and a route to all authored interactions',()=>{
  for(const template of ['blank','farm','river','village','room','plaza']){
    for(let n=16;n<=64;n++){
      const m=create(template,{n,plan}),p=hero(m),c=Math.floor(m.n/2)
      assert.deepEqual([p.x,p.y],[c,c])
      const pass=grid(m)
      for(let x=c-1;x<=c+1;x++)for(let y=c-1;y<=c+1;y++)if(x!==c||y!==c){
        assert(pass[idx(m,x,y)])
        assert(spot(m,obj('sign',x,y,0,0,m.objs.length+1)))
      }
      m.objs.push({...obj('sign',c+1,c,0,0,m.objs.length+1),text:'回程'})
      check(m)
      if(template==='plaza')break
    }
  }
})

test('river paths cross the creek on wood, villagers can be approached, rooms have accessible interiors',()=>{
  for(const n of [16,23,32,48,64]){
    const m=create('river',{n}),p=hero(m),path=reach(m,p).path(n-1,p.y)
    assert(m.tiles.includes('w'))
    assert(path.some(({x,y})=>m.tiles[idx(m,x,y)]==='b'))
    assert(m.objs.some(o=>['pine','oak','maple','willow'].includes(o.kind)))
    for(const template of ['village','room']){
      const s=create(template,{n}),npc=s.objs.find(o=>o.kind==='villager')
      assert(npc.text)
      assert(nearby(s,reach(s,hero(s)),npc))
      if(template==='room'){
        assert(s.tiles.includes('r')&&s.tiles.includes('b')&&s.tiles.includes('v'))
        assert(s.objs.some(o=>o.kind==='table'))
      }else assert(s.objs.some(o=>o.kind==='inn'))
    }
  }
})

test('grid plaza projects all 88 anchors, uses ordinary models and does not mutate the source',()=>{
  const original=structuredClone(plan),m=create('plaza',{plan,n:24})
  assert.equal(m.n,64)
  assert.equal(plan.buildings.length+plan.scenery.length,88)
  const graph=reach(m,hero(m))
  for(const [i,site] of plan.buildings.entries()){
    const copy=m.objs[i]
    assert(copy.name.endsWith(' · '+site.id))
    assert.equal(copy.r,Math.round(site.angle/90)%4)
    assert(nearby(m,graph,copy),site.id+' must be reachable, including the fishery across the bridge')
  }
  const kinds={pool:'fountain',lamp:'lamp',bench:'bench',fence:'fence',tree:'willow',oak:'oak',
    shrub:'bush',berry:'bush',flowers:'flowers',rock:'rock',board:'sign',bin:'barrel',sign:'sign'}
  for(const [i,s] of plan.scenery.entries()){
    const copy=m.objs[i+plan.buildings.length]
    assert.equal(copy.kind,kinds[s.kind])
    assert.equal(copy.r,s.face)
  }
  assert(m.objs.every(o=>!o.panel&&!o.target&&!o.text&&!o.locked))
  assert(m.tiles.includes('w')&&m.tiles.includes('b')&&m.tiles.includes('s'))
  const modified=structuredClone(plan)
  modified.buildings[0].angle=89
  modified.buildings[0].x+=150
  const shifted=create('plaza',{plan:modified})
  assert.equal(shifted.objs[0].r,1)
  assert.notEqual(shifted.objs[0].x,m.objs[0].x)
  m.objs[0].x=0
  m.tiles.fill('w')
  assert.deepEqual(plan,original)
})

test('delta roads and sparse absolute roads project to the same grid as the native Studio survey',()=>{
  const src=read('path.js')+'\n'+read('paving.js').replace(
    'return {prepare,paint,stroke,pack,parse,apply}','return {prepare,paint,stroke,pack,parse,apply,all:()=>[...stones]}')
  for(const delta of [plan.paving,[]]){
    const absolute=runInNewContext(src+'\napplyPaving(delta);plazaPaving.all()',{delta})
    assert.equal(absolute.length,delta.length?1054:619)
    const copy=paving=>create('plaza',{plan:{...plan,paving}}).tiles
    assert.deepEqual(copy(delta),copy([0,...absolute]))
    assert.equal(copy([0]).includes('s'),false)
  }
})

test('reject invalid template parameters and absent or malformed plaza input',()=>{
  for(const n of [0,15,65,32.5,'24',NaN])assert.throws(()=>create('river',{n}),/边长/)
  for(const tile of ['w','v','unknown','constructor'])assert.throws(()=>create('blank',{tile}),/地面/)
  assert.throws(()=>create('missing'),/模板/)
  assert.throws(()=>create('plaza'),/广场/)
  for(const changes of [{version:1},{buildings:[]},{scenery:[]},{paving:[-1]},{paving:[1,1]},
    {buildings:plan.buildings.map((v,i)=>i?v:{...v,id:'toString'})},
    {scenery:[...plan.scenery,{kind:'script',x:0,y:0,face:0}]}])
    assert.throws(()=>create('plaza',{plan:{...plan,...changes}}),/广场/)
})

test('plains templates store movable buildings and editable roads, preserve styles in JSON',()=>{
  for(const n of [16,24,32,40,48,64]){
    const m=create('farm',{n})
    const cabin=m.objs.find(o=>o.kind==='cottage')
    assert(cabin&&!cabin.locked&&nearby(m,reach(m,hero(m)),cabin))
    assert(m.objs.some(o=>o.kind==='well'))
    assert(m.tiles.includes('p')&&m.tiles.includes('g'))
    assert.equal(m.style,'estate')
    m.tiles.fill('g')
    m.objs.splice(m.objs.indexOf(cabin),1)
    check(JSON.parse(JSON.stringify(m)))
    assert.equal(create('room',{n}).style,'model')
    assert.throws(()=>check({...m,style:'unknown'}))
  }
})
