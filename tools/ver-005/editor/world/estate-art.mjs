import {homesteadFiles} from './homestead-models.mjs'
// Both the standalone pilot and the tool suite already ship these originals.
// Project JSON may select a style, never provide an arbitrary image URL.
export const actors='Aqua Elowen Kael Luna Orion Nyx Flint Marina Fenrir Flora Zero Yuki Void'.split(' ')
const files={
 ...Object.fromEntries(actors.map((k,i)=>['actor'+i,'../art/qa-002/characters/'+k.toLowerCase()+'/'+i+'-sheet.png'])),
 ...homesteadFiles,
 farm:'../art/estate/2000.webp',
 plains:'../art/estate/plains.webp',cabin:'../art/estate/cabin-plains.webp',
 hall:'../art/estate/hall-plains.webp',tree:'../art/estate/tree-plains.webp',
 villager:'../art/qa-002/characters/elowen/1-sheet.png',
 scenery:'scenery.webp',walker:'walker.png'
}
export const art={}
const jobs=new Map()
function url(key){
 const name=files[key]
 if(name.startsWith('../'))return new URL(name,import.meta.url)
 const pilot=new URL(import.meta.url).pathname.includes('/editor/005/editor/world/')
 return new URL((pilot?'../../':'../005/')+name,import.meta.url)
}
export function loadEstate(){
 if(!jobs.size){
  for(const key of Object.keys(files)){
   jobs.set(key,(async()=>{
    const im=new Image()
    im.src=globalThis.blockshireArt?globalThis.blockshireArt[key]:url(key)
    await im.decode()
    art[key]=im
   })())
  }
 }
 return Promise.allSettled(jobs.values())
}

export async function packEstate(){
 const bundle={}
 await Promise.all(Object.keys(files).map(async key=>{
  const res=await fetch(url(key))
  if(!res.ok)throw Error('无法打包农场素材 · '+key)
  const blob=await res.blob()
  bundle[key]=await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result)
   reader.onerror=()=>reject(reader.error)
   reader.readAsDataURL(blob)
  })
 }))
 return bundle
}
