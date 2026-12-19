// The live card and archive share the same right-facing crop as Human and Elf.
// Earlier finalized images are served from their own immutable bundles.
import {portrait,portraitPng} from './snapshot.mjs'
function fixedPortrait(id,hex){
  return portrait(null,hex,{fixed:true,id})
}
export async function fixedArt(id,hex){
  return portraitPng(fixedPortrait(id,hex))
}
export function drawFixed(canvas,id,hex){
  const {size,pixels}=fixedPortrait(id,hex)
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')
  pixels.forEach((color,k)=>{
    ctx.fillStyle=color
    ctx.fillRect(k%size,Math.floor(k/size),1,1)
  })
}
