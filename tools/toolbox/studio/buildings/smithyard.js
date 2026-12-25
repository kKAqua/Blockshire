// Forge forecourt. The canvas and trophy rack lift free of the sales table.
// The space behind the table remains open for a live shopkeeper.
function smithyard(g){
  const {box,beam,cyl,join,ball,poly,group,part}=g
  const sides=[-1,1],tau=Math.PI*2
  const ink='#342436',deep='#542d35',wood='#763d35',oak='#98513b',
    cedar='#b16b49',pine='#d6955e',iron='#413a4a',pewter='#676479',
    steel='#888999',silver='#b9c3d3',shine='#e5e8e0',brass='#cd893d',
    trim='#ffd277',wine='#823346',red='#ac4451',linen='#dfbd8b'
  const planks=[oak,'#9f5940','#8c4b36',wood,'#884536']
  const ring=(x,y,z,r,n)=>Array.from({length:n},(_,i)=>[x,y+r*Math.sin(i*tau/n),z+r*Math.cos(i*tau/n)])
  const disk=(x,y,z,r,t,c,n=12)=>join(ring(x-t/2,y,z,r,n),ring(x+t/2,y,z,r,n),c)
  const cut=(x,y,z,t,q,c)=>{
    const edge=a=>q.map(([u,v])=>[x+a,y+v,z+u])
    join(edge(-t/2),edge(t/2),c)
  }
  function hammer(x,y,z,w=1){
    beam([x-2,y,z],[x+1,y+9*w,z],1.31*w,cedar)
    box(x+1,y+9*w,z,2.46*w,3.48*w,7.6*w,iron)
    for(let k of sides)box(x+1,y+9*w,z+3.24*k*w,2.87*w,3.7*w,1.42*w,steel)
    box(x+1.43,y+10.82*w,z,1.3*w,.59*w,1.52*w,pine)
  }
  function staves(x,z,r,h){
    cyl(x,h*.5,z,r,h,wood,12)
    for(let j=0;j<12;j++){
      const p=(i,v,t)=>[x+t*Math.cos(i*tau/12),v,z+t*Math.sin(i*tau/12)]
      for(let [a,b,t,u] of [[.2,h/2,r,r*1.13],[h/2,h,r*1.13,r]])
        poly([p(j,a,t),p(j+.94,a,t),p(j+.94,b,u),p(j,b,u)],planks[j%5])
    }
    for(let v of [.16,.84]){
      cyl(x,v*h,z,r*1.087,1.74,iron,12)
      cyl(x,v*h+.58,z,r*1.093,.43,steel,12)
    }
    cyl(x,h,z,r-.1,.73,pine,12);cyl(x,h+.36,z,r-1,.55,ink,12)
    for(let i=-1;i<=1;i++)hammer(x+.6*i,h-2.7,z+3.12*i,1+i*.19)
  }
  function chest(x,z,u,d,h){
    box(x,h*.5,z,u,h,d,deep)
    for(let k of sides){
      for(let j=-2;j<=2;j++){
        box(x+k*u*.5,h*.5,z+j*d/5,1,h,d/5-.18,planks[j+2])
        box(x+j*u/5,h*.5,z+k*d*.5,u/5-.25,h,1,planks[2-j])
      }
      for(let y of [1,h-1]){
        box(x+u*.5*k,y,z,2.1,1.98,d+2,wood)
        box(x,y,z+d*.5*k,u+2,1.98,2.1,oak)
      }
      beam([x+.47*u,2,z+k*(d*.5+1)],[x-u*.47,h-2,z+k*(d*.5+1)],1.72,cedar)
      for(let i of sides)box(x+k*u*.5,h*.5,z+i*d*.5,2.15,h+1,2.14,wood)
    }
    for(let j=-2;j<=2;j++)box(x+j*u/5,h,z,u/5-.26,1.1,d-1,planks[2-j])
  }
  function shield(z){
    const crest=[[-10,8],[10,8],[9,-3],[6,-7],[0,-11],[-6,-7],[-9,-3]]
    for(let [x,t,c,d] of [[14,2.63,ink,1],[15.4,1.44,silver,.94],[16.3,1.11,pewter,.83]])
      cut(x,64,z,t,crest.map(([u,v])=>[u*d,v*d]),c)
    for(let k of sides){
      beam([16.92,68,z+6*k],[16.92,62,z+5.4*k],.75,steel)
      for(let j of sides)ball(17.4,65+j*4,z+k*6.73,.63,.69,.69,brass)
    }
    disk(17,64,z,3.1,1.2,iron,8)
    disk(17.9,64,z,1.9,1.38,'#58a4b0',8)
    ball(18.65,65,z-.29,.64,.64,.64,shine)
  }
  group('deck')
  part('Forecourt boards',0,0,43,84,0,'floor',()=>{
    box(0,-1.15,0,43,1.6,84,deep)
    for(let i=-6;i<=6;i++)box(0,-.16,6.41*i,43,1.2,6.23,planks[(i+6)%5])
  })
  part('Tool chest',-5,47,19,15,0,'floor',()=>chest(-5,47,18,15,14))
  part('Hammer barrel',14,47,15,15,0,'floor',()=>staves(14,47,7.1,15))
  part('Parts bin',18,-46,12,11,0,'floor',()=>chest(18,-46,12,11,11))
  part('Spare round shield',-17,35,10,4,0,'floor',()=>{
    disk(-17,8,35,8,2.35,iron)
    disk(-15.7,8,35,7.3,1.2,steel)
    disk(-14.8,8,35,5.7,1,pewter)
    disk(-14.25,8,35,2.15,1.7,brass)
  })
  group('frame')
  part('Stall joinery',0,0,40,78,0,'frame',()=>{
    for(let k of sides){
      for(let j of sides){
        box(17*j,22,k*37,3.28,44,3.34,deep)
        box(17*j+.78,22,k*37+.78,2.14,44,2.13,oak)
        for(let y of [3,38,43])box(17*j,y,37*k,4.3,1.8,4.3,y===38?brass:wood)
        beam([17*j,32,k*37],[17*j,43,k*26],2.18,wood)
      }
      beam([-17,44,k*37],[0,53,k*37],2.94,oak)
      beam([0,53,k*37],[17,44,k*37],2.94,oak)
      box(0,43,37*k,38,3.05,3.38,wood)
      box(k*17,43,0,3.12,3.58,78,wood)
      for(let y of [4,21,34])box(-17,y,0,2.81,2.3,76,y===21?cedar:wood)
    }
    for(let j=-6;j<=6;j++)box(-17,12.5,j*5.45,2,23,5.17,planks[(j+6)%5])
    box(0,53,0,3.2,3.5,84,deep)
    for(let j of sides)box(j*17,45.3,0,3.1,3.5,76,oak)
  })
  part('Crimson trade counter',14,0,16,71,0,'counter',()=>{
    box(14,9.88,0,15,19,70,deep)
    for(let i=-6;i<=6;i++)box(21.6,9.88,i*5.31,1.15,19,5.11,planks[(i+6)%5])
    box(14,20.22,0,18,3.6,72,oak)
    box(16,22.26,0,15.3,1.01,66,wine)
    box(23,12.43,0,1.26,19.31,66,red)
    box(23.55,3.21,0,1.36,1.29,65,wine)
    for(let k of sides){
      box(16,22.79,k*25,15.71,.81,9.16,linen)
      box(23.64,12.47,k*25,1.24,20.22,9.18,linen)
      for(let j of sides){
        box(24.1,12.42,k*25+j*3.12,.68,20.65,.79,iron)
        box(16,23.23,k*25+j*3.12,16,.61,.83,wood)
      }
      for(let j=-2;j<=2;j++)box(23.98,1.74,k*25+j*1.88,.99,2.83,1.39,linen)
    }
  })
  part('Sample blades',15,0,12,66,0,'display',()=>{
    for(let z of [-18,15]){
      box(15,23.44,z-2,1.09,1.12,10.2,silver)
      box(15,23.98,z-2,.42,.71,10.3,shine)
      box(15,23.7,z+3.1,4.41,.87,1.24,brass)
      box(15,23.52,z+5.31,1.27,1.1,3.56,deep)
      ball(15,23.74,z+7,.92,.92,.92,brass)
    }
    for(let z of [-5,3]){
      box(15,23.8,z,4.91,1.4,6.12,iron)
      box(15,24.75,z,4.1,1.3,5.38,steel)
      box(15,25.38,z,2.53,.76,5.44,silver)
      box(16.49,25.14,z,1.1,.78,5.81,shine)
    }
    for(let z of [27,-29])for(let u of [14,18]){
      cyl(u,23.84,z,1.41,1.5,iron,8)
      cyl(u,24.42,z,1.18,.95,steel,8)
    }
  })
  part('Rack of long tools',-14,-3,7,64,0,'rack',()=>{
    for(let j=-3;j<=3;j++){
      const z=j*8.4-3
      if(j%2){
        beam([-14,20,z],[-14,38,z],1.41,oak)
        cut(-14,38,z,1.4,[[0,6],[2.1,1],[0,-3],[-2.1,1]],silver)
        box(-14,35,z,1.92,2.12,2,brass)
      }else hammer(-14,24,z,1.38)
    }
    box(-10.64,29.44,-3,1.5,2.4,63.5,wood)
    box(-10.18,30.61,-3,1.58,.62,63.51,pine)
    for(let k of sides)box(-13.55,29.44,-3+31*k,7,2.5,2.58,deep)
  })
  group('roof')
  part('Ochre canvas',0,0,46,88,0,'roof',()=>{
    const section=[[-23,46],[-15,49],[0,56],[11,51],[18,47.8],[23,46]]
    const stripes=['#e2ae58','#90604d','#cd8951','#90604d','#d6a660','#916151','#c48953','#935d4d','#dfab58']
    for(let i=0;i<9;i++){
      const z=(i-4)*9.75,col=stripes[i]
      for(let n=1;n<section.length;n++){
        const [x,y]=section[n-1],[u,v]=section[n]
        const f=[[x,y,z-4.88],[u,v,z-4.88],[u,v,z+4.88],[x,y,z+4.88]]
        join(f,f.map(([x,y,z])=>[x,y-1.05,z]),col)
      }
      for(let k of sides){
        box(k*22.6,43.85,z,1.17,4.52,9.77,col)
        box(k*22.6,41.85,z,1.23,.82,9.77,linen)
      }
    }
    for(let k of sides)for(let n=1;n<section.length;n++){
      const [x,y]=section[n-1],[u,v]=section[n]
      beam([x,y,43.88*k],[u,v,43.88*k],1.3,linen)
    }
  })
  part('Twin shield crest',11,0,11,48,0,'sign',()=>{
    box(11,56,0,6.14,3.41,49.5,deep)
    box(11,57.85,0,6.43,.98,49.1,cedar)
    for(let k of sides){
      box(11,64,k*10.48,3.18,17.43,3.38,deep)
      shield(k*10.48)
    }
  })
}
