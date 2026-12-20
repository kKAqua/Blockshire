// Gaia Dragon · independent motion study. All feet stay on the body cel.
import {pixels} from '../../pet-motion.mjs?v=flight1'
export const duration=6
export const views=['front','side','back']
const idle=views.map(v=>pixels(5,v,'idle',0))
const blink=views.map(v=>pixels(5,v,'idle',6))
const round=Math.round, PI=Math.PI, tau=PI*2
const mix=(a,b,t)=>a+(b-a)*t
const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
const add=([x,y],a,b)=>[x+a,y+b]
function smooth(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
// Poses are in body space, in native pixels. Wrist, wingtip, three membrane
// fingers. The wrist reverses first, leaving the tip behind on the return.
const poses=[
 [31,-39,  52,-58, 53,-34, 43,-13, 28, 1],
 [34,-34,  59,-53, 58,-27, 46, -8, 29, 5],
 [39,-23,  68,-39, 62,-12, 48,  3, 30,10],
 [41,-10,  73,-14, 61,  8, 46, 15, 28,16],
 [40, -1,  72,  8, 57, 23, 41, 23, 27,19],
 [38,  8,  64, 30, 47, 35, 34, 30, 23,22],
 [33, 15,  52, 41, 35, 37, 26, 35, 18,24],
 [30, 16,  45, 46, 29, 40, 22, 35, 17,23],
 [30, 12,  42, 44, 28, 37, 22, 31, 17,21],
 [31,  2,  46, 38, 32, 31, 25, 26, 19,17],
 [32, -9,  53, 27, 41, 23, 31, 18, 22,13],
 [33,-18,  62,  8, 50, 10, 38, 11, 25,10],
 [33,-25,  64,-12, 54, -3, 42,  4, 26, 7],
 [31,-32,  59,-33, 53,-16, 42, -4, 27, 4],
 [29,-37,  53,-49, 51,-27, 41,-10, 27, 2],
 [29,-39,  50,-56, 51,-33, 41,-13, 27, 1],
]
const folded=[16,-5,23,6,20,5,16,7,12,5]
const stretch=[30,-13,57,-2,46,7,34,11,23,13]
function cycle(phase){
  const q=phase*poses.length,i=Math.floor(q),t=q-i
  const [a,b,c,d]=[-1,0,1,2].map(k=>poses[(i+k+poses.length)%poses.length])
  return b.map((v,j)=>v+.5*t*((c[j]-a[j])+t*(2*a[j]-5*v+4*c[j]-d[j]+t*(3*(v-c[j])+d[j]-a[j]))))
}
const between=(a,b,t)=>a.map((n,i)=>mix(n,b[i],t))
export function poseAt(time,continuous=false){
  const t=continuous?1.68+(time%0.84):((time%duration)+duration)%duration
  const phase=(t/0.84)%1
  const unfold=smooth(.32,.64,t)*(1-smooth(5.28,5.72,t))
  const raise=smooth(.52,.84,t)*(1-smooth(5.04,5.43,t))
  const full=smooth(.83,1.32,t)*(1-smooth(4.7,5.41,t))
  const air=smooth(.85,1.17,t)*(1-smooth(4.79,5.36,t))
  const beat=-Math.cos(tau*(phase-.075))
  const lift=Math.max(0,round(air*35+beat*4*full+1.2*air*Math.sin(tau*phase*2)))
  const shape=between(between(folded,stretch,unfold),cycle(Math.min(5.04,Math.max(.84,t))/.84%1),raise)
  const open=smooth(.3,.67,t)*(1-smooth(5.26,5.74,t))
  const drop=round(3*smooth(.89,1.15,t)*(1-smooth(4.93,5.32,t)))
  return {t,phase,lift,shape,open,air,beat,full,drop}
}
const ink='#21152d'
function line(ctx,color,a,b,width=1){
  let [x,y]=a.map(round),[xx,yy]=b.map(round)
  const dx=Math.abs(xx-x),dy=-Math.abs(yy-y),sx=x<xx?1:-1,sy=y<yy?1:-1
  let e=dx+dy
  ctx.fillStyle=color
  const k=width>>1
  while(true){
    ctx.fillRect(x-k,y-k,width,width)
    if(x===xx&&y===yy)break
    const d=2*e
    if(d>=dy){e+=dy;x+=sx}
    if(d<=dx){e+=dx;y+=sy}
  }
}
function path(ctx,color,list,width=1){
  for(let i=1;i<list.length;i++)line(ctx,color,list[i-1],list[i],width)
}
function poly(ctx,color,pts){
  const ys=pts.map(p=>p[1]),end=Math.max(...ys)
  ctx.fillStyle=color
  for(let y=Math.ceil(Math.min(...ys));y<end;y++){
    const xs=[]
    for(let i=0;i<pts.length;i++){
      const [a,b]=pts[i],[c,d]=pts[(i+1)%pts.length]
      if((b<=y&&d>y)||(d<=y&&b>y))xs.push(round(a+(y-b)*(c-a)/(d-b)))
    }
    xs.sort((a,b)=>a-b)
    for(let j=0;j+1<xs.length;j+=2)ctx.fillRect(xs[j],y,xs[j+1]-xs[j]+1,1)
  }
}
function bend(a,b,offsetX,offsetY,n=10){
  return Array.from({length:n+1},(_,i)=>{
    const u=i/n,k=4*u*(1-u)
    return add(lerp(a,b,u),k*offsetX,k*offsetY)
  })
}
const light=['#274335','#35713a','#5f9b29','#91bc22','#bad631','#daef5d','#fcf6a8']
const shade=['#222a34','#264737','#356d3e','#468632','#719e2b','#9bbf38','#daf27f']
function wing(ctx,state,far,back){
  const {shape,open,phase}=state
  const [wx,wy,tx,ty,cx,cy,bx,by,ax,ay]=shape
  const rim=far?shade:light
  const H=[7,1],W=[wx,wy],T=[tx,ty]
  const digits=[T,[cx,cy],[bx,by],[ax,ay],[8,7]]
  const flex=Math.sin(tau*phase)
  const elbow=bend(H,W,open*(1.3+flex),-open*(4+flex))
  const leading=bend(W,T,open*(1.8-flex),-open*(3-flex*2))
  const edge=elbow.concat(leading.slice(1))
  const ribs=digits.map((p,j)=>j?bend(W,p,open*(1-j*.6),open*1.7):leading)
  const scallops=[]
  for(let i=0;i<4;i++){
    const a=digits[i],b=digits[i+1],m=lerp(a,b,.5)
    const depth=lerp(m,W,.15+.065*open)
    scallops.push(bend(a,b,depth[0]-m[0],depth[1]-m[1]))
  }
  const outline=[...edge,...scallops.flat(),H]
  poly(ctx,ink,outline)
  // Translucent-looking membrane facets, shaded at the root and distal edge.
  for(let i=0;i<4;i++){
    const arc=scallops[i]
    const panel=[...ribs[i],...arc,...ribs[i+1].slice().reverse()]
    const tone=(back?3:4)-(i===3?1:0)
    poly(ctx,rim[tone],panel)
    const along=(u,k)=>lerp(W,arc[u],k)
    poly(ctx,rim[tone-1],[W,along(0,1),...arc,along(10,.22),along(8,.82),along(4,.86),along(1,.75)])
    const sheen=.16*open*(1+flex)
    poly(ctx,rim[tone+1],[along(1,.16),along(2,.56+sheen),along(4,.67+sheen),along(5,.52+sheen),along(7,.58+sheen),along(8,.47+sheen)])
    poly(ctx,rim[2],[W,along(0,.31),along(4,.19),along(8,.34),along(10,.33)])
  }
  poly(ctx,rim[1],[...elbow,...ribs[4]])
  for(let i=1;i<4;i++){
    const r=ribs[i]
    path(ctx,rim[1],r,2)
    path(ctx,rim[3],r.slice(0,9))
    path(ctx,rim[5],r.slice(3,7))
  }
  path(ctx,ink,outline,open>.31?2:1)
  path(ctx,rim[0],edge.slice(0,-2).map(([x,y])=>[x,y+1]),open>.45?4:2)
  path(ctx,rim[2],edge.slice(0,-2),open>.45?3:1)
  path(ctx,rim[5],edge.slice(2,-2))
  path(ctx,rim[6],edge.slice(7,13))
  path(ctx,ink,edge.map(([x,y])=>[x,y-(open>.45?2:1)]))
  // A one-pixel taper keeps the extended tip sharp.
  path(ctx,rim[4],edge.slice(-5,-1))
  path(ctx,ink,edge.slice(-2))
  // The thumb hook echoes Gaia's horns. The fingers finish in little dark tips.
  if(open>.45){
    for(let i=4;i<=8;i+=2){
      const a=elbow[i]
      const b=elbow[i+1]
      poly(ctx,rim[2],[add(a,0,1),add(b,0,1),add(a,-1,4)])
      line(ctx,rim[4],add(a,0,1),add(a,0,2))
    }
    const A=add(W,-1,1),B=add(W,1,-5*open),C=add(W,3,-6*open)
    path(ctx,ink,[A,B,C],3)
    path(ctx,'#cf7727',[A,B,C])
    path(ctx,'#ffdf72',[add(A,1,0),add(B,1,0)])
    line(ctx,'#ffedb5',B,C)
    for(const p of digits.slice(1,4))line(ctx,ink,p,add(p,0,1))
  }
}
const masks=[
  // Native outline of the neck, torso and tail at each height of the folded wing.
  [[33,17,40],[34,18,40],[35,19,39],[36,20,38],[37,21,37],[38,21,37],[39,21,37],[40,21,37],[41,20,38],[42,20,38],[43,20,38],[44,19,39],[45,18,40],[46,16,42]],
  [[28,27],[29,26],[30,26],[31,26],[32,27],[33,28],[34,28],[35,29],[36,29],[37,29],[38,29],[39,29],[40,28],[41,26],[42,24]],
  [[31,20,42],[32,21,41],[33,22,40],[34,22,40],[35,22,40],[36,22,40],[37,23,39],[38,23,39],[39,23,39],[40,22,40],[41,21,41],[42,20,42],[43,19,43],[44,18,43]]
]
const bodies=idle.map((frame,v)=>{
  const data=frame.slice()
  for(const [y,l,r] of masks[v]){
    for(let x=0;x<64;x++){
      if(v===1 ? x<l&&!(x<18&&y>=41) : x<l||x>r&&x<(v===0?51:52))data[y*64+x]=null
    }
    if(y>34&&y<43){
      data[y*64+l]=ink
      if(r)data[y*64+r]=ink
    }
  }
  return data
})
// Three lift-off poses, played backwards on landing. Keep the hip anchored,
// turn the knee in under the belly and let the toes hang below the hock.
// No part of the pose is driven by wing phase.
const legInk={k:'#1b0c1f',s:'#225a3e',g:'#2d7640',m:'#468c34',l:'#599328',
  h:'#68a926',p:'#80bc1f',t:'#97cf1c',a:'#e0a668',c:'#fce8b9',b:'#bb7a5d',
  w:'#7e954d',u:'#f8cb77',r:'#d68c5f',d:'#95584d',j:'#f7d9a0'}
function flightLegs(body,v,drop){
  if(!drop)return body
  const cel=body.slice()
  function paint(x,y,rows,reverse=false){
    for(const row of rows){
      for(let i=0;i<row.length;i++){
        if(row[i]!=='.')cel[64*y+x+(reverse?-i:i)]=legInk[row[i]]
      }
      y++
    }
  }
  function clear(x,y,w,h){
    for(let i=y;i<y+h;i++)cel.fill(null,64*i+x,64*i+x+w)
  }
  function restore(x,y,end){
    for(let i=x;i<=end;i++)cel[y*64+i]=body[y*64+i]
  }
  // Columns show release, flexion and the held pose. Dots reveal the layer below.
  function key(rows){return rows.map(row=>row[drop-1])}
  if(v===0){
    // Front. Reveal the tail root as the far thigh leaves its standing pose.
    clear(16,44,28,14)
    paint(40,48,['kkk','ggsk','mlmg','lmml','lwwb','abrr','rdbb','kkkk'])
    const rear=key([
      [''               , ''               , ''],
      [''               , ''               , ''],
      ['..kk'           , ''               , ''],
      ['..kmg'          , '...kk'          , ''],
      ['.kmhlgk'        , '...kmgk'        , '....kk'],
      ['.kmlhlgk'       , '..kmlmgk'       , '...kgmgk'],
      ['.kmlhlgk'       , '..kmlhmgk'      , '...kglmk'],
      ['.kmlhmgk'       , '..kglhmgk'      , '...kglmgk'],
      ['..kglmgk'       , '...kgmlmgk'     , '....kgmlgk'],
      ['..kgmlgk'       , '...kgmlmgk'     , '.....kgmlgk'],
      ['..kghmgk'       , '....kmlmgk'     , '.....kgmlmgk'],
      ['..kmlhgk'       , '....kgmlgk'     , '......kglmgsk'],
      ['..kbajbk'       , '.....kmlhgk'    , '......kmlhmgk'],
      ['...kkkk'        , '.....kbajbk'    , '.......kmlmgk'],
      [''               , '......kkkk'     , '.......kgbabk'],
      [''               , ''               , '........kkkk']
    ])
    paint(16,44,rear)
    paint(43,44,rear,true)
    // The elbows stay fixed. The wrists relax inwards while the visible
    // part of each claw shortens to its tip. Keep the standing reach.
    for(let y=44;y<=50;y++)restore(20,y,39)
    for(let y=51;y<=55;y++)restore(28,y,31)
    paint(39,53,['k','k','k'])
    const paw=key([
      ['kghhhhlk', 'kghhhhlk', 'kghhhhlk'],
      ['kmlhhhlk', 'kmlhphlk', 'kmlhphlk'],
      ['.klhphwk', '.klhphmk', '.kmhplmk'],
      ['.kwjucak', '.kmhuwak', '.kmluhwk'],
      ['.kacabjk', '.kjacak',  '..kcbjk'],
      ['..kkkkk',  '..kkkk',   '...kkk']
    ])
    paint(20,51,paw)
    paint(39,51,paw,true)
  }else if(v===1){
    // Side. The thigh rotates forward, the hock folds back, then the small
    // paw turns down. Reveal the tail and belly behind this shorter haunch.
    clear(22,44,14,13)
    paint(22,44,['..kkmgmlhhhppp','..ksgmllhhphhp','..kmllhhlshphl',
      'kkgmllllmgsghh','ksmllllmgsskkk','hmlllllmgsskkk',
      'lhhllllmgsskkk','mmllmggsskkkkk','gmmwwwbkkk',
      'wrrrbkk','rbddkk','ddkk','k'])
    const near=key([
      ['.kkgmlhhpp'     , '..kgmlhhpp'     , '...gmlhhpp'],
      ['..klhpplmhp'    , '...kmlhhppl'    , '....gmhhppp'],
      ['..khpttphsk'    , '...klhpptphk'   , '....klhpptphk'],
      ['..khppttpplk'   , '...klhptttphk'  , '....kmhptttphk'],
      ['..klhpptpphk'   , '...kmhppppphk'  , '.....klhpppphk'],
      ['..kmhpppphlk'   , '...kglhppphlk'  , '.....kmhppphlk'],
      ['..kmhhhhhmgk'   , '....kmhhhhlgk'  , '......kmhhlmgk'],
      ['...kmlhlmgk'    , '....kgmlmlgk'   , '.....kgmllmgk'],
      ['...kgmmmgk'     , '....kgmmmgk'    , '....kgmlmgsk'],
      ['...kgmlhgk'     , '....kmlhmgk'    , '....kmlhmgk'],
      ['...kmlhhmwk'    , '....kmlhhgk'    , '....kmlhmgk'],
      ['....klhlucak'   , '.....khlhmwk'   , '.....kmlhlgk'],
      ['....kgmhabak'   , '.....kmlhuak'   , '......kmlhlgk'],
      ['.....kkkkkk'    , '......kgmajbk'  , '.......kgmhwk'],
      [''               , '.......kkkkk'   , '........kgaak'],
      [''               , ''               , '.........kkk']
    ])
    paint(22,44,near)
    // The far paw sits higher in shadow. Angle the near wrist forward,
    // then turn the toes back towards the chest as the forefoot unloads.
    clear(36,51,12,6)
    const far=key([
      ['ksgsk',  'ksgsk',  'ksgsk'],
      ['ksmgsk', 'ksmgsk', 'ksmgk'],
      ['kgmlgk', 'kgmlgk', 'kglmk'],
      ['kgmbak', 'kgmbk',  'kgbak'],
      ['.kbbdk', '.kbbk',  '.kkk'],
      ['..kkk',  '..kk',   '']
    ])
    const paw=key([
      ['klhhhmk',   'klhhhmk',   'klhhhmk'],
      ['kmhhphk',   '.kmhhplk',  '.kmlhphk'],
      ['.klhphwk',  '.klhphmk',  '.kmlhphlk'],
      ['.kmhwuack', '.kmhhuwk',  '.kmlhwk'],
      ['..kbjacbk', '..kajcak',  '.kcawk'],
      ['...kkkkk',  '...kkkk',   '..kkk']
    ])
    paint(42,51,far)
    paint(36,51,paw)
  }else{
    // Back. Paint behind the tail so its curve stays intact in every pose.
    clear(16,44,32,17)
    const rear=key([
      ['...ksmppphl'    , '...ksmppphl'    , '...ksmppphl'],
      ['..kmlpppphl'    , '...kmlppphl'    , '...kgmlhphl'],
      ['..klhptphhl'    , '...klhppphl'    , '....kmlhphl'],
      ['..khpttpphl'    , '...klhppphl'    , '....kmlhphl'],
      ['..klhpppphl'    , '...kmhppphl'    , '....kmlhphl'],
      ['..klhhppphm'    , '...kmhhpphm'    , '....kgmlhhm'],
      ['..kmlhhhhlg'    , '...kgmlhhlg'    , '....kmlhlg'],
      ['..kgmllhlmg'    , '....kmlhlmg'    , '.....kgmlmg'],
      ['...kmlhhmgsk'   , '....kgmlhmgk'   , '......kmlhmgk'],
      ['...kmlhlmgsk'   , '.....kmlhmgk'   , '......kmlhmgk'],
      ['...kgmlhmgsk'   , '.....kmlhlgsk'  , '......kgmlmgsk'],
      ['...kglllmggk'   , '......kmlhlgsk' , '.......kmlhlgsk'],
      ['...kgmlmmgsk'   , '......kmlhmgsk' , '.......kgmlhlgk'],
      ['....kgggssk'    , '......kglmggsk' , '.......kgmlhgsk'],
      ['.....kkkkk'     , '.......kgmgsk'  , '........kmlmgsk'],
      [''               , '........kkkk'   , '........kglmgsk'],
      [''               , ''               , '.........kkkkk']
    ])
    paint(16,44,rear)
    paint(47,44,rear,true)
    const tail=[24,24,24,24,23,22,22,23,24,25,26,27,30,32]
    tail.forEach((x,i)=>restore(x,44+i,47))
  }
  return cel
}
const airCels=bodies.map((body,v)=>[0,1,2,3].map(n=>flightLegs(body,v,n)))
function dragon(ctx,state,view){
  const {open,lift,t}=state,v=views.indexOf(view),side=v===1,back=v===2
  const x=side?84:80,y=98-lift
  const blinkNow=(t>.13&&t<.22)||(t>3.23&&t<3.32)||(t>5.78&&t<5.9)
  const body=open>.025?airCels[v][state.drop]:idle[v]
  function flap(sign,far=false){
    if(open<=.025)return
    ctx.save()
    ctx.translate(x+(side?(far?18:8):0),y+(side&&far?-3:0))
    ctx.scale(sign,1)
    if(side)ctx.transform(far ? .68 : 1,0,far ? -.05 : .11,far ? .92 : 1,0,0)
    wing(ctx,state,far,back)
    ctx.restore()
  }
  if(side)flap(-1,true)
  else if(!back){flap(-1);flap(1)}
  const X=x-[29,32,31][v],Y=y-[39,40,38][v]
  for(let i=0;i<4096;i++){
    const c=blinkNow&&(i>>6)<32?blink[v][i]:body[i]
    if(c){ctx.fillStyle=c;ctx.fillRect(X+i%64,Y+(i>>6),1,1)}
  }
  if(side)flap(-1)
  else if(back){flap(-1);flap(1)}
}
// A fixed-pitch meadow. Only the halo, wind specks and contact shadow move.
function meadow(ctx){
  let seed=5
  const rand=n=>{seed=seed*16807%2147483647;return Math.floor(seed*n/2147483647)}
  function box(c,x,y,w,h){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  const blues=['#5a97c8','#65a4ce','#70b2d5','#7cc0db','#8ccde0','#9ed8e0','#b3e3df','#caeddc','#dff1d7']
  blues.forEach((c,i)=>box(c,0,i*11,160,11))
  function pill(c,x,y,w,h){
    for(let j=-h;j<=h;j++){
      const r=round(w*Math.sqrt(1-(j/(h+.2))**2))
      box(c,x-r,y+j,r*2+1,1)
    }
  }
  function cloud(x,y,z){
    for(const [dx,dy,w,h] of [[0,0,32,2],[-13,-4,15,5],[1,-6,13,9],[11,-5,9,6],[19,-2,6,3]]){
      const l=round(x+dx*z),b=round(y+dy*z),s=round(w*z),a=round(h*z)
      pill('#b1dbeb',l,b,s,a)
      pill('#e8f5ef',l-1,b-2,s-1,a-1)
      if(h>3)pill('#fff7df',l-2,b-3,s-3,a-2)
    }
    box('#d5efef',x-17,y+4,22,1);box('#d5efef',x+12,y+3,8,1)
  }
  cloud(138,30,.82);cloud(9,44,1.24);cloud(159,70,1.5);cloud(28,16,.44)
  for(let i=0;i<14;i++)box('#c3e8ea',rand(165)-5,48+rand(30),3+rand(13),1)
  const ridge=(pts,base,bright)=>{
    poly(ctx,base,[...pts,[160,120],[0,120]])
    for(let i=1;i<pts.length-1;i++){
      const [x,y]=pts[i]
      if(y>=pts[i-1][1])continue
      const a=pts[i-1]
      poly(ctx,bright,[a,[x,y],[x-2,y+6],[x-5,y+10],[x-3,y+10],[x-12,y+20]])
    }
  }
  ridge([[0,69],[20,56],[27,62],[31,60],[57,78],[71,75],[81,82],[108,63],[123,74],[141,53],[160,66]],'#8bbfc6','#a8d3cf')
  ridge([[0,72],[13,68],[30,77],[37,76],[62,91],[107,85],[124,74],[133,77],[160,60]],'#6caaae','#87bcbb')
  const pine=(x,y,h,c,d)=>{
    box(c,x-1,y-h,2,h)
    for(let i=0;i<4;i++){
      const top=y-h+round(h*i*.17),w=round(h*(.09+i*.042)),b=top+round(h*.4)
      poly(ctx,c,[[x,top],[x+w,b],[x,b-1],[x-w,b]])
      if(d)poly(ctx,d,[[x,top],[x-1,b-3],[x-w,b]])
    }
  }
  for(let i=0;i<2;i++)for(let x=-4;x<168;x+=2+rand(4)){
    const h=rand(9)+7+round(Math.abs(x-80)*.21)
    pine(x,107+i*3,h,i?'#427e83':'#59999b')
  }
  for(const [x,h] of [[0,55],[8,46],[17,30],[144,38],[151,33],[159,58]])pine(x,115,h,'#22546a','#306d76')
  // Overlapping turf clusters, a wind-worn rock face and trailing vines.
  for(let x=-9;x<175;x+=4){
    const y=110-rand(5)
    pill('#1e5056',x,y,9,6);pill('#306958',x,y-2,7,5);pill('#518452',x-1,y-5,5,3)
  }
  box('#253848',0,116,160,29)
  for(let x=-6;x<161;){
    const w=9+rand(16),y=124+rand(5)
    poly(ctx,'#364855',[[x,y],[x+w-1,y],[x+w-2,137],[x+w-6,144],[x+3,144],[x,136]])
    poly(ctx,'#50606a',[[x,y],[x+w-1,y],[x+w-4,133],[x+3,134],[x,138]])
    box('#626c72',x+1,y+4,Math.floor(w*.53),2)
    x+=w
  }
  for(let x=0;x<160;x++){
    const y=round(109+Math.sin(x*.075)*1.5),b=125+round(2*Math.sin(x*.16))+rand(3)
    box('#21444a',x,y,1,b+4-y)
    box('#396640',x,y,1,b+1-y)
    box('#589644',x,y,1,b-2-y)
    box('#86ba48',x,y,1,b-6-y)
    box('#afd451',x,y,1,5+rand(3))
    box('#deeb80',x,y,1,1+rand(2))
  }
  for(let i=0;i<130;i++){
    const x=rand(160),y=112+rand(14)
    box(y<119?'#cade61':'#97c849',x,y,1+rand(3),1)
    if(i%3===0)box('#467f3a',x+1,y-1,1,2)
  }
  for(const x of [4,18,23,43,64,97,116,132,145,151]){
    const h=127+rand(17)
    box('#244839',x,126,1,h-125)
    for(let y=127;y<h;y+=3){
      const a=x+rand(3)-1
      box('#225341',a-2,y,4,3);box('#57973b',a-1,y,3,2);box('#98be42',a-1,y,2,1)
    }
  }
  for(let i=0;i<36;i++){
    const x=i%2?rand(49):112+rand(49),y=108+rand(15),h=2+rand(5)
    box('#458238',x,y-h,1,h)
    box('#579438',x-2,y-2,2,1)
    if(i%3===0){
      const c=i%4?'#fff9c5':'#ffb879'
      box(c,x-1,y-h,3,1);box(c,x,y-h-1,1,3);box('#ef9b36',x,y-h,1,1)
    }
  }
}
let landscape
function backdrop(ctx,state){
  if(!landscape&&typeof document!=='undefined'){
    landscape=document.createElement('canvas')
    landscape.width=160;landscape.height=144
    meadow(landscape.getContext('2d'))
  }
  if(landscape)ctx.drawImage(landscape,0,0)
  else meadow(ctx)
  for(let i=0;i<11;i++){
    const a=tau*(state.t/6+i*.371),x=round(79+73*Math.sin(a)),y=round(75+28*Math.cos(2*a+i))
    if(Math.abs(x-80)<33)continue
    ctx.fillStyle='#fffac0'
    ctx.fillRect(x,y,1,1)
    if(Math.sin(a*4)>.92){ctx.fillRect(x-1,y,3,1);ctx.fillRect(x,y-1,1,3)}
  }
  const w=23-round(state.lift*.21)
  for(let k=-3;k<=3;k++){
    const r=round(w*Math.sqrt(1-(k/3.25)**2))
    ctx.fillStyle=state.air>.4?'#537d3d':'#4f813d'
    ctx.fillRect(80-r,115+k,2*r+1,1)
    if(Math.abs(k)<2&&state.air<.4){ctx.fillStyle='#325737';ctx.fillRect(84-r,115+k,2*r-6,1)}
  }
}
export function render(ctx,time,view='front',continuous=false){
  ctx.imageSmoothingEnabled=false
  const state=poseAt(time,continuous)
  backdrop(ctx,state)
  dragon(ctx,state,view)
}
