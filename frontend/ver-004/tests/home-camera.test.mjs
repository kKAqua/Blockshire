import test from 'node:test'
import assert from 'node:assert/strict'
import {homeFrame,homeVoid} from '../game/world/room-camera.mjs'
import {HOMES,basics,objects,bedroom} from '../game/furniture.mjs'
import {PORTALS,ROOM_PLANS} from '../game/room-plans.mjs'
import {OUTLINES} from '../game/room-outlines.mjs'

const unit=470/512,left=(836-768*unit)/2
const point=([x,y])=>({x:left+x*unit,y:y*unit})
const sizes=[[900,540],[1440,900],[390,844],[1280,402],[3440,1440]]

test('Every entrance and floor edge stays inside its room painting during camera motion and resize',()=>{
  for(const sheet of HOMES.flat()){
    let previous
    for(const [width,height] of sizes)for(const zoom of [1,.75,1.25]){
      for(const site of [...PORTALS[sheet],...ROOM_PLANS[sheet].walk]){
        const actor=point(site)
        const v=homeFrame(actor,width,height,unit,previous,.04,false,zoom)
        assert.ok(v.x>=left&&v.x+v.w<=836-left&&v.y>=0&&v.y+v.h<=470,sheet)
        assert.ok(Math.abs(v.w/v.h-width/height)<1e-10,sheet)
        const still=homeFrame(actor,width,height,unit,previous,.04,true,zoom)
        assert.ok(still.x<=actor.x&&actor.x<=still.x+still.w&&still.y<=actor.y&&actor.y<=still.y+still.h,sheet)
        previous=v
      }
    }
  }
})

test('Bedroom landings frame the entire starter wardrobe, with unchanged walking scale on desktop',()=>{
  HOMES.forEach((rooms,house)=>{
    const sheet=rooms[bedroom(house)],actor=point(PORTALS[sheet][0])
    const props=objects(basics(house),house),p=props.find(x=>x.kind==='wardrobe')
    const editor=props.map(({id,width,height,x,y})=>({path:'furniture-items/'+(1000+id)+'.png',width,height,x,y}))
    for(const [width,height] of [[900,540],[1440,900],[1280,402]]){
      const args=[actor,width,height,unit,null,0,false,1]
      const v=homeFrame(...args,props)
      assert.deepEqual(homeFrame(...args,editor),v)
      if(width/height<2)assert.ok(Math.abs(v.h-720*unit/2.045)<1e-8)
      assert.ok(left+(p.x-p.width/2)*unit>=v.x&&left+(p.x+p.width/2)*unit<=v.x+v.w,sheet)
      assert.ok((p.y-p.height)*unit>=v.y&&p.y*unit<=v.y+v.h,sheet)
    }
  })
})

test('The final unlit black cutout tracks the authored outline, including complex branches and chimneys',()=>{
  assert.deepEqual(Object.keys(OUTLINES).sort(),HOMES.flat().sort())
  for(const [sheet,outline] of Object.entries(OUTLINES)){
    const vertices=[],v={x:34,y:-10,w:790,h:495}
    const c={
      save(){},restore(){},beginPath(){},closePath(){},
      rect(...box){assert.deepEqual(box,[33,-11,792,497])},
      moveTo(x,y){vertices.push([x,y])},lineTo(x,y){vertices.push([x,y])},
      fill(rule){
        assert.equal(rule,'evenodd')
        assert.equal(this.globalAlpha,1)
        assert.equal(this.fillStyle,'#000')
        assert.equal(this.globalCompositeOperation,'source-over')
      }
    }
    homeVoid(c,v,left,unit,outline)
    assert.deepEqual(vertices,outline.map(([x,y])=>[left+x*unit,y*unit]),sheet)
  }
})
