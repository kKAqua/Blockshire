import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createScene} from './scene-templates.mjs'
import {surround} from './estate-layout.mjs'
import {appearance,cells,copyLook,hero,grid,idx,nearby,reach,validate,obj,spot,trees} from './world.mjs'

const read=file=>readFileSync(new URL('../../../toolbox/studio/buildings/'+file,import.meta.url),'utf8')
const plan=JSON.parse(read('BlockShire-Plaza-Layout.json'))
const create=(template,options={})=>createScene({id:'garden',title:'桥边花园',template,...options})
const check=m=>validate({format:'blockshire.world.005',start:m.id,maps:[m]},true)

test('blank maps start as editable, independent ground with a single spawn',()=>{
  for(const tile of 'gspbfrma'){
    const m=create('blank',{tile,n:23})
    assert.equal(m.id,'garden')
    assert.equal(m.title,'桥边花园')
    assert.equal(m.style,'meadow')
    assert.equal(m.objs.length,1)
    assert.deepEqual(m.tiles,Array(23*23).fill(tile))
    m.tiles[0]='w'
    hero(m).name='first'
    const other=create('blank',{tile,n:23})
    assert.equal(other.tiles[0],tile)
    assert.notEqual(hero(other).name,'first')
  }
})

test('facade presets copy only appearance and preserve the destination’s identity and interactions',()=>{
  const source={...obj('inn',3,4,2,1,6),name:'青瓦酒馆',h:3,form:0,glow:0,tint:'#5c748a',
    target:'@plaza',panel:'bag',text:'进门',locked:true,slice:12}
  const look={kind:'inn',v:1,form:0,glow:0,tint:'#5c748a'}
  assert.deepEqual(appearance(source),look)
  const target={...obj('inn',14,8,3,0,99),name:'路边旅店',h:2,solid:false,text:'休息',panel:'tasks'}
  const before=structuredClone(target)
  assert.equal(copyLook(source,target),true)
  assert.deepEqual(target,{...before,...look})
  assert.equal(copyLook(obj('inn',0,0),target),true)
  assert.deepEqual(target,before,'applying a plain look should also remove stale optional fields')
  assert.equal(copyLook(target,target),false)
  for(const protectedObject of [{...target,locked:true},obj('shop',0,0)]){
    const original=structuredClone(protectedObject)
    assert.equal(copyLook(source,protectedObject),false)
    assert.deepEqual(protectedObject,original)
  }
})

test('preset imports reject position, behavior and invalid visual properties',()=>{
  const m=create('blank')
  const preset={name:'灯火酒馆',kind:'inn',v:1,form:2,glow:3,tint:'#be8230'}
  const load=entry=>validate({format:'blockshire.world.005',maps:[m],start:m.id,presets:[entry]},true)
  assert.deepEqual(load(preset).presets,[preset])
  for(const [key,value] of Object.entries({x:3,y:4,id:7,h:0,r:0,solid:true,locked:true,slice:9,
    panel:'tasks',target:'@plaza',text:'进门'})){
    assert.throws(()=>load({...preset,[key]:value}),/预设不能携带/,key)
  }
  for(const invalid of [{kind:'oak'},{kind:'lamp'},{glow:4},{form:-1},{v:3},{tint:'blue'},{name:' '}]){
    assert.throws(()=>load({...preset,...invalid}),/预设/)
  }
})

test('every farm size has a stream and preserves access to the pier and landmarks',()=>{
  for(let n=16;n<=64;n++){
    const m=create('farm',{n}),graph=reach(m,hero(m))
    assert(m.tiles.includes('w')&&m.tiles.includes('b'),n+' needs a stream and pier')
    for(const [i,tile] of m.tiles.entries()){
      if(tile==='b')assert(graph.has(i%n,Math.floor(i/n)),n+' inaccessible pier tile '+i)
    }
    for(const kind of ['cottage','well','villager',...(n>=24?['field']:[])]){
      const o=m.objs.find(o=>o.kind===kind)
      assert(o&&nearby(m,graph,o),n+' inaccessible '+kind)
    }
  }
})

test('rebuilding a meadow preserves authored ground and objects, then leaves ordinary editable trees and water',()=>{
  const m=create('blank',{n:32})
  m.objs.push({...obj('cottage',2,3,1,0,9),locked:true,text:'门口'},
    {...obj('sign',4,26,0,0,18),target:'@plaza'},obj('flowers',2,28,0,1,19))
  for(let y=0;y<m.n;y++)m.tiles[idx(m,1,y)]='s'
  const before=structuredClone(m.objs)
  const added=surround(m,{brook:true})
  assert.equal(added,m.objs.length-before.length)
  assert.deepEqual(m.objs.slice(0,before.length),before)
  for(let y=0;y<m.n;y++)assert.equal(m.tiles[idx(m,1,y)],'s')
  const generated=m.objs.slice(before.length)
  for(const o of generated){
    assert(!o.locked&&!o.target&&!o.panel&&!o.text)
    for(const [x,y] of cells(o))assert.equal(m.tiles[idx(m,x,y)],'g')
  }
  check(m)
  const tree=generated.find(o=>trees.includes(o.kind)),water=m.tiles.indexOf('w')
  assert(tree&&water>=0)
  m.objs.splice(m.objs.indexOf(tree),1)
  m.tiles[water]='a'
  const saved=check(JSON.parse(JSON.stringify(m))).maps[0]
  assert(!saved.objs.some(o=>o.id===tree.id))
  assert.equal(saved.tiles[water],'a')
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
    assert.equal(m.style,'meadow')
    m.tiles.fill('g')
    m.objs.splice(m.objs.indexOf(cabin),1)
    check(JSON.parse(JSON.stringify(m)))
    assert.equal(create('room',{n}).style,'model')
    assert.throws(()=>check({...m,style:'unknown'}))
  }
})
