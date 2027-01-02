// Local-space hardwoods. Each closed loft has an asymmetric spine, an
// interlocking edge and a small number of connected pigment bands.
// The same vertices and vertex colours go to the rasterizer and to glTF.
const TAU=Math.PI*2,{sin,cos}=Math
function stream(s){
 let a=Math.imul(s+7,133711)
 return ()=>{a=Math.imul(a,1664525)+1013904223|0;return (a>>>0)/4294967296}
}
const colors=s=>s.split(' ').map(c=>'#'+c)
const bark=colors('251e2d 342331 422733 563137 66393c 754244 8c5050')
const sun=colors('19273a 103b46 115453 126958 218c60 1bb572 38c282')
const cool=colors('1c2133 1c273a 123847 155050 146553 22895e 249869')
const deep=colors('201e31 202337 1d2c3e 1b404b 1e4951 225954 2b6757')
const river=colors('2b253a 2b2a3d 243449 184757 164955 164955 184a57')
const city=colors('232335 292d42 29384b 264255 254959 254b5b 29525e')
const jade=colors('112f40 0c4550 055957 036f66 01886d 049c76 08ad7e')
const topiary=colors('15273c 123944 124e53 115d58 157763 16976d 26ae78')
const palettes={sun,cool,deep,river,city,jade,topiary}
export const climate={sun:'林缘向阳',cool:'林内散光',deep:'深林背光',river:'水岸剪影',city:'街巷阴影',jade:'河岸新叶',topiary:'庭园绿荫'}
export function growth(light='sun',age=60,spread=100,lean=0){
 if(!Object.hasOwn(palettes,light)||typeof light!=='string'||![age,spread,lean].every(Number.isInteger)||
    age<15||age>100||spread<65||spread>145||Math.abs(lean)>30)throw Error('请检查树龄、冠幅、偏枝和受光')
 return {light,age,spread,lean}
}
export function profile(o){
 const t=o.growth
 if(t===undefined)return growth(o.kind==='h_deltaCrown'?'river':o.kind==='m_tree'?'topiary':'sun')
 if(!t||typeof t!=='object'||Object.keys(t).length!==4||!['age','light','lean','spread'].every(k=>Object.hasOwn(t,k)))throw Error('无效树木参数')
 return growth(t.light,t.age,t.spread,t.lean)
}
const P=(pal,i)=>pal[Math.max(0,Math.min(6,i))]
function stitch(g,a,b,paint){
 for(let i=0;i<a.length;i++){
  const j=(i+1)%a.length
  g.face([a[i],a[j],b[j],b[i]],paint(i))
 }
}
function lid(g,a,p,color,base=false){
 for(let i=0;i<a.length;i++){
  const v=a[i],w=a[(i+1)%a.length]
  g.face(base?[p,w,v]:[p,v,w],color)
 }
}
// Layers rise along a scalloped, branching outline. The indentations drift
// from tier to tier, so the leaf line never forms a horizontal belt.
function cushion(g,r,p,cx,cy,z,rx,ry,h,tone,n,small=false){
 const phase=r()*TAU,freq=n<16?3:n<26?5:7
 const sites=Array.from({length:n},(_,i)=>{
  const a=i*TAU/n+phase
  const petal=sin(freq*a+phase)*.086+sin(a*3+phase)*.065+sin(11*a)*.045
  return {a,x:cos(a),y:sin(a),d:1+petal+(r()-.5)*.11,t:(r()-.5)*.22+petal*.45}
 })
 const tiers=small?[[.57,-.74,-2],[1,-.14,-2],[.84,.51,-1]]:[
  [.47,-.85,-3],[.85,-.59,-2],[1,-.06,-2],[.92,.43,-1],[.7,.77,0]]
 let last
 for(const [rad,height,band] of tiers){
  const row=sites.map(({a,x,y,d,t})=>{
   const w=rad*(d+sin(6*a+height*3)*.045+(r()-.5)*.063)
   return [cx+rx*(w*x+height*.065),cy+ry*(w*y-height*.075),
     z+h*(height+t+(r()-.5)*.17+.075*sin(3*a+phase+height))]
  })
  if(!last)lid(g,row,[cx,cy,z-h],P(p,tone-3),true)
  else stitch(g,last,row,i=>{
   const {a,x,y}=sites[i]
   const turn=(x-y)*.58+.31*sin(4*a+phase)
   const bias=turn>.66&&band<0?-1:turn<-.65&&band<0?1:0
   return P(p,tone+band+bias+(band===0&&turn>.49?-1:0))
  })
  last=row
 }
 lid(g,last,[cx,cy,z+h*1.02],P(p,tone))
}
// Irregular fans of two to five leaf tips, growing from a common shoot.
function spray(g,r,p,x,y,z,k,tone,n){
 // A single leaf fan, broad at the centre and divided into short fingers.
 const phase=r()*TAU,count=n*4,lower=[],upper=[]
 for(let j=0;j<count;j++){
  const a=j*TAU/count+phase,d=k*([.73,1.18,1.42,1.28][j%4]+r()*.34)
  const u=d*cos(a),v=d*sin(a),slope=k*(.24*cos(a)-.19*sin(a))
  lower.push([x+u,y+v,z+slope-k*.33])
  upper.push([x+u*.94,y+v*.94,z+slope+k*(.12+r()*.33)])
 }
 lid(g,lower,[x,y,z-k*.73],P(p,tone-2),true)
 stitch(g,lower,upper,i=>P(p,tone-(i%4===0?2:1)))
 lid(g,upper,[x,y,z+k*.67],P(p,tone))
}
function bough(g,r,p,name,u,d,z,w,h,tone,detail){
 g.section?.(name)
 const x=(d+u)*.7071,y=(d-u)*.7071
 const a=r()*TAU
 cushion(g,r,p,x,y,z,w,w*.91,h,tone,detail?40:28)
 const count=detail?10:9
 for(let j=0;j<count;j++){
  const t=a+j*TAU/count,cosT=cos(t),sinT=sin(t)
  const rad=w*(.21+r()*.19),shift=w*(.76+r()*.18),drop=.17+r()*.51
  const xx=x+shift*cosT,yy=y+shift*.93*sinT,zz=z+h*(.39-drop)
  const local=tone-(drop>.58?1:0)-(cosT-sinT>.8&&drop>.47?1:0)
  cushion(g,r,p,xx,yy,zz,rad,rad*.94,rad*.9,local,detail?14:10,true)
  if(j%2===0)spray(g,r,p,xx+rad*.71*cosT,yy+rad*.71*sinT,zz+rad*.21,rad*.53,local,3)
  if(detail&&j%2===1)spray(g,r,p,xx,yy,zz+rad*.85,rad*.58,local,4)
 }
 if(detail){
  // Keep the highest values grouped on a single side of the crown.
  const shift=w*(.19+r()*.19)
  spray(g,r,p,x+.08*w,y+shift,z+.95*h,w*.23,tone+1,5)
  if(w>20)spray(g,r,p,x-w*.49,y+.27*w,z+.81*h,w*.16,tone+1,3)
  spray(g,r,p,x+w*.48,y+w*.62,z+.57*h,w*.22,tone,4)
 }
}
function canopy(g,s,t,estuary=false){
 const p=palettes[t.light],age=(t.age-60)/100
 const span=(t.spread/100)*(1+.32*age)
 const r=stream(s+269),side=s%2?-1:1
 const k=estuary?1.24+(s%5)*.028:.94+(s%7)*.023
 const detail=!estuary||p===jade
 function branch(name,u,d,z,w,h,tone){
  const drift=t.lean*.01*z,near=1+(r()-.45)*.14
  bough(g,r,p,name,(side*u+drift+r()*4-2)*k*span,d*k*span,(z+r()*4-2)*k,
   w*k*span*near,h*k*(1+age*.2),tone,detail)
 }
 branch('下层背冠',0,-4,14,27,18,estuary?4:3)
 branch('外伸侧冠',-25,2,17+r()*8,18,16,4)
 branch('低枝叶冠',23,4,11+r()*9,17,14,4)
 branch('前垂枝冠',-7+r()*12,18,17,18,14,4)
 branch('主树冠',4,-3,34,26,22,4)
}
export function oakCrown(g,s,t=growth()){canopy(g,s,t)}
export function estuaryCrown(g,s,t=growth('river')){canopy(g,s,t,true)}

// A tapered bole, individually flared roots, and forks with a shared cambium.
// Ground contacts are flat. Ridges change direction at the root and the fork.
function timber(g,r,levels,warm){
 const n=16,a=r()*TAU
 const rays=Array.from({length:n},(_,i)=>{
  const b=a+i*TAU/n
  return [cos(b),sin(b),.9+r()*.2,Math.round(2.45+warm+sin(b)*1.08+.56*cos(4*b)+r()*.84)]
 })
 let prev
 for(const [x,y,z,rad,tilt=0] of levels){
  const row=rays.map(([dx,dy,f],i)=>{
   const k=f*(.92+r()*.16)*rad
   return [x+(dx-tilt*dy)*k,y+(dy+tilt*dx)*k,z]
  })
  if(!prev)lid(g,row,[x,y,z],bark[1],true)
  else stitch(g,prev,row,i=>P(bark,rays[i][3]-(z>42?1:0)+(r()>.74?(r()<.6?-1:1):0)))
  prev=row
 }
 lid(g,prev,levels.at(-1).slice(0,3),bark[2])
}
export function oakTrunk(g,s,t=growth()){
 const r=stream(s+113),size=(8.5+(s%4)*.73)*(.68+t.age*.0053),dx=3-r()*6+t.lean*.07,dy=2-r()*4-t.lean*.07
 g.section?.('老树主干')
 timber(g,r,[[0,0,0,size*1.32],[0,0,7,size*1.12,.08],[dx,dy,15,size,.2],[dx,dy,29,size*.9,.04],
 [dx*.35,dy,41,size*.82,-.06],[-dx,0,56,size*.68,.08],[0,0,72,size*.54]],0)
 for(let j=0;j<6;j++){
  const a=j*TAU/6+r()*.8,x=cos(a),y=sin(a),k=size*(1.34+r()*.88),m=3+r()*3
  g.section?.('板根')
  timber(g,r,[[k*x,k*y,0,m*.68],[(k-3)*x,(k-3)*y,3,m*.72],[x*size-y*1.7,y*size+x*1.7,6,m],
    [x*size*.53+dx,y*size*.53+dy,16+r()*7,m*.59]],-.25)
 }
 for(let j=0;j<3;j++){
  const a=TAU*j/3+.3+r()*.66,x=cos(a),y=sin(a),z=26+r()*11
  g.section?.('分叉枝')
  timber(g,r,[[dx,dy,z,5],[x*9+dx,y*9+dy,z+10,5],[x*18,y*18,z+17,3.8],[x*21,y*21,z+30,2.35]],-.5)
 }
}
export function rootShade(g,s,t=growth()){
 const width=t.spread/100*(.82+t.age*.003)
 const r=stream(s+135)
 for(const [name,x,y,z,w,d,c] of [['树荫',-3,0,.12,32,26,'#627e56'],['根部暗草',-3,1,.27,24,19,'#4a604f']]){
  g.section?.(name)
  const a=Array.from({length:52},(_,j)=>{
   const t=j*TAU/52,f=.87+r()*.22+.06*sin(6*t)
   return [x+w*width*f*cos(t),y+d*width*f*sin(t),z]
  })
  const b=a.map(([u,v])=>[u,v,z+.09])
  lid(g,a,[x,y,z],c,true);stitch(g,a,b,()=>c);lid(g,b,[x,y,z+.09],c)
 }
}
export function streetTree(g,s,t=growth('topiary')){
 const wrap=(scale,h)=>({section:name=>g.section?.(name),face:(a,c)=>g.face(a.map(([x,y,z])=>[x*scale,y*scale,z*scale+h]),c)})
 oakTrunk(wrap(.47,0),s,t)
 canopy(wrap(.5,21),s,t,t.light==='city')
}
