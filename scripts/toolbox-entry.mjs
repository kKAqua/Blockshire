// The deployed RC7 wallet has its own account watcher, transaction recovery
// and clock. Share the title lifecycle and pack routing with the source client.
export function bindWalletEntry(wallet,client){
  function replace(before,after){
    if(wallet.includes(before)){
      if(wallet.split(before).length!==2)throw Error('Ambiguous RC7 entry')
      wallet=wallet.replace(before,()=>after)
    }
    if(wallet.split(after).length!==2)throw Error('Review RC7 pack routing before release')
  }
  // The release owns everything after the wallet is promoted to a session.
  // Bind the source preparation code on each build, including repeat builds.
  const title=/^async function syncWelcome\([\s\S]*?^    selectedWallet=entry\.provider$/gm
  const from=wallet.match(title),to=client.match(title)
  if(from?.length!==1||to?.length!==1||!to[0].includes('watchWelcome(ticket)')||
     !from[0].includes('void hudClock.prime(wallet)'))throw Error('Review RC7 title before release')
  const stage='  wallet.state=s\n'
  if(to[0].split(stage).length!==2)throw Error('Review RC7 clock priming')
  replace(from[0],to[0].replace(stage,stage+'  if(ready)void hudClock.prime(wallet)\n'))
  const reset='  waitingWallet=paintedState=cardBook=null'
  const stop='  waitingWallet?.stop?.()\n'+reset
  if(!wallet.includes(stop))replace(reset,stop)
  const login=client.match(/^    selectedWallet=entry\.provider\n((?:    \/\/.*\n)*    packs=false)$/m)?.[1]
  const refresh=client.match(/^      const entering=next\.playing&&!c\.state\.playing\n      if\(entering\)\{[^{}]*\}\n      c\.state=next$/m)?.[0]
  if(!login||!refresh)throw Error('Review the source wallet entry before release')
  const applied='    accountWatch.applied(session,session.state)\n'
  replace(applied+`    const j=wallet.state.journey
    const ownerPacks=j.adminSupply&&(repeatTrio(j.draws)||j.draws.every(e=>e.bundled))
    packs=wallet.state.playing&&(unopenedBundle(wallet.account,j.draws,ownerPacks)||
      !!ownerPacks&&j.draws.some(e=>e.state===2||e.state===3))`,applied+login)
  const watch='      accountWatch.applied(c,next,change)'
  replace(`      const entering=next.playing&&!c.state.playing
      c.state=next
${watch}
      if(entering&&unopenedBundle(c.account,next.journey.draws))packs=true`,refresh+'\n'+watch)
  const starter=/^function showStarter\([\s\S]*?^\}/gm
  const prior=wallet.match(starter),next=client.match(starter)
  const show=client.match(/^  showStarter\(inGame.*$/gm)
  if(prior?.length!==1||next?.length!==1||show?.length!==1||!next[0].includes('setPacks(true)'))
    throw Error('Review the Genesis draw link before release')
  replace(prior[0],next[0])
  replace('  showStarter(inGame?starter:null)',show[0])
  return bindConfirmation(wallet,client)
}

// The deployed checkout has a read-only resume path. Keep automatic checks
// separate from player requests and leave receipt verification in RC7.
export function bindConfirmation(wallet,client){
  function edit(before,after){
    if(wallet.includes(after)){
      if(wallet.split(after).length!==2)throw Error('Ambiguous RC7 confirmation binding')
      return
    }
    if(wallet.split(before).length!==2)throw Error('Review RC7 confirmation before release: '+before)
    wallet=wallet.replace(before,()=>after)
  }
  const slots=/^    hotbar\?\?=mountHotbar\([\s\S]*?^    \}\)$/gm
  const local=client.match(slots),live=wallet.match(slots)
  if(local?.length!==1||live?.length!==1||/pending|submitting/.test(local[0])||
     !local[0].includes('!panel.open&&!review.open'))throw Error('Review hotbar before release')
  edit(live[0],local[0])
  const counter=client.match(/^    checkCounter:\(\)=>\{[\s\S]*?^    \},\n    send:plan=>valid\(\)&&send\(plan\),perform,performMany\}/gm)
  if(counter?.length!==1)throw Error('Review the merchant checkout guard before release')
  edit('    send:plan=>valid()&&send(plan),perform,performMany}',counter[0])
  edit('    if(submitting||refreshing)retryConfirmation(c)\n    else void send()\n  },Math.min(12000,1200*2**Math.min(4,retryCount++)))',
    `    if(document.hidden)return
    if(submitting||refreshing)retryConfirmation(c)
    else void send(undefined,true)
  },Math.min(60000,1200*2**Math.min(6,retryCount++)))`)
  edit('      const resume=()=>pulse(true)',`      const resume=event=>{
        pulse(true)
        // Focusing a hotbar button from the farm iframe also fires focus.
        if(event.type==='focus'||document.hidden||!session||submitting)return
        const p=session.pending()
        if(!p||p.id===null)return
        if(refreshing)return retryConfirmation(session)
        clearTimeout(retryTimer)
        void send(undefined,true)
      }`)
  edit('async function send(plan){','async function send(plan,automatic=false){')
  edit('  submitting=true\n  const recovering=c.pending(),source=dialog',
    `  const recovering=c.pending(),source=dialog
  if(automatic&&(!recovering||recovering.id===null||plan))return false
  submitting=true`)
  edit('refresh(true,key,change,source),()=>session===c,notice)',
    'refresh(true,key,change,source),()=>session===c,automatic?()=>{}:notice)')
  const hasReview=wallet.includes('async function reviewRequest(')
  if(!hasReview)edit(`      notice(prior?.sync?'Confirmed. Retrying the affected game data…':
        prior?.id||prior?.hash?'Still confirming automatically. No need to sign again.':message(e))`,
    `      // Never repeat a pending notice on the timer. A terminal error
      // or a transition to confirmed-but-stale inventory still matters.
      if(!prior||prior.id===null)notice(message(e))
      else if(prior.sync){
        if(!automatic||!recovering?.sync)notice('Confirmed. Updating your game in the background.')
      }else if(!automatic)notice(e?.pending?
        'Still waiting. Check wallet activity. No need to sign again.':
        'Could not verify the last request. Check your wallet before trying again.')`)
  if(!hasReview)edit('      retryConfirmation(c)\n      if(!panel.open)world?.focus()',
    `      retryConfirmation(c)
      if(dialog?.section==='account')dialog.updateRequest?.()
      if(!automatic&&!panel.open)world?.focus()`)
  if(!hasReview)edit("  if(section==='account'&&current&&!practiceOnly)ctx.redraw=redrawChoice(current)",
    `  if(section==='account'&&current&&!practiceOnly){
    ctx.redraw=redrawChoice(current)
    ctx.onRequestChange=fn=>{page.updateRequest=fn}
  }`)
  edit('    ctx.onRequestChange=fn=>{page.updateRequest=fn}',`    ctx.onRequestChange=fn=>{page.updateRequest=fn}
    ctx.reviewRequest=prior=>valid()&&reviewRequest(current,prior)`)
  edit('      if(change&&c.changes()===change)throw e','      if(change?.reviewed||change&&c.changes()===change)throw e')
  edit('      if(notice)toast(notice)\n      waiting=Date.now()',`      if(notice)toast(notice)
      waiting=Date.now()
      if(change?.reviewed)return true`)
  edit('let retryTimer,retryCount=0',`let retryTimer,retryCount=0,reviewQueued
// Submit no game action here. If a receipt read is already running, finish it
// first. The session checks the exact ID again before and after the snapshot.
async function reviewRequest(c,prior){
  if(c!==session||!prior||review.open||reviewQueued||c.reviewing)return
  if(submitting){
    notice('Finishing the current wallet check…')
    await new Promise(resolve=>{reviewQueued={c,resolve}})
  }
  if(refreshing)await refreshing
  if(c!==session||!c.pending()||submitting||review.open)return
  clearTimeout(retryTimer)
  c.reviewing=submitting=true
  try{
    await c.recoverRequest(prior,change=>refresh(true,undefined,change,null))
    if(c!==session)return
    if(prior.id)c.mode='unsupported'
    if(dialog?.section==='account'&&panel.open)open('account')
    showTrail()
    notice(c.pending()?'Farm synced. Check the next request.':'Farm synced. Nothing resent. Check your inventory.')
  }catch(e){
    if(c===session)notice(e.review?e.message:'Could not complete the check. Review Wallet and try again.')
  }finally{
    c.reviewing=false
    if(c===session){
      submitting=false
      retryConfirmation(c)
      if(dialog?.section==='account')dialog.updateRequest?.()
    }
  }
}`)
  edit('  retryCount=0\n  showStarter(null)',`  retryCount=0
  reviewQueued?.resolve()
  reviewQueued=undefined
  showStarter(null)`)
  edit('      if(!automatic&&!panel.open)world?.focus()',`      if(reviewQueued?.c===c){
        const queued=reviewQueued
        reviewQueued=undefined
        queued.resolve()
      }
      if(!automatic&&!panel.open)world?.focus()`)
  edit("        'Still waiting. Check wallet activity. No need to sign again.':",`        'Check wallet activity. If finished, tap SEED → Recover game.':`)
  edit("  if(submitting){notice('Checking your wallet and Base Sepolia. No need to sign again.');return false}",`  if(plan&&!automatic&&!review.open&&session.recoverRequest){
    const previous=session.pending()
    if(previous?.id||previous?.hash){
      open('account')
      notice('Check your wallet before continuing. Nothing sent.')
      return false
    }
  }
  if(submitting){notice('Checking your wallet and Base Sepolia. No need to sign again.');return false}`)
  return wallet
}

// Share account navigation and wallet recovery. Keep the RC7-specific
// redraw controls and equipment notice below the shared part of the panel.
export function bindRequestDetails(wallet,client){
  const details=/^  if\(section==='account'\)\{[\s\S]*?(?=^        const box=node\(panes\.draw,'article'\))/gm
  const source=client.match(details),before=wallet.match(details)
  if(source?.length!==1||before?.length!==1||!source[0].includes('ctx.onRequestChange?.(updateRequest)')||
     !source[0].includes("button(panes.draw,'Open Genesis packs'")||
     !before[0].includes("const routes=[['wallet','Wallet']]"))
    throw Error('Review RC7 account tabs before release')
  return wallet.replace(before[0],()=>source[0])
}
