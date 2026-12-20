// The four districts use the native 1672 × 941 market as an atlas. All
// compositing is write-only: Editor can supply an opaque-origin background.
globalThis.plazaGround = function plazaGround(original,woods,smithy,quarter,woodpath) {
  function canvas(w,h){
    const el=document.createElement('canvas')
    el.width=w;el.height=h
    el.getContext('2d').imageSmoothingEnabled=false
    return el
  }
  const map=canvas(5024,2720)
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
  dot(-56,0,234,465,'#173e40')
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
  lane([[1310,509],[1336,421],[1351,343]],35,.84)
  lane([[1466,620],[1560,591],[1676,639],[1830,682],[1954,603],[2018,540]],30,.78)
  lane([[1923,630],[1995,626],[2090,590]],25,.58)
  lane([[1398,812],[1537,895],[1680,948],[1776,953]],34,.65)
  lane([[1292,868],[1440,1060],[1582,1186]],30,.56)
  lane([[1156,891],[1132,1076],[1060,1327],[1093,1492],[1153,1627],[1115,1797]],34,.68)
  lane([[666,1160],[763,1264],[945,1310],[1100,1314],[1314,1300],[1519,1235]],27,.49)
  lane([[865,769],[716,859],[602,954]],33,.74)
  lane([[479,664],[504,806],[582,933]],28,.56)
  lane([[951,841],[845,1019],[687,1096]],28,.55)
  lane([[947,517],[873,480],[779,562],[686,638]],29,.56)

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
    // Small blooms use individual pixels so no cut-out of bright turf
    // follows them into the shadows beneath the trees or onto a barrel.
    if(key==='flowers'){
      const a=(x*31+y*71)%13
      for(const [dx,dy] of [[-9,a*.52],[2,2],[a+5,-6]]){
        const u=round(x+dx*k),v=round(y+dy*k)
        dot(u-4,v+1,8,3,'#476332a1')
        dot(u-3,v-1,7,3,'#fffbc2');dot(u-1,v-3,3,7,'#ffffde')
        dot(u-1,v-1,3,3,'#ffbe35')
      }
      return
    }
    if(!grove){
      if(key==='rock')stones(x,y,flip)
      else shrub(x,y,round(27*k),key==='moss'?6:4,key==='berry')
      return
    }
    oval(x,y,round(24*k),round(6*k),'#1c333c50')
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

  // Fold a meadow around the workshop and under the quay.
  turf(2015,350,207,231)
  turf(2168,555,136,164)
  turf(2202,770,207,184)
  turf(2194,946,221,113)
  turf(2112,1070,210,156)
  // Follow the paving around the west bend. Leave a continuous opening
  // above the nearest crowns and below the roots on the far side.
  dot(-91,418,292,137,'#b68356')
  for(let x=-560;x<192;x+=2){
    const mid=x<0?574+x*.154:573+x*.044
    const top=round(mid-72+7*sin(x*.031)+4*cos(x*.075)+random()*6)
    const bottom=round(mid+72+11*cos(.027*x)+random()*6)
    if(x<159){
      dot(x,335,2,top-335,'#819435')
      dot(x,top,2,4,'#90873b')
      for(let i=0;i<10;i++)dot(x,top-random()*52,4,3,pick(['#7d9132','#617d3c','#a9b048']))
      if(random()<.09)tuft(x,top-5)
    }
    dot(x,bottom,2,100,'#697e38')
    if(random()<.14)tuft(x,bottom+5)
  }
  turf(172,461,166,67)
  turf(160,378,191,102)
  copse(-110,36,135,421)
  oak(60,459,1.63,1,true)
  oak(171,482,1.18,2)
  verge([[23,472,'young',1.47],[86,484,'berry',1.62],[132,490,'moss',1.36]])
  // The tavern, its porch and the lane below the steps.
  cut(110,18,[[0,0],[732,0],[707,63],[737,121],[731,151],[687,196],[686,215],[687,245],[675,261],[739,289],[770,313],[796,324],
    [818,342],[844,376],[831,422],[758,481],[688,540],[578,584],[538,607],
    [450,606],[380,586],[303,573],[211,550],[167,531],[114,518],[79,521],[32,495],[18,477],[25,421],[2,390]])
  // The road enters under the canopy and fans out beneath the inn.
  c.save()
  c.beginPath()
  for(const [x,y] of [[-610,410],[0,506],[198,520],[266,536],[374,581],[471,615],[652,634],[879,562],[934,732],[-610,694]])c.lineTo(x,y)
  c.closePath();c.clip()
  lane([[-570,487],[-312,530],[-164,552],[-29,576],[97,568],[235,590],[380,637],[525,669],[690,658],[849,671]],39,.88)
  c.restore()
  c.save();c.translate(110,18)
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
  c.restore()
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
  cut(500,0,[[754,0],[1121,0],[1123,91],[1088,113],[1040,147],[1034,187],[1021,206],[991,203],[985,230],[969,244],[974,294],
    [981,340],[978,382],[953,392],[792,384],[782,369],[761,361],[760,334],[784,326],
    [789,318],[788,295],[804,287],[804,264],[802,228],[801,203],[760,198],[734,178],[770,112]])
  oak(1714,221,1.46,0,true)
  oak(2129,183,1.23,2,true)
  verge([[1658,229,'moss',1.04],[1688,264,'young',1.4],
    [2099,212,'moss',1.32],[2100,252,'berry',1.12]])
  verge([[1598,276,'berry',1.35],[1632,297,'moss',1.72,true],[1591,309,'flowers',1.08],
    [2064,214,'berry',1.31],[2091,241,'moss',1.63],[2105,283,'flowers',1.02]])
  verge([[1547,275,'berry',1.03]])
  // The greengrocer and the wagon preserve their original footprint.
  c.save();c.translate(166,-86)
  turf(45,965,110,49)
  turf(164,952,66,32)
  cut(0,384,[[0,600],[51,573],[111,575],[113,536],[126,535],[132,546],[176,537],[178,554],[164,559],[164,577],[204,567],[234,587],[252,609],[335,580],[353,581],[385,609],[438,637],
    [514,619],[564,667],[592,711],[757,722],[783,762],[813,835],[774,877],[773,941],[0,941]])
  c.restore()
  // The wagon and the meadow below it share a single grass margin.
  turf(2016,1059,167,83)
  turf(1842,1073,151,81)
  turf(1744,1093,103,59)
  turf(1958,1022,97,35)
  turf(1816,1284,181,91)
  turf(2021,1240,191,143)
  cut(548,382,[[1238,939],[1115,935],[1032,939],[979,926],[947,907],[864,894],[838,876],
    [841,845],[803,817],[813,782],[852,750],[916,736],[936,713],[987,694],[1012,688],
    [1038,703],[1059,710],[1063,682],[1068,677],[1068,662],[1078,657],[1098,661],
    [1102,651],[1116,655],[1117,669],[1128,677],[1147,664],[1167,669],[1173,657],
    [1195,643],[1217,648],[1223,651],[1233,643],[1242,644],[1245,631],[1251,628],
    [1260,633],[1268,627],[1273,615],[1282,609],[1291,611],[1299,604],[1305,603],
    [1313,608],[1316,614],[1328,616],[1333,606],[1341,602],[1355,604],[1360,600],
    [1369,604],[1373,601],[1379,602],[1385,600],[1392,605],[1402,601],[1408,605],
    [1411,593],[1424,589],[1441,594],[1460,594],[1460,581],[1474,581],[1474,594],
    [1482,594],[1482,609],[1474,609],[1474,615],[1483,617],[1489,613],[1496,617],
    [1511,646],[1556,651],[1567,678],[1597,689],[1616,717],[1637,728],[1672,757],[1672,941]])
  seed=93421
  fence([[815,259],[840,266],[1045,266],[1250,266],[1303,295]])
  // A single row against the north rail keeps the fountain ring open.
  verge([[818,302,'moss',.93],[863,317,'flowers',.82],
    [1045,297,'moss',.94],[1047,321,'flowers',.84,true],[1226,323,'mushrooms',.84],
    [1281,305,'berry',1.09],[1290,325,'moss',.89],[1301,335,'flowers',.76]])
  lamp(840,310,true);lamp(1250,310)
  bench(c,943,324);bench(c,1147,324)
  for(const [x,y] of [[1312,357],[1331,369],[1360,395],[1556,559],[2018,545],[2094,500]])grain(x,y)
  for(const [x,y] of [[820,329],[877,337],[1265,322],[1300,333]])bloom(x,y)
  // The inside of the bend separates the path and the produce awning.
  dot(-560,668,796,617,'#245344')
  turf(124,735,133,91)
  turf(198,702,85,61)
  turf(128,812,234,142)
  turf(260,794,121,135)
  turf(350,883,102,65)
  turf(272,711,91,54)
  oval(156,759,138,79,'#20434460')
  oval(48,838,151,64,'#20434470')
  fence([[277,700],[332,750],[349,816]])
  verge([[255,696,'berry',1.1],[292,722,'moss',1.15],[338,766,'flowers',.96],[320,832,'young',1.05]])
  oak(22,759,1.66,1,true)
  oak(155,793,1.41,0)
  patch(117,772,'young',1.34)
  oak(240,828,1.21,2,true)
  verge([[108,829,'berry',1.38],[232,849,'mushrooms',1.14],[296,853,'berry',1.1],[321,845,'flowers',.94]])
  // Only the overhanging leaves can fade above a passer-by.
  const floor=c
  map.fringe=canvas(490,174)
  c=map.fringe.getContext('2d');c.translate(190,-435)
  function overhang(){
    oak(-42,712,1.12,1)
    oak(74,754,1.04,0,true)
  }
  overhang()
  c=floor
  c.save();c.beginPath();c.rect(-190,609,490,380);c.clip()
  overhang()
  c.restore()
  for(const [x,y] of [[1396,1248],[1452,1275],[1516,1288],[1547,1306],[1584,1312],[1700,1311]])tuft(x,y)
  // Leave the crossing east of the market and the lane below it open.
  c.save();c.translate(-145,-2)
  turf(1874,849,166,84)
  turf(1931,805,111,72)
  turf(1778,800,119,75)
  turf(1674,847,64,34)
  verge([[1755,753,'berry',1.26],[1974,766,'moss',1.04],
    [2027,817,'berry',.97],[1685,872,'flowers',.84]])
  cut(755,303,[[982,439],[1005,428],[1031,412],[1055,389],[1062,389],[1123,414],[1198,439],
    [1208,443],[1212,453],[1228,465],[1264,477],[1264,513],[1279,524],[1291,545],[1288,559],
    [1261,572],[1248,582],[1210,600],[1190,616],[1142,629],[1097,623],[1045,605],[995,593],
    [950,570],[923,558],[924,520],[963,495],[972,455]])
  // The lamp and its hanging arm have a separate silhouette.
  cut(755,303,[[899,436],[908,430],[908,413],[926,410],[930,404],[945,401],[952,413],
    [965,418],[964,444],[951,442],[952,512],[966,525],[961,561],[931,555],[930,437],
    [920,432],[929,444],[927,462],[916,468],[895,460]])
  verge([[1984,911,'flowers',.83],[1916,922,'flowers',.81],[1838,923,'flowers',.72]])
  for(const [x,y] of [[1641,865],[1695,886],[1747,892],[1830,920],[1962,911],[2027,877]])tuft(x,y)
  c.restore()
  // The camp's supply crates, candle and flag stand in front of the bank.
  cut(548,382,[[1221,666],[1226,646],[1235,646],[1243,635],[1250,638],[1255,631],[1272,633],
    [1281,620],[1289,617],[1294,621],[1308,617],[1313,622],[1328,620],[1332,615],[1344,617],
    [1350,623],[1358,621],[1362,616],[1367,614],[1376,617],[1388,623],[1448,631],
    [1448,704],[1280,715],[1214,696]])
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
  copse(2460,20,2970,1480)
  seed=44323
  oak(-396,399,1.61,1,true)
  oak(-514,420,1.34,0)
  copse(-552,36,-158,385)
  oak(-167,428,1.46,1)
  oak(-63,475,1.59,0,true)
  oak(51,452,1.26,2)
  verge([[-432,423,'young',1.37],[-234,457,'berry',1.45],[-132,467,'moss',1.33],
    [-69,485,'young',1.07],[-9,498,'young',1.14],[36,510,'moss',1.14],[89,492,'berry',1.07],[110,504,'young',1.09],[144,509,'flowers',.77]])
  const twilight=c.createRadialGradient(-403,506,25,-397,509,652)
  twilight.addColorStop(0,'#0d2639d9');twilight.addColorStop(.59,'#15284370');twilight.addColorStop(1,'#14384300')
  c.fillStyle=twilight;c.fillRect(-864,-158,1152,1322)
  for(let i=0;i<122;i++){
    const x=random()*522-292
    oval(x,567+Math.min(0,x)*.16+random()*67-37,round(3+random()*11),3,'#ffda7f22')
  }
  copse(-557,740,-154,1288)
  oak(-137,767,1.49,0)
  oak(-54,901,1.54,1)
  oak(66,959,1.66,1,true)
  oak(-53,1050,1.64,0)
  oak(-87,1176,1.41,0,true)
  borderCanopy([[-86,285,1.36],[-10,122,1.63],[81,197,1.58],[92,344,1.17],
    [-280,363,1.67],[-455,247,1.87],[-191,697,1.61],[-268,613,1.28],[-393,565,1.79],[-520,536,1.82],[-445,654,1.79]])
  // Draw one continuous bank of lawn with a sinuous edge, down both sides
  // of the southern lane. Blend the old lawn beneath the stall and wagon.
  function vergeLine(x){
    return 1252+79*Math.min(1,Math.max(0,(x-1290)/350))+221*Math.max(0,1-Math.abs(x-1097)/786)+8*sin(.038*x)+6*sin(.081*x)+11*sin(.019*x)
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
  for(let y=1228;y<1408;y+=2){
    const p=y-1228
    const right=round(684-p*.8+sin(y*.12)*5+random()*10)
    const left=round(1602+p*.49+sin(y*.07)*11+random()*9)
    const a=round(462-1.68*p+sin(p*.24)*14+random()*6)
    const b=round(1828+1.36*p+cos(p*.13)*14+random()*8)
    for(const [x,w,v] of [[a,right-a,y],[left,b-left,y+84]]){
      dot(x,v,w,2,'#a4ac42')
      for(let j=0;j<12;j++)dot(x+random()*w,v,4,3,pick(['#78883566','#d6d16463']))
    }
    if(p>8&&random()<.25)tuft(right,y)
    if(p>11&&random()<.24)tuft(left,y+84)
  }
  for(const [x,y] of [[480,1344],[520,1388],[636,1436],[687,1451],[856,1451],[930,1494],[1260,1482],
    [1404,1460],[1506,1461],[1591,1449],[1745,1437],[1800,1412],[1950,1416]])patch(x,y,'flowers',.82+random()*.45)
  // Keep the gaps between buildings as side streets. Low blossoms come
  // first, then staggered shrubs. Only the far forest has dense tree crowns.
  verge([[324,1371,'berry',1.48],[501,1410,'mushrooms',1.3],[563,1446,'berry',1.33],[735,1494,'moss',1.6],
    [781,1508,'young',1.31],[897,1516,'berry',1.39],[961,1514,'mushrooms',1.24],
    [1269,1530,'berry',1.52],[1395,1502,'rock',1.23],[1462,1510,'young',1.53],
    [1567,1488,'berry',1.55],[1714,1536,'young',1.24],[2067,1429,'moss',1.58]])
  copse(-565,1568,326,1957);copse(2048,1507,2940,1945)
  copse(479,1840,870,1980);copse(1389,1731,1977,1950)
  for(const [x,y,k,kind] of [[-47,1413,1.55,0],[76,1501,1.93,1],[259,1517,1.44,1],[394,1581,1.5,0],
    [484,1610,1.43,1],[691,1684,1.31,0],[856,1748,1.46,1],[1324,1717,1.66,1],[1536,1661,1.39,0],
    [1676,1645,1.3,1],[2053,1628,1.55,0],[2190,1454,1.35,1],[2318,1436,1.68,0]])
    oak(x,y,k,kind,true)
  borderCanopy([[11,1298,1.45],[126,1293,1.64],[223,1339,1.32],[282,1395,1.16],[421,1444,1.33],
    [602,1507,1.26],[911,1598,1.33],[964,1701,1.72],[990,1847,1.88],[1057,1791,1.39],
    [1196,1761,1.64],[1325,1687,1.94],[1486,1631,1.69],[1734,1600,1.62],[1885,1594,1.63],
    [2059,1498,1.14],[2069,1410,1.66],[2108,1394,1.2],[2222,1299,1.43],[2360,1241,1.6]])
  // Restore the striped canopy, crates and hanging flag ahead of the
  // storehouse, letting the crown at the left cover its far gable.
  c.save();c.translate(166,-86)
  turf(168,961,120,31)
  oval(188,980,117,22,'#51353277')
  c.drawImage(quarter,0,265,325,182,-53,834,325,182)
  patch(251,976,'berry',1.08)
  patch(284,981,'flowers',.77)
  cut(0,384,[[0,572],[35,566],[86,582],[114,579],[114,551],[110,551],[116,535],[127,536],[131,546],[174,539],[177,552],[165,559],[165,571],[187,568],[215,578],[231,595],[239,609],[276,605],[297,636],[202,718],[0,709]])
  c.restore()
  oak(90,1068,1.6,0,true)
  oak(140,1163,1.57,1)
  borderCanopy([[92,863,1.5],[135,940,1.42],[183,1002,1.19],[133,1108,1.6],[82,1171,1.47],[125,1238,1.46],[217,1195,1.39],[198,1295,1.39]])
  borderCanopy([[-62,887,1.37],[-39,965,1.14],[-34,1060,1.19],[-105,1113,1.53],[-76,1252,1.86],[-182,1265,1.59],[-410,1246,1.69],[-329,1294,1.6],[-513,1314,1.67],[-216,1393,1.7],[-321,1449,1.68],[-415,1373,1.81],[-65,1474,1.45],
    [174,1544,1.45],[345,1578,1.37],[450,1615,1.3],[608,1625,1.45],[779,1725,1.69],
    [1556,1684,1.54],[1756,1691,1.45],[1972,1521,1.34]])
  // Tuck the cut ends of the stall hedges into the new meadow.
  oval(398,1256,135,41,'#a4ac42')
  for(let x=323;x<528;x+=7){
    const y=1269+round(10*sin(x*.38)+5*cos(x*.24))
    dot(x,y,6,3,x%3?'#aab348':'#929e39')
    if(x%4===0)tuft(x,y)
  }
  borderCanopy([[308,1240,1.05],[367,1244,1.07]])
  verge([[427,1248,'young',1.26],[467,1259,'moss',1.08],[507,1267,'flowers',.75]])
  borderCanopy([[290,1342,1.19],[1973,1416,1.01],[354,1368,.92]])
  verge([[1826,1407,'flowers',.87],[1864,1454,'flowers',.95],[1764,1504,'mushrooms',1.01]])

  // Blend the original northern tree line into the extended forest.
  seed=62837
  const skyline=canvas(2520,185),edge=skyline.getContext('2d')
  edge.drawImage(map,760,640,2520,185,0,0,2520,185)
  edge.globalCompositeOperation='destination-in'
  const blend=edge.createLinearGradient(0,0,0,15)
  blend.addColorStop(0,'#0000');blend.addColorStop(1,'#000')
  edge.fillStyle=blend;edge.fillRect(0,0,2520,185)

  // Two shade levels and a second kind of broad, spreading crown cut from
  // the farm. Only draw to the masks so Editor can also use external art.
  function treetops(){
    const leaves=canvas(279,187),leaf=leaves.getContext('2d')
    leaf.translate(-30,-23)
    leaf.clip(new Path2D('M35 125L49 104 68 104 61 86 76 85 84 70 68 59 89 47 113 50 123 37 157 34 162 29 177 40 205 35 206 49 223 49 233 37 248 41 259 51 276 54 282 80 273 88 298 93 307 118 300 130 285 133 275 164 241 167 234 179 207 178 182 189 160 183 143 196 109 192 87 204 58 192 64 179 44 174 51 150Z'))
    leaf.drawImage(woods,0,0,1536,1024)
    const broad={image:leaves,dx:-69,dy:-52,w:139.5,h:93.5}
    function shade(s,tint){
      const img=canvas(s.image.width,s.image.height),d=img.getContext('2d')
      d.drawImage(s.image,0,0)
      d.globalCompositeOperation='source-atop'
      d.fillStyle=tint;d.fillRect(0,0,img.width,img.height)
      return {...s,image:img}
    }
    return [broad,grove.crown,grove.young].map(s=>
      [shade(s,'#091f38a6'),shade(s,'#06424363'),s])
  }
  const tops=grove&&treetops()
  function leaves(x,y,size,kind,tone){
    if(!tops){shrub(x,y,round(45*size),4);return}
    grove.place(c,tops[kind][tone],x,y,size,random()<.5,.81+.45*random())
  }
  // Sample a continuous field of light over many trees. A clearing should
  // read as one pool of sunlight, with smaller neighbours around older trees.
  function lightAt(x,y){
    return sin(x*.012+y*.008)+cos(y*.023-x*.006)+sin(.018*x-.014*y)*.62
  }
  function glade(left,top,right,bottom){
    const w=right-left,h=bottom-top,n=Math.ceil(w*h/9230)
    const trees=[]
    for(let i=0;i<n;i++){
      const x=left+w*((.5+i*.754877666)%1)+random()*38-19
      const y=top+h*((.5+i*.569840291)%1)+random()*32-16
      leaves(x,y,1.55+random()*.72,pick([0,1]),0)
      const light=lightAt(x,y)
      if(random()<.32-light*.12)continue
      const size=1+random()*1.58
      const kind=pick([0,0,1,1,2])
      const lit=light+random()*.75
      const tone=lit<-.38?0:lit<.92?1:2
      trees.push([x,y,size,kind,tone])
      if(random()<.62)trees.push([x+size*(random()-.5)*122,y+size*(random()*.48+.01)*82,
        size*(.54+.28*random()),pick([0,2]),pick([1,tone])])
    }
    for(const tree of trees.sort((a,b)=>a[1]-b[1]))leaves(...tree)
  }
  glade(-982,-724,3290,35)
  glade(-969,-79,-531,2210)
  glade(2790,-95,3300,2230)
  glade(-941,1816,3293,2187)
  glade(-862,1261,-478,1532)
  glade(146,1678,876,2031)
  glade(1160,1787,2352,2054)
  glade(2324,1519,3257,2121)
  // Irregular clusters of full trees leave glimpses of bark in shadow.
  // The front line bulges between roofs and dips over the woodland paths.
  for(const [x,y,k,kind] of [
    [-604,139,1.61,0],[-319,56,1.72,1],[-179,105,1.28,2],
    [47,164,1.92,1],[146,116,1.17,2],[873,123,1.66,0],
    [1050,67,1.37,1],[1136,92,1.95,0],[1321,99,1.37,2],
    [1539,56,1.36,1],[1985,111,1.44,0],[2071,153,1.76,1],
    [2576,97,1.61,0],[2846,126,1.85,1],
    [-486,760,2.13,0],[-236,980,1.81,1],[-411,1371,1.42,2],
    [434,1800,1.84,1],[622,1917,1.94,0],[1352,1938,1.73,0],
    [1597,1775,1.49,1],[2359,1560,1.77,1],[2627,1593,1.6,0]
  ]){
    c.save()
    if(y<190){c.beginPath();c.rect(-1060,-420,4500,575);c.clip()}
    oak(x,y,k,kind,random()<.5)
    // A tree trunk is only visible through a break in the nearer foliage.
    leaves(x-36*k,y+31*k,1.1*k,0,1)
    leaves(x+26*k,y+16*k,1.04*k,2,1)
    c.restore()
  }
  leaves(523,1,2.1,0,1)
  leaves(692,17,1.45,2,1)
  // The tavern's atlas begins lower than the rest of the skyline.
  c.drawImage(skyline,0,0,104,185,-104,0,104,185)
  c.save()
  for(let i=0;i<8;i++){
    c.globalAlpha=(i+1)/9
    c.drawImage(skyline,104,18+i,863,1,0,18+i,863,1)
  }
  c.restore()
  c.drawImage(skyline,104,26,863,159,0,26,863,159)
  c.drawImage(skyline,967,0,1553,185,863,0,1553,185)
  for(const tree of [
    [-675,158,1.64,2,1],[-528,87,1.78,1,1],[-411,61,1.83,0,2],
    [-194,56,1.59,0,1],[-34,85,1.82,1,2],[100,52,1.7,0,1],
    [212,9,2.12,0,2],[344,-2,1.64,2,1],[405,-46,1.86,1,1],
    [530,-60,1.73,0,1],[658,-61,1.62,0,1],[808,1,1.88,2,2],
    [908,34,2.21,0,2],[1012,37,1.22,2,1],[1200,2,1.81,0,1],
    [1260,51,1.56,1,2],[1366,19,1.45,2,2],[1501,-13,1.68,0,1],
    [1609,-22,1.35,2,1],[1703,-65,1.66,1,0],[1851,-70,1.88,0,1],
    [1964,14,1.75,0,1],[2067,43,1.7,1,2],[2147,89,1.44,0,2],
    [2303,13,1.49,0,1],[2404,66,2.04,0,1],[2690,32,1.73,1,2],
    [-495,465,1.92,0,1],[-573,596,1.77,2,1],[-489,929,1.6,1,2],
    [-485,991,1.84,0,2],[-533,1045,1.5,2,2],[-520,1161,1.57,1,1],
    [-242,1473,1.59,0,1],[61,1545,1.44,2,2],[505,1649,1.36,1,2],
    [606,1572,1.39,2,2],[777,1617,1.4,0,2],[928,1628,1.33,2,2],
    [642,1710,1.32,0,2],[997,1841,1.54,0,1],[1104,1800,1.62,1,2],
    [1382,1729,1.61,0,1],[1478,1764,1.83,1,1],[2334,1501,1.72,2,1],
    [2418,1362,1.39,0,2],[2533,1517,1.61,0,1]
  ])leaves(...tree)

  // The raised chimney extends above the skyline blend (world y = 0).
  // Composite the smithy after the canopy so its cap stays fully opaque.
  c.save();c.translate(-62,12)
  paintForge(c,smithy)
  verge([[1442,457,'moss',.89],[1452,478,'flowers',.86]])
  for(const [x,y] of [[1488,502],[1536,524],[1567,514],[1686,603],[1784,642],[1969,581],[2071,509]])tuft(x,y)
  c.restore()

  verge([[1883,1304,'moss',1.36],[1931,1318,'young',1.27],[1867,1317,'flowers',.98]])
  verge([[541,1246,'berry',1.16],[587,1244,'flowers',.84],[1562,1404,'flowers',.83]])
  // Keep the east shore centred on wide displays, past the fish stall.
  glade(3190,-780,3840,2190)
  glade(3760,-780,4260,2190)
  seed=48823
  // The river bends around a landing, a reedbed and a pair of gravel bars.
  // Rasterise the water once on the same two-pixel grid as the paving.
  function streambank(){
    const banks=[
      [-730,2930,3360],[-486,2721,3047],[-312,2367,2805],[-179,2246,2549],
      [-62,2150,2469],[58,2115,2540],[202,2160,2545],[313,2114,2446],
      [400,2120,2462],[480,2164,2552],[552,2214,2572],[610,2130,2500],[650,2102,2451],[739,2110,2422],
      [822,2064,2421],[904,2056,2386],[984,2104,2391],[1130,2160,2542],
      [1324,2194,2634],[1486,2320,2644],[1672,2554,2923],[1844,2656,3080],
      [2004,2874,3364],[2235,3220,3651]
    ]
    const {floor,min,max}=Math
    function field(s){
      const n=Array.from({length:65536},()=>random()-.5)
      return (x,y)=>{
        const a=floor(x),b=floor(y),u=x-a,v=y-b
        const p=(a+257*b+s)&65535
        return (1-v)*(n[p]*(1-u)+n[p+1&65535]*u)+v*(n[p+257&65535]*(1-u)+n[p+258&65535]*u)
      }
    }
    seed=921
    const noise=field(724)
    function shore(y,side=1){
      const i=max(1,banks.findIndex(p=>p[0]>y)),a=banks[i-1],b=banks[i]
      const t=(y-a[0])/(b[0]-a[0])
      const v=a[side]+(b[side]-a[side])*t
      const k=min(1,max(0,(abs(y-508)-114)/62))
      return v+(side===2?1:k)*(37*noise(y/69,11*side)+19*noise(y/21,9*side)+8*noise(y/6,side))
    }
    const tile=canvas(929,1360),d=tile.getContext('2d'),frame=d.createImageData(929,1360)
    const rgb=frame.data
    const water=[0x102b42,0x12394d,0x124858,0x125969,0x156779,0x197485,0x1c8191,0x228e9c,0x2e9aa4,0x3aabb0,0x50b8b9,0x6ccac4,0x92d7ce]
    const shoal=[0x0d303a,0x0c4047,0x094e52,0x086063,0x056f70,0x007c78,0x078b81,0x0a9885,0x16ac91,0x32b99a,0x5bc7a3,0x71d5b7,0x89debe]
    const grass=[0x364c32,0x477037,0x5a853f,0x6d923c,0x849c3e,0x91a442,0x9eaa42,0xa9b449,0xb1be56,0xc4c867]
    for(let j=0;j<1360;j++){
      const y=2*j-640,l=shore(y),r=shore(y,2)
      const center=(l+r)/2,turn=26*sin(.013*y)+21*cos(y*.017)
      const sideLight=18*sin(y/29)+29*cos(.021*y)
      for(let i=max(0,floor((l-2110)/2));i<929&&i*2+1886<r+154;i++){
        const x=i*2+1886,a=x-l,b=r-x,v=min(a,b),u=x-center
        const speck=noise(x*.45,y*.45),detail=noise(x*.13,y*.23)
        const bed=noise(x*.019,y*.025)
        let color,opacity=255
        if(v<0){
          const quay=a<0&&y>352&&y<650
          const setback=max(0,min(1,(y-526)/175))-max(0,min(1,(y-937)/103))
          const limit=a<0?min(164,max(12,l-(2070-setback*100))):144
          if(-v>limit)continue
          const bright=3.7+3*bed+1.4*detail+1.1*speck-.015*v+(quay?1.7:0)
          color=grass[max(0,min(9,floor(bright)))]
          if(v>-7&&!quay)color=detail<-.05?0x3f413c:0x585041
          else if(v>-13&&!quay)color=detail<.03?0x646049:0x737640
          if(-v>limit*.45)opacity=max(0,min(255,round(255*(1+v/limit)/.55+42*speck)))
        }else{
          // Wind drifts across the current. Refract its broken ribbons
          // around stones instead of mirroring the outlines of both banks.
          const q=x+27*noise(x*.013,y*.018)+8*detail
          const h=y+cos(x*.014+y*.012)*11+5*noise(x/35,y/27)
          const wave=noise(q/16,h/4.4),tide=noise(q/42,h/9)
          const reflection=noise(q/35,h/22)
          const broad=noise(q/133,h/90),streak=noise((q+.26*h)/9,h/23)
          const light=abs(u+turn)/150+1.7*broad+.45*bed+.44*sin(q*.035+y*.02)
          const shadow=max(0,1-v/(62+sideLight*(a<b?1:-1)+44*bed))
          const shallows=min(1,max(0,(163-v-67*broad-45*reflection)/126))
          const value=5.5+light+2*reflection+1.5*tide+1.6*wave+.68*speck+1.2*streak-4.9*shadow
          const level=max(0,min(12,floor(value)))
          const deep=water[level],shoalColor=shoal[level]
          color=0
          for(let shift=0;shift<=16;shift+=8){
            const a=(deep>>shift)&255,b=(shoalColor>>shift)&255
            color|=round(a+(b-a)*shallows)<<shift
          }
          if(v<3+2*detail)color=wave>-.24?0x66c8c2:0x2f8d97
          else if(wave>.34&&tide>.13&&v>24)color=0x71c4c5
        }
        const p=(j*929+i)*4
        rgb[p]=color>>16;rgb[p+1]=(color>>8)&255;rgb[p+2]=color&255;rgb[p+3]=opacity
      }
    }
    d.putImageData(frame,0,0)
    c.drawImage(tile,1886,-640,1858,2720)
    // Shoreline cutouts retain the reeds, foaming rocks and stone faces
    // from Emerald Plains and the old market stream at their native scale.
    const parts={}
    function piece(key,src,left,top,width,height,shape){
      const a=canvas(width,height),d=a.getContext('2d')
      d.translate(-left,-top);d.clip(new Path2D(shape+'Z'))
      d.drawImage(src,src===woods?-1128:-1318,0)
      parts[key]=a
    }
    if(woods){
      piece('reed',woods,349,332,57,94,'M352 374L356 374L364 382L358 361L362 354L368 368L368 379L374 373L376 363L370 357L372 343L374 332L379 340L382 354L380 362L386 380L389 379L392 358L396 352L400 355L398 367L396 374L403 371L405 376L400 390L404 390L399 405L396 423L384 424L373 420L359 417L357 399L352 391L357 388L362 393')
      piece('pebble',woods,353,148,55,39,'M357 167L361 160L372 153L382 151L392 155L403 164L407 176L393 181L370 183L356 178')
      piece('mossy',woods,129,716,115,91,'M130 786L135 771L148 764L157 742L166 730L188 718L201 718L219 728L228 740L238 759L239 766L226 778L211 782L204 787L189 788L187 797L177 804L162 805L148 796L134 793')
      piece('riffle',woods,256,484,150,64,'M257 521L276 516L283 508L295 512L299 492L306 495L313 504L319 491L327 486L330 497L343 501L352 494L357 488L366 489L373 499L389 496L399 500L385 508L376 513L358 513L352 522L331 523L313 529L299 541L283 543L268 537')
      piece('eddy',woods,237,786,72,46,'M240 814L246 805L252 797L264 790L273 787L286 792L293 797L304 810L306 818L295 822L276 827L267 827L254 823L240 818')
    }
    piece('summit',original,193,251,104,65,'M195 299L210 285L221 275L239 262L253 256L266 258L276 264L286 280L292 286L284 298L268 307L235 312L214 309L196 306')
    piece('bulrush',original,148,224,64,91,'M149 249L154 249L163 260L157 229L161 226L171 245L175 270L178 247L181 259L182 234L189 224L194 226L191 245L185 255L185 274L192 257L204 248L205 253L198 273L212 268L209 275L199 289L196 310L181 315L176 311L171 299L168 297L162 281L157 276L160 272L165 276')
    function set(key,x,y,k=1,mirror=false){
      const im=parts[key]
      if(!im)return
      c.save();c.translate(round(x),round(y));c.scale(mirror?-1:1,1)
      const w=round(im.width*k),h=round(im.height*k)
      c.drawImage(im,-round(w/2),-h,w,h)
      c.restore()
    }
    function glints(x,y,w,h,n){
      for(let z=0;z<n;z++){
        const a=random()*PI*2
        const u=x+cos(a)*w*(.87+.22*random()),v=y+sin(a)*h+random()*4-2
        dot(u,v,round(2+random()*6),2,pick(['#59cecb9f','#edffffbf','#75e3e0ce']))
      }
    }
    function stone(x,y,k,key,mirror){
      const w=round((key==='pebble'?26:43)*k)
      const onShore=x-shore(y)<w+10||shore(y,2)-x<w+10
      if(onShore){
        c.save();c.beginPath()
        for(let j=-w;j<=w;j+=4)c.lineTo(shore(y+j),y+j)
        for(let j=w;j>=-w;j-=4)c.lineTo(shore(y+j,2),y+j)
        c.closePath();c.clip()
      }
      oval(x-3,y-5,w+4,round(w*.34),'#082d408a')
      glints(x,y-6,w+4,round(w*.28),round(.88*w))
      if(onShore)c.restore()
      set(key,x,y,k,mirror)
    }
    for(const [side,sign] of [[1,1],[2,-1]]){
      for(let y=-580;y<2110;y+=19+random()*32){
        if(side===1&&y>358&&y<828||side===2&&y>560&&y<892)continue
        const x=shore(y,side)
        const k=.62+random()*.63
        stone(x-sign*(8+random()*16),y,k,pick(['summit','pebble','mossy']),side===2)
        if(random()<.44)stone(x+sign*random()*31,y+11,k*.68,'pebble',side===1)
        if(random()<.23)set(random()<.51?'bulrush':'reed',x+sign*(3+random()*15),y+16,.71+random()*.47,random()<.5)
      }
    }
    // Downstream tongues of foam behind scattered boulders.
    for(const [x,y,k,kind] of [[2438,-170,.78,'summit'],[2362,-121,.81,'eddy'],
      [2221,83,.93,'summit'],[2295,107,.65,'pebble'],[2237,147,.71,'pebble'],[2228,224,.84,'eddy'],
      [2398,261,.65,'pebble'],[2367,294,.98,'summit'],[2327,323,.66,'pebble'],
      [2440,541,.81,'pebble'],[2454,576,1.13,'eddy'],[2507,594,.68,'pebble'],
      [2177,896,.73,'mossy'],[2338,910,.61,'pebble'],
      [2309,940,.78,'eddy'],[2328,962,.48,'pebble'],[2335,1026,.67,'pebble'],[2284,1050,.88,'eddy'],
      [2213,1184,.7,'pebble'],[2260,1218,.93,'summit'],[2285,1244,.87,'pebble'],
      [2458,1450,.93,'eddy'],[2423,1476,.74,'pebble'],[2531,1530,.63,'pebble']])
      stone(x,y,k,kind,y%2===0)
    for(const [x,y,k] of [[2260,178,.85],[2414,348,.66],[2202,924,.63],[2266,1015,.64],[2326,1274,.98]])
      set('riffle',x,y,k)
    // Dark timber retaining quay with short capped piles, open to the river.
    for(const [y,k,kind] of [[412,.7,'summit'],[427,.83,'pebble'],[461,.86,'summit'],[482,.77,'pebble'],
      [506,.87,'pebble'],[536,.75,'summit'],[554,.62,'pebble']])stone(shore(y)+3,y,k,kind,false)
    set('reed',shore(437),437,.87)
    set('reed',shore(512),512,.72,true)
    // A short run of planking slopes down to the right-hand mooring.
    for(let x=2098;x<=2216;x+=2){
      const y=round(608-(x-2130)*.68)
      dot(x,y,2,49,'#35232c')
      dot(x,y+49,2,8,'#0d424a')
      for(let j=0;j<3;j++){
        dot(x,y+2+j*15,2,14,['#83473c','#753e36','#593237'][j])
        dot(x,y+3+j*15,2,2,['#aa7148','#8e5043','#774037'][j])
        if(random()<.42)dot(x,y+6+j*15+random()*6,round(2+random()*5),2,'#502e3595')
      }
      if(random()<.73)dot(x,y+50,round(2+random()*5),2,'#77bfbd')
      if(random()<.53)dot(x+random()*10,y+52+random()*14,round(2+random()*9),2,'#547f8e')
      dot(x,y-4,2,5,'#667f36')
      if(random()<.23)dot(x-4,y-7,6,6,'#b2b84d')
    }
    for(const x of [2110,2164,2216]){
      const y=round(608-(x-2130)*.68),z=y-12
      oval(x,y+48,18,5,'#122e4080')
      dot(x-9,z,20,62,'#36222b')
      dot(x-7,z,16,59,'#604036')
      dot(x-7,z,4,59,'#8a4b33');dot(x+5,z,3,58,'#44283a')
      dot(x,z+13,3,40,'#6b3730')
      oval(x,z,10,7,'#332431');oval(x,z,8,5,'#996444');oval(x,z,5,3,'#73412e');dot(x-1,z-2,4,3,'#bb8050')
      dot(x+4,y+50,13,2,'#62ced3');dot(x+1,y+52,6,2,'#ace6ea')
      if(x!==2164){
        for(const k of [4,9]){
          dot(x-10,z+k,21,5,'#482c2f');dot(x-9,z+k,19,3,'#bf935c')
          dot(x-7,z+k,5,3,'#e6c389');dot(x+5,z+k,5,3,'#89543b')
        }
      }
    }
    for(const [side,sign] of [[1,1],[2,-1]]){
      for(let y=-630;y<2110;y+=26+random()*50){
        if(side===1&&y>360&&y<865||side===2&&y>565&&y<892)continue
        const x=shore(y,side)
        patch(x-sign*(30+random()*38),y,pick(['moss','berry','young','flowers','moss']),.8+random()*.52,random()<.55)
      }
      for(let y=-580;y<2290;y+=81+random()*115){
        if(side===1&&y>-130&&y<1562||side===2&&y>422&&y<1099)continue
        const x=shore(min(y,2180),side)
        oak(x-sign*(77+random()*93),y,1.25+random()*.9,pick([0,1,1,2]),random()<.5)
      }
    }
    // Break the seam between the long cut bank and the meadow.
    for(const [x,y,k,s] of [[2033,144,1.55,1],[2091,251,1.2,2],[2071,351,1.29,0],
      [2115,1162,1.16,2],[2138,1290,1.28,1],[2108,1457,1.8,0],
      [2470,336,1.48,1],[2520,440,1.65,0],[2594,617,1.28,2],[2412,1052,1.29,0],
      [2579,1083,1.46,1],[2533,1122,1.32,2],[2633,1341,1.86,1],[2676,1455,1.32,2]])
      oak(x,y,k,s,x%2===0)
    for(const [x,y,k] of [[2077,368,.84],[2054,851,.84],[2443,908,.92]])
      set('bulrush',x,y,k)
    // Low plants follow the high bank. Keep the workshop approach open.
    verge([[2118,372,'moss',.86],[2078,381,'moss',.84],[2090,415,'young',.76],[2124,443,'moss',.62],
      [2044,823,'moss',.89],[2010,868,'berry',.91],[2461,864,'young',.94],
      [2087,1139,'moss',1.22],[2090,1239,'young',1.38],[2160,1420,'moss',1.29],
      [2163,1467,'berry',.94],[2208,1490,'young',1.22]])
    verge([[2084,356,'berry',1.22],[2063,402,'flowers',.94],[2134,485,'flowers',.85],
      [2070,612,'flowers',.87],[2044,824,'berry',1.12],[2508,840,'moss',.86]])
  }
  streambank()

  // The stair foot and quay share an open stretch of paving. Keep the
  // plants at the porch ends so the walk from the bridge stays visible.
  seed=83520
  verge([[1898,526,'moss',.88],[1902,547,'flowers',.64],[1868,581,'moss',.69],
    [1874,603,'flowers',.63],[2082,458,'moss',.72],[2107,480,'flowers',.62]])
  // Overlap the foot of the steps with a dirt shoulder, following their
  // angle. No slabs should cover a stair riser or float on the hedge.
  for(let y=506;y<622;y+=2){
    const d=y-506
    const l=round(Math.max(1904,1997-d*2.05)+5*sin(.21*y)+6*random())
    const r=round(2014+6*sin(.18*y)+5*random()+d*.12)
    const grass=y<568
    dot(l,y,r-l,2,grass?'#a28d45':'#b68356')
    dot(l+4,y,r-l-9,2,'#b68356')
    if(grass&&random()<.26)tuft(r,y)
    if(random()<.38)grain(l+5+random()*(r-l-6),y+3)
  }
  for(const [x,y] of [[1973,535],[1935,554],[1970,554],[1920,573],[1954,573],
    [1936,592],[1970,592],[1922,611]])slab(x,y,28,14)
  lane([[2016,580],[2048,556],[2082,529]],22,.66)
  // Give the shop its own bank. The trees behind the slate roof are painted
  // first so they cannot hide the counter, loft window or sign.
  seed=48822
  borderCanopy([[2781,206,1.35],[2871,189,1.1],[2980,228,1.61],[2856,243,1.14]])
  seed=48822
  turf(2793,669,326,196)
  turf(2544,626,84,66)
  turf(2581,738,151,115)
  turf(2507,734,73,86)
  turf(2693,800,184,66)
  turf(2857,726,135,108)
  oak(3097,543,1.79,0,true)
  borderCanopy([[3102,606,1.44],[3062,432,1.58],[3060,501,1.17]])
  verge([[2480,602,'berry',1.13],[2462,627,'moss',.95],[3065,629,'moss',1.32]])
  // Contact shadows follow the real step and the front edge of the ice chests.
  for(let i=0;i<4;i++){
    oval(2774,601,227-i*7,49-i*4,'#2520392a')
    oval(2681,661,91-i*4,19-i*3,'#251c2c2a')
    oval(2929,645,88-i*4,20-i*3,'#231d3429')
    oval(2548,617,62-i*4,18-i*2,'#1d1d293d')
  }
  oak(2842,975,1.45,0)
  borderCanopy([[3124,607,1.16],[3106,940,1.35],[2972,926,1.52],[2874,911,1.33],
    [2740,966,1.68],[2579,982,1.25]])
  verge([[2500,663,'moss',.87],[2526,682,'flowers',.69],[2537,660,'moss',.84],
    [2850,838,'berry',1.05],[2783,854,'moss',1.19],[2480,857,'moss',1.1],
    [2553,847,'berry',1.13],[2618,882,'young',1.17],[2730,859,'flowers',.92],
    [2567,887,'moss',1.3],[2664,898,'moss',1.1],[2709,887,'berry',1.32],
    [2758,900,'young',1.08],[2812,878,'moss',1.38]])
  // Follow the walk mesh through the trees. Leave one last bend visible
  // beyond the end of the walk, for the next scene to meet under the canopy.
  function woodlandLane(){
    const oldSeed=seed
    seed=71546
    const trail=[[2904,709,29],...woodpath,[3345,822,19],[3407,831,15]]
    // Grassy verge, broad by the shop and shaded further down the path.
    turf(3001,738,124,94)
    turf(3110,776,154,100)
    turf(3269,830,174,109)
    borderCanopy([[2933,298,1.04],[3141,1027,1.51],[3036,1014,1.31],[2992,1054,1.39],[3230,430,1.33],[3340,445,1.11],[3431,404,1.36]])
    for(const tree of [[3085,632,1.58,0],[3244,652,1.65,1],[3378,690,1.74,0,true],
      [3066,682,1.56,1,true],[3168,736,1.83,0,true],[3280,784,1.76,1],
      [3397,760,1.38,2],[3451,861,1.64,0]]){
      oak(...tree)
    }
    // The farm's worn-earth strip is sampled in atlas pixels. The grass
    // edges fray independently of the smoother centreline for walking.
    const ground=canvas(402,76),g=ground.getContext('2d')
    if(woods){
      for(let i=0;i<402;i++){
        const u=i<201?i:401-i
        const v=round(639+.273*u+4*sin((u-39)*.03))
        g.drawImage(woods,489+u,v-38,1,76,i,0,1,76)
      }
      const edge=g.createLinearGradient(0,0,0,76)
      for(const [t,a] of [[0,0],[.16,1],[.84,1],[1,0]])edge.addColorStop(t,'rgba(0,0,0,'+a+')')
      g.globalCompositeOperation='destination-in'
      g.fillStyle=edge;g.fillRect(0,0,402,76)
    }
    let j=1
    for(let x=2906;x<3406;x+=2){
      while(x>trail[j][0])j++
      const [x0,y0,h0]=trail[j-1],[x1,y1,h1]=trail[j]
      const t=(x-x0)/(x1-x0),y=round(y0+(y1-y0)*t),h=round(h0+(h1-h0)*t)
      const l=round(h+sin(x*.21)*3+random()*4),r=round(h+cos(x*.13)*2+random()*5)
      dot(x,y-l,2,l+r,'#938140')
      dot(x,y-l+3,2,l+r-6,'#b68356')
      if(woods){
        c.globalAlpha=Math.min(1,(x-2904)/102)
        c.drawImage(ground,(x-2904)%402,0,2,76,x,y-h-17,2,2*h+34)
        c.globalAlpha=1
      }
      if(random()<.11)tuft(x,y+(random()>.5?r:-l),x>3020)
    }
    verge([[3036,675,'moss',.76],[3000,672,'flowers',1.03],[3074,700,'berry',.89],
      [3099,722,'moss',.76],[3121,697,'flowers',.92],[3136,738,'mushrooms',1.05],[3206,763,'berry',1.23],
      [3243,810,'rock',1.04],[3218,788,'flowers',.88],[3268,801,'mushrooms',.85],[3298,782,'moss',.91],[3350,775,'mushrooms',1.02],
      [2954,792,'berry',1.02],[2987,803,'moss',.84],[3033,832,'rock',.96],
      [3057,825,'mushrooms',.97],[3088,836,'berry',.97],[3118,834,'moss',.83],[3154,882,'moss',1.13],[3212,910,'mushrooms',.88],
      [3305,923,'berry',1.26],[3377,883,'moss',1.16]])
    // The crown silhouettes belong to the edge of the woods, behind
    // the shop. Leave the stair risers, posts and hanging sign clear.
    borderCanopy([[2992,939,1.29],[3101,944,1.25],[3213,981,1.65],
      [3340,979,1.62],[3441,921,1.6],[3496,820,1.9]])
    const shade=c.createLinearGradient(2938,0,3430,0)
    for(const [t,a] of [[0,0],[.24,.17],[.4,.39],[.59,.17],[.84,.44],[1,0]]){
      shade.addColorStop(t,'rgba(7,30,50,'+a+')')
    }
    const layer=canvas(492,480),ink=layer.getContext('2d')
    ink.translate(-2938,-510)
    ink.fillStyle=shade;ink.fillRect(2938,510,492,480)
    ink.globalCompositeOperation='destination-in'
    const fade=ink.createLinearGradient(0,510,0,990)
    for(const [t,a] of [[0,0],[.42,1],[.76,1],[1,0]])fade.addColorStop(t,'rgba(0,0,0,'+a+')')
    ink.fillStyle=fade;ink.fillRect(2938,510,492,480)
    c.drawImage(layer,2938,510)
    seed=oldSeed
    if(!grove)return
    // Render just the overhanging branches above the actors. Punch a
    // soft opening for each passing player, including visiting players.
    const x=2950,y=504,w=611,h=520
    const branches=canvas(w,h),b=branches.getContext('2d')
    b.translate(-x,-y)
    for(const [u,v,k,kind,flip] of [
      [3054,902,1.14,'crown',false],[3137,901,1.33,'crown',true],
      [3250,948,1.28,'young',true],[3349,931,1.49,'crown',true],
      [3105,634,1.06,'young',false],[3219,659,1.28,'crown',false],
      [3345,791,1.45,'young',true],[3426,832,1.63,'crown',false]
    ])grove.place(b,grove[kind],u,v,k,flip)
    b.globalCompositeOperation='source-atop'
    b.fillStyle='#03193350';b.fillRect(x,y,w,h)
    const cover=canvas(w,h),d=cover.getContext('2d')
    map.trail={x,paint(ctx,actors,size){
      let active=false
      for(const p of actors){
        if(p.x<x-72||p.x>x+w+72||p.y<y||p.y>y+h+size)continue
        if(!active){
          d.globalCompositeOperation='copy'
          d.drawImage(branches,0,0)
          d.globalCompositeOperation='destination-out'
          active=true
        }
        const u=p.x-x,v=p.y-y-size*.42,r=Math.max(66,size*1.16)
        const light=d.createRadialGradient(u,v,r*.52,u,v,r)
        light.addColorStop(0,'#000');light.addColorStop(1,'#0000')
        d.fillStyle=light;d.fillRect(u-r,v-r,2*r,2*r)
      }
      ctx.drawImage(active?cover:branches,x,y)
    }}
  }
  woodlandLane()
  // An uneven dirt shoulder, with the same worn paving as the square.
  // Compute distance in the ground plane so the strip stays connected
  // where the market alley forks off the approach.
  const paths=[]
  function footpath(points,radius,paving,density){
    const dist=(x,y)=>{
      let d=Infinity
      for(let i=1;i<points.length;i++){
        const [u,v]=points[i-1],a=points[i][0]-u,b=(points[i][1]-v)*1.55
        const k=Math.max(0,Math.min(1,((x-u)*a+(y-v)*1.55*b)/(a*a+b*b)))
        d=Math.min(d,Math.hypot(x-u-k*a,(y-v)*1.55-k*b))
      }
      return d
    }
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    for(let x=Math.min(...xs)-radius-9;x<=Math.max(...xs)+radius+10;x+=2){
      for(let y=round(Math.min(...ys)-radius*.7-6);y<=Math.max(...ys)+radius*.7+6;y+=2){
        const d=dist(x,y),edge=radius+4*sin(.08*x+.12*y)+2*cos(.23*x-.034*y)+random()*5-d
        if(edge<0)continue
        // At the square and the junction, blend into the existing earth
        // without a second grass lip across the middle of the street.
        const grassy=x>2080&&!(x>2715&&x<2830&&y>704&&y<780)||x>1990&&y<655||x>1995&&y>722||x>1910&&y>759||x>1820&&y>983
        const tint=pick(['#b68356','#b78457','#b58255','#b68456'])
        dot(x,y,2,2,grassy&&edge<4?'#978441':tint)
        if(edge>10&&random()<.007)dot(x,y,6,3,random()<.5?'#cd9657':'#aa794e')
        if(grassy&&edge<2&&random()<.075)tuft(x,y)
      }
    }
    for(let row=0;row<75;row++){
      const x=Math.min(...xs)+random()*(Math.max(...xs)-Math.min(...xs))
      const y=Math.min(...ys)-18+random()*(Math.max(...ys)-Math.min(...ys)+36)
      if(dist(x,y)<radius-17)oval(x,y,11+random()*10,4+random()*3,pick(['#964c340a','#eaa3550d','#e9a64d0e']))
    }
    paths.push([points,paving,density])
  }
  // Turn south behind the market, then curve back to its counter and camp.
  footpath([[1974,692],[1968,755],[1944,852],[1920,916],[1870,968],[1774,978],[1714,971]],38,24,.76)
  footpath([[1912,677],[1976,684],[2012,709],[2050,728]],60,32,.82)
  footpath([[2470,728],[2570,754],[2696,765],[2780,751],[2840,738]],61,37,.77)
  for(const [x,y] of [[2607,729],[2628,722],[2652,716],[2542,759],[2007,748],[1939,910],[1900,924],[1944,779],[1847,973]])grain(x,y)
  // A little paved entrance branches away from the traffic to the doorstep.
  footpath([[2932,688],[2838,743]],43,28,.90)
  // Lay flagstones after all shoulders, including both intersections.
  // Keep the closely spaced rows at the base of the stairs.
  for(const [x,y] of [[2924,674],[2888,694],[2926,694],[2870,712],[2907,712],[2850,731]]){
    laid.add(y*4096+x)
    slab(x,y,32,14)
  }
  for(const line of paths)lane(...line)
  // Short flared rows seat the ramps in their paths.
  for(const [x,y,d] of [[2050,728,-1],[2470,728,1]]){
    for(let i=0;i<2;i++)for(let j=-2;j<=2;j++){
      const u=x+d*(14+26*i+(j%2)*4)
      slab(u,y+16*j+i*2,22+round(random()*4),14)
    }
    for(let i=0;i<12;i++){
      const u=x+d*(11+random()*32)
      tuft(u,y+(i%2?1:-1)*(42+random()*9),i%3===0)
    }
  }
  verge([[2018,803,'moss',.95],[2010,833,'flowers',.85],[1985,918,'berry',1.01],
    [2017,926,'young',1.06],[1926,991,'flowers',1.03],[1908,774,'flowers',.68],
    [2521,802,'flowers',.8],[2667,835,'flowers',.8],[2817,804,'flowers',.86]])
  // Single-span dressed stone, viewed from the south. Keep the parapets
  // and the voussoirs at the sprite's native 2x scale. Project just the
  // walking surface onto the same gentle crown as the walk mesh.
  function stoneSpan(){
    seed=72813
    const left=2020,top=322
    const face=canvas(504,270)
    const front=face.getContext('2d')
    front.translate(-2010,-575)
    map.bridgeFront=face
    // Reflected vault and wet line, behind the masonry and under the arch.
    for(let x=2058;x<2462;x+=2){
      const dx=(x-2260)/121
      const y=858-78*sqrt(Math.max(0,1-dx*dx))
      dot(x,690,2,round(y)-690,'#122337a8')
      for(let i=0;i<32;i+=2)dot(x,y+i,2,2,i<8?'#0c1836b8':i<18?'#0d203971':'#10233a39')
      if(random()<.53)dot(x,y+28+random()*14,3+round(random()*8),2,'#10334b5c')
      if(abs(dx)<.85&&random()<.32)dot(x,y+32+random()*13,3+round(random()*6),2,'#74e3e252')
    }
    for(let col=0;col<240;col++){
      const x=left+2*col,src=840+col
      const q=Math.min(1,abs(x+1-2260)/210)**2
      // The carved rails already rise 14 px. Add 10 more at the ends
      // without rounding the two slopes separately at every course.
      const base=600+round(10*q)
      const far=round(28.5+7*q),near=round(54.5+7*q)
      const frontBase=base+29
      const from=base+2*far,to=frontBase+2*near
      c.drawImage(quarter,src,top,1,far,x,base,2,far*2)
      c.drawImage(quarter,src,top+far,1,near-far,x,from,2,to-from)
      c.drawImage(quarter,src,top+near,1,117-near,x,to,2,2*(117-near))
      for(let j=0;j<5;j++)dot(x,from+j*2,2,2,'rgba(63,37,63,'+(.25-.05*j)+')')
      // The front coping occludes the last few pixels of the feet.
      // At the two ends, the corner posts project above the coping.
      const edge=col<26||col>=214?Math.min(near,56):near
      const extra=round((near-edge)*(to-from)/(near-far))
      if(extra)front.drawImage(quarter,src,top+edge,1,near-edge,x,to-extra,2,extra)
      front.drawImage(quarter,src,top+near,1,20,x,to,2,40)
    }
    for(const x of [2099,2421]){
      for(let i=0;i<25;i++){
        const u=x+round(random()*82)-41
        dot(u,860+random()*9,2+round(random()*9),2,pick(['#84dee3','#c7fff4','#478dad','#58b9c5']))
      }
    }
    verge([[2046,844,'moss',.88],[2056,879,'flowers',.72],[2473,841,'moss',.88],
      [2497,848,'berry',.93],[2013,797,'flowers',.77],[2499,792,'flowers',.8]])
  }
  stoneSpan()
  for(const [x,y,w,h] of [[2958,713,28,13],[2989,734,25,12],[3020,752,20,11],[3054,775,17,9]]){
    slab(x,y,w,h)
  }
  // Keep the approved silhouette above the planting on both sides.
  c.drawImage(quarter,840,0,284,212,2480,260,568,424)
  for(const [x,y,u,v] of [[0,125,0,-511],[0,1447,0,2000],[122,0,-675,0],[2925,0,3650,0]]){
    const g=c.createLinearGradient(x,y,u,v)
    g.addColorStop(0,'#12243d00');g.addColorStop(.35,'#10243d49')
    g.addColorStop(1,'#0b1a31bf')
    c.fillStyle=g;c.fillRect(-864,-640,5024,2720)
  }
  c.restore()
  return map
}

// Pixelated surface glints and broken wakes in the lee of the boulders.
globalThis.plazaRipples=function(c,t,night){
  // Skip off-camera stretches, in particular for portrait viewports.
  const view=c.getTransform?.()
  if(view&&view.a>0&&view.a*2080+view.e>c.canvas.width+12)return
  const outside=(x,y,w,h)=>view&&view.a>0&&view.d>0&&(
    (x-w-24)*view.a+view.e>c.canvas.width||(x+w+24)*view.a+view.e<0||
    (y-h-24)*view.d+view.f>c.canvas.height||(y+h+24)*view.d+view.f<0)
  t=Math.floor(t*9)/9
  c.save()
  c.fillStyle='#cafdf8'
  for(const [x,y,w,h] of [[2360,-74,62,88],[2371,123,71,117],[2258,316,61,91],
    [2321,492,89,88],[2259,846,39,16],[2212,974,72,82],[2406,1158,48,121],
    [2418,1338,118,115],[2530,1552,46,73]]){
    if(outside(x,y,w,h))continue
    for(let i=0;i<19;i++){
      const p=(t*(.16+.045*(i%4))+i*.617+x*.002)%1
      const a=Math.sin(p*Math.PI),u=Math.round(x+w*Math.cos(i*9.9+y)+6*Math.sin(5*p+i)),v=Math.round(y+h*Math.sin(i*7.76+x)+34*p-17)
      c.globalAlpha=(.42-.33*night)*a*a
      c.fillRect(u,v,Math.ceil(a*(3+i%10)),2)
      if(i%6===0&&a>.81)c.fillRect(u+3,v-2,2,6)
    }
  }
  for(const [x,y,w] of [[2221,83,42],[2260,166,46],[2228,224,24],[2367,294,44],[2250,578,12],
    [2318,584,15],[2177,896,30],[2202,924,27],[2309,940,29],[2284,1050,26],[2260,1218,32],[2326,1262,41]]){
    if(outside(x,y,w,24))continue
    for(let i=0;i<14;i++){
      const p=(t*.89+i*.53+x*.011)%1
      const u=x+(i%2?1:-1)*(w*(.66+.33*Math.cos(i*8))+8*Math.sin(5*p+i))
      const v=y-4+p*22+Math.sin(i*4)*5
      c.globalAlpha=Math.sin(Math.PI*p)*(.76-.51*night)
      c.fillRect(Math.round(u),Math.round(v),i%4?4:2,2)
    }
  }
  c.restore()
}
