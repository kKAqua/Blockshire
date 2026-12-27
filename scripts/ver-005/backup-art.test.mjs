import test from 'node:test'
import assert from 'node:assert/strict'
import {crc32,deflateSync,inflateSync} from 'node:zlib'
import {characterFiles,checkPNG} from './backup-art.mjs'

const prefix='data:image/svg+xml;base64,'
const encode=text=>prefix+Buffer.from(text).toString('base64')
const art='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#a6e3e1"/><path fill="#110a17" d="M480 64H608V96H480ZM320 96H352V128H320Z"/><path fill="#000000" d="M0 0H32V32H0ZM992 992H1024V1024H992Z"/></svg>'

test('Studio SVG is byte-preserved and the PNG uses exact half-open pixel edges',()=>{
  const {svg,png}=characterFiles(encode(art))
  assert.deepEqual(svg,Buffer.from(art))
  const before=Buffer.from(png)
  assert.equal(checkPNG(png),png)
  assert.deepEqual(png,before)
  assert.equal(png.readUInt32BE(16),1024)
  assert.equal(png.readUInt32BE(20),1024)
  assert.deepEqual([...png.subarray(24,29)],[8,3,0,0,0])
  const chunks={}
  for(let pos=8;pos<png.length;) {
    const end=pos+8+png.readUInt32BE(pos)
    chunks[png.toString('latin1',pos+4,pos+8)]=png.subarray(pos+8,end)
    pos=end+4
  }
  const data=inflateSync(chunks.IDAT)
  const rgb=(x,y)=>chunks.PLTE.readUIntBE(3*data[y*1025+x+1],3)
  for(const [x,y] of [[0,0],[31,31],[992,992],[1023,1023]]) assert.equal(rgb(x,y),0)
  for(const [x,y] of [[480,64],[607,95],[320,96],[351,127]]) assert.equal(rgb(x,y),0x110a17)
  for(const [x,y] of [[32,0],[479,64],[608,95],[607,96],[351,128],[991,1023]]) assert.equal(rgb(x,y),0xa6e3e1)
})

test('the parser accepts only the fixed Studio grammar and canonical data URI',()=>{
  for(const input of [undefined,null,{},art,'https://example.invalid/a.svg',encode(art)+'\n',
    encode(art)+'=',prefix+'!'+encode(art).slice(prefix.length),encode(' '.repeat(45057)),
    encode(art.replace('1024','8192')),encode(art.replace('crispEdges','auto')),
    encode(art.replace('#a6e3e1','url(#a)')),encode(art.replace('H480Z','H481Z')),
    encode(art.replace('V96H','V64H')),encode(art.replace('H608V','H1025V')),
    encode(art.replace('M320 96','M320 95').replace('H352V128','H510V128')),
    encode(art.replace('M480','M0480')),encode(art.replace('fill="#110a17"','fill="#110a17" onload="x"')),
    encode(art.replace('</svg>','<script>alert(1)</script></svg>')),
    encode(art.replace('</svg>','<image href="x"/></svg>')),
    encode(art.replace('</svg>','<!-- hidden --></svg>')),encode(art+'\0'),
    encode(art.replace('M480','\u00cd480')),encode(art.slice(0,-1))])
    assert.throws(()=>characterFiles(input))
})

// Build tiny valid-CRC samples to exercise content checks independently of CRC.
function part(name,data=[]) {
  const body=Buffer.concat([Buffer.from(name),Buffer.from(data)])
  const chunk=Buffer.alloc(body.length+8)
  chunk.writeUInt32BE(body.length-4)
  body.copy(chunk,4)
  chunk.writeUInt32BE(crc32(body),body.length+4)
  return chunk
}
const signature=Buffer.from('89504e470d0a1a0a','hex')
function head(size=1,mode=2,depth=8,interlace=0) {
  const b=Buffer.from([0,0,0,0,0,0,0,1,depth,mode,0,0,interlace])
  b.writeUInt32BE(size)
  return part('IHDR',b)
}
const payload=deflateSync(Buffer.from([0,3,4,5]))
const data=part('IDAT',payload), end=part('IEND')
const file=(...chunks)=>Buffer.concat([signature,...chunks])
test('PNG accepts multiple consecutive data chunks, transparency and an Adam7 frame',()=>{
  const start=part('IDAT',payload.subarray(0,4)), last=part('IDAT',payload.subarray(4))
  for(const png of [file(head(),start,last,end),file(head(1,2,8,1),data,end),
    file(head(1,3,4),part('PLTE',[3,2,1]),part('tRNS',[128]),part('IDAT',deflateSync(Buffer.from([0,0]))),end)])
    assert.equal(checkPNG(png),png)
})

test('PNG rejects non-images, truncation, damage, malformed streams and oversized images',()=>{
  const badCRC=Buffer.from(data)
  badCRC[8]^=1
  const png=file(head(),data,end)
  const oversized=Buffer.alloc(8*1024*1024+1)
  png.copy(oversized)
  const compressed=raw=>part('IDAT',deflateSync(Buffer.from(raw)))
  for(const bad of [null,'PNG',Buffer.from('<html>missing</html>'),png.subarray(0,-1),oversized,
    file(head(),badCRC,end),file(head(),data),file(head(),end),file(head(),data,end,end),
    file(head(),head(),data,end),file(head(),data,part('tEXt'),data,end),file(head(),data,part('IEND',[0])),
    file(head(),part('ABCD'),data,end),file(head(4097),data,end),file(head(0),data,end),
    file(head(1,3),data,end),file(head(1,6,1),data,end),file(head(1,2,8,2),data,end),
    file(head(),part('IDAT',payload.subarray(0,-1)),end),file(head(),data,data,end),
    file(head(),compressed([0,1,2]),end),file(head(),compressed([5,1,2,3]),end),
    file(head(),compressed(Buffer.alloc(1<<20)),end)]) assert.throws(()=>checkPNG(bad))
})
