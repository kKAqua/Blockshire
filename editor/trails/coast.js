// Sunshore's working jetty. Painted in the same 2:1 density as the estate.
// The original board is never mutated or read back (the world is sandboxed).
;(() => {
'use strict'
const {sin,cos,abs,PI,max,min,floor}=Math
const memo=new WeakMap()
function rng(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function layer(x,y,w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w*2;canvas.height=h*2
  const c=canvas.getContext('2d')
  c.setTransform(2,0,0,2,-x*2,-y*2)
  c.lineJoin='round';c.lineCap='round'
  draw(c)
  return ctx=>ctx.drawImage(canvas,x,y,w,h)
}
function poly(c,points,color,edge,width=1){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  if(color){c.fillStyle=color;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function stroke(c,color,width,...points){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function shape(c,path,color,edge,w=1){
  const p=new Path2D(path)
  if(color){c.fillStyle=color;c.fill(p)}
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}
}
function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fillStyle=color;c.fill()
}
function shade(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function clipArt(c,img,shape,x=0,y=0){
  c.save()
  c.translate(x,y)
  poly(c,shape);c.clip()
  c.drawImage(img,0,0,768,512);c.restore()
}

// Advect the caustic network through several scales of swell. The broad
// dark patches in the shallows are submerged reefs, fading out to open water.
function water(c){
  const r=rng(419)
  const left=731,w=(1480-left)*2,h=1024
  const frame=c.createImageData(w,h),out=frame.data
  const table=Float32Array.from({length:65536},()=>r()*2-1)
  function n(x,y){
    const i=floor(x),j=floor(y)
    const u=x-i,v=y-j,k=(j*256+i)&65535
    const a=u*u*(3-2*u),b=v*v*(3-2*v)
    return (1-b)*(table[k]*(1-a)+a*table[(k+1)&65535])+b*(table[(k+256)&65535]*(1-a)+a*table[(k+257)&65535])
  }
  for(let j=0,k=0;j<h;j++){
    const y=j*.5
    for(let i=0;i<w;i++,k+=4){
      const x=i*.5
      const shoal=n(x*.011,y*.019)
      const current=n(x*.053,y*.11),chop=n(x*.17,y*.37)
      const depth=max(0,min(1,(x-30+shoal*82+current*13)*.0029))
      const reef=max(0,min(1,(shoal-.29+current*.18+chop*.055)*3.5))*(1-depth*.79)
      const flow=chop*.09+current*.19
      const caustic=abs(n(x*.139+y*.038+flow,y*.236+flow)-.07+chop*.24)
      const rim=max(0,1-caustic*7)
      const surf=(rim*rim*88+rim*34)*max(.04,.9-depth*.9+current*.43)
      const far=max(0,1-y/138)*depth
      const light=(current*20+chop*9+n(x*.026,y*.034)*25+n(x*.49,y*.78)*4)*(1-depth*.49)-reef*56
      out[k]=5+depth*13+surf*1.62+far*34+max(0,light)*.58
      out[k+1]=216-depth*85+light+surf+far*47
      out[k+2]=201-depth*18+light*.53+surf+far*26
      out[k+3]=min(255,max(0,(x-4+(current+chop)*2)*8.6))
    }
  }
  c.putImageData(frame,0,0)
}
function headland(c,img,top){
  // Finish the two off-canvas tips of the coast, fading the surf outward.
  const x=768,y=top?0:454,w=top?34:22,h=top?100:58
  const tip=layer(x,y,w,h,d=>{
    d.save()
    if(top)d.transform(-.8,2.48,0,1,768*1.8,-768*2.48)
    else d.transform(-.76,-1.38,0,1,768*1.76,768*1.38)
    d.drawImage(img,0,0,768,512);d.restore()
    d.globalCompositeOperation='destination-in'
    d.fillStyle=shade(d,x+5,y,x+w,y,'#fff','#ffffffb0','#fff0')
    d.fillRect(x,y,w,h)
    d.fillStyle=shade(d,x,top?55:505,x,top?y+h:y,'#fff','#fff0')
    d.fillRect(x,y,w,h)
  })
  tip(c)
}
// A crescent cay behind the pier. Cache the land, reefs and vegetation on
// the sea layer; only the water outside the sand lip moves with the tide.
const cayX=1139,cayY=201
const shore=[[-85,-1,-1],[-80,-4,3],[-69,-8,7],[-65,-12,8],[-57,-14,12],
  [-51,-16,15],[-40,-15,17],[-33,-18,17],[-28,-16,14],[-18,-15,12],[-11,-14,8],
  [-5,-14,7],[2,-14,4],[9,-13,4],[14,-10,5],[22,-11,9],[31,-9,11],[43,-8,11],
  [52,-8,10],[59,-6,12],[68,-5,13],[76,-3,10],[80,0,7],[85,3,3]]
function rimAt(x,j){
  let k=1
  while(k<shore.length-1&&x>shore[k][0])k++
  const a=shore[k-1],b=shore[k]
  return a[j]+(x-a[0])*(b[j]-a[j])/(b[0]-a[0])
}
const snap=x=>Math.round(x*2)/2
function island(c,img){
  c.save()
  c.translate(cayX,cayY)
  const r=rng(787)
  const dot=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(snap(x),snap(y),snap(w),snap(h))}
  c.save();c.scale(1,.36)
  const shelf=c.createRadialGradient(0,0,18,0,0,126)
  shelf.addColorStop(0,'#72e4c3');shelf.addColorStop(.5,'#29d3babe');shelf.addColorStop(1,'#28bade00')
  oval(c,0,0,126,126,shelf)
  c.restore()
  for(let i=0;i<68;i++){
    const x=r()*200-100,y=r()*43-19
    if(abs(x)+abs(y)*1.7<118){
      const w=1+r()*7,h=.6+r()*1.45
      for(let j=0;j<3;j++)dot(x+j*1.5,y+j,w*(1+sin(x+j)*.5),h*.55,i%4?'#0c737b35':'#88ffe739')
    }
  }
  for(let x=-85;x<85;x+=.5){
    const a=snap(rimAt(x,1)+r()*.7),b=snap(rimAt(x,2)+r()*.8)
    const crest=snap(2+sin(x*.28)*.85+r()*1.6)
    const tide=snap(1.5+cos(x*.16)+r()*.9)
    dot(x,a-crest,.5,b-a+crest*2+tide,'#62e5ce89')
    dot(x,a-1,.5,b-a+tide+1,'#bdf9dcbf')
    dot(x,a,.5,b-a+.5,'#c99660')
    dot(x,a+.5,.5,b-a,'#ffce7a')
    dot(x,a+1,.5,max(.5,b-a-1-tide*.65),'#ffe9a7')
    if(sin(x*.14)+cos(x*.43)>.35)dot(x,b+3+crest,.5,1.5+cos(x*.87),'#0874772f')
    if(r()>.48)dot(x,b-1.5-r(),1,.5,'#fffae0')
    if(r()>.76)dot(x,b+crest+1,1+r()*3,.5,'#d9ffffb5')
    if(r()>.5)dot(x,a+r()*(b-a),.5+r()*1.5,.5,r()>.36?'#ce8d534c':'#fffae7')
  }
  // Borrow the coast's own palms, volcanic stone and hibiscus, including
  // their highlights. The clipped atlas is never modified or read back.
  function crop(x,y,k,ax,ay,d){
    c.save();c.translate(x,y);c.scale(k,abs(k));c.translate(-ax,-ay)
    c.clip(new Path2D(d));c.drawImage(img,0,0,1536,1024);c.restore()
  }
  const crown=[[7,35],[13,23],[24,15],[39,9],[55,12],[69,20],[76,30],
    [80,24],[85,14],[96,10],[110,9],[123,10],[139,17],[125,14],[115,17],[106,21],
    [101,29],[119,22],[132,25],[146,34],[151,49],[138,41],[119,35],
    [105,39],[122,48],[130,60],[133,76],[124,65],[113,57],[99,57],
    [91,69],[87,69],[85,81],[80,95],[76,115],[61,115],[67,91],
    [73,68],[70,60],[57,52],[43,61],[38,67],[33,80],[35,57],
    [41,45],[50,40],[31,45],[26,50],[17,61],[12,79],[9,62],
    [15,47],[30,36],[45,33],[67,40],[52,24],[41,23],[29,25],[17,30]]
  function palm(x,y,k){
    c.save();c.translate(x,y);c.scale(k,abs(k));c.translate(-69,-114)
    clipArt(c,img,crown);c.restore()
  }
  function boulder(x,y,k){
    oval(c,x,y,abs(k)*49,abs(k)*8,'#1939427d')
    crop(x,y,k,1325,779,'M1282 762L1288 739L1296 727L1312 719L1331 720L1352 727L1360 742L1363 766L1337 780L1315 782L1308 773Z')
  }
  function leaves(x,y,k){
    crop(x,y,k,1192,819,'M1137 800L1141 784L1154 770L1151 756L1163 759L1157 743L1171 743L1186 757L1202 742L1223 740L1215 755L1227 754L1221 766L1242 769L1236 784L1244 802L1227 815L1207 820L1198 812L1187 824L1168 821L1157 814L1141 819Z')
  }
  function grass(x,y,k){
    crop(x,y,k,1251,610,'M1204 597L1212 585L1233 591L1210 563L1228 568L1245 586L1222 546L1237 551L1252 573L1257 544L1266 556L1265 573L1277 553L1291 548L1274 575L1285 574L1261 611L1239 614L1226 597Z')
  }
  // Two masses with a low, open beach between them. Lower the contrast
  // of the far tree line before adding trunks and the sunlit front edge.
  poly(c,[[-73,0],[-63,-10],[-36,-17],[-4,-13],[16,-9],[42,-7],[61,1],[44,5],[16,-3],[-8,-2],[-46,7]],'#b6a563')
  for(const [x,y,w] of [[-42,-3,31],[-11,-8,19],[30,-3,26]]){
    oval(c,x+4,y+4,w+2,5,'#ac713e67');oval(c,x,y,w,6,'#466442')
  }
  palm(-4,-9,-.27);palm(-52,-5,.33);palm(17,-5,.23)
  boulder(-43,-3,.37);boulder(25,-3,-.22)
  boulder(-31,-6,.39);boulder(-14,-4,-.25)
  for(let i=0;i<7;i++){
    crop(-50+i*15,-1+r()*3,(i%2?1:-1)*(.17+r()*.09),648,141,
      'M571 118L577 90L599 84L608 61L636 69L660 47L683 58L710 93L702 118L691 132L665 139L639 129L616 139L585 133Z')
  }
  palm(-24,-5,.52);palm(-47,0,-.38);palm(31,0,.35);palm(50,-1,-.25)
  boulder(-68,3,-.25);boulder(-56,4,.15);boulder(-16,-2,.21)
  boulder(47,5,-.19);boulder(56,5,.13)
  for(const [x,y,k] of [[-59,2,.17],[-38,1,-.25],[-22,1,.14],[6,-3,.13],[27,3,-.19],[42,4,.14]])leaves(x,y,k)
  for(const [x,y,k] of [[-64,5,.18],[-46,4,-.16],[-31,3,.17],[-13,0,-.13],[21,3,.14],[36,5,.19],[51,6,-.15]])grass(x,y,k)
  crop(-40,12,.10,1060,767,'M993 792L1036 765L1011 752L1016 747L1042 752L1076 744L1084 728L1089 730L1085 747L1111 727L1117 730L1101 749L1124 744L1120 753L1086 761L1102 771L1099 774L1067 767L1040 779L1011 801Z')
  crop(34,8.5,.10,1255,465,'M1233 457L1249 456L1256 449L1260 458L1276 462L1262 466L1266 479L1253 471L1243 477L1245 464Z')
  for(const [x,y,k] of [[-89,7,.135],[-81,9,.074],[68,4,-.14],[86,5,.105],[93,6,-.064]]){
    oval(c,x,y+1,abs(k)*63,1.5,'#56e0ca')
    boulder(x,y,k);dot(x-4,y+.5,4,.5,'#c3fff7')
  }
  c.restore()
}
function shoreBreak(c,t){
  c.save();c.translate(cayX,cayY)
  for(let i=0;i<181;i++){
    const x=i-90,px=max(-85,min(85,x)),a=x*.23-t*1.5
    const y=rimAt(px,2)+2+sin(a)*1.05+sin(x*.55-t)*.58
    c.globalAlpha=.82
    if(cos(a*1.7)+sin(i*2.5)>.05){
      c.fillStyle='#f6fff4'
      c.fillRect(x,snap(y),1.5,.5)
      if(i%4===1)c.fillRect(x-1,snap(y+1),1,.5)
    }
    if(sin(a*.63)+cos(x*.41+t)>.25){
      c.globalAlpha=.49;c.fillStyle='#bbfff4'
      c.fillRect(x,snap(y+4+sin(a*.41)),2,.5)
    }
  }
  c.restore()
}

const ink='#361f24'
const posts=[646,700,759,821,884,945,1008,1071,1126,1172]
function post(c,x,y,length,wet){
  c.save();c.translate(x,y)
  const h=length
  poly(c,[[-6,-11],[6,-11],[6,h],[0,h+2],[-6,h]],shade(c,-6,0,6,0,'#80402b','#b56237','#864023','#47242a'),ink,1.2)
  poly(c,[[0,-8],[6,-12],[6,h],[0,h+2]],'#452324b0')
  stroke(c,'#f39e54',.7,[-5,-10],[-5,h-3])
  if(h>9)stroke(c,'#d67d46',.7,[-1,-7],[-1,6],[-2,9],[-2,h-2])
  if(h>9)stroke(c,'#512322',.65,[-4,-3],[-4,5],[-2,7],[-3,16])
  if(h>9)stroke(c,'#7f3c2a',.85,[3,-7],[3,3],[4,5],[4,15])
  poly(c,[[-6,-12],[-.5,-15],[6,-12],[6,-10],[0,-7],[-6,-10]],'#793522',ink,1)
  poly(c,[[-6,-12],[-.5,-15],[6,-12],[0,-9]],shade(c,-3,-14,3,-10,'#ffd379','#dc8143'),'#ffcc76',.5)
  stroke(c,'#b45b34',.5,[-3,-12],[0,-13],[2,-12],[0,-11],[-1,-11])
  stroke(c,'#ffedb7',.65,[-5,-12],[0,-14.6],[5,-12])
  if(wet){
    poly(c,[[-6,11],[-2,12],[0,10],[4,13],[6,11],[6,h+1],[-6,h+2]],'#0a3e4b6f')
    for(let i=0;i<3;i++){
      const a=i*2.1
      stroke(c,['#572827','#98553a','#40232a'][i],1.7,[-6,-6+a],[0,-4+a],[6,-6+a])
      stroke(c,'#ffdf97',.82,[-6,-6.5+a],[0,-4.6+a],[5,-6.5+a])
    }
    shape(c,'M-6 17L-11 19L-8 21L-4 20L0 22L9 20L10 17L7 18',null,'#d0fff6',.9)
  }
  c.restore()
}
function rope(c,x,u,y,sag,front){
  const path='M'+x+' '+y+'Q'+((u+x)/2)+' '+(y+sag*2)+' '+u+' '+y
  shape(c,path,null,'#4d2b28',front?2.8:3.3)
  shape(c,path,null,'#b87744',front?1.9:2.25)
  c.save();c.translate(0,-.6)
  shape(c,path,null,'#ffe2a0',.96)
  c.setLineDash([.85,3.5]);shape(c,path,null,'#9d593c',1.2);c.restore()
}
function jetty(c,img){
  const r=rng(1238)
  // Move the actual four-post pier, leaving the shell bank and rocks intact.
  clipArt(c,img,[[640,312],[647,309],[653,312],[672,303],[672,299],
    [679,296],[685,299],[685,307],[706,317],[706,315],[713,312],
    [719,315],[719,347],[715,351],[706,349],[706,335],[689,343],
    [689,359],[683,362],[675,359],[675,342],[653,331],[653,342],
    [646,344],[640,341]],29,-103)
  // Sea between the old south piles, before laying the wider deck.
  clipArt(c,img,[[706,235],[741,234],[754,233],[767,238],[766,249],
    [757,251],[740,264],[715,264],[706,255]],-44,102)
  c.save()
  c.fillStyle=shade(c,0,322,0,374,'#163451b0','#16345189','#16345113','#16345100')
  c.fillRect(648,322,534,52)
  for(let j=0;j<80;j++){
    const x=646+r()*537,y=345+r()*21
    oval(c,x,y,4+r()*11,.7+r()*2,'#06396617')
  }
  for(const x of posts){
    if(x>646)oval(c,x+4,360,6,2.7,'#12365f50')
    post(c,x,297,17,false)
  }
  for(let i=1;i<posts.length;i++){
    rope(c,posts[i-1]+5,posts[i]-5,293,6.2+i%3,false)
    rope(c,posts[i-1]+5,posts[i]-5,288,5.6+i%3,false)
  }
  poly(c,[[622,327],[1176,327],[1176,344],[646,344],[622,335]],shade(c,0,331,0,344,'#4c2328','#733327','#8e4325','#382031'),ink,1.4)
  for(let i=0;i<75;i++){
    const x=652+r()*486,y=339+r()*3
    stroke(c,i%3?'#401d25':'#c2753f',.6,[x,y],[x+2+r()*14,y+r()*.7])
  }
  let x=620
  while(x<1176){
    const w=1176-x<16?1176-x:8.5+r()*3.5
    const y=297+(x<644?2:0)+r()*1.6,b=335+r()*1.7-(x<645?1.3:0)
    const lean=r()*1.8-.9
    const tint=floor(r()*5)
    const body=['#c5793d','#dd8e48','#d48542','#e3984c','#b76739'][tint]
    const sun=['#edac63','#f9c07a','#f4b96c','#ffca78','#e7a45e'][tint]
    c.save();c.translate(x,0);c.transform(1,0,lean/(b-y),1,-lean*y/(b-y),0)
    poly(c,[[0,y],[w,y],[w,b+3],[w-1,b+4],[1,b+4],[0,b+3]],'#7a3b25',ink,1)
    const points=[[0,y+1],[1,y],[w-2,y-.5],[w,y+.5],[w,b-1],[w-1,b],[1,b],[0,b-1]]
    poly(c,points,shade(c,0,y,0,b,'#a35c34',body,sun,body),ink,.96)
    c.save();c.clip()
    for(let j=0;j<10;j++){
      const u=r()*w,z=y+r()*32,q=r()*17
      stroke(c,j%2?'#ffdc8d70':'#88472e61',.4+r()*.52,[u,z],[u+r()-.5,z+q*.35],[u+r()*1.4-.7,z+q])
    }
    if(r()<.42){
      const u=w*.28+w*r()*.47,z=309+r()*15
      oval(c,u,z,1.28,2.4,'#a3572a7a');oval(c,u+.15,z+.4,.6,1.4,'#713922a8')
      stroke(c,'#ffd080ad',.5,[u-1,z-2],[u-1.5,z+.1],[u-.5,z+3],[u-1,z+6])
    }
    c.restore()
    stroke(c,'#ffdb8e',.63,[1,y+.8],[w-2,y+.38])
    stroke(c,'#ffce7f',.83,[1,b-.8],[w-1,b-.72])
    stroke(c,'#945135',.63,[w-2,b-3],[w-2.7,b+.5],[w-3,b+2.7])
    for(const h of [y+3,b-3]){
      oval(c,w*.53,h+.5,.89,.7,'#ffdb89')
      oval(c,w*.53,h,1,.85,'#6a342a')
      oval(c,w*.53-.25,h-.28,.45,.32,'#e8dbab')
    }
    c.restore();x+=w
  }
  for(const x of posts){
    poly(c,[[x-6,298],[x+6,298],[x+14,308],[x+6,311],[x,308]],'#4d24375c')
    post(c,x,297,2,false)
  }
  // Small mooring fittings and lashing by the boat.
  for(const y of [305,328]){
    oval(c,1168,y+1,4,1.55,'#673227')
    stroke(c,'#322336',2,[1168,y],[1168,y-3])
    stroke(c,'#322336',2.5,[1165,y-3],[1171,y-3])
    stroke(c,'#f0cf8b',.84,[1165,y-3.9],[1171,y-3.9])
  }
  c.restore()
}
function closeRail(c){
  for(let i=1;i<posts.length;i++){
    const a=posts[i-1]+5,b=posts[i]-5
    if(i%3===0||i===1)continue
    rope(c,a,b,332,5.5+i%2,true)
  }
  for(const x of posts)post(c,x,336,x===646?9:18,x>646)
}

function skiff(c,fixed){
  const timber=shade(c,0,-5,0,26,'#a54828','#e78c3e','#96532e','#682e26','#41202a')
  const gunwale='M-39 -6L-31 13Q-12 27 24 17Q41 11 50 -10Q25 3 -11 0Z'
  // Shadowed inside of the boat and crosswise oak seats.
  shape(c,'M-39 -6L-27 -19Q12 -23 50 -10Q28 8 -32 10Z','#934724',ink,2.8)
  shape(c,'M-32 -8L-25 -15Q10 -18 44 -10Q29 -1 -15 4Z',fixed?'#5c2b28':'#24667c',ink,.9)
  if(!fixed){
    shape(c,'M-31 -5L-24 -9L-17 -8L-12 -12L0 -9L8 -12L25 -9L31 -10L37 -7L19 3L-15 4Z','#33b6bb')
    stroke(c,'#b2f6dc',1,[-25,-5],[-17,-6],[-12,-5],[-8,-6])
    stroke(c,'#d1ece4',1,[11,-8],[16,-7],[22,-8])
  }
  for(const x of [-25,-8,11,26]){
    if(!fixed&&x===11)continue
    const y=abs(x)*.1-16,z=x===26?-3:2
    poly(c,[[x,y],[x+6,y-.5],[x+1,z],[x-6,z]],shade(c,x,y,x,z,'#fbc477','#c27440','#864125'),ink,.9)
    stroke(c,'#ffca6e',.75,[x,y],[x-5,z])
  }
  shape(c,'M-39 -6L-27 -19Q12 -23 50 -10',null,'#562721',3.4)
  shape(c,'M-39 -6L-27 -19Q12 -23 50 -10',null,'#fdba63',1.7)
  shape(c,gunwale,timber,ink,1.65)
  shape(c,'M-34 4Q-11 17 25 9Q39 5 44 0',null,'#682c26',1.3)
  shape(c,'M-33 9Q-6 21 25 13Q36 9 41 5',null,'#69322c',.95)
  shape(c,'M-32 10Q-9 22 24 14',null,'#cd7240',.8)
  if(fixed){
    shape(c,'M-37 -3Q7 13 46 -5L42 1Q10 18 -35 3Z','#148585','#532d2d',1)
    shape(c,'M-35 2Q9 17 42 0',null,'#6ddfba',.82)
  }
  shape(c,'M-39 -6Q6 11 50 -10',null,'#47222b',4.4)
  shape(c,'M-39 -6Q6 11 50 -10',null,'#ffac55',2.35)
  shape(c,'M-39 -7Q6 10 50 -11',null,'#ffe095',.85)
  for(const [x,y] of [[-33,-4],[-17,.5],[15,1],[34,-4]]){
    poly(c,[[x-2,y-2],[x+1,y-2],[x+3,y+15],[x+1,y+16]],'#824326',ink,.7)
    stroke(c,'#ffbb5d',.7,[x-1.5,y-1.5],[x+1,y+12])
    oval(c,x,y+3,.68,.74,'#ffd582')
  }
  if(!fixed){
    // Exposed ribs and a deep breach; water is visible through the planking.
    poly(c,[[-14,-.4],[-8,-2],[-4,1],[4,-1],[11,.3],[7,4],[10,6],[5,8],
      [10,11],[6,12],[8,16],[2,15],[6,20],[-8,19],[-11,15],[-6,12],
      [-13,10],[-8,8],[-13,6],[-8,4]],'#47242c',ink,1.2)
    stroke(c,'#c38752',2,[-4,-.5],[-2,17])
    stroke(c,'#eca964',1.3,[6,6],[4,20])
    poly(c,[[-12,15],[-7,14],[-7,11],[0,14],[5,12],[7,17],[13,18],[9,22],[-9,20]],'#158ab0')
    stroke(c,'#a0e3d8',1.25,[-10,14],[-7,12],[0,15],[3,13],[9,14])
    stroke(c,'#e9aa5f',1.35,[-15,6],[-8,8],[-13,10])
    stroke(c,'#efae62',1,[10,6],[6,8],[11,10])
    // Snapped spar and two torn fragments of the old sail.
    poly(c,[[-4,-9],[-12,-32],[-8,-29],[-7,-37],[-3,-30],[0,-34],[2,-9]],'#8f4426',ink,1.5)
    stroke(c,'#f7a654',1.6,[-10,-29],[-4,-12])
    poly(c,[[-10,-26],[-21,-23],[-33,-19],[-36,-10],[-34,-8],[-26,-16],
      [-28,-10],[-22,-9],[-17,-16],[-15,-12],[-11,-20],[-7,-20]],'#eac18a','#67302a',1)
    stroke(c,'#fff2b9',1.3,[-11,-25],[-27,-20],[-32,-16])
    stroke(c,'#bb5a3c',2,[-10,-23],[-24,-18])
    shape(c,'M-7 -21Q-4 -8 17 -7L20 -1L23 -7L26 -4L29 -10L4 -13Z','#eec387',ink,1)
    stroke(c,'#6b3524',4,[5,-10],[32,-24])
    stroke(c,'#de9240',1.8,[6,-11],[32,-25])
    return
  }
  // Finished rig. A coral pennant and a broad turquoise reef band.
  shape(c,'M-35 -8Q-8 -47 0 -74L46 -10',null,'#67322c',1.25)
  stroke(c,'#341b21',4.3,[0,-8],[0,-80])
  stroke(c,'#b86930',2.7,[0,-9],[0,-80])
  stroke(c,'#ffcb72',.82,[-1,-9],[-1,-79])
  shape(c,'M-2 -76Q-10 -81 -17 -78L-25 -76L-19 -73L-24 -69Q-11 -73 -2 -68Z','#db4137',ink,1.22)
  shape(c,'M-2 -76Q-10 -81 -17 -78L-25 -76',null,'#ffb354',.91)
  oval(c,0,-81,2.6,2.7,ink);oval(c,0,-81,1.8,2,'#ffb74c')
  const canvas=shade(c,2,-42,37,-32,'#efbb77','#fffbd8','#ffe8a9','#d5833f')
  shape(c,'M3 -69Q33 -51 36 -20Q22 -19 3 -13Q11 -39 3 -69Z',canvas,ink,1.36)
  shape(c,'M6 -27Q18 -32 35 -33L36 -25Q20 -24 5 -20Z','#198983')
  shape(c,'M6 -28Q18 -33 34 -34',null,'#68d4bc',1.3)
  shape(c,'M7 -33Q18 -38 33 -39',null,'#c4884e',.75)
  shape(c,'M7 -58Q22 -44 24 -18',null,'#c9956280',.9)
  shape(c,'M-4 -66Q-30 -42 -26 -22L-4 -15Q-14 -36 -4 -66Z',shade(c,-26,0,-3,0,'#d3854b','#ffe4a5','#fff9d4','#f4c778'),ink,1.34)
  shape(c,'M-26 -33L-9 -27L-7 -22L-26 -28Z','#21968d')
  stroke(c,ink,3.4,[-4,-12],[37,-19])
  stroke(c,'#dd843f',1.75,[-4,-12],[37,-19])
}

function prepare(img){
  const r=rng(576)
  const sea=layer(731,0,749,512,c=>{
    water(c)
    headland(c,img,true);headland(c,img,false)
    // Cool the distant land independently from the foreground boat.
    const land=layer(cayX-130,cayY-70,260,128,d=>{
      island(d,img)
      d.globalCompositeOperation='source-atop'
      d.fillStyle=shade(d,0,cayY-60,0,cayY+20,'#6bc5e123','#46aed31d','#9acee215')
      d.fillRect(cayX-130,cayY-70,260,128)
    })
    land(c)
  })
  const deck=layer(614,163,582,221,c=>jetty(c,img))
  const rail=layer(635,312,550,58,closeRail)
  const boats=[false,true].map(f=>layer(-47,-90,104,120,c=>skiff(c,f)))
  const glitter=Array.from({length:320},()=>[756+r()*733,5+r()*499,r()*PI*2,r()*7+1])
  const whitecaps=Array.from({length:29},()=>[784+r()*706,r()*518,r(),17+r()*50])
  const art={sea,deck,rail,boats,glitter,whitecaps}
  memo.set(img,art)
  return art
}
function back(c,img,t=0,fixed=false){
  if(!img)return
  const {sea,deck,boats,glitter,whitecaps}=memo.get(img)||prepare(img)
  c.save();c.lineCap='round';c.lineJoin='round'
  sea(c)
  const tide=floor(t*7)/7
  shoreBreak(c,tide)
  for(const [x,y,p,w] of glitter){
    const a=sin(t*2.7+p+x)*.55+.34
    if(a<.18||abs(x-cayX)<99&&abs(y-185)<48)continue
    const u=x-3*sin(t+p),v=y+cos(t+p)
    c.globalAlpha=a*.75
    stroke(c,'#d5fff5',.75,[u,v],[u+w,v-.7])
    if(a>.83&&w<2)stroke(c,'#fff7c5',.8,[u+1,v-2],[u+1,v+1.2])
  }
  for(const [x,y,p,w] of whitecaps){
    const f=(.16*tide+p)%1
    const power=sin(PI*f)**2
    if(power<.075||abs(x-cayX)<149&&abs(y-185)<61)continue
    for(let i=0;i<w;i+=1.5){
      const u=x-45*f+i,v=y+f*12-i*.29+sin(i*.31-tide)*1.1+sin(tide*1.65+i*.14)*1.65
      const a=cos(i*.52+tide*2)+sin(i*2.3+tide*2.4)
      if(a<-.4)continue
      c.globalAlpha=power*min(1,i/8,(w-i)/8)*.57
      c.fillStyle='#bffbff';c.fillRect(snap(u),snap(v),2,snap(.55+.41*a))
      if(a>1.4)c.fillRect(snap(u),snap(v+2.35),1,.5)
    }
  }
  // Two gulls, just silhouettes beyond the outlying cay.
  c.globalAlpha=.65
  for(let i=0;i<2;i++){
    const phase=t*.36+i*.63
    const u=1157+cos(phase)*76,v=140+sin(phase)*7+i*6
    const wing=1.4+sin(t*3.3+i*3.2)*1.8
    stroke(c,'#176689',1.2,[u-5,v-wing],[u-3,v-wing-.6],[u,v],[u+2,v-wing],[u+4,v-wing+.4])
    stroke(c,'#fffee5',.85,[u-5,v-wing-.7],[u-3,v-wing-1.3],[u,v-.6],[u+2,v-wing-.7],[u+4,v-wing-.4])
  }
  c.globalAlpha=1
  deck(c)
  for(const x of posts.slice(1)){
    const a=sin(t*2+x)
    stroke(c,'#cdf7f2b5',.8,[x-9-a,356],[x-4,359+a],[x+5+a,358+a],[x+9,356])
  }
  const bob=sin(t*2.15)*1.18
  const waterline=fixed?316:322
  const x=1219+sin(t*1.1)*.86,y=waterline+bob
  oval(c,x+3,337,42,10,'#0a375e63')
  oval(c,x+1,335,36,8,'#10274b89')
  rope(c,1168,x-30,302+(.5*bob),8,false)
  c.save();c.translate(x,y)
  c.rotate((fixed?0:.147)+.017*sin(t*1.8))
  boats[fixed?1:0](c)
  c.restore()
  shape(c,'M1168 326Q1177 338 1190 '+(y+6),null,'#643427',1.95)
  shape(c,'M1168 326Q1177 338 1190 '+(y+6),null,'#ffe0a5',1.1)
  for(let i=0;i<44;i++){
    const a=(i-19)/23
    const u=x+a*44,v=340-16*a*a+.75*sin(t*2.1+i)+.63*cos(i*3.7)+bob*.35
    if(sin(i+t*1.5)>-.34)stroke(c,'#daffef',.72,[u,v],[u+2,v-.3])
    if(cos(i*4+t*2)>.52)stroke(c,'#bbfdf8ba',1,[u,v+3],[u+3,v+3.25])
  }
  c.restore()
}
function front(c,img,t,fixed,x,y){
  memo.get(img)?.rail(c)
}
window.coastTrail={back,front}
})()
