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
function island(c,img){
  c.save()
  c.translate(1120,207);c.scale(.71,.71)
  const r=rng(787)
  const shoal=c.createRadialGradient(0,0,3,0,0,122)
  shoal.addColorStop(0,'#d9fabe');shoal.addColorStop(.4,'#47e4cebd');shoal.addColorStop(1,'#39ccda00')
  c.save();c.scale(1,.32);oval(c,0,0,122,122,shoal);c.restore()
  for(let j=0;j<4;j++){
    const p=[]
    for(let i=0;i<73;i++){
      const a=i/72*PI*2,h=sin(5*a)*.082+r()*.057
      p.push([(66-j*3)*(1+h)*cos(a),(.91+h*1.8)*(17-j*1.8)*sin(a)+1])
    }
    poly(c,p,['#08ada65c','#eaffffcd','#64d6bf','#f7cd81'][j])
  }
  oval(c,-2,-2,52,11,'#fff3b0')
  oval(c,5,-4,38,9,'#b6a575')
  const crown=[[7,35],[13,23],[24,15],[39,9],[55,12],[69,20],[76,30],
    [80,15],[89,5],[106,2],[126,6],[141,10],[121,11],[110,19],
    [101,29],[119,22],[132,25],[146,34],[151,49],[138,41],[119,35],
    [105,39],[122,48],[130,60],[133,76],[124,65],[113,57],[99,57],
    [91,69],[87,69],[85,81],[80,95],[76,115],[61,115],[67,91],
    [73,68],[70,60],[57,52],[43,61],[38,67],[33,80],[35,57],
    [41,45],[50,40],[31,45],[26,50],[17,61],[12,79],[9,62],
    [15,47],[30,36],[45,33],[67,40],[52,24],[41,23],[29,25],[17,30]]
  for(const [x,y,k] of [[-29,-6,-.27],[20,-5,.36],[-7,-7,.51]]){
    c.save();c.translate(x,y);c.scale(k,abs(k));c.translate(-69,-114)
    clipArt(c,img,crown);c.restore()
  }
  for(let i=0;i<29;i++){
    const x=(r()-.5)*80,y=-5+r()*5,h=2+r()*5
    oval(c,x,y,h,h*.62,'#386253')
    oval(c,x-1,y-h*.4,h*.75,h*.5,['#6dac45','#a7c837','#6d9573'][i%3])
    oval(c,x-2,y-h*.69,h*.36,h*.17,'#cfea8d')
  }
  for(let i=0;i<40;i++){
    const x=(r()-.5)*155,y=2+r()*20
    if(abs(x)+y*3>61)stroke(c,'#fafff78c',.4+r(),[x,y],[x+2+r()*7,y-.75])
  }
  const veil=c.createRadialGradient(0,-19,12,0,-19,108)
  veil.addColorStop(0,'#72d8e580');veil.addColorStop(1,'#73c9ee00')
  oval(c,0,-19,108,108,veil)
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
    island(c,img)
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
  for(const [x,y,p,w] of glitter){
    const a=sin(t*2.7+p+x)*.55+.34
    if(a<.18||abs(x-1120)<65&&abs(y-188)<27)continue
    const u=x-3*sin(t+p),v=y+cos(t+p)
    c.globalAlpha=a*.75
    stroke(c,'#d5fff5',.75,[u,v],[u+w,v-.7])
    if(a>.83&&w<2)stroke(c,'#fff7c5',.8,[u+1,v-2],[u+1,v+1.2])
  }
  for(const [x,y,p,w] of whitecaps){
    const f=(.16*t+p)%1
    const power=sin(PI*f)**2
    if(power<.075||abs(x-1120)<100&&abs(y-188)<45)continue
    for(let i=0;i<w;i+=1.5){
      const u=x-45*f+i,v=y+f*12-i*.29+sin(i*.31-t)*1.1+sin(t*1.65+i*.14)*1.65
      const a=cos(i*.52+t*2)+sin(i*2.3+t*2.4)
      if(a<-.4)continue
      c.globalAlpha=power*min(1,i/8,(w-i)/8)*.57
      c.fillStyle='#bffbff';c.fillRect(u,v,1.8,.55+.41*a)
      if(a>1.4)c.fillRect(u,v+2.35,1.2,.7)
    }
  }
  // Two gulls, just silhouettes beyond the outlying cay.
  c.globalAlpha=.65
  for(let i=0;i<2;i++){
    const phase=t*.36+i*.63
    const u=1112+cos(phase)*72,v=148+sin(phase)*10+i*7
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
