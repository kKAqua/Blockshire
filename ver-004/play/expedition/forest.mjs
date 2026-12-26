import {foliage} from '../world/foliage.mjs?v=417a669abef55449'

// Follow the canopy of the Firefly Forest PNG on the 768 × 512 world grid.
// Keep the meadow, cave lights, river and south entrance in the original art.
const crowns=`M0 0H716L709 50L681 73L648 79L634 65L597 74L558 99L518 112
  L476 118L447 134L400 129L358 120L310 119L263 90L258 45L344 42L335 25
  L266 28L240 84L250 122L188 123L169 174L126 191L82 216L57 213L72 253
  L61 276L71 308L47 319L76 345L95 374L86 398L119 397L158 422L174 442
  L193 424L220 430L256 452L276 457L271 475L253 480L254 496L276 497L286 512H0Z
  M496 512L500 502L486 496L473 510L476 490L481 479L468 478L452 480
  L439 460L451 447L469 443L491 449L496 415L524 400L563 413L594 393L626 411
  L654 438L698 450L721 402L768 379V512Z`

export function encounterMap(source,region,season){
  if(region!==0||![0,2,3].includes(season))return source
  const leaves=foliage(source,'tree',season)
  if(leaves===source)return source
  const map=document.createElement('canvas')
  map.width=source.naturalWidth||source.width
  map.height=source.naturalHeight||source.height
  const ctx=map.getContext('2d')
  ctx.drawImage(source,0,0)
  ctx.scale(map.width/768,map.height/512)
  ctx.clip(new Path2D(crowns))
  ctx.drawImage(leaves,0,0,768,512)
  return map
}
