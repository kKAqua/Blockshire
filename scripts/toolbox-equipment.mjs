// RC7 is a preserved Pages publication with its own activation, wallet,
// clock and receipt checks. Bind only the shared, tested redraw behavior.
export function bindEquipment(read,write){
  function unique(source,re){
    const matches=source.match(re)
    if(matches?.length!==1)throw Error('Review RC7 equipment binding '+re)
    return matches[0]
  }
  function share(live,client,re){
    return live.replace(unique(live,re),()=>unique(client,re))
  }
  const kit=read('first-equip.mjs')
  const delivery=unique(read('rc7-first-equip.mjs'),/^\/\/ Check the delivered serials[\s\S]+$/gm)
  if(!delivery.includes('export function starterDelivered(')||kit.includes('function starterDelivered('))
    throw Error('Review RC7 first activation')
  write('rc7-first-equip.mjs',kit.trimEnd()+'\n\n'+delivery)

  const rules=read('actions.mjs')
  const actions=read('rc7-actions.mjs')
    .replace('import {isStarterBatch} from','import {isStarterBatch,isRedrawBatch} from')
    .replace('requestAdminDraw requestAdminBundle claim','requestAdminDraw claim')
    .replace(/^  if\(method==='requestAdminBundle'\).*\n/m,'')
  const single=/^  if\(method==='requestAdminDraw'\).*$/gm
  const group=/^  if\(steps.length>1&&steps.some\(.*requestAdminDraw.*$/gm
  write('rc7-actions.mjs',share(share(actions,rules,single),rules,group))

  const session=read('session.mjs')
  let live=share(read('rc7-session.mjs'),session,/^    const redraw=.*\n    if\(redraw\).*$/gm)
  live=share(live,session,/^      if\(starter(?:&&!redraw)?\)\{[\s\S]*?^      \}$/gm)
  write('rc7-session.mjs',live)
  const game=read('game.mjs')
  let wallet=share(read('chain-game.mjs'),game,/^function redrawChoice\([\s\S]*?^\}$/gm)
  wallet=share(wallet,game,/^function starterChoice\([\s\S]*?^\}$/gm)
  // The welcome lifecycle comes from bindWalletEntry. Forward only album
  // actions to that verified wallet, leaving RC7 travel and checkout intact.
  wallet=share(wallet,game,/^function farmActions\([^\n]+\n.*\n  const edit=.*$/gm)
  const hook=/^(?:  if\(section==='album'&&!session&&waitingWallet\?\.synced\)\n    Object.assign\(ctx,welcomeCollection\(waitingWallet,valid\)\)\n)?  if\(section==='release'\)page.onBack=.*$/gm
  wallet=share(wallet,game,hook)
  if(!wallet.includes('function welcomeCollection(ticket,visible)')||
     !wallet.includes('Object.assign(ctx,welcomeCollection(waitingWallet,valid))')||
     !wallet.includes('summary)=>valid()&&submit('))throw Error('Review title Collection before release')
  write('chain-game.mjs',wallet)
  write('rc7-panels.mjs',share(read('rc7-panels.mjs'),read('panels.mjs'),
    /^        const box=node\(panes\.draw,'article'\)[\s\S]*?(?=^    button\(wallet,'Refresh')/gm))
  write('rc7-checkout.mjs',read('rc7-checkout.mjs').replace(/^  if\(method==='requestAdminBundle'\).*\n/m,''))
  for(const path of ['rc7-first-equip.mjs','rc7-actions.mjs','rc7-session.mjs','rc7-checkout.mjs','chain-game.mjs']){
    if(read(path).includes('requestAdminBundle'))throw Error('Unexpected auto-equip in '+path)
  }
  if(!read('rc7-actions.mjs').includes('return isRedrawBatch(steps)')||
     !read('rc7-actions.mjs').includes('activateAndDraw')||
     !read('rc7-session.mjs').includes("starter==='redraw'&&mode==='supported'")||
     !read('rc7-session.mjs').includes('if(starter&&!redraw)')||
     !read('chain-game.mjs').includes("hasFunction('requestAdminDraw(uint8)')"))
    throw Error('Review wallet draw gates')
}
