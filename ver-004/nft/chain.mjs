import {Interface,keccak256,getAddress,sha256} from '../ops/ethers.min.js'
const traits='(uint8,uint32,string,uint256,uint8,uint8,uint16,uint256,(uint16,uint16,uint16,uint16,uint16,uint16),uint32,uint16,uint16,uint8,uint16[7])'
const engine='0x53Bb4e96b1bcD5a6e00e6b7789B6E75f148af534'
const engineHash='0xd5ae2070317e852abd6523cc9cbea806091c4c341518a3d2bd1ad264a863b9ee'
const ABI = new Interface([
'owner() view returns(address)','ownerOf(uint256) view returns(address)','nextCharacter() view returns(uint256)',
'issued() view returns(uint256)','totalSupply() view returns(uint256)','tokenByIndex(uint256) view returns(uint256)',
'holder(uint256) view returns(address)','liveCount() view returns(uint256)','animalNFT() view returns(address)',
'policy() view returns(address)','wardrobe() view returns(address)','furniture() view returns(address)',
'engine() view returns(address)','assetTraits(address,uint256) view returns('+traits+')',
'renderURI('+traits+',uint256,string) view returns(string)','baseURI(address) view returns(string)',
'tokenURI(uint256) view returns(string)','uri(uint256) view returns(string)','setBaseURI(address,string)'
].map(s=>'function '+s))
const multi = new Interface(['function aggregate3((address target,bool allowFailure,bytes callData)[]) payable returns((bool success,bytes returnData)[])'])
const mc = '0xca11bde05977b3631167028862be2a173976ca11'
const pin='0x95eb4cf5177549169d0c7b35908909dbd99ffdafdf34db58b5a4dae930d64ba1'
const allowed=['Houses','Farms','Wildlife','Farm','Items','GenesisCharacters']
export const requireOk=(ok,msg)=>{if(!ok)throw Error(msg)}
const range=(n,start=0)=>{requireOk(n>=0&&n<=10000,'编号范围异常');return Array.from({length:Number(n)},(_,i)=>i+start)}
const zero='0x'+'0'.repeat(40)
export async function loadCatalog(){
 const buf=new Uint8Array(await (await fetch('./designs.json',{cache:'no-store',redirect:'error'})).arrayBuffer())
 requireOk(sha256(buf)===pin,'目录版本不一致，请刷新页面')
 return JSON.parse(new TextDecoder().decode(buf))
}
export async function parallel(list,n,f){
 let next=0,results=[]
 await Promise.all(Array.from({length:Math.min(n,list.length)},async()=>{while(next<list.length){let i=next++;results[i]=await f(list[i],i)}}))
 return results
}
export async function verifyImage(t,root="./"){
 const res=await fetch(root+t.image,{cache:'no-cache',redirect:'error'})
 requireOk(res.ok&&res.headers.get('content-type')?.startsWith('image/png'),'封面 URL 无效 '+t.image)
 const bytes=await res.arrayBuffer()
 requireOk(sha256(new Uint8Array(bytes))==='0x'+t.sha256,'封面摘要不一致 '+t.image)
 const img=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
 requireOk(img.width&&img.height,'无法解码图片')
 img.close()
}
export function decode(uri){
 const prefix='data:application/json;base64,'
 requireOk(uri.startsWith(prefix),'非内联 JSON，保留现有 URI')
 const json=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(uri.slice(prefix.length)),c=>c.charCodeAt(0))))
 requireOk(typeof json.name==='string'&&json.name.trim()&&Array.isArray(json.attributes)&&json.attributes.length&&json.attributes.every(t=>typeof t.trait_type==='string'&&t.value!=null),'名称或属性缺失')
 return json
}
export function rpc(url){
 let id=0
 return async(method,params=[])=>{
  const requestId=++id
  const resp=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:requestId,method,params}),signal:AbortSignal.timeout(16000),credentials:'omit',redirect:'error'})
  requireOk(resp.ok,'RPC HTTP '+resp.status)
  const r=await resp.json()
  requireOk(r.id===requestId&&r.result!=null&&!r.error,r.error?.message||'RPC 未返回数据')
  return r.result
 }
}
export function reader(catalog,send,block){
 const a=catalog.addresses
 const q=(name,fn,...args)=>({target:name==="GameEngine"?engine:a[name],fn,callData:ABI.encodeFunctionData(fn,args)})
 const unpack=(call,res)=>ABI.decodeFunctionResult(call.fn,res)[0]
 const one=async c=>unpack(c,await send('eth_call',[{to:c.target,data:c.callData},block]))
 async function batch(calls,size=14){
  const parts=[]
  for(let i=0;i<calls.length;i+=size)parts.push(calls.slice(i,i+size))
  return (await parallel(parts,3,async group=>{
    const data=multi.encodeFunctionData('aggregate3',[group.map(c=>[c.target,true,c.callData])])
    const result=await send('eth_call',[{to:mc,data},block])
    const [out]=multi.decodeFunctionResult('aggregate3',result)
    requireOk(out.length===group.length,'不完整的批量读取')
    return out.map(([ok,raw],i)=>ok?unpack(group[i],raw):null)
  })).flat()
 }
 return {one,q,batch}
}
export async function assertChain(catalog,send,block){
 const {q,one}=reader(catalog,send,block)
 requireOk(BigInt(await send('eth_chainId',[]))===84532n,'网络必须是 Base Sepolia')
 await parallel(Object.entries(catalog.codeHashes),3,async([c,h])=>{
  requireOk(keccak256(await send('eth_getCode',[catalog.addresses[c],block]))===h,'不匹配的合约 '+c)
 })
 return await one(q('Genesis','owner'))
}
export function identify(catalog,c,id,json){
 const trait=k=>json.attributes.find(t=>t.trait_type===k)?.value
 const design=c==='Livestock'?trait('Breed'):allowed.includes(c)?trait('Design ID'):id
 requireOk(design!==undefined&&/^\d+$/.test(String(design)),'无有效设计编号')
 if(allowed.includes(c))requireOk(String(trait('Generation ID'))==='1','保留其他世代')
 if(['Houses','Farms'].includes(c))requireOk((BigInt(id)&0xffffffffn)===BigInt(design),'房产款式不一致')
 if(['GenesisCharacters','Farm','Items'].includes(c))requireOk(BigInt(design)===BigInt(id),'设计编号不一致')
 const t=catalog.templates.find(t=>t.collection===c&&String(t.design)===String(design))
 requireOk(t,'未定稿的设计')
 return t
}
export async function inspect(catalog,send,progress=()=>{}){
 const a=catalog.addresses
 const block=await send('eth_blockNumber',[])
 requireOk(BigInt(block)>=BigInt(catalog.firstBlock),'读取到旧区块')
 const start=await send('eth_getBlockByNumber',[block,false])
 const owner=await assertChain(catalog,send,block)
 const {q,batch}=reader(catalog,send,block)
 const groups=['GenesisCharacters','Wildlife','Houses','Farms','Livestock']
 const [n,p,h,f,l,animals,policy,apparel,furniture,...bases]=await batch([
  q(groups[0],'nextCharacter'),q(groups[1],'issued'),q(groups[2],'totalSupply'),q(groups[3],'totalSupply'),q('RoundPolicy','liveCount'),
  q('RoundPolicy','animalNFT'),q('Livestock','policy'),q('GenesisCharacters','wardrobe'),q('Houses','furniture'),
  ...allowed.map(c=>q('Genesis','baseURI',a[c]))])
 requireOk(animals===a.Livestock&&policy===a.RoundPolicy&&apparel===a.Apparel&&furniture===a.Furniture&&[n,p,h,f,l,...bases].every(v=>v!=null),'集合绑定或目录读取失败')
 const candidates=[...range(n).map(id=>[groups[0],id]),...range(p,1).map(id=>[groups[1],id]),...range(h).map(id=>[groups[2],id]),...range(f).map(id=>[groups[3],id]),...range(l,1).map(id=>[groups[4],id])]
 const minted=await batch(candidates.map(([c,i])=>q(c,c==='Livestock'?'holder':['Houses','Farms'].includes(c)?'tokenByIndex':'ownerOf',i)))
 const ids=[]
 candidates.forEach(([c,i],k)=>{
  const v=minted[k]
  if(['Houses','Farms'].includes(c)){requireOk(v!==null,'无法读取房产编号');ids.push([c,String(v)])}
  else if(v&&v!==zero)ids.push([c,String(i)])
  else if(c==='Livestock')requireOk(v!==null,'无法读取动物持有情况')
 })
 for(const t of catalog.templates)if(t.standard==='ERC-1155')ids.push([t.collection,String(t.design)])
 progress('正在读取 '+ids.length+' 份标准 URI · 区块 '+Number(block))
 const data=await batch(ids.map(([c,i])=>q(c,groups.includes(c)?'tokenURI':'uri',i)),8)
 const directories=Object.fromEntries(allowed.map((c,i)=>[c,bases[i]]))
 const external=typeCollections.filter(c=>directories[c]===directory(catalog,c))
 const originals=external.length?await renderedTypes(catalog,send,block,external):new Map()
 const rows=await parallel(ids,6,async ([c,id],k)=>{
  const r={c,id,uri:data[k]}
  try{
   if(external.includes(c)){
    r.rendered=originals.get(c+':'+id)
    requireOk(r.uri===typeURL(catalog,c,id),'返回地址与登记目录不符')
    r.json=await getJSON(r.uri)
    validateType(catalog,c,id,r.json,r.rendered)
   }else{
    requireOk(!typeCollections.includes(c)||directories[c]==='','未知外部目录，未访问')
    r.json=decode(r.uri||'')
   }
   const t=identify(catalog,c,id,r.json)
   r.design=t.design
   r.expected=catalog.artRoot+t.image
   r.missing=['name','image','description','attributes'].filter(k=>!r.json[k])
  }catch(e){r.error=e.message}
  return r
 })
 const end=await send('eth_getBlockByNumber',[block,false])
 requireOk(start.hash&&end.hash===start.hash,'区块发生变化，请再次读取')
 return {block:Number(block),hash:end.hash,owner,directories,rows}
}

export function backedOffRead(send) {
 let next=0
 return async(method,params=[])=>{
  requireOk(['eth_chainId','eth_call','eth_getBlockByNumber','eth_blockNumber','eth_getCode','eth_getTransactionReceipt'].includes(method),'仅限只读 RPC')
  for(let attempt=0; ;attempt++){
   const when=Math.max(next,Date.now());next=when+240
   await new Promise(r=>setTimeout(r,Math.max(0,when-Date.now())))
   try{return await send(method,params)}
   catch(e){
    if(attempt>=4||!(Number(e.code)===-32005||/limit|429|too many|busy|timeout|fetch|temporar/i.test(e.message)))throw e
    next=Math.max(next,Date.now()+1500*2**attempt)
   }
  }
 }
}

export function checkGenesis(catalog,code){
 requireOk(keccak256(code)===catalog.codeHashes.Genesis,'钱包返回的 Genesis 合约不匹配')
}

export const typeCollections=Object.freeze(['Farm','Items'])
const counts={Farm:55,Items:7}
const root='https://kkaqua.github.io/Blockshire/ver-004/nft/'
export function directory(catalog,c){
 requireOk(catalog.artRoot===root&&typeCollections.includes(c),'仅支持 RC7 农牧物品和工具目录')
 return root+'metadata/'+c+'/'
}
export function typeURL(catalog,c,id){
 const base=directory(catalog,c)
 const t=catalog.templates.find(t=>t.collection===c&&String(t.design)===String(id))
 requireOk(t?.standard==='ERC-1155','该编号不在集合中')
 const url=base+BigInt(id).toString(16).padStart(64,'0')+'.json'
 requireOk(root+t.path===url,'款式路径不符合 RC7')
 return url
}
export function planCall(catalog,c){
 const base=directory(catalog,c)
 return {to:catalog.addresses.Genesis,data:ABI.encodeFunctionData('setBaseURI',[catalog.addresses[c],base]),value:'0x0'}
}
function listTypes(catalog,selected){
 requireOk(selected.length>0&&selected.length<=2&&new Set(selected).size===selected.length,'请选择不重复的目录')
 return selected.flatMap(c=>{
  directory(catalog,c)
  const types=catalog.templates.filter(t=>t.collection===c)
  requireOk(types.length===counts[c]&&new Set(types.map(t=>t.design)).size===types.length,'类型清单不完整')
  return types
 })
}
async function getJSON(url){
 const response=await fetch(url,{cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(15000)})
 requireOk(response.ok&&response.headers.get('content-type')?.toLowerCase().startsWith('application/json'),'无法获取 JSON '+url)
 return response.json()
}
function traitMap(doc){
 requireOk(Array.isArray(doc?.attributes)&&doc.attributes.length>0,'缺少属性')
 const map=new Map()
 for(const {trait_type:k,value:v} of doc.attributes){
  requireOk(typeof k==='string'&&k.trim()===k&&k.length>0&&!map.has(k)&&
    ((typeof v==='string'&&v.trim())||Number.isFinite(v)),'无效或重复属性 '+k)
  map.set(k,v)
 }
 return map
}
export function validateType(catalog,c,id,doc,rendered){
 typeURL(catalog,c,id)
 const original=traitMap(rendered), fields=traitMap(doc)
 const t=identify(catalog,c,id,rendered)
 const label=c+' #'+id+' · '
 requireOk(t===identify(catalog,c,id,doc)&&doc.name===t.name&&typeof doc.description==='string'&&doc.description.trim(),label+'名称或描述无效')
 requireOk(doc.image===root+t.image&&(!rendered.image||rendered.image===doc.image),label+'定稿图片或现有图片不符')
 requireOk(fields.get('Collection')===c&&fields.get('Standard')==='ERC-1155',label+'集合或标准不符')
 for(const [key,value] of original)requireOk(fields.get(key)===value,label+'链上属性不一致 '+key)
 for(const key of fields.keys())requireOk(original.has(key)||['Collection','Standard','Crop tags','Asset Type'].includes(key),label+'额外属性 '+key)
 return t
}

// After switching to an HTTPS directory, the standard uri() no longer
// returns a data URI. Read the unmodified game renderer at the same block.
async function renderedTypes(catalog,send,block,selected){
 const types=listTypes(catalog,selected)
 const {one,q,batch}=reader(catalog,send,block)
 requireOk((await one(q('Genesis','engine'))).toLowerCase()===engine.toLowerCase()&&
  keccak256(await send('eth_getCode',[engine,block]))===engineHash,'RC7 渲染合约不匹配')
 const records=await batch(types.map(t=>q('Genesis','assetTraits',catalog.addresses[t.collection],t.design)))
 requireOk(records.every(Boolean),'类型属性读取不完整')
 const inline=await batch(types.map((t,i)=>q('GameEngine','renderURI',records[i].toArray(true),t.design,'')),8)
 return new Map(types.map((t,i)=>[t.collection+':'+t.design,decode(inline[i]||'')]))
}
export async function preflight(catalog,send,account,selected,progress=()=>{}){
 const types=listTypes(catalog,selected)
 const block=await send('eth_blockNumber',[])
 const header=await send('eth_getBlockByNumber',[block,false])
 requireOk(BigInt(block)>=BigInt(catalog.firstBlock)&&getAddress(account)===await assertChain(catalog,send,block),'请使用本轮 Genesis 所有者')
 const {q,batch}=reader(catalog,send,block)
 const bases=await batch(selected.map(c=>q('Genesis','baseURI',catalog.addresses[c])))
 requireOk(bases.every(v=>v===''),'已有目录，未覆盖，请重新读链')
 progress('正在读取 '+types.length+' 项的合约属性…')
 const values=await batch(types.map(t=>q(t.collection,'uri',t.design)),8)
 const originals=await renderedTypes(catalog,send,block,selected)
 let n=0
 await parallel(types,6,async(t,i)=>{
  const c=t.collection,id=t.design
  const doc=await getJSON(typeURL(catalog,c,id))
  validateType(catalog,c,id,doc,decode(values[i]||''))
  validateType(catalog,c,id,doc,originals.get(c+':'+id))
  await verifyImage(t,root)
  progress('已比对 '+(++n)+' / '+types.length+' 份 JSON、链上属性和定稿图片。')
 })
 const calls=await parallel(selected,2,async c=>{
  const call=planCall(catalog,c)
  requireOk(await send('eth_call',[{from:account,...call},block])==='0x',c+' 目录模拟失败')
  return call
 })
 const end=await send('eth_getBlockByNumber',[block,false])
 requireOk(header.hash&&end.hash===header.hash,'预检区块已变化')
 return {block:Number(block),hash:end.hash,calls,count:types.length}
}

const events=new Interface(['event BaseURIChanged(address indexed collection,string uri)'])
export function matchingChanges(catalog,selected,receipts){
 listTypes(catalog,selected)
 const wanted=new Map(selected.map(c=>[catalog.addresses[c].toLowerCase(),directory(catalog,c)]))
 const seen=new Set(),blocks=new Set()
 for(const receipt of receipts){
  requireOk(receipt?.status==='0x1'&&receipt.blockHash&&receipt.transactionHash,'没有成功回执')
  if(seen.has(receipt.transactionHash))continue
  seen.add(receipt.transactionHash)
  blocks.add(receipt.blockHash)
  for(const log of receipt.logs??[]){
   if(log.address?.toLowerCase()!==catalog.addresses.Genesis.toLowerCase())continue
   if(log.topics?.[0]!==events.getEvent('BaseURIChanged').topicHash)continue
   const {collection,uri}=events.parseLog(log).args
   const key=collection.toLowerCase()
   requireOk(!log.removed&&wanted.get(key)===uri,'目录变更事件与预检内容不一致')
   wanted.delete(key)
  }
 }
 requireOk(blocks.size===1&&wanted.size===0,'回执未覆盖全部目录')
 return receipts[0]
}
export async function verifyReceipt(catalog,send,selected,receipt){
 requireOk(receipt?.status==='0x1'&&receipt.blockHash,'交易未成功')
 const block=receipt.blockNumber
 const types=listTypes(catalog,selected)
 const {batch,q}=reader(catalog,send,block)
 const bases=await batch(selected.map(c=>q('Genesis','baseURI',catalog.addresses[c])))
 requireOk(selected.every((c,i)=>directory(catalog,c)===bases[i]),'回执区块目录不一致')
 const uris=await batch(types.map(t=>q(t.collection,'uri',t.design)),10)
 const originals=await renderedTypes(catalog,send,block,selected)
 await parallel(types,6,async(t,i)=>{
  const c=t.collection,id=t.design
  requireOk(uris[i]===typeURL(catalog,c,id),'确认区块 URI 不一致 '+c+' #'+id)
  validateType(catalog,c,id,await getJSON(uris[i]),originals.get(c+':'+id))
  await verifyImage(t,root)
 })
 const header=await send('eth_getBlockByNumber',[block,false])
 requireOk(header.hash===receipt.blockHash,'交易区块尚未稳定')
 return types.length
}
