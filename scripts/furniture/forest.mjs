// Units are local to a furniture footprint. Front faces are at +Y.
export function forest(id,{box,ball,cyl,line,A,B}){
  const bark='#512339',nut='#783139',oak='#a54b36',rose='#bd6241',grain='#d8824c'
  const brass='#ae5224',gold='#f0a53c',glint='#ffe292',ivory='#ffe6bc',cream='#fff4d7'
  const pine='#12403f',fern='#236357',leaf='#50954f',lime='#a7c949'
  const plum='#3c2354',navy='#383469',blue='#53539c',red='#b72d41',coral='#ee5550'
  const tau=2*Math.PI, {sin,cos}=Math
  function star(x,y,z,r,c=gold){
    for(let d=0;d<4;d++){
      const a=d*tau/8, m=d%2?r*.52:r
      line(x-m*cos(a),y-m*sin(a),z,x+m*cos(a),y+m*sin(a),z,d%2?.6:.85,c)
    }
    ball(x,y,z,1.5,1.5,.8,glint)
  }
  function pillar(x,y,h,r){
    cyl(x,y,0,r,r,h,nut)
    cyl(x,y,2,r+.45,r+.45,h-4,oak)
    for(const z of [2,h-5]){
      cyl(x,y,z,r+1,r+1,3,brass)
      cyl(x,y,z+1,r+1,r+1,1.4,gold)
    }
  }
  if(id===33){
    // Spindle bed. The embossed arch and marquetry run across Y at the head.
    box(2,2,7,60,44,9,nut)
    box(2,2,10,60,44,3,oak)
    box(2,2,14,60,44,2,grain)
    for(const y of [2,46]){
      line(5,y,8,59,y,8,1,gold)
      for(const x of [12,22,32,42,52])ball(x,y,11,1,1,1.5,gold)
    }
    for(let y=4;y<44;y++){
      const h=Math.round(36+11*sin(tau*(y-3.5)/80))
      box(1,y,15,5,1,h-15,nut)
      box(0,y,h-3,7,1,3,oak)
      box(0,y,h-1,7,1,1,grain)
      box(0,y,h-4,7,1,1,gold)
      box(.5,y,24,6,1,h-29,bark)
    }
    for(const x of [.5,6.5]){
      line(x,24,30,x,24,38,.5,gold)
      for(const s of [-1,1]){
        line(x,24,32,x,24+6*s,36,.5,gold)
        ball(x,24+6*s,36,.5,2.7,1.55,gold)
        ball(x,24+11*s,33,.5,1,1.3,glint)
      }
      ball(x,24,38,.5,1.75,3,gold)
    }
    // Rolled duvet, warm edging and a pair of piped pillows.
    box(6,4,16,53,40,5,'#d69566')
    box(6,4,18,53,40,4,ivory)
    for(const y of [15,33]){
      ball(13,y,23,7,9,4,'#e4ab82')
      ball(13,y,24,6.5,8.7,4,cream)
    }
    box(22,3,16,38,42,8,pine)
    box(22,4,22,37,40,3,fern)
    for(const y of [3,45]){
      line(22,y,23,58,y,23,1.7,fern)
      line(22,y,17,58,y,17,1,gold)
      line(24,y,24,57,y,24,.8,gold)
    }
    line(59,5,23,59,43,23,1.7,fern)
    line(57,5,25,57,43,25,.8,gold)
    line(23,4,23,23,44,23,3,'#e4b889')
    line(22,4,24,22,44,24,2.6,ivory)
    line(26,4,25,26,44,25,1,gold)
    star(42,24,25,8)
    for(const x of [32,52])for(const y of [11,37])star(x,y,25,3)
    for(const x of [36,48])for(const y of [17,31])ball(x,y,25,.8,.8,.8,glint)
    box(59,4,8,4,40,10,oak)
    box(59,4,15,4,40,2,gold)
    box(59,5,17,4,38,2,rose)
    for(const x of [4,60])for(const y of [4,44]){
      const h=x===4?46:24
      pillar(x,y,h,2.8)
      cyl(x,y,12,3.7,3.7,4,nut)
      cyl(x,y,15,3.8,3.8,1.6,gold)
      ball(x,y,h+2.5,3.9,3.9,4,brass)
      ball(x,y,h+3.3,3.5,3.5,3.6,gold)
      ball(x-1,y+.5,h+5.5,1.6,1.6,1.2,glint)
    }
    return
  }

  function slab(x,y,z,w,d){
    box(x,y,z-5,w,d,3,nut)
    box(x,y,z-3,w,d,3,grain)
    for(let i=0;i<d;i+=6)box(x,y+i,z-2,w,Math.min(d-i,5.4),2,i%12?rose:oak)
  }
  function table(h){
    for(const x of [4,A-4])for(const y of [4,B-4])pillar(x,y,h-4,A===16?1.65:2.8)
    box(2,2,h-9,A-4,B-4,5,nut)
    box(2,2,h-7,A-4,B-4,2,oak)
    slab(0,0,h,A,B)
  }
  function drawer(x,y,z,w,h,wood=oak){
    box(x,y-2,z,w,2,h,bark)
    box(x+1,y-1,z+1,w-2,1.5,h-2,wood)
    box(x+1,y,z+h-2,w-2,.65,1,grain)
    ball(x+w/2,y+.7,z+h/2,1.6,1.25,1.5,brass)
    ball(x+w/2,y+.8,z+h/2+.45,1,1,1,glint)
  }
  function casework(h){
    for(const x of [4,A-4])for(const y of [4,B-4])pillar(x,y,8,2.25)
    box(2,2,5,A-4,B-4,h-9,nut)
    for(let x=5;x<A-5;x+=6)box(x,1.5,6,5.5,1,h-10,oak)
    for(const x of [1,A-3])box(x,1.5,6,2,B-3,h-10,oak)
    box(1,1,4,A-2,B-2,3,oak)
    for(const x of [2,A-5])box(x,2,7,3,B-4,h-10,rose)
    slab(0,0,h,A,B)
  }
  function vessel(x,y,z,r,c,trim=gold){
    cyl(x,y,z,.75*r,.75*r,r*.45,trim)
    ball(x,y,z+r,r,r,r,c)
    cyl(x,y,z+r*1.5,r*.65,r*.65,r*.5,c)
    cyl(x,y,z+r*1.96,.8*r,.8*r,r*.27,trim)
    cyl(x,y,z+r*2.2,.52*r,.52*r,.35,bark)
  }
  function potion(x,y,z,r,c){
    vessel(x,y,z,r,c)
    cyl(x,y,z+r*2.2,.48*r,.48*r,r*.42,oak)
    ball(x-.4*r,y+.72*r,z+1.48*r,.28*r,.24*r,.28*r,cream)
  }
  function flowers(x,y,z,r,petals=ivory){
    for(let i=0;i<9;i++){
      const a=tau*i/9
      line(x,y,z,x+r*.82*cos(a),y+r*.82*sin(a),z+1+(i%2)*3,r*.175,i%2?leaf:lime)
    }
    for(let i=0;i<5;i++){
      const a=tau*i/5,bx=x+r*.55*cos(a),by=y+r*.55*sin(a),bz=z+5+i%3
      line(x,y,z,bx,by,bz,.7,leaf)
      for(let j=0;j<5;j++)ball(bx+1.5*cos(tau*j/5),by+1.5*sin(tau*j/5),bz,1.35,1.35,1.5,petals)
      ball(bx,by,bz+1,1.25,1.25,1,gold)
    }
  }
  function ivy(x,y,z,n){
    for(let i=0;i<n;i++){
      const a=x+sin(i)*2
      ball(a,y,z-2.2*i,2.4,1.4,2.6,pine)
      ball(a,y+.6,z-2.2*i+.3,1.9,1.4,2.1,i%3?leaf:lime)
    }
  }
  function book(x,y,z,w,d,c){
    box(x,y,z,w,d,4,c)
    box(x-.15,y-.15,z+1,w+.3,d+.3,2,ivory)
    box(x,y+d-1,z,1,1.35,4,c)
    box(x+w-1,y+d-1,z,1,1.35,4,c)
    for(const a of [x+1,x+w-2])box(a,y+d-2,z,1,2.25,4,gold)
  }
  function arc(x,y,z,r,c,axis='x',start=0,end=tau,g=.85){
    const at=a=>axis==='x'?[x+r*cos(a),y,z+r*sin(a)]:axis==='y'?[x,y+r*cos(a),z+r*sin(a)]:[x+r*cos(a),y+r*sin(a),z]
    for(let i=0;i<24;i++)line(...at(start+i*(end-start)/24),...at(start+(i+1)*(end-start)/24),g,c)
  }
  function globe(x,y,z){
    cyl(x,y,z,5,5,2,brass)
    cyl(x,y,z+1.4,4.5,4.5,1.5,gold)
    cyl(x,y,z+2,1.6,1.6,6,brass)
    ball(x,y,z+13,3,3,3,gold)
    line(x,y,z+6,x,y,z+21,.7,brass)
    for(const axis of ['x','y','z'])arc(x,y,z+13,6.9,axis==='x'?brass:gold,axis)
    ball(x,y,z+21,1.35,1.35,1.4,glint)
  }
  function candle(x,y,z,h=8){
    cyl(x,y,z,2.7,2.7,1.5,brass)
    cyl(x,y,z+1.5,2,2,h,ivory)
    ball(x,y,z+h+5,1,1,3.1,'#ff8a27')
    ball(x,y,z+h+4,1.95,1.95,2.4,'#ffcf38')
    ball(x,y,z+h+3.5,2,2,1.65,'#fff9a6')
  }
  if(id===34){
    casework(20)
    for(const x of [5,32])drawer(x,B-2,7,27,9)
    box(1,2,20,A-2,27,6,'#e2a16f')
    box(1,2,22,A-2,27,5,ivory)
    box(42,1,21,14,29,7,red)
    box(42,29,14,14,3,13,red)
    for(let i=43;i<=55;i+=2)line(i,31.25,11,i,31.25,15,.7,coral)
    for(const [x,c] of [[49,fern],[30,red],[13,cream]]){
      box(x-8,5,26,16,8,15,c)
      line(x-6,9,39,x+6,9,39,4,c)
      ball(x,9,33,10,6,9,c)
      ball(x,14,33,1.5,1.2,1.5,gold)
    }
  }
  if(id===35){
    table(27)
    slab(2,2,8,A-4,B-4)
    for(let x=10;x<52;x+=5){
      const h=10+x%4
      box(x,13,8,4,16,h,[red,navy,fern,nut][x%4])
      box(x,28,10,4,1.4,1,gold)
    }
    for(const z of [7,14])drawer(56,28,z,16,7)
    // Distiller, condensing coil and receiving flask.
    const x=38,y=13
    cyl(x,y,27,11,11,8,bark)
    for(const z of [28,34])cyl(x,y,z,11.7,11.7,1.4,gold)
    ball(x,y+10,31,4,1.6,2.7,coral)
    ball(x,y+11,31,2.4,1.1,2,glint)
    ball(x,y,38,10,10,9,brass)
    cyl(x,y,38,10.4,10.4,1.7,gold)
    cyl(x,y,45,3,3,6,gold)
    arc(50,y,51,12,gold,'x',0,tau/2,1.55)
    line(62,y,51,62,y,42,1.5,gold)
    for(const z of [43,46,49])cyl(62,y,z,3,3,1.5,brass)
    potion(62,y,27,6,'#4cdf96')
    for(let i=0;i<3;i++)potion(7+i*8,6,27,3.7,[blue,red,gold][i])
    ball(16,19,30,6,6,4,navy)
    cyl(16,19,32,6.5,6.5,1.5,'#bba6b3')
    line(15,19,34,22,18,42,1.65,ivory)
    box(10,25,27,14,7,1.25,ivory)
    box(10,31,14,14,1,14,ivory)
    for(const i of [11,21])box(i,31,14,2,1,14,red)
    ivy(5,29,30,9)
  }
  if(id===36){
    casework(52)
    for(let i=0;i<3;i++)for(let j=0;j<5;j++)drawer(4+i*13,14,7+j*8,13,8,i===1?nut:oak)
    for(let i=0;i<3;i++)potion(7+i*10,7,52,[5,3.5,4][i],[blue,red,'#af4bdd'][i])
    flowers(40,8,52,7.8)
    ivy(43,14,54,12)
  }
  if(id===37){
    for(let i=0;i<3;i++){
      const a=tau*i/3,at=t=>[16+(2+12*t)*cos(a),16+(2+12*t)*sin(a),33-31*t]
      line(...at(0),...at(1),1.8,oak)
      for(const t of [.15,.55,.95])ball(...at(t),2.2,2.2,1.7,gold)
    }
    cyl(16,16,30,2,2,12,oak)
    ball(16,16,37,5,5,5,brass)
    cyl(16,16,36,5.25,5.25,1.5,gold)
    const at=x=>[x,16,42+.47*x]
    for(const [a,b,r,c] of [[3,13,2.4,brass],[7,18,3.7,oak],[13,23,5,brass],[18,23,6.6,oak]]){
      line(...at(a),...at(b),r,c)
      ball(...at(a),1.5,r+.5,r+.5,gold)
    }
    ball(...at(27),3.5,7,7,gold)
    arc(29,16,55.2,6.15,brass,'y',0,tau,1.05)
    ball(...at(30),1.5,5.6,5.6,navy)
    arc(30,16,55.63,6.15,gold,'y')
    ball(31,15,58,1,1.4,1.4,ivory)
  }
  if(id===38){
    table(27)
    for(const x of [4,32])drawer(x,30,13,28,10)
    globe(53,9,27)
    for(const i of [0,1]){
      cyl(6+i*7,6,27,3.1,3.1,4,brass)
      candle(6+i*7,6,31,8+i*5)
      box(20+13*i,5,27,13,17,1,ivory)
      star(26+13*i,13,28,5,brass)
    }
    book(5,15,27,12,11,nut)
    book(4,15,31,12,11,navy)
    star(10,20,35,4)
    vessel(53,24,27,3.5,navy)
    line(53,24,34,59,22,45,.75,gold)
    ball(58,22,43,2.5,1.6,4.6,ivory)
    line(25,25,28,41,25,28,1.5,grain)
  }

  if(id===39){
    const clay='#bb6a4d',stone='#9d6864'
    box(1,2,0,29,25,17,bark)
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){
      const x=1+i*7.25
      box(x,1,5*j,7,27,4.5,(i+j)%2?nut:stone)
    }
    box(6,25,0,19,4,11,'#381931')
    for(const x of [9,15,21]){
      line(x,25,3,x,30,3,2,nut)
      ball(x,31,3,2,.9,2,grain)
    }
    box(0,1,13,31,29,3,clay)
    box(.5,1,15,30,28,2,'#da9271')
    ball(15,14,18,14,13,18,clay)
    for(let i=0;i<4;i++){
      const z=19+i*4,r=14*Math.sqrt(1-((z-18)/18)**2)+.1
      cyl(15,14,z,r,r*.93,.9,nut)
    }
    cyl(15,13,35,6,6,8,oak)
    cyl(15,13,41,7.5,7.5,3,rose)
    cyl(15,13,44,5,5,.5,bark)
    box(5,24,17,20,4,6,bark)
    ball(15,25,21,10,3,10,bark)
    for(let j=0;j<13;j++){
      const a=tau*j/24
      ball(15+11.5*cos(a),26,21+11.5*sin(a),2.25,2.3,2.25,j%2?stone:'#cb8670')
    }
    for(const x of [9,21])box(x===9?2:24,24,16,4,4,5,stone)
    for(const i of [0,1,2]){
      const x=10+5*i
      ball(x,27,19,3.4,1.8,2.8,brass)
      ball(x,28,20,2.8,1.5,2.15,gold)
      line(x-1,29,21,x+1,29,22,.65,glint)
    }
  }
  if(id===40){
    table(25)
    slab(2,3,8,60,26)
    vessel(18,23,8,5.8,'#837396',ivory)
    line(15,23,13,9,23,18,1.5,'#a49cb2')
    arc(23,23,14,3.5,ivory,'x',-tau/4,tau/4)
    for(let i=0;i<2;i++)vessel(34+12*i,24,8,4+i,oak,grain)
    for(const x of [10,24,43,55]){
      vessel(x,8,25,x===43?6.5:5,oak,grain)
      flowers(x,8,x===43?39:35,7.6,x>30?'#fa80ac':cream)
    }
    ivy(5,12,34,14)
    box(13,15,25,25,14,4,rose)
    box(15,17,29,21,10,1,bark)
    for(let x=17;x<=34;x+=5)for(const y of [19,24])ball(x,y,30,2,1.5,1.6,x%2?lime:leaf)
    line(44,26,26,57,19,26,1.5,nut)
    ball(44,26,26,4,3,1.45,'#c5acb4')
  }
  // Inlaid wool. The motifs are drawn in floor coordinates and rotate with the weave.
  if(id===41||id===42){
    const w=A/2,h=B/2,green=id===41
    for(const [inset,c] of [[0,green?pine:plum],[2,green?leaf:blue],[4,gold],[5.7,green?'#416737':'#382275']])
      cyl(w,h,0,w-inset,h-inset,1,c)
    for(let i=0;i<4;i++){
      const a=i*tau/4
      star(w+(w-7)*cos(a),h+(h-7)*sin(a),1,4)
    }
    if(green){
      line(40,54,1,40,37,1,1,glint)
      for(const s of [-1,1]){
        line(40,48,1,40+12*s,39,1,1,glint)
        for(let j=0;j<11;j++){
          const r=1+3*sin(j*tau/20)
          ball(40+(6+j)*s,43-j*.75,1,r,r,.6,'#d4dc58')
        }
      }
      ball(40,31,1,4,8,.7,'#e5df78')
    }else{
      star(w,h,1,14)
      for(const dx of [-1,1])for(const dy of [-1,1]){
        const dots=[[19,16],[25,25],[36,15],[28,10]]
        dots.forEach(([x,y],i)=>{
          const [u,v]=dots[(i+1)%4]
          line(w+x*dx,h+y*dy,1,w+u*dx,h+v*dy,1,.55,brass)
          ball(w+x*dx,h+y*dy,1,1.65,1.65,.75,glint)
        })
      }
      for(let i=0;i<20;i++){
        const a=tau*(i+.5)/20
        ball(w+40*cos(a),h+34*sin(a),1,.9,.9,.7,gold)
      }
    }
  }
  if(id===43){
    for(let y=5;y<=59;y+=3){
      line(1,y,1,6,y,1,.92,ivory)
      line(A-6,y,1,A-1,y,1,.92,ivory)
    }
    for(const [i,c] of [[0,plum],[2,gold],[3.5,'#632b71'],[6,grain],[7,'#532862']])
      box(6+i,2+i,0,A-12-2*i,B-4-2*i,1.5,c)
    for(const x of [18,78])for(const y of [14,50]){
      box(x-4,y-4,1,8,8,1,gold)
      box(x-2.5,y-2.5,1,5,5,1,plum)
    }
    star(A/2,B/2,1.5,10)
  }
  if(id===44){
    box(5,0,12,6,3,20,nut)
    arc(8,7,30,5,gold,'y',0,tau/2,1.2)
    line(8,12,30,8,11,26,1,gold)
    arc(8,10,24,2.5,brass)
    cyl(8,10,5,5.8,5.8,14,'#ff9c29')
    cyl(8,10,8,5.9,5.9,9,'#ffe85e')
    for(const x of [4,12])for(const y of [6,14])line(x,y,5,x,y,19,.95,brass)
    for(const z of [4,18]){
      cyl(8,10,z,6,6,2,brass)
      cyl(8,10,z+1,6,6,1,gold)
    }
    cyl(8,10,20,4.1,4.1,2,brass)
    ball(8,10,3,2,2,3,gold)
  }
  if(id===45){
    arc(16,3,39,3,gold,'x')
    for(const s of [-1,1])line(16,3,36,16+s*10,9,16,.8,gold)
    line(16,3,36,16,14,16,.75,gold)
    ball(16,8,11,10,7,7,oak)
    for(let i=0;i<3;i++)cyl(16,8,8+3*i,8.5+i,6.7,1.4,grain)
    for(const x of [8,16,24])flowers(x,8,15,7.6)
    for(const x of [6,26])ivy(x,14,16,x===6?7:5)
  }
  if(id===46){
    vessel(8,8,0,7,navy)
    for(let i=0;i<8;i++){
      const a=tau*i/8
      ball(8+6.8*cos(a),8+6.8*sin(a),8,.8,.8,1.8,gold)
      const u=cos(a),v=sin(a),h=27+i%3*3
      line(8,8,13,8+6*u,8+6*v,h,.7,leaf)
      for(let k=0;k<5;k++)ball(8+(4+k*.5)*u,8+(4+k*.5)*v,h-8+2*k,1.5,1.5,1.7,['#8545b8','#b566e4','#d497ff'][k%3])
    }
  }
  if(id===47){
    box(0,0,0,A,B,5,nut)
    for(let i=0;i<3;i++)potion(6+10*i,8,5,i===1?5.8:4.9,[red,'#ad4de0',fern][i])
    for(const x of [0,30])box(x,0,0,2,B,11,oak)
    for(const y of [0,14]){
      box(0,y,0,A,2,9,nut)
      for(let x=0;x<A;x+=4)box(x,y,2,3.5,2,5,rose)
      for(const x of [2,27]){
        box(x,y,0,3,2,11,brass)
        for(const z of [2,9])box(x+1,y,z,1,2,1,glint)
      }
    }
  }
  if(id===48){
    casework(30)
    for(const x of [5,24]){
      box(x,12,8,18,2,16,gold)
      box(x+1,13,9,16,1.2,14,navy)
      for(const t of [-1,1]){
        line(x+9-5,14.6,16-5*t,x+9+5,14.6,16+5*t,.55,gold)
        line(x+9,14.6,16,x+9+6*t,14.6,16,.75,gold)
        line(x+9,14.6,16,x+9,14.6,16+6*t,.75,gold)
      }
      ball(x+9,14.8,16,1.15,1.15,1.15,glint)
    }
    globe(24,8,30)
    for(let i=0;i<3;i++)book(3,4,30+4*i,11,8,[navy,red,pine][i])
    vessel(39,8,30,4,plum)
    for(const s of [-1,0,1])line(39,8,37,39+4*s,8,45-3*Math.abs(s),2,s?'#ac64eb':'#d497ff')
  }
  if(id===49||id===51)table(id===49?22:26)
  if(id===50){
    casework(24)
    for(const x of [5,24])drawer(x,14,7,19,12)
  }
  if(id===52){
    slab(0,0,14,A,B)
    for(const x of [6,42]){
      box(x-2,0,0,4,4,10,oak)
      line(x,2,2,x,12,10,1.95,rose)
      ball(x,4,3,1,1,1,gold)
    }
  }

  if(id===53){
    box(0,1,0,A,14,2,oak)
    for(const y of [1,14])box(0,y,2,A,1,1,grain)
    vessel(7,6,2,4.6,ivory,blue)
    ball(7,6,12,3.7,3.7,1.5,ivory)
    ball(7,6,13.5,1.2,1.2,1.2,gold)
    line(5,6,7,1,6,12,1,ivory)
    arc(11,6,8,3,ivory,'x',-tau/4,tau/4,1)
    for(const x of [4,12]){
      vessel(x,12,2,2.6,cream,blue)
      ball(x,14.5,4,.8,.8,.8,blue)
    }
    for(let i=0;i<8;i++)ball(7+4.5*cos(tau*i/8),6+4.5*sin(tau*i/8),7,.8,.8,.9,blue)
  }
  if(id===54){
    cyl(7,8,0,6,6,1.6,brass)
    arc(7,8,1.5,5.8,gold,'z')
    arc(12.5,8,4,2.5,gold)
    candle(7,8,1.5,9)
  }
  if(id===55){
    vessel(7,8,0,6,blue,ivory)
    arc(12,8,8,3.1,ivory,'x',-tau/4,tau/4)
    for(let i=0;i<7;i++)ball(7+5.8*cos(tau*i/7),8+5.8*sin(tau*i/7),6,.8,.8,1.55,ivory)
    flowers(8,8,13,7.3)
  }
  if(id===56){
    book(1,2,0,14,11,pine)
    book(1,3,4,13,11,red)
    book(3,3,8,12,10,navy)
    star(9,8,12,3.4)
  }
  if(id===57)globe(8,8,0)
  if(id===58){
    for(let i=0;i<12;i++)ball(8+5.6*cos(tau*i/12),8+5.6*sin(tau*i/12),2,2.25,2.25,2,['#a47978','#715069','#c99c7c'][i%3])
    for(const [x,y,h] of [[4,6,10],[9,6,17],[11,11,9],[6,11,7]]){
      const s=x>8?1:-1
      // Discrete quartz facets, tapered tips and a bright leading seam.
      for(let k=0;k<h;k++){
        const r=Math.min(2.45,(h-k)*.73),u=x+s*k*.12
        box(u-r,y-r,2+k,2*r,2*r,1,k>=h-3?'#dea2ff':'#863bc2')
        box(u-r,y,2+k,2*r,r,1,k>=h-3?'#fcceff':'#b95dec')
        box(u-r,y+r-.65,2+k,Math.min(.7,r),.65,1,'#ffd3fb')
      }
    }
  }
  if(id===59){
    for(let j=0;j<4;j++){
      const r=4+j*.8
      cyl(8,8,2*j,r,r,2,oak)
      arc(8,8,2*j+1.4,r,grain,'z',0,tau,.65)
    }
    arc(8,8,7,6.8,brass,'x',0,tau/2,1.1)
    for(let i=0;i<5;i++){
      const x=8+3.9*cos(tau*i/5),y=8+3.9*sin(tau*i/5),z=8+i%2
      ball(x,y,z,3,3,3,i%2?coral:red)
      ball(x-1,y+.85,z+2,1.1,1,1,'#ffae79')
      ball(x+1,y,z+3,1.7,.85,.7,lime)
    }
  }
  if(id===60){
    cyl(8,8,0,5,5,1.8,brass)
    cyl(8,8,1.6,4.1,4.1,1.2,gold)
    cyl(8,8,2,1.15,1.15,13,gold)
    for(const z of [4,8,13])ball(8,8,z,2,2,2,brass)
    for(const s of [-1,1]){
      arc(8+s*2.6,8,10,2.6,gold,'x',tau/2,tau)
      candle(8+s*5.2,8,10,6)
    }
    candle(8,8,14,6)
  }
  if(id===61||id===62){
    const top=x=>29-9*sin((x-2)*tau/(2*(A-4)))
    for(const x of [2,A-2]){
      line(x,2,29,x,7,29,1.3,brass)
      ball(x,7,29,2,2,2,gold)
    }
    for(let x=2;x<A-2;x+=2)line(x,6,top(x),x+2,6,top(x+2),.9,gold)
    for(let i=0;i<5;i++){
      const x=2+(i+.5)*(A-4)/5,h=top(x)
      if(id===61){
        line(x,6,h,x,6,h-5,.8,brass)
        if(i===2)ball(x,6,h-10,5,1.25,5,glint)
        else{
          const a=i<2?tau/4:-tau/4
          arc(x,6,h-9,4,gold,'x',a,a+tau/2,1.25)
          arc(x,6,h-9,3,glint,'x',a,a+tau/2,1)
        }
      }else{
        for(let j=-6;j<=6;j++){
          const height=14-2*Math.abs(j)
          box(x+j,5,top(x+j)-height,1,1.8,height,[ivory,red,gold,fern,'#9044ac'][i])
        }
      }
    }
  }
  if(id===63){
    const tin='#807490',rim='#d5ac89'
    cyl(8,8,0,5,5,10,tin)
    for(const z of [1,7,10])cyl(8,8,z,5.4,5.4,1,rim)
    cyl(8,8,11,4.1,4.1,.5,plum)
    arc(8,8,10,5,rim,'x',0,tau/2)
    arc(12,8,6,3,rim,'x',-tau/4,tau/4)
    line(6,9,3,2,9,11,1.65,tin)
    ball(2,9,12,1.55,3.1,1.8,rim)
    for(const y of [7.5,9,10.5])ball(2,y,13.5,.44,.44,.48,plum)
  }
  if(id===64){
    cyl(8,8,0,4,4,3,oak)
    cyl(8,8,2,5,5,5,rose)
    cyl(8,8,6,6,6,2,grain)
    cyl(8,8,8,4.7,4.7,.5,bark)
    for(let i=0;i<7;i++){
      const a=tau*i/7,h=i%2?16:12,x=8+4.5*cos(a),y=8+4.5*sin(a)
      line(8,8,8,x,y,h,.7,fern)
      ball(x,y,h,3.3,2.2,2.25,i%2?lime:leaf)
      line(x,y,h+1,x+1.8*cos(a),y+1.8*sin(a),h+1.5,.6,'#e7dd65')
    }
  }
}
