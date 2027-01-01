const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],dot=(v,w)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2]
const add=(a,b,k=1)=>a.map((n,i)=>n+k*b[i]),unit=v=>v.map(n=>n/(Math.hypot(...v)||1))
const tau=Math.PI*2
function modelKit(overrides={}){
  const faces=[],parts=[],lights=[]
  let kind="base",active=null,offset=null
  let slot
  function group(k){kind=k}
  function detail(key,fn,...args){
    const prior=slot
    slot=key
    try{return fn(...args)}finally{slot=prior}
  }
  function part(name,x,z,w,d,turn,type,cb){
    const previous=active,v=overrides[name]||{},q=(turn+(v.turn||0))&3
    const p={name,x:v.x??x,z:v.z??z,w:q%2?d:w,d:q%2?w:d,turn:q,type,cx:x,cz:z,k:kind,hidden:!!v.hide}
    parts.push(p)
    if(!p.hidden){active=p;cb();active=previous}
  }
  function move([x,y,z]){
    if(!active)return [x,y,z]
    const p=active; x-=p.cx;z-=p.cz
    return [p.x+[x,-z,-x,z][p.turn],y,p.z+[z,x,-z,-x][p.turn]]
  }
  function light(x,y,z,r,s=1){lights.push([...move([x,y,z]),r,s,kind,slot||active?.name])}
  function poly(v,col){
    if(!/^#[\da-f]{6}$/i.test(col))throw Error('pigment '+col)
    let p=active?v.map(move):v
    const n=unit(cross(add(p[1],p[0],-1),add(p[2],p[0],-1)))
    faces.push([p,parseInt(col.slice(1),16),n,kind,slot||active?.name])
  }
  function join(a,b,c){
    const n=a.length
    poly(a,c);poly(b,c)
    for(let i=0;i<n;i++){const j=(i+1)%n;poly([a[i],a[j],b[j],b[i]],c)}
  }
  function box(x,y,z,w,h,d,c){
    const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*w/2,y-h/2,z+b*d/2])
    join(pts,pts.map(([a,b,c])=>[a,b+h,c]),c)
  }
  function beam(a,b,t,c){
    const r=unit(add(b,a,-1)),u=unit(cross(r,Math.abs(r[1])>.99?[0,0,1]:[0,1,0])),v=cross(r,u)
    const P=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(add(p,u,i*t/2),v,j*t/2))
    join(P(a),P(b),c)
  }
  function ring(x,y,z,r,d,n){
    return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n),y,z+d*Math.sin(i*tau/n)])
  }
  function cyl(x,y,z,r,h,c,n=10,d=r){join(ring(x,y-h/2,z,r,d,n),ring(x,y+h/2,z,r,d,n),c)}
  function ball(x,y,z,w,h,d,c){
    const n=Math.max(w,d)>4?10:6
    const a=[-.95,-.55,.12,.68,.98].map(l=>ring(x,y+h*l,z,w*Math.sqrt(1-l*l),d*Math.sqrt(1-l*l),n))
    for(let i=1;i<a.length;i++){
      const A=a[i-1],B=a[i]
      for(let j=0;j<n;j++){const k=(j+1)%n;poly([A[j],A[k],B[k],B[j]],c)}
    }
    poly(a[0],c);poly(a.at(-1),c)
  }
  const g={detail,group,poly,box,join,beam,ball,cyl,light,part,lights,faces,parts}
  return g
}
function projectModel(g,opt={}){
  const {w=520,h=460,ox=w/2,oy=h*.734,s=2,turn=0,flip=false,lights=1,explode=0,isRoom=false,grey=false,dim=false,only='',angle=45+90*turn}=opt
  const az=angle*tau/360,C=Math.cos(az),S=Math.sin(az),B=Math.sqrt(.75),mx=flip?-1:1
  const camera=[B*S,.5,B*C],toward=[C*mx,0,-S*mx],up=[S*.5,-B,C*.5],sun=unit([flip?.64:-.36,1,flip?-.36:.64])
  const V=(v,r=0)=>[ox+s*dot(v,toward),oy+s*(dot(v,up)-r*B),dot(v,camera)+r*.5]
  const depth=new Float32Array(w*h).fill(-1e3),img=new Uint8ClampedArray(w*h*4),pix=new Uint32Array(img.buffer)
  // Rooms use floor-space picking. Spare the full-size component ID buffer.
  const idmap=isRoom?null:new Uint16Array(w*h)
  const ids=[''],off=()=>0
  // Inverse barycentric frame, sampled at texel centres. Edge pixels shared.
  function tri(a,b,c,rgb,id){
    const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),x1=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])-.5))
    const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),y1=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])-.5))
    const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-cx*by
    if(Math.abs(det)<1e-7)return
    const t=1/det,p=cy*t,q=-cx*t,l=-by*t,m=bx*t,dz=b[2]-a[2],ez=c[2]-a[2]
    for(let y=y0;y<=y1;y++){
      let u=(x0+.5-a[0])*p+(y+.5-a[1])*q,v=(x0+.5-a[0])*l+(y+.5-a[1])*m
      let start=x0,end=x1
      if(isRoom&&x1-x0>32){
        // A diagonal rail can span two thousand pixels but cover just a few
        // on any single scanline. Bound the span by its three half-planes,
        // leaving a guard pixel for the exact barycentric edge test below.
        if(p>0)start=Math.max(start,x0+Math.floor((-.00001-u)/p))
        else if(p<0)end=Math.min(end,x0+Math.ceil((-.00001-u)/p))
        if(l>0)start=Math.max(start,x0+Math.floor((-.00001-v)/l))
        else if(l<0)end=Math.min(end,x0+Math.ceil((-.00001-v)/l))
        if(p+l<0)start=Math.max(start,x0+Math.floor((1.00001-u-v)/(p+l)))
        else if(p+l>0)end=Math.min(end,x0+Math.ceil((1.00001-u-v)/(p+l)))
        u+=(start-x0)*p;v+=(start-x0)*l
      }
      for(let x=start,i=y*w+start;x<=end;x++,u+=p,v+=l,i++){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue
        const z=a[2]+u*dz+v*ez
        if(z+.00001<depth[i])continue
        depth[i]=z;pix[i]=rgb;if(idmap)idmap[i]=id
      }
    }
  }
  const clip=c=>Math.min(255,Math.max(0,Math.round(c)))
  const argb=(r,g,b)=>0xff000000|clip(b)<<16|clip(g)<<8|clip(r)
  for(const [verts,color,normal,k,key] of g.faces){
    if(only&&only!==key)continue
    const n=dot(normal,camera)<0?normal.map(x=>-x):normal
    const world=verts.map(v=>V(v,off(k)))
    const col=grey?0xc0b6a5:color,r=col>>16,gc=col>>8&255,b=col&255
    const lit=r>=240&&gc>=159&&b<159&&!grey
    let lum=lit?1.08:.775+.355*Math.max(-.34,dot(n,sun))+.028*n[1]
    lum*=dim&&!lit?.85:1
    const tint=Math.max(0,1-lum)
    const rgb=argb(r*lum+9*tint,gc*lum+5*tint,b*lum+31*tint)
    let id=0
    if(key&&idmap){id=ids.indexOf(key);if(id<0)id=ids.push(key)-1}
    for(let j=2;j<world.length;j++)tri(world[0],world[j-1],world[j],rgb,id)
  }
  const side=Math.max(2,Math.round(s*1.5)),mul=1/s
  for(let y=1;y<h-1;y++)for(let x=1,i=y*w+1;x<w-1;x++,i++){
    const z=depth[i];if(z<-900)continue
    let edge=0,ao=0
    for(const j of [-1,-w,1,w]){
      const d=depth[i+j]-z
      if(d< -2.8)edge++
      if(d>1.4&&d<19)ao+=.094
      const d2=depth[i+j*side]-z
      if(d2>1.2&&d2<18)ao+=.045
    }
    const tone=(edge?.77:1)-Math.min(.31,ao)
    const rim=edge===0&&depth[i-w]-z<-.74&&depth[i+w]-z>-.88?11:0
    const a=i*4
    img[a]=img[a]*tone+rim;img[a+1]=img[a+1]*tone+rim*.72;img[a+2]=img[a+2]*tone+rim*.32+ao*24
    if(!opt.noInk&&edge)for(const j of [-1,-w,1,w])if(depth[i+j]<-900)pix[i+j]=0xff312037
  }
  if(!grey&&lights)for(const [x,y,z,r,str,k] of g.lights){
    const [a,b,d]=V([x,y,z],off(k)),R=r*s
    for(let j=Math.max(0,Math.floor(b-R));j<Math.min(h,b+R);j++) for(let i=Math.max(0,Math.floor(a-R));i<Math.min(w,a+R);i++){
      const p=i+j*w
      if(depth[p]<-900||depth[p]-d>r*.45)continue
      const f=Math.max(0,1-Math.hypot(i-a,j-b,(depth[p]-d)*s*.35)/R)**2*str*lights
      if(f>0){img[p*4]+=90*f;img[p*4+1]+=41*f;img[p*4+2]+=4*f}
    }
  }
  return {w,h,img,idmap,ids,depth,V}
}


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
   const N=Math.ceil(span/(small?6.4:9)),step=span/N
   for(let a=0;a<N;a++){
     const start=i*a*step,end=i*(a+1)*step
     const panel=[V(start,-.88,-depth),V(start,-.88,depth),V(end,-.88,depth),V(end,-.88,-depth)]
     join(panel,panel.map(([x,y,z])=>[x,y-3.15,z]),ink)
     let z=-depth
     while(z<depth-.04){
       let wz=Math.min(depth-z,z===-depth&&a%2?6:small?9:13)
       const z2=z+wz-.28
       let c=pick(colours)
       if(!t&&a<=2&&R()>.68)c=pick(['#626e48','#637344','#70804b'])
       let v1=V(start,.18,z),v2=V(start,.18,z2),v3=V(end,1.43,z2),v4=V(end,1.43,z)
       const shoulder=Math.min(wz*.22,1.75)
       const Q=[v1,v2,V(end-i*1.52,1.2,z2),V(end,1.43,z2-shoulder),V(end,1.43,z+shoulder),V(end-i*1.52,1.2,z)]
       join(Q,Q.map(([x,y,z])=>[x,y-1.5,z]),ridge)
       poly(Q.map(([x,y,z])=>[x,y+.03,z]),c)
       poly([V(end-i*.75,1.45,z+.28),V(end-i*.75,1.45,z2-.24),V(end,1.5,z2-shoulder),V(end,1.5,z+shoulder)],R()>.81?reflection:c)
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
  function lantern(...args){return g.detail('lanterns',lanternMesh,...args)}
  function lanternMesh(s,x,y,z){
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
  function opening(...args){return g.detail('windows',openingMesh,...args)}
  function openingMesh(s,u,y,r,w,h,lit=true,shutters=false){
    const b=(x,v,d,a,l,t,c)=>wall(s,x+u,v+y,d+r,a,l,t,c)
    b(0,0,1.3,w+6,h+5,4,ink)
    b(0,0,3.2,w+4.5,h+4,3,walnut)
    b(0,0,4.1,w+1,h+1,2,deep)
    const glow=lit?['#dd6927','#f49837','#ffbc50','#ffcc62']:['#344361','#3e6073','#597e92','#64939a']
    for(let j=0;j<4;j++)b(0,(1.5-j)*h/4,5.13,w-.45,h/4+.2,.4,glow[j])
    if(inn){
      // Diamond leading is clipped at the four edges of the glass.
      for(let dir of sides)for(let k=-1;k<=1;k++){
        const off=.56*k,a=Math.max(-.5,-.5-off),t=Math.min(.5,.5-off)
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
  function door(...args){return g.detail('entry',doorMesh,...args)}
  function doorMesh(s,u,r){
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
    const rows=Math.ceil(half/(small?7.5:10)),span=half/rows,run=small?11:15
    for(let sign of sides){
      const V=(x,z,d=0)=>P(x*sign,ridge-x*rise/half+d,z)
      const field=h=>[V(0,-length,h),V(half,-length,h),V(half,length,h),V(0,length,h)]
      join(field(-2.8),field(.1),ink)
      for(let j=0;j<rows;j++){
        for(let k=-length-run*(j%2)/2;k<length;k+=run){
          const a=Math.max(-length,k)+.21,b=Math.min(length,k+run)-.21
          if(b-a<1)continue
          const x=span*j,z=x+span+(rand()-.5)*1.36
          const t=1.85+rand()*.65
          const tile=[V(x,a,.3),V(x,b,.3),V(z-1.6,b,t-.32),V(z,b-1.9,t),V(z,a+1.9,t),V(z-1.6,a,t-.32)]
          poly(tile,pick(tiles))
          for(let i=1;i<6;i++){
            const U=tile[i],T=tile[(i+1)%6]
            poly([U,T,[T[0],T[1]-1.85,T[2]],[U[0],U[1]-1.85,U[2]]],inn?'#30385c':ink)
          }
          if(b-a>4&&rand()>.68)poly([V(z-.56,a+.9,t),V(z-.56,b-1,t),V(z,b-1,t+.12),V(z,a+1,t+.12)],trim)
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
  function chimney(...args){return g.detail('chimney',chimneyMesh,...args)}
  function chimneyMesh(x,z,lower,top,w=14){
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
  function flag(...args){return g.detail('crests',flagMesh,...args)}
  function flagMesh(s,x,y,z,w,h,color){
    const shape=[[-w/2,0],[w/2,0],[w/2,-h*.78],[0,-h],[-w/2,-h*.78]]
    plate(s,x,y,z,shape,.9,brass)
    plate(s,x,y,z+1,shape.map(([i,j])=>[i*.9,j*.93]),.7,color)
    wall(s,x,y+.37,z+1,w+2,1.7,2.1,oak)
    for(let k of sides)ball(...plane(s,x+k*(w/2+.7),y+.4,z+1),1.36,1.33,1.34,brass)
  }
  function swag(...args){return g.detail('crests',swagMesh,...args)}
  function swagMesh(s,x,y,z,w,h,count){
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
  function tapCask(...args){return g.detail('kegs',tapCaskMesh,...args)}
  function tapCaskMesh(x,r){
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
  function terrace(...args){return g.detail('terrace',terraceMesh,...args)}
  function terraceMesh(){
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
  function coiledLine(...args){return g.detail('fishing',coiledLineMesh,...args)}
  function coiledLineMesh(s,u,y,z){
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
      g.detail('table',()=>{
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
      })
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
    g.detail('crests',tankard,2,65,D+18,14.8,25.5)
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
  function kiln(...args){return g.detail('kiln',kilnMesh,...args)}
  function kilnMesh(){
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
  function smithyard(...args){return g.detail('tools',smithyardMesh,...args)}
  function smithyardMesh(){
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
  function fishSign(...args){return g.detail('fishing',fishSignMesh,...args)}
  function fishSignMesh(){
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
  function fishingYard(...args){return g.detail('fishing',fishingYardMesh,...args)}
  function fishingYardMesh(){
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
    const rows=Math.ceil((end-start)/9)
    const p=(u,t,d)=>plane(s,center+(lowerCenter-center)*t+u*(width+(lowerWidth-width)*t),y-t*fall+d,start+(end-start)*t)
    const field=d=>[p(-.5,0,d),p(.5,0,d),p(.5,1,d),p(-.5,1,d)]
    join(field(-3),field(0),ink)
    for(let j=0;j<rows;j++){
      const t=j/rows,v=(j+1)/rows,cols=Math.ceil((width+(lowerWidth-width)*v)/14)
      for(let i=0;i<cols+j%2;i++){
        const a=Math.max(-.5,(i-.5*(j%2))/cols-.5)+.016/cols
        const b=Math.min(.5,(i+1-.5*(j%2))/cols-.5)-.016/cols
        const lip=Math.min(.14/cols,(b-a)/4),f=[p(a,t,.34),p(b,t,.34),p(b,v-.18/rows,1.6),p(b-lip,v,1.8),p(a+lip,v,1.8),p(a,v-.18/rows,1.6)]
        join(f,f.map(([x,y,z])=>[x,y-1.8,z]),pick(tiles))
        const dw=.077/cols
        if(rand()>.77)poly([p(a+dw,v-.07/rows,1.77),p(b-dw,v-.07/rows,1.77),p(b-dw,v,1.92),p(a+dw,v,1.92)],trim)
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

export {modelKit,projectModel,shopDetails,shopStructure,heritage,marketStructure,smithyard}