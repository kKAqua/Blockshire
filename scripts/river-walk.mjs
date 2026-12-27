// Two street units match a farm pixel. Keep the particle field centered
// on the viewport, including the zoomed-out arrival and widescreen views.
export function drawMarketWeather(ctx,view,t,weather,particles){
  if(weather==='thunder')weather='rain'
  if(weather!=='rain'&&weather!=='snow')return
  const pitch=Math.max(2,view.w/768,view.h/512)
  const w=view.w/pitch,h=view.h/pitch,x=(768-w)/2,y=(512-h)/2
  ctx.save()
  ctx.translate(view.x-x*pitch,view.y-y*pitch)
  ctx.scale(pitch,pitch)
  if(weather==='rain'){
    ctx.fillStyle='#608aba24'
    ctx.fillRect(x-1,y-1,w+2,h+2)
  }
  particles(ctx,{x,y,w,h,t,weather,region:0})
  ctx.restore()
}

// Extend the shared walk controller after the Editor and daylight passes.
// Keep its input, camera, multiplayer and game callbacks. If a previous
// release is opened without a packaged street, use its own atlas end to end.
export function withRiverWalk(source){
  const a=source.indexOf('async function createWalk('),b=source.indexOf('return {createWalk}',a)
  if(a<0||b<a)throw Error('Missing market controller')
  let body=source.slice(a,b)
  function edit(before,after){
    if(!body.includes(before))throw Error('Unexpected market source: '+before)
    body=body.replace(before,after)
  }
  body=body.replaceAll('streets.can','roads.can').replaceAll('streets.nearest','roads.nearest').replaceAll('streets.route','roads.route')
  edit('  const [board,people,woodland,smithy,merchants,quarter]=',`  const {particles}=use('estate/ambient.mjs')
  ${drawMarketWeather.toString()}
  const [board,people,woodland,smithy,merchants,quarter]=`)
  edit('    square.afterLight(c,view,t,sky.lamps)',`    square.afterLight(c,view,t,sky.lamps)
    drawMarketWeather(c,view,reduced?0:t,live.weather,particles)`)
  edit('const [board,people,woodland,smithy,merchants,quarter]=await Promise.all([',
    `const river=studio?.settings?.background?null:await globalThis.loadRiverMarket?.(BS.plazaDraft)
  const roads=river||streets
  const [board,people,woodland,smithy,merchants,quarter]=river?await Promise.all([
    null,loadCast(path=>load(path.slice(0,-4))),null,null,load(new URL('vendors.png',location.href).href,true),null
  ]):await Promise.all([`)
  edit('const original=plazaGround(', 'const original=river?.surface||plazaGround(')
  edit("  const square=createSquare({scene,BS,people,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})","")
  edit('const spots=Object.fromEntries(Object.entries(points)',`const square=createSquare({scene,BS,people,river,locals,merchants,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})
  if(river){
    river.setHosts(locals,id=>residentVisible(id,studio))
    for(const p of props){
      const host=local[p.key.slice(4)]
      p.x=host.x;p.y=host.y
    }
  }
  const spots=river?.spots||Object.fromEntries(Object.entries(points)`)
  edit("  open=id=>id==='tailor'||id==='furnisher'?square.inspect(id):openMerchant(id)",'')
  edit('  const caption=id=>',`  // A building door changes the local scene only. The shop is dispatched
  // separately, after walking up to its ground-floor attendant.
  const rooms=river?.createInterior({scene,c,cast,hero:()=>state.hero,scale:()=>heroScale,
    heroAt:BS.heroAt,inspectSelf:BS.inspectSelf,
    serve(id){
      if(!rooms.active||rooms.upper||rooms.id!==id)return
      if(id==='tailor'||id==='furnisher')return square.inspect(id)
      if(id==='tavern')return openMerchant('maid')
      if(id==='forge')return openMerchant('smith')
      if(id==='fishery')return openMerchant('trade')
    },
    leave(id){
      const [x,y]=spots[id==='tavern'?'inn':id]
      stop();unhover();near=''
      Object.assign(player,{x,y,face:'front',stride:0})
      Object.assign(pet,{x:x-59,y:y+21,steps:0})
      square.venue('')
      resize()
    }})
  function enterRoom(id,upper=false){
    stop();unhover();near='';prompt.hidden=true
    if(rooms.enter(id,upper)){
      square.venue(id)
      return true
    }
    return false
  }
  open=id=>{
    const site=river?.objects[id]
    if(rooms&&site?.id&&!site.small&&enterRoom(site.id))return
    if(id==='tailor'||id==='furnisher')return square.inspect(id)
    return openMerchant(id)
  }
  // Keep following the current door, stairs or counter until its native
  // arrival callback fires. A route that ends short must never open a shop.
  let guide=null
  function stopGuide(){
    guide=null
    stop()
    rooms?.stop()
  }
  function guideStep(){
    if(!guide||pending||path.length||rooms?.busy)return
    const {id,blocked}=guide
    if(rooms?.active){
      const here=id===1&&rooms.id==='tavern'||id===2&&rooms.id==='forge'
      if(!rooms.approach(rooms.upper?'stair':here?'merchant':'exit'))blocked()
      return
    }
    const key=id===1?'inn':id===2?'smith':'seeds'
    if(!spots[key]||locals.some(([name,p])=>name===key&&p.hidden))return blocked()
    go(key)
    if(guide&&!pending&&!rooms?.active)blocked()
  }
  function walkToNpc(id,blocked){
    if(panel.open||editing()||![1,2,3].includes(id))return false
    stopGuide()
    guide={id,blocked}
    guideStep()
    return true
  }
  const directRoom=/^(inside|upper)-(tavern|forge|tailor|furnisher|fishery)$/.exec(new URLSearchParams(BS.query).get('arrival'))
  const caption=id=>`)
  edit('  if(studio)await update()\n  else resize()',`  if(studio)await update()
  else resize()
  if(rooms&&directRoom)enterRoom(directRoom[2],directRoom[1]==='upper')
  if(BS.plazaDraft&&river&&!river.preview)notice('Draft unavailable. Showing the published plaza.')`)
  edit('    const footY=', '    if(rooms?.active)return rooms.draw(t)\n    const footY=')
  edit('    if(editing()){\n      Object.assign(view,', '    if(rooms?.active)return rooms.resize()\n    if(editing()){\n      Object.assign(view,')
  edit('const base=max(w/1672,min(h/941,max(w/564,h/1190)))',`// Use the farm's live viewport, including its portrait and ultrawide limits.
    // A sprite pixel spans two street units and one farm unit, for every rig.
    const farm=use('estate/geometry.mjs').frameFor(player,clamp(w/h,.3,4.5),false,0,1,null,0)
    const base=h/(2*farm.h)`)
  edit('    if(!panel.open&&dt>(path.length', '    if(!panel.open&&dt>(rooms?.active||path.length')
  edit('      if(!editing()){\n        for(let remaining=dt;remaining>0&&!panel.open;',`      if(rooms?.active)rooms.update(dt)
      else if(!editing()){
        for(let remaining=dt;remaining>0&&!panel.open&&!rooms?.active;`)
  edit('    const n=nearest()','    if(rooms?.active)return\n    const n=nearest()')
  edit('square.pick(x,y,player,heroScale)||hit(x,y,hosts)','square.pick(x,y,player,heroScale)||(river?undefined:hit(x,y,hosts))')
  // The solver can return a partial route if a draft obstructs the exit.
  // Never activate Farm at an arbitrary nearby point or through the gate leaf.
  edit('    path=roads.route(player.x,player.y,x,y)',`    path=roads.route(player.x,player.y,x,y)
    if(['inn','forge','smith','seeds'].includes(id)){
      const [u,v]=path.at(-1)||[player.x,player.y]
      if(hypot(u-x,v-y)>1.2||river&&!river.clear(u,v,x,y)){path=[];return}
      if(!path.length)player.face=spots[id][2]
    }
    if(river&&id==='home'){
      const [u,v]=path.at(-1)||[player.x,player.y]
      if(hypot(u-x,v-y)>1){path=[];return}
      if(!path.length)player.face=river.farmFacing(player)
    }`)
  edit('    if(id)return go(id)',`    if(river&&id==='home'&&river.gate(x,y))return start(...river.gate(x,y),id)
    if(id)return go(id)`)
  edit('    let d=108,id=', '    if(square.closest)return square.closest(player)\n    let d=108,id=')
  edit('const bridgeHeight=function deckY', 'const bridgeHeight=river?.deck||function deckY')
  edit('const rise=dx&&player.y>=640&&(x>=2050||player.x>=2050)&&(x<=2470||player.x<=2470)',
    'const rise=dx&&player.y>=640&&(x>=2010||player.x>=2010)&&(x<=2495||player.x<=2495)')
  edit('if(roads.can(x,y)){player.x=x;player.y=y}',`if(river?river.clear(player.x,player.y,x,y):roads.can(x,y)){player.x=x;player.y=y}
      else if(river&&dx&&river.clear(player.x,player.y,x,player.y+rise)){player.x=x;player.y+=rise}
      else if(river&&dy&&river.clear(player.x,player.y,player.x,y))player.y=y`)
  edit('if(hypot(a-player.x,b-player.y)<speed*dt+1)', 'if(hypot(a-player.x,b-player.y)<speed*dt+1&&(!river||river.clear(player.x,player.y,a,b)))')
  edit('  function interact(){',`  const facingAt=id=>river&&id==='home'?river.farmFacing(player):spots[id][2]
  function interact(){`)
  edit('player.face=spots[id][2];open(id)', 'player.face=facingAt(id);open(id)')
  edit('timer+=dt;player.face=spots[pending][2]', 'timer+=dt;player.face=facingAt(pending)')
  edit('if(timer>.13){const n=pending;', "if(timer>.13||(pending==='home'&&river?.northLane(player))){const n=pending;")
  edit("if(player.walk&&!pending&&player.y<293&&player.x>=1339&&player.x<=1529){stop();open('home')",
    "if(player.walk&&!pending&&(river?river.crossedNorth(player):player.y<293&&player.x>=1339&&player.x<=1529)){stop();if(river)player.face='back';open('home')")
  edit('stride=0,shadow=true,dressed){\n    drawGenesis(c,','stride=0,shadow=true,dressed,ctx=c){\n    drawGenesis(ctx,')
  edit('const footY=(player.y-view.y)', 'river?.constrain(view)\n    const footY=(player.y-view.y)')
  edit(`    c.drawImage(bg,west,north);c.imageSmoothingEnabled=false
    if(studio)applyHosts()
    forgeEmbers(c,t,reduced,quarter)
    drawMerchants(c,t,reduced,local,merchants,restore)`,`    if(river){
      c.imageSmoothingEnabled=false
      c.drawImage(bg===original?river.seasonalSurface():bg,...river.bounds)
    }else{
      c.drawImage(bg,west,north);c.imageSmoothingEnabled=false
      if(studio)applyHosts()
      forgeEmbers(c,t,reduced,quarter)
      drawMerchants(c,t,reduced,local,merchants,restore)
    }`)
  edit('    square.draw(c,t,player,heroScale,view,cast,showHero,hover,state.night,',
    '    const sky=sunlight()\n    square.draw(c,t,player,heroScale,view,cast,showHero,hover,sky.lamps,')
  edit('if(player.y<345||(state.pet>=0&&pet.y<345))','if(!river&&(player.y<345||(state.pet>=0&&pet.y<345)))')
  edit('    const sky=sunlight()\n    if(bg===original)drawPlazaAir','    if(!river&&bg===original)drawPlazaAir')
  edit('    else paintSky(c,sky,-864', "    else if(river)paintSky(c,sky,...river.bounds,'#10194d85')\n    else paintSky(c,sky,-864")
  edit("speech({x:1770,y:540,size:55},active==='smith')",`if(river){
        const smith=locals.find(([id])=>id==='smith')?.[1]
        if(smith&&!smith.hidden)speech(smith,active==='smith')
      }else speech({x:1770,y:540,size:55},active==='smith')`)
  edit('pin(points.river[0],points.river[1]-26','pin(spots.river[0],spots.river[1]-26')
  edit('      if(rooms?.active)rooms.update(dt)', '      if(guide)guideStep()\n      if(rooms?.active)rooms.update(dt)')
  edit('return {player,stop,go,swap,update,draw,valid:roads.can}', 'return {player,stop,go,swap,update,draw,walkToNpc,stopGuide,valid:roads.can}')
  return source.slice(0,a)+body+source.slice(b)
}
