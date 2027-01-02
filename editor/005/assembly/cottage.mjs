// The cottage uses broad, chipped slates. U is the distance along the
// ridge, V is run down the pitch. No view or screen coordinates enter here.
import {section} from './roofs.mjs'
const m=section('cabin'),H=m.height
// A continuous, slightly raked verge projects beyond the cornice.
const pt=(u,v,z)=>{
 const tail=Math.max(0,1-Math.abs(v)/m.span)
 const extension=2.89*tail*Math.max(0,Math.min(1,(u-m.half)/5.91))
 const setback=4.25*Math.max(0,Math.min(1,(-u-m.half)/5.15))
 return m.pt(u+extension+setback,v,z-m.drop(u,v))
}
const colors=s=>s.split(' ').map(v=>'#'+v)
const blue=colors('251e33 35304c 464465 515479 5d7498 658dad 729fbd 83b8e6 9acafa')
const wood=colors('281f2d 362134 452938 56303a 663b40 704444 82504b 955c4f')
const leaf=colors('313441 3b503b 526c4e 7b9c58 90b55f 9bc15d aacf68 c2dd7c')
const stone=colors('30273b 47384c 565063 696479 767487 8d8b98 9c99a3 b3adb2')
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const signSide=s=>s>0?'阳坡':'背坡'
export const hasCourses=k=>k==='h_eastTiles'||k==='h_westTiles'
export function shingleOptions(params){
 if(params===undefined)return {count:8,gap:100}
 if(!params||Array.isArray(params)||typeof params!=='object')throw Error('无效铺瓦参数')
 const {count,gap}=params
 if(!Number.isInteger(count)||count<6||count>10||!Number.isInteger(gap)||gap<30||gap>170)throw Error('檐瓦 6–10 片，瓦缝 30–170%')
 return {count,gap}
}
function solid(g,base,top,cap,sides,bottom,reverse=false){
 const put=(loop,c)=>g.face(reverse?loop.slice().reverse():loop,c)
 put(base.slice().reverse(),bottom)
 put(top,cap)
 for(let i=0;i<base.length;i++){
  const j=(i+1)%base.length
  put([base[i],base[j],top[j],top[i]],Array.isArray(sides)?sides[i%sides.length]:sides)
 }
}
// A shallow tapered groove at a corner and the adjacent bevel share the tile.
// The narrow bright flecks are small raised mineral facets, not an image map.
function facet(g,at,x,v,dx,dy,w,color,reverse){
 const L=Math.hypot(dx,dy),a=-dy*w/L,b=dx*w/L
 const outline=[[x+a*.5,v+b*.5],[x-a*.5,v-b*.5],[x+dx-a*.2,v+dy-b*.2],[x+dx+a*.12,v+dy+b*.12]]
 const ring=z=>outline.map(([u,y])=>at(u,y,z))
 solid(g,ring(.16),ring(-.085),blue[color],blue[Math.max(2,color-1)],blue[3],reverse)
}
function flag(g,s,u,width,start,end,thick,seat,edge,rim,gap,r){
 const cut=Math.min(2.41,width*.233)*(edge?1.08:.89),d=cut*(.71+r()*.27)
 const left=1+r()*.6,right=.75+r()*.5
 const outline=[[0,start],[width,start],[width,end-cut],[width-.26*cut,end-.39*d],
  [width-cut,end],[width*.53,end+.16*d],[d,end],[.31*d,end-.37*cut],[0,end-d]]
 const run=end-start,head=H(start)+.47,tip=H(end)+thick+seat
 const at=(x,v,z)=>pt(u+x,v*s,head+(tip-head)*(v-start)/run-z)
 const bevel=Math.min(.74,thick*.28)
 const base=outline.map(([x,v],i)=>at(x,v,i<2?.43:thick))
 const lip=outline.map(([x,v],i)=>at(x,v,i<2?.17:bevel))
 const top=outline.map(([x,v],i)=>at(x+(i<2?0:(width*.5-x)*.052),v-(i>2&&i<8?.64:0),0))
 const face=(q,c)=>g.face(s>0?q.slice().reverse():q,blue[c])
 face(base.slice().reverse(),0);face(top,5)
 const gloss=r(),rough=r(),illuminated=edge||rim||gloss<.24
 for(let i=0;i<outline.length;i++){
  const j=(i+1)%outline.length,corner=i===3||i===6,nose=i===4||i===5
  const dark=(edge||rim)&&i!==1&&i!==8
  const side=rim&&(i===1||i===8)?4:dark?(nose?2:rim?3:2):corner&&rough<.61?4:5
  const spec=illuminated&&(i===5&&gloss<.55||i===6&&gloss>.63||i===4&&gloss<.12)
  face([base[i],base[j],lip[j],lip[i]],side)
  face([lip[i],lip[j],top[j],top[i]],spec?(edge?7:6):corner&&rough<.5?4:5)
 }
 const corner=r()>.52?1:-1,heel=corner>0?width-.83:.83
 const q=gap/100,trailing=corner>0?left:right,streak=Math.min(run*.64,(1.1+3.1*r())*q)
 if(edge||rim||rough<.33){
  facet(g,at,heel,end-cut-.15,-corner*.41,-streak,.96*q,4,s>0)
  if(rough<.88)facet(g,at,heel-corner*.36,end-cut*.99,-corner*Math.min(width*.46,3.97*trailing*q),.28*cut,1.48*q,edge?3:4,s>0)
 }
 if(illuminated&&gloss<.73){
  facet(g,at,d+.23,end-1.03,Math.min(width*.44,2.54+1.64*r()),.24,1.45,7,s>0)
  if(gloss<.28)facet(g,at,d+.19,end-1.03,-.55,-1.10,.64,7,s>0)
 }
 if(!edge&&r()<.1){
  const x=width*.42,t=end-4
  facet(g,at,x,t,2.4,.23,.92,7,s>0)
  facet(g,at,x-.71,t-.44,-.87,-.44,.58,6,s>0)
  facet(g,at,x+.84,t+.71,.24,.67,.62,7,s>0)
 }
}
export function layCourses(g,s,seed,factor,params){
 const {count,gap}=shingleOptions(params),r=random((seed+7)*8791+(s>0?113:179))
 const rows=4,pitch=m.span/rows,overlap=4.34,nominal=2*m.end/count
 for(let j=0;j<rows;j++){
  const edge=j===0,offset=j%2?.49:0,n=count+Number(offset>0)
  let a=-m.end
  const head=(rows-j-1)*pitch
  for(let i=0;i<n;i++){
   const b=i===n-1?m.end:nominal*(i+1-offset+(r()-.5)*.32)-m.end
   const end=head+pitch+(r()-.5)*(edge?1.35:.75)
   const start=head>0?head-overlap:0
   const lip=(edge?4.60:i===0||i===n-1?3.21:2.35)*factor/100,seat=(edge?.22:j===1?1.66:1.28)+(r()-.5)*.41
   const gapSide=.004*gap/100
   // All four verge slates end on one rake, supported by the bargeboard.
   const left=a-(i===0?1.37:0),right=b+(i===n-1?3.39:0)
   g.section?.(signSide(s)+' · 第'+(j+1)+'排 · 瓦')
   flag(g,s,left+gapSide,right-left-gapSide*2,start,end,lip,seat,edge,i===0||i===n-1,gap,r)
   a=b
  }
 }
}
function rafters(g){
 for(const s of [-1,1]){
  const half=m.end-1.5,lon=half+1.34,span=m.span-2.9,edge=span*s
  g.section?.('承瓦板')
  for(const [a,b] of [[-half,-m.shoulder],[-m.shoulder,lon]]){
   const ring=z=>[[a,1],[b,1],[b,span],[a,span]].map(([u,v])=>pt(u,s*v,H(v)+z))
   solid(g,ring(-4.8),ring(-.1),blue[3],wood[1],wood[0],s>0)
  }
  for(let u=-half+5;u<half;u+=13){
   g.section?.('出挑椽头')
   // Run each rafter from the ridge through the supporting wall plate.
   const joint=pt(u,s*(span-11),H(span-11)-6)
   g.beam(pt(u,0,H(0)-6),joint,3.45,wood[2])
   g.beam(joint,pt(u,edge,H(span)-5),3.45,wood[2])
  }
  g.section?.('封檐板')
  const bar=(drip,z,d,c)=>g.beam(pt(-half,edge+s*drip,z),pt(lon,edge+s*drip,z),d,wood[c])
  bar(-.7,49.5,5.1,2);bar(.2,50.14,4.65,4);bar(.06,52.2,4.85,2)
  for(let u=-half+1;u<half-5;u+=16)
   g.beam(pt(u,edge+s*2.54,48),pt(u+5,edge+s*2.54,47.74),.48,wood[5])
  for(const end of [-half,lon]){
   g.section?.('山墙博风板')
   const beam=(dz,extend,depth,c)=>g.beam(pt(end,0,H(0)+dz),pt(end,s*(span+extend),H(span+extend)+dz),depth,wood[c])
   // Leave the face of the exposed bargeboards in warm oiled fir.
   beam(-5.9,1.7,6.5,5);beam(-4.6,1.8,5.82,s>0?7:4)
   beam(-2.81,2.12,3.67,s>0?6:3)
   for(const v of [7,23])g.beam(pt(end+Math.sign(end)*2.96,v*s,H(v)-5.2),pt(end+Math.sign(end)*2.96,s*(v+6),H(v+6)-5.82),.7,wood[4])
  }
 }
 g.section?.('脊木')
 const A=-m.end-1.79,L=m.end+3.82
 for(const [a,b] of [[-m.end,-m.shoulder],[-m.shoulder,m.end+1]])
  g.beam(pt(a,0,H(0)-5.4),pt(b,0,H(0)-5.4),5,wood[1])
 // A broad saddle hides the upper heels. Its lower edge blends into the
 // pitch. The short cap ends at the gable remain visible in profile.
 const arch=[[-8.5,-13.1],[-6,-9.36],[-3,-5.27],[0,-3.21],[3,-5.27],[6,-9.36],[8.5,-13.1],[8.5,-10.36],[6,-6.09],[3,-1.61],[0,.44],[-3,-1.61],[-6,-6.09],[-8.5,-10.36]]
 const chunks=6
 for(let i=0;i<chunks;i++){
  const a=A+(L-A)*i/chunks,b=a+(L-A)/chunks+.08
  const cut=u=>arch.map(([v,z])=>pt(u,v,H(0)+z+(i%3)*.18+Math.abs(v)*.14))
  g.section?.('弧面脊瓦')
  // Close the concave section as a strip of convex prisms.
  for(let k=0;k<6;k++){
   const loop=u=>[k,k+1,12-k,13-k].map(j=>cut(u)[j])
   // The cold end above the flue is damp. Carry the same patina
   // across two saddle sections and onto the adjacent moss.
   const glaze=i===0?'#28444b':i===1?'#2f4857':blue[5]
   solid(g,loop(a),loop(b),blue[i===5?4:2], [blue[1],glaze,k===3&&i===5?blue[7]:glaze,glaze],blue[2],true)
  }
 }
}
function lichens(g,seed=0){
 const r=random(seed+6043)
 // Seed colonies on the damp ridge, the flue shoulder, the shaded verge and
 // two courses above the drip. Low lobes spread along the stone plane.
 const rafter=m.end,drip=m.span
 const grow=(u,v,w,h,age,n)=>{
  g.section?.('瓦上苔簇')
  function lobe(x,y,l,b,lift,c){
   if(x<-rafter*.65&&Math.abs(y)<4)c=Math.max(2,c-2)
   x=Math.max(-rafter+l,Math.min(rafter+2.82-l,x))
   const ring=(z,k)=>Array.from({length:8},(_,i)=>{
    const t=i*Math.PI*.25,a=x+k*Math.cos(t)*l,d=y+k*Math.sin(t)*b
    return pt(a,d,H(d)+z)
   })
   solid(g,ring(-.43,.93),ring(lift-.52,1),leaf[c-1],leaf[c-2],leaf[1],true)
   solid(g,ring(lift-.50,1),ring(lift,.90),leaf[c],leaf[c-1],leaf[c-1],true)
  }
  function level(y){return Math.abs(y)<8?4.09:Math.abs(y)>33?4.42:3.43}
  for(let j=0;j<6;j++){
   const x=u+w*(j-2.5)*.29,y=v+(r()-.5)*h*.91
   lobe(x,y,w*.43,h*.54,level(y),3)
  }
  for(let j=0;j<n;j++){
   const a=r()*Math.PI*2,t=Math.sqrt(r()),d=(.75+r()*.55)*(1.09-t*.21)
   const x=u+Math.cos(a)*t*w,y=v+Math.sin(a)*t*h
   const c=Math.min(7,Math.max(3,Math.floor(3.03+age*(1.05-t*1.02)+r()*1.5)))
   lobe(x,y,(.72+r()*1.51)*d,(.63+r()*.78)*d,level(y)+.99*(1-t)+r()*.57,c)
  }
  for(let j=0;j<5;j++){
   const x=u+(r()-.5)*(w*2+4),y=v+(r()-.5)*(h*2+4)
   if(Math.abs(y)<drip&&Math.abs(x)<rafter)lobe(x,y,.72+r(),.89,4.4+r()*.4,4+Math.floor(r()*2))
  }
 }
 grow(-rafter*.368,5.13,15.28,3.87,1.8,116)
 grow(-rafter*.749,11.26,5.77,2.9,2.19,41)
 grow(rafter*.526,2.49,7.03,2.01,2.18,21)
 grow(rafter*.265,drip*.146,2.33,1.12,2.25,8)
 grow(rafter*.123,drip*.575,7.89,2.23,2.04,29)
 grow(rafter*.962,drip*.214,8.54,3.52,2.61,54)
 grow(rafter*1.01,drip*.208,6.42,3.35,2.32,39)
 for(let i=0;i<5;i++)grow(rafter*.782-i*1.48,drip*.309+i*2.09,3.44-i*.60,1.57-i*.25,2,10-i*2)
 grow(-rafter*.908,drip*.494,4.78,2.97,2.28,18)
 grow(-rafter*.658,drip*.725,10.65,4.69,2.78,92)
 grow(-rafter*.358,drip*.791,8.12,2.05,2.35,32)
 grow(-rafter*.619,drip*.165,8.98,2.51,2.94,59)
 grow(-rafter*.4,-drip*.51,8.88,4.72,2.7,29)
 grow(rafter*.91,-drip*.2,7,4.2,2.8,24)
}
// The smoke and shaft share the centre of the stone opening. Their
// layout origins remain at the placement datum of the saved cabin.
export const flueOffset=[-3.32,-3.05]
function smoke(g){
 const p=colors('655e6a 817f89 989ba5 a6afba b9c4cb c6d6dd d8e7ed')
 const cloud=(x,y,z,rx,ry,h,c)=>{
  const ring=(k,t)=>Array.from({length:9},(_,i)=>{
   const a=i*Math.PI*2/9
   return [x+flueOffset[0]+rx*k*Math.cos(a),y+flueOffset[1]+ry*k*Math.sin(a),z+t]
  })
  solid(g,ring(.7,0),ring(1,h*.57),p[c],p[c-1],p[c-2])
  solid(g,ring(1,h*.57),ring(.76,h),p[c],p[c],p[c-1])
 }
 g.section?.('炉烟根部')
 cloud(.2,1,1,1.66,1.58,2,3)
 cloud(1,1,2.35,2,2,2.6,4)
 g.section?.('炉烟与暖气流')
 cloud(-.5,.2,5.1,4.3,3.8,3.9,5)
 cloud(1.5,-2.8,7.1,3,5.9,4.2,5)
 cloud(-.98,-5.5,8.25,5.19,6.6,6.85,6)
 cloud(3,-7.2,8.6,3.1,3.1,5.2,5)
 cloud(.1,-14.75,6.32,1.21,1.41,2.21,4)
}
function trailing(g,seed=0){
 const r=random(seed*216+141)
 const len=11+seed%13
 g.section?.('藤茎')
 // End vines can trail along a bargeboard before falling off its edge.
 // The short style hangs directly from its root.
 const hand=seed%6===1?-1:seed%6===3?1:0
 if(hand){
  const length=hand===1?21:6,drop=hand===1?6:19
  const edge=(t)=>[hand*length*t,5.41*t*t,hand===1?5-23*t:5-11.5*t]
  g.beam([0,0,5],edge(1),.92,leaf[0])
  for(let n=hand>0?length-2:1;n<=length;n+=2){
   const [x,y,z]=edge(n/length)
   g.cyl(x,y,z,1.89,2.8,[leaf[2],leaf[1],leaf[2]],6)
  }
  const [x,y,z]=edge(1)
  g.beam([x,y,z],[x-.6,y+.65,z-drop],1.36,leaf[0])
  for(let i=0;i<drop;i+=2)for(const s of [-1,1]){
   const k=1.82-i*.9/drop
   g.cyl(x+s*(.82+.82*Math.sin(i*7.3)),y+.55,z-i,k,2.6,[leaf[2],leaf[1],leaf[1]],6)
  }
 }
 g.beam([0,0,5],[.84,3.65,-len],1.5,leaf[0])
 for(let i=0;i<len;i+=3){
  g.section?.('垂叶')
  for(const s of [-1,1]){
   const k=1.9+r()*.99-.76*i/len
   g.cyl(1.01+s*(.7+r()*1.66)+i*.037,2.34+i/len*1.49,-i,k,3,[leaf[3],leaf[1],leaf[2]],6)
  }
 }
}
function flue(g){
 const old=g
 const move=([x,y,z])=>[x*1.201+flueOffset[0],y*1.201+flueOffset[1],z]
 g={section:name=>old.section?.(name),face:(loop,c)=>old.face(loop.map(move),c),box:(x,y,z,w,d,h,c)=>old.box(...move([x,y,z]),w*1.201,d*1.201,h,c)}
 const block=(x,y,w,d,z,h,b,c,cut=1.7)=>{
  const loop=t=>[[x+cut,y],[x+w-cut,y],[x+w,y+cut],[x+w,y+d-cut],[x+w-cut,y+d],[x+cut,y+d],[x,y+d-cut],[x,y+cut]].map(([i,j])=>[i,j,t])
  solid(g,loop(z),loop(z+h),stone[b],[stone[2],stone[4],stone[c-1],stone[c-2],stone[c-3],stone[2],stone[2],stone[2]],stone[0])
 }
 g.section?.('烟道')
 // Carry the shaft through the roof rather than terminating it at
 // the roof centreline, where the downhill side would be suspended.
 block(-7,-7,14,14,-20,53,2,3)
 block(-7.5,-7.5,15,15,-14,6.9,3,4)
 block(-7.54,-7.54,15.08,15.08,-7.1,7,3,5)
 // Splayed slate flashing. The apron drains down the backslope and
 // intersects the shaft all the way around its seat.
 const skirt=(extent,lift)=>{
  const a=extent,k=2.14
  return [[-a+k,-a],[a-k,-a],[a,-a+k],[a,a-k],[a-k,a],[-a+k,a],[-a,a-k],[-a,-a+k]]
    .map(([x,y])=>[x,y,(H(20+flueOffset[0]+1.201*x-32)+lift-84)/.87])
 }
 solid(g,skirt(8.92,1.6),skirt(8.16,5.02),stone[3],stone[2],stone[1])
 solid(g,skirt(8.13,4.84),skirt(7.76,6.04),stone[4],stone[3],stone[1])
 for(let i=0;i<4;i++){
  g.section?.('烟道砌块')
  block(-7.6,-7.6,15.2,15.2,i*7.2,7,4,5-i%2)
  g.box(i%2?-2:2,7.31,i*7.2,.91,.63,6.32,stone[2])
  g.box(7.32,i%2?1:-3,i*7.2,.6,1,6.4,stone[2])
 }
 g.section?.('石砌压顶')
 block(-9,-9,18,18,28.3,3.27,4,4,4.65)
 block(-9,-9,18,18,31.5,3.84,5,5,4.81)
 for(let i=0;i<4;i++){
  g.box(8.41,-4.25+i*2.12,32+(i%2)*.86,.67,2.2,1.56,stone[i%2===0?3:4])
  g.box(-4.36+i*2,8.49,32+(i%2)*.86,2.58,.63,2.27,stone[i%2===0?2:3])
 }
 g.box(8.85,-3,29.5,.68,6.2,4.25,[stone[6],stone[6],stone[4]])
 g.box(1,8.8,32,4.5,.6,2.1,[stone[6],stone[5],stone[3]])
 const outline=(a,k,z)=>[[-a+k,-a],[a-k,-a],[a,-a+k],[a,a-k],[a-k,a],[-a+k,a],[-a,a-k],[-a,-a+k]].map(([x,y])=>[x,y,z])
 const lo=outline(9,4.56,35.21),hi=outline(8.24,5.13,43.91),mouth=outline(4.8,1.92,44),base=outline(4.45,1.88,35.12)
 for(let j=0;j<8;j++){
  const i=(j+1)%8
  g.section?.('炉口石唇')
  solid(g,[lo[j],lo[i],base[i],base[j]],[hi[j],hi[i],mouth[i],mouth[j]],stone[j%3===0?6:j%2===0?5:6],[stone[[3,4,5,3,4,3,4,4][j]],stone[3],stone[1],stone[2]],stone[1])
 }
 g.box(8.37,-4,39,.67,3.85,2.75,[stone[7],stone[7],stone[5]])
 g.box(-2,8.63,40,3,.6,.82,stone[4]);g.box(8.68,-.7,35.5,.48,1.28,5.4,stone[4]);g.box(-3.36,8.65,36.5,.92,.5,6.12,stone[3]);g.box(.1,8.63,38.65,3,.5,1.21,stone[5])
}
export function cottageMaker(k){
 if(hasCourses(k))return (g,seed,_,factor=100,params)=>layCourses(g,k==='h_eastTiles'?1:-1,seed,factor,params)
 return ({h_rafters:rafters,h_moss:lichens,h_vine:trailing,h_flue:flue,h_smoke:smoke})[k]||null
}
