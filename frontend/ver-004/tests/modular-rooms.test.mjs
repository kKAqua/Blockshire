import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {frames,sheets} from '../game/furniture-sprites.mjs'
import {HOMES,FURNITURE,bedroom,basics,objects,oriented,pack,unpack,size,elementary,footprint,tileBox,sockets,carry,supports} from '../game/furniture.mjs'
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
      // A swapped axis keeps the same bounding box but makes bed legs float
      // outside the selected footprint. Check the actual projected corners.
      const [a,b]=size(q),[left,back,right,front]=tileBox(q)
      const [u,v]=unproject(...back)
      assert.deepEqual(left,project(u,v+b))
      assert.deepEqual(right,project(u+a,v))
      assert.deepEqual(front,project(u+a,v+b))
      assert.deepEqual(size(q),turn%2?[item.deep,item.span]:[item.span,item.deep])
      const [width,height,offset]=frames[item.id-1]
      assert.equal(width,(item.span+item.deep)*32+4)
      assert.equal(q.width,width/2)
      assert.equal(q.height,height/2)
      assert.deepEqual(q.crop,turn?[(turn-1)*width,offset,width,height]:null)
      const bytes=readFileSync(new URL(q.art))
      const dims=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)]
      assert.deepEqual(dims,turn?sheets[(item.id-1)>>3]:[width,height])
      if(turn){
        assert.ok(q.crop[0]+width<=dims[0])
        assert.ok(q.crop[1]+height<=dims[1])
      }
      assert.ok(existsSync(new URL(q.art)))
      assert.deepEqual(q.base,footprint(p))
      assert.equal(world.links.length,0)
    }
  }
})
test('each eligible room has a spot for every model in all four directions',()=>{
  for(const [house,rooms] of HOMES.entries())for(const [room,sheet] of rooms.entries()){
    const distance=([x,y])=>Math.abs(x-384)+Math.abs(y-320)
    const tiles=roomTiles(sheet).map(([x,y])=>project(x,y)).sort((a,b)=>distance(a)-distance(b))
    const walls=[]
    for(let x=120;x<655;x+=24)for(let y=100;y<=270;y+=24)walls.push([x,y])
    for(const item of FURNITURE){
      if(item.kind==='bed'&&room!==bedroom(house))continue
      const first=oriented({...item,room,turn:0})
      const aims=elementary(item)?walls:tiles
      assert.ok(aims.some(([x,y])=>{
        let p=snap(sheet,first,{x,y},[])
        for(let t=0;t<4;t++){
          if(allowed(sheet,p,[],undefined,true))return false
          p=rotateAt(sheet,p,[])
        }
        return true
      }),sheet+' / '+item.name)
    }
  }
})

test('every tabletop socket keeps its original cell over a complete rotation',()=>{
  for(const id of [49,50,51,52]){
    const first=oriented({...FURNITURE[id-1],room:0,x:400,y:352,turn:0})
    assert.equal(sockets(first).length,first.span*first.deep)
    for(const spot of sockets(first)){
      let table=first,prop=oriented({...FURNITURE[53],...spot,room:0,turn:1})
      const initial=pack(prop)
      for(let i=1;i<=4;i++){
        const next=oriented({...first,turn:i%4,x:400+16*(i%4),y:352+8*(i%4)})
        prop=carry(table,next,prop)
        assert.ok(supports(next,prop))
        assert.equal(unpack(pack(prop)).turn,(1+i)%4)
        table=next
      }
      assert.equal(pack(prop),initial)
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
