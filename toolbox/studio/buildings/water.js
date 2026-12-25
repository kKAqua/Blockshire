// All statues share the centre of the top step (0,-51). New art can be
// registered here, or imported as a transparent PNG in Editor practice.
globalThis.plazaStatues={
  sprout(g,{box,line,face,oval}){
    const leaf=(side,dy)=>{
      g.save();g.translate(0,dy);g.scale(side,1)
      if(side<0){g.translate(0,-87);g.scale(.93,.86);g.translate(0,87)}
      const outline=[[0,-86],[6,-95],[16,-100],[30,-101],[36,-100],[36,-88],[33,-80],[26,-75],[13,-75],[4,-79]]
      face(outline.map(([x,y])=>[x+1,y+4]),'#302737')
      face(outline.map(([x,y])=>[x,y+2]),'#926331')
      face(outline,'#463135')
      face([[2,-86],[8,-94],[18,-98],[34,-99],[33,-88],[29,-80],[24,-77],[12,-77],[5,-81]],'#789735')
      face([[3,-86],[8,-94],[18,-98],[34,-99],[26,-92],[16,-90],[9,-83]],'#c2dd49')
      face([[5,-84],[17,-91],[30,-95],[26,-86],[12,-80]],'#a4c534')
      face([[11,-94],[19,-97],[31,-98],[21,-95],[16,-93]],'#f2f57b')
      face([[12,-77],[23,-78],[32,-84],[28,-78],[24,-76]],'#485733')
      line(4,-83,20,-90,'#618631',2)
      line(4,-84,19,-91,'#f3e577')
      line(19,-91,26,-92,'#d9e872')
      line(13,-88,14,-92,'#eced73')
      box(19,-97,6,1,'#fffcaa');box(33,-98,1,6,'#ffe897')
      g.restore()
    }
    oval(0,-52,24,8,'#493231')
    oval(-1,-55,23,7,'#cb7838')
    face([[-22,-55],[-15,-62],[-5,-65],[7,-65],[18,-61],[22,-55],[10,-51],[-8,-51]],'#f2ac45')
    face([[-7,-63],[8,-65],[21,-56],[13,-53],[2,-58]],'#a45834')
    line(-16,-59,-7,-62,'#ffe67d',2)
    leaf(-1,-8);leaf(1,-13)
    face([[-5,-89],[0,-95],[5,-92],[4,-69],[9,-63],[1,-60],[-6,-63],[-3,-73]],'#442c31')
    box(-2,-89,5,27,'#7e9d31');box(-2,-86,2,22,'#d1e155');box(2,-89,1,24,'#59692a')
    line(-3,-66,-10,-62,'#e4d757',2);line(2,-66,9,-62,'#8f7d2d',2)
    box(-1,-91,3,4,'#ffed88')
  },
  crystal(g,{face,box}){
    for(const [x,y,w] of [[-15,-85,10],[14,-90,10],[0,-116,15]]){
      const h=y+2*w
      face([[x,y],[x+w,h],[x+w,-57],[x,-49],[x-w,-57],[x-w,h]],'#382c4b')
      face([[x,y+3],[x+w-2,h],[x,-51],[x-w+2,h]],'#8de5f5')
      face([[x,y+3],[x,h+4],[x-w+2,h]],'#edffff')
      face([[x,h+4],[x+w-2,h],[x+w-2,-58],[x,-51]],'#5462ae')
      face([[x,h+4],[x-w+2,h],[x-w+2,-58],[x,-51]],'#529bcc')
      box(x-3,h+6,2,10,'#b7ffff')
    }
  }
}
// Hand-pixelled in a 2:1 footprint. The cap, water, sculpture and light have
// separate origins so changing the sculpture can't affect navigation or odds.
globalThis.makeWishingPool=function(){
  const {PI,cos,sin,round,floor,sqrt}=Math, tau=PI*2
  const surface=()=>{const a=document.createElement('canvas');a.width=280;a.height=216;return a}
  const base=surface(),water=surface(),top=surface()
  let g,seed=12548
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const use=c=>{g=c.getContext('2d');g.setTransform(1,0,0,1,140,133);g.imageSmoothingEnabled=false}
  function box(x,y,w,h,ink){g.fillStyle=ink;g.fillRect(round(x),round(y),round(w),round(h))}
  function oval(x,y,w,h,ink){
    for(let i=-h;i<=h;i++){
      const dx=round(w*sqrt(1-(i/(h+.32))**2))
      box(x-dx,y+i,2*dx+1,1,ink)
    }
  }
  function line(x,y,u,v,ink,width=1){
    const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)))||1
    for(let i=0;i<=n;i++)box(x+(u-x)*i/n,y+(v-y)*i/n,width,width,ink)
  }
  // Rasterise slanted brick faces and facets on the same grid as the sprites.
  function face(pts,ink){
    const ys=pts.map(p=>p[1])
    for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
      const cuts=[]
      for(let i=0;i<pts.length;i++){
        const [x1,y1]=pts[i],[x2,y2]=pts[(i+1)%pts.length]
        if((y1>y)!==(y2>y))cuts.push(x1+(x2-x1)*(y-y1)/(y2-y1))
      }
      if(cuts.length)box(Math.min(...cuts),y,Math.max(...cuts)-Math.min(...cuts)+1,1,ink)
    }
  }
  function flag(x,y,u,v){
    const dark='#47283c',cloth=['#388e80','#ad3c52','#ed9d37','#3b86a5','#c64a48']
    for(const [a,b] of [[x,y],[u,v]]){
      oval(a,b,6,2,'#41402d66')
      box(a-2,b-29,5,30,dark);box(a-1,b-28,3,27,'#865143');box(a-1,b-26,1,24,'#c18756')
      box(a-3,b-28,7,4,dark);box(a-2,b-27,5,2,'#c78d43')
      box(a-1,b-30,3,2,'#fece73')
    }
    const pos=t=>[x+(u-x)*t,y+(v-y)*t-25+sin(PI*t)*6].map(round)
    for(let i=0;i<5;i++){
      const [a,b]=pos(i/5),[m,n]=pos((i+1)/5)
      line(a,b,m,n,dark,2)
      const p=round((a+m)/2),q=round((b+n)/2)+10
      face([[a,b+1],[m,n+1],[p,q]],dark)
      face([[a+1,b+2],[m-1,n+2],[p,q-1]],cloth[i])
      line(a+1,b+1,m-1,n+1,'#ffd78b')
    }
  }
  use(base)
  oval(2,4,121,65,'#693d3d4d');oval(0,0,119,64,'#936146');oval(0,0,116,62,'#777339')
  oval(0,0,115,61,'#9ca646');oval(-2,-2,111,60,'#afb543')
  for(let i=0;i<780;i++){
    const a=rand()*tau,r=96+rand()*23,x=cos(a)*r,y=sin(a)*r*.54
    box(x,y,rand()*4+1,rand()*2+1,['#b5bc4d','#dfc46a','#84953c','#768339','#c6ba57'][i%5])
    if(i%7===0)line(x,y,x+2,y-3,'#738237')
    if(i%34===0){box(x-1,y,4,2,'#fff8ca');box(x,y-1,2,4,'#fff9d4');box(x,y,2,1,'#ef942f')}
  }
  for(const sign of [-1,1])flag(103*sign,-26,53*sign,-55)
  const ink='#362736',trim='#66494b'
  // A projecting lower lip, a course of blocks, coping and a recessed teal lining.
  for(const [y,w,h,c] of [[2,101,54,ink],[0,101,53,'#64515a'],[-3,101,53,'#aa8772'],[-4,99,52,'#dfbb8e'],[-5,97,51,trim],[-13,97,51,ink],[-16,100,52,ink],[-18,100,52,'#ad8d80'],[-19,99,52,'#ead2ac'],[-20,97,51,'#d6b998']])oval(0,y,w,h,c)
  const ring=(t,r,dy)=>[round(cos(t)*r),round(sin(t)*r*.52+dy)]
  for(let i=0;i<24;i++){
    const a=tau*i/24,b=a+tau/24
    if(i<12){
      const p=ring(a,96,-13),q=ring(b,96,-13)
      face([p,q,[q[0],q[1]+9],[p[0],p[1]+9]],['#806067','#9c7670','#8e6869'][i%3])
      line(...p,p[0],p[1]+9,'#4e3546')
      line(p[0]-2,p[1]+2,p[0]-2,p[1]+8,'#b28d7d')
      line(...ring(a,99,-18),...ring(b,99,-18),'#ffe4af',2)
      line(...ring(a,99,-17),...ring(a,99,-14),'#6a4b52')
    }
    const p=ring(a,99,-19),q=ring(a,87,-19),r=ring(b,87,-19),s=ring(b,99,-19)
    face([p,q,r,s],['#eac89d','#e0b994','#e8c6a1','#dab79c'][i%4])
    line(...p,...q,'#83605a');line(p[0]+1,p[1],q[0]+1,q[1],'#ffdfab')
    for(let k=0;k<4;k++)box(...ring(a+.04+rand()*.18,90+rand()*6,-19),1+rand()*2,1,k<2?'#ffdfaf':'#bc9783')
  }
  oval(0,-19,87,45,ink);oval(0,-18,86,44,'#73606b')
  oval(0,-16,85,43,'#305065');oval(0,-15,84,41,'#19747e')
  oval(0,-13,82,39,'#229c9b');oval(-1,-10,78,35,'#3bbdb1')
  oval(0,-8,68,29,'#56cdc0');oval(4,-10,46,19,'#279a9c')
  for(let i=0;i<130;i++){
    const a=rand()*tau,r=sqrt(rand())*78
    box(cos(a)*r,-14+sin(a)*r*.46,1+rand()*5,1,['#298ea3','#73e4bd','#6ecdb0','#388da7'][i%4])
  }
  function pedestal(y,w,h){
    oval(0,y,w,h,ink);oval(0,y-2,w-1,h,'#4b4556')
    oval(0,y-5,w-1,h,'#a4856e');oval(0,y-6,w-1,h,'#ffcf79')
    oval(0,y-8,w,h,ink);oval(0,y-10,w,h,'#c09566');oval(0,y-11,w-2,h-1,'#ffde97')
    oval(0,y-11,w-5,h-3,'#96765f')
  }
  use(top)
  pedestal(-14,36,17)
  oval(0,-26,25,11,ink);box(-25,-47,51,21,ink)
  oval(0,-28,23,11,'#38525b')
  for(const [x,w,c] of [[-23,12,'#497e7a'],[-11,17,'#4a6467'],[6,13,'#384755'],[19,5,'#303749']]){
    box(x,-47,w,20,c);box(x,-46,2,20,'#9fa57c')
  }
  pedestal(-44,32,14)
  function gem(x,y){
    for(const [w,h,color] of [[8,10,ink],[7,9,'#c78644'],[6,8,'#ffdf83'],[4,6,'#1c5660'],[3,5,'#46ceaf']])
      face([[x-w,y],[x,y-h],[x+w,y],[x,y+h]],color)
    box(x-1,y-2,2,3,'#f9ffd7')
  }
  gem(0,-29)
  // A gilt relief on the front of the basin repeats the plinth's inlay.
  gem(0,42)
  for(const s of [-1,1]){
    flag(s*102,25,s*57,52)
    for(const [x,y,h] of [[43,53,9],[50,56,7],[34,57,6],[108,7,10],[114,1,6],[103,11,5]]){
      oval(s*x,y,4,1,'#735040')
      box(s*x-2,y-h,5,h,'#914e39');box(s*x-2,y-h,4,h-1,'#ffcf7f');box(s*x-2,y-h,2,h-2,'#fff3bb')
    }
  }
  let step='',current
  function animate(t,statue,custom){
    use(water);g.clearRect(-140,-133,280,216);g.drawImage(base,-140,-133)
    const ripple=floor(t*7),drop=floor(t*9)
    for(let i=0;i<33;i++){
      const a=i*2.4,r=60+13*sin(i*5.1)
      const x=r*cos(a),y=r*.47*sin(a)-14,k=(ripple+3*i)%13
      box(x+k*.54,y,k<6?k:12-k,1,k===4?'#fbffff':'#a1fae0')
      if(k===4)box(x+3,y-2,1,5,'#fffce6')
    }
    for(const side of [-1,1]){
      for(const j of [-1,1]){
        const tx=side*(j<0?66:55),ty=j<0?-27:7,px=side*(j<0?29:21),py=j<0?-54:-43
        for(let k=0;k<32;k++){
          const r=k/31,x=px+(tx-px)*r,y=py+(ty-py)*r*r-31*r*(1-r)
          box(x-2,y,5,4,'#14728d');box(x-2,y-1,4,4,'#65d9dc')
          if((k-drop*3+128)%8<5)box(x-1,y-2,2,4,'#e2ffed')
        }
        for(let k=0;k<13;k++){
          const v=(drop+5*k)%12/12,dx=sin(k*55)*12
          box(tx+dx*v,ty-4*v*(1-v)*(k%5+3),2,2,k%3?'#c2ffff':'#f8ffff')
        }
        box(tx-7,ty+1,15,2,'#dbfff1');box(tx-4,ty+3,10,1,'#90fbec')
      }
    }
    g.drawImage(top,-140,-133)
    if(custom?.naturalWidth){
      const s=Math.min(83/custom.naturalWidth,73/custom.naturalHeight),w=round(custom.naturalWidth*s),h=round(custom.naturalHeight*s)
      g.drawImage(custom,-round(w/2),-51-h,w,h)
    }else statue(g,{box,line,face,oval})
    for(const s of [-1,1])for(const [x,y,h] of [[43,53,9],[50,56,7],[34,57,6],[108,7,10],[114,1,6],[103,11,5]]){
      const k=sin(drop+x)
      box(s*x-1,y-h-3,3,4,'#fda524');box(s*x+round(k),y-h-5,1,4,'#ffda4d');box(s*x,y-h-3,1,3,'#ffffdd')
    }
    for(let j=0;j<8;j++){
      const f=(ripple+j*5)%30/30,x=round(46*sin(j*1.7+f*.5)),y=round(-48-75*f)
      if(f>.2&&f<.86){box(x-1,y,3,1,'#ffe774');box(x,y-1,1,3,'#ffffbd')}
    }
  }
  function glow(c,x,y,r,color){
    const l=c.createRadialGradient(x,y,0,x,y,r)
    l.addColorStop(0,color);l.addColorStop(1,'#ff941600');c.fillStyle=l;c.fillRect(x-r,y-r,2*r,2*r)
  }
  return {
    paint(c,t,id,img){
      const frame=floor(t*7)+'/'+floor(t*9)+'/'+id+'/'+(img?.naturalWidth||0)
      if(frame!==step||img!==current){
        animate(t,plazaStatues[id]||plazaStatues.sprout,img)
        step=frame;current=img
      }
      c.drawImage(water,876,414,560,432)
    },
    lights(c,t,night){
      c.save();c.globalCompositeOperation='screen'
      const f=floor(t*9)
      c.globalAlpha=night
      if(night){
        glow(c,1156,500,174,'#aaff72a6');glow(c,1156,654,238,'#53e4fd91')
      }
      for(const s of [-1,1])for(const [x,y] of [[86,764],[216,676]]){
        const radius=31+47*night+sin(x*s+f)*4
        c.globalAlpha=1-night
        if(night<1)glow(c,1156+s*x,y,radius,'#ffe47283')
        c.globalAlpha=night
        if(night)glow(c,1156+s*x,y,radius,'#ffb748ed')
      }
      c.restore()
    }
  }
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
