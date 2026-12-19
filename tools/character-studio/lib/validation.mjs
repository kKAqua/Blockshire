import {describe,normalize} from '../public/model.mjs'
import catalog from '../../../nft/components/catalog.json' with {type:'json'}

const slots=[...catalog.required,...catalog.optional]
const picks=new Map(catalog.items.map(p=>[p.id,p]))
export function canonical(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||
    Object.keys(input).some(k=>!slots.includes(k)))return null
 const components={}
 for(const key of slots){
   if(!Object.hasOwn(input,key)&&catalog.optional.includes(key))continue
   const selected=input[key]
   const part=picks.get(selected?.code)
   if(!part||part.slot!==key)return null
   const item={code:part.id,name:part.name}
   if(key==='dye'){
     if(typeof selected.hex!=='string'||!/^#[\da-f]{6}$/i.test(selected.hex))return null
     const color=selected.hex.toLowerCase()
     if(part.kind!=='custom'&&!part.shades.includes(color))return null
     Object.assign(item,{hex:color})
   }
   components[key]=item
 }
 const actual=describe(normalize(components))
 return actual.dye.code===components.dye.code&&actual.dye.hex===components.dye.hex?components:null
}
