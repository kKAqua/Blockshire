import {designs} from './genesis-data.mjs'
export const roster=globalThis.BS?.studio&&globalThis.BS?.cast||designs

export function portrait(id){return roster[id].portrait}

export function loadCast(load){
  return Promise.all(roster.map(async({sheet,width,height})=>{
    const image=await load(sheet)
    if(image.naturalWidth!==width||image.naturalHeight!==height){
      throw new Error('Unexpected Genesis sheet dimensions: '+sheet)
    }
    return image
  }))
}

// Position and stride are in scene coordinates; time is in seconds.
// The transparent upper margin of Zero is part of its native 40×58 cell.
// Anchor all sprites at the soles, preserving a common pixel pitch.
export function drawGenesis(ctx,images,id,{x,y,face='front',walk=false,stride=0},time,scale=1,reduced=false,shadow=true){
  const {cell:[w,h],anchor:[ax,ay],clips}=roster[id]
  const clip=clips[face+(walk&&!reduced?'-walk':'-idle')]
  const phase=reduced?0:(clip.distance?stride/scale:time*1000)%clip.length
  const [sx,sy]=clip.stops.find(stop=>phase<stop[2])??clip.stops[0]
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.translate(Math.round(x),Math.round(y))
  ctx.scale(scale,scale)
  if(shadow){
    ctx.fillStyle='#22172d4d'
    ctx.beginPath()
    ctx.ellipse(0,0,11,3.3,0,0,2*Math.PI)
    ctx.fill()
  }
  ctx.drawImage(images[id],sx,sy,w,h,-ax,-ay,w,h)
  ctx.restore()
}
