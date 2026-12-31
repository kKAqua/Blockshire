// The 005 Dashboard inherits the original wallet preview, simulation, receipt
// and history flow. Only the policy setter is added to its write list.
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'

export function patchSessionAdmin(root){
  function edit(name,pairs,prefix=''){
    const file=join(root,'contracts/ver-005/admin',name+'.mjs')
    let src=readFileSync(file,'utf8')
    for(const [before,after] of pairs){
      if(src.split(before).length!==2)throw Error('Review session integration in '+name+' near '+before)
      src=src.replace(before,()=>after)
    }
    writeFileSync(file,prefix+src)
  }
  edit('build',[
    ["  'app.mjs',","  'app.mjs',\n  'game-session-admin.mjs',\n  'game-session-config.mjs',"]
  ])
  edit('directory',[
    ["  add('轮次与部署'",`  add('游戏会话','系统',[route('管理','sessions','自动签名 临时密钥 授权 撤销 时限 额度 Gas 代付 session key setPolicy')])
  add('轮次与部署'`]
  ])
  edit('chain',[
    ['const allowed = {',"const allowed = {\n  GameSessions: ['setPolicy'],"],
    ['const role = (target) =>',"const role = (target) => target==='GameSessions'?target:"],
    ['      state=next',`      if(gateway||gatewayHash){
        // A missing or mismatched optional gateway disables only session management.
        try{
          const active=await bindGateway({gateway,gatewayHash},targets.addresses,provider,{blockTag:next.block})
          check(active.owner===next.owners.Homestead,'会话管理员与本轮家园不符')
          const address=active.contract.target
          physicalRoles({...targets.addresses,GameSessions:address})
          const receipt=await provider.getTransactionReceipt(m.receipts.find(r=>r.action==='Genesis').hash)
          const changes=await scan(provider,[address],receipt.blockNumber,next.block,
            [active.contract.interface.getEvent('PolicyChanged').topicHash])
          const history=changes.reverse().map(log=>{
            const {name,args}=active.contract.interface.parseLog(log)
            return {tx:log.transactionHash,block:log.blockNumber,contract:'GameSessions',event:name,
              label:'游戏会话规则 · 版本 '+args.revision,detail:readable(args.toObject(true))}
          })
          next.history=history.concat(next.history).sort((a,b)=>b.block-a.block)
          next.owners.GameSessions=active.owner
          next.gameSessionPolicy=active.policy
          c.GameSessions=active.contract
        }catch{
          delete c.GameSessions
          next.gameSessionIssue='无法核验游戏会话。请核对合约代码、轮次、关联模块及网络后刷新。会话管理已停用。'
        }
      }
      state=next`],
    ["      if(op.target==='VillageEconomy'||op.method==='fundEvent')",`      if(op.target==='GameSessions'){
        check(c.GameSessions&&state.gameSessionPolicy&&op.block===state.block,'请先刷新并核对会话规则')
        policyChange(state.gameSessionPolicy,op.args)
      }
      if(op.target==='VillageEconomy'||op.method==='fundEvent')`],
    ['        const context = async (at) => {',`        const context = async (at) => {
          if(op.target==='GameSessions')return c.GameSessions.policy(at)`],
    ['      await checkTargets(provider, targets, tx, op.target, related)',`      const pinned=op.target==='GameSessions'?{
        addresses:{GameSessions:getAddress(gateway)},codeHashes:{GameSessions:gatewayHash}
      }:targets
      await checkTargets(provider, pinned, tx, op.target, related)`]
  ],"import {bindGateway,policyChange} from './game-session-admin.mjs'\nimport {gateway,gatewayHash} from './game-session-config.mjs'\n")
}
