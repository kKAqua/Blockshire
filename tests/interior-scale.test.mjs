import assert from 'node:assert/strict'
import {test} from 'node:test'
import {door,frameFor} from '../web/src/estate/geometry.mjs'
import {homes} from '../web/src/estate/rooms.mjs'

const desktop=[[1920,1080],[1440,900],[1363,936],[2560,1440]]
const other=[[390,844],[844,390],[768,1024],[1024,768],[2520,1080]]
const roomArea=836*470

test('all nine rooms use the same CSS sprite height as the farm at every viewport size',()=>{
  for(const [house,rooms] of homes.entries())for(const room of rooms){
    let prev=null
    for(const [width,height] of [...desktop,...other]){
      const aspect=width/height
      const farm=frameFor(door,aspect,false,house,1,null,0)
      const inside=frameFor(room.spawn,aspect,true,house,1,prev,1/60)
      const cssHeight=40*inside.actorScale*height/inside.h
      const cssWidth=40*inside.actorScale*width/inside.w
      assert.ok(Math.abs(cssHeight-40*height/farm.h)<.001)
      assert.ok(Math.abs(cssWidth-40*width/farm.w)<1)
      // A resize or device rotation must reveal the actor immediately.
      assert.ok(room.spawn.x>inside.x&&room.spawn.x<inside.x+inside.w)
      assert.ok(room.spawn.y-42*inside.actorScale>inside.y)
      assert.ok(room.spawn.y<inside.y+inside.h)
      prev=inside
    }
  }
})

test('entry shows approximately 80% of the room, or the largest crop that fits',()=>{
  for(const [house,rooms] of homes.entries())for(const room of rooms){
    for(const [width,height] of [...desktop,...other]){
      const aspect=width/height
      const view=frameFor(room.spawn,aspect,true,house,1,null,0)
      const target=Math.min(.80,aspect*470/836,836/(470*aspect))
      assert.ok(Math.abs(view.w*view.h/roomArea-target)<.003)
      assert.ok(Math.abs((view.w/view.h)/aspect-1)<.005)
    }
  }
})

test('walking to the edges reveals each room and keeps the entire walker visible',()=>{
  for(const [house,rooms] of homes.entries())for(const room of rooms){
    for(const [w,h] of desktop){
      const aspect=w/h
      const entry=frameFor(room.spawn,aspect,true,house,1,null,0)
      const positions=room.walk.map(([x,y])=>({x,y})).concat(room.paths.map(p=>p.at))
      let left=836,right=0,top=470,bottom=0
      for(const pos of positions){
        const view=frameFor(pos,aspect,true,house,1,null,0)
        assert.ok(pos.x-22*view.actorScale>=view.x&&pos.x+22*view.actorScale<=view.x+view.w)
        assert.ok(pos.y-42*view.actorScale>=view.y&&pos.y<=view.y+view.h)
        left=Math.min(left,view.x)
        right=Math.max(right,view.x+view.w)
        top=Math.min(top,view.y)
        bottom=Math.max(bottom,view.y+view.h)
      }
      assert.deepEqual([left,right,top,bottom],[0,836,0,470])
      const partial=frameFor({x:184,y:225},aspect,true,house,1,entry,1/60)
      assert.ok(partial.x>0&&partial.x<entry.x)
    }
  }
})
