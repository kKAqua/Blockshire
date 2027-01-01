import {hearth} from '../../../../scripts/furniture/hearth.mjs'
import {forest} from '../../../../scripts/furniture/forest.mjs'

// Slots follow the game's immutable Furniture art catalogue. Nothing here
// grants ownership, binds tokens or changes the active house loadout.
const names=[
 '炉边木床','布帘衣柜','烛灯床头柜','嫩芽圆毯','丰收水槽','茶壶炉','木匠长凳','茶桌',
 '橡木凳','绯红地毯','橡木酒桶','胡萝卜篮','毛线篮','赶集靴','晾晒药草','琴叶榕',
 '华盖大床','金芽衣柜','书桌','常春藤书架','玫瑰扶手椅','天鹅绒脚凳','餐椅','长餐桌',
 '翡翠地毯','餐厅长凳','铜边木箱','鲁特琴','家纹挂旗','摆钟','山谷油画','绣球花箱',
 '森林大床','窗边长椅','炼金台','草药柜','黄铜望远镜','观星书桌','面包窑','育苗长台',
 '青苔圆毯','星图地毯','紫罗兰长毯','琥珀壁灯','吊兰','薰衣草瓶','药剂箱','星空柜',
 '边几','矮餐边柜','橡木长台','壁架','瓷茶具','烛台','草甸花壶','书堆',
 '浑天仪','紫晶簇','果园提篮','三枝烛台','月相挂饰','庆典彩旗','浇水壶','幼苗'
]
const widths=[4,2,2,5,6,2,4,3,1,6,1,1,1,1,2,1,4,2,4,3,2,1,1,3,7,3,2,1,2,1,2,3,
 4,4,5,3,2,4,2,4,5,7,6,1,2,1,2,3,1,3,4,3,1,1,1,1,1,1,1,1,4,5,1,1]
const depths=[2,1,1,5,2,1,2,2,1,4,1,1,1,1,1,1,3,2,1,1,2,1,1,2,4,1,1,1,1,1,1,1,
 3,2,2,1,2,2,2,2,5,6,4,1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1]
const ids=(...numbers)=>numbers.map(id=>'ft'+id)
export const rugs=ids(4,10,25,41,42,43)
export const trim=ids(15,29,30,31,44,45,52,61,62)
export const accent=ids(53,54,55,56,57,58,59,60,63,64)
export const walls=['wainscot','fanlight','beamPost']
export const surfaces={ft49:22,ft50:24,ft51:26,ft52:14,barOak:19}
export const interiorSoft=[...rugs,...trim,...accent]
export const interiorLights=['hearthFire',...ids(3,6,39,44,54,60)]
export const interiorTerrain={
 J:['烟熏橡木','#805248'],K:['槭木地板','#ad7353'],L:['灰蓝木板','#655769'],
 M:['炉边砖','#66515a'],N:['酒红织毯','#923948'],O:['靛蓝织毯','#484471']
}
export function interiorDepth(o){
 if(rugs.includes(o.kind))return -9999
 if(trim.includes(o.kind))return 10
 if(accent.includes(o.kind)&&o.h>0)return Math.max(16,o.h)
 return 0
}
export function layeredPair(a,b){
 const permits=(u,v)=>{
  if(u.solid)return false
  if(rugs.includes(u.kind))return !rugs.includes(v.kind)
  if(trim.includes(u.kind))return walls.includes(v.kind)
  if(accent.includes(u.kind)&&Object.hasOwn(surfaces,v.kind))return u.h>=v.h+surfaces[v.kind]
  return false
 }
 return permits(a,b)||permits(b,a)
}

// Convert the furniture sculptors' primitives to integer voxel spans. Keeping
// the original volumes makes the cut plane, turns and offline fallback real.
export function pigment(red,green,blue,v){
 const l=red*.29+green*.58+blue*.13
 const a=v===1?[blue*.5+green*.33+l*.17,l*.86+green*.2,red*.57+blue*.42+15]:
  v===2?[red*.75+blue*.3+6,green*.7+l*.23,blue*.69+red*.41]:
  [red*.72+l*.23,green*.83+l*.13+2,blue*.79+l*.23+11]
 return a.map(q=>Math.max(0,Math.min(255,Math.round(q))))
}
function sculpt(slot,A,B,build,variant){
 const colors=new Map()
 function ink(c){
  if(!colors.has(c)){
   const n=parseInt(c.slice(1),16)
   colors.set(c,'#'+pigment(n>>16,(n>>8)&255,n&255,variant).map(n=>n.toString(16).padStart(2,'0')).join(''))
  }
  return colors.get(c)
 }
 let low=Infinity
 const chunks=[]
 function draw(x,y,z,w,d,h,c,inside){
  const x0=Math.max(0,Math.round(x)),y0=Math.max(0,Math.round(y)),z0=Math.max(0,Math.round(z))
  const x1=Math.min(A,Math.max(x0+1,Math.round(x+w))),y1=Math.min(B,Math.max(y0+1,Math.round(y+d))),z1=Math.max(z0+1,Math.round(z+h))
  if(x1<=x0||y1<=y0)return
  const emit=(i,j,k,w,d,h)=>{low=Math.min(low,k);chunks.push([i,j,k,w,d,h,ink(c)])}
  if(!inside){emit(x0,y0,z0,x1-x0,y1-y0,z1-z0);return}
  for(let k=z0;k<z1;k++)for(let j=y0;j<y1;j++){
   let start=-1
   for(let i=x0;i<=x1;i++){
    if(i<x1&&inside(i+.5,j+.5,k+.5)){if(start<0)start=i}
    else if(start>=0){emit(start,j,k,i-start,1,1);start=-1}
   }
  }
 }
 const ball=(x,y,z,a,b,c,col)=>draw(x-a,y-b,z-c,2*a,2*b,2*c,col,
  (i,j,k)=>((i-x)/a)**2+((j-y)/b)**2+((k-z)/c)**2<=1)
 const cyl=(x,y,z,a,b,h,col)=>draw(x-a,y-b,z,2*a,2*b,h,col,(i,j)=>((i-x)/a)**2+((j-y)/b)**2<=1)
 function line(x,y,z,i,j,k,r,col){
  const u=i-x,v=j-y,w=k-z,n=u*u+v*v+w*w||1
  draw(Math.min(x,i)-r,Math.min(y,j)-r,Math.min(z,k)-r,Math.abs(u)+r*2,Math.abs(v)+r*2,Math.abs(w)+r*2,col,
   (a,b,c)=>{
    a-=x;b-=y;c-=z
    const f=Math.max(0,Math.min(1,(a*u+b*v+c*w)/n))
    return (a-u*f)**2+(b-v*f)**2+(c-w*f)**2<=r*r
   })
 }
 const sculptor=slot<=32?hearth:forest
 sculptor(slot,{A,B,box:draw,ball,cyl,line})
 for(const [x,y,z,w,d,h,col] of chunks)build(x,y,z-low,w,d,[4,10,25].includes(slot)?Math.max(2,h):h,col)
}

const timber=[
 ['#302337','#503144','#744345','#935947','#c28159','#ffe2a3'],
 ['#202539','#343754','#564659','#795962','#b77d66','#ffd688'],
 ['#21323c','#2a4349','#3f5958','#586e60','#bbc183','#faebaf']
]
const stucco=[['#81504c','#9c6653','#ad775e'],['#4b475e','#58536a','#69627b'],['#546764','#728075','#98a188']]
const iron=['#272039','#433b51','#635b70','#858192','#bab4ab','#ffdfa4']
const flame=['#65233b','#a73735','#e4602b','#ffad45','#ffe284']
const panes=[
 ['#693950','#bc6152','#eea15a','#ffdd8d'],
 ['#2f3457','#405479','#639bbb','#aad6ce'],
 ['#233951','#426b6b','#77bc91','#c2dfa5']
]
function panel(b,v,seed,width=16){
 const p=timber[v],q=stucco[v]
 b(0,0,0,width,6,62,p[0])
 // Rotating the camera exposes the outside of the cutaway. Timber boards
 // and a plinth wrap it so no plain back plane replaces an entire wall.
 for(let x=0;x<width;x+=8){
  b(x,0,4,7,1,50,p[1]);b(x,0,5,1,1,48,p[2])
  b(x+3,0,10+(x+seed)%17,1,1,9,p[0])
 }
 b(0,0,1,width,2,3,p[2]);b(0,0,53,width,2,3,p[2])
 for(let x=0;x<width;x+=4){
  b(x,4,4,4,4,15,p[1])
  b(x,7,5,3,2,13,p[(x+seed)%3?2:3])
 }
 b(0,2,1,width,8,3,p[2]);b(0,4,19,width,6,3,p[3])
 b(0,5,22,width,3,34,q[1])
 // Sunken plaster field, rebated skirting and a cornice. Group the wear
 // into a few stair-stepped chips so the panels read across multiple cells.
 b(0,8,49,width,1,6,q[0]);b(0,9,53,width,1,2,p[1])
 b(0,8,22,width,1,2,q[2]);b(0,9,19,width,1,1,p[1])
 for(let j=0;j<3;j++){
  const x=(seed*3+j*7)%(width-5),z=26+(seed*7+j*11)%20
  b(x,8,z,4,1,1,q[0]);b(x+2,8,z+1,3,1,1,j===1?q[2]:q[0])
 }
 b(0,6,55,width,5,2,p[2]);b(0,10,56,width,1,1,p[3])
 b(0,1,55,width,8,4,p[1]);b(0,0,59,width,10,4,p[2])
 b(0,9,61,width,1,1,p[3])
}
function post(b,v,seed){
 panel(b,v,seed)
 const p=timber[v]
 b(3,0,0,10,13,65,p[1]);b(4,2,0,8,12,64,p[2]);b(5,14,0,2,1,64,p[3])
 for(const k of [2,8,49,57,61]){
  b(2,0,k,12,15,3,p[1]);b(4,14,k+1,2,2,1,p[4]);b(10,14,k+1,2,2,1,p[4])
 }
 for(let i=0;i<4;i++)b(3-i,12,48+i*2,10+i*2,2,2,p[2])
}
function windowBay(b,v,seed){
 const p=timber[v],glass=panes[v]
 panel(b,v,seed,32)
 for(let x=0;x<26;x++){
  const t=Math.round(Math.sqrt(169-(x-12.5)**2))
  b(3+x,8,13,1,3,27+t,p[0])
  b(3+x,0,13,1,1,27+t,p[0])
  if(x>=2&&x<=23){
   b(3+x,0,16,1,1,21+t,x%6===0?p[1]:glass[1])
   for(const z of [23,36])b(3+x,0,z,1,1,2,p[1])
  }
  if(x<1||x>24)continue
  b(3+x,10,15,1,2,24+t,p[3])
  if(x<3||x>22)continue
  const top=37+t
  b(3+x,11,16,1,2,top-16,glass[0])
  b(3+x,12,18,1,1,top-19,glass[1])
  b(3+x,12,23,1,1,top-26,glass[2])
  const glint=34-Math.floor(x/2)
  if(x<10||x>16)b(3+x,12,glint,1,1,3,glass[3])
  if(x%6===0||x===13)b(3+x,13,16,1,1,top-15,p[1])
  if(x>=7&&x<=18)b(3+x,13,36+Math.abs(13-x),1,1,2,p[2])
 }
 for(const z of [23,36])b(5,13,z,22,1,2,p[2])
 b(2,6,12,28,9,3,p[1]);b(1,7,15,30,9,1,p[4])
 for(const x of [5,23])b(x,8,9,4,5,3,p[2])
}
function fireplace(b,v,seed){
 const p=timber[v]
 b(0,0,0,48,21,39,iron[0])
 b(10,1,38,28,16,22,iron[1])
 for(let j=0;j<6;j++){
  for(const x of [0,39]){
   b(x,20,j*6,9,7,5,iron[1+(seed+x+j)%2])
   b(x+1,21,j*6+4,7,6,1,iron[3])
  }
  const off=j%2?5:0
  for(let k=-off;k<28;k+=10){
   const x=Math.max(0,k),w=Math.min(k+9,28)-x
   b(10+x,15,40+3*j,w,3,3,iron[1+((k+off)/10+j)%2])
   b(10+x,17,42+3*j,w,1,1,iron[2])
  }
 }
 b(8,0,58,32,19,3,iron[2]);b(11,18,60,26,1,1,iron[3])
 b(0,0,0,48,32,3,iron[2])
 b(0,18,32,48,8,5,iron[2]);b(0,0,37,48,28,4,p[2]);b(0,0,41,48,29,1,p[4])
 b(0,27,38,48,1,1,p[1])
 b(0,0,41,48,28,1,p[3])
 for(const y of [9,18,25])b(0,y,41,48,1,1,p[2])
 for(const x of [1,40])b(x,21,41,7,1,1,p[4])
 b(10,2,61,28,15,1,iron[1]);b(12,4,61,24,11,1,iron[0])
 for(const z of [6,15,24,33])b(0,0,z,48,20,1,iron[1])
 // Recess the fire under a voussoir arch. Sample each tongue as a solid
 // group with an amber core instead of a repeating pixel-height pattern.
 for(let i=0;i<30;i++){
  const h=15+Math.round(Math.sqrt(225-(i-14.5)**2)*.78)
  b(9+i,21,3,1,3,h,iron[0])
  b(9+i,23,5,1,1,h-5,flame[0])
  b(9+i,21,h+3,1,6,5,iron[1+Math.floor(i/5)%2])
  b(9+i,26,h+7,1,1,1,iron[3])
 }
 b(22,24,28,4,4,8,iron[3]);b(23,27,32,2,1,2,p[4])
 for(const [x,w,h,lean] of [[10,8,10,2],[15,10,18,-3],[21,8,13,3],[27,7,19,-3],[32,5,9,0]]){
  for(let z=0;z<h;z++){
   const f=z/h,d=Math.max(1,Math.round(w*(1-f*f)))
   const a=x+Math.floor((w-d)/2+lean*f*f)
   b(a,24,5+z,d,2,1,flame[1])
   if(f<.78)b(a+1,26,5+z,Math.max(1,d-2),1,1,flame[2])
   if(f<.52)b(a+1,27,5+z,Math.max(1,d-3),1,1,flame[3])
   if(f<.23)b(a+2,28,5+z,Math.max(1,d-4),1,1,flame[4])
  }
 }
 for(let i=9;i<=39;i+=5)b(i,29,3,1,2,6,iron[1])
 b(8,29,6,33,2,1,iron[0])
}
function stairs(b,v){
 const p=timber[v]
 for(let i=0;i<10;i++){
  const y=i*6,h=40-4*i
  b(0,y,0,32,6,h,p[1]);b(1,y,h-3,30,7,3,p[3]);b(1,y+6,h-1,30,1,1,p[4])
  for(const x of [0,29]){
   if(i%3===0){
    b(x,y,0,3,3,h+13,p[2])
    b(x,y,h+13,3,3,2,p[1]);b(x,y,h+15,3,3,1,p[4])
   }
   b(x,y,1,3,6,2,p[2]);if(h>6)b(x,y,h-6,3,6,1,p[3])
   b(x,y,h+10,3,6,3,p[2]);b(x,y,h+12,3,6,1,p[4])
  }
 }
}
function door(b,v){
 const p=timber[v]
 b(0,1,0,32,14,4,p[1]);b(0,1,4,32,14,2,p[3])
 for(const x of [0,26]){
  b(x,3,0,6,9,47,p[1]);b(x+1,11,0,3,2,46,p[3])
  for(const z of [5,37,42]){
   b(x,2,z,6,12,3,p[2]);b(x+2,14,z+1,2,1,1,p[4])
  }
 }
 b(0,2,46,32,11,5,p[1]);b(0,1,51,32,13,2,p[3])
 b(0,0,53,32,15,1,p[3]);b(0,0,53,32,1,1,p[4])
 b(0,11,53,32,1,1,p[2])
 for(const x of [2,27])b(x,3,54,3,8,1,p[4])
 for(let i=0;i<4;i++){
  const y=47+i
  for(const side of [1,13])b(15-i,side,y,2+i*2,2,1,p[4])
 }
}
function counter(b,v){
 const p=timber[v]
 b(1,2,0,46,12,16,p[1])
 for(let i=0;i<8;i++)b(6*i,12,2,5,3,11,p[2+i%2])
 for(const x of [1,42]){
  b(x,12,0,5,4,16,p[2]);b(x+1,15,3,2,1,10,p[3])
  for(const z of [2,12])b(x+1,15,z,2,1,1,p[4])
 }
 b(0,0,16,48,16,2,p[1]);b(0,0,18,48,16,1,p[3])
 for(const y of [0,6,12]){
  b(0,y,18,48,1,1,p[2]);b(1,y+1,18,23,1,1,p[4])
  for(const x of [2,45])b(x,y+2,18,1,1,1,p[0])
 }
 b(0,13,13,48,3,1,p[4])
}
function smith(b,v){
 const p=timber[v]
 b(5,1,0,22,14,4,p[1]);b(6,2,4,20,12,8,p[2])
 for(const z of [5,10])b(5,1,z,22,14,2,iron[1])
 for(const x of [7,14,22])b(x,14,6,1,1,4,p[4])
 for(let i=0;i<4;i++)b(7+2*i,2+i,12+i,18-4*i,12-2*i,1,iron[2])
 b(12,4,16,8,8,5,iron[1])
 for(let i=0;i<4;i++)b(12-i*2,4,19+i,8+4*i,8,1,iron[2])
 b(7,2,22,24,12,4,iron[1]);b(7,2,26,24,12,1,iron[3])
 b(8,13,26,16,1,1,iron[4]);b(26,5,26,3,3,1,iron[0])
 for(let i=0;i<8;i++){
  const half=1+Math.floor(i/2)
  b(i,8-half,25-half,1,half*2,half,iron[2]);b(i,8-half,25,1,half*2,1,iron[4])
 }
}
function dress(b,v){
 const p=timber[v],silk=[['#7e283e','#b8354b','#e8866d'],['#454376','#6465a3','#bc9bc8'],['#195454','#29877a','#88cf9c']][v]
 b(2,3,0,12,10,2,p[2]);b(7,7,2,2,2,37,p[4])
 for(let i=0;i<28;i++){
  const r=i<13?7-Math.floor(i/4):i<16?3:i<25?5:3,d=Math.ceil(r*.52)
  b(8-r,8-d,i+8,r*2,d*2,1,silk[i===13||i===14?2:0])
  b(10-r,8+d,i+8,2,1,1,silk[1]);b(8,8+d,i+8,1,1,1,silk[2])
 }
 b(6,6,39,4,4,2,p[4])
 // Piped hem, bow and neckline leave the shoulders visible from the aisle.
 b(1,11,9,14,1,1,silk[2]);b(4,10,22,8,1,1,p[4])
 b(7,11,21,2,1,3,p[5]);b(6,10,32,4,1,1,silk[2])
 for(const x of [2,12])b(x,5,31,2,6,2,silk[1])
}
function fishBox(b,v){
 const p=timber[v]
 counter(b,v)
 b(1,1,19,46,14,1,'#82b7ab')
 for(let i=0;i<5;i++){
  const x=i*9+5
  for(let y=0;y<11;y++){
   const r=y<2?3:y<5?1:y<10?2:1
   b(x-r,3+y,20,2*r,1,2,['#5e8694','#9276a2','#bc755c'][(i+v)%3])
   b(x,3+y,22,1,1,1,'#c4dccf')
  }
  b(x-1,11,22,1,1,1,iron[0])
 }
}
export const interiorModels={
 wainscot:{name:'护墙板',w:1,d:1,make:(b,v,s)=>panel(b,v,s)},
 beamPost:{name:'木梁柱',w:1,d:1,make:post},
 fanlight:{name:'拱形花窗',w:2,d:1,make:windowBay},
 hearthFire:{name:'壁炉',w:3,d:2,make:fireplace},
 roomSteps:{name:'楼梯',w:2,d:4,make:stairs},
 roomDoor:{name:'过厅门',w:2,d:1,make:door},
 barOak:{name:'吧台',w:3,d:1,make:counter},
 ironBlock:{name:'铁砧',w:2,d:1,make:smith},
 tailorForm:{name:'样衣架',w:1,d:1,make:dress},
 fishIce:{name:'鲜鱼冰柜',w:3,d:1,make:fishBox}
}
for(const [i,name] of names.entries()){
 const w=widths[i],d=depths[i]
 interiorModels['ft'+(i+1)]={name,w,d,make:(b,v)=>sculpt(i+1,w*16,d*16,b,v)}
}

// Staff use the original shop artwork in play. The inspector's volume rig
// preserves four-way projection and support for clipping their silhouettes.
function actor(b,v){
 const p=timber[v],shirt=['#c05053','#58769b','#589069'][v]
 for(const x of [4,9]){
  b(x,6,0,3,5,3,p[1]);b(x,6,3,3,4,6,p[0])
 }
 b(3,5,8,10,6,9,shirt);b(4,10,8,8,2,6,p[5]);b(3,11,11,10,1,1,p[3])
 for(const x of [1,13]){
  b(x,6,11,2,4,6,shirt);b(x,7,9,2,4,3,'#f3c388')
 }
 b(2,3,17,12,10,10,'#e8b18b');b(1,3,23,14,10,6,p[1]);b(2,4,29,12,8,1,p[3])
 b(3,3,17,10,4,7,p[2])
 for(const x of [4,10]){
  b(x,12,19,2,2,3,p[0]);b(x,14,21,1,1,1,p[5])
 }
}
export const shopHosts={hostTavern:'tavern',hostForge:'forge',hostTailor:'tailor',hostFurnisher:'furnisher',hostFishery:'fishery'}
for(const [kind,name] of Object.entries({hostTavern:'酒馆女仆',hostForge:'铁匠',hostTailor:'裁缝',hostFurnisher:'木工',hostFishery:'鱼贩'}))
 interiorModels[kind]={name,w:1,d:1,make:actor}
