// QA-001 CAR fields verified against the archived metadata CIDs.
// No production or wallet read uses the standalone demo attributes.
import {catalog} from './catalog.mjs'
import {parseTraits} from './metadata.mjs'

const records = {
  0: {"name":"Aster","image":"ipfs://bafkreigt5yxfst33yp56o5iusloczjguxr3dfyezubmwtbds4aau3kmjnq","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  1: {"name":"Elowen","image":"ipfs://bafkreidjnlsfkvuzb7mwih6mqohdm5pddi3whuxpmuje3mntnafoqytwde","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  2: {"name":"Kael","image":"ipfs://bafkreige2vc3xlrsmxjumlmacvxtdbf4ghcz4ok43gbuk4zflaaulhcdkq","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  3: {"name":"Luna","image":"ipfs://bafkreibs6pfcztfpageua3o5asstdc6dd2yolplcdqdsnqlgx4xhbgvssu","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  4: {"name":"Orion","image":"ipfs://bafkreibuvg332ftp3xq4oxkaifwbd6bask7x77o42kqo5pttqts7j4noh4","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  5: {"name":"Nyx","image":"ipfs://bafkreigoqztsio7t4uyjocxzykuu3wg7k2hnj6wdjagdjaujnfc7tvd3v4","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  6: {"name":"Flint","image":"ipfs://bafkreihapv5xee2jgh2q3cihhdge3iqjytwjzmrxrju4tg5lz4cy4hhno4","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  7: {"name":"Marina","image":"ipfs://bafkreiaz54l4yzsjn2ixzlufz4c7see2oo3hx5gtqwp5miwndhezhnza24","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  8: {"name":"Fenrir","image":"ipfs://bafkreifjxy7obxr5rmwbqkncuv7jobrroub54vmiov2xwo7s77fhwwax6a","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  9: {"name":"Flora","image":"ipfs://bafkreiarguwolwrelaw4dh6lvwbxarkpc2pwm2juc3lduzt623uvevx4em","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  10: {"name":"Zero","image":"ipfs://bafkreigat5xw2daxgwb674dpdomcgmgkl44v6dntaunb6qyzaat77uoyp4","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  11: {"name":"Yuki","image":"ipfs://bafkreidoqurozgtjocxncouvauum5uriaxa4hhs6ubrcxp73was435egve","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  12: {"name":"Void","image":"ipfs://bafkreibukta7vj662kxopk46kz4dyoyqe2xo7czjy5sd72pjzqmgejbutu","attributes":[{"trait_type":"Type","value":"character"},{"trait_type":"Standard","value":"ERC-721"}]},
  1000: {"name":"Wooden Cottage","image":"ipfs://bafkreia5gnfkfobus4zyonmxef2naihsoytjcb3f6sp3vnqssdi6rirvtm","attributes":[{"trait_type":"Type","value":"house"},{"trait_type":"Standard","value":"ERC-1155"}]},
  1001: {"name":"Country Manor","image":"ipfs://bafkreia5rgmth43snfzpvx3dhow72kq6hytw6cnoaflf75ityrj3yzcuca","attributes":[{"trait_type":"Type","value":"house"},{"trait_type":"Standard","value":"ERC-1155"}]},
  1002: {"name":"Mystic Treehouse","image":"ipfs://bafkreih7tppvaafderlt7jqerapk7fxoayxttdycmxtppuv5gxazfxpmie","attributes":[{"trait_type":"Type","value":"house"},{"trait_type":"Standard","value":"ERC-1155"}]},
  2000: {"name":"Emerald Plains","image":"ipfs://bafkreifn2m37emfnpqydkdooibv6ucy4lq44ncqqazmb4evykhxj6vb7o4","attributes":[{"trait_type":"Type","value":"farm"},{"trait_type":"Standard","value":"ERC-1155"}]},
  2001: {"name":"Sunshore Coast","image":"ipfs://bafkreibkbez4jfghs2dhrjjhhhndifkqawosxsut3wxboxbohnvmnkcpam","attributes":[{"trait_type":"Type","value":"farm"},{"trait_type":"Standard","value":"ERC-1155"}]},
  2002: {"name":"Frostpeak Highlands","image":"ipfs://bafkreihqlkqjqrm2huocf5rlvv5zcses2j74rjnw6ef7dtq7rfxsajcpzq","attributes":[{"trait_type":"Type","value":"farm"},{"trait_type":"Standard","value":"ERC-1155"}]},
}

export function archiveMetadata(id){return records[id]}
export function previewMetadata(id){
  const original=archiveMetadata(id)
  const examples=catalog.get(id).traits.map(([trait_type,value])=>({trait_type,value}))
  return {...original,attributes:[...examples,...original.attributes]}
}
export function previewTraits(id){return parseTraits(previewMetadata(id))}
