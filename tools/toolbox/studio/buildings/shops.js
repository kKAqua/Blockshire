function shopDetails(g,tailor){
  const {box,beam,cyl,poly,ball}=g
  const iron='#473343',bronze='#855035',brass='#d79039',gold='#ffbf45',glint='#ffe698'
  const dark='#4e3036',oak='#985132',honey='#c37843',cedar='#713c30',cream='#ffebc1'
  const tau=Math.PI*2
  // A turned profile with flat faces. The same sections give the pot,
  // flared skirt and basket different silhouettes without smooth shading.
  function turn(x,z,y0,y1,r0,r1,ink,n=12,aspect=1){
    const p=(i,y,r)=>[x+r*Math.cos((i+.5)*tau/n),y,z+r*aspect*Math.sin((i+.5)*tau/n)]
    for(let i=0;i<n;i++)poly([p(i,y0,r0),p(i,y1,r1),p(i+1,y1,r1),p(i+1,y0,r0)],
      typeof ink==='string'?ink:ink[i%ink.length])
  }
  function sign(){
    const x=-64,y=40,z=85
    box(x,56,53,5,14,3,cedar)
    box(x,58,76,3,3,50,dark)
    box(x,59.3,76,3.4,.9,50,honey)
    beam([x,51,54],[x,57,64],2.1,cedar)
    for(const u of [56,96,100]){
      box(x,58,u,3.6,3.9,1.4,brass)
      box(x+1.88,58,u,.5,1,1,glint)
    }
    ball(x,58,102,1.9,1.9,1.9,gold)
    for(const u of [77,93]){
      box(x,54,u,1.05,6,1.05,iron)
      for(const v of [56,53,50.5])cyl(x,v,u,1.16,1.35,brass,6)
    }
    // Chamfered walnut shield, raised brass fillet and a recessed enamel field.
    const shield=[[-13,7],[-9,10],[0,12.4],[9,10],[13,7],[13,-7],[8,-10],[0,-12.4],[-8,-10],[-13,-7]]
    const face=(a,h=1)=>shield.map(([u,v])=>[a,y+h*v,z+h*u])
    const front=face(x+1.6),back=face(x-1.6)
    for(let i=0;i<front.length;i++){
      const j=(i+1)%front.length
      poly([front[i],front[j],back[j],back[i]],i<4?honey:dark)
    }
    for(const side of [1,-1]){
      const at=d=>x+side*d
      const rim=(d,k,col)=>poly(face(at(d),k),col)
      rim(1.6,1,dark);rim(1.8,.94,honey);rim(2,.87,gold)
      rim(2.15,.81,tailor?'#762d40':'#264643')
      for(const u of [-11.6,11.6])ball(at(2.2),y,z+u,.5,.85,.85,glint)
      const mark=(d,pts,col)=>poly(pts.map(([u,v])=>[at(d),y+v,z+u]),col)
      if(tailor){
        // Two open finger rings below the rivet, crossing blades above it.
        for(const s of [-1,1]){
          mark(2.43,[[s*1.7,-3.45],[s*4.12,-2.5],[-s*4.8,5.42],[-s*7.6,6.35]],gold)
          mark(2.55,[[-s*7.6,6.35],[-s*4.8,5.42],[0,0]],glint)
          const pin=(i,r)=>[s*4.3+r*Math.cos(tau*i/12),-3.95+r*Math.sin(tau*i/12)]
          for(let i=0;i<12;i++)mark(2.62,[pin(i,3.8),pin(i+1,3.8),pin(i+1,1.88),pin(i,1.88)],i<5?glint:gold)
        }
        ball(at(2.83),y+.3,z,.54,1.6,1.6,bronze)
        ball(at(3.35),y+.4,z,.35,.83,.83,glint)
      }else{
        // Carved crest, incurved arms, cushion and splayed feet.
        mark(2.4,[[-5.8,.1],[-5.8,5.7],[-3.3,7.9],[0,8.7],[3.3,7.9],[5.8,5.7],[5.8,.1]],gold)
        for(const s of [-1,1]){
          mark(2.58,[[s*3.6,-4],[s*6,-4],[s*6.8,-7.4],[s*4.4,-7.4]],gold)
          mark(2.64,[[s*5,-4.2],[s*7.8,-4.2],[s*8.5,2.6],[s*6.5,2.6]],gold)
          ball(at(2.86),y+2.1,z+s*7.4,.44,1.5,1.5,glint)
        }
        mark(2.74,[[-7.5,-4.7],[7.5,-4.7],[7.5,-.9],[-7.5,-.9]],gold)
        mark(2.86,[[-5.7,-2],[5.7,-2],[5.4,-1.2],[-5.4,-1.2]],glint)
        for(let j of [-3,0,3])mark(2.78,[[j-.56,1.8],[j+.56,1.8],[j+.56,5.5],[j-.56,5.5]],dark)
        mark(2.98,[[0,2.1],[1.4,3.6],[0,5],[-1.4,3.6]],bronze)
      }
    }
  }
  function lantern(x){
    const z=56
    box(x,42,52.1,2.4,10,1.7,iron)
    box(x,48,54.3,1.3,1.1,5.9,iron)
    cyl(x,47.1,z,.8,2,brass,6)
    turn(x,z,44.8,46.7,4,.84,iron,8)
    cyl(x,44.7,z,4.1,1,bronze,8)
    cyl(x,44.1,z,3.7,.6,brass,8)
    cyl(x,41.2,z,2.9,5.4,'#ffba3c',8)
    cyl(x,41.1,z,2.94,3.5,'#fff29c',8)
    for(let i=0;i<4;i++){
      const a=tau*(i+.5)/4
      cyl(x+3*Math.cos(a),41.2,z+3*Math.sin(a),.5,5.8,iron,5)
    }
    cyl(x,38.35,z,3.6,1.1,iron,8)
    cyl(x,37.6,z,2.9,.6,brass,8)
    ball(x,36.9,z,1.2,1,1.2,bronze)
    g.light(x,41.2,z+.75,11,.85)
  }
  function planter(x,z,r){
    cyl(x,.55,z,r*.71,1.1,dark,10)
    turn(x,z,1,6.4,r*.65,r*.94,['#ab503d','#b96442','#bf6c49','#9e4938'],10)
    cyl(x,6.6,z,r,1.5,'#7a3933',10)
    cyl(x,7.6,z,r*1.03,1,'#d27a4b',10)
    cyl(x,8.1,z,r*.88,.52,dark,10)
    for(let i=0;i<8;i++){
      const a=i*tau/8,dx=Math.cos(a),dz=Math.sin(a)
      const u=x+r*.69*dx,v=z+r*.69*dz
      ball(u,9+(i%3)*.47,v,2.6,1.75,2.3,['#54984b','#749c36','#315e42'][i%3])
      beam([u,9,v],[u+2.7*dx,11+i%2,v+2.7*dz],1.35,'#97b43e')
    }
    const roses=tailor?['#fd8393','#ed485d','#ffbbc1']:['#f99439','#fff1b2','#ffc74c']
    for(let i=0;i<5;i++){
      const a=i*tau/5
      const u=x+r*.61*Math.cos(a),v=z+r*.61*Math.sin(a),h=11.6+(i%3)*.65
      for(const [du,dv] of [[0,-1.1],[1.1,0],[0,1.1],[-1.1,0]])
        ball(u+du,h,v+dv,1.16,1.05,1.05,roses[i%3])
      ball(u,h+.92,v,.95,.78,.95,gold)
    }
  }
  function drapery(){
    // Turned dressmaker's form, pleated sea-green skirt and embroidered hem.
    const x=-29,z=59.6
    cyl(x,6.7,z,5.2,1.4,dark)
    cyl(x,7.5,z,4.1,.55,brass)
    cyl(x,12,z,1.2,9,oak)
    const sea=['#227773','#49b6a2','#256d74','#56ad99']
    turn(x,z,10.8,11.7,8.2,8.2,'#23485a',16,.76)
    turn(x,z,11.7,12.65,8.2,7.95,gold,16,.76)
    turn(x,z,12.65,22.7,7.95,4,sea,16,.76)
    turn(x,z,22.7,24.3,4.4,4.3,'#a75a2b',16,.76)
    turn(x,z,24.3,30.3,4,6.1,sea,16,.76)
    turn(x,z,30.3,32.4,6.1,2.6,'#388c81',16,.76)
    for(const s of [-1,1]){
      ball(x+s*6.1,29.5,z,2.75,2.75,3.3,'#55ac99')
      cyl(x+s*6.6,27.55,z,2.1,1.1,cream)
      beam([x+s*3.1,32.2,z+1.75],[x,28.7,z+4.56],1.42,cream)
      beam([x+s*.48,22.9,z+3.55],[x+s*2.8,12.8,z+5.7],.82,brass)
    }
    ball(x,23.55,z+3.24,1.2,1.2,.83,glint)
    cyl(x,33.3,z,2.35,2.5,honey)
    cyl(x,34.75,z,2.7,.8,brass)
    ball(x,36,z,1.6,1.6,1.6,gold)
    // Five cloth bolts in an open stave tub. Exposed cores stay visible above.
    const u=-49
    turn(u,z,6,16,6.3,7.2,[oak,honey,cedar],12)
    for(const h of [7.2,14.6])cyl(u,h,z,h<10?6.75:7.4,1.15,dark,12)
    cyl(u,15.8,z,7.25,.74,honey,12)
    const bolts=[[-3,-2,28,'#287a8e'],[1.9,-2,25,'#bf4f46'],[-2.8,2.6,22,'#efaf46'],[2.3,2.5,23.5,'#985082'],[.1,0,31,cream]]
    for(const [dx,dz,h,color] of bolts){
      const a=u+dx,b=z+dz
      cyl(a,(h+16)/2,b,2.02,h-16,color)
      cyl(a,h+.1,b,1.22,.36,honey)
      cyl(a,h+.31,b,.72,.27,dark)
    }
    // Folded calico tied with a woven ribbon on a low bench.
    for(const a of [-14,-6])for(const b of [56,63])box(a,9.1,b,1.55,6.2,1.5,cedar)
    box(-10,12.5,z,12,1.65,10,oak)
    for(const [i,tint] of ['#93445f',cream,'#e9884a','#449491'].entries())
      box(-10+(i%2)*.6,14.4+i*2,z,10.5-i*.55,1.95,8.3,tint)
    box(-10,17.4,z,1.45,8.24,8.58,brass)
  }
  function joinery(){
    // A wingback chair on the display deck. Both back rails, all four legs,
    // the underslung frame and the crest remain visible when the shop turns.
    const x=-32,z=59
    for(const s of [-1,1]){
      const a=x+s*8
      for(const b of [53.6,64.5]){
        box(a,10,b,2.2,8,2.3,cedar)
        cyl(a,7.2,b,1.8,1.25,honey,8)
        cyl(a,12,b,1.48,1,brass,8)
      }
      box(a,24.1,53.6,2.6,21.1,2.8,oak)
      ball(a,35.3,53.6,1.95,2,1.95,honey)
      box(a,17.6,64,2.25,8.2,2.5,oak)
      box(a,21.4,z,3.3,2.2,14.5,honey)
      box(a,22.55,z,2.7,.55,14.6,brass)
      ball(a,21.3,66.2,1.75,1.55,1.23,oak)
      ball(a,21.4,67.4,.89,.87,.35,gold)
      beam([a,32.8,53.7],[x,36.3,53.7],2.43,honey)
    }
    box(x,23.8,53.5,15,18.9,2.25,cedar)
    box(x,25,55.12,13,14.8,2.4,'#933249')
    ball(x,31.9,55,6.5,2.9,1.5,'#b74148')
    for(const dx of [-3.85,0,3.85])for(const y of [23,28.5])
      ball(x+dx,y,56.43,.68,.68,.4,'#ffbf63')
    box(x,13.9,z,18,2.7,13.8,oak)
    box(x,14.9,z,18.5,.7,14.2,brass)
    box(x,16.2,z+.85,14.2,2.6,12.54,'#882f45')
    ball(x,17.2,z+.85,7.3,1.27,6.17,'#ce4c4b')
    // A small companion table with a book, clasp and oil lamp.
    const u=-10
    cyl(u,6.8,z,4.8,1.6,cedar)
    cyl(u,10.8,z,1.7,7.4,oak)
    cyl(u,13.5,z,2.5,1.3,honey)
    cyl(u,14.9,z,6.65,1.86,cedar,12)
    cyl(u,15.9,z,6.65,.8,honey,12)
    box(u+1.5,17,z+1,6.1,1.2,6.9,cream)
    box(u+1.5,17.8,z+1,6.4,.6,7.2,'#3a6864')
    box(u+1.55,17.08,z+4.5,1.45,1.3,.6,brass)
    cyl(u-3,16.75,z-2.8,2,.95,bronze)
    cyl(u-3,19.7,z-2.8,.57,5.7,brass)
    turn(u-3,z-2.8,21,25,3.45,1.77,'#ffb54d',8)
    cyl(u-3,25,z-2.8,1.83,.55,gold,8)
    g.light(u-3,22.4,z-2.8,8,.48)
    // Sample oak, pine and walnut planks leaning back against the storefront.
    for(const [i,col] of [oak,honey,cedar].entries()){
      const a=-57+i*4.1,top=[36,30,32][i]
      beam([a,7.6,61+i],[a+1,top,54],3.95,col)
      beam([a-1,8,63.2+i],[a,top-1,56.1],.44,dark)
    }
    box(-52.8,11.7,63,14,2,3,dark)
    for(const u of [-57,-49])ball(u,11.8,64.7,.66,.66,.37,brass)
  }
  const start=g.faces.length
  sign()
  for(const face of g.faces.slice(start)){
    face[0]=face[0].map(([x,y,z])=>[z+18,y+1,x+21]);const [x,y,z]=face[2];face[2]=[z,y,x]
  }
  for(const x of [10,49])lantern(x)
  planter(59,61,6.8)
  planter(-64,71,5.5)
  if(tailor)drapery()
  else joinery()
}

// An addressable timber frame on a masonry plinth. No image used by any part.
function shopStructure(g,t,mode){
 const {box:B,beam:L,ball,cyl,poly,join,light,part,group}=g
 let seed=t?313:713
 function R(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
 const pick=a=>a[Math.floor(R()*a.length)]
 const ink='#432737',deep='#59303a',teak='#753938',brown='#8f493b',oak='#a95d3f',cedar='#bf7447',edge='#e59b5e',gilt='#dfa54c',bright='#ffcb61',gold='#ffeb9a'
 const stone=['#8c7380','#96808a','#866e78','#a08c8a','#826e7c'],wall=t?['#e4b389','#deb38a','#e9c499','#dca67e']:['#ab674a','#ae6b49','#b8744f','#a66046'],wood=[teak,brown,'#98523b','#8b4436','#924833']
 const accent=t?'#9b3453':'#265556',paint=t?'#c45167':'#447767',cloth=t?'#ec7a83':'#92ab6b',cream='#f9d99e'
 const face=(side,x,y,z,w,h,d,c)=>side%2?B((side===1?1:-1)*z,y,x,d,h,w,c):B(x,y,(side===0?1:-1)*z,w,h,d,c)
 const P=(s,x,y,z)=>s%2?[(s===1?1:-1)*z,y,x]:[x,y,(s? -1:1)*z]
 const rail=(s,a,b,z,d,col)=>L(P(s,...a,z),P(s,...b,z),d,col)
 function plank(s,x,y,z,w,h,d,c){
   face(s,x,y,z,w,h,d,c)
   if(w>h) face(s,x,y+h*.37,z+d*.505,w,.62,.2,cedar)
   else face(s,x-w*.31,y,z+d*.505,.74,h,.22,oak)
 }
 group('deck')
 B(0,2.7,0,137,6.3,101,ink)
 for(let i=0;i<4;i++){
   const w=i%2?50:69,r=i%2?69:51
   for(let j=0;j<2;j++){
     for(let k=-w;k<w;){let d=Math.min(w-k,8+Math.floor(R()*10))
       face(i,k+d*.5,1.65+3*j,r,d-.4,2.8,3,pick(stone))
       face(i,k+d*.5,2.8+3*j,r+1.55,d-.8,.45,.25,'#c5a282');k+=d
     }
   }
 }
 B(0,6,0,137,2,101,teak)
 for(let i=0;i<16;i++)B(-64+i*8.5,6.87,0,8.22,1.2,99,pick(wood))
 for(let i=0;i<3;i++){
   const z=55.4+i*5.1
   B(29,3.15-i,z,39+i*2.4,6.2-2*i,5.45,deep)
   for(let j=-1;j<=1;j++){
     let d=13+i*.8
     B(29+d*j,5.7-i*2,z,d-.3,1.86,5.35,pick(stone))
     B(29+d*j,6.44-i*2,z+2.67,d-.3,.6,.38,'#d7b594')
   }
 }
 for(let i=0;i<9;i++)B(-58+i*7.1,4.65,59,6.88,2.7,18,pick(wood))
 B(-30,2.1,67,65,4.3,2.5,teak);B(-30,4.44,67.6,65,1,2.6,cedar)
 for(const x of [-60,-32,0]){B(x,2.85,67,5,5.7,4.8,brown);B(x,5.8,67,5.2,1,5.2,edge)}
 group('frame')
 for(let i=0;i<4;i++){
   const back=i===2||i===3,w=i%2?50:68,r=i%2?66:48
   if(mode==='open'&&!back)continue
   // Framing and narrow boarding, with a real door opening at the front
   for(let a=-w;a<w;a+=4){
     let min=i===0&&a>=12&&a<44?48:7
     face(i,a+2,(64+min)/2,r,4,64-min,3.5,brown)
     face(i,a+2,(64+min)/2,r+1.3,3.73,64-min,1.85,pick(wall))
     if(R()>.3)face(i,a+1.1,min+R()*(58-min)+3,r+2.25,.4,3+R()*5,.25,t?'#c79274':'#864735')
   }
   for(const h of [9,51,63]){
     const lo=i===0&&h===9
     if(lo){plank(i,-28,h,r+2,79,4.2,4.4,teak);plank(i,56,h,r+2,22,4.2,4.4,teak)}
     else plank(i,0,h,r+2,w*2+5,h===51?3.2:5,5.2,teak)
   }
   const pts=i%2?[-47,-16,16,47]:i===0?[-66,-32,8,49,66]:[-66,-33,0,33,66]
   for(let j=0;j<pts.length;j++){
     const a=pts[j]
     plank(i,a,35,r+2.5,4,58,4.5,deep)
     for(let y of [12,47,59])face(i,a,y,r+3,5.4,2.5,5,oak)
     for(let y of [13,48,60])face(i,a,y,r+3,5.55,.65,5.3,edge)
     if(j>0){
       let mid=(a+pts[j-1])/2
       for(let s of [-1,1])rail(i,[mid,51],[mid+s*Math.min(9,a-mid-1),62],r+2.3,2.3,brown)
     }
   }
   for(const x of [-w+3,w-3])for(let h of [9,14]){
    face(i,x,h,r+3.2,7,4.4,6,pick(stone));face(i,x,h+1.8,r+6.2,7,.6,.5,'#c5a486')
   }
 }
 function window(s,x,y,r,w,h,lit=true,shut=false){
   const b=(i,j,z,u,v,d,c)=>face(s,x+i,y+j,r+z,u,v,d,c)
   b(0,0,1.4,w+5,h+5,4,ink);b(0,0,2.9,w+3,h+3,3,oak);b(0,0,4,w,h,2,deep)
   const fill=lit?['#f49439','#ffcc5c','#f8b452','#ffdb78']:['#4a8083','#63a0a1','#b0d0c6','#589497']
   for(let u of [-1,1])for(let j of [-1,1]){
     const i=u*w/4,k=j*h/4
     b(i,k,5.04,w/2-1.52,h/2-1.6,.55,pick(fill))
     b(i,k+h/5-1,5.37,w/2-1.8,.8,.2,lit?gold:'#a8d3d3')
   }
   b(0,-h/2-2.55,3.4,w+8,2.8,7,brown);b(0,-h/2-1.14,4,w+8,.79,6.4,edge)
   b(0,h/2+2.4,3,w+6,2.3,6,brown);b(0,h/2+3.65,3,w+6,.61,6,cedar)
   for(let j of [-1,1]){
     b(j*(w/2+1),0,4.45,1.68,h+3,1.6,brown)
     if(shut){b(j*(w/2+4.6),0,3,4,h,2.4,accent);for(const v of [-1,1])b(j*(w/2+4.6),v*h*.34,4.1,4,1.8,2,paint)}
   }
   if(lit)light(...P(s,x,y,r+7),17,.54)
 }
 for(let s=1;s<=3;s++){
   if(mode==='open'&&s===1)continue
   for(const x of s%2?[-32,0,32]:[-49,-16,16,49]){
     if(!t&&s===1&&x===32)continue
     window(s,x,32,s%2?68:50,s%2?14:16,19,s!==3||x>0,true)
   }
 }
 if(mode==='open')return
 group('front')
 for(const x of [-49,-13])window(0,x,30,50,22,23,true)
 // A framed, inset door with glazing, treads and strap hinges
 part('Door',29,49,31,4,0,'entry',()=>{
  B(29,27.5,49,32,42,4,ink)
  for(let j=0;j<8;j++)B(16.75+3.5*j,27,51.1,3.15,39,1.8,t?(j%2?'#276361':'#285454'):pick(wood))
  for(const x of [13,45]){
    plank(0,x,28,51,4,43,5,teak)
    for(const h of [9,44])B(x,h,52,5.7,3.5,6,cedar)
    for(const y of [15,30])B(x<29?18:40,y,52,6.9,1.64,1.5,deep)
  }
  B(29,47.5,51.4,35,3.6,5.2,oak)
  for(const x of [22.2,35.8]){
    B(x,38,52,11.4,10.8,1.75,deep)
    for(const k of [-1,1]){
      B(x+k*2.31,38,52.9,3.76,8.73,1,'#ffc752')
      B(x+k*2.31,40,53.51,3.2,1,.39,gold)
    }
    B(x,37.7,53.8,10,.74,.62,teak)
    B(x,19.5,52,11.2,20,1.2,deep)
    B(x,19.6,52.7,9.28,18,.8,t?'#27706a':brown)
  }
  for(const i of [-1,1]){B(29+i*2.75,23,53.34,2.2,5.8,1.4,deep);ball(29+i*2.75,24,54.3,1.23,1.36,1.23,bright)}
 })
 // Striped fabric canopy, with dimensional scalloped trim
 part('Canopy',-30,60,72,20,0,'shade',()=>{
   if(t)for(let i=0;i<11;i++){
     const x=-66+i*6.48,c=i%2?cream:paint
     const f=[[x,52.5,50],[x+6.5,52.5,50],[x+6.5,45,70],[x,45,70]]
     join(f,f.map(([a,b,c])=>[a,b-1.5,c]),c)
     B(x+3.24,43.5,70,6.52,3.6,1.2,c)
     B(x+3.24,41.6,70,5.28,1.89,1.3,c)
     B(x+3.24,40.7,70,3.6,.8,1.2,edge)
     L([x,52.79,50],[x,45.2,70],.48,i%2?'#ffe5a8':cloth)
   }
   if(!t){
     for(let j=0;j<12;j++){
       const x=-65+6*j
       L([x,55,50],[x,49,72],5.9,pick([brown,oak,'#955339']))
       B(x,48,72,5.77,4,1.6,teak)
     }
     B(-32,48,73.4,75,4.5,2.3,deep);B(-32,49,74.5,76,.93,1.4,edge)
     for(let x of [-64,0]){
       B(x,26.7,68,3.5,43,3.5,brown);B(x,7,68,5.7,4.6,5.7,deep)
       for(let y of [10,44])B(x,y,68,5,2.4,5,cedar)
       L([x,37,68],[x+(x<0?10:-10),47,68],2.6,teak)
     }
     for(let j=0;j<6;j++)B(-61+j*11.4,46,74.74,1.4,1.6,.84,gilt)
   }
   B(-30.5,52,51,74,1.8,4,brown)
   for(let x of [-64,3])L([x,34,51],[x,44,69],1.9,teak)
 })
 // Upper floor joists and decking stop at the stairwell. The rear landing is
 // open on the west side so the player can leave the final stair at z = -36.
 group('upper')
 const sill=67,eaves=t?116:114
 part('Bedroom floor',0,0,136,100,0,'floor',()=>{
   function planks(x0,x1,z0,z1){
     const w=x1-x0,d=z1-z0,count=Math.ceil(w/8),step=w/count
     B((x1+x0)*.5,sill-2.2,(z1+z0)*.5,w,1.6,d,deep)
     for(let i=0;i<count;i++){
       const x=x0+(i+.5)*step
       B(x,sill-.7,(z0+z1)*.5,step-.18,1.4,d,pick(wood))
       for(let z=z0+8+(i%3)*14;z<z1;z+=45){
         B(x,sill-.25,z,step-.18,.55,.34,teak)
       }
     }
   }
   planks(-68,43,-50,50)
   planks(43,63,-50,-43)
   planks(43,63,10,50)
   planks(63,68,-50,50)
   for(let z of [-25,-8,9])B(41.5,74,z,2.4,14,2.4,teak)
   for(let y of [71,79.5])B(41.5,y,-8,2.25,1.8,36,brown)
 })
 // Upper wall faces share the lower timber grid, with vertical plaster bays
 // for the dressmaker and horizontal oak cladding on the joiner's loft.
 for(let s=0;s<4;s++){
   const r=s%2?66:48,w=s%2?50:68
   const posts=s%2?[-48,-18,18,48]:[-66,-29,29,66]
   const mid=(sill+eaves)*.5,h=eaves-sill
   face(s,0,mid,r,w*2,h,4,teak)
   if(t){
     for(let i=-w;i<w;i+=4)face(s,i+2,mid,r+2.2,3.92,h,1,pick(['#d9a17d','#efc599','#edc192','#e6b588']))
   }else{
     for(let y=sill+2.5;y<eaves;y+=5){
       face(s,0,y,r+2.2,w*2,4.78,1,pick(['#984e38','#aa6241','#9e5639','#a45b3d']))
       face(s,0,y+2.13,r+2.71,w*2,.5,.2,'#bd7145')
     }
   }
   for(let y of [sill+1,eaves-1.5]){
     plank(s,0,y,r+3,w*2+5,4.8,5.5,deep)
     face(s,0,y+1,r+6,w*2+5,1.6,1.3,oak)
   }
   face(s,0,64,r+4,w*2+6,2,6,brown)
   face(s,0,65,r+6.6,w*2+6,1,1.4,cedar)
   for(let x of posts){
     plank(s,x,mid,r+3,4.4,h,5.5,deep)
     for(let y of [sill+4,eaves-4]){
       face(s,x,y,r+3,6,3,7,brown)
       face(s,x,y+1.26,r+3,6.6,.55,7.6,cedar)
     }
     for(let dx of [-1,1]){
       if(Math.abs(x+dx*10)>w)continue
       rail(s,[x,eaves-11],[x+dx*10,eaves-2],r+3,2.6,teak)
       rail(s,[x,sill+12],[x+dx*9,sill+3],r+2.9,2.6,teak)
     }
   }
   for(let x of posts.slice(0,-1)){
     const i=posts.indexOf(x),u=(x+posts[i+1])*.5
     if(i===1&&(s===0||(!t&&s===1)))continue
     const lit=(s===0||s===1||s===2&&i===1)
     window(s,u,91,r+2.4,i===1&&s%2===0?22:14.5,t?21:18,lit,i!==1)
   }
 }
 // Tall paired glazed doors open to a projecting loggia. Handrail plinths
 // land on the projecting joists, independent from the downstairs awning.
 part('Loft gallery',0,60,54,16,0,'balcony',()=>{
   const x1=t?25:24,z1=t?69:64,depth=z1-50,zm=(50+z1)*.5
   B(0,86,52,41,40,3,ink)
   for(let x of [-20,0,20]){
     B(x,86,54.5,2.5,41,3.7,teak)
     B(x-.7,86,56.4,.52,40,.2,cedar)
   }
   B(0,106,54,46,3.8,6,teak)
   B(0,107.5,54,48,.8,7,cedar)
   for(let x of [-10,10]){
     B(x,86,54,17.5,37,2,accent)
     const colors=t?['#ffbe58','#ffe08d','#ffc960']:['#74a2a0','#87adaa','#adccba']
     for(let j of [-1,1])for(let y of [85,92,99]){
       const a=x+j*3.84
       B(a,y,55.29,6.83,6.16,1,pick(colors))
       B(a,y+2.2,55.87,6.83,.64,.24,t?gold:'#deede1')
     }
     for(let j of [-1,1])B(x+7*j,92,56.34,1.53,22,.7,t?paint:cedar)
     B(x,76,55.8,13,8,1,paint)
     B(x,76,56.36,11,6,.42,accent)
     ball(x*.32,83,56.37,.9,1.45,.86,gilt)
   }
   if(t)light(0,91,57,19,.57)
   B(0,66.35,zm,2*x1+4,2.6,depth,deep)
   for(let x=-x1;x<x1;x+=4)B(x+1.75,67.86,zm,3.8,.79,depth,oak)
   for(let x of [-x1,0,x1]){
     B(x,64.75,zm,3.1,3,depth+3,brown)
     L([x,57,52],[x,64,z1-1],2.7,teak)
     B(x,74.25,z1,3.4,16,3.4,deep)
     B(x,82.25,z1,4,1.7,4,cedar)
     ball(x,83.7,z1,1.5,1.55,1.5,gilt)
   }
   for(let y of [69.65,80.6]){
     B(0,y,z1,2*x1+4,2.2,2.5,teak)
     B(0,y+.97,z1,2*x1+4,.68,2.7,cedar)
     for(let x of [-x1,x1]){
       B(x,y,zm,2.5,2.22,depth,teak)
       B(x,y+.97,zm,2.7,.68,depth,cedar)
       L([x,70,52],[x,80,z1],1.5,brown)
       L([x,80,52],[x,70,z1],1.5,brown)
     }
   }
   for(let s of [-1,1])for(let j=0;j<4;j++){
     const x=s*(j+.5)*x1/4
     B(x,75,z1,1.5,10,1.6,brown)
     B(x,75,z1,2.3,2.7,2.3,t?gilt:paint)
   }
   if(t){
     for(let i of [-1,1]){
       const x=13*i,z=z1+1
       B(x,78.75,z,17,4,5.5,teak)
       B(x,80.42,z,17.7,1.35,6.3,cedar)
       for(let j=-7;j<=7;j+=1.8)leaf(x+j,81+R()*2,z+1.1)
       for(let j of [-5.3,-.5,4.8])flower(x+j,82+R()*2,z+2,R()>.65)
     }
   }else{
     const z=z1+1.2
     B(0,75.6,z,14,13,1,deep)
     B(0,75.6,z+.6,12,11.7,.8,accent)
     for(let s of [-1,1]){
       L([0,80.55,z+1],[4.77*s,75.6,z+1],1.13,gilt)
       L([0,70.65,z+1],[4.77*s,75.6,z+1],1.13,gilt)
     }
     B(0,75.6,z+1.3,2,2,1,bright)
   }
 })
 if(!t){
   // Chamfered bay with tall glazing, slatted shutters and a copper cap.
   part('Joiner bay',74,0,15,32,0,'bay',()=>{
     for(let z of [-11,11])L([69,68,z],[81,79,z],3.2,teak)
     B(76,78,0,16,4,37,deep)
     B(76,79.68,0,17,1.2,38,cedar)
     B(75,91,0,13,24,33,brown)
     window(1,0,91,80,21,16,true,true)
     for(let s of [-1,1]){
       B(75.7,91,16.71*s,9,15,1,ink)
       for(let y of [87.5,94.5])B(75.7,y,17.42*s,7,6.2,.61,'#eca242')
       B(75.7,91,17.74*s,1.12,14,.53,brown)
     }
     for(let j=0;j<4;j++){
       const x=84-j*4.4,y=103+j*1.73
       B(x,y,0,4.81,2.71,41-j*1.7,accent)
       B(x+.3,y+.68,0,4.69,1.28,41-j*1.7,paint)
     }
     B(86,102,0,2.5,1.83,41,teak)
     B(86,102.94,0,2.5,.75,41,cedar)
   })
 }
 // Curved, lapped rows of shingles. Each strip has a fascia and two bevels.
 const colours=t?['#a33a54','#a4394a','#95344b','#b0455b','#a93a52','#913249','#ac4153']:['#306069','#376770','#3a6d72','#376b68','#38616e','#2c5766','#375965']
 const ridge=t?'#80314a':'#294953',reflection=t?'#d5686a':'#5c9190'
 group('roof')
 function roof(x0,z0,H,A,D,fall,swap=false,small=false){
  const U=(x,y,z)=>swap?[x0+z,y,z0+x]:[x0+x,y,z0+z]
  const q=(x,y,z,w,h,d,c)=>swap?B(x0+z,y,z0+x,d,h,w,c):B(x0+x,y,z0+z,w,h,d,c)
  const f=(a,b,t,c)=>L(U(...a),U(...b),t,c)
  const span=A*.5,depth=D*.5
  const under=(x,z)=>H-fall*Math.abs(x)/span+2.1*(x/span)**4
  const V=(x,y,z)=>U(x,under(x,z)+y,z)
  // Pitched timber wall on the gable. Infill between the rafters.
  for(const j of [-1,1]){
   let z=j*(depth-8.5)
   const e=H-fall-2
   poly([U(-span+3,e-2,z),U(span-3,e-2,z),U(0,H-1,z)],brown)
   for(let x=-span+9;x<span-6;x+=4){
    const h=Math.max(.2,under(x,z)-e-2)
    q(x,e+h/2,z,3.77,h,3,pick(wall))
   }
   q(0,e+1,z,2*span-10,4,4.5,teak)
   for(let x of [-.63,-.32,0,.32,.63]){
     const h=under(x*span,z)-e
     q(x*span,e+h/2,z,3.5,h,4.2,deep)
     q(x*span-1,e+h/2,z+2.25*j,.6,h,.5,oak)
   }
   for(let k of [1,-1])f([k*(span-7),e+2,z+2*j],[0,H-4,z+2*j],2.9,teak)
  }
  for(const i of [-1,1]){
   const N=Math.ceil(span/(small?5:6.6)),step=span/N
   for(let a=0;a<N;a++){
     const start=i*a*step,end=i*(a+1)*step
     const panel=[V(start,-.88,-depth),V(start,-.88,depth),V(end,-.88,depth),V(end,-.88,-depth)]
     join(panel,panel.map(([x,y,z])=>[x,y-3.15,z]),ink)
     let z=-depth
     while(z<depth-.04){
       let wz=Math.min(depth-z,z===-depth&&a%2?4:small?6:8)
       const z2=z+wz-.28
       let c=pick(colours)
       if(!t&&a<=2&&R()>.68)c=pick(['#626e48','#637344','#70804b'])
       let v1=V(start,.18,z),v2=V(start,.18,z2),v3=V(end,1.43,z2),v4=V(end,1.43,z)
       const Q=[v1,v2,v3,v4]
       join(Q,Q.map(([x,y,z])=>[x,y-1.5,z]),ridge)
       poly(Q.map(([x,y,z])=>[x,y+.03,z]),c)
       poly([V(end-i*.75,1.45,z+.28),V(end-i*.75,1.45,z2-.24),V(end,1.5,z2-.36),V(end,1.5,z+.27)],R()>.57?reflection:c)
       z+=wz
     }
   }
   q(i*span,H-fall-1,0,4.4,4.5,D+2,teak)
   q(i*(span+2),H-fall-.66,0,1.15,1.1,D+2,cedar)
   for(let j of [-1,1]){
    const z=j*depth
    for(let m=0;m<3;m++){
     const a=m*span*i/3,b=(m+1)*span*i/3
     L(V(a,-.9,z),V(b,-.9,z),4.5,brown)
     L(V(a,1.43,z+1.2*j),V(b,1.43,z+1.2*j),1.16,cedar)
     L(V(a,-2.42,z+2.31*j),V(b,-2.42,z+2.31*j),.8,ink)
    }
    q(i*span,H-fall+.33,z,5.6,5.6,4.8,brown)
    q(i*span,H-fall+3.13,z,5.65,.88,5,cedar)
   }
  }
  q(0,H,0,5,5,D+5,deep)
  for(let a=-depth-2;a<depth+1;a+=8){
    const d=Math.min(7.5,depth+2-a)
    q(0,H+2,a+d/2,6.4,3.8,d,brown);q(0,H+3.94,a+d/2,4.6,.84,d,cedar)
  }
  for(const j of [-1,1]){
   q(0,H,j*(depth+1),7,7,4,brown);q(0,H+3.3,j*(depth+1),7.2,1.8,4.6,edge)
   q(0,H,j*(depth+3),3.5,3.5,.6,gilt)
  }
 }
 function oculus(s,x,y,z,r){
    function ring(R,col,bias){
      const pts=Array.from({length:16},(_,i)=>P(s,x+R*Math.cos(i*tau/16),y+R*Math.sin(i*tau/16),z+bias))
      poly(pts,col)
    }
    ring(r+2,ink,0);ring(r+1,brown,1);ring(r,cedar,1.25);ring(r-1,deep,1.6);ring(r-1.89,bright,2)
    for(let j=0;j<4;j++){
     const u=(r-1.31)*Math.cos(j*tau/8),v=(r-1.31)*Math.sin(j*tau/8)
     rail(s,[x-u,y-v],[x+u,y+v],z+2.4,.91,teak)
    }
    ring(r*.28,gold,3.2)
    light(...P(s,x,y,z+3),18,.62)
 }
 function chimney(x,z,y){
  B(x,y-14,z,14,30,12,deep)
  for(let k=0;k<6;k++){
    B(x,y-k*4,z,15,3.63,13,pick(stone))
    B(x+(k%2?2:-2),y-k*4,z+6.51,.72,3.64,.25,ink)
    B(x+7.52,y-k*4,z+(k%2?2:-2),.23,3.64,.8,deep)
  }
  B(x,y+2,z,18,2.5,15,deep);B(x,y+4,z,18,3,16,'#af9492');B(x,y+5.7,z,12,.75,10,ink)
  for(const i of [-1,1]){
    B(x+i*8,y+6,z,3,1.6,16,'#c8a9a2')
    B(x,y+6,z+i*7,13,1.6,3,'#bfa09b')
  }
 }
 if(t){
   // High front gable crossed by a glazed side dormer
   roof(0,0,157,152,116,41)
   oculus(0,0,132,52,10)
   roof(55,-8,145,44,52,21,true,true)
   window(1,-8,129,73,13,11)
   chimney(-41,-24,160)
 }else{
   // Long workshop ridge, with a projecting pediment over the entry
   roof(0,0,146,116,153,32,true)
   roof(28,37,139,61,53,24,false,true)
   oculus(0,28,124,57,6.5)
   window(1,0,125,70,19,11,true,true)
   chimney(32,-24,158)
 }
 // Sill gardens and climbing vines are independent from the wall planks.
 group('details')
 function flower(x,y,z,light){
   for(let i=0;i<5;i++){
     const a=i*tau/5
     ball(x+1.16*Math.cos(a),y+1.0*Math.sin(a),z,.91,.83,.89,light?'#ffe7b5':i%2?'#db4962':'#f27377')
   }
   ball(x+.53,y+.38,z+.42,.96,.93,.84,'#ffb936')
 }
 function leaf(x,y,z){
   ball(x,y,z,1.8+R(),1.4+R(),1.68,pick(['#3b5731','#415d34','#596d31','#587030','#8e9a37']))
   if(R()>.3)ball(x+.8,y+1.2,z+.42,1,.94,.76,'#9fa935')
 }
 for(const Z of (t?[0,32]:[-32])){
   const x=76
   B(x,15,Z,8.6,6.4,22,teak);B(x,16,Z,9,3.2,23,oak)
   for(let k of [-9,-3,3,9])B(x,15,Z+k,9.6,7,1.4,deep)
   B(x,18.5,Z,10.6,1,24,cedar)
   for(let j=0;j<18;j++)leaf(x-1+4*R(),19+2*R(),Z-10+20*R())
   for(let j of [-7,-3,2,6])flower(x+1,21+R()*2,Z+j,R()>.6)
 }
 if(t){
   group('roof')
   for(const s of [-1,1])for(let j=0;j<25;j++){
     let x=s*(14+j*.98),y=140-j*.85+(R()-.5)*5
     if(j>18)y-=2.1*(j-18)
     leaf(x,y,54);leaf(x,y+2,55);if(j%7===1)flower(x,y,56,true)
   }
 }else{
   // Workshop expansion: a sheltered stack of oak logs, not a window texture.
   for(let n=0;n<3;n++)for(let j=0;j<4-n;j++){
     const x=74+n*4+j*7,y=3.55+6.2*n
     L([x,y,14],[x,y,43],6.6,teak)
     for(const [r,col] of [[3.36,deep],[2.69,cedar],[1.48,oak],[.73,edge]]){
       poly(Array.from({length:10},(_,i)=>[x+Math.cos(tau*i/10)*r,y+Math.sin(tau*i/10)*r,44-.07*r]),col)
     }
   }
   for(const z of [12,44]){
     B(90,15,z,3,30,3,teak)
     L([70,37,z],[91,29,z],3,oak)
   }
   for(let j=0;j<5;j++)L([70,38,13+j*7],[93,29,13+j*7],6.7,pick(wood))
 }
}


// A room has a much larger usable footprint than the cutaway in the plaza
// archive. Build its stock at the original scale, using the model kit's part
// pivots so lamps, nested details and walk blockers move together.
function fittedHall(g,anchors,draw){
  const fit=modelKit(Object.fromEntries(Object.entries(anchors).map(
    ([name,[x,z,turn=0,hide=false]])=>[name,{x,z,turn,hide}])))
  fit.rotateRoom=g.rotateRoom
  fit.hall=true
  fit.group('inside')
  draw(fit)
  for(const face of fit.faces)g.faces.push(face)
  g.parts.push(...fit.parts)
  g.lights.push(...fit.lights)
}

// A flat woven border leaves even the narrow side aisles walkable.
function hallMat(g,name,x,z,w,d,base,trim,edge='#522136'){
  g.part(name,x,z,w,d,0,'rug',()=>{
    const {box,beam}=g
    box(x,.2,z,w,.39,d,edge)
    box(x,.41,z,w-1.24,.11,d-1.24,trim)
    box(x,.48,z,w-2.43,.1,d-2.43,base)
    for(const a of [-1,1]){
      box(x+a*(w/2-2.23),.55,z,.36,.08,d-3.96,trim)
      box(x,.55,z+a*(d/2-2.23),w-3.96,.08,.36,trim)
      for(const b of [-1,1]){
        const u=x+a*(w/2-5),v=z+b*(d/2-5)
        for(const s of [-1,1])for(const t of [-1,1])
          beam([u+s*2.8,.62,v],[u,.62,v+2.8*t],.42,trim)
      }
    }
  })
}

function shopInsideSpacious(g,tailor){
  const walls=shopWalls(g)
  const anchors={
    'Rose garden carpet':[28,42],'Sprout carpet':[28,44],
    'Shears banner':[-39,-106],'Joiner’s banner':[-39,-106],
    'Brass lamp west':[-109,-104],'Brass lamp east':[53,-104],
    'Brass lamp south':[-150,82],'Trailing ivy':[-150,-83],
    'Fabric dresser':[-145,-54],'Maple dresser':[-145,-54],
    'Silk and thread shelf':[27,-105],'Garnet dress':[0,45],
    'Peacock dress':[56,45],'Brass clothes rail':[-143,-9],
    'Seamstress table':[-92,45],'Gold fitting mirror':[69,-62],
    'Velvet fitting booth':[96,-81],'Joiner’s tools':[28,-105]
  }
  // Named catalogue pieces share the same pivot convention as custom props.
  const stock=tailor?[
    [13,-52,40,-111,47],[9,-36,16,-92,32],[14,52,24,81,-48],[16,60,16,115,-82]
  ]:[
    [18,31,-21,98,-95],[20,-60,8,-146,60],[21,-56,28,-120,47],
    [24,-40,24,81,30],[7,8,-36,29,-95],[11,28,-40,53,-97],
    [27,54,32,125,81],[16,60,23,137,82],[30,36,-40,-60,-105]
  ]
  for(const [id,u,v,x,z] of stock)anchors[specs[id-1][0]+' '+u+' '+v]=[x,z,0,specs[id-1][3]==='wall'&&!walls.back]
  fittedHall(g,anchors,fit=>shopInside(fit,tailor))
  const {box:B,beam:L,ball:O,cyl:C}=g
  const oak='#965039',pine='#d2884d',brass='#d79142',gold='#ffd685',ink='#442134'
  const teal='#24625f',wine='#882e46',red='#bd3d50',cream='#ffe0a2'
  const silk=[teal,red,cream,'#725494','#68ab79',wine]
  const part=(key,x,z,w,d,fn)=>g.part(key,x,z,w,d,0,'floor',()=>fn(x,z))
  function collection(items){for(const item of items)g.item(...item)}
  function sampleTable(name,x,z,paint){
    part(name,x,z,36,14,(x,z)=>{
      for(const a of [-1,1])for(const b of [-1,1]){
        B(x+15*a,5,z+5*b,2.2,10,2.2,oak)
        B(x+15*a,1,z+5*b,2.6,1.5,2.65,brass)
      }
      B(x,10,z,36,2,14,ink);B(x,11,z,36.4,1.3,14.3,pine)
      B(x,11.82,z,32,.47,12.5,tailor?wine:teal)
      for(const s of [-1,1])B(x+15*s,12.09,z,.42,.18,12.48,gold)
      paint(x,12.11,z)
    })
  }
  hallMat(g,'Entry weave',28,88,22,31,tailor?wine:teal,brass)
  if(walls.back)collection([[44,-137,-104],[44,-18,-104],[44,112,-104]])
  if(walls.left)collection([[44,-150,24,3],[44,-150,-27,3]])
  for(const [x,z] of [[-137,-104],[-18,-104],[112,-104],[-150,24],[-150,-27]]){
    if(x===-150?walls.left:walls.back)g.light(x,37,z,26,.76)
  }
  if(tailor){
    // Weaver's bay. Threads turn over the upper roll to become a patterned
    // length of cloth below the heddle. The shuttle rests in the open shed.
    hallMat(g,'Loom carpet',-80,-63,64,42,'#5f3756','#e7a45c')
    part('Rosewood loom',-80,-69,36,19,(x,z)=>{
      for(const a of [-1,1]){
        const u=x+16*a
        B(u,1.9,z,3,3,19,oak);B(u,17,z-4,2.8,34,2.8,oak)
        B(u,17,z-2.6,1.6,32,.32,pine)
        L([u,1,z+8],[u,19,z-4],2.1,oak)
        O(u,34,z-4,1.8,1.7,1.8,brass)
      }
      for(const [y,v] of [[31,-4],[14,2],[7,7]]){
        B(x,y,z+v,36,2.1,2.4,pine)
        for(const a of [-1,1])B(x+17.4*a,y,z+v,1.25,2.8,2.92,brass)
      }
      for(let i=0;i<21;i++){
        const u=x+(i-10)*1.3
        L([u,31,z-3],[u,14,z+2],.43,i%4?cream:gold)
        L([u,14,z+2],[u,7,z+8],1.34,(i%5===0?cream:i%2?red:wine))
        B(u,5,z+8,1.28,4,.5,i%5===0?gold:wine)
      }
      L([x-8,15,z+4],[x+1,16,z+4],1.3,teal)
    })
    part('Dyers’ bolts',-42,-96,42,13,(x,z)=>{
      B(x,1,z,42,2,13,oak)
      for(const a of [-1,1])B(x+a*20,5,z,2,10,13,pine)
      for(let i=0;i<7;i++){
        const u=x+5.29*(i-3),h=12+3*(i%3)
        C(u,2+h/2,z,2.56,h,silk[i%6],10)
        for(const y of [4,h])C(u,y,z,2.61,.77,gold,10)
        C(u,h+2.4,z,1.37,1.06,pine,8);C(u,h+3,z,.68,.3,ink,8)
      }
      B(x,5.2,z+5,42,1.4,1.3,brass)
    })
    // Front showpieces frame the aisle. Hats have their own stands so the
    // view from the entrance stays open below the eye line of the dresses.
    sampleTable('Hat salon',100,36,(x,y,z)=>{
      for(let i=-1;i<=1;i++){
        const u=x+10*i,v=z+Math.abs(i),h=y+(i===0?10:6)
        C(u,y+.6,v,2.78,1.17,oak,10);C(u,(y+h)/2,v,.69,h-y,brass,8)
        C(u,h,v,4.81,.82,silk[i+2],14);C(u,h+1.97,v,3.12,3.15,silk[i+2],12)
        C(u,h+1,v,3.21,.73,gold,12)
        L([u+2,h+.8,v+1],[u+4.1,h+6,v+2],1.22,i?cream:teal)
      }
    })
    sampleTable('Ribbon showcase',-49,51,(x,y,z)=>{
      for(let i=0;i<6;i++){
        const u=x+(i-2.5)*4.6,v=z+i%2*4-2
        C(u,y+2,v,1.94,4,silk[i],9)
        for(const h of [.1,4.1])C(u,y+h,v,2.24,.57,pine,10)
        B(u,y+.15,v+3,.92,.14,3.6,silk[i])
      }
    })
    hallMat(g,'Fitting carpet',85,-66,60,62,wine,'#eca069')
    collection([[34,60,-97],[22,101,-53],[27,100,-38],[48,26,-98],
      [19,-115,-96],[9,-115,-86],[16,-143,-93],[51,-106,77],
      [23,-104,92,2],[50,-143,25,3],[27,-146,47,3],[34,-142,72,3],
      [46,-143,97],[21,91,80,2],[21,116,80,2],
      [49,103,80],[46,135,75],[50,141,34,1],[16,141,17]])
    g.part('Sewing patterns',-106,77,32,16,0,'accent',()=>{
      for(const [u,v,h,c] of [[-8,1,13.26,wine],[-6,0,13.73,cream],[6,-2,13.3,teal]]){
        B(-106+u,h,77+v,10.61,.44,8.12,c)
        for(const s of [-1,1])B(-106+u+4.32*s,h+.26,77+v,.43,.14,8.13,brass)
      }
      for(let i=0;i<6;i++)B(-116+i*1.36,14,77,.74,.12,.33,wine)
      for(let i=0;i<3;i++)C(-104+i*3,14.77,81,1.26,3.48,silk[i],9)
    })
    if(walls.left)g.item(62,-151,0,3)
    if(walls.back)g.item(52,-130,-105)
    hallMat(g,'Hat salon mat',103,77,55,31,'#6c3853',brass)
  }else{
    // Three furnished samples: a dining suite, a reading group and a
    // working kitchen. The workshop behind the till keeps a clear aisle.
    hallMat(g,'Dining weave',81,30,52,60,'#204b48',brass)
    hallMat(g,'Library weave',-104,48,67,47,'#722f41',brass)
    hallMat(g,'Craft weave',-67,-64,65,49,'#734336','#f2be72')
    collection([[23,66,23,3],[23,66,37,3],[23,96,23,1],[23,96,37,1],
      [50,136,33,1],[46,136,12],[34,81,82,2],[49,57,83],[16,105,83],
      [49,-106,47],[21,-92,47,1],[22,-116,60],[46,-140,81],[27,-118,86],
      [19,-71,-68],[23,-71,-55,2],[48,-39,-96],[20,-94,-99],[16,-113,-94],
      [39,-141,-11,3],[5,-145,21,3],[6,-142,-29,3],[7,-92,-10],
      [9,-90,3],[50,95,-42],[23,111,-41,1],[23,79,-41,3],[51,30,-51],[9,30,-65]])
    if(walls.left)collection([[15,-151,-13,3],[52,-151,10,3]])
    if(walls.back)g.item(31,-96,-104)
    sampleTable('Cabinetmakers’ samples',-48,49,(x,y,z)=>{
      for(let i=0;i<5;i++){
        const u=x+(i-2)*5.4,h=i%2?5.1:7.27
        B(u,y+h/2,z,4.97,h,7.5,['#874830','#d0a166','#733f30','#c37149','#f0c894'][i])
        B(u,y+h+.15,z,4.97,.3,7.51,'#efc179')
        B(u,y+1.62,z+3.9,4.91,.82,.33,ink)
        O(u,y+h*.65,z+4,.62,.62,.51,gold)
      }
    })
  }
}
