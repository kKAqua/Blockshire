// The editor preview owns no inventory. Its toolbar can only ask the
// already-running practice farm to show one of these readouts.
const panels=new Set(['profile','bag','album','tasks','forecast','vitals','journal'])

export function previewRequested(editorMode,practiceOnly,query){
  return editorMode===true&&practiceOnly===true&&query.get('world')==='1'
}

export function mountPracticeScene({game,panel,review,active,open,onExit}){
  const doc=game.ownerDocument,win=doc.defaultView
  const origin=win.location.origin
  const layer=doc.createElement('section'),frame=doc.createElement('iframe'),back=doc.createElement('button')
  layer.id='practice-scene'
  layer.setAttribute('aria-label','场景试玩')
  layer.style.cssText='position:fixed;inset:0;z-index:10000;background:#191924;isolation:isolate'
  frame.title='BlockShire · 场景试玩'
  frame.style.cssText='display:block;width:100%;height:100%;border:0'
  frame.src='../scenes/?practice=1'
  back.type='button'
  back.className='wood'
  back.textContent='‹ 返回农场'
  back.style.cssText='position:absolute;bottom:max(12px,env(safe-area-inset-bottom));left:max(12px,env(safe-area-inset-left));min-height:40px;padding:8px 14px;font-size:15px'
  const inert=game.inert
  let closed=false
  const ready=()=>!closed&&layer.isConnected&&active()&&!panel.open&&!review.open
  function receive(event){
    if(origin==='null'||event.origin!==origin||!event.source||event.source!==frame.contentWindow||!ready())return
    const message=event.data
    if(message?.type!=='blockshire:005:inspect'||!panels.has(message.action))return
    // Do not forward parameters, callbacks or transaction requests.
    open(message.action)
  }
  function focus(){
    if(ready())frame.contentWindow?.focus()
  }
  function close(){
    if(closed)return
    closed=true
    win.removeEventListener('message',receive)
    frame.onload=back.onclick=null
    layer.remove()
    game.inert=inert
    onExit()
  }
  frame.onload=focus
  back.onclick=()=>{if(ready())close()}
  layer.append(frame,back)
  game.inert=true
  win.addEventListener('message',receive)
  doc.body.append(layer)
  return {focus,close}
}
