// The deployed RC7 wallet has its own account watcher, transaction recovery
// and clock. Share only the pack routing with the source client.
export function bindWalletEntry(wallet,client){
  function replace(before,after){
    if(wallet.includes(before)){
      if(wallet.split(before).length!==2)throw Error('Ambiguous RC7 entry')
      wallet=wallet.replace(before,()=>after)
    }
    if(wallet.split(after).length!==2)throw Error('Review RC7 pack routing before release')
  }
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
