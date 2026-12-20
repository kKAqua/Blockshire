// Studio flight starts at the resting Genesis artwork from 45896184.
// Only idle cels are sampled for the five flyers. The three walk keys
// remain the wire format for custom eight-frame imports and exports.
import {pixels,faces,study as groundStudy,timing} from './pet-motion.mjs?v=flight1'
import {gaiaBody} from './flight-gaia.mjs?v=5'
import {glacialBody} from './flight-glacial.mjs?v=5'
import {birdBody} from './flight-birds.mjs?v=6'

// Period in ms, then the native spine anchors (front, side, back).
const rigs={
  5: [840,[29,39],[32,40],[31,38]],
  7: [560,[32,40],[31,41],[31,40]],
  9: [720,[29,42],[35,41],[35,37]],
  13:[800,[31,34],[32,35],[32,33]],
  15:[880,[27,39],[32,40],[27,38]]
}
export const flying=id=>Object.hasOwn(rigs,id)
export const cadence=(id,action)=>action==='walk'&&flying(id)?rigs[id][0]/8:timing[action]
export const frameAt=(id,t)=>Math.floor(32*t/rigs[id][0])%32
export const viewport=160
const round=Math.round, PI=Math.PI, tau=PI*2
const mix=(a,b,t)=>a+(b-a)*t
const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
const add=([x,y],a,b)=>[x+a,y+b]
function smooth(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
// Poses are in body space, in native pixels. Wrist, wingtip, three membrane
// fingers. The wrist reverses first, leaving the tip behind on the return.
const poses=[
 [31,-39,  52,-58, 53,-34, 43,-13, 28, 1],
 [34,-34,  59,-53, 58,-27, 46, -8, 29, 5],
 [39,-23,  68,-39, 62,-12, 48,  3, 30,10],
 [41,-10,  73,-14, 61,  8, 46, 15, 28,16],
 [40, -1,  72,  8, 57, 23, 41, 23, 27,19],
 [38,  8,  64, 30, 47, 35, 34, 30, 23,22],
 [33, 15,  52, 41, 35, 37, 26, 35, 18,24],
 [30, 16,  45, 46, 29, 40, 22, 35, 17,23],
 [30, 12,  42, 44, 28, 37, 22, 31, 17,21],
 [31,  2,  46, 38, 32, 31, 25, 26, 19,17],
 [32, -9,  53, 27, 41, 23, 31, 18, 22,13],
 [33,-18,  62,  8, 50, 10, 38, 11, 25,10],
 [33,-25,  64,-12, 54, -3, 42,  4, 26, 7],
 [31,-32,  59,-33, 53,-16, 42, -4, 27, 4],
 [29,-37,  53,-49, 51,-27, 41,-10, 27, 2],
 [29,-39,  50,-56, 51,-33, 41,-13, 27, 1],
]
const folded=[16,-5,23,6,20,5,16,7,12,5]
const stretch=[30,-13,57,-2,46,7,34,11,23,13]
function cycle(phase){
  const q=phase*poses.length,i=Math.floor(q),t=q-i
  const [a,b,c,d]=[-1,0,1,2].map(k=>poses[(i+k+poses.length)%poses.length])
  return b.map((v,j)=>v+.5*t*((c[j]-a[j])+t*(2*a[j]-5*v+4*c[j]-d[j]+t*(3*(v-c[j])+d[j]-a[j]))))
}
const between=(a,b,t)=>a.map((n,i)=>mix(n,b[i],t))
const ink='#21152d'
function line(ctx,color,a,b,width=1){
  let [x,y]=a.map(round),[xx,yy]=b.map(round)
  const dx=Math.abs(xx-x),dy=-Math.abs(yy-y),sx=x<xx?1:-1,sy=y<yy?1:-1
  let e=dx+dy
  ctx.fillStyle=color
  const k=width>>1
  while(true){
    ctx.fillRect(x-k,y-k,width,width)
    if(x===xx&&y===yy)break
    const d=2*e
    if(d>=dy){e+=dy;x+=sx}
    if(d<=dx){e+=dx;y+=sy}
  }
}
function path(ctx,color,list,width=1){
  for(let i=1;i<list.length;i++)line(ctx,color,list[i-1],list[i],width)
}
function poly(ctx,color,pts){
  const ys=pts.map(p=>p[1]),end=Math.max(...ys)
  ctx.fillStyle=color
  for(let y=Math.ceil(Math.min(...ys));y<end;y++){
    const xs=[]
    for(let i=0;i<pts.length;i++){
      const [a,b]=pts[i],[c,d]=pts[(i+1)%pts.length]
      if((b<=y&&d>y)||(d<=y&&b>y))xs.push(round(a+(y-b)*(c-a)/(d-b)))
    }
    xs.sort((a,b)=>a-b)
    for(let j=0;j+1<xs.length;j+=2)ctx.fillRect(xs[j],y,xs[j+1]-xs[j]+1,1)
  }
}
function bend(a,b,offsetX,offsetY,n=10){
  return Array.from({length:n+1},(_,i)=>{
    const u=i/n,k=4*u*(1-u)
    return add(lerp(a,b,u),k*offsetX,k*offsetY)
  })
}
const light=['#274335','#35713a','#5f9b29','#91bc22','#bad631','#daef5d','#fcf6a8']
const shade=['#222a34','#264737','#356d3e','#468632','#719e2b','#9bbf38','#daf27f']
const frost=['#26205a','#334792','#5176cd','#71a6f1','#9ddcff','#d3f6ff','#ffffff']
const dusk=['#211448','#322d72','#4753a0','#5976ce','#79bafa','#a8dfff','#eafdff']
function membrane(ctx,state,far,back,ice){
  const {shape,open,phase}=state
  const [wx,wy,tx,ty,cx,cy,bx,by,ax,ay]=shape
  const rim=ice?(far?dusk:frost):(far?shade:light)
  const H=[7,1],W=[wx,wy],T=[tx,ty]
  const digits=[T,[cx,cy],[bx,by],[ax,ay],[8,7]]
  const flex=Math.sin(tau*phase)
  const elbow=bend(H,W,open*(1.3+flex),-open*(4+flex))
  const leading=bend(W,T,open*(1.8-flex),-open*(3-flex*2))
  const edge=elbow.concat(leading.slice(1))
  const ribs=digits.map((p,j)=>j?bend(W,p,open*(1-j*.6),open*1.7):leading)
  const scallops=[]
  for(let i=0;i<4;i++){
    const a=digits[i],b=digits[i+1],m=lerp(a,b,.5)
    const depth=lerp(m,W,.15+.065*open)
    scallops.push(bend(a,b,depth[0]-m[0],depth[1]-m[1]))
  }
  const outline=[...edge,...scallops.flat(),H]
  poly(ctx,ink,outline)
  // Translucent-looking membrane facets, shaded at the root and distal edge.
  for(let i=0;i<4;i++){
    const arc=scallops[i]
    const panel=[...ribs[i],...arc,...ribs[i+1].slice().reverse()]
    const tone=(back?3:4)-(i===3?1:0)
    poly(ctx,rim[tone],panel)
    const along=(u,k)=>lerp(W,arc[u],k)
    poly(ctx,rim[tone-1],[W,along(0,1),...arc,along(10,.22),along(8,.82),along(4,.86),along(1,.75)])
    const sheen=.16*open*(1+flex)
    poly(ctx,rim[tone+1],[along(1,.16),along(2,.56+sheen),along(4,.67+sheen),along(5,.52+sheen),along(7,.58+sheen),along(8,.47+sheen)])
    poly(ctx,rim[2],[W,along(0,.31),along(4,.19),along(8,.34),along(10,.33)])
  }
  poly(ctx,rim[1],[...elbow,...ribs[4]])
  for(let i=1;i<4;i++){
    const r=ribs[i]
    path(ctx,rim[1],r,2)
    path(ctx,rim[3],r.slice(0,9))
    path(ctx,rim[5],r.slice(3,7))
  }
  path(ctx,ink,outline,open>.31?2:1)
  path(ctx,rim[0],edge.slice(0,-2).map(([x,y])=>[x,y+1]),open>.45?4:2)
  path(ctx,rim[2],edge.slice(0,-2),open>.45?3:1)
  path(ctx,rim[5],edge.slice(2,-2))
  path(ctx,rim[6],edge.slice(7,13))
  path(ctx,ink,edge.map(([x,y])=>[x,y-(open>.45?2:1)]))
  // A one-pixel taper keeps the extended tip sharp.
  path(ctx,rim[4],edge.slice(-5,-1))
  path(ctx,ink,edge.slice(-2))
  // The thumb hook echoes Gaia's horns. The fingers finish in little dark tips.
  if(open>.45){
    for(let i=4;i<=8;i+=2){
      const a=elbow[i]
      const b=elbow[i+1]
      poly(ctx,rim[2],[add(a,0,1),add(b,0,1),add(a,-1,4)])
      line(ctx,rim[4],add(a,0,1),add(a,0,2))
    }
    if(ice){
      for(const [j,r] of ribs.slice(0,4).entries()){
        const base=r[6],p=r[10],q=lerp(W,p,1.10-j*.013)
        const spike=[add(base,-1,0),add(r[8],-3,1),q,add(r[8],2,-1)]
        poly(ctx,rim[5],spike)
        poly(ctx,rim[3],[base,spike[1],q])
        path(ctx,rim[1],[...spike,base])
        line(ctx,rim[6],base,q)
      }
    }
    const A=add(W,-1,1),B=add(W,1,-5*open),C=add(W,3,-6*open)
    path(ctx,ink,[A,B,C],3)
    path(ctx,ice?'#596ce0':'#cf7727',[A,B,C])
    path(ctx,ice?'#8bfaff':'#ffdf72',[add(A,1,0),add(B,1,0)])
    line(ctx,ice?'#f0ffff':'#ffedb5',B,C)
    for(const p of digits.slice(1,4))line(ctx,ink,p,add(p,0,1))
  }
}
// Outline, underside, primary, vane, terminal band, covert shadow,
// covert, highlight, markings. Borrow the exact accents of each resting bird.
const plumage={
  7: ['#230d34','#16325c','#08658c','#11a7be','#45dcd6','#e78826','#fed835','#fff594','#92d32c'],
  9: ['#370e38','#941646','#d93242','#fa6234','#ffda4b','#d7324f','#ff8549','#fff3a1','#ffbf39'],
  13:['#19072d','#2d135d','#513292','#7553b8','#40f4e7','#382477','#6746ac','#e2caff','#ab8aef']
}
function feathers(ctx,state,far,back,id){
  const [wx,wy,tx,ty,cx,cy,bx,by,ax,ay]=state.shape
  const [k,s,deep,vane,tip,shadow,coat,glint,mark]=plumage[id]
  const H=[7,1],W=[wx,wy],T=[tx,ty]
  const spread=(id===13?6:id===9?3:0)*state.open
  const fan=[T,[cx,cy+spread],[bx,by+spread],[ax,ay+.6*spread],[8,7]]
  const owl=id===13,fire=id===9
  const flex=Math.sin(tau*state.phase)*state.open
  const low=far||back
  const elbow=bend(H,W,1,-3*state.open-flex)
  const edge=bend(W,T,1,-3*state.open+flex)
  const boundary=[...elbow,...edge,...fan.slice(1)]
  poly(ctx,deep,boundary)
  path(ctx,k,[...boundary,H],2)
  const count=owl?9:8
  const plume=(base,end,w,bias,tone,accent,roundTip,cover=false)=>{
    const dx=end[0]-base[0],dy=end[1]-base[1],len=Math.max(1,Math.hypot(dx,dy))
    const at=(t,u=0)=>add(lerp(base,end,t),-dy/len*(w*u+bias*t*(1-t)),dx/len*(w*u+bias*t*(1-t)))
    const outer=[base,at(.35,-.87),at(.68,-1),at(.9,-.58),
      at(.98,roundTip?-.34:-.08),end,at(.96,roundTip?.5:.19),at(.73,.97),at(.35,.8)]
    poly(ctx,tone,outer)
    poly(ctx,accent,[at(.54,-.92),at(.68,-.17),at(.57,.94),...outer.slice(3,8).reverse()])
    path(ctx,cover?shadow:s,[...outer,base])
    if(!cover)path(ctx,k,outer.slice(3,8),2)
    path(ctx,far?deep:glint,[at(.28,-.28),at(.57,-.4),at(.82,-.22)])
    return at
  }
  const feathers=[]
  for(let i=count-1;i>=0;i--){
    const u=i/count,z=u*4,j=Math.floor(z)
    const root=lerp(W,H,Math.max(0,(u-.31)*1.24))
    let end=lerp(fan[j],fan[j+1],z-j)
    const length=fire&&i%2===0?1.08:owl?1.015:1
    end=lerp(root,end,1+(length-1)*state.open)
    const w=(owl?5.4:fire?5:5.5)*(.45+.55*state.open)*(1-u*.28)
    const primary=plume(root,end,w,5+flex*3,far?s:low?deep:vane,far?deep:tip,!fire)
    feathers[i]={root,end,w}
    if(owl&&!far)line(ctx,'#65ffe9',primary(.78,-.16),primary(.91,-.13))
    if(fire&&!far)line(ctx,glint,primary(.79),primary(.92))
  }
  // Secondary coverts overlap the primary shafts. Keep an uninterrupted
  // ridge from the shoulder to the wrist, even on the recovery stroke.
  for(let i=count-1;i>=0;i-=2){
    const {root,end,w}=feathers[i]
    const start=lerp(root,H,.09)
    const f=plume(start,lerp(root,end,fire?.72:.7),w*(owl?1.21:1.38),3,far?deep:coat,far?shadow:mark,true,true)
    if(owl&&!far){
      const [x,y]=f(.82)
      line(ctx,glint,[x-1,y],[x+1,y])
      line(ctx,glint,[x,y-2],[x,y+2])
    }
  }
  const cap=[...elbow,...edge.slice(0,3),lerp(W,fan[1],.27),lerp(W,fan[2],.2),lerp(H,fan[3],.3),[8,7]]
  poly(ctx,far?shadow:coat,cap)
  path(ctx,k,[...elbow,...edge.slice(0,7)],3)
  path(ctx,far?deep:glint,[...elbow,...edge.slice(0,5)])
  path(ctx,far?s:mark,elbow.slice(2,9).map(p=>add(p,0,2)),2)
  if(!far)for(const i of [3,5,7]){
    const a=elbow[i]
    line(ctx,glint,add(a,1,2),add(a,2,3))
    if(owl)line(ctx,glint,add(a,1,1),add(a,1,4))
    if(fire)line(ctx,shadow,add(a,1,4),add(a,2,6))
  }
}
const bodies=new Map()
export function airBody(id,v,drop){
  const key=id*12+v*4+drop
  if(!bodies.has(key)){
    const base=pixels(id,faces[v],'idle',0)
    const body=id===5?gaiaBody(v,base,drop):id===15?glacialBody(v,base,drop):birdBody(id,v,base,drop)
    bodies.set(key,body)
  }
  return bodies.get(key)
}
export function poseAt(id,frame,level=1){
  const phase=(frame%32)/32
  const spread=smooth(.02,.43,level),up=smooth(.27,.68,level),air=smooth(.33,1,level)
  const lift=round(33*air+air*(-4*Math.cos(tau*(phase-.075))+1.2*Math.sin(tau*phase*2)))
  const open=smooth(0,.49,level)
  // Raise the wrist before the first power stroke. Limit its downstroke
  // close to the ground, even if a landing interrupts the middle of a beat.
  const stroke=between(cycle(0),cycle(phase),smooth(.5,1,level))
  const shape=between(between(folded,stretch,spread),stroke,up)
  return {phase,lift,open,shape,drop:round(3*smooth(.36,.93,level))}
}
// The Studio camera pulls back to fit both wingtips. Counter that movement
// on the body, pinning the feet until the first stroke lifts them clear.
export const previewSize=viewport*2
export function framing(level){
  const spread=smooth(0,.4,level),air=smooth(.33,1,level)
  const zoom=mix(1.55,1,spread)
  const scale=mix(1.55,1.5,spread)/zoom
  const offset=round(mix(-17*(scale-1),8,air))
  return {zoom,scale,offset}
}
export function paintFlight(ctx,id,face,frame,level=1,view=null){
  const v=faces.indexOf(face),side=v===1,back=v===2
  const state=poseAt(id,frame,level)
  const x=side?84:80,y=108-state.lift+(view?.offset??0)
  const scale=view?.scale??1
  const [cx,cy]=rigs[id][v+1]
  const body=state.open>.025?airBody(id,v,state.drop):pixels(id,face,'idle',0)
  function flap(sign,far=false){
    if(state.open<=.025)return
    ctx.save()
    const near=id===5?8:12
    ctx.translate(x+(side?round((far?near+10:near)*scale):0),y+(far?-3:0))
    ctx.scale(sign,1)
    if(side)ctx.transform(far?.68:1,0,far?-.05:.11,far?.92:1,0,0)
    if(id===5||id===15)membrane(ctx,state,far,back,id===15)
    else feathers(ctx,state,far,back,id)
    ctx.restore()
  }
  if(side)flap(-1,true)
  else if(!back){flap(-1);flap(1)}
  // At cruise a preview body pixel is exactly 3×3 and a wing pixel is 2×2.
  // Shared rounded edges prevent seams. Unzoomed strips stay at 1:1.
  const edge=n=>round(n*scale*2)/2
  for(let i=0;i<4096;i++){
    if(!body[i])continue
    const col=i%64-cx,row=(i>>6)-cy,left=edge(col),top=edge(row)
    ctx.fillStyle=body[i]
    ctx.fillRect(x+left,y+top,edge(col+1)-left,edge(row+1)-top)
  }
  if(side)flap(-1)
  else if(back){flap(-1);flap(1)}
}

function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
// Cache a small working set. Keep the same object when applying a tint so
// the existing palette cache can reuse the result on the next wingbeat.
const frames=new Map(),transition=new Map()
export function flightAtlas(id,face,frame,level=1){
  const k=[id,face,frame,level].join('/')
  const cache=level===1?frames:transition
  if(cache.has(k))return cache.get(k)
  const img=canvas(previewSize,previewSize),ctx=img.getContext('2d')
  ctx.scale(2,2)
  paintFlight(ctx,id,face,frame,level,framing(level))
  const data={frame:{img,n:1,w:previewSize,h:previewSize}}
  // Keep a full cycle and one transition step. The four direction buttons
  // reuse the main view and mirror the same side pose.
  if(cache.size>=(level===1?96:3))cache.delete(cache.keys().next().value)
  cache.set(k,data)
  return data
}
const releases=new Map()
export function study(id){
  if(!flying(id))return groundStudy(id)
  if(releases.has(id))return releases.get(id)
  const art={}
  for(const face of faces){
    const still=canvas(64,64),idle=canvas(64*8,64),flight=canvas(viewport*8,viewport)
    const ctx=idle.getContext('2d'),air=flight.getContext('2d')
    for(let f=0;f<8;f++){
      pixels(id,face,'idle',f).forEach((color,i)=>{
        if(color){ctx.fillStyle=color;ctx.fillRect(f*64+i%64,i>>6,1,1)}
      })
      air.save();air.translate(f*viewport,0)
      paintFlight(air,id,face,f*4)
      air.restore()
    }
    still.getContext('2d').drawImage(idle,0,0)
    art[face]=still.toDataURL()
    art[face+'-idle']=idle.toDataURL()
    art[face+'-walk']=flight.toDataURL()
  }
  releases.set(id,art)
  return art
}
// Never animate over a manually replaced direction.
export function generatedFlight(id,art,face){
  return flying(id)&&!!art&&art[face+'-walk']===study(id)[face+'-walk']
}
export function restOrigin(id,face){
  const [x,y]=rigs[id][faces.indexOf(face)+1]
  return [(face==='side'?84:80)-x,108-y]
}
