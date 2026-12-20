// The four districts use the native 1672 × 941 market as an atlas. All
// compositing is write-only: Editor can supply an opaque-origin background.
globalThis.plazaGround = function plazaGround(original,woods,smithy) {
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
  function turf(x,y,w,h,join=null){
    const tone='#a4ac42'
    const phase=random()*7,edge=[]
    for(let j=-h;j<=h;j+=2){
      const l=round(w*sqrt(1-(j/(h+.1))**2))
      edge.push([j,l+round(sin(j*.23+phase)*5+random()*6),l+round(5*cos(j*.17+phase)+random()*6)])
    }
    for(const [d,col] of [[6,'#a8744c'],[3,'#92803b'],[0,'#7f9037'],[-3,tone]]){
      for(const [j,l,r] of edge){
        // Stop the dirt lip where two patches share the same grass surface.
        const end=join&&y+j>join.top&&d>=0?Math.min(x+r,join.left):x+r
        dot(x-l,y+j+d,Math.max(0,end-(x-l)),2,col)
      }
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
  // South-facing oak seats along the north fence. The origin is the front foot line.
  function bench(c,x,y){
    c.save()
    c.translate(Math.round(x),Math.round(y))
    c.scale(2,2)
    const ink='#291a29',deep='#422432',bark='#67383a',oak='#8b4c3b',red='#a15e42'
    const amber='#c47c4b',lit='#eda966',gold='#fbd989',iron='#454152',rim='#918597'
    const bar=(u,v,w,h,color)=>{c.fillStyle=color;c.fillRect(u,v,w,h)}
    for(const [u,v,w,h] of [[-32,-8,65,10],[-36,-6,72,6],[-28,1,57,2]]){
      bar(u,v,w,h,'#30192933')
    }
    // Uprights, lower stretcher and iron shoes.
    bar(-28,-9,56,5,ink)
    bar(-26,-8,52,2,bark)
    for(const s of [-1,1]){
      const p=s*28
      bar(p-3,-31,6,25,ink)
      bar(p-2,-30,4,21,bark)
      bar(p-2,-29,1,20,red)
      bar(p-2,-30,4,1,lit)
      bar(p-4,-1,8,3,'#291b2a66')
      bar(p-3,-10,6,11,ink)
      bar(p-2,-9,4,9,bark)
      bar(p-2,-6,2,4,red)
      bar(p+1,-6,1,4,deep)
      bar(p-3,-3,6,4,ink)
      bar(p-2,-2,4,2,iron)
      bar(p-2,-2,2,1,rim)
    }
    // Two edged back slats. Leave daylight visible in the gap.
    for(const v of [-29,-23]){
      bar(-32,v,64,5,ink)
      bar(-31,v+1,62,3,oak)
      bar(-31,v+1,62,1,amber)
      bar(-30,v+1,20,1,lit)
      for(let i=0;i<5;i++){
        const u=-26+i*11+((x+3*i+v)%6)
        bar(u,v+3,4+i%4,1,bark)
        bar(u-1,v+2,2+i%3,1,red)
      }
      for(const u of [-28,28]){
        bar(u-1,v+1,2,2,deep)
        bar(u-1,v+1,1,1,gold)
      }
    }
    // Front edge widens slightly towards the viewer.
    for(let j=0;j<9;j++){
      const h=30+Math.floor(j/3),v=j-17
      bar(-h-1,v,h*2+2,1,ink)
      bar(-h,v,h*2,1,[bark,amber,red][j%3])
      if(j%3===1){
        bar(-h+3,v,18+j,1,lit)
        bar(11-j,v,7,1,lit)
      }else if(j%3===2){
        bar(-14+j,v,6,1,oak)
        bar(14-j,v,9,1,amber)
      }
    }
    bar(-33,-9,66,4,ink)
    bar(-32,-8,64,2,bark)
    bar(-32,-8,64,1,oak)
    bar(-24,-8,13,1,red)
    for(const s of [-1,1]){
      const p=s*31
      bar(p-2,-16,5,8,ink)
      bar(p-1,-15,3,6,bark)
      bar(p-1,-14,1,5,red)
      for(let i=0;i<7;i++){
        const u=s*(29+Math.floor(i/2)),v=i-21
        bar(u-3,v,6,4,ink)
        bar(u-2,v,4,3,bark)
        bar(u-2,v,4,1,red)
      }
      for(let i=0;i<7;i++){
        const u=s*(29+Math.floor(i/2)),v=i-22
        bar(u-2,v,4,1,amber)
        bar(u-2,v,1,1,lit)
      }
      bar(p-2,-16,4,1,lit)
      bar(p-2,-15,4,2,iron)
      bar(p-2,-15,2,1,rim)
      bar(p,-14,1,1,gold)
    }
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
  turf(1115,295,199,48)
  terrain(212,0,738,200,635,0,888,241,[25,0,38,54])
  oak(839,202,1.61,1)
  oak(944,154,1.24,2,true)
  oak(1210,166,1.68,0,true)
  oak(1329,205,1.38,1,true)
  verge([[779,203,'moss',1.18],[884,197,'rock',1.28],[922,204,'mushrooms',1.39],
    [975,193,'berry',1.31,true],[1019,218,'flowers',1.07],[1140,192,'moss',1.22],
    [1239,214,'rock',1.29,true],[1278,224,'berry',1.6],[1366,223,'moss',1.25]])
  fence([[766,279],[842,281],[918,269],[1000,269],[1083,269],[1165,269],[1246,269],[1320,275],[1409,260]])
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
  // Keep the farm gate and riverbank, cutting around the former smithy.
  // Continue the forest and meadow behind the two chimneys.
  dot(1516,0,648,191,'#163d42')
  turf(1887,268,288,135)
  turf(2069,305,85,138)
  turf(1663,315,99,79)
  terrain(212,0,738,200,1515,0,660,213,[20,0,25,50])
  oak(1683,214,1.52,1)
  oak(1815,182,1.24,2,true)
  oak(1978,212,1.45,0)
  oak(2085,198,1.23,1,true)
  turf(1355,303,85,44)
  cut(640,0,[[754,0],[1121,0],[1123,91],[1088,113],[1040,147],[1034,187],[1021,206],[991,203],[985,230],[969,244],[974,294],
    [981,340],[978,382],[953,392],[792,384],[776,367],[761,361],[764,350],[758,346],[757,333],[741,334],[748,312],
    [738,264],[747,220],[740,178],[770,112]])
  cut(640,0,[[1495,0],[1672,0],[1672,624],[1628,601],[1565,582],[1503,592],[1463,555],[1429,557],
    [1371,587],[1355,558],[1346,523],[1311,491],[1305,466],[1395,461],[1455,433],[1455,404],
    [1459,373],[1456,288],[1462,239],[1477,219],[1483,190],[1483,122],[1494,79]])
  oak(1714,221,1.46,0,true)
  oak(2129,183,1.23,2,true)
  verge([[1658,229,'moss',1.04],[1688,264,'young',1.4],
    [2099,212,'moss',1.32],[2100,252,'berry',1.12]])
  verge([[1598,276,'berry',1.35],[1632,297,'moss',1.72,true],[1591,309,'flowers',1.08],
    [2064,214,'berry',1.31],[2091,241,'moss',1.63],[2105,283,'flowers',1.02]])
  paintForge(c,smithy)
  verge([[1576,384,'moss',.87],[1589,396,'flowers',1.01],[1582,359,'flowers',.84]])
  for(const [x,y] of [[1592,401],[1653,426],[1696,406],[2056,443],[2074,424]])tuft(x,y)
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
  // A single row against the north rail keeps the fountain ring open.
  verge([[790,302,'berry',1.35],[814,309,'moss',.92],[854,322,'flowers',1.05],
    [1082,298,'moss',.94],[1089,320,'flowers',.86,true],[1277,312,'mushrooms',1.1],
    [1366,303,'rock',1.1],[1391,322,'moss',.86],[1372,87,'young',1.36,true],
    [1407,342,'moss',.84],[1388,345,'flowers',.73]])
  lamp(873,315,true);lamp(1298,315)
  bench(c,984,324);bench(c,1188,324)
  for(const [x,y] of [[1392,357],[1411,369],[1440,395],[1570,409],[1980,550],[2018,516],[2094,435]])grain(x,y)
  for(const [x,y] of [[810,330],[887,332],[1335,305],[1350,319],[1416,354],[1400,346]])bloom(x,y)
  oak(47,653,1.32,0,true)
  oak(74,884,1.68,1)
  fence([[98,623],[143,698],[139,774]])
  verge([[79,681,'berry',1.4],[127,706,'mushrooms',1.32],[148,743,'moss',1.03],
    [115,772,'rock',1.34],[135,804,'flowers',1.19],[25,908,'moss',1.43],[94,952,'young',1.24],[110,916,'berry',1.12,true]])
  // Join the trading post to the river lawn underneath the bank trees.
  turf(1944,857,111,123)
  turf(1891,803,243,96,{left:1841,top:877})
  turf(1924,731,175,95)

  turf(1758,735,119,75)
  turf(1654,782,64,34)
  verge([[2149,640,'young',1.31],[2077,675,'moss',1.24],[2123,683,'berry',1.24],
    [2197,620,'rock',1.15],[2119,964,'berry',1.12],[2184,949,'rock',1.01,true]])
  oak(2059,717,1.3,1,true)

  verge([[2074,714,'rock',1.27],[2032,740,'berry',1.37],
    [1989,763,'moss',1.01]])
  oak(2080,966,1.39)
  verge([[1982,924,'flowers',.97],[2071,922,'mushrooms',1.25],
    [2064,969,'moss',1.34],[1966,993,'rock',1.5],[1933,986,'berry',1.55],[1892,1018,'flowers',1.28]])
  verge([[1735,688,'berry',1.26],[1954,701,'moss',1.42],[1974,859,'flowers',1.12],
    [1934,884,'mushrooms',1.15],[1913,875,'flowers',.88],[1665,807,'flowers',.84]])
  cut(735,238,[[982,439],[1005,428],[1031,412],[1055,389],[1062,389],[1123,414],[1198,439],
    [1208,443],[1212,453],[1228,465],[1264,477],[1264,513],[1279,524],[1291,545],[1288,559],
    [1261,572],[1248,582],[1210,600],[1190,616],[1142,629],[1097,623],[1045,605],[995,593],
    [950,570],[923,558],[924,520],[963,495],[972,455]])
  // The lamp and its hanging arm have a separate silhouette.
  cut(735,238,[[899,436],[908,430],[908,413],[926,410],[930,404],[945,401],[952,413],
    [965,418],[964,444],[951,442],[952,512],[966,525],[961,561],[931,555],[930,437],
    [920,432],[929,444],[927,462],[916,468],[895,460]])
  verge([[1929,887,'moss',1.13],[1977,897,'berry',1.22],[1883,885,'flowers',.99],
    [1878,935,'flowers',.82],[2018,853,'moss',1.13]])
  // Two low fenced gardens frame the way down without closing the side lanes.
  turf(862,1310,82,112);turf(1406,1319,137,110)
  fence([[802,1301],[841,1238],[878,1235],[923,1286]])
  fence([[1284,1302],[1334,1250],[1403,1224],[1440,1247]])
  verge([[832,1314,'rock',1.44],[809,1315,'moss',1.26],[853,1275,'berry',1.24],
    [896,1294,'mushrooms',1.68],[921,1321,'flowers',1.02],[1311,1303,'moss',1.1],
    [1346,1318,'berry',1.87,true],[1412,1268,'rock',1.12],[1390,1290,'mushrooms',1.46],
    [1422,1321,'young',1.68]])
  return map
}
