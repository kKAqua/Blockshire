import {items,rand} from './world.mjs'

// Elevations are in world pixels, relative to the centre of the foundation.
// A taller sprite changes neither the walkable grid nor the object's anchor.
const profiles={
 forge:[224,232,174,91,33],
 tower:[154,294,251,59,23],
 market:[128,134,99,52,19],
 stall:[128,134,99,52,19]
}
const ink='#321f2e',deep='#492835',beam='#714034',gold='#edaa50',sun='#ffe39b'
const roofs=[
 ['#405073','#53668e','#6882a6','#80a2c2','#9ad3e6'],
 ['#285161','#2e7279','#438e8d','#69afa1','#99deb9'],
 ['#783e41','#a4503f','#c2664b','#de8861','#ffc37d']
]
function draw(g,kind,v){
 const slate=roofs[v]
 g.lineJoin='round';g.lineCap='round'
 function finish(color,w){
  if(color){g.fillStyle=color;g.fill()}
  if(w){g.lineWidth=w;g.strokeStyle=ink;g.stroke()}
 }
 function poly(color,pts,w=1.15){
  g.beginPath()
  for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
  g.closePath();finish(color,w)
 }
 function line(color,w,...pts){
  g.beginPath()
  for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
  g.lineWidth=w;g.strokeStyle=color;g.stroke()
 }
 function oval(color,x,y,rx,ry=rx,w=1){
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);finish(color,w)
 }
 function box(color,x,y,w,h,stroke=1){
  g.beginPath();g.rect(x,y,w,h);finish(color,stroke)
 }
 function glow(x,y,r){
  const f=g.createRadialGradient(x,y,0,x,y,r)
  f.addColorStop(0,'#fff988b8');f.addColorStop(.35,'#ff9a3063');f.addColorStop(1,'#ff4b0800')
  box(f,x-r,y-r,2*r,2*r,0)
 }
 function face(x,y,side,paint){
  g.save();g.transform(side,-.4,0,1,x,y);paint();g.restore()
 }
 function post(x,y,h,w=6){
  box(beam,x,y,w,h,1.3)
  box('#ae6850',x+1,y+1,1.4,h-2,0)
  box('#472637',x+w-2,y+1,1.5,h-2,0)
  for(const j of [y+3,y+h-3])oval('#d89151',x+w/2,j,.8,.8,.55)
 }
 function lantern(x,y){
  line(ink,1.6,x,y-11,x,y-4)
  oval(gold,x,y,4.4,6,1.2)
  oval(sun,x-1,y-1,2,4,0)
  for(const j of [-5,5])box('#563439',x-4,y+j-1,8,2)
  line('#96512f',.9,x+1,y-4,x+1,y+4)
  glow(x,y,14)
 }
 function wall(w,h,lit){
  box(lit?'#b3714e':'#794539',0,-h,w,h)
  for(let x=2;x<w-6;x+=7){
   const f=rand(x,h)
   box(f<.5?'#e09b5624':'#43203621',x,-h,7,h,0)
   line('#48232bcc',.8,x,-h,x,-3)
   line('#f1be8466',.8,x+1,-h,x+1,-3)
   line('#3f1a282f',.75,x+4,-h*f,x+4,-h*f-8)
  }
  box('#32182f77',0,-h,w,13,0)
  box(beam,0,-h,w,6)
  box(beam,0,-14,w,6)
  for(let i=0;i<w;i+=11){
   const stone=rand(i,h)>.5?'#77717c':'#655663'
   box(stone,i,-8,Math.min(w-i,11),8,1)
   line('#baa18d',1,i+1,-6,i+Math.min(w-i,11)-1,-6)
  }
  post(0,-h,h);post(w-6,-h,h)
 }
 function door(x,y,w,h){
  box(ink,x-3,y-h-3,w+6,h+3)
  for(let j=0;j<5;j++){
   box(j%2?'#973839':'#a8433b',x+j*w/5,y-h,w/5,h,.8)
   line('#ea734b',.8,x+j*w/5+1,y-h,x+j*w/5+1,y-1)
  }
  for(const j of [y-h+6,y-7])box('#494250',x,j,w*.38,3)
  oval(gold,x+w-5,y-h/2,2.2)
  box('#986048',x-5,y-h-7,w+10,5)
  line('#dda66d',1.1,x-4,y-h-6,x+w+4,y-h-6)
 }
 function window(x,y,w=17,h=21){
  box(beam,x-3,y-3,w+6,h+6)
  box('#ed8837',x,y,w,h)
  box('#ffdb77',x+2,y+h/3,w-4,h*.62,0)
  line(deep,2,x+w/2,y,x+w/2,y+h)
  line(deep,2,x,y+h/2,x+w,y+h/2)
  box('#99583b',x-5,y+h+1,w+10,4)
  glow(x+w/2,y+h/2,w)
 }
 // Draw staggered individual slates between a ridge and an eave. The same
 // construction gives a pitched workshop roof or a steep, tapered spire.
 function shingles(a,b,c,d,rows,cols,shade){
  const point=(u,t)=>[0,1].map(k=>(a[k]*(1-u)+b[k]*u)*(1-t)+(d[k]*(1-u)+c[k]*u)*t)
  poly(ink,[...a,...b,...c,...d],2.4)
  for(let j=rows-1;j>=0;j--){
   const n=Array.isArray(cols)?cols[j]:cols
   const offset=(j&1)*.5
   for(let i=-offset;i<n;i++){
    const u=Math.max(0,i/n),z=Math.min(1,(i+1)/n),t=(j+1)/rows
    const l=point(u,t),m=point((u+z)/2,t),r=point(z,t)
    const k=Math.max(0,Math.min(3,shade+Math.floor(rand(i*2,j)*2.45)-1))
    const tl=point(u,j/rows),tr=point(z,j/rows)
    const wash=g.createLinearGradient(tl[0],tl[1],l[0],l[1])
    wash.addColorStop(0,slate[Math.max(0,k-1)]);wash.addColorStop(.55,slate[k])
    poly(wash,[...tl,...tr,...r,m[0],m[1]+1.5,...l],.8)
    line(slate[k+1],1.2,l[0]+.8,l[1]-1,m[0],m[1]+.2,r[0]-.5,r[1]-.8)
   }
  }
 }
 function leaves(x,y){
  for(let i=0;i<18;i++){
   const dx=x+rand(x,i)*19-9,dy=y+rand(y,i)*9-4
   oval(i<9?'#405333':'#729034',dx,dy,3.4,2.3,.4)
   for(let j=0;j<4;j++){
    const a=rand(i,j)*6.28
    line(i<9?'#7ca23d':'#c3c547',1.5,dx,dy,dx+4*Math.cos(a),dy+3*Math.sin(a))
   }
  }
 }
 function forge(){
  face(-18,34,-1,()=>wall(68,64,false))
  face(-18,34,1,()=>{
   wall(100,64,true)
   door(61,-2,26,39);window(14,-37,23,16)
   lantern(50,-32)
   post(40,-63,62)
  })
  // A deep brick firebox, arched voussoirs and several layers of hot coals.
  face(-18,34,-1,()=>{
   box('#5d4953',9,-47,50,47)
   for(let j=0;j<5;j++)for(let i=0;i<4;i++){
    const x=9+i*12.5,y=-47+j*9
    box(rand(j,i)>.4?'#82727b':'#6a5e6c',x,y,12.5,9)
    line('#b49d91',.9,x+1,y+1,x+11,y+1)
   }
   oval(ink,34,-17,17);box(ink,17,-17,34,15,0)
   for(let i=0;i<9;i++){
    g.save();g.translate(34,-17);g.rotate((i-4)*.36)
    poly('#99847d',[-4,-24,4,-24,3,-16,-3,-16])
    line('#d7b294',1,-3,-23,3,-23)
    g.restore()
   }
   oval('#bc3224',34,-10,16,8,0)
   for(let i=0;i<7;i++){
    const x=21+i*4,h=10+rand(i,18)*16
    poly('#ff8026',[x-3,-6,x+1,-h,x+4,-9,x+6,-17,x+6,-6],0)
    oval('#ffcd42',x+1,-8,2.8,5,0)
   }
   box('#665765',12,-4,44,5);glow(34,-11,32)
  })
  // Gable, chimney and projecting ridge.
  poly('#673d3a',[-92,-55,-53,-98,-10,-26,-18,-29])
  line(ink,9,-94,-53,-53,-99,58,-143,101,-71,-10,-26)
  line('#975838',6,-94,-53,-53,-99,58,-143,101,-71,-10,-26)
  line('#dc945b',1,-94,-55,-53,-101,58,-145)
  for(let j=0;j<6;j++){
   const y=-102-8*j
   box('#686374',-50,y,23,8);box('#8e8390',-50+(j%2)*11,y,11,8)
  }
  box('#493c56',-50,-149,23,7)
  box('#705d69',-53,-154,29,11)
  poly('#504056',[-53,-154,-38,-149,-38,-140,-53,-144])
  poly('#847488',[-38,-149,-24,-154,-24,-144,-38,-140])
  poly('#aba0a1',[-53,-154,-38,-160,-24,-154,-38,-149])
  oval(ink,-38,-154,9,2.6)
  shingles([-53,-100],[58,-144],[101,-74],[-10,-30],6,8,2)
  line(ink,7,-55,-100,58,-145)
  line('#995944',5,-55,-100,58,-145)
  line('#dfa278',1.3,-55,-102,58,-147)
  leaves(-26,-111);leaves(62,-130);leaves(-19,-68);leaves(-30,-78)
  // Brass crossed hammers mounted over the firebox.
  oval('#492d38',-52,-57,14,14,2)
  for(const side of [-1,1]){
   line('#d99a49',2.6,-52+side*7,-49,-52-side*6,-63)
   line('#d6d5c9',4,-52-side*9,-60,-52-side*3,-66)
  }
  // Smith's stump and anvil.
  box('#6a3c31',3,24,23,15);oval('#8b5740',14.5,24,11.5,4)
  for(let j=6;j<25;j+=5)line('#aa6a3d',1.3,j,28,j,38)
  poly('#514d62',[-6,9,29,6,29,13,20,16,20,21,25,23,6,27,5,24,10,22,10,17,2,15])
  poly('#b3bbc0',[-6,9,17,4,29,6,10,12])
  line('#e3ded2',1,10,12,28,7)
  leaves(-77,12);leaves(79,0)
 }
 function tower(){
  for(const side of [-1,1]){
   face(-3,22,side,()=>{
    wall(48,99,side>0)
    if(side>0)door(12,0,24,35)
    else window(16,-39,16,21)
    box(beam,1,-52,46,6)
    window(17,-80,14,21)
    line(beam,5,5,-68,15,-87)
    line(beam,5,43,-68,33,-87)
    lantern(7,-53)
   })
   face(-3,-73,side,()=>{
    wall(57,65,side>0)
    for(const y of [-62,-8,-2]){
     box('#73423b',-2,y,62,6)
     line('#c5834f',1,-1,y+1,59,y+1)
    }
    // A pair of clock faces sharing a single four-sided belfry.
    oval('#573242',28,-32,23,23,1.7)
    oval('#c48640',28,-32,21)
    oval('#ffda82',28,-32,18)
    oval('#fff1b2',28,-32,14,14,0)
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6
     oval(deep,28+15*Math.cos(a),-32+15*Math.sin(a),i%3?1:1.6,1.5,0)
    }
    line(ink,2.7,21,-37,28,-32,35,-42)
    oval(gold,28,-32,2.5)
   })
  }
  line(ink,9,-68,-159,-3,-133,63,-159)
  line('#955340',6,-68,-159,-3,-133,63,-159)
  shingles([-7,-221],[-2,-224],[-3,-137],[-69,-163],7,[2,2,3,3,4,5,5],1)
  shingles([-2,-224],[3,-220],[63,-163],[-3,-137],7,[2,2,3,3,4,5,5],2)
  line('#31243e',4,-2,-222,-3,-137)
  line('#c0834d',2,-2,-222,-3,-137)
  line(ink,3,-2,-220,-2,-244)
  poly('#b83837',[-1,-242,13,-240,34,-244,28,-235,34,-231,14,-228,-1,-231])
  line('#ffbb50',1.6,1,-240,13,-238,30,-241)
  oval(gold,-2,-222,5);oval(sun,-3,-224,2,2,0)
  leaves(-53,-161);leaves(22,-149);leaves(-43,8);leaves(34,10)
 }
 function booth(fruit){
  const colors=fruit?['#c23f3e','#ffda91','#f58053','#8e2835']:['#207b85','#e8edc9','#64ced0','#235272']
  const stripe=v===0?colors:v===1?['#815694','#fcd897','#c694ce','#613660']:['#37855a','#ffdd95','#87d273','#28554a']
  // Open back, shelving and two rows of merchandise.
  face(-44,4,1,()=>{
   wall(51,55,false)
   box(deep,3,-41,46,32)
   box('#c2764b',2,-25,48,4)
  })
  for(const [x,y] of [[-44,3],[7,-18],[-6,20],[46,-1]])post(x-2,y-55,56,5)
  face(-5,19,-1,()=>wall(39,21,false))
  face(-5,19,1,()=>{
   wall(52,19,true)
   box('#844b33',0,-11,52,11)
   line('#d08e54',1,2,-9,50,-9)
   box('#be7443',-2,-23,56,5)
   if(!fruit)poly('#534381',[11,-17,39,-17,39,-1,25,4,11,-1])
  })
  poly('#ba7649',[-6,-4,-32,-14,20,-35,47,-25])
  for(let row=0;row<2;row++){
   for(let j=0;j<6;j++){
    const x=-17+8*j+row*9,y=-12-j*3.2+row*4
    if(fruit){
     const tint=['#b02537','#e34734','#e99b2d','#97ab39','#67963f','#834076'][j]
     for(let i=0;i<3;i++){
      const dx=x+i*3-3,dy=y-(i===1?5:2)
      oval(tint,dx,dy,3.1,3,.7)
      oval('#ffdc85',dx-1,dy-1,.9,.9,0)
     }
     line('#36594a',1.4,x,y-7,x+2,y-10)
    }else{
     const dye=['#55b9b3','#ec586b','#c98ded','#51b3d5','#ebb453','#56c5a1'][j]
     const h=(j+row)%2?10:13
     box('#b2d4c8',x-1.6,y-h,3.2,h-3,.8)
     oval(dye,x,y-4,3.8,4,.95)
     box('#bb763f',x-2,y-h-1,4,2,.65)
     line('#f4ffde',1.4,x-2,y-5,x-1,y-6)
    }
   }
  }
  lantern(-42,-27)
  // Long sagging fabric panels and contrasting rounded valances.
  poly(stripe[3],[-56,-41,-50,-50,-30,-67,-4,-39,-5,-33])
  line(ink,3,-56,-40,-30,-68,-1,-41)
  for(let j=0;j<7;j++){
   const x=-29+j*8.5,y=-70-j*3.4,fill=j%2?stripe[1]:stripe[0]
   g.beginPath();g.moveTo(x,y);g.lineTo(x+8.5,y-3.4)
   g.quadraticCurveTo(x+16,y+12,x+37,y+24.6)
   g.lineTo(x+28.5,y+28)
   g.quadraticCurveTo(x+9,y+17,x,y);g.closePath()
   finish(fill,.7)
   poly('#54193735',[x,y,x+8.5,y-3.4,x+16,y+7,x+8,y+10],0)
   line(j%2?sun:stripe[2],1.5,x+9,y+11,x+18,y+19,x+28,y+26)
   g.beginPath();g.moveTo(x+28.5,y+28);g.lineTo(x+37,y+24.6)
   g.lineTo(x+37,y+30.6);g.quadraticCurveTo(x+34,y+39,x+28.5,y+34)
   g.closePath();finish(j%2?'#dcaf73':stripe[3],.85)
  }
  line(ink,3,-30,-70,31,-94);line('#c27546',1.5,-30,-71,31,-95)
  line(beam,2,-49,-42,-4,-25)
  for(let i=0;i<4;i++){
   const x=-46+i*10,y=-41+i*3.8
   poly(i%2?stripe[0]:stripe[1],[x,y,x+9,y+3.5,x+4,y+10],.8)
  }
  oval('#67363b',-28,-40,10,10,1.4)
  oval('#eeb666',-28,-40,8.4)
  if(fruit){
   oval('#d74832',-28,-39,5,4.8)
   line('#527838',2,-28,-43,-25,-46)
  }else{
   box('#d9ebc6',-29.5,-46,3,5)
   oval('#418eaa',-28,-38,4.8,4.7)
   oval('#c1f9ed',-29,-39,1.2,1.2,0)
  }
  leaves(-44,6)
 }
 if(kind==='forge')forge()
 else if(kind==='tower')tower()
 else booth(kind==='market')
}

const cache=new Map()
export function streetSprite(o,angle=0,art){
 if(o.slice||!Object.hasOwn(profiles,o.kind))return null
 const flip=((o.r||0)+angle)&1,v=o.v||0
 const key=[o.kind,flip,v,o.tint].join('/')
 if(cache.has(key))return cache.get(key)
 const [width,height,origin,rx,ry]=profiles[o.kind]
 const dest=document.createElement('canvas')
 dest.width=width*2;dest.height=height*2
 const g=dest.getContext('2d')
 g.translate(width,origin*2);g.scale(flip?-2:2,2)
 draw(g,o.kind,v)
 // Hand-painted grain follows each surface's luminance. Record silhouettes
 // before contact shadows, which must never intercept a click on the ground.
 const image=g.getImageData(0,0,dest.width,dest.height),p=image.data
 const buf=new Uint8Array(width*height)
 const tint=o.tint&&[1,3,5].map(i=>parseInt(o.tint.slice(i,i+2),16)/170)
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue
  const x=(i/4)%dest.width,y=Math.floor(i/4/dest.width)
  if(p[i+3]>100)buf[(x>>1)+(y>>1)*width]=1
  const u=flip?dest.width-1-x:x
  const grain=(rand(u>>1,y>>1)-.5)*12+(rand(u>>3,y>>3)-.5)*9
  const lum=p[i]*.27+p[i+1]*.6+p[i+2]*.13
  for(let j=0;j<3;j++)p[i+j]=(tint?p[i+j]*.55+lum*tint[j]*.45:p[i+j])+grain
 }
 g.putImageData(image,0,0)
 g.globalCompositeOperation='destination-over'
 g.filter='blur(7px)'
 g.fillStyle='#271a3488'
 g.beginPath();g.ellipse(2,4,rx,ry,0,0,Math.PI*2);g.fill()
 const {w,d}=items[o.kind]
 const ax=width/2-(flip?d-w:w-d)*8,ay=origin-(w+d)*4
 const sprite={dest,width,height,buf,ax,ay,top:ay-6,sprite:true}
 if(cache.size>=32)cache.delete(cache.keys().next().value)
 cache.set(key,sprite)
 return sprite
}
