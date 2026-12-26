// Static Ver. 004 practice. Explicit preset arguments keep all Dashboard
// edits and toolbox practice progress out of this single encounter.
import {presetFor,localCrop,scoutPlan} from '../../../toolbox/pet-rules.mjs?v=f3d03dad000bbb7a'

const root=new URL('../../../toolbox/',import.meta.url)
const asset=key=>window.BS_CATALOG.find(row=>row.key===key)
const url=path=>new URL(path,root).href
function multiplier(who,field){
  let total=0
  for(const row of who){
    const list=row.metadata.attributes
    const get=key=>list.find(t=>t.trait_type===key)?.value
    total+=Number(get(field+' (bps)')??(get('Effect')===field?get('Bonus (bps)'):0))||0
  }
  return 10000+total
}
export function practiceVisit(region,person,random=Math.random()){
  const hero=asset('GenesisCharacters/1/'+person)
  const who=[hero,asset('Farms/1/'+region)]
  const input={count:700,kinds:5,phase:0,season:0,weather:0,matureMask:1<<localCrop[region]}
  const preset={rate:2000,rules:{}}
  const plan=scoutPlan(region,input,Math.min(10000,Math.floor(preset.rate*multiplier(who,'Encounter')/10000)),preset)
  let found=false,id=region*5+1
  for(const odds of plan.odds){
    if(random<odds){found=true;break}
    random-=odds
    id++
  }
  if(!found)id=region*5+1
  const pet=asset('Wildlife/1/'+id),rule=presetFor(id)
  const crops=[[rule.crop,rule.units]]
  if(rule.extraUnits)crops.push([rule.extra,rule.extraUnits])
  const food=crops.map(([n,count])=>{
    const {name,image}=asset('Farm/1/'+(4000+n))
    return {name,count,image:url(image)}
  })
  const tamingMultiplier=multiplier(who,'Taming')
  return {chance:rule.chance,tamingMultiplier,id,hero:{motion:hero.motion,sheet:url(hero.sheet)},pet,found,food,
    ticks:rule.window,maxFeeds:rule.maxFeeds,percent:Math.min(10000,Math.floor(rule.chance*tamingMultiplier/10000))/100}
}
