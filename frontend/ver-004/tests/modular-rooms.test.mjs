import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {HOMES,FURNITURE,bedroom,basics,objects,oriented,pack,unpack,size,footprint} from '../game/furniture.mjs'
import {project,unproject,allowed,roomTiles,snap,rotateAt,floorAnchor} from '../game/room-grid.mjs'
import {PORTALS} from '../game/room-plans.mjs'
import {OUTLINES} from '../game/room-outlines.mjs'
import {roomScene} from '../game/world/index.mjs'

test('every room has a world-space outline, reversible floor projection and protected entries',()=>{
  for(const sheet of HOMES.flat()){
    assert.ok(OUTLINES[sheet].length>=8)
    for(const [u,v] of roomTiles(sheet))assert.deepEqual(unproject(...project(u,v)),[u,v])
    for(const [x,y] of PORTALS[sheet]){
      const p=oriented({...FURNITURE[1],room:0,turn:0,x,y})
      assert.ok(allowed(sheet,p,[]))
    }
  }
})
test('each bedroom starts on the grid and each basic returns to the original anchor after four rotations',()=>{
  for(let house=0;house<3;house++){
    const pieces=objects(basics(house),house),sheet=HOMES[house][bedroom(house)]
    for(const first of pieces){
      const peers=pieces.filter(q=>q!==first)
      let p=first
      for(let i=0;i<4;i++){
        assert.equal(allowed(sheet,p,peers),'')
        assert.deepEqual(floorAnchor(p,p.x,p.y),{x:p.x,y:p.y})
        p=rotateAt(sheet,p,peers)
        assert.equal(unpack(pack(p)).turn,(first.turn+i+1)%4)
      }
      assert.equal(pack(p),pack(first))
    }
  }
})
test('64 items × 4 orientations survive placement words and resolve their own sprite and footprint',()=>{
  for(const item of FURNITURE){
    for(let turn=0;turn<4;turn++){
      const p=oriented({...item,room:0,x:512,y:352,turn})
      const world=roomScene({kind:'room',room:0,id:'room-0-0'},{house:0,decor:[pack(p)],visiting:true})
      const [q]=world.interior.props
      assert.equal(q.turn,turn)
      assert.deepEqual(size(q),turn%2?[item.deep,item.span]:[item.span,item.deep])
      assert.equal(q.cell,turn>=2&&p.kind!=='rug'?(item.id-1)%16:null)
      assert.ok(existsSync(new URL(q.art)))
      assert.deepEqual(q.base,footprint(p))
      assert.equal(world.links.length,0)
    }
  }
})
test('floor, walls and tabletops use different snap and overlap rules',()=>{
  const s='hearth-room',item=id=>oriented({...FURNITURE[id-1],room:0,turn:0})
  const t=snap(s,item(51),{x:496,y:354},[])
  assert.equal(allowed(s,t,[]),'')
  assert.ok(allowed(s,{...t},[t]))
  const cup=snap(s,item(54),{x:t.x,y:t.y-43},[t])
  assert.equal(allowed(s,cup,[t]),'')
  assert.ok(allowed(s,cup,[t,{...cup}]))
  assert.ok(allowed(s,snap(s,item(31),{x:470,y:370},[]),[]))
  assert.equal(allowed(s,snap(s,item(31),{x:486,y:168},[]),[]),'')
})
