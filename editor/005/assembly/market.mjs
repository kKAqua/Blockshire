import district,{streetFrames,festivalTie,festivalPoles} from './district.mjs'
import {smithParts} from './smithy.mjs'
import {streetTree,growth} from './grove.mjs'
// BlockShire • market district. Material ramps run from contact shadow to lit edge.
// No raster textures or source pixels enter this geometry.
const dyes=s=>s.split(' ').map(v=>'#'+v)
const oak=dyes('2a1d32 42283b 593445 774443 945d4c b57857 ce9767 dfb77c')
const tile=dyes('29243f 38344e 41405d 48547a 566995 6884a9 86a5bf afcbd0')
const rock=dyes('322940 484058 605870 817585 958894 b4a394 d0bc9e e6d8b4')
const copper=dyes('492b41 703f3e a25d3c ba713b dc9749 f2bc61 ffdf90 fff5c2')
const iron=dyes('292438 43384c 4c4f64 68637a 898695 a6abb3 cbd6cd e1e3ce')
const malt=dyes('65343b 8d4740 aa5f40 c27945 d79954 e7b46b f8d393 fff1cb')
const crimson=dyes('4a2036 63243d 803046 9e4145 b74c4e d16c61 e69072 f8b890')
const teal=dyes('173047 1c414e 1e575d 2d6c71 388078 55a28c 80c4a0 b9dab4')
const grass=dyes('3c4b49 516647 667845 7c8d4d 94a252 a9b55a bac56e cfd181')
const soil=dyes('57404a 755046 895b47 976b50 a07959 ac8965 b39a79 c2ab83')
const gem=dyes('232446 283269 304694 3468bd 50a9df 7bd6eb b0f3ea eaffed')
const cloth=dyes('4a3544 7c5054 a16b61 b58e77 c8ae8f dfc8a4 f0deb9 fff2cf')
const night=dyes('17142e 241f40 2b2852 333567 424885 5a6ca7 798bba 9aaacf')
const flame=dyes('752841 9d3540 cb4937 e96937 f49441 ffc349 ffe782 fff3bc')
const ink=oak[0],TAU=Math.PI*2
function roll(seed){return ()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)}
// Local wall faces +Y. Slabs, roof shingles, crystal cuts, and ring blocks
// use closed solids; double-sided single quads would vanish when turned.
function loft(g,B,T,top,sides,bottom){
  g.face(B.slice().reverse(),bottom||sides[0]);g.face(T,top)
  for(let i=0;i<B.length;i++){const j=(i+1)%B.length;g.face([B[i],B[j],T[j],T[i]],sides[i%sides.length])}
}
function ring(x,y,z,r,n=8,a=0,ry=r){
  return Array.from({length:n},(_,i)=>[x+Math.cos(a+i*TAU/n)*r,y+Math.sin(a+i*TAU/n)*ry,z])
}
function cup(g,x,y,z,r1,r2,h,p,n=10){
  loft(g,ring(x,y,z,r1,n),ring(x,y,z+h,r2,n),p[5],[p[4],p[3],p[2],p[3],p[4],p[3],p[2],p[3],p[4],p[5]],p[1])
}
function ball(g,x,y,z,r,p,ry=1,h=1){
  let prev=ring(x,y,z-r*h,r*.38,8,0,r*.38*ry)
  for(const [level,radius,shade] of [[-.48,.86,2],[.22,1,3],[.76,.72,4],[1,.31,5]]){
    const cap=ring(x,y,z+level*r*h,r*radius,8,0,r*radius*ry)
    loft(g,prev,cap,p[6],[p[shade+1],p[shade],p[shade-1],p[shade],p[shade+1],p[shade],p[shade-1],p[shade]])
    prev=cap
  }
}
function plate(g,x,z,y,r,d,c,n=12){
  const side=(t)=>ring(x,z,t,r,n,Math.PI/n).map(([a,b,u])=>[a,u,b])
  loft(g,side(y),side(y+d),c,[ink,oak[2]],c)
}
function bracket(g,x,y,z,s=1){
  g.box(x-.65,y-.7,z-1,1.3,1.4,2,oak[2])
  g.beam([x,y,z],[x,y+4*s,z],1.3,oak[3])
  g.beam([x,y,z-3],[x,y+3*s,z],.85,oak[2])
}
function lamp(g,x,y,z,r=2){
  const h=2*r
  g.cyl(x,y,z,r*.84,h,flame[6],6)
  for(let j=0;j<4;j++){let a=TAU*j/4;g.box(x+Math.sin(a)*r*.84-.22,y+Math.cos(a)*r*.84-.22,z,.44,.44,h,oak[2])}
  g.cyl(x,y,z-.7,r,.8,iron[3],8);g.cyl(x,y,z+h,r+.3,.8,iron[3],8)
  cup(g,x,y,z+h+.8,r,.55,1.2,iron,6);g.cyl(x,y,z+h+2,.44,1.5,copper[5],6)
  g.glow(x,y,z+r,r*5,'#ffb542',.5)
}
function barrel(g,x,y,z,r=5,h=12){
  const bulge=r*1.08
  cup(g,x,y,z,r*.91,bulge,h*.4,oak)
  cup(g,x,y,z+h*.4,bulge,r*.91,h*.6,oak)
  for(const [q,d] of [[.06,.98],[.32,1.09],[.76,1.03],[.91,.97]])g.cyl(x,y,z+h*q,r*d,.85,iron[3],10)
  g.cyl(x,y,z+h,r*.9,.5,oak[2],10)
  g.cyl(x,y,z+h+.5,r*.77,.4,oak[5],10)
  for(let i=-1;i<=1;i++)g.box(x+i*r*.37-.2,y-.59*r,z+h+.9,.4,1.18*r,.18,oak[3])
}
function boxCrate(g,x,y,z,w=11,d=9,h=8){
  g.box(x-w/2,y-d/2,z,w,d,h,oak[3])
  for(let j of [-1,1]){
    for(let i of [-1,1])g.box(x+i*w/2-.64,y+j*d/2-.64,z,1.28,1.28,h+.9,oak[5])
    for(let f of [0,.45,.88]){
      g.box(x-w/2,y+j*d/2-.48,z+h*f,w,.96,1,oak[4])
      g.box(x+j*w/2-.48,y-d/2,z+h*f,.96,d,1,oak[4])
    }
    g.beam([x-w/2+1,y+j*(d/2+.5),z+1],[x+w/2-1,y+j*(d/2+.5),z+h-1],1.2,oak[5])
  }
  g.box(x-w/2+.5,y-d/2+.5,z+h,w-1,d-1,.3,oak[1])
}
function bunting(g,a,b,n,drop,s=3,secured=false){
  let rope=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t-drop*4*t*(1-t)]
  for(let j=0;j<n;j++){
    const t=(j+.5)/n,C=rope(t),A=rope(j/n),B=rope((j+1)/n),p=[teal,gem,crimson,copper,tile][j%5]
    g.beam(A,B,.54,oak[2])
    // The cloth follows the actual straight length of line between knots.
    const onLine=q=>A.map((value,i)=>value+q*(B[i]-value))
    const L=secured?onLine(.15):rope(t-.35/n),R=secured?onLine(.85):rope(t+.35/n)
    const tip=[C[0]-.5,C[1]+.8,C[2]-s*(.90+.18*(j%3))]
    const dx=(b[1]-a[1])*.32/Math.hypot(b[0]-a[0],b[1]-a[1]),dy=(a[0]-b[0])*.32/Math.hypot(b[0]-a[0],b[1]-a[1])
    const tri=[L,R,tip]
    loft(g,tri,tri.map(([u,v,z])=>[u+dx,v+dy,z]),p[5],[p[3],p[4],p[3]],p[4])
  }
}
function roof(g,W,D,H,p,seed,section=0){
  const rnd=roll(seed+100),w=W/2+5,d=D/2+6,bands=Math.ceil(d/4.9),len=d/bands,pitch=H/d
  const span=2*w/Math.ceil(2*w/8.8)
  for(const s of [-1,1]){
    const panel=(x1,x2,y1,y2,dz,th,color)=>{
      const P=[[x1,y1],[x2,y1],[x2,y2],[x1,y2]].map(([x,y])=>[x,y*s,H-y*pitch+dz])
      loft(g,P.map(([x,y,z])=>[x,y,z-th]),P,color,[p[1],p[2],p[1],p[2]],oak[2])
    }
    if(section===0){
    panel(-w,w,0,d,-.4,2,p[1])
    for(let i=bands-1;i>=0;i--){
      const row=i*len
      for(let u=-w-(i%2)*span*.5;u<w-.01;u+=span){
        const a=Math.max(u,-w),b=Math.min(u+span,w),j=rnd(),c=p[j<.17?3:j>.77?5:4],dz=.22+(bands-i)*.14
        panel(a+.36,b-.36,row,row+len-.34,dz,1.2,c)
        // Beveled, slightly projecting nose of the shingle.
        panel(a+1.31,b-1.31,row+len-.96,row+len-.04,dz+.11,1.05,c)
        if(j>.74)panel(a+1.05,b-1.05,row+.6,row+1.14,dz+.08,.45,p[6])
      }
    }
    }else if(section===1){
    g.box(-w-1,s*d-1.1,-3.7,2*w+2,2.2,3.3,oak[2])
    g.box(-w,s*(d+.3)-.9,-2.1,2*w,1.8,1.2,oak[4])
    for(let u=-w+3;u<w;u+=11)g.box(u-1,s*d-1.75,-5.5,2,3.5,2.4,oak[3])
    }
  }
  if(section!==2)return
  g.box(-w-2,-1.9,H-1.4,2*w+4,3.8,3.6,oak[3])
  for(let u=-w-1;u<w;u+=8)g.box(u,-2.12,H+.48,Math.min(7.77,w+2-u),4.24,2.12,oak[4])
}
function walls(g,W,D,H,two,seed){
  const rnd=roll(seed+131),w=W/2,d=D/2
  g.box(-w,-d,0,W,D,5,rock[2])
  g.box(-w,-d,4,W,D,H-4,oak[2])
  for(const s of [-1,1]){
    for(let i=0;i<Math.ceil(W/9);i++)g.box(-w+i*9,d*s-.95,.6,Math.min(8.72,W-i*9),1.9,3.6,rock[3+i%2])
    for(let i=0;i<Math.ceil(D/9);i++)g.box(w*s-.95,-d+i*9,.6,1.9,Math.min(8.72,D-i*9),3.6,rock[3+i%2])
    for(let k=0;k<=(two?1:0);k++){
      const base=5+k*33,L=k===0&&two?33:H-base
      for(const axis of [0,1]){
        const f=axis?d:w,m=axis?w:d
        const slat=(u,z,sz,t,h,c,off=0)=>{
          const v=s*(m+off)-t/2
          if(axis)g.box(v,u,z,t,sz,h,c)
          else g.box(u,v,z,sz,t,h,c)
        }
        for(let i=-f;i<f-.1;i+=5){
          const sz=Math.min(4.78, f-i),j=rnd()
          slat(i,base,sz,.98,L,two?(k===1?(axis&&i<0?(i< -30?cloth[3+(j>.68?1:0)]:j>.68?'#bb9b76':'#ad856e'):(j>.68?'#936b56':'#795348')):(j>.54?'#794446':'#673c41')):oak[3+(j>.54?1:0)])
          if(j>.5)slat(i+1.2,base+L*.31,.38,.27,L*(j*.48),oak[3],.6)
        }
        for(let i=0,n=Math.ceil(2*f/24);i<=n;i++)slat(-f+2*f*i/n-1.29,base-1,2.58,3.1,L+1,oak[2])
        for(let z of [base-1,base+L-3])slat(-f-1.5,z,f*2+3,3.3,3.2,oak[2])
        slat(-f,base+L-1.4,f*2,3.6,1,oak[4])
        if(k)for(let i of [-1,1]){
          const Q=(u,z)=>axis?[s*(m+1),u,z]:[u,s*(m+1),z]
          g.beam(Q(i*(f-1),base+3),Q(i*(f-17),base+L-4),2.5,oak[3])
        }
      }
    }
  }
}
function gable(g,W,D,H){
  const w=W/2,d=D/2
  const pts=[[-w,-d,-1],[-w,d,-1],[-w,0,H]]
  loft(g,pts,pts.map(([x,y,z])=>[-x,y,z]),oak[4],[oak[1],oak[2],oak[2]],oak[4])
  for(const x of [w,-w]){
    for(let i=-d+1;i<d;i+=5)g.box(x-.5,i-.3,0,1,.6,Math.max(.25,(d-Math.abs(i))*H/d),oak[2])
    g.box(x-1.3,-1.4,0,2.6,2.8,H,oak[2])
    for(const s of [-1,1]){
      g.beam([x,0,H+1],[x,s*(d+5),-3],3.1,oak[2])
      g.beam([x,0,1],[x,s*d*.49,H*.5],2,oak[2])
    }
  }
}
function portal(g,color){
  g.box(-9,0,0,18,1.4,24,oak[0])
  for(let i=-3;i<3;i++)g.box(i*2.5+.12,1.4,1,2.28,1.1,21,color[3+(i&1)])
  for(const s of [-1,1]){
    g.box(s*8.7-1.4,0,0,2.8,4,25,oak[2]);g.box(s*8.7-1.8,0,0,3.6,4.5,3.1,rock[4])
    for(const z of [5,18])g.box(s*5.4-2,2.45,z,4,1,1.4,iron[2])
  }
  g.box(-11,0,22,22,4.3,3.3,oak[3]);g.box(-11.6,0,24.6,23.2,4.55,1.3,oak[5])
  plate(g,4.9,10,2.4,1.4,1,copper[6],8)
  g.box(-9,0,0,18,4,1,rock[5])
}
function windowPane(g,fire,light){
  g.box(-9,0,0,18,2,16,oak[1])
  g.box(-7.5,2,1.5,15,.5,13,fire?crimson[1]:light?copper[5]:tile[2])
  if(fire)for(let i=-3;i<=3;i++){
    const h=3+((i+4)*7)%5
    g.box(i*2-1,2.5,1.5,1.95,.5,h,flame[3]);g.box(i*2-.8,3,1.5,1.55,.2,h*.65,flame[5])
  }
  for(let x of [-8,8])g.box(x-1,1,0,2,3,16,oak[3])
  for(const s of [-1,1])for(const k of [-8,0,8]){
    let a=Math.max(-6.4,k-6),b=Math.min(6.4,k+6)
    g.beam([a,3.64,8+s*(a-k)],[b,3.64,8+s*(b-k)],.9,iron[1])
  }
  g.box(-10.5,-.5,-1,21,5.5,2.5,oak[4])
  g.box(-10.5,0,15,21,4,2,oak[2])
  if(light||fire)g.glow(0,6,6,12,fire?'#f9843b':'#ffdb81',.26)
}
function hanging(g,p,W=28,depth=13){
  const n=p===crimson?5:p===tile?8:p===teal?5:Math.round(W/5),w=W/n,d=depth/4
  for(let i=0;i<n;i++){
    const c=p===tile?i===0||i===7?'#8095b7':i===1||i===6?'#6e80aa':'#556f9d':p===crimson?i%2?'#bba0a8':'#a04448':p===teal?i%2?'#907557':'#803f4b':i%2===0?p[4]:p===copper?oak[3]:cloth[5],a=i*w-W/2
    for(let j=0;j<4;j++){
      let strip=[[a,j*d,-.4*j*j],[a+w,j*d,-.4*j*j],[a+w,(j+1)*d,-.4*(j+1)**2],[a,(j+1)*d,-.4*(j+1)**2]]
      loft(g,strip.map(([x,y,z])=>[x,y,z-.85]),strip,c,[oak[2],c,c,c])
    }
    g.box(a,depth-.7,-9.5,w,.85,3.1,c)
    g.box(a+.7,depth-.7,-10.4,w-1.4,.85,1,c)
  }
  for(let s of [-1,1])g.beam([s*(W/2-1.5),0,-13],[s*(W/2-1.5),depth-.5,-7],1.3,oak[3])
}
function festivalLine(g,a,b,n,d,sz,short=false){
   const knot=short?b:festivalTie(b,a).knot
   bunting(g,a,knot,n,short?d:d+6,sz,true)
   // Set the stake into soil beneath the grass layers. The inner end
   // of each gate rope has a bronze ferrule on the existing lamp stem.
   g.cyl(a[0],a[1],-1,1,a[2]+4,a===festivalPoles.westFlag?oak[3]:oak[4],8)
   g.cyl(a[0],a[1],a[2],1.62,1.2,cloth[4],8)
   if(short)g.cyl(b[0],b[1],b[2]-.5,1.17,1.02,copper[3],8)
}
function shrineBlade(g,s){
  const stages=s===1?[[0,12,9.2],[7,12,9],[21,11.6,8.3],[30,12.6,7],[44,11.4,6.4],[59,10,5.5],[62,9.6,4.7]]:[[0,12,8.8],[8,12,9.1],[21,11,7.9],[31,12,7.2],[42,11.4,6.4],[52,10,5.7],[54,9.4,4.7]]
  const layer=([z,x,r])=>ring(x*s,-x*s,z,r*1.42,8,Math.PI/8,r*1.42)
  for(let i=1;i<stages.length;i++){
    const p=[i<3?'#536194':'#728ac3',i<3?'#3d4773':'#5b76ad',i<3?'#495887':'#738ec3','#6e86b6','#6076a4','#465b8c','#4c5886','#5a76ac']
    const top=layer(stages[i]),base=layer(stages[i-1])
    // Each ring is homothetic so side faces remain planar under the lean.
    loft(g,base,top,i===stages.length-1?'#b3d6db':'#7696bf',p)
  }
  g.beam([s*4,-s*4,5],[s*5,-s*5,24],1.3,'#98d5cf')
}
function heart(g){
  ball(g,0,0,0,5.2,gem,1,.97)
  g.box(-2,2.1,1.6,2.5,2.5,2.1,gem[7])
  // Vertical hoop facing the diagonal approach to the ceremonial lawn.
  const point=t=>[Math.cos(t)*5.2,Math.cos(t)*-5.2,Math.sin(t)*7.6]
  for(let i=0;i<16;i++)g.beam(point(i*TAU/16),point((i+1)*TAU/16),1.65,i<8?gem[7]:gem[6])
  g.glow(3,3,2.8,15,'#90ddf4',.41)
}
function stones(g,idx=0){
  const n=32,a=idx*TAU/n-Math.PI/32,b=a+TAU/n-.012
  const slab=(r,R,z)=>[[r,a],[R,a],[R,b],[r,b]].map(([r,th])=>[r*Math.cos(th),r*Math.sin(th),z])
  loft(g,slab(43.8,50.2,0),slab(43.8,50.2,3.9),rock[4],[rock[3],rock[3],rock[3],rock[2]])
  loft(g,slab(43.8,50.2,3.9),slab(44.25,49.75,4.65),['#bca980','#c2ae85','#b9a782','#c1ae8a'][idx%4],['#a49479','#a79576','#a49479','#ad9f7c'])
}
function flower(g,x,y,z,i){
  const col=[cloth[7],crimson[6],cloth[7],copper[6]][i%4]
  g.box(x-.55,y-.5,z,1.1,1,1.24,grass[2])
  g.box(x-1.1,y-.4,z+1,2.2,.8,.77,col);g.box(x-.4,y-1.1,z+1,.8,2.2,.77,col)
  g.box(x-.32,y-.32,z+1.77,.64,.64,.34,copper[5])
}
function lawn(g,seed,r=57){
  const rand=roll(seed+177),n=32
  const side=[grass[3],grass[4],grass[3]]
  // Grass shelves have the same dark lower edge as independent terrain tiles.
  g.cyl(0,0,-.9,r,1.62,[grass[4],grass[3],grass[3]],n)
  g.cyl(0,0,.72,r-4,.26,r===65?'#93ab4f':'#97a857',n)
  for(let j=0;j<n;j++){
    const a=TAU*j/n,radius=r-3+rand()*3,x=radius*Math.cos(a),y=radius*Math.sin(a)
    g.cyl(x,y,-.55,3+rand()*5,1.48+rand()*.07,[j%4?'#91a254':grass[4],...side.slice(0,2)],8)
    for(let i=0;i<2;i++){
      let d=4+rand()*4,u=x+Math.cos(a)*d,v=y+Math.sin(a)*d
      g.cyl(u,v,-.23,rand()*2.3+.65,.5+rand()*.33,grass[i+3],6)
    }
    if(j%3===0)flower(g,x,y,.98,j)
    if(j%2===0){for(let i=-1;i<2;i++){let tx=x+i*1.45,ty=y-i*.37;g.box(tx,ty,.81,.9,.75,i===0?1.95:1.23,grass[i===1?3:6])}}
  }
  for(let j=0;j<20;j++){
    const a=rand()*TAU,b=(.38+rand()*.51)*r,x=Math.cos(a)*b,y=Math.sin(a)*b
    g.box(x,y,.99,1.4+rand()*3.4,1.3,.27,grass[j%2?4:6])
  }
}
function wildflowers(g,seed){
  const rand=roll(seed+97)
  for(let i=0;i<21;i++){
    const a=rand()*TAU,r=rand()*8+.5,x=Math.cos(a)*r,y=Math.sin(a)*r
    if(i%3)flower(g,x,y,0,i)
    else {g.box(x,y,0,.7,.7,2,grass[3]);g.box(x-.9,y+.2,0,.77,.7,1.33,grass[6])}
  }
}
// The hearth opening faces the centre of the square along the diagonal.
function hearth(base){
  const rot=([x,y,z])=>[(x+y)*Math.SQRT1_2,(y-x)*Math.SQRT1_2,z]
  const g={
    face:(points,c)=>base.face(points.map(rot),c),
    cyl:(x,y,z,...args)=>base.cyl(...rot([x,y,z]),...args),
    glow:(x,y,z,...args)=>base.glow(...rot([x,y,z]),...args),
    box:(x,y,z,w,d,h,c)=>{
      const loop=t=>[[x,y,t],[x+w,y,t],[x+w,y+d,t],[x,y+d,t]].map(rot)
      loft(base,loop(z),loop(z+h),c,[c])
    }
  }
  const n=16
  g.cyl(0,0,0,22,3.2,rock[2],n)
  g.cyl(0,0,1,18,15,rock[1],n)
  for(let j=0;j<4;j++)for(let i=0;i<n;i++){
    const a=(i+j%2*.5)*TAU/n-TAU/n*.5,b=a+TAU/n-.017
    if(Math.sin((a+b)/2)>.73&&j<3)continue
    const layer=(h,r)=>[[r-3,a],[r,a],[r,b],[r-3,b]].map(([u,v])=>[u*Math.cos(v),u*Math.sin(v),h])
    const r=22-j*1.05
    loft(g,layer(j*4.8,r),layer(j*4.8+4.55,r-.6),rock[3],[rock[2],['#63586c','#777886'][(i*3+j)%2],rock[2],rock[2]])
  }
  g.box(-12,15,1,24,5,12,rock[0])
  for(let i=-6;i<=6;i++){
    let x=i*1.75,y=20+.4*Math.cos(i),z=1
    const h=4+Math.ceil(2.5*Math.cos(.35*i))+((i+11)*7)%4
    g.box(x-1,y-2,z,2,4,h,flame[2]);g.box(x-1,y,z+1,1.7,2.9,h*.7,flame[4]);g.box(x-.75,y+1.1,z+1,1.5,2.3,2+Math.abs(i%3),flame[5])
  }
  for(let i=0;i<11;i++){
    let a=Math.PI*(i+.5)/11
    g.box(13*Math.cos(a)-2.2,18,1+Math.sin(a)*13.5,4.4,5.2,3.7,rock[i%2?3:4])
  }
  g.cyl(0,0,18.5,19,2.5,oak[3],12);g.cyl(0,0,21,17.5,1.5,oak[5],12)
  cup(g,0,0,22,15,9,11,rock,12)
  g.glow(0,24,6,22,'#f7782b',.43)
}
function stack(g){
  for(let j=0;j<6;j++){
    g.box(-7,-6,j*4,14,12,3.9,rock[2])
    for(let s of [-1,1]){
      const m=6+j%2*3
      for(let [a,b] of [[-7,-7+m],[-7+m,7]])g.box(a,6*s-.4,j*4,b-a-.3,.8,3.78,rock[3+(j+Math.abs(a))%2])
      g.box(7*s-.42,-6,j*4,.84,12,3.78,rock[3+(j%2)])
    }
  }
  for(let s of [-1,1]){g.box(-8,5*s-1.7,24,16,3.4,3.3,rock[4]);g.box(6.5*s-1.5,-3.5,24,3,7,3.3,rock[4])}
  g.box(-6,-4,23.9,12,8,.2,ink)
}
function signMug(g){
  for(let s of [-1,1])g.beam([9*s,0,0],[9*s,10,8],2.5,oak[3])
  for(let i=0;i<5;i++)g.box(-16,i*3,7,32,2.9,2.4,oak[i%2?4:5])
  g.box(-16,14.3,6,32,1.7,3.5,oak[2])
  bunting(g,[-15,16,8],[15,16,8],7,1.2,3)
  cup(g,0,8,9,8,9.5,15,dyes('2a1d32 42283b 593445 a26752 a26752 a26752 ce9767 dfb77c'),12)
  for(const h of [10,20.5,23])g.cyl(0,8,h,h===10?8.6:9.8,1.6,[iron[3],iron[3],iron[3]],12)
  for(let j=-3;j<=3;j++){
    const a=j*Math.PI/6
    g.beam([9*Math.sin(a),8+9*Math.cos(a),11],[9.5*Math.sin(a),8+9.5*Math.cos(a),21],.68,oak[4])
  }
  for(let [a,b] of [[[8,9,21],[14,9,21]],[[14,9,21],[14,9,13]],[[14,9,13],[8,9,13]]])g.beam(a,b,2.6,crimson[4])
  for(let [x,y,z,r] of [[0,7,25,7],[-5,9,25,5.2],[5,10,25,6],[0,14,25,5],[-3,7,29,4.5],[4,5,28,4],[2,16,22,2.6],[-4,16,23,2]])ball(g,x,y,z,r,cloth,1,.8)
}
function loaves(g,x,y,z,i){
  ball(g,x,y,z+1.6,2.3,dyes('493040 643845 824746 925745 ad6e4a bd8854 d89a62 ffcd94'),1.43,.8)
  for(let k=-1;k<2;k++)g.box(x-1.1,y+k*1.34-.22,z+3.12,2.2,.45,.25,i%2?malt[4]:malt[3])
}
function display(g,kind){
  g.box(-19,-6,1,38,12,10,oak[2])
  for(let s of [-1,1]){
    g.box(-19,6*s-.5,1,38,1,1.45,oak[4])
    for(let j=-18;j<18;j+=6)g.box(j,6*s-.48,2.6,5.8,1,7.9,oak[3+(j%4?1:0)])
    for(let x of [-19,19])g.box(x-1,6*s-1,0,2,2,12.5,oak[3])
  }
  for(let i=-2;i<2;i++)g.box(-20,i*3.6,11,40,3.48,1.7,oak[i%2?5:4])
  const color=[crimson,oak,oak,tile][kind]
  g.box(-12,-7.2,12.7,24,14.7,.52,color[4]);g.box(-12,7,4,24,.6,9,kind===1?oak[5]:color[3])
  for(const x of [-11.5,11])g.box(x,7.58,4,.62,.23,9,copper[5])
  if(kind===0){
    for(let i=0;i<3;i++){
      const x=-12+i*7,y=-3+2*i
      g.beam([x-2,y,14],[x+3,y+5,14],1.7,iron[i+4])
      g.beam([x-4,y-2,14],[x-2,y,14],1.3,oak[2])
      g.beam([x-3.6,y+1.6,14],[x-.4,y-1.6,14],1,copper[5])
    }
    g.cyl(14,0,13.3,4,1.6,copper[4],12);g.cyl(14,0,14.9,3.3,1,iron[4],12);g.cyl(14,0,15.9,1.1,1.1,copper[5],8)
  }else if(kind===1){
    for(let i=0;i<5;i++){
      let x=-15+i*7.5,y=i%2?2:-2,p=[gem,crimson,teal,tile,copper][i]
      g.cyl(x,y,13.2,3,1.2,copper[5],8);cup(g,x,y,14.4,1.2,2.5,2.1,p,6);cup(g,x,y,16.5,2.5,.65,2.1,p,6)
    }
  }else if(kind===2){
    for(let i=-2;i<=2;i++)for(let j of [-1,1])loaves(g,i*6.5,j*3.1,13.1,i+j)
    for(let i=-1;i<=1;i++)loaves(g,i*6-2,0,16.2,i)
  }else for(let i=-2;i<=2;i++){
    let x=i*6.6
    ball(g,x,-1,14.7,1.9,teal,2.2,.65)
    g.box(x-1.65,2,14,3.3,2.35,1.2,tile[5]);g.box(x-.8,-4.5,15,.7,.7,.56,ink)
  }
}
function tree(g,seed){
 const rand=roll(seed+234)
 g.cyl(0,0,0,4,33,oak[3],8)
 for(let i=0;i<7;i++){
   let a=i*TAU/7,x=Math.sin(a),y=Math.cos(a)
   g.beam([0,0,4],[x*8,y*8,1],2.6,oak[3])
   g.beam([0,0,16],[x*12,y*12,29],2.4,oak[3])
 }
 const green=dyes('152038 183344 19484f 1e5b56 267459 378862 4c995d 75aa64')
 for(let i=0;i<9;i++){
   const a=i*TAU/8,d=i===8?0:10+rand()*4
   const x=Math.cos(a)*d,y=Math.sin(a)*d,r=i===8?17:10+rand()*4,h=i===8?44:31+rand()*5
   cup(g,x,y,h-r*.77,r*.62,r,r*.68,green,8);cup(g,x,y,h-r*.09,r,r*.59,r*.69,green,8)
   for(let k=-1;k<2;k++){
     let u=x+Math.cos(k*2+a)*r*.58,v=y+Math.sin(k*2+a)*r*.58
     g.cyl(u,v,h+r*.46,3+rand()*2.6,2.2+rand()*2,green[k===1?5:4],6)
     if(k!==0)for(let j=0;j<3;j++)g.cyl(u-2+j*2.2,v+j%2,h+r*.46+1.9,1.7+j*.36,1.8+j*.48,green[5+j%2],6)
   }
 }
}
function menu(g){
 for(const s of [-1,1])for(let k of [-1,1])g.beam([k*6,s*5,0],[k*6,0,17],1.45,oak[3])
 for(const s of [-1,1]){
   for(let j=0;j<6;j++)g.box(-6,s*(4.2-j*.64)-.8,4+j*2.13,12,1.6,2.5,cloth[5])
   for(let j=0;j<4;j++)g.box(-4,s*(4.5-j*.76)-.7,5.4+j*2.5,8-(j%3),1.4,.75,oak[4])
 }
 g.box(-8,-1,15,16,2,2,oak[3])
 g.box(-7,-2.6,16,14,5.2,6.5,oak[4])
 for(let x of [-7.5,7.5]){g.box(x-.51,-2.1,17,1.02,4.2,4.5,oak[5]);g.box(x-.56,-1.4,18,1.1,2.8,1.6,oak[3])}
 for(let x of [-6,-3.5,3.5,6])g.box(x-.48,-3,15.8,.96,6,7.1,iron[3])
}
function shield(g,x,y,z,r,p){
 plate(g,x,z,y,r,1.4,iron[3])
 plate(g,x,z,y+1.4,r*.84,.5,p[4])
 plate(g,x,z,y+1.9,r*.55,.54,iron[2])
 plate(g,x,z,y+2.44,r*.33,.55,copper[5],8)
}
// Corner fronts use a diagonal wall frame. All its solids rotate about the same vertical.
function diagonal(g){
 const pt=([x,y,z])=>[(x+y)*Math.SQRT1_2,(y-x)*Math.SQRT1_2,z]
 return {
   face:(a,c)=>g.face(a.map(pt),c),
   beam:(a,b,d,c)=>{g.section?.('梁材');g.beam(pt(a),pt(b),d,c)},
   cyl:(x,y,z,...args)=>{g.section?.('柱体');g.cyl(...pt([x,y,z]),...args)},
   glow:(x,y,z,...args)=>g.glow(...pt([x,y,z]),...args),
   box(x,y,z,w,d,h,c){
     g.section?.('斜向板材')
     const row=t=>[[x,y,t],[x+w,y,t],[x+w,y+d,t],[x,y+d,t]].map(pt)
     loft(g,row(z),row(z+h),c,[c])
   }
 }
}
function pouchSign(g){
 for(let s of [-1,1])g.cyl(18*s,0,0,.83,16,oak[4],6)
 g.box(-17,0,0,34,1.6,13.7,'#e89b47')
 g.box(-16.7,1.6,.65,33.4,.42,12.3,'#ffbd5e')
 plate(g,0,5,2.1,4.3,.73,'#a05040',9)
 g.box(-3,2.2,9.5,6,.56,2,'#9d493d')
 g.beam([-2,3,8.6],[3,3,9.6],1.1,copper[6])
 for(let x of [-13,-8,8,13]){
   let h=Math.abs(x)===8?9.4:5
   for(let a=0;a<3;a++){
     let u=Math.cos(a*Math.PI/3)*1.9,v=Math.sin(a*Math.PI/3)*1.9
     g.beam([x-u,2.3,h-v],[x+u,2.3,h+v],.68,oak[4])
   }
 }
}
function silk(g){
 for(let i=-2;i<2;i++){
   g.box(i*11,0,-3,10.8,8,3,'#d4c4ba')
   g.beam([11*i,8,-1.5],[11*i+10.8,8,-1.5],6,'#dfd1c4')
 }
 for(let i=-2;i<=2;i++)g.box(11*i-.5,0,-4.7,1.25,11,6.3,oak[4])
 for(let s of [-1,1]){
   let x=s*20
   g.beam([x,7,-2],[x,15,-6],2.2,iron[5])
   g.beam([x,15,-6],[x,20,-21],2.2,iron[5])
 }
}

function crests(g,kind){
  g.box(-12,0,0,24,1.75,11,oak[2]);g.box(-12.7,-.5,0,25.4,2.8,1.5,oak[4])
  if(kind===0)for(let i of [-1,1])shield(g,i*6,1.7,6,5.5,tile)
  if(kind===1){
    g.box(-11,1.76,.9,22,.62,9.52,copper[6])
    plate(g,0,5,2.5,4,1,oak[4],8)
    g.box(-2,2.45,8,4,1.12,2,oak[3])
    for(let s of [-1,1])g.box(s*7-1,2.4,4.5,2,1,2,crimson[3])
  }
  if(kind===2){
    ball(g,0,3,5.6,4.1,malt,1.1,.8)
    for(let k of [-1,1])g.beam([k*3,6,5],[k*2,6,7],.7,cloth[6])
    for(let i of [-1,1])g.box(i*8-1,1.8,5,2,1,2,copper[6])
  }
  if(kind===3){
    plate(g,1,5.75,2,4.2,1,teal[5],8)
    g.box(-4,2,3,8,1,5,teal[5]);g.box(3,3,6,1,1,1,ink)
    g.beam([-4,2.7,5],[-8,2.7,8],1.9,teal[4]);g.beam([-4,2.7,5],[-8,2.7,3],1.9,teal[4])
  }
}
function lantern(g){
  g.cyl(0,0,0,3.4,2,oak[3],8)
  cup(g,0,0,1,4,6,3,flame);g.cyl(0,0,4,6,6,flame[5],10);cup(g,0,0,10,6,4,3,flame)
  for(let [h,r] of [[1,4.2],[4,6.12],[7,6.12],[10,6.12],[13,4.2]])g.cyl(0,0,h,r,.52,h===1||h===13?oak[3]:flame[3],10)
  g.cyl(0,0,13.5,2.7,.6,flame[7],8)
  g.glow(4.3,4.3,12,31.4,'#f85419',.64);g.glow(4,4,5,5.6,'#ffb43a',1.32)
}
function candle(g,h=5,r=1.4){
  g.cyl(0,0,0,r+.6,.94,cloth[5],8);g.cyl(0,0,.5,r,h,cloth[7],8)
  g.cyl(0,0,h+.5,.25,.94,ink,5)
  cup(g,0,0,h+1,.97,.15,3,flame,6)
  g.glow(0,0,h+1,12,'#ffb94b',.54)
  g.glow(0,0,h+1,55,'#ffbd4a',.19)
}
function portico(g,solid=false){
  for(let j=0;j<5;j++)g.box(-15,2*j,0,30,1.92,1.77,oak[j%2?4:5])
  for(let s of [-1,1]){
    g.beam([s*13,.5,-8],[s*13,8,0],2.3,oak[2])
    g.box(s*13-1.1,7,0,2.2,2.2,9.5,oak[3])
    g.box(s*13-1.1,0,7.5,2.2,9.5,1.6,oak[3])
  }
  for(let k=-2;k<=2;k++){
    const w=solid?5.22:1.36
    g.box(k*(solid?5.4:4.6)-w/2,7.5,1.7,w,1.6,6.3,oak[solid?2:3])
  }
  g.box(-15,7,7.6,30,2.7,2,oak[4]);g.box(-15,7,-.5,30,3,2.2,oak[2])
}
function arch(g){
  g.box(-11,0,0,22,1.5,13,oak[0]);plate(g,0,13,0,11,1.5,oak[0],16)
  for(let s of [-1,1])g.box(s*11-1.1,.5,0,2.2,3,14,oak[3])
  for(let i=0;i<10;i++){
    const end=t=>[11*Math.cos(Math.PI*t/10),2,13+11*Math.sin(Math.PI*t/10)]
    g.beam(end(i),end(i+1),2.8,i%2?oak[2]:oak[3])
  }
  g.box(-1.8,1.5,7,3.6,1,6,copper[4]);lamp(g,6,3,3,1.34)
}
function siding(g,p){
  g.box(-5.5,0,0,11,1.4,20,p[4])
  g.box(-6.5,-.5,19,13,2.5,2,oak[2])
  g.box(-3.7,1.4,.4,7.4,.3,19,cloth[5])
  g.box(-2.2,1.7,1,4.4,.3,18,p[4])
  for(let k=0;k<4;k++)g.box(-5+k,.05,-k-1,10-2*k,1.4,1,p[4])
}
function chimneyCap(g){
  g.box(-6,-6,0,12,12,13,rock[3])
  for(let s of [-1,1]){g.box(-7,5*s-2,12,14,4,3.5,rock[4]);g.box(5*s-2,-4,12,4,8,3.5,rock[4])}
  g.box(-3.25,-3.25,13,6.5,6.5,.3,ink)
}
const blueTiles=dyes('302641 3f3651 4d5069 51769d 658eae 7496b2 8fb6ca a5cbdc')
const structures=[
 ['inn','双层酒馆',105,68,76,29,blueTiles],['smith','铁匠工坊',92,58,46,25,blueTiles],
 ['bread','烘焙铺',95,65,46,28,['#2e263c','#332c44','#403551','#474363','#58597d','#636588','#7978a0']],
 ['goods','杂货铺',73,53,41,22,dyes('29243f 38344e 41405d 49537b 5e7195 6984a2 86a5bf afcbd0')]
]
function workingFronts(reg){
  reg('tavernBalcony','酒馆 · 架空连廊和分跨栏板','街屋木构',world=>{
    const g=diagonal(world)
    for(let j=0;j<5;j++)g.box(-16,2.15*j,0,32,2.18,1.76,oak[3+j%2])
    for(const x of [-13.3,0,13.3]){
      g.beam([x,-.8,-7.4],[x,8.74,-.59],2.42,oak[2])
      g.box(x-1.16,-.77,-1.76,2.32,11.57,2.02,oak[2])
    }
    for(let i=-3;i<=3;i++){
      const x=i*4.35
      g.box(x-2.13,8.44,1.36,4.26,1.66,6.16,i%3?'#68404a':'#72444a')
      g.box(x-1.93,10.04,1.17,.6,.55,6.25,oak[2])
    }
    for(const x of [-14.26,14.26]){
      g.box(x-1.06,8.55,1.58,2.12,2.22,8.02,oak[2])
      g.box(x-1,-.85,7.2,2,11.5,1.89,oak[3])
      g.box(x-1.37,8.27,8.91,2.74,2.76,1.4,oak[4])
    }
    g.box(-16,8.11,7.14,32,3.24,1.91,'#764b48')
    g.box(-16,11.04,8.63,32,.46,.52,'#986254')
    g.box(-16,7.74,-.56,32,3.09,2.27,oak[2])
  })
  reg('buskerCase','街角 · 开盖乐器箱与赏钱杯','集市陈设',world=>{
    const g=diagonal(world)
    g.box(-6,-2,0,12,4,1.89,oak[2])
    g.box(-5.38,-1.52,1.87,10.76,3.01,.24,'#615245')
    g.beam([-5.89,-1.87,1.7],[5.89,-1.87,1.7],1.2,oak[4])
    for(const x of [-5,5])g.beam([x,-1.75,1.57],[x,-3.42,4.03],.83,iron[2])
    g.beam([-6,-3,3.64],[6,-3,3.64],2.14,oak[3])
    g.cyl(7.53,0,0,1.57,3.12,copper[4],8)
    g.cyl(7.53,0,3.11,1.22,.18,copper[2],8)
    for(let j=0;j<3;j++)g.cyl(4*j-3,.44,2.11,.7,.23,copper[6],7)
  })

  reg('tavernEntry','双层酒馆 · 对开门与红砖门厅','门窗灯饰',g=>{
    g.section?.('门厅地砖')
    g.box(-8,-9,-.17,16,12,.39,'#743839')
    for(let j=0;j<3;j++)for(let i=0;i<4;i++)g.box(-7.9+i*3.97,-8+j*3,.22,3.91,2.91,.09,j===1?crimson[4]:'#9b452e')
    g.section?.('门框与内开扇')
    for(const s of [-1,1]){
      g.box(s*8.7-1.4,-1,0,2.8,4,24,oak[2])
      g.box(s*7.3-.47,-7.4,.23,.94,7.48,21.66,oak[3])
      for(const h of [4.8,16.3])g.box(s*7.3-.66,-7,h,1.32,6.8,.77,iron[2])
      g.box(s*9-1.75,0,0,3.5,4.6,3.14,rock[4])
    }
    g.box(-11,0,22,22,4.32,3.3,oak[3])
    g.box(-11.4,0,24.5,22.8,4.42,1,oak[4])
    g.glow(0,-4,6,15,'#e25d27',.14)
  })
  reg('curioCase','宝物摊 · 斜撑陈列台','集市陈设',g=>{
    g.section?.('四脚柜与承枋')
    for(const x of [-18,18])for(const y of [-5,5])g.box(x-1,y-1,0,2,2,12.2,oak[2])
    for(let j=0;j<7;j++)g.box(-18.7+j*5.36,5,.4,5.24,1.8,10.87,j%2?'#97634f':'#805344')
    for(const s of [-1,1])g.box(s*18-1,-6,.3,2,12,10.85,oak[3])
    g.box(-20,5,10.8,40,1.8,1.5,oak[3])
    for(let i=0;i<4;i++)g.box(-20,-7+i*3.57,11.1,40,3.46,2.1,i%2?'#ae7752':'#b9805b')
    g.section?.('首饰托盘')
    for(let i=-2;i<3;i++){
      const x=i*7.48,y=i%2?-1:2
      g.cyl(x,y,13.2,2.93,.74,copper[5],8)
      g.cyl(x,y,13.94,2.47,.44,oak[2],8)
      const p=[tile,crimson,gem,teal,copper][i+2]
      cup(g,x,y,14.36,1.42,2.31,1.73,p,7)
      cup(g,x,y,16.09,2.31,.85,1.67,p,7)
      g.cyl(x-.47,y+.45,17.7,.55,.42,cloth[7],6)
    }
  })
  reg('stallDisplay','宝物摊 · 外挑货板与面具','集市陈设',g=>{
    g.section?.('挑台榫与斜撑')
    for(const x of [-16,0,16]){
      g.beam([x,4,11.34],[x,15,11.34],1.57,oak[2])
      g.beam([x,6,4],[x,13,11.34],1.62,oak[3])
    }
    for(let j=0;j<3;j++)g.box(-20,7+j*2.78,11.94,40,2.68,1.24,j===2?'#a8724e':'#bb885b')
    g.section?.('白瓷猫面具')
    const x=-8
    ball(g,x,12.1,15.42,3.45,[cloth[5],cloth[6],cloth[7],cloth[7],cloth[7],cloth[7],cloth[7],cloth[7]],.56,.71)
    for(const s of [-1,1]){
      const a=x+s*2.24
      loft(g,ring(a,12.1,16.6,1.21,4),ring(a+s*.53,12,19.8,.16,4),cloth[7],[cloth[5],cloth[6],cloth[7],cloth[5]])
      g.beam([x+s*.81,13.9,15.68],[x+s*1.99,13.56,16.35],.56,ink)
    }
    g.cyl(x,13.79,14.92,.38,.64,crimson[3],5)
    g.section?.('琉璃瓶与铜盒')
    for(const [a,y,q] of [[-16,11,tile],[12,10,teal],[16,12,tile]]){
      cup(g,a,y,13.18,1.04,1.54,1.84,q,7)
      cup(g,a,y,15,1.54,.65,1.02,q,7)
      g.cyl(a,y,16,.66,1.43,q[4],7)
      g.cyl(a,y,17.35,.81,.66,copper[4],7)
    }
    g.box(-.7,10.2,13.18,4.92,3.11,1.11,copper[4])
    g.box(-.45,10.46,14.29,4.42,2.58,.68,cloth[4])
  })
  reg('quayBaskets','南巷货亭 · 箩筐和布袋','集市陈设',world=>{
    const g=diagonal(world)
    for(const [u,v,p] of [[-5,16,teal],[6,17,crimson],[12,7,copper]]){
      cup(g,u,v,0,2.55,3.35,5,oak,9)
      g.cyl(u,v,4.52,3.56,.95,oak[2],9)
      for(const j of [-1,1])ball(g,u+j*1.41,v,5.6,1.64,p)
    }
    g.beam([8,10,26],[10.3,11,26],1.18,oak[2])
    for(const u of [9.4,12.1]){
      const p=u<10?teal:copper
      g.beam([9,11,26],[u,13,21],.57,oak[4])
      cup(g,u,13,14,1.44,2,3.6,p)
      cup(g,u,13,17.6,2,.64,3.4,p)
    }
  })


  reg('passThrough','面包房 · 出炉窗口与翻板','门窗灯饰',g=>{
    g.section?.('柜窗内侧搁板')
    g.box(-15.6,-8,-1.3,31.2,13,1.77,oak[4])
    g.box(-15,-8.35,.45,30,1.24,15.91,oak[1])
    for(const s of [-1,1]){
      g.box(s*14.8-1,-1.75,0,2,3.72,17.1,oak[2])
      g.beam([s*13,0,-6.1],[s*13,4.1,-1.37],1.36,oak[3])
    }
    for(let i=-1;i<=1;i++)loaves(g,i*6,-3,.47,i+1)
    g.section?.('柜窗翻板与斜撑')
    g.box(-15.6,0,16.3,31.2,8.6,1.45,oak[3])
    for(const x of [-13,13])g.beam([x,.24,9],[x,6,16.4],.88,iron[3])
  })
  reg('innCurtain','双层酒馆 · 蓝帘与分幅门楣','门窗灯饰',g=>{
    g.section?.('门楣与挂钩')
    g.beam([-11.5,5.36,22.2],[11.5,5.36,22.2],1.16,oak[2])
    for(const x of [-10,10])g.beam([x,1,21],[x,5.4,22.2],1.1,iron[2])
    for(let i=0;i<7;i++){
      g.section?.('帘幅')
      const x=-9.45+i*2.7,z=16.44+(i%3)*.57
      const edge=y=>[[x,y,22],[x+2.66,y,22],[x+2.66,y+.82,z],[x+1.28,y+1.12,z-1.63],[x,y+.82,z]]
      loft(g,edge(5.13),edge(5.74),['#395488','#4674a5','#4c7bad'][i%3],[tile[3]])
      g.beam([x,6.62,z],[x+1.28,6.74,z-1.63],.36,tile[6])
    }
  })
  reg('innGallery','双层酒馆 · 转角柱廊与围板','街屋木构',world=>{
    const g=diagonal(world)
    // Two external columns carry the balcony instead of a solid prism.
    for(const s of [-1,1]){
      const u=14*s
      g.box(u-2,0,0,4,6,5,rock[2])
      g.box(u-1.58,1.55,5,3.16,3.16,60,oak[2])
      g.box(u-1.12,4.6,7,2.24,.22,55,oak[3])
      for(const z of [5,34,39,60])g.box(u-2.1,1.16,z,4.2,4.16,1.77,oak[3])
      // Each return wall is fitted behind the post and stops at the facade.
      for(let i=0;i<4;i++)g.box(u-1.17,-14+4.02*i,3.2,2.34,3.95,58,oak[3+i%2])
      g.beam([u,-9,56],[u,3.1,65],2.74,oak[2])
    }
    for(const z of [0,34.68,60.5])g.box(-16,-14,z,32,20.1,3.37,oak[2])
    for(const z of [3.37,38.05])g.box(-14,-10,z,28,15,1.39,oak[4])
    for(let j=0;j<3;j++)g.box(-11,-7+j*3.08,39.44+j*1.72,22,3.14,1.78,oak[3])
    for(const x of [-12,12])g.beam([x,0,36],[x,8,43],2.44,oak[2])
    for(const [z,h] of [[4,6],[30,5],[38,5.2],[61,5]])g.box(-14,1,z,28,2,h,oak[3])
    for(const s of [-1,1])g.box(s<0?-14:10.6,1,10,3.4,2,20,oak[3])
    for(let i=0;i<4;i++)g.box(-16,-14+i*5,63.8,32,5.07,9.7-i*1.25,oak[i%2?2:3])
  })
  reg('stallStays','沿街摊 · 前后横枋与防侧摆斜撑','集市陈设',g=>{
    g.section?.('前横枋')
    g.box(-21.5,16.1,29.18,43,1.86,1.58,oak[2])
    for(const s of [-1,1]){
      g.section?.('地脚与斜撑')
      for(const y of [0,17])g.box(s*20-1.42,y-1.42,0,2.84,2.84,2.36,rock[2])
      g.beam([s*20,17,22.15],[s*12.5,17,29.47],1.49,oak[3])
      g.beam([s*20,0,24],[s*10,0,34.65],1.72,oak[2])
    }
  })
  reg('stallCase','南巷货亭 · 背架与抽匣','集市陈设',world=>{
    const g=diagonal(world)
    for(const x of [-8.4,8.4]){
      g.beam([x,-10,29.17],[x,10,29.17],1.57,oak[2])
      for(const y of [-10,10])g.beam([x,y,29.17],[0,y,36.2],1.31,oak[2])
      g.beam([x,1,29.17],[x,10,22],1.23,oak[3])
      g.box(x-1.32,8.6,0,2.64,2.64,2.56,oak[2])
    }
    g.beam([0,-10,36.2],[0,10,36.2],1.14,oak[3])
    for(let i=-2;i<=2;i++)g.box(i*3.2-1.56,-10.72,9,3.12,1.45,17,oak[2+(i&1)])
    for(let j=0;j<2;j++){
      const z=13.2+j*6.04
      g.box(-8,-10,z,16,5,1,oak[3])
      for(let i=-1;i<=1;i++)cup(g,i*4.85,-7.4,z+1,1.49,1.96,3.3,[copper,teal,crimson][(i+j+1)%3],7)
    }
    for(const x of [-7.5,.13]){
      g.box(x,9.9,2,7.34,.72,6,oak[3])
      g.box(x+2.52,10.57,5,2.16,.42,.74,copper[5])
    }
  })
}


export default function setup({part,scene}){
 const reg=(id,name,group,draw)=>part('m_'+id,name,group,draw)
 streetFrames(reg,structures)
 workingFronts(reg)
 for(const [id,label,W,D,H,P,col] of structures){
   if(id==='inn')reg('innHull','双层酒馆 · 高墙梁柱','街屋木构',(g,s)=>walls(g,W,D,76,true,s))
   reg(id==='inn'?'innLowHull':id+'Hull',label+' · 梁柱墙身','街屋木构',(g,s)=>walls(g,W,D,id==='inn'?65:H,H>60,s))
   reg(id+'Gable',label+' · 两侧山墙','街屋木构',g=>gable(g,W,D,P-2))
   reg(id+'Roof',label+' · 错缝双坡瓦顶','街屋屋顶',(g,s)=>roof(g,W,D,P,col,s))
   reg(id+'Eaves',label+' · 托檐与封檐板','街屋屋顶',(g,s)=>roof(g,W,D,P,col,s,1))
   reg(id+'Ridge',label+' · 脊瓦盖木','街屋屋顶',(g,s)=>roof(g,W,D,P,col,s,2))
 }
 reg('tile','青瓦单片','街屋屋顶',g=>{
   const p=[[-4,-2,2],[4,-2,2],[4,2,-.4],[3,3,-1],[-3,3,-1],[-4,2,-.4]]
   loft(g,p.map(([x,y,z])=>[x,y,z+1]),p.map(([x,y,z])=>[x,y,z+2]),tile[5],[tile[2],tile[3]])
 })
 reg('eave','挑檐木梁','街屋木构',g=>{
   g.box(-16,-2,0,32,4,3.6,oak[3]);g.box(-16,-2.3,3,32,4.6,1.2,oak[4])
   for(let x of [-12,-4,4,12])g.box(x-1.2,-3,-2.5,2.4,6.7,2.5,oak[2])
 })
 reg('door','包铁双扇木门','门窗灯饰',g=>portal(g,oak))
 reg('blueDoor','蓝漆双扇木门','门窗灯饰',g=>portal(g,teal))
 reg('redDoor','红漆双扇木门','门窗灯饰',g=>portal(g,crimson))
 reg('arch','二层拱形窗洞','门窗灯饰',arch)
 reg('balcony','挑出式木阳台','门窗灯饰',g=>portico(g))
 reg('glass','菱格明窗','门窗灯饰',g=>windowPane(g,false,true))
 reg('dark','菱格暗窗','门窗灯饰',g=>windowPane(g,false,false))
 reg('fireWindow','壁炉铁窗','门窗灯饰',g=>windowPane(g,true,false))
 reg('brassLamp','铜框壁灯','门窗灯饰',g=>{bracket(g,0,0,9);lamp(g,0,4,0,1.88)})
 reg('innBay','酒馆斜角凸窗 · 围护梁柱','街屋木构',world=>{
   const g=diagonal(world)
   g.box(-15,-15,.5,30,17.8,60,'#81584d')
   for(let s of [-1,1])g.box(13.5*s-1.4,-15,1,2.8,19,58,oak[2])
   for(let z of [1,33,58])g.box(-16,-16,z,32,20,3,oak[2])
   for(let z of [3,36])g.box(-16,4,z,32,1.3,1.2,oak[4])
   for(let j=0;j<4;j++)g.box(-16,-16+5*j,60,32,5.2,13-1.5*j,oak[j===3?3:2])
 })
 reg('innArch','酒馆斜角拱窗','门窗灯饰',world=>arch(diagonal(world)))
 reg('innRail','酒馆斜角露台','门窗灯饰',world=>portico(diagonal(world),true))
 reg('innFire','酒馆斜角炉窗','门窗灯饰',world=>{
   const g=diagonal(world)
   windowPane(g,false,false)
   g.box(-7.3,2.51,1.4,14.6,.22,13,'#331e31')
   for(let j=0;j<5;j++)g.box(j-.2,2.76,1.5,.9,.3,3+2*(j%2),'#913635')
 })

 reg('cellarRack','酒馆双桶架','集市陈设',g=>{
   // Staves and iron hoops share the barrel axis, resting on two bunks.
   for(let y of [-5,4])g.box(-13,y-1.1,0,26,2.2,2.3,oak[2])
   for(let x of [-6.3,6.3]){
     const rim=(y,r)=>Array.from({length:12},(_,i)=>{
       let a=i*TAU/12
       return [x+r*Math.sin(a),y,7.7+r*Math.cos(a)]
     })
     for(let j=-2;j<2;j++){
       let bulge=t=>5.94-.22*Math.abs(t)
       loft(g,rim(j*3.4,bulge(j)),rim((j+1)*3.4,bulge(j+1)),oak[3],[oak[3],oak[4],oak[3],oak[2]])
     }
     for(let y of [-5.9,-2,4.9])loft(g,rim(y,6.04),rim(y+1,6.04),iron[2],[iron[3],iron[2]])
     plate(g,x,7.7,6.8,5.42,.82,oak[2],12)
     plate(g,x,7.7,7.61,4.43,.32,oak[3],12)
     for(let j of [-2,0,2])g.beam([x+j,8,4.1],[x+j,8,11.3],.45,oak[2])
   }
 })
 reg('kegSign','啤酒杯与木托','商铺招牌',signMug)
 reg('menu','小酒桶菜单牌','商铺招牌',menu)
 reg('scroll','蓝色燕尾店旗','门窗灯饰',g=>siding(g,teal))
 reg('scrollRed','红色燕尾店旗','门窗灯饰',g=>siding(g,crimson))
 reg('stairs','三层石阶','街屋木构',g=>{
   for(let j=0;j<3;j++)for(let k=0;k<4;k++)g.box(-14+7*k,j*3.6,0,6.85,3.55,4.9-j*1.55,rock[4+(k+j)%2])
   for(let k=0;k<4;k++)g.box(-14+k*7,10.8,.05,6.85,3.85,1.58,'#746879')
   for(let j=0;j<6;j++)for(let k=0;k<5;k++)g.box(-10+j*5+k*8,14.8+j*5,.05,7.9,4.84,1.58,'#746879')
 })
 reg('porch','木板门廊与台阶','街屋木构',g=>{
   for(let i=0;i<5;i++)g.box(-20,i*3.8,0,40,3.6,4.85-(i>2?(i-2)*1.65:0),oak[i%2?4:5])
   for(let s of [-1,1]){g.box(s*18-1.2,7,0,2.4,2.4,12,oak[3]);g.box(s*18-1.3,0,9,2.6,10,2,oak[3])}
 })
 for(const [i,type,p,label] of [[0,'armory',copper,'刀剑'],[1,'trinkets',cloth,'宝物'],[2,'bakery',crimson,'面包'],[3,'fish',teal,'鲜鱼']]){
   reg(type+'Sign',label+'木牌','商铺招牌',g=>crests(g,i))
   reg(type+'Shelf',label+'陈列柜台','集市陈设',g=>display(g,i))
   reg(type+'Shade',label+'条纹篷布','集市陈设',g=>hanging(g,p,43,19))
 }
 // One continuous axle inside four rolled panels, sharing support points
 // with both side braces. The rear cloth terminates inside the roll.
 reg('linenRoll','宝物摊 · 亚麻布卷与侧撑','集市陈设',g=>{
   const ringX=(x,r)=>Array.from({length:12},(_,i)=>{
     const a=i*TAU/12
     return [x,12+r*Math.cos(a),-5.2+r*Math.sin(a)]
   })
   for(let j=-2;j<2;j++){
     g.section?.('麻布卷')
     const x=j*11
     loft(g,ringX(x,4),ringX(x+10.96,4),'#ccb9a9',
       ['#b9a698','#d3c1ad','#d9d5d4','#d7c9c0','#cbbdb9','#b9aa9d','#978a84','#796869','#807173','#8a7978','#aa9592','#c7b9ae'])
     const end=(y,z,d,h)=>[[x,y,z],[x+10.99,y,z],[x+10.99,y+d,z-h],[x,y+d,z-h]]
     loft(g,end(0,-1.64,9.2,4.15),end(0,-.25,9.2,4.15),'#b9a99a',['#8a7775'])
   }
   for(let j=-2;j<=2;j++){
     g.section?.('绑带与铜扣')
     loft(g,ringX(11*j-0.55,4.15),ringX(11*j+0.55,4.15),oak[3],[oak[4],oak[3],oak[4]])
     g.beam([11*j,0,0],[11*j,12,-2.2],1.2,oak[3])
   }
   for(const s of [-1,1]){
     g.section?.('边杆与撑脚')
     const x=22*s
     if(s<0)loft(g,ringX(-23.45,1.52),ringX(23.45,1.52),oak[3],[oak[2],oak[3]])
     g.beam([x,12,-5.2],[x,3.2,-8],2.36,iron[4])
     g.beam([x,3.2,-8],[x,5.8,-22],3.8,iron[4])
     g.beam([x,5.8,-22],[20*s,6,-24],3.8,iron[4])
     g.beam([x,3.2,-8],[20*s,0,-6.5],2.48,oak[4])
     g.beam([x,12,-5.2],[x,17.5,-9],2.67,iron[5])
     g.beam([x,17.5,-9],[x,22.3,-23.4],1.92,iron[5])
     g.beam([x,22.3,-23.4],[20*s,16.6,-25],1.52,iron[3])
     loft(g,ringX(x,3.84),ringX(x+1.4*s,3.65),iron[4],[iron[5],iron[4]])
     loft(g,ringX(x+1.38*s,1.83),ringX(x+1.94*s,1.61),oak[3],[copper[3],copper[4]])
   }
 })
 reg('curioStand','宝物摊 · 梁柱与背墙','集市陈设',g=>{
   for(const s of [-1,1]){
     for(const t of [0,1])g.box(s*20-1,t*17-1,0,2,2,38-7*t,oak[3])
     g.beam([s*20,0,37],[s*20,17,30],2.25,oak[3])
     g.beam([s*20,1,23],[s*20,9,32],2,oak[2])
     g.box(s*20-1.2,0,11,2.4,17,1.7,oak[4])
   }
   g.box(-21,-1.2,34,42,2.4,3,oak[2])
   for(let j=-4;j<4;j++)g.box(j*5,-1,1,4.8,2,20,j%2?'#8f6350':'#915c50')
   g.box(-21,-1.4,20,42,2.8,1.7,oak[2])
 })
 reg('marketRoll','宝物摊 · 布卷与前撑','集市陈设',g=>{
   const ringX=(x,r)=>Array.from({length:12},(_,i)=>{
     const a=i*TAU/12
     return [x,12+r*Math.cos(a),-5.2+r*Math.sin(a)]
   })
   for(let j=-2;j<2;j++){
     g.section?.('麻布卷')
     const x=j*11
     loft(g,ringX(x,4),ringX(x+10.96,4),'#ccb9a9',
       ['#b9a698','#d3c1ad','#ebe1d0','#e9d3be','#dbccb8','#b9aa9d','#978a84','#796869','#807173','#8a7978','#aa9592','#c7b9ae'])
     const end=(y,z,d,h)=>[[x,y,z],[x+10.99,y,z],[x+10.99,y+d,z-h],[x,y+d,z-h]]
     loft(g,end(0,-1.64,9.2,4.15),end(0,-.25,9.2,4.15),'#b7a6a2',['#8a7775'])
   }
   for(let j=-2;j<=2;j++){
     g.section?.('绑带与铜扣')
     loft(g,ringX(11*j-0.55,4.15),ringX(11*j+0.55,4.15),oak[3],[oak[4],oak[3],oak[4]])
     g.beam([11*j,0,0],[11*j,12,-2.2],1.2,oak[3])
   }
   for(const s of [-1,1]){
     g.section?.('边杆与撑脚')
     const x=22*s
     if(s<0)loft(g,ringX(-23.45,1.52),ringX(23.45,1.52),oak[3],[oak[2],oak[3]])
     g.beam([x,12,-5.2],[x,3.2,-8],2.36,iron[4])
     g.beam([x,3.2,-8],[x,5.8,-22],3.8,iron[4])
     g.beam([x,5.8,-22],[20*s,6,-24],3.8,iron[4])
     g.beam([x,3.2,-8],[20*s,0,-6.5],2.48,oak[4])
     g.beam([x,12,-5.2],[x,17.5,-9],2.67,iron[5])
     g.beam([x,17.5,-9],[x,22.3,-23.4],1.92,iron[5])
     g.beam([x,22.3,-23.4],[20*s,16.6,-25],1.52,iron[3])
     loft(g,ringX(x,3.84),ringX(x+1.4*s,3.65),iron[4],[iron[5],iron[4]])
     loft(g,ringX(x+1.38*s,1.83),ringX(x+1.94*s,1.61),oak[3],[copper[3],copper[4]])
   }
 })
 reg('salesDesk','宝物摊 · 洽谈小案','集市陈设',g=>{
   for(const x of [-7,7])for(const y of [-4,4])g.box(x-1,y-1,0,2,2,8,oak[2])
   g.box(-8,-4.6,2,16,9.2,5.9,oak[2])
   for(let i=0;i<3;i++)g.box(-9,-5.55+i*3.7,8,18,3.59,1.36,oak[3])
   g.box(-7,-5.1,9.33,8,10,.45,crimson[1])
   g.box(-7,4.9,3.43,8,.52,6.28,crimson[1])
   for(let x of [-7,.6])g.box(x,5.39,3.52,.41,.31,6,copper[4])
   g.cyl(4,-1,9.4,2.25,.79,copper[3],10)
   g.cyl(4,-1,10.19,1.91,.39,oak[3],10)
   g.box(-4.7,-1,9.85,3.61,3.1,.41,cloth[5])
 })

 reg('silkShade','宝物摊 · 束带卷棚','集市陈设',silk)
 reg('pouchSign','宝物摊 · 铜星钱袋招牌','商铺招牌',pouchSign)
 reg('skyShade','蓝帆布遮棚','集市陈设',g=>hanging(g,tile,30,18))
 reg('stall','独立摊木架','集市陈设',g=>{
   for(const s of [-1,1]){
     for(const t of [0,1])g.box(s*20-1,t*17-1,0,2,2,38-7*t,oak[3])
     g.beam([s*20,0,37],[s*20,17,30],2.25,oak[3])
     g.beam([s*20,1,23],[s*20,9,32],2,oak[2])
     g.box(s*20-1.2,0,11,2.4,17,1.7,oak[4])
   }
   g.box(-21,-1.2,34,42,2.4,3,oak[2])
   for(let j=-4;j<4;j++)g.box(j*5,-1,1,4.8,2,20,oak[3+(j&1)])
   g.box(-21,-1.4,20,42,2.8,1.7,oak[2])
 })
 reg('pot','蓝釉宽口罐','集市陈设',g=>{
   cup(g,0,0,0,3.6,6,7,tile);cup(g,0,0,7,6,3.3,4,tile)
   g.cyl(0,0,10.7,4,1.5,iron[5]);g.cyl(0,0,12.2,2.65,.18,ink);g.cyl(0,0,7,6.1,1.1,cloth[6])
 })
 reg('barrel','铁箍立酒桶','集市陈设',g=>barrel(g,0,0,0))
 reg('crate','交叉木条货箱','集市陈设',g=>boxCrate(g,0,0,0))
 reg('breadBin','篮装圆面包','集市陈设',g=>{
   boxCrate(g,0,0,0,17,11,5)
   for(let i=-1;i<2;i++)for(let j of [-1,1])loaves(g,5*i,j*2.7,4.5,i)
 })
 reg('swordRack','立剑和短矛桶','锻造道具',g=>{
   barrel(g,0,0,0,5,10)
   for(let i=-1;i<=1;i++){
     g.beam([i*2,0,10],[i*4,0,22+i],1.56,iron[5]);g.box(i*4-2.3,-.8,21+i,4.6,1.6,1.1,copper[4]);g.box(i*4-.7,-.7,22+i,1.4,1.4,4,oak[3])
   }
 })
 reg('shieldTriad','三面圆盾','商铺招牌',g=>{g.box(-14,0,0,28,1,5,oak[2]);for(let i=-1;i<=1;i++)shield(g,i*10,1,i===0?7:2,5.8,[iron,tile,crimson][i+1])})
 reg('furnace','砌石锻炉','锻造道具',hearth)
 reg('chimney','高砖烟道','街屋屋顶',stack)
 reg('smallVent','青砖短烟囱','街屋屋顶',chimneyCap)
 reg('anvil','锻铁砧','锻造道具',g=>{
   g.box(-6,-3.5,0,12,7,1.5,iron[2]);g.box(-3,-2.6,1.5,6,5.2,5,iron[3]);g.box(-8,-3,6.5,16,6,2.2,iron[4]);g.box(-11,-2.1,7.5,3,4.2,1.2,iron[3])
   g.beam([-3,-3,9],[1,3,9],1.5,oak[5]);g.box(-2,2,8.9,6,3,3,iron[2])
 })
 reg('mineFence','双档矮篱','街边绿地',g=>{
   for(let x of [-16,16]){g.box(x-1.5,-1.5,0,3,3,13,oak[3]);g.box(x-1.7,-1.7,12,3.4,3.4,1.45,oak[5])}
   for(let z of [4,9])g.box(-16,-.92,z,32,1.84,2.75,oak[4])
 })
 reg('flags','双杆彩旗绳','灯会陈设',g=>{
   for(let x of [-36,36]){g.cyl(x,0,0,1.3,45,oak[4],8);g.cyl(x,0,42,2,1.7,cloth[4],8)}
   bunting(g,[-36,0,43],[36,0,43],10,7,6)
 })
 reg('freestanding','蓝绿小帐篷','集市陈设',g=>{
   for(let x of [-10,10])for(let y of [-10,10])g.box(x-.9,y-.9,0,1.8,1.8,30,oak[3])
   for(let s of [-1,1]){
    for(let i=-2;i<2;i++){
      const p=i%2?teal[5]:cloth[7],q=[[i*6,0,41],[(i+1)*6,0,41],[(i+1)*6,s*12,30],[i*6,s*12,30]]
      loft(g,q.map(([x,y,z])=>[x,y,z-1]),q,p,[teal[2]])
      g.box(i*6,s*12-.47,26,6,.94,4,p)
    }
   }
   g.box(-12,-1,40,24,2,2,teal[3])
   plate(g,0,30,12.5,5.5,1.4,oak[4])
   g.box(-10,-10,1,20,20,10,crimson[3])
   for(let x of [-6,0,6])ball(g,x,4,12,2.5,teal)
 })
 reg('diagonalTent','绿白斜顶货亭','集市陈设',world=>{
   const g=diagonal(world)
   for(let s of [-1,1]){
     for(let t of [-1,1])g.box(8.4*s-.64,10*t-.64,0,1.28,1.28,30,oak[3])
     for(let i=0;i<5;i++){
       world.section?.('折面篷布')
       const y=-13+i*5.2,c=i%2?'#ddd3ce':'#30706e'
       const row=([x,r])=>[[s*x,y,40-r],[s*x,y+5.2,40-r]]
       let last=row([0,0])
       for(let next of [[4,6],[9.5,9]]){
         let cur=row(next),p=[...last,cur[1],cur[0]]
         loft(g,p.map(([u,v,z])=>[u,v,z-1.3]),p,c,[teal[2]])
         last=cur
       }
     }
     g.beam([0,12,39],[s*9,12,30],1.6,oak[2])
     g.box(-8.6,s*10-.61,19,17.2,1.22,1.22,oak[3])
   }
   g.box(-8,-10,.8,16,20,9,crimson[2])
   g.box(-9,-10,9,18,20,1.4,oak[4])
   world.section?.('木招牌')
   plate(g,0,35,13,4.25,1.3,oak[3]);plate(g,0,35,14.4,3.55,.58,oak[4])
   for(let j=-1;j<=1;j++)ball(g,j*5,8,13,2.4,[tile,crimson,grass][j+1],1,1.33)
 })
 reg('rug','绣边圆地毯','集市陈设',g=>{
   g.cyl(0,0,0,24,.35,copper[5],32);g.cyl(0,0,.35,22,.24,crimson[3],32);g.cyl(0,0,.59,17,.2,'#8c4945',32)
 })
 reg('gravel','浅色土路与碎石','街边绿地',(g,s)=>{
   const rnd=roll(152+s)
   g.box(-75.03,-75.03,-6,150.06,150.06,6,s>400?'#997859':'#a37754')
   for(let j=0;j<13;j++){
     let x=rnd()*124-62,y=rnd()*124-62
     for(let k=0;k<3;k++){
       let r=rnd()*3.2+.96
       g.cyl(x+Math.sin(k*2)*6,y+Math.cos(k*2)*6,0,r,.24+(.04*k),soil[k===1?6:5],7)
     }
   }
 })
 reg('lawn','路口草坪','街边绿地',(g,s)=>lawn(g,s,55))
 reg('dais','中央花岛','街边绿地',(g,s)=>lawn(g,s,65))
 part('m_tree','街尾阔叶树','街边绿地',streetTree,tree)
 reg('daisies','簇生小白花','街边绿地',wildflowers)
 reg('bush','墙脚花丛','街边绿地',(g,s)=>{
   const rnd=roll(s+5)
   for(let i=0;i<7;i++){
     const a=i*TAU/6,x=i===6?0:Math.cos(a)*4,y=i===6?0:Math.sin(a)*4,z=i===6?6:2+rnd()*2
     cup(g,x,y,.3,3,4,z,teal,7);cup(g,x,y,z,4,2.5,2.5,teal,7)
     if(i%2)flower(g,x,y,z+2.5,i)
   }
 })
 reg('archBlock','石环 · 单段路缘','仪式石台',g=>{
   const P=[[0,-4.96,0],[6,-4.68,0],[6,4.68,0],[0,4.96,0]]
   loft(g,P,P.map(([x,y])=>[x,y,4]),rock[5],[rock[4],rock[3]])
 })
 for(let j=0;j<4;j++)reg('arc'+j,'石环 · '+['东南入口','西南弧','西北弧','东北弧'][j],'仪式石台',g=>{
   for(let i=j*8;i<(j+1)*8;i++)if(i!==4)stones(g,i)
 })
 reg('west','双晶石 · 短柱','仪式石台',g=>shrineBlade(g,-1))
 reg('east','双晶石 · 长柱','仪式石台',g=>shrineBlade(g,1))
 reg('orb','双晶石 · 悬浮蓝核','仪式石台',heart)
 reg('candle','单枝祈愿蜡烛','灯会陈设',g=>candle(g))
 reg('lantern','竹骨纸灯','灯会陈设',lantern)
 reg('tallCandle','高脚铜灯座','灯会陈设',g=>{
   g.cyl(0,0,0,4,1.5,oak[3]);cup(g,0,0,1,3,1,4,copper);g.cyl(0,0,5,1,14,oak[4]);cup(g,0,0,18,1,4,3,copper)
   g.cyl(0,0,21,4.5,1,iron[4])
   g.cyl(0,0,22,1.7,5,cloth[6]);cup(g,0,0,27,1.2,.24,4,flame)
   g.glow(0,0,28,20,'#ffb742',.43);g.glow(0,0,24,41,'#ffbb54',.28)
 })
 reg('offering','蓝布供台','灯会陈设',g=>{
   g.box(-10,-7,4.1,20,14,2.1,oak[3]);g.box(-11,-8,5,22,16,3,tile[5])
   for(let j of [-1,1])g.box(j*10-1,-8,1,2,16,6,tile[4])
   g.cyl(1,-1,8,4.2,1.1,copper[6],12);ball(g,1,-1,11,2.5,crimson)
   for(let s of [-1,1]){g.cyl(s*7,2,8,1.65,3.4,iron[5],8);g.cyl(s*7,2,11.4,1.15,.2,crimson[3],8)}
   for(const x of [-9,8])for(const y of [-6,5])g.box(x,y,-.23,1.75,1.75,5.5,oak[3])
 })
 for(const [kind,label,a,b,n,d,sz] of [
    ['westFlag','西侧长旗',festivalPoles.westFlag,-1,7,7.2,6.3],
    ['eastFlag','东侧长旗',festivalPoles.eastFlag,1,7,4,6.2],
    ['rearFlag','后围旗',festivalPoles.rearFlag,-1,3,4,5],
    ['frontFlag','入口短旗',[-13,36,12],[5.5,34.5,12],2,1.2,6]
 ]){
   reg(kind,label,'灯会陈设',g=>{
     festivalLine(g,a,b,n,d,sz,kind==='frontFlag')
   })
 }
 reg('frontFlagMirror','入口短旗 · 东','灯会陈设',g=>festivalLine(g,[36,-13,12],[34.5,5.5,12],3,3,5,true))

 reg('cart','菜蔬摊 · 木轮推车','集市陈设',g=>{
   for(let j of [-1,1]){
     const point=a=>[j*11.4,6.5*Math.cos(a),7+6.5*Math.sin(a)]
     for(let i=0;i<12;i++){
       const a=i*TAU/12,b=(i+1)*TAU/12
       g.beam(point(a),point(b),1.44,oak[2])
       if(i%2===0)g.beam([j*11.4,0,7],point(a),1.05,oak[5])
     }
     g.box(11.4*j-1.66,-1.35,5.65,3.32,2.7,2.7,iron[4])
     g.box(j*7-1,-16,7.2,2,30,1.85,oak[3])
     g.box(j*6-.84,-11.7,.45,1.7,1.7,7.1,oak[3])
   }
   g.box(-11.5,-1,5.95,23,2,2.1,iron[2]);boxCrate(g,0,0,9,19,24,6)
   for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
     const x=j*4.9,y=i*4.1,p=i<0?crimson:i===0?malt:grass
     ball(g,x,y,15.55,2.26,p,.96,.86)
     g.box(x-.27,y-.24,17.4,.6,.6,1,grass[2])
   }
 })
 reg('arrow','双向路牌','街边绿地',g=>{
   g.box(-1.25,-1.25,0,2.5,2.5,27,oak[3])
   g.cyl(0,0,0,2.6,2,rock[3],8)
   for(const [z,k] of [[13,-1],[20,1]]){
     const face=[[-10,z],[7,z],[11,z+3.5],[7,z+7],[-10,z+7]].map(([x,h])=>[x*k,1.4,h])
     loft(g,face,face.map(([x,y,h])=>[x,y+1.5,h]),oak[5],[oak[2],oak[3],oak[4]],oak[4])
     g.box(-4,2.96,z+2.8,7,.4,1,oak[2])
     g.box(-6*k,2.96,z+2.8,1,.6,1,iron[2])
   }
   g.cyl(0,0,27,2.1,1.15,copper[4],8)
 })
 reg('chest','商队包铜宝箱','集市陈设',g=>{
   g.box(-13,-7,0,26,14,12,oak[3]);g.box(-13.4,-7.4,11,26.8,14.8,1.2,copper[4])
   g.box(-11.8,-5.8,12,23.6,11.6,.5,oak[1])
   for(let i=0;i<5;i++)ball(g,4.6*i-9,0,12.8,2.34,i%2?copper:gem,1,.7)
   for(let i=0;i<7;i++){
     const y=-5.8-Math.sin(i*.42)*4.7,z=12+i*2.15
     g.box(-13,y,z,26,1.77,2.52,oak[3+i%2])
     for(let k of [-1,1])g.box(9*k-1,y-.2,z,2,2.38,2.57,copper[4])
   }
   for(let k of [-1,1])g.box(9*k-1,-7.2,0,2,14.5,12,copper[3])
   g.box(-2,6.94,8,4,1.2,5,copper[5]);g.box(-.5,8.16,9.8,1,.3,1.25,ink)
 })
 reg('terrace','露台圆桌与高凳','集市陈设',g=>{
   g.cyl(0,0,0,5,1.8,oak[3]);g.cyl(0,0,1.8,1.7,9,oak[4]);g.cyl(0,0,10.8,9.4,2,oak[4],16)
   g.cyl(0,0,12.8,9.9,1.2,teal[5],16)
   for(const s of [-1,1]){
     for(let k=0;k<3;k++)g.box(s*13+2*Math.cos(k*TAU/3)-.66,2*Math.sin(k*TAU/3)-.66,0,1.32,1.32,6.7,oak[2])
     g.cyl(s*13,0,6.5,4,1.64,oak[5],10)
     g.cyl(s*4,0,14,1.66,3.5,malt[4],8);g.cyl(s*4,0,17.5,1.74,.82,cloth[7],8)
   }
   g.cyl(0,3,14,3,.6,cloth[6],10);ball(g,0,3,15.6,1.6,malt,1.45,.75)
 })
 reg('deckTable','临街木台与圆桌','集市陈设',g=>{
    for(let i=0;i<8;i++)g.box(-25,i*4-21,-.59,50,3.98,.59,oak[3+(i%2)])
   g.cyl(0,0,0,5,1.8,oak[3]);g.cyl(0,0,1.8,1.7,9,oak[4]);g.cyl(0,0,10.8,9.4,2,oak[4],16)
   g.cyl(0,0,12.8,9.9,1.2,teal[5],16)
   for(const s of [-1,1]){
     for(let k=0;k<3;k++)g.box(s*13+2*Math.cos(k*TAU/3)-.66,2*Math.sin(k*TAU/3)-.66,0,1.32,1.32,6.7,oak[2])
     g.cyl(s*13,0,6.5,4,1.64,oak[5],10)
     g.cyl(s*4,0,14,1.66,3.5,malt[4],8);g.cyl(s*4,0,17.5,1.74,.82,cloth[7],8)
   }
   g.cyl(0,3,14,3,.6,cloth[6],10);ball(g,0,3,15.6,1.6,malt,1.45,.75)
 })
 reg('coping','餐点与餐布','集市陈设',g=>{
   g.box(-9,-6,0,18,12,.69,crimson[3])
   g.box(-8,-5.6,.69,16,11.2,.22,cloth[5])
   g.cyl(0,0,.91,3.9,.61,oak[3]);g.cyl(0,0,1.52,3.6,.4,cloth[6]);loaves(g,0,0,1.92,1)
   for(let j of [-1,1]){
     g.cyl(j*6.4,j*2,.91,1.8,2.2,iron[4],8)
     g.cyl(j*6.4,j*2,3.1,1.5,.29,crimson[3],8)
   }
 })
 reg('trim','屋檐 · 黄铜吊坠链','门窗灯饰',g=>{
   for(let s of [-1,1])g.box(13*s-1,-.6,4,2,1.2,4,oak[2])
   bunting(g,[-13,0,6],[13,0,6],6,1,3.4)
 })
 reg('jars','货摊 · 彩釉药瓶组','集市陈设',g=>{
   for(let i of [-1,0,1]){
     let p=[teal,crimson,gem][i+1]
     ball(g,i*4,0,2.15,1.94,p,.94,1.1)
     g.cyl(i*4,0,3.5,.96,1.6,p[5],8);g.cyl(i*4,0,5.1,1.12,.77,copper[4],8)
   }
 })
 reg('clothes','招牌下挂物','门窗灯饰',g=>{
   g.box(-4.5,0,0,9,1.3,9,cloth[6]);g.box(-5,0,9,10,1.45,1,oak[2])
   for(let i of [-1,1])g.beam([0,.5,15],[4*i,.5,10],.55,oak[3])
   for(let i of [2,4,6])g.box(-2.6,1.3,i,5-.5*i,.2,.69,oak[4])
 })
 reg('shrineSeat','祭台晶柱八角石座','仪式石台',(g,seed)=>{
   const radius=(seed?9.2:8.8)*1.42
   const outline=(z,r)=>ring(0,0,z,r,8,Math.PI/8)
   g.section?.('埋地基石')
   loft(g,outline(-.29,radius+.62),outline(.16,radius+.62),rock[2],[rock[1],rock[2]])
   for(let i=0;i<8;i++){
     g.section?.('收口斜石')
     const arc=(z,w)=>{
       const r=outline(z,radius-.1),s=outline(z,radius+w),j=(i+1)%8
       return [r[i],s[i],s[j],r[j]]
     }
     loft(g,arc(.16,.62),arc(.47,.27),tile[5],[rock[2],tile[5],rock[2],tile[1]])
   }
 })
 reg('glimmer','靛蓝石柱缠绳','灯会陈设',g=>{
   for(let j of [0,1.66]){
     const q=t=>[Math.cos(t)*9.26,Math.sin(t)*9.26,j]
     for(let i=0;i<12;i++)g.beam(q(i*TAU/12),q((i+1)*TAU/12),1.13,oak[7])
   }
 })
 reg('blueRoad','入夜土路','街边绿地',(g,seed)=>{
   const rand=roll(seed+27)
   g.box(-75.03,-75.03,-5,150.06,150.06,5,'#684b50')
   for(let i=0;i<18;i++){
     const x=rand()*120-60,y=rand()*120-60
     g.cyl(x,y,0,3.8+rand()*4,.28,'#555d73',6)
     g.cyl(x+4,y-8,0,1+rand()*2,.23,'#55566c',6)
   }
 })
 reg('nightLawn','夜祭 · 深色草岛','街边绿地',(g,seed)=>{
   const rand=roll(seed+8)
   // Ground bounce spreads from the open approach between the two processions.
   g.glow(65,65,2,121,'#f9bd6b',.29)
   const layers=['#767b60','#6b7b54','#778653','#909864','#8f9d56','#9aa45b','#a2af5e','#a8b358']
   for(let i=0;i<layers.length;i++)g.cyl(0,0,i?.13+i*.105:0,76-6.4*i,i?.13:.26,layers[i],42)
   for(let i=0;i<46;i++){
     const a=TAU*i/46,x=Math.cos(a)*75,y=Math.sin(a)*75
     g.cyl(x,y,-.12,3+rand()*9,.41,layers[0],8)
     for(let j=0;j<3;j++)g.cyl(x+rand()*14-7,y+rand()*14-7,0,1+rand()*1.68,.39,layers[j%2],6)
   }
   for(let i=0;i<4;i++)g.cyl(50+i*4,51+i*3,.55,7+rand()*4,.28,'#805454',9)
 })
 reg('backRope','后围旗 · 东','灯会陈设',g=>{
   festivalLine(g,festivalPoles.backRope,1,4,5,6)
 })
 shopDetails(reg)
 smithParts(reg)
 district(scene,structures)
}

// Trade fittings can be used away from the street. All parts have their own
// volume, sections, material ramps and, where appropriate, light sources.
function shopDetails(reg){
  const willow=dyes('3c2434 54303b 6a3b41 8a5341 a36c47 c38c54 d5aa71 eac58b')
  const ceramic=[
    dyes('192c39 25364e 33466b 43618c 6887a6 8dabbf bbcec9 dce3d2'),
    dyes('3c2434 5b3040 764144 995b48 b57552 c98a59 d6aa7a ebc89e'),
    dyes('152b38 253d49 31585a 44766b 5f9983 8fb8a1 b0c7a5 e4dec3')
  ]
  reg('liveCoals','锻炉 · 炉唇与燃炭','锻造道具',(g,s)=>{
    // The hearth opens halfway between local +X and +Y.
    const q=(x,y,z)=>[(y+x)*Math.SQRT1_2,(y-x)*Math.SQRT1_2,z]
    const rnd=roll(719+s)
    g.section?.('耐火砖炉沿')
    for(let i=-3;i<=3;i++){
      const x=i*3.4,y=1-i*i*.19
      g.beam(q(x-1.6,y,1.8),q(x+1.6,y,1.8),3.3,i%2?'#6b4442':'#784641')
      g.beam(q(x-1.55,y+.5,3.32),q(x+1.55,y+.5,3.32),.76,'#c15b36')
    }
    const hot=dyes('85283b be392c e8512c f4792c ffab3a ffdc67 fff397 fff5cd')
    for(let i=-4;i<=4;i++){
      const x=2.16*i,y=.6-i*i*.09,h=3.3+5.1*rnd()+(4-Math.abs(i))*.86
      g.section?.('赤炭与火舌')
      const base=q(x,y,3.2),mid=q(x+.61,y+.24,3.4+h*.46),tip=q(x-.81,y-.1,3.4+h)
      loft(g,ring(...base,1.95,6),ring(...mid,1.51,6),hot[3],[hot[3],hot[2],hot[1]])
      loft(g,ring(...mid,1.51,6),ring(...tip,.18,6),hot[4],[hot[3],hot[2],hot[1]])
      loft(g,ring(...q(x,y+1.1,3.2),1.36,6),ring(...q(x+.71,y+1.47,3.6+h*.68),.27,6),
        hot[6],[hot[5],hot[4],hot[3]])
      ball(g,...q(x,y+1.93,3.3),1.35,hot,.92,.8)
    }
    g.glow(...q(0,5.6,8),17,'#ff5b20',.34)
    g.glow(...q(-3,6.4,5),9,'#ffc845',.45)
  })
  reg('flueSeat','锻炉 · 砌石烟座与木沿','锻造道具',g=>{
    g.section?.('分段硬木束圈')
    const n=16
    for(let j=0;j<n;j++){
      const a=TAU*(j+.026)/n,b=TAU*(j+.974)/n
      const shelf=z=>[[16,a],[20,a],[20,b],[16,b]].map(([r,t])=>[r*Math.cos(t),r*Math.sin(t),z])
      loft(g,shelf(-1.45),shelf(1.68),oak[j%2?5:4],[oak[2],oak[j%3?3:2],oak[1],oak[2]])
      if(j%2===0)g.cyl(18*Math.cos(a+.12),18*Math.sin(a+.12),1.68,.58,.55,iron[4],6)
    }
    for(let j=0;j<3;j++){
      g.section?.('烟座石层')
      const r=16-j*2.5
      for(let i=0;i<12;i++){
        const a=TAU*(i+(j%2)*.5)/12,b=a+TAU/12-.02
        const row=(z,d)=>[[d-2.5,a],[d,a],[d,b],[d-2.5,b]].map(([w,t])=>[w*Math.cos(t),w*Math.sin(t),z])
        loft(g,row(1.86+3.24*j,r),row(4.96+3.24*j,r-2.1),rock[4],[rock[2],rock[(j+i)%3===1?3:2],rock[2],rock[1]])
      }
    }
    g.section?.('方形烟道台口')
    g.box(-9,-8,10.6,18,16,2.4,rock[2])
    g.box(-9.44,-8.45,12,18.88,16.9,1.2,rock[4])
    for(const t of [-1,1])g.box(t*5-.73,-8.52,10.12,1.46,17,3.42,iron[2])
  })
  reg('potterShade','陶铺 · 蓝帆短弧棚','集市陈设',g=>{
    const sail=dyes('2a3048 344063 41547f 526f9e 5a7bb0 7594be 9aafcd c2cbcd')
    const rib=[[0,0],[3,-.27],[6,-1.19],[9,-3],[11.9,-5.6],[13.8,-8.54],[14.9,-11.9]]
    const edge=(j,x)=>[x,rib[j][0],rib[j][1]-.65*(1-(x/10)**2)]
    g.section?.('弯木撑架')
    for(const s of [-1,1]){
      g.beam([s*10,0,-16],[s*10,14,-12],.86,oak[2])
      for(let j=0;j<rib.length-1;j++)g.beam(edge(j,s*10),edge(j+1,s*10),1.7,oak[3])
    }
    g.beam([-11,14.9,-12],[11,14.9,-12],1.28,oak[2])
    for(let i=0;i<8;i++){
      g.section?.('斜纹蓝帆')
      const x=-10.8+i*2.7,y=x+2.7,hem=i===0||i===7
      for(let j=0;j<rib.length-1;j++){
        const strip=[edge(j,x),edge(j,y),edge(j+1,y),edge(j+1,x)]
        const tone=hem?6:j<2?5:j<4?4:3
        loft(g,strip.map(([u,v,z])=>[u,v,z-.79]),strip,sail[tone],[sail[1],sail[2]])
        if(hem||i===2||i===6)g.beam(edge(j,x),edge(j+1,x),.43,sail[hem?7:5])
      }
      const z=-14.5-(i%2)*.73
      g.box(x,14.5,z,2.7,1,2.9+(i%2)*.73,sail[hem?6:3])
      g.box(x,15,z,2.66,.6,.84,sail[6])
    }
  })
  // Wheel-thrown pots share a foot, shoulder profile, slip band and raised lip.
  function pitcher(g,x,y,z,k,p){
    const form=[[0,2],[1.35,3.05],[4.3,3.66],[6.08,2.89],[7.15,1.83],[8.24,1.97]]
    for(let j=1;j<form.length;j++){
      const [h,r]=form[j-1],[t,w]=form[j]
      cup(g,x,y,z+h*k,r*k,w*k,(t-h)*k,p,10)
    }
    for(const [d,r,w,c] of [[3.8,3.69,.7,p[6]],[4.8,3.53,.33,p[5]],[8.24,2.47,.87,p[5]],[9.11,1.62,.1,p[0]]])
      g.cyl(x,y,z+d*k,r*k,w*k,c,10)
    g.beam([x+2*k,y+2.74*k,z+4.66*k],[x+1.8*k,y+1.98*k,z+6.12*k],.73*k,p[6])
  }
  reg('potterStand','陶铺 · 双层釉罐架','集市陈设',g=>{
    g.section?.('双层木架')
    for(const s of [-1,1])for(const t of [-1,1])g.box(s*8.6-.86,t*4-.86,0,1.72,1.72,9,oak[3])
    for(const [y,z] of [[0,5],[0,8.4],[-3.9,11.1]])g.box(-10,y-3.1,z,20,6.2,1.45,oak[4])
    g.box(-10,3,7.93,20,2.5,1.65,oak[5])
    for(const [x,y,h,k,j] of [[-5,-3,12.56,1.13,0],[3,-3,12.56,.89,2],[-6,3,9.85,.68,1],[0,3,9.85,.74,0],[6,3,9.85,.78,1]]){
      g.section?.('高温釉罐')
      pitcher(g,x,y,h,k,ceramic[j])
    }
  })
  reg('willowBasket','烘焙铺 · 编柳面包篮','集市陈设',g=>{
    const rim=(z,q)=>ring(0,0,z,q,16,0,q*.67)
    g.section?.('交织柳条')
    loft(g,rim(0,5.5),rim(5,7.6),oak[2],[willow[3],willow[2]])
    for(let i=0;i<5;i++){
      const r=5.8+i*.45
      loft(g,rim(i+.06,r),rim(i+.79,r+.35),willow[4],[willow[5],willow[4],willow[3]])
    }
    const a=rim(0,5.5),b=rim(5.2,8)
    for(let j=0;j<a.length;j++)g.beam(a[j],b[j],.55,willow[2+j%2])
    for(let i=-1;i<=1;i++){
      g.section?.('麦穗长包')
      const x=i*3.6
      const crumb=dyes('663034 803a33 a95337 c57542 d99756 e9b266 ffda8a fff2c2')
      ball(g,x,0,5.72,2,crumb,1.96,1.04)
      for(let j=-1;j<=1;j++)g.beam([x-.88,j*1.73-.42,7.62-j*j*.43],[x+.88,j*1.73+.42,7.62-j*j*.43],.62,crumb[6])
    }
  })
  reg('breadHook','烘焙铺 · 吊环烤饼木牌','商铺招牌',g=>{
    g.section?.('斜撑挂钩')
    bracket(g,0,0,17,1.9)
    for(const i of [-1,1])g.beam([0,6,17],[i*4,6,12],.71,iron[2])
    g.section?.('橡木圆牌')
    plate(g,0,7,5.3,6.4,1.82,oak[2],16)
    plate(g,0,7,7.12,5.62,.55,oak[4],16)
    const p=t=>[Math.cos(t)*3.73,8.28,7+Math.sin(t)*3.73]
    for(let i=0;i<10;i++)g.beam(p(i*TAU/10),p((i+1)*TAU/10),1.85,i%3?malt[5]:malt[6])
  })
  reg('herbTuft','花境 · 百里香与小雏菊','街边绿地',(g,s)=>{
    const rnd=roll(551+s),leaf=dyes('264345 365341 426844 577e47 779a4a 93ad57 adc365 d4d978')
    for(let j=0;j<5;j++){
      g.section?.('百里香')
      const x=(j-2)*4,y=rnd()*4-2,k=1.36+rnd()*1.43
      ball(g,x,y,k*.72,k*1.37,leaf,.83,.77)
      for(let i=0;i<5;i++){
        const a=i*TAU/5+1.4*rnd(),t=k*(1+rnd())
        const p=[x+Math.cos(a)*t,y+Math.sin(a)*t,k*(.97+rnd())]
        loft(g,ring(x,y,.72,1.36,5),ring(...p,.5,5),leaf[6],[leaf[2],leaf[3],leaf[4],leaf[5],leaf[4]])
        if(i===1||i===3)flower(g,...p,j+i)
      }
    }
  })
  reg('portArch','酒馆 · 拱券门廊','街屋木构',g=>{
    const q=(i,r,y)=>[Math.cos(i)*r,y,20+Math.sin(i)*r]
    g.section?.('柱脚与拱柱')
    for(const s of [-1,1]){
      g.cyl(s*11.3,3,0,2.28,20.88,oak[3],8)
      g.cyl(s*11.3,3,0,2.96,3.55,rock[4],8)
      g.cyl(s*11.3,3,18.5,2.65,2.35,oak[4],8)
    }
    g.section?.('分段拱券')
    for(let i=0;i<12;i++){
      const a=i*Math.PI/12,b=(i+1)*Math.PI/12-.009
      const wall=y=>[q(a,9.55,y),q(a,13.4,y),q(b,13.4,y),q(b,9.55,y)]
      loft(g,wall(.1),wall(5.65),oak[i%3?3:4],[oak[1],oak[2]])
      g.beam(q(a,9.64,5.75),q(b,9.64,5.75),1.23,oak[2])
    }
    g.box(-1.58,4.8,29,3.16,1.64,5.14,copper[4])
  })
  reg('roundPier','酒馆 · 包箍转角柱','街屋木构',g=>{
    g.cyl(0,0,0,4.67,5.12,rock[3],10)
    g.cyl(0,0,4.8,3.46,65.61,oak[3],12)
    for(const h of [5,31,36,65,69])g.cyl(0,0,h,4.12,2.15,oak[2],12)
    for(const h of [8,34,67])g.cyl(0,0,h,3.72,.91,oak[5],12)
    for(const p of [[-15,0,36],[0,-15,36]])g.beam([0,0,23],p,2.86,oak[3])
  })
  reg('oculus','酒馆 · 木格圆窗','门窗灯饰',g=>{
    plate(g,0,0,0,8,2.45,oak[2],16)
    plate(g,0,0,2.45,6.8,.92,oak[5],16)
    plate(g,0,0,3.37,5.21,.8,teal[1],16)
    for(const s of [-1,1])g.beam([-3.7,4.23,3.7*s],[3.7,4.23,-3.7*s],1.27,oak[4])
    plate(g,0,0,4.26,1.12,.86,copper[5],8)
  })
}
