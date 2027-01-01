import {DROUGHT_MODE,penaltyLabel,previewRates} from './production-rules.mjs?v=d04b8ba9a86d74f4'
import {waterWindow,waterLabel} from './water-window.mjs?v=d04b8ba9a86d74f4'

// Older operating records have no cropCare table. A malformed table must
// not silently replace even one species with an unrelated set of deadlines.
export function cropCareSnapshot(rows){
  if(rows===undefined)return []
  if(!Array.isArray(rows)||rows.length!==16)return null
  const result=[]
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==4)return null
    const [interval,damage,death,tags]=row
    if(![interval,damage,death,tags].every(Number.isSafeInteger)||
       !(interval>0&&interval<damage&&damage<death&&death<=10000&&tags>=0&&tags<=7))return null
    result.push([interval,damage,death])
  }
  return result
}

export function practiceCareTime(duration,careBps){
  const [interval,damage,death]=careBps??[2500,5000,7500]
  const ticks=bps=>Math.ceil(duration*bps/10000)
  return {reminder:ticks(interval),damage:ticks(damage),wither:ticks(death)}
}

// In practice, watered means "currently moist". Only boosted records a
// successful manual watering in the current harvest cycle.
export function practiceWater(s,p,care){
  return waterWindow({watered:p.boosted,rain:s.rain,elapsed:s.tick-p.lastWater,
    reminder:care.reminder,damage:care.damage,death:care.wither,
    damaged:p.damaged,remaining:p.ready-s.tick})
}

export function drawPracticeWater({s,p,spec,i,care,host,node,line,time,doIt,store,nav,boost,timeline,selected=false}){
  const status=practiceWater(s,p,care)
  const penalty=penaltyLabel(previewRates(s,p.ready)[DROUGHT_MODE][0])
  if(p.damaged)line('Drought damage recorded. Estimated yield modifier at maturity · '+penalty,'study-note')
  if(s.production){
    const r=s.production
    const source=r.block==null?'Sandbox':'Block #'+r.block
    const period=p.ready<s.productionDawn?'current day':'next dawn onward'
    line('Ver. 005 · '+source+' · Day '+(r.day+1)+' · Weather v'+r.revision+' · Preview only ('+period+')','study-note')
  }
  if(s.rain)line('Rain is watering this crop. Your can keeps its water and durability.','study-note')
  if(!timeline){
    const dry=s.rain?0:s.tick-p.lastWater,remaining=p.ready-s.tick
    const days=node(host,'div',null,'soil-timeline')
    for(const [label,limit] of [['Water in',care.reminder],['Yield loss',care.damage],['Withers in',care.wither]]){
      const cell=node(days,'div'),left=limit-dry
      node(cell,'small',label)
      let value=left>remaining?'Safe':left<=0?'Now':time(left)
      if(label==='Water in'&&!s.rain)value=status.state==='safe'?'Safe':status.allowed?'Now':time(status.wait)
      if(label==='Yield loss'&&p.damaged)value=penalty
      node(cell,'strong',value)
    }
  }
  if(!s.rain){
    if(!p.boosted)line('First watering adds '+boost+'% growth.')
    else if(status.state==='safe')line('Enough moisture until estimated maturity.')
    else if(status.state==='urgent')line('Water now to prevent withering. Earlier yield loss remains.','study-note')
    else line('Watering resets the dry timer. Extra water cannot be stored.')
  }
  if(!selected){
    if(!s.rain)line('Select the watering can in the hotbar.','study-note')
    return
  }
  const cost=p.waterCost??spec.water
  const ready=s.tools[0]>0&&s.can>=cost
  if(status.allowed&&!ready){
    if(!s.tools[0]){line('Claim a watering can at the Workshop.','study-note');store(nav())}
    else line('Fill your can at the farm well first. This crop uses '+cost+' water.','study-note')
  }
  const label=waterLabel(status,time)+(status.allowed?' · '+s.can+' / 3 in can':'')
  doIt(host,label,'water',i,0,!status.allowed||!ready)
}
