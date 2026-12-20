import {faces} from '../pet-motion.mjs?v=flight1'
import {study,flying} from '../pet-flight.mjs?v=6'

// Saved finals and drafts embed their strips. Match the full decoded RGBA
// (not the platform-specific PNG compression) before replacing a legacy clip.
// In order: Genesis Walk at 45896184, first 64px Fly, and the original 160px
// Phoenix front at c1f46a60. Each entry covers all eight frames, left to right.
const legacy={
  '5/front':[
    '8f7a2b841443460eb0e68b22f7c49ca1d39999a901b4e2fe337614a284cced29',
    'f6765cbfce05d57a50ffc848b6e9fe36a76a3018c1551a347cd1b4b5a1519559'
  ],
  '5/side':[
    '2bb68ade59798fbdcbebcc8989d4a86c49deb38e63cf983af7ebf3de54feb48f',
    '044faa7857a85eee96234712b83c21f63a9330a767eea6c7f6b66ef54ae91201'
  ],
  '5/back':[
    '11585b4b660c68635f9f6e8ccac30f38851a6394583b37359c126dae1137af22',
    '428e949c80ad7e919a47d0021cbe451714b769010c518e2b105103015bc26b60'
  ],
  '7/front':[
    '1f471a90484e12fec3e0746fbfffeece37b607fbe8853a581b1a4bfbb9d64ac4',
    '004217557187f29daf61583ea49d1aa38318c6ed84fcb028c85934f860a99897'
  ],
  '7/side':[
    '98dd04b1400abb5c33fecba5b38e436894dda22238c54429ac64655283fcfb58',
    '882c47b889df1b5c6a2dcd1e8d6a9b17667146c6b4182813d8dd10892258cce2'
  ],
  '7/back':[
    'dd67cd1314ea1a780773058655c39b411bfc2a6bb566aa9f3701e1fce8849e8d',
    '94c31a0458bb5da9f85f13356d0f6316bfa4f3ef1ce020cdc5df29aa487da121'
  ],
  '9/front':[
    '129e2a9e6eb0adced8ecbb244b2ec096e359b613117fccb5b75fc8dc7cddbab2',
    '63efc24f9fec491ce4a6775a74339576e4ad595a373389710a46ff0cc680f3a6',
    '70fef367eb17e915f7149b9340fa92748d332f88750b0d736a720b5559cb7efc'
  ],
  '9/side':[
    '6e852ebf5f8dbba2c5057682b322e3d78441a3f3454568cf7caabe383b342320',
    'b07961959488f7e5931534eb0e8e909918d63205eee5339a1cccbd8ee61c1db8'
  ],
  '9/back':[
    '617ec749b1beb209b1bb4a38ff6b2e8283d445802b22fc788d113e17e1bf7d7f',
    'a45cbcb214acd3c9da977aa24af355d08629178c0bebecf7b9c319da5d598192'
  ],
  '13/front':[
    '3d5d251908510e7ba8c923a6b59925060606e08d837bb39b39435c20f3815d83',
    '82a3bf1cfa385bfce5f769cc0a68cdc90be07694e4822ed83638281a8f16d8c9'
  ],
  '13/side':[
    '1b6b6590c26054c948d618504f8a9751e1b4c23648926ca30c3f6bae8345a795',
    'c41db506c78207fc744845bd2b46f6d3fb8edebb81d393036b1206c6e7342381'
  ],
  '13/back':[
    'd29c1857912550c17796c1438ecf5eba387d761d3a6891d38c0a1e201b494049',
    'abc16a41d722b6ab9c5796c62abf1e85c4b8da78d97e28f60cc0435949bbf365'
  ],
  '15/front':[
    'b28c7b86510b7bb728f4dc436399bd2f42964933f694416fbc31049f470a0ab0',
    'd289fc21a92b2533d225099b7e3636c6f0d33f8cb459e87b671bca7ebe83dc0b'
  ],
  '15/side':[
    '79c6c979df64808bec18a9fd3337bca7123d550b0c54c6ef85b5cc03c6ac2626',
    'eb363f13cc27d3656cbde1636552671c86e37c5ea444075e0e3271b48e94bb06'
  ],
  '15/back':[
    '79677bc166a9371269409a3dad3f70166200afe854f744c72d0965e39ebbd7ab',
    '5e780153aadc452ef67c310104c97c423bae19a52642b1e3c5910aca4a291aed'
  ],
}

export async function matchesLegacy(id,face,rgba){
  const known=legacy[id+'/'+face]
  if(!known||!globalThis.crypto?.subtle)return false
  const bytes=await crypto.subtle.digest('SHA-256',rgba)
  return known.includes(Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join(''))
}

async function stockStrip(id,face,src){
  if(!src.startsWith('data:image/png'))return false
  try{
    const img=new Image()
    img.src=src
    await img.decode()
    const {naturalWidth:w,naturalHeight:h}=img
    if(w!==h*8||!(h===64||h===160&&id===9&&face==='front'))return false
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const ctx=canvas.getContext('2d')
    ctx.drawImage(img,0,0)
    return await matchesLegacy(id,face,ctx.getImageData(0,0,w,h).data)
  }catch{
    // Unknown artwork stays with its owner, including when canvas reads fail.
    return false
  }
}

function catalogView(id,face,src){
  const path=globalThis.BS_CATALOG?.find(item=>item.key==='Wildlife/1/'+id)?.assets?.[face]
  return !!path&&(src===path||src===new URL('../'+path,import.meta.url).href)
}

// Only the working copy is upgraded. The original revision stays available
// for Compare. An explicit latest-flight preview never enters the saved copy.
export async function resolveFlight(id,art){
  if(!flying(id))return art
  const current=study(id),patch={}
  await Promise.all(faces.map(async face=>{
    const key=face+'-walk',src=art[key]
    if(src===current[key])return
    const stock=src?await stockStrip(id,face,src)
      :art[face]===current[face]||catalogView(id,face,art[face])
    if(stock)patch[key]=current[key]
  }))
  return Object.keys(patch).length?{...art,...patch}:art
}

export function previewFlight(id,art){
  if(!flying(id))return art
  const current=study(id),preview={...art}
  for(const face of faces)preview[face+'-walk']=current[face+'-walk']
  return preview
}
