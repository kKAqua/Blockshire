// Integrate the off-chain inbox only in the staged Dashboard. Mail never
// enters the transaction review, contract allow-list or activity ledger.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchMailAdmin(root){
  function edit(name,pairs,prefix=''){
    const path=join(root,'contracts/ver-004/admin',name+'.mjs')
    let src=readFileSync(path,'utf8')
    for(const [find,replacement] of pairs){
      if(src.split(find).length!==2)throw Error('Check mail integration in '+name+' near '+find)
      src=src.replace(find,()=>replacement)
    }
    writeFileSync(path,prefix+src)
  }
  edit('build',[
    ["  'farm-roster.mjs',","  'mail.mjs',\n  'social.mjs',\n  'social-config.mjs',\n  'farm-roster.mjs',"]
  ])
  edit('chain',[
    ['    return {\n      state,\n      contracts: c,',`    const mail=adminSession(createSocial,{account,genesis:a.Genesis,chainId:m.chainId,contracts:c,provider,assertSession})
    return {
      ...mail,
      state,
      contracts: c,`],
    ['close: () => { closed = true; provider.destroy() }',
     'close: () => { closed = true; provider.destroy(); mail.social?.disconnect()?.catch?.(()=>{}) }']
  ],"import {adminSession} from './mail.mjs'\nimport {createSocial} from './social.mjs'\n")
  edit('directory',[
    ["  add(6,'NPC 与任务'",`  add(6,'玩家信箱','链下同步与玩家发信间隔',[
    route('管理','npcs','定向邮件 通知 冷却 官方 玩家 Mailbox Friends')])
  add(6,'NPC 与任务'`]
  ])
  edit('app',[
    ["    (s.paused[5] ? notice('本轮已暂停新任务。', true) : '') +",
      "    mailPanel(worldScope()) +\n    (s.paused[5] ? notice('本轮已暂停新任务。', true) : '') +"],
    ["function openBoutique(collection,id){",`function adminMail(action,v){
  const session=live,ticket=nonce
  const current=()=>!!session&&live===session&&ticket===nonce
  const execute=async fn=>{
    if(pending||!current())return
    pending=true
    try{await fn()}
    catch(e){if(current())error(mailError(e))}
    finally{
      pending=false
      if(current())render()
    }
  }
  return execute(()=>mailAction({...worldScope(),F,notify,current,execute},action,v))
}
function openBoutique(collection,id){`],
    ["      case 'checkWallet':",`      case 'mailConnect':
      case 'mailDisconnect':
      case 'mailRefresh':
      case 'mailInbox':
      case 'mailSent':
      case 'mailReadAll':
      case 'mailReply':
      case 'mailCompose':
      case 'mailInterval':
        return adminMail(el.dataset.act,v)
      case 'checkWallet':`]
  ],"import {mailPanel,mailAction,mailError} from './mail.mjs'\n")
}
