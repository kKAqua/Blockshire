// Apply only inside the generated Ver. 005 staging tree. All source matches
// must be unique so an upstream change cannot silently disable a version check.
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchAdmin(root) {
  const pending=new Map()
  function edit(file,entries){
    const path=join(root,file)
    let text=readFileSync(path,'utf8')
    for(const [before,after] of entries){
      const at=text.indexOf(before)
      if(at<0||at!==text.lastIndexOf(before))throw Error('Unexpected source in '+file+' near '+before.slice(0,55))
      text=text.slice(0,at)+after+text.slice(at+before.length)
    }
    pending.set(path,text)
  }
  const admin='contracts/ver-004/admin/'
  // Keep the existing 42-value ABI, but guard both the pinned read and the
  // pre-sign recheck against a Village that still uses passive recovery.
  edit(admin+'fiscal.mjs',[
    ["  'function vitalityRules() view", "  'function staminaVersion() pure returns(uint8)',\n  'function vitalityRules() view"],
    ['if(!v.vitalityRules)return null\n  let result\n  try{ result=await v.vitalityRules(at) }',
     'if(!v.staminaVersion||!v.vitalityRules)return null\n  try{ if(await v.staminaVersion(at)!==5n)return null }'],
    ['const [values,revision]=vitalityArgs(result[0],result[1])',
     'const result=await v.vitalityRules(at)\n  const [values,revision]=vitalityArgs(result[0],result[1])'],
  ])
  edit(admin+'chain.mjs',[
    ['              vitalityArgs(...op.args)',
     "              check(await v.staminaVersion(at)===5n,'请连接 Ver. 005 人物状态合约。')\n              vitalityArgs(...op.args)"],
  ])
  edit(admin+'app.mjs',[
    ['当前体力恢复与饱腹自然消耗按原速率结算至下次行动。','当前清醒消耗、睡眠恢复和饱腹自然消耗按原速率结算至下次有效行动。'],
    ['调整体力、饱腹自然消耗、睡眠、劳动与进食。','调整清醒消耗、睡眠恢复、饱腹自然消耗、劳动与进食。'],
  ])
  edit(admin+'directory.mjs',[
    ['工具减损 餐点 小屋 自然消耗下限 离线 每小时 衰减 stamina satiety sleep',
     '工具减损 餐点 小屋 自然消耗下限 离线 每小时 衰减 耐力 清醒消耗 熬夜 空腹 睡眠恢复 stamina awake drain satiety sleep'],
  ])
  edit('tools/toolbox/economy-ui.mjs',[
    ['fullMinutes, satietyPreview}', 'fullMinutes, satietyPreview, staminaPreview}'],
    ["+text+' · '+satietyPreview(v,en)","+text+' · '+staminaPreview(v,en)+' · '+satietyPreview(v,en)"],
  ])
  // Other design work remains visible. Separate economy records prevent the
  // old and new Dashboard from ever overwriting one another's drafts.
  edit('tools/toolbox/bridge.js',[
    ["const rowKey = (topic,key) => topic + (key ? ':'+key : '')",
     "const rowKey = (topic,key) => (topic==='economy'?'economy:ver-005':topic) + (key ? ':'+key : '')"],
    ['if(!r || r.seq <= (rows.get(r.id)?.seq||0))continue',
     "if(!r || (r.topic==='economy'&&r.id!==rowKey('economy')) || r.seq <= (rows.get(r.id)?.seq||0))continue"],
    ['i===11?positive(n,0,5000):i<21||i===40?', 'i===11?positive(n,0,5000):i===13||i===14?positive(n,10000,50000):i<21||i===40?'],
    ['v[14]<=v[13]&&v[41]<=v[1]', 'v[13]<=v[14]&&v[41]<=v[1]'],
    [`      // Adapt old drafts on read only. Don't change their saved revision or
      // overwrite a newer tab's work. New writes always require all 42 slots.
      const stored=getRow(topic)?.value,v=stored?.vitality
      const value=list(v,40)&&positive(v[1],10,1000)?
        {...stored,vitality:[...v,50,Math.min(20,v[1])]}:stored`, '      const value=getRow(topic)?.value'],
  ])
  edit(admin+'fiscal.test.mjs',[
    ["fullMinutes,nutrition,satietyPreview,vitalitySummary", "fullMinutes,nutrition,satietyPreview,vitalitySummary,awakeAfter,staminaPreview"],
    ["vitalityDefaults as practiceDefaults,validVitality as practiceCheck,foodIds as practiceFoods",
     "vitalityDefaults as practiceDefaults,validVitality as practiceCheck,foodIds as practiceFoods,newVitals,projected"],
    ["fullMinutes(defaultVitality,i)),[100,80,67]", "fullMinutes(defaultVitality,i)),[20,16,14]"],
    ["'饱腹 +100 · 体力 +100'", "'饱腹 +100 · 体力 +20'"],
    ["test('vitality snapshots use a pinned block and skip only absent interfaces'", `test('awake previews agree with the Editor through hunger and empty satiety',()=>{
  assert.match(vitalitySummary(defaultVitality),/清醒 30 分钟.*体力剩 80 点/)
  assert.match(staminaPreview(defaultVitality,true),/−1 stamina every 90 real seconds/)
  const fast=defaultVitality.with(1,30).with(40,10000).with(41,0)
  for(const rules of [defaultVitality,fast,fast.with(2,315).with(13,25201).with(14,50000)]){
    const v={...newVitals(rules,0),fresh:false}
    assert.deepEqual(checkedVitality(rules),rules)
    for(const t of [0,1,2,90,1079,1080,1081,1800,86400])
      assert.equal(awakeAfter(rules,t),projected(v,t).stamina/100)
  }
  assert.throws(()=>checkedVitality(defaultVitality.with(13,9999)))
  assert.throws(()=>checkedVitality(defaultVitality.with(14,12000)))
  assert.throws(()=>checkedVitality(defaultVitality.with(14,50001)))
})
test('vitality snapshots require a Ver. 005 Village at the pinned block'`],
    ["const v={vitalityRules:pin=>", "const v={staminaVersion:pin=>{assert.equal(pin,at);return 5n},vitalityRules:pin=>"],
    ["assert.equal(await readVitality({},at),null)", `assert.equal(await readVitality({},at),null)
  assert.equal(await readVitality({...v,staminaVersion:undefined},at),null)
  assert.equal(await readVitality({...v,staminaVersion:()=>4n},at),null)
  await assert.rejects(readVitality({...v,staminaVersion:()=>{throw Error('offline')}},at),/offline/)`],
    ["const old={vitalityRules(){throw Object.assign(Error('legacy'),e)}}",
     "const old={...v,staminaVersion(){throw Object.assign(Error('legacy'),e)}}"],
    ["readVitality({vitalityRules:()=>{throw Error('offline')}", "readVitality({...v,vitalityRules:()=>{throw Error('offline')}"],
    ["readVitality({vitalityRules:()=>[Array(42)", "readVitality({...v,vitalityRules:()=>[Array(42)"],
    ["readVitality({vitalityRules:()=>[defaultVitality.slice", "readVitality({...v,vitalityRules:()=>[defaultVitality.slice"],
  ])
  for(const [path,text] of pending)writeFileSync(path,text)
}
