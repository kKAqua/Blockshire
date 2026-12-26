// Assemble only the sources needed to exercise Ver. 005. Never stage a live
// manifest, deployment key, old output directory or a previous wallet session.
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {patchAdmin} from './patch-admin.mjs'
import {patchPlayer} from './patch-player.mjs'

const repo=fileURLToPath(new URL('../../',import.meta.url))
const text=path=>readFileSync(path,'utf8')
const copy=(src,dst)=>{
  mkdirSync(dirname(dst),{recursive:true})
  cpSync(src,dst,{recursive:true,filter:path=>!['node_modules','cache','out','deployments','.git','.env','.anvil'].includes(basename(path))})
}

export function stage(){
  const root=mkdtempSync(join(tmpdir(),'blockshire-005-'))
  const file=p=>join(root,p)
  // Preserve import paths until the source edits have all been checked.
  const shared=['contracts/ver-004/admin','contracts/ver-004/scripts',
    ...['ActionGuard','FarmRoster','MonetaryPolicy','VillageEconomy','economy/NextEconomy']
      .map(name=>'contracts/ver-004/src/'+name+'.sol'),
    'contracts/ver-004/package.json','contracts/ver-004/package-lock.json',
    'frontend/ver-004/game','frontend/ver-004/tests','tools/toolbox']
  for(const p of shared)copy(join(repo,p),file(p))
  const overlays=['contracts/ver-005/src/Vitality.sol','contracts/ver-005/src/IVitality.sol',
    'contracts/ver-005/test/AwakeDrain.t.sol','contracts/ver-005/foundry.toml',
    'frontend/ver-005/game','frontend/ver-005/tests','tools/ver-005/toolbox']
  for(const p of overlays)copy(join(repo,p),file(p.replace('tools/ver-005/','tools/').replace('/ver-005/','/ver-004/')))
  copy(join(repo,'contracts/ver-005/integration/WalletClock.t.sol'),file('contracts/ver-004/test/WalletClock.t.sol'))
  patchAdmin(root)
  patchPlayer(root)
  for(const area of ['contracts','frontend'])renameSync(file(area+'/ver-004'),file(area+'/ver-005'))

  const contracts=file('contracts/ver-005')
  const core=join(contracts,'scripts/deploy-core.mjs')
  const abi="          'function vitalityRules() view returns(uint32[42],uint64)',"
  const verify="        if(policy.interface.hasFunction('consumeFood')){"
  let src=text(core)
  for(const pattern of [abi,verify]){
    if(src.split(pattern).length!==2)throw Error('Recheck Village binding in deploy-core')
  }
  src=src.replace(abi,"          'function staminaVersion() pure returns(uint8)',\n"+abi)
    .replace(verify,verify+"\n          if(m.tag===releaseTag) check(await village.staminaVersion(at)===5n,'Incompatible stamina contract')")
  writeFileSync(core,src)
  // Separate round IDs and storage. Art paths still point to the approved
  // assets. The candidate has no signed bundle and cannot open a 004 manifest.
  for(const zone of ['frontend/ver-005/game','contracts/ver-005/admin','contracts/ver-005/scripts','tools/toolbox']){
    for(const name of readdirSync(file(zone),{recursive:true})){
      if(!/\.(mjs|js|html)$/.test(name))continue
      const path=join(file(zone),name),before=text(path)
      const after=before.replaceAll('004-rc7','005-dev').replaceAll('Ver. 004 RC7','Ver. 005')
        .replaceAll('Ver. 004 Dashboard','Ver. 005 Dashboard')
        .replaceAll('frontend/ver-004/','frontend/ver-005/')
        .replaceAll('BlockShire · Ver. 004','BlockShire · Ver. 005')
        .replaceAll('Ver. 004 is waiting','Ver. 005 is waiting')
        .replaceAll("admin:'../ver-004/'","admin:'../ver-005/'")
      if(after!==before)writeFileSync(path,after)
    }
  }
  for(const p of ['frontend/ver-005/game/session.mjs','contracts/ver-005/admin/round-link.mjs','contracts/ver-005/scripts/deploy-core.mjs']){
    if(!text(file(p)).includes('ver-005-dev'))throw Error('Missing version binding for '+p)
  }
  if(!text(join(contracts,'src/FarmRoster.sol')).includes('_wake(player, NONE);')||
     !text(join(contracts,'src/VillageEconomy.sol')).includes('contract VillageEconomy is Vitality')||
     !text(join(contracts,'src/MonetaryPolicy.sol')).includes('new VillageEconomy('))
    throw Error('Recheck the equip hook and the immutable Village ledger')
  if(existsSync(file('deployments')))throw Error('A candidate cannot contain deployments')
  return root
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(stage())
