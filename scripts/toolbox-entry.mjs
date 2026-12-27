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
  return wallet
}
