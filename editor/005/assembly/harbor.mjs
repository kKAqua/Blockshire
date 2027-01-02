import {makeKit} from './joints.mjs'
import {cabinHouse} from './architecture.mjs'
import {growth,oakCrown,oakTrunk,rootShade,estuaryCrown} from './grove.mjs'
// BlockShire • two complete, editable isometric sets. Units = world pixels.
// No external assets. Timber spans and both tile slopes follow the same
// section, so the end walls fit under the cap in every quarter-turn.
export default function setup({part,scene}){
const pal=s=>s.split(' ').map(c=>'#'+c)
const wood=pal('291e32 412738 58323e 75443e 8e5947 b07956 ce9468 ebba7e')
const plank=pal('402638 603e44 81514d 97624f b0795d c48c6d')
const iron=pal('262239 413a52 685e72 897e88 a7a4a6 ccc9bd eae2cc')
const slate=pal('282339 3d374f 484562 4c5779 5576a0 658dad 87b6d6')
const red=pal('451b34 6c1d32 912536 b42435 d84746 f08662')
const moss=pal('324f3c 456c45 62884d 79994d 96b956 aecf6b')
const leaf=pal('172639 103944 125054 146656 218e60 37ad70 80c962')
const grass=pal('4b5f4f 638359 74915e 879d64 96a860 a3b264 b9c874')
const sand=pal('875747 986249 b07353 c68d59 cea55f e5bc74')
const pier=pal('38313c 574f49 6d675d 867e6f 9b8e76 b4a580 cabb94')
const rope=pal('544044 806050 a58b68 c8b383 e0ce9d')
const sea=pal('26425d 365173 46658b 5579a1 688cab 77a4c0 b4dcdf')
const navy=pal('24314c 354570 425f9d 5687cb 79b5e0 bbe4ec')
const indigo=pal('242236 372d49 453d5f 535071 616188 737da4 93a4c8')
const cabin='林屋 · 建筑',forest='林屋 · 庭院',quay='码头 · 河岸',craft='码头 · 船具',shop='码头 · 鱼铺'
const grove={crown:oakCrown,trunk:oakTrunk,shade:rootShade,deltaCrown:estuaryCrown}
const reg=(k,n,c,fn)=>part('h_'+k,n,c,grove[k]||fn,grove[k]?fn:null)
const rr=seed=>()=>((seed=(Math.imul(seed+29,1664525)+1013904223)>>>0)/4294967296)
function strip(g,x,y,z,dx,dy,dz,p,i){g.box(x,y,z,dx,dy,dz,[p[i],p[i-1],p[Math.max(0,i-2)]])}
function disk(g,x,y,z,rx,ry,h,c,n=12){
 const a=[],b=[]
 for(let i=0;i<n;i++){const t=(i+.5)*2*Math.PI/n;a.push([x+rx*Math.cos(t),y+ry*Math.sin(t),z]);b.push([a[i][0],a[i][1],z+h])}
 const shades=Array.isArray(c)?c:[c,c,c]
 g.face(a.slice().reverse(),shades[2]);g.face(b,shades[0])
 for(let i=0;i<n;i++){let j=(i+1)%n;g.face([a[i],a[j],b[j],b[i]],shades[1+(Math.sin((i+1)*Math.PI*2/n)>.35?1:0)])}
}
function stone(g,x,y,z,rx,ry,h,p,t){
 disk(g,x,y,z,rx,ry,h,[p[t-1],p[t-2],p[t-3]],9)
 disk(g,x-.25,y+.3,z+h-.1,rx*.82,ry*.83,.75,[p[t],p[t-1],p[t-2]],9)
}
function clump(g,x,y,z,r,h,p,i){
 // Asymmetric, overlapping leaf lobes. A faceted shoulder tapers into
 // an off-centre apex. Only the lower ranks take the cool shadow tone.
 const n=r>14?11:8,m=rr(131+Math.round(x*17+y*33+z*13))
 const ring=(spread,lift)=>Array.from({length:n},(_,a)=>{
  const d=2*Math.PI*a/n,t=spread*r*(.85+m()*.32)
  return [x+Math.cos(d)*t-lift*r*.23,y+Math.sin(d)*t+lift*r*.08,z+h*(lift+(m()-.5)*.16)]
 })
 const low=ring(.75,.13),mid=ring(1,.47),high=ring(.76,.82),top=[x-r*.31,y+r*.05,z+h],base=[x,y,z]
 for(let a=0;a<n;a++){
  let b=(a+1)%n
  let shadow=i-(a<Math.floor(n*.32)?2:1),side=i-(a<Math.floor(n*.26)?1:0)
  g.face([base,low[b],low[a]],p[i-2])
  g.face([low[a],low[b],mid[b]],p[shadow]);g.face([low[a],mid[b],mid[a]],p[shadow])
  g.face([mid[a],mid[b],high[b]],p[side]);g.face([mid[a],high[b],high[a]],p[side])
  g.face([high[a],high[b],top],p[i])
 }
}
function floorPatch(g,verts,z,h,c){
 // Between consecutive vertices the outline is linear. Each scan strip
 // is a separate closed slab, not a projected screen polygon.
 const xs=verts.map(p=>p[0])
 for(let x=Math.floor(Math.min(...xs));x<Math.max(...xs);x+=2){
  const hits=[]
  for(let j=0;j<verts.length;j++){
   const [u,v]=verts[j],[a,b]=verts[(j+1)%verts.length]
   if((u>x+1)!==(a>x+1))hits.push(Math.round(v+(b-v)*(x+1-u)/(a-u)))
  }
  hits.sort((a,b)=>a-b)
  for(let j=1;j<hits.length;j+=2)if(hits[j]>hits[j-1])g.box(x,hits[j-1],z,2,hits[j]-hits[j-1],h,c)
 }
}
function sides(g,fn){
 for(let i=0;i<4;i++){
  const along=!(i%2),L=along?64:96
  function wall(u,n,z,a,b,h,c){
   if(i===0)g.box(u,96+n,z,a,b,h,c)
   if(i===1)g.box(64+n,u,z,b,a,h,c)
   if(i===2)g.box(u,-n-b,z,a,b,h,c)
   if(i===3)g.box(-n-b,u,z,b,a,h,c)
  }
  fn(wall,L,along,i)
 }
}
const profile=x=>101-Math.round(Math.abs(x)*1.50-Math.min(4,Math.abs(x)))
reg('sill','双层毛石基座',cabin,g=>{
 g.box(1,1,0,62,94,13,iron[1])
 sides(g,(w,L,a,s)=>{
  for(let row=0;row<2;row++)for(let u=0;u<L;){
   let l=Math.min(L-u,u===0&&row?6:10+(u+s)%5),v=(u+row)%3
   w(u,-2,row*6,l-.4,3+v*.4,5.6,[iron[4],iron[2+v%2],iron[2]])
   if(l>5)w(u+1,-1,row*6+4,l-3,2.4+v*.4,1.5,iron[4])
   u+=l
  }
 })
})
reg('body','竖木板与双山墙',cabin,g=>{
 g.box(2,2,11,60,92,42,plank[1])
 for(let x=1;x<63;x+=2)g.box(x,2,50,2,92,profile(x-31)-59,wood[1])
 sides(g,(w,L,a,s)=>{
  w(1,-2,12,L-2,2,41,plank[1])
  const r=rr(s*33)
  for(let u=1;u<L-2;u+=9){
   const l=Math.min(8.5,L-1-u)
   w(u,-1,12,l,1.25,40,[plank[4],plank[r()>.6?4:3],plank[2]])
   w(u+1,.23,17+Math.floor(r()*16),.78,.26,5+Math.floor(r()*6),plank[2])
   if(a)for(let j=u;j<u+l;j++)w(j,-2,51,1,2.2,Math.max(.75,profile(j-32)-57),[plank[3],plank[2],j===u?plank[1]:plank[2]])
  }
 })
})
reg('frame','柱架、横枋与山墙斜撑',cabin,g=>{
 sides(g,(w,L,a,s)=>{
  for(let u of a?[0,58]:[0,22,74,90]){
   w(u,-5,0,6,7,55,wood[0]);w(u+1,1.9,1,4,.8,51,[wood[3],wood[2],wood[1]])
   w(u+1,2.7,6,.8,.35,38,wood[2]);w(u+.5,2,49,5,1,3,wood[2])
  }
  for(let z of [10,48]){w(1,-3,z,L-2,5,5,wood[0]);w(2,1.95,z+1,L-4,.35,3,[wood[3],wood[2],wood[1]])}
  if(a){
   w(29,-2,51,6,4,46,wood[0])
   let y=s?0:96
   for(let d of [-1,1]){
    g.beam([32+d*30,y,51],[32,y,96],5,wood[1])
    g.beam([32+d*26,y,52],[32+d*11,y,68],3.4,wood[1])
   }
  }
 })
})
reg('round','深口山墙圆窗',cabin,g=>{
 for(let i=-13;i<=13;i++){
  let span=r=>Math.sqrt(Math.max(0,r*r-i*i))
  const w=(r,y,d,c)=>{let h=span(r);if(h>0)g.box(i-.5,y,-h,1,d,h*2,c)}
  w(13.5,0,4,wood[0]);w(12,3.95,.8,[wood[2],wood[1],wood[1]]);w(9,4.7,.8,slate[0]);w(7.9,5.45,.65,[slate[3],slate[3],slate[2]])
 }
 g.box(-4,6,3,3,.46,1,slate[3]);g.box(-5,6,1,1,.46,2,slate[3])
})
reg('panes','后墙十字窗',cabin,g=>{
 for(let y of [30,52]){
  g.box(-3,y,22,3,16,21,wood[0]);g.box(-3.3,y+2,24,.7,12,17,slate[3])
  g.box(-4,y+7,24,1.4,1.6,17,wood[1]);g.box(-4,y+2,31,1.4,12,1.8,wood[1])
 }
 strip(g,-5,27,20,6,46,3,wood,4)
})
reg('door','朱红板门与铁锁',cabin,g=>{
 g.box(-1,-15,0,3,30,37,wood[0])
 for(let j=0;j<5;j++){
  let y=j*4-10
  g.box(2,y,1,1.1,3.6,32,[red[4],red[j%2?2:3],red[1]])
  g.box(3,y+1,5+j*3,.5,1,9,red[2])
 }
 for(let y of [-15,10]){
  g.box(.3,y,0,3,5,37,wood[0]);g.box(3.2,y+1,1,.9,3,35,wood[2])
 }
 for(let z of [7,26])g.box(3,6,z,.8,5,1.5,red[0])
 g.box(3,-8,15,1.2,2,5,iron[0]);g.box(4,-8,17,1.2,2,2,iron[4])
 strip(g,1,-13,0,4,26,1.6,iron,4)
})
reg('awning','门头三排木檐',cabin,g=>{
 g.box(-1,-18,34,4,36,5,wood[0])
 for(let j=0;j<3;j++)strip(g,j*2,-18.5,40-j*1.7,2.1,37,2.8,wood,j===1?3:4)
 g.box(5,-18,34,1,36,3,wood[1])
})
// Each half of the roof has a continuous dark timber underside, a cool
// verge with staggered joints, and separate folded lips along the eaves.
function slope(g,side,p,under){
 let x=a=>side>0?32+a:31-a
 for(let a=0;a<36;a++){
  const z=profile(a)
  if(under){strip(g,x(a),-3,z-9,1,102,7,wood,2);continue}
  g.box(x(a),-5,z-4,1,106,5,[p[5],p[5],p[3]])
  for(let y of [-5.7,101]){
   g.box(x(a),y,z-5,1,.7,6,[p[5],p[4],p[2]])
   if(a<6||a>12&&a<19||a>29)g.box(x(a),y,z-.4,1,.75,1.6,p[6])
  }
 }
 if(under)return
 for(let v of [10,22,33]){
  let t=profile(v)
  for(let j=-4+(v===22?0:10);j<98;j+=19){
   let length=Math.min(16,99-j)
   g.box(x(v),j,t+.7,1,length*.42,.78,[p[5],p[4],p[4]])
   g.box(x(v-1),j+1,profile(v-1)+.7,1,Math.max(1,length*.24),.9,p[6])
  }
 }
 for(let row=0;row<3;row++)for(let y=-4+(row===1?1:9);y<99;y+=19){
  const end=[9,21,35][row]
  for(let j=0;j<4+(y+end)%3;j++){
   let a=end-j
   g.box(x(a),y+(j>3?.8:0),profile(a)+.6,1,1.1,.9,p[j<3?2:3])
   if(j===1||j===2)g.box(x(a),y+1,profile(a)+.8,1,1,.7,p[4])
  }
  if((end+y)%3)g.box(x(end),y+3,profile(end)+1,1,6,.7,p[6])
 }
 for(let y=-5;y<101;y+=18){
  const n=Math.min(17.3,101-y)
  let a=side>0?67:-6
  g.box(a,y,profile(35)-7,3,n,8,[p[4],p[2],p[1]])
  g.box(a,y+1,profile(35)-3,3,n-2,5,[p[5],p[4],p[3]])
  g.box(a,y+3,profile(35)+1.7,3,Math.min(8,n-5),.8,p[6])
 }
}
reg('rafters','双坡木椽与基板',cabin,g=>{for(let s of [-1,1])slope(g,s,slate,true)})
reg('eastTiles','前坡雾蓝瓦',cabin,g=>slope(g,1,slate))
reg('westTiles','背坡雾蓝瓦',cabin,g=>slope(g,-1,slate))
reg('flue','空心石烟囱',cabin,g=>{
 g.box(-6,-6,0,12,12,36,iron[1])
 for(let j=0;j<7;j++){
  let q=j%2?3:-2
  strip(g,-7,-7,j*5,7+q,14,4.6,iron,4)
  strip(g,q+.3,-7,j*5,6.7-q,14,4.6,iron,5)
  strip(g,6.9,-7,j*5,.7,7-q,4.6,iron,4)
 }
 strip(g,-8,-8,35,16,16,3,iron,3)
 for(let x of [-8,4])strip(g,x,-8,38,4,16,6,iron,5)
 for(let y of [-8,4])strip(g,-4,y,38,8,4,6,iron,5)
 g.box(-4,-4,37,8,8,1.3,iron[0])
 g.box(8,-4,40,.6,5,2,iron[4]);g.box(-3,8,39,3,.6,2,iron[4])
})
reg('smoke','炉烟与晨雾',cabin,g=>{
 const p=pal('7e8197 9599a9 a6afb8 b6c2ca c4d1d6 d0dee0 e9ecdf')
 for(const [x,y,z,w] of [[0,0,0,3],[1,-1,4,4],[-2,-1,7,6],[-1,-5,9,5],[-2,-7,13,7],[-3,-6,17,8]])
  clump(g,x,y,z,w,1.1*w,p,5)
})
reg('moss','坡面苔斑与嫩叶',cabin,(g,seed)=>{
 const rnd=rr(seed+142)
 function patch(u,v,a,b,t){
  for(let j=-a;j<=a;j++){
   let x=u+j,h=Math.round(b*Math.sqrt(1-(j/(a+.35))**2))
   if(h&&x>=-4&&x<68)g.box(x,v-h,profile(x-(x<32?31:32))+.75,1,h*2,t*.74-.22,[moss[t],moss[t],moss[t-1]])
  }
 }
 for(let [x,y,a,b] of [[32,21,5,14],[62,19,4,9],[40,93,4,10],[56,55,2,4],[10,74,5,8],[21,6,4,7],[19,95,6,6]]){
  patch(x,y,a+1,b,2);patch(x,y,a,b-1,3);patch(x-1,y,a-2,b-3,4)
  for(let j=0;j<7;j++){
   let u=x+Math.round((rnd()-.5)*(a*2+9)),v=y+Math.round((rnd()-.5)*(b*2+8))
   v=Math.max(-1,Math.min(98,v))
   patch(u,v,1+Math.floor(rnd()*2),2+Math.floor(rnd()*3),j%2?3:4)
   if(j%2===0)patch(u,v,2,3,5);if(j%4===0)patch(u-3,v+1,1,2,4)
  }
 }
})
reg('vine','檐口下垂藤',cabin,(g,s)=>{
 let n=13+s%13
 g.beam([0,0,-n],[0,0,2],1.7,moss[0])
 for(let j=0;j<n;j+=3)g.box(j%2?-3:0,-1,-j,4,2.5,4,[moss[3],moss[1],moss[0]])
})
// Woodland floor. Absolute coordinates below are construction measurements
// on the 512 × 288 contact sheet, transformed onto the ground plane.
function local(x,y){return [(x-475)/5+(y-300)/2.5,(y-300)/2.5-(x-475)/5]}
reg('lawn','林间连片草甸',forest,g=>{
 g.box(-238,-240,-8,587,514,8,['#879d65',grass[0],wood[1]])
})
reg('road','金土与磨损路沿',forest,g=>{
 const pts=[[379,630],[395,601],[419,610],[488,599],[514,576],[591,564],[592,520],[553,515],[548,488],[498,451],[527,439],[568,449],[605,472],[649,477],[693,496],[745,499],[784,482],[801,463],[855,461],[900,448],[1017,462],[1044,479],[1077,552],[1052,590],[967,611],[938,638],[897,684],[934,724],[976,797],[529,790],[512,717],[475,694],[421,678]]
 const q=pts.map(p=>local(...p)),r=rr(41)
 floorPatch(g,q,-.1,.42,sand[3])
 floorPatch(g,q.map(([x,y])=>[x*.973+4.7,y*.967+2]),.2,.22,sand[4])
 for(let j=0;j<q.length;j++){
  const [x,y]=q[j],[a,b]=q[(j+1)%q.length]
  for(let k=0;k<4;k++){
   let f=r()
   g.box(x+(a-x)*f+r()*4-3,y+(b-y)*f+r()*3-2,.32,2+r()*6,1+r()*3,.12+r()*.05,[sand[2],sand[3],grass[2],grass[3],sand[4]][Math.floor(r()*5)])
  }
 }
 for(let [sx,sy,u,v] of [[690,444,14,8],[661,512,16,8],[603,713,25,9],[981,411,11,7],[984,596,8,5]]){
  let [x,y]=local(sx,sy)
  for(let j=0;j<7;j++)g.box(x+r()*u-u*.5,y+r()*v-v*.5,.22,3+r()*7,2+r()*3,.32+r()*.18,sand[j%4?2:3])
 }
})
reg('shade','树下阴草群',forest,(g,s)=>{
 const rnd=rr(s)
 disk(g,0,0,-.13,34,26,.35,[grass[1],grass[0],grass[0]],11)
 disk(g,-3,0,.14,28,21,.2,grass[0],10)
 for(let j=0;j<15;j++){
  let t=rnd()*Math.PI*2,x=Math.cos(t)*30,y=Math.sin(t)*23
  g.box(x-6,y-5,.04,5+rnd()*10,4+rnd()*7,.25+rnd()*.04,grass[j%3?1:2])
 }
})
reg('turf','短草和浅叶',forest,(g,s)=>{
 const rnd=rr(s)
 for(let j=0;j<9;j++){
  let x=rnd()*16-8,y=rnd()*11-5
  g.box(x,y,.08,rnd()*4+2,rnd()*3+.8,.3+rnd()*.1,grass[j%3?2:4])
  if(j%3===0)g.beam([x+1,y+1,.25],[x+2,y+1,2],.7,grass[2])
 }
})
reg('daisy','白雏菊',forest,g=>{
 g.cyl(0,0,0,2,.32,grass[2],7)
 for(let [x,y] of [[-1,0],[0,1],[1,0],[0,-1]])g.box(x-.7,y-.7,.4,1.4,1.4,.93,'#f1eed5')
 g.box(-.65,-.65,1.24,1.3,1.3,.5,'#e7b955')
})
reg('slab','旧灰踏石',forest,(g,s)=>{
 const r=1.5+s%10,t=[pier[4],pier[3],pier[2]]
 disk(g,0,0,.17,r*1.1,r*.85,1.4,t,8)
 disk(g,0,0,1.67,r,r*.78,.7,['#aba092','#9d8a78','#7f6d61'],9)
 const rnd=rr(32+s)
 for(let j=0;j<6;j++){
  let a=rnd()*Math.PI*2
  g.box(r*.55*Math.cos(a)-1.5,r*.48*Math.sin(a)-.7,2.15,1+rnd()*r*.3,1+rnd()*r*.16,.29+rnd()*.05,j%2?pier[4]:pier[3])
 }
})
reg('yardFence','双横木围栏',forest,(g,s)=>{
 let n=Math.abs(s)%80||32
 for(let z of [4,11]){
  g.box(0,-1.1,z,n,2.2,3.2,[wood[4],wood[1],wood[2]])
  g.box(0,-1.22,z-.5,n,2.44,.8,wood[0])
 }
})
reg('yardPost','厚木围柱',forest,g=>{
 g.box(-3,-3,0,6,6,17,[wood[4],wood[2],wood[1]])
 g.box(-2.6,-2.6,16.9,5.2,5.2,.8,wood[4])
 g.box(-1.5,-1.5,17.6,3.2,2.2,.2,wood[3])
 g.box(3,-2,2,.35,1,12,wood[3])
})
reg('trunk','老橡树干与根',forest,(g,s)=>{
 const r=rr(s),size=7+s%4
 for(let j=0;j<6;j++){
  let t=j*Math.PI/3,x=Math.cos(t),y=Math.sin(t)
  g.beam([x*4,y*4,14],[x*size*1.5,y*size*1.5,2.7],6,[wood[1],wood[2]][j%2])
  g.beam([x*size*1.3,y*size*1.3,3.5],[x*size*2.3,y*size*2.3,1.8],3.6,wood[2])
 }
 g.cyl(0,0,0,size,26,[wood[2],wood[2],wood[1]],10)
 g.beam([0,0,15],[3,-2,48],size*1.58,wood[2])
 g.beam([2,-2,41],[-1,0,72],size*1.12,wood[1])
 for(let j=0;j<9;j++){
  let t=j*2.4,x=Math.cos(t),y=Math.sin(t)
  g.beam([x*size*.92,y*size*.92,4],[x*size*.93+1,y*size*.88,17+r()*9],1.5,j%3?wood[1]:wood[3])
  if(j%2===0){
   let z=26+r()*16,u=16+r()*7
   g.beam([1,0,z],[x*u,y*u,z+13],6,wood[1]);g.beam([x*u,y*u,z+12],[x*(u+6),y*(u+5),z+29],4,wood[2])
  }
 }
})
reg('crown','分簇橡树冠',forest,(g,s)=>{
 let r=rr(s),u=.80+(s%7)*.037
 let p=s>=500?pal('221f32 24273a 253349 23394a 1e4955 1e5458 24635e'):pal('19293e 213946 194554 145759 167460 238d62 3c9d70')
 clump(g,0,0,0,34*u,44*u,p,3)
 for(let j=0;j<10;j++){
  let t=j*2.4,a=(j<6?25:14)*u,x=Math.round(Math.cos(t)*a),y=Math.round(Math.sin(t)*a),z=(j<6?3:25)*u+r()*9
  let m=(13+r()*9)*u
  clump(g,x,y,z,m,1.4*m,p,(j<6&&x+y>8)?3:4)
  if(j%3===0)clump(g,x+4,y+2,z+m*.95,m*.52,m*.72,p,5)
 }
 for(let j=0;j<32;j++){
  let t=j*2.4,rad=(j<18?36:24)*u,x=Math.cos(t)*rad,y=Math.sin(t)*rad,z=(j<18?10:31)*u+r()*13
  let f=5+r()*6
  clump(g,x,y,z,f,f*1.3,p,j<18?3:4)
  if(j%4===0){
   for(let a=0;a<3;a++)g.box(x+a*2,y+a%2*3,z+f*.82,2+Math.floor(r()*4),3,2.2,[p[5],p[4],p[3]])
  }
 }
})
reg('berry','红莓灌丛',forest,(g,s)=>{
 let r=rr(s)
 for(let [x,y,z,n] of [[0,0,0,10],[-5,1,1,6],[4,5,1,6],[3,-6,2,7],[-1,0,7,7]]){
  clump(g,x,y,z,n,n+3,leaf,z>4?5:4)
  if(s<500)g.box(x+n*.53,y+n*.38,z+n,1.8,1.75,1.8,[red[5],red[4],red[3]])
 }
 for(let j=0;j<10;j++)g.box(r()*19-10,r()*15-7,1+r()*6,2,2,2,leaf[j%2?3:4])
})
reg('blueSpire','双尖青石柱',forest,g=>{
 for(let [x,y,h] of [[-4,1,70],[6,-2,63]]){
  for(let j=0;j<3;j++){
   const z=[0,24,h-18][j],r=8-j*.8
   g.box(x-r/2,y-r/2,z,r,r,[23,h-43,18][j],[slate[6],slate[j===2?5:4],slate[2]])
   g.box(x+r/2,y-r/2+.75,z+2,.55,1,[15,10,12][j],slate[5])
  }
  g.box(x-2,y-2,h,5,5,1.5,'#a9dcfc')
  for(let j=0;j<5;j++)clump(g,x+Math.sin(j*1.25)*6,y+Math.cos(j*1.25)*7,j%2*5,4,7,moss,j%2?4:3)
 }
 g.cyl(2,2,24,2.7,6,'#b7f9fc',8)
 g.glow(2,2,27,9,'#a7ffff',.35)
})
reg('mail','红顶信箱',forest,g=>{
 g.box(-1,-1,0,2,2,21,wood[1]);strip(g,-5,-3,19,10,6,2,iron,3)
 g.box(-5,-3.3,21,10,6.6,5,[red[4],red[3],red[2]])
 g.box(-5,-2,26,10,4,1,red[4]);g.box(5,-2.6,21,.5,5.2,4,red[3])
 g.box(5.45,-1.6,23,.3,3.2,.72,iron[0])
})
reg('chop','树桩与斧头',forest,g=>{
 for(let j=0;j<5;j++){let x=Math.cos(j*1.26),y=Math.sin(j*1.26);g.beam([x*5,y*5,6],[x*9,y*9,1.5],3,wood[1])}
 g.cyl(0,0,0,6,9,[wood[4],wood[2],wood[1]],10)
 g.cyl(0,0,9,5,.6,wood[5],10);g.cyl(0,0,9.6,2.8,.35,wood[4],10)
 strip(g,-3,-2,9.6,4,4,5,iron,4)
 g.box(-3,-2,10,1,4,2,iron[5]);g.beam([-1,0,13],[6,-4,21],2,wood[1])
})
reg('tun','矮脚双箍酒桶',forest,g=>{
 const p=[wood[4],wood[3],wood[2]]
 g.cyl(0,0,0,7,18,p)
 g.cyl(0,0,4,7.7,10,p)
 for(let z of [2,13])g.cyl(0,0,z,7.9,1.75,[iron[2],iron[1],iron[0]])
 g.cyl(0,0,17.8,6,1,wood[1]);g.cyl(0,0,18.7,5.5,.3,wood[4])
 for(let y of [-2,2])g.box(-4.8,y,18.99,9.6,.4,.2,wood[2])
})
reg('crate','榫接木箱',forest,g=>{
 g.box(-7,-7,0,14,14,1.5,wood[1])
 for(let x of [-7,5])for(let y of [-7,5])strip(g,x,y,0,2,2,11,wood,4)
 for(let x of [-7,5.5])for(let z of [1,5.5]){
  strip(g,x,-6,z,1.5,12,4,wood,4);strip(g,-6,x,z,12,1.5,4,wood,4)
 }
})
reg('fruit','果蔬箱内衬',forest,(g,s)=>{
 const p=[red,moss,pal('442440 62284c 80335e 9a436b c5628c e49ebe')][s%3]
 g.box(-5.5,-5.5,0,11,11,4,wood[0])
 for(let [x,y,z] of [[-3,-3,4],[2,-3,4],[-3,2,4],[2,2,4],[0,0,7]]){
  g.cyl(x,y,z,2.6,3.7,[p[4],p[3],p[2]],7)
  g.box(x-1,y,z+3.6,1,1,1,p[5]);g.box(x,y-1,z+3.6,1,2,.8,leaf[3])
 }
})
reg('shed','红棚与柴堆',forest,g=>{
 for(let x of [0,15])for(let y of [0,21])strip(g,x,y,0,2,2,21,wood,3)
 for(let j=0;j<5;j++)g.box(j*4-1,-1,21-j,4,25,2.6,[red[4],red[2],red[3]])
 for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
  const y=5+j*6+i*3,z=3+i*5
  g.beam([0,y,z],[16,y,z],5,wood[3]);g.box(16,y-2,z-2,.6,4,4,wood[5])
 }
})
scene('cabin','林间小屋',{width:512,height:288,background:'#1b3343',night:false},({at,put})=>{
 const A=(k,x,y,z=0,t=0,b='',s=0)=>at('h_'+k,x/2.5,y/2.5,z,t,b,s)
 const P=(k,x=0,y=0,z=0,t=0,b='林间小屋',s=0)=>A(k,475+2.5*(x-y),300+1.25*(x+y),z,t,b,s)
 P('lawn',0,0,0,0,'草地');P('road',0,0,0,0,'土路')
 cabinHouse(makeKit(put,[-57,9,0]))
 for(let [x,y,k] of [[552,471,7],[587,489,3],[633,495,5],[573,516,3],[611,523,2],[594,555,5],[688,554,9],[657,635,5],[784,615,7],[716,668,3],[671,676,2]])A('slab',x,y,0,0,'门前踏石',k)
 for(let [x,y,k] of [[79,475,1],[792,182,0],[77,628,0]]){
  let a=A('yardPost',x,y,0,0,'院栏'+x),n=k?3:4
  for(let j=0;j<n;j++){
   let u=a.x+(k?0:32*j),v=a.y-(k?32*j:0)
   put('h_yardFence',u,v,0,k?3:0,'院栏'+x,32)
   put('h_yardPost',u+(k?0:32),v-(k?32:0),0,0,'院栏'+x)
  }
 }
 A('blueSpire',1022,232).sx=1.15;A('mail',976,660);A('chop',740,394)
 A('tun',266,482)
 for(let [x,y,s] of [[218,438,0],[318,503,1],[245,527,2],[174,476,3]]){
  A('crate',x,y,0,0,'木箱'+x)
  if(s<3)A('fruit',x,y,4,0,'木箱'+x,s)
 }
 for(let [x,y] of [[708,169],[225,664],[259,426],[144,316],[186,284],[596,119],[794,82],[1191,354],[79,534],[1196,557]])A('berry',x,y,0,0,'莓丛'+x,x===708||x===225?x%419:500+x)
 for(let [x,y] of [[138,170],[418,97],[592,104],[797,106],[1006,98]]){A('trunk',x,y,0,0,'林后冠'+x,500+x);A('crown',x,y,44,0,'林后冠'+x,500+x).growth=growth('deep')}
 const trees=[[-39,259],[104,362],[218,250],[331,118],[471,38],[708,87],[846,106],[919,73],[1033,102],[1170,180],[1250,158],[1296,464],[1242,545],[1286,684],[-8,502],[2,817],[66,937]]
 trees.forEach(([x,y],i)=>{
  const s=(i>1&&i<9?500:0)+37+i*11,b='橡树'+i
  const h=[55,75,95,57,58,58,54,54,54,35,31,38,38,35,37,41,44][i]
  A('shade',x,y,0,0,b,s)
  const stem=A('trunk',x,y,0,0,b,s)
  stem.sz=(h+21)/69
  if(i===2||i===3||i===5)stem.sx=stem.sy=1.33
  const crown=A('crown',x,y,h,0,b,s)
  const exposure=y<130?'deep':y<370?'cool':'sun'
  crown.growth=growth(exposure)
  if(i===1||i===11||i===14)crown.sz=1.22
 })
 const r=rr(868)
 for(let [x,y] of [[854,401],[908,420],[1037,546],[177,378],[618,535],[713,372],[612,123],[633,231],[744,203],[302,607],[1017,676],[423,543],[936,391],[803,101]]){
  for(let j=0;j<5;j++)A('turf',x+r()*150-75,y+r()*70-35,0,0,'草带'+x,Math.round(r()*600))
 }
 for(let [x,y] of [[643,213],[677,209],[683,253],[716,243],[753,236],[762,198],[816,260],[305,608],[366,668],[1043,697],[1114,673],[1003,698],[1058,631],[1168,619],[336,638]])A('daisy',x,y)
})
// Harbour. Local origin = south-west corner of the near abutment.
// Flood level is 52 units down from the grass. A sheared stone grid
// carries the same bridge axis through both banks and both broken faces.
function prism(g,ring,low,high,c){
 const bottom=ring.map(([x,y])=>[x,y,low]),top=ring.map(([x,y])=>[x,y,high])
 g.face(top,c[0]);g.face(bottom.slice().reverse(),c[2])
 for(let i=0;i<ring.length;i++){
  let j=(i+1)%ring.length,u=ring[i],v=ring[j]
  g.face([bottom[i],bottom[j],top[j],top[i]],c[Math.abs(u[1]-v[1])>Math.abs(u[0]-v[0])?1:2])
 }
}
function slab(g,x,y,z,w,d,h,p,c=.5){
 // Opposing bevels meet at a single vertex on the narrowest broken stones.
 c=Math.min(c,w/2,d/2)
 const ring=[[x+c,y],[x+w-c,y],[x+w,y+c],[x+w,y+d-c],[x+w-c,y+d],[x+c,y+d],[x,y+d-c],[x,y+c]]
  .filter(([u,v],i,a)=>i===0||u!==a[i-1][0]||v!==a[i-1][1])
  .map(([a,b])=>[a,b-.55*a])
 prism(g,ring,z,z+h,p)
}
// The eastern half of the old bridge runs diagonally into its anchorage.
// Apply a skew to every stone of that span, including the underside.
function masonry(g,side){
 if(!side)return g
 const p=([u,v,w])=>[1.06*u,v+.68*u,w]
 return {face:(a,c)=>g.face(a.map(p),c),beam:(a,b,w,c)=>g.beam(p(a),p(b),w,c)}
}
reg('channel','河道与岸下暗流',quay,g=>{
 const sea=pal('254560 314966 395b80 486f95 6481a2 94b9db b8e5f2')
 g.box(-12,-478,-71,186,956,19,sea[4])
 disk(g,28,-21,-52.12,38,105,.53,sea[2],12)
 disk(g,37,4,-51.99,31,68,.54,sea[3],13)
 for(let x of [0,169])for(let j=0;j<9;j++){
   let y=j*70-330,k=x?x-17:9
   disk(g,k,y,-52.1,21+j%3*3,57,.28+j*.02,sea[3],9)
   disk(g,x,y,-52.05,17,43,.44+j*.02,sea[2],9)
 }
 const r=rr(185)
 for(let j=0;j<23;j++){
  let x=r()*92+24,y=r()*490-237
  g.box(x,y,-52,4+r()*13,4+r()*24,.1+r()*.4,j%3?sea[4]:sea[3])
 }
})
reg('bank','两层草坡河床',quay,g=>{
 g.box(-418,-478,-74,413,956,71,[grass[3],wood[1],wood[2]])
 g.box(-418,-478,-4,413,956,4,['#95aa50',grass[1],grass[0]])
})
reg('wharf','木驳岸与水线',quay,(g,s)=>{
 const wood=pal('241735 4b2940 673e44 77484f')
 const r=rr(s),len=60
 g.box(-6,0,-63,5,len,62,wood[1])
 for(let j=0;j<4;j++){
  let z=-56+j*14
  g.box(-5,0,z,5,len,13.98,[wood[3],wood[j===0?1:2],wood[1]])
  for(let k=0;k<3;k++)g.box(-.09,r()*44,z+r()*10, .32,4+r()*9,.7,j===0?wood[1]:wood[3])
 }
 g.box(-6,0,-1,6,len,1,[grass[4],wood[3],wood[1]])
 g.box(0,0,-52,2,len,1.2,sea[6])
 for(let j=0;j<4;j++)g.box(1,r()*52,-52,2,2+r()*6,.9,sea[5])
})
reg('pile','岸柱与端木年轮',quay,g=>{
 g.cyl(0,0,-64,6.6,66,[wood[3],wood[2],wood[1]],9)
 g.cyl(0,0,2,6.1,1,[wood[4],wood[3],wood[2]],9)
 g.cyl(0,0,3,4,.38,wood[3],9);g.cyl(0,0,3.38,2.4,.3,wood[4],9)
 g.box(6,-1,-48,.8,1.5,39,wood[3])
 g.cyl(0,0,-52,7.4,1.2,sea[6],9)
})
reg('brokenCore','石桥台与拱底',quay,(g,s)=>{
 if(s===3)g.box(-32,-103,-59,36,104,59,[pier[5],pier[2],pier[2]])
 g=masonry(g,s===3)
 for(const [z,h,w] of [[-62,26,27],[-37,8,34],[-30,7,41],[-24,7,48],[-18,7,51],[-12,8,52]]){
  slab(g,-5,-102,z,w+5,102,h,[pier[3],pier[1],pier[2]],1)
  if(s!==3&&z< -15)slab(g,5,-95,z,w-3,96,h,['#514d46','#413c36','#8f8673'],.5)
  slab(g,-5,-2.8,z,w+7,3,h-.08,[pier[3],pier[2],pier[4]],.5)
  slab(g,-5,-103,z,w+6,3,h-.5,[pier[3],pier[1],pier[2]],.5)
 }
 const r=rr(647)
 for(let j=0;j<18;j++){
  let x=r()*26+1,z=-5-r()*40
  for(let k=0;k<3;k++){
   const u=x+k*1.6,h=z< -15?1.12:.45
   g.beam([u,h-.55*u,z],[u+1.65,h-.55*(u+1.65),z+(k===1?1:-1)],.87,pier[2])
   z+=(k===1?1:-1)
  }
 }
})
reg('roughEdge','裸露断口叠石',quay,(g,s)=>{
 g=masonry(g,s===3)
 const ends=[49,46,51,44,57,57,51,53,53]
 for(let j=0;j<9;j++){
  let y=-102+j*11.3,x=ends[(j+s)%9]
  slab(g,41,y,-15-j%3*2,x-41,11.2,12+j%3*2,[pier[4],pier[2],pier[3]],1.6)
  slab(g,37,y,-22-j%3*2,Math.max(4.5,x-43),11,9+j%3*2,[pier[3],pier[1],pier[2]],2)
  if(j%2===0)slab(g,33,y,-28,Math.max(2.6,x-45),9,8,[pier[3],pier[2],pier[2]],1)
 }
})
reg('bridgeTop','错缝石铺桥面',quay,(g,s)=>{
 g=masonry(g,s===3)
 const r=rr(440+s),ends=[49,46,51,44,57,57,51,53,53]
 for(let row=0;row<9;row++){
  let y=-102+row*11.35,x=-7,end=ends[(row+s)%9]
  while(x<end){
   let width=x===-7&&row%2?10:17+Math.floor(r()*6)
   if(end-x-width<6)width=end-x
   let z=r()*.96+.65
   slab(g,x,y,-5,width-.6,10.87,z+5,[pier[5],pier[3],pier[4]],.85)
   if(x+width===end)slab(g,x+width-6,y+1.35,-4.5,6.3,8.7,z+4.12,[pier[5],pier[4],pier[3]],1.25)
   if(r()>.6)slab(g,x+1,y+1,z-.12,width*.43,1.2,.22,[pier[6],pier[5],pier[4]],.32)
   x+=width
  }
 }
})
reg('parapet','桥背矮石护沿',quay,(g,s)=>{
 g=masonry(g,s===3)
 for(let i=0;i<4;i++){
  let x=-6+i*14,h=[11,10,9.5,8][i]
  slab(g,x,-104,-4,14.2,10,h+4,[pier[4],pier[2],pier[3]],.9)
  slab(g,x,-103.8,h-.4,14,9,2,[pier[5],pier[4],pier[4]],1.2)
 }
})
reg('splinter','涉水落石与泡沫',quay,(g,s)=>{
 let r=4+s%6
 disk(g,0,0,-.6,r+1.3,r*.8+1.3,1.5,sea[6],9)
 disk(g,1,0,-.2,r+.54,r*.78,1.2,sea[4],8)
 stone(g,0,0,-5,r,r*.75,7+r*.45,pier,4)
})
reg('shorePath','鱼铺前弯道',quay,g=>{
 const path=[[-60,-20],[18,10],[34,83],[40,118],[70,145],[98,147],[117,157],[139,151],[167,144],[183,127],[206,136],[193,148],[170,157],[162,178],[170,204],[190,220],[211,224],[229,233],[251,236],[273,232],[286,251],[294,266],[315,275],[304,290],[285,302],[257,307],[238,301],[225,297],[209,263],[185,249],[159,239],[140,230],[124,218],[87,217],[58,208],[17,207],[-37,152]].map(([x,y])=>[(x-229)*.5+y-303,y-303-(x-229)*.5])
 floorPatch(g,path,-.15,.36,'#946648')
 floorPatch(g,path.map(([x,y])=>[x*.978-3,y*.976]),.1,.19,'#a07552')
 const r=rr(43)
 for(let [x,y] of path)for(let j=0;j<3;j++)g.box(x+r()*7-5,y+r()*5-3,.13,r()*4+1,r()*4+1,.22+r()*.02,[grass[4],grass[5],'#966747'][j])
 for(let [X,Y] of [[297,285],[248,262],[207,238],[187,146],[135,184],[49,190],[3,75]]){
  let x=(X-229)*.5+Y-303,y=Y-303-(X-229)*.5
  for(let j=0;j<7;j++)disk(g,x+r()*23-10,y+r()*15-7,.18,2+r()*5,2+r()*4,.21+r()*.1,['#b0916e','#b79875','#967151'][j%3],7)
 }
})
reg('mast','缠绳门桅',craft,g=>{
 g.cyl(0,0,0,7,113,[wood[4],wood[2],wood[1]],12)
 for(let j=0;j<6;j++){
  let a=j*Math.PI/3
  g.box(6.7*Math.cos(a)-.5,6.7*Math.sin(a)-.5,3,1,1,104,wood[j%3+1])
 }
 for(let z of [14,37,47,85]){
  g.cyl(0,0,z,8,6,[wood[0],wood[0],wood[0]],10)
  g.cyl(0,0,z+1.4,8.35,4.9,[rope[2],rope[1],rope[1]],10)
  g.cyl(0,0,z+2.5,8.45,.7,rope[3],10)
 }
 g.cyl(0,0,112,6.6,1.5,wood[4]);g.cyl(0,0,113.5,4.9,.3,wood[3]);g.cyl(0,0,113.8,3.3,.3,wood[4])
})
const cablePoint=t=>[5+21*t,5-113*t,85+14*t-48*t*(1-t)]
reg('cord','下垂门绳',craft,g=>{
 for(let k=0;k<20;k++)g.beam(cablePoint(k/20),cablePoint((k+1)/20),1.6,rope[2])
})
reg('pennant','海蓝三角旗',craft,(g,s)=>{
 const p=s%2?navy:slate
 for(let j=0;j<14;j++){let w=(14-j)*.68;g.box(j*.1,-w*.5,-j-1,1.1,w,1.1,[p[5],p[5],p[4]])}
})
reg('anchor','蓝底白锚布旗',craft,g=>{
 for(let j=-11;j<=11;j++){
  let x=-j*.24+.85*Math.cos(j/4),z=-j*.15
  g.box(x,j,z-23,1.5,1.1,23,[navy[5],'#6896df',navy[3]])
  if(Math.abs(j)<2||Math.abs(j)>9)g.box(x+1.25,j,z-22,.46,1,21,navy[4])
  g.box(x+1.35,j,z-23,.35,1,1,navy[1])
 }
 const mark=(u,z,v,h)=>g.beam([2.63-u*.24+.85*Math.cos(u/4),u,z-u*.15],[2.63-v*.24+.85*Math.cos(v/4),v,h-v*.15],1.5,navy[5])
 for(let a of [[0,-6,0,-18],[-4,-9,4,-9],[-7,-14,-5,-17],[-5,-17,0,-18],[0,-18,5,-17],[5,-17,7,-14],[-1,-5,1,-5]])mark(...a)
})
reg('gull','桅顶海鸥',craft,g=>{
 g.box(-3,-4,1,6,8,4,'#e9dfc6');g.box(-2,1,5,5,4,5,'#ede8d8')
 g.box(-1,4,6,3,3,2,'#d49c48');g.box(3,3,8,.5,1.1,1.1,wood[0])
 g.box(2,-4,2,2,5,3,iron[4]);g.box(-2,-6,3,4,3,3,iron[3])
 for(let x of [-2,1])g.box(x,0,0,1,2,1.5,rope[2])
})
// Hollow clinker hull: each plank is a closed wedge, narrowing toward
// both ends. Seats, ribs and nets remain readable after a camera rotation.
reg('hull','开口渔艇与舷板',craft,g=>{
 const rings=[[-55,1,9],[-47,12,4],[-31,22,1],[-3,24,0],[22,22,1],[37,17,3],[50,8,7],[56,1,14]]
 for(let i=1;i<rings.length;i++){
  let [x,a,h]=rings[i-1],[u,b,k]=rings[i]
  prism(g,[[x,-a*.62],[u,-b*.62],[u,b*.62],[x,a*.62]],0,3,[wood[2],wood[1],wood[0]])
  for(let side of [-1,1])for(let j=0;j<4;j++){
   let l=.62+j*.12,d=.64+(j+1)*.12,top=j===3
   const end=(v,r,f)=>[[v,side*(r*l-1),2+4*j+f*j*.25],[v,side*(r*l+1.3),2+4*j+f*j*.25],[v,side*(r*d+1.3),6.3+4*j+f*(j+1)*.25],[v,side*(r*d-1),6.3+4*j+f*(j+1)*.25]]
   const A=end(x,a,h),B=end(u,b,k)
   g.face(A,wood[1]);g.face(B,wood[1])
   for(let z=0;z<4;z++){
    let m=(z+1)%4
    const color=z===2?wood[top?4:3]:z===0?wood[0]:wood[j%2?2:1]
    g.face([A[z],A[m],B[m]],color);g.face([B[m],B[z],A[z]],color)
   }
  }
 }
 for(let x of [-30,-8,17,34])for(let side of [-1,1])g.beam([x,0,3],[x,side*(x===34?16:20),15],2.2,wood[3])
 for(let i=0;i<8;i++)strip(g,-32+i*8,-12,2.7,7.75,24,1.6,wood,3)
 for(let x of [-55,55])strip(g,x-2,-2,1,4,4,x<0?26:31,wood,3)
})
reg('seat','船中横座',craft,g=>{strip(g,-5,-21,10,10,42,3,wood,4);g.box(-1,-20,13,1,40,.3,wood[3])})
reg('net','编织渔网和铅坠',craft,g=>{
 const p=(u,v)=>[u+Math.sin(v*.18),v-20,3+Math.max(0,26-Math.abs(v-16)*.98)+Math.cos(u*.23)*1.2]
 for(let i=0;i<8;i++){
  let v=i*5
  for(let j=-3;j<3;j++){
   let x=j*5
   const a=p(x,v),b=p(x+5,v),c=p(x+5,v+5),d=p(x,v+5)
   const low=([x,y,z])=>[x,y,z-1.3]
   g.face([a,b,c,d],rope[2]);g.face([low(a),low(b),low(c),low(d)],rope[1])
   if(j===-3)g.face([a,d,low(d),low(a)],rope[1])
   if(j===2)g.face([b,c,low(c),low(b)],rope[1])
   if(i===0)g.face([a,b,low(b),low(a)],rope[1])
   if(i===7)g.face([c,d,low(d),low(c)],rope[1])
   g.beam(a,b,.74,rope[3]);g.beam(a,d,.74,rope[3])
   if(i===7)g.cyl(d[0],d[1],d[2]-3,2.4,4,iron[3],7)
  }
 }
})
reg('catch','鱼箱内鲜鱼',craft,g=>{
 for(let y of [-3,0,3]){
  g.box(-4,y-1,0,7,2.5,2,[sea[5],sea[3],sea[2]])
  g.box(2.5,y-1.5,.6,2,3.4,1.3,sea[4])
  g.box(-3,y,2,1,1,.4,iron[0]);g.box(-2,y+1,2,3,.65,.3,sea[6])
 }
})
reg('lantern','舱中手灯',craft,g=>{
 for(let z of [0,9])g.cyl(0,0,z,4.7,2,[iron[3],iron[1],wood[0]],8)
 g.cyl(0,0,1,3,8,[iron[4],iron[3],iron[2]],8)
 for(let x of [-2.8,2.8])for(let y of [-2.8,2.8])g.box(x-.5,y-.5,1,1,1,9,iron[0])
 for(let x of [-3,3])g.beam([x,0,10],[0,0,14],1,wood[0])
})
reg('warehouse','渔屋木构',shop,(g,s)=>{
 const w=s?53:99,d=s?49:77,h=s?48:73
 strip(g,-w,-d,0,w,d,h,wood,2)
 for(let y of [-d-1,-1]){
  for(let x=-w;x<0;x+=8){
   strip(g,x,y,5,7.5,2,h-7,wood,s?3:4)
   if(x%3)g.box(x+1,y-.1,10,1,2.2,18,wood[2])
  }
  for(let z of [5,h-4])strip(g,-w,y-1,z,w,4,4,wood,2)
 }
 for(let x of [-w-1,-1]){
  for(let y=-d;y<0;y+=3){
   let q=h+Math.max(0,d*.42-Math.abs(y+d/2)*.84)
   strip(g,x,y,5,2,3,q-6,wood,3+y%2)
  }
  for(let z of [5,h-4])strip(g,x-1,-d,z,4,d,4,wood,2)
  for(let y of [-d,-2])g.beam([x+1,y,h-1],[x+1,-d/2,h+d*.4],4,wood[1])
 }
 for(let x of [-w,-3])for(let y of [-d,-3])strip(g,x-1,y-1,0,6,6,h+1,wood,2)
})
reg('warehouseTiles','渔屋靛瓦',shop,(g,s)=>{
 const w=s?53:99,d=s?49:77,h=s?48:73
 for(let side of [-1,1]){
  for(let y=0;y<d/2+7;y++){
   const z=h+d*.42-y*.84,b=-d/2+(side>0?y:-y-1)
   g.box(-w-6,b,z-5,w+12,1,5,[indigo[4],indigo[1],indigo[3]])
   if(y%7===5)g.box(-w-6,b,z,w+12,1.2,1,indigo[2])
   let j=Math.floor(y/7)
   if(y%7===0){
    for(let x=-w-5;x<5;x+=13){
     let X=x+(j%2)*5
     if(X>4)continue
     g.beam([X,b,z+1],[X,b+5*side,z-3.4],1,indigo[2])
     if((x+j)%2)g.box(X+1,b,z,Math.min(7,6-X),1,.8,indigo[5])
    }
   }
  }
 }
 strip(g,-w-8,-d/2-3,h+d*.42-1,w+16,6,5,wood,3)
})
reg('warehouseWindow','渔屋板窗',shop,g=>{
 g.box(-17,-2,0,34,4,31,wood[0]);g.box(-15,2,3,30,1.5,26,wood[1])
 for(let x of [-11,-4,3])g.box(x,3,5,5,.8,18,wood[2])
 for(let z of [0,26])strip(g,-18,2.5,z,36,3,4,wood,3)
 for(let x of [-16,12])strip(g,x,2,3,4,3,24,wood,3)
})
reg('fishCounter','海货摊台',shop,g=>{
 strip(g,-76,0,0,76,25,15,wood,4)
 for(let x of [-75,-4])for(let y of [0,22])strip(g,x,y,0,4,4,50,wood,3)
 for(let j=0;j<4;j++)strip(g,-73+j*18,1,10,16,23,7,wood,5)
 for(let x of [-73,-51,-28,-8])g.box(x,0,17,2,24,3,wood[1])
 for(let y of [1,22])strip(g,-74,y,16,68,2,4,wood,4)
 for(let j=0;j<8;j++){
  let x=-65+(j%4)*15,y=j>3?17:8
  g.cyl(x,y,17,4.6,3,[sea[4],sea[1],sea[2]],7)
  g.box(x,y,19,4,2,1.5,sea[6]);g.box(x-3,y,19,1.5,1.5,1.5,iron[0])
 }
})
reg('stallRoof','海货条纹布篷',shop,g=>{
 const p=pal('713445 9b794c 598596 753649 6a6d4b')
 g.beam([-80,0,62],[4,0,62],3,wood[1])
 for(let j=0;j<6;j++){
  let x=-79+j*13.6,c=p[j%5]
  for(let k=0;k<16;k++)g.box(x,k*2,62-k*1.04-Math.sin(k*.23)*2,13.6,2.1,2.4,[c,c,c])
  g.box(x,31,42,13.6,1.6,6,[c,c,c]);g.box(x+1,31,40,11.6,1.4,2.1,c)
 }
})
reg('fishingPole','竹钓竿与垂线',craft,g=>{
 const pts=[[-5,5,1],[2,-1,21],[8,-9,43],[15,-17,55]]
 for(let j=1;j<4;j++)g.beam(pts[j-1],pts[j],2.2-j*.28,j===1?wood[1]:wood[4])
 let P=t=>[15+57*t*t,-17+5*Math.sin(t*3),55-106*t]
 for(let i=0;i<12;i++)g.beam(P(i/12),P((i+1)/12),.8,'#cbbea4')
 g.cyl(72,-17,-52,1.6,1.8,sea[6],7)
})
reg('coastOak','岸边倾斜树干',quay,g=>{
 g.cyl(0,0,0,8,23,[wood[2],wood[1],wood[0]],9)
 g.beam([0,0,15],[8,3,33],12,wood[1])
 g.beam([8,3,32],[18,5,57],9,wood[2])
 g.beam([9,5,32],[4,18,48],5,wood[1])
 for(let j=0;j<5;j++){let t=j*1.26;g.beam([0,0,10],[14*Math.cos(t),14*Math.sin(t),1.8],4,wood[1])}
})
reg('rag','小块帆布和水壶',craft,g=>{
 g.box(-10,-13,.1,20,26,.6,'#b45f3d')
 for(let x of [-9,8])g.box(x,-13,.7,1,26,.3,'#da8543')
 g.cyl(0,0,.7,3,6.7,[leaf[4],leaf[2],leaf[1]],8)
 g.cyl(0,0,7,1.6,4,[leaf[4],leaf[2],leaf[1]],8)
})
reg('bucket','盛水木桶',craft,g=>{
 g.cyl(0,0,0,5,11,[wood[2],wood[3],wood[1]],10)
 g.cyl(0,0,11,4.2,.55,sea[4],10)
 for(let z of [2,9])g.cyl(0,0,z,5.4,1.2,iron[1],10)
})
reg('sign','鱼形悬牌与铜钉',shop,g=>{
 g.beam([0,-2,0],[0,19,0],2.7,wood[2]);g.beam([0,0,-9],[0,11,0],2.3,wood[1])
 for(let x of [-11,11])g.beam([x,15,-5],[0,15,0],.8,iron[1])
 strip(g,-15,14,-21,30,3,17,wood,3)
 for(let x of [-14,12])strip(g,x,17,-20,2,1,14,wood,4)
 for(let z of [-20,-7])strip(g,-13,17,z,27,1,1.4,wood,4)
 g.box(-6,17,-16,12,1.6,6,sea[5]);g.box(-8,17,-15,15,1.7,4,sea[6])
 g.box(6,17,-15,3,1.7,5,sea[5]);g.box(9,17,-17,2,1.7,9,sea[5]);g.box(-5,18.6,-13,1,.5,1.5,iron[0])
})
reg('harpoons','仓边钓竿与银钩',craft,g=>{
 for(let j=0;j<3;j++){
  g.beam([j*5,0,1],[j*4,-6,24+j*6],1.35,j%2?wood[1]:rope[2])
  g.beam([j*4,-6,24+j*6],[15+j*3,1,3],.6,rope[3])
  g.beam([15+j*3,1,3],[15+j*3,3,1],1.4,iron[5]);g.beam([15+j*3,3,1],[16+j*3,5,2.8],1.25,iron[5])
 }
})
reg('pike','河中鱼影',quay,g=>{
 disk(g,0,0,0,6,2,.35,sea[2],8)
 g.box(4,-1,.1,3,2,.28,sea[2])
 for(let j of [-1,1])g.beam([6,0,.2],[9,2*j,.2],.9,sea[2])
})
reg('eddy','浅滩回流',quay,(g,s)=>{
 for(let j=0;j<3;j++){
  const r=8+(s+j*3)%5
  g.box(j*6,j*5,.02+j*.1,r,2,.38,sea[5])
  g.box(r+j*6-1,j*5-3,.02+j*.1,4,3,.38,sea[5])
 }
})
// Broad shaded water oaks. Their outer leaf cushions have a narrow range
// of blue-greens, with a cooler underside where branches overlap.
reg('jettyAwning','盐仓木雨蓬',shop,g=>{
 for(let i=0;i<4;i++)strip(g,7*i,-47,10-i*2,7.1,48,2.9,wood,i%2?4:3)
 for(let y of [-44,-4]){
  strip(g,0,y,3,29,2,2,wood,2)
  g.beam([0,y,-12],[22,y,3],2,wood[2])
 }
})
reg('jettyPorthole','舷窗与铜框',shop,g=>{
 for(let j=0;j<14;j++){
  const p=t=>[1,Math.cos(t*Math.PI/7)*8,Math.sin(t*Math.PI/7)*9]
  g.beam(p(j),p(j+1),2.6,wood[1])
  g.beam([0,0,0],p(j),1.9,iron[1])
 }
 g.box(2,-.8,-8,1,1.5,16,wood[4]);g.box(2,-7,-1,1,14,2,wood[4])
})
reg('deltaCrown','河湾水栎树冠',quay,(g,s)=>{
 const p=pal('222b3d 1f3648 1a4554 174956 184955 1c505e 23565e')
 const r=rr(s),u=.94+(s%5)*.03
 clump(g,0,0,0,43*u,60*u,p,4)
 for(let j=0;j<17;j++){
  const a=j*2.4,d=(j<11?35:22)*u,x=Math.cos(a)*d,y=Math.sin(a)*d
  const z=(j<11?6:31)+r()*9,m=13+r()*10
  clump(g,x,y,z,m,1.65*m,p,j<11?3:4)
  if(j%2===0)clump(g,x*1.24,y*1.24,z+m*.22,m*.63,m*.96,p,4)
 }
})
scene('harbor','断桥与渔港',{width:590,height:500,background:'#17384c',night:false},({put,at})=>{
 const A=(k,x,y,z=0,t=0,b='',s=0)=>at('h_'+k,x,y-15,z,t,b,s)
 const P=(k,x=0,y=0,z=0,t=0,b='',s=0)=>A(k,229+x-y,303+.5*(x+y),z,t,b,s)
 P('channel');P('bank');P('bank',169,0,0,2)
 for(let side=0;side<2;side++){
  const x=side?144:0,y=side?-122:0,t=side*2,group=side?'东桥断面':'西桥断面'
  for(let k of ['brokenCore','roughEdge','bridgeTop'])P(k,x,y,0,t,group,side?3:0)
  if(!side)P('parapet',x,y,0,t,group)
  if(side)P('parapet',x,y-102,0,t,group,3)
  for(let j=side?-6:-7;j<5;j++){
   if(j===-2||j===-1)continue
   let v=y+(side?-1:1)*j*60
   P('wharf',side?169:x,v,0,t,'驳岸'+side,(j+10005)%10000)
   P('pile',side?169:x,v,0,t,'驳岸'+side)
  }
  if(!side)P('pile',x,y-120,0,t,'驳岸'+side)
 }
 P('shorePath')
 for(let [x,y,s] of [[70,-12,3],[79,-8,1],[67,-9,4],[64,-10,2],[68,-37,3],[80,-30,2],[84,-21,2],[54,-34,1],[73,-26,1]])P('splinter',x,y,-52,0,'断口落石',s)
 P('mast',-39,5,-4,0,'锚旗门');P('mast',-18,-108,0,0,'锚旗门')
 P('cord',-44,0,0,0,'锚旗门')
 for(let t of [.19,.32,.71,.837]){
  const [x,y,z]=cablePoint(t)
  P('pennant',x-44,y,z,0,'锚旗门',Math.round(t*100)).sz=1.22
 }
 let [u,v,z]=cablePoint(.51)
 P('anchor',u-44,v,z,0,'锚旗门').sz=1.14
 P('gull',-18,-108,114,0,'锚旗门')
 A('hull',78,272,0,0,'渔艇').sx=1.32
 for(let x of [-19,18])A('seat',78+x,272+x*.5,0,0,'渔艇')
 A('net',104,282,8,0,'渔艇')
 A('lantern',74,264,4,0,'渔艇')
 A('net',366,217,0,0,'晾网架')
 A('seat',366,216,0,1,'晾网架');A('crate',387,205,0,0,'晾网架').sz=1.65;A('crate',343,190,0,0,'晾网架').sz=1.6
 for(let [x,y,s] of [[231,137,0],[392,180,1],[437,560,0]]){
  let b='渔屋'+x
  A('warehouse',x,y,0,0,b,s);A('warehouseTiles',x,y,0,0,b,s)
  A('warehouseWindow',x-23,y-12,11,0,b);A('warehouseWindow',x+24,y-12,11,3,b)
 }
 A('sign',209,123,64,0,'渔屋231');A('harpoons',414,172,0,0,'渔屋392')
 A('fishCounter',164,105,0,0,'鱼铺摊位')
 A('stallRoof',166,99,0,0,'鱼铺摊位')
 A('jettyAwning',269,114,36,0,'渔屋231')
 A('jettyPorthole',259,123,32,0,'渔屋231')
 A('bucket',148,116);A('bucket',140,130);A('bucket',107,114)
 for(let [x,y,s] of [[26,245,0],[57,73,0],[145,104,1],[211,312,1],[180,320,0],[198,308,1],[161,297,0],[72,311,1],[101,313,0],[237,170,0],[251,162,1],[453,166,0],[424,174,0],[101,130,1],[123,125,1]]){
  A('crate',x,y,0,0,'货箱'+x)
  if(s)A('catch',x,y,7.8,0,'货箱'+x)
 }
 for(let [x,y] of [[51,67],[70,83],[6,39],[26,41],[9,283],[30,293],[48,300],[75,111],[132,123],[154,105]])A('tun',x,y)
 A('pike',214,368,-51.44,0,'鱼影')
 P('eddy',57,43,-51.75);P('eddy',74,-110,-51.74);P('eddy',62,-69,-51.71);P('eddy',86,-184,-51.75)
 A('rag',108,329);A('bucket',155,334);A('fishingPole',139,335);A('bucket',168,133);A('bucket',210,281);A('bucket',57,103)
 for(let [x,y] of [[445,428],[453,432],[461,436],[444,451],[465,444],[458,432],[447,432],[469,419],[449,420],[454,447],[254,134],[275,124],[298,116],[309,99],[320,106],[289,113],[297,98],[319,89],[310,88],[427,428],[448,447],[420,441],[69,89],[7,44]]){const o=A('berry',x,y,0,0,'灌木'+x,x+500);o.sx=o.sy=1.16;o.sz=1.16}
 for(let [x,y] of [[19,203],[138,218],[219,206],[275,211],[281,271],[341,175],[425,191],[76,341],[91,350],[149,146]])A('turf',x,y,0,0,'岸边杂草',x)
 for(let [x,y] of [[306,216],[286,235],[291,199],[71,333],[95,155],[112,349],[137,222]])A('daisy',x,y)
 // position of root, crown attachment height, and relative spread
 const trees=[
  [-18,411,28,.78],[29,395,4,.77],[106,620,143,.86],[174,606,114,.86],
  [216,593,56,.89],[292,575,50,1.03],[336,552,56,.99],[404,584,57,1.17],
  [486,580,53,1.15],[552,575,60,1.21],[577,443,50,1.24],[522,442,47,1.07],
  [546,377,59,1.0],[590,339,63,1.18],[545,300,71,.98],[580,289,74,1.18],
  [528,340,113,.92],[553,352,184,1.17],[515,148,33,1.13],[487,155,62,.9],
  [417,108,56,1.01],[378,79,44,1.03],[334,56,60,1.08],[300,29,63,.89],
  [447,62,68,1.15],[514,97,65,1.15],[585,140,61,1.14],
  [457,573,123,.65],[43,620,82,1.24],[156,645,67,1.27],[231,657,81,1.08],[335,646,78,1.05],[443,636,65,1.12],[547,656,53,1.23]]
 trees.forEach(([x,y,z,u],j)=>{
  const b='岸林'+j,s=42+17*j
  const trunk=A('trunk',x,y,0,0,b,s)
  trunk.sz=(z+12)/69
  const crown=A('deltaCrown',x,y,z,0,b,s)
  crown.sx=crown.sy=crown.sz=u
  if(u<.7)crown.growth=growth('jade')
 })
})
}
