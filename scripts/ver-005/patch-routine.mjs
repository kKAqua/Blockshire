// Bind the 48-slot routine ABI and food prompts to the assembled 005 tree.
// Keep the legacy 42-value fiscal client and its saved drafts separate.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchRoutine(root){
  function edit(file,changes){
    const path=join(root,file)
    let source=readFileSync(path,'utf8')
    for(const [before,after] of changes){
      if(source.split(before).length!==2)throw Error('Review routine integration in '+file+' near '+before)
      source=source.replace(before,()=>after)
    }
    writeFileSync(path,source)
  }
  const contracts=join(root,'contracts/ver-005')
  // MonetaryPolicy embeds VillageEconomy's entire creation code. Keep its
  // immutable child and the constructor-only parent links, but store these
  // repeated addresses once to stay within the initcode expansion budget.
  for(const [module,bindings] of [
    ['MonetaryPolicy',['seed','shop','game','goods']],
    ['VillageEconomy',['policy']]
  ]){
    const path=join(contracts,'src',module+'.sol')
    let source=readFileSync(path,'utf8')
    const constructor=source.split('    constructor(')[1]?.split('\n    }')[0]
    for(const key of bindings){
      const declaration='public immutable '+key+';'
      const writes=new RegExp('\\b'+key+'\\s*=(?!=)','g')
      if(source.split(declaration).length!==2||source.match(writes)?.length!==1||!constructor?.match(writes))
        throw Error('Review constructor binding '+module+'.'+key)
      source=source.replace(declaration,'public '+key+'; // Assigned only during construction.')
    }
    writeFileSync(path,source)
  }
  edit('contracts/ver-005/scripts/deploy-core.mjs',[
    ["'function vitalityRules() view returns(uint32[42],uint64)',",`'function routineClock(address) view returns(uint64,uint64,uint64)',
          'function vitalityRules() view returns(uint32[48],uint64)',`],
    ["if(m.tag===releaseTag) check(await village.staminaVersion(at)===5n,'Incompatible stamina contract')",`if(m.tag===releaseTag) {
            check(await village.staminaVersion(at)===5n,'Incompatible stamina contract')
            check((await village.routineClock(ZeroAddress,at)).every(n=>n===0n),'Unexpected routine checkpoint')
          }`],
    ['check(rev>0n && seen===rev',`check(v[42]>0n && v[42]<=86400n && v[43]>0n && v[43]<=365n &&
            v[44]>0n && v[44]<=365n && v[45]<=10000n && v[46]<=v[1] && v[47]>0n && v[47]<=86400n &&
            rev>0n && seen===rev`]
  ])
  // The shared 004 test sources must compile against the 005 ABI, even
  // when running only a selected suite. Keep all historical files untouched.
  for(const name of ['test/economy/MonetaryPolicy.t.sol','scripts/rounds.test.mjs']){
    const path=join(contracts,name),before=readFileSync(path,'utf8')
    if(!before.includes('uint32[42]'))throw Error('Recheck inherited vitality ABI in '+name)
    writeFileSync(path,before.replaceAll('uint32[42]','uint32[48]'))
  }

  const admin='contracts/ver-005/admin/'
  edit(admin+'fiscal.mjs',[
    ['vitalityRules() view returns(uint32[42]','vitalityRules() view returns(uint32[48]'],
    ['setVitalityRules(uint32[42]','setVitalityRules(uint32[48]']
  ])
  edit(admin+'app.mjs',[
    ['清醒消耗、睡眠恢复和饱腹自然消耗从调参','作息周期、清醒消耗、睡眠恢复和饱腹自然消耗从调参'],
    ['调整清醒消耗、睡眠恢复、饱腹自然消耗、劳动与进食。','调整进食与休息周期、清醒与睡眠消耗、劳动与进食。']
  ])
  edit(admin+'directory.mjs',[
    ['睡眠恢复 stamina awake drain satiety sleep','睡眠恢复 饱腹度 疲劳度 作息 进食周期 休息周期 连续睡眠 stamina awake drain satiety sleep routine']
  ])
  edit('tools/toolbox/economy-ui.mjs',[
    ['satietyPreview, staminaPreview}', 'satietyPreview, staminaPreview, routinePreview}'],
    ["+staminaPreview(v,en)+' · '+satietyPreview(v,en)","+staminaPreview(v,en)+' · '+satietyPreview(v,en)+' · '+routinePreview(v,en)"]
  ])
  edit('tools/toolbox/bridge.js',[
    ["'economy:ver-005'","'economy:ver-005:vitality-48'"],
    ['return list(v,42)&&v.every((n,i)=>i<2?', `return list(v,48)&&v.every((n,i)=>
      i===42||i===47?positive(n,1,86400):i===43||i===44?positive(n,1,365):i<2?`],
    ['i<21||i===40?', 'i<21||i===40||i===45?'],
    ['v[13]<=v[14]&&v[41]<=v[1]', 'v[13]<=v[14]&&v[41]<=v[1]&&v[46]<=v[1]']
  ])
  edit(admin+'fiscal.test.mjs',[
    ['vitalitySummary,awakeAfter,staminaPreview','vitalitySummary,awakeAfter,staminaPreview,routinePreview'],
    ["all 42 vitality controls","all 48 vitality controls"],
    ["assert.equal(names.size,42)",`assert.equal(names.size,48)
  assert.throws(()=>vitalityArgs(values.slice(0,42),revision))
  assert.deepEqual(defaultVitality.slice(40),[2000,20,1800,3,3,500,60,60])
  const custom=['3600','2','5','7.25','25','180']
  const tuned=parseVitality(i=>custom[i-42]??displayRule(defaultVitality[i],i))
  assert.deepEqual(tuned.slice(42),[3600,2,5,725,25,180])
  assert.match(routinePreview(tuned,true),/Eat every 120 min .*180 s every 300 min/)
  assert.match(satietyPreview(tuned),/睡眠时每小时下降 1.45 点，最低 25 点/)`],
    ["for(let i=0;i<42;i++)for(const val of [-1,0,1,10,20,50,100,300,1000", "for(let i=0;i<48;i++)for(const val of [-1,0,1,10,20,50,100,101,300,365,366,1000"],
    ["assert.equal(satietyPreview(rules.with(40,0),true),'No passive satiety loss')",
     "assert.match(satietyPreview(rules.with(40,0),true),/Awake no passive loss .*Asleep no passive loss/)"],
    ["assert.equal(satietyPreview(rules.with(41,100)),'饱腹度不会随时间下降')",
     "assert.match(satietyPreview(rules.with(41,100)),/清醒时无自然消耗，睡眠时每小时下降 0.0255 点/)"],

    ['  const fast=defaultVitality.with(1,30).with(40,10000).with(41,0)',`  const fast=defaultVitality.with(1,30).with(40,10000).with(41,0).with(46,30)
  const timed=defaultVitality.with(40,0).with(42,360)`],
    ['[defaultVitality,fast,fast.with','[defaultVitality,timed,fast,fast.with'],
    ['1081,1800,86400]','1081,1800,5399,5400,5401,86400]'],
    ['vitalityRules:()=>[Array(42)','vitalityRules:()=>[Array(48)'],
    ['vitalityRules:()=>[defaultVitality.slice(0,40)','vitalityRules:()=>[defaultVitality.slice(0,42)'],
    ["  assert.match(staminaPreview(defaultVitality,true)",`  assert.match(vitalitySummary(defaultVitality),/清醒 8 小时后剩 20 点.*一直睡眠，8 小时后剩 92 点，24 小时后剩 76 点/)
  assert.match(routinePreview(defaultVitality),/清醒 3 天（90 分钟）.*3 天（90 分钟）需连续睡满 60 秒/)
  assert.match(staminaPreview(defaultVitality,true)`]
  ])
  const player='frontend/ver-005/'
  // Meal advice must not promise to clear a missed sleep or count beer as food.
  edit(player+'game/tavern.mjs',[
    ['import {foodNames,serving}', 'import {foodNames,serving,routine}'],
    ['const pick=available&&!meal&&relief(menu,vitals,balance)',
     'const {mealDue,restDue}=vitals?routine(vitals):{}\n  const pick=available&&!meal&&!restDue&&!mealDue&&relief(menu,vitals,balance)'],
    ["      if(snack)add(box,'small',snack,'dish-hint')",
     `      if(mealDue)add(box,'small','Meal due. Choose bag food or a dish with satiety. Beer does not count.','dish-hint')
      if(restDue)add(box,'small','Sleep due. Eating does not count as sleep.','dish-hint')
      if(snack&&!restDue&&!mealDue)add(box,'small',snack,'dish-hint')`],
    ['if(vitals&&!pick&&!meal&&vitals.satiety===','if(vitals&&!pick&&!meal&&!mealDue&&vitals.satiety==='],
    ["    (v.sleeping?' Eating wakes you up.':'')",
     "    (routine(v).mealDue?(full[0]?' Counts as a meal.':' Does not count as a meal.'):'')+\n    (v.sleeping?' Eating wakes you up.':'')"]
  ])
  const clockMocks=[
    ['staminaVersion:()=>5n,','staminaVersion:()=>5n,routineClock:()=>[0n,0n,0n],'],
    ['satietyClock:()=>[true,50n,20n,10000n,90n]','satietyClock:()=>[true,2000n,20n,10000n,90n]']
  ]
  edit(player+'tests/expansion.test.mjs',clockMocks)
  edit(player+'tests/beer.test.mjs',[
    ...clockMocks,
    ['vitalityDefaults.length,42','vitalityDefaults.length,48'],
    ['  s.vitals.satiety=6300','  s.vitals.satiety=6300\n  s.vitals.mealAwake=5400'],
    ['  assert.equal(s.vitals.satiety,7500)','  assert.equal(s.vitals.satiety,7500)\n  assert.equal(s.vitals.mealAwake,5400)'],
  ])
}
