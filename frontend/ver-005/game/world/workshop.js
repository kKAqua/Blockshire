// The furnace, workbench, work tables and threshold share a half-size pixel
// grid. Only the fire, hot steel and lantern pools change between frames.
globalThis.makeWorkshop=function makeWorkshop(){
  const W=576,H=380,{abs,cos,sin,round,floor,sqrt,PI}=Math
  let seed=3071,g
  const rand=n=>floor((seed=(Math.imul(1664525,seed)+1013904223)>>>0)*n/4294967296)
  const pick=a=>a[rand(a.length)]
  function layer(){
    const a=document.createElement('canvas')
    a.width=W;a.height=H
    g=a.getContext('2d');g.imageSmoothingEnabled=false
    return a
  }
  const floorArt=layer()
  const ink='#211828',deep='#362234',wood='#7e4335',oak='#a15a38',gold='#d18c42',lit='#ffcb64',sun='#fff4b9'
  const iron='#40384a',steel='#777888',light='#a3adba',silver='#d0e2da'
  function box(x,y,w,h,k){g.fillStyle=k;g.fillRect(round(x),round(y),round(w),round(h))}
  function line(x,y,u,v,k,w=1){
    const n=Math.max(abs(u-x),abs(v-y),1)
    for(let i=0;i<=n;i++)box(x+i*(u-x)/n,y+i*(v-y)/n,w,w,k)
  }
  function poly(p,k){
    const yy=p.map(a=>a[1])
    for(let y=Math.min(...yy);y<=Math.max(...yy);y++){
      const xs=[]
      p.forEach(([a,b],i)=>{
        const [x,v]=p[(i+1)%p.length]
        if((y<b)!==(y<v))xs.push(round(a+(y-b)*(x-a)/(v-b)))
      })
      xs.sort((a,b)=>a-b)
      for(let i=0;i<xs.length;i+=2)box(xs[i],y,xs[i+1]-xs[i],1,k)
    }
  }
  function oval(x,y,w,h,k){
    for(let i=-h;i<=h;i++){
      const r=round(w*sqrt(1-i*i/((h+.18)**2)))
      box(x-r,y+i,2*r+1,1,k)
    }
  }
  function glow(x,y,w,h,k){
    g.save();g.translate(x,y);g.scale(w,h)
    const f=g.createRadialGradient(0,0,0,0,0,1)
    f.addColorStop(0,k);f.addColorStop(1,k.slice(0,7)+'00')
    box(-1,-1,2,2,f);g.restore()
  }
  const shadow=(x,y,w,h)=>glow(x,y,w,h,'#100d22ec')
  function pin(x,y,col=gold){
    box(x,y,3,3,ink);box(x,y,2,2,col);box(x,y,1,1,lit)
  }
  function timber(x,y,w,h){
    box(x,y,w,h,ink);box(x+1,y+1,w-2,h-2,'#562d30')
    box(x+2,y+1,w-4,h-4,wood)
    box(x+1,y+1,w-3,1,'#c87b4c')
    for(let i=0;i<w*h/18;i++){
      const u=x+2+rand(w-5),v=y+2+rand(h-4)
      box(u,v,w>h?Math.min(x+w-u-2,2+rand(9)):1,w>h?1:Math.min(y+h-v-2,3+rand(8)),pick(['#633031','#914735','#a25839']))
    }
  }
  function block(x,y,w,h,k,b='#b79675'){
    const n=rand(3)+1
    poly([[x+1,y],[x+w-n,y],[x+w,y+n],[x+w-1,y+h-1],[x+2,y+h],[x,y+h-2],[x,y+2]],k)
    box(x+2,y,w-2-n,1,b);box(x+1,y+1,1,2,b)
    box(x+2,y+h-2,w-4,2,'#2d173542')
    for(let i=0;i<w*h/27;i++)box(x+2+rand(w-5),y+1+rand(h-3),rand(3)+1,1,pick(['#f7de9740','#271c333e']))
  }
  function post(x,y,h){
    timber(x-7,y-h,15,h);box(x-5,y-h+1,2,h-3,'#ad6040')
    for(const d of [0,h-13]){
      box(x-9,y-h+d,19,9,ink);box(x-8,y-h+d+1,17,5,iron)
      box(x-8,y-h+d+1,17,1,steel);pin(x-5,y-h+d+3);pin(x+3,y-h+d+3)
    }
    block(x-11,y-6,22,11,'#5e4b53')
  }
  function lamp(x,y,chain=0){
    for(let j=0;j<chain;j+=4){
      box(x-1,y-j-8,3,5,ink);box(x-1,y-j-7,1,2,steel)
    }
    glow(x,y,32,34,'#fa8c3299')
    oval(x,y,8,11,ink);box(x-7,y-7,15,15,ink)
    box(x-5,y-6,11,12,'#ea6b29');box(x-4,y-5,9,10,lit);box(x-3,y-3,7,7,sun)
    box(x-2,y-6,1,12,wood);box(x+3,y-6,1,12,wood)
    for(const d of [-8,7]){box(x-7,y+d,15,2,iron);box(x-6,y+d,10,1,gold)}
    pin(x-1,y-12)
  }
  function barrel(x,y,water=false){
    shadow(x+3,y,23,8)
    oval(x,y-3,13,5,ink);box(x-14,y-29,29,26,ink)
    for(let i=0;i<5;i++){
      const u=x-12+i*5
      box(u,y-28,5,26,pick([wood,'#6c3632',oak]));box(u,y-27,1,25,'#542a30')
      box(u+1,y-21,1,6+rand(7),'#c77c42')
    }
    for(const d of [7,23]){
      oval(x,y-d,14,4,ink);oval(x,y-d-1,14,3,'#585363')
      oval(x,y-d-2,13,2,wood);box(x-9,y-d,4,2,light);box(x+7,y-d+1,2,1,steel)
    }
    oval(x,y-29,14,6,ink);oval(x,y-30,13,5,gold);oval(x,y-30,11,4,water?'#275674':wood)
    if(water){box(x,y-33,7,1,'#56baca');box(x-8,y-29,6,1,silver)}
    else {line(x-7,y-32,x-3,y-27,deep);line(x,y-33,x+4,y-27,deep);pin(x+6,y-32)}
  }
  function crate(x,y,w=32){
    shadow(x+w/2,y,w,10);timber(x,y-24,w,24)
    timber(x+4,y-33,w-6,10);box(x+1,y-24,w-2,2,oak)
    for(const d of [0,w-5]){timber(x+d,y-24,5,24);pin(x+d+1,y-22);pin(x+d+1,y-5)}
    line(x+5,y-5,x+w-9,y-22,deep,4);line(x+5,y-5,x+w-9,y-22,oak,2)
  }
  function crystal(x,y,s,tilt=0){
    for(const [r,k] of [[6,ink],[4,'#376393'],[2,'#45cfd6']]){
      poly([[x-r,y],[x+tilt-r,y-s+6],[x+tilt,y-s-r+4],[x+tilt+r,y-s+5],[x+r,y-3]],k)
    }
    line(x+tilt-1,y-s+1,x-2,y-5,'#99f9ef')
    box(x+tilt-2,y-s+4,2,3,sun)
  }
  // Raised cutaway stone shell. The edges stay dark at all camera positions.
  box(0,0,W,H,'#121222')
  glow(281,185,375,234,'#512d42')
  const outline=[[13,92],[89,23],[485,23],[563,92],[563,293],[494,358],[80,358],[13,293]]
  for(const [d,k] of [[11,'#090c1a'],[7,ink],[3,'#402c39'],[0,'#63404a']])poly(outline.map(([x,y])=>[x,y+d]),k)
  // Each quarried flagstone keeps a small broken corner and a lit rim.
  const stoneFloor=['#866451','#916e5c','#8d6857','#775654','#856258','#7f5f53']
  g.save()
  g.beginPath()
  for(const [x,y] of [[27,130],[548,130],[548,284],[490,338],[86,338],[27,284]])g.lineTo(x,y)
  g.closePath();g.clip()
  for(let j=0;j<14;j++){
    for(let i=-14;i<15;i++){
      const x=288+i*38+(j%2)*19,y=132+j*16
      if(x<17||x>564||y>331)continue
      block(x-18,y,37,15,pick(stoneFloor),'#ab8165')
      if(rand(4)===0){
        const u=x-8+rand(15)
        line(u,y+1,u-3,y+5,'#513f438a');line(u-3,y+5,u,y+7,'#513f438a')
      }
    }
  }
  g.restore()
  box(81,37,414,107,'#372837')
  for(let y=43;y<143;y+=11)for(let x=73+(y%2)*11;x<490;x+=23)
    block(x,y,22,10,pick(['#59404a','#604550','#4c3846','#63454a']),'#8e6055')
  box(65,139,445,9,ink);timber(61,139,455,7)
  glow(282,145,299,48,'#29172b9c')
  for(const s of [-1,1]){
    g.save()
    if(s>0){g.translate(W,0);g.scale(-1,1)}
    poly([[13,92],[89,23],[89,144],[13,224]],ink)
    for(let x=22;x<86;x+=8){
      timber(x,109-x,8,118)
      box(x+2,120-x,1,90,'#aa5940')
    }
    for(const y of [0,105]){
      line(13,93+y,84,25+y,ink,14)
      line(16,95+y,84,30+y,wood,9)
      line(17,94+y,85,29+y,'#c1804a',2)
    }
    post(26,219,126);post(85,152,120)
    poly([[12,211],[37,210],[37,284],[95,330],[95,359],[12,292]],ink)
    for(let y=219;y<291;y+=13)block(16,y,19,12,'#604356')
    timber(12,214,22,81)
    for(let d=0;d<5;d++)block(22+d*13,286+10*d,18,18,'#5c444e')
    line(17,279,89,339,ink,11);line(19,281,89,340,wood,7);line(19,281,89,340,'#c47e50',2)
    for(const x of [20,52,82])pin(x,266+x*.84)
    g.restore()
  }
  for(const x of [90,220,262,362,415,485])post(x,144,114)
  timber(78,24,420,16)
  for(let x=90;x<490;x+=42){box(x,25,8,14,ink);box(x+1,26,6,11,iron);pin(x+2,30)}
  // Tall stained-glass window with an iron radial grille.
  function arch(x,y,w,h,k){
    oval(x,y-h,w,w,k);box(x-w,y-h,w*2+1,h,k)
  }
  for(const [r,k] of [[43,ink],[40,'#876151'],[37,deep],[34,'#356484'],[30,'#539eb2']])arch(312,128,r,42,k)
  for(const [x,y] of [[285,93],[298,101],[327,114],[337,91],[301,76],[319,59]]){
    line(x,y,x+4,y-5,'#b1eff1',2);line(x+4,y+2,x+6,y,'#92e0dc')
  }
  glow(312,83,74,73,'#4bc9e792')
  for(const d of [-24,-12,0,12,24]){
    box(311+d,89,3,37,iron);box(312+d,89,1,35,'#61778b')
    line(312,86,312+d,86-round(sqrt(34*34-d*d)),iron,2)
  }
  for(const y of [86,112]){box(277,y,71,4,deep);box(277,y,71,1,gold)}
  for(const [n,k] of [[14,ink],[12,gold],[10,'#19677c'],[6,'#83efd4']])
    poly([[312,86-n*1.3],[312+n,86],[312,86+n*1.3],[312-n,86]],k)
  timber(272,125,81,8)
  poly([[284,135],[343,135],[453,244],[355,227]],'#79dcd91a')
  poly([[301,135],[323,135],[435,254],[393,244]],'#b4f5f418')
  // Brass anvil shared with the exterior chimney pennant.
  function logo(x,y){
    const mark=['###############','###############','.###.#########.','......#######..','.......####....','.......###.....','......#####....','....#########..','...###########.']
    for(let i=0;i<mark.length;i++)for(let j=0;j<15;j++){
      if(mark[i][j]==='#')box(x+j-7,y+i-4,1,1,i<2?'#ffe292':'#dba24e')
    }
  }
  function pennant(x,y,k){
    line(x-16,y,x+15,y,ink,3);pin(x-16,y);pin(x+15,y)
    for(const [r,col] of [[14,ink],[13,gold],[11,k]]){
      poly([[x-r,y+3],[x+r,y+3],[x+r,y+26],[x,y+26+round(r*.9)],[x-r,y+26]],col)
    }
    box(x-9,y+4,3,19,'#ffffff10');box(x+7,y+4,3,23,'#240f2952')
    logo(x,y+16)
    for(const d of [-10,8])box(x+d,y-1,3,8,gold)
  }
  function sword(x,y,blade=silver){
    box(x-3,y-38,7,33,ink);box(x-2,y-37,5,30,steel)
    line(x-2,y-8,x,y-3,ink);line(x+2,y-8,x,y-3,ink)
    box(x-2,y-37,2,29,blade);box(x,y-37,1,30,light)
    box(x-2,y-47,5,11,ink);box(x-1,y-47,3,10,oak)
    box(x-8,y-40,17,5,ink);box(x-7,y-39,15,2,gold);box(x-6,y-39,5,1,lit)
    pin(x-1,y-49);pin(x-1,y-39)
  }
  function shield(x,y,k,r){
    for(const [n,col] of [[r,ink],[r-2,steel],[r-3,light],[r-5,iron],[r-6,k]]){
      oval(x,y,n,n,col)
    }
    for(let i=0;i<8;i++)pin(x+round((r-3)*sin(i*PI/4))-1,y+round((r-3)*cos(i*PI/4))-1,steel)
    box(x-2,y-r+5,5,2*r-10,'#d7a854');box(x-r+5,y-2,2*r-10,5,gold)
    oval(x,y,7,7,deep);oval(x,y-1,6,6,steel);oval(x-2,y-3,3,3,silver)
  }
  function axe(x,y){
    line(x,y-1,x+5,y-41,ink,5);line(x+1,y-2,x+6,y-40,oak,3)
    for(const s of [-1,1]){
      const shape=(w,col)=>poly([[x+5,y-35],[x+s*w+5,y-42],[x+5+s*(w+3),y-32],
        [x+5+s*w,y-24],[x+5,y-29]],col)
      shape(10,ink);shape(9,silver);shape(6,steel)
    }
    pin(x+4,y-34)
  }
  // The kiln chimney carries the same brass badge as the exterior.
  shadow(151,147,105,36)
  box(108,11,93,119,ink)
  for(let y=15;y<108;y+=11){
    let x=111
    for(const w of y%2?[21,35,29]:[32,34,19]){
      block(x,y,w-1,11,pick(['#5c515e','#51485e','#484154','#695767']),'#907675');x+=w
    }
  }
  box(102,8,103,17,ink)
  for(let i=0;i<6;i++)block(102+17*i,9,17,14,'#696177','#aa9692')
  box(105,25,97,5,ink);box(106,26,95,1,steel)
  pennant(153,31,'#462c4c')
  // Stack separate stone courses around a recessed firebox.
  for(let j=0;j<7;j++){
    const y=66+j*13,x=105-Math.min(21,j*5),w=306-2*x
    box(x,y,w,16,ink)
    let u=x+1
    for(let n=0;n<5;n++){
      const end=n===4?x+w-1:round(x+w*(n+1)/5)+rand(9)-4
      block(u,y+1,end-u-1,12,pick(['#645064','#725c65','#796767','#514659']),'#ab8472')
      u=end
    }
  }
  for(const [w,k] of [[45,ink],[36,'#742d30'],[34,'#2a1929'],[31,'#4f1b21']])arch(153,149,w,27,k)
  function voussoir(t,r){return [153+round(r*cos(t)),122-round(r*sin(t))]}
  for(let j=0;j<11;j++){
    const a=j*PI/11+.018,b=(j+1)*PI/11-.018,q=j===5?51:45
    const inner=j===5?32:35
    const corners=[voussoir(a,q),voussoir(b,q),voussoir(b,inner),voussoir(a,inner)]
    poly(corners,pick(['#88717a','#736174','#7e6867','#866c62']))
    line(...corners[0],...corners[1],'#c79b7a')
    line(...corners[2],...corners[3],'#e38949',2)
    line(...corners[1],...corners[2],iron)
  }
  for(const s of [-1,1])for(let d=0;d<2;d++){
    const u=153+(s<0?-45:35)
    block(u,122+13*d,11,12,'#805e59','#d98c53')
    box(153+s*34,122+d*13,2,12,'#eb8751')
  }
  for(let n=0;n<4;n++)block(93+n*30,149,30,10,'#775754','#cd8758')
  for(let n=0;n<71;n++){
    const dx=rand(62)-31
    oval(153+dx,145-rand(10),rand(4)+2,rand(2)+2,pick(['#bd3920','#fc541c','#fc8226','#fea32d']))
  }
  glow(153,139,112,93,'#ff662475')
  glow(153,166,93,51,'#ff912588')
  for(let d=-30;d<=30;d+=12)box(152+d,139,3,11,deep)
  box(117,142,72,3,ink);box(118,142,70,1,gold)
  // Quench rack and hand tools on the left. Finished blades and armour to the right.
  timber(37,165,49,11)
  for(let i=0;i<3;i++){
    const u=46+14*i
    box(u-2,129-i*8,5,50+i*5,ink);box(u-1,130-i*8,3,47+i*5,gold);box(u-1,137-i*8,2,30,wood)
    poly([[u-5,131-i*8],[u,115-i*8],[u+6,131-i*8]],steel)
    line(u,118-i*8,u-4,130-i*8,silver);box(u-2,131-i*8,5,2,silver)
  }
  shield(59,167,'#306577',16)
  barrel(67,203,true)
  timber(226,80,31,10);axe(234,116);crate(223,150,35);crystal(234,120,21,-6);crystal(245,120,14,4)
  for(const d of [40,107])timber(369,d,113,10)
  for(let j=0;j<3;j++)shield(385+j*36,65,['#236174','#983942','#44567b'][j],16)
  sword(381,134);sword(401,135,lit);sword(422,134);axe(442,134);sword(466,134)
  crate(442,164,32)
  barrel(424,168)
  pennant(517,97,'#33587a')
  // Hanging chain hoist and loose runs of copper cable.
  for(let j=0;j<4;j++){
    const k=j%2?'#d69e5c':'#673933'
    for(let i=0;i<=29;i++){
      const a=i*PI/15
      box(502+12*sin(a),157+15*cos(a)+j,3,3,k)
    }
  }
  box(499,140,7,8,wood);pin(501,145)
  crate(487,208);barrel(529,218)
  // Riveted angles at the eaves. Inward slants tie the cutaway
  // sidewalls into the crossbeam above each rack.
  for(const [x,d] of [[85,1],[219,1],[261,-1],[364,1],[485,-1]]){
    line(x-2,62,x+d*24-2,36,ink,7);line(x-1,62,x+d*24-1,36,wood,5)
    line(x-1,62,x+d*24-1,36,oak)
    pin(x+d*5,57)
  }
  for(const side of [0,1]){
    g.save();if(side){g.translate(W,0);g.scale(-1,1)}
    for(let j=0;j<8;j++){
      const x=22+8*j,y=86-8*j
      line(x,y+1,x+9,y-7,'#e4935a',2);line(x,y+4,x+7,y-3,'#9f5139',3)
      if(j%3===0)pin(x+2,y+2)
    }
    g.restore()
  }
  // Broad pools of reflected light keep the corners cool.
  glow(300,140,81,35,'#74cef955')
  glow(528,195,62,75,'#1f153566')
  // Heat halos on slate, cold reflections from the transom.
  for(const [x,y,r,k] of [[212,85,32,'#25143258'],[155,49,49,'#ffd77720'],
    [426,65,66,'#68b2ce20'],[313,127,46,'#71d4d72f']])glow(x,y,r,r,k)
  for(const [x,y,len] of [[76,110,48],[264,103,56],[359,104,57],[484,119,64]])lamp(x,y,len)
  // A short chain supports the square-headed counterweight.
  for(let j=0;j<11;j++){
    const y=30+5*j
    box(203,y,5,6,ink);box(204,y+1,1,3,steel);box(205,y+4,2,1,light)
  }
  oval(205,82,9,9,ink);oval(205,82,7,7,wood);oval(205,82,4,4,iron);pin(204,81)
  line(198,85,198,99,ink,2);line(211,85,211,116,ink,2)
  line(212,85,212,116,gold)
  box(194,96,10,10,ink);box(195,97,8,7,steel);box(196,97,3,7,light)
  for(let i=0;i<12;i++){
    const a=i*PI/8
    box(209+5*cos(a),116+5*sin(a),3,3,ink)
    box(209+5*cos(a),116+5*sin(a),1,1,steel)
  }
  // The carpet leads from the exterior doorway to the merchant's desk.
  for(const [d,k] of [[0,deep],[2,wood],[4,'#ad7245'],[6,'#722e38'],[10,'#903744']])
    poly([[278+d,203],[355-d,203],[326-d,323],[250+d,323]],k)
  for(let n=0;n<390;n++)box(290+rand(53)-n/14,205+n*.29,rand(5)+1,1,pick(['#5a203336','#f3764933']))
  for(let i=0;i<23;i++)for(const x of [286,347]){
    const u=x-i*1.2,v=207+i*5
    line(u-1,v,u+1,v+2,gold);line(u+1,v+2,u-1,v+4,gold)
  }
  function medallion(x,y){
    for(const [r,k] of [[25,deep],[23,gold],[21,'#812e37'],[18,'#bf6644'],[17,'#6a2938']])
      poly([[x-r,y],[x,y-r*.61],[x+r,y],[x,y+r*.61]],k)
    logo(x,y)
  }
  medallion(306,241);medallion(293,295)
  for(let i=0;i<34;i++)box(252+i*2,321,1,rand(5)+3,gold)
  // Cool ambient light falls into every join around the raised perimeter.
  const vignette=g.createRadialGradient(276,191,90,276,191,305)
  vignette.addColorStop(0,'#14102a00');vignette.addColorStop(.73,'#1010272e');vignette.addColorStop(1,'#090722a8')
  box(0,0,W,H,vignette)
  for(const x of [35,541])shadow(x,256,50,90)
  for(const [x,y,w,h] of [[313,204,121,33],[151,235,86,33],[447,233,95,34],[51,284,49,29],[513,274,46,31]])shadow(x,y,w,h)
  for(let i=0;i<80;i++){
    const x=110+rand(82),y=168+rand(75)
    box(x,y,rand(3)+1,1,pick(['#46313b','#654238','#efa34d']))
  }
  function hammer(x,y,flip=1){
    line(x,y,x+flip*12,y-10,ink,5);line(x+1,y+1,x+flip*12+1,y-9,oak,3)
    line(x+1,y,x+flip*11+1,y-9,gold)
    const u=x+flip*12
    line(u-flip*4,y-17,u+flip*4,y-8,ink,8)
    line(u-flip*4+1,y-16,u+flip*4+1,y-7,steel,6)
    line(u-flip*4+1,y-16,u+flip*4+1,y-7,light,3)
    box(u-flip*4+2,y-16,4,2,silver);pin(u+2,y-10)
  }
  function scroll(x,y){
    poly([[x-2,y+2],[x+10,y-10],[x+33,y-10],[x+24,y+3]],deep)
    poly([[x,y],[x+10,y-10],[x+32,y-10],[x+23,y+1]],'#d2a86c')
    for(let i=0;i<3;i++)box(x+8+i*2,y-3-i*2,8+rand(6),1,'#885d49')
    for(const u of [x-1,x+22]){line(u,y-1,u+10,y-11,'#a57648',4);line(u,y-1,u+10,y-11,'#f6da93',2)}
  }
  function table(x,y,w){
    for(const u of [x+4,x+w-12]){
      timber(u,y-19,9,21);box(u,y-5,9,6,ink);box(u+1,y-4,7,3,steel)
    }
    timber(x+2,y-18,w-4,11)
    poly([[x-3,y-19],[x+5,y-36],[x+w-5,y-36],[x+w+3,y-19]],ink)
    for(let i=0;i<4;i++){
      const d=6-i*2
      box(x+d,y-35+4*i,w-2*d,4,i%2?'#ad6946':'#955338')
      box(x+d,y-35+4*i,w-2*d,1,'#d08a54')
      for(let n=0;n<6;n++)box(x+7+rand(w-21),y-33+4*i,rand(8)+2,1,'#6b433453')
    }
    timber(x-3,y-20,w+6,8)
    for(const u of [x+3,x+w-10]){
      box(u,y-21,7,11,ink);box(u+1,y-20,5,9,iron);box(u+1,y-20,1,8,steel);pin(u+2,y-18)
    }
  }
  const counterArt=layer()
  table(247,211,133)
  for(let j=0;j<9;j++)timber(257+j*12,198,13,15)
  timber(252,209,124,4)
  box(284,179,56,34,deep);box(285,179,54,33,'#315664');box(286,179,52,32,'#2b6b72')
  for(const x of [287,335]){
    box(x,180,2,33,gold);box(x-1,180,1,33,lit)
  }
  box(287,190,50,3,'#65a799');box(287,193,50,2,'#234550')
  box(287,208,50,2,gold)
  for(let i=0;i<13;i++)box(287+4*i,211,2,3+rand(3),gold)
  for(const [r,k] of [[14,deep],[12,gold],[10,'#2e354a']])
    poly([[312,200-r],[312+r+2,200],[312,200+r],[310-r,200]],k)
  logo(312,198)
  scroll(255,188)
  for(let j=0;j<4;j++){
    oval(277+j*2,186-j,4,2,deep);oval(277+j*2,185-j,3,1,lit)
  }
  // A brass call bell and a small apprentice's mallet.
  hammer(340,185)
  oval(369,186,9,3,ink);oval(369,184,7,3,gold);oval(369,181,5,6,wood)
  oval(368,180,4,5,gold);box(366,178,2,3,sun);pin(368,174)
  const anvilArt=layer()
  oval(147,241,52,13,'#23142565')
  // Charred stump, iron shoes, wedge and polished anvil face.
  const logColors=['#66312d','#874433','#4c2c30','#a35d38']
  oval(142,240,27,9,ink);box(115,213,55,27,ink)
  for(let x=117;x<168;x+=4){
    const h=round(32-((x-142)/12)**2)
    box(x,213,4,h,pick(logColors));box(x,214,1,h-1,'#441f2a')
  }
  for(let y of [224,235]){
    for(let j=-26;j<=26;j++){
      const a=round(5*sqrt(1-j*j/676))
      box(142+j,y+a-5,1,6,ink);box(142+j,y+a-4,1,4,j<-16||j>11?iron:'#575066')
      box(142+j,y+a-4,1,1,steel)
    }
    box(120,y-1,6,1,light);pin(129,y);pin(158,y)
  }
  for(const [r,k] of [[28,ink],[26,oak],[23,'#bd7744'],[21,oak],[16,'#d28c4c']])oval(142,212,r,round(r*.36),k)
  poly([[119,215],[119,208],[130,204],[131,197],[112,194],[99,186],[98,182],[119,182],
    [120,177],[167,177],[170,187],[166,196],[154,198],[154,205],[164,210],[164,215]],ink)
  poly([[122,212],[125,208],[134,206],[133,194],[116,193],[102,185],[120,186],[123,181],
    [167,181],[165,193],[152,196],[151,206],[160,211],[161,212]],iron)
  box(122,184,42,8,'#596078')
  poly([[101,183],[122,183],[125,178],[166,178],[163,185],[121,185],[119,189]],'#96a8b6')
  line(102,183,122,184,silver);box(124,178,42,2,silver)
  box(121,185,41,2,light);box(124,187,3,5,steel)
  line(134,197,134,205,light);line(134,205,124,209,steel,2);box(123,209,35,2,'#6b7089')
  pin(143,189);box(127,180,13,2,'#eafffa')
  for(let n=0;n<46;n++){
    const x=128+rand(33),y=179+rand(12)
    box(x,y,1+rand(3),1,'#e6fbff3a')
  }
  line(124,186,128,186,silver);line(140,207,152,207,steel)
  // Ember-hot billet and tongs.
  box(142,176,18,4,'#d34020');box(144,176,16,2,'#ffe45e')
  line(160,176,183,183,ink,3);line(160,179,183,172,ink,3)
  line(160,176,183,183,steel);line(160,179,183,172,light);pin(168,176)
  glow(150,179,21,12,'#fc67277d')
  barrel(92,251,true)
  for(const [x,y] of [[94,220],[87,222],[98,223]])box(x,y,3,1,'#8be2dc')
  glow(136,213,41,43,'#ef6f1c28')
  crate(171,244,30);hammer(174,215)
  for(let j=0;j<3;j++){
    const x=178+rand(20),y=244+rand(10)
    oval(x,y,5,3,ink);oval(x,y-1,4,2,steel);box(x-1,y-3,3,2,light)
  }
  const workArt=layer()
  oval(449,241,60,13,'#22162765')
  table(400,246,94)
  for(const [x,h,t] of [[411,15,-5],[418,24,0],[427,16,4],[423,11,5]])crystal(x,219,h,t)
  glow(418,205,34,27,'#45dded75')
  scroll(442,225)
  hammer(451,216)
  crate(475,254,30)
  for(let n=0;n<12;n++){
    const x=479+rand(20),y=218+rand(6)
    oval(x,y,6,4,deep);oval(x-1,y-1,4,3,steel);box(x-3,y-3,4,1,light)
  }
  crystal(484,219,14,3)
  const apron=layer()
  for(const x of [22,540]){
    for(let i=0;i<6;i++)block(x,211+i*12,14,11,pick(['#59485b','#524059']),'#a18677')
    timber(x-4,217,16,74)
    for(const y of [220,273]){
      box(x-4,y,17,7,ink);box(x-3,y+1,15,5,iron);pin(x+3,y+2)
    }
  }
  // The two heavy beams stop at the threshold. The south steps project
  // into the cutaway, outside the walkable rectangle.
  for(const x of [88,321]){
    box(x,329,168,28,ink)
    for(let j=0;j<6;j++)block(x+28*j,341,27,13,'#584251','#897478')
    timber(x,327,168,14)
    for(const d of [6,68,126,154]){
      box(x+d,328,7,12,ink);box(x+d+1,329,5,10,iron);pin(x+d+2,330)
    }
  }
  for(let i=0;i<4;i++){
    const x=255-i*3,y=329+9*i,w=66+i*6
    box(x-1,y,w+2,11,ink)
    box(x,y,w,9,'#573f47')
    block(x,y,w/2-1,6,'#926f5e','#d8a672');block(x+w/2,y,w/2,6,'#886558','#d8a672')
  }
  for(const x of [247,329]){
    post(x,350,32);lamp(x,309)
    glow(x,310,52,40,'#fdac4142')
  }
  for(let i=0;i<8;i++){
    const x=84+rand(39),y=304+rand(13)
    oval(x,y,7,5,ink);oval(x,y-1,6,4,iron);box(x-3,y-4,5,2,steel)
  }
  crate(49,276,32);barrel(98,305)
  crate(111,313,40);crate(132,329)
  for(const [x,h,d] of [[142,17,-6],[149,23,3],[154,13,4]])crystal(x,294,h,d)
  glow(147,285,29,25,'#49cdef56')
  crate(425,330,35)
  for(const [x,y] of [[431,293],[446,293],[438,287]]){
    poly([[x,y],[x+4,y-5],[x+15,y-5],[x+12,y+1]],steel)
    box(x,y,12,4,iron);box(x,y,12,1,silver);box(x+6,y-4,5,1,light)
  }
  barrel(471,321);barrel(490,295)
  for(const [x,y] of [[495,283],[510,282],[525,279],[501,271],[517,269],[508,260]]){
    line(x-5,y-4,x+4,y-13,ink,12);line(x-4,y-4,x+4,y-12,wood,10)
    oval(x,y,7,6,ink);oval(x,y-1,5,5,gold);oval(x,y-1,3,3,oak);box(x,y-2,2,2,gold)
  }
  for(const x of [24,552])lamp(x,226)
  // Paper thin highlights on the tops of the wooden threshold.
  line(256,329,320,329,lit)
  for(const x of [170,392]){
    box(x-11,332,23,14,ink);box(x-10,333,21,12,iron)
    for(const d of [-8,6]){pin(x+d,334);pin(x+d,341)}
    poly([[x,333],[x+5,339],[x,345],[x-5,339]],gold)
    poly([[x,335],[x+3,339],[x,343],[x-3,339]],'#54c8b7')
  }
  glow(288,348,65,30,'#ffa8504f')
  // Coordinates used by tap routing and free movement, evaluated at the soles.
  function can(x,y){
    x/=2;y/=2
    if(!Number.isFinite(x+y)||x<46||x>530||y<165||y>334)return false
    if(y>320)return abs(x-288)<29
    if(x<92&&y<213||x>477&&y<224||x>406&&y<178)return false
    if(x<90&&y>263||x<168&&y>296||x>413&&y>299||x>482&&y>260)return false
    // A narrow passage remains open behind the central workbench.
    if(x>234&&x<391&&y>174&&y<217)return false
    if(x>72&&x<207&&y>205&&y<256)return false
    if(x>393&&x<511&&y>208&&y<258)return false
    return true
  }
  // Cache the stepped animation on its own transparent sheet. Walking
  // and camera updates never rerasterise any of the static scenery.
  const fireArt=layer()
  let lastFrame=-1
  function fire(t){
    const f=floor(t*9)
    if(f===lastFrame)return
    lastFrame=f
    g.clearRect(0,0,W,H)
    const pulse=.88+.08*sin(f*.7)+.03*sin(f*2.1)
    glow(153,136,78,71,'#ff9b1a52')
    for(let j=0;j<9;j++){
      const x=127+j*6
      const h=round((8+24*sin((j+1)*PI/10))*(.79+.21*sin(f*.67+j*5)))
      const a=round(sin(f*.8+j)*4)
      for(const [w,l,col] of [[7,1,'#e33b20'],[6,.79,'#ff761a'],[4,.6,'#ffba2d'],[3,.38,'#fff381']]){
        const y=140-round(h*l)
        poly([[x-w,140],[x-w,137],[x-w+2,round(.42*y+80)],[x+a-2,y+4],[x+a,y],
          [x+a+1,y+6],[x+w-1,round(.63*y+52)],[x+w,135],[x+w,140]],col)
      }
    }
    g.globalAlpha=pulse
    glow(154,136,48,32,'#ffa20092');glow(153,167,96,45,'#f46a1f57')
    for(let i=0;i<19;i++){
      const age=(i*7+f)%23
      const x=round(153+sin(i*8.9)*24+4*sin(f*.4+i))
      box(x,135-age*2,1,age<12?3:1,age<8?'#fff8b0':'#ffb641')
    }
    for(let j=0;j<11;j++){
      const a=(j*37+f)%66
      const u=300+round(23*cos(j*5.8)+a*.36),v=80+round(1.06*a)
      if(a>3&&a<58)box(u,v,j%3?1:2,1,'#fff6cb9c')
    }
    for(const x of [247,329])glow(x,309,37,39,'#ff941a43')
    // Dissipating steam over the quench bucket.
    for(let j=0;j<6;j++){
      const age=(f+j*4)%23
      if(age>19)continue
      g.globalAlpha=(20-age)*.016
      box(90+round(3*sin(j+age*.19)),218-age,2+round(age*.22),2,'#dfffee')
    }
    g.globalAlpha=1
  }
  // Crop transparent margins before scaling. Only the foreground workbench
  // nearest the player fades when its silhouette would obscure their head.
  const layers=[
    [211,counterArt,238,153,150,66],
    [244,anvilArt,62,148,164,114],
    [247,workArt,370,162,162,114],
    [328,apron,0,180,W,200]
  ]
  function draw(c,t,drawHero,reduced,heroY=560,heroX=576){
    c.save()
    c.imageSmoothingEnabled=false
    c.drawImage(floorArt,0,0,W*2,H*2)
    fire(reduced?0:t)
    c.drawImage(fireArt,52,62,318,168,104,124,636,336)
    c.drawImage(fireArt,202,267,168,87,404,534,336,174)
    let shown=false
    for(const [z,art,x,y,w,h] of layers){
      if(!shown&&heroY<z*2){drawHero();shown=true}
      let alpha=1
      if(shown&&art===anvilArt&&heroY>362)alpha=1-.54*Math.min(1,(heroY-362)/26,Math.max(0,(115-abs(heroX-277))/22))
      if(shown&&art===workArt&&heroY>378)alpha=1-.45*Math.min(1,(heroY-378)/28,Math.max(0,(125-abs(heroX-898))/20))
      c.globalAlpha=alpha
      c.drawImage(art,x,y,w,h,2*x,2*y,2*w,2*h)
      c.globalAlpha=1
    }
    if(!shown)drawHero()
    c.restore()
  }
  return {width:W*2,height:H*2,spawn:[576,560],exit:[576,668],can,draw}
}
