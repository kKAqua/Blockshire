// Anchors use the original plaza painting's 1672 × 941 pixel grid. Matching
// the background's cover fit keeps the art and lights aligned at any aspect.
const lights=[
  [59,235,11],[222,223,12],[377,357,11],[168,422,21],[278,448,19],
  [424,448,20],[912,449,24],[1033,488,22],[197,712,19],[579,778,22],
  [1078,696,21],[1015,745,12],[1338,632,12]
]
const fires=[[1068,848,31,42],[1125,316,21,28]]
// Keep each run inside the channel. The bridge, rocks and reeds remain dry.
const ripples=[
  [1650,92,1627,116],[1665,120,1610,151],[1622,150,1586,192],
  [1588,201,1603,236],[1611,232,1626,277],[1634,270,1617,302],
  [1605,305,1551,336],[1555,317,1520,346],[1543,337,1555,387],
  [1576,372,1586,410],[1558,387,1547,430],[1616,423,1601,442],
  [1554,544,1524,578],[1496,539,1513,577],[1522,576,1579,616],
  [1550,597,1572,631],[1615,668,1652,682]
]
const {sin,round,PI}=Math
const unit=x=>x-Math.floor(x)

function illuminate(ctx,x,y,r,brightness){
  const glow=ctx.createRadialGradient(x,y,0,x,y,r)
  glow.addColorStop(0,'#fff496')
  glow.addColorStop(.44,'#ff9b3370')
  glow.addColorStop(1,'#ff791000')
  ctx.globalAlpha=brightness
  ctx.fillStyle=glow
  ctx.fillRect(x-r,y-r,2*r,2*r)
}

function render(ctx,t){
  ctx.clearRect(0,0,1672,941)
  for(const [x,y,r] of lights){
    const flicker=.63+.16*sin(t*3.1+x)+.09*sin(t*7.2+y)
    illuminate(ctx,x,y,r,flicker*.32)
    ctx.fillStyle='#fff7b8'
    ctx.globalAlpha=flicker*.55
    ctx.fillRect(x-1,y-2,2,3)
  }
  for(const [x,y,h,r] of fires){
    const pulse=.72+.14*sin(t*6.3+x)+.07*sin(t*11.3+y)
    illuminate(ctx,x,y-7,r,pulse*.39)
    for(let i=0;i<6;i++){
      const p=unit(t*(.86+.17*sin(i*7))+i/6)
      const u=x+round((i%3-1)*7+sin(t*3+i+p*5)*2)
      const v=y-round(p*h)
      ctx.globalAlpha=(1-p*p)*.76
      ctx.fillStyle=p<.3?'#fff6a1':p<.63?'#ffb630':'#ff7019'
      ctx.fillRect(u-2,v,4,4)
      ctx.fillRect(u,v-2,2,2)
    }
    for(let i=0;i<4;i++){
      const p=unit(t*(.55+.07*i)+i*.621+x)
      const u=x+round(6*sin(i*3+t*2)+p*(i-1)*4)
      ctx.fillStyle='#ffe091'
      ctx.globalAlpha=.68*sin(PI*p)
      ctx.fillRect(u,y-round(h*(.37+p*1.08)),2,2)
    }
  }
  for(let i=0;i<ripples.length;i++){
    const [x,y,u,v]=ripples[i],p=unit(t*(.34+.07*(i%4))+i*.617)
    const a=sin(PI*p)**2
    const left=round(x+(u-x)*p+sin(t*1.7+i)*2),top=round(y+(v-y)*p)
    ctx.fillStyle=i%3?'#adfff3':'#edfff9'
    ctx.globalAlpha=a*.58
    ctx.fillRect(left,top,2+round(6*a),2)
    if(a>.62)ctx.fillRect(left+(u>x?3:-2),top+2,3,1)
    if(i%4===0&&a>.89)ctx.fillRect(left+3,top-2,2,6)
  }
  ctx.globalAlpha=1
}

export function marketAir(host){
  const splash=document.getElementById('splash')
  if(!host||!splash)return ()=>{}
  const canvas=document.createElement('canvas')
  canvas.width=1672;canvas.height=941
  canvas.setAttribute('aria-hidden','true')
  Object.assign(canvas.style,{position:'absolute',inset:'0',display:'block',width:'100%',height:'100%',
    objectFit:'cover',objectPosition:'center center',imageRendering:'pixelated',pointerEvents:'none'})
  const ctx=canvas.getContext('2d')
  if(!ctx)return ()=>{}
  host.append(canvas)
  const preference=matchMedia('(prefers-reduced-motion: reduce)')
  let timer=0
  function stop(){
    clearTimeout(timer);timer=0
    canvas.hidden=true
    canvas.style.display='none'
  }
  function draw(){
    if(document.hidden||splash.hidden||preference.matches||!host.isConnected)return stop()
    canvas.hidden=false
    canvas.style.display='block'
    render(ctx,performance.now()/1000)
    timer=setTimeout(draw,1000/18)
  }
  function sync(){clearTimeout(timer);draw()}
  const observer=new MutationObserver(sync)
  observer.observe(splash,{attributes:true,attributeFilter:['hidden']})
  document.addEventListener('visibilitychange',sync)
  preference.addEventListener('change',sync)
  sync()
  return ()=>{
    observer.disconnect()
    document.removeEventListener('visibilitychange',sync)
    preference.removeEventListener('change',sync)
    stop()
    canvas.remove()
  }
}
