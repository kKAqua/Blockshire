// Small adaptations to the staged RC7 client. Fail if the underlying sources drift.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchPlayer(root){
  const edit=(file,pairs)=>{
    const path=join(root,'frontend/ver-004',file)
    let source=readFileSync(path,'utf8')
    for(const [before,after] of pairs){
      if(source.split(before).length!==2)throw Error('Unexpected Ver. 004 source in '+file+' near '+before)
      source=source.replace(before,()=>after)
    }
    writeFileSync(path,source)
  }

  // Only the uncommitted draft is discarded. A deferred first grant has
  // separate eligibility checks and never equips extra copies on a save.
  edit('game/wardrobe.mjs',[
    ["button(actions,'','Reset',", "button(actions,'','Discard edits',"]
  ])
  edit('game/wardrobe-wallet.mjs',[
    ["title:'Claim original outfit',summary:'Receive the original set for character #",
     "title:'Claim starter outfit',summary:'Receive the starter set for character #"]
  ])
  edit('game/practice.mjs',[
    ['if(s.character!==id&&s.vitals.sleeping)wakeUp(s.vitals)',
     'if((id!=null&&s.vitals.fresh)||(s.character!==id&&s.vitals.sleeping))wakeUp(s.vitals)']
  ])
  edit('tests/beer.test.mjs',[
    ['      vitalityRules:()=>','      staminaVersion:()=>5n,\n      vitalityRules:()=>']
  ])
  edit('tests/tavern.test.mjs',[
    // Preserve the fractional wear test, but use real refill windows.
    ['setPracticeTools(s,0,[0.25,100])\n  advance(s,1)', 'setPracticeTools(s,0,[0.25,100])\n  advance(s,rules.reminder)'],
    ['assert.equal(level-s.water,108)\n  advance(s,1)', 'assert.equal(level-s.water,108)\n  advance(s,rules.reminder)'],
    ['[[7,3],[16,32],[68,44],[34,16],[100,100]]','[[7,3],[16,8],[68,12],[34,15],[100,20]]'],
    ['assert.equal(relief(menu,v).id,4)\n  v.satiety=2200','assert.equal(relief(menu,v),null)\n  v.satiety=2200'],
    ['v.stamina=1200\n  assert.equal(relief(menu,v).id,1)','v.stamina=2200\n  assert.equal(relief(menu,v).id,1)'],
    ['  menu[1].price=undefined','  menu[1].price=undefined\n  assert.equal(relief(menu,v).id,3)\n  menu[3].price=undefined'],
    ['recovery(menu[4],v),[78,88]','recovery(menu[4],v),[78,20]'],
    ['assert.equal(menuAdvice(menu,v,bag,100,104).full.id,4)','assert.equal(menuAdvice(menu,v,bag,100,104).full,null)'],
    ['assert.match(orderText(menu[4],v),/Unused at cap · 25 satiety, 20 stamina/)',
     'v.stamina=9000\n  assert.equal(menuAdvice(menu,v,bag,100,104).full.id,4)\n  assert.match(orderText(menu[4],v),/Unused at cap · 25 satiety, 10 stamina/)']
  ])
}
