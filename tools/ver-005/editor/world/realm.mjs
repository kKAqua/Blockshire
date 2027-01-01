import {newScreens} from './realm-screens.mjs'
// Create once, then let the editor, player and exporter share the same documents.
// Nothing in these blueprints runs during per-frame rendering or draft restore.
import {marketMap} from './river-market.mjs'
import {homesteadMaps} from './homesteads.mjs'
import {interiorMaps} from './interiors.mjs'
import {hero,grid,reach,nearby,spot,obj,validate,appearance} from './world.mjs'

export const district=id=>id==='market'?'河畔市场':
 /^(tavern|forge|fishery|tailor|furnisher)-/.test(id)?'商业街':
 /^farm-/.test(id)?'农场':/^ranch-/.test(id)?'牧场':/^wild-/.test(id)?'秘境':
 /^room-/.test(id)?'住宅':'自建场景'
export const landmarks={stalls:'果蔬摊',trade:'交易摊',camp:'旅商营地',news:'公告栏',bridge:'石桥'}
export function resolvePlace(project,id){
 const focus=Object.hasOwn(landmarks,id)
 const map=project.maps.find(m=>m.id===(id==='layout'||focus?'market':id))
 return {map,focus:focus?map?.objs.find(o=>o.landmark===id):undefined}
}
export function createRealm(){
 const maps=[marketMap(),...interiorMaps(),...homesteadMaps()]
 for(const m of maps){
  let cast=maps.indexOf(m)
  for(const o of m.objs)if(o.kind==='villager'&&o.actor==null)o.actor=(cast++*7+3)%13
  const region=/^farm-([0-2])-/.exec(m.id)?.[1]
  for(const o of m.objs){
   if(region&&o.target==='wild-'+region)o.unlock=['plains-bridge','coast-skiff','highlands-bridge'][region]
  }
 }
 return {format:'blockshire.world.005',start:'market',maps,screens:newScreens()}
}
// Doors are ordinary editable objects. If automatic return placement fails,
// neither map is edited. Existing exits always take precedence.
export function pairDoor(p,m,o,destination){
 if(!destination||!m.objs.includes(o)||m===destination||o.locked||o.kind==='hero')throw Error('请选择当前场景中的入口和另一个场景')
 const back=returnSign(destination,m)
 const next={...o,target:destination.id}
 const insert=!destination.objs.includes(back)
 const maps=[{...m,objs:m.objs.map(a=>a===o?next:a)},insert?{...destination,objs:[...destination.objs,back]}:destination]
 validate({...p,maps:p.maps.map(a=>a===m?maps[0]:a===destination?maps[1]:a)},true)
 if(insert)destination.objs.push(back)
 Object.assign(o,next)
}
function returnSign(destination,m){
 let back=destination.objs.find(a=>a.target===m.id)
 if(!back){
  const h=hero(destination)
  if(!h)throw Error('目标场景没有出生点')
  const graph=reach(destination,h)
  const id=1+Math.max(0,...destination.objs.map(a=>a.id))
  for(let d=2;!back&&d<=destination.n*2;d++){
   for(let i=-d;i<=d&&!back;i++)for(const j of [d-Math.abs(i),Math.abs(i)-d]){
    if(!graph.has(h.x+i,h.y+j))continue
    const sign={...obj('sign',h.x+i,h.y+j,0,0,id),solid:false,name:('返回 · '+m.title).slice(0,32),target:m.id}
    if(spot(destination,sign)){back=sign;break}
   }
  }
  if(!back)throw Error('请先在目标场景腾出返程位置')
 }
 return back
}
// Stage both new exits before changing the open document. A full map, bad
// spawn or invalid route must leave both the draft and undo stack untouched.
export function addConnectedMap(p,current,next){
 const exit=next.objs.find(o=>o.kind==='roomDoor'&&!o.target)||returnSign(next,current)
 if(!next.objs.includes(exit))next.objs.push(exit)
 pairDoor({...p,maps:[...p.maps,next]},next,exit,current)
 p.maps.push(next)
}
// One house interior can be visited from three climates. Track the actual
// farm during play only. A custom destination is never replaced.
export function destinations(p,from,to){
 const match=from==='market'&&/^farm-([012])-0$/.exec(to)
 if(!match)return p.maps.filter(m=>m.id===to)
 return p.maps.filter(m=>[0,1,2].some(i=>m.id==='farm-'+match[1]+'-'+i))
}
export function travel(state,from,to){
 if(/^farm-[012]-[012]$/.test(from))state.farm=from
 if(state.farm&&/^farm-[012]-[012]$/.test(to)){
  if(/^room-[012]-/.test(from)&&to==='farm-0-'+from[5]&&state.farm[7]===from[5])return state.farm
  if(/^(ranch|wild)-[012]$/.test(from)&&to==='farm-'+from.at(-1)+'-0'&&state.farm[5]===from.at(-1))return state.farm
 }
 return to
}
export function arrival(m,origin){
 const h=hero(m),graph=reach(m,h,grid(m))
 const gate=m.objs.find(o=>o.target===origin)||m.objs.find(o=>o.target&&(
  (m.id==='market'&&/^farm-[012]-[012]$/.test(origin)&&o.target===origin.slice(0,-1)+'0')||
  (/^farm-[012]-[012]$/.test(origin)&&travel({farm:origin},m.id,o.target)===origin)
 ))
 if(!gate)return {x:h.x,y:h.y}
 const end=nearby(m,graph,gate)?.at(-1)
 return end?{x:end.x,y:end.y}:{x:h.x,y:h.y}
}
export function makeCluster(name,objects){
 if(!name?.trim()||objects.length<2||objects.length>100||objects.some(o=>o.kind==='hero'))throw Error('请选 2 至 100 件物品，不含出生点')
 const x=Math.min(...objects.map(o=>o.x)),y=Math.min(...objects.map(o=>o.y))
 return {name:name.trim().slice(0,32),objects:objects.map((o,i)=>({
   ...obj(o.kind,o.x-x,o.y-y,o.r,o.v,i+1),...appearance(o),h:o.h,name:o.name,solid:o.solid,...(o.slice?{slice:o.slice}:{})
 }))}
}
export function stampCluster(m,kit,x,y){
 if(m.objs.length+kit.objects.length>1200)throw Error('组件数量超过 1200')
 let id=Math.max(0,...m.objs.map(o=>o.id))
 const batch=structuredClone(kit.objects).map(o=>({...o,x:o.x+x,y:o.y+y,id:++id}))
 const temp={...m,objs:m.objs.slice()}
 for(const o of batch){
  if(id>1e8||!spot(temp,o))throw Error('组合占地冲突，请换一个位置')
  temp.objs.push(o)
 }
 m.objs=temp.objs
 return batch
}
