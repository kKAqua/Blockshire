import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nature} from '../web/src/estate/nature.mjs'

// Headless Canvas subset. Capture map coordinates at draw time so a static
// terrain, camera motion or generic snowfall cannot masquerade as leaf sway.
const bg={width:1536,height:1024}
function frame(region,t,view,weather='fair'){
  const leaves=[],foam=[],stack=[]
  const ctx={
    globalAlpha:1,imageSmoothingEnabled:true,fillStyle:'',
    save(){stack.push([this.globalAlpha,this.imageSmoothingEnabled,this.fillStyle])},
    restore(){[this.globalAlpha,this.imageSmoothingEnabled,this.fillStyle]=stack.pop()},
    beginPath(){},ellipse(){},clip(){},
    drawImage(img,...args){
      assert.equal(this.imageSmoothingEnabled,false)
      const [x,y,w,h]=args.slice(-4)
      assert.ok(w<=74&&h<=46)
      leaves.push([x,y,w,h])
    },
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h,this.globalAlpha].every(Number.isFinite))
      assert.ok(w>=0&&h>0)
      if(this.fillStyle==='#7bded8')foam.push([x,y,w,h])
    }
  }
  nature(ctx,{region,t,bg,weather,view})
  assert.equal(stack.length,0)
  assert.equal(ctx.globalAlpha,1)
  assert.equal(ctx.imageSmoothingEnabled,true)
  assert.equal(ctx.fillStyle,'')
  return {leaves,foam}
}
test('regional foliage moves in world space and returns to the same pose at a given time',()=>{
  for(const r of [0,1,2]){
    const a=frame(r,.25),b=frame(r,1.4)
    assert.ok(a.leaves.length>10)
    assert.notDeepEqual(a.leaves,b.leaves)
    assert.deepEqual(a,frame(r,.25))
    const middle=frame(r,.25,{x:321,y:145,w:232,h:157})
    assert.deepEqual(middle,{leaves:[],foam:[]})
    if(r!==1)assert.deepEqual(a.foam,[])
  }
})
test('coastal swash advances, retreats and stays off the pier',()=>{
  const fronts=[]
  for(let i=0;i<24;i++){
    const {foam}=frame(1,i/5,undefined,'rain')
    const front=foam.find(row=>row[1]===216)
    assert.ok(front)
    fronts.push(front[0])
    for(const [x,y,w] of foam){
      assert.ok(y<303||y>350||x+w<=643)
      assert.ok(x>565)
    }
  }
  assert.ok(Math.max(...fronts)-Math.min(...fronts)>8)
})
