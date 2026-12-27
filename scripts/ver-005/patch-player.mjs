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
  // Only held ERC-721 copies in the connected bag have a seller action.
  // House designs are shared by many copies. Never use e.held for houses.
  edit('game/panels.mjs',[
    ["        tile(gear,find(rows,'Houses',asset.design??asset.id)??{name:asset.name,image:''},label)",
     `        const el=tile(gear,find(rows,'Houses',asset.design??asset.id)??{name:asset.name,image:''},label)
        if(asset.design!=null&&ctx.saleDetails&&c.Furniture)
          button(el,'Sale details',()=>ctx.saleDetails('house',asset.id),'text')`],
    ["      if(el&&e.pool===0&&s.journey.wardrobe){",
     `      if(el&&e.pool===0&&ctx.saleDetails&&c.Apparel)
        button(el,'Sale details',()=>ctx.saleDetails('character',id),'text')
      if(el&&e.pool===0&&s.journey.wardrobe){`]
  ])
  edit('game/game.mjs',[
    ["import {wardrobePlan}","import {showSaleLock,checkSaleEdit} from './sale-lock.mjs'\nimport {wardrobePlan}"],
    ["    const ok=await checkout(c,plan,",
     `    if(!recovering&&plan?.steps?.some(step=>step.method==='save'||step.method==='arrange')){
      await checkSaleEdit(c,plan.steps)
      if(c!==session||dialog!==source)return false
    }
    const ok=await checkout(c,plan,`],
    ["  if(section==='wardrobe'){",
     `  if(section==='saleDetails'){
    if(practiceOnly||!current||!['bag','saleDetails'].includes(dialog?.section))return
    const host=sheet('Sale details',section)
    const onBack=()=>open('bag')
    const page=dialog={section,detail,onBack}
    const valid=()=>session===current&&dialog===page&&panel.open&&host.isConnected
    return showSaleLock({host,node,button,session:current,kind:detail.kind,id:detail.id,valid,send,onBack})
  }
  if(section==='wardrobe'){`],
    ["  if(section==='bag'&&!practiceOnly)ctx.starter=starterChoice(current)",
     `  if(section==='bag'&&!practiceOnly){
    ctx.starter=starterChoice(current)
    ctx.saleDetails=(kind,id)=>valid()&&open('saleDetails',{kind,id})
  }`]
  ])
  edit('game/actions.mjs',[
    ["Apparel:'claim save buy'","Apparel:'claim save buy lockSale'"],
    ["Furniture:'claim buy arrange'","Furniture:'claim buy arrange lockSale'"],
    ["    if(method==='arrange'){",
     `    if(method==='lockSale'){
      const [id,digest,until]=args
      const parent=a[target==='Furniture'?'Houses':'GenesisCharacters']
      const address=value=>typeof value==='string'&&/^0x[0-9a-f]{40}$/i.test(value)&&BigInt(value)!==0n
      const now=BigInt(Math.floor(Date.now()/1000))
      return args.length===3&&[parent,a[target],account].every(address)&&BigInt(parent)!==BigInt(a[target])&&
        (target!=='Furniture'||(id&0xffffffffn)<=2n)&&typeof digest==='string'&&
        /^0x[0-9a-f]{64}$/i.test(digest)&&BigInt(digest)!==0n&&positive(until)&&until>now&&until<=now+2592000n
    }
    if(method==='arrange'){`]
  ])
  edit('game/checkout.mjs',[
    ["  if(target==='Furniture'&&method==='arrange')",
     `  if(method==='lockSale')return 'Lock '+(target==='Furniture'?'house':'character')+' #'+args[0]+
    ' until '+new Date(Number(args[2])*1000).toUTCString()+' · Network gas only'
  if(target==='Furniture'&&method==='arrange')`],
    ["  if(!prior&&plan.discardItems){","  if(!prior&&(plan.discardItems||plan.saleLines)){"],
    ["for(const line of plan.discardItems)","for(const line of plan.discardItems||plan.saleLines)"]
  ])
  edit('game/practice.mjs',[
    // The bridge timestamps saves in milliseconds. A hidden Editor may get
    // the notification later. Never advance a preview past the local clock.
    ['const syncMarket=()=>{','const syncMarket=at=>{'],
    ["if(event.topic==='economy')syncMarket()","if(event.topic==='economy')syncMarket(event.at)"],
    ['refreshVitals(s.vitals,plan?.vitality)',
     'refreshVitals(s.vitals,plan?.vitality,amount(at)?Math.floor(Math.min(at,Date.now())/1000):undefined)'],
    ['if(s.character!==id&&s.vitals.sleeping)wakeUp(s.vitals)',
     'if((id!=null&&s.vitals.fresh)||(s.character!==id&&s.vitals.sleeping))wakeUp(s.vitals)']
  ])
  edit('tests/expansion.test.mjs',[
    ['ctx.c.Village={vitalityRules:()=>','ctx.c.Village={staminaVersion:()=>5n,vitalityRules:()=>'],
    ['satietyClock:()=>[true,50n,20n,10000n,360n]','satietyClock:()=>[true,50n,20n,10000n,90n]']
  ])
  edit('tests/beer.test.mjs',[
    ['satietyClock:()=>[true,50n,20n,10000n,360n]','satietyClock:()=>[true,50n,20n,10000n,90n]'],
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
