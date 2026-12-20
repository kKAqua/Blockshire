// Only farm scenes use this extension. The editor and practice player
// share the same movement grid, camera and drawing hooks.
export function extendFarm(source){
  const patch=(find,value)=>{
    if(!source.includes(find))throw Error('Farm renderer has changed: '+find)
    source=source.replace(find,()=>value)
  }
  patch('rooms:null,sprite}', 'terrain,rooms:null,sprite}')
  patch('if(!contains(edge,x,y)', 'const lane=window.Crossing?.free(x,y,region);if(lane!=null)return lane\n    if(!contains(edge,x,y)')
  patch('state.indoor?836:768','state.indoor?836:state.ranch||!window.Crossing?768:1480')
  patch('const maxW=768,maxH=512','const maxW=window.Crossing?1480:768,maxH=512')
  patch('if(!s.customBG)flow(ctx,t,r)','if(!s.customBG)flow(ctx,t,r)\n  window.Crossing?.paint(ctx,s,v,t,false)')
  patch('  rail(ctx,s)\n','  rail(ctx,s)\n  window.Crossing?.paint(ctx,s,v,t,true)\n')
  patch("ctx.fillStyle='#0e164d8c';ctx.fillRect(0,0,768,512)","ctx.fillStyle='#0e164d8c';ctx.fillRect(0,0,1480,512)")
  patch('    if(canVisit()&&gateHit(s,p))','    const gate=window.Crossing?.pick(s,p);if(gate)return gate\n    if(canVisit()&&gateHit(s,p))')
  patch('if(s.ranch)return nearestPen(s)','if(s.ranch)return nearestPen(s)\n    const gate=window.Crossing?.near(s);if(gate)return gate')
  patch('  function execute(hit){',`  function execute(hit){
    if(hit?.kind==='crossing'){stop();window.Crossing.use(s,hit);return}`)
  patch("hit&&!['door','stairs','ranch'","hit&&!['crossing','door','stairs','ranch'")
  patch('  function rebuild(){\n    free=s.ranch',`  on(window,'crossing-change',()=>{
    if(s.art&&!s.indoor&&!s.ranch){
      stop()
      nav=null
      if(s.actor&&s.region!==1&&s.actor.x>659&&!window.Crossing?.fixed)
        Object.assign(s.actor,{x:640,y:317})
      hover(null)
    }
  })
  on(window,'crossing-walk',()=>{
    if(!editing()&&!blocked()&&s.actor&&!s.ranch&&!s.indoor)go(window.Crossing.guide(s))
  })
  function rebuild(){
    free=s.ranch`)
  // Keep horizontal keyboard/joystick movement on the winding footpath.
  patch('if(!manual||free(x,y)){a.x=x;a.y=y}',`if(manual&&!s.ranch&&!s.indoor&&s.region!==1&&window.Crossing?.fixed&&Math.min(x,a.x)>=798&&Math.abs(dx)>Math.abs(dy)*2&&free(x,window.Crossing.y(x))){
        const lane=window.Crossing.y(x)
        a.x=x;a.y=clamp(y+lane-window.Crossing.y(x-step*dx/d),lane-11,lane+11)
      }else if(!manual||free(x,y)){a.x=x;a.y=y}`)
  return source
}
