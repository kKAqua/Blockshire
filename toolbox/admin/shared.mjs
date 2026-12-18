// Only the plan and display traits cross tool boundaries. Never share session,
// signing, chain, account, manifest, operation or treasury state.
import { initial, metadata, races } from './model.mjs'
import { allFields, bonusFields, specialFields, supports, specialRow, withTalents } from './talents.mjs'
export const assetKey = r => [r.collection,r.g ?? 1,r.id].join('/')
export const traitMap = a => Object.fromEntries((a?.metadata?.attributes || []).map(t=>[t.trait_type,t.value]))
export const effectNames = allFields.map(k=>withTalents({attributes:[]},{[k]:1}).attributes[0].value)
const numeric = (v,label) => {
  if(!/^\d+$/.test(String(v)) || !Number.isSafeInteger(Number(v))) throw Error(label+' 须为非负整数')
  return Number(v)
}
function toIndex(arr,v){
  const i=arr.findIndex(x=>x.toLowerCase()===String(v).trim().toLowerCase())
  if(i<0)throw Error('未识别的属性值 '+v)
  return i
}
export function readBonuses(a,c) {
  const x = traitMap(a)
  const fields=Object.fromEntries(allFields.map(k=>[k,0]))
  function set(i,v){
    const value = numeric(v,'加成')
    if((value && !supports(c,i)) || value>65535 || ([7,11].includes(i) && value>10000)) throw Error('该天赋或数值不适用于此款式')
    fields[allFields[i]] = value
  }
  effectNames.forEach((name,i)=>{
    if(Object.hasOwn(x,name+' (bps)'))set(i,x[name+' (bps)'])
  })
  if(x.Effect && x.Effect!=='None')set(toIndex(effectNames,x.Effect),x['Bonus (bps)'])
  else if(Number(x['Bonus (bps)']))throw Error('请先在 Studio 选择天赋')
  return fields
}
// Explicit allowlist of fields with a lossless conversion to GenesisPlan.
// Derived durations, water capacities and text labels remain visible in Studio.
export function projectAsset(p,r,a,previous={}) {
  const c=r.c, id=Number(r.id), i=id%1000, t=traitMap(a)
  const changed = name => Object.hasOwn(t,name) && previous[name]!==t[name]
  const write=(obj,k,label,convert=Number)=>{
    if(changed(label)) obj[k]=numeric(convert(numeric(t[label],label)),label)
  }
  if(c<4 && (changed('Effect') || changed('Bonus (bps)') || effectNames.some(n=>changed(n+' (bps)')))){
    const b=readBonuses(a,c)
    if(c===3)p.petGrowth[id-1]=b.growth
    else for(const k of bonusFields)[p.characters,p.houses,p.farms][c][id][k]=b[k]
    p.special[specialRow(c,id)]=specialFields.map(k=>b[k])
  }
  if(c===0 && changed('Race'))p.races[id]=toIndex(races,t.Race)
  if(c===2 && changed('Climate'))p.climates[id]=1+toIndex(['Plains','Coast','Highlands'],t.Climate)
  if((c===4||c===5)&&changed('Crop tags')){
    const tags=String(t['Crop tags']).trim()
    p.cropTags[i]=!tags||tags==='None'?0:tags.split(/[\/,]/).reduce((m,k)=>m|(1<<toIndex(['Tropical','Flower','Cold'],k)),0)
  }
  if(c===4){
    write(p.crops[i],'baseBlocks','Base duration (blocks)')
    write(p.crops[i],'units','Base harvest (units)')
    write(p.crops[i],'waterDays','Water interval (blocks)',v=>v/43200)
  }
  if(c===6){
    write(p.breeds[i],'blocks','Base duration (blocks)')
    write(p.breeds[i],'amount','Feed units')
    write(p.breeds[i],'food','Feed item ID',v=>v-4000)
    write(p.breeds[i],'feedHours','Feed interval (blocks)',v=>v/1800)
    write(p.thirst,i,'Water per block')
  }
  if(c===8 || c===10)write(p,c===8?'fertilizerBps':'feedBps','Bonus (bps)')
  if(c===11 || c===12){
    const tool=c===11?p.can:p.bucket
    write(tool,'uses','Uses per fill')
    write(tool,'costBps','Well cost (bps)')
  }
  return p
}
export function decorate(rows,bs) {
  for(const r of rows){
    const a=bs.get(assetKey(r))
    if(!a)continue
    const name=String(a.name||a.metadata?.name||r.name)
    if(r.zh===r.name)r.zh=name
    else if(a.nameZh)r.zh=String(a.nameZh)
    r.name=name
    r.image=a.image
  }
}
export async function sharedPlan(data,plan,bs,digest){
  const assets={}
  const state=initial(data,plan)
  for(const r of state.rows){
    const key=assetKey(r), a=bs.get(key)
    if(!a)continue
    const {doc}=await metadata(state,r,structuredClone(a.metadata))
    const t=traitMap({metadata:doc})
    assets[key]={name:a.name,revision:a.revision,attributes:doc.attributes,effect:t.Effect??'None',bps:t['Bonus (bps)']??0,source:traitMap(a)}
  }
  return {schema:1,savedAt:Date.now(),digest,plan,assets}
}
