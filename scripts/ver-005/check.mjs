import {execFileSync} from 'node:child_process'
import {readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {stage} from './stage.mjs'
import {vitalityDefaults} from '../../frontend/ver-005/game/vitality.mjs'
import {defaultVitality} from '../../tools/ver-005/toolbox/vitality-rules.mjs'

const root=stage()
const contracts=join(root,'contracts/ver-005')
const run=(cmd,args,cwd=root)=>execFileSync(cmd,args,{cwd,stdio:'inherit'})
try{
  const source=readFileSync(join(contracts,'src/Vitality.sol'),'utf8')
  const bytes=source.split('bytes memory initial =')[1].split(';')[0]
  const packed=Array.from(bytes.matchAll(/hex"([a-f0-9]+)"/g),m=>m[1]).join('')
  assert.equal(packed.length,42*4)
  const defaults=packed.match(/.{4}/g).map(n=>parseInt(n,16))
  assert.deepEqual(defaults,vitalityDefaults,'player defaults differ from the deployed constructor')
  assert.deepEqual(defaults,defaultVitality,'Dashboard defaults differ from the deployed constructor')
  run('npm',['ci','--ignore-scripts','--no-audit','--no-fund'],contracts)
  for(const p of ['tools/toolbox/bridge.js','tools/toolbox/economy-ui.mjs','contracts/ver-005/admin/app.mjs',
      'contracts/ver-005/admin/chain.mjs','contracts/ver-005/admin/directory.mjs','contracts/ver-005/scripts/deploy-core.mjs',
      'frontend/ver-005/game/session.mjs'])run(process.execPath,['--check',p])
  run(process.execPath,['--test','contracts/ver-005/admin/fiscal.test.mjs',
    'frontend/ver-005/game/stamina.test.mjs','frontend/ver-005/tests/vitality.test.mjs',
    'frontend/ver-005/tests/beer.test.mjs','frontend/ver-005/tests/tavern.test.mjs'])
  run('forge',['test','-vvv'],contracts)
}finally{
  rmSync(root,{recursive:true,force:true})
}
