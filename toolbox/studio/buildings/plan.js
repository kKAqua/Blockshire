// Persist only user-controlled values. Dimensions, artwork and interaction
// targets always come from the current build, never from imported JSON.
function packPlan(list=sites){
  return {version:1,buildings:list.map(({id,x,y,turn=0})=>({id,x,y,turn}))}
}
function parsePlan(doc){
  const invalid=()=>{throw Error('布局文件格式错误，请使用此广场导出的 JSON')}
  if(doc?.version!==1||!Array.isArray(doc.buildings)||doc.buildings.length!==sites.length)invalid()
  const index=new Map()
  for(const item of doc.buildings){
    if(!item||typeof item.id!=='string'||index.has(item.id))invalid()
    const {id,x,y,turn}=item
    if(![x,y,turn].every(Number.isSafeInteger)||x<0||x>3470||y<0||y>1707||turn<0||turn>3)invalid()
    index.set(id,{id,x,y,turn})
  }
  return sites.map(s=>index.get(s.id)||invalid())
}
function cameraTurn(s){
  return ((s.flip?-1:1)*(s.turn||0))&3
}
function planHeading(site){
  const [u,v]=street(site,site.dx,site.dz)
  return (u<site.x?'西':'东')+(v<site.y?'北':'南')
}
