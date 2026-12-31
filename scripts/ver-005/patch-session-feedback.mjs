// Apply after patchGameSession in the disposable 005 tree. The frame only
// receives nine display codes. No provisional crop, yield, tool or bag changes.
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'

export function patchSessionFeedback(root){
  const edit=(name,changes)=>{
    const path=join(root,'frontend/ver-005/game',name)
    let text=readFileSync(path,'utf8')
    for(const [before,after] of changes){
      if(text.split(before).length!==2)throw Error('Review plot feedback in '+name+' near '+before.slice(0,54))
      text=text.replace(before,()=>after)
    }
    writeFileSync(path,text)
  }
  edit('game-session-queue.mjs',[
    ['  return {enqueue,cancel,busy:',`  function plotWork(id,submitted=[]){
    const hints=Array(9).fill(0)
    function add(step){
      const index=step.args[0]
      if(step.target!=='Homestead'||!Number.isInteger(index)||index<0||index>8||hints[index])return
      hints[index]=1+['plant','water','harvest','fertilize'].indexOf(step.method)
    }
    for(const step of submitted)add(step)
    for(const item of [...running,...waiting])if(item.id===id)add(item.step)
    return hints
  }
  return {enqueue,cancel,plotWork,busy:`]
  ])
  edit('game-session-relay.mjs',[
    ['  return {pending,submit,reconcile}',`  // Recovery may outlive the local queue. Retain only in-memory steps for this grant.
  return {pending,submit,reconcile,submitted:id=>record?.grantId===id&&steps?steps:[]}`]
  ])
  edit('game-session.mjs',[
    ['  const stop=()=>{',`  let paint
  function showWork(){
    // A detached scene must never affect a submitted operation.
    try{
      if(!paint)return
      const id=active?.grant.farm===state().farmRoster?.active?active?.id:null
      paint(id?queue.plotWork(id,relay.submitted(id)):[])
    }catch{}
  }
  const stop=()=>{`],
    ['    queue.cancel()','    queue.cancel()\n    showWork()'],
    ['    enqueue:(plan,send,notify)=>queue.enqueue(plan,active.id,send,notify),',`    watchWork:fn=>{paint=fn},showWork,
    enqueue(plan,send,notify){
      const result=queue.enqueue(plan,active.id,send,notify)
      showWork()
      return result.finally(showWork)
    },`],
    ['resume:relay.reconcile,','resume:()=>relay.reconcile().finally(showWork),']
  ])
  edit('game.mjs',[
    ['    session=connected',`    session=connected
    connected.gameSession?.watchWork(hints=>{if(session===connected)world?.plotWork(hints)})`],
    ['        routeGate.sync()',`        session?.gameSession?.showWork()
        routeGate.sync()`],
    ['  if(sceneKind===\'farm\')routeGate.sync(true)',`  if(sceneKind==='farm'){
    session?.gameSession?.showWork()
    routeGate.sync(true)
  }`]
  ])
  edit('world/index.mjs',[
    ['  return {update,travel,focus,adopt,arrange,destroy(){',`  // Do not rebuild the world or disturb a walking route to animate a pending click.
  function plotWork(hints){
    if(!closed&&loaded&&scene.kind==='farm'&&!data.visiting)
      send({type:'plotWork',hints:Array.from({length:9},(_,i)=>valid(hints[i],1,4)?hints[i]:0)})
  }
  return {update,travel,focus,adopt,arrange,plotWork,destroy(){`]
  ])
  // Update the source and its checked-in generated copy together. Labels are
  // also used for proximity text on touch screens and keyboard navigation.
  for(const file of ['world/player.js','world/runtime.js'])edit(file,[
    ['function drawBedTag(c,x,y,b,t,i){',`let pendingPlots=[]
const workLabels=['','Sowing','Watering','Harvest / clear','Fertilizing']
function drawPlotWork(c,x,y,op,t){
  const phase=reduced?-1:Math.floor(t*4)%3
  const ink='#271f2e',light='#ffecab'
  c.save()
  c.translate(Math.round(x),Math.round(y)+10)
  const dot=(color,x,y,w=1,h=1)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  dot(ink,-11,-4,22,9)
  dot(ink,-10,-5,20,11)
  dot('#674452',-10,-3,20,7)
  dot('#ffc167',-9,-4,18)
  if(op===1){
    dot('#abef7b',-6,-1,1,5);dot('#abef7b',-9,-2,3,2);dot('#d8ff9a',-5,-3,3,2)
  }else if(op===2){
    dot('#69d7fb',-6,-3,1,6);dot('#69d7fb',-7,-1,3,5);dot('#69d7fb',-8,0,5,3);dot('#eaffff',-7,0,1,2)
  }else if(op===3){
    dot('#ffca82',-9,2,3,2);dot('#e3edf5',-6,1,3,1);dot('#e3edf5',-4,-2,2,3);dot('#fff6e1',-7,-3,4,1)
  }else{
    dot('#ffc37c',-9,0,7,3);dot('#ffe49d',-8,-2,2,1);dot('#ffe49d',-5,-3,1,2);dot(ink,-7,1);dot(ink,-5,1)
  }
  for(let k=0;k<3;k++)dot(phase<0||k===phase?light:'#ac8174',k*3,k===phase?-2:0,2,2)
  c.restore()
}
function drawBedTag(c,x,y,b,t,i){
  if(pendingPlots[i])return drawPlotWork(c,x,y,pendingPlots[i],t)`],
    ["    if(p?.locked)return prefix+lockTip(live.plots",`    if(pendingPlots[hit.plot])return prefix+' · '+workLabels[pendingPlots[hit.plot]]+' pending'
    if(p?.locked)return prefix+lockTip(live.plots`],
    ["  else if(data.type==='light'&&BS)",`  else if(data.type==='plotWork'&&BS&&BS.scene.kind==='farm'&&!live.visiting){
    pendingPlots=Array.from({length:9},(_,i)=>{
      const n=data.hints?.[i]
      return Number.isInteger(n)&&n>0&&n<workLabels.length?n:0
    })
  }
  else if(data.type==='light'&&BS)`]
  ])
}
