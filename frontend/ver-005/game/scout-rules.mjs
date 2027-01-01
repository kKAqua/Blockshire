// Shared by the Collection and the deployment dashboard. All masks below
// are game-calendar values, independent of the current clock multiplier.
const crops=['Wheat','Carrot','Potato','Tomato','Corn','Pumpkin','Strawberry','Sugarcane',
  'Banana','Pineapple','Coconut','Coffee','Blueberry','Cranberry','Frost Flower','Clover']
export const cropName=n=>Number(n)===255?'None':crops[Number(n)]??'Unknown crop'
const clock=phase=>String((6+2*phase)%24).padStart(2,'0')+':00'
export function scoutHours(mask){
  const n=Number(mask)
  if(!Number.isInteger(n)||n<0||n>4095)throw Error('Invalid scout hours.')
  if(n===4095)return 'All day'
  if(!n)return 'None'
  const active=i=>n&(1<<((i+12)%12)), spans=[]
  // Treat an interval crossing the 06:00 reset as a single continuous window.
  for(let i=0;i<12;i++){
    if(!active(i)||active(i-1))continue
    let end=i+1
    while(active(end))end++
    spans.push(clock(i)+'–'+clock(end))
  }
  return spans.join(' / ')
}
function allowed(mask,names){
  const n=Number(mask)
  if(!Number.isInteger(n)||n<1||n>15)throw Error('Invalid encounter mask.')
  return n===15?'Any':names.filter((name,i)=>n&(1<<i)).join(' / ')
}
export function scoutTraits(rule){
  if(typeof rule?.enabled!=='boolean')throw Error('Missing encounter rules.')
  const extra=scoutHours(rule.clearPhases)
  return {
    'Scout enabled':rule.enabled?'Yes':'No',
    'Required harvests':Number(rule.harvests),
    'Live crop types':Number(rule.kinds),
    'Scout hours':scoutHours(rule.phases),
    'After-rain bonus hours':extra==='None'?extra:extra+' · Clear after rain or thunder',
    'Seasons':allowed(rule.seasons,['Spring','Summer','Autumn','Winter']),
    'Weather':allowed(rule.weather,['Clear','Rain','Thunderstorm','Snow']),
    'Mature crop':cropName(rule.matureCrop),
    'Encounter weight':Number(rule.weight),
    'Max feed attempts':Number(rule.maxFeeds)
  }
}
