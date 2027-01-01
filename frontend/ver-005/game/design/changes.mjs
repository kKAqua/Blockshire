// Sparse field replacement per scene. Arrays are atomic so deletions and
// ordering survive export. Image bytes stay in the separately reviewed art set.
const different=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
export function designChanges(base,local){
  const originals=new Map(base.project.scenes.map(s=>[s.id,s]))
  const scenes={}
  for(const scene of local.project.scenes){
    const prior=originals.get(scene.id)
    if(!prior){
      scenes[scene.id]=scene
      continue
    }
    const changes={}
    for(const k of ['name','settings','layers','links']){
      if(different(prior[k],scene[k]))changes[k]=scene[k]
    }
    if(Object.keys(changes).length)scenes[scene.id]=changes
  }
  const flags=different(base.project.flags,local.project.flags)?local.project.flags:undefined
  const media=Object.keys(local.art).filter(k=>k.startsWith('user/')&&local.art[k]!==base.art[k])
  const versions=new Map(base.rows.map(r=>[r.key,r.revision]))
  const finals=[]
  for(const {key,revision} of local.rows){
    if(!versions.has(key)||versions.get(key)>=revision)continue
    const prefix='studio/'+key+'/'
    const files=Object.keys(local.art).filter(k=>k.startsWith(prefix)&&local.art[k]!==base.art[k]).map(k=>k.slice(prefix.length))
    finals.push({key,revision,files})
  }
  return {format:'blockshire-scenes',version:1,source:base.project.id,scenes,flags,media,finals}
}

export function applyChanges(base,delta){
  if(delta?.format!=='blockshire-scenes'||delta.version!==1||delta.source!==base.id)throw Error('Editor source does not match')
  if(delta.media?.length||delta.finals?.length)throw Error('Review the corresponding Editor assets and Studio finals before importing layout changes.')
  const scenes=new Map(base.scenes.map(s=>[s.id,s]))
  for(const [id,scene] of Object.entries(delta.scenes)){
    scenes.set(id,{...scenes.get(id),...scene,id})
  }
  return {...base,scenes:[...scenes.values()],flags:delta.flags||base.flags}
}
