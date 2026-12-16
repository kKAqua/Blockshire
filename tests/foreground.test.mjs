import test from 'node:test'
import assert from 'node:assert/strict'
import {foreground} from '../web/src/estate/foreground.mjs'
import {door} from '../web/src/estate/geometry.mjs'

// Capture the actual source texels retained by the one-time silhouette pass.
class Tile{
  constructor(width,height){this.width=width;this.height=height}
  getContext(){return this}
  beginPath(){this.spans=[]}
  rect(x,y,w,h){
    assert.ok(x>=0&&y>=0&&w>=0&&x+w<=this.width&&y+h<=this.height)
    assert.equal(h,1)
    this.spans.push([x,y,w])
  }
  fill(){}
  clip(){this.mask=this.spans}
  drawImage(img,x,y,w,h){
    assert.equal(this.imageSmoothingEnabled,false)
    assert.ok(x+w<=img.width&&y+h<=img.height)
    assert.ok(this.mask.length>0)
  }
}
const view={x:0,y:0,w:560,h:340}
function draw(state,v=view){
  const calls=[]
  const ctx={
    globalAlpha:1,imageSmoothingEnabled:true,
    save(){this.alpha=this.globalAlpha;this.smooth=this.imageSmoothingEnabled},
    restore(){this.globalAlpha=this.alpha;this.imageSmoothingEnabled=this.smooth},
    drawImage(tile,...args){
      const [x,y,w,h]=args.slice(-4)
      assert.equal(this.imageSmoothingEnabled,false)
      assert.ok([x,y,w,h].every(n=>Number.isInteger(n*2)))
      assert.ok(x+w<door.x-25)
      calls.push({tile,x,y,w,h,alpha:this.globalAlpha})
    }
  }
  foreground(ctx,state,v)
  assert.equal(ctx.globalAlpha,1)
  assert.equal(ctx.imageSmoothingEnabled,true)
  return calls
}
test('foreground foliage uses cached cutouts, respects reduced motion and clears the player',t=>{
  const old=globalThis.OffscreenCanvas
  globalThis.OffscreenCanvas=Tile
  t.after(()=>{if(old===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=old})
  for(const region of [0,1,2]){
    const art={bg:{width:1536,height:1024}}
    const state={region,house:1,art,time:.25}
    const a=draw(state),b=draw({...state,time:1.24}),tree=draw({...state,house:2})
    assert.ok(tree.every(p=>a.some(q=>q.tile===p.tile)))
    assert.ok(a.length>=3)
    assert.ok(a.some((p,i)=>p.w!==b[i].w||p.y!==b[i].y))
    for(const [i,p] of a.entries()){
      assert.equal(p.tile,b[i].tile)
      const mask=p.tile.mask
      assert.ok(new Set(mask.map(s=>s[2])).size>15,'irregular leaf boundaries')
    }
    const reduced={...state,reduced:true}
    assert.deepEqual(draw(reduced),draw({...reduced,time:3}))
    const near=draw({...state,actor:{x:68,y:221}})
    assert.ok(near.some(p=>p.alpha<.75))
    assert.ok(a.every(p=>p.alpha===1))
    assert.equal(draw({...state,house:0}).length,0)
    assert.equal(draw({...state,indoor:true}).length,0)
    assert.equal(draw(state,{...view,x:190}).length,0)
  }
})
