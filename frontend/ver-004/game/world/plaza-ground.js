// The four districts use the native 1672 × 941 market as an atlas. All
// compositing is write-only: Editor can supply an opaque-origin background.
globalThis.plazaGround = function plazaGround(original,woods) {
  function canvas(w,h){
    const el=document.createElement('canvas')
    el.width=w;el.height=h
    el.getContext('2d').imageSmoothingEnabled=false
    return el
  }
  const map=canvas(2312,1325)
  let c=map.getContext('2d'),seed=731
  const {round,sin,cos,sqrt,abs,PI}=Math
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const pick=list=>list[Math.floor(random()*list.length)]
  const dot=(x,y,w,h,color)=>{
    c.fillStyle=color
    c.fillRect(round(x),round(y),w,h)
  }
  function oval(x,y,w,h,col){
    for(let i=-h;i<=h;i+=2){
      const dx=round(w*sqrt(1-(i/(h+.45))**2))
      dot(x-dx,y+i,2*dx,2,col)
    }
  }
  function cut(dx,dy,outline,flip=false){
    c.save()
    c.translate(dx,dy)
    if(flip)c.scale(-1,1)
    c.beginPath()
    for(const [x,y] of outline)c.lineTo(x,y)
    c.closePath()
    c.clip()
    c.drawImage(original,0,0,1672,941)
    c.restore()
  }
  function tuft(x,y,dark=false){
    const shade=dark?'#245045':'#778e35',light=dark?'#568238':'#a8b342'
    dot(x-5,y,11,3,shade);dot(x-4,y-4,3,5,shade);dot(x+3,y-6,2,6,shade)
    dot(x-1,y-7,3,8,light);dot(x+3,y-3,3,4,light)
    dot(x-2,y-6,2,3,dark?'#8da43a':'#d0cd60')
  }
  function bloom(x,y,gold=false){
    oval(x,y+4,9,4,'#30523677')
    for(const [u,v] of [[-5,0],[0,-4],[5,0],[0,4]]){
      dot(x+u-3,y+v-2,6,6,gold?'#e88029':'#cac990')
      dot(x+u-2,y+v-3,5,5,gold?'#ffd960':'#fffce3')
    }
    dot(x-3,y-2,6,5,'#ce7025');dot(x-2,y-3,4,3,'#ffbc35')
  }
  // Imprecise grass margins and darker undercuts tie the paving into the turf.
  function turf(x,y,w,h,tone='#a4ac42'){
    const phase=random()*7,edge=[]
    for(let j=-h;j<=h;j+=2){
      const l=round(w*sqrt(1-(j/(h+.1))**2))
      edge.push([j,l+round(sin(j*.23+phase)*5+random()*6),l+round(5*cos(j*.17+phase)+random()*6)])
    }
    for(const [d,col] of [[6,'#a8744c'],[3,'#92803b'],[0,'#7f9037'],[-3,tone]]){
      for(const [j,l,r] of edge)dot(x-l,y+j+d,l+r,2,col)
    }
    for(let i=0;i<w*h/59;i++){
      const a=random()*PI*2,r=sqrt(random()),u=x+cos(a)*w*r,v=y+sin(a)*h*r
      const tint=pick(['#838f345e','#c5c55c8c','#bfbe545d','#6e923a55','#cfd26168'])
      dot(u-4,v,9,4,tint);dot(u-2,v-2,4,3,tint)
      if(random()<.1)tuft(u,v)
    }
    for(let a=0;a<6.28;a+=.038){
      const u=x+w*cos(a),v=y+h*sin(a)
      if(random()<.28)tuft(u,v+2)
      else if(random()<.55)dot(u-1,v,4,3,pick(['#898e38','#b3b844','#8c9c3f']))
    }
  }
  // Leaf fans, from the deep blue forest understorey to sunlit hedge tips.
  const greens=['#0e2331','#123048','#0e414a','#02505a','#06605b','#0a7360',
    '#1b8253','#46903e','#799e33','#afbb32','#d1d352']
  function fan(x,y,r,k){
    const rot=random()*PI
    const petals=[]
    for(let n=0;n<8;n++){
      const a=n*PI/4+rot,w=round((.25+random()*.13)*r)
      petals.push([round(x+.57*r*cos(a)),round(y+.48*r*sin(a)),w,round(.86*w)])
    }
    for(const [d,dy,level] of [[2,2,Math.max(0,k-4)],[0,2,k-1],[0,0,k]]){
      oval(x,y+dy,round(r*.61),round(r*.52),greens[level])
      for(const [u,v,w,h] of petals)oval(u,v+dy,w+d,h+d,greens[level+(d===0&&v<y-2?1:0)])
    }
    dot(x-3,y,6,3,greens[k-1])
  }
  function shrub(x,y,r,k=5,berries=false){
    oval(x,y,r,round(.27*r),'#2e4c35a8')
    const s=round(r*.63)
    fan(x,y-r*.45,r,2)
    for(const d of [-1,1])fan(x+d*r*.53,y-r*.53,s,k-2)
    fan(x-2,y-r*.91,round(r*.8),k)
    fan(x+r*.33,y-r*.55,round(r*.47),k-1)
    if(berries)for(const [dx,dy] of [[.28,1.3],[.5,.62],[-.45,.82],[-.27,.65]]){
      const u=x+r*dx,v=y-r*dy
      oval(u,v+1,6,6,'#5a2633');oval(u,v,5,5,'#c53336')
      dot(u-3,v-3,6,3,'#f46939');dot(u-2,v-4,3,2,'#ffd381')
    }
    for(let i=0;i<4;i++)tuft(x+(random()-.5)*r*1.7,y+random()*6,true)
  }
  function stones(x,y,mirror=false){
    oval(x,y+1,42,9,'#41402b7a')
    cut(x+(mirror?802:-802),y-321,[[760,307],[766,305],[769,296],[777,288],[788,287],[798,292],[808,298],
      [818,293],[827,293],[838,300],[842,312],[837,320],[824,323],[810,320],[798,322],[782,320],[769,317]],mirror)
    tuft(x-15,y+2,true);tuft(x+26,y+3)
  }
  function lamp(x,y,flip=false){
    oval(x,y+1,24,9,'#3d462f8a')
    cut(x+(flip?550:-550),y-850,[[540,848],[540,756],[537,755],[530,752],[529,742],[533,738],[540,738],
      [540,727],[546,723],[552,723],[559,727],[559,737],[567,735],[573,738],[583,739],[589,744],
      [589,753],[582,756],[583,760],[593,765],[594,787],[584,795],[576,795],[565,788],[565,765],
      [574,760],[574,755],[564,755],[561,761],[559,762],[559,848],[550,854]],flip)
    tuft(x-10,y+3,true);tuft(x+12,y-2,true)
  }
  function planter(x,y,flip=false){
    oval(x,y-3,44,12,'#39263056')
    cut(x+(flip?320:-320),y-558,[[277,551],[276,529],[280,526],[281,515],[294,512],[297,505],[307,500],
      [315,508],[328,506],[337,510],[348,509],[357,514],[361,523],[362,548],[352,564],[335,562],[302,557]],flip)
    tuft(x-34,y-2);tuft(x+29,y+3)
  }
  // The rail caps follow the same two vanishing directions as the gate.
  function fence(points){
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i]
      for(let n=x;n<=u;n+=2){
        const h=round((y+(v-y)*(n-x)/(u-x))*.5)*2
        dot(n,h,2,9,'#42302945')
        for(const o of [16,40]){
          dot(n,h-o-8,2,17,'#291b29');dot(n,h-o-6,2,12,'#522f31')
          dot(n,h-o-6,2,8,'#774339');dot(n,h-o-6,2,2,'#b67247')
          if(random()<.32)dot(n,h-o-2,2,2,'#663738')
        }
      }
    }
    for(const [x,y] of points){
      oval(x,y,18,6,'#32233169')
      dot(x-10,y-53,21,55,'#291a29');dot(x-8,y-53,17,53,'#512c30')
      dot(x-8,y-51,8,49,'#7c483a');dot(x-8,y-52,2,46,'#9b5e46')
      oval(x,y-53,11,6,'#2a1a2b');oval(x,y-54,9,4,'#bd8051')
      dot(x-4,y-55,6,3,'#915038')
      for(const d of [17,40]){dot(x-5,y-d,4,5,'#301e2c');dot(x-5,y-d,3,2,'#bc9873')}
      tuft(x-9,y);tuft(x+7,y+1,true)
    }
  }
  // Slatted oak, a brass sprout inlay and forged shoes on the village pixel grid.
  // Anchor is the ground between the feet, independent of the viewing direction.
  function bench(c,x,y,flip=false){
    c.save()
    c.translate(Math.round(x),Math.round(y))
    c.scale(flip?-2:2,2)
    const box=(u,v,w,h,col)=>{c.fillStyle=col;c.fillRect(u,v,w,h)}
    const ink='#271927',deep='#402532',bark='#63383a',oak='#915143',warm='#b7734e',sun='#e9a660'
    const brass='#d59946',glint='#ffe394',iron='#454151',steel='#888195'
    const grade=i=>Math.floor(i/3)
    for(let u=-32;u<=30;u++){
      const d=Math.round(Math.min(6,Math.max(-8,u/3-.85))),r=Math.floor(Math.min((u+33)*1.4,(31-u)*1.3,9))
      if(!r)continue
      box(u,d+2-r,1,r*2,'#35183338')
      if(r>2)box(u,d+1-r,1,r*2-4,'#35183348')
    }
    for(let i=0;i<43;i++){
      const j=grade(i)
      box(i-24,j-11,1,4,ink)
      box(i-24,j-10,1,2,deep)
    }
    function leg(u,v,h){
      box(u-3,v,7,2,'#24152c5c')
      box(u-2,v-h,5,h+1,ink)
      box(u-1,v-h+1,3,h-1,bark)
      box(u-1,v-h+1,1,h-2,oak)
      box(u+1,v-h+1,1,h-1,deep)
      box(u-2,v-3,5,3,ink)
      box(u-1,v-2,3,2,iron)
      box(u-1,v-2,1,1,steel)
    }
    for(const [u,v] of [[-14,-10],[26,3]]){
      leg(u,v,22)
      box(u-1,v-21,3,1,sun)
      box(u,v-20,2,1,warm)
    }
    for(const [u,v] of [[-26,-3],[13,10]])leg(u,v,9)
    for(let j=0;j<7;j++){
      box(27-2*j,j-7,3,5,ink)
      box(27-2*j,j-6,2,2,deep)
    }
    for(let i=0;i<46;i++){
      const u=i-30,v=grade(i)-13
      box(u,v,1,5,ink)
      box(u,v+1,1,3,i&&i<45?bark:ink)
      if(i&&i<45)box(u,v+1,1,1,i%13<7?oak:warm)
    }
    // Project the seat and its seams onto the two axes of the street.
    for(let u=-30;u<30;u++)for(let v=-21;v<3;v++){
      const z=u+16, d=3*(v+20)-z, l=5*z+2*d
      if(l<0||l>225||d<0||d>35)continue
      const n=d%12
      box(u,v,1,1,l<6||l>219||d<2?ink:n<2?bark:n<4?oak:n>9?'#cf8d58':(l+d)%43<9?'#a45f44':warm)
    }
    for(let i=0;i<48;i++){
      const u=i-18,v=grade(i)-30
      box(u,v,1,10,ink)
      if(i===0||i===47)continue
      box(u,v+1,1,1,i%17<12?sun:warm)
      box(u,v+2,1,3,oak)
      box(u,v+2,1,1,warm)
      box(u,v+4,1,1,i%13<8?bark:oak)
      box(u,v+6,1,1,warm)
      box(u,v+7,1,2,bark)
      if(i%15<5)box(u,v+7,1,1,oak)
      if(i===4||i===43)for(const j of [2,6]){
        box(u-1,v+j,2,2,deep)
        box(u-1,v+j,1,1,glint)
      }
    }
    for(const [u,v] of [[-27,-13],[14,1]]){
      box(u-2,v-5,5,9,ink)
      box(u-1,v-3,3,6,bark)
      box(u-1,v-3,1,6,oak)
      box(u,v,1,1,glint)
      for(let j=0;j<7;j++)box(u-3+j*2,v-j-5,5,5,ink)
      for(let j=0;j<7;j++){
        box(u-2+j*2,v-j-4,3,3,j%3===0?bark:oak)
        box(u-2+j*2,v-j-4,3,2,warm)
        box(u-2+j*2,v-j-4,2,1,j%4===3?warm:sun)
      }
      box(u-1,v-4,3,3,iron)
      box(u-1,v-4,3,1,steel)
      box(u,v-3,1,1,glint)
    }
    const crest=['..ooooo..','.oyyyyyo.','oyooopppo','oyppoggdo','obggddobo','oboodoobo','.obbgobo.','..obbbo..','...ooo...']
    const colors={o:deep,y:glint,b:brass,p:'#c7ed67',g:'#a7c848',d:'#3b7146'}
    crest.forEach((row,j)=>[...row].forEach((k,i)=>{if(k!=='.')box(i+2,j-22,1,1,colors[k])}))
    c.restore()
  }
  // Broken courses of worn sandstone follow the basin in perspective.
  // Small chips and shadow seams are baked rather than redrawn every tick.
  function paver(x,y,r,bright=false){
    const h=round(r*.48),skew=pick([-1,1]),base=pick(['#b18b62','#c29765','#c49a6d','#c59e75','#c59d71'])
    const side=bright?'#97684f':'#a8714c'
    const face=bright?pick(['#c69e78','#bc946a','#c9a676','#c39e77','#cfaa80']):base
    for(let j=h;j>=-h;j-=2){
      const w=round(r-abs(j)*.82-random()*1.6)
      const u=x-w+round(j*skew*.35),v=y+j
      dot(u,v+2,2*w,bright?4:3,side)
    }
    for(let j=-h;j<=h;j+=2){
      const w=round(r-abs(j)*.85-random()*1.3)
      const u=x-w+round(j*skew*.35),v=y+j
      dot(u,v,2*w,2,face)
      if(j<0)dot(u,v,bright?4:2,2,bright?'#e2bf8a':'#cda773')
      if(j===-h)dot(u+2,v,w,2,'#edc88a82')
    }
    if(r>=12)for(let j=0;j<4;j++)dot(x+(random()-.5)*r,y+random()*h-3,3,2,pick(['#a872474f','#fff4b330']))
  }
  function grain(x,y){
    const r=pick([2,3,4,5,6,7]),h=Math.ceil(r*.51)
    oval(x,y+2,r,h,'#ad754b')
    oval(x,y,r,h,pick(['#c38d50','#c49352','#cb9353','#b77c4a']))
    if(r>4)dot(x-r-5,y+1,4,3,'#aa734e')
  }
  function path(x,y,u,v,n){
    for(let i=0;i<n;i++){
      const a=(i+.45)/n,l=x+(u-x)*a+(random()-.5)*22,t=y+(v-y)*a+(random()-.5)*14
      paver(l,t,pick([9,12,14,17,19,22]))
      if(random()<.66)paver(l+pick([22,-20]),t+13,8)
      grain(l+random()*75-32,t+random()*48-22)
    }
  }
  dot(0,0,map.width,map.height,'#b68356')
  for(let i=0;i<1650;i++){
    const x=round(random()*2200),y=round(315+random()*1020)
    oval(x,y,14+round(random()*28),4+round(random()*9),pick(['#964c340a','#eaa3550d','#e9a64d0e']))
    if(random()<.31)grain(x,y)
  }
  for(const [x,y,u,v,n] of [
    [814,675,440,600,11],[428,600,206,545,6],[389,644,435,958,12],[815,728,443,982,14],
    [909,559,639,514,7],[790,474,933,553,5],[1285,486,1480,362,8],
    [1433,591,1687,518,7],[1660,519,2039,451,11],[1398,800,1660,841,8],
    [1680,877,1710,1029,7],[1272,864,1497,1137,11],[1204,883,1074,1326,17],
    [962,850,608,1137,14],[597,1194,952,1117,11],[1168,1070,1018,1104,5],
    [903,613,761,624,5],[778,816,855,755,3]
  ])path(x,y,u,v,n)
  for(const [r,h,count] of [[318,179,59],[287,160,54]]){
    for(let i=0;i<count;i++){
      const a=i*PI*2/count+(h===160?.053:0)
      const x=1156+cos(a)*r+random()*4,y=680+sin(a)*h+random()*3
      if(random()<.11){grain(x,y);continue}
      paver(x,y,pick([13,15,17,18,19,20]),true)
      if(random()<.27)grain(x+17,y+7)
    }
  }
  // North woodland, the tree line west of the tavern and the long east
  // bank use the very same terrain and cutouts as the stone bridge.
  const grove=woods&&globalThis.forestTrail?.woodland?.(woods,false,random)
  function terrain(sx,sy,w,h,x,y,dw,dh,fade){
    if(!woods)return
    const stamp=canvas(dw,dh),d=stamp.getContext('2d')
    d.drawImage(woods,sx,sy,w,h,0,0,dw,dh)
    d.globalCompositeOperation='destination-in'
    for(const [i,n] of fade.entries())if(n){
      const [x0,y0,x1,y1]=[[0,0,n,0],[0,0,0,n],[dw,0,dw-n,0],[0,dh,0,dh-n]][i]
      const g=d.createLinearGradient(x0,y0,x1,y1)
      g.addColorStop(0,'#0000');g.addColorStop(1,'#000')
      d.fillStyle=g;d.fillRect(0,0,dw,dh)
    }
    c.drawImage(stamp,x,y)
  }
  function patch(x,y,key,k=1,flip=false){
    if(!grove){
      if(key==='rock')stones(x,y,flip)
      else if(key==='flowers')bloom(x,y)
      else shrub(x,y,round(27*k),key==='moss'?6:4,key==='berry')
      return
    }
    if(key!=='flowers')oval(x,y,round(24*k),round(6*k),'#1c333c50')
    grove.place(c,grove[key],x,y,k,flip)
  }
  function oak(x,y,k,kind=0,flip=false){
    if(grove)grove.tree(c,x,y,k,kind,flip)
    else shrub(x,y,round(52*k),4)
  }
  function verge(plants){
    for(const p of plants)patch(...p)
  }
  seed=393
  dot(685,0,841,229,'#163d42')
  turf(1105,220,448,97)
  turf(912,270,165,82)
  turf(1274,264,156,75)
  terrain(212,0,738,200,635,0,888,241,[25,0,38,54])
  oak(839,202,1.61,1)
  oak(944,154,1.24,2,true)
  oak(1210,166,1.68,0,true)
  oak(1329,205,1.38,1,true)
  verge([[779,203,'moss',1.18],[884,197,'rock',1.28],[922,204,'mushrooms',1.39],
    [975,193,'berry',1.31,true],[1019,218,'flowers',1.07],[1140,192,'moss',1.22],
    [1239,214,'rock',1.29,true],[1278,224,'berry',1.6],[1366,223,'moss',1.25]])
  fence([[766,279],[847,300],[919,289],[1005,254],[1082,245],[1162,265],[1236,294],[1320,280],[1409,260]])
  // The west spur widens around an old oak and narrows into the market.
  turf(15,642,145,117)
  turf(12,807,181,164)
  terrain(0,319,201,530,0,479,177,496,[0,60,45,35])
  // Stagger the bend of the stream instead of stacking short strips of rapids.
  turf(2093,799,165,223)
  turf(2022,944,143,99)
  dot(2134,572,178,446,'#087682')
  terrain(1239,91,297,479,1986,550,326,511,[40,59,0,58])
  // The tavern, its porch and the lane below the steps.
  cut(0,0,[[0,0],[732,0],[707,63],[737,121],[756,172],[779,202],[788,255],[782,294],[805,313],
    [818,342],[844,376],[831,422],[758,481],[688,540],[578,584],[538,607],
    [450,606],[380,586],[303,573],[211,550],[167,531],[114,518],[79,521],[0,539]])
  // Gate, smithy and river bridge. The striped awning belongs to the separate
  // player market, so follow the bottom of the workshop deck closely.
  // Restore grass on the workshop apron before the larger furnace is placed.
  turf(1799,399,188,58)
  turf(1950,402,74,29)
  turf(1933,443,48,33)
  turf(1355,303,85,44)
  cut(640,0,[[754,0],[1672,0],[1672,624],[1628,601],[1565,582],[1503,592],[1463,555],[1429,557],
    [1371,587],[1355,558],[1346,523],[1311,491],[1305,466],[1260,462],[1239,449],[1211,438],
    [1188,428],[1150,416],[1127,409],[1094,398],[1056,389],[1021,375],[995,380],[953,392],[792,384],[776,367],[761,361],[764,350],[758,346],[757,333],[741,334],[748,312],
    [738,264],[747,220],[740,178],[770,112]])
  if(globalThis.paintForge)paintForge(c,original)
  // The greengrocer and the wagon preserve their original footprint.
  turf(45,965,110,49)
  turf(164,952,66,32)
  cut(0,384,[[0,539],[41,533],[81,542],[96,549],[110,535],[161,534],[187,558],[256,569],[340,571],[380,580],[399,597],[435,629],
    [514,619],[564,667],[592,711],[757,722],[783,762],[813,835],[774,877],[773,941],[0,941]])
  cut(640,384,[[794,941],[806,864],[777,816],[797,774],[906,707],[995,664],[1059,657],
    [1111,654],[1154,651],[1228,624],[1284,596],[1341,592],[1438,552],[1541,536],[1576,553],[1600,569],[1615,578],[1642,594],[1654,611],
    [1672,621],[1672,941]])
  // Feather the two river bends into the longer section of whitewater.
  function bend(sx,sy,dx,dy,w,h,mask){
    const stamp=canvas(w,h),d=stamp.getContext('2d')
    d.drawImage(original,sx,sy,w,h,0,0,w,h)
    d.globalCompositeOperation='destination-in'
    const g=d.createLinearGradient(0,0,0,h)
    for(const [y,a] of mask)g.addColorStop(y,'rgba(0,0,0,'+a+')')
    d.fillStyle=g;d.fillRect(0,0,w,h)
    c.drawImage(stamp,dx,dy)
  }
  bend(1512,544,2152,544,160,143,[[0,1],[.39,1],[.7,1],[1,0]])
  bend(1480,489,2120,873,192,147,[[0,0],[.26,0],[.44,1],[1,1]])
  seed=93421
  // Match both ends of the existing fence with plants of different depths.
  verge([[790,302,'berry',1.35],[814,309,'moss',.92],[854,322,'flowers',1.05],
    [980,283,'moss',.92],[1014,279,'rock',1.03,true],[1053,278,'mushrooms',1.16],
    [1162,288,'flowers',1.07,true],[1220,303,'berry',.89],[1242,321,'moss',.93,true],
    [1366,303,'rock',1.1],[1391,322,'moss',.86]])
  verge([[1372,87,'young',1.36,true],[1407,342,'moss',.84],[1388,345,'flowers',.73],
    [1683,410,'moss',.9],[1819,432,'berry',1.15],[1875,449,'moss',1.1],
    [1910,463,'flowers',.92],[1960,494,'moss',.82],[2021,549,'moss',.9]])
  for(const [x,y] of [[1392,357],[1411,369],[1440,395],[1935,482],[1980,550],[1988,516],[1973,503],[1648,417]])grain(x,y)
  for(const [x,y] of [[1416,354],[1400,346],[1929,468],[1643,415],[1844,441],[1954,478]])bloom(x,y)
  lamp(899,322);lamp(1294,322)
  planter(950,317)
  stones(1117,277)
  for(const [x,y] of [[810,330],[873,331],[916,339],[933,346],[1175,312],[1335,305],[1350,319]])bloom(x,y)
  oak(47,653,1.32,0,true)
  oak(74,884,1.68,1)
  fence([[98,623],[143,698],[139,774]])
  verge([[79,681,'berry',1.4],[127,706,'mushrooms',1.32],[148,743,'moss',1.03],
    [115,772,'rock',1.34],[135,804,'flowers',1.19],[25,908,'moss',1.43],[94,952,'young',1.24],[110,916,'berry',1.12,true]])
  verge([[2149,640,'young',1.31],[2077,675,'moss',1.24],[2123,683,'berry',1.24],
    [2197,620,'rock',1.15],[2119,964,'berry',1.12],[2184,949,'rock',1.01,true]])
  oak(2059,717,1.3,1,true)

  verge([[2074,714,'rock',1.27],[2032,740,'berry',1.37],
    [1989,763,'moss',1.01]])
  oak(2031,958,1.45)
  verge([[1982,924,'flowers',.97],[2071,922,'mushrooms',1.25],
    [2064,969,'moss',1.34],[1966,993,'rock',1.5],[1933,986,'berry',1.55],[1892,1018,'flowers',1.28]])
  // Player market moved down and slightly west. Preserve the hanging sign,
  // counter, crates and ledger, with a new verge behind the detached awning.
  turf(1707,741,188,80)
  turf(1694,675,178,65)
  // Blend the bin into the market lawn without reseeding other decorations.
  const marketSeed=seed
  turf(1524,726,63,32)
  seed=marketSeed
  verge([[1614,659,'berry',1.2],[1827,685,'moss',1.4],[1866,751,'flowers',1.1]])
  cut(605,182,[[981,446],[1003,429],[1031,420],[1057,395],[1088,404],[1121,414],[1164,428],
    [1180,432],[1196,439],[1225,452],[1256,473],[1268,514],[1296,538],[1296,569],[1270,592],
    [1197,620],[1161,640],[1104,634],[1045,621],[1005,601],[960,588],[924,558],[921,528],
    [931,515],[949,508],[971,503]])
  // The lamp and its hanging arm have a separate silhouette.
  cut(605,182,[[899,436],[908,430],[908,413],[926,410],[930,404],[945,401],[952,413],
    [965,418],[964,444],[951,442],[952,512],[966,525],[961,561],[931,555],[930,437],
    [920,432],[929,444],[927,462],[916,468],[895,460]])
  // Two low fenced gardens frame the way down without closing the side lanes.
  turf(862,1310,82,112);turf(1406,1319,137,110)
  fence([[802,1301],[841,1238],[878,1235],[923,1286]])
  fence([[1284,1302],[1334,1250],[1403,1224],[1440,1247]])
  verge([[832,1314,'rock',1.44],[809,1315,'moss',1.26],[853,1275,'berry',1.24],
    [896,1294,'mushrooms',1.68],[921,1321,'flowers',1.02],[1311,1303,'moss',1.1],
    [1346,1318,'berry',1.87,true],[1412,1268,'rock',1.12],[1390,1290,'mushrooms',1.46],
    [1422,1321,'young',1.68]])
  // Each planted island has one ground layer and one occluding layer.
  function terrace(x,y,west){
    const side=west?-1:1
    turf(x,y,west?144:141,west?58:54)
    oval(x,y+3,101,30,'#72683d54')
    for(let j=-2;j<=2;j++)paver(x+26*j,y+19+side*j*6,16,true)
    const art=canvas(340,226),ground=c
    c=art.getContext('2d')
    c.translate(170-x,160-y)
    const point=(u,v)=>[x+u*side,y+v]
    patch(...point(50,-24),'moss',1.38,west)
    patch(...point(-70,-10),'berry',1.36,!west)
    lamp(...point(93,-18),west)
    bench(c,x,y+3,west)
    planter(...point(91,17),west)
    patch(...point(-97,21),west?'rock':'moss',1.04,west)
    patch(...point(-82,26),'flowers',.99,!west)
    for(const [u,v] of [[-58,26],[-45,40],[-26,34],[59,31],[76,37]])bloom(...point(u,v),!west&&v>35)
    c=ground
    return {art,x,y}
  }
  // Two extra sellers around the produce stand. Each awning and counter
  // is baked once. Only the vendor between those layers needs animation.
  function stall(x,y,paint,id,u,v,face,key){
    const layer=front=>{
      const art=canvas(280,286),d=art.getContext('2d')
      d.translate(140-x,227-y)
      paint(d,original,front)
      return art
    }
    return {x,y,top:227,art:layer(false),front:layer(true),vendor:{id,u,v,face,key}}
  }
  map.foreground=[terrace(640,825,true),terrace(1490,966,false)]
  turf(224,832,133,53)
  turf(686,1085,113,69)
  verge([[204,798,'berry',1.37],[328,815,'moss',.87],[346,838,'flowers',.89],
    [768,1061,'moss',1.27],[751,1139,'flowers',.87],[601,1092,'moss',.87]])
  for(const [x,y] of [[158,869],[165,859],[332,868],[755,1144],[770,1132],[598,1111]])bloom(x,y)
  map.foreground.push(stall(240,834,herbBooth,1,240,810,'right','herbs'),
    stall(684,1104,bakerBooth,4,664,1071,'left','baker'))
  map.foreground.sort((a,b)=>a.y-b.y)
  return map
}
// West florist. Cache the striped tent and the planters separately so the
// keeper can turn and idle in the gap between the canopy and the counter.
globalThis.herbBooth=function(c,original,front){
  c.save()
  c.translate(240,644)
  c.scale(2,2)
  c.imageSmoothingEnabled=false
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const ink='#271c2a',shade='#412736',grain='#60333c',oak='#865044',cedar='#a1664b',warm='#c4824e',light='#ebae66',gold='#f6cf75'
  const {round,abs,sqrt}=Math
  function oval(x,y,w,h,col){
    for(let j=-h;j<=h;j++){
      const r=round(w*sqrt(1-j*j/(h+.3)**2))
      box(x-r,y+j,2*r+1,1,col)
    }
  }
  let seed=1779
  const rand=n=>(seed=Math.imul(seed,1664525)+1013904223>>>0)%n
  function post(x,y,h){
    box(x-3,y,7,h,ink)
    box(x-2,y+1,5,h-2,grain)
    box(x-1,y+1,2,h-2,oak)
    box(x-2,y+1,1,h-3,cedar)
    for(let i=0;i<6;i++)box(x-1+rand(3),y+2+rand(h-8),1,rand(5)+1,grain)
    box(x-3,y+h-8,7,4,ink)
    box(x-2,y+h-7,5,2,'#5b5261')
    box(x-1,y+h-7,1,1,'#ccb885')
  }
  function leaf(x,y,side,k){
    const dark=k?'#215444':'#34452d',mid=k?'#28805a':'#64892e',hi=k?'#64b44e':'#acbf42'
    box(x-1,y,3,3,dark)
    box(x+side-1,y-1,3,3,mid)
    box(x+side*2-1,y-2,3,2,mid)
    box(x+side*2,y-2,2,1,hi)
    box(x+side,y-1,1,1,hi)
  }
  function daisy(x,y,pink=false){
    const petal=pink?'#ff9087':'#fff2bf',low=pink?'#b13c65':'#c29472'
    box(x-1,y-2,3,6,low);box(x-3,y,7,2,low)
    box(x-1,y-3,3,5,petal);box(x-3,y-1,7,2,petal)
    box(x-1,y-2,1,1,'#fff3e3');box(x-1,y,3,2,'#c26628');box(x-1,y-1,2,2,'#ffbf35')
  }
  if(!front){
    oval(0,101,54,12,'#2a182f36')
    oval(1,99,49,10,'#34162640')
    box(-38,37,76,59,ink)
    for(let x=-37;x<37;x+=6){
      box(x,42,5,52,shade)
      box(x,54,1,37,grain)
    }
    for(const x of [-35,35])post(x,30,70)
    box(-40,37,81,11,ink)
    box(-39,37,79,9,oak)
    box(-39,45,79,2,grain)
    for(const s of [-1,1])for(let j=0;j<14;j++){
      const x=s*(20+j)
      box(x,j+46,1,7,ink);box(x,j+47,1,5,grain);box(x,j+48,1,2,cedar)
    }
    // Stripes roll over the ridge and end in a deep scalloped hem.
    const teal=['#124044','#1a6361','#26897b','#39aa95','#6ac5a0','#addfa9']
    const flax=['#774a42','#ab7860','#d2a884','#ebcea3','#f7dda8','#fff4c7']
    for(let x=-45;x<=45;x++){
      const n=abs(x),s=x>0?1:-1,v=n/45
      const hi=round(2+v*4+v*v*8),lo=round(28+v*14+v*v*5)
      const tail=n===45?4:round(3+5*sqrt(1-(((n+5)%10-4.5)/5)**2))
      const end=lo+tail
      box(x,hi,1,end-hi+1,ink)
      if(n>44)continue
      for(let y=hi+2;y<end;y++){
        const r=(y-hi)/(lo-hi)
        const t=(n+.5)/(1-Math.max(0,1-r)*.22*(1-v))
        const p=Math.floor(t/10+.5)%2===0?teal:flax
        const b=y>lo?2:y===lo?5:r<.14?2:r<.21||r>.85?4:3
        box(x,y,1,1,p[Math.max(0,b-(s===1?1:0)-(rand(58)===1?1:0))])
      }
    }
    for(const s of [-1,1]){
      oval(s*40,14,3,4,ink);oval(s*40,14,2,3,oak);oval(s*40-1,13,1,1,light)
      for(let j=0;j<15;j++){
        const y=27+round(j/3)
        box(s*j,y,1,4,grain)
      }
    }
    // Hand-painted shop medallion.
    oval(0,34,13,12,ink);oval(0,33,12,11,grain);oval(0,32,11,10,light)
    oval(0,33,10,9,shade);oval(0,33,9,8,oak)
    box(-1,32,2,8,'#99b351')
    leaf(-1,38,-1,false);leaf(1,38,1,true)
    for(const [x,y] of [[-4,31],[4,31],[0,27],[-2,34],[2,34]])oval(x,y,2,2,'#f9e4b5')
    oval(0,31,2,2,'#bf7134');oval(0,30,2,1,gold)
    for(const [x,y] of [[-11,33],[10,33]])box(x,y,2,2,gold)
    // The original lantern retains the plaza's ironwork and orange core.
    box(-29,46,2,9,ink)
    box(-29,47,1,3,warm)
    c.save();c.translate(-28,61)
    c.beginPath()
    for(const [u,v] of [[0,-13],[-2,-12],[-2,-9],[-7,-6],[-7,7],[-3,9],[0,11],[6,8],[7,-6],[2,-9],[2,-13]])c.lineTo(u,v)
    c.closePath();c.clip()
    c.drawImage(original,264,418,28,46,-7,-12,14,23)
    c.restore()
    for(const x of [17,26,32]){
      const y=48+rand(7)
      box(x,46,1,y-45,warm)
      for(let i=0;i<9;i++)leaf(x+rand(5)-2,y+2+rand(7),i%2?1:-1,i%3)
      box(x-2,y+1,5,1,gold)
    }
    c.restore()
    return
  }
  function crate(x,y,w,h){
    box(x,y,w,h,ink)
    for(let i=1;i<w-1;i++){
      box(x+i,y+1,1,h-2,i%6?oak:shade)
      if(i%6===1)box(x+i,y+1,1,h-2,cedar)
      if(rand(3)===0)box(x+i,y+rand(h-6)+2,1,3,grain)
    }
    for(const v of [y,y+h-5]){
      box(x,v,w,5,ink);box(x+1,v+1,w-2,3,grain)
      box(x+1,v+1,w-2,2,cedar);box(x+2,v+1,w-5,1,warm)
      for(const u of [x+2,x+w-4]){
        box(u,v+2,2,2,shade);box(u,v+2,1,1,gold)
      }
    }
  }
  function pot(x,y,r,lavender){
    oval(x,y+1,r,2,'#25132766')
    for(let j=0;j<=r;j++){
      const w=round(.68*r+.27*j)
      box(x-w,y-j,2*w+1,1,ink)
      if(!j)continue
      box(x-w+1,y-j,2*w-1,1,'#803f39');box(x-w+2,y-j,w,1,'#bc6241')
      box(x-w+3,y-j,2,1,'#dc8651')
    }
    oval(x,y-r,r+1,3,shade);oval(x,y-r-1,r+1,2,'#df8e53');oval(x,y-r-1,r-1,1,grain)
    for(let j=0;j<14;j++)leaf(x+rand(2*r-4)-r+2,y-r-rand(6)-1,j%2?1:-1,j%3)
    for(const u of [-5,1,5]){
      const v=y-r-7-rand(5)
      if(lavender){
        box(x+u,v-5,1,10,'#879740')
        for(let i=0;i<7;i++){
          box(x+u+(i%2),v-i,3,2,'#682c67')
          box(x+u+(i%2),v-i,2,1,i<4?'#ae60ad':i%2?'#f3b8d7':'#d98bcd')
        }
      }else daisy(x+u,v,u>0)
    }
  }
  crate(-37,83,74,22)
  box(-38,78,77,8,ink);box(-37,79,75,5,cedar)
  box(-37,83,75,1,light)
  for(let i=0;i<14;i++)box(rand(68)-35,79+rand(3),2+rand(4),1,oak)
  // A folded cloth, with a gold border and stitched leaves.
  box(-10,79,21,22,shade);box(-9,79,19,21,'#1e6960')
  box(-9,79,19,5,'#38a58a')
  for(const x of [-8,8])box(x,79,1,20,gold)
  box(-8,97,17,1,light)
  for(let x=-8;x<=8;x+=3)box(x,100,1,2,gold)
  daisy(0,90)
  pot(-20,83,7,true)
  pot(23,83,8,false)
  crate(-52,88,24,17)
  pot(-42,90,8,false);pot(-31,109,9,true)
  crate(28,91,25,15)
  pot(43,92,9,true);pot(29,109,8,false)
  for(const [x,y] of [[-46,102],[-42,104],[-44,107],[43,104],[40,102]]){
    leaf(x,y,-1,true);leaf(x+1,y,1,false)
  }
  daisy(-44,103);daisy(42,101,true)
  c.restore()
}
// The market baker. The counter and trays sit above the moving shopkeeper.
globalThis.bakerBooth=function(c,original,front){
  c.save()
  c.translate(573,922)
  const outline='#321e2a',dark='#4b2930',wood='#7a4534',light='#b27749',gold='#ffd271'
  const dot=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
  function stroke(points,col,w=2){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.stroke()
  }
  function poly(points,fill,line=outline,w=2){
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath();c.fillStyle=fill;c.fill()
    if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke()}
  }
  // Borrow individual props from the neighbouring greengrocer and wagon.
  function cut(x,y,s,points){
    const us=points.map(p=>p[0]),vs=points.map(p=>p[1]),u=Math.min(...us),v=Math.min(...vs)
    const w=Math.max(...us)-u,h=Math.max(...vs)-v
    c.save();c.translate(x,y);c.scale(s,s);c.beginPath()
    for(const [a,b] of points)c.lineTo(a-u,b-v)
    c.closePath();c.clip();c.drawImage(original,u,v,w,h,0,0,w,h);c.restore()
  }
  function post(x,y,h){
    dot(x-2,y-1,14,h+3,outline);dot(x,y,10,h,dark)
    dot(x+1,y,5,h,wood);dot(x,y+4,2,h-9,'#975938')
    dot(x+4,y+9,1,16,'#ab7146');dot(x+1,y+h-31,4,2,light)
    for(const d of [6,h-12]){
      dot(x-2,y+d,14,6,outline);dot(x-1,y+d+1,12,3,'#635064');dot(x,y+d+1,4,2,'#af8573')
    }
  }
  const loaf=(x,y,k=1)=>{
    c.save();c.translate(x,y);c.scale(k,k)
    poly([[-14,-1],[-10,-7],[-4,-9],[7,-8],[13,-4],[14,2],[10,6],[-6,6],[-13,4]],'#a15429',dark)
    poly([[-13,-2],[-8,-7],[2,-8],[10,-6],[12,0],[6,3],[-8,3]],'#e99634',null)
    for(const i of [-8,-2,4]){
      stroke([[i,-5],[i+3,-1],[i+3,2]],'#b56328',3)
      dot(i-1,-6,3,3,'#fff2ab');dot(i+1,-4,2,3,gold)
    }
    c.restore()
  }
  if(!front){
    poly([[7,155],[44,125],[178,142],[219,180],[213,196],[151,225],[45,209],[17,191]],'#44233355',null)
    poly([[26,60],[195,46],[200,160],[154,187],[24,158]],'#45242c')
    // Shelves, joists, darker transverse boards under the gable.
    for(let i=0;i<7;i++){
      const x=30+i*20
      dot(x,68,18,88,i%2?'#5d3331':'#563035');dot(x,87,2,50,wood)
    }
    for(const j of [80,117,137]){
      stroke([[25,j],[158,j+25],[200,j+7]],outline,10)
      stroke([[25,j-1],[158,j+24],[200,j+6]],wood,6)
      stroke([[25,j-4],[158,j+21],[200,j+3]],light,1)
    }
    for(const x of [41,55,130,145]){
      const y=108+Math.round(x*.17)
      dot(x-1,y-18,13,19,outline);dot(x+2,y-22,8,4,outline)
      dot(x,y-15,11,13,x>110?'#976131':'#802d35')
      dot(x+1,y-17,8,4,'#e69843');dot(x+1,y-4,6,2,'#c07846')
      dot(x,y-19,10,3,'#e8c080');dot(x+1,y-14,3,5,gold)
    }
    post(187,51,115);post(158,65,119);post(17,48,100)
    poly([[163,83],[192,37],[216,75],[216,81],[165,92]],wood)
    stroke([[165,84],[214,75]],'#ba8659')
    stroke([[166,79],[193,43],[214,73]],dark,4)
    // The valance descends in the same perspective as the trays.
    const edge=(i,j)=>[22+18*i-Math.round(24*(j/26)**1.6)+26,14+Math.round(3*i+j*1.85+Math.sin(j/9)*5)]
    for(let i=0;i<8;i++){
      const [x,y]=edge(i,26),j=i%2
      poly([[x,y-3],[x+18,y],[x+18,y+14],[x+14,y+19],[x+8,y+19],[x+3,y+16],[x,y+11]],j?'#c49567':'#a34a27')
      stroke([[x+2,y+7],[x+13,y+9],[x+16,y+8]],j?'#e6b974':'#dc8b34',2)
      dot(x+5,y+10,3,3,j?'#ffdd93':'#ffbb4f')
      for(let a=0;a<26;a++){
        const [u,v]=edge(i,a),[l,t]=edge(i,a+1)
        const palette=j?['#f8e1a7','#d0ac7a','#ecd197','#ffedb0']:['#fabd51','#bd6228','#d57a2b','#ffb03d']
        poly([[u,v],[u+18,v+3],[l+18,t+4],[l,t+1]],palette[a<2?0:a<5?1:a<25?2:3],null)
        if(!j)dot(l+1,t,2,2,'#eda14280')
        if(a===15+i&&i%3===0)dot(l+5,t,6,2,'#9c643850')
      }
      stroke([edge(i,0),edge(i+1,0)],outline,3)
      stroke([edge(i,26),edge(i+1,26)],j?'#fff4cc':'#ffcc65')
    }
    for(const i of [0,8])stroke([0,2,5,11,17,21,26].map(a=>edge(i,a)),outline,3)
    stroke([[192,38],[216,72]],outline,6);stroke([[192,38],[216,72]],'#a76133',3)
    stroke([[189,66],[193,71],[198,63]],'#e1a249',2)
    dot(192,60,2,13,gold)
    for(const [x,y] of [[188,64],[195,61],[191,56]])dot(x,y,3,5,gold)
    // Painted wooden loaf sign on a short bracket.
    stroke([[2,42],[38,46]],outline,8);stroke([[3,41],[38,45]],light,3)
    for(const i of [7,31])stroke([[i,42],[i,59]],dark,3)
    poly([[1,60],[6,54],[34,58],[39,64],[39,78],[34,82],[5,78],[1,74]],wood)
    stroke([[3,60],[7,56],[32,60]],'#d09d62')
    loaf(20,68,.88)
    // A sparrow on the high end of the canvas.
    const bird=['   xxx','  xcccx',' xwcxccx','gbcccccxx','   xwbbccxxxx','   xwwwbbbcx','    xwwwxxx','     xxx','     g g']
    const hues={x:outline,w:'#fff1c6',c:'#915035',b:'#c17d48',g:'#ffbd43'}
    bird.forEach((row,y)=>[...row].forEach((ch,x)=>{if(hues[ch])dot(137+x*2,13+y*2,2,2,hues[ch])}))
    cut(169,93,.75,[[1064,680],[1070,673],[1073,673],[1074,665],[1080,668],[1079,675],[1090,680],[1090,703],[1077,711],[1064,705]])
  }else{
    // Worn planks and iron corners of the shop counter.
    poly([[35,136],[57,124],[167,144],[167,192],[145,212],[35,190]],wood)
    poly([[35,136],[145,157],[145,211],[35,190]],'#7b4333')
    poly([[145,157],[167,144],[167,192],[145,212]],'#512c2c')
    for(let i=0;i<9;i++){
      const x=36+i*12,y=139+i*2.3
      dot(x,y,2,46,dark);dot(x+2,y+4,2,41,light)
      dot(x+6,y+25+i%3*4,2,9,'#935332')
    }
    for(const a of [0,34]){
      stroke([[35,150+a],[145,171+a],[167,154+a]],outline,10)
      stroke([[35,149+a],[145,170+a],[167,153+a]],'#945332',6)
      stroke([[35,146+a],[145,167+a],[167,150+a]],light,2)
      for(let i=0;i<4;i++)dot(39+i*34,148+a+i*6.5,3,3,dark)
    }
    poly([[35,136],[57,124],[167,144],[145,158]],'#b47948')
    // Draped tea cloth and pennants.
    poly([[72,145],[104,151],[104,185],[90,194],[72,182]],'#994035')
    stroke([[75,174],[89,184],[102,178]],gold)
    stroke([[75,151],[90,154],[101,156]],'#cc6a43')
    for(const x of [79,86,93])stroke([[x,164],[x+5,170],[x,176]],gold,2)
    for(const [x,y,col] of [[46,149,'#006564'],[112,162,'#17636a'],[133,165,'#cc7529']])
      poly([[x,y],[x+13,y+3],[x+6,y+18]],col,dark,1)
    // Barrel of grain and linen flour sacks.
    cut(5,101,.78,[[377,713],[381,703],[385,703],[389,712],[394,693],[399,706],[405,695],[413,694],[416,704],[425,699],[427,711],[439,709],[448,720],[439,729],[445,737],[441,746],[446,793],[431,812],[397,809],[396,791],[396,767],[399,758],[391,749],[383,749]])
    poly([[17,148],[26,151],[45,151],[53,148],[51,185],[41,190],[27,189],[19,184]],wood)
    for(let j=0;j<5;j++){
      const x=20+j*7
      dot(x,151,2,32,dark)
      dot(x+2,153,2,28,j<3?light:'#61373a')
    }
    for(const y of [150,179]){
      stroke([[18,y],[27,y+4],[41,y+4],[52,y]],dark,7)
      stroke([[18,y-1],[27,y+3],[41,y+3],[52,y-1]],'#655368',4)
      dot(24,y,11,2,'#af8a7b')
      dot(27,y,5,2,'#eee0ac')
    }
    cut(158,145,.91,[[442,749],[451,742],[466,744],[477,752],[472,765],[483,780],[489,798],[467,811],[442,807],[444,784],[449,769]])
    cut(128,175,.9,[[211,815],[220,807],[238,809],[244,816],[241,843],[234,849],[200,841],[205,825]])
    for(const [x,y] of [[52,130],[81,139],[66,129],[62,140],[87,144]])loaf(x,y,.88)
    stroke([[42,140],[92,150],[104,141]],dark,9)
    stroke([[42,138],[92,148],[104,139]],'#e8b766',4)
    for(let i=0;i<10;i++)dot(45+i*5,139+i,2,4,'#9c5931')
    for(const [x,y,t] of [[115,144,0],[138,147,1],[125,154,1],[145,157,0]]){
      poly([[x-7,y-18],[x-5,y-3],[x+4,y],[x+9,y-3],[x+9,y-15],[x+4,y-20]],'#ad4b1e')
      dot(x-4,y-13,12,10,'#df8220');dot(x-3,y-7,9,3,'#ffbe33')
      dot(x-4,y-13,3,6,'#ffe980');dot(x+2,y-12,3,3,'#ffe980')
      dot(x-7,y-20,16,6,dark);dot(x-6,y-19,14,4,t?'#de5041':'#c18045')
      dot(x-4,y-20,10,2,t?'#fc9660':'#f5d5a1')
    }
  }
  c.restore()
}
