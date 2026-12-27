// Offline verification and conversion for repository backups. Never load an
// SVG in a DOM, execute XML, or request a resource mentioned in a document.
import {crc32,deflateSync,inflateSync} from 'node:zlib'

const magic=Buffer.from('89504e470d0a1a0a','hex')
const prefix='data:image/svg+xml;base64,'
const header='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#'
const side=1024, svgLimit=45056
function requireArt(valid,reason) {
  if(!valid) throw Error('Backup image rejected: '+reason)
}

function chunk(type,body=Buffer.alloc(0)) {
  const out=Buffer.alloc(body.length+12)
  out.writeUInt32BE(body.length)
  out.write(type,4,'latin1')
  body.copy(out,8)
  out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4)
  return out
}

// The contract emits opaque, non-overlapping, axis-aligned runs with integer
// boundaries. The top-left pixel of each run is included, the end is excluded.
// Reindex in raster order to reproduce Studio's compact 8-bit indexed PNG.
function indexedPNG(grid,colors) {
  const indices=new Map(), palette=[]
  const pixels=Buffer.alloc(side*(side+1))
  for(let y=0;y<side;y++) {
    let from=y*side
    const end=from+side
    while(from<end) {
      const code=grid[from], c=colors[code]
      if(!indices.has(c)) {
        requireArt(indices.size<256,'too many Studio colors')
        indices.set(c,indices.size)
        palette.push(c>>>16,(c>>>8)&255,c&255)
      }
      let to=from+1
      while(to<end && grid[to]===code) to++
      pixels.fill(indices.get(c),from+y+1,to+y+1)
      from=to
    }
  }
  const ihdr=Buffer.alloc(13)
  ihdr.writeUInt32BE(side,0)
  ihdr.writeUInt32BE(side,4)
  ihdr[8]=8
  ihdr[9]=3
  return Buffer.concat([magic,chunk('IHDR',ihdr),chunk('PLTE',Buffer.from(palette)),
    chunk('IDAT',deflateSync(pixels)),chunk('IEND')])
}

export function characterFiles(image) {
  requireArt(typeof image==='string' && image.startsWith(prefix) &&
    image.length<=prefix.length+4*Math.ceil(svgLimit/3),'expected a bounded Studio SVG data URI')
  const payload=image.slice(prefix.length), svg=Buffer.from(payload,'base64')
  requireArt(svg.length<=svgLimit && svg.toString('base64')===payload,'noncanonical SVG encoding')
  // latin1 is 1:1. The grammar below accepts ASCII only, without discarding
  // high bits, normalizing Unicode, or tolerating bytes after the closing tag.
  const text=svg.toString('latin1')
  requireArt(text.startsWith(header),'unexpected SVG header')
  let pos=header.length
  function consume(pattern) {
    pattern.lastIndex=pos
    const match=pattern.exec(text)
    requireArt(match,'unexpected SVG content at byte '+pos)
    pos=pattern.lastIndex
    return match
  }
  const colors=[parseInt(consume(/([0-9a-f]{6})"\/>/y)[1],16)]
  const grid=new Uint16Array(side*side)
  const run=/M(0|[1-9]\d{0,3}) (0|[1-9]\d{0,3})H(0|[1-9]\d{0,3})V(0|[1-9]\d{0,3})H(0|[1-9]\d{0,3})Z/y
  let count=0
  while(text.startsWith('<path',pos)) {
    requireArt(colors.length<=511,'too many paths')
    const color=parseInt(consume(/<path fill="#([0-9a-f]{6})" d="/y)[1],16)
    const code=colors.push(color)-1
    let next=0
    do {
      const [,a,b,c,d,e]=consume(run)
      const x=Number(a), y=Number(b), right=Number(c), bottom=Number(d)
      requireArt(++count<=1120 && a===e && x<right && y<bottom &&
        right<=side && bottom<=side && y*side+x>=next,'invalid Studio run')
      next=y*side+right
      for(let row=y;row<bottom;row++) {
        const end=row*side+right
        for(let i=row*side+x;i<end;i++) {
          requireArt(!grid[i],'overlapping Studio runs')
          grid[i]=code
        }
      }
    } while(text[pos]==='M')
    consume(/"\/>/y)
  }
  requireArt(count>0 && text.slice(pos)==='</svg>','invalid SVG ending')
  return {svg,png:indexedPNG(grid,colors)}
}

const depths=new Map([[0,[1,2,4,8,16]],[2,[8,16]],[3,[1,2,4,8]],[4,[8,16]],[6,[8,16]]])
const samples=[1,0,3,1,2,0,4]
const adam7=[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]]
function scanlines(header) {
  const width=header.readUInt32BE(0),height=header.readUInt32BE(4)
  const depth=header[8],mode=header[9],interlace=header[12]
  requireArt(width>0 && width<=4096 && height>0 && height<=4096,'PNG dimensions')
  requireArt(depths.get(mode)?.includes(depth) && !header[10] && !header[11] &&
    interlace<=1,'PNG format')
  const passes=[]
  for(const [x,y,dx,dy] of interlace?adam7:[[0,0,1,1]]) {
    if(width<=x || height<=y) continue
    const size=Math.ceil((width-x)/dx)
    passes.push({rows:Math.ceil((height-y)/dy),stride:1+Math.ceil(size*depth*samples[mode]/8)})
  }
  return {mode,depth,passes}
}

// Validate the complete PNG container and compressed image stream, keeping
// the original bytes untouched. No ancillary text or profiles are inflated.
export function checkPNG(buffer) {
  requireArt(Buffer.isBuffer(buffer) && buffer.length<=8*1024*1024 &&
    buffer.subarray(0,8).equals(magic),'PNG signature or size')
  let pos=8, header, palette=0, transparency=false, dataEnded=false, ended=false
  const parts=[]
  while(pos<buffer.length) {
    requireArt(pos+12<=buffer.length,'truncated PNG chunk')
    const n=buffer.readUInt32BE(pos), end=pos+8+n
    requireArt(end+4<=buffer.length,'invalid PNG chunk length')
    const type=buffer.toString('latin1',pos+4,pos+8), body=buffer.subarray(pos+8,end)
    requireArt(/^[a-zA-Z]{2}[A-Z][a-zA-Z]$/.test(type) &&
      crc32(buffer.subarray(pos+4,end))===buffer.readUInt32BE(end),'PNG chunk type or CRC')
    requireArt(header || type==='IHDR','missing PNG header')
    if(parts.length && type!=='IDAT') dataEnded=true
    pos=end+4
    if(type==='IHDR') {
      requireArt(!header && n===13,'invalid PNG header')
      header=scanlines(body)
    } else if(type==='PLTE') {
      requireArt(!palette && !parts.length && !transparency && ![0,4].includes(header.mode) &&
        n>0 && n<=768 && n%3===0 && (header.mode!==3 || n/3<=2**header.depth),'invalid PNG palette')
      palette=n/3
    } else if(type==='tRNS') {
      requireArt(!transparency && !parts.length && (header.mode===3 ? n>0 && n<=palette :
        header.mode===0 ? n===2 : header.mode===2 && n===6),'invalid PNG transparency')
      transparency=true
    } else if(type==='IDAT') {
      requireArt(!dataEnded && (header.mode!==3 || palette>0),'invalid PNG data order')
      parts.push(body)
    } else if(type==='IEND') {
      requireArt(!n && parts.length && pos===buffer.length,'invalid PNG end')
      ended=true
    } else requireArt(/^[a-z]/.test(type),'unknown critical PNG chunk')
  }
  requireArt(ended,'missing PNG end')
  const expected=header.passes.reduce((sum,{rows,stride})=>sum+rows*stride,0)
  const data=Buffer.concat(parts)
  const decoded=inflateSync(data,{info:true,maxOutputLength:expected})
  requireArt(decoded.buffer.length===expected && decoded.engine.bytesWritten===data.length,'PNG image length')
  let row=0
  for(const {rows,stride} of header.passes)
    for(let y=0;y<rows;y++,row+=stride) requireArt(decoded.buffer[row]<5,'invalid PNG filter')
  return buffer
}
