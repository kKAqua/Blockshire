import {mountPracticeGate,repairQuote} from '../../ver-005/play/practice-trail.mjs?v=multifarm1'
import {draft,trialFor,scoutPlan,subscribeRules,equipLimit} from '../../toolbox/pet-rules.mjs?v=camp1'
const key='blockshire:editor:ver-005:crossings:'
export const names=['Firefly Forest','Tidal Cavern','Aurora Ruins']
const memo=new Map()
function get(k){
  try{return localStorage.getItem(key+k)}catch{return memo.get(k)}
}
function set(k,v){
  try{localStorage.setItem(key+k,String(v))}catch{memo.set(k,String(v))}
}
function charge(r){
  const raw=get(r)
  if(!raw||!/^(0|[1-9][0-9]*)(?:[.][0-9]{1,2})?$/.test(raw))return null
  const value=Number(raw)
  return Number.isSafeInteger(Math.round(value*100))?value:null
}
export const paid=r=>charge(r)??0
export const repaired=r=>charge(r)!==null
export function reset(r){set(r,'')}
export function repairLabel(r){
  const offer=repairQuote(r)
  if(offer.closed)return '停售'
  if(offer.error)return offer.price?offer.price+' SEED · 试玩精度不支持':'暂不可用'
  return (offer.amount?offer.price+' SEED':'免费')+(offer.revision?'':' · 默认')
}
export function eligible(r){return scoutPlan(r,trialFor(r))}
export const editorRoutes={paid,repaired,quote:repairQuote,eligible,record:set,subscribeRules,equipLimit,cooldown:()=>draft().cooldown}
export function mountGate(options){return mountPracticeGate({...options,routes:editorRoutes})}
