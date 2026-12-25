// The welcome layer borrows the original farm renderer. No inventory, clock,
// wallet session or multiplayer connection is created to populate the title.
import {mountWorld} from './world/index.mjs?v=365fa87df8d7a506'

export function createArrival(){
  const $=id=>document.getElementById(id)
  const body=document.body,game=$('game'),world=$('world'),splash=$('splash')
  const draw=$('draw'),offer=$('admission')
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
  let backdrop,epoch=0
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
  function paint(design){
    const {hero=0,house=0,region=0}=design.selection||{}
    const options={hero,house,region,project:design.project,art:design.art,cast:design.cast,
      plots:Array.from({length:9},(_,i)=>({locked:i!==0})),weather:'fair',dayBlock:0}
    if(backdrop)return backdrop.update(options)
    backdrop=mountWorld(world,options,(event,detail)=>{
      if(event!=='scene')return
      world.setAttribute('aria-label',detail.name)
      if(phase()==='loading')show('welcome')
    })
  }
  function home(design){
    epoch++
    offer.replaceChildren()
    draw.inert=false
    show(backdrop?'welcome':'loading')
    if(!backdrop)paint(design)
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
    backdrop?.destroy()
    backdrop=null
    show('playing')
  }
  return {home,show,paint,attach,enter,direct,fadePacks,phase}
}
