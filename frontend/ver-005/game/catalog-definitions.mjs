// Immutable recipes are indexed by slot, never by their position in the UI.
// Keep the 64-bit series/design keys as decimal strings, including in practice.
export const originals=[0,11,5,11,8,64]
const check=ok=>{if(!ok)throw RangeError('Invalid design catalog entry.')}
const key=(kind,id)=>kind+':'+id
let entries=new Map()
const listeners=new Set()
export const getDesign=(kind,id)=>entries.get(key(kind,id))
export const registered=kind=>[...entries.values()].filter(row=>row.kind===kind)
export const baseSlot=(kind,id)=>getDesign(kind,id)?.base??Number(id)
export const validSlot=(kind,id)=>Number.isInteger(id)&&id>=0&&(id<=originals[kind]||!!getDesign(kind,id))
export function onDesigns(fn){
  listeners.add(fn)
  fn()
  return ()=>listeners.delete(fn)
}

// Same byte format and bounds as DesignCatalog._validate. A transparent
// drawing has no palette, and only explicit opaque pixels. Colors are RGB24.
export function parsePixels(pixels){
  const pairs=new Map(),edits=[],colors=new Set()
  if(pixels==='0x')return {clear:false,pairs,edits}
  check(typeof pixels==='string'&&pixels.length<=5316&&/^0x(?:[\da-fA-F]{2})+$/.test(pixels))
  const hex=pixels.slice(2).toLowerCase(),byte=parseInt(hex.slice(0,2),16)
  const clear=!!(byte&128),n=byte&127,offset=2+n*12
  check(n<=16&&(!clear||!n)&&hex.length>=offset&&hex.length>2&&
    (hex.length-offset)%10===0&&hex.length-offset<=5120)
  for(let i=2;i<offset;i+=12){
    const source='#'+hex.slice(i,i+6),target='#'+hex.slice(i+6,i+12)
    check(source!==target&&!pairs.has(source))
    pairs.set(source,target)
    colors.add(target)
  }
  let last=-1
  for(let i=offset;i<hex.length;i+=10){
    const value=parseInt(hex.slice(i,i+4),16),index=value&32767,color='#'+hex.slice(i+4,i+10)
    const erase=!!(value&32768)
    check(index>last&&index<32*42&&(!erase||!clear&&color==='#000000'))
    if(!erase)colors.add(color)
    edits.push([index,erase?null:color])
    last=index
  }
  check(colors.size<=16)
  return {clear,pairs,edits}
}

export function installDesigns(rows){
  const next=new Map()
  for(const row of rows){
    const {kind,name,pixels='0x'}=row,base=Number(row.base)
    check(Number.isInteger(kind)&&kind>0&&kind<=13&&Number.isInteger(base)&&base>=0&&base<=65535)
    check(/^\d+$/.test(String(row.id))&&BigInt(row.id)<=0xffffffffffffffffn)
    const local=kind<=5||kind===13,id=local?Number(row.id):String(BigInt(row.id))
    if(kind<=5&&id<=originals[kind])continue
    if(kind<=5)check(id<=(kind===1?100:255)&&base>=1&&base<=originals[kind])
    if(kind===13)check(id>12&&id<=255&&base<=12)
    if(kind<=4||kind===13)check(pixels!=='0x')
    check(typeof name==='string'&&name.length&&name.length<=48&&name.trim()===name&&
      !/[^\x20-\x7e]|["\\<>]/.test(name)&&!next.has(key(kind,id)))
    next.set(key(kind,id),{kind,id,base,name,pixels,recipe:parsePixels(pixels),angles:row.angles})
  }
  entries=next
  for(const fn of listeners)fn()
}

export function paintDesign(mask,design,{edit=true,mirror=false,dx=0,dy=0,keep=false}={}){
  if(!design)return mask
  const {clear,pairs,edits}=design.recipe
  const out=clear&&!keep?Array(32*42):mask.map(c=>c&&pairs.get(c.toLowerCase())||c)
  if(edit)for(const [index,color] of edits){
    const x=(mirror?31-index%32:index%32)+dx,y=Math.floor(index/32)+dy
    if(x>=0&&x<32&&y>=0&&y<42)out[y*32+x]=color
  }
  return out
}

export function characterDesign(profile){
  if(profile?.generation>=2&&profile.design!=null)
    return getDesign(6,(BigInt(profile.generation)<<32n)|BigInt(profile.design))
}
// Resolve relative to the installed site. This works at /Blockshire/ and
// at the root of an offline practice bundle without a hardcoded deployment.
const nftRoot=new URL('../../nft/',import.meta.url)
export function coverURL(collection,id){
  check(['Houses','Farms','Farm','Items'].includes(collection)&&/^(0|[1-9]\d*)$/.test(String(id)))
  return new URL(collection+'/images/'+id+'.png',nftRoot).href
}
export function petURL(address,id){
  if(!/^0x[0-9a-f]{40}$/i.test(address)||!/^([1-9]\d{0,77})$/.test(String(id))||BigInt(id)>=1n<<256n)return
  return new URL('Wildlife/tokens/84532/'+address.toLowerCase()+'/images/'+id+'.png',nftRoot).href
}
export function propertyRows(rows){
  const list=rows.slice()
  for(const [kind,collection] of [[7,'Houses'],[8,'Farms']]){
    for(const {id,name} of registered(kind)){
      if(rows.some(r=>r.collection===collection&&String(r.id)===id))continue
      const path=coverURL(collection,id)
      list.push({collection,id,name,image:path,category:kind===7?'House':'Farm'})
    }
  }
  return list
}

// Retain native resolution for original outlines and palette replacements.
// Each of the 32×42 editable cells covers the same fraction of each view.
export function texture(data,width,height,recipe){
  const rgb=c=>parseInt(c.slice(1),16)
  const colors=new Map([...recipe.pairs].map(([a,b])=>[rgb(a),rgb(b)]))
  const edits=new Map(recipe.edits.map(([i,c])=>[i,c===null?null:rgb(c)]))
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=4*(y*width+x)
    const index=Math.floor((y+.5)*42/height)*32+Math.floor((x+.5)*32/width)
    const color=edits.get(index)
    if(color===null||color===undefined&&recipe.clear){
      data[i+3]=0
      continue
    }
    if(color===undefined&&!data[i+3])continue
    const next=color??colors.get((data[i]<<16)|(data[i+1]<<8)|data[i+2])
    if(next===undefined)continue
    data[i]=next>>16
    data[i+1]=next>>8&255
    data[i+2]=next&255
    if(color!==undefined)data[i+3]=255
  }
}

