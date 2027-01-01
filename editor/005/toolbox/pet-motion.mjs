// Native 64 × 64 cels with independently posed limbs. The right profile mirrors to the left.
import {pose} from './pet-cels.mjs?v=2'
export const faces=['front','side','back'], actions=['idle','walk']
export const timing={idle:220,walk:110},cell=64
// Eye centers in the front view and profile. The rear has no facial features.
const eyes=[null,
 [[25,39,39,2],[42,40,2]],[[27,39,32,2],[45,33,2]],[[24,40,27,2],[44,27,2]],
 [[27,36,31,2],[42,31,2]],[[24,36,29,2],[46,29,2]],[[26,39,39,2],[42,38,2]],
 [[24,39,30,2],[43,31,2]],[[24,40,36,3],[49,34,2]],[[24,35,30,2],[47,31,2]],
 [[19,31,33,2],[49,36,2]],[[25,40,36,3],[46,36,2]],[[19,30,31,2],[48,32,2]],
 [[24,38,25,4],[47,26,3]],[[24,35,27,2],[49,28,2]],[[21,32,28,2],[48,28,2]]
]
// The lower edge of a paw is the contact point. Define each limb separately per view.
// [left edge,right edge,upper joint,footfall phase]. Overlapping far legs go first.
const paws={
  2:[[[18,31,52,0],[32,45,52,0]],[[22,36,53,0],[37,47,51,2]],[[20,30,54,0],[33,44,54,0]]],
  3:[[[14,30,51,0],[33,48,51,4]],[[21,29,51,0],[39,45,50,2],[13,21,49,4],[30,38,48,6]],[[15,31,51,4],[32,49,51,0]]],
  4:[[[22,31,47,0],[32,41,47,4]],[[21,25,50,0],[37,41,49,2],[15,20,47,4],[32,36,47,6]],[[23,31,47,4],[32,40,47,0]]],
  5:[[[15,26,52,0],[29,40,52,4]],[[24,34,53,4],[35,45,50,2]],[[15,25,52,0],[29,37,55,4]]],
  6:[[[21,29,51,0],[34,42,51,4]],[[10,18,49,0],[19,26,49,2],[27,34,48,4]],[[22,30,51,4],[32,40,51,0]]],
  7:[[[21,30,53,0],[33,42,53,4]],[[30,36,53,0],[37,43,53,4]],[[20,29,53,0],[35,44,53,4]]],
  8:[[[7,22,47,0],[41,56,47,4]],[[9,22,48,2],[32,43,47,6],[44,50,47,0]],[[8,23,49,4],[41,56,49,0]]],
  9:[[[21,29,53,0],[31,38,53,4]],[[36,41,53,0],[42,47,53,4]],[[27,34,54,0],[36,41,54,4]]],
  11:[[[22,29,54,0],[35,41,54,4]],[[23,31,54,0],[34,41,54,4]],[[22,30,54,0],[34,42,54,4]]],
  12:[[[15,24,48,0],[25,31,48,4],[32,37,51,2]],[[27,33,50,0],[43,47,49,2],[19,26,47,4],[37,42,47,6]],[[28,35,49,4],[36,43,48,0],[44,48,50,2]]],
  13:[[[22,30,53,0],[33,41,53,4]],[[30,36,54,0],[37,43,54,4]],[[22,30,53,0],[33,41,53,4]]],
  14:[[[10,19,51,2],[36,43,51,6],[20,27,47,0],[32,38,47,4]],[[23,29,50,0],[43,49,49,2],[14,22,47,4],[34,42,46,6]],[[25,34,49,4],[38,47,48,0]]],
  15:[[[12,18,52,2],[34,41,52,6],[18,25,49,0],[27,34,49,4]],[[27,33,51,0],[45,51,51,2],[20,26,48,4],[36,44,48,6]],[[13,23,50,4],[26,33,54,0]]]
}
// Independent attachments, clipped to their outlined silhouettes. The final three
// arguments are the pivot point and rotational travel (radians).
const parts={
 1:[[[11,4,53,25,33,25,.15]],[[13,4,54,28,35,28,.16]],[[11,3,55,24,34,24,.17]]],
 2:[[[4,28,20,50,18,29,.16],[44,28,60,50,45,29,-.16]],[[10,24,28,41,27,23,.19],[9,43,20,55,20,49,.12]],[[6,29,21,50,20,29,.16],[43,29,58,50,44,29,-.16]]],
 3:[[[23,39,40,46,31,39,.12]],[[7,35,15,43,15,40,.23]],[[25,36,37,46,31,36,.16]]],
 4:[[],[[12,35,18,43,18,42,.27]],[[28,34,36,44,32,35,.23]]],
 5:[[[5,34,20,46,20,39,.12],[39,34,51,44,39,39,-.12],[51,37,58,53,51,51,.16]],[[8,42,22,54,22,51,.13],[8,28,28,41,28,37,.1]],[[6,33,22,45,22,39,.12],[39,33,53,43,39,39,-.1],[51,40,58,54,51,52,.14]]],
 6:[[[5,44,23,59,21,47,.14],[41,44,58,59,42,47,.14]],[[36,43,58,59,36,48,.16]],[[7,44,20,56,20,48,.14],[44,44,58,56,44,48,.14]]],
 7:[[[9,37,20,52,20,37,.18],[43,37,54,52,43,37,-.18]],[[9,39,31,54,31,39,.15]],[[10,36,22,52,22,36,.18],[42,36,54,52,42,36,-.18]]],
 8:[[],[],[]],
 9:[[[8,40,23,55,22,40,.21],[36,40,47,54,36,40,-.2],[47,34,57,53,47,52,.15]],[[7,25,26,55,22,50,.075],[21,39,36,51,36,42,.09]],[[20,36,31,47,29,36,.16],[39,36,52,49,39,36,-.16]]],
 10:[[[5,24,15,43,15,34,.17],[34,24,45,43,34,34,-.17],[42,33,59,53,44,52,.16],[13,49,20,58,19,49,.21],[29,49,37,58,30,49,-.21]],
 [[6,33,22,53,15,52,.20],[29,27,43,44,43,35,.16],[34,51,43,58,41,51,.25]],
 [[5,25,15,43,15,34,.17],[33,24,44,42,34,34,-.17],[42,33,59,53,44,52,.16]]],
 11:[[[24,4,41,22,32,22,.13]],[[27,6,44,22,36,22,.14]],[[21,4,41,22,32,22,.13]]],
 12:[[[38,19,55,51,39,50,.14]],[[6,17,29,39,25,38,.12]],[[9,20,29,53,29,49,.11]]],
 13:[[[8,32,20,51,20,32,.21],[43,32,55,51,43,32,-.21]],[[8,35,31,53,31,35,.16]],[[9,32,20,52,20,32,.2],[43,32,55,52,43,32,-.2]]],
 14:[[[43,38,54,53,43,39,.17]],[[5,30,21,51,21,34,.16]],[[10,39,29,58,29,42,.17]]],
 15:[[[6,35,18,46,18,39,.19],[33,35,44,45,33,39,-.19],[45,27,57,48,45,48,.13]],[[5,27,17,52,16,51,.12],[18,31,36,43,36,38,.12]],[[6,34,20,46,20,39,.17],[36,34,48,44,36,39,-.17],[46,25,59,48,47,47,.09]]]
}
const prepared=new Map()
const idx=(x,y)=>y*64+x
function build(id,v){
  const key=id*3+v
  if(prepared.has(key))return prepared.get(key)
  const src=pose(id,v),owners=new Int16Array(4096)
  // Clear the enclosed spaces between the dragons' wings and tails.
  for(let i=0;i<src.length;i++){
    if(!src[i])continue
    const x=i%64,y=i>>6
    if((id===5&&v!==1&&x>40&&y>40&&y<50)||(id===15&&v!==1&&x>39&&y>=39&&y<46)||(id===4&&v===1&&x>22&&x<32&&y>=49)){
      const n=parseInt(src[i].slice(1),16),r=n>>16,g=n>>8&255,b=n&255
      if(r>186&&r-g>=0&&r-g<25&&g-b>6&&g-b<36)src[i]=null
    }
  }
  const legs=paws[id]?.[v]||[],addons=parts[id][v]
  for(const [i,[a,b,top]] of legs.entries())for(let y=top;y<=59;y++)for(let x=a;x<=b;x++)owners[idx(x,y)]=i+1
  for(const [i,[a,t,b,l]] of addons.entries())for(let y=t;y<=l;y++)for(let x=a;x<=b;x++)owners[idx(x,y)]=10+i
  const model={src,owners,legs,addons}
  prepared.set(key,model)
  return model
}
const pulse=[0,1,1,1,0,-1,-1,-1],rise=[0,0,-1,-1,-1,0,0,0]
const tread=[3,1,0,-2,-3,-2,1,3],arc=[0,0,0,0,0,2,3,2]
const lights=['#fff6bd','#fffde5','#ffffff']
// Genesis flight uses the original resting cel. Shoulders, wrists and tips
// lead one another through an eight-pose cycle, mirrored about the body.
const wings={
  5:[73,'281934','426b27','89bf2d','d4ed55','fff5a6'],
  7:[44,'271334','153e78','008fbd','62dcd9','ffd343'],
  9:[55,'401537','be2044','fa5438','ffad39','fff48d'],
  13:[65,'251638','483182','7755aa','ae91ed','73f1eb'],
  15:[80,'23183e','4153ab','6499ee','9aeaff','ecffff']
}
export const flying=id=>Object.hasOwn(wings,id)
export const cadence=(id,action)=>action==='walk'&&flying(id)?wings[id][0]:timing[action]
export const flightStep=(level,moving,dt)=>Math.min(1,Math.max(0,level+dt*(moving?5:-3.8)))
export const altitude=h=>h*h*(3-2*h)
function flight(id,v,f){
  const {src,addons,owners}=build(id,v),out=Array(4096).fill(null)
  const colors=wings[id].slice(1).map(c=>'#'+c)
  const side=v===1,dragon=id===5||id===15,center=id===5?29:id===15?27:id===9?30:32
  const bodyY=[0,1,1,0,-1,-2,-2,-1][f]
  const put=(x,y,c)=>{if(x>0&&x<63&&y>0&&y<63)out[idx(x,y)]=c}
  // Integer scanlines keep the feather edges and membrane ribs crisp.
  function polygon(points,color){
    const ys=points.map(p=>p[1])
    for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
      const xs=[]
      for(let i=0;i<points.length;i++){
        const [a,b]=points[i],[c,d]=points[(i+1)%points.length]
        if((b<=y&&d>y)||(d<=y&&b>y))xs.push(Math.round(a+(c-a)*(y-b)/(d-b)))
      }
      xs.sort((a,b)=>a-b)
      for(let j=0;j+1<xs.length;j+=2)for(let x=xs[j];x<=xs[j+1];x++)put(x,y,colors[color])
    }
  }
  function wing(sign,far=false){
    const root=side?(far?40:32):center+sign*(dragon?9:10)
    const y=bodyY+(id===13?35:39)-(far?4:0)
    const reach=(side?26:Math.min(21,sign===1?61-root:root-2))*(far?.8:1)
    const wrist=[-13,-12,-7,2,7,5,-2,-9][f],tip=[-18,-21,-16,0,13,16,5,-8][f]
    const span=[.72,.86,1,1,.87,.64,.59,.61][f]
    const pt=(u,d=0)=>[Math.round(root+sign*reach*span*u),Math.round(y+(u<.52?wrist*u/.52:wrist+(tip-wrist)*(u-.52)/.48)+d)]
    const poly=(c,...pts)=>polygon(pts.map(p=>pt(...p)),c)
    const shade=far?1:2
    if(dragon){
      poly(0,[-.10,1],[.39,-2],[.53,-3],[.65,-1],[1,1],[.96,11],[.79,8],[.65,12],[.48,9],[.28,12],[0,6])
      poly(shade,[0,1],[.43,-1],[.55,-1],[.94,2],[.92,8],[.77,6],[.64,10],[.48,7],[.28,10],[0,5])
      for(const u of [.28,.65,.94])poly(1,[.49,0],[u,11],[u-.09,9])
      poly(3,[0,0],[.47,-1],[.93,2],[.52,2],[0,3])
      poly(4,[.41,0],[.52,-2],[.59,1],[.47,2])
    }else{
      for(let k=3;k>=0;k--){
        const u=1-.11*k,d=k*3
        poly(0,[-.07,2],[.46,d-2],[u,d-1],[u-.04,d+3],[.45,d+5],[0,8])
        poly(k===0?3:shade,[0,3],[.46,d],[u-.06,d],[u-.14,d+2],[.39,d+4],[.02,6])
      }
      poly(1,[0,0],[.44,-2],[.66,1],[.5,6],[.34,5],[.26,8],[0,6])
      poly(far?2:4,[0,1],[.44,0],[.59,1],[.41,4],[.31,3],[.19,6],[0,4])
    }
  }
  if(side)wing(-1,true)
  if(!side&&v===0){wing(-1);wing(1)}
  for(let n=0;n<src.length;n++)if(src[n]){
    const x=n%64,y=n>>6,part=owners[n]-10
    const folded=part>=0&&(side?part===(addons.length-1):part<2)
    if(folded&&!side&&Math.abs(x-center)>12&&y>=34&&y<=(dragon?46:52))continue
    if(side&&folded&&y>=37&&x<19&&id!==9)continue
    if(side&&!dragon&&id!==9&&x<21&&y>=36&&y<54)continue
    if(!dragon&&y>55)continue
    if(!side&&!dragon&&id!==9&&y>36&&Math.abs(x-center)>13)continue
    // Tuck the toes into the belly while preserving the uncompressed tail.
    const feet=owners[n]>0&&owners[n]<10
    const tuck=feet||dragon&&y>49&&x>=(side?20:12)&&x<=(side?48:39)
    put(x,y+bodyY-(tuck?Math.max(0,Math.floor((y-49)*.55)):0),src[n])
  }
  if(side)wing(-1)
  if(v===2){wing(-1);wing(1)}
  return connectedBody(out)
}
export function pixels(id,face,action,frame){
  const v=faces.indexOf(face),side=v===1,walk=action==='walk',f=frame&7
  if(walk&&flying(id))return flight(id,v,f)
  const {src,owners,legs,addons}=build(id,v),g=Array(4096).fill(null)
  const bird=[7,9,13].includes(id),bounce=id===1||id===2||id===11
  const wave=pulse[f]
  let dy=walk?[0,-1,-1,0,0,-1,-1,0][f]:rise[f]
  if(bounce&&walk)dy=[0,0,-2,-4,-4,-3,-1,0][f]
  if(id===10&&walk)dy=[0,-1,-2,-1,0,-1,-2,-1][f]
  if(id===11&&!walk)dy=-1-wave
  const dx=walk&&id===6?wave:0
  function put(x,y,c){
    if(c&&x>0&&x<63&&y>0&&y<63)g[idx(x,y)]=c
  }
  // One independent footfall every two frames. Stance feet stay planted.
  function leg(i){
    const [a,b,top,phase]=legs[i],p=(f+phase)&7
    const foot=walk&&!bounce
    const reach=foot&&side?Math.round(tread[p]*(bird?.6:id===4||id===12||id===14?1:.75)):0
    const height=bounce&&walk||id===11?dy:foot?-arc[p]+(side?0:Math.round(tread[p]*.42)):0
    const bend=foot&&side&&arc[p]?(phase===2||phase===6?1:-1):0
    let prevOffset=0
    for(let y=top+dy;y<=58+height;y++){
      const t=(y-top-dy)/(58+height-top-dy)
      const row=Math.min(58,top+Math.round(t*(58-top)))
      const offset=Math.round(reach*t+bend*Math.sin(Math.PI*t))
      for(let x=a;x<=b;x++){
        const n=idx(x,row)
        if(owners[n]===i+1&&src[n]){
          put(x+dx+offset,y,src[n])
          if(Math.abs(offset-prevOffset)>1)put(x+dx+Math.round((offset+prevOffset)/2),y,src[n])
        }
      }
      prevOffset=offset
    }
  }
  legs.forEach((_,i)=>leg(i))
  for(let i=0;i<4096;i++)if(src[i]&&!owners[i])put((i&63)+dx,(i>>6)+dy,src[i])
  // Each wing, ear, crest, claw, fin and tail is a separate rigid pixel layer.
  for(let i=0;i<addons.length;i++){
    const [a,t,b,l,x0,y0,amount]=addons[i]
    const swing=[0,.65,1,.68,.14,-.68,-1,-.6][(f+(id===6&&i===1?4:i))&7]
    const angle=swing*amount*(walk?(bird?1.45:1):.52)
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const thrust=walk&&id===10&&t>=49?((i%2?1:-1)*wave):0
    for(let y=t-5;y<=l+5;y++)for(let x=a-5;x<=b+5;x++){
      const u=Math.round((x-x0)*cos+(y-y0)*sin+x0),z=Math.round(-(x-x0)*sin+(y-y0)*cos+y0)
      if(u<a||u>b||z<t||z>l)continue
      const n=idx(u,z)
      if(owners[n]!==10+i||!src[n])continue
      put(x+dx+thrust,y+dy,src[n])
    }
    // Keep the seam of the joint tucked under the body.
    for(let y=t;y<=l;y++)for(let x=a;x<=b;x++){
      const n=idx(x,y),j=idx(x+dx,y+dy)
      if(owners[n]===10+i&&src[n]&&!g[j]&&
          [1,-1,64,-64,2,-2,128,-128].some(k=>owners[n+k]!==10+i&&src[n+k]))put(x+dx,y+dy,src[n])
    }
  }
  if(!walk&&f===6&&v!==2){
    const eye=eyes[id][v].slice(),r=eye.pop(),y=eye.pop()
    for(const x of eye){
      // Short closed lid in the local cheek colour.
      const skins=['','#95d824','#ffedcf','#d98443','#eb9958','#85c735','#fd942d','#ffda2c','#85dfae','#ffb13d','#6784d8','#f7f6ff','#f9faff','#fff5d9','#6971aa','#92e6ff']
      const skin=skins[id]
      for(let j=-r-1;j<=r+1;j++)for(let k=-r;k<=r;k++)if(g[idx(x+k,y+j+dy)])put(x+k,y+j+dy,(j===(Math.abs(k)===r?0:1))?'#2a1537':skin)
    }
  }
  if([4,5,8,9,10,11,14,15].includes(id)&&!walk&&(f===2||f===3)){
    const candidates=[]
    for(let i=0;i<g.length;i++)if(g[i]&&(i>>6)<25)candidates.push(i)
    const q=candidates[Math.floor(candidates.length*.26)]
    if(q)for(const o of (f===2?[0]:[0,1,-1,-64,64]))if(g[q+o])g[q+o]=lights[id%3]
  }
  return connectedBody(g)
}
function connectedBody(g){
  // Trim isolated flecks at the edges of moving plumes. Keep the connected silhouette.
  const connected=new Uint8Array(4096),stack=[],group=[]
  let main=[]
  for(let j=0;j<g.length;j++)if(g[j]&&!connected[j]){
    stack.push(j);group.length=0;connected[j]=1
    while(stack.length){
      const n=stack.pop()
      group.push(n)
      for(const d of [1,-1,64,-64,63,-63,65,-65]){
        if(!connected[n+d]&&g[n+d]){stack.push(n+d);connected[n+d]=1}
      }
    }
    if(group.length>main.length)main=group.slice()
  }
  const clean=Array(4096).fill(null)
  for(const n of main)clean[n]=g[n]
  return clean
}
// The NFT portrait and each of the six strips are separate, flat assets.
// Editor uses the very same atlas as the motion inspector.
export function study(id){
  const art={}
  for(const face of faces)for(const name of actions){
    const c=document.createElement('canvas');c.width=cell*8;c.height=cell
    const ctx=c.getContext('2d')
    for(let f=0;f<8;f++){
      pixels(id,face,name,f).forEach((color,i)=>{
        if(!color)return
        ctx.fillStyle=color
        ctx.fillRect(f*cell+i%cell,Math.floor(i/cell),1,1)
      })
      if(f===0&&name==='idle'){
        const view=document.createElement('canvas')
        view.width=view.height=cell
        view.getContext('2d').drawImage(c,0,0)
        art[face]=view.toDataURL()
      }
    }
    art[face+'-'+name]=c.toDataURL()
  }
  return art
}
export async function decodeMotion(art){
  const result={}
  await Promise.all(faces.flatMap(face=>actions.map(async name=>{
    const k=face+'-'+name,img=new Image()
    img.src=art[k]||art[face]
    await img.decode()
    const n=art[k]?8:1
    if(n>1&&img.naturalWidth!==n*img.naturalHeight)throw Error('Use eight square frames for '+k+'.')
    result[k]={img,n,w:img.naturalWidth/n,h:img.naturalHeight}
  })))
  return result
}
export function drawPose(ctx,atlas,face,action,f,x,y,size){
  const a=atlas[face+'-'+action]
  const w=Math.round(size*a.w/Math.max(a.w,a.h)),h=Math.round(size*a.h/Math.max(a.w,a.h))
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(a.img,(f%a.n)*a.w,0,a.w,a.h,Math.round(x+(size-w)/2),Math.round(y+(size-h)/2),w,h)
}
