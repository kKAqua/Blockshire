import {buildPracticeSite} from './package-tools.mjs'
import {execFileSync} from 'node:child_process'
import {copyFileSync,readFileSync,rmSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {buildPortrait} from './build-portrait.mjs'
import {stage} from './stage.mjs'
import {vitalityDefaults} from '../../frontend/ver-005/game/vitality.mjs'
import {defaultVitality} from '../../tools/ver-005/toolbox/vitality-rules.mjs'

execFileSync(process.execPath,['--test','scripts/nft-library.test.mjs','tools/ver-005/editor/world/world.test.mjs'],{stdio:'inherit'})
const root=stage()
const contracts=join(root,'contracts/ver-005')
const run=(cmd,args,cwd=root)=>execFileSync(cmd,args,{cwd,stdio:'inherit'})
try{
  const {bytes:atlas,fixtures} = await buildPortrait(root)
  const folder = join(contracts,'test/portrait-data')
  mkdirSync(folder,{recursive:true})
  writeFileSync(join(folder,'atlas.bin'),atlas)
  writeFileSync(join(folder,'frames.bin'),Buffer.concat(fixtures.map(({rig,outfit,hat,hair,dye,iris,sha256})=>
    Buffer.concat([Buffer.from([rig,outfit,hat,hair,dye>>16,dye>>8,dye,iris]), Buffer.from(sha256.slice(2),'hex')]))))
  run(process.execPath,['--test','scripts/ver-005/publish-pet-images.test.mjs'],process.cwd())
  // Only ASCII literals are used for these fixed label tables. Validate
  // every offset before compiling, including the final exclusive boundary.
  for (const file of ['EstateFactory', 'GameEngine', 'PetMetadata']) {
    const code=readFileSync(join(contracts,'src',file+'.sol'),'utf8')
    const tables=Array.from(code.matchAll(/StudioArt\.label\(\s*"([^"]+)",\s*hex"([0-9a-f]+)"/g))
    assert.equal(tables.length,file==='PetMetadata'?1:2,file+' label tables')
    for (const [,labels,offsets] of tables) {
      const starts=[0,...Array.from(labels.matchAll(/\|/g),m=>m.index+1)]
      assert.equal(starts.at(-1),Buffer.byteLength(labels))
      assert.deepEqual([...Buffer.from(offsets,'hex')],starts,file+' label offsets')
    }
  }
  const source=readFileSync(join(contracts,'src/Vitality.sol'),'utf8')
  const bytes=source.split('bytes memory initial =')[1].split(';')[0]
  const packed=Array.from(bytes.matchAll(/hex"([a-f0-9]+)"/g),m=>m[1]).join('')
  assert.equal(packed.length,48*4)
  const defaults=packed.match(/.{4}/g).map(n=>parseInt(n,16))
  assert.deepEqual(defaults,vitalityDefaults,'player defaults differ from the deployed constructor')
  assert.deepEqual(defaults,defaultVitality,'Dashboard defaults differ from the deployed constructor')
  run('npm',['ci','--ignore-scripts','--no-audit','--no-fund'],contracts)
  execFileSync(process.execPath,['--test',...['art','chain','nfts'].map(n=>'scripts/ver-005/backup-'+n+'.test.mjs')],
    {stdio:'inherit',env:{...process.env,BS005_TEST_PACKAGE:join(contracts,'package.json')}})
  copyFileSync(join(contracts,'node_modules/ethers/dist/ethers.min.js'),join(root,'frontend/ver-005/ethers.min.js'))
  for(const p of ['tools/toolbox/bridge.js','tools/toolbox/economy-ui.mjs','contracts/ver-005/admin/app.mjs',
      'contracts/ver-005/admin/chain.mjs','contracts/ver-005/admin/directory.mjs','contracts/ver-005/scripts/deploy-core.mjs',
      'frontend/ver-005/game/session.mjs','frontend/ver-005/game/training.mjs'])run(process.execPath,['--check',p])
  run(process.execPath,['--test','contracts/ver-005/admin/fiscal.test.mjs',
    'contracts/ver-005/admin/game-session-admin.test.mjs','frontend/ver-005/tests/game-session.test.mjs','frontend/ver-005/tests/game-session-feedback.test.mjs',
    'contracts/ver-005/scripts/session-relay.test.mjs',
    'frontend/ver-005/tests/token-display.test.mjs','frontend/ver-005/tests/album.test.mjs',
    'frontend/ver-005/tests/draw.test.mjs','frontend/ver-005/tests/plaza-wish.test.mjs',
    'frontend/ver-005/tests/property-ids.test.mjs','frontend/ver-005/tests/farm-wallet.test.mjs',
    'frontend/ver-005/tests/first-equip.test.mjs','frontend/ver-005/tests/practice-farms.test.mjs',
    'contracts/ver-005/admin/unlock-catalog.test.mjs','contracts/ver-005/admin/unlock-admin.test.mjs',
    'frontend/ver-005/tests/unlock-player.test.mjs','frontend/ver-005/tests/unlock-practice.test.mjs',
    'contracts/ver-005/admin/farm-unlocks.test.mjs','contracts/ver-005/admin/farm-unlock-panel.test.mjs',
    'contracts/ver-005/admin/property-ids.test.mjs','contracts/ver-005/admin/onboarding.test.mjs',
    'contracts/ver-005/admin/quest-budget.test.mjs','frontend/ver-005/tests/quest-rewards.test.mjs',
    'contracts/ver-005/admin/token-metadata.test.mjs','contracts/ver-005/admin/token-session.test.mjs',
    'contracts/ver-005/admin/token-sync.test.mjs','contracts/ver-005/admin/service/resolver.test.mjs',
    'contracts/ver-005/admin/service/server.test.mjs','contracts/ver-005/admin/service/portrait.test.mjs',
    'contracts/ver-005/admin/service/pet-portrait.test.mjs',
    'frontend/ver-005/tests/practice-scene.test.mjs','frontend/ver-005/tests/collection-equipment.test.mjs','frontend/ver-005/tests/hotbar.test.mjs','frontend/ver-005/tests/soil.test.mjs',
    'frontend/ver-005/tests/confirmed-refresh.test.mjs','frontend/ver-005/tests/game-sdk.test.mjs','frontend/ver-005/tests/wallet-recovery.test.mjs',
    'tools/toolbox/catalog.test.mjs','frontend/ver-005/tests/catalog-player.test.mjs',
    'frontend/ver-005/tests/catalog-goods.test.mjs',
    'frontend/ver-005/tests/sale-lock.test.mjs',
    'frontend/ver-005/tests/placements.test.mjs','frontend/ver-005/tests/worn.test.mjs',
    'contracts/ver-005/social/tests/social.test.mjs','contracts/ver-005/admin/mail.test.mjs','frontend/ver-005/tests/friends.test.mjs',
    'frontend/ver-005/tests/sealed-crypto.test.mjs','frontend/ver-005/tests/sealed-wallet.test.mjs','frontend/ver-005/tests/sealed-ui.test.mjs',
    'frontend/ver-005/tests/mailbox.test.mjs','frontend/ver-005/tests/release.test.mjs',
    'frontend/ver-005/tests/practice-release.test.mjs','frontend/ver-005/tests/plaza-profile.test.mjs',
    'frontend/ver-005/tests/plaza-network.test.mjs',
    'contracts/ver-005/admin/water-sync.test.mjs','frontend/ver-005/tests/field.test.mjs',
    'frontend/ver-005/tests/market-weather.test.mjs','frontend/ver-005/tests/river-street.test.mjs','tools/toolbox/assets/operating.test.mjs',
    'frontend/ver-005/tests/practice.test.mjs','frontend/ver-005/tests/practice-water.test.mjs',
    'frontend/ver-005/game/stamina.test.mjs','frontend/ver-005/tests/vitality.test.mjs',
    'frontend/ver-005/tests/beer.test.mjs','frontend/ver-005/tests/tavern.test.mjs'])
  run(process.execPath,['scripts/vrf-deps.mjs'],contracts)
  const suites=['UnlockCatalog','GameSessions','SealedPost','AwakeDrain','WalletClock','economy/WaterStamina','assets/ConditionalTalents','assets/StudioMetadata','assets/OpenZeppelin',
    'assets/ExtendedWear','assets/DesignEditions','assets/TokenIdentity','assets/PropertyIds','assets/InteractionMetadata','assets/SaleZone',
    'assets/RanchInteractionMetadata','ranch/AnimalLedger','workshop/PlotGrant','workshop/PenGrant','workshop/FeederGrant','wildlife/RouteGrant','workshop/ExpansionTools','workshop/ToolDurability',
    'economy/Wardrobe','economy/Decor',
    'economy/NpcBoard','economy/QuestDefaults','farming/*','genesis/Generations','ranch/RanchBalance',
    'assets/OfficialInventory','assets/TreasuryExits','assets/Collections','genesis/Genesis','genesis/GenesisBundle',
    'genesis/CharacterRights','genesis/AdminDraw','genesis/DrawRelayGas','genesis/PaidDraw','genesis/Editions',
    'economy/MarketAssets','economy/WishingPool','ranch/MultiPens','ranch/Feeder','ranch/WaterAfterDeath','wildlife/MultiFarmPets','wildlife/Repair',
    'workshop/Workshop','workshop/ItemBalance','world/GameTime','world/ProductionWeather']
  try {
    run('forge',['test','--match-path','test/{'+suites.join(',')+'}.t.sol','-vvv'],contracts)
  } finally {
    // Always show bytecode headroom, including on a failed integration test.
    for (const contract of ['UnlockCatalog','GameSessions','DesignCatalog','StudioPortrait','Apparel','Furniture','SaleZone','WishingPool','SealedPost','Genesis','EstateFactory','Wildlife','RoundFactory','Homestead','FarmBalance','MonetaryPolicy','FarmRoster','PropertyCollection',
      'FarmSupport','VaultFactory','WorkshopFactory','GameEngine','AnimalNFT','RoundPolicy','TalentBook',
      'AnimalAppraisal','LaunchMarket','LaunchFactory','BalanceFactory','RoundRandomness','PaidDrawFactory']) {
      const file=({PropertyCollection:'GenesisAssets',WorkshopFactory:'Workshop',AnimalNFT:'AnimalLife',LaunchMarket:'Launch',
        LaunchFactory:'Launch',BalanceFactory:'FarmBalance',PaidDrawFactory:'PaidDraw'})[contract]??contract
      try {
        const json=JSON.parse(readFileSync(join(contracts,'out',file+'.sol',contract+'.json'),'utf8'))
        console.log('bytecode',contract,'runtime',(json.deployedBytecode.object.length-2)/2,
          'creation without args',(json.bytecode.object.length-2)/2)
      } catch(error) { if(error.code!=='ENOENT') throw error }
    }
    run(process.execPath,['scripts/check-contracts.mjs'],contracts)
  }
  // RelayMock has no test methods. Foundry can omit it during test discovery.
  run('forge',['build','test/RelayMock.t.sol'],contracts)
  run(process.execPath,['scripts/session-relay-integration.mjs'],contracts)

  // Retain the wallet's full code identity checks after the 005 source overlays.
  run(process.execPath,['--input-type=module','-e',`
    import {readFileSync} from 'node:fs'
    import {keccak256} from 'ethers'
    import assert from 'node:assert/strict'
    const {unlockHash,unlockAbi}=await import('./admin/unlock-catalog.mjs')
    const {Interface}=await import('ethers')
    const artifact=JSON.parse(readFileSync('out/UnlockCatalog.sol/UnlockCatalog.json','utf8'))
    assert.equal(keccak256(artifact.deployedBytecode.object),unlockHash,'Unlock catalog runtime')
    const compiled=new Interface(artifact.abi)
    for(const fragment of new Interface(unlockAbi).fragments){
      const key=fragment.format('sighash')
      const deployed=fragment.type==='event'?compiled.getEvent(key):compiled.getFunction(key)
      assert.equal(deployed.format('minimal'),fragment.format('minimal'),key)
    }
    const core=readFileSync('scripts/deploy-core.mjs','utf8')
    for(const [name,pin] of [['FarmBalance','currentLogicHash'],['AnimalAppraisal','appraisalHash'],['TalentLogic','talentHash']]){
      const code=JSON.parse(readFileSync('out/'+name+'.sol/'+name+'.json','utf8')).deployedBytecode.object
      const live=keccak256(code)
      console.log('005 runtime',name,live)
      assert.equal(core.split("const "+pin+" = '")[1].split("'")[0],live,name+' deployment hash')
    }
  `],contracts)
  run(process.execPath,['--test','admin/hub.test.mjs'],contracts)
  await buildPracticeSite(root)
}finally{
  rmSync(root,{recursive:true,force:true})
}
