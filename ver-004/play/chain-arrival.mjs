// The welcome layer borrows the original farm renderer. No inventory, clock,
// wallet session or multiplayer connection is created to populate the title.
import {mountWorld} from './world/chain-index.mjs?v=slots-13d5d2e5f298'

export function createArrival(){
  const $=id=>document.getElementById(id)
  const body=document.body,game=$('game'),world=$('world'),splash=$('splash')
  const draw=$('draw'),offer=$('admission')
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
  let backdrop,epoch=0,cancelStage
  const phase=()=>body.dataset.arrival
  function show(next){
    body.dataset.arrival=next
    splash.hidden=next==='playing'
    splash.inert=!['welcome','loading'].includes(next)
    game.inert=next!=='playing'
    draw.hidden=next!=='draw'
    offer.hidden=next!=='activation'
    game.hidden=world.hidden=false
  }
  function defaults(design){
    const {hero=0,house=0,region=0}=design.selection||{}
    return {hero,house,region,project:design.project,art:design.art,cast:design.cast,
      plots:Array.from({length:9},(_,i)=>({locked:i!==0})),weather:'fair',dayBlock:0}
  }
  function paint(design,options=defaults(design)){
    if(backdrop)return backdrop.update(options)
    backdrop=mountWorld(world,options,(event,detail)=>{
      if(event!=='scene')return
      world.setAttribute('aria-label',detail.name)
      if(phase()==='loading')show('welcome')
    })
  }
  // A verified wallet always gets a fresh boot, even when the only change
  // is a new sprite. 'scene' acknowledges the new frame, not the old one.
  function stage(options){
    cancelStage?.()
    return new Promise((resolve,reject)=>{
      let next,fade,done=false
      function cancel(error){
        if(done)return
        done=true
        cancelStage=null
        fade?.cancel()
        next?.destroy(true)
        if(error)reject(error)
        else resolve(false)
      }
      cancelStage=cancel
      next=mountWorld(world,options,async(event,detail)=>{
        if(done||event!=='scene')return
        const frame=world.lastElementChild
        if(!reduced()&&frame?.animate){
          fade=frame.animate([{opacity:0},{opacity:1}],{duration:320,easing:'ease-out'})
          await fade.finished.catch(()=>{})
        }
        if(done)return
        done=true
        cancelStage=null
        backdrop?.destroy(true)
        backdrop=next
        world.setAttribute('aria-label',detail.name)
        show('welcome')
        resolve(true)
      },()=>cancel(Error('Your farm could not be displayed. Reconnect to retry.')))
    })
  }
  function home(design,options,reset=false){
    epoch++
    cancelStage?.()
    if(reset){backdrop?.destroy();backdrop=null}
    offer.replaceChildren()
    draw.inert=false
    show(backdrop?'welcome':'loading')
    if(!backdrop)paint(design,options)
  }
  // The same iframe stays mounted when the equipped trio matches. Real
  // wallet equipment or an edited design always takes priority over the title.
  function attach(container,options,handle){
    if(!backdrop)return mountWorld(container,options,handle)
    const active=backdrop
    backdrop=null
    active.adopt(options,handle)
    return active
  }
  async function fadePacks(){
    if(draw.hidden||reduced()||!draw.animate)return
    draw.inert=true
    const fade=draw.animate([{opacity:1},{opacity:0}],{duration:340,easing:'ease',fill:'forwards'})
    await fade.finished.catch(()=>{})
    draw.hidden=true
    fade.cancel()
    draw.inert=false
  }
  function enter(focus){
    if(phase()==='playing'||phase()==='leaving')return
    const ticket=++epoch
    show('leaving')
    function finish(){
      if(ticket!==epoch)return
      show('playing')
      focus()
    }
    if(reduced())return finish()
    Promise.all(splash.getAnimations().map(a=>a.finished.catch(()=>{}))).then(finish)
  }
  function direct(){
    epoch++
    cancelStage?.()
    backdrop?.destroy()
    backdrop=null
    show('playing')
  }
  return {home,show,paint,attach,enter,direct,fadePacks,phase,stage,defaults}
}
