import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

// Operate on the assembled 005 copy before stage() renames its directories.
// Historical trials continue to use their own limits. Only the release preset
// and its verification use the defaults bound by the new monetary policy.
export function patchQuestEconomy(root) {
  const dir=join(root,'contracts/ver-004')
  const board=readFileSync(join(dir,'src/NpcBoard.sol'),'utf8')
  const limits=board.match(/globalBudget = (\d+) ether;\s+walletBudget = (\d+) ether;/)
  assert.deepEqual(limits?.slice(1),['78','72'],'Review NpcBoard.snapshotDefaults')
  const defaults='questLimit:'+limits[1]+',questWalletLimit:'+limits[2]
  function update(name,edits) {
    const path=join(dir,'scripts',name)
    let text=readFileSync(path,'utf8')
    for(const [before,after,count=1] of edits){
      assert.equal(text.split(before).length-1,count,'Review '+name+' near '+before)
      text=text.replaceAll(before,()=>after)
    }
    writeFileSync(path,text)
  }
  update('pilot-balance.mjs',[
    ['questLimit:65',defaults],
    ['questLimit=100}=o','questLimit=100,questWalletLimit=36}=o\n  assert.ok(Number.isSafeInteger(questWalletLimit)&&questWalletLimit>=0&&questWalletLimit<=100)'],
    ['prize>36*SEED','prize>questWalletLimit*SEED'],
    ['w.reward+6*SEED<=36*SEED','w.reward+6*SEED<=questWalletLimit*SEED',2]
  ])
  update('pilot-balance.test.mjs',[['questLimit:65',defaults]])
  update('../admin/directory.test.mjs',[['[seed(65),seed(36)]','[seed(78),seed(72)]']])
  update('economy.mjs',[
    ["'walletBudget=36ether'","'walletBudget='+releaseDefaults.questWalletLimit+'ether'"],
    ['每钱包 36 SEED','每钱包 ${releaseDefaults.questWalletLimit} SEED']
  ])
}
