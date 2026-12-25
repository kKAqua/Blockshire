// Established plaza façades. Work in outward-facing wall coordinates so each
// sign, mullion, rafter and tile keeps its depth from every camera angle.
function heritage(g,id){
  const {box,beam,cyl,ball,join,poly,group,light}=g
  const inn=id==='tavern',forge=id==='forge',fish=id==='fishery'
  const W=inn?80:72,D=inn?58:52
  const [x1,x2,z1,z2]=inn?[-W,W,-D,D]:[-42,70,-49,31]
  const sides=[-1,1],circle=Math.PI*2
  let seed=inn?771:forge?921:519
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const pick=palette=>palette[Math.floor(rand()*palette.length)]
  const ink='#382336',deep='#532b34',chestnut='#713836',walnut='#894532',oak='#a55d40',
    cedar='#c7794b',pine='#e39758',brass='#d29a42',gold='#ffbf51',cream='#ffe69b',
    iron='#474050',steel='#8b8995',silver='#d5cad0',sail='#f7c587',indigo='#38517e',
    crimson='#af3644',ochre='#d8933e',teal='#197269'
  const wood=[chestnut,'#803e38','#8a493a',walnut,'#914633','#8a4130']
  const boards=inn?['#dfae79','#d8a374','#e2b47a','#dba76c']:forge?
    ['#92503b','#9d5442','#965041','#884336']:['#94553c','#a66144','#9c5337','#8e493b']
  const stone=['#80717c','#877b85','#908089','#968997','#877781']
  const tiles=inn?['#4c73a7','#597fb7','#587bb0','#5f8bc3','#648abc','#5282bb']:
    forge?['#504754','#5d525e','#564c56','#64545a','#5f505b','#4b414e']:
    ['#514e6b','#585875','#5a5575','#525270','#64627d','#4a4b67']
  const trim=inn?'#97b8df':forge?'#847078':'#817c9c'
  const plane=(s,u,y,r)=>s%2?[(s===1?1:-1)*r,y,u]:[u,y,(s===0?1:-1)*r]
  function wall(s,u,y,r,w,h,t,c){
    const p=plane(s,u,y,r)
    if(s%2)box(...p,t,h,w,c)
    else box(...p,w,h,t,c)
  }
  function bar(s,a,b,t,c){beam(plane(s,...a),plane(s,...b),t,c)}
  function plate(s,u,y,r,verts,depth,c){
    const f=d=>verts.map(([i,j])=>plane(s,u+i,y+j,r+d))
    join(f(0),f(depth),c)
  }
  function disk(s,u,y,r,R,c,d=.8,n=16){
    plate(s,u,y,r,Array.from({length:n},(_,i)=>[R*Math.cos(i*circle/n),R*Math.sin(i*circle/n)]),d,c)
  }
  function lantern(s,x,y,z){
    const p=(a,b,c)=>plane(s,x+a,y+b,z+c)
    wall(s,x,y+9,z+3,2,2,9,deep)
    wall(s,x,y+10,z+3,2,.7,9,oak)
    bar(s,[x,y+9,z+6],[x,y+5,z+6],.9,iron)
    cyl(...p(0,0,6),3.1,8,iron,6)
    cyl(...p(0,0,6),3.2,5.7,gold,6)
    cyl(...p(0,3.9,6),3.8,1.2,brass,6)
    for(let a of sides)for(let b of sides)box(...p(2.14*a,0,6+2.14*b),.73,7,.73,ink)
    for(let k of [-1,1])cyl(...p(0,k*4.9,6),1.75,1.8,deep,6)
    light(...p(0,0,7),16,1.2)
  }
  function opening(s,u,y,r,w,h,lit=true,shutters=false){
    const b=(x,v,d,a,l,t,c)=>wall(s,x+u,v+y,d+r,a,l,t,c)
    b(0,0,1.3,w+6,h+5,4,ink)
    b(0,0,3.2,w+4.5,h+4,3,walnut)
    b(0,0,4.1,w+1,h+1,2,deep)
    const glow=lit?['#dd6927','#f49837','#ffbc50','#ffcc62']:['#344361','#3e6073','#597e92','#64939a']
    for(let j=0;j<4;j++)b(0,(1.5-j)*h/4,5.13,w-.45,h/4+.2,.4,glow[j])
    if(inn){
      // Diamond leading is clipped at the four edges of the glass.
      for(let dir of sides)for(let k=-2;k<=2;k++){
        const off=.4*k,a=Math.max(-.5,-.5-off),t=Math.min(.5,.5-off)
        bar(s,[u+a*w,y+dir*(a+off)*h,r+5.6],[u+t*w,y+dir*(t+off)*h,r+5.6],.97,ink)
      }
    }else{
      b(0,0,5.6,1.3,h,.9,chestnut);b(0,1,5.6,w,1.5,.9,chestnut)
    }
    for(let k of sides){
      b(0,k*(h/2+2.2),3.3,w+8,3.4,6.9,chestnut)
      b(0,k*(h/2+2.2)+1.5,4.4,w+8.1,.79,5.1,cedar)
      b(k*(w/2+1.3),0,4.7,2.1,h+.9,1.5,oak)
      if(shutters){
        b(k*(w/2+5.7),0,3,5,h+1,2.4,walnut)
        for(let j of sides)b(k*(w/2+5.7),j*h*.33,4.4,5.2,1.7,1.26,deep)
      }
    }
    if(lit)light(...plane(s,u,y,r+7),15,.69)
  }
  function oculus(s,u,y,r,radius,lit){
    for(const [i,t,c] of [[0,0,ink],[.7,1,oak],[1.9,2,chestnut],[2.9,2.8,ink],[3.8,3.3,lit?gold:'#514355']])
      disk(s,u,y,r+t,radius-i,c,1)
    for(let a of sides)wall(s,u,y,r+4.47,a<0?1.3:radius*2-6,a>0?1.3:radius*2-6,1,deep)
    if(lit)light(...plane(s,u,y,r+5),radius*1.6,.55)
  }
  function door(s,u,r){
    const w=inn?34:38
    const b=(x,y,z,t,h,d,c)=>wall(s,x+u,y,z+r,t,h,d,c)
    b(0,22,1,w+7,45,4.5,deep)
    b(0,21,3,w+2,43,2.7,ink)
    if(inn){
      b(0,14,4.5,w,27,.9,'#4d2430')
      b(0,6,5,w,11,.8,'#8f3a2a')
      b(0,2,5.3,w,4,.9,'#bc4e28')
      light(...plane(s,u,7,r+8),24,.95)
    }else{
      for(let i=0;i<10;i++)b((i-4.5)*w/10,20,4.3,w/10-.27,39,1.6,pick(wood))
      for(let k of sides){
        b(k*.98,20,5.1,1.75,40,2.4,chestnut)
        for(let y of [8,33]){
          b(k*(w/2-4.5),y,5.7,10,2,1.4,ink)
          for(let x of [2,6])ball(...plane(s,u+k*(w/2-x),y,r+6.6),.65,.69,.62,steel)
        }
      }
      if(fish){
        disk(s,-4+u,18,r+6,2.9,iron,1)
        disk(s,-4+u,18,r+7,1.9,deep,.55)
      }else b(-4,18,6,1.8,4.6,2,brass)
    }
    for(let k of sides){
      b(k*(w/2+2.5),22,4,4.3,44,6,chestnut)
      b(k*(w/2+2.5),22,7.2,2.7,44,.9,oak)
      for(let y of [3,41])b(k*(w/2+2.5),y,4,6.1,4,7.3,walnut)
    }
    b(0,44.5,4,w+12,4.4,7.3,deep);b(0,46.6,4.7,w+13,1,7.3,oak)
  }
  function shell(cx,cz,width,depth,bottom,top){
    for(let s=0;s<4;s++){
      const mid=s%2?cz:cx,half=(s%2?depth:width)/2
      const r=(s%2?width:depth)/2+(s<2?1:-1)*(s%2?cx:cz)
      const h=top-bottom,Y=bottom+h/2,entry=!bottom&&s===(inn?0:1)
      const n=Math.ceil(half*2/5),w=half*2/n
      for(let j=0;j<n;j++){
        const x=mid-half+w*(j+.5),low=entry&&Math.abs(x-(inn?4:0))<18?42:bottom
        wall(s,x,(top+low)/2,r-1,w+.04,top-low,3.5,inn?'#bf8458':deep)
        wall(s,x,(top+low)/2,r+.5,w-(inn?.07:.3),top-low,1.75,pick(boards))
        if(rand()>.38)wall(s,x-w*.27,low+4+rand()*(top-low-8),r+1.48,.39,3+rand()*4,.29,inn?'#c28e61':chestnut)
      }
      const m=entry?2:Math.round(half*2/42)
      for(let j=0;j<=m;j++){
        const u=mid+(half-1.65)*(2*j/m-1)
        if(entry&&j===1)continue
        wall(s,u,Y,r+1,4.1,h,5,deep);wall(s,u,Y,r+3.23,2.8,h,1.6,chestnut)
        for(let y of [bottom+4,top-5]){
          wall(s,u,y,r+1.2,5.7,3,6.5,walnut)
          wall(s,u,y+1.5,r+1.5,5.8,.81,6.5,cedar)
        }
        for(let k of sides)if(Math.abs(u+k*14-mid)<half)
          bar(s,[u,top-16,r+1.98],[u+k*14,top-2,r+1.98],2.87,chestnut)
      }
      for(let y of entry?[top-2]:[bottom+2,top-2]){
        wall(s,mid,y,r+1,half*2+4,4.7,6,deep)
        wall(s,mid,y+1.31,r+1.68,half*2+4.4,1.25,6.3,oak)
      }
      if(s>=2){
        for(let j=0;j<m;j++)opening(s,mid+half*(2*(j+.5)/m-1),Y-2,r,inn?20:16,18,j%2===0,true)
      }
    }
  }
  // A continuous pitched shell, with separate stepped shingle courses.
  // Both gables, ridge caps and the eave returns remain visible on disassembly.
  function roof(s,cx,cz,half,length,eave,rise,small=false){
    const P=(x,y,z)=>plane(s,cx+x,y,cz+z)
    const B=(x,y,z,w,h,d,c)=>wall(s,cx+x,y,cz+z,w,h,d,c)
    const ridge=eave+rise
    const gable=(u,t)=>[-half,0,half].map((x,i)=>P(x,i===1?ridge-1:eave-1,u+t))
    for(let side of sides){
      const a=side*(length-(small?3:8))
      join(gable(a,0),gable(a,-2*side),chestnut)
      for(let x=-half+2.5;x<half;x+=5){
        const h=rise*(1-(Math.abs(x)+1.4)/half)-2
        if(h>.9)B(x,eave-1+h/2,a+side*.45,4.77,h,1.4,inn?'#cb8652':pick(boards))
      }
      B(0,eave-1,a,half*2,3.3,5,deep)
      B(0,eave-1+rise/2,a,3.2,rise,4.4,walnut)
    }
    const rows=Math.ceil(half/(small?6.5:8)),span=half/rows,run=small?10:12
    for(let sign of sides){
      const V=(x,z,d=0)=>P(x*sign,ridge-x*rise/half+d,z)
      const field=h=>[V(0,-length,h),V(half,-length,h),V(half,length,h),V(0,length,h)]
      join(field(-2.8),field(.1),ink)
      for(let j=0;j<rows;j++){
        for(let k=-length-run*(j%2)/2;k<length;k+=run){
          const a=Math.max(-length,k)+.21,b=Math.min(length,k+run)-.21
          if(b-a<1)continue
          const x=span*j,z=x+span+(rand()-.5)*.66
          const t=1.4+rand()*.63
          const tile=[V(x,a,.3),V(x,b,.3),V(z-.86,b,t-.17),V(z,b-.92,t),V(z,a+.92,t),V(z-.86,a,t-.17)]
          poly(tile,pick(tiles))
          for(let i=1;i<6;i++){
            const U=tile[i],T=tile[(i+1)%6]
            poly([U,T,[T[0],T[1]-1.85,T[2]],[U[0],U[1]-1.85,U[2]]],inn?'#30385c':ink)
          }
          if(b-a>4&&rand()>.23)poly([V(z-.56,a+.9,t),V(z-.56,b-1,t),V(z,b-1,t+.12),V(z,a+1,t+.12)],trim)
        }
      }
      B(sign*(half-.35),eave-1.55,0,3.7,4.8,length*2+1.1,deep)
      B(sign*half,eave-1,0,3.6,1.3,length*2+1.2,chestnut)
      for(let end of sides){
        const z=end*length
        beam(V(-.28,z,-.18),V(half+1.12,z,-.18),4.4,chestnut)
        beam(V(-.45,z,1.76),V(half+.74,z,1.76),1.48,cedar)
        B(sign*half,eave-.76,z,4.9,5.06,4.97,walnut)
        B(sign*half,eave+1.81,z,4.95,.75,5,pine)
      }
    }
    B(0,ridge+.72,0,6.3,5.75,2*length+5.8,deep)
    for(let j=-length-2;j<length+1;j+=15){
      const l=Math.min(15,length+2-j)
      B(0,ridge+2.65,j+l/2,6.34,3.3,l-.37,walnut)
      B(0,ridge+4.26,j+l/2,6.35,.66,l-.37,cedar)
    }
    for(let end of sides)B(0,ridge+1,end*(length+2),7.65,7.24,3.84,oak)
  }
  function chimney(x,z,lower,top,w=14){
    const h=top-lower,rows=Math.ceil(h/4.85),rise=h/rows
    box(x,lower+h/2,z,w-1,h,w-1,iron)
    for(let j=0;j<rows;j++){
      const y=lower+rise*(j+.5),v=(j%2?1:-1)*w*.15
      box(x,y,z,w,rise-.39,w,pick(stone))
      for(let side of sides){
        box(x+v,y,z+side*w/2,.52,rise,.3,iron)
        box(x+side*w/2,y,z-v,.31,rise,.55,iron)
      }
    }
    box(x,top,z,w+4,2.7,w+4,iron)
    box(x,top+2,z,w+3,2.4,w+3,ink)
    for(let side of sides){
      box(x+side*w/2,top+3,z,4,4,w+4,'#ad9e9e')
      box(x,top+3,z+side*w/2,w-4.4,4,4,'#b8aaa5')
    }
  }
  function flag(s,x,y,z,w,h,color){
    const shape=[[-w/2,0],[w/2,0],[w/2,-h*.78],[0,-h],[-w/2,-h*.78]]
    plate(s,x,y,z,shape,.9,brass)
    plate(s,x,y,z+1,shape.map(([i,j])=>[i*.9,j*.93]),.7,color)
    wall(s,x,y+.37,z+1,w+2,1.7,2.1,oak)
    for(let k of sides)ball(...plane(s,x+k*(w/2+.7),y+.4,z+1),1.36,1.33,1.34,brass)
  }
  function swag(s,x,y,z,w,h,count){
    const hue=[indigo,crimson,ochre,teal,crimson,indigo,ochre]
    const pt=t=>[x+w*(t-.5),y-h*4*t*(1-t),z]
    for(let i=0;i<count;i++){
      const a=pt(i/count),b=pt((i+1)/count)
      bar(s,a,b,.88,sail)
      const v=(b[0]-a[0])*.84
      plate(s,(a[0]+b[0])/2,(a[1]+b[1])/2,z,[[-v*.5,(a[1]-b[1])*.4],[v*.5,(b[1]-a[1])*.4],[0,-Math.min(v*1.4,10)]],.71,hue[i%hue.length])
    }
  }
  function barrel(x,y,z,r=8,h=18){
    cyl(x,y+h*.5,z,r,h,walnut,12)
    cyl(x,y+h*.5,z,r*1.05,h*.65,oak,12)
    for(let j=0;j<12;j++){
      const a=circle*j/12
      box(x+Math.cos(a)*r,y+h*.5,z+Math.sin(a)*r,.9,h-.7,.9,chestnut)
    }
    for(let i of [.1,.29,.72,.91])cyl(x,y+h*i,z,r*(i<.2||i>.8?1.04:1.09),1.55,iron,12)
    cyl(x,y+h,z,r-.4,.74,deep,12)
    cyl(x,y+h+.46,z,r-1.6,.67,cedar,12)
  }
  function tankard(x,y,z,r,h){
    cyl(x,y+h*.5,z,r,h,oak,12)
    for(let j=0;j<12;j++){
      const a=circle*j/12
      box(x+Math.cos(a)*r,y+h*.5,z+Math.sin(a)*r,r*.078,h,r*.078,walnut)
    }
    for(let j of [.14,.75]){
      cyl(x,y+h*j,z,r*1.079,h*.115,iron,12)
      cyl(x,y+h*(j+.041),z,r*1.087,h*.082,steel,12)
      for(let i=0;i<6;i++){
        const a=i*circle/6
        ball(x+r*1.069*Math.cos(a),y+h*(j+.04),z+r*1.069*Math.sin(a),.061*r,.061*r,.061*r,silver)
      }
    }
    for(let k of [0,1,2,3,4]){
      const v=j=>[x+r*(.87+.76*Math.sin(j*Math.PI/5)),y+h*(.52+.31*Math.cos(j*Math.PI/5)),z]
      beam(v(k),v(k+1),r*.25,cedar)
    }
    const foam=['#fff0c6','#ffdfa3','#ffedc4']
    cyl(x,y+h,z,r,.21*h,foam[1])
    for(let i=0;i<13;i++){
      const a=circle*i/13
      ball(x+r*.89*Math.cos(a),y+h*(1.02+rand()*.13),z+r*.89*Math.sin(a),r*.34,r*(.29+rand()*.21),r*.32,pick(foam))
    }
    ball(x,y+h*1.22,z,r*.78,r*.53,r*.78,foam[0])
    ball(x-r*.27,y+h*.93,z+r,r*.2,r*.5,r*.19,foam[0])
  }
  // Faceted corner light. Keep the diagonal glazing in local coordinates
  // so the sills and handrail all meet the same pair of timber posts.
  function bay(){
    const P=(u,y,v)=>[W+(u+v)*.707,y,D+(v-u)*.707]
    const Q=(y,t)=>[P(-14,y,t),P(14,y,t),P(14,y,-16),P(-14,y,-16)]
    join(Q(0,17),Q(54,17),deep)
    for(let i=0;i<4;i++){
      const y=13+i*6
      poly([P(-11,y,17.8),P(11,y,17.8),P(11,y+6,17.8),P(-11,y+6,17.8)],['#ffa943','#d86936','#a44d38','#794135'][i])
    }
    for(let k of sides){
      for(let j=-2;j<=2;j++){
        const a=j*9,t=Math.max(-11,-12-a),b=Math.min(11,12-a)
        beam(P(t,25+k*(a+t),18.1),P(b,25+k*(a+b),18.1),1.19,ink)
      }
      beam(P(k*13,0,18),P(k*13,54,18),3.1,chestnut)
      beam(P(k*13,0,19.1),P(k*13,54,19.1),1,oak)
    }
    for(let y of [5,11,39,51]){
      beam(P(-16,y,18),P(16,y,18),3.1,walnut)
      beam(P(-16,y+1.3,19),P(16,y+1.3,19),1.16,cedar)
    }
    // The diagonal bay ends below the upper wall plate. Glazed returns
    // follow the corner instead of suggesting a second-floor doorway.
    for(const k of sides){
      const R=(v,h,d=0)=>P(k*(14+d),h,v)
      for(let i=0;i<4;i++){
        const y=13+i*6
        poly([R(-10,y,.3),R(15,y,.3),R(15,y+6,.3),R(-10,y+6,.3)],['#ffad47','#e5763d','#b35338','#7b4238'][i])
      }
      for(const v of [-10,2,14])beam(R(v,12,.8),R(v,38,.8),1.65,chestnut)
      for(const y of [6,11,25,39,51]){
        beam(R(-14,y,.7),R(18,y,.7),y===25?1.3:2.5,y===25?ink:walnut)
        if(y!==25)beam(R(-14,y+1,1.7),R(18,y+1,1.7),.74,cedar)
      }
    }
    // Three slopes meet the timber corner. The ridge ends at the upper
    // sill and the drip edges project past all three window frames.
    join(Q(52,19),Q(54,19),walnut)
    const rim=[[-17,-16],[-17,21],[17,21],[17,-16]]
    const pt=(i,t)=>P(rim[i][0]*t,65-11*t,rim[i][1]*t)
    for(let i=0;i<3;i++){
      for(let j=0;j<4;j++){
        const a=j/4,b=a+.25,strip=[pt(i,a),pt(i+1,a),pt(i+1,b),pt(i,b)]
        join(strip,strip.map(([x,y,z])=>[x,y-1.6,z]),tiles[(j+2*i)%tiles.length])
        beam(pt(i,b),pt(i+1,b),1.1,'#2b4062')
        for(let n=1;n<=j;n++){
          const at=t=>pt(i,t).map((q,k)=>q+(pt(i+1,t)[k]-q)*n/(j+1))
          beam(at(a),at(b),.55,'#344e75')
        }
      }
      beam(pt(i,1),pt(i+1,1),2.5,deep)
      beam(pt(i,.98),pt(i+1,.98),1.45,cedar)
    }
    for(let i=1;i<3;i++)beam(pt(i,.06),pt(i,1),2.25,oak)
    light(...P(0,19,22),13,.48)
  }
  function tapCask(x,r){
    const y=r+.5,z=D+3
    for(let [d,t,c] of [[0,19,walnut],[3,11,oak],[1,2.7,iron],[15,2.7,iron],[18,1.87,deep],[19,1.23,cedar]])
      disk(0,x,y,z+d,d===19?r-.72:t<4?r+.43:r,c,t,14)
    disk(0,x,y,z+20,r-1.69,walnut,1,14)
    for(let i=-3;i<=3;i++){
      const u=i*r*.21,h=Math.sqrt((r-2.3)**2-u*u)
      box(x+u,y,z+21,r*.185,h*2,.65,i%2?oak:walnut)
    }
    for(let j=0;j<14;j++){
      const a=circle*j/14
      beam([x+r*Math.cos(a),y+r*Math.sin(a),z+4],[x+r*Math.cos(a),y+r*Math.sin(a),z+15],.55,chestnut)
    }
    for(let i of sides)box(x+i*(r-2),1.12,z+10,5,3.1,21,deep)
  }
  function terrace(){
    // A lantern standard, brewery blade sign and a small flower box.
    const x=W+26,z=-50
    box(x,34,z,4.4,68,4.6,chestnut)
    box(x,68,z,5.5,1.5,5.5,oak)
    box(x,70,z,3.2,3.25,3.4,brass)
    box(x,63,z+8,4,3.4,23,walnut)
    beam([x,51,z],[x,62,z+13],2.4,walnut)
    lantern(0,x,54,z+12)
    box(x,42,z,4,3.1,25,chestnut)
    for(let i of sides)box(x,39,z+i*7,.9,7,.85,iron)
    plate(1,z,36,x-1.8,[[-10,0],[10,0],[10,-13],[0,-17],[-10,-13]],3.6,deep)
    plate(1,z,35,x+2,[[-9,0],[9,0],[9,-11],[0,-15],[-9,-11]],.84,oak)
    for(let k of sides)wall(1,z+4*k,29,x+3,1.1,7,1.15,deep)
    for(let i of [26,31])wall(1,z,i,x+3,8.3,1.4,1.1,brass)
    box(W+29,4,D-1,8,8,17,chestnut)
    box(W+29,8,D-1,9,1.6,18,oak)
    for(let j=0;j<14;j++){
      const a=W+26.4+rand()*6,b=D-8+rand()*15
      ball(a,9+rand()*2,b,2.4,2.34,2.25,pick(['#325c37','#4c7738','#7b9839']))
      if(j%3===0){
        ball(a+.5,12.43,b,1.55,1.33,1.58,j%2?'#ee655a':'#fff1ce')
        ball(a+.72,13.6,b+.26,.72,.61,.7,gold)
      }
    }
  }
  function coiledLine(s,u,y,z){
    for(let j=0;j<3;j++){
      const p=a=>[u+(4.1-.56*j)*Math.cos(a),y+(6.4-.75*j)*Math.sin(a),z+j*.9]
      for(let i=0;i<12;i++)bar(s,p(i*circle/12),p((i+1)*circle/12),1.12,j===1?cedar:pine)
    }
    wall(s,u,y+6.5,z,2.34,1.98,6,deep)
    bar(s,[u+2,y-4,z+2],[u+3,y-10,z+2],1.04,pine)
  }
  function innFront(){
    bay()
    for(let x of [-57,48]){
      opening(0,x,25,D,x>0?21:26,23,true)
      for(let k of sides)wall(0,x+18*k,30,D+1,3.3,58,4.6,chestnut)
    }
    door(0,4,D)
    // The blue split valance hangs below the guild bunting at the lintel.
    for(let i=0;i<7;i++){
      const u=4+(i-3)*5.2,h=12+Math.abs(i-3)*1.85
      const v=[[-2.7,0],[2.7,0],[2.7,-h+3],[0,-h],[-2.7,-h+3]]
      plate(0,u,40,D+7,v,1.3,i%2?'#2a5998':'#3769ad')
      plate(0,u,41,D+8.4,v.map(([x,y])=>[x,y*.64]),.53,indigo)
      plate(0,u,40-h,D+8.4,[[-2.7,6],[2.7,6],[2.7,3],[0,0],[-2.7,3]],.67,'#5a9ad3')
      disk(0,u,40-h+4.3,D+9.12,.92,'#adcde0',.44,6)
    }
    for(let k of sides){
      const x=4+k*26
      lantern(0,x,28,D+3)
      beam([x,39,D+3],[x,50,D+19],2.9,walnut)
    }
    for(let j=0;j<4;j++){
      const z=D+5.45+5.4*j,y=57.5-1.74*j
      const v=[[ -27,y+1,z-2.7],[35,y+1,z-2.7],[35,y-.85,z+2.7],[-27,y-.85,z+2.7]]
      join(v,v.map(([x,y,z])=>[x,y-1.6,z]),j%2?oak:walnut)
    }
    box(4,50.5,D+24.4,63,3.4,2,deep)
    swag(0,4,50.41,D+25.6,59,1.5,9)
    // The beer garden is carried by separate pegs and planks on the east wall.
    for(let z of [-34,34]){
      opening(1,z>0?27:z,28,W,z>0?17:24,22,true)
      group('deck')
      const x=W+17
      cyl(x,7,z,2.78,14,walnut)
      cyl(x,1.2,z,6.2,2.4,chestnut)
      cyl(x,14,z,11.89,2.6,chestnut,12)
      cyl(x,14.3,z,12.1,2,gold,12)
      cyl(x,15.24,z,12.4,1.47,z<0?ochre:teal,12)
      tankard(x,16.02,z,2.3,3.9)
      for(let k of sides){
        const a=z+k*15.8
        for(let i of sides)box(x+i*2.6,4,a,1.96,8,3,walnut)
        cyl(x,8,a,4.5,2.4,oak,10)
      }
      group('frame')
    }
    opening(1,0,27,W,17,26,false)
    group('deck')
    tapCask(-61,12.7);tapCask(-36,11.4)
    terrace()
    group('frame')
    lantern(1,15,34,W+4)
    lantern(1,-51,34,W+4)
  }
  function innUpper(){
    for(let k of sides){
      const x=4+k*53
      opening(0,x,88,D,21,22,false,true)
      // Juliette balustrades return to the timber sill on either side.
      box(x,73,D+7,32,2.6,11,chestnut)
      for(let j=-3;j<=3;j++)box(x+4.74*j,78.5,D+11,1.65,11,1.9,walnut)
      box(x,84,D+11,33,2.4,3.7,oak)
      for(let a of sides)box(x+15*a,84,D+6,2.4,2.5,11,oak)
    }
    for(let x of [-21,29])box(x,90,D+2,5,52,5,chestnut)
    swag(0,4,112,D+6,148,7,15)
    flag(0,-70,102,D+6,15,30,indigo)
    box(4,87,D+5,41,43,4,chestnut)
    for(let i=-2;i<=2;i++)box(4+7.76*i,87,D+7,7.43,40,2.3,pick(wood))
    tankard(2,65,D+18,14.8,25.5)
    lantern(0,5,116,D+5)
    for(let z of [-37,0,37])opening(1,z,88,W,19,20,z!==0)
    for(let [z,c] of [[-18,teal],[17,crimson],[51,ochre]])flag(1,z,111,W+6,16,37,c)
  }
  function innRoof(){
    roof(0,0,0,89,66,116,36)
    oculus(0,0,131,59,9,false)
    // The dormer opens onto the eastern pitch. The bull's-eye is recessed
    // behind a segmented, projecting oak rim rather than a crossbar window.
    const z=5
    roof(1,z,51,26,17,142,16,true)
    box(63,134,z,3.6,18,45,walnut)
    for(let a=-4;a<=4;a++)box(65,134,z+4.64*a,1.86,19,4.5,'#cc8654')
    for(let k of sides){
      box(52,135,z+k*21,25,15,4,walnut)
      box(65,134,z+k*21,5.1,20,4.3,deep)
      box(67.5,134,z+k*21,1,20,2.5,chestnut)
      beam([67,143,z+k*23],[67,157,z],3.6,oak)
    }
    box(64,125,z,7,3.5,46,chestnut)
    box(67,126.45,z,3.2,.92,46,cedar)
    for(let [r,x,c] of [[13.4,66,deep],[12.4,67,oak],[11,68,chestnut],[8.8,69,ink],[7.7,69.3,'#53333a']])
      disk(1,z,138.5,x,r,c,1.4,20)
    for(let i=0;i<20;i++){
      const at=(j,r)=>[70,138.5+Math.sin(j*circle/20)*r,z+Math.cos(j*circle/20)*r]
      const f=[at(i,8.6),at(i,11.7),at(i+.96,11.7),at(i+.96,8.6)]
      join(f,f.map(([x,y,z])=>[x+2.1,y,z]),i%4?walnut:oak)
    }
    for(let i of [-1,0,1])box(70.9,138.5,z+i*3.57,.58,13,.74,ink)
    chimney(53,-46,118,159,18)
  }
  // A free-standing round kiln. Each course is a ring of wedge-shaped blocks,
  // leaving an arched mouth open towards the square.
  function kiln(){
    const cx=-19,cz=81
    const R=(a,r,y)=>[cx+Math.sin(a+Math.PI/4)*r,y,cz+Math.cos(a+Math.PI/4)*r]
    const rock=['#797175','#746a6a','#847979','#8d8280','#877d79','#8c8180']
    const heights=[-6,1,7,13,19,25,31,36,41,46,53,60,67,74,81,88,95,102]
    const radii=  [31,32,32,32,31,29,27,24,22,20,19,18,17,16,15,15,15,15]
    for(let j=0;j<heights.length-1;j++){
      const y=heights[j],yt=heights[j+1],r=radii[j],rt=radii[j+1]
      const n=r>20?22:14,step=circle/n
      const inner=(t,u,w,lo,hi)=>[R(lo,u,t),R(hi,u,t),R(hi,u-w,t),R(lo,u-w,t)]
      for(let i=0;i<n;i++){
        const a=step*(i+(j%2)*.5),mid=Math.cos(a+step*.5)
        if(j>0&&mid>(j<=3?.81:j===4?.88:j===5?.96:1))continue
        const lo=a+.006,hi=a+step-.006
        join(inner(y,r,6,lo,hi),inner(yt-.28,rt,6,lo,hi),pick(rock))
      }
    }
    cyl(cx,26,cz,15,50,ink,16)
    for(let i=0;i<47;i++){
      const v=rand()-.5,x=v*28,z=rand()*5+23,h=4+rand()*11*(1-Math.abs(v))
      const X=cx+(z+x)*.707,Z=cz+(z-x)*.707
      ball(X,h*.49+1,Z,2.75,h*.51,2.6,pick(['#f67326','#ee441c','#ffa630','#ffcc45','#ff7426']))
      if(i%3===0)ball(X,h+4*rand(),Z,.68,1.07,.68,cream)
    }
    light(...R(0,27,10),34,2.33)
    // A fan of lighter voussoirs identifies the mouth at a distance.
    const point=(a,t)=>[cx+(t*Math.cos(a)+27)*.707,6+t*Math.sin(a),cz+(27-t*Math.cos(a))*.707]
    for(let i=0;i<11;i++){
      const a=i*Math.PI/11,b=a+Math.PI/11-.018
      const f=[point(a,16),point(b,16),point(b,22),point(a,22)]
      join(f,f.map(([x,y,z])=>[x+3.4,y,z+3.4]),pick(stone))
    }
    for(let j=0;j<8;j++){
      const a=(j-4)*.165,b=a+.16
      const q=[R(a,24,1),R(b,24,1),R(b,34,1),R(a,34,1)]
      join(q,q.map(([x,y,z])=>[x,y-6,z]),pick(rock))
    }
    for(let j=0;j<15;j++){
      const a=j*circle/15,b=a+circle/15-.009
      const q=[R(a,18,49),R(b,18,49),R(b,29,49),R(a,29,49)]
      join(q,q.map(([x,y,z])=>[x,y-2,z]),pick(wood))
      if(j%3===0)beam(R(a,20,38),R(a,27,47),2.8,chestnut)
    }
    for(let j=0;j<12;j++){
      const a=j*circle/12,b=a+circle/12-.017
      const q=[R(a,10,102),R(b,10,102),R(b,19,102),R(a,19,102)]
      join(q,q.map(([x,y,z])=>[x,y+6,z]),pick(stone))
    }
    cyl(cx,99,cz,12,2,ink,12)
    flag(0,cx+5,102,cz+18,25,37,'#524355')
    const a=(u,v,w,h)=>box(cx+5+u,v,cz+20,w,h,1.1,gold)
    a(0,92,11,4);a(0,86,2.1,9);a(0,80,15,2);a(0,77.8,8,2.8);a(0,75,10,2)
  }
  function shield(z,y,x,k){
    const colors=[iron,indigo,'#7c2735']
    for(let [r,c,d] of [[7.8,ink,0],[7.2,steel,1],[5.6,colors[k],2],[1.68,silver,3]])disk(1,z,y,x+d,r,c,1.6,10)
    for(let i=0;i<4;i++){
      const a=circle*i/4
      ball(x+3.82,y+5*Math.cos(a),z+5*Math.sin(a),.72,.78,.78,brass)
    }
    if(k===1)for(let j of sides)
      bar(1,[z+3*j,y-3,x+4],[z-3*j,y+3,x+4],1.1,gold)
  }
  function smithyard(){
    group('deck')
    kiln()
    for(let x of [33,40,48]){
      const h=31+(x%6)*2
      beam([x+2,0,D+12],[x-2,h,D+6],1.4,deep)
      const y=h-1
      plate(0,x-2,y,D+6,[[-2,-2],[0,7],[2,-2],[0,-5]],1.45,silver)
      box(x-2,y-4,D+6,1.94,3.4,2.15,brass)
    }
    group('frame')
    for(let i=0;i<3;i++){
      const z=-19+i*19
      shield(z,i===1?60:51,W+16,i)
    }
    group('deck')
    barrel(25,0,D+20,6.6,13)
    box(56,4,D+11,12,8,11,oak)
    box(56,9,D+11,15,2,13,iron)
    box(56,12,D+11,9,5,8,steel)
    box(56,16,D+11,19,4,8,iron)
    box(56,18,D+11,19,1.2,8.5,steel)
    plate(0,46,18,D+8,[[0,.5],[0,-4],[-7,.5]],6,iron)
    beam([49,20,D+9],[59,20,D+15],1.78,cedar)
    box(59,20,D+15,3.2,3.41,6.6,iron)
    box(59,20,D+18,3.27,3.43,1.53,steel)
    group('frame')
  }
  function fishSign(){
    const x=W+16
    for(let k of sides)wall(1,k*11,53,x,1,11,1,brass)
    const fishShape=[[-17,0],[-14,4],[-6,6.9],[3,5],[11,0],[3,-5],[-6,-5]]
    plate(1,0,47,x,fishShape,2.8,iron)
    plate(1,0,47,x+2.6,fishShape.map(([i,j])=>[i*.91,j*.85]),1,'#78a2b9')
    plate(1,0,47,x,[[7,0],[16,-6],[15,0],[16,6]],2.9,'#83abc1')
    plate(1,0,47,x+3.62,[[-14,-1],[7,-1],[-5,-4.2]],.71,silver)
    disk(1,-10,48,x+3.82,1.45,ink,.8,8)
    disk(1,-10,48.59,x+4.69,.53,cream,.49,6)
    bar(1,[-6,50,x+4],[-6,44,x+4],1.1,iron)
    bar(1,[-3,46,x+4],[3,46,x+4],1.15,silver)
  }
  function creel(x,z,h){
    cyl(x,h/2,z,7,h,walnut,10)
    for(let j=0;j<8;j++)cyl(x,h*(j+.5)/8,z,7.44,h/11,cedar,10)
    for(let k=0;k<10;k++){
      const a=circle*k/10
      box(x+7.33*Math.cos(a),h/2,z+7.33*Math.sin(a),.93,h,1.1,chestnut)
    }
    cyl(x,h,z,6,.82,deep,10)
    for(let i=0;i<5;i++){
      const u=x-4+rand()*8,v=z-3+rand()*6
      ball(u,h+1+rand()*3,v,1.62,4.7,1.5,pick([silver,'#91a9b8','#a3b6cb']))
      for(let k of sides)beam([u,h+4,v],[u+2*k,h+8,v],1.5,steel)
    }
  }
  function fishingYard(){
    // Actual hanging rope lattice, draped between a pair of mooring posts.
    const z=D+18
    for(let x of [-69,-26]){
      box(x,22,z,3.4,44,4,walnut)
      box(x,44,z,4,1.1,4,cedar)
      for(let k=0;k<3;k++)cyl(x,36+k*1.5,z,3,1.2,pine,8)
    }
    const rope=(i,j)=>[-69+43*i,39-4*i*(1-i)*(11+15*j),z+2+5*j]
    for(let j=0;j<=6;j++)for(let i=0;i<10;i++){
      beam(rope(i/10,j/6),rope((i+1)/10,j/6),j===0?1.4:.62,pine)
      if(j>0)beam(rope(i/10,j/6),rope(i/10,(j-1)/6),.66,sail)
    }
    for(let i=1;i<=4;i++)ball(...rope(i/5,1),2.4,3.4,2.23,i%2?crimson:sail)
    for(let x of [-22,-17]){
      box(x,33,z,1,15,1,oak)
      ball(x,26,z,1.9,5.5,1.8,'#b4bacf')
      for(let k of sides)beam([x,30,z],[x+2.1*k,34,z],1.57,'#8ba3b8')
    }
    const X=14
    for(let k of sides){
      box(X+26*k,18,D+30,2.1,36,2.3,chestnut)
      box(X+26*k,30,D+30,3,2.6,3.1,cedar)
      beam([X+k*26,43,D+3],[X+k*26,32,D+31],2.6,deep)
    }
    box(X,32,D+30,55,2.6,2.4,deep)
    for(let i=0;i<7;i++){
      const x=X-26.95+i*7.7,col=i%2?'#d59b4d':'#ac4840'
      const vertices=(y,z)=>[[x,y,z],[x+7.75,y,z]]
      const a=vertices(44,D+3),b=vertices(36,D+16),c=vertices(33.2,D+32)
      for(let q of [[a[0],a[1],b[1],b[0]],[b[0],b[1],c[1],c[0]]])
        join(q,q.map(([u,v,w])=>[u,v-1.21,w]),col)
      plate(0,x+3.85,33.2,D+32,[[-3.85,0],[3.85,0],[3.85,-4],[0,-6],[-3.85,-4]],.73,col)
    }
    for(let x of [2,26]){
      box(x,6,D+22,23,10,17,chestnut)
      for(let j=0;j<3;j++)box(x,3+j*3.4,D+30,23.3,2.98,1.85,oak)
      box(x,11,D+22,21,.72,15,iron)
      for(let a=-2;a<=2;a++){
        const u=x+a*4.14
        ball(u,12,D+22,1.7,1.54,5,silver)
        for(let k of sides)beam([u,11.82,D+18],[u+1.25*k,12,D+15],1.36,'#86a6bb')
        ball(u+.8,13.21,D+24,.42,.58,.48,ink)
      }
    }
    group('deck')
    creel(52,D+12,16);creel(-37,D+7,14)
    barrel(71,0,D+10,8,19);barrel(-60,0,D+8,7,13)
    group('frame')
    for(let i=0;i<2;i++){
      const x=60+i*5,h=i?32:39
      box(x,41,D+7,.88,2*(41-h),.86,sail)
      ball(x,h,D+7,2.3,3.86,2.5,crimson)
      cyl(x,h-.7,D+7,2.62,2.4,sail)
    }
  }
  // The set-back upper storey leaves room for individual return roofs instead
  // of a full intersecting roof across the bedroom and its stair landing.
  // Hip returns use the actual top and bottom rectangles. Each course ends
  // at the same hip as its neighbour, even when the upper room is offset.
  function lean(s,center,start,end,width,y,fall,lowerCenter=center,lowerWidth=width){
    const rows=Math.ceil((end-start)/7)
    const p=(u,t,d)=>plane(s,center+(lowerCenter-center)*t+u*(width+(lowerWidth-width)*t),y-t*fall+d,start+(end-start)*t)
    const field=d=>[p(-.5,0,d),p(.5,0,d),p(.5,1,d),p(-.5,1,d)]
    join(field(-3),field(0),ink)
    for(let j=0;j<rows;j++){
      const t=j/rows,v=(j+1)/rows,cols=Math.ceil((width+(lowerWidth-width)*v)/11.5)
      for(let i=0;i<cols+j%2;i++){
        const a=Math.max(-.5,(i-.5*(j%2))/cols-.5)+.016/cols
        const b=Math.min(.5,(i+1-.5*(j%2))/cols-.5)-.016/cols
        const f=[p(a,t,.34),p(b,t,.34),p(b,v,1.8),p(a,v,1.8)]
        join(f,f.map(([x,y,z])=>[x,y-1.8,z]),pick(tiles))
        const dw=.077/cols
        if(rand()>.35)poly([p(a+dw,v-.07/rows,1.77),p(b-dw,v-.07/rows,1.77),p(b-dw,v,1.92),p(a+dw,v,1.92)],trim)
      }
    }
    for(let k of sides)beam(p(k/2,0,.91),p(k/2,1,.91),3.14,chestnut)
    wall(s,lowerCenter,y-fall-1.55,end,lowerWidth+3,3.34,3,deep)
    wall(s,lowerCenter,y-fall,end,lowerWidth+3,1.04,3,walnut)
  }
  function workshopFront(){
    door(1,0,W)
    for(let k of sides){
      lantern(1,k*28,31,W+3)
      wall(1,k*38,31,W+1.7,3.3,59,4.5,chestnut)
    }
    if(forge){
      opening(0,1,32,D,20,18,true)
      lantern(0,21,32,D+4)
      smithyard()
    }else{
      opening(0,-47,31,D,21,17,false)
      fishSign()
      coiledLine(1,36,25,W+6)
      coiledLine(0,46,27,D+4)
      fishingYard()
    }
    // Low independent pediment over the street door.
    roof(1,0,79,36,10,51,22,true)
    const y=fish?81:75
    for(let s of [0,2])lean(s,(x1+x2)/2,s?-z1:z2,62,x2-x1,y,y-58,0,164)
    for(let s of [1,3])lean(s,(z1+z2)/2,s===1?x2:-x1,82,z2-z1,y,y-58,0,124)
    if(fish){
      // Net-drying shed projects beyond the market awning.
      lean(0,-45,61,D+27,72,59,11,-45,76)
      for(let x of [-69,-26]){
        box(x,46.5,D+18,3.3,8,3.32,walnut)
        beam([x,38,D+18],[x,52,D+5],2.2,chestnut)
      }
    }
  }
  function workshopUpper(){
    const w=x2-x1,n=3
    for(let i=0;i<n;i++)opening(0,x1+w*(i+.5)/n,fish?93:91,z2,15,fish?13:16,i%2===0,true)
    for(let z of [z1+(z2-z1)/4,z2-(z2-z1)/4])opening(1,z,91,70,15,fish?14:18,z>0)
    swag(1,(z1+z2)/2,fish?108:111,78,z2-z1-2,8,7)
  }
  function workshopRoof(){
    const z=(z1+z2)/2,x=(x1+x2)/2
    roof(1,z,x,(z2-z1)/2+9,(x2-x1)/2+9,fish?111:116,forge?39:36)
    oculus(1,z,forge?129:123,72,9,!forge)
    chimney(fish?x-13:-15,z+19,116,fish?153:162,16)
    if(forge)chimney(21,15,120,155,13)
  }
  function floor(x1,x2,z1,z2,y){
    const n=Math.ceil((x2-x1)/8),w=(x2-x1)/n
    box((x1+x2)/2,y-3,(z1+z2)/2,x2-x1,4,z2-z1,deep)
    for(let i=0;i<n;i++)
      box(x1+w*(i+.5),y-1,(z1+z2)/2,w-.19,2,z2-z1,pick(wood))
  }
  function foundation(){
    floor(-W,W,-D,D,0)
    for(let s=0;s<4;s++){
      const w=s%2?D:W,r=s%2?W:D
      for(let j=0;j<2;j++){
        for(let a=-w;a<w;){
          let d=Math.min(w-a,9+Math.floor(rand()*9))
          wall(s,a+d/2,-1.65-3.34*j,r,d-.41,3.14,4.6,pick(stone))
          a+=d
        }
      }
    }
    for(let i=0;i<3;i++){
      const r=(inn?D:W)+4+i*5,y=-i*2.25
      wall(inn?0:1,inn?4:0,y-1.31,r,50+i*4,2.6,6.1,inn?iron:deep)
      for(let j=-2;j<=2;j++){
        const w=10+i*.8
        wall(inn?0:1,(inn?4:0)+j*w,y-.55,r,w-.26,1.89,6,inn?pick(stone):oak)
      }
    }
    if(inn){
      floor(W,W+34,-D,D+8,0)
      floor(W-13,W,D,D+19,0)
      floor(W,W+21,D+8,D+19,0)
      floor(-W,-22,D,D+26,0)
      for(let z of [-D,0,D])box(W+32,-1.7,z,5.4,10.4,5.4,walnut)
      for(let x of [-W,-23])box(x,-1.7,D+24,5.4,10.4,5.4,walnut)
    }else{
      floor(-W,45,D,D+31,0)
      floor(45,W+7,D,D+19,0)
      for(let x of [-W,-32,10,43])box(x,-3,D+30,4.6,7,5,walnut)
      box(W+6,-3,D+17,4.6,7,5,walnut)
      if(forge)floor(60,W+10,-D,-30,-2)
    }
  }
  group('deck')
  foundation()
  group('frame')
  shell(0,0,W*2,D*2,0,61)
  if(inn)innFront()
  else workshopFront()
  group('upper')
  // Omit the stairwell from the floor geometry itself.
  floor(x1,43,z1,z2,64);floor(63,x2,z1,z2,64)
  floor(43,63,z1,-43,64);floor(43,63,10,z2,64)
  shell((x1+x2)/2,(z1+z2)/2,x2-x1,z2-z1,64,fish?111:116)
  if(inn)innUpper()
  else workshopUpper()
  group('roof')
  if(inn)innRoof()
  else workshopRoof()
}
