import {join} from 'node:path'
import {copyFileSync,readFileSync,writeFileSync} from 'node:fs'

export function patchUnlockTools(root){
  const admin='contracts/ver-005/admin/',tool='tools/toolbox/'
  for(const name of ['unlock-catalog.mjs','unlock-preview.mjs']){
    for(const dir of [tool,'frontend/ver-005/game/'])copyFileSync(join(root,admin,name),join(root,dir,name))
  }
  function edit(file,pairs,prefix=''){
    const path=join(root,file)
    let source=readFileSync(path,'utf8')
    for(const [before,after] of pairs){
      if(source.split(before).length!==2)throw Error('Review shared unlock snapshot in '+file+' near '+before)
      source=source.replace(before,()=>after)
    }
    writeFileSync(path,prefix+source)
  }
  edit(admin+'build.mjs',[
    ["  'farm-unlocks.mjs',","  'unlock-preview.mjs',\n  'farm-unlocks.mjs',"]
  ])
  edit(admin+'app.mjs',[
    ["    if(action.target==='UnlockCatalog')synced=' · '+action.unlockResult",`    if(action.target==='UnlockCatalog'){
      synced=' · '+action.unlockResult
      if(action.method!=='grant'){
        try{
          await publishUnlocks(session.contracts.UnlockCatalog,{blockTag:s.block},()=>session===live)
          synced+=' · 已同步至本机 Editor 和 NFT Studio'
        }catch{synced+=' · 链上已确认，请在解锁管理中重新同步工具箱'}
        if(session!==live)return
      }
    }`]
  ],"import {publishUnlocks} from './unlock-preview.mjs'\n")
  edit(tool+'bridge.js',[
    ["const badge = {boutique:", "const badge = {unlocks:'Dashboard · 解锁目录',boutique:"],
    ["    saveOperating(value,expected){",`    saveUnlocks(value,expected){
      if(tool!=='admin'||legacy||script.dataset.round!==release||value?.round!==release||
         !Number.isSafeInteger(expected)||expected<0||!Number.isSafeInteger(value.block)||value.block<1||
         !/^0x[0-9a-fA-F]{40}$/.test(value.catalog)||!Array.isArray(value.rows)||value.rows.length<3||
         value.rows.some((x,i)=>x.id!==i+1||!x.title||!/^[a-z0-9-]{1,32}$/.test(x.key)||
           ![0,1,2].includes(x.kind)||![0,1].includes(x.scope)||typeof x.open!=='boolean'||
           !/^[0-9]{1,21}([.][0-9]{1,18})?$/.test(x.price)||!Number.isSafeInteger(x.revision)||x.revision<1))
        throw Error('请先在 Ver. 005 Dashboard 重新读取解锁目录。')
      return write('unlocks',release,clone(value),expected)
    },
    saveOperating(value,expected){`],
    ["      import(url('catalog-ui.mjs')).then(m=>m.launchButton(tool))",`      import(url('unlock-directory.mjs')).then(m=>m.attachUnlocks(tool,api))
        .catch(error=>console.error('Cannot open unlock directory',error))
      import(url('catalog-ui.mjs')).then(m=>m.launchButton(tool))`]
  ])
}
