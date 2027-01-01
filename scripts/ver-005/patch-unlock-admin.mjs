// Apply after the existing farm and session overlays. The catalog is a child
// discovered through a verified Homestead, never a user-supplied address.
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'

export function patchUnlockAdmin(root){
  function edit(module,pairs,prefix=''){
    const path=join(root,'contracts/ver-005/admin',module+'.mjs')
    let source=readFileSync(path,'utf8')
    for(const [before,after,end] of pairs){
      if(end){
        const start=source.indexOf(before),stop=source.indexOf(end,start+before.length)
        if(start<0||stop<0||start!==source.lastIndexOf(before))throw Error('Review unlock boundaries in '+module)
        source=source.slice(0,start)+after+source.slice(stop)
        continue
      }
      if(source.split(before).length!==2)throw Error('Review unlock management in '+module+' near '+before.slice(0,60))
      source=source.replace(before,()=>after)
    }
    writeFileSync(path,prefix+source)
  }
  edit('build',[
    ["  'farm-unlocks.mjs',","  'farm-unlocks.mjs',\n  'unlock-catalog.mjs',\n  'unlock-admin.mjs',\n  'unlock-panel.mjs',"]
  ])
  edit('world',[
    ["    const v=s.world[x.id], active=s.activeWeather[x.id]",`    if(scope.live?.contracts?.UnlockCatalog&&x.id==='repairPrice')
      return tr(['秘境路线','按区域独立管理',btn('unlockManager','解锁管理','mini')])
    const v=s.world[x.id], active=s.activeWeather[x.id]`],
    ["+btn('search','查找参数','primary')","+btn('unlockManager','解锁管理')+btn('search','查找参数','primary')"]
  ])
  edit('directory',[
    ["    if(x.id==='repairPrice')actions.push(action('同步到 Editor','sendFee','','修桥 修船 试算'))\n",''],
    ["    const group=bandOf(x)","    if(scope.live?.contracts?.UnlockCatalog&&x.id==='repairPrice')continue\n    const group=bandOf(x)"],
    ["  add('发行与世代','系列管理'",`  if(scope.live)add('解锁管理','农场设施、区域与功能',[
    action('管理','unlockManager','','UnlockCatalog 付费解锁 免费授予 新增区域 价格 停售 玩家农场解锁 Homestead.grantUnlock 一键开满 全解锁 开地 开垦 农田 地块 钱包 牧场 牧栏 喂食槽 修桥 修船'),
  ])
  add('发行与世代','系列管理'`]
  ])
  edit('chain',[
    ['const allowed = {',"const allowed = {\n  UnlockCatalog: ['create','setTerms','grant'],"],
    ["      const next=await snapshot(data,{...normalized,addresses:targets.addresses},provider,c,account)",`      const unlocks=await bindUnlocks(c,{blockTag:await provider.getBlockNumber()},Contract,keccak256)
      if(c.UnlockCatalog)check(c.UnlockCatalog.target===unlocks?.target,'解锁目录地址已变化，请重新连接')
      if(unlocks){
        const addresses={...targets.addresses,UnlockCatalog:unlocks.target}
        physicalRoles(addresses)
        targets={...targets,addresses,codeHashes:{...targets.codeHashes,UnlockCatalog:unlockHash}}
        c.UnlockCatalog=unlocks
      }
      const next=await snapshot(data,{...normalized,addresses:targets.addresses},provider,c,account)`],
    ["...groups, 'Homestead', 'Genesis', 'GenesisPlan',","...groups, 'UnlockCatalog', 'Homestead', 'Genesis', 'GenesisPlan',"],
    ["      contract === 'FarmRoster' ||","      (contract==='UnlockCatalog'&&(name!=='Unlocked'||a.granted)) ||\n      contract === 'FarmRoster' ||"],
    ["      if(contract==='Homestead'&&name==='UnlockGranted'){",`      if(contract==='UnlockCatalog')recordUnlock(item,name,a)
      if(contract==='Homestead'&&name==='UnlockGranted'){`],
    ["      if(op.method==='grantUnlock'){",`      if(c.UnlockCatalog&&(op.method==='setRepairPrice'||op.method==='grantUnlock'&&op.args[2]===4))
        throw Error('请在解锁管理中选择对应区域')
      if(op.target==='UnlockCatalog'){
        check(c.UnlockCatalog&&op.block===state.block,'请刷新并核对解锁目录')
        await checkUnlock(c,op,{blockTag:await provider.getBlockNumber()})
      }
      if(op.method==='grantUnlock'){`],
    ["      if (op.block != null && op.method!=='grantUnlock') {",
     "      if (op.block != null && op.method!=='grantUnlock' && op.target!=='UnlockCatalog') {"],
    ["      if(op.method==='grantUnlock')related.push(",`      if(op.target==='UnlockCatalog')related.push('Homestead','Farms','Genesis','RoundPolicy','Wildlife','Habitat')
      if(op.method==='grantUnlock')related.push(`]
  ],"import {bindUnlocks,unlockHash} from './unlock-catalog.mjs'\nimport {checkUnlock,recordUnlock} from './unlock-admin.mjs'\n")
  edit('app',[
    ["next.target==='GameSessions'?gameSessionAbi:","next.target==='UnlockCatalog'?unlockAbi:next.target==='GameSessions'?gameSessionAbi:"],
    ["    btn('worldEdit','秘境路线修复费 '+num(s.world.repairPrice[0])+' SEED','mini','repairPrice')",
     "    (live?.contracts?.UnlockCatalog?btn('unlockManager','秘境路线 · 解锁管理','mini'):btn('worldEdit','秘境路线修复费 '+num(s.world.repairPrice[0])+' SEED','mini','repairPrice'))"],
    ["      case 'sendFee': {",'',"      case 'sendTrial':"],
    ["    switch (el.dataset.act) {",`    const routes=live?.contracts?.UnlockCatalog&&el.dataset.act==='worldEdit'&&v.split('|')[0]==='repairPrice'
    switch (routes?'unlockManager':el.dataset.act) {`],
    ["      case 'farmUnlock': {",`      case 'unlockManager': {
        const session=live,state=s,ticket=nonce
        return unlockPanel({live,show,dialog,btn,esc,formOp,review,getAddress:addr,worldRules,world:s.world,paused:s.paused,
          canGrant:!!session&&farmAccess(),current:()=>live===session&&state===s&&ticket===nonce})
      }
      case 'farmUnlock': {`],
    ["      if(action.method==='grantUnlock'){",`      if(action.target==='UnlockCatalog'){
        action.unlockResult=await verifyUnlock(session.contracts,next,hash,action)
        if(session!==live)return
      }
      if(action.method==='grantUnlock'){`],
    ["    if(action.method==='grantUnlock')synced=",`    if(action.target==='UnlockCatalog')synced=' · '+action.unlockResult
    if(action.method==='grantUnlock')synced=`],
    ["? ['FarmRoster','FarmBalance','TalentLogic','Habitat','RoundPolicy','Marketplace'].includes(x.contract)",
     "? x.event==='UnlockGranted' || ['UnlockCatalog','FarmRoster','FarmBalance','TalentLogic','Habitat','RoundPolicy','Marketplace'].includes(x.contract)"]
  ],"import {unlockAbi} from './unlock-catalog.mjs'\nimport {verifyUnlock} from './unlock-admin.mjs'\nimport {unlockPanel} from './unlock-panel.mjs'\nimport {worldRules} from './world.mjs?v=usdc1'\n")
}
