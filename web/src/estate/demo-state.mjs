import {kinds} from './geometry.mjs'
export const initial=[
  ['wheat','tomato','pumpkin','corn','carrot','strawberry','pumpkin','wheat','clover'],
  ['banana','pineapple','coffee','sugarcane','tomato','pineapple','coconut','corn','pumpkin'],
  ['iceflower','blueberry','potato','pumpkin','strawberry','iceflower','cranberry','wheat','pumpkin']
]
export const seedLists=initial.map((_,r)=>kinds.filter(k=>![['iceflower','coconut'],['iceflower','clover','cranberry'],['sugarcane','coconut','banana','pineapple','coffee','clover']][r].includes(k)))
export function newBeds(r){
  return initial[r].map((kind,i)=>({kind,phase:i===8?2:3,wet:false,age:i===8?9:20}))
}
export function farmWork(b,tool,seed){
  let op=tool==='auto'?(!b.phase?'seed':b.phase===3?'harvest':'water'):tool
  if(op==='seed'){
    if(b.phase)return {note:'This bed is already planted.'}
    Object.assign(b,{phase:1,kind:seed,age:0,wet:false})
  }else if(op==='water'){
    if(!b.phase)return {note:'Plant a seed first.'}
    if(b.phase===3)return {note:'Ready to harvest.'}
    if(b.wet)return {note:'Already watered.'}
    b.wet=true;b.age+=6
  }else if(op==='harvest'){
    if(b.phase!==3)return {note:b.phase?'Still growing.':'The bed is empty.'}
    const kind=b.kind
    Object.assign(b,{phase:0,kind:null,wet:false,age:0})
    return {op,kind}
  }
  return {op}
}
export function grow(beds,dt){
  for(const b of beds){
    if(b.phase!==1&&b.phase!==2)continue
    b.age+=dt*(b.wet?1.45:1)
    b.phase=b.age>=20?3:b.age>=7?2:1
  }
}
export function confirmedBeds(plots){
  return Array.from({length:9},(_,i)=>{
    const bed=plots?.[i]
    if(!bed||bed.empty||!kinds[bed.crop])return {phase:0}
    return {kind:kinds[bed.crop],phase:bed.mature?3:bed.progress>=.35?2:1,wet:Boolean(bed.watered)}
  })
}
