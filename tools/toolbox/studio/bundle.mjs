// One Studio token per deterministic ZIP32. Stored entries, UTF-8 flat names,
// Jan 1 1980 at midnight (the earliest DOS date), no extra fields or comments.
const utf8=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)
  return n
})
function crc32(data){
  let c=0xffffffff
  for(let i=0;i<data.length;i++)c=(c>>>8)^crcTable[(c^data[i])&255]
  return (c^0xffffffff)>>>0
}
function check(ok){if(!ok)throw new TypeError('Invalid Studio ZIP')}
function safeName(name){
  check(name && name===name.trim() && !/[\/\\:\x00-\x1f\x7f]/.test(name) &&
        !name.endsWith('.') && !Object.hasOwn(Object.prototype,name) && name!=='prototype')
  const bytes=utf8.encode(name)
  check(bytes.length<=255 && decoder.decode(bytes)===name)
  return bytes
}

export function packFiles(files){
  check(files && [Object.prototype,null].includes(Object.getPrototypeOf(files)))
  const keys=Object.keys(files)
  check(keys.length>=1 && keys.length<=4)
  let local=0, central=0
  const entries=keys.map(key=>{
    const name=safeName(key),data=files[key]
    check(data instanceof Uint8Array)
    local+=30+name.length+data.length
    central+=46+name.length
    return {name,data}
  })
  check(local+central+22<0xffffffff)
  const out=new Uint8Array(local+central+22),v=new DataView(out.buffer)
  const u16=(p,n)=>v.setUint16(p,n,true),u32=(p,n)=>v.setUint32(p,n,true)
  let pos=0,dir=local
  for(const {name,data} of entries){
    u32(pos,0x04034b50)
    u16(pos+4,20)
    u16(pos+6,0x0800)
    u16(pos+12,33)
    u32(pos+14,crc32(data))
    u32(pos+18,data.length)
    u32(pos+22,data.length)
    u16(pos+26,name.length)
    out.set(name,pos+30)
    out.set(data,pos+30+name.length)
    u32(dir,0x02014b50)
    u16(dir+4,20)
    out.set(out.subarray(pos+4,pos+30),dir+6)
    u32(dir+42,pos)
    out.set(name,dir+46)
    pos+=30+name.length+data.length
    dir+=46+name.length
  }
  u32(dir,0x06054b50)
  u16(dir+8,entries.length)
  u16(dir+10,entries.length)
  u32(dir+12,central)
  u32(dir+16,local)
  return out
}

// Accept only the exact format above. Repacking the bounded, uncompressed
// slices checks every CRC, size, path, offset and duplicate header in one pass.
export function unpackFiles(bytes){
  check(bytes instanceof Uint8Array && bytes.length>=22)
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const end=bytes.length-22,count=v.getUint16(end+10,true)
  check(v.getUint32(end,true)===0x06054b50 && count>=1 && count<=4)
  const files={}
  let pos=0
  for(let i=0;i<count;i++){
    check(pos+30<=end && v.getUint32(pos,true)===0x04034b50 && v.getUint16(pos+8,true)===0)
    const size=v.getUint32(pos+18,true),n=v.getUint16(pos+26,true)
    const start=pos+30+n
    check(n>=1 && n<=255 && start+size<=end)
    const name=decoder.decode(bytes.subarray(pos+30,start))
    safeName(name)
    check(!Object.hasOwn(files,name))
    files[name]=bytes.subarray(start,start+size)
    pos=start+size
  }
  const expected=packFiles(files)
  check(expected.length===bytes.length)
  for(let i=0;i<bytes.length;i++)check(expected[i]===bytes[i])
  for(const key of Object.keys(files))files[key]=new Uint8Array(files[key])
  return files
}
