import {mountPracticeGate} from '../../ver-004/play/practice-trail.mjs?v=multifarm1'
import {draft,trialFor,scoutPlan,subscribeRules,equipLimit} from '../../toolbox/pet-rules.mjs?v=camp1'
const key='blockshire:editor:crossings:1:'
export const names=['Firefly Forest','Tidal Cavern','Aurora Ruins']
const memo=new Map()
function get(k){
  try{return localStorage.getItem(key+k)}catch{return memo.get(k)}
}
function set(k,v){
  try{localStorage.setItem(key+k,String(v))}catch{memo.set(k,String(v))}
}
export const paid=r=>Math.max(0,Number(get(r))||0)
export const cost=()=>Math.max(1,Math.min(9999,Math.floor(Number(get('fee'))||100)))
export function fee(amount){set('fee',amount)}
export function reset(r){set(r,0)}
export function eligible(r){return scoutPlan(r,trialFor(r))}
export const editorRoutes={paid,cost,eligible,record:set,subscribeRules,equipLimit,cooldown:()=>draft().cooldown}
export function mountGate(options){return mountPracticeGate({...options,routes:editorRoutes})}
