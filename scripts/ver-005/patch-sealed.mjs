// Ver. 005 has optional sealed mail, independently deployed per Genesis.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
export function patchSealed(root){
  const game='frontend/ver-004/game/',admin='contracts/ver-004/admin/'
  function edit(file,pairs){
    const path=join(root,file)
    let source=readFileSync(path,'utf8')
    for(const [before,after] of pairs){
      if(source.split(before).length!==2)throw Error('Recheck sealed mail in '+file+' near '+before.slice(0,45))
      source=source.replace(before,()=>after)
    }
    writeFileSync(path,source)
  }
  const address=process.env.BLOCKSHIRE_SEALED_ADDRESS?.toLowerCase()
  const codeHash=process.env.BLOCKSHIRE_SEALED_CODE_HASH?.toLowerCase()
  if((address||codeHash)&&(!/^0x[0-9a-f]{40}$/.test(address)||!/^0x[0-9a-f]{64}$/.test(codeHash)||
     /^0x0+$/.test(address)||/^0x0+$/.test(codeHash)))throw Error('Missing or invalid sealed post binding')
  const config=address?{address,codeHash}:null
  writeFileSync(join(root,game+'sealed-config.mjs'),'export const sealedDeployment='+JSON.stringify(config)+'\n')
  edit(game+'session.mjs',[
    ["import {createSocial}", "import {createWalletSealed} from './sealed-wallet.mjs'\nimport {createSocial}"],
    ['    session={social,getAddress,get c()',`    const sealedFor=valid=>createWalletSealed({wallet,account,genesis:a.Genesis,provider,identity,chainId:m.chainId,
      allowed:()=>!closed&&valid()&&!pending()})
    session={sealedFor,social,getAddress,get c()`]
  ])
  edit(game+'game.mjs',[
    ['    readMail:mail=>{if(valid())',`    sealed:section==='mailbox'?current?.sealedFor?.(()=>valid()&&panel.open&&!submitting):undefined,
    readMail:mail=>{if(valid())`]
  ])
  edit(game+'index.html',[
    ['<link rel="stylesheet" href="./mailbox.css?v=1">','<link rel="stylesheet" href="./mailbox.css?v=1">\n<link rel="stylesheet" href="./sealed.css?v=1">']
  ])
  edit(admin+'chain.mjs',[
    ['      ...mail,\n      state,',`      ...mail,
      sealedFor:(create,valid)=>create({wallet,account,genesis:a.Genesis,provider,chainId:m.chainId,
        identity:async()=>{await mail.mailAt()},allowed:()=>!closed&&valid()}),
      state,`]
  ])
  edit(admin+'mail.mjs',[
    ["  return '<section class=\"panel\">'+head('玩家信箱',",`  if(admin(scope))tools+=btn('mailSealed','加密信','mini')+btn('mailFeedback','玩家反馈','mini primary')
  return '<section class="panel">'+head('玩家信箱',`]
  ])
  edit(admin+'index.html',[
    ['</head>','  <link rel="stylesheet" href="./play/sealed.css?v=1" />\n  </head>']
  ])
  edit(admin+'app.mjs',[
    ['function adminMail(action,v){',`async function sealedMailbox(feedbackInbox=false){
  const session=live,ticket=nonce
  if(!session||pending||s.owners?.Genesis!==session.account)throw Error('请先连接本轮管理员钱包')
  const [{renderSealed},{createWalletSealed},{getAddress}]=await Promise.all([
    import('./play/sealed-ui.mjs'),import('./play/sealed-wallet.mjs'),import('./ethers.min.js')])
  if(session!==live||ticket!==nonce||pending)return
  show(feedbackInbox?'玩家反馈 · 加密收件箱':'加密信','<div id="sealed-admin"></div>')
  const host=document.getElementById('sealed-admin')
  const valid=()=>session===live&&ticket===nonce&&host.isConnected&&dialog.open
  return renderSealed(host,{feedbackInbox,account:session.account,getAddress,social:session.social,
    sealed:session.sealedFor(createWalletSealed,valid)})
}
function adminMail(action,v){`],
    ["      case 'mailConnect':","      case 'mailFeedback':return sealedMailbox(true)\n      case 'mailSealed':return sealedMailbox()\n      case 'mailConnect':"]
  ])
}
