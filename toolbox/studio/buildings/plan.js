// Model turns stay in quarter-turn units. Version 2 stores integer bearings,
// not floating point fractions, so saving never accumulates angle drift.
const degrees=s=>Math.round((s.turn||0)*90)%360
function cameraTurn(s){
  const a=degrees(s)
  return (s.flip?(360-a)%360:a)/90
}
function planHeading(s){
  const [x,y]=street(s,s.dx,s.dz)
  return ['东','东南','南','西南','西','西北','北','东北'][(Math.round(Math.atan2(2*(y-s.y),x-s.x)*4/Math.PI)+8)%8]
}
function packPlan(list=sites){
  const buildings=list.map(({id,x,y,turn=0})=>({id,x,y,turn}))
  if(typeof scenery==='undefined'&&buildings.every(p=>Number.isInteger(p.turn)))return {version:1,buildings}
  return {version:2,buildings:buildings.map(p=>({id:p.id,x:p.x,y:p.y,angle:degrees(p)})),
    scenery:typeof scenery==='undefined'?[]:scenery.map(({kind,x,y,face})=>({kind,x,y,face})),
    paving:typeof packPaving==='function'?packPaving():[]}
}
function invalidPlan(){throw Error('布局格式错误，请使用此广场导出的文件或链接')}
function parsePlan(doc){
  if(![1,2].includes(doc?.version)||!Array.isArray(doc.buildings)||doc.buildings.length!==sites.length)invalidPlan()
  const index=new Map()
  for(const item of doc.buildings){
    if(!item||typeof item.id!=='string'||index.has(item.id))invalidPlan()
    const {id,x,y}=item,a=doc.version===1?item.turn:item.angle
    if(![x,y,a].every(Number.isSafeInteger)||x<0||x>3470||y<0||y>1707||a<0||a>(doc.version===1?3:359))invalidPlan()
    index.set(id,{id,x,y,turn:doc.version===1?a:a/90})
  }
  return sites.map(s=>index.get(s.id)||invalidPlan())
}
// Only validated catalogue items and road edits travel with a link. The
// stable ordering of the type codes must not depend on catalogue sorting.
function shareURL(){
  const base=location.origin+location.pathname+'#layout/'
  const plan=packPlan()
  if(plan.version===1)return base+plan.buildings.map(p=>[p.id,p.x,p.y,p.turn].join('.')).join('~')
  const num=n=>n.toString(36)
  return base+'v2!'+plan.buildings.map(p=>[p.id,num(p.x),num(p.y),num(p.angle)].join('.')).join('~')+'!'+
    plan.scenery.map(p=>[num(sceneryCodes.indexOf(p.kind)),num(p.x),num(p.y),num(p.face)].join('.')).join('~')+'!'+
    plan.paving.map(num).join('.')
}
function parseShare(fragment){
  if(typeof fragment!=='string'||fragment.length>48000)invalidPlan()
  if(!fragment.startsWith('v2!')){
    if(fragment.length>650)invalidPlan()
    return {version:1,buildings:fragment.split('~').map(entry=>{
      if(!/^[a-z]+\.\d{1,4}\.\d{1,4}\.[0-3]$/.test(entry))invalidPlan()
      const [id,x,y,t]=entry.split('.')
      return {id,x:Number(x),y:Number(y),turn:Number(t)}
    })}
  }
  const parts=fragment.split('!')
  if(parts.length!==4)invalidPlan()
  const read=v=>{if(!/^[a-z0-9]{1,7}$/.test(v))invalidPlan();return parseInt(v,36)}
  const rows=v=>v?v.split('~').map(entry=>{
    const a=entry.split('.')
    if(a.length!==4)invalidPlan()
    return [a[0],...a.slice(1).map(read)]
  }):[]
  return {version:2,buildings:rows(parts[1]).map(([id,x,y,angle])=>({id,x,y,angle})),
    scenery:rows(parts[2]).map(([id,x,y,face])=>({kind:sceneryCodes[read(id)],x,y,face})),
    paving:parts[3]?parts[3].split('.').map(read):[]}
}
