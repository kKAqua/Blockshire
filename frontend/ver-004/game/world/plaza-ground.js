// The four districts use the native 1672 × 941 market as an atlas. All
// compositing is write-only: Editor can supply an opaque-origin background.
globalThis.plazaGround = function plazaGround(original,woods,smithy,quarter) {
  function canvas(w,h){
    const el=document.createElement('canvas')
    el.width=w;el.height=h
    el.getContext('2d').imageSmoothingEnabled=false
    return el
  }
  const map=canvas(4040,2720)
  let c=map.getContext('2d'),seed=731
  c.save();c.translate(864,640)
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
  // Reuse the exact two boards and post from the smithy yard. Keep a real
  // gap between the rails. The slope follows each run, but posts stay upright.
  function fence(points){
    const posts=[points[0]]
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i]
      const count=Math.max(1,round(Math.hypot(u-x,v-y)/69))
      for(let j=1;j<=count;j++)posts.push([round(x+(u-x)*j/count),round(y+(v-y)*j/count)])
    }
    for(let i=1;i<posts.length;i++){
      const [x,y]=posts[i-1],[u,v]=posts[i]
      for(let n=x;n<u;n+=2){
        const h=round((y+(v-y)*(n-x)/(u-x))*.5)*2
        const s=410+Math.floor((n-x)*40/(u-x))
        dot(n,h,2,6,'#43283033')
        c.drawImage(smithy,s,711,2,11,n,h-26,2,9)
        c.drawImage(smithy,s,724,2,11,n,h-14,2,9)
      }
    }
    for(const [x,y] of posts){
      oval(x,y,14,4,'#36233850')
      c.save()
      c.translate(x-9,y-35)
      c.scale(.82,.82)
      c.clip(new Path2D('M0 5L6 0H14L22 5V37L17 43H7L0 34Z'))
      c.drawImage(smithy,94,574,22,43,0,0,22,43)
      c.restore()
      tuft(x-6,y+1,true)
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

  // Staggered courses of local flagstone. A slab is a small stepped polygon
  // with a shadowed lower face and chips cut away from its upper corners.
  function slab(x,y,w,h){
    const face=pick(['#bf9b78','#cba87f','#bea07e','#c4a17d','#d0ae86','#b99777'])
    const l=round(x-w/2),t=round(y-h/2)
    const corner=pick([2,4,6]),end=pick([2,4,6])
    for(let j=0;j<h;j+=2){
      const a=Math.max(0,corner-j,j-h+6),b=Math.max(0,end-j,j-h+corner)
      dot(l+a,t+j+2,w-a-b,3,'#a07153')
      dot(l+a,t+j,w-a-b,2,face)
      if(!j)dot(l+a,t+j,w-a-b,2,'#f6d69774')
      else if(a>0||j<h/2)dot(l+a,t+j,2,2,'#e9c99399')
      if(j>=h-2)dot(l+a,t+j,w-a-b,2,'#a87d5d8a')
    }
    for(let j=0;j<4;j++)dot(l+5+random()*(w-11),t+3+random()*(h-7),pick([2,4,6]),2,pick(['#99795a5e','#fff4b330']))
    if(random()<.14){
      const u=round(x)+3
      dot(u,t,4,3,'#9b7458');dot(u-2,t+3,3,2,'#ac8463');dot(u-4,t+5,2,2,'#ac8463')
    }
  }
  function grain(x,y){
    const r=pick([2,3,4,5,6,7]),h=Math.ceil(r*.51)
    oval(x,y+2,r,h,'#ad754b')
    oval(x,y,r,h,pick(['#c38d50','#c49352','#cb9353','#b77c4a']))
    if(r>4)dot(x-r-5,y+1,4,3,'#aa734e')
  }
  // Grid the ground plane, then clip the paving to each curved lane.
  const laid=new Set()
  function lane(points,width,density){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    for(let row=Math.floor((Math.min(...ys)-width)/19);row*19<Math.max(...ys)+width;row++){
      for(let col=Math.floor((Math.min(...xs)-2*width)/37);col*37<Math.max(...xs)+2*width;col++){
        const x=col*37+(row%2)*18,y=row*19
        let d=Infinity
        for(let i=1;i<points.length;i++){
          const [u,v]=points[i-1],a=points[i][0]-u,b=1.7*(points[i][1]-v)
          const s=Math.max(0,Math.min(1,((x-u)*a+(y-v)*1.7*b)/(a*a+b*b)))
          d=Math.min(d,Math.hypot(x-u-s*a,1.7*(y-v)-s*b))
        }
        if(d>width*1.95||laid.has(y*4096+x))continue
        if(random()<density*Math.min(1,2.7-d/width*1.45)){
          laid.add(y*4096+x)
          slab(x+pick([-1,0,1]),y, pick([22,26,30,32,34,34]),pick([12,14,14,16]))
        }else if(random()<.25)grain(x,y)
      }
    }
  }
  dot(-864,-640,map.width,map.height,'#173e40')
  dot(0,0,2312,1496,'#b68356')
  dot(-560,421,565,278,'#b68356')
  dot(2310,413,338,165,'#b68356')
  dot(948,1470,326,356,'#b68356')
  for(let i=0;i<2010;i++){
    const x=round(random()*2200),y=round(315+random()*1210)
    oval(x,y,14+round(random()*28),4+round(random()*9),pick(['#964c340a','#eaa3550d','#e9a64d0e']))
    if(random()<.31)grain(x,y)
  }
  const ring=[]
  for(let i=0;i<=56;i++){
    const a=i*PI/28
    ring.push([1156+319*cos(a),680+184*sin(a)])
  }
  lane(ring,34,.83)
  turf(1156,680,251,143)
  for(let i=0;i<53;i++){
    const a=i*2*PI/53
    if(random()<.45)patchRing(1156+242*cos(a),680+139*sin(a))
  }
  function patchRing(x,y){
    for(let j=0;j<3;j++){
      const u=x+random()*18-9,v=y+random()*7-4
      dot(u-3,v,7,3,'#ffffcd');dot(u-1,v-2,3,6,'#ffffef');dot(u-1,v,3,2,'#eda231')
    }
  }
  lane([[1310,509],[1384,414],[1419,348]],34,.78)
  lane([[1466,617],[1612,583],[1721,614],[1867,662],[1963,636],[2050,537],[2112,472]],28,.66)
  lane([[1398,812],[1555,887],[1722,958],[1800,972]],32,.63)
  lane([[1292,868],[1467,1091],[1608,1172]],29,.51)
  lane([[1156,891],[1132,1076],[1060,1327],[1093,1492],[1153,1627],[1115,1797]],34,.68)
  lane([[741,1224],[717,1336],[900,1371],[1040,1373],[1332,1357],[1519,1313]],29,.51)
  lane([[865,769],[611,857],[412,970]],30,.61)
  lane([[424,690],[391,802],[410,951]],25,.46)
  lane([[951,841],[771,1048],[600,1146]],27,.45)
  lane([[947,517],[829,420],[685,503],[581,611]],28,.52)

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
  // One continuous rail with two equal bays. Its east return meets the gatepost.
  verge([[895,212,'young',1.24],[1002,214,'young',1.43],[938,215,'berry',1.21],[1107,211,'young',1.16]])
  turf(762,243,102,63)
  turf(1549,221,87,128)
  verge([[711,231,'berry',1.36],[763,215,'young',1.28],[1503,232,'young',1.35]])

  // Stagger the bend of the stream instead of stacking short strips of rapids.
  turf(2093,799,165,223)
  turf(2022,944,143,99)
  dot(2134,572,178,446,'#087682')
  terrain(1239,91,297,479,1986,550,326,511,[40,59,0,58])
  // The tavern, its porch and the lane below the steps.
  cut(0,0,[[0,0],[732,0],[707,63],[737,121],[731,151],[687,196],[686,215],[687,245],[675,261],[739,289],[770,313],[796,324],
    [818,342],[844,376],[831,422],[758,481],[688,540],[578,584],[538,607],
    [450,606],[380,586],[303,573],[211,550],[167,531],[114,518],[79,521],[0,539]])
  // An open west road runs right past the inn steps. Carry the stones over
  // the small apron of dirt included in the original tavern silhouette.
  c.save()
  c.beginPath()
  for(const [x,y] of [[0,509],[96,514],[148,513],[220,539],[276,555],[325,570],[416,591],[546,610],[844,560],[900,737],[0,736]])c.lineTo(x,y)
  c.closePath();c.clip()
  lane([[-46,545],[81,551],[163,556],[208,569],[274,597],[420,639],[600,660],[823,673]],39,.91)
  c.restore()
  lane([[-578,496],[-320,528],[-164,515],[-86,530],[-33,545]],31,.86)
  turf(351,562,83,31)
  turf(368,580,68,18)
  c.drawImage(quarter,298,0,122,110,269,526,59,53)
  c.drawImage(quarter,298,0,122,110,397,516,70,63)
  oval(357,585,61,9,'#39223751')
  c.drawImage(quarter,0,0,208,180,295,478,125,108)
  verge([[288,573,'flowers',.86],[406,590,'flowers',.7]])
  tuft(322,588,true);tuft(384,588)
  c.save();c.translate(129,446);c.scale(-1,1)
  c.drawImage(quarter,210,0,86,74,0,0,81,70);c.restore()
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
  cut(560,0,[[754,0],[1121,0],[1123,91],[1088,113],[1040,147],[1034,187],[1021,206],[991,203],[985,230],[969,244],[974,294],
    [981,340],[978,382],[953,392],[792,384],[782,369],[761,361],[760,334],[784,326],
    [789,318],[788,295],[804,287],[804,264],[802,228],[801,203],[760,198],[734,178],[770,112]])
  cut(640,0,[[1495,0],[1672,0],[1672,624],[1628,601],[1565,582],[1503,592],[1463,555],[1429,557],
    [1371,587],[1355,558],[1346,523],[1311,491],[1305,466],[1395,461],[1455,433],[1455,404],
    [1459,373],[1456,288],[1462,239],[1477,219],[1483,190],[1483,122],[1494,79]])
  oak(1714,221,1.46,0,true)
  oak(2129,183,1.23,2,true)
  verge([[1658,229,'moss',1.04],[1688,264,'young',1.4],
    [2099,212,'moss',1.32],[2100,252,'berry',1.12]])
  verge([[1598,276,'berry',1.35],[1632,297,'moss',1.72,true],[1591,309,'flowers',1.08],
    [2064,214,'berry',1.31],[2091,241,'moss',1.63],[2105,283,'flowers',1.02]])
  verge([[1547,275,'berry',1.03]])
  paintForge(c,smithy)
  verge([[1442,457,'moss',.89],[1452,478,'flowers',.86]])
  for(const [x,y] of [[1488,502],[1536,524],[1567,514],[1764,593],[1862,632],[1992,560],[2039,526]])tuft(x,y)
  // The greengrocer and the wagon preserve their original footprint.
  turf(45,965,110,49)
  turf(164,952,66,32)
  cut(0,384,[[0,600],[51,573],[111,575],[113,536],[126,535],[132,546],[176,537],[178,554],[164,559],[164,577],[204,567],[234,587],[252,609],[335,580],[353,581],[385,609],[438,637],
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
  fence([[697,231],[763,266],[840,266],[1045,266],[1250,266],[1310,272],[1363,295]])
  // A single row against the north rail keeps the fountain ring open.
  verge([[729,259,'young',1.06],[780,290,'berry',1.24],[811,301,'moss',.92],[863,317,'flowers',.82],
    [1045,297,'moss',.94],[1047,321,'flowers',.84,true],[1226,323,'mushrooms',.84],
    [1316,305,'berry',1.12],[1335,333,'moss',.94],[1336,347,'flowers',.82]])
  lamp(840,310,true);lamp(1250,310)
  bench(c,943,324);bench(c,1147,324)
  for(const [x,y] of [[1312,357],[1331,369],[1360,395],[1556,559],[2018,545],[2094,500]])grain(x,y)
  for(const [x,y] of [[820,329],[877,337],[1265,322],[1300,333]])bloom(x,y)
  // In the west grove each layer has its own ground line. Only the nearest
  // branches pass in front of a walker, and only at the mouth of the trail.
  dot(-559,598,559,310,'#245344')
  oak(-150,781,1.32,1)
  turf(17,767,219,173)
  turf(99,819,159,113)
  turf(103,713,106,90)
  oval(64,706,125,76,'#2043446e')
  oval(44,831,137,69,'#20434475')
  fence([[152,685],[207,735],[224,801]])
  verge([[127,682,'berry',1.07],[172,719,'moss',1.22],[221,762,'flowers',.95],[203,840,'young',1.13]])
  const shade=c.createRadialGradient(0,576,8,0,576,176)
  shade.addColorStop(0,'#162034a3');shade.addColorStop(1,'#26234800')
  c.fillStyle=shade;c.fillRect(-183,390,368,373)
  for(let i=0;i<64;i++)oval(random()*139,520+random()*69,round(3+random()*9),3,'#ffda7f22')
  // Bake the rear trees into the forest first, then lift only the overhang
  // into a separate layer. Fading a crown can never expose a prop on a branch.
  const floor=c
  map.fringe=canvas(490,174)
  c=map.fringe.getContext('2d');c.translate(190,-435)
  oak(-26,687,1.28,1)
  oak(63,743,1.18,0,true)
  c=floor
  c.save();c.beginPath();c.rect(-190,609,490,380);c.clip()
  oak(-26,687,1.28,1)
  oak(63,743,1.18,0,true)
  c.restore()
  oak(43,837,1.58,1,true)
  oak(155,889,1.28,0)
  verge([[34,853,'berry',1.36],[84,864,'mushrooms',1.14],[208,863,'berry',1.08],[217,883,'flowers',.94],
    [76,924,'moss',1.57],[124,927,'flowers',.95],[162,910,'mushrooms',1.34],[14,907,'berry',1.31,true]])
  // Join the trading post to the river lawn underneath the bank trees.
  turf(1944,857,111,123)
  turf(1911,868,243,96,{left:1841,top:877})
  turf(1944,796,175,95)

  turf(1778,800,119,75)
  turf(1674,847,64,34)
  verge([[2149,640,'young',1.31],[2077,675,'moss',1.24],[2123,683,'berry',1.24],
    [2197,620,'rock',1.15],[2119,964,'berry',1.12],[2184,949,'rock',1.01,true]])
  oak(2130,737,1.21,1,true)

  verge([[2147,749,'rock',1.27],[2086,748,'berry',1.37],
    [1989,763,'moss',1.01]])
  oak(2080,966,1.39)
  verge([[1982,924,'flowers',.97],[2071,922,'mushrooms',1.25],
    [2064,969,'moss',1.34],[1966,993,'rock',1.5],[1933,986,'berry',1.55],[1892,1018,'flowers',1.28]])
  verge([[1755,753,'berry',1.26],[1974,766,'moss',1.42],[1994,924,'flowers',1.12],
    [1954,949,'mushrooms',1.15],[1933,940,'flowers',.88],[1685,872,'flowers',.84]])
  cut(755,303,[[982,439],[1005,428],[1031,412],[1055,389],[1062,389],[1123,414],[1198,439],
    [1208,443],[1212,453],[1228,465],[1264,477],[1264,513],[1279,524],[1291,545],[1288,559],
    [1261,572],[1248,582],[1210,600],[1190,616],[1142,629],[1097,623],[1045,605],[995,593],
    [950,570],[923,558],[924,520],[963,495],[972,455]])
  // The lamp and its hanging arm have a separate silhouette.
  cut(755,303,[[899,436],[908,430],[908,413],[926,410],[930,404],[945,401],[952,413],
    [965,418],[964,444],[951,442],[952,512],[966,525],[961,561],[931,555],[930,437],
    [920,432],[929,444],[927,462],[916,468],[895,460]])
  verge([[1949,952,'moss',1.13],[1997,962,'berry',1.22],[1903,950,'flowers',.99],
    [1878,935,'flowers',.82],[2038,918,'moss',1.13]])
  // Build beyond the walkable rim. Use the same oak, pine, canopy and
  // understory masks as the trail. Stamp all scenery only at scene creation.
  seed=14539
  function copse(x0,y0,x1,y1){
    const trees=[]
    for(let y=y0;y<y1;y+=113)for(let x=x0;x<=x1;x+=112){
      trees.push([x+round(random()*96)-47,y+round(random()*96),1.2+random()*.72,pick([0,0,1,1,2]),random()>.5])
    }
    for(const tree of trees.sort((a,b)=>a[1]-b[1]))oak(...tree)
  }
  // A fringe of real foreground leaves keeps the market open to the south.
  function borderCanopy(points){
    for(const [x,y,k] of points){
      if(grove){
        grove.place(c,grove.crown,x,y,k,random()>.5)
        grove.place(c,grove.young,x+round(28*k),y+round(18*k),k*.75)
      }else shrub(x,y+30,round(55*k))
    }
  }
  // The far bank curves behind the bridge and the camp. Extend only the
  // water under the new shoreline, never the bridge decking itself.
  c.save()
  c.translate(4624,0);c.scale(-1,1)
  for(const [y,h] of [[0,415],[554,557]])c.drawImage(map,864+2232,y+640,80,h,2232,y,80,h)
  c.restore()
  copse(2480,20,2920,1380)
  turf(2420,380,108,104)
  turf(2366,433,61,34)
  patch(2307,451,'moss',1.01)
  tuft(2314,462);tuft(2328,470)
  turf(2440,594,104,88)
  for(let x=2288;x<2550;x+=2){
    const y=round(502+sin((x-2320)*.021)*17)
    const r=round(29+random()*5+6*cos(x*.073))
    // Break the join with the existing apron of planks and earth.
    const mix=Math.min(1,(x-2286)/44)
    c.globalAlpha=mix
    dot(x,y-r,2,2*r,'#ae8052')
    c.globalAlpha=1
    if(random()<.14)tuft(x,y-r-1)
    if(random()<.13)grain(x,y+random()*32-14)
  }
  patch(2320,461,'berry',.95)
  tuft(2295,477,true);tuft(2313,524);tuft(2331,530)
  patch(2340,480,'flowers',.74)
  patch(2308,564,'young',1.33)
  lane([[2312,500],[2470,519],[2560,487]],23,.56)
  for(const [x,y,k,kind] of [[2400,124,1.66,1],[2378,255,1.38,0],[2428,359,1.63,1],[2497,439,1.51,0],
      [2400,711,1.48,0],[2460,817,1.53,1],[2393,963,1.64,1],[2345,1082,1.42,0],[2438,1202,1.66,0]])
    oak(x,y,k,kind,x%2===0)
  verge([[2364,145,'moss',1.8],[2347,247,'berry',1.36],[2384,308,'moss',1.81],[2366,375,'young',1.45],
    [2325,423,'berry',1.29],[2385,461,'flowers',1.22],[2469,447,'moss',1.21],[2280,615,'moss',1.28],
    [2353,720,'rock',1.5],[2370,791,'berry',1.58],[2360,851,'moss',1.58],[2321,969,'young',1.42],
    [2404,1014,'berry',1.61]])
  slab(2314,497,26,12);slab(2299,514,22,12)
  seed=44323
  // The west road continues beneath a canopy, ready for the next district.
  for(let x=-560;x<=0;x+=2){
    const y=round(465+11*sin(x*.021)+8*cos(x*.07)+random()*6)
    const bottom=round(571+14*cos(.014*x)+random()*4)
    dot(x,250,2,y-250,'#8b9b3d')
    dot(x,bottom,2,40,'#36633f')
    dot(x,y,2,5,'#91863c')
    for(let i=0;i<17;i++)dot(x,y-random()*81,6,3,pick(['#7d9132','#617d3c','#a9b048']))
    if(random()<.16)tuft(x,y-5)
  }
  const twilight=c.createLinearGradient(-560,0,40,0)
  twilight.addColorStop(0,'#0d2639cc');twilight.addColorStop(.56,'#1528437f');twilight.addColorStop(1,'#14384300')
  c.fillStyle=twilight;c.fillRect(-560,210,600,538)
  copse(-550,45,-135,395)
  oak(-165,389,1.48,1)
  borderCanopy([[-466,330,1.52],[-287,312,1.53],[-95,301,1.32]])
  verge([[-408,422,'young',1.23],[-226,451,'flowers',1.2],[-108,420,'berry',1.27],[-23,451,'young',1.32]])
  oak(-29,165,1.31,1);oak(-78,314,1.76,0)
  oak(-225,430,1.56,1);oak(-462,420,1.43,0)
  verge([[-17,399,'berry',1.55],[-144,446,'rock',1.66],[-86,458,'young',1.38],
    [-34,429,'flowers',.73],[-292,451,'young',1.43],[-374,441,'berry',1.18]])
  copse(-559,769,-165,1288)
  oak(-115,732,1.33,0)
  oak(-79,837,1.55,1)
  borderCanopy([[-20,662,1.13],[-123,666,1.45],[-112,808,1.43]])
  // Inner trunks break the lip of the forest next to the stall.
  oak(-95,1028,1.5,0);oak(-143,1165,1.38,0,true)
  verge([[-8,964,'young',1.24],[-71,917,'young',1.39]])
  verge([[-14,933,'young',1.36],[-53,1006,'berry',1.32],[6,1112,'young',1.33],
    [-39,1184,'berry',1.33]])
  borderCanopy([[-70,256,1.16],[-6,38,1.75],[-8,212,1.38],[-24,323,1.25],[-178,612,1.76],[-352,553,1.66],[-502,573,1.88],
    [2312,18,1.8],[2403,53,1.46],[2347,1106,1.42]])
  // Draw one continuous bank of lawn with a sinuous edge, down both sides
  // of the southern lane. Blend the old lawn beneath the stall and wagon.
  function vergeLine(x){
    return 1334+149*Math.max(0,1-Math.abs(x-1097)/786)+8*sin(.038*x)+6*sin(.081*x)+11*sin(.019*x)
  }
  for(let x=0;x<2312;x+=2){
    const y=round(vergeLine(x)+random()*5)
    if(x>929&&x<1266)continue
    dot(x,y,2,1828-y,'#a3ab42')
    dot(x,y,2,4,'#948838')
    if(random()<.12)tuft(x,y+3)
    for(let i=0;i<13;i++)dot(x,y+random()*149,4,3,pick(['#858d3862','#d6d16479','#c4c96265']))
  }
  // Narrow and bend the exit into the canopy. The border is continuous
  // with the verge and cut by shallow inlets where the footpath turns.
  for(let y=1456;y<1826;y+=2){
    const offset=Math.min(1,(y-1456)/128)
    const mid=1096+offset*41+15*sin(y*.036)
    const width=144-offset*79+4*sin(y*.182)+6*cos(y*.07)
    for(const dir of [-1,1]){
      const x=round(mid+dir*(width+random()*8))
      const w=dir===1?1325-x:x-863
      dot(dir===1?x:863,y,w,2,'#a3ab42')
      dot(x-3,y,7,2,'#8f9136')
      dot(x+dir*7,y,6,2,'#bdbf52')
      if(random()<.18)tuft(x+dir*9,y+1)
      for(let i=0;i<3;i++)dot(x+dir*random()*w,y,5,2,pick(['#79863470','#d6d16479']))
    }
  }
  // The foreground shares the same grass as the original stall and wagon.
  for(let y=1310;y<1444;y+=2){
    const p=y-1310
    const right=round(519-p*.8+sin(y*.12)*5+random()*10)
    const left=round(1690+p*.49+sin(y*.07)*11+random()*9)
    const a=round(346-1.68*p+sin(p*.24)*14+random()*6)
    const b=round(1896+1.36*p+cos(p*.13)*14+random()*8)
    for(const [x,w] of [[a,right-a],[left,b-left]]){
      dot(x,y,w,2,'#a4ac42')
      for(let j=0;j<12;j++)dot(x+random()*w,y,4,3,pick(['#78883566','#d6d16463']))
    }
    if(p>8&&random()<.25)tuft(right,y)
    if(p>11&&random()<.24)tuft(left,y)
  }
  for(const [x,y] of [[480,1344],[520,1388],[636,1436],[687,1451],[856,1451],[930,1494],[1260,1482],
    [1404,1460],[1506,1461],[1591,1419],[1745,1369],[1800,1344],[1950,1348]])patch(x,y,'flowers',.82+random()*.45)
  // Keep the gaps between buildings as side streets. Low blossoms come
  // first, then staggered shrubs. Only the far forest has dense tree crowns.
  verge([[324,1371,'berry',1.48],[501,1410,'mushrooms',1.3],[563,1446,'berry',1.33],[735,1494,'moss',1.6],
    [781,1508,'young',1.31],[897,1516,'berry',1.39],[961,1514,'mushrooms',1.24],
    [1269,1530,'berry',1.52],[1395,1502,'rock',1.23],[1462,1510,'young',1.53],
    [1567,1488,'berry',1.55],[1714,1468,'young',1.24],[2067,1429,'moss',1.58]])
  copse(-565,1568,326,1957);copse(2048,1507,2940,1945)
  copse(479,1840,870,1980);copse(1389,1731,1977,1950)
  for(const [x,y,k,kind] of [[-47,1413,1.55,0],[76,1501,1.93,1],[259,1517,1.44,1],[394,1581,1.5,0],
    [484,1610,1.43,1],[691,1684,1.31,0],[856,1748,1.46,1],[1324,1717,1.66,1],[1536,1661,1.39,0],
    [1676,1645,1.3,1],[2018,1569,1.55,0],[2190,1454,1.35,1],[2318,1436,1.68,0]])
    oak(x,y,k,kind,true)
  borderCanopy([[11,1298,1.45],[126,1293,1.64],[223,1339,1.32],[282,1395,1.16],[421,1444,1.33],
    [602,1507,1.26],[911,1598,1.33],[964,1701,1.72],[990,1847,1.88],[1057,1791,1.39],
    [1196,1761,1.64],[1325,1687,1.94],[1486,1631,1.69],[1734,1600,1.62],[1885,1594,1.63],
    [2036,1430,1.14],[2026,1334,1.66],[2108,1326,1.2],[2222,1299,1.43],[2360,1241,1.6]])
  // Restore the striped canopy, crates and hanging flag ahead of the
  // storehouse, letting the crown at the left cover its far gable.
  turf(168,961,120,31)
  oval(188,980,117,22,'#51353277')
  c.drawImage(quarter,0,265,325,182,-53,834,325,182)
  patch(251,976,'berry',1.08)
  patch(284,981,'flowers',.77)
  cut(0,384,[[0,572],[35,566],[86,582],[114,579],[114,551],[110,551],[116,535],[127,536],[131,546],[174,539],[177,552],[165,559],[165,571],[187,568],[215,578],[231,595],[239,609],[276,605],[297,636],[202,718],[0,709]])
  borderCanopy([[-62,887,1.37],[-39,965,1.14],[-34,1060,1.19],[-105,1113,1.53],[-76,1252,1.86],[-182,1265,1.59],[-410,1246,1.69],[-329,1294,1.6],[-513,1314,1.67],[-216,1393,1.7],[-321,1449,1.68],[-415,1373,1.81],[-65,1474,1.45],
    [174,1544,1.45],[345,1578,1.37],[450,1615,1.3],[608,1625,1.45],[779,1725,1.69],
    [1556,1684,1.54],[1756,1691,1.45],[1972,1521,1.34]])
  borderCanopy([[290,1342,1.19],[1973,1348,1.01],[354,1368,.92]])
  verge([[1712,1331,'flowers',.77],[1864,1454,'flowers',.95],[1764,1436,'mushrooms',1.01]])

  // The footpath stays in its original coordinate system. Paint past it by
  // at least half a viewport on each side, including tall portrait screens.
  // Deep woods are deliberately darker than the town-facing crowns.
  seed=62837
  function thicket(left,top,right,bottom){
    for(let y=top;y<=bottom;y+=64+round(random()*22)){
      for(let x=left;x<=right;x+=94+round(random()*33)){
        const u=x+round(random()*54),v=y+round(random()*42)
        const k=1.05+random()*.84
        if(!grove){shrub(u,v,round(64*k));continue}
        const flip=random()>.5
        grove.place(c,grove.crown,u,v,k,flip,.87+random()*.41)
        if(random()<.67)grove.place(c,grove.young,u-39,v+30,k*.89,!flip)
      }
    }
  }
  // Keep the standing rooflines and chimney mouths in front of distant
  // treetops. Feather only the narrow strip of leaves along the top seam.
  const skyline=canvas(2520,162),edge=skyline.getContext('2d')
  edge.drawImage(map,760,640,2520,162,0,0,2520,162)
  edge.globalCompositeOperation='destination-in'
  const blend=edge.createLinearGradient(0,0,0,16)
  blend.addColorStop(0,'#0000');blend.addColorStop(1,'#000')
  edge.fillStyle=blend;edge.fillRect(0,0,2520,162)
  thicket(-994,-760,3320,15)
  thicket(-987,-105,-530,2210)
  thicket(2810,-105,3320,2210)
  thicket(-932,1812,3309,2220)
  // Layer over the old painting edge with staggered crowns. Leave the
  // chimney, ridge line, both flues and the northern footpath unobstructed.
  for(let x=-812;x<3260;x+=81+round(random()*57)){
    const nearRoof=(x>355&&x<670)||(x>1670&&x<1930)
    const y=nearRoof?-51:round(-21+random()*20)
    if(grove)grove.place(c,grove.crown,x,y,1.31+random()*.39,random()>.5,.93)
  }
  borderCanopy([[118,15,1.46],[725,-2,1.18],[878,12,1.18],[1141,17,1.53],[1350,-23,1.37],
    [1482,-16,1.22],[1627,-14,1.24],[1994,8,1.62],[2177,24,1.5]])
  c.drawImage(skyline,-104,0)
  thicket(-960,1217,-479,1506)
  thicket(151,1670,858,2023)
  thicket(1180,1780,2399,2046)
  thicket(2309,1512,3300,2133)
  borderCanopy([[-485,991,1.84],[-533,1045,1.5],[-520,1161,1.57],
    [-242,1473,1.59],[61,1545,1.44],[505,1649,1.36],[642,1710,1.32],
    [997,1841,1.54],[1104,1800,1.62],[1382,1729,1.61],[1478,1764,1.83],
    [2334,1501,1.72],[2418,1362,1.39],[2533,1517,1.61]])
  // A low hedge hides the join to the stall lawn, clear of the route.
  patch(379,1334,'berry',1.02)
  patch(419,1332,'flowers',.73)
  for(const [x,y,u,v] of [[0,125,0,-511],[0,1447,0,2000],[122,0,-675,0],[2252,0,3000,0]]){
    const g=c.createLinearGradient(x,y,u,v)
    g.addColorStop(0,'#12243d00');g.addColorStop(.35,'#10243d49')
    g.addColorStop(1,'#0b1a31bf')
    c.fillStyle=g;c.fillRect(-864,-640,4040,2720)
  }
  c.restore()
  return map
}
