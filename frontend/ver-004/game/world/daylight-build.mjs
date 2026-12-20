// Adapt the shared scene engines after Ver. 004 expands the farm and plaza.
// Older releases keep their own binary night renderer. Fail on source drift.
export function withDaylight(source,sunlight){
  function edit(needle,value,count=1){
    if(source.split(needle).length!==count+1)throw Error('Lighting anchor changed: '+needle)
    source=source.replaceAll(needle,()=>value)
  }
  edit("(()=>{'use strict'\n","(()=>{'use strict'\n"+sunlight.replace(/^export /gm,'')+'\n')

  // Plaza: fade the two original baked maps in place, then light local sources.
  edit('function drawPlazaAir(ctx,t,night,reduced) {',`function drawPlazaAir(ctx,t,sky,reduced) {
    const {dark:night,lamps,fireflies}=sky;`)
  edit("      ctx.globalCompositeOperation='multiply';","      ctx.globalAlpha=night;\n      ctx.globalCompositeOperation='multiply';")
  edit('ctx.globalAlpha=.48;','ctx.globalAlpha=.48*night;')
  edit('ctx.save();ctx.translate(640,0);water(ctx,t,night);',`ctx.globalAlpha=1;
    paintSky(ctx,sky,-864,-640,4040,2720);
    ctx.save();ctx.translate(640,0);water(ctx,t,night);`)
  edit('(night ? .58:.78)','(.78-.20*night)')
  edit("night?'#9a9db8':'#fceada'","'rgb('+round(252-98*night)+','+round(234-77*night)+','+round(218-34*night)+')'")
  edit('fires(ctx,t,night);','fires(ctx,t,lamps);')
  edit('(night ? .83:.41)','(.41+.42*night)')
  edit('(night ? .76:.31)','(.31+.45*night)')
  edit('(night ? .83:.32)','(.32+.51*night)')
  edit('r,.36+.035*sin(t*3.7+i)','r,night*(.36+.035*sin(t*3.7+i))')
  edit('breeze(ctx,t,night);','breeze(ctx,t,night,fireflies);')
  edit('function breeze(c,t,night) {','function breeze(c,t,night,fireflies) {')
  edit('(night ? .31:.78)','(.78-.47*night)')
  edit('if(!night)return;\n    insects','if(!fireflies)return;\n    insects')
  edit('const pulse=Math.pow(Math.max(0,sin(t*','const pulse=fireflies*Math.pow(Math.max(0,sin(t*')
  edit(`    if(bg===original)drawPlazaAir(c,t,state.night,reduced)
    else if(state.night){c.fillStyle='#11184880';c.fillRect(0,0,W,H)}
    square.afterLight(c,view,t,state.night)`,`    const sky=sunlight()
    if(bg===original)drawPlazaAir(c,t,sky,reduced)
    else paintSky(c,sky,-864,-640,4040,2720,'#11184880')
    square.afterLight(c,view,t,sky.lamps)`)

  // Farms, including the expanded bridge and pier, and ranches.
  edit(`  if(night){
    ctx.fillStyle='#0e164d8c';ctx.fillRect(0,0,1480,512)
    if(a&&!s.heroHidden)glow(ctx,a.x,a.y-12,46,'#ffce694d')
  }`,`  const sky=sunlight(),lit=sky.lamps
  paintSky(ctx,sky,0,0,1480,512,'#0e164d8c')
  if(sky.dark&&a&&!s.heroHidden)glow(ctx,a.x,a.y-12,46,'#ffce694d',sky.dark)`)
  edit(`      glow(ctx,x,y,night?26:13,tint+(night?'90':'47'),.89+.11*Math.sin(4*t+x))
      if(night)glow(ctx,x,y,7,crystal?'#c5fbffc9':'#ffe896cb')`,`      glow(ctx,x,y,13+13*lit,tint,(71+73*lit)/255*(.89+.11*Math.sin(4*t+x)))
      if(lit)glow(ctx,x,y,7,crystal?'#c5fbffc9':'#ffe896cb',lit)`)
  edit('if(night)for(const [kind,x,y,,,scale=1]','if(lit)for(const [kind,x,y,,,scale=1]')
  edit("45*scale,'#ffbc5aaf')","45*scale,'#ffbc5aaf',lit)")
  edit(`  if(night){
    c.fillStyle='#0e164d8c';c.fillRect(0,0,768,512)
    if(!s.heroHidden)glow(c,actor.x,actor.y-12,52,'#ffce694d')
  }`,`  const sky=sunlight(),lit=sky.lamps
  paintSky(c,sky,0,0,768,512,'#0e164d8c')
  if(sky.dark&&!s.heroHidden)glow(c,actor.x,actor.y-12,52,'#ffce694d',sky.dark)`)
  edit(`    glow(c,x,y,night?40:15,night?'#ffb13bb2':'#ffb84253',.91+.08*sin(t*4+x))
    if(night)glow(c,x,y,10,'#ffe893b0')`,`    const pulse=.91+.08*sin(t*4+x)
    if(lit<1)glow(c,x,y,15+25*lit,'#ffb84253',pulse*(1-lit))
    if(lit){
      glow(c,x,y,15+25*lit,'#ffb13bb2',pulse*lit)
      glow(c,x,y,10,'#ffe893b0',lit)
    }`)
  edit('art,night,weather','art,weather',2)
  edit('t,weather,region:r,night}', 't,weather,region:r,sky}',2)
  edit('t,region,night,weather}=view','t,region,sky,weather}=view')
  edit("}else if(!night&&region!==2&&weather!=='snow')butterflies(ctx,t,region)",` }else if(sky.butterflies&&region!==2&&weather!=='snow')butterflies(ctx,t,region,sky.butterflies)`.trim())
  edit('if(night)fireflies(ctx,t,region)','if(sky.fireflies)fireflies(ctx,t,region,sky.fireflies)')
  edit('function butterflies(ctx,t,region)','function butterflies(ctx,t,region,opacity)')
  edit('light(ctx,x,y,6,color,.35)\n    ctx.globalAlpha=.98','light(ctx,x,y,6,color,.35*opacity)\n    ctx.globalAlpha=.98*opacity')
  edit('function fireflies(ctx,t,region)','function fireflies(ctx,t,region,opacity)')
  edit('light(ctx,x,y,5+5*f,color,f*.43)','light(ctx,x,y,5+5*f,color,f*.43*opacity)')
  edit('ctx.globalAlpha=f\n    ctx.fillRect(x,y,1+(f>.93)','ctx.globalAlpha=f*opacity\n    ctx.fillRect(x,y,1+(f>.93)')

  // Use one sample per frame for the room and any clipped foreground redraws.
  edit('function roomLights(c,s,room,t){','function roomLights(c,s,room,t,sky){')
  edit(`  if(s.night){
    c.fillStyle='#160f3563'
    c.fillRect(roomLeft,0,768*roomUnit,470)
  }`,"  paintSky(c,sky,roomLeft,0,768*roomUnit,470,'#160f3563',true)")
  edit("glow(c,x,y,r,outer,(s.night ? .28 : kind==='fire' ? .17 : .11)+flicker)",`const base=kind==='fire'?.17:.11
    glow(c,x,y,r,outer,base+(.28-base)*sky.lamps+flicker)`)
  edit('const room=roomFor(s),a=s.actor\n  c.fillStyle','const room=roomFor(s),a=s.actor,sky=sunlight()\n  c.fillStyle')
  edit('roomLights(c,s,room,t)','roomLights(c,s,room,t,sky)')
  edit('function lightRoom(c,floor,time,dusk,reduced)','function lightRoom(c,floor,time,sky,reduced)')
  edit(`  if(dusk){
    c.fillStyle='#160f3563';c.fillRect(0,0,768,512)
    if(floor){
      c.save();c.beginPath();c.arc(330,141,63,0,Math.PI*2);c.clip()
      c.fillStyle='#18205987';c.fillRect(260,72,140,135);c.restore()
    }
  }`,`  paintSky(c,sky,0,0,768,512,'#160f3563',true)
  if(floor){
    c.save();c.beginPath();c.arc(330,141,63,0,Math.PI*2);c.clip()
    paintSky(c,sky,260,72,140,135,'#18205987')
    c.restore()
  }`)
  edit('(dusk ? .3 : .11)','(.11+.19*sky.lamps)')
  edit('    scenery()\n    if(!bg)lightRoom',`    const sky=sunlight()
    scenery()
    if(bg)paintSky(c,sky,0,0,W,H,'#160f3563',true)
    else lightRoom`)
  edit('lightRoom(c,floor,clock,studio?.settings?.night||(!studio&&night),reduced)','lightRoom(c,floor,clock,sky,reduced)',2)
  edit("if(BS.settings.night){ctx.fillStyle='#18145177';ctx.fillRect(0,0,w,h)}","paintSky(ctx,sunlight(),0,0,w,h,'#18145177')")
  return source
}
