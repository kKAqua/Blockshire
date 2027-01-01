// Applied only to the disposable 005 tree after the other player extensions.
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'

export function patchUnlockPlayer(root){
  function edit(file,imports,pairs){
    const path=join(root,'frontend/ver-005/game',file+'.mjs')
    let text=readFileSync(path,'utf8')
    for(const [before,after] of pairs){
      if(text.split(before).length!==2)throw Error('Review unlocks in '+file+' near '+before.slice(0,54))
      text=text.replace(before,()=>after)
    }
    writeFileSync(path,(imports?"import {"+imports+"} from './unlock-player.mjs'\n":'')+text)
  }
  edit('panels','',[
    ["profile:'Wallet',gameSession:","profile:'Wallet',unlocks:'Unlocks',gameSession:"],
    ["    if(!ctx.practice&&ctx.gameSession){",`    if(!ctx.practice&&s.active&&ctx.c?.UnlockCatalog)button(host,'Unlocks',()=>open('unlocks'),'secondary')
    if(!ctx.practice&&ctx.gameSession){`]
  ])
  edit('game','regionGate,renderUnlocks',[
    ["    connected.openSession=",`    Object.assign(connected,regionGate(connected,()=>connected===session,open))
    connected.openSession=`],
    ["  if(section==='gameSession'){",`  if(section==='unlocks'){
    if(!current?.state.active||practiceOnly)return close()
    const page=dialog={section,detail,onBack:()=>open('profile')}
    const valid=()=>session===current&&dialog===page&&host.isConnected&&panel.open
    return renderUnlocks({host,session:current,detail,node,button,send,open,close,valid,message})
  }
  if(section==='gameSession'){`]
  ])
  edit('actions','validUnlockPlan',[
    ['export function validPlan(a,steps,account,houseDesigns){',`export function validPlan(a,steps,account,houseDesigns){
  if(a.UnlockCatalog&&Array.isArray(steps)&&steps.some(step=>step?.method==='repair'))return false
  if(Array.isArray(steps)&&steps.some(step=>step?.target==='UnlockCatalog'))return validUnlockPlan(a,steps)`],
    ["  if(names.has('Village'))",`  if(names.has('UnlockCatalog')){
    for(const name of ['Homestead','Genesis','Seed','Farms','RoundPolicy'])names.add(name)
    if(steps.at(-1).args[0]<=3n){names.add('Habitat');names.add('Wildlife')}
  }
  if(names.has('Village'))`],
    ["    const child=target==='Apparel'","    const child=target==='UnlockCatalog'?m.unlockCatalog:target==='Apparel'"]
  ])
  edit('session','connectUnlocks,checkUnlockIntent',[
    ['    m.farmRoster=await bindFarmRoster(c,a,provider,Contract,keccak256)',`    m.farmRoster=await bindFarmRoster(c,a,provider,Contract,keccak256)
    m.unlockCatalog=await connectUnlocks(c,a,provider,Contract,keccak256)`],
    ['      await Promise.all([checkFarmIntent(c,account,selected,routed,provider),',`      await Promise.all([checkFarmIntent(c,account,selected,routed,provider),
        checkUnlockIntent(c,account,selected,routed,provider),`],
    ['      await Promise.all([checkFarmIntent(c,account,expectedRoster,routed.slice(i),provider),',`      await Promise.all([checkFarmIntent(c,account,expectedRoster,routed.slice(i),provider),
        checkUnlockIntent(c,account,expectedRoster,routed.slice(i),provider),`]
  ])
  edit('checkout','',[
    ["  if(target==='Village'){",`  if(target==='UnlockCatalog'&&method==='purchase')
    return 'Unlock #'+args[0]+' · '+units(args[2])+' SEED · Price revision '+args[3]
  if(target==='Village'){`]
  ])
  const routeReads=[
    ['async function crossingTerms(c,account,region,at){',`async function crossingTerms(c,account,region,at,selected){
  if(c.UnlockCatalog)return readRoute(c,account,region,selected,at)`],
    ['Object.assign(camp,await crossingTerms(c,account,camp.region,at))',
      'Object.assign(camp,await crossingTerms(c,account,camp.region,at,state.farmRoster?.active))']
  ]
  edit('board-ranch','readRoute',routeReads)
  edit('ranch','readRoute,repairPlan',[
    ...routeReads,
    ['w.balanceOf(account,at),crossingTerms(c,account,camp.region,at)',
      'w.balanceOf(account,at),crossingTerms(c,account,camp.region,at,state.farmRoster?.active)'],
    ['if(route.repaired!==camp.repaired||route.repairPrice!==camp.repairPrice||',
      'if(Object.keys(route).some(k=>route[k]!==camp[k])||'],
    ['    const [conditions,playing,route,balance,allowance]=',`    if(c.UnlockCatalog)return repairPlan(ctx)
    const [conditions,playing,route,balance,allowance]=`],
    [`        note(book,'Repair the '+name+' once for this region · '+camp.repairPrice+' SEED. Scout separately when conditions are met.')
        if(detail?.repair)button(book,'Repair '+name+' · '+camp.repairPrice+' SEED',go('repair'))
        else if(ctx.walkTrail)button(book,'Walk to the '+name,()=>ctx.walkTrail())`,
     `        if(camp.repairOpen===false)note(book,'This repair is off sale.')
        else if(camp.repairPaused)note(book,'Route repairs are paused.')
        else {
          const cost=camp.repairPrice==='0'?'Free':camp.repairPrice+' SEED'
          note(book,'Repair the '+name+' once for this farm · '+cost+'. Scout separately when conditions are met.')
          if(detail?.repair)button(book,'Repair '+name+' · '+cost,go('repair'))
          else if(ctx.walkTrail)button(book,'Walk to the '+name,()=>ctx.walkTrail())
        }`]
  ])
  edit('board-refresh','',[
    ["      case 'Habitat.repair':money=camp=true;break",`      case 'UnlockCatalog.purchase':money=true;camp=x<=3n;break
      case 'Habitat.repair':money=camp=true;break`]
  ])
  edit('refresh','',[
    ["  if(actions.some(core))",`  if(first?.target==='UnlockCatalog'&&!state.playing)return {...state,blockTag:at.blockTag,balance:await c.Seed.balanceOf(account,at)}
  if(actions.some(core))`]
  ])
}
