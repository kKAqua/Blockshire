import {packFiles} from './bundle.mjs'
import {renderSnapshot} from '../public/snapshot.mjs'
import {metadataFor} from '../public/traits.mjs'
import timing from '../../../nft/components/animation/timing.json' with {type:'json'}
const encode=s=>new TextEncoder().encode(JSON.stringify(s,null,2)+'\n')
export async function sha256(bytes){
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
}
export async function freezeDesign(edition,token,look){
 const meta=metadataFor(edition,token,look)
 const art=await renderSnapshot(look.components,meta.backgroundColor,{...timing,cols:timing.columns.length},token)
 const files={
   [meta.image]:art.portrait,
   [meta.sprite_sheet]:art.sheet,
   [meta.motion]:encode({...art.layout,filename:meta.sprite_sheet}),
   [token.id+'.json']:encode(meta)
 }
 const bytes=packFiles(files)
 return {bytes,files,meta,digest:await sha256(bytes)}
}
