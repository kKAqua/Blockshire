// Ver. 005 only. Drift in a staged source must fail before deployment.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
export function patchMail(root){
  const game='frontend/ver-004/game/'
  function edit(file,changes){
    const path=join(root,file.includes('/')?file:game+file)
    let code=readFileSync(path,'utf8')
    for(const [before,after] of changes){
      if(code.split(before).length!==2)throw Error('Recheck '+file+' near '+before.slice(0,50))
      code=code.replace(before,()=>after)
    }
    writeFileSync(path,code)
  }
  edit('session.mjs',[
    ['import {verifyMinedCall}',"import {createSocial} from './social.mjs'\nimport {verifyMinedCall}"],
    ['import {BrowserProvider, Contract, getAddress,','import {BrowserProvider, Contract, hexlify, toUtf8Bytes, getAddress,'],
    ['    closed=true\n    for(const e of events)', '    closed=true\n    session?.social?.disconnect().catch(()=>{})\n    for(const e of events)'],
    ['    session={get c()',`    const social=createSocial({account,genesis:a.Genesis,chainId:m.chainId,signMessage:async text=>{
      await identity()
      const signature=await req('personal_sign',[hexlify(toUtf8Bytes(text)),account])
      await identity()
      return signature
    }})
    session={social,getAddress,get c()`],
    ['    return session\n  }catch(e){close();throw e}',`    if(social.connected)social.refresh().then(()=>{
      if(!closed&&social.unread)session.state.mail=true
    }).catch(()=>{})
    return session
  }catch(e){close();throw e}`],
    ['  return next\n  }\n  try {\n    await identity()\n    report(\'Checking game contracts…\')',
     '  if(session?.social?.unread)next.mail=true\n    return next\n  }\n  try {\n    await identity()\n    report(\'Checking game contracts…\')']
  ])
  edit('game.mjs',[
    ['    readMail:()=>{if(valid()){current.state.mail=false;world?.update({mail:false})}},',
     '    readMail:mail=>{if(valid()){current.state.mail=mail;world?.update({mail})}},'],
    ["      if(now-lastMail>=10000&&c.c.PaidDraw&&dialog?.section!=='mailbox'){",
     `      if(now-lastMail>=10000&&(c.c.PaidDraw||c.social?.connected)){
        lastMail=now
        // Poll cloud sync independently. Never hold up the live world clock.
        const checkBadge=async()=>{
          if(c.social?.connected)await c.social.refresh().catch(()=>{})
          if(c!==session||s!==c.state||dialog?.section==='mailbox')return
          const mail=await hasMail(c,s.journey.draws[1].equippedToken,{blockTag:frame.blockTag})
          if(c!==session||s!==c.state||submitting||refreshing||dialog?.section==='mailbox')return
          if(mail!==s.mail){s.mail=mail;world?.update({mail})}
        }
        checkBadge().catch(()=>{})`],
    [`        lastMail=now
        const mail=await hasMail(c,s.journey.draws[1].equippedToken,{blockTag:frame.blockTag})
        if(c!==session||s!==c.state||submitting||refreshing)return
        if(mail!==s.mail&&dialog?.section!=='mailbox'){s.mail=mail;world?.update({mail})}`,'']
  ])
  edit('index.html',[
    ['<link rel="stylesheet" href="./plaza-wish.css?v=multifarm1">',
     '<link rel="stylesheet" href="./plaza-wish.css?v=multifarm1">\n<link rel="stylesheet" href="./mailbox.css?v=1">']
  ])
  edit('training.mjs',[
    ['import {practiceRelease}',"import {practicePost} from './mail-practice.mjs'\nimport {receipts} from './mail-core.mjs'\nimport {practiceRelease}"],
    ['  const releases=practiceRelease(s,farms,{bridge,query})',`  const releases=practiceRelease(s,farms,{bridge,query})
  const post=practicePost().context()
  const newLetters=()=>receipts(post).unread(Number(post.demoMail.inboxCount()))>0`],
    ['mail:releases.unread()', 'mail:releases.unread()||newLetters()'],
    ["    if(section==='release'&&farms.playable&&site!=='market')return", "    if(section==='mailbox'&&site!=='farm')return\n    if(section==='release'&&farms.playable&&site!=='market')return"],
    ['          previewMail:()=>{const list=releases.previewMail();repaint();return list},',
     '          ...post,noticeFeed:releases.noticeFeed,readMail:()=>repaint(),onBack:back,']
  ])
  edit('practice-release.mjs',[
    ['import {receipt,seedWei}',"import {receipts} from './mail-core.mjs'\nimport {receipt,seedWei}"],
    [`  function previewMail(){
    const token=house(),ids=inboxes.get(token)??[]
    read.set(token,ids.length)
    return ids.map(id=>history.get(id))
  }
  const unread=()=>{const token=house();return (inboxes.get(token)?.length??0)>(read.get(token)??0)}
  return {sync,previewRelease,buyPreview,previewMail,unread}`,`  function noticeFeed(){
    const token=house(),ids=inboxes.get(token)??[]
    const markers=receipts({practice:true,account:'local',a:{PaidDraw:'practice'},mailMemory:read},token)
    return {house:token,markers,letters:ids.map(id=>history.get(id))}
  }
  function previewMail(){
    const {markers,letters}=noticeFeed()
    markers.all(letters.length)
    return letters
  }
  const unread=()=>{const {markers,letters}=noticeFeed();return markers.unread(letters.length)>0}
  return {sync,previewRelease,buyPreview,noticeFeed,previewMail,unread}`]
  ])
  const src=readFileSync(join(root,game+'release.mjs'),'utf8')
  const start=src.indexOf('function mailKey('),end=src.indexOf('// The noticeboard can open')
  if(start===-1||end<=start)throw Error('Check release boundaries.')
  edit('release.mjs',[
    [src.slice(start,end),`import {asCount} from './mail-core.mjs'
import {renderMailbox} from './mailbox.mjs'
export {hasMail} from './mail-core.mjs'
export function renderMail(host,ctx){
  const describe=b=>({
    sender:'Genesis '+names[b.category]+' · Release #'+b.id,
    subject:b.weights.map((w,i)=>w>0?title(ctx.rows,b.category,i):null).filter(Boolean).join(' · '),
    body:price(b)+' per draw · '+b.supply+' offered · '+stock(b)
  })
  return renderMailbox(host,ctx,async at=>{
    if(ctx.practice){
      const {house,markers,letters}=ctx.noticeFeed()
      return {house,markers,count:letters.length,fetchAt:i=>describe(letters[letters.length-1-i])}
    }
    const {account,c,state}=ctx
    const house=state.journey.draws[1].equippedToken
    ensure(house!=null&&await c.FarmRoster.houseOf(account,BigInt(state.farmRoster.active),at)===house)
    const count=asCount(await c.FarmRoster.mailCount(account,house,at))
    return {house,count,fetchAt:async i=>{
      const id=await c.FarmRoster.mailAt(account,house,i,at)
      return describe(await readBatch(ctx,id,at))
    }}
  })
}

`]
  ])
  edit('frontend/ver-004/tests/release.test.mjs',[
    ['  assert.equal(await hasMail(ctx,house,at),false)',`  assert.equal(await hasMail(ctx,house,at),true)
  await host.click(/Mark all read/)
  assert.equal(await hasMail(ctx,house,at),false)`],
    ['  await assert.rejects(renderMail(host,ctx))',`  host.replaceChildren()
  await renderMail(host,ctx)
  assert.match(host.text(),/Could not load mail/)
  assert.doesNotMatch(host.text(),/Cottage/)`]
  ])
}
