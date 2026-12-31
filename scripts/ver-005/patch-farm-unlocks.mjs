// Apply only to the isolated 005 build, before the shared paths are renamed.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

function edit(root,name,changes) {
  const path=join(root,'contracts/ver-004',name)
  let source=readFileSync(path,'utf8')
  for(const [before,after] of changes) {
    if(source.split(before).length!==2)throw Error('Review farm unlocks in '+name+' near '+before.slice(0,60))
    source=source.replace(before,()=>after)
  }
  writeFileSync(path,source)
}

export function patchFarmUnlocks(root) {
  // Runtime metadata includes imported 005 modules. Do not inherit the
  // live 004 pins when validating this candidate's linked contracts.
  edit(root,'scripts/deploy-core.mjs',[
    ['0x69e091e9d33136b8744a511ecc2093d6cf1b3b5806c86bdf384aea2db89eec4e',
      '0xa4e569a909ec5e164d7e43a18915154610a553f2df2cfb5faa05631f98ea7a94'],
    ['0x1193dc2537379c4a50c21e1fb0a033d8b0ac868b8d681dea6be4f8e82126a60a',
      '0x6fcf5cc8de36e67852dcfde0ee9d451f32c8542acb64cf633de0ce2ea1a3a310'],
    ['0xbe2b43524d449283992c8baceea871218488ab7ed36440c70e3f740dc2159e40',
      '0x989b90851df150f36c1880f4ff428f39265c7600887570b1931ee0b428e27884'],
    ["  requireMethod('Workshop','unlockChecked'",`  requireMethod('Homestead','grantUnlock','address,uint256,uint8,uint8,uint8,uint8')
  requireMethod('Workshop','expansionOf','uint256','uint8,uint8')
  requireMethod('Workshop','unlockChecked'`]
  ])
  edit(root,'scripts/rounds.test.mjs',[
    ["'function unlockChecked(bool,uint8,uint256,uint256)'","'function expansionOf(uint256) view returns(uint8,uint8)','function unlockChecked(bool,uint8,uint256,uint256)'"],
    ["'function cropExpiresAt(address,uint8) view returns(uint256)'","'function grantUnlock(address,uint256,uint8,uint8,uint8,uint8)','function cropExpiresAt(address,uint8) view returns(uint256)'"]
  ])
  edit(root,'admin/build.mjs',[
    ["  'farm-roster.mjs',","  'farm-roster.mjs',\n  'farm-unlocks.mjs',\n  'farm-unlock-panel.mjs',"]
  ])
  edit(root,'admin/directory.mjs',[
    ["  if(s.farmLimits)add(1,'农场装配上限'",`  if(scope.live&&s.farmLimits)add(1,'玩家农场解锁','农田、牧栏、自动喂食槽、修桥和修船',[
    action(s.owners.Homestead===s.account?'查询并解锁':'查看','farmUnlock','','Homestead.grantUnlock 一键开满 全解锁 开地 开垦 农田 地块 钱包 牧场 牧栏 喂食槽 修桥 修船'),
  ])
  if(s.farmLimits)add(1,'农场装配上限'`]
  ])
  edit(root,'admin/chain.mjs',[
    ["import { rosterAbi,","import {checkFarmUnlock} from './farm-unlocks.mjs'\nimport { rosterAbi,"],
    ["Homestead: ['registerPropertyWithBonuses']","Homestead: ['registerPropertyWithBonuses','grantUnlock']"],
    ["      contract === 'FarmRoster' ||",`      (contract==='Homestead' && name==='UnlockGranted') ||
      contract === 'FarmRoster' ||`],
    ["      if(contract==='FarmRoster'&&name==='FarmNamed'){",`      if(contract==='Homestead'&&name==='UnlockGranted'){
        item.grant=[a[0],a[1],String(a[2]),Number(a[3]),Number(a[4]),Number(a[5]),Number(a[6])]
        const label=['','农田','牧栏','牧栏 '+(Number(a[4])+1)+' 自动喂食槽','桥或船'][Number(a[3])]
        item.label='农场 #'+a[2]+' · '+label+' '+a[5]+' → '+a[6]+' · '+a[1]
      }
      if(contract==='FarmRoster'&&name==='FarmNamed'){`],
    ["      if(op.target==='FarmRoster'){",`      if(op.method==='grantUnlock'){
        check(op.block===state.block,'请重新查询农场并核对解锁进度')
        await checkFarmUnlock(c,op.args)
      }
      if(op.target==='FarmRoster'){`],
    ['      if (op.block != null) {',"      if (op.block != null && op.method!=='grantUnlock') {"],
    ["      if(op.target==='FarmRoster')related.push('Homestead')",`      if(op.method==='grantUnlock')related.push('Farms','Workshop','Wildlife','Genesis','RoundPolicy','FarmBalance','Habitat')
      if(op.target==='FarmRoster')related.push('Homestead')`]
  ])
  edit(root,'admin/app.mjs',[
    ["import { rosterAbi,",`import {farmUnlockPanel} from './farm-unlock-panel.mjs'
import {readFarmUnlocks,grantChoices,verifyFarmUnlock} from './farm-unlocks.mjs'
import { rosterAbi,`],
    ["      case 'farmLimits':",`      case 'farmUnlock': {
        const session=live,state=s,ticket=nonce
        return farmUnlockPanel({live,show,dialog,btn,esc,formOp,review,getAddress:addr,readFarmUnlocks,grantChoices,
          canGrant:!!session&&farmAccess(),current:()=>live===session&&state===s&&ticket===nonce})
      }
      case 'farmLimits':`],
    ["      if(action.method==='setLimits'&&",`      if(action.method==='grantUnlock'){
        action.grantResult=await verifyFarmUnlock(session.contracts,next,hash,action.args)
        if(session!==live)return
      }
      if(action.method==='setLimits'&&`],
    ["    if(action.method==='setRenameFee')synced=",`    if(action.method==='grantUnlock')synced=' · '+action.grantResult
    if(action.method==='setRenameFee')synced=`]
  ])
}
