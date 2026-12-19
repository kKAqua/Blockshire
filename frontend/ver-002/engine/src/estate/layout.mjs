import {plan as hearth} from './plan-hearth-room.mjs'
import {plan as hall} from './plan-great-room.mjs'
import {plan as kitchen} from './plan-harvest-kitchen.mjs'
import {plan as suite} from './plan-canopy-suite.mjs'
import {plan as root} from './plan-root-hall.mjs'
import {plan as study} from './plan-alchemy-study.mjs'
import {plan as garden} from './plan-garden-loft.mjs'
import {plan as bedroom} from './plan-bough-bedroom.mjs'
import {plan as observatory} from './plan-observatory.mjs'

// Preserve the 3:2 painting and the Editor's saved 836 × 470 coordinate system.
export const roomUnit=470/512
export const roomLeft=(836-768*roomUnit)/2
const point=([x,y])=>[roomLeft+x*roomUnit,y*roomUnit]
function position(u,v){
  const [x,y]=point([u,v])
  return {x,y}
}
function project({spawn,walk,block,front,lights,paths}){
  return {
    spawn:position(...spawn),
    walk:walk.map(point),
    block:block.map(poly=>poly.map(point)),
    front:front.map(([depth,poly])=>[depth*roomUnit,poly.map(point)]),
    lights:lights.map(([u,v,r,kind])=>[...point([u,v]),r*roomUnit,kind]),
    paths:paths.map(([style,to,u,v,[l,t,r,b],x,y,face])=>({
      style,to,at:position(u,v),rect:[...point([l,t]),...point([r,b])],
      landing:{...position(x,y),face}
    }))
  }
}
export const plans={
  'hearth-room':project(hearth),
  'great-room':project(hall),
  'harvest-kitchen':project(kitchen),
  'canopy-suite':project(suite),
  'root-hall':project(root),
  'alchemy-study':project(study),
  'garden-loft':project(garden),
  'bough-bedroom':project(bedroom),
  'observatory':project(observatory)
}
