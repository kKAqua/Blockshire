// BlockShire · modular inn. Unit grid shared by both viewpoints. Every board,
// shingle, plate and cask is closed geometry. No image textures or billboards.
export default function setup({part,scene}){
 const wood=['#392637','#492d3b','#5a3842','#70434a','#81504d','#965d50','#ac725c','#c58a68','#e0ae7b']
 const iron=['#292238','#41374c','#5b5265','#817687','#9f97a1','#c4bac0']
 const stone=['#352c41','#504458','#706070','#857480','#978693','#ab99a1']
 const gold=['#774338','#b06b46','#dd9b55','#f4cb7b','#fff0b3']
 const ale=['#51303b','#773e35','#bc6b36','#efa94b','#f5e3c1','#fff1d2']
 const red=['#50273a','#703043','#90394a','#b45052','#d57561']
 const blue=['#22213b','#2e3150','#414871','#52699a','#7395b0','#a6bac9']
 const green=['#16333d','#24505a','#307476','#4f9786','#9cb98d']
 const wick=['#bc582b','#ec872b','#ffbd43','#ffe87b','#fffbc4']
 const ink='#261d30',dark='#170f23',cloth='#e0c2a0'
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
       let base=['#83504d','#895651','#86514e','#8b5752','#824f4e'][(s+j*3+start)%5]
       b(a+.35,start+.3,-.78,7.3,end-start-.6,.78,[base,wood[3],wood[4]])
       if((s+j)%2===0)b(a+.41,start+.42,0,.45,Math.min(13,end-start-.8),.055,'#9b6456')
       if(end-start>11&&(s+j)%3===1){
         let i=a+2+Math.floor(rnd(s+10,j)*3)
         b(i,start+3,.005,.42,5,.052,'#77464a')
         b(i+.54,start+7,.006,.33,2.3,.052,'#975c51')
       }
       if(start)b(a+1,start+.91,0,.72,.65,.071,'#623c42')
     }
   }
 })
 house('band','木台封边与横枋',({b})=>{
   b(-2,0,-10,4,32,9,wood[1])
   for(let x of sides){
    b(x>0?2:-2.8,0,-7,.8,31.7,4,wood[3])
    b(x>0?2:-2.5,0,-9.5,.5,31.7,1.3,wood[2])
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
 house('post','榫接立柱',({b})=>{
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
    b(x-1.5,y-1.5,0,3,3,49,wood[3]);b(x-2,y-2,0,4,4,4,wood[4])
    for(let z of [5,22,45])b(x-1.8,y-1.8,z,3.6,3.6,1.5,iron[2])
   }
   for(let z of [1,22,44]){
    b(-11,-31,z,22,62,2,wood[3])
    for(let x of [-11,9])b(x,-31,z+1.2,2.25,62,1.45,wood[5])
    for(let y of [-24,24])b(-10,y-1.2,z-.8,20,2.4,2.5,wood[3])
   }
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
     for(let x of [-9,7])b(x,-r-.42,j+8,2,2*r+.84,1,iron[j>3?4:j< -3?1:2])
   }
   for(let x of [-9,7])for(let z of [-.45,17])b(x,-3,z,2,6,.45,iron[z<0?1:4])
   for(let d of sides)for(let y of [-4,0,4]){
     let h=y?10:13
     b(d>0?11.6:-11.85,y-.2,(17-h)/2,.25,.4,h,wood[2])
   }
 })
 cellar('tap','黄铜龙头',({b,c})=>{
   b(0,-1.45,-1.4,3,2.9,2.8,gold[0]);b(.9,-1,-1,5,2,2,gold[2])
   c(5,0,-2.7,.9,4.8,gold[2],8);c(5,0,-3,.7,.35,ink,8)
   b(4.35,-2.5,2,1.3,5,1.1,gold[3])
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
   for(let k=0;k<4;k++)b(-10.24+k*5.12,-15.94,17.96,5.04,31.88,2.04,['#965a50','#9d6054','#95574c','#a2624e'][(s+k)%4])
   b(10.12,-16,19.14,.3,32,.72,wood[7])
   for(let y of [-12,12])b(8,y,3,4.2,1,1,gold[1])
   b(11.6,-16,3,1.1,32,1,gold[2])
 })
 cellar('lever','吧台双龙头酒柱',({b,c})=>{
   b(-4,-6,0,8,12,1,iron[2]);b(-3,-5,1,6,10,.5,iron[3])
   for(let y=-4;y<=4;y+=2)b(-2.5,y,1.5,4,.7,.25,iron[1])
   for(let y of [-3,3]){
     c(-2,y,1,1.35,10,iron[3],8);c(-2,y,10,1.6,2,gold[2],8)
     b(-2,y-1,9,5,2,2,gold[2]);b(1.6,y-.8,7,1.6,1.6,3,iron[3])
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
   c(0,0,.49,47.9,.13,'#503c67',48)
   for(let j=0;j<24;j++){
     const a=pi*j/12
     b(48.5*Math.cos(a)-.8,48.5*Math.sin(a)-.8,.61,1.6,1.6,.09,'#dd9865')
   }
 })
 dine('persian','酒红织毯',({b,s})=>{
   const width=s?84:104,depth=s?58:72
   for(let [i,col] of ['#54243d','#a45b56','#792f45','#c1755e','#853247'].entries()){
    let t=[0,1,2,4,4.7][i]
    b(-width/2+t,-depth/2+t,.14+i*.115,width-2*t,depth-2*t,.125,col)
   }
   for(let d of sides)for(let x=1;x<width;x+=2){
    b(x-width/2,d>0?depth/2:-depth/2-1.35,.16,1,1.35,.22,x%3?cloth:wood[6])
    if(x%8===1)b(x-width/2,d*(depth/2-3)-.45,.58,1,.9,.1,'#bb7259')
   }
 })
 dine('runner','吧台长地毯',({b})=>{
   b(-11,-32,.11,22,64,.22,red[1]);b(-10,-32,.31,20,64,.18,red[2])
   for(let x of sides)b(x*9,-30,.5,.48,59,.08,'#a3464e')
 })
 prop('beer','起泡麦酒杯',({b,c,s})=>{
   c(0,0,0,3.7,.9,iron[2],10);c(0,0,.8,3.34,5.8,ale[1],10)
   c(0,0,4.8,3.55,.9,iron[3],10);c(0,0,6,3.6,1.3,ale[4],10)
   for(let i=0;i<6;i++){
    let x=Math.sin(pi*i/3)*1.86,y=Math.cos(pi*i/3)*1.8
    b(x-1.2,y-1.2,6.5,2.38,2.38,1.4+rnd(s,i)*1.8,i%3?ale[4]:ale[5])
   }
   b(2.6,-.55,5,2.9,1.1,1.23,iron[3]);b(4.9,-.55,1.8,1.2,1.1,4.2,iron[2]);b(2.6,-.55,1.6,2.9,1.1,1.13,iron[3])
   b(.23,3.13,4.34,1.44,.86,3.38,ale[4])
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
   c(0,0,0,8,.67,iron[2]);c(0,0,.6,8.2,1,iron[4]);c(0,0,1.55,7.12,.37,iron[3])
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
      c(x,y,z,1.94,2.5,['#aa3d43','#c36832','#88a055','#ed9952'][(i+3*s)%4],8)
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
    c(x,y,1.55,1.53,h,'#ffdfa4',8);b(x+1,y-.5,h-1,.99,1,3,ale[5])
    b(x-.32,y-.32,h+1.5,.64,.64,1.5,ink)
    b(x-1.1,y-1.1,h+2.5,2.2,2.2,2.45,light(wick[2]))
    b(x-.59,y-.56,h+4,.99,1.1,2.9,light(wick[4]))
    f(x,y,h+4,10,'#ffcd61',.38)
   }
   f(0,0,12,29,'#ffad4d',.28)
 })
 fire('sconce','铜灯壁架',({b,c,f})=>{
   b(-1,-2,-1,3,4,14,wood[3]);b(0,-1,11,8,2,2,gold[1]);c(7,0,8,1.4,4,iron[2])
   c(7,0,0,3.54,2,gold[1],8);c(7,0,2,2.91,6,light(wick[3]),8);c(7,0,8,3.6,1.7,gold[2],8)
   for(let x of sides)for(let y of sides)b(7+x*2.25-.4,y*2.25-.4,1,.8,.8,8,gold[0])
   f(7,0,5,36,'#ffb14d',.52)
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
   for(let i=0;i<11;i++)b(-23.4+i*4.3,14.9,34,4.2,1,3.3,i%2?red[2]:gold[2])
   b(-18,2,0,36,18,2.6,stone[3])
   for(let i=-3;i<=3;i++)b(i*5.8-2.8,12,0,5.65,11-Math.abs(i)*1.5,3.6,stone[4-i%2])
   l(-13,16,5,13,11,6,3.2,wood[1]);l(-12,11,4,14,16,5,3.7,wood[2])
   for(let i=-5;i<=5;i++){
     let h=[9,16,13,19,24,17,13,21,16,11,8][i+5],x=i*2.55
     b(x-1.6,10,6,3.2,3.5,h,light('#d3432b'));b(x-1.4,13.5,5,2.9,2.2,h*.73,light(wick[1]))
     b(x-1,15.7,6,2,1.1,h*.44,light(i%3?wick[3]:wick[4]))
   }
   f(0,14,16,50,'#ff7f28',.6);f(0,14,9,24,'#ffcb4c',.61)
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
   b(0,-8,0,1,16,23,pal[2]);b(-.5,-9,22,2,18,1.5,gold[2])
   for(let i=0;i<5;i++)b(0,-7+i,-i-.9,1,14-i*2,1,pal[2])
   for(let d of sides){
    b(1,d*6-.42,1,.5,.84,21,pal[3])
    for(let i=0;i<5;i++)b(1.1,d*i-.55,16-i,.6,1.1,1.25,cloth)
    b(1.1,d*3-.5,6,.6,1,6.3,cloth)
   }
   b(1.1,-3,6,.6,6,1,cloth);b(1.1,-.6,8,.62,1.2,7,cloth)
 })
 decor('pennants','垂弧彩旗串',({l,b,s})=>{
   const fall=j=>-Math.sin(j*pi/8)*5.4
   for(let i=0;i<8;i++){
    l(0,i*8,fall(i),0,(i+1)*8,fall(i+1),.76,wood[7])
    let col=[green[2],gold[2],red[2],blue[3]][(s+i)%4]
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
   b(-8,-3,0,16,6,1.5,wood[4]);l(-7,0,1,5,0,22,2.3,gold[2])
   l(-7,0,2,-6,0,24,2.25,gold[1]);l(-6,0,24,6,0,23,2.1,gold[3])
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
   b(-11.6,-10.6,13,23.2,21.2,2,red[2])
   for(let i=0;i<5;i++)b(-11+i*4.7,-10.8,11,2,21.6,2.5,gold[2])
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
   b(2.75,5,12,1.32,2.4,4.8,gold[0]);b(4,5,14,1.55,2.5,1.6,gold[2])
 })
 decor('board','旅人告示牌',({b})=>{
   b(0,-13,-12,2,26,24,wood[4]);b(1.96,-12,-11,.53,24,22,blue[0])
   for(let d of sides)b(2,d*11.4-.61,-12,1.2,1.22,24,gold[0])
   for(let [y,z,w,h] of [[-9,0,6,8],[-6,-8,7,5],[1,-5,6,11],[7,-7,3,5]]){
    b(2.55,y,z,.69,w,h,cloth);b(3.25,y+1,z+h-2,.44,1.08,1.08,red[3])
    for(let j=0;j<h-3;j+=2)b(3.24,y+.6,z+j+.5,.32,w-1.51,.68,wood[6])
   }
 })
 decor('stand','谱架与手写曲谱',({b,c,l})=>{
   c(0,0,0,3.7,1.4,wood[3]);b(-.8,-.8,1,1.6,1.6,13,wood[4])
   b(-7,-.9,11,14,1.8,10,wood[4]);b(-7,0,10.4,14,3,1,wood[5])
   for(let x of [-6.45,.15]){
    b(x,.98,11.45,6.25,.5,9,cloth)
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
    b(-1.5,y,0,3,3,22,wood[3]);b(-2,y-.5,19,4,4,3,wood[5]);b(-1.1,y+.4,22,2.2,2.2,1,gold[2])
   }
   b(-2,-1.3,17,4,31.7,3,wood[5]);b(-1.6,1.7,8.4,3,25.6,9,red[1])
   for(let j=0;j<6;j++){
     let z=j%2?6.6:7.6
     b(1.4,2+j*4.19,z,.83,4.19,17-z,s%2?'#be967d':red[j%2?2:3])
     b(1.37,2+j*4.19,z,.91,4.19,1.4,s%2?'#e6d1b7':gold[1])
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
    b(x-.4,6.5,6,2.6,.8,2.5,iron[3]);b(x+.3,7.3,6.6,1,.5,1.4,ink)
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
 for(const hall of [false,true])scene(hall?'hall':'tavern',hall?'酒馆 · 演奏大厅':'酒馆 · 蓝翼吧台',{width:512,height:288,background:'#100e20'},({put,at})=>{
   let group='',seq=0
   // Both viewpoints use the same modular plan, with the west wall at X=0.
   const ox=hall?340:438,oy=10
   function p(k,x,y,z=0,r=0,s=undefined){
     return at('t_'+k,ox+x-y,oy+(x+y)/2,z,r,group,s??(seq++*11+3)%1024)
   }
   for(let j=0;j<12;j++){
     group='地板 · 第 '+(j+1)+' 排'
     for(let i=0;i<8;i++)p('floor',i*32,j*32,0,0,1+i+8*j)
     p('band',256,j*32)
   }
   group='门槛'
   for(let i=0;i<8;i++)p('band',i*32,384,0,3)
   group='酒窖护墙'
   for(let i=0;i<12;i++){
     p('wainscot',0,i*32)
     if(i%2===0)p('post',0,i*32)
   }
   p('post',0,384)
   group='炉边护墙'
   for(let i=0;i<8;i++){
     p('wainscot',(i+1)*32,0,0,1)
     if(i%2===1)p('post',(i+1)*32,0)
   }
   group='入门阶'
   for(let i=0;i<2;i++)p('floor',88+i*32,384,-2)
   p('mat',120,399,-1.9)
   // Rear dais, window-side barrels, staircase.
   const sy=hall?64:10
   group='小乐台'
   for(let x of [6,38])for(let y of [sy,sy+32,sy+64])p('stage',x,y)
   p('steps',70,sy+64,0,3);p('stageRug',44,sy+51,12.84,1)
   p('harp',23,sy+17,12.8);p('lute',23,sy+71,12.8,3)
   p('tun',16,sy+48,12.8);p('herb',16,sy+48,36.8)
   p('candles',24,sy+87,12.8)
   p('wine',47,sy+11,12.8)
   p('stand',49,sy+60,13.62);p('drum',46,sy+36,13.62)
   p('jug',46,sy+85,12.81)
   p('rail',68,sy+2,12.81,0,0)
   p('rail',68,sy+65,12.81,0,1)
   p('rail',62,sy+94,12.81,1,1)
   p('flag',5,sy+31,44,0,1)
   if(hall){
    group='后排酒桶'
    for(let y of [17,40])p('tun',19,y)
    p('herb',19,40,24);p('wine',19,16,24)
    p('wine',31,32);p('sconce',6,9,46)
   }
   group='后室楼梯'
   const stair=hall?165:110
   p('stairs',10,stair+34,0,3)
   p('door',5,stair+18,33);p('sconce',5,stair+43,45)
   p('pennants',11,stair-8,78)
   p('post',7,stair+44)
   if(!hall){
     group='后场酒窖'
     for(let y of [170,218])p('tun',17,y)
     p('herb',17,170,24);p('wine',16,219,24)
     p('tun',40,171);p('candles',40,171,24)
     p('wine',17,194,.1)
   }
   // Six casks in two bays. The end-grain caps face the bar.
   const shift=hall?30:0
   group='桶架'
   for(let y of [260+shift,322+shift]){
    p('shelf',17,y)
    for(let j of [-14,12]){
     p('keg',17,y+j,3.8)
     p('keg',17,y+j,24.8)
    }
    p('wine',15,y+(y===260+shift?-14:2),46.8)
    p('tap',28.7,y-14,33)
   }
   p('keg',17,310+shift,47.16)
   p('keg',17,336+shift,47.16)
   p('flag',29,294+shift,26,0,0)
   p('candles',18,280+shift,46.8)
   p('crate',15,261+shift,46.8)
   group='兽首与铜灯'
   Object.assign(p('dragon',5,260+shift,75),{sx:1.23,sy:1.17,sz:1.13})
   p('sconce',6,354+shift-5,66)
   p('board',5,215+shift,51);p('pennants',6,165+shift,78)
   if(!hall)p('pennants',7,281,78)
   const y0=hall?224:184
   group='吧台'
   for(let k=0;k<5;k++)p('counter',62,y0+16+k*32)
   p('counter',36,y0+10,0,1)
   for(let j of [42,106])p('runner',88,y0+j)
   for(let j of [26,54,103,131])p('seat',83,y0+j,.72)
   p('keg',37,y0+10,20);p('tap',48.64,y0+10,29)
   p('lever',61,y0+11,20)
   p('candles',61,y0+27,20)
   p('beer',65,y0+45,20)
   p('beer',58,y0+60,20)
   p('beer',62,y0+99,20)
   p('plate',64,y0+(hall?149:136),20)
   p('candles',60,y0+119,20)
   p('wine',56,y0+81,20);p('cutlery',69,y0+(hall?138:125),20,1);p('jug',44,y0+36,.1)
   if(!hall){
     group='果筐与门边储物'
     p('crate',63,336,20)
     p('tun',64,357);p('crate',64,357,24,1)
     p('tun',44,367);p('crate',39,346)
     p('herb',44,367,24);p('wine',57,377)
     p('crate',20,366);p('herb',20,376)
   }
   group='炉火与铜灯'
   p('hearth',165,5)
   p('wine',148,17,41);p('wine',157,17,41);p('herb',180,18,41)
   p('flag',92,5,39,1,1)
   p('sconce',67,5,50,1)
   group='炉边客座'
   p('teaTable',112,39)
   p('wine',112,39,14.15)
   p('seat',93,41);p('seat',131,39)
   p('tun',208,17);p('tun',209,41);p('wine',207,17,24)
   p('tun',229,26);p('wine',222,57);p('logs',186,39);p('jug',95,13)
   p('crate',235,58,0,1)
   group='圆毯与表演箱'
   const rug=hall?[117,177]:[118,96]
   Object.assign(p('rug',...rug),{sx:.824,sy:.824})
   p('box',rug[0]-10,rug[1]-15,.65)
   p('wine',rug[0]+6,rug[1]-20,.65)
   p('plate',rug[0]+8,rug[1]-9,.65);p('jug',rug[0]-15,rug[1]+4,.66)
   function table(x,y,id,r,s){
    group=id
    const U=[1,0,-1,0][r],V=[0,1,0,-1][r]
    function q(k,a,b,z=0){p(k,x+U*a-V*b,y+V*a+U*b,z+.76,r)}
    p('persian',x,y,0,r,s)
    q('table',0,0)
    q('bench',0,24);q('bench',0,-24)
    q('candles',-15,4,20.16);q('roast',0,-4,20.16)
    q('wine',-26,-9,20.16);q('beer',20,-8,20.16)
    q('plate',9,9,20.16);q('plate',-14,-9,20.16)
    q('beer',-27,8,20.16);q('beer',24,7,20.16)
    q('wine',28,-1,20.16);q('cutlery',-4,9,20.14)
    if(!s){q('teaTable',-44,-9);q('plate',-44,-9,14.15)}
   }
   table(201,hall?118:174,'炉旁长桌',0,0)
   table(182,hall?245:286,'门边宴席',hall?1:0,0);p('pack',hall?222:195,hall?266:322,.87)
   if(hall)table(176,345,'南侧小宴',0,1)
   else {
     group='南侧酒桶'
     p('tun',231,335);p('tun',234,359);p('herb',231,335,24)
   }
 })
}
