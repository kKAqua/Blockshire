// Genesis I art snapshot, shared Studio rig. No DOM, canvas or external encoder.
import {W,H,ground} from './human.mjs'
import {normalize} from './model.mjs'
import {layout,frameFor} from './export.mjs'

// The right-facing idle cel is the NFT pose regardless of the preview's
// orientation or clock. Leave two clear rows above the highest accessory.
export function portrait(t,backgroundHex='#29484a',token=null){
  if(typeof backgroundHex!=='string'||!/^#?[0-9a-f]{6}$/i.test(backgroundHex))
    throw new TypeError('Invalid portrait color')
  const source=frameFor(t,'right',0,false,token)
  const hip=35, crown=Math.floor(source.findIndex(Boolean)/W)
  const size=Math.max(W,hip+2-crown)
  const pixels=Array(size*size).fill('#'+backgroundHex.replace(/^#/,''))
  const left=Math.floor((size-W)/2), top=size-hip
  source.forEach((color,k)=>{
    if(color&&k<W*hip)pixels[(top+Math.floor(k/W))*size+left+k%W]=color
  })
  return {size,pixels}
}

const checksumTable=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)
  return n
})
function chunk(name,data){
  const bytes=new Uint8Array(data.length+12)
  const view=new DataView(bytes.buffer)
  view.setUint32(0,data.length)
  for(let i=0;i<4;i++)bytes[i+4]=name.charCodeAt(i)
  bytes.set(data,8)
  let crc=0xffffffff
  for(let i=4;i<data.length+8;i++)crc=(crc>>>8)^checksumTable[(crc^bytes[i])&255]
  view.setUint32(data.length+8,crc^0xffffffff)
  return bytes
}

// Filter type 0 is already present as the first zero byte of each row.
// Sheets use truecolor alpha since some idle strips exceed 256 colors.
async function png(width,height,scanlines,palette){
  const header=new Uint8Array(13)
  const view=new DataView(header.buffer)
  view.setUint32(0,width)
  view.setUint32(4,height)
  header[8]=8
  header[9]=palette?3:6
  const chunks=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',header)]
  if(palette)chunks.push(chunk('PLTE',Uint8Array.from(palette)))
  const stream=new Response(scanlines).body.pipeThrough(new CompressionStream('deflate'))
  const compressed=await new Response(stream).arrayBuffer()
  chunks.push(chunk('IDAT',new Uint8Array(compressed)),chunk('IEND',new Uint8Array()))
  const result=new Uint8Array(chunks.reduce((n,part)=>n+part.length,0))
  let offset=0
  for(const part of chunks){result.set(part,offset);offset+=part.length}
  return result
}

export function portraitPng({size,pixels}){
  const width=1024,stride=width+1
  const indices=new Map(),palette=[]
  const bytes=new Uint8Array(width*stride)
  // Round shared edges once to keep the outlines sharp on a non-divisor grid.
  const edge=Array.from({length:size+1},(_,i)=>Math.round(i*width/size))
  for(let y=0;y<size;y++){
    const start=edge[y]*stride
    for(let x=0;x<size;x++){
      const rgb=parseInt(pixels[y*size+x].slice(1),16)
      if(!indices.has(rgb)){
        if(indices.size===256)throw new RangeError('Too many portrait colors')
        indices.set(rgb,indices.size)
        palette.push(rgb>>>16,(rgb>>>8)&255,rgb&255)
      }
      bytes.fill(indices.get(rgb),start+1+edge[x],start+1+edge[x+1])
    }
    for(let j=edge[y]+1;j<edge[y+1];j++)bytes.copyWithin(j*stride,start,start+stride)
  }
  return png(width,width,bytes,palette)
}

function sheetPng(t,{width,height,cells},token){
  const stride=width*4+1
  const bytes=new Uint8Array(stride*height)
  for(const {dir,phase,walk,x,y} of cells){
    frameFor(t,dir,phase,walk,token).forEach((color,k)=>{
      if(!color)return
      const offset=(y+Math.floor(k/W))*stride+1+4*(x+k%W)
      const rgb=parseInt(color.slice(1),16)
      bytes[offset]=rgb>>>16
      bytes[offset+1]=rgb>>>8
      bytes[offset+2]=rgb
      bytes[offset+3]=255
    })
  }
  return png(width,height,bytes)
}

export async function renderSnapshot(t,backgroundHex,timing,token=null){
  const selection=token?.fixed?{}:normalize(t)
  const grid=layout(selection,timing)
  const [image,sheet]=await Promise.all([
    portraitPng(portrait(selection,backgroundHex,token)),
    sheetPng(selection,grid,token)
  ])
  const {width,height,rows,animations}=grid
  return {
    portrait:image,sheet,
    layout:{width,height,cell:[W,H],anchor:[W/2,ground],rows,
      columns:['idle-0','idle-1',...Array.from({length:8},(_,i)=>'walk-'+i)],
      animations}
  }
}

// The editor uses a transparent, native-resolution front icon beside the
// square token image. Render it from the same cel as the exported sheet.
export function frontIcon(components,token){
  const selection=token.fixed?{}:normalize(components)
  return sheetPng(selection,{width:W,height:H,cells:[{dir:'front',phase:0,walk:false,x:0,y:0}]},token)
}
