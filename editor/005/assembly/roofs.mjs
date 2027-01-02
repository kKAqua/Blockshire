// The long axis is the ridge. All members, including end walls, use the
// same section. V runs downhill from the ridge and U runs along the ridge.
const pal=s=>s.split(' ').map(v=>'#'+v)
const wood=pal('251c2d 362336 492c39 5e3941 784848 8d574d')
const sky=pal('27253c 34334f 444663 565f82 6784a8 6a8aae 7295b5 8baec6')
const dusk=pal('2d283e 3a3048 453b57 4d4769 53537a 56577d 5c6084 696e90')
const slate=pal('23223b 323149 3b3c57 515777 5576a0 658dad 729db9 87b6d6')
const indigo=pal('282038 332843 3e3657 464767 4b5171 505971 576285 66749a')
const seq=s=>()=>((s=(Math.imul(s+19,1664525)+1013904223)>>>0)/4294967296)
export const sections={
 inn:    {w:105,d:68,rise:32,alongY:true,p:pal('39374e 464561 565875 687194 617ea2 6484a8 6c8faf 85a8c0')},
 smith:  {w:92,d:58,rise:27,alongY:true,p:sky},
 bread:  {w:95,d:65,rise:28,alongY:false,p:dusk},
 goods:  {w:73,d:53,rise:22,alongY:false,p:slate},
 cabin:  {w:64,d:96,rise:44,alongY:true,p:slate,origin:[32,48,57],large:true},
 store:  {w:99,d:77,rise:35,alongY:true,p:indigo,origin:[-49.5,-38.5,73]},
 hut:    {w:53,d:49,rise:20,alongY:true,p:indigo,origin:[-26.5,-24.5,48]}
}
export function section(s,classic=false){
 const {w,d,rise,alongY,large,origin=[0,0,0]}=sections[s]
 const half=(alongY?d:w)/2,run=(alongY?w:d)/2,end=half+(large?(classic?6:7):5),span=run+(large?(classic?5:7):6)
 const height=v=>large?(classic?103-Math.abs(v)*1.45:114.66-Math.abs(v)*1.58):origin[2]+rise-Math.abs(v)*rise/span
 // Both gables carry the same level plate and the same ridge.
 // Keep the original section API for layouts with split roof parts.
 const shoulder=half*.51,drop=()=>0
 const pt=(u,v,z)=>[origin[0]+(alongY?v:u),origin[1]+(alongY?u:v),z]
 // Fit a swept apron over the smith's hearth. Turn the inn's outer lip up
 // slightly beside its balcony. Warp the members together, never the walls.
 const breaks=s==='smith'?[-end,0,end]:s==='inn'?[-end,end-19,end]:[-end,end]
 const fall=s==='smith'?14:s==='inn'?span-13:0
 function surface(u,v,z){
  const k=Math.max(0,(Math.abs(v)-fall)/(span-fall))
  if(s==='smith'&&v<0&&u<0){
   const flare=k*(-u/end)
   return pt(u,v-16*flare,z-9*flare)
  }
  if(s==='inn'&&v>0&&u>end-19){
   const curb=k*(u-end+19)/19
   return pt(u,v-2*curb,z+2.3*curb)
  }
  return pt(u,v,z)
 }
 return {...sections[s],half,run,end,span,height,pt,surface,breaks,fall,origin,drop,shoulder}
}
function loft(g,a,b,top,wall,floor,reverse){
 // Include bottom and ends. Polygon winding follows local handedness.
 const face=(v,c)=>g.face(reverse?v.slice().reverse():v,c)
 face(b,top);face(a.slice().reverse(),floor)
 for(let i=0;i<a.length;i++){
  let j=(i+1)%a.length
  face([a[i],a[j],b[j],b[i]],Array.isArray(wall)?wall[i%wall.length]:wall)
 }
}
function sheet(g,m,side,u0,u1,v0,v1,z0,z1,thick,top,wall){
 const b=[[u0,v0,z0],[u1,v0,z0],[u1,v1,z1],[u0,v1,z1]].map(([u,v,z])=>m.surface(u,v*side,z))
 loft(g,b.map(([x,y,z])=>[x,y,z-thick]),b,top,wall,wood[0],m.alongY===(side>0))
}
// A tile has a thin head tucked beneath the course above and a visible
// projecting nose. The broken corners and lower bevel are actual solids.
export function shingle(g,m,s,u,w,start,end,z0,z1,depth,c,edge=false,mark=0){
 const p=m.p,big=m.large,cut=Math.min(w*.28,big?3.45:1.85)
 // A shallow arch across the nose and two chamfers per corner. The heel
 // thins into the lap. The underside is never used as the painted edge.
 const ring=[[0,start],[w,start],[w,end-cut],[w-cut*.28,end-cut*.41],
  [w-cut,end],[w*.49,end+cut*.17],[cut,end],[cut*.3,end-cut*.32],[0,end-cut]]
 const run=end-start,at=(x,y,d)=>m.surface(u+x,s*y,z0+(z1-z0)*(y-start)/run-d)
 const bevel=Math.min(.74,depth*.24)
 const base=ring.map(([x,y],j)=>at(x,y,j<2?.46:depth))
 const b=ring.map(([x,y],j)=>at(x,y,j<2?.18:bevel))
 const top=ring.map(([x,y],j)=>at(j<2?x:x+(w*.5-x)*.065,y-(j>2&&j<8?bevel:0),0))
 const mirror=m.alongY===(s>0)
 const face=(v,col)=>g.face(mirror?v.slice().reverse():v,col)
 face(base.slice().reverse(),p[0]);face(top,p[c])
 for(let i=0;i<ring.length;i++){
  const j=(i+1)%ring.length,nose=i===4||i===5,round=i===3||i===6
  const side=big&&!edge?(round?3:5):nose?3:round?2:big?3:2
  face([base[i],base[j],b[j],b[i]],p[side])
  const glint=(i===(mark>0?4:5))&&Math.abs(mark)>.24
  face([b[i],b[j],top[j],top[i]],p[big?(nose&&glint?7:round?4:5):nose?(glint?7:c):round?4:c-1])
 }
}
export function supportsDepth(o){
 return o.roofVersion!==1&&/^(m_(tile|(inn|smith|goods|bread)Roof)|m_forge(Roof|Apron|Skirt|VentRoof|Eave)|h_(eastTiles|westTiles|warehouseTiles))$/.test(o.kind)
}
function courses(g,m,s,seed,factor=100){
 const {height:H,end,span,large}=m,r=seq(seed+11+(s>0?107:0))
 const rows=large?3:Math.round(span/5.56),pitch=span/rows
 const count=Math.max(3,Math.round(2*end/(large?21:10.3))),width=2*end/count
 const overlap=large?4.7:2.76,lip=large?4.6:3.52
 for(let row=rows-1;row>=0;row--){
  const v0=row*pitch,v1=v0+pitch,last=row===rows-1
  const depth=(large&&!last?1.95:lip)*factor/100
  let prev=-end
  for(let i=0;i<count+(row%2);i++){
   const u=(i+1-(row%2)*.5)*width-end
   const a=prev,b=prev=u>=end?end:u+(r()-.5)*width*.17
   const tip=v1+(r()-.5)*(large?1.92:1.26),start=v0-(row?overlap:0)
   const shift=(r()-.5)*.35,j=r(),mark=r()-.5
   const tone=large?5:j<.13?4:j<.71?5:6
   const seat=last?.14:.34+(large&&row<rows-2?1.95:lip)*factor/100*overlap/(pitch+overlap)
   g.section?.((s>0?'阳坡':'背坡')+' · 第'+(rows-row)+'排 · 瓦')
   const seam=large?.016:.07
   shingle(g,m,s,a+seam,b-a-2*seam,start,tip,H(start)+.49,H(tip)+depth+seat+shift,depth,tone,last,mark)
  }
 }
}
function backing(g,m,s){
 const {height:H,end,span,large}=m
 g.section?.('承瓦板')
 const rows=m.fall?[[0,m.fall],[m.fall,span]]:[[0,span]]
 for(const [a,b] of rows)for(let i=1;i<m.breaks.length;i++){
  sheet(g,m,s,m.breaks[i-1],m.breaks[i],a,b,H(a),H(b),large?4.5:2.3,m.p[1],wood[1])
 }
}
function verge(g,m,s){
 const {height:H,span,end,large}=m
 const foot=H(span)-1.25
 g.section?.('封檐板')
 for(let i=1;i<m.breaks.length;i++){
  const a=m.breaks[i-1],b=m.breaks[i],pt=(u,z)=>m.surface(u,span*s,z)
  g.beam(pt(a,foot-1),pt(b,foot-1),large?4.7:3.8,wood[2])
  g.beam(pt(a,foot),pt(b,foot),large?4.9:4,wood[3])
  g.beam(pt(a,foot+.95),pt(b,foot+.95),large?4.95:4.06,wood[1])
  g.beam(pt(a,foot-.3),pt(b,foot-.3),large?5:4.13,wood[3])
  for(let u=a+2;u<b-6;u+=12){
   const end=Math.min(b,u+8)
   g.beam(m.surface(u,(span+1.99)*s,foot-.3),m.surface(end,(span+1.99)*s,foot-.3),.5,wood[4])
  }
 }
 for(let a=-end+4;a<end;a+=11){
  g.section?.('出挑椽头')
  g.beam(m.surface(a,(span-8)*s,H(span-8)-4),m.surface(a,(span-.4)*s,foot-3.1),2.9,wood[3])
 }
 for(const u of [-end,end]){
  g.section?.('山墙博风板')
  for(const [a,b] of m.fall?[[0,m.fall],[m.fall,span]]:[[0,span]]){
   const rim=(v,z)=>m.surface(u,s*v,H(v)+z)
   g.beam(rim(a,-2.25),rim(b,-2.25),large?4.5:3.85,wood[2])
   g.beam(rim(a,-.75),rim(b,-.75),large?2.9:2.3,large?slate[4]:wood[4])
  }
 }
}
function crest(g,m){
 const h=m.height(0),l=m.end+1,k=m.large?12:9
 g.section?.('脊木')
 g.beam(m.pt(-l,0,h-(m.large?2.95:.9)),m.pt(l,0,h-(m.large?2.95:.9)),4.6,wood[2])
 const profile=m.large?[[-7,-10],[7,-10],[7,-8.65],[4.8,-5.6],[2,-2.35],[-2,-2.35],[-4.8,-5.6],[-7,-8.65]]:[[-3,-.9],[3,-.9],[3,.55],[1.5,2.3],[-1.5,2.3],[-3,.55]]
 const pal=m.large?slate:wood,n=Math.ceil(2*l/k)
 for(let i=0;i<n;i++){
  g.section?.('弧面脊瓦')
  const loop=u=>profile.map(([v,z])=>m.pt(u,v,h+z+(m.large?2.75+(i%3)*.24:0)))
  loft(g,loop(-l+i*2*l/n),loop(-l+(i+1)*2*l/n-.16),pal[2],m.large?[pal[2],pal[4],pal[5],pal[5],pal[6],pal[5],pal[5],pal[4]]:[pal[1],pal[2],pal[3],pal[4],pal[3],pal[2]],pal[1],m.alongY)
 }
}
function gables(g,m){
 const {pt,run,half,origin:[,,z],height:H}=m
 for(const sign of [-1,1]){
  const x=half*sign
  g.section?.('端墙山花')
  const end=u=>[pt(u,-run,z-1),pt(u,run,z-1),pt(u,run,H(run)-.9),pt(u,0,H(0)-1),pt(u,-run,H(run)-.9)]
  loft(g,end(x-sign*3),end(x),wood[3],wood[1],wood[2],m.alongY===(sign>0))
  for(let a=-run+4;a<run-2;a+=6)g.beam(pt(x,a,z),pt(x,a,H(a)-1.5),.85,wood[2])
  g.beam(pt(x,0,z),pt(x,0,H(0)-1),3.7,wood[2])
  for(let s of [-1,1]){
   g.beam(pt(x,s*run,H(run)-2),pt(x,0,H(0)-2),3.2,wood[2])
   g.beam(pt(x,s*run*.33,z+1),pt(x,0,H(0)*.5+z*.5),2.3,wood[2])
  }
 }
}
// The original h_warehouse below remains available with all its old piece IDs.
// In the new shed the front faces +Y and the side entrance faces +X.
// The shell and removable doors share the same clear widths and head levels.
export function dockEntries(small){
 return small ? [{at:[-26,0,0],turn:0,width:20}] :
  [{at:[-18,0,0],turn:0,width:20},{at:[0,-17,0],turn:3,width:15}]
}
export function dockShell(g,seed){
 const m=section(seed?'hut':'store'),{w,d,run,origin:[cx,,h]}=m
 const [front,side]=dockEntries(seed)
 g.section?.('地板与门槛')
 g.box(-w,-d,0,w,d,.67,wood[1])
 const n=Math.ceil(w/8)
 for(let i=0;i<n;i++)g.box(-w+i*w/n,-d,.67,w/n-.14,d,.33,wood[3+i%2])
 function wall(onX,outer,limit,gate){
   const normal=outer===0?1:-1
   const block=(u,v,z,a,b,c,col)=>{
     const q=outer+(normal===1?v:-v-b)
     if(onX)g.box(q,u,z,b,a,c,col)
     else g.box(u,q,z,a,b,c,col)
   }
   function boards(left,right,level,top){
     const width=right-left,count=Math.ceil(width/(onX?7:8))
     block(left,-2,level,width,2,top-level,wood[2])
     for(let i=0;i<count;i++)block(left+i*width/count,0,level,
       width/count-.42,1,top-level,[wood[4],wood[3+i%2],wood[3+(i+1)%2]])
   }
   if(gate)g.section?.('入口上方墙板')
   const panels=[]
   if(gate){
     const center=gate.at[onX?1:0],l=center-gate.width/2,r=center+gate.width/2
     panels.push([-limit,l],[r,0])
     boards(l,r,36,h-4)
     g.section?.('立樘、门楣与门槛')
     for(const x of [l-3,r])block(x,-2.1,0,3,5.1,33,wood[2])
     block(l-3,-2.1,33,r-l+6,5.1,3,wood[2])
     block(l,-2.1,.1,r-l,5.1,.9,wood[4])
   }else panels.push([-limit,0])
   g.section?.('外墙板与分段地栿')
   for(const [a,b] of panels){
     boards(a,b,1,h-4)
     block(a,-2.25,2,b-a,3.8,4,wood[2])
   }
   block(-limit,-2.4,h-4,limit,4,4,wood[2])
 }
 wall(false,0,w,front);wall(false,-d,w)
 wall(true,0,d,side);wall(true,-w,d)
 gables(g,m)
 // Plate, tie, king post and rafter feet meet directly beneath the same
 // bearing boards used by h_warehouseTiles. The ridge runs along Y.
 const apex=m.height(0)-3.52,seat=m.height(run)-3.52
 g.section?.('脊檩')
 g.box(cx-1.8,-d,apex-2.6,3.6,d,2.6,wood[2])
 const bays=seed?2:3
 for(let i=0;i<=bays;i++){
   const y=-d+2+(d-4)*i/bays
   g.section?.('第'+(i+1)+'榀梁架')
   g.box(-w,y-1.6,h-3.4,w,3.2,3.4,wood[2])
   g.box(cx-1.5,y-1.5,h,3,3,apex-2.6-h,wood[3])
   for(const a of [-1,1]){
     g.beam([cx+a*run,y,seat],[cx,y,apex],2.9,wood[2])
     g.beam([cx+a*run*.43,y,h],[cx,y,h+(apex-h)*.55],2.6,wood[3])
   }
 }
}
function warehouse(g,m){
 const {w,d,origin:[,,h]}=m
 g.section?.('仓屋骨架')
 g.box(-w,-d,0,w,d,h,wood[2])
 for(const s of [0,1]){
  const y=s?0:-d,x=s?0:-w
  g.section?.('外墙板')
  const a=Math.ceil(w/8),b=Math.ceil(d/7)
  for(let i=0;i<a;i++)g.box(-w+i*w/a,y-1,2,w/a-.47,2,h-3,[wood[4],wood[3],wood[3+i%2]])
  for(let i=0;i<b;i++)g.box(x-1,-d+i*d/b,2,2,d/b-.42,h-3,[wood[4],wood[3+i%2],wood[2]])
  for(let z of [4,h-4]){g.box(-w,y-1.6,z,w,3.2,4,wood[2]);g.box(x-1.6,-d,z,3.2,d,4,wood[2])}
  for(let u of [-w,-2])g.box(u-1,y-2,0,4,4,h+1,wood[2])
 }
 gables(g,m)
}
export function roofMaker(kind){
 const market=kind.match(/^m_(inn|smith|bread|goods)(Roof|Eaves|Gable|Ridge)$/)
 if(market)return (g,seed,_,depth)=>{
  const m=section(market[1])
  if(market[2]==='Gable')return gables(g,m)
  if(market[2]==='Ridge')return crest(g,m)
  for(const s of [-1,1]){
   if(market[2]==='Eaves')verge(g,m,s)
   else{backing(g,m,s);courses(g,m,s,seed,depth)}
  }
 }
 if(kind==='h_warehouse')return (g,seed)=>warehouse(g,section(seed?'hut':'store'))
 if(kind==='h_warehouseTiles')return (g,seed,_,depth)=>{
  const m=section(seed?'hut':'store')
  for(const s of [-1,1]){backing(g,m,s);verge(g,m,s);courses(g,m,s,seed,depth)}
  crest(g,m)
 }
 if(kind==='h_moss')return roofMoss
 if(kind==='h_rafters')return g=>{
  const m=section('cabin',true)
  for(const s of [-1,1]){backing(g,m,s);verge(g,m,s)}
  crest(g,m)
 }
 if(kind==='h_eastTiles'||kind==='h_westTiles')return (g,seed,_,depth)=>courses(g,section('cabin',true),kind==='h_eastTiles'?1:-1,seed,depth)
 if(kind==='m_tile')return (g,seed,_,depth=100)=>shingle(g,section('bread'),1,-5,10,0,7.5,5,3.52*depth/100,3.52*depth/100,5,true)
}

// Generate overlapping cushions rooted in the slope. The axes of each
// cushion are parallel to the ridge and the fall, even on the far pitch.
function roofMoss(g,seed){
 const m=section('cabin',true),r=seq(seed+355)
 const green=pal('3b4b40 4a6440 647e42 83a34e 9eb957 aed26a c5dc83')
 function tuft(u,v,radius,lift,tone){
  function ring(f,z){
   const loop=[]
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=Math.cos(a)*radius*f,y=Math.sin(a)*radius*f*.71
    loop.push(m.pt(u+x,v+y,m.height(v+y)+z))
   }
   return loop
  }
  loft(g,ring(1,-.8),ring(.99,lift-.43),green[tone-1],green[tone-2],green[0],true)
  loft(g,ring(1,lift-.43),ring(.77,lift),green[tone],green[tone-1],green[tone-2],true)
 }
 for(const [cx,cy,w,h] of [[-27,1,17,6],[-44,4,11,7],[-40,25,8,5],[-27,32,12,4],[46,7,9,7],[36,11,10,5],[29,16,6,2],[-3,20,6,4],[-21,-12,11,6],[44,-6,10,6]]){
  g.section?.('屋瓦苔簇')
  // A low connected mat supports irregular, overlapping lobes.
  for(let i=-3;i<=3;i++){
   const u=cx+w*i*.23,v=cy+Math.sin(i*1.3)*h*.19
   tuft(u,v,Math.min(4,w*.68,h*.89),Math.abs(v)<6?3.75:Math.abs(v)>29?4.1:2.89,3)
  }
  for(let i=0;i<45;i++){
   const a=r()*2*Math.PI,t=Math.sqrt(r()),u=cx+Math.sin(a)*w*t,v=cy+Math.cos(a)*h*t
   const base=Math.abs(v)<7?3.55:Math.abs(v)>30?4.35:2.67
   tuft(u,v,(1.15+r()*2.15)*(1-.36*t),base+.62*(1-t)+r()*.63,Math.floor(3.62+r()*2.5-.6*t))
  }
  for(let i=0;i<6;i++){
   const u=cx+(r()-.5)*(2*w+11),v=cy+(r()-.5)*(2*h+8)
   if(Math.abs(v)<36&&Math.abs(u)<52)tuft(u,v,.65+r()*.72,3.2+r()*.62,r()>.55?4:5)
  }
 }
}
