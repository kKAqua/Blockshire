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
function bunting(g,a,b,n,drop,s=3){
  let rope=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t-drop*4*t*(1-t)]
  for(let j=0;j<n;j++){
    const t=(j+.5)/n,C=rope(t),A=rope(j/n),B=rope((j+1)/n),p=[teal,gem,crimson,copper,tile][j%5]
    g.beam(A,B,.54,oak[2])
    const L=rope(t-.35/n),R=rope(t+.35/n)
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
          slat(i,base,sz,.98,L,k===1?cloth[3+(j>.68?1:0)]:oak[3+(j>.54?1:0)])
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
    const c=p===tile?i===0||i===7?'#8095b7':i===1||i===6?'#6e80aa':'#556f9d':p===crimson?i%2?'#bba3a0':'#a84348':p===teal?i%2?'#907557':'#803f4b':i%2===0?p[4]:p===copper?oak[3]:cloth[5],a=i*w-W/2
    for(let j=0;j<4;j++){
      let strip=[[a,j*d,-.4*j*j],[a+w,j*d,-.4*j*j],[a+w,(j+1)*d,-.4*(j+1)**2],[a,(j+1)*d,-.4*(j+1)**2]]
      loft(g,strip.map(([x,y,z])=>[x,y,z-.85]),strip,c,[oak[2],c,c,c])
    }
    g.box(a,depth-.7,-9.5,w,.85,3.1,c)
    g.box(a+.7,depth-.7,-10.4,w-1.4,.85,1,c)
  }
  for(let s of [-1,1])g.beam([s*(W/2-1.5),0,-13],[s*(W/2-1.5),depth-.5,-7],1.3,oak[3])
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
  cup(g,0,8,9,8,9.5,15,oak,12)
  for(const h of [10,20.5,23])g.cyl(0,8,h,h===10?8.6:9.8,1.6,[iron[5],iron[4],iron[3]],12)
  for(let j=-3;j<=3;j++){
    const a=j*Math.PI/6
    g.beam([9*Math.sin(a),8+9*Math.cos(a),11],[9.5*Math.sin(a),8+9.5*Math.cos(a),21],.68,oak[3])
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
  const color=[crimson,teal,oak,tile][kind]
  g.box(-12,-7.2,12.7,24,14.7,.52,color[4]);g.box(-12,7,4,24,.6,9,color[3])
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
  g.glow(4.3,4.3,12,20,'#f85419',.8);g.glow(4,4,5,7,'#ffb43a',1.32)
}
function candle(g,h=5,r=1.4){
  g.cyl(0,0,0,r+.6,.94,cloth[5],8);g.cyl(0,0,.5,r,h,cloth[7],8)
  g.cyl(0,0,h+.5,.25,.94,ink,5)
  cup(g,0,0,h+1,.97,.15,3,flame,6)
  g.glow(0,0,h+1,12,'#ffb94b',.54)
  g.glow(0,0,h+1,55,'#ffbd4a',.19)
}
function portico(g){
  for(let j=0;j<5;j++)g.box(-15,2*j,0,30,1.92,1.77,oak[j%2?4:5])
  for(let s of [-1,1]){
    g.beam([s*13,.5,-8],[s*13,8,0],2.3,oak[2])
    g.box(s*13-1.1,7,0,2.2,2.2,9.5,oak[3])
    g.box(s*13-1.1,0,7.5,2.2,9.5,1.6,oak[3])
  }
  for(let k=-2;k<=2;k++)g.box(k*4.6-.68,7.5,1.7,1.36,1.6,6.3,oak[3])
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
export default function setup({part,scene}){
 const reg=(id,name,group,draw)=>part('m_'+id,name,group,draw)
 for(const [id,label,W,D,H,P,col] of structures){
   reg(id+'Hull',label+' · 梁柱墙身','街屋木构',(g,s)=>walls(g,W,D,H,H>60,s))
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
 reg('balcony','挑出式木阳台','门窗灯饰',portico)
 reg('glass','菱格明窗','门窗灯饰',g=>windowPane(g,false,true))
 reg('dark','菱格暗窗','门窗灯饰',g=>windowPane(g,false,false))
 reg('fireWindow','壁炉铁窗','门窗灯饰',g=>windowPane(g,true,false))
 reg('brassLamp','铜框壁灯','门窗灯饰',g=>{bracket(g,0,0,9);lamp(g,0,4,0,1.88)})
 reg('kegSign','啤酒杯与木托','商铺招牌',signMug)
 reg('menu','小酒桶菜单牌','商铺招牌',menu)
 reg('scroll','蓝色燕尾店旗','门窗灯饰',g=>siding(g,teal))
 reg('scrollRed','红色燕尾店旗','门窗灯饰',g=>siding(g,crimson))
 reg('stairs','三层石阶','街屋木构',g=>{
   for(let j=0;j<3;j++)for(let k=0;k<4;k++)g.box(-14+7*k,j*3.6,0,6.85,3.55,4.9-j*1.55,rock[4+(k+j)%2])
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
   g.glow(0,0,28,20,'#ffb742',.68);g.glow(0,0,24,41,'#ffbb54',.28)
 })
 reg('offering','蓝布供台','灯会陈设',g=>{
   g.box(-10,-7,0,20,14,7,oak[3]);g.box(-11,-8,5,22,16,3,tile[5])
   for(let j of [-1,1])g.box(j*10-1,-8,1,2,16,6,tile[4])
   g.cyl(1,-1,8,4.2,1.1,copper[6],12);ball(g,1,-1,11,2.5,crimson)
   for(let s of [-1,1]){g.cyl(s*7,2,8,1.65,3.4,iron[5],8);g.cyl(s*7,2,11.4,1.15,.2,crimson[3],8)}
 })
 for(const [kind,label,a,b,n,d,sz] of [
    ['westFlag','西侧长旗',[-50,33,13],[-10,10,43],7,7.2,6.3],
    ['eastFlag','东侧长旗',[47,-40,13],[10,-10,44],7,4,6.2],
    ['rearFlag','后围旗',[-49,-12,18],[-10,10,43],3,4,5],
    ['frontFlag','入口短旗',[-13,36,12],[5.5,34.5,12],2,1.2,6]
 ]){
   reg(kind,label,'灯会陈设',g=>{
     bunting(g,a,b,n,d,sz)
     g.cyl(a[0],a[1],0,1,a[2]+3,oak[3],8);g.cyl(a[0],a[1],a[2],1.62,1.2,cloth[4],8)
     if(kind==='frontFlag')g.cyl(b[0],b[1],0,.88,b[2]+.6,oak[3],8)
   })
 }
 reg('frontFlagMirror','入口短旗 · 东','灯会陈设',g=>{bunting(g,[36,-13,12],[34.5,5.5,12],3,3,5);g.cyl(36,-13,0,1,15,oak[3],8);g.cyl(36,-13,12,1.62,1.2,cloth[4],8);g.cyl(34.5,5.5,0,.88,12.6,oak[3],8)})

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
 reg('glimmer','靛蓝石柱缠绳','灯会陈设',g=>{
   for(let j of [0,1.66]){
     const q=t=>[Math.cos(t)*9.26,Math.sin(t)*9.26,j+Math.sin(t)*.8]
     for(let i=0;i<12;i++)g.beam(q(i*TAU/12),q((i+1)*TAU/12),1.13,oak[4])
   }
 })
 // Geometry is assembled by local sockets. Every attached part keeps its
 // own centre, rotation, material, seed and editable transform.
 function tileRoad({put},nightMode=false,seed=237){
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
     put(nightMode?'m_blueRoad':'m_gravel',i*150,j*150,0,(i+j+8)%4,'集市路面',seed+i*13+j*19)
 }
 function mount({put,at},u,v,r,group,k=1){
   const c=Math.round(Math.cos(r*Math.PI/2)),s=Math.round(Math.sin(r*Math.PI/2))
   return (id,x=0,y=0,z=0,turn=0,seed=0,scale=1)=>{
     const X=(c*x-s*y)*k,Y=(s*x+c*y)*k
     const item=at('m_'+id,u+X-Y,v+(X+Y)/2,z*k,(r+turn+8)%4,group,seed)
     item.sx=item.sy=item.sz=k*scale
     return item
   }
 }
 function plot(env,u,v,k=1,seed=0){
   mount(env,u,v,0,'商街草地 '+u,k)('lawn',0,0,0,0,seed)
 }
 function house(env,id,u,v,r,k=1,detail=true){
   const [,label,W,D,H,P]=structures.find(p=>p[0]===id)
   const group=label+' '+u, add=mount(env,u,v,r,group,k),w=W/2,d=D/2,inn=id==='inn',smith=id==='smith',bread=id==='bread'
   add(id+'Hull',0,0,1,0,Math.abs(u))
   add(id+'Gable',0,0,H+1);add(id+'Roof',0,0,H+1,0,Math.abs(u));add(id+'Eaves',0,0,H+1,0,Math.abs(u));add(id+'Ridge',0,0,H+1,0,Math.abs(u))
   add('smallVent',-w*.55,-6,H+P-9)
   const door=inn?-3:bread?27:smith?21:15
   if(bread&&detail){
     add('door',w,0,6,3);add('stairs',w,0,1,3)
     add('brassLamp',w,14,21,3)
   }else{
   add(inn?'blueDoor':bread?'redDoor':'door',door,d,6)
   add(inn?'stairs':'porch',door,d,1)
   add('brassLamp',door-12,d+1,20)
   }
   add(inn?'dark':smith?'dark':'glass',-w+16,d,11)
   add('dark',-w*.35,-d,11,2)
   add('glass',w*.36,-d,11,2)
   for(let i of [-1,1])add('dark',-w,i*d*.46,11,1)
   if(!bread||!detail){add('glass',w,d*.46,11,3);add('dark',w,-d*.46,11,3)}
   for(let s of [-1,1])add('scroll',s*(w+1.5),0,H-9,s===1?3:1,0,.7)
   if(!detail)return
   if(inn){
     add('kegSign',-21,d,38)
     add('arch',28,d,38);add('balcony',28,d,36)
     add('fireWindow',29,d,9,0,0,1.35)
     add('scrollRed',39,d,48)
     add('scroll',-42,d,44)
     for(let i of [-1,1]){
       for(let s of [-1,1])add(s===1?'glass':'dark',s*w,i*d*.44,48,s===1?3:1)
       add('dark',i*22,-d,47,2)
     }
     add('trim',-28,d+15,40);add('clothes',7,d+3,15,0,0,.69)
     add('brassLamp',37,d,25);add('brassLamp',w,10,24,3)
     add('menu',18,d+19,1,0,0,1.2)
     add('barrel',-29,d+9,1);add('barrel',-41,d+12,1)
     add('barrel',w+8,15,1);add('barrel',w+10,2,1)
     add('bush',26,d+7,1);add('bush',38,d+7,1,0,4)
     add('bush',-20,d+8,1,0,8,.55)
   }else if(smith){
     add('shieldTriad',door,d+1,32)
     add('swordRack',-10,d+8,1)
     add('brassLamp',-35,d,23)
     add('bush',42,d+4,1)
   }else if(bread){
     add('bakeryShade',0,d+1,39,0,0,.91)
     add('bakeryShelf',3,d+13,1,0,0,.92)
     add('bakerySign',-18,d+2,23,0,0,.68)
     add('bakerySign',30,d+3,21,0,0,.72)
     add('breadBin',37,d+11,1)
     add('brassLamp',44,d+1,24)
     add('bush',-40,d+8,1)
   }
 }
 function shop(env,id,u,v,r,k=1){
   const group={armory:'刀剑摊',trinkets:'宝物摊',fish:'鱼摊',bakery:'面包摊'}[id]+' '+u
   const a=mount(env,u,v,r,group,k)
   a('stall',0,-10,1);a(id+'Shade',0,-10,37);a(id+'Shelf',0,6,1);a(id+'Sign',0,1,34,0,0,.91)
   a('brassLamp',18,7,19,0,0,.7)
   if(id==='trinkets'){a('jars',9,7,14.25);a('pot',26,5,1);a('crate',26,14,1);a('jars',26,14,9.75)}
   a(id==='armory'?'swordRack':'barrel',-28,10,1)
   a('crate',-28,-2,1);a(id==='fish'?'pot':'bush',29,-4,1)
 }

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
   const layers=['#627453','#6b7b54','#778653','#7e9251','#8f9d56','#9aa45b','#a2af5e','#a8b358']
   for(let i=0;i<layers.length;i++)g.cyl(0,0,.13+i*.105,76-6.4*i,.13,layers[i],42)
   for(let i=0;i<46;i++){
     const a=TAU*i/46,x=Math.cos(a)*75,y=Math.sin(a)*75
     g.cyl(x,y,-.12,3+rand()*9,.41,layers[0],8)
     for(let j=0;j<3;j++)g.cyl(x+rand()*14-7,y+rand()*14-7,0,1+rand()*1.68,.39,layers[j%2],6)
   }
   for(let i=0;i<4;i++)g.cyl(50+i*4,51+i*3,.55,7+rand()*4,.28,'#805454',9)
 })
 reg('backRope','后围旗 · 东','灯会陈设',g=>{
   bunting(g,[-9,-51,13],[10,-10,44],4,5,6)
   g.cyl(-9,-51,0,1,16,oak[3],8);g.cyl(-9,-51,13,1.62,1.2,cloth[4],8)
 })
 function shrine(env,u,v,k,festival){
   const a=mount(env,u,v,0,festival?'夜祭主台':'晶石广场',k)
   if(festival)a('nightLawn');else a('dais',0,0,0,0,7,1.075)
   for(let i=0;i<4;i++)a('arc'+i,0,0,1)
   if(festival){
     for(const side of [-1,1]){
       const blade=a(side===1?'east':'west',side*.05,-side*.05,1,0,0,.741)
       blade.sz=k*(side===1?1.027:.965)
       const rope=a('glimmer',side*8.25,-side*8.25,side===1?45:44,0,0,.775)
       rope.sz=k
       a('tallCandle',20+side*14.5,20-side*14.5,1,0,0,.79)
     }
     for(let flag of ['westFlag','eastFlag','rearFlag','backRope','frontFlag','frontFlagMirror'])a(flag)
     for(let [i,[x,y,t,z]] of [[174,201,1.48,11],[193,209,1.31,11],[201,213,1.8,11],[189,216,1.3,11],[211,215,2,11],[220,215,1.32,11],[316,217,1.6,11],[328,215,1.39,11],[334,214,1.95,11],[349,210,1.66,11],[358,207,1.26,11],[368,202,1.57,11],[316,230,1.53,1],[323,233,1.82,1],[330,236,1.13,1]].entries()){
       const ob=env.at('m_candle',x,y,z,0,'石沿烛群',i)
       ob.sx=ob.sy=1.59;ob.sz=t
     }
     for(let [i,[x,y]] of [[82,75],[108,166],[165,115],[222,153],[367,117],[420,217],[59,197],[225,240],[89,226],[381,154],[410,88],[188,187],[344,186],[321,162],[180,132]].entries()){
       env.at('m_daisies',x,y,1.4,0,'星点野花',i)
     }
   }else{
     for(const side of [-1,1]){let tip=a(side>0?'east':'west',0,0,1,0,0,.741);tip.sz=.96};a('orb',0,0,31)
     for(let i=0;i<12;i++)a('daisies',Math.cos(i*TAU/12)*33,Math.sin(i*TAU/12)*33,1.2,0,5+i)
     a('coping',31,31,1,0,0,.65)
   }
 }
 scene('plaza','日间广场',{width:600,height:338,background:'#946f54'},env=>{
   tileRoad(env)
   for(const [i,x,y,s] of [[1,509,88,1.29],[2,257,45,.94],[3,218,123,.64],[4,64,199,.86],[5,126,260,.95],[6,550,273,.48],[7,62,42,1.09],[8,37,309,.82],[9,463,69,.88],[10,559,61,.86],[11,369,224,.86],[12,345,338,.86],[13,76,256,.93],[14,548,238,.47],[15,288,95,.43],[16,331,174,.63],[17,399,225,.86]])plot(env,x,y,s,i)
   house(env,'inn',509,75,0,1.1)
   house(env,'smith',242,41,3,1.06)
   house(env,'goods',-17,171,0,1.11)
   const forge=mount(env,146,52,0,'锻炉庭院',1.13)
   forge('furnace',0,0,1);forge('chimney',0,0,34)
   forge('anvil',28,6,1);forge('barrel',-29,4,1);forge('pot',-24,17,1)
   forge('mineFence',-24,34,1);forge('barrel',-29,13,1)
   mount(env,180,120,3,'刀剑摊外')('mineFence',0,0,1,0,0,.65)
   mount(env,187,128,3,'刀剑摊外')('bush',0,0,1,0,2,1.37)
   mount(env,32,50,3,'锻炉西院')('bush',0,0,1,0,3,1.05)
   mount(env,63,33,3,'锻炉西院')('mineFence',0,0,1)
   shop(env,'armory',246,111,3,1.18)
   shop(env,'trinkets',72,194,3,1.3)
   mount(env,109,230,0,'宝物店前')('rug',0,0,1.42)
   mount(env,161,211,0,'路口旗饰')('flags',0,0,0)
   mount(env,549,277,3,'旅行商铺')('freestanding',0,0,1,0,0,1.09).sz=1.43
   mount(env,535,272,0,'旅行商铺')('barrel',0,0,1)
   mount(env,558,278,0,'旅行商铺')('crate',0,0,1)
   mount(env,564,272,0,'旅行商铺')('menu',0,0,1,3,0,.66)
   mount(env,529,276,0,'旅行商铺')('bush',0,0,1)
   shrine(env,365,202,1,false)
   house(env,'goods',245,385,0,1,false)
   house(env,'goods',440,392,0,1,false)
   for(let i=0;i<3;i++)mount(env,18+i*36,34-i*4,0,'北侧树篱')('tree',0,0,0,0,i)
   mount(env,102,225,3,'宝物店前')('terrace',0,0,2,0,0,.83)
   mount(env,6,245,3,'旧货摊')('chest',0,0,1.4,0,0,1.31)
   mount(env,163,271,3,'旧货摊')('cart',0,0,1)
   mount(env,77,321,3,'旧货摊')('flags',0,0,1,0,0,.73)
   mount(env,86,286,3,'旧货摊')('barrel',0,0,1)
   mount(env,94,280,3,'旧货摊')('crate',0,0,1)
   mount(env,478,125,3,'酒馆街桌')('bush',0,0,1,0,3,1.34)
   mount(env,522,128,3,'酒馆街桌')('bush',0,0,1,0,4,1.24)
   mount(env,421,108,0,'酒馆路标')('arrow',0,0,1,0,0,.84)
   mount(env,594,104,3,'酒馆街桌')('terrace',0,0,1.44)
   mount(env,417,183,3,'草坪野餐')('coping',0,0,1.1,0,0,.83)
   mount(env,549,287,0,'旅行商铺')('crate',0,0,1)
   mount(env,549,287,0,'旅行商铺')('jars',0,0,9.54)
   house(env,'goods',-11,343,0,.97,false)
   const fence=mount(env,22,45,3,'锻炉西院')
   fence('mineFence',0,0,1);fence('barrel',13,0,1);fence('crate',23,0,1);fence('barrel',32,0,1)
   const edge=mount(env,38,264,0,'旧货摊')
   edge('crate',0,0,1);edge('barrel',12,0,1);edge('pot',0,-11,1)
 })
 scene('street','面包街',{width:540,height:304,background:'#946f54'},env=>{
   tileRoad(env,false,747)
   for(const [i,x,y,s] of [[1,317,93,.78],[2,249,94,.65],[3,538,218,1.23],[4,94,189,.76],[5,140,20,.76],[6,273,263,1.24],[7,416,139,.91],[8,34,140,.48],[9,217,227,1.01],[10,351,281,.82],[11,509,167,.8]])plot(env,x,y,s,i)
   house(env,'bread',389,103,0,1.33)
   house(env,'goods',553,91,3,1.07)
   shop(env,'fish',522,217,0,1.29)
   mount(env,511,131,3,'鱼市货堆')('freestanding',0,0,1,0,0,1.29).sz=1.56
   mount(env,461,148,3,'鱼市货堆')('crate',0,0,1,0,0,1.22)
   mount(env,499,236,3,'鱼市货堆')('barrel',0,0,1,0,0,1.22)
   mount(env,522,242,3,'鱼市货堆')('crate',0,0,1,0,0,1.28)
   mount(env,471,126,3,'鱼市货堆')('menu',0,0,1,0,0,1.4)
   const west=mount(env,255,83,0,'陶罐架',1.22)
   west('skyShade',-6,-11,41,0,0,1.31);west('stall',-6,-9,1,0,0,.96)
   for(let i=0;i<3;i++){west('crate',i*12-18,0,1);west('pot',i*12-18,0,10)}
   west('pot',5,13,1);west('barrel',-19,13,1);west('pot',-7,16,1)
   mount(env,192,92,0,'店外蓝陶罐')('pot',0,0,0,0,0,1.58)
   mount(env,155,14,0,'路口货架')('crate',0,0,0,0,0,1.58)
   mount(env,132,6,0,'路口货架')('barrel',0,0,0,0,0,1.25)
   const east=mount(env,455,130,0,'鱼市货堆')
   east('crate',0,0,1);east('barrel',-13,0,1);east('crate',1,10,1);east('pot',-11,11,1)
   const sw=mount(env,205,226,0,'路边货堆',1.2)
   sw('crate',0,0,0);sw('barrel',12,0,0);sw('barrel',22,1,0);sw('crate',0,0,9)
   house(env,'bread',13,257,0,1.33,false)
   mount(env,65,249,0,'屋顶烟道')('chimney',0,0,71,0,0,1.16)
   house(env,'goods',-8,162,0,1.11,false)
   house(env,'goods',326,314,3,1.07,false)
   for(let [i,x,y,k] of [[1,-31,295,2.59],[2,43,354,2.05],[3,129,363,1.94],[4,199,375,2.00],[5,254,391,2.25],[6,445,24,1.7],[7,507,58,2.17],[8,544,73,2.17]]){
     mount(env,x,y,0,'街边树木')('tree',0,0,0,0,i,k).growth=growth('city')
   }
 })
 scene('festival','夜祭石台',{width:540,height:304,background:'#241e39',night:true,tint:[.40,.445,.805]},env=>{
   tileRoad(env,true)
   shrine(env,270,146,2.36,true)
   const lights=[[43,91],[6,136],[54,163],[17,185],[3,219],[55,221],[86,231],[9,263],[52,273],[105,275],[136,296],[263,311],[367,308],[404,263],[460,266],[491,245],[511,294],[490,188],[531,196],[534,140],[515,103],[482,89]]
   for(let [i,[x,y]] of lights.entries()){
     const ob=env.at('m_lantern',x,y+12,0,0,'纸灯围环',i)
     ob.sx=ob.sy=1.55;ob.sz=1.74
   }
 })
}
