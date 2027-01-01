// BlockShire · 村镇工艺与旅人。尺寸以 16 体素为一格，所有物件正面朝 +Y。
const timber=['#442839','#603744','#8c4d40','#b87045','#d99053','#f1b970']
const brass=['#604033','#ae6834','#e5a849','#ffdd80','#fff4be']
const iron=['#27243c','#403b56','#64607a','#9292a4','#c7ced0']
const stones=[
  ['#393852','#56536a','#777689','#9c9ba3','#cbc8b8','#f0dfbe'],
  ['#46374e','#695260','#a0736a','#c79d80','#e9c398','#ffe1ad'],
  ['#27354c','#394f61','#597478','#839992','#aec0ad','#d7e6c8']
]
const cloth=[
  ['#742745','#ab3544','#db5143','#ff8450','#ffba75'],
  ['#193657','#1b596d','#218d90','#4ac0ae','#a0f1cb'],
  ['#462655','#6c3a75','#9452a2','#bf76bf','#ecabd2']
]
const waters=[
  ['#174b7e','#0d789d','#16b2ca','#47e1ec','#9cfcff','#efffff'],
  ['#164762','#137277','#17ae98','#53eab7','#acffdc','#f5fff2'],
  ['#402d81','#6953bf','#858df2','#8bcfff','#c1edff','#ffffff']
]
const twigs=['#2c5744','#467447','#7f9f48','#b4c753']
const W=timber,G=brass,I=iron
const V=v=>Math.abs(Math.trunc(v)||0)%3
function dice(seed){
  let n=(seed|0)^0x3728d5
  return size=>{
    n=Math.imul(n,1664525)+1013904223|0
    return (n>>>0)%size
  }
}
// Integer scanlines and burnt mortar between voussoirs.
function disc(b,cx,cy,z,r,h,c,ri=0){
  for(let j=-r;j<r;j++){
    const u=(j+.5)**2
    const x=Math.round(Math.sqrt(r*r-u))
    const a=u>=ri*ri?0:Math.round(Math.sqrt(ri*ri-u))
    if(x<=a)continue
    b(cx-x,cy+j,z,a?x-a:x*2,1,h,c)
    if(a)b(cx+a,cy+j,z,x-a,1,h,c)
  }
}
function ring(b,x,y,z,r,thick,h,palette,count,offset=0){
  const tau=Math.PI*2
  for(let i=-r;i<r;i++)for(let j=-r;j<r;j++){
    const rr=(i+.5)**2+(j+.5)**2
    if(rr>=r*r||rr<(r-thick)**2)continue
    const n=(Math.atan2(j+.5,i+.5)/tau+1)*count+offset
    const k=Math.floor(n)
    const seam=n-k<.065
    const tone=(k*3+k%4+Math.floor(offset*2))%5
    const c=seam?palette[1]:palette[tone===1?4:tone===2?2:3]
    b(x+i,y+j,z,1,1,h,c)
    if(!seam&&h>1)b(x+i,y+j,z+h-1,1,1,1,palette[tone===1?5:tone===2?3:4])
  }
}
function dot(b,x,y,z,c){b(x,y,z,1,1,1,c)}
function star(b,x,y,z,c){
  b(x-1,y,z,3,1,1,c); b(x,y,z-1,1,1,3,c)
}
function crystal(b,x,y,z,r,p){
  // A diamond in plan, with separately coloured cut faces.
  for(let dz=0;dz<r*3;dz++){
    const k=Math.min(r,1+Math.floor(dz*.75),1+Math.floor((3*r-1-dz)*.68))
    for(let j=-k;j<k;j++){
      const a=k-Math.floor(Math.abs(j+.5))
      b(x-a,y+j,z+dz,a,1,1,p[dz>=r*2?4:dz<r?2:3])
      b(x,y+j,z+dz,a,1,1,p[dz>=r*2?3:dz<r?0:1])
      if(j===k-1)dot(b,x-1,y+j,z+dz,p[dz>r?5:3])
      if(dz===r*3-1)b(x-a,y+j,z+dz,2*a,1,1,p[5])
    }
  }
}
function fountain(b,v,seed){
  const s=stones[V(v)],p=waters[V(v)],rand=dice(seed)
  const disk=(z,r,h,c,t=0)=>disc(b,24,24,z,r,h,c,t)
  disk(0,24,1,s[1]);disk(1,23,1,s[2])
  ring(b,24,24,2,22,4,3,s,20,.5)
  disk(5,22,1,s[1],18)
  ring(b,24,24,6,23,5,2,s,20)
  disk(2,18,3,p[0]); disk(5,18,1,p[1]); disk(5,16,1,p[2])
  for(let n=0;n<65;n++){
    const i=rand(30)-15,j=rand(30)-15
    if(i*i+j*j<209)b(23+i,24+j,5,1+rand(3),1,1,p[1+rand(4)])
  }
  disk(6,8,1,s[1]);disk(7,7,2,s[3]);disk(9,6,1,s[2])
  disk(10,5,1,G[2]);disk(11,4,5,s[3]);disk(16,5,1,G[1])
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    b(23+dx*4,23+dy*4,10,2,2,7,s[4])
    b(23+dx*5,23+dy*5,12,2,2,3,G[2])
    b(23+dx*5,23+dy*5,13,2,2,1,p[4])
  }
  disk(17,7,1,s[2]);disk(18,8,1,s[3]);disk(19,10,1,s[1])
  ring(b,24,24,20,10,2,2,s,12)
  disk(20,8,2,p[2]); disk(21,8,1,p[3])
  disk(22,4,1,G[1]);disk(23,3,1,G[3]);disk(24,2,2,p[3])
  for(let n=0;n<6;n++){
    const dx=Math.cos(Math.PI*n/3),dy=Math.sin(Math.PI*n/3)
    const x=d=>23+Math.round(d*dx),y=d=>23+Math.round(d*dy)
    // Each water arc spans the lip, then accelerates into the pool.
    for(let t=0;t<=24;t++){
      const t0=t/24,d=7+7*t0,z=Math.round(22+5*t0-21*t0*t0)
      b(x(d),y(d),z,2,2,2,p[2+(t%5===0?2:1)])
      dot(b,x(d),y(d)+1,z+1,p[4])
    }
    disc(b,x(14)+1,y(14)+1,6,3,1,p[3],2)
    b(x(14),y(14),6,2,2,2,p[5])
    dot(b,x(12),y(12),8,p[5]); dot(b,x(16),y(16),9,p[4])
  }
  crystal(b,24,24,27,5,p)
  star(b,18,23,37,p[5]);star(b,30,24,30,p[4])
  dot(b,24,28,42,p[5]);dot(b,20,25,28,p[4])
}
function well(b,v,seed){
  const s=stones[V(v)],q=cloth[(V(v)+1)%3],rand=dice(seed)
  disc(b,16,16,0,14,1,s[1]);disc(b,16,16,1,10,2,waters[0][1])
  for(let k=0;k<3;k++)ring(b,16,16,1+3*k,13,3,3,s,14,k%2*.5)
  ring(b,16,16,10,14,4,2,s,14,.5)
  for(const x of [3,25]){
    b(x,14,10,4,4,21,W[1]);b(x,15,12,4,2,17,W[3])
    b(x,18,12,1,1,17,W[4])
    for(const z of [12,25,28])b(x-1,13,z,6,6,1,I[1])
    for(let j=0;j<6;j++)b(x+1,9+j,29-j,2,14-j*2,1,W[2])
  }
  b(1,15,20,29,2,2,W[4]);b(29,15,16,2,2,6,I[1]);b(29,14,16,3,4,2,W[3])
  for(let x=12;x<=19;x++)b(x,14,19,1,4,4,x%2?W[4]:G[3])
  b(16,17,10,1,1,10,G[2])
  disc(b,16,17,6,3,5,W[2]);disc(b,16,17,10,3,1,I[2],2)
  b(2,5,29,28,22,2,W[1])
  for(let i=0;i<10;i++)b(3,6+i,31+i,26,20-i*2,1,i%2?W[3]:W[2])
  for(let y=2;y<30;y++){
    const h=Math.min(y-2,29-y)
    b(0,y,28+h,32,1,2,W[1])
    for(let k=0;k<32;k+=4)b(k,y,30+h,4,1,2,q[(h%4===0?1:2)+(rand(5)===1?1:0)])
    for(const x of [0,30])b(x,y,30+h,2,1,2,W[4])
  }
  b(0,14,44,32,4,1,q[0]);b(1,15,45,30,2,1,q[3])
}
function lamp(b,v){
  const s=stones[0],p=[[G[2],G[3],'#fffb95','#fffcd7'],waters[1].slice(2),waters[2].slice(2)][V(v)]
  b(4,4,0,8,8,2,s[2]);b(5,5,2,6,6,2,s[4]);b(6,6,4,4,4,4,I[1])
  b(7,7,8,2,2,16,I[0]);b(7,9,8,1,1,16,I[2])
  for(const z of [7,9,20,23])b(6,6,z,4,4,1,G[z===9?1:2])
  b(5,5,24,6,6,1,I[1]);b(4,4,25,8,8,1,G[2]);b(5,5,26,6,6,7,p[1])
  b(6,6,27,4,4,5,p[3]);b(6,5,27,4,6,5,p[2]);b(5,6,27,6,4,5,p[2])
  for(const x of [4,10])for(const y of [4,10])b(x,y,26,2,2,7,I[1])
  b(3,3,33,10,10,1,G[1]);b(3,3,34,10,10,1,I[0])
  for(let k=0;k<4;k++)b(4+k,4+k,35+k,8-2*k,8-2*k,1,I[k===3?2:1])
  b(7,7,39,2,2,2,G[2])
}
function crate(b,v){
  const p=V(v)===1?I:V(v)===2?G:W
  b(1,1,0,14,14,13,W[1])
  for(let k=0;k<4;k++){
    b(2,2+3*k,13,12,3,1,W[2+k%2])
    for(const j of [1,14]){
      b(2,j,1+k*3,12,1,2,W[3-k%2]);b(j,2,1+k*3,1,12,2,W[3-k%2])
    }
  }
  for(const x of [0,14])for(const y of [0,14]){
    b(x,y,0,2,2,15,p[2]);for(const z of [1,12])b(x,y,z,2,2,1,p[3])
    b(x,y,14,2,2,1,p[4])
  }
  for(const k of [0,15]){
    for(const z of [0,12]){
      b(2,k,z,12,1,2,W[4]);b(k,2,z,1,12,2,W[4])
    }
    for(let i=0;i<10;i++){
      b(i+2,k,2+i,3,1,1,W[4]);b(k,i+2,2+i,1,3,1,W[4])
    }
  }
  b(2,1,14,12,2,1,W[4]);b(2,13,14,12,2,1,W[4])
}
function barrel(b,v){
  const p=V(v)===1?G:I
  for(let i=0;i<3;i++)disc(b,8,8,i*5,6+(i===1?1:0),5,W[2])
  for(let n=0;n<12;n++){
    const x=Math.cos(n*Math.PI/6),y=Math.sin(n*Math.PI/6)
    for(let k=0;k<3;k++){
      const r=k===1?6:5
      b(7+Math.round(r*x),7+Math.round(r*y),5*k,2,2,5,W[3+n%2])
    }
  }
  for(const z of [1,4,10,13])disc(b,8,8,z,z===1||z===13?7:8,1,p[2],5)
  disc(b,8,8,14,6,1,W[4]);disc(b,8,8,14,6,1,W[1],5)
  for(const j of [5,8,11])b(4,j,14,8,1,1,W[3])
  if(V(v)===2)disc(b,8,8,15,4,1,waters[0][3])
  else b(9,6,15,2,2,1,W[1])
}
function sign(b,v){
  const p=cloth[V(v)]
  b(6,6,0,4,4,20,W[2]); b(6,9,1,1,1,19,W[4])
  b(5,5,0,6,6,3,stones[0][2]);b(5,5,17,6,6,2,W[4])
  b(1,6,9,13,4,8,W[0]);b(1,6,10,13,4,6,W[4])
  for(let i=0;i<3;i++)b(14+i,6,10+i,1,4,6-i*2,W[3])
  for(const y of [5,10]){
    b(3,y,12,8,1,2,p[0]);b(9,y,11,2,1,4,p[0]);b(11,y,12,2,1,2,p[0])
    dot(b,2,y,10,G[3]);dot(b,2,y,15,G[3])
  }
}
function bench(b,v){
  const p=V(v)===1?I:W
  for(const x of [3,26]){
    for(const y of [3,11])b(x,y,0,3,3,7,p[1])
    b(x,3,6,3,11,2,p[2]);b(x,3,7,2,2,9,p[1])
    b(x,4,10,2,9,2,p[2]);b(x,11,7,2,2,4,p[2])
  }
  for(let i=0;i<3;i++)b(1,5+3*i,7,30,3,1,W[i%2?3:4])
  for(const z of [10,14]){
    b(1,2,z,30,3,3,W[3]);b(1,2,z+2,30,3,1,W[4])
    for(const x of [4,27])dot(b,x,5,z+1,I[2])
  }
  if(V(v)===2)b(7,6,8,8,7,2,cloth[0][2])
}
function fence(b,v){
  const m=[W,stones[0],stones[1]][V(v)]
  for(const z of [4,10]){
    b(0,7,z,16,2,3,m[2]);b(0,7,z+2,16,2,1,m[4])
  }
  b(1,6,0,4,4,15,m[2]);b(1,9,0,1,1,14,m[3])
  b(1,6,15,4,4,1,m[4]);b(2,7,16,2,2,1,m[4])
  for(const z of [5,11])for(const y of [5,10])dot(b,3,y,z,I[1])
}
function wall(b,v,seed){
  const s=stones[V(v)],rand=dice(seed)
  b(0,5,0,16,6,13,s[1])
  for(let k=0;k<4;k++)for(let i=k%2?-4:0;i<16;i+=8){
    const x=Math.max(0,i),w=Math.min(i+7,16)-x
    b(x,5,k*3,w,6,3,s[rand(2)+2]);b(x,5,k*3+2,w,6,1,s[3])
  }
  b(0,4,12,16,8,1,s[1])
  for(let i=0;i<2;i++){
    b(8*i,4,13,8,8,2,s[3]);b(8*i,4,15,7,8,1,s[4])
    if(rand(3)===0)b(8*i,8,16,4,4,1,twigs[rand(3)])
  }
}
function arch(b,v,seed){
  const s=stones[V(v)],rand=dice(seed),p=waters[V(v)]
  // A two-pier gate with a clear central passage.
  for(const x of [3,37]){
    b(x-2,2,0,12,12,2,s[1]); b(x-1,3,2,10,10,3,s[3]);b(x,4,5,8,8,22,s[1])
    for(let k=0;k<6;k++)b(x,4,5+k*4,8,8,3,s[2+rand(2)])
    for(const y of [3,12]){
      b(x+2,y,6,4,1,18,s[3]);b(x+3,y,7,2,1,16,s[1])
      b(x+3,y,11,2,1,5,G[2]);b(x+2,y,12,4,1,3,G[2])
      b(x+3,y,12,2,1,3,p[4])
    }
    for(const z of [4,25,28]){
      b(x-1,3,z,10,10,2,s[2]);b(x-1,3,z+1,10,10,1,s[4])
    }
    b(x-2,2,27,12,12,1,s[3]); b(x,4,30,8,8,2,s[2])
  }
  for(let x=4;x<44;x++){
    const d=Math.abs(x-23.5)
    const z0=28+Math.round(Math.sqrt(Math.max(0,14*14-d*d))*.82)
    const z1=29+Math.round(Math.sqrt(Math.max(0,20*20-d*d))*.88)
    const core=d%4<1?1:2+(Math.floor(d/4)%2)
    b(x,4,z0,1,8,z1-z0,s[core])
    b(x,4,z0,1,8,1,s[1])
    b(x,3,z1,1,10,2,s[4])
  }
  b(21,2,39,6,12,9,s[3]);b(20,2,46,8,12,2,s[4]);b(22,2,38,4,12,2,G[2])
  for(const y of [1,14]){
    b(22,y,41,4,1,4,G[2]);b(23,y,40,2,1,6,G[3])
    b(23,y,42,2,1,2,p[3])
  }
  for(const y of [2,13])for(const x of [9,12,14,32,35]){
    const z=27+Math.floor(Math.sqrt(Math.max(0,400-(x-24)**2))*.88)
    const length=3+rand(9)
    for(let i=0;i<length;i+=2)b(x+rand(3)-1,y,z-i,2+rand(2),2,3,twigs[rand(3)])
    b(x,y,z+3,3,2,1,twigs[3])
  }
}
function banner(b,v){
  const p=cloth[V(v)]
  b(4,4,0,8,8,1,I[1]);b(5,5,1,6,6,2,I[2]);b(7,7,3,2,2,34,W[2])
  b(6,6,3,4,4,2,G[2]);b(6,6,32,4,4,2,G[2])
  b(0,7,30,16,2,2,W[1])
  for(const x of [0,14])b(x,6,29,2,4,4,G[2])
  b(6,6,35,4,4,2,G[2]);b(7,7,37,2,2,2,G[3])
  for(let x=2;x<14;x++){
    const h=9+Math.floor(Math.abs(x-7.5)),y=x<6||x>10?8:9
    b(x,y,h,1,2,30-h,p[(x<3||x>12)?1:x%5===0?3:2])
    b(x,y,h,1,2,2,G[3])
    if([3,4,11,12].includes(x))b(x,6,28,1,4,4,p[2])
    if(x>=4&&x<12){
      const z=4-Math.floor(Math.abs(x-7.5))
      for(const dz of [-z,z])b(x,y,21+dz,1,2,1,G[3])
    }
  }
  b(7,9,20,2,2,3,G[4])
}
function cart(b,v){
  const p=cloth[V(v)]
  b(1,12,5,30,2,2,I[1])
  for(const x of [1,28]){
    for(let y=-6;y<=6;y++)for(let z=-6;z<=6;z++){
      const r=y*y+z*z
      if(r<23&&z!==0&&y!==0&&Math.abs(z)!==Math.abs(y))continue
      if(r<=42)b(x,13+y,6+z,3,1,1,r>33?I[1]:r>22?W[3]:W[2])
    }
    b(x-1,11,4,5,4,4,W[1]);b(x-1,12,5,5,2,2,G[2])
  }
  for(const x of [8,21]){
    b(x,3,7,3,29,2,W[2]); b(x,27,7,3,5,2,W[4])
    b(x,21,0,3,2,7,W[1])
  }
  b(5,3,9,22,20,2,W[1])
  for(let y=3;y<23;y+=4)b(5,y,11,22,3,1,W[3])
  for(const x of [5,25])for(const y of [3,21])b(x,y,9,2,2,10,W[1])
  for(const z of [12,15]){
    for(const x of [5,26])b(x,5,z,1,16,2,W[3])
    for(const y of [3,22])b(7,y,z,18,1,2,W[4])
  }
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const x=7+i*5,y=5+j*4,z=12+(i+j)%2
    const c=i<2?p:V(v)===1?cloth[0]:twigs
    b(x,y,z,4,4,6,c[2]);b(x+1,y+1,z+6,2,2,1,c[3])
    dot(b,x+2,y+2,z+7,W[2]); dot(b,x+1,y+2,z+7,twigs[2])
  }
  for(const x of [5,25])b(x,4,18,2,18,1,W[4])
}
function campfire(b,v,seed){
  const rand=dice(seed),p=[['#a43130','#ed5530','#ffa135','#fff795'],waters[1].slice(1),waters[2].slice(1)][V(v)]
  disc(b,8,8,0,7,1,I[0]);ring(b,8,8,0,8,2,2,stones[0],9)
  for(const xy of [4,10]){
    b(2,xy,2,12,2,2,W[1]);b(xy,2,4,2,12,2,W[2])
    for(const i of [2,13])b(xy,i,4,2,1,2,W[4])
  }
  for(let i=0;i<6;i++){
    const x=5+rand(5),y=5+rand(5),h=4+rand(7)
    for(let j=0;j<h;j++){
      const r=j+3<h?2:1
      b(x-r+Math.floor(j/4),y-r,5+j,2*r,2*r,1,p[Math.min(3,Math.floor(4*j/h))])
    }
    dot(b,x+rand(4),y,6+h+rand(4),p[3])
  }
}
function chest(b,v){
  const p=cloth[V(v)]
  b(0,2,0,16,12,8,W[1]);b(1,2,1,14,12,5,W[3])
  for(let k=0;k<4;k++)b(0,2+k,8+k,16,12-k*2,1,p[k])
  for(const x of [1,12]){
    b(x,1,0,3,14,9,G[1])
    for(let i=0;i<4;i++)b(x,1+i,9+i,3,14-i*2,1,G[2])
    for(const y of [1,14])for(const z of [2,7])dot(b,x+1,y,z,G[3])
  }
  b(0,1,6,16,14,1,G[2]);b(6,14,4,4,1,5,G[3]);b(7,14,5,2,1,2,I[0])
}
function table(b,v){
  const p=cloth[V(v)]
  for(const x of [3,25])for(const y of [2,11])b(x,y,0,4,3,10,W[2])
  b(2,2,9,28,12,2,W[1])
  for(let j=0;j<4;j++)b(0,1+j*4,11,32,3,1,W[4-j%2])
  b(11,0,12,10,16,1,p[2])
  for(const y of [0,15]){
    b(11,y,7,10,1,5,p[1]);b(11,y,8,10,1,1,G[3])
  }
  disc(b,6,8,12,4,1,I[4]);disc(b,6,8,13,3,2,W[4])
  for(const x of [24,27]){
    disc(b,x,x===24?5:10,12,2,5,V(v)===2?I[3]:twigs[0])
    b(x-1,x===24?4:9,17,2,2,2,G[2])
  }
  b(15,7,13,2,2,4,G[3]);b(15,7,17,2,2,1,G[4])
}
// Chibi skeleton. +Y is forward, +X is the actor's left. Alternate arms and feet.
function traveler(b,v,npc,frame){
  const k=V(v),step=frame===1?1:frame===2?-1:0
  const coat=cloth[(k+(npc?2:1))%3],scarf=cloth[(k+(npc?1:0))%3]
  const skin=[['#a95247','#ee9c66','#ffce8e','#ffddae'],['#854343','#bf6950','#e89964','#ffbe83'],['#b75e59','#f6966a','#ffc48c','#ffe1b3']][k]
  const hair=[
    ['#43243c','#75333a','#a64534','#db6742','#ffae5f'],
    ['#241f37','#303150','#494272','#676791','#9795bb'],
    ['#784939','#a76640','#d89148','#f8c767','#ffeb9c']
  ][(k+(npc?2:0))%3]
  for(let j=0;j<2;j++){
    const dx=(j*2-1)*step,x=4+j*5,y=7+dx*2
    b(x,6+dx,2,3,4,4,I[1])
    b(x,y-1,dx<0?1:0,3,5,2,W[0]);b(x,y,1,3,4,2,W[2])
    b(x,y-1,3,3,4,1,W[4])
  }
  b(4,5,4,8,6,6,coat[1]);b(5,6,5,6,6,5,coat[3])
  b(4,5,4,8,7,1,coat[0]);b(4,5,6,8,7,1,W[1]);b(7,11,6,2,1,1,G[3])
  if(npc){
    b(3,5,4,10,6,2,coat[3]);b(5,10,4,6,2,5,G[4]);b(5,11,5,6,1,1,scarf[2])
    for(const x of [5,10])b(x,10,8,1,2,3,G[3])
    b(5,3,5,6,2,3,scarf[2]);b(7,3,6,2,2,1,G[3])
  }else{
    b(4,4,4,8,2,6,scarf[1]);b(3,3,3,10,2,4,scarf[2])
    b(4,3,3,7,1,1,scarf[3])
    b(5,2,5,6,3,5,W[2]);b(5,2,8,6,3,1,W[4]);b(7,2,7,2,1,1,G[3])
    for(let j=0;j<4;j++)dot(b,5+j,11,9-j,W[1])
    b(11,4,2,2,2,6,I[2]);b(10,3,7,4,4,1,G[2]);b(11,4,8,2,2,3,W[1])
  }
  for(let j=0;j<2;j++){
    const dx=(1-j*2)*step,x=2+j*10
    b(x,6+dx,6,2,4,4,coat[2]);b(x,6+dx,6,2,4,1,coat[4])
    b(x,7+2*dx,4,2,3,2,skin[2]);if(!npc)b(x,7+2*dx,4,2,3,1,W[2])
  }
  b(4,5,9,8,7,2,scarf[2]); b(6,11,9,4,2,2,scarf[3]);b(5,12,8,2,1,2,scarf[2])
  b(3,4,12,10,9,7,skin[2]);b(4,5,11,8,7,1,skin[1])
  for(const x of [2,13])b(x,8,13,1,3,2,skin[1])
  for(const x of [5,10]){
    b(x,12,13,2,1,3,I[0]);dot(b,x,12,15,G[4])
    dot(b,x,12,13,coat[1]);dot(b,x===5?4:12,12,13,skin[1])
  }
  b(2,3,15,12,8,5,hair[1]);b(3,2,12,10,5,6,hair[0])
  b(2,4,17,12,9,3,hair[2]);b(3,4,20,10,8,1,hair[3])
  b(5,5,21,6,6,1,hair[3])
  for(const x of [2,12]){
    b(x,8,14,2,4,5,hair[2]);b(x,6,15,2,3,2,hair[3])
    b(x,4,12,2,4,4,hair[1])
  }
  for(const [x,low] of [[3,15],[4,16],[6,17],[8,16],[10,17],[12,16]]){
    b(x,12,low,2,2,19-low,hair[2]);b(x,12,18,2,1,2,hair[3])
  }
  b(4,9,20,3,3,1,hair[4]);b(7,11,20,1,1,1,hair[4])
  if(npc){
    b(4,1,13,8,3,6,hair[2]);b(5,1,19,6,3,1,hair[3])
    b(11,7,17,3,5,3,scarf[2]);b(12,8,18,2,2,3,G[3])
    b(2,3,11,3,4,4,hair[3]);b(11,3,11,3,4,4,hair[3])
  }else{
    b(2,5,17,12,2,3,scarf[1]);b(4,5,20,8,2,2,scarf[2])
    b(12,6,17,2,3,2,G[3]);b(12,5,19,2,2,3,scarf[3])
    b(11,4,21,2,2,2,scarf[4])
  }
}
function hero(b,v,seed,frame=0){traveler(b,v,false,frame)}
function villager(b,v,seed,frame=0){traveler(b,v,true,frame)}

function item(name,w,d,make){return {name,w,d,make}}
export const props={
  fountain:item('星泉',3,3,fountain),
  well:item('瓦顶水井',2,2,well),
  lamp:item('黄铜路灯',1,1,lamp),
  crate:item('木箱',1,1,crate),
  barrel:item('橡木桶',1,1,barrel),
  sign:item('指路牌',1,1,sign),
  bench:item('长椅',2,1,bench),
  fence:item('木栅栏',1,1,fence),
  wall:item('砌石矮墙',1,1,wall),
  arch:item('藤蔓石拱门',3,1,arch),
  banner:item('菱纹旗',1,1,banner),
  cart:item('果商推车',2,2,cart),
  hero:item('旅人',1,1,hero),
  villager:item('花商',1,1,villager),
  campfire:item('营火',1,1,campfire),
  chest:item('黄铜宝箱',1,1,chest),
  table:item('长桌',2,1,table)
}
