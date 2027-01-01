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
