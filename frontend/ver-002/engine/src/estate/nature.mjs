// These anchors all live in map space. A crown has a fixed branch pivot and
// individually articulated tips, sampled at half-world-pixel increments.
const {sin,cos,round,abs,min,max}=Math
const snap=a=>round(a*2)/2
const tau=Math.PI*2
const bounds={x:0,y:0,w:768,h:512}
const visible=(v,x,y,w,h)=>x+w>v.x&&y+h>v.y&&x<v.x+v.w&&y<v.y+v.h
// Each pin identifies a distinct tuft or a bush laden with berries/flowers.
// x,y,half width,half height,horizontal offset from the supporting branch.
const evergreens=[
  [18,12,24,15,-8],[65,28,33,19,-9],[113,24,23,14,5],[117,58,24,16,22],
  [41,79,24,13,-14],[21,122,30,21,-7],[48,137,16,13,13],[15,182,32,17,-10],[46,196,18,12,12],
  [194,7,27,14,7],[236,9,25,19,24],[350,9,22,15,-8],[372,14,18,13,10],
  [493,10,20,12,-8],[539,5,26,15,16],[660,13,28,18,-10],[703,10,28,16,13],[665,41,25,13,-13],[729,41,22,14,17],
  [25,283,24,17,-10],[63,299,30,16,15],[44,327,24,15,-4],[11,334,17,10,-14],[82,325,20,14,15],
  [11,416,22,16,-10],[52,423,15,12,13],[82,445,25,15,12],[27,489,24,15,-10],[132,491,29,15,5],
  [179,461,18,14,-12],[215,447,26,17,5],[237,458,24,14,17],[499,441,20,14,-8],
  [531,418,28,16,-16],[566,420,20,14,11],[588,446,24,14,23],[532,460,23,13,-9],
  [627,491,28,17,-12],[654,477,24,13,14],[713,455,22,16,-15],[748,441,28,15,11]
]
const berries=[[121,128,23,15,-5],[377,57,25,15,5],[119,365,26,16,-8],[598,391,25,16,8]]
const wild=[[275,77,16,10,4],[130,447,16,10,8],[654,84,15,8,5],[279,501,12,10,3]]
const hibiscus=[
  [18,99,30,17,7],[36,126,20,13,12],[97,154,18,13,-8],[180,70,20,14,9],
  [275,39,20,12,-13],[314,12,22,16,8],[348,23,17,13,12],[375,57,24,15,-6],
  [548,60,23,15,7],[634,54,13,17,-9],[715,80,11,9,5],[29,265,22,13,8],
  [122,365,19,14,7],[44,443,28,17,-8],[89,471,20,11,10],[245,492,24,12,-7],
  [505,489,24,15,16],[591,392,22,14,-6],[603,503,22,12,9]
]
const palms=[
  [81,45,1.04],[25,194,.94],[49,342,1],[162,457,1],[558,443,.96],
  [427,0,.92],[693,26,.95]
]
const wind=(t,x,y)=>.66*sin(1.86*t-.021*x+.009*y)+.29*sin(3.48*t-.036*x+.026*y)+.16*sin(5.04*t-.01*x-.032*y)
const masks=new WeakMap()
function surface(w,h){
  if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h)
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c
  }
}
// Coarse, scalloped cutouts avoid moving the tree trunks, fences and rocks.
// Each limb is a rigid sprite with its own hinge, unlike the stationary trunk.
function tuft(bg,x,y,w,h){
  const tile=surface(w*4,h*4)
  if(!tile)return null
  const c=tile.getContext('2d')
  c.imageSmoothingEnabled=false
  // Snap the mask horizontal steps to the background texels.
  const sx=(bg.naturalWidth||bg.width)/768,sy=(bg.naturalHeight||bg.height)/512
  for(let v=-h;v<h;v++){
    const r=Math.sqrt(1-((v+.5)/h)**2)*w
    const l=round(r*(.90+.085*cos(v*.78)+.028*sin(v*2.4)))
    const k=round(r*(.91+.076*sin(v*.86)+.032*cos(v*2.3)))
    c.drawImage(bg,(x-l)*sx,(y+v)*sy,(l+k)*sx,sy,(w-l)*2,(v+h)*2,(l+k)*2,2)
  }
  return tile
}
export function foliage(ctx,bg,region,t,v,power,garden){
  let sprites=masks.get(bg)
  if(!sprites)masks.set(bg,sprites=new Map())
  // Replace the old forest pins with leaves surveyed on this exact board.
  // Never displace a roof, lantern, or railing with the surrounding foliage.
  if(garden)for(const tuft of garden)swing(tuft,.86,0,true)
  function swing([x,y,w,h,arm],spring,seed=0,local=false){
    if(garden&&!local&&x-w<416&&y-h<265)return
    if(!visible(v,x-w-4,y-h-4,w*2+8,h*2+8))return
    const wave=wind(t+seed,x,y)*power*spring
    // Translation of the center of the branch around the joint, in pixels.
    const a=wave*.076,dx=snap(h*sin(a)+arm*(cos(a)-1)),dy=snap(arm*sin(a)+h*(1-cos(a)))
    if(!(dx||dy))return
    const id=x+y*768
    if(!sprites.has(id))sprites.set(id,tuft(bg,x,y,w,h))
    const pic=sprites.get(id)
    if(pic)ctx.drawImage(pic,x-w+dx,y-h+dy,w*2,h*2)
    else{
      // Context-only hosts without canvas factories can use a clipped sprite.
      const sx=bg.width/768,sy=bg.height/512
      ctx.save();ctx.beginPath()
      ctx.ellipse(x+dx,y+dy,w,h,0,0,tau);ctx.clip()
      ctx.drawImage(bg,(x-w)*sx,(y-h)*sy,2*w*sx,2*h*sy,x-w+dx,y-h+dy,w*2,h*2)
      ctx.restore()
    }
  }
  // A different board may provide all its own pins.
  if(region==null)return
  if(region===1){
    for(const tuft of hibiscus)swing(tuft,.83)
    for(const [x,y,z] of palms){
      if(!visible(v,x-80,y-60,160,130))continue
      // Each splayed frond has a separate wind delay, and its end droops.
      for(const side of [-1,1]){
        swing([round(x+side*45*z),round(y-19*z),round(16*z),round(9*z),side*24],.76,.19*side)
        swing([round(x+side*42*z),round(y-2*z),round(23*z),round(10*z),side*22],.7,.3+.12*side)
        swing([round(x+side*30*z),round(y+18*z),round(10*z),round(14*z),side*17],.68,.44+.1*side)
      }
    }
  }else{
    for(const tuft of evergreens)swing(tuft,region===2 ? .76 : 1.16)
    for(const tuft of berries)swing(tuft,region===2 ? .74 : 1.1)
    if(region===0)for(const tuft of wild)swing(tuft,1.08)
  }
}
// Shoreline reeds are independent blades. Their roots stay anchored and their
// flexible tips lag the stem. Berries and flower stems share the passing gust.
const reeds=[[693,139,24],[753,209,23],[677,267,24],[753,323,22],[652,457,24]]
const ferns=[[275,87,15],[694,129,18],[623,303,16],[630,382,14],[257,475,16],[655,509,18],[54,291,12]]
// A bounded set of poses keeps the head of each reed on the pixel grid.
// Only cache a pose after a gust actually uses it.
const stalkFrames=new Map()
function growBlades(c,x,y,h,region,pose){
  const tropical=region===1,snow=region===2
  const colors=snow?['#532f32','#996046','#ffc389','#faf4dd']:tropical?
    ['#254525','#619018','#b9c733','#fff174']:['#184039','#708125','#b5b737','#ffde64']
  for(let k=-2;k<=2;k++){
    const length=h*(1-.097*abs(k))*(1+.078*cos(x+k*4))
    const wave=pose/6 + .1*sin(k*1.4 + x)
    let last=x+k*1.5
    for(let j=0;j<length;j++){
      const d=j/length
      const bend=(1.25*d*d-.25*d)*wave*h*.145
      const tip=snap(x+k*1.5+(tropical?5.2:3.1)*k*d*d+bend)
      const w=snap((tropical?1.8:1.2)*(1-d*.72))
      const u=min(tip,last),span=abs(tip-last)
      c.fillStyle=colors[0];c.fillRect(snap(u-w/2)-.5,y-j,span+w+1,1)
      c.fillStyle=colors[d<.39?1:d>.85?3:2];c.fillRect(snap(u-w/2),y-j,span+w,1)
      last=tip
    }
    if(k===0&&!tropical){
      const pos=y-round(length)-2
      c.fillStyle='#442634';c.fillRect(last-1.5,pos-3,3,7)
      c.fillStyle=snow?'#bf7360':'#d5863d';c.fillRect(last-1,pos-2.5,2,5)
      c.fillStyle=snow?'#f6faff':'#ffe699';c.fillRect(last-1,pos-2.5,1,2.5)
    }
  }
}
function stalks(c,region,t,v,power,garden){
  for(const [x,y,h] of region===1?ferns:reeds){
    if(garden&&x<416&&y<265)continue
    if(!visible(v,x-20,y-34,40,36))continue
    const pose=round(6*power*wind(t,x,y))
    const key=((region*512+y)*768+x)*32+pose
    if(!stalkFrames.has(key)){
      const tile=surface(80,72)
      if(tile){
        const out=tile.getContext('2d')
        out.scale(2,2);out.translate(20-x,34-y)
        growBlades(out,x,y,h,region,pose)
      }
      stalkFrames.set(key,tile)
    }
    const pic=stalkFrames.get(key)
    if(pic)c.drawImage(pic,x-20,y-34,40,36)
    else growBlades(c,x,y,h,region,pose)
  }
}

// Surveyed high-water contour in map space. Separate runs leave the stones,
// driftwood, starfish and timber pier untouched as the wash reaches the beach.
const beach=[
  [[741,121],[723,126],[712,131],[703,137],[700,141],[704,147]],
  [[685,170],[677,176],[672,181],[663,185],[657,190],[657,194],[668,198],[678,204],[681,211],
    [684,216],[681,222],[676,231],[671,238],[660,244],[648,249],[643,254],[647,260],[662,266]],
  [[669,295],[666,298],[670,302]],
  [[633,343],[628,347],[622,351],[613,355],[603,361],[601,367]],
  [[676,392],[668,397],[659,404],[654,413],[661,420],[660,427],[651,433],[640,439],[643,447],
    [663,455],[681,463],[700,475],[713,482],[727,491],[749,500],[767,506]]
]
// Up to 2 foam samples per world pixel, with precomputed short wavelets.
// The far edge fades over wet sand first. A second, narrower band catches up.
const wash=beach.map((run,k)=>{
  const first=run[0][1],last=run.at(-1)[1],rows=[]
  let index=1
  for(let y=first;y<=last;y+=.5){
    if(y>run[index][1])index++
    const [x0,y0]=run[index-1],[x1,y1]=run[index]
    const slope=(x1-x0)/(y1-y0)
    const dx=1/Math.sqrt(1+slope*slope)
    const x=x0+slope*(y-y0)
    const bend=.8*sin(.48*y)+.77*cos(.75*y)+.34*cos(2.7*y)
    const fade=min(1,(y-first)*.23,(last-y)*.23)
    const width=1.1+.63*cos(1.15*y)+.39*sin(2.25*y)
    const phase=y*.067+k*2.4
    rows.push({x,y,dx,bend,fade,width,phase})
  }
  return rows
})
function surf(ctx,t,v,rain){
  if(v.x+v.w<580)return
  const strike=rain?1.16:1
  for(const rows of wash){
    if(rows.at(-1).y<v.y||rows[0].y>v.y+v.h)continue
    let last=null
    for(const {x,y,dx,bend,fade,width,phase} of rows){
      if(y<v.y-1||y>v.y+v.h||x>v.x+v.w+21||x+22<v.x)continue
      const theta=t*1.54+phase
      const momentum=sin(theta)
      const height=.5+.5*momentum
      const washLimit=y<152||y>389&&y<440?4.2:9.7
      const wave=(height*washLimit-1.4+sin(2.8*t+.167*y)*1.9)*strike
      const front=snap(x+bend-(wave+.88*sin(3.1*t+phase*8))*fade)
      const stop=y>=343&&y<353 ? 642 : 768
      const trailing=min(stop,snap(x+12+6*sin(1.52*t+phase+.5)))
      const foam=snap(min(4,width/max(.5,dx)+.45*height))
      ctx.globalAlpha=fade*(.13+height*.15)
      ctx.fillStyle='#7bded8'
      ctx.fillRect(front,y,trailing-front,.5)
      ctx.globalAlpha=.88*fade*(.65+.35*cos(theta-1))
      ctx.fillStyle='#fffff2'
      const from=last==null?front:min(front,last)
      ctx.fillRect(from,y,foam+(last==null?0:abs(front-last)),.5)
      last=front
      const froth=sin(t*2.85+y*.94)+sin(y*2.49-t*1.3)
      if(froth>-.22){
        ctx.globalAlpha=fade*(.55+.3*height)
        ctx.fillRect(front+foam+1+snap(froth*2),y,1+snap(froth*.56),.5)
      }
      if(froth>1.12&&momentum<.48){
        ctx.globalAlpha=.52*fade
        ctx.fillRect(front-3,y,.5,1)
      }
    }
  }
  // Small travelling swells roll toward the beach. The crest breaks into
  // shorter, irregular stretches where it passes the shallows near the rocks.
  for(const [u,w,y,tilt,drift,phase] of [
    [717,59,137,-.3,26,.27],[699,90,198,-.23,33,.64],[667,130,251,-.31,41,.08],
    [695,88,278,-.29,37,.37],[727,65,310,-.28,30,.84],[695,97,375,-.39,37,.12],
    [678,114,429,-.29,35,.56],[712,80,463,-.28,29,.34]
  ]){
    if(!visible(v,u-10,y-w*.45-16,w+18,w*.45+32))continue
    const f=(t*.3+phase)%1
    const power=sin(f*Math.PI)**2
    if(power<.025)continue
    for(let i=0;i<w;i++){
      const x=round(u+i+drift*(1-f))
      if(x>=768||x<v.x||x>v.x+v.w)continue
      const foam=sin(i*.52-t*2.4)+cos(i*1.91+t*1.64)
      const b=snap(y+i*tilt+f*8-7+2.1*cos(i*.13-t*1.65)+.57*foam)
      const light=power*min(1,i/10,(w-i)/10)
      ctx.fillStyle='#409bbe';ctx.globalAlpha=light*.29
      ctx.fillRect(x,b-2.5,1,3)
      ctx.fillStyle='#edffff';ctx.globalAlpha=light*(.75+.12*foam)
      ctx.fillRect(x,b,1,max(.5,1+snap(.44*foam)))
      if(foam>.35){
        ctx.globalAlpha=.68*light
        ctx.fillRect(x,b+2.5+snap(foam),1,.5)
      }
    }
  }
  ctx.globalAlpha=1
}

export function nature(ctx,{region,t,view=bounds,bg,weather,garden}){
  if(!bg||!Number.isFinite(t))return
  ctx.save()
  ctx.imageSmoothingEnabled=false
  const power=weather==='rain' ? 1.28 : weather==='snow' ? .91 : 1
  // Weather modulates the force on the plants without changing the terrain.
  if(region===1)surf(ctx,t,view,weather==='rain')
  foliage(ctx,bg,region,t,view,power,garden)
  stalks(ctx,region,t,view,power,garden)
  ctx.restore()
}
