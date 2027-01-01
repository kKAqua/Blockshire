// Design references identify entries in the shipped catalogue. They are not
// token IDs, ownership, transaction targets or access decisions.
import {crops,herds,fauna} from './homestead-models.mjs'
export function catalogKey(kind){
 if(/^ft[1-9]\d?$/.test(kind))return 'Furniture/'+(1000+Number(kind.slice(2)))
 if(['cottage','cabana','lodge'].includes(kind))return 'Houses/0'
 if(kind==='villa')return 'Houses/1'
 if(kind==='treehouse')return 'Houses/2'
 if(crops.includes(kind))return 'Farm/'+(4000+crops.indexOf(kind))
 if(herds.includes(kind))return 'Livestock/'+herds.indexOf(kind)
 if(fauna.includes(kind))return 'Wildlife/'+(1+fauna.indexOf(kind))
}
const defaults=['plains-bridge','coast-skiff','highlands-bridge']
export const catalogue=new Map(),terms=new Map(defaults.map((key,i)=>[key,{key,title:['平原石桥','海岸渡船','雪地石桥'][i]}]))
const name='blockshire:qa002:toolbox:v1'
export async function connectTools(runtime,changed){
 const [lib,data]=await Promise.all(['nft/index.json','ver-005/data.json'].map(async path=>{
  const reply=await fetch(new URL(path,runtime))
  if(!reply.ok)throw Error('目录读取失败')
  return reply.json()
 }))
 const prices=new Map(data.wardrobe.goods.map(r=>[r.collection+'/'+r.id,r.price]))
 for(const row of lib.entries){
  const key=row.collection+'/'+row.id
  catalogue.set(key,{name:row.name,standard:row.standard,price:prices.get(key)})
 }
 changed()
 async function read(){
  if(!globalThis.indexedDB||!indexedDB.databases||!(await indexedDB.databases()).some(d=>d.name===name))return
  const request=indexedDB.open(name)
  request.onupgradeneeded=()=>request.transaction.abort()
  request.onsuccess=()=>{
   const db=request.result
   if(!db.objectStoreNames.contains('records')){db.close();return}
   const tx=db.transaction('records','readonly'),rows=tx.objectStore('records')
   const get=(id,f)=>{
    const req=rows.get(id)
    req.onsuccess=()=>f(req.result?.value)
   }
   get('unlocks:ver-005-dev',v=>{
    if(v?.round!=='ver-005-dev'||!Array.isArray(v.rows))return
    for(const r of v.rows)if(typeof r.key==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(r.key)&&
     typeof r.open==='boolean'&&typeof r.title==='string'&&/^\d+(\.\d+)?$/.test(r.price)){
      terms.set(r.key,{title:r.title,key:r.key,open:r.open,price:r.price,block:v.block})
    }
   })
   for(const [key,item] of catalogue){
    const [group,id]=key.split('/')
    get('final:'+group+'/1/'+id,value=>{
     const final=Array.isArray(value)&&value.at(-1)
     if(final?.key===group+'/1/'+id&&typeof final.name==='string'){
      item.name=final.name;item.revision=Number(final.revision)
     }
    })
    if(group==='Furniture')get('boutique:'+id,v=>{
     if(Number.isSafeInteger(v?.price)&&v.price>0){item.price=v.price;item.active=v.active===true}
    })
   }
   tx.oncomplete=changed
   db.close()
  }
 }
 const update=()=>read().catch(()=>{})
 window.addEventListener('storage',e=>{if(e.key===name)update()})
 if(globalThis.BroadcastChannel){
  const channel=new BroadcastChannel(name)
  channel.onmessage=update
 }
 update()
}
