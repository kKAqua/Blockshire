import {patchUnlockAdmin} from './patch-unlock-admin.mjs'
import {patchUnlockTools} from './patch-unlock-tools.mjs'
import {patchUnlockPlayer} from './patch-unlock-player.mjs'
import {patchPracticeUnlocks} from './patch-unlock-preview.mjs'
import {patchRoutine} from './patch-routine.mjs'
import {patchSessionFeedback} from './patch-session-feedback.mjs'
import {patchGameSession} from './patch-game-session.mjs'
import {patchSessionContracts} from './patch-session-contracts.mjs'
import {patchSessionAdmin} from './patch-session-admin.mjs'
import {patchPropertyTests} from './patch-property-tests.mjs'
import {patchPropertyPlayer} from './patch-property-player.mjs'
import {patchFarmUnlocks} from './patch-farm-unlocks.mjs'
import {patchPropertyAdmin} from './patch-property-admin.mjs'
import {patchCatalogPlayer} from './patch-catalog-player.mjs'
import {patchCatalogTools} from './patch-catalog-tools.mjs'
import {patchCatalogGoods} from './patch-catalog-goods.mjs'
import {patchDecorTests} from './patch-decor-tests.mjs'
import {patchPlacements} from './patch-placements.mjs'
import {patchWorn} from './patch-worn.mjs'
import {patchQuestEconomy} from './patch-quest-economy.mjs'
import {patchSealed} from './patch-sealed.mjs'
import {patchMail} from './patch-mail.mjs'
import {patchFriends} from './patch-friends.mjs'
import {patchMailAdmin} from './patch-mail-admin.mjs'
// Assemble only the sources needed to exercise Ver. 005. Never stage a live
// manifest, deployment key, old output directory or a previous wallet session.
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {patchAdmin} from './patch-admin.mjs'
import {patchPracticeWater} from './patch-practice-water.mjs'
import {patchWaterTests} from './patch-water-tests.mjs'
import {patchWaterAdmin} from './patch-water-admin.mjs'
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
  const shared=['contracts/ver-004/admin','contracts/ver-004/scripts','contracts/ver-004/src',
    'contracts/ver-004/config/genesis.dashboard.json','contracts/ver-004/test',
    'contracts/ver-004/package.json','contracts/ver-004/package-lock.json',
    'frontend/ver-004/game','frontend/ver-004/tests','tools/toolbox']
  for(const p of shared)copy(join(repo,p),file(p))
  const overlays=['contracts/ver-005/src','contracts/ver-005/test','contracts/ver-005/admin',
    'contracts/ver-005/scripts','contracts/ver-005/foundry.toml','frontend/ver-005/game','frontend/ver-005/tests','tools/ver-005/toolbox']
  for(const p of overlays)copy(join(repo,p),file(p.replace('tools/ver-005/','tools/').replace('/ver-005/','/ver-004/')))
  copy(join(repo,'contracts/ver-005/integration/WalletClock.t.sol'),file('contracts/ver-004/test/WalletClock.t.sol'))
  copy(join(repo,'contracts/ver-005/integration/watering/WaterStamina.t.sol'),file('contracts/ver-004/test/economy/WaterStamina.t.sol'))
  patchDecorTests(root)
  patchWaterTests(root)
  patchWaterAdmin(root)
  patchPracticeWater(root)
  patchAdmin(root)
  patchPlayer(root)
  patchPlacements(root)
  patchWorn(root)
  patchMail(root)
  patchFriends(root)
  patchMailAdmin(root)
  patchSealed(root)
  patchQuestEconomy(root)
  patchCatalogPlayer(root)
  patchCatalogGoods(root)
  patchCatalogTools(root)
  patchPropertyTests(root)
  patchPropertyAdmin(root)
  patchFarmUnlocks(root)
  patchPropertyPlayer(root)
  for(const folder of ['tests','supabase/functions']){
    copy(join(repo,'social/ver-005',folder),file('contracts/ver-004/social/'+folder))
  }
  const service=process.env.BLOCKSHIRE_SOCIAL_URL||''
  if(service&&!/^https:\/\/[a-z0-9.-]+\/functions\/v1\/blockshire-social$/.test(service))
    throw Error('Expected the HTTPS URL of the BlockShire social function')
  for(const target of ['frontend/ver-004/game','contracts/ver-004/admin']){
    const shared=join(repo,'social/ver-005/supabase/functions/_shared')
    copy(join(shared,'social.mjs'),file(target+'/social.mjs'))
    const config=text(join(shared,'social-config.mjs'))
    writeFileSync(file(target+'/social-config.mjs'),config.replace("endpoint=''",'endpoint='+JSON.stringify(service)))
    if(service){
      const index=file(target+'/index.html'),html=text(index),anchor="connect-src 'self'"
      if(html.split(anchor).length!==2)throw Error('Review social CSP in '+target)
      writeFileSync(index,html.replace(anchor,anchor+' '+new URL(service).origin))
    }
  }
  for(const area of ['contracts','frontend'])renameSync(file(area+'/ver-004'),file(area+'/ver-005'))

  // Practice previously read an RC4 snapshot. All Ver. 005 operating
  // records must now use the same key as the Dashboard and toolbox bridge.
  for(const name of ['game/practice.mjs','game/training.mjs','tests/practice.test.mjs']){
    const path=file('frontend/ver-005/'+name)
    writeFileSync(path,text(path).replaceAll('ver-004-rc4','ver-005-dev')
      .replaceAll('contracts/ver-004/scripts/','contracts/ver-005/scripts/'))
  }
  const contracts=file('contracts/ver-005')
  // The 005 property lookup also runs during first equipment. Preserve the
  // wrapper cap and final 20k reserve while allowing this internal call room.
  // Read only the selected property fields in the shared calendar.
  for(const [name,before,after] of [
    ['Genesis','left > 315_000 ? 295_000','left > 420_000 ? 400_000'],
    ['WorldClock','Property memory farm = propertyInfo','Property storage farm = propertyInfo'],
  ]){
    const path=join(contracts,'src',name+'.sol'),source=text(path)
    if(source.split(before).length!==2)throw Error('Review 005 property integration in '+name)
    writeFileSync(path,source.replace(before,after))
  }
  // Preserve the inherited rename/transfer test with the 005 portrait policy.
  const economy=join(contracts,'test/economy/Economy.t.sol')
  const image='        game.setImageURI(collection, 0, "ipfs://art/aqua.png");'
  if(text(economy).split(image).length!==2)throw Error('Review the inherited character test')
  writeFileSync(economy,text(economy).replace(image,'        vm.expectRevert();\n'+image))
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
        .replaceAll('../../ver-004/#wardrobe','../../ver-005/#wardrobe')
        .replaceAll('../../ver-004/?goods=','../../ver-005/?goods=')
        .replaceAll('Base Sepolia · Ver. 004','Base Sepolia · Ver. 005')
        .replaceAll(/cancels any (?:(?:open|existing) )?((?:character )?listing)/g,'cancels any in-game $1')
        .replaceAll('cancels open listings for this','cancels in-game listings for this')
        .replaceAll('Cancels affected NFT listings','Cancels affected in-game NFT listings')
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
  for(const p of ['frontend/ver-005/game/practice.mjs','frontend/ver-005/game/training.mjs','tools/toolbox/bridge.js']){
    if(!text(file(p)).includes('ver-005-dev'))throw Error('Missing operating snapshot binding for '+p)
  }
  if(existsSync(file('deployments')))throw Error('A candidate cannot contain deployments')
  patchSessionContracts(root)
  patchSessionAdmin(root)
  patchGameSession(root)
  patchSessionFeedback(root)
  patchUnlockAdmin(root)
  patchUnlockPlayer(root)
  patchUnlockTools(root)
  patchPracticeUnlocks(root)
  patchRoutine(root)
  return root
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(stage())
