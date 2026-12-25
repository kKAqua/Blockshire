// Small market structures. All parts are built in world coordinates, with the
// counter facing +Z. The cart, camp and shed face the other bank in the plaza.
function marketStructure(g,id){
  const {group,part,box:B,beam:L,join,ball,cyl,light,poly}=g
  const side=[-1,1],tau=Math.PI*2
  const deep='#4b2b35',dark='#663438',walnut='#824235',oak='#9c5439',cedar='#bd7042',
    honey='#db9052',cream='#f4d5a3',maroon='#792838',red='#b1394a',green='#15817a',
    iron='#4d4250',steel='#918795',brass='#cf8f39',gold='#ffbf42',hot='#fff198'
  const wood=[walnut,'#924a35',oak,'#9a5037','#a55e3c']
  let seed=439
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const pick=a=>a[Math.floor(a.length*rand())]
  function disk(x,y,z,r,w,alongX,c,n=12){
    const end=d=>Array.from({length:n},(_,i)=>{
      const p=r*Math.cos(tau*i/n),h=y+r*Math.sin(tau*i/n)
      return alongX?[x+d,h,z+p]:[x+p,h,z+d]
    })
    join(end(-w/2),end(w/2),c)
  }
  function wheel(x,y,z,r,alongX){
    const at=(a,d,k=0)=>{
      const p=d*Math.cos(a),h=y+d*Math.sin(a)
      return alongX?[x+k,h,z+p]:[x+p,h,z+k]
    }
    for(let i=0;i<16;i++){
      const a=i*tau/16,b=(i+1)*tau/16
      L(at(a,r-.6),at(b,r-.6),2,deep)
      L(at(a,r-1.6),at(b,r-1.6),3.2,oak)
      for(const s of side)L(at(a,r-1,s*1.58),at(b,r-1,s*1.58),.88,cedar)
      if(!(i%2))L(at(a,1.2),at(a,r-2),1.8,walnut)
    }
    disk(x,y,z,4,4.1,alongX,dark)
    disk(x,y,z,3.1,5.6,alongX,cedar)
    disk(x,y,z,1.9,6.4,alongX,iron)
    disk(x,y,z,.84,6.99,alongX,brass)
  }
  function barrel(x,y,z,r,h){
    cyl(x,y+h*.48,z,r*.97,h*.95,deep,12)
    for(let j=0;j<12;j++){
      const pt=(i,u,b)=>[x+r*b*Math.cos(tau*i/12),y+u*h,z+r*b*Math.sin(tau*i/12)]
      const c=pick(wood)
      for(const [a,b,ra,rb] of [[0,.48,1,1.12],[.48,1,1.12,1]])
        poly([pt(j,a,ra),pt(j,b,rb),pt(j+.935,b,rb),pt(j+.935,a,ra)],c)
    }
    for(const a of [.14,.83]){
      cyl(x,y+h*a,z,r*1.068,1.9,iron,12)
      cyl(x,y+h*a+.78,z,r*1.084,.51,steel,12)
    }
    cyl(x,y+h-.48,z,r*1.014,1.01,cedar,12)
    cyl(x,y+h,z,r*.88,.54,walnut,12)
    for(const i of [-2,-1,0,1,2])B(x,y+h+.28,z+i*r*.33,2*r*Math.sqrt(.72-(i*.33)**2),.5,r*.285,pick(wood))
  }
  function crate(x,y,z,w,d,h,lid=false){
    B(x,y+h*.5,z,w-.7,h-.3,d-.7,deep)
    for(const s of side){
      for(let a=0;a<5;a++)B(x+w*((a+.5)/5-.5),y+h*.5,z+s*d*.5,w/5-.33,h-.4,.85,pick(wood))
      for(let a=0;a<4;a++)B(x+s*w*.5,y+h*.5,z+d*((a+.5)/4-.5),.85,h-.4,d/4-.3,pick(wood))
      for(const v of [1,h-1]){
        B(x,y+v,z+s*(d*.5+.19),w+1.3,2.14,1.23,v>1?cedar:walnut)
        B(x+s*(w*.5+.19),y+v,z,1.25,2.14,d+.6,v>1?cedar:walnut)
      }
      for(const q of side){
        const u=x+s*w*.44,v=z+q*d*.48
        B(u,y+h*.5+.3,v,2.2,h+.6,2.7,dark)
        for(const a of [1,h-1])B(u,y+a,v+1.43*q,.84,.84,.48,brass)
      }
      if(lid)L([x-w*.37,y+1,z+s*(d*.5+.7)],[x+w*.37,y+h-1,z+s*(d*.5+.7)],2.2,oak)
    }
    if(lid)for(let i=0;i<5;i++)B(x+w*((i+.5)/5-.5),y+h,z,w/5-.17,1.25,d-.22,pick(wood))
  }
  function lantern(x,y,z,drop){
    cyl(x,y+5+drop*.5,z,.6,drop,iron,6)
    cyl(x,y,z,3.78,8,gold,8)
    cyl(x,y,z,3.85,5.3,hot,8)
    for(const i of side)for(const j of side)B(x+i*2.74,y,z+j*2.74,.95,8,.95,deep)
    for(const a of [-4.2,4.25,5.8])cyl(x,y+a,z,a>5?3.12:4.8,1.55,iron,8)
    cyl(x,y-4.83,z,3.7,.68,brass,8)
    ball(x,y-5.8,z,1.4,1.35,1.4,brass)
    light(x,y,z,13,.88)
  }
  function flag(x,z,h){
    B(x,h*.5,z,3,h,3,dark)
    B(x+.5,h*.5,z+1.53,1.25,h,.36,cedar)
    B(x-6,h-5,z,23,2.5,2.5,walnut)
    for(const a of [x-18,x+6])B(a,h-5,z,1.84,3.51,3.51,honey)
    ball(x,h,z,2.35,2.32,2.35,brass)
    for(let i=0;i<6;i++){
      const u=x-15.5+i*2.18,a=h-25-Math.min(i,5-i)*1.75
      const v=z+1.6+Math.sin(i*1.12)*.91
      B(u,(a+h-5)*.5,v,2.26,h-5-a,1.4,['#963041',red,'#bd414c','#a8354a','#992d41',maroon][i])
      B(u,a,v,2.26,1.02,1.53,brass)
    }
  }
  function apples(x,y,z,n,fruit){
    const c=fruit?['#db3a3b','#ca1835','#e62c30']:['#803382','#ac4d98','#68216f']
    for(let k=0;k<2;k++)for(let i=0;i<n-k;i++)for(let j=0;j<3-k;j++){
      const a=x+(i-(n-k-1)*.5)*4.43,h=y+1.5+k*3.81+rand()*.59,b=z+(j-1+k*.5)*4.27
      ball(a,h,b,2.65,2.55,2.65,pick(c))
      ball(a+.63,h+1.76,b+1.5,.62,.5,.54,fruit?'#ffa852':'#ed97eb')
      if(fruit){
        L([a,h+1.49,b],[a-.3,h+3.37,b-.35],.72,dark)
        ball(a+.89,h+2.68,b,1.52,.67,.67,'#7c9e39')
      }
    }
  }
  function sack(x,y,z,r){
    ball(x,y+r,z,r,1.08*r,r,'#d9b277')
    cyl(x,y+.68,z,r*.78,1.24,walnut,10)
    cyl(x,y+1.82*r,z,r*.49,r*.52,cream,8)
    cyl(x,y+1.82*r,z,r*.53,1.27,maroon,8)
    for(const i of side)L([x,y+1.84*r,z+r*.45],[x+2.3*i,y+1.48*r,z+r*.75],.93,maroon)
    cyl(x,y+r*2.17,z,r*.69,1.56,cream,8)
    cyl(x,y+r*2.28,z,r*.43,.57,walnut,8)
  }

  // Stitched awning with a ridge pole, a sag between bearers and a scalloped
  // hem. Build two pitches so the stand reads from the back as well.
  function canopy(produce){
    const W=86,n=produce?9:7,step=W/n,hang=produce?6.35:6.04
    const dye=produce?red:green,under=produce?maroon:'#155551'
    for(const s of side){
      const curve=t=>(produce?68:72)-10*t-2.54*Math.sin(Math.PI*t)
      const at=(x,t)=>[x,curve(t),s*25*t]
      for(let i=0;i<n;i++){
        const x=-W/2+i*step,cloth=i%2?dye:cream
        for(let j=0;j<6;j++){
          const t=j/6,b=(j+1)/6
          const v=[at(x,t),at(x+step,t),at(x+step,b),at(x,b)]
          join(v,v.map(([a,h,z])=>[a,h-1.2,z]),cloth)
        }
        const edge=d=>[[-.5,0],[-.5,.58],[-.33,.89],[0,1],[.33,.89],[.5,.58],[.5,0]]
          .map(([a,b])=>[x+step*(.5+a),(produce?58:62)-b*hang,s*d])
        join(edge(24.5),edge(25.54),i%2?dye:'#ebc598')
        B(x+step*.5,produce?57.71:61.71,s*25.56,step,.69,.42,i%2?under:'#ca9b6e')
      }
      for(const q of side){
        for(let j=0;j<6;j++)L([q*42,curve(j/6)-1.73,s*25*j/6],[q*42,curve((j+1)/6)-1.73,s*25*(j+1)/6],2.5,walnut)
      }
    }
    disk(0,produce?66.48:70.48,0,2.4,89,true,oak)
    disk(0,produce?66.48:70.48,0,1.73,90,true,brass)
  }
  function produceDisplay(){
    // Open vegetable bins behind the pumpkins and apple trays.
    for(let x of [-22,0,22])crate(x,18,7,20,17,5)
    crate(-22,23,1,20,13,6)
    apples(-22,29,1,4,true)
    for(let j=0;j<6;j++){
      const x=-8+j*3.09
      L([x,28,0],[x+.84,24,13],2.54,'#ed7529')
      L([x,27.5,1],[x-.75,33.5,-4],1.91,j%2?'#498038':'#659235')
      L([x,27.5,1],[x+1.2,32.7,-3.27],1.15,'#9da929')
      L([x,28.6,3],[x+.42,26.6,8],.8,'#ffbd49')
    }
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)
      ball(15.4+i*4.4,24+rand()*2,1+j*5,2.5,2.74,2.83,pick(['#e3a144','#c9803e','#f8b74f']))
    crate(17,0,26,25,14,12)
    for(const x of [11,23]){
      for(let i=0;i<8;i++){
        const a=tau*i/8
        ball(x+2.76*Math.cos(a),15.64,26+2.76*Math.sin(a),2.78,4.57,2.78,i%2?'#de6023':'#fa8a27')
      }
      L([x,19,26],[x+.85,21.46,26],1.9,'#706332')
    }
    crate(-8,0,26,21,14,13)
    apples(-8,13,26,4,true)
    barrel(-27,0,24,6.5,14)
    for(let i=0;i<12;i++){
      const a=tau*i/12,r=4+rand()*5,v=24+rand()*8,x=-27+Math.cos(a)*r,z=24+Math.sin(a)*r
      L([-27,11,24],[x,v,z],.94,brass)
      for(let j=0;j<5;j++)ball(x-(x+27)*j*.046,v-j*1.17,z-(z-24)*j*.045,1,1.37,1.1,j%2?'#ffc952':'#ed9f29')
    }
    sack(-41,0,24,6)
    sack(42,0,20,6.4)
    B(35,3.9,27,10,7.2,10,'#e6b878')
    B(35,7.43,27,10.72,.74,1.1,walnut)
    barrel(44,0,5,5.8,11)
    barrel(21,18,-9,6.87,10.6)
    apples(21,28.6,-9,2,false)
  }
  function tradeDisplay(){
    // Gilt scales, the ledger, lockbox and bolts of cloth are all separate
    // solid volumes. The green table runner folds over the near counter.
    const x=8,z=10
    cyl(x,21,z,4,1.7,brass,8)
    cyl(x,28,z,1,15,brass,8)
    ball(x,37,z,1.77,1.8,1.77,gold)
    for(const s of side){
      L([x,35,z],[x+9*s,34,z],1.31,brass)
      ball(x+9*s,34,z,1.36,1.36,1.36,gold)
      for(const j of side)L([x+9*s,34,z],[x+9*s+3.65*j,26,z],.57,gold)
      cyl(x+9*s,25.7,z,4.21,.98,brass,9)
      cyl(x+9*s,26.24,z,4.14,.46,gold,9)
    }
    const page=(a,u,y,d)=>[a*u+5,y+.18*u,16+d]
    for(const a of side){
      const v=(u,h=0)=>[page(a,.1,20.8+h,-6),page(a,u,20.8+h,-6),page(a,u,20.8+h,6),page(a,.1,20.8+h,6)]
      join(v(11),v(11,.74),maroon)
      join(v(10,.74),v(10,1.55),cream)
      for(let j=0;j<5;j++)L(page(a,1.44,22.45,-4+j*2),page(a,8+rand(),22.45,-4+j*2),.58,oak)
    }
    B(-16,20.57,16.5,14,.75,12,green)
    B(-16,13.17,22.45,14,15.3,.74,green)
    for(const a of side){
      L([-16+a*6.67,6.1,22.91],[-16,2.7,22.91],1.01,gold)
      L([-16+a*6.67,6.1,22.91],[-16+a*6.67,20.67,22.91],.65,brass)
    }
    for(const y of [10.44,15.74])for(const s of side)L([-16,y,22.98],[-16+s*2.74,13.1,22.98],.91,brass)
    B(-16,23.86,14,16,6.22,11,iron)
    B(-16,26.37,14,16.25,1.66,11.4,'#79697a')
    for(const a of side)B(-16+5.4*a,24.38,14,1.64,6.54,11.62,deep)
    B(-16,24.2,19.91,2.62,2.95,.7,brass)
    B(-16,24.17,20.46,.83,1.19,.61,deep)
    crate(44,0,1,15,18,16)
    apples(44,16,1,3,false)
    crate(39,0,24,13,8,7)
    for(let i=0;i<3;i++){
      B(35+4*i,8.8+i,24,3.67,4+i*2,5.2,cream)
      B(35+4*i,10.79+i*2,24,1,.55,5.47,maroon)
    }
    barrel(-42,0,-4,6.66,16)
    // Folded travel cloth and sealed parcels on the rear shelf.
    for(const [x,z] of [[-22,-11],[5,-12]]){
      for(let i=0;i<3;i++){
        const h=22+i*2.73
        B(x-i*.47,h,z,15-i,2.55,9.3,[maroon,green,'#826399'][i])
        for(const s of side)B(x+4.71*s-i*.47,h,z,1.1,2.65,9.5,brass)
      }
    }
    for(const x of [22,28]){
      cyl(x,24,-10,2.67,7.54,cream,8)
      cyl(x,24,-10,2.77,1.89,maroon,8)
      cyl(x,27.64,-10,1.45,.53,oak,8)
    }
  }
  function stall(produce){
    group('deck')
    part('Counter',0,0,76,40,0,'stand',()=>{
      const h=produce?18:20
      B(0,h*.5,0,72,h-1,37,deep)
      for(const a of side){
        for(let j=0;j<11;j++)B(-32+j*6.4,h*.5,a*18.5,6.18,h-2,1.85,pick(wood))
        for(let x of [-28,0,28]){
          B(x,h*.5,a*19.74,2.15,h-1,2,walnut)
          for(let y of [2,h-2])B(x,y,a*20.75,.93,.93,.5,brass)
        }
        for(let j=0;j<6;j++)B(a*35.36,h*.5,-15+j*6,2,h-3,5.83,pick(wood))
        for(const y of [2,h-2]){
          B(0,y,a*19.4,74,2.68,2.77,dark)
          B(a*36,y,0,2.1,2.68,40,dark)
        }
      }
      for(let j=0;j<12;j++)B(-34.375+j*6.25,h-1,0,6.1,2.68,44,pick([oak,cedar,'#b46d42']))
      if(produce){
        B(0,12,-8,84,3.2,3.2,iron)
        for(const a of side)wheel(41*a,12.4,-8,12,true)
      }
    })
    group('frame')
    for(const a of side){
      for(const b of side){
        B(36*a,28,19*b,4,56,4.36,dark)
        B(36*a,28,21.22*b,2.84,56,.52,oak)
        for(const y of [2.6,54]){
          B(36*a,y,19*b,5.16,5,5.16,walnut)
          B(36*a,y+2.04,19*b,5.3,.86,5.3,cedar)
        }
        L([36*a,47,19*b],[36*a,60,0],2.32,walnut)
      }
      B(36*a,55,0,4,3,40,walnut)
      B(36*a,60,0,4,10,3.94,oak)
      B(0,55,19*a,76,2.83,4,walnut)
    }
    if(produce){
      flag(35,-29,78)
      lantern(30,39.5,22,10.5)
      part('Orchard crates',1,11,98,42,0,'supplies',produceDisplay)
    }else{
      lantern(-34,40,22,10)
      part('Merchant goods',0,9,98,40,0,'supplies',tradeDisplay)
    }
    group('roof')
    if(!produce)for(const s of side){
      B(36*s,66,0,4,5.2,3.94,oak)
      for(const a of side)B(36*s,56.5,19*a,4,6.5,4.36,dark)
    }
    part('Striped canopy',0,0,86,50,0,'awning',()=>canopy(produce))
  }

  function candle(x,y,z,h){
    cyl(x,y+h*.5,z,h*.26,h,cream,8)
    for(const a of [-1,0,1])ball(x+a*h*.21,y+.56,z+1.4,h*.17,1.11,h*.27,'#ffe5b6')
    ball(x,y+h+1.44,z,.85,2,1,gold)
    ball(x,y+h+1.53,z+.36,.5,1.4,.68,hot)
    light(x,y+h,z,9,.48)
  }
  function fire(x,z){
    for(let i=0;i<13;i++){
      const a=i*tau/13
      ball(x+12*Math.cos(a),2.19,z+12*Math.sin(a),3.58,2.74,3.65,pick(['#77717c','#6b646f','#a3948a']))
    }
    cyl(x,1.31,z,10,1.64,deep,12)
    for(let j=0;j<6;j++){
      const a=j*tau/6,u=x+9.5*Math.cos(a),v=z+9.5*Math.sin(a)
      L([u,2.97,v],[x,6.5,z],3.12,dark)
      L([u,4.36,v],[x,7.9,z],1.82,oak)
      const peak=[x+Math.cos(a)*6,9+rand()*9,z+Math.sin(a)*4]
      const flame=[u*.65+x*.35,5.4,v*.65+z*.35]
      for(let i=0;i<5;i++){
        const p=k=>[flame[0]+Math.cos(tau*k/5)*3,flame[1],flame[2]+Math.sin(tau*k/5)*3]
        poly([p(i),p(i+1),peak],i%2?'#ff9b16':'#ea531a')
      }
      ball(flame[0],6,flame[2],2,3,2,'#ffd83e')
      ball(u-2,13+rand()*13,v,.53,.97,.53,gold)
    }
    ball(x,8,z,4.5,5.66,4.5,hot)
    light(x,8,z,28,1.37)
  }
  function camp(){
    const x=-33,z=11
    group('deck')
    part('Wagon chassis',x,z,59,44,0,'wagon',()=>{
      for(const s of side){
        B(x+s*16,13.5,z,4,4,44,deep)
        B(x,15,z+s*11,59,4,4,dark)
        for(const a of side)wheel(x+s*16,13.4,z+a*20,13.1,false)
      }
      B(x,18,z,55,3.11,36,walnut)
      for(let i=0;i<11;i++)B(x-25+i*5,19.6,z,4.8,1.7,36.4,pick(wood))
      for(const s of side){
        L([x+26,15,z+s*11],[x+34,5,z+s*11],2.75,oak)
        B(x+34,4,z+s*11,3.2,5.9,3.2,dark)
      }
    })
    part('Fire ring',47,20,30,30,0,'campfire',()=>fire(47,20))
    part('Camp supplies',1,-2,148,71,0,'supplies',()=>{
      for(const [u,v,h] of [[-54,-28,30],[0,-28,35],[22,-28,30],[60,-28,25],[12,-5,22]])barrel(u,0,v,9.6,h)
      for(const [u,v,h] of [[-35,-28,31],[-19,-28,29],[41,-28,27],[32,-6,19],[68,4,12],[23,15,11]]){
        crate(u,0,v,14,14,h,true)
      }
      for(const [u,v,h] of [[-39,-26,31],[-32,-29,31],[41,-28,27],[32,-6,19],[68,4,12]])candle(u,h+1,v,7+rand()*3)
      for(const [u,v,h] of [[0,-28,35],[60,-28,25],[22,-28,30]]){
        for(let j=0;j<9;j++)ball(u+5*Math.sin(tau*j/9),h+1.2,v+5*Math.cos(tau*j/9),2.46,1.48,2.6,j%2?honey:'#edbd5a')
      }
      for(let j=0;j<8;j++){
        const u=12+5*Math.sin(tau*j/8),v=-5+5*Math.cos(tau*j/8)
        const stem=[u+(u-12)*.5,26+rand()*6,v+(v+5)*.5]
        for(let i=0;i<4;i++){
          const a=k=>[u+Math.cos(tau*k/4)*2.75,23,v+Math.sin(tau*k/4)*2.75]
          poly([a(i),a(i+1),stem],['#72a9f6','#3876d6','#acf0ff','#5fdafa'][i])
        }
      }
      crate(23,11.6,15,9,10,6,true)
      crate(49,0,-4,15,14,12)
      apples(49,12,-4,3,false)
      barrel(7,0,22,6,12)
      sack(15,0,31,4.1)
      B(62,22,-10,3.53,44,3.51,dark)
      B(68,40,-10,22,3.5,3.5,oak)
      L([62,34,-10],[68,40,-10],2.5,walnut)
      B(79,40,-10,2,4.16,4.16,brass)
      lantern(74,30,-10,5)
      flag(-51,-14,82)
    })
    group('frame')
    part('Caravan body',x,z,57,35,0,'wagon',()=>{
      for(const s of side){
        B(x,25,z+s*16,55,11,3,deep)
        for(let j=0;j<9;j++)B(x-24+j*6,25,z+s*17.44,5.74,9.4,2.22,pick(wood))
        for(const h of [20.74,30])B(x,h,z+s*17.84,57,2.74,2.25,oak)
        B(x+s*27,25,z,2.22,10,34,deep)
        for(let j=0;j<7;j++)B(x+s*28.2,25,z-14.4+j*4.8,2.37,8.7,4.64,pick(wood))
        for(const h of [20.74,30])B(x+s*28.4,h,z,2.95,2.8,37.5,h===30?cedar:walnut)
        for(const q of side){
          B(x+q*27.34,25,z+s*17.3,4.6,11,3.84,dark)
          B(x+q*28.7,30,z+s*17.6,3.33,3.4,3.87,iron)
          B(x+q*30.34,30,z+s*17.6,.81,1.74,1.74,brass)
        }
      }
      // A rounded end door follows the hoops of the removable canvas.
      for(let j=0;j<11;j++){
        const u=j-5,h=14+Math.sqrt(1-(u/5.5)**2)*15
        B(x,31+h*.5,z+2.93*u,52.5,h,2.91,pick(wood))
      }
      for(const s of side){
        B(x+s*26.75,41,z,1,21,14,deep)
        for(let k=-2;k<3;k++)B(x+s*27.2,41,z+2.6*k,1,19,2.4,walnut)
        for(const h of [34,48])B(x+s*27.7,h,z,1.16,1.38,14,dark)
        ball(x+s*28,40,z+4,1.25,1.07,1.07,brass)
      }
    })
    group('roof')
    part('Canvas hoops',x,z,56,39,0,'awning',()=>{
      const profile=(u,i,dr=0)=>{
        const a=Math.max(0,Math.min(12,i))*Math.PI/12
        return [x+u,44+(18+dr)*Math.sin(a)+(i===-1||i===13?-13:0),z+(18+dr)*Math.cos(a)]
      }
      for(let i=-1;i<13;i++){
        const sail=i===-1||i===12?'#c89e77':pick(['#ebcb9e','#e6c393','#eac79a','#e6c89f'])
        for(let j=-1;j<=1;j++){
          const u=j*18,bulge=1.28
          for(const s of side){
            const a=u+s*9
            const v=d=>[profile(u,i,bulge+d),profile(a,i,d),profile(a,i+1,d),profile(u,i+1,bulge+d)]
            join(v(0),v(-1.23),sail)
          }
        }
        for(const u of [-27,-9,9,27]){
          L(profile(u,i,.3),profile(u,i+1,.3),1.86,walnut)
          L(profile(u,i,1.17),profile(u,i+1,1.17),.86,cedar)
        }
        for(const s of side){
          const d=i===-1||i===12?7:5.8+rand()
          const flap=u=>[profile(u,i),profile(u,i+1),profile(u,i+1,-d),profile(u,i,-d)]
          join(flap(27.41*s),flap(29.12*s),sail)
        }
      }
      // Rolled tarpaulin and red saddle blanket are lashed to the hoops.
      disk(x+10,35,z+20,5.2,25,true,'#247f7b')
      for(const a of [-1,1])disk(x+10+a*9,35,z+20,5.6,1.4,true,brass)
      disk(x+10,35,z+20,3.47,25.38,true,'#17454c')
      disk(x+10,35,z+20,2.2,25.64,true,'#299991')
      disk(x+10,35,z+20,1.18,25.83,true,deep)
      disk(x-11,44,z+20,2.14,19,true,walnut)
      for(let j=-3;j<=3;j++){
        const u=x-11+j*2.24,h=27+Math.abs(j)*1.41
        L([u,44,z+20],[u,h,z+25],2.66,j%2?'#a1344a':red)
        B(u,h,z+25,2.37,1.36,2.84,brass)
      }
      for(const s of side)L([x-11,31,z+25.12],[x-11+s*4.1,35,z+24.28],.95,gold)
    })
  }

  function shed(){
    group('deck')
    part('Store footing',0,0,87,53,0,'foundation',()=>{
      B(0,3,0,87,6,53,iron)
      for(const s of side){
        for(let i=0;i<9;i++)B(-39+9.75*i,3,26.15*s,9.41,5,2.5,pick(['#79606a','#876f72','#766773']))
        for(let i=0;i<5;i++)B(43.26*s,3,-20+10*i,2.49,5,9.61,pick(['#79606a','#876f72','#766773']))
      }
      B(0,6,0,90,2.6,56,dark)
      for(let j=0;j<3;j++)B(12,4.8-j*1.7,29+3.57*j,25+j*2,2+j*.14,4.6,pick(wood))
    })
    group('frame')
    for(const s of side){
      B(0,29,25*s,82,44,3,deep)
      B(s*41,29,0,3,44,50,deep)
      for(let i=-8;i<=8;i++)B(4.82*i,29,26.6*s,4.57,44,1.57,pick(wood))
      for(let i=-5;i<=5;i++)B(42.5*s,29,i*4.54,1.54,44,4.33,pick(wood))
      for(let y of [10,47]){
        B(0,y,27.4*s,88,3,3.2,dark)
        B(0,y+1.25,29*s,88,.87,.83,cedar)
        B(43.24*s,y,0,3.2,3,56,dark)
        B(44.8*s,y+1.25,0,.83,.87,56,cedar)
      }
      for(const u of [-41,-7,30,41]){
        B(u,29,27.31*s,4.14,44,3.8,dark)
        B(u+.8,29,29.35*s,.99,44,.33,cedar)
        for(const y of [11,45])B(u,y,27.31*s,5.7,4.6,5,walnut)
      }
      for(const q of side){
        L([37*s,37,27*q],[26*s,47,27*q],2.65,dark)
        L([43*s,36,25*q],[43*s,47,14*q],2.65,dark)
      }
      // Shuttered side windows, flush enough to clear the eaves.
      B(44*s,29,0,2.34,21,18,deep)
      B(45.21*s,29,0,1.1,17,14,'#fea144')
      for(const q of side){
        B(46*s,29,4.2*q,1.5,17,6.3,'#ffd466')
        B(46*s,29,q*11,2.56,18,4.4,'#375474')
        for(let k=0;k<3;k++)B(47.3*s,24+k*5,q*11,.78,1.6,4.71,'#4d6f8d')
      }
      B(46.83*s,29,0,.95,17,1.41,walnut)
      for(const y of [20,29,38])B(46.4*s,y,0,2.2,1.42,18,dark)
      B(46*s,19,0,4,2,20,cedar)
      light(47*s,29,0,15,.47)
    }
    part('Store door',12,29,29,5,0,'door',()=>{
      B(12,23,28.61,25,34,2.47,deep)
      for(let j=-2;j<=2;j++)B(12+4*j,22,30.15,3.81,31,1.28,walnut)
      for(const y of [10,33])B(12,y,31.16,20,2.37,1.2,dark)
      L([3,11,31.32],[21,32,31.32],2.12,oak)
      for(const y of [13,30])B(20,y,32,8,1.68,.91,iron)
      B(12,40,30,28,3.9,5.02,dark)
      B(12,41.64,30.36,29,1.06,5.32,cedar)
      ball(5,22,32.1,1.63,1.63,1.63,brass)
      B(-5,39,32,1.62,1.82,10,iron)
      lantern(-5,30,36,4)
    })
    crate(-21,0,35,15,11,14,true)
    barrel(-36,0,35,5,14)
    B(-24,31,28.4,16,14,2,deep)
    B(-24,31,29.45,13,11,1,gold)
    B(-24,31,30.25,1.27,11,1,dark)
    B(-24,31,30.25,13,1.27,1,dark)
    B(-24,23.4,30,19,2.14,4.11,cedar)
    L([-38,14,-27.74],[-13,43,-27.74],2.71,dark)
    L([23,14,-27.74],[-1,43,-27.74],2.71,dark)
    group('roof')
    part('Slate roof',0,0,100,65,0,'roof',()=>{
      const colors=['#486188','#4e6390','#506e9c','#46567f','#526c9b','#5b79a6']
      for(const s of side){
        const v=r=>[[41*s+r,49,-26],[41*s+r,49,26],[41*s+r,74,0]]
        join(v(0),v(2*s),walnut)
        for(const q of side)L([44*s,49,q*26],[44*s,74,0],3.23,dark)
        B(44*s,61,0,2.82,23,3.41,dark)
        const h=z=>77-Math.abs(z)*.858
        const backing=d=>[[-50,77+d,0],[50,77+d,0],[50,h(32*s)+d,32*s],[-50,h(32*s)+d,32*s]]
        join(backing(-2.7),backing(-1.3),deep)
        for(let i=0;i<7;i++){
          const z0=i*4.6*s,z1=(i+1)*4.6*s
          for(let x=-50-(i%2)*4.55;x<49;x+=9.1){
            const a=Math.max(x,-50),b=Math.min(x+9,50)
            const tiles=d=>[[a,h(z0)+d,z0],[b,h(z0)+d,z0],[b,h(z1)+d+.67,z1],[a,h(z1)+d+.67,z1]]
            join(tiles(-2.44),tiles(.15),pick(colors))
            L([a,h(z1)+.77,z1],[b,h(z1)+.77,z1],.57,'#7793b9')
          }
        }
        for(const q of side)L([50*q,77.4,0],[50*q,49.5,33*s],3.52,dark)
        B(0,48,32*s,103,2.2,3.2,walnut)
        B(0,48.92,32*s,103,.74,3.54,cedar)
      }
      B(0,77,0,105,3.87,4.55,walnut)
      B(0,78.58,0,105,.94,4.75,cedar)
      B(-20,78,12,11,30,10,iron)
      for(const s of side)L([-20+5.91*s,72.62,6.61],[-20+5.91*s,63.65,17.5],1.14,iron)
      B(-20,63.88,17.86,13.41,1.49,1.63,iron)
      for(let i=0;i<7;i++)for(let j=0;j<2;j++){
        const a=i%2?3:4
        B(-26+(j?6+a:a),68+i*4,12,(j?6-a: a)*2-.21,3.69,11.03,pick(['#747183','#79727d','#896f75']))
      }
      B(-20,94,12,14,2.87,13,steel)
      B(-20,95.54,12,9,.42,8,'#38323a')
    })
  }
  if(id==='shed')shed()
  else if(id==='camp')camp()
  else if(id==='produce'||id==='trade')stall(id==='produce')
  else throw Error('Unknown market structure '+id)
}
