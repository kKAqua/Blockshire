// Apply to a disposable player build, leaving the released Ver. 004 code unchanged.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchPracticeWater(root){
  const dir=join(root,'frontend/ver-004/game')
  const practice=join(dir,'practice.mjs'),training=join(dir,'training.mjs')
  const replaceOnce=(source,needle,replacement)=>{
    if(source.split(needle).length!==2)throw Error('Unexpected practice source near '+needle)
    return source.replace(needle,()=>replacement)
  }
  const oldGuard="    check(!s.rain,'Rain is watering this plot.')\n    check(!p.boosted||p.lastWater<s.tick,'Already watered this tick.')"
  const guard=`    const care=practiceWater(s,p,careTime(p))
    check(care.allowed,care.state==='rain'?'Rain is watering this plot.':
      care.state==='safe'?'No more water needed before maturity.':'The soil is still moist.')`
  let actions=replaceOnce(readFileSync(practice,'utf8'),oldGuard,guard)
  const oldCare=`  const quarter=n=>Math.ceil((p.duration||rules.period)*n/4)
  return {reminder:quarter(1),damage:quarter(2),wither:quarter(3)}`
  // A regrowth keeps the original percentages, even if the first crop
  // used the legacy defaults and a new table was published in the meantime.
  for(const [before,after] of [
    ['operatingAt:0,starterCounts:', 'cropCare:[],operatingAt:0,starterCounts:'],
    ['  const care=record.animalCare?.[0]',`  const cropCare=cropCareSnapshot(record.cropCare)
  if(!cropCare)return
  const care=record.animalCare?.[0]`],
    ['operatingAt:record.savedAt,regrowth:', 'cropCare,operatingAt:record.savedAt,regrowth:'],
    ['harvestsLeft:0,regrowTicks:0,', 'careBps:null,harvestsLeft:0,regrowTicks:0,'],
    [oldCare,'  return practiceCareTime(p.duration||rules.period,p.careBps)'],
    ['regrowTicks,duration,crop=p.crop){','regrowTicks,duration,crop=p.crop,careBps=s.cropCare[crop]??null){'],
    ['checkedAt:s.tick,duration,harvestsLeft,regrowTicks,','checkedAt:s.tick,duration,harvestsLeft,regrowTicks,careBps:careBps?.slice()??null,'],
    ['p.harvestsLeft-1,p.regrowTicks,p.regrowTicks)', 'p.harvestsLeft-1,p.regrowTicks,p.regrowTicks,p.crop,p.careBps)']
  ])actions=replaceOnce(actions,before,after)
  const source=readFileSync(training,'utf8')
  const start="          if(s.rain)line('Rain is watering this crop."
  const end="          timeButtons()"
  const first=source.indexOf(start),last=source.indexOf(end,first)
  if(first<0||last<=first||!source.slice(first,last).includes('p.boosted&&p.lastWater===s.tick'))
    throw Error('Unexpected practice watering controls')
  const panel=replaceOnce(source,source.slice(first,last),`          drawPracticeWater({s,p,spec,i,care:careTime(p),host,node,line,time,doIt,store,nav,
            boost:Math.min(10000,(s.effects?.firstWater??1000)+mealBonus(s.meal,2))/100})
`)
  writeFileSync(practice,"import {practiceWater,cropCareSnapshot,practiceCareTime} from './practice-water.mjs'\n"+actions)
  writeFileSync(training,"import {drawPracticeWater} from './practice-water.mjs'\n"+panel)
}
