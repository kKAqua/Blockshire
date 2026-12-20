// WorldClock starts at 06:00. Only the renderer uses fractional ticks.
// Let the current sample settle when practice is paused or a block is late.
export function createSunClock(){
  let from=0,to,start=0,span=1
  function at(now){
    const p=Math.max(0,Math.min(1,(now-start)/span))
    return (from+(to-from)*p+900)%900
  }
  function set(tick,now,ms=2000){
    if(!Number.isInteger(tick)||tick<0||tick>=900||tick===to)return
    const current=to===undefined?tick:at(now)
    // The last and first ticks are neighbours, even halfway through a blend.
    const distance=(tick-current+1350)%900-450
    from=tick-distance
    to=tick
    start=now
    span=Math.abs(distance)>100?1800:ms===400?400:2000
  }
  return {at,set}
}

function smooth(lo,hi,value){
  const x=Math.max(0,Math.min(1,(value-lo)/(hi-lo)))
  return x*x*(3-2*x)
}

// Each twilight spans two game hours either side of sunrise or sunset.
// Use separate curves for the sky, lamps and insects so they never switch as a group.
export function sunAt(tick,weather){
  const dawn=tick<225||tick>=675
  const altitude=dawn?(tick>=675?tick-900:tick):450-tick
  const dark=1-smooth(-75,75,altitude)
  const clear=weather==='thunder'?.18:weather==='rain'?.32:weather==='snow'?.55:1
  const sun=smooth(-52,12,altitude)*(1-smooth(12,75,altitude))*clear
  const violet=smooth(-75,-31,altitude)*(1-smooth(-31,18,altitude))
  return {dawn,dark,sun,violet,lamps:smooth(.08,.88,dark),
    fireflies:smooth(.45,.96,dark),butterflies:1-smooth(.05,.54,dark)}
}

// Paint in world coordinates. A moving camera or a clipped foreground redraw
// must see the same light falling on the same stones, even inside a building.
export function paintSky(ctx,sky,x,y,w,h,shade,indoors=false){
  const {dawn,dark,sun,violet}=sky
  if(!dark&&!sun&&!violet)return
  ctx.save()
  function coat(mode,ink,amount){
    ctx.globalCompositeOperation=mode
    ctx.globalAlpha=amount
    ctx.fillStyle=ink
    ctx.fillRect(x,y,w,h)
  }
  if(shade&&dark)coat('source-over',shade,dark)
  const strength=indoors ? .42 : 1
  if(violet)coat('screen',dawn?'#495692':'#943e83',violet*strength*.23)
  if(sun){
    // Cool shadows opposite the low sun. East is on the right of the map.
    const beam=ctx.createLinearGradient(dawn?x+w:x,y,dawn?x:x+w,y+h)
    beam.addColorStop(0,dawn?'#ffe1a1':'#ffab4b')
    beam.addColorStop(.5,dawn?'#f99365':'#fa6036')
    beam.addColorStop(1,dawn?'#503f75':'#612654')
    coat('multiply',dawn?'#ffe1c2':'#ffb182',sun*strength*.85)
    coat('screen',beam,sun*strength*(dawn ? .24 : .38))
  }
  ctx.restore()
}
