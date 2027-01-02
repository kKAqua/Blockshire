import interiors from "./interiors.mjs"
// BlockShire · modular inn. Unit grid shared by both viewpoints. Every board,
// shingle, plate and cask is closed geometry. No image textures or billboards.
export default function setup({part,scene}){
 const wood=['#332337','#40293d','#4b3044','#5c3848','#6a4250','#7c5050','#956256','#af775e','#cc9c76']
 const iron=['#292238','#41374c','#5b5265','#817687','#9f97a1','#bdaaa9']
 const stone=['#352c41','#504458','#706070','#857480','#978693','#ab99a1']
 const gold=['#774338','#b06b46','#dd9b55','#ca8e57','#fff0b3']
 const ale=['#51303b','#773e35','#bc6b36','#efa94b','#f5e3c1','#fff1d2']
 const red=['#50273a','#703043','#90394a','#b45052','#d57561']
 const blue=['#22213b','#2e3150','#414871','#52699a','#7395b0','#a6bac9']
 const green=['#16333d','#24505a','#307476','#4f9786','#9cb98d']
 const wick=['#bc582b','#ec872b','#ffbd43','#ffe87b','#f9e789']
 const ink='#261d30',dark='#170f23',cloth='#e0c2a0'
 // The brass hardware is weathered. Reserve the gold ramp for cut edges.
 // Separate wax, flame and cloth avoid white highlights away from the wick.
 const brassFitting=['#ae6d47','#ae7653','#bc7a47','#c69662']
 const pewter=['#665569','#726274']
 const linen=['#ae806d','#b27952','#b58f72']
 const beeswax=['#cb9d65','#f4d696']
 const flame=['#ab372d','#d1682e','#d66840','#f2a53e']
 const light=c=>[c,c,c]
 const define=(kind,label,family,fn)=>part('t_'+kind,label,family,(g,s=0)=>{
    function b(...v){g.box(...v)}
    function c(x,y,z,r,h,color,n=12){g.cyl(x,y,z,r,h,color,n)}
    function l(x,y,z,X,Y,Z,w,col){g.beam([x,y,z],[X,Y,Z],w,col)}
    function f(x,y,z,r,col,p=.45){g.glow(x,y,z,r,col,p)}
    fn({b,c,l,f,s})
 })
 const house=(id,n,fn)=>define(id,n,'木作与墙体',fn)
 const cellar=(id,n,fn)=>define(id,n,'酒窖与吧台',fn)
 const dine=(id,n,fn)=>define(id,n,'桌椅与织物',fn)
 const prop=(id,n,fn)=>define(id,n,'餐具与菜品',fn)
 const decor=(id,n,fn)=>define(id,n,'陈设与乐台',fn)
 const fire=(id,n,fn)=>define(id,n,'火光与炉具',fn)
 const sides=[-1,1],pi=Math.PI
 const rnd=(s,i)=>((s*37+i*157+s*i*11+97)%101)/101
 // Four floorboards per tile. Lengths are staggered across adjacent bays.
 house('floor','烟熏橡木地板 · 单元',({b,s})=>{
   b(0,0,-5,32,32,4.4,[wood[3],wood[1],wood[2]])
   for(let j=0;j<4;j++){
     const a=j*8,y=4+Math.floor(22*rnd(s,j))
     for(const [start,end] of (s+j)%3===0?[[0,y],[y,32]]:[[0,32]]){
       let base=['#77494c','#7a4c51','#75494e','#805054','#73484e'][(s+j*3+start)%5]
       b(a+.35,start+.3,-.78,7.3,end-start-.6,.78,[base,wood[3],wood[4]])
       if((s+j)%2===0)b(a+.41,start+.42,0,.45,Math.min(13,end-start-.8),.055,'#8c595a')
       if(end-start>11&&(s+j)%3===1){
         let i=a+2+Math.floor(rnd(s+10,j)*3)
         b(i,start+3,.005,.42,5,.052,'#77464a')
         b(i+.54,start+7,.006,.33,2.3,.052,'#784b4c')
       }
       if(start)b(a+1,start+.91,0,.72,.65,.071,'#744d53')
     }
   }
 })
 house('band','木台封边与横枋',({b})=>{
   b(-2,0,-15,4,32,14,'#281935')
   for(let x of sides){
    b(x>0?2:-2.8,0,-7,.8,31.7,4,'#39233c')
    b(x>0?2:-2.5,0,-9.5,.5,31.7,1.3,'#32233d')
    for(let y of [3,29])b(x>0?2.8:-3.25,y,-5.8,.45,1.1,1.2,iron[2])
   }
 })
 house('wainscot','护墙板与顶梁',({b,s})=>{
   b(-3,0,0,5.7,32,79,wood[1])
   for(let sign of sides){
    const x=sign>0?2.7:-4
    for(let i=0;i<4;i++){
      b(x,i*8+.24,0,1.3,7.52,22,wood[3+(i+s)%2])
      b(sign>0?4:-4.5,i*8+.5,4,.5,.62,13,wood[5])
      b(x,i*8+.2,23,1.25,7.6,51,sign>0?['#49354a','#50394b','#493547'][(i+s)%3]:wood[2])
    }
   }
   for(let z of [1,20,71,77]){
    b(-5,0,z,10,32,z===77?3:3.7,wood[z===20?4:3])
    b(-5.2,0,z+2.5,10.4,32,.86,wood[z===20?5:4])
   }
 })
 house('post','榫接立柱',({b,s})=>{
   if(s===804)for(let j=0;j<4;j++)b(-7,1,j*12,6,6,10.8,stone[j%2?2:1])
   b(-4,-4,0,8,8,84,wood[3])
   for(let z of [0,7,69,77]){
    b(-5,-5,z,10,10,z?5:7,wood[z===7?2:4])
    b(-5.5,-5.5,z+3,11,11,1.2,wood[5])
   }
   for(let d of sides){
    b(d>0?4:-4.6,-3.3,13,.6,1.1,51,wood[5])
    b(2,d>0?4:-4.5,20,.7,.5,39,wood[2])
   }
 })
 house('stairs','后室木梯与扶手',({b,l})=>{
   for(let j=0;j<8;j++){
    b(0,j*5,0,30,4.95,(8-j)*4,wood[3])
    b(-.5,j*5,(8-j)*4,31,5.4,1.35,wood[5-(j%2)])
    b(-.5,j*5+5.35,(8-j)*4+.2,31,.5,1.05,wood[6])
   }
   for(let x of [1,29]){
    for(let j of [0,3,7]){
      const h=(8-j)*4
      b(x-1.4,j*5,h,2.8,2.8,19,wood[3])
      b(x-2,j*5-.5,h+18,4,4,3,wood[5])
    }
    l(x,0,52,x,40,20,2.65,wood[5])
   }
 })
 house('shelf','三层橡木桶架',({b,l})=>{
   for(let x of [-9,9])for(let y of [-29,29]){
    b(x-1.5,y-1.5,0,3,3,46,wood[3]);b(x-2,y-2,0,4,4,4,wood[4])
    for(let z of [5,22,44.3])b(x-1.8,y-1.8,z,3.6,3.6,1.5,iron[2])
   }
   for(let z of [1,22,44]){
    b(-11,-31,z,22,62,2,wood[3])
    if(z===44)for(let i=0;i<12;i++)b(10.9,-30+i*5,z-3,1.2,4.84,4,i%2?red[2]:gold[1])
    for(let x of [-11,9])b(x,-31,z+1.2,2.25,62,1.45,wood[5])
    for(let y of [-24,24])b(-10,y-1.2,z-.8,20,2.4,2.5,wood[3])
   }
   b(-11.4,-27,3,.86,54,19,wood[5])
   // Project the middle shelf past the rail as a drip ledge under the taps.
   b(11,-27,22,1.41,54,2,wood[4])
   l(-10,-28,3,-10,28,42,2,wood[4]);l(-10,28,3,-10,-28,42,2,wood[4])
 })
 // Horizontal cask. The cross section is made of stave courses. Iron rings
 // wrap all the way under the barrel. Both end caps are independent solids.
 cellar('keg','横置熟成桶',({b,s})=>{
   for(let j=-8;j<=8;j++){
     let a=Math.abs(j),r=a===8?3:a===7?5:a===6?6:a===5?7:a>2?8:8.45
     b(-10,-r,j+8,20,2*r,1,wood[4+(s+j+18)%2])
     for(let sign of sides){
       b(sign>0?10:-11,-r+.5,j+8,1,2*r-1,1,wood[3])
       if(a<7)b(sign>0?11:-11.6,-r+1.3,j+8,.6,2*r-2.6,1,wood[4+(a+s)%2])
     }
     // Keep the brightest reflection on the shoulder of each hoop.
     for(let x of [-9,7])b(x,-r-.42,j+8,2,2*r+.84,1,iron[j>5?2:j>3?4:j< -3?1:2])
   }
   for(let x of [-9,7])for(let z of [-.45,17])b(x,-3,z,2,6,.45,iron[z<0?1:2])
   for(let d of sides)for(let y of [-4,0,4]){
     let h=y?10:13
     b(d>0?11.6:-11.85,y-.2,(17-h)/2,.25,.4,h,wood[2])
   }
 })
 cellar('tap','黄铜龙头',({b,c})=>{
   b(0,-1.45,-1.4,3,2.9,2.8,gold[0]);b(.9,-1,-1,5,2,2,brassFitting[1])
   c(5,0,-2.7,.9,4.8,brassFitting[1],8);c(5,0,-3,.7,.35,ink,8)
   b(4.35,-2.5,2,1.3,5,1.1,brassFitting[3])
 })
 cellar('tun','直立橡木酒桶',({b,c,s})=>{
   c(0,0,.2,9,22.6,wood[3]);c(0,0,4.8,9.65,13.4,wood[5])
   for(let j=0;j<12;j++){
     const a=pi*j/6,x=Math.cos(a)*9.22,y=Math.sin(a)*9.22
     b(x-.55,y-.55,4.4,1.1,1.1,14.2,wood[(j+s)%3===0?6:3])
   }
   for(let z of [.2,5,16.6,21.5])c(0,0,z,z>4&&z<18?10.3:9.63,1.9,iron[z>20?3:2])
   c(0,0,23.38,8.1,.35,wood[3])
   for(let y=-3;y<4;y++){
     const a=Math.sqrt(51-y*y*4)
     b(-a,y*2-.93,23.72,a*2,1.86,.22,wood[4+(y+s+3)%2])
   }
   c(2,-1,23.94,1,.22,wood[2],8)
 })
 cellar('counter','吧台立柜与厚台面',({b,s})=>{
   b(-7.6,-16,1,15.2,32,17,wood[2])
   for(let x of [-8,7]){
    for(let y=-15;y<15;y+=5)b(x,y,2,1,4.8,13,wood[3+(s+y+15)%2])
    for(let y of [-16,13])b(x-.5,y,0,2,3,18,wood[4])
    for(let z of [1,13,16])b(x-.8,-16,z,2.6,32,1.8,z===13?gold[0]:wood[3])
   }
   b(-10,-16,16,20,32,2,wood[3])
   for(let k=0;k<4;k++)b(-10.24+k*5.12,-15.94,17.96,5.04,31.88,2.04,['#83514f','#885553','#80504f','#8d574e'][(s+k)%4])
   b(10.12,-16,19.14,.3,32,.72,wood[7])
   for(let y of [-12,12])b(8,y,3,4.2,1,1,gold[1])
   b(11.6,-16,3,1.1,32,1,gold[2])
 })
 cellar('lever','吧台双龙头酒柱',({b,c})=>{
   b(-4,-6,0,8,12,1,iron[2]);b(-3,-5,1,6,10,.5,iron[3])
   for(let y=-4;y<=4;y+=2)b(-2.5,y,1.5,4,.7,.25,iron[1])
   for(let y of [-3,3]){
     c(-2,y,1,1.35,10,iron[3],8);c(-2,y,10,1.6,2,brassFitting[0],8)
     b(-2,y-1,9,5,2,2,brassFitting[0]);b(1.6,y-.8,7,1.6,1.6,3,iron[3])
     b(1.5,y-.7,10,1.4,1.4,3,gold[1]);b(1.15,y-1,12.5,2,2,3,red[y>0?2:4])
   }
 })
 dine('seat','圆面高脚凳',({b,c,l})=>{
   for(let x of sides)for(let y of sides){
    l(x*3.4,y*3.4,0,x*2.9,y*2.9,13,1.55,wood[3])
    b(x*3.4-.95,y*3.4-.95,0,1.9,1.9,1.45,wood[2])
   }
   for(let d of sides){
    b(-3.3,d*3.25-.6,4,6.6,1.2,1,wood[4]);b(d*3.25-.6,-3.3,4,1.2,6.6,1,wood[4])
   }
   c(0,0,12,6.4,2,wood[2]);c(0,0,14,6.7,1,wood[5]);c(0,0,15,5.9,.6,wood[4])
   b(-4,-2,15.61,8,.35,.09,wood[5]);b(-5,1,15.61,10,.35,.09,wood[3])
 })
 dine('table','宽板长餐桌',({b,c,s})=>{
   for(let x of sides){
     for(let y of sides){
       b(x*25-2,y*10-2,0,4,4,18,wood[3]);b(x*25-2.4,y*10-2.4,1,4.8,4.8,2,wood[4])
     }
     b(x*25-2,-11,5,4,22,2.5,wood[4]);b(-27,x*11-1.3,13,54,2.6,4,wood[3])
     b(-25,x*13,16,50,1,1,wood[5])
   }
   b(-26,-1.5,5,52,3,3,wood[3])
   for(const x of sides)b(x*16-1.32,-9.7,14.32,2.64,19.4,2.08,wood[3])
   b(-31,-15,16.4,62,30,1.2,wood[2])
   for(let k=0;k<5;k++){
    let y=-15+k*6
    b(-31.7,y,17.4,63.4,5.83,2.6,['#94524a','#97584f','#9e5f4f','#8b4f47'][(k+s)%4])
    b(-28,y+.26,20,26,.4,.07,wood[6])
    for(let x of [-26,26])c(x,y+3,20,.56,.12,wood[2],6)
   }
 })
 dine('bench','长餐凳',({b})=>{
   for(let x of [-23,20]){
     b(x,-3.3,0,3,6.6,9,wood[3]);b(x-.5,-4,.2,4,8,1.6,wood[4])
   }
   b(-25,-1,4,50,2,1.4,wood[3])
   b(-20,-2.6,6.7,40,5.2,1.3,wood[4])
   b(-28,-4.8,8,56,9.6,1.2,wood[2])
   for(let y of [-4.8,0])b(-28.5,y,9,57,4.7,1.6,wood[5])
   for(let x of [-21,21])b(x,-1,10.56,1.3,1.3,.13,wood[3])
 })
 dine('teaTable','三足小圆几',({b,c,l})=>{
   for(let j=0;j<3;j++){
     let x=Math.cos(pi*2*j/3)*7,y=Math.sin(pi*2*j/3)*7
     l(x,y,0,x*.73,y*.73,12,1.8,wood[4])
   }
   c(0,0,11,10.7,1.4,wood[2]);c(0,0,12.4,11,1.6,wood[5])
   for(let j of [-6,-2,2,6])b(-8,j,14,16,.4,.09,wood[3])
 })
 dine('rug','金边紫绒圆毯',({c,b})=>{
   c(0,0,0,51,.36,'#39304e',48);c(0,0,.36,49,.13,'#94615f',48)
   c(0,0,.49,47.9,.13,'#554069',48)
   for(let j=0;j<24;j++){
     const a=pi*j/12
     b(48.5*Math.cos(a)-.8,48.5*Math.sin(a)-.8,.61,1.6,1.6,.09,'#976656')
   }
 })
 dine('persian','酒红织毯',({b,s})=>{
   const width=s?84:104,depth=s?58:72
   for(let [i,col] of ['#582941','#6b3944','#622b3c','#995251','#70293f'].entries()){
    let t=[0,1,2,4,4.7][i]
    b(-width/2+t,-depth/2+t,.14+i*.115,width-2*t,depth-2*t,.125,col)
   }
   for(let d of sides)for(let x=1;x<width;x+=2){
    b(x-width/2,d>0?depth/2:-depth/2-1.35,.16,1,1.35,.22,x%3?linen[0]:wood[6])
    if(x%8===1)b(x-width/2,d*(depth/2-3)-.45,.58,1,.9,.1,'#90474b')
   }
 })
 dine('runner','吧台长地毯',({b})=>{
   b(-11,-32,.11,22,64,.22,red[1]);b(-10,-32,.31,20,64,.18,red[2])
   for(let x of sides)b(x*9,-30,.5,.48,59,.08,'#a3464e')
 })
 prop('beer','起泡麦酒杯',({b,c,s})=>{
   c(0,0,0,3.7,.9,iron[2],10);c(0,0,.8,3.34,5.8,ale[1],10)
   c(0,0,4.8,3.55,.9,iron[3],10);c(0,0,6,3.6,1.3,'#d6ad89',10)
   for(let i=0;i<6;i++){
    let x=Math.sin(pi*i/3)*1.86,y=Math.cos(pi*i/3)*1.8
    b(x-1.2,y-1.2,6.5,2.38,2.38,1.4+rnd(s,i)*1.8,i%3?ale[4]:ale[5])
   }
   b(2.6,-.55,5,2.9,1.1,1.23,iron[3]);b(4.9,-.55,1.8,1.2,1.1,4.2,iron[2]);b(2.6,-.55,1.6,2.9,1.1,1.13,iron[3])
   b(.23,3.13,4.34,1.44,.86,3.38,'#dbbf94')
 })
 prop('wine','细颈酒瓶',({b,c,s})=>{
   const col=[green,blue,red][s%3]
   c(0,0,0,2.17,6,col[1],8);c(0,0,5.66,1.67,1.4,col[2],8)
   c(0,0,7,1.09,3,col[1],8);c(0,0,9.6,1.42,.9,col[3],8)
   c(0,0,10.45,.91,.8,wood[6],8);c(0,0,2,2.23,2.53,cloth,8)
   b(1.92,-.4,4,.52,.82,2.04,col[4])
 })
 prop('plate','白瓷盘与烤蔬菜',({c,b,s})=>{
   c(0,0,0,4,.6,iron[3]);c(0,0,.57,5,.65,'#ecd6b4');c(0,0,1.19,4,.26,'#ca9d7d')
   for(let i=0;i<7;i++){
    let x=Math.sin(2.3*i)*2.2,y=Math.cos(2.3*i)*2
    b(x-1.12,y-.88,1.44,2.1,1.77,.9+rnd(i,s),['#9c442f','#d48631','#778244','#afb064'][(i+s)%4])
   }
 })
 prop('roast','烤鸡与银托盘',({b,c})=>{
   c(0,0,0,8,.67,iron[2]);c(0,0,.6,8.2,1,pewter[1]);c(0,0,1.55,7.12,.37,pewter[0])
   b(-4,-3.8,1.8,8,7.6,3,'#ac5630');b(-3.2,-3.1,4.6,6.4,6.2,2,'#d38248')
   for(let d of sides){
    b(1,d*4-1.2,2.9,4,2.4,2.3,'#e59948');b(4.8,d*4-.5,3.4,2,1,1,cloth)
    b(6.4,d*4-1,3,1,2,2,ale[4]);b(-4,d*4-1.2,1.9,4,2.4,.98,'#839e57')
   }
 })
 prop('crate','果蔬木箱',({b,c,s})=>{
   b(-8,-6,0,16,12,1,wood[3])
   for(let z of [1,4,7])for(let d of sides){
    b(-8,d*5.55-.45,z,16,.9,2.7,wood[z===4?4:5]);b(d*7.55-.45,-5.2,z,.9,10.4,2.7,wood[4])
   }
   for(let x of [-7,6])for(let y of [-5,4])b(x,y,0,1.5,1.5,10,wood[3])
   b(-7,-5,7,14,10,1,wood[1])
   for(let i=0;i<8;i++){
      let x=i%4*3.5-5,y=i<4?2:-2,z=8+rnd(s,i)
      c(x,y,z,1.94,2.5,['#aa3d43','#c36832','#88a055','#c98649'][(i+3*s)%4],8)
      b(x-.6,y-.4,z+2.38,1.55,1,1,green[3])
   }
 })
 prop('herb','陶罐香草',({c,b,l,s})=>{
   c(0,0,0,4,1,wood[3]);c(0,0,1,4.55,6.2,wood[5]);c(0,0,6,5.2,1.7,wood[6])
   c(0,0,7.7,4,.3,wood[1])
   for(let i=0;i<8;i++){
    let x=5*Math.sin(i*2.4),y=5*Math.cos(i*2.4),z=10+5*rnd(s,i)
    l(0,0,7,x,y,z,1.6,green[1]);b(x-2,y-2,z,4,4,2.6,green[i%3+2])
    b(x-1,y-1,z+2,2.5,2,1.56,green[4])
   }
 })
 fire('candles','流蜡三枝烛',({b,c,f,s})=>{
   c(0,0,0,5.7,1,gold[0]);c(0,0,1,5.4,.56,gold[2])
   for(let [x,y,h] of [[-2,-2,10],[2.4,-.6,7],[0,2.3,6]]){
    c(x,y,1.55,1.53,h,beeswax[0],8);b(x+1,y-.5,h-1,.99,1,3,beeswax[1])
    b(x-.32,y-.32,h+1.5,.64,.64,1.5,ink)
    b(x-1.1,y-1.1,h+2.5,2.2,2.2,2.45,light(flame[3]))
    b(x-.59,y-.56,h+4,.99,1.1,2.9,light(wick[4]))
    f(x,y,h+4,12,'#ffcd61',.22)
   }
   f(0,0,12,32,'#ffad4d',.16)
 })
 fire('sconce','铜灯壁架',({b,c,f})=>{
   b(-1,-2,-1,3,4,14,wood[3]);b(0,-1,11,8,2,2,gold[1]);c(7,0,8,1.4,4,iron[2])
   c(7,0,0,3.54,2,gold[1],8);c(7,0,2,2.91,6,light(flame[2]),8);c(7,0,8,3.6,1.7,brassFitting[2],8)
   for(let x of sides)for(let y of sides)b(7+x*2.25-.4,y*2.25-.4,1,.8,.8,8,gold[0])
   f(7,0,5,42,'#ffb14d',.42)
 })
 fire('hearth','拱券石砌壁炉',({b,c,l,f})=>{
   b(-23,-4,0,46,12,76,stone[2]);b(-21.5,-3,72,43,10,6,stone[3])
   b(-24,-5,77,48,15,3,stone[4])
   b(-18,7.86,3,36,.62,34,ink);b(-16,8.44,3,32,.43,29,'#782e31')
   for(let d of sides){
    for(let j=0;j<5;j++){
      b(d===1?16:-24,6,j*7,8,9,6.86,stone[3+(j%2)])
      b(d===1?15:-20.3,12,j*7+.45,5.3,4,5.9,stone[4-j%2])
    }
    b(d===1?12:-16,8,28,4,8,7,stone[4]);b(d===1?7:-12,8,31,5,8,4,stone[4])
   }
   b(-7,8,32,14,8,4,stone[5])
   b(-24,1,35,48,14,3,wood[4]);b(-26,.5,38,52,17,3,wood[6])
   for(let i=0;i<11;i++)b(-23.4+i*4.3,15.9,34,4.2,1,3.3,i%2?red[2]:gold[2])
   b(-18,2,0,36,18,2.6,stone[3])
   for(let i=-3;i<=3;i++)b(i*5.8-2.8,12,0,5.65,11-Math.abs(i)*1.5,3.6,stone[4-i%2])
   l(-13,16,5,13,11,6,3.2,wood[1]);l(-12,11,4,14,16,5,3.7,wood[2])
   b(-13,10,3.6,26,7,1.56,wood[1])
   // Firewood has a visible bark edge, an ember bed and a charred heart.
   for(let i=-4;i<=4;i++){
     const x=i*2.62,z=4.7+(i%2)*.42
     c(x,15,z,1.86,1.6,light('#a34038'),7)
     c(x,15,z+1.6,1.48,.54,light('#d75a38'),7)
   }
   for(let i=-5;i<=5;i++){
     const x=i*2.34,h=[7,13,16,21,18,25,17,19,15,12,6][i+5]
     l(x,10.7,6,x+1.12,11.8,h+4,3.42,light('#a22f32'))
     l(x,13.44,5.6,x-.93,14.65,5+h*.76,2.96,light('#db5c37'))
     l(x,15.72,6.8,x+.85,16.67,7+h*.46,2.34,light(i%3?'#f68a36':'#f8bb4e'))
     l(x,16.6,6.9,x-.48,16.81,7+h*.3,1.43,light('#ffd358'))
   }

   f(0,14,16,40,'#ff7f28',.35);f(0,14,9,21,'#ffcb4c',.26)
 })
 // The trophy faces +X. Paired horns, open jaw, ridged skull, separate teeth.
 decor('dragon','蓝翼兽首壁饰',({b,c,l})=>{
   b(-2,-11,-14,6,22,29,wood[2]);b(0,-14,-10,5,28,21,wood[4])
   for(let d of sides){
     b(3,d*10-1,-6,2.5,2,13,gold[1])
     l(10,7*d,4,4,16*d,12,4.3,blue[2]);l(5,16*d,12,5,21*d,19,2.6,blue[4])
     l(9,d*8,-1,6,d*17,-5,3.6,blue[1]);l(14,d*9,6,13,d*15,15,3.6,iron[4])
     l(13,d*15,15,6,d*17,21,2.3,cloth)
   }
   b(3,-9,-8,14,18,17,blue[1]);b(6,-10,-4,12,20,15,blue[2])
   b(10,-9,-3,11,18,12,blue[3]);b(15,-7,-7,13,14,11,blue[2])
   b(20,-6,-5,11,12,8,blue[3]);b(28,-7,-6,5,14,7,blue[2])
   b(30,-6,.7,3,12,1.42,blue[4]);b(13,-6,-10,18,12,2.8,blue[1])
   b(19,-5,-8,10,10,1.4,red[1])
   for(let d of sides){
     b(11,d*9.5-1,1,6,2,4.6,ink)
     b(14,d*10.5-.5,1.7,3.6,1.3,2.6,gold[3])
     b(15,d*10.8-.47,1.55,.93,1.55,3,ink)
     l(9,d*10,7,19,d*9,5,2.4,blue[4])
     b(32.8,d*3.8-1.5,-3,1,3,3,blue[0])
     for(let x of [19,23,28])b(x,d*6.2-.64,-8.3,1.56,1.28,x===28?3:2.3,cloth)
     for(let i=0;i<4;i++)b(6+i*3,d*6-1,8.1,3,2,3,blue[i%2?4:3])
   }
   l(4,0,13,20,0,9,4,blue[4]);l(19,0,8,29,0,3,3,blue[4])
   for(let i=0;i<4;i++)b(5+i*3,-1.4,10,1.98,2.8,7-i*1.44,blue[5])
 })
 decor('flag','织纹垂旗',({b,s})=>{
   let pal=[green,red,blue][s%3]
   b(0,-8,0,1,16,23,pal[2]);b(-.5,-9,22,2,18,1.5,brassFitting[2])
   for(let i=0;i<5;i++)b(0,-7+i,-i-.9,1,14-i*2,1,pal[2])
   for(let d of sides){
    b(1,d*6-.42,1,.5,.84,21,pal[3])
    for(let i=0;i<5;i++)b(1.1,d*i-.55,16-i,.6,1.1,1.25,'#a97865')
    b(1.1,d*3-.5,6,.6,1,6.3,linen[2])
   }
   b(1.1,-3,6,.6,6,1,linen[2]);b(1.1,-.6,8,.62,1.2,7,linen[2])
 })
 decor('pennants','垂弧彩旗串',({l,b,s})=>{
   const fall=j=>-Math.sin(j*pi/8)*5.4
   for(let i=0;i<8;i++){
    l(0,i*8,fall(i),0,(i+1)*8,fall(i+1),.76,wood[7])
    let col=[green[2],linen[1],red[2],blue[3]][(s+i)%4]
    for(let k=0;k<3;k++)b(-.4,i*8+.7+k,fall(i+.5)-2.7*(k+1),.8,6.6-2*k,2.8,col)
   }
 })
 decor('stage','乐台抬高单元',({b,s})=>{
   b(0,0,0,32,32,11,wood[2])
   for(let i=0;i<6;i++){
    b(0,i*5.33,11,32,5.18,1.8,wood[4+i%2])
    b(i*5.33,31.9,1,5.2,.7,9,wood[3+i%2])
    b(31.9,i*5.33,1,.7,5.2,9,i%2?red[1]:red[2])
   }
   b(0,31.95,9,32,1,2.2,wood[6]);b(31.95,0,9,1,32,2.2,wood[5])
 })
 decor('steps','乐台踏步',({b})=>{
   for(let i=0;i<3;i++){
    b(0,i*4,0,32,4,9-i*3,wood[3]);b(-.1,i*4,8.8-i*3,32.2,4.5,.95,wood[5])
   }
 })
 decor('stageRug','青碧乐台毯',({b})=>{
   b(-25,-17,0,50,34,.32,green[1]);b(-24,-16,.32,48,32,.24,green[3]);b(-23,-15,.56,46,30,.2,green[2])
 })
 decor('harp','铜木竖琴',({b,l})=>{
   b(-8,-3,0,16,6,1.5,wood[4]);l(-7,0,1,5,0,22,2.3,brassFitting[1])
   l(-7,0,2,-6,0,24,2.25,gold[1]);l(-6,0,24,6,0,23,2.1,brassFitting[3])
   for(let i=0;i<6;i++)b(-5+i*1.65,-.27,4+i*2.9,.44,.55,19-i*2.9,cloth)
 })
 decor('lute','梨形鲁特琴',({b,c,l})=>{
   b(-4,-2,2,9,4,8,wood[6]);b(-3,-1.8,0,7,3.6,12,wood[5])
   b(-1,-1,8,3,2,14,wood[3]);b(-1.8,-1.4,21,4.6,2.8,3.6,gold[1])
   b(-1.6,2,4,4,.5,4,wood[1])
   for(let i=0;i<3;i++)l(0+i*.6,2.6,3,0+i*.6,1.4,22,.28,cloth)
 })
 decor('box','木箱表演台',({b})=>{
   b(-11,-10,0,22,20,14,wood[4])
   for(let d of sides){
     b(-11,d*9-.65,1,22,1.3,2,iron[2])
     b(d*9-1,-10.3,0,2,20.6,14.1,wood[2])
     b(-11.3,d*8-1,0,22.6,2,14.15,wood[2])
   }
   b(-11.6,-10.6,13,23.2,21.2,2,wood[5])
   for(let i=0;i<5;i++)b(-11+i*4.7,-10.8,11,2,21.6,2.5,wood[5])
 })
 dine('mat','短绒门垫',({b})=>{
   b(-29,-13,0,58,26,.3,red[1]);b(-28,-12,.3,56,24,.16,'#ac675a')
   b(-27,-11,.46,54,22,.17,red[1])
   for(let a of sides)for(let j=0;j<18;j++)b(j*3-26,a===1?13:-14,.1,1.3,1.1,.3,wood[6])
 })

 house('door','楼梯口橡木门',({b,c})=>{
   b(0,-12,0,1.5,24,34,wood[1]);b(-.6,-9,33,2,18,2.5,wood[2])
   for(let j=0;j<6;j++)b(1.5,-10+j*3.35,1,1.25,3.12,30,wood[3+(j%2)])
   for(let y of [-12,9])b(0,y,0,3.6,3,32,wood[5])
   b(.4,-12,30,3,24,3,wood[5])
   for(let z of [5,24])b(2.75,-11,z,1,17,1.87,iron[2])
   b(2.75,5,12,1.32,2.4,4.8,gold[0]);b(4,5,14,1.55,2.5,1.6,brassFitting[0])
 })
 decor('board','旅人告示牌',({b})=>{
   b(0,-13,-12,2,26,24,wood[4]);b(1.96,-12,-11,.53,24,22,blue[0])
   for(let d of sides)b(2,d*11.4-.61,-12,1.2,1.22,24,gold[0])
   for(let [y,z,w,h] of [[-9,0,6,8],[-6,-8,7,5],[1,-5,6,11],[7,-7,3,5]]){
    b(2.55,y,z,.69,w,h,'#77504a');b(3.25,y+1,z+h-2,.44,1.08,1.08,red[3])
    for(let j=0;j<h-3;j+=2)b(3.24,y+.6,z+j+.5,.32,w-1.51,.68,wood[6])
   }
 })
 decor('stand','谱架与手写曲谱',({b,c,l})=>{
   c(0,0,0,3.7,1.4,wood[3]);b(-.8,-.8,1,1.6,1.6,13,wood[4])
   b(-7,-.9,11,14,1.8,10,wood[4]);b(-7,0,10.4,14,3,1,wood[5])
   for(let x of [-6.45,.15]){
    b(x,.98,11.45,6.25,.5,9,'#a07864')
    for(let j=0;j<4;j++)b(x+.72,1.48,12.4+j*1.9,4.42,.3,.51,wood[3])
    b(x+3,1.74,18,1.34,.4,1,ink)
   }
 })
 decor('drum','蒙皮木鼓',({b,c,l})=>{
   c(0,0,1,5.7,10,red[2]);c(0,0,0,6.1,1.4,gold[1]);c(0,0,10,6.1,1.4,gold[2])
   c(0,0,11.35,5.5,.65,cloth)
   for(let i=0;i<8;i++){
    const a=i*pi/4
    l(5.8*Math.cos(a-.35),5.8*Math.sin(a-.35),1,5.8*Math.cos(a+.35),5.8*Math.sin(a+.35),10,.78,gold[3])
   }
   l(-4,-5,12.5,4,5,12.5,.92,wood[3]);l(-3,5,13.5,5,-3,13.5,.92,wood[4])
 })
 decor('rail','乐台帷幔栏杆',({b,s})=>{
   for(let y of [0,26]){
    b(-1.5,y,0,3,3,22,wood[3]);b(-2,y-.5,19,4,4,3,wood[5]);b(-1.1,y+.4,22,2.2,2.2,1,brassFitting[1])
   }
   b(-2,-1.3,17,4,31.7,3,wood[5]);b(-1.6,1.7,8.4,3,25.6,9,red[1])
   for(let j=0;j<6;j++){
     let z=j%2?6.6:7.6
     b(1.4,2+j*4.19,z,.83,4.19,17-z,s%2?'#9b7d78':red[j%2?2:3])
     b(1.37,2+j*4.19,z,.91,4.19,1.4,s%2?'#c0a3a2':gold[1])
   }
 })
 prop('jug','双耳陶酒坛',({b,c})=>{
   c(0,0,0,3.9,1,blue[1]);c(0,0,1,5,2,blue[2]);c(0,0,2.93,5.6,6.2,blue[3])
   c(0,0,9,4.8,2.2,blue[2]);c(0,0,11,3.7,1.8,blue[1])
   c(0,0,12.77,4.5,1.6,blue[4]);c(0,0,14.37,3.26,.2,ink)
   for(let d of sides){
    b(d>0?4:-7.5,-1,9,3.5,2,1.8,blue[3]);b(d>0?6:-7.5,-1,6,1.5,2,4,blue[4]);b(d>0?5:-7.2,-1,5,2.2,2,1.45,blue[2])
   }
 })
 prop('pack','旅人行李与卷毯',({b,c,l})=>{
   b(-8,-6,0,16,12,11,wood[4]);b(-7,-6.4,1,14,12.8,4,wood[5]);b(-8.4,-6.2,9,16.8,12.4,3,wood[6])
   for(let y of [-3,3]){
    b(-8,y-2,12,16,4,6,green[2]);b(-8,y-3,13,16,6,4,green[2]);b(8,y-1.6,13.4,.6,3.2,3.2,green[3])
   }
   for(let x of [-5,4]){
    b(x,-6.6,0,1.7,1,13,wood[2]);b(x,5.6,0,1.7,1,13,wood[2]);b(x,-6.2,12,1.7,12.4,6.4,wood[2])
    b(x-.4,6.5,6,2.6,.8,2.5,pewter[1]);b(x+.3,7.3,6.6,1,.5,1.4,ink)
   }
 })
 prop('cutlery','小刀与叉子',({b})=>{
   for(let y of [-1.55,1]){
    b(-5,y,0,4,.88,.7,wood[4]);b(-1,y,.13,3,.66,.44,iron[4])
   }
   b(2,-2,.15,3,1.42,.48,iron[5]);b(2,.65,.12,1,1.54,.47,iron[4])
   for(let j=0;j<3;j++)b(3,.65+j*.61,.1,1.87,.33,.47,iron[5])
 })
 prop('logs','劈柴与铁架',({b,l})=>{
   b(-9,-6,0,18,12,1.3,iron[2])
   for(let d of sides)for(let y of [-5,5])b(d*9-.65,y-.65,0,1.3,1.3,14,iron[1])
   for(let h=0;h<3;h++)for(let x=0;x<4-h;x++){
    let a=-8+h*2+x*4
    b(a,-7,1.4+h*4,3.86,14,3.89,wood[3]);b(a+.39,-7.4,1.84+h*4,3,14.8,3,wood[6]);b(a+1.4,7.4,2.9+h*4,1,.35,1,wood[5])
   }
 })
 // Additional catalogue entries are appended so previous part IDs and their
 // primitive order remain valid. Coordinates describe a single joinery unit.
 house('brace','双斜撑与雕花横梁',({b,c,l})=>{
   b(0,0,-1.5,5.4,64,4.6,wood[3])
   b(4.9,0,.4,1.3,64,.79,wood[5])
   for(const d of sides){
     const y=d>0?5:59
     l(1.7,y,-17,1.7,y+14*d,-1,3.1,wood[3])
     b(0,y-2,-16.8,4.2,4,15.6,wood[2])
     for(const z of [-14,-6])b(4.15,y-1.36,z,.47,2.72,2.24,iron[2])
   }
 })
 cellar('cupboard','橡木酒杯柜',({b,l})=>{
   for(let j=0;j<8;j++)b(.15,j*6.25-25,.5,1.5,6.07,30,wood[2+j%2])
   for(const d of sides){
     b(0,d*24.4-.85,0,12,1.7,31,wood[4])
     l(2,d*20,-8,10,d*20,0,2.48,wood[4])
   }
   for(let i=0;i<3;i++){
     const z=i*15
     b(0,-26,z,12,52,2,wood[5])
     b(12,-26,z,.67,52,1.55,wood[4])
     for(let j=-2;j<=2;j++)b(12.7,j*11-.34,z+.3,.45,.8,.72,gold[1])
   }
 })
 fire('grate','铸铁炉栅',({b,c})=>{
   for(let i=-3;i<=3;i++){
     c(4*i,0,0,.57,7.2,iron[2],7)
     c(4*i,0,7.2,.79,1.14,iron[3],7)
   }
   for(let z of [1.5,5.62])b(-13,-.67,z,26,1.3,.92,iron[2])
 })
 prop('tray','黄铜包边木餐盘',({b})=>{
   b(-9,-7,0,18,14,.64,wood[4])
   for(let d of sides){
     b(-9,d*6.68-.34,.55,18,.68,.88,gold[1])
     b(d*8.7-.34,-7,.55,.68,14,.88,gold[1])
     b(d*9.64-.86,-2.32,.1,1.78,4.64,.5,wood[4])
   }
 })
 cellar('bearer','桶腹承托与止滚楔',({b})=>{
   // A shallow saddle sits between the two hoops. Its waist carries the
   // first stave while the outer pair stop the barrel rolling off the shelf.
   b(-7,-9.28,0,14,18.56,1.565,wood[4])
   for(const d of sides){
     b(-7,d*5.68-1.4,1.565,14,2.8,.635,wood[4])
     b(-7,d*8.2-1.08,1.565,14,2.16,1.565,wood[4])
   }
 })
 decor('mask','木雕演出面具',({b,l})=>{
   for(const d of sides)b(-2.88,d*3-.6,5.2,3.25,1.2,1.78,wood[2])
   b(0,-5.5,1,1.8,11,12,'#a7a1aa')
   b(1.8,-4.4,0,1.2,8.8,12.2,'#b5adb4')
   for(const d of sides){
     b(2.97,d*2.45-1.21,7.2,.51,2.42,1.62,ink)
     l(2.75,d*1.2,9,2.82,d*4.55,10.39,.92,'#d0c8c5')
     l(1,d*4,12,1,d*5.45,15,1.55,'#afa5ad')
   }
   b(2.96,-.7,5,1.04,1.4,3,'#dacebc')
   b(3,-1.65,2.62,.48,3.3,1.12,iron[2])
 })
 interiors(scene)
}
