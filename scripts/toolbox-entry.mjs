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
  edit(`      notice(prior?.sync?'Confirmed. Retrying the affected game data…':
        prior?.id||prior?.hash?'Still confirming automatically. No need to sign again.':message(e))`,
    `      // Never repeat a pending notice on the timer. A terminal error
      // or a transition to confirmed-but-stale inventory still matters.
      if(!prior||prior.id===null)notice(message(e))
      else if(prior.sync){
        if(!automatic||!recovering?.sync)notice('Confirmed. Updating your game in the background.')
      }else if(!automatic)notice(e?.pending?
        'Still waiting. Check wallet activity. No need to sign again.':
        'Could not verify the last request. Check your wallet before trying again.')`)
  edit('      retryConfirmation(c)\n      if(!panel.open)world?.focus()',
    `      retryConfirmation(c)
      if(dialog?.section==='account')dialog.updateRequest?.()
      if(!automatic&&!panel.open)world?.focus()`)
  edit("  if(section==='account'&&current&&!practiceOnly)ctx.redraw=redrawChoice(current)",
    `  if(section==='account'&&current&&!practiceOnly){
    ctx.redraw=redrawChoice(current)
    ctx.onRequestChange=fn=>{page.updateRequest=fn}
  }`)
  return wallet
}

// Keep the release-specific wallet tabs. Only share the request details.
export function bindRequestDetails(wallet,client){
  const details=/^    const requestBox=node\(wallet,[\s\S]*?^    ctx\.onRequestChange\?\.\(updateRequest\)$/gm
  const original="    if(ctx.pending())button(wallet,'Check previous request',()=>ctx.send())"
  const block=client.match(details),before=wallet.match(details)??[original]
  if(block?.length!==1||before.length!==1||wallet.split(before[0]).length!==2)
    throw Error('Review RC7 wallet status before release')
  return wallet.replace(before[0],()=>block[0])
}
