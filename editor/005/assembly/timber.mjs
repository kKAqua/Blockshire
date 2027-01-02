// Carpentry in cabin-local units. U follows a wall, V points outwards, and
// Z rises from the stone footing. Every joint belongs to a removable solid.
import {section} from './roofs.mjs'

const palette=s=>s.split(' ').map(c=>'#'+c)
const beam=palette('291d2c 352233 412839 4a2d38 57333a 673d3d 73443e 814c41 955c4c')
const fir=palette('4c3038 5a383f 553843 5d3a41 87504c 8b584e 965d53 9d6556 ae785f')
const shadedFir=palette('412634 4f2e39 643e46 71474a 784b4c 7c484a 83504e 905952 98615a')
const rock=palette('292333 372d42 43394d 52475a 685968 796576 8b8192 9c93a1')
const glass=palette('211e33 29263d 38344d 393850 474961 535876')
const paint=palette('4d1d2f 6c2030 862832 9c2936 a32b35 ae323a c64245 d95652')
const iron=palette('2b2130 422e3b 604452 847082 b6a3a1')
const tau=Math.PI*2
function noise(seed){
  let n=Math.imul(0x9e3779b1,seed+89)
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
}
// A rectangular mortise is a set of inward planes. Cut each closed plank
// and stone independently, preserving the end grain on both jambs.
function partition(faces,axis,dir,offset){
  const dist=p=>dir*(p[axis]-offset),vertices=faces.flatMap(f=>f[0])
  if(vertices.every(p=>dist(p)<=1e-8))return [faces,[]]
  if(vertices.every(p=>dist(p)>=-1e-8))return [[],faces]
  const halves=[[],[]],cap=[]
  for(const [poly,color] of faces){
    const sides=[[],[]]
    for(let j=0;j<poly.length;j++){
      const a=poly[j],b=poly[(j+1)%poly.length],da=dist(a),db=dist(b)
      if(da<=1e-8)sides[0].push(a)
      if(da>=-1e-8)sides[1].push(a)
      if(Math.abs(da)<1e-8)cap.push(a)
      if((da<-1e-8&&db>1e-8)||(da>1e-8&&db<-1e-8)){
        const p=a.map((v,k)=>v+(b[k]-v)*da/(da-db))
        sides[0].push(p);sides[1].push(p);cap.push(p)
      }
    }
    for(const i of [0,1])if(sides[i].length>=3)halves[i].push([sides[i],color])
  }
  const x=(axis+1)%3,y=(axis+2)%3
  const ring=cap.filter((p,i)=>!cap.slice(0,i).some(q=>Math.abs(p[x]-q[x])+Math.abs(p[y]-q[y])<1e-7))
  const mean=k=>ring.reduce((acc,p)=>acc+p[k],0)/ring.length
  const u=mean(x),v=mean(y),angle=p=>Math.atan2(p[y]-v,p[x]-u)
  ring.sort((a,b)=>dir*(angle(a)-angle(b)))
  if(ring.length>=3){
    halves[0].push([ring,beam[2]])
    halves[1].push([ring.slice().reverse(),beam[2]])
  }
  return halves
}
function notch(faces,opening){
  // Most solids are outside the aperture. Never subdivide those.
  if(opening.some(([k,d,x])=>faces.every(([q])=>q.every(p=>d*(p[k]-x)<=1e-8))))return [faces]
  const kept=[]
  for(const plane of opening){
    const [off,inside]=partition(faces,...plane)
    if(off.length)kept.push(off)
    faces=inside
    if(!faces.length)break
  }
  return kept
}
function shell(g,variant){
  // The assembly passes the gable variant (1) or the threshold station.
  // Variant zero is the original entrance at station 50.
  const gable=variant===1,station=variant>=48&&variant<=53?variant:50
  const cut=(axis,dir,depth,u,v,z,h)=>[[axis,dir,depth],[1-axis,1,u],[1-axis,-1,v],[2,1,z],[2,-1,h]]
  const opening=gable?cut(1,1,89,23,41,0,32):cut(0,1,57,station-9,station+9,0,32)
  const slots=[opening]
  for(const [dir,y,z] of [[1,89,gable?62:55],[-1,7,55]]){
    const x=32+dir*1.21
    slots.push(cut(1,dir,y,x-8.45,x+8.45,z-9,z+8))
  }
  for(const y of [30,52]){
    slots.push(cut(0,-1,7,y+1.9,y+14.1,23,40.7))
    if(gable)slots.push(cut(0,1,57,96-y-14.1,96-y-1.9,23,40.7))
  }
  return {...g,slots,station:gable?32:station,entrySide:gable?0:1}
}
function loft(g,a,b,lid,sides,base,flip=false){
  const faces=[],face=(p,c)=>faces.push([flip?p.reverse():p,c])
  face(a.slice().reverse(),base||sides[0]);face(b.slice(),lid)
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length
    face([a[i],a[j],b[j],b[i]],sides[i%sides.length])
  }
  let solids=[faces]
  for(const slot of g.slots||[])solids=solids.flatMap(piece=>notch(piece,slot))
  for(const piece of solids)for(const [p,c] of piece)g.face(p,c)
}
function wall(axis,offset=0,sign=1){
  return {
    p:axis==='x'?(u,v,z)=>[offset+v*sign,u,z]:(u,v,z)=>[u,offset+v*sign,z],
    flip:(axis==='x'?sign:-sign)>0
  }
}
const walls=[wall('y',96),wall('x',64),wall('y',0,-1),wall('x',0,-1)]
const front=wall('x'),back=wall('x',0,-1)
// Rectangular members may taper under a gable. Independent end, side and
// face colours keep the grain visible after turning the building around.
function board(g,f,u,v,z,w,d,h,c,edge=c,cap=c,outer=h){
  const row=(a,b)=>[f.p(u,v,a),f.p(u+w,v,b),f.p(u+w,v+d,b),f.p(u,v+d,a)]
  loft(g,row(z,z),row(z+h,z+outer),cap,[edge,edge,c,edge],edge,f.flip)
}
function stroke(g,f,u,v,z,w,h,bend,c){
  const row=(x,t,r)=>[f.p(x-r,v,t),f.p(x+r,v,t),f.p(x+r,v+.16,t),f.p(x-r,v+.16,t)]
  const mid=row(u+bend,z+.59*h,w*.5)
  loft(g,row(u,z,.14),mid,c,[c],c,f.flip)
  loft(g,mid,row(u+bend*.32,z+h,.1),c,[c],c,f.flip)
}
function sill(g,seed=0){
  const sun=palette('332839 443a4c 51475a 625569 715f73 807083 968998 a8999f')
  const rnd=noise(seed+15)
  g.section?.('基础灰缝')
  // Mortared perimeter footing with a low walkable floor through the door.
  g.box(1,1,0,62,94,.47,[rock[3],rock[1],rock[0]])
  g=shell(g,seed)
  for(const [s,f] of walls.entries())board(g,f,1,-5,0,s%2?94:62,4,13,s%2?rock[1]:rock[0],rock[1],rock[3])
  for(const [s,f] of walls.entries()){
    const stone=s%2?sun:rock,span=s%2?96:64
    for(let row=0;row<2;row++){
      const count=Math.round(span/8.4)+row
      const z=row?6.17:0
      let u=0
      for(let i=0;i<count;i++){
        const end=i===count-1?span:span*(i+1)/count+(rnd()-.5)*3.7
        const w=end-u-.5,depth=.88+rnd()*1.46
        const h=5.42+rnd()*.65,notch=Math.min(w*.26,.8+rnd()*1.03),k=2+Math.floor(rnd()*3)
        const ring=(level,inset)=>{
          const l=u+inset,r=u+w-inset,d=depth-inset*.75
          return [[l,-2.6],[r,-2.6],[r,d-notch],[r-notch,d],[l+.87*notch,d],[l,d-notch*.79]].map(([x,y])=>f.p(x,y,level))
        }
        g.section?.(row?'上皮毛石':'下皮毛石')
        // Footing stones beneath the doorway turn into a two-course
        // flush threshold. Every former block remains a removable solid.
        if(s===g.entrySide){
          const l=Math.max(g.station-9,u),r=Math.min(g.station+9,end)
          if(r-l>.05)board({...g,slots:[]},f,l,row?-6:-3,0,r-l,3,.68,stone[k],stone[2],stone[k+1])
        }
        const low=ring(z+.85,0),high=ring(z+h-1.39,0)
        loft(g,ring(z,.48),low,stone[k],[stone[1],stone[1],stone[2],stone[2]],stone[0],f.flip)
        loft(g,low,high,stone[k],[stone[1],stone[1],stone[k-1],stone[k],stone[k+1],stone[2]],stone[0],f.flip)
        loft(g,high,ring(z+h,.88),stone[k+1],[stone[1],stone[2],stone[k],stone[k+1],stone[k+2],stone[k]],stone[k],f.flip)
        if(w>7&&rnd()>.53){
          stroke(g,f,u+.47*w,depth-.01,z+1.37,1.21,1.91,-.56,stone[k-1])
          board(g,f,u+w*.48,depth-.02,z+2.8,1.73,.24,.91,stone[k+1])
        }
        u=end
      }
    }
  }
}
function body(g,seed=0){
  const rnd=noise(seed+74),roof=section('cabin')
  g.section?.('墙芯与屋架承口')
  g=shell(g,seed)
  // The wall planks enclose a usable cavity. Close only the shoulder
  // between the upper rail and the underside of the two roof slopes.
  for(const s of [1,3])board(g,walls[s],1,-2.56,52.7,94,2.46,6.63,beam[3],beam[1],beam[2])
  for(const [s,f] of walls.entries()){
    const rise=x=>Math.max(53,roof.height(x-32)-roof.drop(s===2?-roof.half:roof.half,x-32)-4)
    const gable=s%2===0,span=gable?64:96,count=gable?8:12,wood=gable?shadedFir:fir
    // A solid return behind the staves makes the dark joints shallow.
    board(g,f,.9,-2.56,12,span-1.8,2.49,41,wood[3])
    if(gable)for(const x of [1,32])board(g,f,x,-3,52,31,2.64,rise(x)-52,beam[4],beam[3],beam[2],rise(x+31)-52)
    let u=.93
    for(let i=0;i<count;i++){
      const end=i===count-1?span-.93:i+1===count/2?span/2:(i+1)*span/count+.81*(rnd()-.5)
      const w=end-u-.24,v=.27+rnd()*.14
      const k=(s%2?6:5)+(rnd()>.57?1:0)
      g.section?.(gable?'山墙榫板':'侧墙榫板')
      board(g,f,u,-1,12,w,v+1,40.5,wood[k],wood[k-2],wood[k+1])
      // The relief follows the length of the board. Vary the cut so that
      // adjacent boards do not read as a regular series of black stripes.
      const start=15+Math.floor(20*rnd())
      stroke(g,f,u+w*(.13+.39*rnd()),v-.02,start,.71+(.33*rnd()),5+10*rnd(),rnd()-.5,wood[k-2])
      if(rnd()>.6)stroke(g,f,u+w*.78,v-.02,19+12*rnd(),.61,5+6*rnd(),.35,wood[k+1])
      if(rnd()>.84)stroke(g,f,u+w*.22,v-.02,35,.95,3.1,-.42,wood[k-2])
      board(g,f,u,v-.05,41.3,w,.12,6.41,wood[k-1])
      if(gable){
        const a=rise(u),b=rise(u+w)
        board(g,f,u,-1.5,51,w,1.5+v,a-51,fir[k-3],fir[k-4],beam[3],b-51)
        if(Math.min(a,b)>65)stroke(g,f,u+w*.34,v-.02,55,.67,Math.min(a,b)-59,-.34,fir[k-3])
      }
      u=end
    }
  }
}
function frame(g,seed=0){
  const rnd=noise(seed+121)
  g=shell(g,seed)
  // Four single corner timbers avoid doubled posts at the ends of two walls.
  for(const x of [3,61])for(const y of [3,93]){
    g.section?.('通高角柱')
    const ring=z=>[[-2.76,-4.11],[2.76,-4.11],[3.95,-3.32],[3.95,3.32],[2.76,4.11],[-2.76,4.11],[-3.95,3.32],[-3.95,-3.32]].map(([u,v])=>[x+u,y+v,z])
    loft(g,ring(0),ring(54),beam[5],[beam[1],beam[2],beam[4],beam[3],beam[2],beam[1],beam[4],beam[1]],beam[0])
    const cap=ring(49.65).map(([u,v,z])=>[x+(u-x)*1.08,y+(v-y)*1.08,z])
    loft(g,ring(47.47),cap,beam[4],[beam[3],beam[2],beam[4]],beam[1])
    loft(g,cap,cap.map(([u,v])=>[u,v,53.22]),beam[6],[beam[2],beam[1],beam[3]],beam[2])
    for(const s of [-1,1]){
      const f=wall('x',x+s*3.95,s)
      stroke(g,f,y+.68,-.04,4+rnd()*5,.81,25+rnd()*15,-.26,beam[4])
      stroke(g,f,y-1.92,-.04,12,1.04,28,.4,beam[6])
    }
    const sign=y>48?1:-1,side=wall('y',y+sign*4.11,sign)
    stroke(g,side,x-.62,-.04,8,1.03,31,.33,beam[3])
  }
  for(const [s,f] of walls.entries()){
    const gable=s%2===0,span=gable?64:96
    if(!gable)for(const u of [22,74]){
      g.section?.('穿枋中柱')
      board(g,f,u,-3.8,0,6.3,6.3,54,beam[5],beam[1],beam[5])
      board(g,f,u+.82,2.45,.84,4.38,.44,51,beam[5],beam[2])
      stroke(g,f,u+2.11,2.86,4.1,.82,28,.22,beam[6])
      stroke(g,f,u+4.28,2.86,23,.61,15,-.34,beam[2])
    }
    for(const [z,h] of [[11.73,gable?7.33:6.72],[45.3,8.2]]){
      g.section?.(z<20?'地栿':'檐下横枋')
      const n=gable?2:4
      if(z>20){
        // A pair of full-height jambs bypasses the break in the sill.
        // Transfer the door and window heads into the wall plate.
        const line=(center,half,base,top)=>{
          const back={...g,slots:[]}
          for(const x of [center-half-2.1,center+half])
            board(back,f,x,-5.34,base,2.1,3.35,46-base,beam[4],beam[1])
          board(back,f,center-half,-5.34,top,2*half,3.35,2.51,beam[5],beam[2])
          if(base>0)board(back,f,center-half,-5.34,base,2*half,3.35,2.15,beam[4],beam[2])
        }
        if(s===g.entrySide)line(g.station,9,0,32)
        if(s===3||s===1&&g.entrySide===0)
          for(const y of [38,60])line(s===3?y:96-y,6.1,20.85,40.7)
      }
      if(!gable&&z>20){
        board(g,f,1,-4.12,53.27,span-2,4.2,5.92,beam[4],beam[2],beam[5])
        // Principal couples, tie and king post meet directly over the
        // intermediate posts. Their ends bear under the continuous rafters.
        for(const y of [25.15,77.15]){
          const top=section('cabin').height(0)-5.4
          if(s===1){
            g.beam([1,y,52],[63,y,52],4.4,beam[3])
            g.beam([32,y,52],[32,y,top],3.9,beam[4])
          }
          g.beam([32,y,top],[s===1?64:0,y,top-50.56],4.26,beam[4])
        }
      }
      board(g,f,4,-2.68,z,span-8,4.16,h,beam[n],beam[1],beam[n+2])
      board(g,f,6,1.42,z+.35,span-12,.15,1.72,beam[n-1])
      board(g,f,7,1.42,z+h-1.21,span-14,.18,.86,beam[n+1])
    }
    if(gable){
      g.section?.('山墙中柱')
      // The cut king post loads a lintel supported on two trimmers.
      const center=s===0?33.21:30.79,height=s===0&&g.entrySide===0?62:55
      for(const side of [-1,1])board(g,f,center+10*side-1.5,-4.5,height-13,3,3.5,25,beam[3],beam[2])
      for(const z of [height-12,height+8])board(g,f,center-9,-4.5,z,18,3.5,3,beam[4],beam[1])
      const roof=section('cabin'),apex=roof.height(0)-roof.drop(s===2?-roof.half:roof.half,0)-5.4
      board(g,f,29.6,-2,49,4.8,3.54,apex-49,beam[3],beam[1])
      for(const s of [-1,1]){
        g.section?.('山墙斜撑')
        g.beam(f.p(32+s*29.4,.21,51),f.p(32,.21,apex),4.8,[beam[3],beam[2],beam[1]])
        g.beam(f.p(32+s*26,.16,51),f.p(32+s*10,.16,69),3.35,[beam[4],beam[3],beam[2]])
      }
    }
  }
}
function round(g){
  const n=24
  const arc=(i,r,y)=>[1.21+Math.sin(i*tau/n)*r,y,Math.cos(i*tau/n)*r-.54]
  const disk=(r,y)=>Array.from({length:n},(_,i)=>arc(i,r,y))
  g.section?.('圆窗背座')
  loft(g,disk(12.85,0),disk(12.85,3.5),beam[1],[beam[0],beam[1]],beam[0])
  g.section?.('深蓝圆玻璃')
  loft(g,disk(8.8,3.36),disk(8.8,4.18),glass[2],[glass[0]],glass[0])
  // The annulus is open, so the jamb hides the glass at oblique angles.
  for(let q=0;q<4;q++){
    g.section?.('圆窗分段曲木')
    for(let i=q*n/4;i<(q+1)*n/4;i++){
      const loop=(y,r,R)=>[arc(i,r,y),arc(i,R,y),arc(i+1,R,y),arc(i+1,r,y)]
      const m=loop(5.4,8.13,12.26)
      loft(g,loop(3.31,8.38,12.73),m,beam[2],[beam[3],beam[1],beam[1],glass[0]])
      loft(g,m,loop(5.94,8.79,11.81),beam[q===3?3:2],[beam[1],beam[2],beam[2],beam[1]])
    }
  }
}
function panes(g){
  for(const y of [30,52]){
    g.section?.('窗框与玻璃')
    board(g,back,y,-.12,21,16,2.68,22,beam[2],beam[1],beam[4])
    board(g,back,y+1.9,2.44,23,12.2,.52,17.7,glass[3],glass[1])
    g.section?.('十字窗棂')
    board(g,back,y+7.03,2.67,23,1.94,1.18,17.8,beam[4],beam[2])
    board(g,back,y+1.71,2.72,31.34,12.58,1.2,1.79,beam[3],beam[1],beam[5])
    board(g,back,y+1.2,2.56,40.67,13.6,1.41,1.4,beam[3],beam[2])
  }
  g.section?.('通长窗台')
  board(g,back,27,-.7,19.84,46,6.1,2.96,beam[4],beam[2],beam[6])
}
function door(g){
  g.section?.('门洞背板')
  board(g,front,-14.75,-1,0,29.5,4.12,36.65,beam[1],beam[0],beam[3])
  for(let j=0;j<5;j++){
    const y=j*3.54-8.85,k=[4,4,5,4,4][j]
    g.section?.('朱漆竖板')
    board(g,front,y,3.02,.79,3.25,1.08,31.54,paint[k],paint[1],paint[2])
    stroke(g,front,y+.68,4.07,2.1+j*2.93,.62,12.75-j*.78,.21,paint[k-2])
    stroke(g,front,y+2.42,4.07,13.15+(j%2)*4,.52,8.21+j*.67,-.19,paint[k+1])
  }
  for(const s of [-1,1]){
    const u=s<0?-14.9:9.16
    g.section?.('门框边柱')
    board(g,front,u,.26,0,5.74,4.66,36.14,beam[3],beam[1],beam[6])
    board(g,front,u+.81,4.9,.67,3.84,.39,33.5,beam[4],beam[2])
    stroke(g,front,u+2.17,5.26,4,.78,22.5,.34,beam[5])
  }
  g.section?.('门槛与门楣')
  board(g,front,-13.1,.52,0,26.2,4.44,.91,beam[2],beam[1],beam[4])
  board(g,front,-13,3.05,31.74,26,2.06,4.76,beam[2],beam[1],beam[4])
  g.section?.('门锁与铁合页')
  board(g,front,-6.58,4.04,14.14,1.89,.83,5.4,iron[1],iron[0])
  board(g,front,-6.44,4.76,16.57,1.23,1.14,2.04,iron[4],iron[2],iron[3])
  for(const z of [6,25])board(g,front,6.51,4.08,z,2.74,.71,1.16,paint[1],beam[1])
}
function awning(g){
  g.section?.('檐下横木')
  board(g,front,-17.5,-.65,33.4,35,5.91,5.34,beam[2],beam[1],beam[4])
  for(const y of [-14,14]){
    g.section?.('门檐托木')
    g.beam([3.18,y,29.17],[8.34,y,34.48],2.18,[beam[4],beam[3],beam[1]])
  }
  for(let j=0;j<3;j++){
    g.section?.('斜搭门檐板')
    const x=j*2.82,z=42.11-j*1.64
    const sheet=h=>[[x,-18.42,z+h],[x+3.12,-18.42,z+h-1.55],[x+3.12,18.42,z+h-1.55],[x,18.42,z+h]]
    loft(g,sheet(-2.53),sheet(0),beam[7],[beam[3],beam[4],beam[2],beam[3]])
    g.beam([x+2.98,-18,z-1.48],[x+2.98,18,z-1.48],.68,beam[4])
  }
  g.section?.('门檐封板')
  board(g,front,-18.5,7.51,33.17,37,1.55,3.31,beam[4],beam[2],beam[6])
}
function shed(g,seed=0){
  const rnd=noise(seed+13)
  for(const x of [0,15])for(const y of [0,21]){
    g.section?.('柴棚支柱')
    g.box(x,y,0,2.15,y?4.21:2.15,x?17.8:21,[beam[5],beam[4],beam[2]])
    if(y){
      // A pair of stools and a stepped ledger socket into the wall.
      g.beam([x+1,13,18.75-.25*x],[x+1,24,9],1.47,beam[3])
      g.box(x-.52,21.75,.25,3.38,3.79,3.34,[rock[5],rock[3],rock[2]])
    }else{
      g.beam([x+1,1.13,12.47-.25*x],[x+1,7.8,20.5-.25*x],1.22,beam[3])
    }
    if(x===0&&y===0){
      for(const z of [4,9,14])g.box(.12,21.74,z,16.12,2.94,4.69,[beam[4],beam[3],beam[2]])
      g.beam([-.4,23.27,20.2],[17.7,23.27,15.67],2.28,beam[3])
      for(const x of [1.16,16.12])g.beam([x,.08,20.6-.25*x],[x,24,20.6-.25*x],1.96,beam[4])
    }
  }
  // Keep the short shed's original five board pitches and attachment span.
  for(let j=0;j<5;j++){
    g.section?.('柴棚红板')
    const start=j*4-1,end=start+3.94
    const ring=h=>[[start,-1],[end,-1],[end,24],[start,24]].map(([x,y])=>[x,y,21.48-.25*x+h])
    loft(g,ring(0),ring(2.01),['#d84746','#c23840','#cd4045'][j%3],['#962533','#942634','#912536','#98283a'],beam[1])
    if(j===0||j===4)g.box(start,-.51,20-j,2.14,24.24,1.3,beam[3])
  }
  for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
    g.section?.('带皮圆柴')
    const y=5+j*6+i*3,z=3+i*5,end=16.26+2.69*rnd()
    const ring=(x,r)=>Array.from({length:9},(_,k)=>[x,y+r*Math.cos(k*tau/9),z+r*Math.sin(k*tau/9)])
    loft(g,ring(.15,2.94),ring(end,2.95),beam[3],[beam[3],beam[5],beam[4],beam[2]],beam[3])
    for(const [x,d] of [[.15,-1],[end,1]]){
      const disk=(a,b,r,c)=>loft(g,ring(x+a*d,r),ring(x+b*d,r),c,[beam[3]],c,d<0)
      disk(-.05,.36,2.29,rnd()>.4?'#b77b4d':'#c68a55')
      disk(.34,.52,.91,'#90583c')
      const angle=(i+.31*j)*2.3
      g.beam([x+.49*d,y,z],[x+.52*d,y+Math.cos(angle)*2.01,z+Math.sin(angle)*2.01],.4,beam[4])
    }
  }
}
const models={h_sill:sill,h_frame:frame,h_body:body,h_door:door,h_awning:awning,h_round:round,h_panes:panes,h_shed:shed}
export function timberMaker(kind){
  return Object.hasOwn(models,kind)?models[kind]:null
}
