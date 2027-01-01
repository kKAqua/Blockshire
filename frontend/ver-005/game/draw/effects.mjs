// Short synthesized UI sounds. A muted tab or unavailable Web Audio never blocks opening.
export function soundBank(enabled) {
  let ctx
  function ready(){
    if (!enabled || !window.AudioContext) return
    try {
      ctx ??= new AudioContext()
      if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    } catch { /* optional */ }
  }
  function tone(frequency, duration, volume, offset=0, end=frequency, wave='sine'){
    if (!enabled || !ctx || document.hidden) return
    const osc=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime+offset
    osc.type=wave
    osc.frequency.setValueAtTime(frequency,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+duration)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+.008)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t+duration+.01)
  }
  return {
    ready,
    toggle(){
      enabled=!enabled
      if(!enabled)ctx?.suspend().catch(()=>{})
      else {ready();tone(740,.18,.07)}
      return enabled
    },
    tick(n){tone(410+n*42,.055,.035,0,190,'triangle')},
    pick(){tone(270,.16,.04,0,760);tone(660,.32,.049,.06);tone(990,.53,.03,.15)},
    tear(){
      for(let n=0;n<15;n++)tone(750+Math.random()*520,.055,.035,n*.013,160,'triangle')
      tone(440,.32,.055,.13,880);tone(1320,.6,.04,.23)
    },
    flip(i){
      const hz=[659,784,988][i]
      tone(180,.14,.055,0,480,'triangle')
      tone(hz,.48,.075,.15);tone(hz*1.5,.65,.03,.22)
    },
    close(){ctx?.close().catch(()=>{})}
  }
}

export function tilt(node,event,scale=12) {
  const r=node.getBoundingClientRect()
  const x=Math.min(1,Math.max(0,(event.clientX-r.left)/r.width))
  const y=Math.min(1,Math.max(0,(event.clientY-r.top)/r.height))
  node.style.setProperty('--tilt-y', (x-.5)*scale*2+'deg')
  node.style.setProperty('--tilt-x', (.5-y)*scale*2+'deg')
  node.style.setProperty('--glint-x',x*100+'%')
  node.style.setProperty('--glint-y',y*100+'%')
}
export function flatten(node){
  for(const p of ['--tilt-y','--tilt-x','--glint-x','--glint-y'])node.style.removeProperty(p)
}

// A single short-lived frame loop serves the tear trail, release burst and card sparkles.
export function sparkles(canvas,reduced){
  const ctx=canvas.getContext('2d')
  const colors=['#fffccc','#ffd665','#ff9c4a','#92ffe9','#d49aff','#f7fff6']
  let particles=[],frame,prev=0
  function draw(now) {
    const dt=Math.min(.04,(now-prev)/1000)
    prev=now
    ctx.clearRect(0,0,canvas.width,canvas.height)
    particles=particles.filter(p=>p.life>0)
    for(const p of particles){
      p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=p.gravity*dt
      p.dx*=Math.pow(.36,dt)
      p.life-=dt
      ctx.fillStyle=p.color
      ctx.globalAlpha=Math.min(1,Math.max(0,p.life*2.5))
      ctx.save()
      ctx.translate(p.x,p.y)
      ctx.rotate(p.spin*p.life)
      const s=p.size
      if(p.star){
        ctx.fillRect(-s*1.5,-s*.35,s*3,s*.7)
        ctx.fillRect(-s*.35,-s*1.5,s*.7,s*3)
      }else ctx.fillRect(-s/2,-s,s*Math.cos(p.life*8),s*1.8)
      ctx.restore()
    }
    frame=particles.length?requestAnimationFrame(draw):0
  }
  const burst=(x,y,count,scale=1)=>{
    if(reduced || !ctx)return
    const {left,top}=canvas.getBoundingClientRect()
    x-=left;y-=top
    if(canvas.width!==canvas.clientWidth||canvas.height!==canvas.clientHeight){
      canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight
    }
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2,v=(100+Math.random()*410)*scale
      particles.push({x,y,dx:Math.cos(a)*v,dy:Math.sin(a)*v-130*scale,gravity:450*scale,
        size:1.5+Math.random()*4,star:i%3===0,spin:(Math.random()-.5)*12,
        color:colors[i%colors.length],life:Math.min(1.65,.35+Math.random()*scale)})
    }
    if(particles.length>240)particles=particles.slice(-240)
    if(!frame){prev=performance.now();frame=requestAnimationFrame(draw)}
  }
  return {burst,stop:()=>{cancelAnimationFrame(frame);particles=[]}}
}
