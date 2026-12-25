// Rehearsal only. Session storage retains presentation state, never wallet credentials.
// No provider, receipts, local unlock store or game session is involved.
import {renderDraw} from './draw/index.mjs?v=3631afc03772e338'
import {pools} from './draw/pools.mjs?v=3631afc03772e338'

const keys=['hero','house','region']
const memoryKey='blockshire:editor:004:genesis:practice:v1'
const selected=design=>pools.map(({kind,count})=>{
  const id=design.selection?.[keys[kind]]
  return Number.isInteger(id)&&id>=0&&id<count?id:0
})
export function resumeEditorDraw(design){
  try{
    const saved=JSON.parse(sessionStorage.getItem(memoryKey))
    if(saved?.selection===selected(design).join('/')&&Number.isInteger(saved.seen)&&saved.seen>=0&&saved.seen<=7)return saved
  }catch{}
  return null
}
export function startEditorDraw({design,enter,leave,editorVisible=true,arrival,remember=true}){
  const host=document.getElementById('draw')
  const panels=['splash','game','world','dock','hud','draw','admission'].map(id=>document.getElementById(id))
  const previous=panels.map(el=>el.hidden)
  const draws=pools.map(({kind})=>({pool:kind,state:1,request:0n,held:[]}))
  const state={journey:{draws},playing:false}
  let dispose,ended=false
  const saved=remember&&resumeEditorDraw(design)
  let seen=saved?.seen??0,selection
  function retain(){
    if(!remember)return
    try{sessionStorage.setItem(memoryKey,JSON.stringify({selection:selection.join('/'),seen}))}catch{}
  }
  function issue(){
    if(state.playing)return
    selection=selected(design)
    draws.forEach((entry,i)=>{
      const id=BigInt(selection[i])
      Object.assign(entry,{state:4,request:BigInt(i+1),bundled:true,tokenId:id,held:[id],equipped:id})
    })
    state.playing=true
    retain()
  }
  if(saved)issue()
  function finish(run){
    if(ended)return
    ended=true
    if(remember)try{sessionStorage.removeItem(memoryKey)}catch{}
    dispose?.()
    panels.forEach((el,index)=>{el.hidden=previous[index]})
    run()
  }
  function performMany(ops){
    if(ended||!editorVisible||ops.length!==1)return
    if(ops[0].action==='bundle'&&ops[0].mask===7)issue()
  }
  function visit(){
    if(!state.playing||seen!==7||!editorVisible)return
    const [hero,house,region]=selection
    const commit=()=>finish(()=>enter({hero,house,region,scene:'farm'}))
    if(!arrival)return commit()
    if(host.inert)return
    return arrival.fadePacks().then(commit)
  }
  const quit=()=>finish(leave)
  function render(){
    dispose=renderDraw(host,{editor:true,arrival:!!arrival,bundle:true,onEnter:visit,
      wasRevealed:pool=>!!(seen&(1<<pool)),
      onReveal:pool=>{seen|=1<<pool;retain()},
      account:'Editor · Local practice',state,
      rows:design.rows,project:design.project,art:design.art,perform:op=>performMany([op]),performMany,
      onExit:quit,isVisible:()=>editorVisible})
  }
  function control(name){
    if(ended||!editorVisible)return
    return host.firstElementChild?.shadowRoot?.querySelector('[data-op="'+name+'"]')
  }
  if(arrival)arrival.show('draw')
  else for(const el of panels)el.hidden=el.id!=='game'&&el.id!=='draw'
  try{render()}catch(error){finish(()=>{});throw error}
  return {
    visible(value){editorVisible=!!value},
    focus(){(control('batch')||control('pool'))?.focus({preventScroll:true})},
    open(section){
      if(section==='exit')quit()
      else if(section==='album'||section==='profile')control(section==='album'?'album':'menu')?.click()
    },
    art(next){if(!ended){design=next;render()}}
  }
}
