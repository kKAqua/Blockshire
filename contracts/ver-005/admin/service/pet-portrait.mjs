import {promisify} from 'node:util'
import {crc32,deflate} from 'node:zlib'
import {cell,pixels} from '../../../../tools/toolbox/pet-motion.mjs'
import {size,petBackground,bounds,layer} from '../../../../tools/toolbox/studio/house-model.mjs'
import {parsePixels,texture} from '../../../../frontend/ver-005/game/catalog-definitions.mjs'
import {sparkle} from '../../../../frontend/ver-005/game/pet-profile.mjs'

const compress = promisify(deflate)
const pixelValue = hex => parseInt(hex.slice(1),16)
const background = pixelValue(petBackground)
const channels = rgb => [rgb>>>16,(rgb>>>8)&255,rgb&255]
const shadows = [.33,.36,.54], highlights = [255,246,218]

// The same per-channel transform as pet-profile.tinted, applied to a tiny
// palette instead of a browser canvas. Tests compare against that function.
function tint(value,tones) {
  const color = new Uint8ClampedArray(channels(value))
  const light = (color[0]*.3+color[1]*.59+color[2]*.11)/255
  if (light < .14 || light > .94) return value
  for (let i=0; i<3; i++) {
    const target = tones[i], shadow = shadows[i]
    const shade = light < .63 ? target*(shadow+(1-shadow)*(light-.14)/.49)
      : target+(highlights[i]-target)*((light-.63)/.37)**1.5
    color[i] = color[i]*.14+shade*.86
  }
  return (color[0]<<16) | (color[1]<<8) | color[2]
}

function frameFor(design,rgb,shimmer,recipe) {
  const tones = channels(rgb), palette = new Map()
  const source = pixels(design,'front','idle',0)
  const frame = source.map(hex=>{
    if (!hex) return background
    if (!palette.has(hex)) {
      const value = pixelValue(hex)
      palette.set(hex,rgb ? tint(value,tones) : value)
    }
    return palette.get(hex)
  })
  // The player's shared texture transform acts on the tinted silhouette.
  // Keep transparency through this step. The blue border is not a coat.
  if (recipe !== '0x') {
    const rgba = new Uint8ClampedArray(4*frame.length)
    for (let i=0; i<frame.length; i++) {
      if (source[i]) rgba.set([...channels(frame[i]),255],4*i)
    }
    texture(rgba,cell,cell,parsePixels(recipe))
    for (let i=0; i<frame.length; i++) {
      const p = i*4
      frame[i] = rgba[p+3] ? (rgba[p]<<16)|(rgba[p+1]<<8)|rgba[p+2] : background
    }
  }
  if (shimmer) {
    // Freeze the Studio mutation preview at t=0 so each URL is reproducible.
    sparkle({
      save(){}, restore(){},
      fillRect(x,y,w,h) {
        for (let j=Math.max(0,y); j<Math.min(y+h,cell); j++)
          frame.fill(pixelValue(this.fillStyle),j*cell+Math.max(0,x),j*cell+Math.min(x+w,cell))
      }
    },0,cell/2,cell/2,cell)
  }
  return frame
}

// Genesis Studio composition from pet-release.mjs. Scale the approved
// front cel with nearest-neighbor sampling and preserve its blue border.
const {w} = bounds({...layer('source','Pet portrait'),zoom:82},{naturalWidth:cell,naturalHeight:cell})
const map = Array.from({length:size},(_,x)=>Math.floor((x-(size-w)/2+.5)*cell/w))

function chunk(tag,data=Buffer.alloc(0)) {
  const result = Buffer.alloc(data.length+12)
  result.writeUInt32BE(data.length)
  result.write(tag,4,'ascii')
  data.copy(result,8)
  result.writeUInt32BE(crc32(result.subarray(4,-4)),result.length-4)
  return result
}

export async function renderPet(design,rgb,shimmer,recipe='0x') {
  if (!Number.isInteger(design) || design<1 || design>15 || !Number.isInteger(rgb)
    || rgb<0 || rgb>0xffffff || typeof shimmer!=='boolean') throw new RangeError('Invalid pet appearance')
  const frame = frameFor(design,rgb,shimmer,recipe)
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size,0)
  header.writeUInt32BE(size,4)
  header[8] = 8
  header[9] = 2
  const stride = 1+3*size, rows = Buffer.alloc(size*stride)
  for (let y=0; y<size; y++) {
    const srcY = map[y], offset = y*stride
    if (y && srcY===map[y-1]) {
      rows.copyWithin(offset,offset-stride,offset)
      continue
    }
    for (let x=0; x<size; x++) {
      const srcX = map[x]
      const color = srcX<0 || srcY<0 || srcX>=cell || srcY>=cell ? background : frame[srcY*cell+srcX]
      rows.writeUIntBE(color,offset+1+3*x,3)
    }
  }
  const data = await compress(rows,{level:9})
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',data),chunk('IEND')])
}
