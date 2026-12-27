// Build the on-chain Genesis portrait atlas from the assembled player and Studio.
// No PNG, browser canvas, network or service is required. Run after stage.mjs.
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const N = 32*35, EYE = 384, DYE = 400, INDIRECT = 192
const rgb = c => Number.parseInt(c.slice(1),16)
const u24 = n => { assert(n>=0 && n<16777216); return [n>>16,n>>8&255,n&255] }
const special = [0x817895,0x372944,0xf2c05b,0xe5e4e0,0xd4f6ff,0x724546,0xb55170]
const probes = [0x164cb2,0xf7678d,0x120006,0xeff2f4,...special]
// Percent and RGB target. Each entry comes from the active Studio ramps in
// human.mjs, features.mjs, cuts.mjs or beard.mjs. Probes associate masks with
// ramps, including the two old swatches for which the raw art is unmodified.
const mixes = [
  [0,0],[16,0xfff7ff],[26,0xfff7ff],[40,0xfff7ff],[42,0x140921],[23,0x140921],
  [11,0x140921],[32,0x140921],[14,0xfff7ff],[30,0xfff7ff],[22,0xb9a9cf],
  [38,0xcdc3d8],[76,0x292131],[52,0x41303f],[31,0x826e90],[48,0x9d92c1],
  [60,0xded8ef],[64,0x1e0f24],[32,0x3e1f27],[46,0xfff6e2],[13,0xfff1de],
  [25,0xfff1de],[42,0xfff1de],[63,0x1a0d22],[31,0x1a0d22],[30,0xfff1de]
]
const channel = (v,t,k) => Math.floor((v*(100-k)+t*k+50)/100)
function mix(c,[k,target]) {
  const [r,g,b]=u24(c), [x,y,z]=u24(target)
  return channel(r,x,k)*65536+channel(g,y,k)*256+channel(b,z,k)
}
function formula(values,indices) {
  const possible=mixes.filter(f=>indices.every(i=>mix(probes[i],f)===values[i]))
  assert.equal(possible.length,1,'Unrecognized Studio ramp '+values.join(','))
  const [[k,target]]=possible
  return [k,...u24(target)]
}

// Solidity uses integer luminance. At an exact cutoff the JS double precision
// value may fall on the other side. Preserve those RGBs in a sorted lookup.
function roundingCorrections() {
  const out=[]
  for (const [k,target] of mixes) for (const t of u24(target)) for(let v=0;v<256;v++)
    assert.equal(channel(v,t,k),Math.round(v+(t-v)*(k/100)))
  for (const n of [51,53,54,63,183]) for(let r=0;r<256;r++) for(let g=0;g<256;g++) {
    const b=(n*100-30*r-59*g)/11
    if (!Number.isInteger(b)||b<0||b>255) continue
    const value=.3*r+.59*g+.11*b
    if (n===183 ? value>n : value<n) out.push((r<<16)|(g<<8)|b)
  }
  return out.sort((a,b)=>a-b)
}

async function art(root) {
  const load = file => import(pathToFileURL(resolve(root,file)).href)
  const studio = name => load('tools/toolbox/studio/'+name+'.mjs')
  const [{default:published},{paintLook,initialLook},{normalize},{layers,W,H},{colorOf},{fixedPixels}]=await Promise.all([
    load('frontend/ver-005/game/design/published.mjs'),load('frontend/ver-005/game/wardrobe-art.mjs'),
    studio('model'),studio('human'),studio('wardrobe-catalog'),studio('fixed-races')
  ])
  assert(W===32 && H===42)
  const base=published.cast.map(({id},i)=>{
    assert.equal(id,i)
    return normalize(published.catalog.find(c=>c.collection==='GenesisCharacters'&&c.id===i).components)
  })
  assert.equal(base.length,13)
  const zero=fixedPixels(10,'right',0,false)
  // DesignCatalog uses this lower bound to disallow invisible custom robots.
  assert.equal(zero.slice(0,N).filter(Boolean).length,449)
  const first=zero.findIndex(Boolean), stem=first%32+1, dy=(first>>5)-2
  function frame(id,hair,outfit=0,hat=0,dye=probes[0],iris=0) {
    const t={...base[id],outfit,hat}
    if(id!==10) Object.assign(t,{hair,iris},colorOf(dye))
    const L=layers(t,'right',0,false)
    if(id!==10) return L
    // Zero uses the same shoulder and head contacts as wardrobe-art.mjs.
    const clothes=L.outfit.map((c,i)=>((i>>5)>=24+dy&&!L.face[i])?c:null)
    const trim=L.hat.map((c,i)=>{
      const y=(i>>5)-dy
      return y<16&&!(zero[i]&&(y<6||y<10&&i%32===stem))?c:null
    })
    return {zero,outfit:clothes,hat:trim}
  }
  return {frame,initialLook,paintLook,background:published.cast.map(c=>rgb(c.color))}
}

// Tag dye and iris channels on unoccluded masks. An outfit or hat may remove
// pixels but may never create or move a tagged pixel without an explicit rule.
function swatches(frame) {
  const eyes=[], dyes=[]
  function intern(table,row) {
    const i=table.findIndex(v=>v.length===row.length&&v.every((x,j)=>x===row[j]))
    return i<0?table.push(row)-1:i
  }
  function sample(set,name,threshold) {
    const ids=new Uint16Array(N)
    for(let i=0;i<N;i++) {
      const first=set[0][name]?.[i]
      if(!first || set.every(L=>L[name][i]===first)) continue
      const values=set.map(L=>rgb(L[name][i]))
      if (name==='eyes') ids[i]=EYE+intern(eyes,values.flatMap(u24))
      else {
        const row=[threshold,...formula(values,[2]),...formula(values,[0,1]),
          ...formula(values,[3]),...values.slice(4).flatMap(u24)]
        ids[i]=DYE+intern(dyes,row)
      }
    }
    return ids
  }
  const iris=Array.from({length:13},(_,id)=>sample(
    Array.from({length:8},(_,v)=>frame(id,0,0,0,probes[0],v)),'eyes'))
  const hair=Array.from({length:11},(_,h)=>{
    const set=probes.map(c=>frame(0,h,0,0,c))
    const t=h<2?53:h===2?54:h===8?63:51
    return {hair:sample(set,'hair',t),hairBack:sample(set,'hairBack',t)}
  })
  assert(eyes.length<=16 && dyes.length<=112)
  return {eyes,dyes,iris,hair}
}

// All offsets are big-endian absolute byte positions. The eight header words
// are palette, rigs, variants, layer offsets, runs, color rules, rounding
// exceptions and exception count. ID 0 is transparent in the layer stack.
export async function packPortraits(root) {
  const {frame,background}=await art(root)
  const {eyes,dyes,iris,hair}=swatches(frame)
  const palette=new Map(), images=new Map(), variants=new Map()
  const rigs=Buffer.alloc(13*11*16)
  // Retain layer provenance after packing. Equal palette RGBs on the face
  // and a shirt must not change together when a new shirt is registered.
  const tags=Buffer.alloc(rigs.length)
  const slots={outfit:1,underHair:1,hat:2,hair:3,eyes:4,body:5,zero:5,hairBack:6,face:7}
  let maxLayers=0
  function color(c) {
    if (!palette.has(c)) palette.set(c,palette.size+1)
    return palette.get(c)
  }
  function layer(data,tag) {
    const spans=[]
    for(let i=0;i<N;) {
      if (!data[i]) {i++; continue}
      const start=i, id=tag?.[i]||color(data[i])
      do i++
      while (i<N && i-start<16 && data[i]===data[start] && tag?.[i]===tag?.[start])
      spans.push(...u24((start<<13)|((i-start-1)<<9)|id))
    }
    if (!spans.length) return 0
    const key=Buffer.from(spans).toString('hex')
    if(!images.has(key)) images.set(key,images.size+1)
    return images.get(key)
  }
  // Positions, not painted pixels, determine the order in which a later
  // accessory may cover the face. The Grand Robe can suppress the back hair
  // and move the garment in front of the fringe.
  for(let id=0;id<13;id++) for(let h=0;h<(id===10?1:11);h++) {
    const lane=new Map(), order=[]
    for(let v=0;v<72;v++) {
      const L=frame(id,h,Math.floor(v/6),v%6)
      const keys=Object.keys(L)
      let pos=0
      for(const name of keys) {
        const tag=name==='eyes'?iris[id]:hair[h][name]
        const code=layer(L[name],tag)
        // Empty hair (Bald) still has a place for a custom hairstyle.
        if (!code && name!=='hair' && name!=='eyes') continue
        const key=name==='outfit'&&keys.indexOf('hair')>keys.indexOf('outfit')?'underHair':name
        if (!lane.has(key)) {
          order.splice(pos,0,key)
          lane.set(key,Buffer.alloc(72))
        }
        const at=order.indexOf(key)
        assert(at>=pos,'Unexpected Studio layer order '+[id,h,v,name,order])
        pos=at+1
        lane.get(key)[v]=code
      }
    }
    maxLayers=Math.max(maxLayers,order.length)
    assert(order.length<16)
    for(const [i,name] of order.entries()) {
      const values=lane.get(name)
      let code=values[0]
      if (!code || !values.every(b=>b===code)) {
        const key=values.toString('hex')
        if(!variants.has(key)) variants.set(key,INDIRECT+variants.size)
        code=variants.get(key)
      }
      rigs[(id*11+h)*16+i]=code
      tags[(id*11+h)*16+i]=slots[name]??0
    }
  }
  assert(palette.size<304 && images.size<INDIRECT && variants.size<=256-INDIRECT,
    'Portrait format bounds '+[palette.size,images.size,variants.size])
  const header=Buffer.alloc(16), parts=[header]
  let offset=header.length
  function append(index,chunk) {
    header.writeUInt16BE(offset,index*2)
    parts.push(chunk)
    offset+=chunk.length
  }
  const blocks=m=>[...m.keys()].map(x=>Buffer.from(x,'hex'))
  append(0,Buffer.from([0,0,0,...[...palette.keys()].flatMap(c=>u24(rgb(c)))]))
  append(1,rigs)
  append(2,Buffer.concat(blocks(variants)))
  const pointers=Buffer.alloc(2*(images.size+2))
  append(3,pointers)
  let start=offset
  pointers.writeUInt16BE(start,0)
  pointers.writeUInt16BE(start,2)
  const runs=blocks(images)
  runs.forEach((b,i)=>{start+=b.length;pointers.writeUInt16BE(start,(i+2)*2)})
  append(4,Buffer.concat(runs))
  append(5,Buffer.from([...background.flatMap(u24),...eyes.flat(),...Buffer.alloc(24*(16-eyes.length)),
    ...special.flatMap(u24),...dyes.flat()]))
  const corrections=roundingCorrections()
  append(6,Buffer.from(corrections.flatMap(u24)))
  header.writeUInt16BE(corrections.length,14)
  for(let i=0;i<tags.length;i+=2) tags[i>>1]=tags[i]|(tags[i+1]<<4)
  const bytes=Buffer.concat([...parts,tags.subarray(0,tags.length/2)])
  assert(bytes.length<65536)
  return {bytes,stats:{length:bytes.length,layers:images.size,maxLayers,variants:variants.size,
    palette:palette.size,iris:eyes.length,dye:dyes.length,corrections:corrections.length}}
}

// Solidity groups paths by palette ID, including when two slots happen to
// produce the same RGB. Use independently painted Studio colors for the
// expected SVG, with integer boundaries matching the Studio PNG export.
function imageHash(codes,painted,bg) {
  const size=Math.max(32,37-Math.floor(codes.findIndex(Boolean)/32))
  const left=Math.floor((size-32)/2)
  const edge=i=>Math.floor((2048*i+size)/(2*size))
  const hex=c=>c.toString(16).padStart(6,'0')
  const paths=new Array(512), ink=new Int32Array(512)
  for(let y=0;y<35;y++) {
    const row=y+size-35
    if(row<0) continue
    for(let x=0;x<32;) {
      const start=x++, i=32*y+start, id=codes[i]
      if(!id) continue
      while(x<32 && codes[y*32+x]===id) x++
      const a=edge(left+start)
      ink[id]=painted[i]
      paths[id]=(paths[id]??'')+'M'+a+' '+edge(row)+'H'+edge(left+x)+'V'+edge(row+1)+'H'+a+'Z'
    }
  }
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#'+hex(bg)+'"/>'
  paths.forEach((d,id)=>{svg+='<path fill="#'+hex(ink[id])+'" d="'+d+'"/>'})
  const image='data:image/svg+xml;base64,'+Buffer.from(svg+'</svg>').toString('base64')
  return '0x'+createHash('sha256').update(image).digest('hex')
}

export async function portraitFixtures(root,bytes) {
  return (await verifyPortraits(root,bytes,{fixturesOnly:true})).fixtures
}

// Independent format reader for build checks. Compare the complete 32 x 35
// source grid before scaling or cropping, including transparent border cells.
export async function verifyPortraits(root,bytes,{fixturesOnly=false}={}) {
  const {paintLook,initialLook,background}=await art(root)
  const word=p=>bytes.readUInt16BE(p), tri=p=>bytes.readUIntBE(p,3)
  const [palette,rigs,variants,offsets,,colors,corrections,count]=Array.from({length:8},(_,i)=>word(2*i))
  const edges=new Set(Array.from({length:count},(_,i)=>tri(corrections+3*i)))
  assert.deepEqual([...edges],roundingCorrections())
  const preset=Array.from({length:7},(_,i)=>tri(colors+423+3*i))
  function lookup(code,dye,iris) {
    if(code<EYE) return tri(palette+3*code)
    if(code<DYE) return tri(colors+39+3*((code-EYE)*8+iris-1))
    const p=colors+444+34*(code-DYE), j=preset.indexOf(dye)
    if(j>=0) return tri(p+13+3*j)
    const [r,g,b]=u24(dye), l=30*r+59*g+11*b, low=100*bytes[p]
    const band=l<low || (l===low && edges.has(dye))?0:
      l>18300 || (l===18300 && edges.has(dye))?2:1
    const m=p+1+4*band
    return mix(dye,[bytes[m],tri(m+1)])
  }
  const target=new Int32Array(N), actual=new Uint16Array(N), active=new Int32Array(512)
  const fixtures=[]
  const context={fillRect(x,y){ if(y<35) target[y*32+x]=rgb(this.fillStyle) }}
  const canvas={getContext:()=>context}
  let checked=0
  function compare(id,look,save=false) {
    const {hair,outfit,headwear,dye,iris}=look
    target.fill(-1)
    actual.fill(0)
    active.fill(-1)
    paintLook(canvas,id,look,'right',0,false)
    const pos=rigs+(id*11+Math.max(0,hair-1))*16
    for(let j=0;j<16;j++) {
      let layer=bytes[pos+j]
      if(!layer) break
      if(layer>=INDIRECT) layer=bytes[variants+(layer-INDIRECT)*72+outfit*6+headwear]
      if(!layer) continue
      const end=word(offsets+2*layer+2)
      for(let p=word(offsets+2*layer);p<end;p+=3) {
        const span=tri(p), start=span>>>13, length=(span>>>9&15)+1, code=span&511
        if(active[code]===-1) active[code]=lookup(code,dye,iris)
        actual.fill(code,start,start+length)
      }
    }
    for(let i=0;i<N;i++) if(active[actual[i]]!==target[i])
      throw Error('Studio pixel mismatch '+JSON.stringify({id,look,i,expected:target[i],actual:active[actual[i]]}))
    if(save) fixtures.push({rig:id,outfit,hat:headwear,hair,dye,iris,sha256:imageHash(actual,target,background[id])})
    checked++
  }
  for(let id=0;id<13;id++) {
    assert.equal(tri(colors+id*3),background[id])
    const look=initialLook(id)
    compare(id,look,true)
    if(fixturesOnly) continue
    if(id!==10) for(let iris=1;iris<=8;iris++) compare(id,{...look,iris})
    for(let h=0;h<(id===10?1:11);h++) for(let v=0;v<72;v++) {
      const seed=(id*11+h)*72+v+1
      const face=id===10?{}:{hair:h+1,iris:1+seed%8,dye:Math.imul(seed,0x5989d7)&0xffffff}
      compare(id,{...look,...face,outfit:Math.floor(v/6),headwear:v%6})
    }
  }
  const save=(id,patch)=>compare(id,{...initialLook(id),...patch},true)
  save(0,{outfit:2})
  save(0,{outfit:2,dye:0x43ed12})
  save(0,{headwear:1})
  save(0,{hair:7,iris:8,dye:0x724546})
  save(11,{outfit:2})
  save(10,{outfit:2,headwear:3})
  save(12,{outfit:5,hair:9,dye:0})
  save(5,{outfit:0,hair:2,dye:0xffffff,headwear:0})
  save(7,{outfit:7,hair:10,dye:0xd4f6ff,headwear:5,iris:4})
  for(const [limit,hair] of [[51,4],[53,2],[54,3],[63,9],[183,1]]) {
    const dye=[...edges].find(c=>{
      const [r,g,b]=u24(c)
      return 30*r+59*g+11*b===100*limit
    })
    assert.notEqual(dye,undefined)
    save(0,{hair,dye,headwear:0})
  }
  // Exercise every JS cutoff discrepancy on every style, as well as ink,
  // white, gold, frost and other palette overrides. Keep the head uncovered.
  if(!fixturesOnly) for(let hair=1;hair<=11;hair++) for(const dye of [0,0xffffff,...probes,...edges])
    compare(0,{outfit:0,headwear:0,hair,dye,iris:1})
  return {checked,pixels:checked*N,fixtures}
}
