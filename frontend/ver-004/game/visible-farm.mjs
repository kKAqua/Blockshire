// A deadline only triggers a read. Shared feed, weather and production
// outcomes must come from the contracts, never from extrapolated meters.
function due(pen,tick){
  const care=pen.care||pen
  const delays=[care.hungryAfter,care.stopAfter,care.criticalAfter,care.dieAfter]
  return pen.animals?.some(a=>a.occupied&&!a.dead&&(
    (a.nextMeal>0&&a.nextMeal<=tick)||
    (!a.resolved&&a.ready>0&&a.ready<=tick)||
    (a.individual?.expiresAt>0&&a.individual.expiresAt<=tick)||
    Number(a.lastFed)+Number(delays[a.stage])<=tick))
}

// Cache only the scene's display rows. Never promote these partial reads
// to an actionable snapshot or rebuild a panel with a player's draft.
export function createVisibleFarm({readPlot,readPens}){
  let link,scene,visit=0
  return async function hydrate(c,s,frame,sceneKind,valid,update){
    const farm=sceneKind==='farm',garden=s?.journey?.garden
    if(scene!==sceneKind){scene=sceneKind;visit++}
    if(!garden||(!farm&&sceneKind!=='ranch'))return
    const block=frame?.blockTag,account=c.account
    if(!Number.isSafeInteger(block)||block<=0||block<s.blockTag||!valid())return
    const source=()=>farm?s.journey.garden.plots:s.ranch?.pens
    const rows=source()
    if(!rows?.length)return
    // Travelling between scenes must not roll untouched rows back to
    // the initial account snapshot while the next group is being read.
    if(link?.state!==s||link.account!==account)link={state:s,account}
    if(link[sceneKind]?.rows!==rows)
      link[sceneKind]={rows,display:rows,cursor:0,next:0,failures:0}
    const l=link[sceneKind],entered=visit
    // Repeated heads within a single game tick cannot advance growth.
    // Transactions and account events still bypass this display throttle.
    if(l.busy||block<l.next||frame.tick===l.tick)return
    const at={blockTag:block}
    l.busy=true
    l.next=block+2
    try{
      let patch,cursor=l.cursor
      if(farm){
        // Walk the nine visible beds in groups of at most three.
        const plots=l.display.slice(),batch=[]
        for(let n=0;n<Math.min(9,plots.length)&&batch.length<3;n++){
          const i=cursor
          cursor=(cursor+1)%Math.min(9,plots.length)
          const p=plots[i]
          if(p?.used&&!p.locked&&!p.dead)batch.push(i)
        }
        if(!batch.length)return
        await Promise.all(batch.map(async i=>{
          plots[i]=await readPlot(c.c,account,i,at)
        }))
        patch={plots}
      }else{
        const pens=l.display,open=Math.min(3,pens.length,garden.unlockedPens)
        if(!open)return
        // readPens rebases all open troughs together. Only one due pen
        // gets a full occupant inspection per pass, in round-robin order.
        const changed=new Set()
        for(let n=0;n<open;n++){
          const pen=pens[cursor]
          cursor=(cursor+1)%open
          if(due(pen,Number(frame.tick))){changed.add(pen.slot);break}
        }
        const state={...s,tick:frame.tick,ranch:{...s.ranch,pens}}
        const result=await readPens({c:c.c,account,at,state},changed)
        if(result.pens.length!==pens.length)throw Error('Incomplete ranch read')
        patch={pens:result.pens}
      }
      // The caller guards session, scene and transaction locks. Drop a
      // response if its underlying snapshot was replaced during the read.
      if(entered!==visit||link[sceneKind]!==l||!valid()||account!==c.account||rows!==source()||block<s.blockTag)return
      update(patch)
      l.display=patch.plots||patch.pens
      l.cursor=cursor
      l.tick=frame.tick
      l.failures=0
    }catch{
      // Keep the last verified display, reducing pressure on a slow RPC.
      l.next=block+Math.min(16,2**(++l.failures+1))
    }finally{l.busy=false}
  }
}
