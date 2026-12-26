// Run only inside the disposable staging tree. Keep the Genesis draft, wallet
// calls and existing rounds separate from the local operating snapshot.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchWaterAdmin(root){
  const changes=new Map(),admin='contracts/ver-004/admin/'
  function patch(file,replacements){
    const path=join(root,file)
    let text=readFileSync(path,'utf8')
    for(const [from,to] of replacements){
      if(text.split(from).length!==2)throw Error('Unexpected source in '+file+' near '+from)
      text=text.replace(from,()=>to)
    }
    changes.set(path,text)
  }
  patch(admin+'world.mjs',[
    ['新播种时按当地生长周期计算。提醒、减产、枯死的比例须逐级升高。标签用于匹配作物天赋。',
     '播种时锁定比例。首次可直接浇水，再次补水须等满间隔。间隔、减产和枯死按本茬生长周期计算，分别向上取整到游戏刻。标签用于匹配作物天赋。'],
    ["points('浇水提醒',1)","points('最短补水间隔',1)"],
    ['提醒、减产和枯死的比例需依次升高','补水间隔、减产和枯死的比例需依次升高']
  ])
  patch(admin+'app.mjs',[
    ["head(crop ? '浇水间隔'","head(crop ? '最短补水间隔'"],
    ['点耐久。雨天与雷雨天持续自动浇水。','点耐久。雨天与雷雨天自动浇水，不消耗水壶耐久。首次手动浇水后，从最近一次补水开始计时。水分足够维持到成熟时无需再浇。'],
    ["按周期的 '+pct(s.world['cropCare-'+i][0])+' 提醒浇水。","最早可在上次补水后经过本茬周期的 '+pct(s.world['cropCare-'+i][0])+' 再次浇水。"],
    ["const operating=['setRegrowth','setAnimalTerms'","const operating=['setRegrowth','setCropCare','setAnimalTerms'"],
    ['16 款种子、11 个动物品种','16 款种子的照料与再生规则、11 个动物品种'],
    ['照料按饥饿、停产、濒死、饿死和每栏储粮上限排列。','作物照料按最短补水间隔、减产、枯死和标签排列。前三项按生长周期的基点表示。动物照料按饥饿、停产、濒死、饿死和每栏储粮上限排列。']
  ])
  patch(admin+'model.mjs',[[' · 浇水间隔 ',' · 最短补水间隔 ']])

  patch(admin+'workspace.mjs',[
    ["  if(record?.regrowth!==undefined) {",`  if(record?.cropCare!==undefined){
    guard(list(record.cropCare,16)&&Array.from(record.cropCare).every(row=>
      list(row,4)&&integer(row[0],1,9998)&&integer(row[1],row[0]+1,9999)&&
      integer(row[2],row[1]+1,10000)&&integer(row[3],0,7)),'作物补水间隔、减产、枯死或标签无效')
  }
  if(record?.regrowth!==undefined) {`],
    ["'starterCounts','regrowth'].filter","'starterCounts','regrowth','cropCare'].filter"],
    ['    animalCare:breeds.map',`    cropCare:Array.from({length:16},(_,i)=>[...s.world['cropCare-'+i]]),
    animalCare:breeds.map`],
    ['  after.regrowth?.forEach',`  after.cropCare?.forEach((rule,i)=>add('#'+(3000+i)+' 补水间隔 / 减产 / 枯死（基点）/ 标签',
    before?.cropCare?.[i]?.join(' / '),rule.join(' / ')))
  after.regrowth?.forEach`],
    ['  if(record.regrowth)next.regrowth=',`  // Older snapshots carry no crop rules. Leave the destination intact.
  record.cropCare?.forEach((rule,i)=>{
    next.world['cropCare-'+i]=[...rule]
    next.plan.cropTags[i]=rule[3]
  })
  if(record.regrowth)next.regrowth=`],
    ['  if(changed||(record.starterCounts',`  if(changed||(record.cropCare!==undefined&&!same(old.cropCare,record.cropCare))||
      (record.starterCounts`]
  ])
  patch('tools/toolbox/bridge.js',[
    ['    regrowth:Array.from({length:16}',`    cropCare:[0,0,0,0,0,0,0,1,1,1,1,1,4,4,6,0].map(tags=>[2500,5000,7500,tags]),
    regrowth:Array.from({length:16}`],
    ["    if(v?.regrowth===undefined)keys.splice",`    if(v?.cropCare===undefined)keys.splice(keys.indexOf('cropCare'),1)
    else if(!list(v.cropCare,16)||!v.cropCare.every(row=>list(row,4)&&positive(row[0],1,9998)&&
      positive(row[1],row[0]+1,9999)&&positive(row[2],row[1]+1,10000)&&positive(row[3],0,7)))return false
    if(v?.regrowth===undefined)keys.splice`]
  ])
  for(const [file,text] of changes)writeFileSync(file,text)
}
