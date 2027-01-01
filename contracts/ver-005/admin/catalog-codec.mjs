// Ver. 005 catalog records. IDs are decimal strings, including packed uint64 keys.
// This module has no wallet or DOM side effects.
export const draftKey='blockshire:ver-005-dev:catalog:v1'
const uint32=4294967295
const range=(min,max)=>Array.from({length:max-min+1},(_,i)=>min+i)
const type=(label,min,max,bases,slot='')=>({label,min,max,bases,slot})
export const kinds=[null,
  type('服装 · Outfit',12,100,range(1,11),'outfit'),
  type('头饰 · Headwear',6,255,range(1,5),'headwear'),
  type('发型 · Hair',12,255,range(1,11),'hair'),
  type('眼睛 · Iris',9,255,range(1,8),'iris'),
  type('家具 · Furniture',65,255,range(1,64)),
  type('角色 · Character',0,uint32,range(0,255)),
  type('房屋 · House',3,uint32,range(0,2)),
  type('农场 · Farm',3,uint32,range(0,2)),
  type('宠物 · Pet',1,uint32,range(1,15)),
  type('农作物与产品 · Farm goods',8000,65535,[...range(3000,3015),...range(4000,4015),...range(6000,6010)]),
  type('道具 · Items',7007,65535,range(7000,7006)),
  type('畜牧 · Livestock',8000,65535,range(5000,5010)),
  type('角色种族 · Character rig',13,255,range(0,12),'race'),
]
export const packed=kind=>kind===6||kind===9
export const shopId=({kind,id})=>kind===1?Number(id):kind===2?Number(id)+100:kind===5?Number(id)+1000:null
// The registration recipe, a static design template and a token snapshot
// serve separate purposes. Hair, iris and rig layers have no standalone NFT.
const collections={1:'Apparel',2:'Apparel',5:'Furniture',6:'GenesisCharacters',
  7:'Houses',8:'Farms',9:'Wildlife',10:'Farm',11:'Items',12:'Farm'}
export function designPaths({kind,id}){
  const collection=collections[kind]
  if(!collection)return
  const base='nft/'+collection+'/',file=shopId({kind,id})??id
  return {image:base+'images/'+file+'.png',metadata:base+'metadata/'+file+'.json'}
}
const descriptions={
  1:'An outfit for a BlockShire character.',2:'Headwear for a BlockShire character.',
  5:'A furnishing for a BlockShire home.',6:'A BlockShire character design.',
  7:'A home in BlockShire.',8:'A farm in BlockShire.',9:'A companion species in BlockShire.',
  10:'A farm resource in BlockShire.',11:'An item for use in BlockShire.',
  12:'An adoption voucher for a BlockShire farm animal.'
}
// Export only shared design identity. The chain adds holder-specific traits,
// equipment and individual token numbers after minting.
export function designTemplate(input,animal=false){
  const row=validate(input),{kind,name,id}=row
  const paths=designPaths(row)
  check(paths&&(!animal||kind===12),'此图层没有可单独发布的 NFT 模板')
  const collection=animal?'Livestock':collections[kind]
  const design=String(shopId(row)??id)
  const standard=['Apparel','Furniture','Items','Farm'].includes(collection)?'ERC-1155':'ERC-721'
  const attributes=[
    {trait_type:'Collection',value:collection},
    {trait_type:'Standard',value:standard},
    {trait_type:'Design ID',value:design}
  ]
  if(packed(kind))attributes.push({trait_type:'Generation ID',value:unpack(row).generation})
  if(animal)attributes.push({trait_type:'Voucher ID',value:design})
  const path=animal?'nft/Livestock/metadata/'+design+'.json':paths.metadata
  const description=animal?'A live animal from a BlockShire adoption voucher.':descriptions[kind]
  const image='https://kkaqua.github.io/Blockshire/'+paths.image
  return {path,doc:{name,description,image,attributes}}
}
export const keyOf=row=>row.kind+'/'+row.id
const check=(ok,message)=>{if(!ok)throw Error(message)}
const decimal=value=>/^(?:0|[1-9][0-9]{0,19})$/.test(String(value))
export function keyId(kind,id,generation){
  check(decimal(id)&&Number(id)>=kinds[kind]?.min&&Number(id)<=kinds[kind]?.max,'款式 ID 超出范围')
  if(!packed(kind))return String(id)
  check(decimal(generation)&&Number(generation)>=2&&Number(generation)<=uint32,'世代应为 2 至 4294967295')
  return String((BigInt(generation)<<32n)|BigInt(id))
}
export function unpack({kind,id}){
  return packed(kind)?{design:Number(BigInt(id)&0xffffffffn),generation:Number(BigInt(id)>>32n)}:{design:Number(id)}
}

const hex=(value,bytes)=>value.toString(16).padStart(2*bytes,'0')
function rgb(color){
  check(/^#[\da-f]{6}$/i.test(color),'请使用六位 RGB 颜色')
  return color.slice(1).toLowerCase()
}
export function encode({blank=false,pairs=[],edits=[]}={}){
  if(!blank&&!pairs.length&&!edits.length)return '0x'
  check(pairs.length<=16&&edits.length<=512,'最多 16 组换色和 512 处修改')
  let pixels='0x'+hex(pairs.length+(blank?128:0),1)
  for(const [from,to] of pairs)pixels+=rgb(from)+rgb(to)
  for(const [index,color] of [...edits].sort(([a],[b])=>a-b)){
    check(Number.isInteger(index)&&index>=0&&index<32*42,'像素超出范围')
    pixels+=hex(index+(color===null?32768:0),2)+(color===null?'000000':rgb(color))
  }
  decode(pixels)
  return pixels
}
export function decode(pixels){
  const pairs=[],edits=[]
  if(pixels==='0x')return {blank:false,pairs,edits}
  const invalid='像素数据无效'
  check(typeof pixels==='string'&&pixels.length<=5316&&/^0x(?:[\da-fA-F]{2}){2,}$/.test(pixels),invalid)
  const src=pixels.toLowerCase(),header=parseInt(src.slice(2,4),16),blank=header>=128,n=header&127
  const end=4+n*12,extra=src.length-end,used=new Set(),froms=new Set()
  check(n<=16&&(!blank||n===0)&&extra>=0&&extra<=5120&&extra%10===0,invalid)
  for(let i=4;i<end;i+=12){
    const from='#'+src.slice(i,i+6),to='#'+src.slice(i+6,i+12)
    check(from!==to&&!froms.has(from),'原色不能重复或与新色相同')
    froms.add(from)
    used.add(to)
    pairs.push([from,to])
  }
  let previous=-1
  for(let i=end;i<src.length;i+=10){
    const code=parseInt(src.slice(i,i+4),16),index=code&32767,erase=code>=32768
    const color='#'+src.slice(i+4,i+10)
    check(previous<index&&index<32*42&&(!erase||!blank&&color==='#000000'),invalid)
    if(!erase)used.add(color)
    previous=index
    edits.push([index,erase?null:color])
  }
  check(used.size<=16,'每层最多使用 16 种新颜色')
  return {blank,pairs,edits}
}
export function validate(input){
  const {kind,id,base,name,pixels}=input??{}
  check(Number.isInteger(kind)&&kinds[kind]&&typeof id==='string'&&decimal(id),'请核对类型和 ID')
  const {design,generation}=unpack({kind,id})
  check(keyId(kind,design,generation)===id&&kinds[kind].bases.includes(base),'请核对世代和模板 ID')
  check(typeof name==='string'&&name===name.trim()&&/^[ -~]{1,48}$/.test(name)&&!/[<>\\"]/.test(name),
    '名称限 1–48 个可打印英文字符，不能包含双引号、反斜杠、尖括号或首尾空格')
  const {blank,edits}=decode(pixels)
  if(kind===13&&base===10){
    const bust=edits.filter(([i])=>i<32*35)
    if(blank||bust.filter(([,c])=>c===null).length>=449)
      check(bust.some(([,c])=>c!==null),'Zero 模板需要在前 35 行保留可见像素')
  }
  if(kind===6)check(pixels==='0x','角色图层由所选种族提供')
  if(kind<=4||kind===13)check(pixels!=='0x','请至少换一种颜色或修改一个像素')
  return {kind,id,base,name,pixels:pixels.toLowerCase()}
}
export function validateRegistration(input,rows){
  const row=validate(input)
  check(!rows.some(other=>other.id===row.id&&(other.kind===row.kind||
    [10,12].includes(row.kind)&&[10,12].includes(other.kind))),'该 ID 已使用')
  if(row.kind===6&&row.base>=13)
    check(rows.some(r=>r.kind===13&&r.id===String(row.base)),'请先登记该种族')
  return row
}
export function readDrafts(storage=globalThis.localStorage){
  const rows=JSON.parse(storage?.getItem(draftKey)??'[]')
  check(Array.isArray(rows),'请核对本机草稿库')
  return rows.map(validate)
}
export function saveDraft(row,previous,storage=globalThis.localStorage){
  const rows=readDrafts(storage),old=rows.find(r=>keyOf(r)===keyOf(row))
  check(JSON.stringify(old)===JSON.stringify(previous),'此 ID 的草稿已更新，请重新载入')
  const keep=rows.filter(r=>r!==old)
  // Drafts may reference rigs already on chain. Dependency checks run again
  // against the pinned round before wallet review.
  const next=validate(row)
  if([10,12].includes(next.kind))validateRegistration(next,keep)
  storage.setItem(draftKey,JSON.stringify([...keep,next]))
  globalThis.dispatchEvent?.(new CustomEvent('blockshire:catalog'))
}
// Sharing a receipt with practice tools never changes a later edit or the
// connected round. Only identical records may reuse an existing draft key.
export async function shareConfirmed(input,storage=globalThis.localStorage){
  const row=validate(input)
  const save=()=>{
    const old=readDrafts(storage).find(r=>keyOf(r)===keyOf(row))
    if(old){
      check(JSON.stringify(old)===JSON.stringify(row),'本机有不同的草稿，请先导出并核对版本')
      return
    }
    saveDraft(row,undefined,storage)
  }
  if(globalThis.window?.navigator?.locks)await navigator.locks.request(draftKey,save)
  else save()
}
export function withGoods(goods,rows){
  const all=[...goods]
  for(const row of rows){
    const id=shopId(row)
    if(!id||all.some(g=>g.id===id))continue
    const base=goods.find(g=>g.id===shopId({...row,id:row.base}))
    if(base)all.push({...base,id,name:row.name,base:row.base})
  }
  return all
}
export const editionKinds={0:6,1:7,2:8,3:9,9:11}
export function editionRow(rows,c,g,id){
  const kind=editionKinds[c]
  if(!kind||Number(g)<2)return
  const key=keyId(kind,id,g)
  return rows.find(r=>r.kind===kind&&r.id===key)
}
