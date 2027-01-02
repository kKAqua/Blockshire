import {dockShell,dockEntries} from './roofs.mjs'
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
// Reusable woodland and bank construction. These lane sections have an
// inlet at the origin and an outlet 48 units along +X. The mating ends
// are exactly 32 wide. All wear and raised shoulders move with the lane.
const nil=[0,0,0]
const numberStream=(seed,salt)=>{
 let n=Math.imul(seed+salt,0x9e3779b1)
 n^=n>>>16
 return limit=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return Math.floor(n*limit/4294967296)}
}
const laneColors=[['#a7754c','#c28d5f','#d19e68','#b37d50'],['#916147','#a57955','#b58d68','#95694b']]
reg('lane','土路直段与路肩',forest,(g,seed)=>{
 const roll=numberStream(seed,57),c=laneColors[seed%2]
 g.section?.('压实路床')
 g.box(0,-16,-.16,48,32,.39,c[1])
 for(let side of [-1,1]){
  g.section?.(side===1?'左路肩':'右路肩')
  for(let x=0;x<48;){
   const step=Math.min(2+roll(5),48-x),w=1+roll(5)
   const edge=side===1?15:-16-w
   g.box(x,edge,-.1,step,w+1,.3,c[0])
   g.box(x,edge+(side===1?0:1),.16,step,w,.08,c[1])
   if(roll(3))g.box(x,edge+(side===1?w:-1),.1,step*.7,1.7,.2,grass[3+roll(2)])
   x+=step
  }
 }
 g.section?.('车辙与碎石')
 for(let i=0;i<13;i++){
  const x=3+roll(42),y=roll(28)-14,t=roll(4)
  disk(g,x,y,.21,1+roll(4),1+roll(3),.13+.01*roll(6),c[t<2?2:3],7)
 }
})
reg('bend','土路转角与汇口',forest,(g,seed)=>{
 const c=laneColors[seed%2]
 disk(g,0,0,-.1,21,21,.29,c[0],12)
 disk(g,0,0,.08,19,19,.17,c[1],12)
 const roll=numberStream(seed,61)
 for(let i=0;i<9;i++)disk(g,roll(21)-10,roll(21)-10,.21,1+roll(4),1+roll(3),.15,c[i%2?2:3],7)
})
// Contact grass under timber. The local patch is 32 units wide. Different
// scales let the same closed solid sit below a sill, a mast or a dry hull.
reg('apron','背阴苔草与压痕',forest,(g,seed)=>{
 const roll=numberStream(seed,367),hue=seed%2?['#81984b','#687c45','#536541']:['#748c58','#627e4e','#526947']
 for(let j=0;j<3;j++){
  const ring=[]
  for(let i=0;i<32;i++){
   const a=Math.PI*i/16,dx=Math.cos(a),dy=Math.sin(a)
   const d=(16.5-1.2*j+roll(12)/10)/(seed>1?1:(dx**8+dy**8)**.125)
   ring.push([dx*d-.5,dy*d+.5])
  }
  g.section?.(['苔草边缘','压实暗草','贴地阴影'][j])
  prism(g,ring,-.05+j*.04,.09+j*.04,[hue[j],hue[j],hue[j]])
 }
})
function skirt(kit,id,base,center,w,d,group,coast=false,turn=0){
 kit.attach(id,'h_apron',base,center,nil,{group,turn,seed:coast?(id.endsWith('S')||id.endsWith('Foot')||id==='keelBed'?3:1):id==='springBed'||id==='mailFoot'?2:0,scale:[w/32,d/32,1]})
}
// A compacted-earth island is a closed irregular disk with a worn rim.
// Its centre and edge radii can be reused for a court, a landing or a path.
reg('court','浅金泥地与磨损边缘',forest,(g,seed)=>{
 const r=numberStream(seed,829),count=37,phase=r(100)*.063
 const edge=Array.from({length:count},(_,i)=>{
  const a=2*Math.PI*i/count+phase
  const k=23.5+1.4*Math.cos(4*a+phase)+Math.sin(7*a)+r(18)/10
  return [k*Math.cos(a),k*Math.sin(a)]
 })
 function layer(scale,base,top,color){
  const low=edge.map(([x,y])=>[x*scale,y*scale,base])
  const high=edge.map(([x,y])=>[x*scale,y*scale,top])
  for(let j=0;j<count;j++){
   const k=(j+1)%count
   g.face([[0,0,base],low[k],low[j]],color)
   g.face([[0,0,top],high[j],high[k]],color)
   g.face([low[j],low[k],high[k],high[j]],color)
  }
 }
 g.section?.('踩实泥地')
 layer(1,-.12,.18,'#b8834e')
 layer(.966,.16,.28,'#d69f60')
 g.section?.('脚印与沙粒')
 for(let j=0;j<23;j++){
  const a=r(100)*.063,d=3+r(18),x=Math.cos(a)*d,y=Math.sin(a)*d
  disk(g,x,y,.25,.48+r(18)/10,.4+r(12)/10,.09+.01*r(4),
   ['#e1b16d','#c89155','#dca965','#d8a669'][j%4],7)
 }
 g.section?.('磨薄的泥边')
 for(const [x,y] of edge){
  if(r(4))disk(g,x*.99,y*.99,.15,1.3+r(12)/10,.8+r(13)/10,.14,'#d69f60',7)
  if(r(3))disk(g,x*1.05,y*1.05,-.02,.72+r(8)/10,.55+r(8)/10,.14,'#bb8c55',6)
 }
})
function roadBuilder(kit,roll,coast){
 const styles=()=>({group:coast?'滨岸小径':'林场土路',seed:2*roll(5000)+Number(coast)})
 function start(name,surface,point){
  kit.attach(name,'h_bend',surface,point,nil,styles())
  return name
 }
 function run(name,parent,turn,length,width=1,joint=true){
  const n=Math.ceil(length/48),scale=[length/(48*n),width,1]
  for(let j=0;j<n;j++){
   const id=name+'-'+j
   kit.attach(id,'h_lane',parent,j?'exit':nil,nil,{...styles(),turn,scale})
   kit.pin(id,'exit',[48,0,0])
   parent=id
  }
  if(joint)kit.attach(name,'h_bend',parent,'exit',nil,{...styles(),scale:[width,width,1]})
  return name
 }
 return {start,run}
}
// Tree sizes are chosen in world space. The fork is always inside the
// lowest crown with a common upright centre, even when the trunk length
// and crown spread vary independently.
function nursery(kit,roll,water=false){
 let serial=0
 return (parent,x,y,light,size=1,height=1)=>{
  const id='tree'+serial,group=(water?'河岸水栎 ':'林缘橡树 ')+(++serial)
  const seed=roll(10000),turn=roll(4)
  const options={group,seed,turn,growth:growth(light,52+roll(34),91+roll(20),roll(37)-18)}
  const s=size*(.93+roll(15)/100),q=s*height
  if(water)skirt(kit,id+'S',parent,[x,y,0],33*s,32*s,group,true,turn)
  else kit.attach(id+'S','h_shade',parent,[x,y,0],nil,{...options,scale:[s,s,s]})
  kit.attach(id,'h_trunk',parent,[x,y,0],nil,{...options,scale:[s,s,q]})
  kit.pin(id,'fork',[0,0,55])
  kit.attach(id+'C',water?'h_deltaCrown':'h_crown',id,'fork',[0,0,8],{...options,scale:[s,s,s]})
 }
}
// Small, closed tufts break up the meadow at the plant scale. All
// stems share a root, even when the tuft is detached from the scene.
reg('herbs','碎叶草墩和花穗',forest,(g,seed)=>{
 const roll=numberStream(seed,448),coastal=seed%2
 const p=coastal?['#889c48','#a4b755','#697e4d','#93a94d']:['#7e9759','#a1ae6d','#5e7e55','#79985e']
 for(let j=0;j<5;j++){
  const x=roll(15)-7,y=roll(15)-7,h=2+roll(4)
  g.section?.('草株 '+(j+1))
  disk(g,x,y,-.02,2+roll(4),2+roll(3),.16+j*.012,p[0],7)
  for(let i=-1;i<=1;i++){
   const z=h-.5*roll(3)
   g.beam([x,y,.1],[x+1.9*i,y-1.4,z],.93,p[i+2])
  }
  if(!j&&seed%4<2)g.box(x-.6,y-2,h-.6,1.5,1.5,1.4,'#eed280')
 }
})
function groundCover(kit,roll,surface,unit=1){
 let index=0
 return (x,y,radius=12,count=4,berries=false)=>{
  const group='野花与短草 '+(++index),id=surface+'tuft'+index
  const options=()=>({group,seed:roll(480),turn:roll(4)})
  if(berries)kit.attach(id,'h_berry',surface,[x/unit,y/unit,0],nil,options())
  const options2={group,seed:(index*72+count*38+(unit===1?1:0))%10000,turn:index%4}
  kit.attach(id+'herbs','h_herbs',surface,[(x-5)/unit,(y+4)/unit,0],nil,options2)
  for(let j=0;j<count;j++){
   const a=2*Math.PI*(j+roll(80)*.01)/count,d=radius*(.35+roll(65)*.01)
   const pos=[(x+Math.cos(a)*d)/unit,(y+Math.sin(a)*d)/unit,0]
   kit.attach(id+'-'+j,roll(4)?'h_turf':'h_daisy',surface,pos,nil,options())
  }
 }
}
function railing(kit,name,base,foot,turn,span,count,join){
 const group='院栏 '+name,opts={group,turn}
 if(!join)kit.attach(name+'0','h_yardPost',base,foot,nil,opts)
 for(let i=0;i<count;i++){
  const beam=name+'bar'+i
  kit.attach(beam,'h_yardFence',i===0&&join?join:name+i,[0,0,11],[0,0,11],{...opts,seed:span})
  kit.attach(name+(i+1),'h_yardPost',beam,[span,0,11],[0,0,11],opts)
 }
}
// Closed ground patches. Every tier follows one radial perimeter, so the
// edge remains continuous and the underside survives a detached GLB export.
function grovePatch(g,roll,{reach,square=0,layers,fluff=.09}){
 const phase=roll(360)*Math.PI/180,count=54
 const spokes=Array.from({length:count},(_,j)=>{
  const a=j*2*Math.PI/count,x=Math.cos(a),y=Math.sin(a)
  const corner=1+square*(1/(x**8+y**8)**.125-1)
  const lobe=.42*Math.sin(a*4+phase)+.33*Math.sin(a*7)+.25*Math.cos(a*11-phase)
  return [x,y,corner*reach*(1+fluff*(lobe+(roll(100)-50)*.016))]
 })
 for(const [scale,z,color] of layers){
  const ring=spokes.map(([x,y,d])=>{
   const r=d*scale*(1+fluff*(roll(100)-50)*.007)
   return [r*x,r*y,z]
  })
  const base=ring.map(([x,y])=>[x,y,-.04])
  for(let j=0;j<count;j++){
   const k=(j+1)%count
   g.face([[0,0,z],ring[j],ring[k]],color)
   g.face([[0,0,-.04],base[k],base[j]],color)
   g.face([base[j],base[k],ring[k],ring[j]],color)
  }
 }
 return spokes
}
reg('understory','林下背光草地',forest,(g,s)=>{
 const roll=numberStream(s,225)
 const tones=['#728953','#52674f','#39574f','#294649']
 const layers=tones.map((c,i)=>[1-i*.19,.065+.065*i,c])
 g.section?.('林底明暗带')
 const spokes=grovePatch(g,roll,{reach:52,layers,fluff:.14})
 g.section?.('碎草与苔边')
 for(const [k,z,c] of layers)for(const [x,y,d] of spokes){
  const r=k*d+roll(5)-2
  for(let j=0;j<3;j++){
   const w=1+roll(4)
   g.box(x*r-2+roll(5),y*r-2+roll(5),z-.08,w,1+roll(4),.09,c)
  }
 }
})
reg('meadowEdge','稀疏草斑',forest,(g,s)=>{
 const roll=numberStream(s,613)
 for(let j=0;j<5;j++){
  const x=roll(19)-9,y=roll(14)-7
  g.section?.('丛生草斑')
  for(let i=0;i<11;i++){
   const u=x+roll(10)-5,v=y+roll(10)-5
   g.box(u,v,.01,1+roll(4),1+roll(4),.09+roll(10)*.01,i%5===4?'#80965b':'#748a54')
  }
 }
})
reg('sunSoil','金土路床与碎边',forest,(g,s)=>{
 const roll=numberStream(s,573),soil='#cea55f',rim='#af7548'
 g.section?.('晒场路面')
 const spokes=grovePatch(g,roll,{reach:32,square:.79,layers:[[1.016,.205,rim],[.958,.256,soil]],fluff:.135})
 g.section?.('磨损边缘')
 for(const [x,y,r] of spokes){
  const u=x*r,v=y*r
  for(let j=0;j<4;j++){
   const p=u+roll(5)-2,q=v+roll(5)-2
   g.box(p,q,.1,1+roll(3),1+roll(3),.13+j*.006,j%3?soil:rim)
  }
 }
})
reg('wornPatch','散土与浅坑',forest,(g,s)=>{
 const r=numberStream(s,877)
 g.section?.('松土')
 const ring=grovePatch(g,r,{reach:8,layers:[[1,.27,'#b3794a']],fluff:.18})
 g.section?.('脚印碎边')
 for(let i=0;i<ring.length;i+=3){
  const [x,y,d]=ring[i]
  g.box(x*d+r(4)-2,y*d+r(4)-2,.22,1+r(3),1+r(3),.08,'#b3794a')
 }
})
reg('springFin','泉眼石笋',forest,g=>{
 const faces=['#566d8d','#47617d','#35415f','#42496d','#394768','#566786']
 for(const [x,y,w,h] of [[-6,-11,6,108],[-7,7,3,20],[9,1,3.6,15]]){
  g.section?.('六棱晶簇')
  const rings=[[],[]]
  for(let j=0;j<6;j++){
   const a=(j+.5)*Math.PI/3,u=w*Math.cos(a),v=w*Math.sin(a)
   rings[0].push([x+u,y+v,0])
   rings[1].push([x+u*.85,y+v*.85,h-5+(j%3)])
  }
  g.face(rings[0].slice().reverse(),slate[1])
  for(let j=0;j<6;j++){
   const k=(j+1)%6
   g.face([rings[0][j],rings[0][k],rings[1][k],rings[1][j]],faces[j])
   g.face([rings[1][j],rings[1][k],[x+1,y,h]],j%3?slate[6]:slate[5])
  }
 }
})
reg('marshMoss','晶石攀苔',forest,(g,s)=>{
 const r=numberStream(s,603)
 for(let i=0;i<11;i++){
  const a=i*Math.PI*2/11,x=16*Math.cos(a),y=13*Math.sin(a)
  g.section?.('攀生石苔')
  const z=4+r(9)
  clump(g,x,y,.2,4+r(4),z,moss,4)
  clump(g,x*.74,y*.74,z*.46,3+r(3),z+.8,moss,5)
  if(i%3===0)clump(g,x*.6,y*.6,z,3,z+5,moss,5)
 }
})
// Short runners hug one side of a trunk. Their own stem and leaves move
// independently of the tree mesh and do not affect legacy splits.
reg('runner','树干地衣与攀藤',forest,(g,s)=>{
 const roll=numberStream(s,999)
 const vine=pal('253737 304337 395545 42624c 536e4c 6d8150')
 let last=[10,6,1]
 for(let j=0;j<8;j++){
  const a=.75+.36*Math.sin(j*.8+s),z=2+j*4
  const r=12-j*.51,u=Math.cos(a)*r,v=Math.sin(a)*r
  g.section?.('攀藤分枝')
  g.beam(last,[u,v,z],1.5,vine[1])
  if(j<4||roll(3)){
   clump(g,u,v,z-.4,2+roll(12)*.25,4,vine,3+roll(2))
   g.box(u+roll(6)-3,v+roll(6)-3,z+.8,1.5,1.5,2.3,vine[3])
  }
  last=[u,v,z]
 }
})
reg('twigPile','林根菇群与落叶',forest,(g,s)=>{
 const roll=numberStream(s,277)
 for(let j=0;j<4;j++){
  const x=roll(12)-6,y=roll(7)-4,z=1+roll(4)
  g.section?.('小菌伞')
  g.cyl(x,y,0,.9,z,'#ae8863',7)
  disk(g,x,y,z,2.4,2.2,1.6,['#a65440','#683544','#412b36'],8)
  disk(g,x,y,z+1,1.9,1.7,1.2,'#a95443',7)
  g.box(x,y,z+2,1,.9,.4,'#f4cd96')
 }
})
reg('crateLid','木箱盖与护边',forest,g=>{
 for(let j=0;j<4;j++)strip(g,-7,-7+j*3.5,0,14,3.4,1,plank,3+j%2)
 for(const x of [-6,4]){
  strip(g,x,-7,.98,2,14,.9,wood,4)
  for(const y of [-6,5])g.box(x+.5,y,1.86,.7,.7,.25,iron[2])
 }
})
reg('heath','苔莓枝叶',forest,(g,s)=>{
 const r=numberStream(s,1001)
 const p=pal('182635 103c41 134940 0e6551 137a57 269765 42b374')
 for(let i=0;i<13;i++){
  const a=2*Math.PI*i/13,d=7+r(5),x=Math.cos(a)*d,y=Math.sin(a)*d
  const z=r(6)+1
  g.section?.('莓枝')
  clump(g,x,y,z,2.8+r(5)*.6,3+r(4),p,3+r(2))
  if(i%2===0)clump(g,x*.72,y*.72,8,3+r(3)*.6,4+r(3),p,5)
  if(i%3===0)g.box(x+1,y+.7,z+5,1,1,1.5,red[4])
  if(i%2===0)g.box(x*.8+.5,y*.8,12.2,1,1,1.4,red[4])
 }
})
reg('whetstone','风化灰石与石纹',forest,(g,s)=>{
 const roll=numberStream(s,710),n=12
 const p=pal('625958 807064 817a6e 938971 aaa387 b6aa8a')
 const rays=Array.from({length:n},(_,i)=>{
  const a=2*Math.PI*i/n,r=7.5+roll(24)/10
  return [r*Math.cos(a),r*Math.sin(a)*.79]
 })
 g.section?.('踏石石心')
 const lo=rays.map(([x,y])=>[x,y,0]),mid=rays.map(([x,y])=>[x*1.04,y*1.04,1.6])
 const hi=rays.map(([x,y])=>[x*.83,y*.83,2.25])
 for(let i=0;i<n;i++){
  const j=(i+1)%n
  g.face([[0,0,0],lo[j],lo[i]],p[0])
  g.face([lo[i],lo[j],mid[j],mid[i]],p[1+roll(2)])
  g.face([mid[i],mid[j],hi[j],hi[i]],p[2+roll(2)])
  g.face([[0,0,2.25],hi[i],hi[j]],p[4])
 }
 g.section?.('踏面风蚀纹')
 for(let j=0;j<6;j++){
  const x=roll(9)-5,y=roll(7)-4
  g.box(x,y,2.21,1.1+roll(23)/10,.7+roll(15)/10,.12+j*.01,p[j%3?3:5])
 }
 for(let j=0;j<2;j++){
  const i=roll(12),[x,y]=rays[i]
  g.beam([x*.86,y*.86,2.24],[x*.48+.5,y*.44,2.24],.75,p[2])
 }
})
// The grove has its own sunward and shaded skirts. Stem length and crown
// width are distinct measurements. Keep the fork inside the lowest bough.
function encloseYard(kit,roll){
 let n=0
 function plant(x,y,light,girth,radius,lift,ground=1){
  const id='yardOak'+n,group='庭院橡树 '+(++n),seed=roll(10000),turn=roll(4)
  const t=growth(light,68+roll(23),96+roll(10),roll(19)-9)
  const opts={group,seed,turn,growth:t},s=radius*(.98+roll(5)/100)
  const stem=(lift+8*s)/55
  if(ground>.6){
   kit.attach(id+'Litter','h_understory','field',[x/1.35,y/1.35,0],nil,
    {group,seed:seed%83,turn,scale:[ground,ground,1]})
  }else kit.attach(id+'Dusk','h_shade','field',[x/1.35,y/1.35,0],nil,{...opts,scale:[.85,.85,.78]})
  kit.attach(id,'h_trunk','field',[x/1.35,y/1.35,0],nil,{...opts,scale:[girth,girth,stem]})
  if(ground>.76&&n%2===1)kit.attach(id+'Runner','h_runner',id,nil,nil,
   {group,seed:seed%16,scale:[girth,girth,Math.min(1.24,stem)]})
  if(ground>.82&&n%3===1)kit.attach(id+'Toadstools','h_twigPile',id,[17,11,0],nil,{group,seed:seed%23})
  kit.pin(id,'fork',[0,0,55])
  kit.attach(id+'Crown','h_crown',id,'fork',[0,0,8],{...opts,scale:[s,s,s]})
 }
 // Tall trunks follow the rear contour. A setback second row closes gaps
 // above the clearing without crowding the clearing-facing branches.
 for(let j=-3;j<=2;j++){
  const x=-44+j*43+roll(8)-4
  plant(x,-175-x+roll(9)-4-(j===-1?31:0),'deep',.78+roll(18)/100,1.14,77,j===0?1.0272:1.07)
  if(j<2)plant(x-15,-254-x,'deep',1.3,1.26,46,1.42)
 }
 plant(11,-182,'deep',.76,.99,66,.91)
 // Along the kitchen side the older trees stand close to the fence.
 for(let i=0;i<3;i++)
  plant(-82+i*21+roll(6),-24+i*64,i===1?'deep':'cool',i===1?1.02:1.1,.93,84+roll(10),i===1?1.19:1.02)
 plant(-105,97,'deep',1.22,1.15,51,1.14)
 plant(-9,183,'sun',.88,.97,46,.52)
 plant(90,274,'sun',1.07,.83,34,.52)
 plant(136,340,'sun',1.15,1.07,47,.51)
 // The eastern stand is divided by a small opening around the spring.
 plant(95,-185,'cool',1.11,.98,34,.82)
 plant(114,-202,'cool',.94,1.03,45,.92)
 plant(275,-31,'cool',.72,.85,52,.52)
 plant(260,-63,'sun',1.08,1.14,58,.55)
 plant(320,-5,'sun',1.08,1.08,39,.56)
}
function millYard(kit,roll){
 const group='门前晒场',road='门前踏石'
 function lay(id,x,y,w,d){
  kit.attach(id,'h_sunSoil','door',[x,y,0],nil,
   {group,seed:roll(10000),scale:[w/64,d/64,1]})
 }
 // Four adjoining areas leave room on the outside of the road for the
 // mail post. A short stem links the threshold to the central loading bay.
 lay('doorWalk',44,1,77,30)
 lay('turning',114,-32,78,78)
 lay('middle',101,20,58,66)
 lay('ramp',137,46,69,80)
 lay('loading',94,72,67,94)
 lay('exit',158,58,87,70)
 const slab=(name,x,y,r,level=.256)=>{
  const s=roll(500),k=r/8.5
  kit.attach(name,'h_whetstone','door',[x,y,level],nil,{group:road,turn:roll(4),seed:s,scale:[k,.96*k,.94]})
 }
 const wear=(name,x,y,sx,sy)=>kit.attach(name,'h_wornPatch','door',[x,y,0],nil,
  {group:road,seed:roll(500),scale:[sx,sy,1]})
 for(let i=0;i<4;i++){
  const x=18+i*20+roll(4),y=(i===3?8:i%2?-4:4)+roll(4)
  slab('flagstone'+i,x,y,i===3?12.4:7+roll(2))
  if(i<3)slab('grit'+i,x+7,y+13,4+roll(2))
  wear('footfall'+i,x+8,y-1,.87,.62)
 }
 slab('turnStone',121,13,11.5)
 slab('lowerStone',110,53,8)
 slab('lowerChip',124,62,5)
 slab('looseChip',131,51,6)
 wear('wornA',43,-31,1.4,1.13)
 wear('wornB',142,62,1.27,.86)
 wear('wornC',86,-108,.81,.66)
 kit.attach('mail','h_mail','door',[182,-7,0],nil,{group:'信箱',scale:[1.13,1.14,.96]})
}
scene('cabin','林间小屋',{width:512,height:288,background:'#1b3343',night:false},({put,seed=0})=>{
 const kit=makeKit(put,[-57,9,0])
 const roll=numberStream(seed,101),sprout=numberStream(seed,207)
 kit.part('field','h_lawn',nil,{group:'林场草地',scale:[1.35,1.35,1]})
 cabinHouse(kit)
 skirt(kit,'footing','sill',[32,48,0],69,101,'屋基背阴')
 skirt(kit,'firewood','shed',[9,11,0],28,26,'柴棚')
 millYard(kit,roll)
 // Gate widths are built from standard 32-unit bays. Storage is behind
 // the western rail, the meadow and stone spring behind the northern rail.
 railing(kit,'garden','sill',[-8,150,0],3,32,2)
 railing(kit,'meadow','sill',[22,-107,0],0,32,4)
 railing(kit,'lane','sill',[15,208,0],0,32,4)
 kit.attach('crystal','h_blueSpire','sill',[86,-132,0],nil,{group:'溪泉石柱',scale:[1.14,1.15,1.24]})
 kit.attach('mossBase','h_marshMoss','crystal',nil,nil,{group:'溪泉石柱',seed:roll(99),scale:[1.03,1.04,1.1]})
 kit.attach('spire','h_springFin','crystal',nil,nil,{group:'溪泉石柱'})
 kit.attach('stump','h_chop','sill',[92,-14,0],nil,{group:'劈柴区',scale:[.86,.86,.92]})
 kit.attach('ale','h_tun','sill',[34,118,0],nil,{group:'储藏角',scale:[1.11,1.11,1.13]})
 skirt(kit,'storeBed','ale',nil,44,31,'储藏角')
 skirt(kit,'springBed','crystal',nil,37,39,'溪泉石柱')
 function crate(id,dx,dy,fruit){
  const group=({tools:'工具箱',apples:'苹果箱',grapes:'葡萄箱',pears:'梨筐'})[id]
  kit.attach(id,'h_crate','ale',[dx,dy,0],nil,{group,seed:roll(15)})
  if(fruit!==null)kit.attach(id+'F','h_fruit',id,[0,0,1.5],nil,{group,seed:fruit})
 }
 crate('apples',-22,-9,0)
 crate('tools',-21,11,null)
 kit.attach('top','h_crateLid','tools',[0,0,11],nil,{group:'工具箱'})
 crate('grapes',12,19,2)
 crate('pears',16,-6,1)
 encloseYard(kit,sprout)
 let count=0
 const plant=(kind,x,y,s=1)=>{
  const id='yardPlant'+count++
  const options={group:'花草地被',seed:roll(460),turn:roll(4),scale:[s,s,s]}
  kit.attach(id,'h_'+kind,'field',[x/1.35,y/1.35,0],nil,kind==='berry'?{...options,seed:500+options.seed}:options)
  if(kind==='berry')kit.attach(id+'Branches','h_heath',id,nil,nil,{...options,scale:[s*.83,s*.83,s]})
 }
 kit.attach('shadeBush','h_berry','sill',[11,100,0],nil,{seed:826,scale:[.41,.3,.82],group:'储藏角'})
 plant('berry',-3,-96,1.19)
 plant('berry',90,190,1.15)
 for(let i=0;i<6;i++){
  plant('meadowEdge',22+i*27+roll(6),-99+roll(16),.9)
  plant('meadowEdge',98+roll(24),-48+roll(15),.81)
  plant('meadowEdge',8+i*16,122+roll(7),.7)
  plant('meadowEdge',78+i*15,149+roll(7),.88)
 }
 for(let i=0;i<6;i++){
  plant('daisy',i*7+roll(5),-57-roll(31),1.15)
  plant('daisy',94+roll(32),158+roll(16),1.1)
  plant('daisy',241+roll(31),13+roll(37),1.1)
 }
 for(let i=0;i<6;i++){
  plant('meadowEdge',147+roll(30),-38+roll(13),.77)
  plant('meadowEdge',93+roll(20),82+roll(27),.72)
 }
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
// Historic split parts are addressed by kind and ordinal. Keep their exact operation order.
const makeSlatQuay=legacy=>(g,s)=>{
 const wood=pal('241735 4b2940 673e44 77484f')
 const r=rr(s),len=60
 g.box(-6,0,-63,5,len,62,wood[1])
 for(let j=0;j<4;j++){
  let z=-56+j*14
  g.box(-5,0,z,5,len,13.98,[wood[3],wood[j===0?1:2],wood[1]])
  if(!legacy)g.box(-.11,0,z+13.15,.2,len,.78,wood[1])
  for(let k=0;k<3;k++)g.box(-.09,r()*44,z+r()*10, .32,4+r()*9,.7,j===0?wood[1]:wood[3])
 }
 g.box(-6,0,-1,6,len,1,[grass[4],wood[3],wood[1]])
 g.box(0,0,-52,2,len,1.2,sea[6])
 for(let j=0;j<4;j++)g.box(1,r()*52,-52,2,2+r()*6,.9,sea[5])
}
reg('wharf','木驳岸与水线 · 旧件',quay,makeSlatQuay(true))
reg('slatQuay','木驳岸与水线',quay,makeSlatQuay(false))
reg('pile','岸柱与端木年轮',quay,g=>{
 g.cyl(0,0,-64,6.6,66,[wood[3],wood[2],wood[1]],9)
 g.cyl(0,0,2,6.1,1,[wood[4],wood[3],wood[2]],9)
 g.cyl(0,0,3,4,.38,wood[3],9);g.cyl(0,0,3.38,2.4,.3,wood[4],9)
 g.box(6,-1,-48,.8,1.5,39,wood[3])
 g.cyl(0,0,-52,7.4,1.2,sea[6],9)
})
const makeLandedCore=legacy=>(g,s)=>{
 if(s===3&&legacy)g.box(-32,-103,-59,36,104,59,[pier[5],pier[2],pier[2]])
 else if(s===3){
   g.box(-42,-103,-59,46,104,58.8,[pier[5],pier[2],pier[2]])
   for(let i=0;i<6;i++)g.box(-40,-102+17*i,-1,39,16.88,1.43,[pier[5],pier[3],pier[4]])
 }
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
}
reg('brokenCore','石桥台与拱底 · 旧件',quay,makeLandedCore(true))
reg('landedCore','石桥台与拱底',quay,makeLandedCore(false))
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
const makeBluePennant=legacy=>(g,s)=>{
 const p=s%2?navy:legacy?slate:pal('292949 383265 484778 4d6fa0 5681bb 7fb3ef')
 for(let j=0;j<14;j++){let w=(14-j)*.68;g.box(j*.1,-w*.5,-j-1,1.1,w,1.1,legacy?[p[5],p[5],p[4]]:[navy[4],j===13?navy[3]:navy[4],navy[3]])}
}
reg('pennant','海蓝三角旗 · 旧件',craft,makeBluePennant(true))
reg('bluePennant','海蓝三角旗',craft,makeBluePennant(false))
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
reg('highBow','上翘艏渔艇',craft,g=>{
 const rings=[[-55,1,18],[-47,12,14],[-41,16,7],[-31,22,1],[-3,24,0],[22,22,1],[37,17,3],[50,8,7],[56,1,14]]
 for(let i=1;i<rings.length;i++){
  let [x,a,h]=rings[i-1],[u,b,k]=rings[i]
  // A swept bottom rises above the bank storage at the bow.
  const rise=v=>v<-41?11:0
  const panel=z=>[[x,-a*.62,z+rise(x)],[u,-b*.62,z+rise(u)],[u,b*.62,z+rise(u)],[x,a*.62,z+rise(x)]]
  const A=panel(0),B=panel(3)
  g.face(B,wood[2]);g.face(A.slice().reverse(),wood[0])
  for(let j=0;j<4;j++){
    const n=(j+1)%4
    g.face([A[j],A[n],B[n],B[j]],j%2?wood[0]:wood[1])
  }
  for(let side of [-1,1])for(let j=0;j<4;j++){
   let l=.62+j*.12,d=.64+(j+1)*.12,top=j===3
   const end=(v,r,f)=>{
    const dz=t=>v<-41?11-3*t:0
    const lower=2+4*j+f*j*.25+dz(j), upper=6.3+4*j+f*(j+1)*.25+dz(j+1)
    return [[v,side*(r*l-1),lower],[v,side*(r*l+1.3),lower],[v,side*(r*d+1.3),upper],[v,side*(r*d-1),upper]]
   }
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
 for(let x of [-55,55])strip(g,x-2,-2,x<0?13:1,4,4,x<0?20:31,wood,3)
})
reg('seat','船中横座',craft,g=>{strip(g,-5,-21,10,10,42,3,wood,4);g.box(-1,-20,13,1,40,.3,wood[3])})
reg('kneesSeat','船中横座与双托',craft,g=>{
  strip(g,-5,-19,10,10,38,3,wood,4)
  for(const y of [-11,11]){
    strip(g,-4,y-1.12,4.3,8,2.24,5.7,wood,2)
    g.beam([0,y,5],[0,y*1.52,10],1.72,wood[3])
  }
  g.box(-1,-18,13,1,36,.3,wood[3])
})
reg('netStand','晾网三角架',craft,(g,s)=>{
  const span=s?4.7:12
  for(const x of [-span,span]){
    for(const y of [-12,12])g.beam([x,y,0],[x,-5,25.2],2.4,wood[3])
    g.beam([x,-10,3],[x,10,3],1.72,wood[2])
  }
  g.beam([-15,-5,25.15],[15,-5,25.15],2.6,wood[4])
})
const makeDrapeNet=legacy=>g=>{
 const p=legacy?(u,v)=>[u+Math.sin(v*.18),v-20,3+Math.max(0,26-Math.abs(v-16)*.98)+Math.cos(u*.23)*1.2]:
   (u,v)=>[u+Math.sin(v*.18),v-20,4+Math.max(0,23-Math.abs(v-15)*.94)+Math.cos(u*.23)*.7]
 for(let i=0;i<8;i++){
  let v=i*5
  for(let j=-3;j<3;j++){
   let x=j*5
   const a=p(x,v),b=p(x+5,v),c=p(x+5,v+5),d=p(x,v+5)
   const low=([x,y,z])=>[x,y,z-1.3]
   g.face([a,b,c,d],legacy?rope[2]:(i+j)%3?'#91846d':'#877a64');g.face([low(a),low(b),low(c),low(d)],rope[1])
   if(j===-3)g.face([a,d,low(d),low(a)],rope[1])
   if(j===2)g.face([b,c,low(c),low(b)],rope[1])
   if(i===0)g.face([a,b,low(b),low(a)],rope[1])
   if(i===7)g.face([c,d,low(d),low(c)],rope[1])
   g.beam(a,b,legacy?.74:.93,rope[3]);g.beam(a,d,legacy?.74:.93,rope[3])
   if(i===7)g.cyl(d[0],d[1],d[2]-3,2.4,4,iron[3],7)
  }
 }
}
reg('net','编织渔网和铅坠 · 旧件',craft,makeDrapeNet(true))
reg('drapeNet','编织渔网和铅坠',craft,makeDrapeNet(false))
const makePackedCatch=legacy=>g=>{
 if(!legacy)g.box(-5.4,-5.4,0,10.8,10.8,6.25,[sea[4],sea[2],sea[2]])
 const at=(x,y,z,...rest)=>g.box(x,y,z+(legacy?0:6.25),...rest)
 for(const y of [-3,0,3]){
  at(-4,y-1,0,7,2.5,2,legacy?[sea[5],sea[3],sea[2]]:[sea[4],sea[1],sea[2]])
  at(2.5,y-1.5,.6,2,3.4,1.3,sea[4])
  at(-3,y,2,1,1,.4,iron[0]);at(-2,y+1,2,3,.65,.3,sea[6])
 }
}
reg('catch','鱼箱内鲜鱼 · 旧件',craft,makePackedCatch(true))
reg('packedCatch','鱼箱内鲜鱼',craft,makePackedCatch(false))
reg('boatLamp','防浪提灯与护笼',craft,g=>{
  g.cyl(0,0,0,4.98,2.16,[iron[2],iron[1],wood[0]],10)
  g.cyl(0,0,2.1,3.34,7.78,['#94858a','#796975','#5e515f'],10)
  g.cyl(0,0,9.7,4.61,1.62,[iron[2],iron[1],wood[0]],10)
  g.cyl(0,0,11.32,3.11,1.41,[iron[3],iron[1],wood[0]],8)
  for(let i=0;i<6;i++){
    const t=i*Math.PI/3,x=3.6*Math.cos(t),y=3.6*Math.sin(t)
    g.box(x-.48,y-.48,2.12,.96,.96,7.76,iron[1])
  }
  for(const x of [-3,3])g.beam([x,0,11],[0,0,15.67],1.15,iron[1])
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
const makePierCounter=legacy=>g=>{
 strip(g,-76,0,0,76,25,15,wood,4)
 if(legacy){
  for(let x of [-75,-4])for(let y of [0,22])strip(g,x,y,0,4,4,50,wood,3)
 }else for(const x of [-75,-4])for(const y of [0,22]){
   const h=y===0?59.5:45.8
   strip(g,x,y,0,4,4,h,wood,3)
   for(const z of [2,19,h-4])strip(g,x-.32,y-.32,z,4.64,4.64,1.44,iron,2)
   g.beam([x+2,y+2,h-11],[x+(x<-10?12:-8),y+2,h],2.28,wood[2])
 }
 for(let j=0;j<4;j++)strip(g,-73+j*18,1,10,16,23,7,wood,5)
 for(let x of [-73,-51,-28,-8])g.box(x,0,17,2,24,3,wood[1])
 for(let y of [1,22])strip(g,-74,y,16,68,2,4,wood,4)
 for(let j=0;j<8;j++){
  let x=-65+(j%4)*15,y=j>3?17:8
  g.cyl(x,y,17,4.6,3,[sea[4],sea[1],sea[2]],7)
  g.box(x,y,19,4,2,1.5,sea[6]);g.box(x-3,y,19,1.5,1.5,1.5,iron[0])
 }
}
reg('fishCounter','海货摊台 · 旧件',shop,makePierCounter(true))
reg('pierCounter','海货摊台',shop,makePierCounter(false))
reg('stallRoof','海货条纹布篷',shop,g=>{
 const p=pal('713445 9b794c 598596 753649 6a6d4b')
 g.beam([-80,0,62],[4,0,62],3,wood[1])
 for(let j=0;j<6;j++){
  let x=-79+j*13.6,c=p[j%5]
  for(let k=0;k<16;k++)g.box(x,k*2,62-k*1.04-Math.sin(k*.23)*2,13.6,2.1,2.4,[c,c,c])
  g.box(x,31,42,13.6,1.6,6,[c,c,c]);g.box(x+1,31,40,11.6,1.4,2.1,c)
 }
})
reg('curvedCanopy','篷布、垂边与两道承梁',shop,g=>{
 const bands=pal('733747 9f784c 567998 84394a 776e46 6d384b')
 const h=y=>62-.51*y-2.15*Math.sin(Math.PI*y/32)
 g.section?.('两道横枋与悬臂托木')
 for(const y of [1,23.5])g.beam([-79,y,h(y)-1.3],[3,y,h(y)-1.3],2.8,wood[2])
 for(const x of [-72,0]){
  g.beam([x,22,35],[x,31,44.8],2.37,wood[2])
  for(let j=0;j<8;j++)g.beam([x,j*4,h(j*4)-.85],[x,j*4+4,h(j*4+4)-.85],1.89,wood[3])
 }
 for(let j=0;j<6;j++){
  const x=-79+j*13.6,c=bands[j]
  g.section?.('第'+(j+1)+'片防水布')
  const hem=(y,z)=>[[x,y,z],[x+13.6,y,z],[x+13.6,y,z+1.66],[x,y,z+1.66]]
  for(let k=0;k<8;k++){
    const a=hem(k*4,h(k*4)),b=hem(k*4+4,h(k*4+4))
    for(let t=0;t<4;t++){const n=(t+1)%4;g.face([a[t],a[n],b[n],b[t]],c)}
    if(!k)g.face(a,c)
    if(k===7)g.face(b,c)
  }
  g.box(x,31.55,40,13.59,1.52,7.18,[c,c,c])
  g.box(x+1,31.55,38.9,11.59,1.52,1.1,c)
  g.box(x,32.96,45,13.59,.37,.77,j%2?rope[2]:wood[4])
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
reg('dockShell','渔仓 · 开门洞的排架仓壳',shop,dockShell)
reg('dockLeaf','渔仓 · 可拆板门和合页',shop,g=>{
 // Outward normal +Y. The door fits between the fixed jambs with a thin reveal.
 g.section?.('拼板与压条')
 g.box(-9.92,-.64,1.05,19.84,1.16,31.89,wood[1])
 for(let j=0;j<5;j++)strip(g,-9.82+j*3.94,.52,1.18,3.77,.87,31.6,wood,3+j%2)
 for(const z of [5,27]){
   strip(g,-9.7,-1.81,z,19.4,1.17,2,wood,3)
   g.box(-9.86,1.39,z,7.2,.65,1.65,iron[1])
   g.box(-10.13,1.4,z-.62,.92,.91,2.9,iron[2])
 }
 g.beam([-8,-1.18,7],[8,-1.18,27],1.48,wood[2])
 g.box(6.11,1.38,13,1.87,.77,5.1,iron[1]);g.box(6.4,2.13,16,1.41,.93,1.45,rope[3])
})
function dockDoor(kit,id,parent,index,turn,group){
 const {at,turn:normal,width}=dockEntries(kit.nodes.get(parent).seed)[index]
 kit.attach(id,'h_dockLeaf',parent,at,nil,{group,turn:(turn+normal)%4,scale:[width/20,1,1]})
}
reg('dockBraces','仓侧石柱础、通枋与对角撑',shop,(g,s)=>{
 const w=s?53:99,d=s?49:77,h=s?48:73
 for(const v of [-d,0]){
   const t=v===0?1:-1
   g.section?.('立柱与廊下托木')
   for(const x of [-w+1,-1]){
     const r=x===-1?-1:1
     g.box(x-2.8,v-2.8,0,5.6,5.6,4,[iron[3],iron[2],iron[1]])
     strip(g,x-2,v-2.4,4,4,4.8,h-4,wood,3)
     g.beam([x,v+1.6*t,h-14],[x+12*r,v+1.6*t,h-3],3.3,wood[2])
     g.beam([x-r,v,h-14],[x-r,v-12*t,h-3],3.3,wood[2])
   }
   strip(g,-w-1,v-2.6,h-4.8,w+2,5.2,4,wood,3)
 }
 // The rear and blind side receive intermediate studs and timber knees.
 const count=s?2:3
 for(let j=1;j<count;j++){
   strip(g,-w+w*j/count-1.55,-d-2.31,5,3.1,3.2,h-7,wood,3)
   strip(g,-w-2.31,-d+d*j/count-1.55,5,3.2,3.1,h-7,wood,3)
 }
 for(const sign of [-1,1]){
   const a=sign===1?-w+2:-2,b=sign===1?-d+2:-2
   g.beam([a,-d-1.6,7],[a+sign*(w/count-3),-d-1.6,h*.53],2.53,wood[2])
   g.beam([-w-1.6,b,7],[-w-1.6,b+sign*(d/count-3),h*.53],2.53,wood[2])
 }
 for(const x of [-w,0]){
   if(!s&&x===0){
     strip(g,x-2.3,-d,4,4.6,d-24.5,3,wood,2)
     strip(g,x-2.3,-9.5,4,4.6,9.5,3,wood,2)
   }else strip(g,x-2.3,-d,4,4.6,d,3,wood,2)
   for(let j=0;j<5;j++){
     const y=-d+(j+.5)*d/5
     g.beam([x,y,h-5],[x+(x===0?5:-5),y,h-1.8],2.4,wood[3])
   }
 }
})
reg('jettyAwning','盐仓木雨蓬',shop,g=>{
 for(let i=0;i<4;i++)strip(g,7*i,-47,10-i*2,7.1,48,2.9,wood,i%2?4:3)
 for(let y of [-44,-4]){
  strip(g,0,y,3,29,2,2,wood,2)
  g.beam([0,y,-12],[22,y,3],2,wood[2])
 }
})
reg('bracedLeanTo','盐仓木雨蓬',shop,g=>{
 for(let i=0;i<4;i++)strip(g,7*i,-47,10-i*2,7.1,48,2.9,wood,i%2?4:3)
 for(let y of [-44,-4]){
  g.beam([0,y,9.8],[28,y,2.1],2.8,wood[2])
  strip(g,0,y,2,28,2,2,wood,2)
  strip(g,23,y,-30,3.2,3.2,33,wood,3)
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
// The channel defines both banks. Quay runs grow from the two corners of
// each landing, leaving the mouth of the 102-unit stone span unobstructed.
const channelWidth=169,deckWidth=102,waterLevel=-52
function crossings(kit,roll){
 kit.part('channel','h_channel',nil,{group:'潮汐水道'})
 const base=channelWidth-38
 // Meet the sheared stone beds at the centre of the gap. Local centre
 // lines are y=-51-.55x and y=-51+.13x, with eastern X scaled by 1.06.
 const drift=Math.round(deckWidth+base*.5*(.55+.13/1.06))
 for(let i=0;i<2;i++){
  const side=i?'east':'west',turn=2*i,d=i?drift:0
  const group=i?'远岸断桥':'近岸断桥',opts={turn,group,seed:i*3}
  kit.attach(side,'h_bank','channel',[i*channelWidth,0,0],nil,
   {turn,group:i?'对岸林坡':'鱼市草坡'})
  kit.pin(side,'landing',[i?38:0,d,0])
  kit.attach(side+'core','h_landedCore',side,'landing',nil,opts)
  const joint=[0,-deckWidth/2,-5]
  for(const kind of ['roughEdge','bridgeTop','parapet'])
   kit.attach(side+kind,'h_'+kind,side+'core',joint,joint,opts)
  for(const direction of [-1,1]){
   const start=d-(direction<0?deckWidth:0)
   // The first panel at either jamb also needs a pile. Set its centre on
   // the bank side so that the round head clears the end stone.
   const jamb=direction>0?7.45:-7.45
   kit.attach(side+'Jamb'+direction,'h_pile',side,[-2.5,start+jamb,0],nil,{turn,group})
   const count=Math.ceil((478-direction*start)/60)
   // A short panel beyond the end pile leaves room for the first full
   // timber bay. Distribute all remaining spans over the same quay.
   const opening=i?[]:direction>0?[68.8]:[27,51]
   const span=(478-direction*start-opening.reduce((sum,n)=>sum+n,0))/(count-opening.length)
   const run=side+(direction>0?'Pos':'Neg'),label=(i?'东岸':'西岸')+(direction>0?'南段':'北段')
   let previous=side
   for(let bay=0;bay<count;bay++){
    const id=run+bay,outer=direction===1?60:0,pitch=opening[bay]??span
    kit.attach(id,'h_slatQuay',previous,bay?'next':[0,start,0],[0,60-outer,0],
     {turn,group:label,seed:roll(10000),scale:[1,pitch/60,1]})
    kit.pin(id,'next',[0,outer,0])
    // Keep every waterline ring level even where low-bank piles stand proud.
    const crown=i?1:direction===1?([1.04,1.12][bay]??1):bay===1?1.026:1
    kit.attach(id+'post','h_pile',id,[0,outer,waterLevel],[0,0,waterLevel],
     {turn,group:label,scale:[1,1,crown]})
    previous=id
   }
  }
 }
 // Rock sizes and the distribution of smaller foaming eddies change
 // independently of the landing geometry. Keep a clear fairway between.
 for(let j=0;j<14;j++){
  const phase=2.39996*j+roll(12)*.02,k=Math.sqrt((j+2)/16)
  const x=68+Math.cos(phase)*21*k,y=-deckWidth*.62+Math.sin(phase)*75*k
  kit.attach('rock'+j,'h_splinter','channel',[x,y,waterLevel],nil,
   {group:'坍塌石块',turn:roll(4),seed:roll(6)})
 }
 for(let i=0;i<20;i++){
  const x=16+roll(channelWidth-56),y=-210+i*23+roll(7)
  kit.attach('wash'+i,i%4===0?'h_pike':'h_eddy','channel',[x,y,waterLevel+.62],nil,
   {group:'浅滩流水',seed:roll(50),turn:roll(2)*2})
 }
}
function gate(kit,roll){
 const group='锚旗门',opts={group}
 // A catenary and every hanging object share the same cable curve.
 const a=cablePoint(0),b=cablePoint(1),joint=[0,0,a[2]]
 kit.attach('mastL','h_mast','west',[-50,-2,0],nil,opts)
 kit.attach('line','h_cord','mastL',joint,a,opts)
 // The tall pole's upper lashing meets the high end of the cable.
 const tall=1.085
 kit.attach('mastR','h_mast','line',b,[0,0,b[2]/tall],{...opts,scale:[1,1,tall]})
 for(const pole of ['mastL','mastR'])skirt(kit,pole+'Foot',pole,nil,23,23,group,true)
 for(const [i,t] of [.245,.375,.739,.845].entries()){
  const opts={group,seed:roll(2),scale:[1,1.22,1.22]}
  kit.attach('flag'+i,'h_bluePennant','line',cablePoint(t),[0,0,0],opts)
 }
 kit.attach('banner','h_anchor','line',cablePoint(.56),[.85,0,0],opts)
 kit.attach('gull','h_gull',roll(2)?'mastL':'mastR',[0,0,114.1],nil,{group,turn:roll(4)})
}
function fishBox(kit,id,base,at,group){
 kit.attach(id,'h_crate',base,at,nil,{group})
 kit.attach(id+'catch','h_packedCatch',id,[0,0,1.5],nil,{group,scale:[1,1,1.1]})
}
function dryDock(kit,roll){
 const group='修船坞',turn=2
 const x=-107-roll(7),y=36+roll(8)
 const hullScale=[1.18,1.05,1.06]
 kit.attach('hull','h_highBow','west',[x,y,0],nil,{group,turn,scale:hullScale})
 skirt(kit,'keelBed','hull',nil,88,43,group,true,turn)
 for(const [i,d] of [-23,3].entries())
  kit.attach('seat'+i,'h_kneesSeat','hull',[d,0,10],[0,0,10],{group,turn,scale:hullScale})
 const netScale=[.83,.88,1.26]
 kit.attach('boatRack','h_netStand','seat0',[0,0,13],nil,{group,turn,scale:netScale,seed:1})
 kit.attach('net','h_drapeNet','boatRack',nil,nil,{group,turn,scale:netScale})
 kit.attach('holdBox','h_crate','hull',[25,-4,4.3],nil,{group,turn,scale:[.91,.87,1]})
 kit.attach('boatLight','h_boatLamp','seat1',[0,-3,13.3],nil,{group,turn,scale:[1.07,1.07,1.16]})
 // Store one row between the bow and the bank. Keep the angler's kit
 // on the shore side so neither the rail nor the crates cross the line.
 const stock=x+76
 for(let j=0;j<3;j++)
  fishBox(kit,'dockBox'+j,'west',[stock,y-32+17*j,0],'刚卸的鱼')
 kit.attach('cask','h_tun','west',[stock+1,y+21,0],nil,{group:'补给'})
 const camp='岸钓处'
 kit.attach('blanket','h_rag','west',[-25,78,0],nil,{group:camp})
 kit.attach('pole','h_fishingPole','blanket',[4,9,.7],[-5,5,1],{group:camp})
 kit.attach('bucket','h_bucket','blanket',[10,-17,0],nil,{group:camp})
}
function fisheries(kit,roll){
 // The front of each building is the +Y face. The smaller loft is
 // stepped inland along the bank, leaving a lane between the two roofs.
 const stallDepth=32,marketX=-153-roll(13)
 const loadingCourt=69
 const marketY=-deckWidth/2-stallDepth-14-loadingCourt
 const saltX=marketX+89+roll(8),saltY=marketY-62-roll(9)
 for(const [id,seed,x,y,group] of [
  ['store',0,marketX,marketY,'渔货铺'],['salt',1,saltX,saltY,'盐仓']
 ]){
  const opts={group,seed}
  kit.attach(id,'h_dockShell','west',[x,y,0],nil,opts)
  const eave=[0,0,seed?48:73]
  kit.attach(id+'Roof','h_warehouseTiles',id,eave,eave,opts)
  kit.attach(id+'Braces','h_dockBraces',id,nil,nil,opts)
  kit.attach(id+'BackVent','h_warehouseWindow',id,[seed?-26.5:-49.5,seed?-49:-77,seed?18:29],nil,
    {group,turn:2,scale:seed?[.58,.9,.6]:[.75,.9,.81]})
  const w=seed?53:99,d=seed?49:77
  skirt(kit,id+'Base',id,[-w/2,-d/2,0],w+9,d+8,group,true)
 }
 const group='渔货铺'
 // An open-sided barrel yard shares the store datum. Its public side
 // meets the cross street beneath the display counter.
 railing(kit,'yardFront','store',[-173,53,0],0,27,2)
 railing(kit,'yardSide','store',[-173,53,0],3,25,3,'yardFront0')
 for(let j=0;j<3;j++){
  const id='brine'+j
  kit.attach(id,'h_tun','store',[-157+21*j,j===1?7:22,0],nil,{group:'腌鱼桶架'})
  skirt(kit,id+'Pad',id,nil,22,22,'腌鱼桶架',true)
 }
 for(let j=0;j<3;j++)fishBox(kit,'saltBox'+j,'store',[-154+j*18,40,0],'鱼干货箱')
 const lane=roadBuilder(kit,numberStream(roll(10000),77),true)
 const counterGate=lane.start('counterGate','store',[-42,46,0])
 lane.run('marketLane',counterGate,1,loadingCourt,.98,false)
 kit.attach('shutter','h_warehouseWindow','store',[0,-40,16],nil,{turn:3,group,scale:[.49,1,.93]})
 kit.attach('counter','h_pierCounter','store',[-39,0,0],nil,{group,scale:[.78,1,1]})
 skirt(kit,'awningShade','counter',[-38,14,0],88,34,group,true)
 kit.attach('canopy','h_curvedCanopy','counter',[-.1,22,50],[0,22,50],{group,scale:[.78,1,1]})
 kit.attach('sign','h_sign','store',[-21,0,64],nil,{group})
 kit.attach('shopBarrel','h_tun','store',[-30.5,13,0],nil,{group})
 kit.attach('saltTub','h_tun','store',[-53,37,0],nil,{group})
 fishBox(kit,'sideCrate','store',[22,12,0],group)
 fishBox(kit,'sideCrate2','store',[22,30,0],group)
 dockDoor(kit,'loadingDoor','store',0,0,group)
 kit.attach('loadingLintel','h_awning','loadingDoor',[0,0,36],[0,0,36],{group,turn:1,paint:'#573c3c'})
 kit.attach('hangingBucket','h_bucket','store',[-38,31,0],nil,{group})
 kit.attach('shopLamp','h_lantern','store',[0,0,62],[0,0,14],{group})
 kit.attach('marketStock','h_tun','store',[-113,37,0],nil,{group,scale:[.98,.98,1.1]})
 kit.attach('brineVat','h_tun','store',[-94,56,0],nil,{group,scale:[.93,.93,.92]})
 for(let i=0;i<2;i++)
  fishBox(kit,'basket'+i,'store',[-96+18*i,38,0],group)
 const shed={group:'盐仓'}
 dockDoor(kit,'shopDoor','store',1,0,group)
 kit.attach('sidePort','h_jettyPorthole','store',[1,-57,26],nil,{group})
 kit.attach('shopEave','h_bracedLeanTo','store',[0,0,30],nil,{group,scale:[1,.65,1]})
 dockDoor(kit,'saltDoor','salt',0,0,shed.group)
 kit.attach('saltLintel','h_awning','saltDoor',[0,0,36],[0,0,36],{...shed,turn:1,paint:'#73514e'})
 kit.attach('loft','h_jettyPorthole','salt',[-26,0,54],nil,{...shed,turn:1})
 kit.attach('leanTo','h_bracedLeanTo','salt',[0,-1,30],nil,shed)
 kit.attach('tackle','h_harpoons','salt',[4,-4,0],nil,{...shed,scale:[.88,.88,.82]})
 kit.attach('stock','h_tun','salt',[13,-37,0],nil,shed)
 kit.attach('cargo','h_crate','salt',[-16,67,0],nil,shed)
 kit.attach('saltCrate','h_crate','salt',[11,-19,0],nil,shed)
 kit.attach('saltStock','h_crate','salt',[32,-28,0],nil,shed)
 const rack={...shed,scale:[1.03,1.11,1.06]}
 kit.attach('netStand','h_netStand','salt',[2,40,0],nil,rack)
 kit.attach('marketNet','h_drapeNet','netStand',nil,nil,rack)
}
scene('harbor','断桥与渔港',{width:590,height:500,background:'#17384c',night:false},({put,seed=0})=>{
 const kit=makeKit(put,[20,82,0])
 const roll=numberStream(seed,223),sprout=numberStream(seed,1033)
 crossings(kit,roll)
 const road=roadBuilder(kit,roll,true),dock=road.start('dock','west',[-23,-deckWidth/2,0])
 const bend=road.run('waterside',dock,2,97,1.14)
 road.run('quayLane',bend,2,250,1.14,false)
 road.run('loftLane',bend,3,75,.82,false)
 road.run('yardLane',bend,1,125,.72,false)
 gate(kit,roll)
 dryDock(kit,roll)
 fisheries(kit,roll)
 const loft={group:'对岸网仓',turn:1,seed:1}
 kit.attach('farLoft','h_dockShell','east',[-13,-82,0],nil,loft)
 kit.attach('farRoof','h_warehouseTiles','farLoft',[0,0,48],[0,0,48],loft)
 kit.attach('farFrame','h_dockBraces','farLoft',nil,nil,loft)
 dockDoor(kit,'farDoor','farLoft',0,1,loft.group)
 const tree=nursery(kit,sprout,true)
 const meadow=groundCover(kit,sprout,'west'),other=groundCover(kit,sprout,'east')
 // River oaks trace the far bank. The near groves stay clear of the
 // landing, mast footings and warehouse eaves.
 for(let row=0;row<2;row++){
  for(let i=0;i<8;i++){
   const y=-215+i*77+sprout(24)+row*26
   const opening=Math.max(0,1-Math.abs(y+49)/177)
   const setback=53+row*65+Math.round(89*opening)+sprout(12)-(!row&&i===3?18:0)
   tree('east',-setback,y,'river',1.04+row*.13,.56+sprout(17)*.01)
   if(!row)other(-22,y,14,5,i%3===0)
  }
 }
 for(let i=0;i<7;i++){
  const y=-272+sprout(15),x=-265+i*55
  tree('west',x-9,y-(i<=3?64:45),'river',1.12,.84+sprout(22)*.01)
  if(i<6)tree('west',x,253+sprout(16),'river',1.06,.68)
 }
 // Downstream a taller stand closes the shallow reach. The open
 // channel in front of the broken arch remains unobstructed.
 for(let j=0;j<4;j++){
  const down=286+68*j+sprout(12)
  tree('east',-42-sprout(9),-down,'river',1.3+j*.075,.86+j*.11)
 }
 tree('west',-332,-211,'river',1.02,.66)
 tree('west',-351,-126,'river',1.22,.92)
 tree('west',-320,-28,'river',1.02,.73)
 for(let i=0;i<4;i++){
  tree('west',(i?-53:-117)-sprout(12),-169-i*107,i?'river':'jade',i?1.19:.59,i?.94:.71)
 }
 tree('east',-251,-116,'river',1.35,.99)
 tree('east',-112,-232,'river',1.31,.91)
 const grove=groundCover(kit,sprout,'store')
 for(let i=0;i<6;i++)grove(-171+i*17,62+sprout(10),11,4,i%3===1)
 for(let i=0;i<6;i++)meadow(-87-sprout(24),-154+i*22,12,4,i%3===1)
 for(let i=0;i<15;i++){
  const x=-266+i*16
  meadow(x,-28+sprout(11),11,4,i%6===3)
  meadow(x,-79-sprout(5),8,3,i%7===3)
 }
 for(let i=0;i<12;i++)meadow(-13-sprout(16),-191+i*29,10,4,i%7===0)
 // The rear bank acts as a landing for unloaded baskets.
 tree('east',-110,-42,'jade',.69,1.15)
 kit.attach('dockVat','h_tun','hull',[25,-35,0],nil,{group:'卸货台',scale:[1,1,1.6]})
 kit.attach('deckVat','h_tun','hull',[7,-32,0],nil,{group:'卸货台',scale:[1.04,1.05,1.31]})
 kit.attach('rodCase','h_bucket','hull',[-2,-43,0],nil,{group:'卸货台',scale:[1.2,1.2,1.55]})
 for(let j=0;j<2;j++){
   const id='landingBox'+j,opts={group:'卸货台',scale:[1,1,1.6]}
   kit.attach(id,'h_crate','hull',[-14-j*15,-34,0],nil,opts)
   kit.attach(id+'catch','h_packedCatch',id,[0,0,1.5],nil,opts)
 }
})

}
