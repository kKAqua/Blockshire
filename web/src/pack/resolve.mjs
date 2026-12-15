import {catalog} from './catalog.mjs'
import {parseTraits} from './metadata.mjs'

// SHA-256 image CIDs from web/art/manifest.json. Verify the full set in resolve.test.mjs.
const images=new Map([
  [0,'bafkreigt5yxfst33yp56o5iusloczjguxr3dfyezubmwtbds4aau3kmjnq'],
  [1,'bafkreidjnlsfkvuzb7mwih6mqohdm5pddi3whuxpmuje3mntnafoqytwde'],
  [2,'bafkreige2vc3xlrsmxjumlmacvxtdbf4ghcz4ok43gbuk4zflaaulhcdkq'],
  [3,'bafkreibs6pfcztfpageua3o5asstdc6dd2yolplcdqdsnqlgx4xhbgvssu'],
  [4,'bafkreibuvg332ftp3xq4oxkaifwbd6bask7x77o42kqo5pttqts7j4noh4'],
  [5,'bafkreigoqztsio7t4uyjocxzykuu3wg7k2hnj6wdjagdjaujnfc7tvd3v4'],
  [6,'bafkreihapv5xee2jgh2q3cihhdge3iqjytwjzmrxrju4tg5lz4cy4hhno4'],
  [7,'bafkreiaz54l4yzsjn2ixzlufz4c7see2oo3hx5gtqwp5miwndhezhnza24'],
  [8,'bafkreifjxy7obxr5rmwbqkncuv7jobrroub54vmiov2xwo7s77fhwwax6a'],
  [9,'bafkreiarguwolwrelaw4dh6lvwbxarkpc2pwm2juc3lduzt623uvevx4em'],
  [10,'bafkreigat5xw2daxgwb674dpdomcgmgkl44v6dntaunb6qyzaat77uoyp4'],
  [11,'bafkreidoqurozgtjocxncouvauum5uriaxa4hhs6ubrcxp73was435egve'],
  [12,'bafkreibukta7vj662kxopk46kz4dyoyqe2xo7czjy5sd72pjzqmgejbutu'],
  [1000,'bafkreia5gnfkfobus4zyonmxef2naihsoytjcb3f6sp3vnqssdi6rirvtm'],
  [1001,'bafkreia5rgmth43snfzpvx3dhow72kq6hytw6cnoaflf75ityrj3yzcuca'],
  [1002,'bafkreih7tppvaafderlt7jqerapk7fxoayxttdycmxtppuv5gxazfxpmie'],
  [2000,'bafkreifn2m37emfnpqydkdooibv6ucy4lq44ncqqazmb4evykhxj6vb7o4'],
  [2001,'bafkreibkbez4jfghs2dhrjjhhhndifkqawosxsut3wxboxbohnvmnkcpam'],
  [2002,'bafkreihqlkqjqrm2huocf5rlvv5zcses2j74rjnw6ef7dtq7rfxsajcpzq']
])

const artRoot=new URL('../../art/',import.meta.url).href
const byImage=new Map()
const byName=new Map()
for(const [id,cid] of images){
  const card=catalog.get(id)
  const path=card.url.slice(artRoot.length)
  // Exact keys only. Never use metadata as a URL to fetch or display.
  for(const ref of ['ipfs://'+cid,'ipfs://ipfs/'+cid,'https://ipfs.io/ipfs/'+cid,
    'https://gateway.pinata.cloud/ipfs/'+cid,'https://kkaqua.github.io/Blockshire/art/'+path,
    path,'art/'+path,'./art/'+path,'/art/'+path]){
    byImage.set(ref,card)
  }
  byName.set(card.name,card)
}

function requireMatch(condition){
  if(!condition)throw new Error('Token metadata does not match the asset catalog')
}

// The assigned token and its metadata must agree before any artwork is shown.
// Traits remain untrusted text. Only the trusted catalog supplies URLs and names.
export function resolveCard(id,metadata){
  const traits=parseTraits(metadata)
  const named=byName.get(metadata.name)
  const card=metadata.image===undefined?named:byImage.get(metadata.image)
  requireMatch(card&&card.id===id&&(!named||named===card))
  if(metadata.tokenId!==undefined)requireMatch(metadata.tokenId===id||metadata.tokenId===String(id))
  const types=[['character'],['house','cottage'],['farm']][card.kind]
  for(const [label,value] of [...traits,['type',metadata.type],['standard',metadata.standard]]){
    if(value===undefined)continue
    if(label.toLowerCase()==='type')requireMatch(typeof value==='string'&&types.includes(value.toLowerCase()))
    if(label.toLowerCase()==='standard')requireMatch(typeof value==='string'&&value.toUpperCase().replace('-','')===card.standard.replace('-',''))
  }
  return {...card,traits}
}
