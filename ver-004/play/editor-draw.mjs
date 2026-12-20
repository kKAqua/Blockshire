// An isolated, in-memory performance of the Editor's authored draw scene.
// No provider, receipts, local unlock store or game session is involved.
import {renderDraw} from './draw/index.mjs?v=e61a56a17ae127f1'
import {pools} from './draw/pools.mjs?v=e61a56a17ae127f1'

const keys=['hero','house','region']
export function startEditorDraw({design,enter,leave,editorVisible=true}){
  const host=document.getElementById('draw')
  const panels=['splash','game','world','dock','hud','draw','admission'].map(id=>document.getElementById(id))
  const previous=panels.map(el=>el.hidden)
  const draws=pools.map(({kind})=>({pool:kind,state:1,request:0n,held:[]}))
  const state={journey:{draws},playing:false}
  let dispose,ended=false
  function finish(run){
    if(ended)return
    ended=true
    dispose?.()
    panels.forEach((el,index)=>{el.hidden=previous[index]})
    run()
  }
  function performMany(ops){
    if(ended||!editorVisible)return
    for(const op of ops){
      const entry=draws[op.pool]
      if(!entry)continue
      if(op.action==='draw'&&entry.state===1){
        const pick=design.selection?.[keys[op.pool]]
        const id=BigInt(Number.isInteger(pick)&&pick>=0&&pick<pools[op.pool].count?pick:0)
        Object.assign(entry,{state:4,tokenId:id,held:[id]})
      }else if(op.action==='equip'&&entry.state===4&&entry.held.includes(op.id)){
        entry.equipped=op.id
      }
    }
    if(draws.every(d=>d.equipped!=null)){
      const [hero,house,region]=draws.map(d=>Number(d.equipped))
      finish(()=>enter({hero,house,region,scene:'farm'}))
    }
  }
  const quit=()=>finish(leave)
  function render(){
    dispose=renderDraw(host,{editor:true,account:'Editor · Local practice',state,
      rows:design.rows,project:design.project,art:design.art,perform:op=>performMany([op]),performMany,
      onExit:quit,isVisible:()=>editorVisible})
  }
  function control(name){
    if(ended||!editorVisible)return
    return host.firstElementChild?.shadowRoot?.querySelector('[data-op="'+name+'"]')
  }
  for(const el of panels)el.hidden=el.id!=='game'&&el.id!=='draw'
  try{render()}catch(error){finish(()=>{});throw error}
  return {
    visible(value){editorVisible=!!value},
    focus(){control('pool')?.focus({preventScroll:true})},
    open(section){
      if(section==='exit')quit()
      else if(section==='album'||section==='profile')control(section==='album'?'album':'menu')?.click()
    },
    art(next){if(!ended){design=next;render()}}
  }
}
