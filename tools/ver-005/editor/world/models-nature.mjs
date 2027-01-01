// Small volumes of sculpted foliage: all coordinates are local to a prefab.
// The profile, bark grain and drooping tips follow the instance seed, independent of camera.
const palette = s => s.split(' ').map(x => '#'+x)
const leaf = [
  palette('173738 1d5041 28704b 489452 7abc56 b3d85b e7ec88'),
  palette('172e3a 1a4647 20604e 338260 55aa68 88cc72 cfe987'),
  palette('283d38 32543e 4a7940 779c43 aec74d dfdc63 f9eb8d')
]
const flame = [
  palette('532a3d 803239 a63c32 d5532e f17a2c ffaa3c ffe17b'),
  palette('45253d 6e2940 9f3943 c84a4e f36858 ff9270 ffd59a'),
  palette('65333c 924736 ad6034 d8852b eead2c ffd44b fff09a')
]
const needles = [
  palette('152e36 163e3d 20564c 28715a 41905e 69b864 b5d878'),
  palette('15263a 1d3948 215656 34776d 56a57e 8ac595 c5f0bc'),
  palette('1a2e43 214255 2c5d71 538697 90bcc9 cae2df f6fff3')
]
const strands = [
  palette('113941 1b5048 226b54 419259 6ab85e 9ed970 d4f08e'),
  palette('162d42 1e4450 256357 378378 44aca0 71d4ac bbf8bc'),
  palette('25254b 393356 61507d 9267a9 c88cc0 efb1cb fce3de')
]
const bark = palette('392634 543038 704233 98593a bf8141 e6ad58 ffda88')
const stone = [
  palette('2e3246 3e4055 595e72 768094 929ba6 b6bdc0 dbd7c4'),
  palette('2d3147 384c58 4f6567 6e8380 9ba897 c1c8a6 eeebbf'),
  palette('372840 504258 655173 806a8b 99859f c7a9b1 f2d4c3')
]
const blossom = [
  palette('a22c42 ed4b47 ff8870 ffd67a'),
  palette('6d376c a264bd e69fe5 fbe6cf'),
  palette('dc8d2c ffcd45 fff6b6 f29a26')
]
const cycle=Math.PI*2, cos=Math.cos,sin=Math.sin,round=Math.round
const clip=(v,l=0,h=6)=>Math.max(l,Math.min(h,v))
function natureBrush(b,seed=1) {
  let state=(seed|0)^0x39a4c9d1
  function r() {
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  const n=(limit=2)=>Math.floor(r()*limit)
  function put(x,y,z,w,d,h,c){b(round(x),round(y),round(z),w,d,h,c)}
  function line(x,y,z,X,Y,Z,c,w=1) {
    let len=Math.max(Math.abs(X-x),Math.abs(Y-y),Math.abs(Z-z),1)
    for(let i=0;i<=len;i++){
      let k=i/len
      put(x+(X-x)*k,y+(Y-y)*k,z+(Z-z)*k,w,w,w,c)
    }
  }
  // Horizontal spans keep a full, rounded crown cheap to instance.
  function lobe(x,y,z,w,d,h,p,shade=0,rough=true) {
    const tilt=(r()-.5)*.30
    for(let dz=-h+1;dz<h;dz++){
      const q=dz/h, v=1-q*q
      const tail=Math.floor(Math.sqrt(v)*d)
      for(let j=-tail;j<=tail;j++){
        const span=w*Math.sqrt(Math.max(0,v-j*j/(d*d)))
        const off=tilt*j
        const a=round(off-span+(rough?r()-.5:0)),end=round(off+span+(rough?r()-.5:0))
        const lit=q*3.05+j/d*.42
        const band=clip(Math.floor(2.65+lit)+shade,0,5)
        put(x+a,y+j,z+dz,Math.max(1,end-a+1),1,1,p[band])
      }
    }
  }
  function tuft(x,y,z,p,scale=1) {
    const a=n()
    put(x,y,z,2+scale,1+scale,1,p[4])
    put(x+a,y,z+1,1+scale,1,1,p[5])
    if(n(3))put(x+1,y+1,z+1,1,1,1,p[6])
    if(n())put(x-1,y+1,z,1,1,1,p[5])
  }
  function root(x,y,len,angle,rad=3){
    for(let i=0;i<len;i++){
      const t=i/len,h=1+Math.floor(rad*(1-t)**2*1.8)
      const a=angle+.25*sin(4*t)
      const X=x+i*cos(a),Y=y+i*sin(a)
      put(X,Y,0,t<.77?2:1,t<.85?2:1,h,bark[1])
      put(X,Y,h-1,1,1,1,bark[2+n()])
    }
  }
  function trunk(height,wide,p,curve=0) {
    const start=r()*cycle
    for(let i=0;i<7;i++)root(15,15,7+n(5),start+i*cycle/7,wide)
    for(let z=0;z<height;z++){
      let size=wide+(z<3?1:0)-(z>height*.64?1:0)
      const x=15+round(curve*sin(z/6)),y=15+round(curve*(cos(z/6)-1))
      put(x-size+1,y-size,z,size*2-1,2*size+1,1,bark[1])
      put(x-size,y-size+1,z,2*size+1,2*size-1,1,bark[2])
      for(let i=-size+1;i<size;i++){
        const v=(13+i*2+Math.floor((z-i)/7))%5
        put(x+i,y+size,z,1,1,1,bark[v===1?1:v===3?4:3])
        put(x+size,y+i,z,1,1,1,bark[v===2?3:v===4?1:2])
      }
    }
    for(let i=0;i<9;i++){
      const a=r()*cycle
      tuft(15+cos(a)*7,15+sin(a)*7,0,p)
    }
  }
  function crown(p,willow=false,short=false) {
    const delta=n(4)-(short?4:0)
    trunk(36+delta,willow?4:3,p,willow?2:1)
    const origin=r()*cycle, group=[]
    for(let i=0;i<8;i++){
      const a=i*cycle/8+origin+.09*r(),dx=cos(a),dy=sin(a)
      let h=26+delta+n(5)
      const X=15.5+dx*(11+n(2)),Y=15.5+dy*(11+n(2))
      const bend=14+n(6)+delta
      line(14,14,bend,14+dx*7,14+dy*7,bend+4,bark[1],3)
      line(14+dx*7,14+dy*7,bend+4,X,Y,h,bark[2],2)
      line(15,15,bend+2,15+dx*7,15+dy*7,bend+6,bark[3])
      group.push([X,Y,h,6+n(2),6,5,-1])
    }
    group.push([15,15,31+delta,11,11,9,-1])
    for(let i=0;i<6;i++){
      const a=(i+.45)*cycle/6+origin
      group.push([15+cos(a)*9,15+sin(a)*9,35+delta+n(4),7,7,6,0])
    }
    group.push([15+n(3),15-n(3),42+delta,9,8,7,0])
    for(const [x,y,z,w,d,h,s] of group){
      lobe(x,y,z,w,d,h,p,s)
      // Split every mass into asymmetric secondary lobes with skylit edges.
      const satellites=willow?2:4
      for(let j=0;j<satellites;j++){
        const a=j*cycle/satellites+.65*r(),X=x+w*.74*cos(a),Y=y+d*.74*sin(a),Z=z+n(4)
        lobe(X,Y,Z,3,3,3,p,s)
        if(n(4))tuft(X-1,Y,Z+2,p)
        if(n())put(X,Y+1,Z-3,2,2,2,p[1])
      }
      for(let j=0;j<5;j++){
        const a=r()*cycle,t=.15+r()*.75
        tuft(x-1+cos(a)*w*t,y+sin(a)*d*t,z+Math.floor(h*Math.sqrt(1-t*t))-1,p,n())
      }
    }
    if(willow)for(let i=0;i<49;i++){
      const a=i*cycle/49+origin,dx=cos(a),dy=sin(a),r0=16+n(3)
      const h=28+delta+n(4), len=6+n(9)+round(4+4*cos(5*a))
      const hue=n(3)
      for(let k=0;k<len;k++){
        const rad=r0+(k<4?k*.5:2)-k*.09
        const X=15+dx*rad+.7*sin(k/4),Y=15+dy*rad
        const c=k>=len-2?2:3+hue-(k>len/2?1:0)
        put(X,Y,h-k,k<len*.72?2:1,1,1,p[c])
        if(k%4===2)put(X+dx,Y+dy,h-k-1,1,1,2,p[c+1])
      }
    }
  }
  function pine(p) {
    const delta=n(4)
    trunk(43+delta,2,p)
    for(let i=0;i<5;i++){
      const z=13+i*8+delta,size=14-2*i
      const origin=r()*cycle
      for(let j=0;j<10;j++){
        const a=origin+cycle*j/10
        const len=size-1+n(4)
        for(let t=0;t<7;t++){
          const dist=len*(t+1)/7, X=15+cos(a)*dist,Y=15+sin(a)*dist
          const Z=z+8-t-(t>4?1:0)+n()
          const w=round((1-t/9)*size/3.7)+1
          put(X-w,Y-w,Z-2,2*w,2*w,2,p[0+(t>3?1:0)])
          put(X-w,Y-w,Z,2*w,2*w,2,p[2+(j%2)])
          put(X-w+1,Y-w+1,Z+2,2*w-1,2*w-1,1,p[3+(j%3===0?1:0)])
          if(t>3&&n(3))tuft(X-1,Y,Z+3,p)
          if(t===6)put(X,Y,Z-3,1,1,2,p[1])
        }
      }
    }
    for(let i=0;i<14;i++){
      const w=1+Math.floor((13-i)/3)
      put(15-w,15-w,50+delta+i,2*w,2*w,1,p[2+(i>6?1:0)])
      put(15,14+w,50+delta+i,1,1,1,p[4+(i>9?1:0)])
    }
  }
  function herbs(p,flower,glow=false) {
    for(let i=0;i<19;i++){
      const X=2+n(12),Y=2+n(12),h=2+n(4)
      put(X,Y,0,1,1,h,p[2+n(2)])
      put(X+(X<8?-1:1),Y,h-1,1,1,2,p[4+n()])
      if(flower&&i%3===0){
        put(X-1,Y,h,3,1,1,flower[1])
        put(X,Y-1,h,1,3,1,flower[2])
        put(X,Y,h+1,1,1,1,flower[3])
      }else if(glow&&i%4===0)put(X,Y,h,1,1,1,p[6])
    }
  }
  function bush(p,v){
    for(const [x,y,z,w,h] of [[5,5,3,4,4],[10,6,4,4,5],[9,10,3,4,4],[5,10,3,3,3]]){
      lobe(x,y,z,w,w,h,p)
      tuft(x-1,y,z+h-1,p)
      if(n(3)){
        put(x+2,y+2,z+1,2,2,2,blossom[v][0])
        put(x+2,y+2,z+3,1,1,1,blossom[v][2])
      }
    }
  }
  function stonePile(p,v){
    for(const [x,y,w,h] of [[6,6,6,8],[11,9,4,5],[5,12,3,3],[13,4,2,2]]){
      for(let z=0;z<h;z++){
        const wd=round(w*(1-.42*z/h)),cut=Math.max(1,round(wd*.5))
        const dx=x+Math.floor(z/4)
        put(dx-wd,y-wd+cut,z,2*wd,2*(wd-cut)+1,1,p[z<2?1:3])
        put(dx-wd+cut,y-wd,z,2*(wd-cut)+1,2*wd,1,p[z<2?1:4])
        if(z===h-1){
          put(dx-wd+1,y-wd+1,z,2*wd-2,2*wd-2,1,p[5])
          put(dx-wd+1,y+wd-1,z,wd,1,1,p[6])
        }
      }
    }
    if(v===1){tuft(4,6,8,leaf[1]);tuft(8,10,4,leaf[1])}
  }
  function fungi(v){
    const p=[flame[0],strands[1],strands[2]][v]
    for(const [x,y,h,w] of [[6,6,6,4],[12,9,3,2],[6,12,2,2]]){
      put(x-1,y-1,0,2,2,h,'#ddaf7b')
      put(x-1,y,1,1,1,h-1,'#ffe8ac')
      lobe(x,y,h,w,w,Math.max(2,w-1),p,0,false)
      put(x-1,y+1,h+w-2,1,1,1,'#fff3c5')
      if(w>2){
        put(x+2,y+1,h+2,2,1,1,'#fff3c5')
        put(x-2,y+3,h+1,1,1,1,'#fff3c5')
        put(x+1,y-2,h+2,1,1,1,'#fff3c5')
      }
    }
    tuft(8,9,0,leaf[v]);tuft(1,7,0,leaf[v])
  }
  function cutWood(fallen,v) {
    const p=[bark,palette('38323c 543737 635044 8b6d4f b68b58 d7b980 f2ce90'),palette('423044 4c3532 683c2d 92543b d0814a ebad6a ffda8d')][v]
    if(!fallen)for(let j=0;j<5;j++)root(7,7,7,j*cycle/5,3)
    const h=fallen?27:7
    for(let j=-5;j<=5;j++)for(let k=-5;k<=5;k++){
      const dist=Math.hypot(j+.3,k-.3)
      if(dist>5.3)continue
      const end=dist>4.35?p[1]:dist>3.55?p[5]:dist>2.8?p[4]:dist>1.2?p[5]:p[3]
      const side=p[1+n(3)]
      if(fallen){
        put(2,8+j,4+k,h,1,1,side)
        put(2,8+j,4+k,1,1,1,end)
        put(1+h,8+j,4+k,1,1,1,end)
      }else{
        put(8+j,8+k,0,1,1,h,side)
        put(8+j,8+k,h,1,1,1,end)
      }
    }
    if(fallen){
      line(10,8,7,13,8,12,p[2],3)
      put(13,8,14,3,3,1,p[4])
      for(let j=0;j<5;j++)tuft(14+n(10),6+n(4),9,leaf[v])
    }else tuft(2,6,6,leaf[v])
  }
  return {crown,pine,herbs,bush,stonePile,fungi,cutWood}
}
function natureModel(name,w,d,fn){
  return {name,w,d,make(b,variant=0,seed=1){fn(natureBrush(b,seed),Math.abs(variant|0)%3)}}
}
// A decorative field is authoring data, independent of player farm plots.
function field(b,v=0){
  b(0,0,0,80,80,2,'#703d35')
  const color=['#fac258','#e78131','#bb4144'][v]
  for(let j=0;j<8;j++){
    b(0,j*10+1,2,80,8,2,'#aa623c')
    for(let i=0;i<8;i++){
      const x=i*10+2,y=j*10+2,h=2+(i+2*j)%5
      b(x,y,4,6,6,3,'#4b7836');b(x+2,y+2,6,2,2,h,'#82a244')
      b(x+1,y+1,5+h,4,4,3,color)
    }
  }
}
export const nature = {
  field:{name:'丰收菜畦',w:5,d:5,make:field},
  oak:natureModel('翠冠橡树',2,2,(s,v)=>s.crown(leaf[v])),
  pine:natureModel('雾杉',2,2,(s,v)=>s.pine(needles[v])),
  maple:natureModel('金焰枫',2,2,(s,v)=>s.crown(flame[v],false,true)),
  willow:natureModel('溪畔垂柳',2,2,(s,v)=>s.crown(strands[v],true)),
  bush:natureModel('浆果丛',1,1,(s,v)=>s.bush(leaf[v],v)),
  flowers:natureModel('野花',1,1,(s,v)=>s.herbs(leaf[v],blossom[v])),
  rock:natureModel('风蚀岩',1,1,(s,v)=>s.stonePile(stone[v],v)),
  mushroom:natureModel('斑点菇',1,1,(s,v)=>s.fungi(v)),
  grass:natureModel('星露草',1,1,(s,v)=>s.herbs(leaf[v],null,true)),
  log:natureModel('倒木',2,1,(s,v)=>s.cutWood(true,v)),
  stump:natureModel('树桩',1,1,(s,v)=>s.cutWood(false,v))
}
