// stage.mjs maps the shared player imports to the assembled Ver. 005 game.
import published from '../../../../frontend/ver-004/game/design/published.mjs?v=editor7'
import {paintLook} from '../../../../frontend/ver-004/game/wardrobe-art.mjs'
import {W,H} from '../../../../tools/toolbox/studio/human.mjs'
import {portraitPng} from '../../../../tools/toolbox/studio/snapshot.mjs'

const inRange = (value,min,max) => Number.isInteger(value) && value >= min && value <= max

// The caller supplies Apparel.look's visual fields from one verified snapshot.
// Ignore ownership, binding, revision and any user-provided palette or geometry.
export async function renderPortrait(design, look) {
  const {outfit,headwear,hair,dye,iris} = look ?? {}
  const validFace = design === 10
    ? hair === 0 && dye === 0 && iris === 0
    : inRange(hair,1,11) && inRange(dye,0,0xffffff) && inRange(iris,1,8)
  if (!inRange(design,0,12) || !inRange(outfit,0,11) || !inRange(headwear,0,5) || !validFace)
    throw new RangeError('Invalid character appearance')

  // The player's Studio rig draws one pixel per fillRect, including the
  // separate Automata rig. Each request gets its own in-memory surface.
  const frame = new Array(W*H)
  const context = {fillRect(x,y) { frame[y*W+x] = this.fillStyle }}
  paintLook({getContext:()=>context}, design, {outfit,headwear,hair,dye,iris}, 'right',0,false)
  const first = frame.findIndex(Boolean)
  if (first < 0) throw Error('Empty Studio portrait')

  // Match the Studio bust crop and the two rows above the highest accessory.
  const hip = 35, size = Math.max(W,hip+2-Math.floor(first/W))
  const left = Math.floor((size-W)/2), top = size-hip
  const pixels = new Array(size*size).fill(published.cast[design].color)
  frame.forEach((color,index)=>{
    const y = top+Math.floor(index/W)
    if (y >= 0 && y < size) pixels[y*size+left+index%W] = color
  })
  return Buffer.from(await portraitPng({size,pixels}))
}
