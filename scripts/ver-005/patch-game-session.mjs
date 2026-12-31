// Only apply to the disposable, already renamed 005 tree. Fail on drift.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
export function patchGameSession(root){
  function edit(file,pairs){
    const path=join(root,'frontend/ver-005/game',file+'.mjs')
    let source=readFileSync(path,'utf8')
    for(const [before,after] of pairs){
      if(source.split(before).length!==2)throw Error('Review game session in '+file+' near '+before.slice(0,55))
      source=source.replace(before,()=>after)
    }
    writeFileSync(path,source)
  }
  edit('farm-wallet',[
    ['function checkFarmIntent(c,account,roster,steps,provider){','function checkFarmIntent(c,account,roster,steps,provider,bound=false){'],
    ['  if(!edit&&!pass&&!rest&&!steps.some','  if(!bound&&!edit&&!pass&&!rest&&!steps.some']
  ])
  edit('panels',[
    ["profile:'Your homestead'","profile:'Wallet',gameSession:'Game session'"],
    ["    if(ctx.pending())button(host,'Check previous request'",`    if(!ctx.practice&&ctx.gameSession){
      const live=ctx.gameSession.current()
      button(host,live?'Game session · Farm #'+live.farm:'Game session',()=>open('gameSession'),'secondary')
    }
    if(ctx.pending())button(host,'Check previous request'`],
    ["'Your wallet confirms each transaction separately.'","'Manual mode confirms each transaction separately.'"]
  ])
  edit('draw/index',[
    ["  function lobby(force=false){",`  const entryActions=()=>action('visit','Enter Game')+
    (opts.openSession?'<button data-op="session" class="go-back">Game session</button>':'')
  function lobby(force=false){`],
    ["if(ready&&!opts.starter)actions.innerHTML=action('visit','Enter Game')","if(ready&&!opts.starter)actions.innerHTML=entryActions()"],
    ["canVisit()&&!opts.starter?action('visit','Enter Game'):action('next',next)","canVisit()&&!opts.starter?entryActions():action('next',next)"],
    ["      case 'visit':if(canVisit())",`      case 'session':if(canVisit())opts.openSession?.();break
      case 'visit':if(canVisit())`]
  ])
  edit('game',[
    ['import {checkout,message,renderAdmission}',"import {renderGameSession} from './game-session-ui.mjs'\nimport {checkout,message,renderAdmission}"],
    ["  $('user').title='Account · '+account",`  $('user').title='Wallet · '+account
  $('user').setAttribute('aria-label','Wallet · '+$('user').textContent)`],
    ["  if(section==='journal'){",`  if(section==='gameSession'){
    if(!current||practiceOnly)return close()
    const page=dialog={section,detail,onBack:()=>open('profile')}
    const valid=()=>session===current&&dialog===page&&host.isConnected&&panel.open
    return renderGameSession({host,session:current,node,button,valid,open,message,
      notify:text=>{if(session===current)notice(text)}})
  }
  if(section==='journal'){`],
    ["    onEnter:async()=>{",`    openSession:current.gameSession?.relayURL?()=>current===session&&open('gameSession'):undefined,
    onEnter:async()=>{`],
    ["    session=connected",`    session=connected
    connected.openSession=()=>{if(session===connected)open('gameSession')}`],
    ["    if(!practiceOnly)setInterval(tick,2000)",`    if(!practiceOnly)window.addEventListener('pagehide',()=>session?.gameSession?.stop())
    if(!practiceOnly)setInterval(tick,2000)`],
    ["  if(submitting){notice('Checking your wallet",`  const service=session.gameSession
  if(plan&&service&&!plan.gameBatch){
    if(!review.open&&service.route(plan)==='queue'&&(service.queued()||!submitting&&!session.pending()&&!service.busy())){
      // Let the player move to the next plot while the writer is waiting.
      const owner=session
      if(['well','plot','fertilizer','pen'].includes(dialog?.section))close()
      return service.enqueue(plan,batch=>owner===session&&send(batch),text=>{if(owner===session)notice(text)})
    }
    if(service.busy()||service.queued()){notice('Wait for your game session actions to finish.');return false}
  }
  if(submitting){notice('Checking your wallet`],
    ["    if(ok)notice('Confirmed on Base Sepolia.')",`    if(ok)notice('Confirmed on Base Sepolia.')
    else if(recovering?.unverified&&!c.pending())notice('Session ended without a verified receipt. Check your refreshed farm before continuing.')
    else if(recovering?.session&&!c.pending())notice('Sponsored actions confirmed. Your farm is up to date.')`],
    ["      notice(prior?.sync?",`      notice(prior?.unverified?'Session ended without a verified receipt. Refreshing the entire farm…':prior?.sync?`],
    ["        prior?.id||prior?.hash?'Still confirming",`        prior?.session?prior.issue||'Checking sponsored actions. Do not submit again.':
        prior?.id||prior?.hash?'Still confirming`]
  ])
  edit('checkout',[
    ["    dialog.onclose=()=>finish(null)","    dialog.onclose=()=>{if(!dialog.open)finish(null)}"],
    ["  const reviewed=prior?null:structuredClone(plan.steps)",`  const reviewed=prior?null:structuredClone(plan.steps)
  const service=session.gameSession
  const selected=prior?null:{...plan,steps:reviewed}
  const candidate=selected&&service?.route(selected)
  if(plan?.gameBatch&&!candidate)throw Error('The game session changed. Queued actions cancelled.')
  const over=candidate&&await service.budget(selected)
  if(!valid())return false
  const route=over?null:candidate
  if(route==='queue'||route==='quick'){
    if(!valid())return false
    await service.execute(selected,false,notify)
    const change=valid()&&session.changes()
    if(change)await refresh(undefined,change)
    return true
  }`],
    ["    }else if(plan.starter&&mode==='supported'){",`    }else if(route==='review'){
      for(const step of reviewed)node(host,'p',describe(step,session.a),'muted')
      show('Game session · Sponsored gas · Confirm this use of your session limits.')
      mode=await choose([['Confirm in game','session'],['Use wallet','unsupported'],['Cancel',null]])
      if(!mode)return false
    }else if(plan.starter&&mode==='supported'){`],
    ["      mode=await choose([...(canGroup?",`      if(over)show(over+' Wallet gas applies.')
      const offer=session.openSession&&!session.offeredSession&&service?.offer(selected)
      if(offer)session.offeredSession=true
      mode=await choose([...(offer?[['Game session settings','configure']]:[]),...(canGroup?`],
    ["' confirmations':'Continue','unsupported'", "' confirmations':over?'Use wallet':'Continue','unsupported'"],
    ["await session.execute(reviewed,mode,show,plan.starter??false)","await session.execute(reviewed,mode,show,plan.starter??false,!!over)"],
    ["    if(!valid())return false\n    started=true",`    if(!valid())return false
    if(mode==='configure'){
      dialog.close()
      session.openSession()
      return false
    }
    started=true`],
    ["    if(prior)await session.resume(show)\n    else {",`    if(prior)await session.resume(show)
    else if(route==='review'&&mode==='session'){
      if(session.state?.farmRoster!==roster)throw Error('Farm selection changed. Review your action again.')
      dialog.close()
      await service.execute(selected,true,notify)
    }else {`]
  ])
}
