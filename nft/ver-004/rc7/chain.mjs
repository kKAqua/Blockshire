import {Interface,keccak256,getAddress,sha256} from '../ops/ethers.min.js'
const ABI = new Interface([
'owner() view returns(address)','ownerOf(uint256) view returns(address)','nextCharacter() view returns(uint256)',
'issued() view returns(uint256)','totalSupply() view returns(uint256)','tokenByIndex(uint256) view returns(uint256)',
'holder(uint256) view returns(address)','liveCount() view returns(uint256)','animalNFT() view returns(address)',
'policy() view returns(address)','wardrobe() view returns(address)','furniture() view returns(address)',
'imageURI(address,uint256) view returns(string)','baseURI(address) view returns(string)',
'tokenURI(uint256) view returns(string)','uri(uint256) view returns(string)','setImageURI(address,uint256,string)'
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
export async function verifyImage(t){
 const res=await fetch('./'+t.image,{cache:'no-cache',redirect:'error'})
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
 const q=(name,fn,...args)=>({target:a[name],fn,callData:ABI.encodeFunctionData(fn,args)})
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
 const rows=ids.map(([c,id],k)=>{
  const r={c,id,uri:data[k]}
  try{
   const json=decode(data[k]||'')
   r.json=json
   const t=identify(catalog,c,id,json)
   r.design=t.design
   r.expected=catalog.artRoot+t.image
   r.missing=['name','image','description','attributes'].filter(k=>!json[k])
   r.writable=allowed.includes(c)&&!json.image&&bases[allowed.indexOf(c)]===''
  }catch(e){r.error=e.message}
  return r
 })
 const end=await send('eth_getBlockByNumber',[block,false])
 requireOk(start.hash&&end.hash===start.hash,'区块发生变化，请再次读取')
 return {block:Number(block),hash:end.hash,owner,rows}
}
export function planCall(catalog,r){
 const t=identify(catalog,r.c,r.id,decode(r.uri))
 requireOk(allowed.includes(r.c)&&r.writable===true&&!decode(r.uri).image&&catalog.artRoot+t.image===r.expected,'不可覆盖既有封面')
 return {to:catalog.addresses.Genesis,data:ABI.encodeFunctionData('setImageURI',[catalog.addresses[r.c],r.id,r.expected]),value:'0x0'}
}
export async function preflight(catalog,send,account,selected,progress=()=>{}) {
 let done=0
 progress('核实目标合约与当前图片设置…')
 const block=await send('eth_blockNumber',[])
 requireOk(selected.length>0&&selected.length<=65,'请检查操作数量')
 requireOk(getAddress(account)===await assertChain(catalog,send,block),'需要 Genesis 所有者')
 const {q,batch}=reader(catalog,send,block),a=catalog.addresses
 const checks=await batch(selected.flatMap(r=>[q('Genesis','baseURI',a[r.c]),q('Genesis','imageURI',a[r.c],r.id),q(r.c,['Farm','Items'].includes(r.c)?'uri':'tokenURI',r.id)]),9)
 return parallel(selected,2,async(r,k)=>{
  const [base,art,uri]=checks.slice(k*3,k*3+3)
  requireOk(base===''&&art===''&&uri,'链上已变更，请重新读取')
  const call=planCall(catalog,{...r,uri})
  await verifyImage(identify(catalog,r.c,r.id,decode(uri)))
  requireOk(await send('eth_call',[{from:account,...call},block])==='0x','模拟失败')
  progress('模拟通过 '+(++done)+' / '+selected.length+' 项，仅执行 eth_call。')
  return call
 })
}
export async function verifyReceipt(catalog,send,selected,receipt){
 requireOk(receipt?.status==='0x1'&&receipt.blockHash,'交易未成功')
 const block=receipt.blockNumber
 const {batch,q}=reader(catalog,send,block)
 const outputs=await batch(selected.map(r=>q(r.c,['Farm','Items'].includes(r.c)?'uri':'tokenURI',r.id)),8)
 for(const [i,r] of selected.entries()){
  const json=decode(outputs[i])
  identify(catalog,r.c,r.id,json)
  requireOk(json.image===r.expected,'确认区块的 URI 与定稿封面不符')
 }
 const header=await send('eth_getBlockByNumber',[block,false])
 requireOk(header.hash===receipt.blockHash,'交易区块尚未稳定')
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

const events=new Interface(['event ImageChanged(address indexed collection,uint256 indexed id,string uri)'])
export function matchingChanges(catalog,selected,receipts){
 const wanted=new Map(selected.map(row=>[catalog.addresses[row.c].toLowerCase()+':'+row.id,row.expected]))
 requireOk(wanted.size===selected.length&&selected.length>0,'批次编号重复或为空')
 const seen=new Set()
 const blocks=new Set()
 for(const receipt of receipts){
  requireOk(receipt?.status==='0x1'&&receipt.blockHash&&receipt.transactionHash,'没有成功回执')
  if(seen.has(receipt.transactionHash))continue
  seen.add(receipt.transactionHash)
  blocks.add(receipt.blockHash)
  for(const log of receipt.logs??[]){
   if(log.address?.toLowerCase()!==catalog.addresses.Genesis.toLowerCase())continue
   if(log.topics?.[0]!==events.getEvent('ImageChanged').topicHash)continue
   const {collection,id,uri}=events.parseLog(log).args
   const key=collection.toLowerCase()+':'+id
   requireOk(!log.removed&&wanted.has(key)&&wanted.get(key)===uri,'图片事件与预检内容不一致')
   wanted.delete(key)
  }
 }
 requireOk(blocks.size===1&&wanted.size===0,'回执未覆盖本批全部图片，请核对交易后重新读链')
 return receipts[0]
}
export function checkGenesis(catalog,code){
 requireOk(keccak256(code)===catalog.codeHashes.Genesis,'钱包返回的 Genesis 合约不匹配')
}
