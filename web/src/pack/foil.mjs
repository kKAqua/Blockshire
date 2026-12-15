// The wrapper is drawn at print resolution once per finish. No NFT pixels are
// used or modified here. The front and the tear strip share the same texture.
import {pools} from './pools.mjs'
const width=520,height=780
const finishes=[
  ['21150b','633109','935014','ae6821','ce8f36','eab54d','f9d87e','fff0ab','fff7d5','ffffff'],
  ['151c2a','38435a','606b7e','8390a5','aab6c6','c1cad7','dce3ec','f2f6fb','fffeff','ffffff'],
  ['030b28','061439','092057','0d358a','0d4fbc','166cd6','228cf3','65baff','b4eaff','ffffff']
]
const {sin,cos,abs,min,max,exp,PI}=Math
const clamp=t=>max(0,min(1,t))
const bell=t=>exp(-t*t)
const cache=new Map()
let reflection
function emboss(){
  // Stored as an intensity field so the same creases can be lit in three metals.
  const map=new Uint16Array(width*height)
  let seed=249
  const grain=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  for(let j=0;j<height;j++){
    const y=j/height, v=min(y,1-y), top=y<.5
    const waviness=.0018*sin(y*16)+.0007*sin(y*41)
    const slope=top?1:-1
    for(let i=0;i<width;i++){
      const x=i/width, left=x<.5, u=min(x,1-x)
      const noise=grain()
      const f=sin(21*x+3*y)+.51*cos(54*x-3*y)+.24*sin(122*x+sin(41*y))+.14*sin(195*x+3*y)
      const crimp=v+.0016*f*(top?1:-1)+noise*.0005
      let a
      if(crimp<.062){
        // The pressure seal catches the light in a repeating grid of small dimples.
        const band=sin(17*x+8*v+.2*f)+.6*cos(31*x-42*v)+.34*sin(65*x+25*v)
        const dx=cos(i*PI*.40),dy=sin(j*PI*.4+x)
        a=.51+.14*band+.042*f+.058*(dx+dy)+.062*dx*dy+.075*noise
        a+=.11*bell((crimp-.004)/.002)-.23*bell((crimp-.001)/.0015)
        a-=.18*bell((crimp-.056)/.002)
        a+=.16*bell((crimp-.060)/.0016)
      }else{
        // Soft studio reflection over a convex face with four folded seams.
        const edge=u+(left?1:-1)*waviness
        const d=crimp-.062
        const corner=max(0,1-u*3.1)*max(0,1-d*6)
        const flare=sin(22*d+u*8)*corner
        const face=.53+.115*cos(3.3*y-.36)+.058*sin(7*x-5*y)+.04*cos(9*x+4*y)
          +.055*bell((x-.34+.36*y)/.17)+.062*bell((y-.72-.08*x)/.13)
        a=face+noise*.029+.005*f-.038+.045*cos(5*x-2.5*y)
        const seam=d+.002*sin(11*x+.27*f)+.002*f*corner
        const lip=edge+.009*flare+.002*sin(52*y)
        const side=clamp((d-.35*edge+.002)/.013)
        const sideLight=(left?-.11:.11)*bell((lip-.065)/.035)
          -.23*bell((lip-.044)/.013)+.28*bell((lip-.027)/.006)
          -.34*bell((lip-.011)/.007)+.43*bell((lip-.018)/.007)
          +.095*bell((lip-.082)/.048)
        const endLight=-.17*bell((seam-.004)/.005)+.14*bell((seam-.012)/.006)
          +slope*(.23*bell((seam-.028)/.009)-.083*bell((seam-.048)/.018))
          +.035*bell((seam-.026)/.032)*f
        a+=side*sideLight+(1-side)*endLight
        // Gathered foil at the four points where the crimp meets the bag.
        const crease=d-edge*.37+.003*f+.013*flare
        a+=corner*(.25*bell(crease/.006)-.21*bell((crease-.009)/.009)
          +.11*sin((d-u*.62)*85)+.054*f)
        a+=.06*bell((seam-.014)/.025)*sin(85*x+34*v)
      }
      map[j*width+i]=Math.round(clamp(a)*2047)
    }
  }
  return map
}
function sheet(finish){
  reflection??=emboss()
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  const ctx=c.getContext('2d')
  const rgb=finishes[finish].map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)))
  const lut=Array.from({length:2048},(_,n)=>{
    const t=n/2048*(rgb.length-1),k=Math.floor(t)
    return rgb[k].map((v,i)=>v+(rgb[k+1][i]-v)*(t-k))
  })
  const rgba=ctx.createImageData(width,height)
  for(let i=0;i<reflection.length;i++){
    const px=lut[reflection[i]]
    rgba.data[4*i]=px[0];rgba.data[4*i+1]=px[1];rgba.data[4*i+2]=px[2];rgba.data[4*i+3]=255
  }
  ctx.putImageData(rgba,0,0)
  return c
}

// Stamped symbols for the crown, cottage and ear of grain.
export const marks=[
  'M-91 -40L-47 -9 -32 -58 0 -19 32 -58 47 -9 91 -40 63 45Q0 34 -63 45Z M-62 56Q0 46 62 56M-60 65Q0 55 60 65 M0 -20V-57 M0 -92L10 -72 0 -52 -10 -72Z M-91 -40L-29 28 -47 -9 M91 -40L29 28 47 -9M0 -19L-16 7 0 29 16 7Z',
  'M-80 -6L0 -78 80 -6 68 0 0 -59 -68 0Z M-57 -8V57H57V-8 M-84 58H84M-66 70H66M30 -51V-74H48V-36M-15 57V22Q0 5 15 22V57 M-43 10H-29V32H-43ZM43 10H29V32H43ZM0 -32L12 -20 0 -8 -12 -20Z M-68 38H-92L-75 12M68 38H92L75 12M-80 38V58M80 38V58',
  'M0 88V-31M0 -31Q-28 -58 0 -91Q28 -58 0 -31Z M0 1Q-45 -6 -47 -50Q-5 -39 0 1Z M0 1Q45 -6 47 -50Q5 -39 0 1Z M0 35Q-52 27 -56 -14Q-9 -4 0 35Z M0 35Q52 27 56 -14Q9 -4 0 35Z M0 68Q-60 57 -65 16Q-20 28 0 68Z M0 68Q60 57 65 16Q20 28 0 68Z M-71 -38L-54 -23M71 -38L54 -23M-60 -78L-41 -56M60 -78L41 -56'
]
function die(ctx,kind){
  const star=(x,y,r)=>{
    ctx.beginPath()
    for(let n=0;n<=8;n++){
      const a=n*PI/4,s=n%2?r*.24:r
      ctx.lineTo(x+s*cos(a),y+s*sin(a))
    }
    ctx.fill()
  }
  const path=(d,w=2)=>{
    ctx.lineWidth=w;ctx.stroke(new Path2D(d))
  }
  const label=(text,y,size,spacing)=>{
    ctx.font='500 '+size+'px "Pixelify Sans", monospace'
    const span=Array.from(text,c=>ctx.measureText(c).width)
    let x=-(span.reduce((a,b)=>a+b,0)+spacing*(text.length-1))/2
    Array.from(text).forEach((c,i)=>{ctx.fillText(c,x,y);x+=spacing+span[i]})
  }
  ctx.lineJoin='round';ctx.lineCap='round'
  label('BlockShire',-216,68,-2.1)
  label('GENESIS',-174,20,10)
  path('M-138 -181H-96M96 -181H138M-152 202H-45L-31 211H-18M152 202H45L31 211H18',1.7)
  star(0,210,12)
  label(pools[kind].en,260,26,7)
  ctx.translate(0,14)
  for(let n=0;n<4;n++){
    ctx.rotate(PI/2)
    path('M-145 -12L-12 -145M-143 -31L-87 -87 -32 -142M-128 -49L-124 -84 -84 -124 -49 -128',1.55)
    path('M-111 -68L-110 -89 -89 -110 -68 -111',3.1)
    star(-87,-87,7)
    star(0,-157,19)
    star(0,-116,6)
    for(let i=-10;i<=10;i++){
      const a=i*PI/42
      const r=117+18*abs(sin(2*a))+(i%3===0?9:0)
      if(abs(i)<2)continue
      ctx.beginPath();ctx.moveTo(104*sin(a),104*cos(a))
      ctx.lineTo(r*sin(a),r*cos(a));ctx.lineWidth=1.25;ctx.stroke()
    }
    ctx.beginPath();ctx.arc(0,0,99,.07,PI/2-.07);ctx.lineWidth=2.2;ctx.stroke()
    star(0,-99,6)
  }
  path(marks[kind],5.4)
  for(const x of [-1,1]){
    star(x*174,-81,9);star(x*163,100,6);star(x*189,41,4)
    star(x*150,-133,4);star(x*84,145,5);star(x*68,-149,6)
  }
}
function print(kind){
  const finish=kind
  const c=sheet(finish),ctx=c.getContext('2d')
  const ink=ctx.createLinearGradient(55,155,430,680)
  const stops=[
    ['#6b390a','#472005','#a8651d','#51280b','#7a430c'],
    ['#3c506e','#192c4c','#76879b','#2f4059','#162b4c'],
    ['#daefff','#fff','#afdfff','#fff9ea','#c1e3fc']
  ]
  stops[finish].forEach((color,i)=>ink.addColorStop(i/4,color))
  for(const [offset,color] of [[2,finish===2?'#001947bb':'#fffce296'],[0,ink]]){
    ctx.save()
    ctx.translate(width/2,height/2+offset)
    ctx.fillStyle=ctx.strokeStyle=color
    die(ctx,kind)
    ctx.restore()
  }
  return c
}
// The first wrapper is cached. Wait for its lettering before rasterizing it.
let lettering
export async function paint(root){
  lettering??=document.fonts.load('500 68px "Pixelify Sans"').catch(()=>{})
  await lettering
  for(const c of root.querySelectorAll('canvas[data-foil]')){
    const kind=Number(c.dataset.foil)
    if(!cache.has(kind))cache.set(kind,print(kind))
    const src=cache.get(kind)
    c.width=src.width;c.height=src.height
    c.getContext('2d').drawImage(src,0,0)
  }
}
