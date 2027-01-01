// Detail solids are expressed in the same coordinates as the street façades.
// A world plot spans 16 screen pixels along either 2:1 projected axis.
const ink='#3a293f',dark='#532b38',oak='#8b4a39',warm='#bc7148',amber='#edac55'
const pale='#ffdc89',white='#ffffd8',gold='#d9923d',steel='#685b6b',rock='#968594'
const sides=[-1,1],tau=2*Math.PI
function random(seed){
 let state=seed+12345
 return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
}
function spring(g,v){
 const {cyl,poly,join,beam,ball,light,group}=g
 const p=(i,r,y,n=32)=>[Math.cos(i*tau/n)*r,y,Math.sin(i*tau/n)*r]
 const water=['#499aab','#4386bd','#528d88'][v]
 const stone=['#c6aa8e','#aaa0a1','#ad947e'][v]
 const rng=random(11)
 for(const [y,r,h,c] of [[1,72,2,ink],[3,71,3,'#876366'],[5,71,2,stone],[9,69,8,'#754f57'],[14,70,3,'#8c6b66'],[15,68,1,'#3a5769'],[16,62,1,water]]){
  cyl(0,y,0,r,h,c,32)
 }
 for(let i=0;i<32;i++){
  function course(r1,r2,y,height,colors){
   const a=i+.02,b=i+.98,plane=h=>[p(a,r1,h),p(a,r2,h),p(b,r2,h),p(b,r1,h)]
   const top=y+height
   join(plane(y),plane(top),colors[i%colors.length])
   beam(p(a,r2,top),p(b,r2,top),.71,'#ecce98')
  }
  course(66,69.7,6,6,['#ab8069','#926965','#b58b78'])
  course(62,72,14,4,[stone,'#bd9780','#cead8c',stone])
 }
 for(let i=0;i<85;i++){
  const a=rng()*32,r=22+rng()*39
  const [x,,z]=p(a,r,17)
  beam([x,17,z],[x+rng()*5+1,17,z-2],.85,i%6?'#80bdba':'#b9edcd')
 }
 for(const [y,r,h,c] of [[18,24,4,'#335d74'],[21,23,3,'#4e5664'],[23,22,3,gold],[25,21,2,pale],
  [30,17,11,'#375b68'],[36,18,2,ink],[38,22,3,'#85555b'],[40,24,3,amber],[42,25,2,pale],
  [43,23,2,'#9d6040'],[45,18,2,gold]]){
  cyl(0,y,0,r,h,c,16)
 }
 for(let i=0;i<8;i++){
  const [x,,z]=p(i,17,30,8)
  cyl(x,30,z,1,10,amber,5)
  const [u,,t]=p(i,70,11,8)
  ball(u,11,t,3,4,3,gold)
  ball(u*1.03,11,t*1.03,1.9,2.8,1.9,'#58ddc9')
 }
 group('spouts')
 for(let i=0;i<4;i++){
  const at=t=>p(i,22+29*t,41+7*Math.sin(t*Math.PI)-23*t*t,4)
  for(let j=0;j<16;j++){
   beam(at(j/16),at((j+1)/16),3,'#7bdcdc')
   const lit=t=>{const [x,y,z]=at(t);return [x,y+1.5,z]}
   if(j%4!==0)beam(lit(j/16),lit((j+1)/16),1.24,'#ebfff0')
  }
  const [x,,z]=at(1)
  for(let j=0;j<12;j++){
   const a=j*tau/12,k=2+rng()*6
   ball(x+Math.cos(a)*k,17.5+rng()*4,z+Math.sin(a)*k,1.1,1.45,1.2,j%3?'#9ee4d6':'#edfff1')
  }
 }
 group('sprout')
 const leaves=[['#347452','#89b53f','#c3d755'],['#247172','#52b388','#87e393'],['#853f40','#d97236','#fcb657']][v]
 cyl(0,49,0,12,7,gold,12);cyl(0,52,0,11,2,pale,12)
 cyl(0,65,0,2.6,25,leaves[0],9)
 for(const s of sides){
  const point=(a,b,h)=>[s*a+b*.2,h-3*s+b*.84,-s*a*.72+b*.4]
  const edge=[[0,0,74],[3,6,81],[10,10,85],[19,8,86],[23,0,88],[19,-8,79],[11,-10,74],[4,-6,73]].map(a=>point(...a))
  const mid=point(12,0,83)
  for(let i=0;i<8;i++){
   poly([edge[i],edge[(i+1)%8],mid],leaves[i<4?2:1])
   beam(edge[i],edge[(i+1)%8],1.4,leaves[0])
  }
  beam(point(0,0,74),mid,2,pale);beam(mid,edge[4],1.45,pale)
 }
 light(0,68,0,23,.5)
}

function grove(g,v,seed){
 const {beam,ball,cyl,group}=g,rng=random(seed*109)
 // The fork opens just below the 42 px actor's head. Set the large masses
 // first, keeping the trunk and roots inside the same two-cell footprint.
 const wood=['#503043','#774443','#a0614e','#bd8156']
 function limb(a,b,w,phase){
  beam(a,b,w,wood[phase])
  beam([a[0]-.25*w,a[1],a[2]+.49*w],[b[0]-.19*w,b[1],b[2]+.52*w],.24*w,wood[phase+1])
 }
 const tilt=11*rng()-5,h=56+9*rng(),root=[0,6,0],fork=[tilt,21,2],heart=[-tilt,h,0]
 cyl(0,3,0,8,6,wood[1],8)
 for(let i=0;i<6;i++){
  const a=(i+rng()*.45)*tau/6
  const point=(d,y)=>[Math.cos(a)*d,y,Math.sin(a)*d]
  limb(point(4,13),point(8,4),6,1)
  limb(point(8,4),point(13+rng()*7,1),3,0)
 }
 limb(root,fork,12,1);limb(fork,heart,9,0)
 const crowns=[]
 const lean=rng()*tau
 for(let i=0;i<5;i++){
  const a=lean+i*tau/5+(rng()-.5)*.32
  const point=(d,y)=>[Math.cos(a)*d,y,Math.sin(a)*d]
  const elbow=point(14+rng()*5,33+rng()*5),end=point(22+rng()*11,h+(i%2?9:0)+rng()*7)
  limb(fork,elbow,7,1);limb(elbow,end,4,0)
  crowns.push([...end,19+rng()*5])
 }
 crowns.push([tilt*2,h+18+rng()*5,-3,27])
 group('foliage')
 // The cap and its scalloped silhouette share a material. Smaller lobes
 // intersect their parent so the contour stays continuous through turns.
 for(const [x,y,z,r] of crowns){
  const leaf='#008300'
  ball(x,y,z,r,r*.6,r*.91,leaf)
  for(let j=0;j<2;j++){
   const a=lean+(j+rng()*.32)*tau/2,d=r*(.34+rng()*.28)
   const rr=r*(.39+rng()*.16)
   ball(x+Math.cos(a)*d,y+r*(.3+rng()*.23),z+Math.sin(a)*d,rr,rr*.74,rr,leaf)
  }
  for(let j=0;j<8;j++){
   const a=(j+rng()*.28)*tau/8,d=(.72+rng()*.14)*r,rr=r*(.27+rng()*.22)
   const u=x+Math.cos(a)*d,t=y+(rng()-.52)*r*.62,b=z+Math.sin(a)*d
   ball(u,t,b,rr,rr*.82,rr,leaf)
   if(j%2===0){
    const bud=3+rng()
    ball(u+Math.cos(a)*rr*.83,t-rr*.23,b+Math.sin(a)*rr*.83,bud,bud*.87,bud,leaf)
   }
  }
 }
}

export function riverOrnament(g,id,v,seed){
 if(id==='spring')return spring(g,v)
 if(id==='grove')return grove(g,v,seed)
 const {box,beam,cyl,ball,poly,group,light}=g
 const cloth=['#d0484b','#24717d','#b47a37'][v],face=['#c2a696','#a29bad','#908290'][v]
 const wood=[oak,'#85574d','#734339'][v]
 switch(id){
 case 'parapet':
  box(0,1,0,45.1,3,10,steel)
  for(let i=-1;i<=1;i++){
   box(i*15,7,0,14.7,9.8,9,i?rock:face)
   box(i*15,10,0,14.7,1.3,9.2,face)
  }
  box(-17,9,0,10,17,12,steel);box(-17,12,0,9.6,9,12.5,face)
  group('coping')
  box(0,12,0,45.1,3,12,face);box(-17,18,0,13,4,15,rock);box(-17,20,0,13,1,15,'#d9c2a3')
  break
 case 'brazier':
  box(0,3,0,13,6,13,steel);box(0,6,0,17,2,17,rock)
  cyl(0,19,0,3.2,26,dark,8)
  for(const y of [11,26,31])cyl(0,y,0,4,2,gold,8)
  group('lamp')
  cyl(0,34,0,7,4,ink,8)
  cyl(0,42,0,6,12,[pale,'#95eedd','#ea9e65'][v],8)
  for(const x of sides)for(const z of sides)box(x*4.2,42,z*4.2,1.4,15,1.4,dark)
  for(const [y,r] of [[49,8],[51,6],[53,4]])cyl(0,y,0,r,2,y===49?ink:steel,8)
  ball(0,55,0,1.8,2,1.8,gold);light(0,42,0,15,1)
  break
 case 'board':
  for(const s of sides){
   box(s*17,18,0,4,36,4,dark)
   box(s*17,17,1,2.5,34,2.5,warm)
   box(s*17,3,0,7,6,7,rock)
  }
  box(0,22,0,44,23,3,dark)
  for(let i=-3;i<=3;i++)box(i*5.65,22,0,5.35,21,3.1,i%2?wood:oak)
  for(const h of [12,32])box(0,h,0,46,2,5,warm)
  for(let i=-2;i<=2;i++)box(0,38-1.5*Math.abs(i),i*3,50,2.8,3.5,i%2?cloth:dark)
  group('papers')
  for(let i=-1;i<=1;i++)for(const s of sides){
   const y=i%2?24:20
   box(i*12,y,s*2,9,i?12:13,.82,i?'#fbdb96':'#eed0ac')
   for(let j=0;j<3;j++)box(i*12,y-j*2,s*2.5,6-j,1,.34,wood)
   ball(i*12,y+4,s*2.4,1,1,.7,cloth)
  }
  break
 case 'waste':
  box(0,10,0,16,20,16,['#365952','#345666','#764554'][v])
  for(const h of [2,18])box(0,h,0,17,2,17,gold)
  for(const s of sides){
   beam([0,14,8.2],[s*4,10,8.2],1.4,pale)
   beam([s*4,10,8.2],[0,6,8.2],1.4,pale)
  }
  group('lid');box(0,21,0,19,2,19,ink);box(0,23,0,16,2,16,steel);box(0,25,0,6,2,3,gold)
  break
 case 'pennants':{
  for(const s of sides){
   cyl(s*43,20,0,1.55,40,wood,6)
   cyl(s*43,2,0,4.2,4,rock,6)
   cyl(s*43,37,0,2.4,1.8,gold,8)
   ball(s*43,41,0,2.4,2.5,2.4,pale)
  }
  const at=j=>[-43+j*86/9,36-8*Math.sin(Math.PI*j/9),0]
  for(let j=0;j<9;j++)beam(at(j),at(j+1),1.36,dark)
  group('flags')
  for(let j=0;j<9;j++){
   const [x,y]=at(j+.5)
   const tip=[x,y-10,j%2?2:-2]
   poly([at(j),at(j+1),tip],[cloth,'#f4b251','#42b993','#8888cf'][j%4])
   beam(at(j),tip,.67,['#fc6c5d','#ffd274','#6fdbba','#aeacfa'][j%4])
   beam(at(j),at(j+1),.8,'#dfb875')
  }
  break
 }
 case 'votive':
  for(const [x,z,h] of [[-3,2,7],[4,1,6],[0,-3,10]]){
   group('base')
   cyl(x,1,z,3.1,2,wood,9)
   cyl(x,h/2+1,z,2.15,h,[pale,'#fda574','#fff7c3'][v],9)
   group('flames')
   ball(x,h+3,z,1.2,2.7,1.2,white)
   light(x,h+3,z,9,.6)
  }
 }
}
