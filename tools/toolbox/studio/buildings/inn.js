// First floor of the Blue Lantern. Positive x and z face the default camera.
// The counter, music corner, dragon trophy, brick hearth, benches, two tables
// and three carpets share the old room's plan. The stair run on the right
// and the door-to-counter aisle remain clear.
function tavernRoom(g){
 if(g.spacious){
   const fit={
     'Minstrel stage':[-115,-93],'Minstrel pennants':[-118,-106],
     'Blue Lantern bar':[-131,13],'Cask pyramid':[-146,31],
     'Bottle shelves':[-150,10],'Bar runner':[-111,16],
     'Taproom garland':[-151,-6],'Azure dragon':[-148,30],
     'Lantern west':[-149,-31],'Lantern north':[-53,-103],
     'Lantern medallion':[-45,-16],'Hearth':[38,-98],'Oak casks':[12,-99]
   }
   for(let i=0;i<4;i++)fit['Taproom stool '+(i+1)]=[-119,1+i*10]
   return fittedHall(g,fit,tavernRoom)
 }
 const {box:B,beam:L,ball:O,cyl:C,poly:P,light}=g
 const walls=shopWalls(g)
 const ink='#3c2231',shadow='#492535',dark='#572932',wood='#793833',oak='#9e4c35',cedar='#b26944',honey='#dc884c',gold='#f5b33e',brass='#bf762e',shine='#ffe8a4'
 const wine='#751f37',red='#a53343',rose='#c94553',cream='#efc797',ivory='#fbe3c4',moss='#42603b',leaf='#779448'
 const blu='#2b3d67',indigo='#3a3253',plum='#51355d',teal='#226263',sea='#32817b',iron='#55404c',steel='#8c7b86',rim='#caa89a'
 const TAU=Math.PI*2
 const part=(id,x,z,w,d,type,fn)=>g.part(id,x,z,w,d,0,type,()=>fn(x,z))
 function beer(x,y,z){
  C(x,y+1.6,z,1.43,3.2,wood,8)
  for(const h of [.45,2.72])C(x,y+h,z,1.59,.52,iron,8)
  C(x,y+3.27,z,1.4,.58,shine,8)
  O(x+.65,y+3.65,z-.25,.63,.62,.68,ivory)
  for(const h of [1,2.49])B(x+1.7,y+h,z,1.58,.54,.57,honey)
  B(x+2.4,y+1.76,z,.46,1.93,.58,cedar)
 }
 function bottle(x,y,z,tint=teal){
  C(x,y+1.9,z,1,3.8,tint,8)
  C(x,y+2,z,1.08,1.67,cream,8)
  C(x,y+4.64,z,.57,1.95,tint,8)
  C(x,y+5.76,z,.68,.52,brass,8)
  B(x+.46,y+3.15,z+.72,.33,.9,.33,shine)
 }
 function candle(x,y,z){
  C(x,y+.27,z,1.74,.54,brass)
  C(x,y+1.85,z,.91,3.1,ivory)
  O(x,y+4.24,z,.69,1.18,.69,'#ff9e28')
  O(x+.27,y+4.03,z+.24,.39,.89,.43,'#fffcca')
  light(x,y+4.1,z,10,.85)
 }
 function barrel(x,z,y=0){
  C(x,y+5.79,z,5.3,11.58,wood,12)
  for(let a=0;a<12;a++){
   const q=a*TAU/12,dx=Math.cos(q),dz=Math.sin(q)
   const start=[x+dx*4.67,y+.7,z+dz*4.67],mid=[x+dx*5.26,y+5.76,z+dz*5.26]
   L(start,mid,1.72,a%2?oak:cedar);L(mid,[start[0],y+10.8,start[2]],1.72,a%2?oak:cedar)
  }
  for(const h of [1,4,8.4,10.8])C(x,y+h,z,h>3&&h<9?6.31:5.93,1.24,iron,12)
  C(x,y+11.4,z,5.43,.86,honey,12)
  C(x,y+11.86,z,4.61,.41,oak,12)
 }
 function cloth(x,z,w,d,col,border=gold,y=.11){
  B(x,y,z,w,.13,d,col)
  for(const inset of [.52,1.2]){
   for(const s of [-1,1]){
    B(x,y+.1,z+s*(d/2-inset),w-2*inset,.13,.24,border)
    B(x+s*(w/2-inset),y+.1,z,.24,.13,d-2*inset,border)
   }
  }
  for(const a of [-1,1])for(const b of [-1,1]){
    for(let n=0;n<4;n++)B(x+a*(w/2-2.2-(n%3)),y+.15,z+b*(d/2-2.2-Math.floor(n/3)),.64,.12,.64,border)
  }
 }
 function stool(x,z){
  for(const a of [-1,1])for(const b of [-1,1])L([x+1.9*a,6,z+1.9*b],[x+2.45*a,0,z+2.45*b],1.16,wood)
  C(x,5.6,z,3.8,1.66,dark,12);C(x,6.6,z,3.8,1.03,cedar,12)
  C(x,7.13,z,3.06,.22,oak,12)
 }
 function table(x,z,w,d){
  for(const a of [-1,1])for(const b of [-1,1]){
   const u=x+(w/2-2)*a,v=z+(d/2-2)*b
   B(u,5.9,v,2.3,11.8,2.3,dark)
   B(u,1.22,v,2.64,1.74,2.64,cedar);B(u,9.14,v,2.8,2.51,2.8,oak)
  }
  B(x,10,z,w,2,d,dark)
  for(let j=0;j<4;j++)B(x,11.47,z+(j-1.5)*d/4,w+.4,1.63,d/4-.16,j%2?oak:'#a45338')
  B(x,12.32,z+d/2-.4,w,.18,.71,cedar)
  B(x+w/2-.32,12.31,z,.64,.21,d,honey)
 }
 function bench(x,z,w){
  for(const a of [-1,1]){
   B(x+(w/2-2)*a,3,z,1.7,6,4.53,wood)
   B(x+(w/2-2)*a,1,z,2.4,1.63,5.23,oak)
  }
  B(x,5.92,z,w,2.3,5.68,dark)
  B(x,7.1,z,w,.96,5.78,oak)
  B(x,7.63,z+2.29,w,.18,.52,cedar)
 }
 // Concert alcove at the back corner, reached by a single shallow step.
 part('Minstrel stage',-36,-30,48,28,'floor',(x,z)=>{
   B(x,1.42,z,48,2.84,28,dark)
   for(let k=0;k<7;k++)B(x,3.31,z-12+4*k,47.8,1.4,3.78,k%2?oak:wood)
   B(x,2.9,z+14,48,1.5,1.24,cedar)
   B(x+24,3,z,1.35,1.81,28,cedar)
   B(x+6,1.1,z+15.68,19,2.2,3.3,oak);B(x+6,2.14,z+17.13,19,.37,.64,honey)
   cloth(x+5,z+3,27,18,teal,brass,4.14)
   barrel(-53,-36,4)
   barrel(-20,-37,4)
   C(-53,18.1,-36,2.4,4,oak)
   for(let k=0;k<6;k++){
    const a=k*TAU/6
    O(-53+Math.cos(a)*1.9,21,-36+Math.sin(a)*1.9,1.63,2.6,1.36,k%2?leaf:moss)
   }
   // Standing harp
   const hx=-31,hz=-38
   B(hx,5.8,hz,11,2.84,5.17,brass)
   L([hx-5,6,hz],[hx+3,24,hz],1.95,oak)
   L([hx+5,6,hz],[hx+5,24,hz],1.47,gold)
   L([hx-5,7,hz],[hx-6,23,hz],1.85,honey)
   for(let i=0;i<7;i++){
    const v=hx-4.22+i*1.43
    L([v,7,hz+.96],[v,22+Math.sin(i*1.17),hz+.96],.31,shine)
    if(i<6)L([v,22+Math.sin(i*1.17),hz],[v+1.52,22+Math.sin((i+1)*1.17),hz],1.81,gold)
   }
   // Lute with carved sound hole
   O(-44,8.4,-36,3.5,4.4,1.67,cedar);O(-44,8.4,-34.95,3.19,4,.81,honey)
   L([-44,9,-36],[-47,21,-36],1.31,dark);O(-47,21,-36,1.6,1.42,.99,oak)
   O(-44,9,-34.24,1.19,1.28,.29,ink)
   B(-44,6.91,-34.13,2.81,.42,.42,dark)
 })
 // Bronze-rimmed plum carpet. Leave routes on all sides of it.
 part('Lantern medallion',-7,-2,37,37,'rug',(x,z)=>{
  for(const [i,r,c] of [[0,18.45,ink],[1,18,brass],[2,17.49,gold],[3,16.89,indigo],[4,16.07,plum]])C(x,.097+i*.05,z,r,.083,c,40)
  for(let i=0;i<32;i++){
   const a=i*TAU/32
   B(x+Math.cos(a)*17.06,.32,z+Math.sin(a)*17.06,.51,.13,.51,shine)
  }
 })
 // Bar parallel to left wall, maid stands at (-52,-6) in the aisle.
 part('Blue Lantern bar',-41,13,12,50,'floor',(x,z)=>{
  B(x,6.35,z,9,12.7,49,dark)
  for(let k=0;k<12;k++)B(x+4.72,6.88,z+(k-5.5)*4,1.05,9.4,3.69,k%2?wood:oak)
  for(const h of [1.9,11.6])B(x+4.95,h,z,1.23,1.42,49.2,cedar)
  for(const v of [-23,-9,8,23]){B(x+5.18,6.55,z+v,1.17,12.87,1.8,wood);B(x+5.8,10.38,z+v,.65,.74,.74,brass)}
  B(x,13.05,z,11.55,2.67,50.48,shadow)
  for(let j=0;j<3;j++)B(x+(j-1)*3.84,14.61,z,3.71,1.68,50.74,j===1?oak:cedar)
  B(x+5.61,15.53,z,.45,.27,50.81,honey)
  B(x+7.05,3.71,z,.8,.84,48.39,brass)
  for(const q of [-21,0,21])B(x+6.21,3.71,z+q,2.03,.86,.86,iron)
  candle(x-1,15.49,31)
  beer(x+1,15.49,18);beer(x-2,15.49,14)
  bottle(x+2,15.49,24,teal)
  bottle(x,15.49,8,wine)
 })
 part('Cask pyramid',-56,31,12,24,'floor',(x,z)=>{
  barrel(x,z-6);barrel(x,z+6)
  barrel(x,z,12)
 })
 if(walls.left)part('Bottle shelves',-60,10,5,23,'wall',(x,z)=>{
  for(const y of [10,19,28]){
   B(x,y,z,5.8,1.71,21,wood)
   B(x+2.89,y+.34,z,.55,1.12,21,cedar)
   for(let k=0;k<5;k++)bottle(x+.25,y+.9,z-8+k*4,[teal,indigo,wine,moss][(k+Math.floor(y))%4])
  }
 })
 for(let k=0;k<4;k++)part('Taproom stool '+(k+1),-29,1+k*10,8,8,'floor',stool)
 part('Bar runner',-21,16,9,37,'rug',(x,z)=>cloth(x,z,9,37,red,brass))
 // Two separate dining sets along the right, flanking the entry path.
 for(const [n,x,z] of (g.hall?[[1,-80,25],[2,77,63],[3,-32,-64],[4,77,12],[5,-124,-45]]:[[1,0,30],[2,46,28]])){
  part('Dining carpet '+n,x,z,29,28,'rug',(x,z)=>cloth(x,z,29,31,wine,n===1?brass:sea))
  part('Taproom table '+n,x,z,22,12,'table',(x,z)=>{
    table(x,z,22,12);candle(x+.4,12.41,z-1);beer(x-6,12.41,z+2.2)
    if(n===1){beer(x-3.5,12.41,z-2.4);C(x+7,12.61,z+.2,1.8,.74,honey);O(x+7,13.67,z+.2,1.15,.83,1.16,cream)}
    else{beer(x+5,12.41,z-1.94);bottle(x+6.2,12.41,z+1.82)}
  })
  for(const k of [1,-1])part('Long bench '+n+(k===1?'a':'b'),x,z+10.38*k,20,6,'floor',(x,z)=>bench(x,z,20))
 }
 // Chunky masonry, glowing coals, irregular flames and a curved arch.
 part('Hearth',21,-34,37,20,'floor',(x,z)=>{
   const bricks=['#9c7d76','#b3907f','#957578','#a08079','#896f73']
   const stone=(j)=>bricks[(j*7+50)%bricks.length]
   B(x,14.5,z-4,31,29,8,iron)
   if(!walls.back)for(let r=0;r<6;r++)for(let i=0;i<3;i++){
     B(x+(i-1)*10.32,2.32+r*4.81,z-8.51,10.13,4.62,1.33,stone(i+r))
     B(x+(i-1)*10.32,4.35+r*4.81,z-9.23,10.02,.39,.26,rim)
   }
   B(x,11.5,z+1,18,20,.6,ink)
   B(x,28,z+1.18,28,5,10,iron)
   for(let r=0;r<5;r++){
    for(const k of [-1,1]){
      B(x+k*12.19,3+r*5,z+1,6.74,4.93,13.64,stone(r+k))
      B(x+k*12.19,4.91+r*5,z+7.93,6.73,.68,.45,rim)
      B(x+k*15.35,3+r*5,z+5.12,.55,4.8,4.64,stone(2*r+1-k))
    }
   }
   for(let a=0;a<9;a++){
    const arch=(i,r,k)=>[x+Math.cos(Math.PI*i/9)*r,14+Math.sin(Math.PI*i/9)*r,z+k]
    const u=a+.04,v=a+.96
    const sliver=(k)=>[arch(u,8,k),arch(u,13,k),arch(v,13,k),arch(v,8,k)]
    g.join(sliver(3),sliver(8.95),a===4?rim:stone(a))
   }
   for(let i=0;i<5;i++)B(x+(i-2)*6.62,1.59,z+7,6.5,3.2,8.13,stone(i))
   B(x,29,z+2,36,3.14,17,wood)
   B(x,30.5,z+2,36.65,.92,17.07,cedar)
   B(x,31,z+10.21,36.78,.45,.87,honey)
   if(walls.back){
    for(let i=0;i<6;i++)B(x,33+i*4,z-3.68-i*.42,30-i*2,3.9,8,stone(i))
    for(const k of [-1,1]){
     L([x+3*k,43,z+2],[x+6*k,51,z+2],1.33,oak);L([x+5*k,50,z+2],[x+8*k,52,z+2],.88,cream)
    }
    C(x,41,z+1,3.66,4.1,steel)
    O(x,47,z+1,4.83,3.08,4.26,steel)
    for(const s of [-1,1])O(x+s*2,47,z+4.2,.84,.92,.77,ink)
   }
   candle(x+10,31,z+6);candle(x-10,31,z+6)
   for(let i=0;i<7;i++){
    const u=x+(i-3)*2.1,h=[5,9,15,12,18,8,6][i]
    O(u,4.2,z+5,2,1.72,1.89,i%2?wood:dark)
    for(const [scale,w,c,a] of [[1,2.53,'#dd3715',0],[.76,1.9,'#ff7619',1],[.45,1.6,'#ffcb2c',2],[.24,1.1,'#fff3a2',3]])
     O(u,6+h*scale*.5,z+4+a,w,h*scale*.6,1.71,c)
   }
   light(x,11,z+8,32,1.8)
 })
 part('Oak casks',-1,-36,12,12,'floor',(x,z)=>{barrel(x,z);bottle(x,12,z)})
 // The Blue Lantern's horned dragon trophy, sculpted from faceted solids.
 if(walls.left)part('Azure dragon',-56,30,16,29,'wall',(x,z)=>{
   O(-62,39,z,1.76,12,13,ink);O(-61,39,z,2.39,11.2,12.24,cedar);O(-60,39,z,2.48,10.3,11.21,wood)
   const scale='#558497',crest='#66a0b3',blue='#385469'
   O(-54,40,z,8.5,7.8,8.4,blue);O(-51,42,z,8.1,6.6,7.6,scale)
   O(-48,37,z,7.82,4.63,5.4,indigo);O(-46,36,z,7.64,3.35,5.4,blue)
   O(-44,35,z,5.97,3.47,5.1,scale);O(-40,35,z,3.16,3,4.9,blue)
   for(const k of [-1,1]){
    L([-57,43,z+k*6],[-57,48,z+k*11],3.97,cream)
    L([-57,48,z+k*11],[-60,54,z+k*13],2.61,ivory)
    L([-60,54,z+k*13],[-62,55,z+k*14],1.36,shine)
    O(-48,41,z+k*6.94,2.43,1.81,1.65,ink)
    O(-47,41,z+k*8.02,1.15,1.01,1.08,gold)
    O(-46.61,41,z+k*8.67,.43,.85,.42,ink)
    L([-53,45,z+k*7],[-45,41.86,z+k*6.91],2.17,crest)
    L([-50,44,z+k*6],[-56,46,z+k*11],2.11,blue)
    O(-38,36,z+k*2.61,1.13,1.1,1.23,ink)
    L([-43,34,z+k*4.54],[-46,32,z+k*4.43],1.17,ivory)
   }
   for(let i=0;i<6;i++)O(-58+i*2.83,47.28-i*.81,z,2.16,3.1,1.9,crest)
 })
 const ribbon=(k,x,y,z,w,h,c)=>{ // wall-oriented pennant
   const H=(u,v,d=0)=>k?[x+d,y+v,z+u]:[x+u,y+v,z+d]
   P([H(-w/2,0),H(w/2,0),H(w/2,-h*.77),H(0,-h),H(-w/2,-h*.77)],c)
   L(H(-w/2,-h*.77,.3),H(0,-h,.3),.48,gold);L(H(0,-h,.3),H(w/2,-h*.77,.3),.48,gold)
   L(H(-w/2,0,.3),H(-w/2,-h*.77,.3),.47,gold);L(H(w/2,0,.3),H(w/2,-h*.77,.3),.47,gold)
   for(const sign of [-1,1])L(H(0,-h*.49,.6),H(sign*2.1,-h*.29,.6),.94,shine)
   L(H(0,-h*.27,.6),H(0,-h*.58,.6),.9,shine)
 }
 if(walls.back)part('Minstrel pennants',-36,-41,42,4,'wall',(x,z)=>{
   for(const [u,c] of [[-52,blu],[-35,teal],[-20,wine]])ribbon(false,u,54,-42,10,18,c)
   for(const i of [0,1])for(let j=0;j<5;j++){
    const q=i*30-51+j*5,y=52-Math.sin(j*Math.PI/4)*3
    L([q,y,z],[q+5,52-Math.sin((j+1)*Math.PI/4)*3,z],.5,brass)
    P([[q,y-.3,z],[q+4,y-.5,z],[q+2,y-5,z]],[teal,red,plum][(j+i)%3])
   }
 })
 if(walls.left)part('Taproom garland',-60,-6,3,60,'wall',(x,z)=>{
   for(let i=0;i<12;i++){
     const a=-37+4.84*i,b=a+4.84,h=52-4*Math.sin(i*Math.PI/12),k=52-4*Math.sin((i+1)*Math.PI/12)
     L([x,h,a],[x,k,b],.5,brass)
     P([[x,h,a+.2],[x,k,b-.2],[x,(k+h)/2-5,(b+a)/2]],[red,plum,teal,'#da8f36'][i%4])
   }
 })
 const lantern=(name,x,z)=>part(name,x,z,6,6,'wall',()=>{
   L([x,43,z],[x,58,z],.75,iron)
   for(const h of [47,50,53])C(x,h,z,1.2,1,gold,6)
   C(x,39,z,3,9,'#ffe084',8)
   C(x,38,z,3.06,6,'#fff5c3',8)
   for(const y of [34,44]){
    C(x,y,z,3.54,1.41,wood,8);C(x,y+.52,z,3.62,.61,brass,8)
   }
   for(const u of [-1,1])for(const v of [-1,1])B(x+u*2.29,39,z+v*2.29,.61,10,.61,wood)
   C(x,45.5,z,2.52,1.5,brass,8);O(x,32.88,z,.87,.98,.87,gold)
   light(x,39,z,24,1.1)
 })
 if(walls.left)lantern('Lantern west',-58,-29)
 if(walls.back)lantern('Lantern north',-7,-39)
 if(!g.hall)return
 // A festival table opposite the musicians, with one place set per guest.
 // The service passage from the maid to the stair remains clear.
 hallMat(g,'Banquet weave',-43,69,88,48,'#213f52',brass)
 part('Harvest feast',-43,69,69,19,'table',(x,z)=>{
   table(x,z,68,18)
   B(x,12.48,z,59,.29,6,teal)
   for(const s of [-1,1]){
     B(x,12.7,z+2.57*s,59,.13,.42,gold)
     candle(x+28*s,12.65,z)
     bottle(x+10*s,12.65,z,s>0?teal:wine)
     for(let n=0;n<5;n++){
       const u=x-23+11.5*n,v=z+5.85*s
       C(u,12.64,v,2.53,.53,cream,9)
       C(u,12.99,v,1.89,.25,ivory,9)
       if((n+s)%3===0)beer(u+4.53,12.5,v)
       else L([u+3,12.74,v+1.7],[u+3,12.74,v-1.7],.52,rim)
     }
   }
   for(const k of [-1,0,1]){
     const u=x+k*18
     C(u,13,z,4,.55,brass,10,2.78)
     for(const s of [-1,1])O(u+s*1.51,14,z,1.9,1.24,1.92,k===1?honey:oak)
     O(u,15,z,2.22,1.23,1.51,k===1?cream:cedar)
   }
 })
 for(const s of [-1,1])for(const i of [-1,1])
   part('Feast bench '+s+' '+i,-43+i*16,69+s*14,30,6,'floor',(x,z)=>bench(x,z,30))
 // A low, upholstered reading nook by the fireplace. The low seats keep
 // the fire and the original brass-and-blue trophy visible from the door.
 hallMat(g,'Hearth weave',38,-64,68,40,red,brass)
 for(const [id,x,z,q] of [
   [21,15,-66,3],[21,61,-66,1],[8,38,-66],[22,38,-52],
   [34,-43,-97],[50,-8,-99],[16,-69,-97],[48,93,-99],[27,115,-99],
   [39,-143,57,3],[5,-122,97],[27,-104,82],[28,-146,-88],
   [28,-85,-95],[26,-92,-57],[26,-92,-43],[46,117,74],[50,140,76,1],
   [20,144,31,1],[21,122,31,1],[49,110,31],[16,143,10]
 ])g.item(id,x,z,q)
 if(walls.left){
   lantern('Kitchen lantern',-149,86)
   lantern('Stage lantern',-149,-85)
   g.item(15,-150,73,3)
 }
 if(walls.back){
   lantern('Firelight west',17,-104)
   lantern('Firelight east',60,-104)
   lantern('Gallery light',114,-104)
   g.item(62,-39,-105)
 }
 // Geometric inlay for the dance floor. Slivers sit above the existing rug.
 const star=(x,z,r,y,c)=>{
   for(let j=0;j<8;j++){
     const a=j*TAU/8,p=(t,k)=>[x+Math.cos(t)*k,y,z+Math.sin(t)*k]
     P([p(a,r),p(a+.393,r*.38),[x,y,z],p(a-.393,r*.38)],c)
   }
 }
 part('Compass rose',-45,-16,30,30,'rug',(x,z)=>{
   star(x,z,13,.4,gold);star(x,z,9,.48,blu)
   C(x,.53,z,2,.1,brass)
 })
 hallMat(g,'Blue Lantern threshold',28,75,25,58,blu,gold)
 for(const i of [0,1,2])star(28,58+17*i,5.9,.64,i===1?shine:gold)
}

// Blue Lantern, Ver. 004. Source tools/editor/art/tavern/maid.png
// Git blob cd3233878dd309e2def94ae92df25c7d60ec431d. All nine 27 × 47
// cells are preserved exactly, including transparency and the tray.
// Runs use bit 7 for opaque RGB; the low seven bits are the run length.
// This keeps Studio's preview synchronous in the browser and offline.
let tavernPixels
function tavernAtlas(){
 if(tavernPixels)return tavernPixels
 const src=atob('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')
 const out=new Uint8ClampedArray(243*47*4)
 for(let i=0,p=0;i<src.length;){
   const run=src.charCodeAt(i++),end=p+4*(run&127)
   if(!(run&128)){p=end;continue}
   while(p<end){
     out[p++]=src.charCodeAt(i++);out[p++]=src.charCodeAt(i++);out[p++]=src.charCodeAt(i++);out[p++]=255
   }
 }
 return tavernPixels=out
}

// Same pose holds as frontend/ver-004/game/world/runtime.js (attendant.mjs).
const tavernTrack=[[0,0],[47,1],[51,2],[56,3],[60,4],[65,5],[69,6],[74,7],[78,8],[83,0],[101,1],[105,2],[110,3],[114,4],[119,5],[123,6],[128,7],[132,8],[137,0]]
function maidPose(t){
 const tick=Math.floor(t*60)%246
 let frame=0
 for(const [start,index] of tavernTrack){if(start>tick)break;frame=index}
 return frame
}

// Generated using the Character Studio rig in scripts/building-staff.mjs.
// Decode the nine idle poses once for each visible role.
const clerkSheets={
  forge:'HREJFlMkKIU4LbVMMst+Zn9NO2Y8Nx0SILfg5CY0TlBheGYwN6xZMPSiPqNASu93VSYbL0kqMJNQGeTp1uutNP/ywaijjEAnL3FgVPq4U+WPTF1BO//ggv8ADgYBAQEBAQEYCgEBAgMEBAQFAQEVDAEGAwMGBgMEBAUHARMOAQYGBgYGBgMEBAYGBwESDgEGBgYGCAgICAgGBgcBEg4BBgYGBggJCgsIBgYHARIOCAgICAgICwoLCAgICAgREAgMDA0ODggODg4IDg4NDAgQEAgPDg4MDAgICAgIDA4OEAgQEAgICAgICAgICAgICAgICAgQEAEGBxEREQYGBgYREREHBgEQEAEGBwYSExEREhIRERMSBwERDgEDFBUVEgYGEhUVFAMBEg4BAwMEBgYGBgYGBAMDARIOAQMDBAQEBAQEBAQDAwESDgEDAwQEBBISBAQEAwQBEhQBAwMEBAMDAwMEBAQDCAgICAgICA0TAQMDBAMEBAQEAwQBCAkWCQkLCA0TAQMDAwQEBAQEAwMBCAsJCwsLCAwUARcBAgIDBAQEAwMBFwgKCwoKCggMFAEXGAEBAwMEBAEBGBcICA0OCAgIDA4BFxgZGAEBAQEZGRgXAQEDDQ0IDRMBAQEYGhsYGBgYGBgcAQEBDQ4IDBQBBgYGARwcGRkZGRwcAQYGBg0OCAwUAQYGBwEYGBgcHBwcHAEHBgYNDggMFAEGBgcOGAwMDAwNDRwOBwYGDQ4IDRMBAQEMGA0ODg4ODRwMAQEBDAwIDwwBHBkNDB0ODA0ZHAECAwgICA8MARwcHBwBARwcHBwBFAUBBwcHAQIFAQcHBwEUBQEHBwcBAgUBBwcHARQEAQcHAQQEAQcHAQAA/wANAQEFAQAXAQEBAwIDBAICBQEBAQAUAwEGAwEBBgECAwQBBAUHAQASAgEGBQIDBAEBBgEDBwEAEQIBBgoDBwEAEQIBBgoDBwEAEQEBfgQBBgcRAgEGAwERAgQHBgEADwcBBgcGEhMRAQESAQERAQUTEgcBABAEAQMUFQECEgYBAhIVAQQUAwEAEQIBAwECBAYFAgQDAQIBABECAQMBAQQHAQMBAgEAEQIBAwEBBAIBEgEBBAIEAwQBABECAQMBAQQBAQMDAQQCAgMBEwIBAwEDBAMEAwQDBAEAEwIBAwIBBAQBAwEBARUCAQIBAgMEAgEDAQIBGBYBAQEBAwEBBAEBAQEBGRkBAQMBGQAAAAD/AA0BAAUBARcBAAEDAQIDAgIEBQEBARQDAAEGAQEDAQIGAwEEBAUHARICAAEFAgYDAQEEAQMGBwERAgABCgMGBwERAgABCgMGBwERAQB+BAABBgcCAREDAQYCBBEHBgEPBwABBgcGEhMBAREBARIBBRETEgcBEAQAAQMUAQIVEgECBhIBBBUUAwERAgABAQIDBAUCBgQBAgMBEQIAAQEBAwcBBAECAwERAgABAQEDAgEEAQESAgQEAwQBEQIAAQEBAwEBBAMBAwICBAMTAgABAQMDBAMDBAQDBAETAgABAgEDBAEEAQEDFQIXAQECAgMCAQQBAgMBFgEYAQEBAQEDAQEEAQEBGQEYAwEBAAD/AA4BAAUBARcBAAEDAQIDAgIEBQEBARQDAAEGAQEDAQIGAwEEBAUHARICAAEFAgYDAQEEAQMGBwERAgABCgMGBwERAgABCgMGBwEfAQFgAQEPBAABBgcCAREDAQYCBBEHBgEPBwABBgcGEhMBAREBARIBBRETEgcBEAQAAQMUAQIVEgECBhIBBBUUAwERAgABAQIDBAUCBgQBAgMBEQIAAQEBAwcBBAECAwERAgABAQEDAgEEAQESAgQEAwQBEQIAAQEBAwEBBAMBAwIBBBQCAAEBAwMEAwMDBAMEFQEBAgEDBAEEAQEDFQIYAQECAgMCAQQBAgMBFgEZAQEBAQEDAQEEAQEBGQEYAwEBAAD/AA8GAAAAAAAAGAoAAAEBAQEBAQAAFQcAAQECAwQEAQQFAQEAEwIAAQECAwMFBAUHAQAWBgYGBgMEBBsDCAgIFwUAAQYGBgEBCQMEBgYGBxEGAAgICAgIAQMLCgsBBQgICAgBEQUMDA0ODgEDDg4OAQEOAQINDBIFDw4ODAwFBAwODhABAQAPEAgICAgICAgICAgICAgICAgUBxEREQYGBgYCAxEHBhEJAQYHBhITERESAQYRERMSBwETBBQVFRICBBIVFRQYBgYGBgYGBhwCBAQEAQMYBAQSEgQCAQMUAgEDAQEEAgMDAwMBAQQZAgQDBQEEFQUBAwMDBAMBBAEBAxYDAQICAQEEAgMDAwEXCAEBAwMEBAEBGgQBAQEBAAD/AC8GAAAAAAAAGAoAAAEBAQEBAQAAFQcAAQECAwQEAQQFAQEAEwIAAQECAwMFBAUHAQAWBgYGBgMEBBsDCAgIFwUAAQYGBgEBCQMEBgYGBxEGAAgICAgIAQMLCgsBBQgICAgBEQUMDA0ODgEDDg4OAQEOAQINDBIFDw4ODAwFBAwODhABAQAPEAgICAgICAgICAgICAgICAgUBxEREQYGBgYCAxEHBhEJAQYHBhITERESAQYRERMSBwETBBQVFRICBBIVFRQYBgYGBgYGBhwCBAQdBAQSEgQCAQMVAQMBAQQCAwMDAwEBBBUBBgMCBAMFAQQVBQEDAwMEAwEEAQEDFgMBAgIBAQQCAwMDARcIAQEDAwQEAQEaBAEBAQEAAP8ALgYBAQEBAQEYCAEBAgMEBAQFAQEBFQcBBgMDBgYDAwEHFAMBBgYBAgYGAQIDBAECBgYUAgEGAwYICAgICAYBAwcBABECAQYEAwkKCwMDBwEAEQUICAgICAEBCwMFCAgICAAQBggMDA0ODgEDDg4OAQUODg0MCBEFDw4ODAwBAwgICAEBDAECDhASBQgICAgIBQQICAgIEREBBgcREREGBgYGERERBwYBAA8GAQYHBhITAQQREhIRAQITEgECAQARBwMUFRUSBgYBBxUVFAMBAAAQAgEDAQQEBgYGAgYGBAMDAQARAgEDAQEEAQcEBAQEBAQDAQIBABECAQMBAQQCAhISAwIDBBMCAQMBAQQBBAMDAwMcBgMEBAQEAwEBARQCAQMDAQQDAQMBAQEWAgICBAQDAwEXFwIBAwMEAQEYFxcBGwEGAQEBGBgcGgQZGRkcAAD/AA4GAQEBAQEBGAoBAQIDBAQEBQEBFQcBBgMDBgYDAQQEBQcBEwIBBgECBgYFBAYGBwEXBQgICAgIHAMJCgsXBQgICAgIAQELAwQICAgIEQYIDAwNDg4BAw4ODgEFDg4NDAgRBQ8ODgwMAQMICAgBAQwBAg4QEgUICAgICAUECAgICBEQAQYHERERBgYGBhEREQcGARMHBhITERESEgIDExIHEQkAAQMUFRUSBgYBBhUVFAMBABMEAwQGBgIEBgYEAxgGBAQEBAQEHAISEgQBBBgEAwMDAwICBAMTAgABAQEDAgMEBAQBAQMBAQEXAgMEBQEDFQUXAQICAwMBAwECARcVAxgBAQEBAwIDAQEYFwgZGAEBAQEZGRoEGBgYGAAA',
  smithyard:'HxEKF242KbGOfl8vKB0SIGYwN6xZMPSiPrfg5FBheDsdJuSaoMV5gzAjLODo3OutNPTPi+J0kZlRXaRBWBEJFqijjP/ywUAnL3FgVM3JyF1BOyY0Tv/ggvq4U+WPTIwFAQEBAQECAwEBARQOAQECAwMDAgEBAgICAQEPEQEBAQICAgMDAgIEAwMCAgIBDhMBBQUFBQUFBQUFBQUFBQUFBQUFDBUBBQYGBgcHBwcHBwcHBwcHBwYGBgULFgEFBgcGBgUFBQUGBgUFBQUGBgcGBQELFQUFBgYFCAkJCAUFCAkJCAUGBgUFAQoWAQIEBQUFCAkKCAUFCAkKCAUFBQMCAQkYAQIDAwICAgUFBQUEBAUFBQUCBAICAgIBCBgBAwICBAICBAICAwICBAQCAgICAwMCAgEIGAECAgQCAgIEBAMDAgICBAQEAgICAwQCAQkWAQQCAgIECwwEAgICBAsMDAQEAgICAQoWAQIEAgQMDQwMDAQEDAwMDQ0EAgQCAQkYAQICAgQLDQ4ODg4MDA4ODg4NCwQCAgIBCBgBAwIEBAsODxAQDQ0NDRAQDw4LBAQCAwEIGAECAwICCw0PERENDAwNEREPDQsCAgMCAQkWAQICBAsEEhISDAwMDBISEgQLBAICAQoWAQQEAgICDAwMDAwMDAwMDAICAgQEAQoWAQIDAgILDAwTDAwMDBMMDAsCAwICAQsUAQQCBAEMDAwUFBQUDAwMAQQCBAENFgECBAsBDAwMDAwMDAwBCwUFBQUFBQULAwEBAQEIFRYWFhYWFhUBCAEFCRcJCQoFDRMVGBkWGg0NGhYZGBUFCgkKCgoFDBQVFhgbGhoaGhoaGxgWBRwKHBwcBQsVBwgdCBkYGxsbGxsZGBYFBQcIBQUFCw8GCAgGGRgYGRkZGRkYFhUBAwcHBQ0TBQYGBR4fGBgYGBgYGxUVFQcIBQwUFQwMDBUbGxkZGRkbGxUMDAwHCAUMFBUMDA0VGBgYGxsbGxsVDQwMBwgFDBQVDAwNCBgGBgYGBwcbCA0MDAcIBQ0TFRUVBhgHCAgICAcbBhUVFQYGBQ8MFRsZBwYdCAYHGRsVAgMFBQUPDBUbGxsbFRUbGxsbFRQFFQ0NDRUCBRUNDQ0VFAUVDQ0NFQIFFQ0NDRUUBBUNDRUEBBUNDRUAAIsBAQQBAAEBAQIBABMBAQECAgMCAgIBAQECAgEBAQEADgEBAgECAgEDAQECAQIEAwEBAgICAQANAgECHQIBAh4CAQIUAQAKAQEUAQAJAwECBBEDAgEACAMBAgMBAQIIAQIEAgQCAwIBAAcDAQMCAQIEAgECBAIBAgMCAQEEAQECAwEDAQECAQIBAAcCAQIBAgQCAgEEAQEDAQECAgEEAgECAgUDBAIBAAgDAQQCAgUECwwEAgIDBAsMAQEEAQECAgIBAAkIAQIEAgQMDQwCAQQBAQwCAQ0BBgQCBAIBAAgCAQICBAQLDQ4DAQwBAQ4DBA0LBAICAgEABwQBAwIEAQQLDg8QAQENAwEQAQQPDgsEAQQCAwEABwQBAgMCAQQLDQ8RAQINDAECDREBBA8NCwIBBAMCAQAIAgECAQQECwQSAgEMAwESAgQECwQCAQIBAAkCAQQBAQICAQwJAQICAQQBAgEACQQBAgMCAQILDAECEwwDAhMMAQQLAgMCAQIBAAoGAQQCBAEMAgEUAwEMAgYBBAIEAQAMBgECBAsBDAcDAQsEEQEBAgEACQEBAAAAAIsBAAQBAQEBAAIBARMBAAECAQICAgMCAQEBAgECAQEBDgEAAgEBAgECAQEDAQICBAEBAwICAgENAgABHQIAAR4CAAEUAQEKAQAUAQEJAwABAhEDAwIBCAMAAQIBAQMIAQQEAgIEAwICAQcDAAEDAQICBAECAgQBAgIDAQECAQEEAwECAQEDAQICAQcCAAEBAgIEAgECAQEEAQEDAgECAgEEAgUCAwQCAQgDAAEEAgUCBAsMBAIDAgQLAQEMAQEEAgICAQkIAAECBAIEDA0CAQwBAQQCAQwBBg0EAgQCAQgCAAECBAIECw0DAQ4BAQwDBA4NCwQCAgIBBwQAAQMCAQQECw4PAQEQAwENAQQQDw4LAQQEAgMBBwQAAQIDAQQCCw0PAQIRDQECDA0BBBEPDQsBBAIDAgEIAgABAQQCBAsEAgESAwEMAgQSBAsEAQICAQkCAAEBAQQCAQIJAQwCAQIBAgQBCQQAAQIDAQICCwECDBMDAgwTAQQMCwIDAQICAQoGAAEEAgQBAgEMAwEUAgYMAQQCBAEMBgABAgQLAQcDDAELEQEAAgEBCQEAAACMAQAEAQEBAQACAQETAQABAgECAgIDAgEBAQIBAgEBAQ4BAAIBAQIBAgEBAwECAgQBAQMCAgIBDQEAHgEAFAEBCgEAFAIDAR4CAgEJAwABAhEDAwIBCAMAAQIBAQMGAQIFAwQCBAMCAgEHAwABAwECAgQBAgIEAQICAwEBAgEBBAMBAgEBAwECAgEHAgABAQICBAIBAgEBBAEBAwIBAgIBBAIFAgMEAgEIAwABBAIFAgQLDAQCAwIECwEBDAEBBAICAgEJCAABAgQCBAwNAgEMAQEEAgEMAQYNBAIEAgEIAgABAgQCBAsNAwEOAQEMAwQODQsEAgICAQcEAAEDAgEEBAsODwEBEAMBDQEEEA8OCwEEBAIDAQcEAAECAwEEAgsNDwECEQ0BAgwNAQQRDw0LAQQCAwIBCAIAAQEEAgQLBAIBEgMBDAIEEgQLBAECAgEJAgABAQEEAgECCQEMAgECAQIEAQkEAAECAwECAgsBAgwTAwIMEwEEDAsCAwECAgEKBgABBAIEAQIBDAMBFAIGDAEEAgQBDAYAAQIECwEHAgwBEgEAAgEBCQEAAACNBQAAAAAAAgMAAAAUDgAAAQEBAQEAAAEBAQAADwUAAAABAQMBAwEDAQECAgEBDxIAAQEBAgICAwMCAgQDAwICAgENFQAFBQUFBQUFBQUFBQUFBQUFBQUAAA0BBgEMBwcHBwcHBwcHBwcHAQEGAgIBAAsCBgcBDAYFBQUFBgYFBQUFBgECBwYBAQMLBAUFBgYDAQkFAQkCBAYGBQULFQABAgUFBQgJCggFBQgJCggFBQUDAwECAQAJBAIDAwIBCwUFBQUCBAUFBQUEAQMEAgIMAQMBAgIEAwICAgMBBAECAgICAQMBAQIKBAECAgQCBQIEBAMDAgYCBAQEAgIBBAMEAgEKAgQCAQMCBAsBBgQCAgIECwECDAQCAQILAgABAQ4EAgQMDQwMDAQEDAwMDQEDBAIEAQIBAAkBAgEBAgIMDQ4ODg4MDA4ODg4NAgECAQECCgQDAgQEAQEOAQIQEAECDQ0BAhAQAQEOAQQEBAIDCQMBAgMBAQIBBQ0PERENAgUNEREPDQEBAgEDAwIBCggCAgQLBBISEgQIEhISBAsEAgIMAgQEAgECAgEMBAEMAgECAQMCBAQLAwECAwECAgsCBhMMDAwMEwIGCwIDAgIBCwIBBAICAQwCBBQUFBQCAQwSDgECBAsBDAwMDAwMDAwBEwQBAQEMAACtBQAAAAAAAgMAAAAUDgAAAQEBAQEAAAEBAQAADwUAAAABAQMBAwEDAQECAgEBDxIAAQEBAgICAwMCAgQDAwICAgENFQAFBQUFBQUFBQUFBQUFBQUFBQUAAA0BBgEMBwcHBwcHBwcHBwcHAQEGAgIBAAsCBgcBDAYFBQUFBgYFBQUFBgECBwYBAQMLBAUFBgYDAQkFAQkCBAYGBQULFQABAgUFBQgJCggFBQgJCggFBQUDAwECAQAJBAIDAwIBCwUFBQUCBAUFBQUEAQMEAgIMAQMBAgIEAwICAgMBBAECAgICAQMBAQIKBAECAgQCBQIEBAMDAgYCBAQEAgIBBAMEAgEKAgQCAQMCBAsBBgQCAgIECwECDAQCAQILAgABAQ4EAgQMDQwMDAQEDAwMDQEDBAIEAQIBAAkBAgEBAgIMDQ4ODg4MDA4ODg4NAgECAQECCgQDAgQEAQEOAQIQEAECDQ0BAhAQAQEOAQQEBAIDCQMBAgMBAQIBBQ0PERENAgUNEREPDQEBAgEDAwIBCggCAgQLBBISEgQIEhISBAsEAgIMAgQEAgECAgEMBAEMAgECAQMCBAQLAwECAwECAgsCBhMMDAwMExMCAQQCAgEMAgQUFBQUAgEMEg4BAgQYAQwMDAwMDAwMARMEAQEBDAAArAUBAQEBAQIDAQEBFAcBAQIDAwMCAQQBAgICAQEBDwcBAQECAgIDAQUCAgQDAwQBAA0TAQUFBQUFBQUFBQUFBQUFBQUFBQwVAQUGBgYHBwcHBwcHBwcHBwcGBgYFCwEBAgEHAQwGBQUFBQYGBQUFBQYBAQcPAgUGAQwFCAkJCAUFCAkJCAUBAgYFAQIBAAkFAQIEBQUDAQoFAQoCBgUFAwIBAAgWAQIDAwICAgUFBQUEBAUFBQUCBAICAgoCAQMBAgIEAgQEAgIDAQYCBAQCAgIBAgMDAgIBAAcEAQICBAEBAgEBBAEDAwMCBAEEBAEEAQIBAAkBBAEBAgEDBAsMAQICAgEEBAsMDAEBBAIEAgEAAAgCAQICBAQMDQwBCAwEBAwMDA0NAQICBAECAQAIAwECAgIGCw0ODg4OAQUMDg4ODgEBCwIBAgoCAQMBDgQECw4PEBANDQ0NEBAPAQILBAIDAwEABwIBAgIJAgsNDxERDQwMAQgREQ8NCwICAwECAQAKCQIECwQSEhIMDAIGEhISBAsEAgMBAAAIAwEEBAEGAgIMDAwMBAUMDAICAgEDBAEACQQBAgMCAQILDAEBEwQBEwIBCwEBAwEDAgEACwUEAgQBDAIEFBQUFAEBDAEBARIDAgQLBAQMDAwMAQIBCxMNAQENGRYaDQ0aFhkYFRMEFRYYGwAAjAUBAQEBAQIDAQEBFA4BAQIDAwMCAQECAgIBAQ8FAQEBAgIDAQIBAwQDAwIBAg8TAQUFBQUFBQUFBQUFBQUFBQUFBQwVAQUGBgYHBwcHBwcHBwcHBwcGBgYFDgEHAQwGBQUFBQYGBQUFBQYBAQcCAQEKAQABAgUGAQwFCAkJCAUFCAkJCAUBAgYFDAUBAgQFBQMBCgUBCgIEBQUDAgoVAQIDAwICAgUFBQUEBAUFBQUCBAICAQICAQkEAwICBAIKBAICAwICBAQCAgEDAgMDDAECAQIEAgMCBAMDAQIBAgQEAgECAQEECgQAAQQCAgUECwwEAgIGBAsMDAQEAQQCAgEACgICBAEDBAwNAQYMDAQEDAwBAg0NAgEECwIBAgEOAgQLDQ4ODg4MDA4ODg4BAwsEAgECAgEJAQMBAQQCDA4PEBANDQ0NEBAPDgIBBAEBAwoEAgMCAgEBDQECEREBAgwMAQIREQEBDQEEAgIDAgkDAAECAQEEAQUEEhISDAIFDBISEgQBAQQBAwIBAAoIBAQCAgIMDAwECAwMDAICAgQEDAICAwIBCwIBEwQBEwIBCwEDAwICCwMAAQQBAgQBAgYMFBQUFAwCBgEEAgQBAAsCAAECAgsBAgQMDAwMAgIBCxEPAAEBAQAVFhYWFhYWFQABEgQAABUYAAA=',
  fishery:'IBEKFx0SIFNDRBRxc0jDtyY0TqKVjUw3OzEiMOSaoMV5gyYiNuDo3ENvyZit3eJ0kZlRXaRBWKxZMP/ywe93VfSiPhEJFqijjKNASs3JyF1BO9/az0AnL3FgVGYwNzAdKIwFAQEBAQECAwEBARQOAQICAgICAgICAgIDAQEPEQEBAgIEBAUFBQUFBAQEAgIBDhIBAwIEBAUFBQUFBAQEBAQGBgINFQEDAgQFBQUEBAQEBAQEBAYGBgYCAQsWAQMCBAQEBAQEBAQEBAQGBgYGBgIHAQsVAgYGBgYGBgYGBgYGBgYGBgYGBgIBChYBAgQFBAUEBQQFBAUEBQQFBAUEBgIBCRgBAwIEBAQEBAQEBAQEBAQEBAQEBAYCAwEIGAEHAgICAgICAgICAgICAgICAgICAgIDAQgYAQMDCAMDAwgIBwcDAwMICAgDAwMHCAMBCRYBCAMDAwgJCggDAwMICQoKCAgDAwMBChYBAwgDCAoLCgoKCAgKCgoLCwgDCAMBCRgBAwMDCAkLDAwMDAoKDAwMDAsJCAMDAwEIGAEHAwgICQwNDg4LCwsLDg4NDAkICAMHAQgYAQMHAwMJCw0PDwsKCgsPDw0LCQMDBwMBCRYBAwMICQgQEBAKCgoKEBAQCAkIAwMBChYBCAgDAwMKCgoKCgoKCgoKAwMDCAgBChYBAwcDAwkKChEKCgoKEQoKCQMHAgMBCxQBCAMIAQoKChISEhIKCgoCAgITAg0UAQMICQEKCgoKCgoKCgECFBUTFgINAwEBAQEIFxgRERERGBcBBgIUGRMWAg8RFxgaGBsLCxsYGhgCBgITFgIODgQFBBoaBgYGBhoaBAIEAQMTFgIODgQEBBoaBBQUBBoaBAQEAQMTFgIODgYEBBoaGgQEGhoaBAQGAQMTFgINExcXFwQaHBoaGhocGgQXFxcTFgIMFBcKCgoWBgYGBgYGBgYWCgoKExYCDBQXCgoLBgQFBQUFBAQEBgsKChMWAgwUFwoKCwYEBAYGBgYEBAYLCgoTFgINExcXFwYEBAQEBAQEBAYXFxcTFgIPDBcbGxsbGxsbGxsbFwIDExYCDwwXHR0dHRcXHR0dHRcCAxMWAg8FFx4eHhcCBRceHh4XAgMfHwIPBRcbGxsXAgUXGxsbFwICAgIQBBcgIBcEBBcgIBcAAIsBAQQBAAEBAQIBABMBAQsBAQEBAA4BARABAA0CAQMdAgEDEwEACgIBAxMCAQAKAQEUAQAJAgEDFAEACAMBAwcUAgEABwMBBwMUAgEABwIBAwECCAMCAQgBAQcBAQMCAQgCAQMCBQcIAwEACAMBCAMCBQgJCggDAgMICQoBAQgBAQMCAgEACQgBAwgDCAoLCgIBCAEBCgIBCwEGCAMIAwEACAIBAwIECAkLDAMBCgEBDAMECwkIAwICAQAHBAEHAwgBBAkMDQ4BAQsDAQ4BBA0MCQgBBAMHAQAHBAEDBwMBBAkLDQ8BAgsKAQILDwEEDQsJAwEEBwMBAAgCAQMBBAgJCBACAQoDARACBAgJCAMBAgEACQIBCAEBAwIBCgkBAwIBCAECAQAJBAEDBwMBAgkKAQIRCgMCEQoBBAkDBwMBAgEACgYBCAMIAQoCARIDAQoCAQERBgEDCAkBCgcCAQkSAQECAQAJAQEAAAAAiwEABAEBAQEAAgEBEwEACwEDAQEBDgEAEAEBDQIAAR0CAAETAQEKAgABEwIHAQoBABQBAQkCAAEUAQEIAwABAxQCAwEHAwABBxQCAwEHAgABAQIDCAIBAwEBCAEBBwIBAwIBCAIFAwcIAwEIAwABCAIFAwgJCggCAwMICQEBCgEBCAICAwEJCAABAwgDCAoLAgEKAQEIAgEKAQYLCAMIAwEIAgABAgQDCAkLAwEMAQEKAwQMCwkIAgIDAQcEAAEHAwEECAkMDQEBDgMBCwEEDg0MCQEECAMHAQcEAAEDBwEEAwkLDQECDwsBAgoLAQQPDQsJAQQDBwMBCAIAAQEEAwgJCAIBEAMBCgIEEAgJCAECAwEJAgABAQEIAgEDCQEKAgEDAQIIAQkEAAEDBwECAwkBAgoRAwIKEQEECgkDBwECAwEKBgABCAMIAQIBCgMBEgIBChEGAAEDCAkBBwIKARIBAAIBAQkBAAAAjAEABAEBAQEAAgEBEwEACwEDAQEBDgEADwIDAQ0CAAEQAQEMAgABEwEBCgIAARIDAwcBHgIDAQkBABQCAwEIAgABFQIDAQcCAAEVAgMBBwIAAQECAwgCAQMBAQgBAQcCAQMCAQgCBQMHCAMBCAMAAQgCBQMICQoIAgMDCAkBAQoBAQgCAgMBCQgAAQMIAwgKCwIBCgEBCAIBCgEGCwgDCAMBCAIAAQIEAwgJCwMBDAEBCgMEDAsJCAICAwEHBAABBwMBBAgJDA0BAQ4DAQsBBA4NDAkBBAgDBwEHBAABAwcBBAMJCw0BAg8LAQIKCwEEDw0LCQEEAwcDAQgCAAEBBAMICQgCARADAQoCBBAICQgBAgMBCQIAAQEBCAIBAwkBCgIBAwECCAEJBAABAwcBAgMJAQIKEQMCChEBAwoJAwICAwEKBgABCAMIAQIBCgMBEgcBAQwGAAEDCAkBBwEKEwEAAgEBAACNBQAAAAAAAgMAAAAUDgAAAQEBAQEAAAEBAQAADxAAAAACAgICAgICAgICAwMBDwYAAQICBAQDAgUFAwMCAgMOBQABAgQEAQQFBQUFBAEEAgQCAQAADgMFBQUHAQQFAwEBAAoNAQIEBAQEBAQEBAQEBAUDAgMHDBEGBgYGBgYGBgYGBgYGBgYGBg0BAAIBBQEBBQEBBQEBBQEBBQEBBQEBBQEBBQQCAQAKEgQEBAQEBAQEBAQEBAQEBAQEBg0VAgICAgICAgICAgICAgICAgICAgIDCgQBAwMIAgUDCAgHBwIGAwgICAMDAQQHCAMBCgIIAwEDAwgJAQYIAwMDCAkBAgoIAgEDCwIAAQEOCAMICgsKCgoICAoKCgsBAwgDCAECAQAJAQMBAQMCDAsMDAwMCgoMDAwMCwIBAwEBAwoEBwMICAEBDAECDg4BAgsLAQIODgEBDAEECAgDBwkDAQMHAQEDAQULDQ8PCwIFCw8PDQsBAQMBAwcDAQoIAwMICQgQEBAECBAQEAgJCAMDDAIICAIBAwIBCgQBCgIBAwICCAgLAwEDBwECAwkCBhEKCgoKEQYCAwELAgEIAgIBCgIEEhISEhUNAQMICQEKCgoKCgoKChQEAQEBCgAArQUAAAAAAAIDAAAAFA4AAAEBAQEBAAABAQEAAA8QAAAAAgICAgICAgICAgMDAQ8GAAECAgQEAwIFBQMDAgIDDgUAAQIEBAEEBQUFBQQBBAIEAgEAAA4DBQUFBwEEBQMBAQAKDQECBAQEBAQEBAQEBAQFAwIDBwwRBgYGBgYGBgYGBgYGBgYGBgYNAQACAQUBAQUBAQUBAQUBAQUBAQUBAQUBAQUEAgEAChIEBAQEBAQEBAQEBAQEBAQEBAYNFQICAgICAgICAgICAgICAgICAgICAwoEAQMDCAIFAwgIBwcCBgMICAgDAwEEBwgDAQoCCAMBAwMICQEGCAMDAwgJAQIKCAIBAwsCAAEBDggDCAoLCgoKCAgKCgoLAQMIAwgBAgEACQEDAQEDAgwLDAwMDAoKDAwMDAsCAQMBAQMKBAcDCAgBAQwBAg4OAQILCwECDg4BAQwBBAgIAwcJAwEDBwEBAwEFCw0PDwsCBQsPDw0LAQEDAQMHAwEKCAMDCAkIEBAQBAUQEBAICQECAwMMAggIAgEDAgEKBAEKBgEICwMBAwcBAgMJAgYRCgoKChEHAQELAgEIAgIBCgIEEhISEhUNAQMIGAEKCgoKCgoKChcBCgoBAQAArAUBAQEBAQIDAQEBFAwBAgICAgICAgICAgMBAQEPEAEBAgIEBAUFBQUFBAQEAgIBAQANBwEDAgQEBQUDAgQEAwQGBgIADAYBAwIEBQUBBAQEBAQEAQYCAwYCAQsCAQMCAwQEBAcBBgUBBwwNAgYGBgYGBgYGBgYGBgUEBgIBAAkBAQERBAUEBQQFBAUEBQQFBAUEBQQCAgEACAIBAwIBBAEBBAEBBAEBBAEBBAEBBAEBBAEBBA0CAQcBEgICAgICAgICAgICAgICAgICAgICAQAHFgEDAwgDAwMICAcHAwMDCAgIAwMDBwgBAgEACQEIAQEDAQMICQoBAgMDAQQICQoKAQEIAgQDAQAACAIBAwIECAoLCgEICggICgoKCwsBAgMIAQIBAAgDAQMDAgYJCwwMDAwBBQoMDAwMAQEJAgEDCgIBBwEOCAgJDA0ODgsLCwsODg0BAgkIAgMHAQAHAgEDAgkDCQsNDw8LCgoBCA8PDQsJAwMHAQIBAAoJAwgJCBAQEAoKAgYQEBAICQgCAwEAAAgDAQgIAQYDAwoKCgoEBQoKAwMDAQMIAQAJBAEDBwMBAgkKAQERBAERBwIBAAsFCAMIAQoCBBISEhIBAQoHAQAMAwMICQQECgoKCgEBARQMAQELGhgbCwsbGBoYFwEaCgEAAACMBQEBAQEBAgMBAQEUDgECAgICAgICAgICAwEBDxABAQICBAQFBQUFBQQEBAICDwcBAwIEBAUFAwIEBAMDBgYCDQYBAwIEBQUBBAQEBAQEAQYCAwYCAQ8DBAQEBwEGBQIHAQoOAAIGBgYGBgYGBgYGBgYFAgYCCwEBAREEBQQFBAUEBQQFBAUEBQQFBAwCAQMCAQQBAQQBAQQBAQQBAQQBAQQBAQQBAQQDAgMBCQEHARICAgICAgICAgICAgICAgICAgIMFQMDCAMDAwgIBwcDAwMICAgDAwMHCAoEAAEIAwIFCAkKCAMCBggJCgoICAEEAwMBAAoCAwgBAwgKCwEGCgoICAoKAQILCwIBCAsCAQMBDgMICQsMDAwMCgoMDAwMAQMJCAMBAgMBCQEHAQEIAgwMDQ4OCwsLCw4ODQwCAQgBAQcKBAMHAwMBAQsBAg8PAQIKCgECDw8BAQsBBAMDBwMJAwABAwEBCAEFCBAQEAoCBQoQEBAIAQEIAQMDAQAKCAgIAwMDCgoKBAgKCgoDAwMICAwCAwcCAQkCAREEARECAQkBAQcBAQMLAwABCAECCAECBgoSEhISCgcBAAsCAAECAgkBAgQKCgoKAgEBEg4AAQEBABcYERERERgXABMEAAAXGAAA',
  tailor:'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EAIAAQYCAgMFAgIBDgIAAQQBAgEBBAECAgMBAQIBAQQCAQEMAgABAQMCAwIBAQQCAgIDCAEBCwUAAQIDAgEBBAMEAgMCAxEEAAECAwYCAgMBAgIDBgEBCgIAAQcCAgMBAQIBAQMQAgABAQECAQEEAgICAwIEAgMJAwICAgMCAQEJAwABAgEBBAICAgMBAQIBAQMCAgkDAgICAwECAgEIAgABBAMCAwIBAQMFAQkBAQMDAgIBCQIAAQIBAgECAwoIBAkLCgMBAgIBCQIAAQEFAgMKCQsHAQkBBgsMCgMCAQkHAAEDAgMKCwMBDQEBCQMGDQsKAgMBCwcAAQMCCg0OAQEPAwELAQgPDg0KAgMCAQoHAAEDAgoLDgECEAsBAgkLAQMQDgsBBAIDCgEJBAABCgMBAgIJAgERAwEJAgURCQIEAwEBAQkEAAEKAgECBAMJAgkBAQICAwEBAQgDAAEDAgICAwICCRIDAgkSAQMJCgMBAwIDAQgDAAEDAQQCAwoMAgEJAwETAggJDAoCBAIDAQcBAAEEAQMCAwECCgwHBAkMCgECAwIDAQcBAAEDAQoDAQECCgMKAQMCAQoKAQABAgEDAQICAwIKQEEZMkJDFgEDAg0BAAEFAQMCBAECB0RFIEZHSBYBAwIDAQsIAAEDAgECAwEIARYBAwIBAwMBAQYGAAEDAgQCAQEBCwMkAQMEAQEFAgABAgICAxABAwIBAwcEAAECAxMBAwkBAAEBAQAAiwEABAIBAAMBARMBAAEBAQQCAgEDAQIBAQEQAgABBgICAwUCAgEOAgABBAECAQEEAQICAwMBBAECAgEMAgABAQMCAwIBAQQCAgIDBwICAQsFAAECAwIBAQQDBAIDAgMGAQEKBAABAgMGAgIDAQECBgICAQoCAAEHAgIDAQECAQEDBgEBCQIAAQEBAgEBBAICAgMCBAIDCQMCAQICAgIBCQMAAQIBAQQCAgIDAQECAQEDAgIJAwICAgMBAgIBCAIAAQQDAgMCAQEDBQEJAQEDAwICAQkCAAECAQIBAgMKCAQJCwoDAQICAQkCAAEBBQIDCgkLBwEJAQYLDAoDAgEJBwABAwIDCgsDAQ0BAQkDBg0LCgIDAQsHAAEDAgoNDgEBDwMBCwEIDw4NCgIDAgEKBwABAwIKCw4BAhALAQIJCwEDEA4LAQQCAwoBCQQAAQoDAQIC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AQIBAgICAQEDAgQDCQkJBAEDAgECAQIBAA0GAwMKCQkJBgMLCgMCAgEACQIBAgEFAwoJCwkHAwsLDAMCAQAJAgEDAQcDCgsNDQ0NAgQNDQ0NAQYKAgMBAAANDAoNDg8PCwsLCw8PDgEECgIDAgwLAQMCCgsOEBALCQkBChAQDgsCAgMKAQAJBAEKAwIBBgkREREJCQIKERERCQIEAwEBAAkGAQoCBAQDAQMJCQkEBAkJAQIBAgMBAQEACAQBAwICAQMDCQkBARIEARICAgoDBAEACAMBAwIBAwMKDAMEExMTEwEBCQEBDAIBBAsBAQMCAwoFBAkJCQkBAwwKAQICAgMJAQEBAQoCDgIMCxZXWFlaW1wWFQEDEAIDAgEBAwEHFl1eX2BhYgICAwIFAQAIAQEBBAMCBAECBmNkZWZnaAIBAgECAQQCAQAIAwEDAgEDAgMBAgEJAgELAQEJAgICAQwEAQMCBAICAQwCAyUJCQECCSUCAgwBAQECAgEDBwMBAgIDAgkJAQgWFiYLEiYWFgMBCQUBAAgBAwgCKSkIBQIDAQAACAEBEgQAAAAACQIAABACAAAAAIsFAQEBAQEBBAEBAQEUDgEBAgICAgIBAgICAgEBEQMBAgIFAQMEAwICAQ8CAQIEAgQEAQICAwICBQQBAgUBDQIBAgEBAwEEBAQCAgECAwIBBwUGBgUGBQEOAwMCBAEBAgUDAwIFAQEHAgEFCwQBAgMCAQICAgMCAwICAwUIBwMBAQ0BAgYCAwIBAQMBBAIFBgUBAgYFCgIBAgECBAQDAQMBAQIBAgMJAwUCAwUFAQwBBAEBAgICAwIBAwMDCQEDCQMCAQUCAwICAQsCAgICBgMCAwMJCQMDCQMDAQECDAIAAQMBAwEDCgkJBgQJCwoDEAQDCgkLCAELAQMMCgMNAQMDBQsNDQ0NAgQNDQ0NAQIKAgECAQAKBAABAwIBDA0ODw8LCwsLDw8ODQMCAgEPAQsBAhAQAQIJCQECEBABAgsCAgEKCwIBCgIGAgkREREJAgUJERERCQEBBAEBAQ0HAgQEAwkJCQQECQkJAQEBAgwDAQMCAQMCAwkCARIEARICAgoDAQICAw4DAwoMAgYJExMTEwkCAgwKAQQEAgMBCQIBAwMCCgwCBAkJCQkCAwwKAQEBAg0ECgMCAgEMCgwSEhISEhIMCgEDAgIKAQkBAAEBAQMCAxUBBmlqa2xtbgEDAQMCEgIEAQIGb3BxcnN0AgMCAwEMBAEDAgEBAQMDBXV2cXd4BAMBAwICAQEHCAEDAgQCAQEkCgEkBgEBBwECAQQCAwwMDAEMAQEDCgIAAQEBAxMBAwkDAAEBEgMAAAAJAgAAAAA=',
  furnisher:'GxEJFqytpnRscEhDTf/ggvSiPqxZMNGRnmYwNyolMuDo3IWJebJxgZyhdtFwjR0SIDsbHJZUZKijjEAnL3FgVM3JyF1BO/q4U+WPTBRxc0jDt68BAR0IAQECAQEBAQEWCgEBAgICAgICAgEVDQECAwIDAgICAgIBAQEREQEBAgMDAgICAgICAgICAwEBDhMBAwMCAgMCAgICAgMCAgICAwIBDRIBAwICAgMDAgICAgIDAgICAgEOEwEDAgIDBAMCAgICAgICAwMDAwENFAEDAwICAwQCBAMCAgIDAgICBAMBDBQFBgMCAgIDAwQDAwICAwMCAgIEAQoVAQEHBgIDAgQICAgEAwICAgMDAgIBDRMJBwMDAgQICAgIBAMCAgIDAgIBDRQJBwQDCgoKCggICgQEAgICAwMEAQwTCQcEAwsMDA0NDQ0MDAsEBAQBAQ0RCQcEBAsODg0ICA0ODgsNDQEPEAkHAQEPDw8ICAgIDw8PCAEQEAkQAQgICAgICAgICAgICAESEQEICAgIEREREQgICAgBEAkQEAwBCAgRCBISCBEICAEBAxAGEBEKAQgICAgICAgIAQIDEAUQEggBExMTExMTAQMDEAcQEAwBFBUTFg0NFhMVFAEBAxAFEA8RARMUFxYWFhYWFhcUEwEQBhAPEQETFBUUFxcXFxcVFBMBEAcQDxEBExQVFBQVFRUVFRQTARAGEA4SAQEBFBgZFBQUFBQUFwEBEAUQDRMBCAgIARcXFRUVFRcXAQgIEAcQDRMBCAgNBhQUBxcXCRcXBg0IEAUQDRMBCAgNCQcHBxoaGxsaCQ0IEAYQDhIBAQEHBgYGGhoaGhoJAQEQBxAQDAEJCQcJGhoaGgkJAQEFEAYQEBAODAEXFxcXAQEXFxcXAQEFEAUFBRAOBQENDQ0BAgUBDQ0NAQEFEBAQEBAOBQENDQ0BAgUBDQ0NARQEAQ0NAQQEAQ0NAQAArgIBABwBAQECAgEEAQAVAQEBAQIGAgEAFAYBAgMCAwIEAQECAQAQAQEBAgIDAQECCAIDAQEBAA0CAQMBAQIBAgMCBAIDAgMEAwIBAAwDAQMCAgEDAQECBAIDAgMCAQANAwEDAgEEAwQDAgYBAwMCAQAMAgEDAQECAQYDBAIEAwICAgMCAgQEAwEACwEBAgECAgEDAQIEAwEBAgEBAwEBAgIDBAEACQEBAQEEAgQDAgQIAgMEAwICAQMBAQIBAgEADAEBAwMCBAgDAwQDAgICAwIBAgEADAEBAgIDCgMBCAECCgQBAQICAQMBAwQBAA4DAwsMAQENAwEMAQILBAIBAQEBABACCw4BAg0IAQINDgECCw0BAgEAEgEPAgEIAwEPAgMIAQASAQgLAgEAEQIBCAMBEQMBCAMCAQASAgEIAQMRCBIBAwgRCAECAQAUAgEIBwIBAAAAAACuAgABHAEAAQIBAgQBARUBAAEBAQYCAgEUBgABAgMCAwQBAgIBARABAAECAQIBAQMIAgIDAQEBDQIAAQEBAwECAgMEAgIDAwQCAwIBDAMAAQMCAQIBAQMEAgIDAwICAQ0DAAEDAQQCAwQDBgECAwIDAQwCAAEBAQMBBgIDBAIEAwICAgMCBAIEAwELAQACAQMCAQIBAgMEAQEDAQECAQEDAgMCBAEJAQABAQECBAIDAgQCAwgEAwIBAgEBAwECAgEMAQADAwMCBAMDCAQDAgICAwECAgEMAQACAgQDAwEKAQIICgEBBAIBAgEDAwQBDgMEAwsBAQwDAQ0BAgwLAgEEAQEBEAIECwECDg0BAggNAQIOCwECDQESAQECAQ8DAQgCAw8IARIBAQsCCAERAgABAwEIAwERAwIIARICAAEBAwgRCAEDEggRAQIIARQCAAEHAggBAACvAgABHAEAAQIBAgQBARUBAAEBAQYCAgEUBgABAgMCAwQBAgIBARABAAECAQIBAQMIAgIDAQEBDQIAAQEBAwECAgMEAgIDAwQCAwIBDAMAAQMCAQIBAQMEAgIDAwICAQ0DAAEDAQQCAwQDBgECAwIDAQwCAAEBAQMBBgIDBAIEAwICAgMCBAIEAwEOAQMCAQIBAgMEAQEDAQECAQEDAgMCBAEJAQADBQMCAwIEAgMIBAMCAQIBAQMBAgIBDgECAQMDAgQDAwgEAwICAgMBAgIBDgMDBAMDAQoBAggKAQEEAgECAQMDBAENBAEEAwsBAQwDAQ0BAgwLAgEEAQEBDgEBAQIECwECDg0BAggNAQIOCwECDQEQAQABAQECAQ8DAQgCAw8IARECAAELAggBEQIAAQMBCAMBEQMBCBMCAAEBAwgRCAEDEggRAQIIARQCAAEHAggBAACwAQAdCAAAAQAAAAAAFgQAAAEBAQQBAQEBFgMAAQEBAQIGAgAAEQQAAAECAgEDBQUBAQEAAA4DAAEBAQEDBgECAwQDAQEADwEDAwECBAIDAgMDAwIBEQICAwYBAwEFAgICAQAPAQIBAwMEAwECAgIDBwIDAwMDAQALAgABBAMDBAICAQIDAQICAgQDCwIABQICAwIBBQIDAwQDAwEDAQECAgIEAQoFAQcGAwIGAwQDAgIBAxICAgMBBAIECAgCAwQDAgIFAwICAQANAQMCEAoKCgoICAoEBAICAgMDBAEPAQMBAgwMAQINDQECDAwBBQQEBAEBDgcBBAQLDg4NAgcNDg4LDQ0BDwEHAgQBDw8PBAMPDw8RAgkQBgQICAgIFwIBCAIGCBEREREIAgEIFAIBCAEBEQECEhIBAREBAggBFgkICAgICAgICAEVAg0IAADQAQAdCAAAAQAAAAAAFgQAAAEBAQQBAQEBFgMAAQEBAQIGAgAAEQQAAAECAgEDBQUBAQEAAA4DAAEBAQEDBgECAwQDAQEADwEDAwECBAIDAgMDAwIBEQICAwYBAwEFAgICAQAPAQIBAwMEAwECAgIDBwIDAwMDAQALAgABBAMDBAICAQIDAQICAgQDCwIABQICAwIBBQIDAwQDAwEDAQECAgIEAQoFAQcGAwIGAwQDAgIBAxICAgMBBAIECAgCAwQDAgIFAwICAQANAQMCEAoKCgoICAoEBAICAgMDBAEPAQMBAgwMAQINDQECDAwBBQQEBAEBDgcBBAQLDg4NAgcNDg4LDQ0BDwEHAgQBDw8PBAMPDw8RAgkQBgQICAgIFwIBCAIGCBEREREIAgEIFAIBCAEBEQECEhIBAREBAggBFAoUAQgICAgICAgIFQMICAgAAM8BAR0DAQECAQQBAQEBFgUBAQICAgEDAgICAQEAFAUBAgMCAwUBAQEBAREGAQECAwMCAQECBQICAwEBAQ4EAQMDAgIBAgQBAwUBAg4EAQMCAgEBAwsDAQAADAMBAwIBAgMEAQECBQUCAwMDAw4CAQMFAwIEAwMBAwEDAgIEDgIFBgEBAgMDAwQDAwEDBQIBAAkDAQEHAQECAgQECAgIAgECBgMBAAAKAwAJBwEEAwIECAkBAgECAQAOAQQBBAoKCgoCAQoBAQQEAgMEDxMEAwsMDA0NDQ0MDAsEBAQBAQAADQEEAQYLDg4NCAgBCQ4OCw0NAQAAAA8GAQ8PDwgIAgcPDw8IAQAADwcQAQgICAgIBAQICAgBEAQAAAEIAwQRERERBAEBFgERAQMSEggDAgEAFwEIAQIICAEECAEAABQKDRUTFg0NFhMVFBUDExQXAACvAQEdCAEBAgEBAQEBFgQBAQICAQQCAgICFgMBAgMBAQMGAgEBEQQBAQIDAgECBQUCAgMBAQ4DAQMDAQECBgEDAwQCAwIBDwECAwEDBAICAwMDAgEAEQIDBAYBAgEFAwMDAwEPAQMBAwIDBAECBAMDBwMCAgIEAwEMAgUGAwMCAwMCAQMDAQMCAgIECwMBAQcBAgIDAQUECAgIBAMBAgEBAwICAQAKBQAACQcDBgMIBAMCAQITAQQBBAoKCgoCAwoEBAIFAgMDBAEQEAsMDA0NDQ0MDAsEBAQBAQAPAQQBAg4OAQIICAECDg4BBQ0NAQAADwYBAQ8PDwgCBwgPDw8IAQAQARABBAgICAgEAwgICBICAAAFBBEREREXAgABAgYRCBISCBECAgEAEwIAAQEBCAECCAgBAQgBAgEAFQoAARMTExMTEwEAFgEUAAA='
}
const decodedClerks=new Map()
function clerkPixels(id){
 if(decodedClerks.has(id))return decodedClerks.get(id)
 const src=atob(clerkSheets[id])
 let j=0
 const read=()=>src.charCodeAt(j++)
 const n=read(),palette=[[0,0,0,0]]
 for(let i=0;i<n;i++)palette.push([read(),read(),read(),255])
 const poses=[]
 let rgba=new Uint8ClampedArray(32*42*4)
 for(let f=0;f<9;f++){
   rgba=rgba.slice()
   let k=0
   for(;;){
     const skip=read(),count=read()
     if(!skip&&!count)break
     k+=skip
     for(let i=0;i<count;i++)rgba.set(palette[read()],4*k++)
   }
   poses.push(rgba)
 }
 decodedClerks.set(id,poses)
 return poses
}

// Keep the original maid's 27 × 47 cells, tray, (12,38) anchor and frame
// timing. New shopkeepers use the same 32 × 42 cells as the walking hero.
function hostPatch(v){
 const [a,b]=v.host.pos
 const [x,y,d]=v.V([a,.4,b])
 const {maid}=v,w=maid?27:32,h=maid?47:42,ax=maid?12:16,ay=maid?38:40
 const pitch=maid?(y-v.V([a,33.4,b])[1])/38:v.s*.77
 const l=Math.max(0,Math.floor(x-ax*pitch)),t=Math.max(0,Math.floor(y-ay*pitch))
 const rw=Math.min(v.w,Math.ceil(x+(w-ax)*pitch))-l,rh=Math.min(v.h,Math.ceil(y+(h-ay)*pitch))-t
 const under=new Uint8ClampedArray(rw*rh*4)
 for(let j=0;j<rh;j++){
   const start=((j+t)*v.w+l)*4
   under.set(v.img.subarray(start,start+4*rw),4*j*rw)
 }
 return {x,y,d,w,h,ax,ay,pitch,l,t,rw,rh,under,mask:new Uint8Array(rw*rh)}
}

// Refresh just the native character rectangle on a pose change. Furniture
// and actors use the same depth units even after rotating the room.
function paintHost(v,time,still=false){
 if(!v.host)return
 const frame=still?0:maidPose(time)
 if(v.pose===frame)return
 v.pose=frame
 const {x,y,d,w,h,ax,ay,pitch,l,t,rw,rh,under,mask}=v.staffPixels??=hostPatch(v)
 const ctx=v.canvas.getContext('2d'),buf=ctx.createImageData(rw,rh),out=buf.data
 const atlas=v.maid?tavernAtlas():clerkPixels(v.host.id)[frame]
 out.set(under);mask.fill(0)
 for(let j=0;j<rh;j++){
   const b=(t+j+.5-y)/pitch,row=Math.floor(ay+b)
   const z=d-(t+j+.5-y)/(Math.sqrt(3)*v.s)
   for(let i=0,k=j*rw;i<rw;i++,k++){
     if(v.depth[(j+t)*v.w+l+i]>z+.18)continue
     const a=(l+i+.5-x)/pitch,col=Math.floor(a+ax)
     if(col<0||row<0||col>=w||row>=h)continue
     const idx=(v.maid?243*row+frame*27+col:32*row+col)*4,p=4*k
     if(atlas[idx+3]){
       mask[k]=1
       out[p]=atlas[idx];out[p+1]=atlas[idx+1];out[p+2]=atlas[idx+2];out[p+3]=255
     }else if(a*a/100+b*b/9<1){
       out[p]=out[p]*.612+14;out[p+1]=out[p+1]*.612+8;out[p+2]=out[p+2]*.612+16
     }
   }
 }
 ctx.putImageData(buf,l,t)
}
function hostHit(v,[u,r]){
 const box=v.staffPixels
 if(!box)return false
 const {x,y,pitch,ay}=box
 return Math.abs(u-x)<=pitch*13&&r>=y-ay*pitch&&r<=y+pitch*3
}
function hostCovers(v,x,y,z){
 const box=v.staffPixels
 if(!box)return false
 const {l,t,rw,rh,d,mask}=box
 const i=Math.floor(x)-l,j=Math.floor(y)-t
 return i>=0&&j>=0&&i<rw&&j<rh&&mask[i+j*rw]===1&&d-(y-box.y)/(v.s*Math.sqrt(3))>z
}

const smithFrames=[]
function paintSmithClerk(ctx,x,y,t,size=76){
 const frame=maidPose(t)
 if(!smithFrames[frame]){
   const sprite=makeCanvas(32,42)
   sprite.getContext('2d').putImageData(new ImageData(clerkPixels('smithyard')[frame],32,42),0,0)
   smithFrames[frame]=sprite
 }
 const k=size/40
 ctx.save()
 ctx.imageSmoothingEnabled=false
 ctx.fillStyle='#311c3259';ctx.beginPath();ctx.ellipse(x,y,k*9,k*3,0,0,Math.PI*2);ctx.fill()
 ctx.drawImage(smithFrames[frame],Math.round(x-k*16),Math.round(y-size),32*k,42*k)
 ctx.restore()
}
