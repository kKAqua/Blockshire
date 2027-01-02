// Local lots are measured in world units. The same joinery works for every
// frontage. Spacing is independent of the viewport and of all camera presets.
import {makeKit} from './joints.mjs'
import {growth} from './grove.mjs'
import {section} from './roofs.mjs'
import {buildSmithy} from './smithy.mjs'

const O=[0,0,0],TAU=2*Math.PI
const polar=(r,a,z=0)=>[r*Math.cos(a),r*Math.sin(a),z]
const same=k=>[k,k,k]
// Shared by the line mesh and its joint. The tower leans toward the
// axis, so its collar position differs from its masonry footing.
export function festivalTie(side,pole){
  const x=side*(side<0?11.26:11.4),tie=[x,-x,side<0?43:44]
  if(!pole)return tie
  const angle=Math.atan2(pole[1]+x,pole[0]-x),edge=polar(9.15,angle,0)
  return {edge,knot:edge.map((v,k)=>v+tie[k])}
}
export const festivalPoles={westFlag:[-50,33,13],rearFlag:[-49,-12,18],eastFlag:[47,-40,13],backRope:[-9,-51,10]}
// All elevations are in building coordinates. The assembly and the shell
// read the same aperture schedule. Keep earlier solid wall types available
// for saved pieces, but construct new shops around walkable volumes.
export function elevation(style,W,D,H,publicFace){
  const w=W/2,d=D/2,inn=style==='inn',bread=style==='bread'
  const entry=!publicFace?w*.41:inn?-w*.31:bread?w*.63:w*.48
  const apertures=[]
  const open=(key,axis,u,z,width,height)=>apertures.push({key,axis,u,z,width,height})
  open('entry',0,entry,4.7,15,22)
  if(!publicFace){
    open('shutter',0,-w*.46,11,15,15)
    open('endlight',1,0,12,15,15)
  }else{
    open('sideWindow',1,-d*.33,11,15,15)
    if(inn)open('pane',0,-w*.78,41,11,11)
    else if(bread)open('service',0,-w*.13,14,29,17)
    else{
      open('hearth',0,-w*.43,10,15,15)
      open('atticLight',1,d*.48,12,11,11)
    }
  }
  return {style,W,D,H,w,d,inn,bread,entry,apertures}
}
function houseShell(g,e,seed){
  const {W,D,H,w,d,inn,apertures}=e
  const beam='#593445',post='#4b2d3a',shadow='#392334',stain='#764548'
  let state=seed+131
  function grain(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  g.section?.('条基与底层地栿')
  for(let i=0;i<=4;i++)g.box(-w+1+i*(W-5)/4,-d+.4,.15,3,D-.8,3.46,post)
  for(const sign of [-1,1]){
    for(let i=0;i<W;i+=9)g.box(-w+i,sign*d-1.48,0,Math.min(8.88,W-i),2.96,4.71,i%2?'#605870':'#716278')
    for(let i=0;i<D;i+=9)g.box(w*sign-1.48,-d+i,0,2.96,Math.min(8.88,D-i),4.71,i%2?'#665c71':'#76677a')
  }
  // A stairwell remains clear on the first floor, with a doubled trimmer.
  for(const floor of inn?[4.7,38]:[4.7]){
    g.section?.(floor<5?'底层铺板':'二层楼板与梯井')
    const n=Math.ceil(D/6),pitch=D/n
    const hole=floor>5?3:0
    for(let i=0;i<n;i++){
      const cut=i<hole
      const planks=(x,width)=>g.box(x,-d+i*pitch,floor-1.24,width,pitch-.034,1.24,i%2?stain:'#794c44')
      if(!cut)planks(-w,W)
      else{
        planks(-w,7)
        planks(-w+46,W-46)
      }
    }
    if(hole){
      g.box(-w+6,-d+hole*pitch-1,33.6,41,2,3.2,beam)
      for(const x of [-w+5,-w+46])g.box(x,-d,33.6,2,hole*pitch,3.2,post)
      for(let i=0;i<13;i++)g.box(-w+7+3*i,-d+2,4.7+33.3*(i+1)/13-1.42,3.1,hole*pitch-4,1.42,stain)
      for(const y of [-d+2.8,-d+hole*pitch-2.8])g.beam([-w+6,y,4.8],[-w+46,y,36.4],2.3,beam)
    }
  }
  for(const axis of [0,1])for(const s of [-1,1]){
    const m=axis?w:d,f=axis?d:w,holes=apertures.filter(a=>s>0&&a.axis===axis)
    const box=(a,b,lo,hi,t,color,off=0)=>{
      if(b-a<.01||hi-lo<.01)return
      const v=(m+off)*s-t/2
      if(axis)g.box(v,a,lo,t,b-a,hi-lo,color)
      else g.box(a,v,lo,b-a,t,hi-lo,color)
    }
    // Trim each board and stud in both dimensions before creating solids.
    // Windows have a real sill, jambs and lintel even when detached.
    const trimmed=(a,b,z,h,t,c,off=0)=>{
      let pieces=[[a,b,z,h]]
      for(const {u,width,z:l,height} of holes){
        const x=u-width/2,y=u+width/2,r=l+height
        pieces=pieces.flatMap(([a,b,p,q])=>x>=b||y<=a||l>=q||r<=p?[[a,b,p,q]]:
          [[a,Math.min(x,b),p,q],[Math.max(a,y),b,p,q],
           [Math.max(a,x),Math.min(b,y),p,Math.min(l,q)],[Math.max(a,x),Math.min(b,y),Math.max(r,p),q]])
      }
      for(const p of pieces)box(...p,t,c,off)
    }
    for(const floor of inn?[4.7,38]:[4.7]){
      const top=floor<5&&inn?38:H,upper=floor>5
      g.section?.((axis?(s>0?'东':'西'):(s>0?'南':'北'))+(upper?' · 楼上墙架':' · 首层墙架'))
      trimmed(-f,f,floor,top,1.04,shadow,-.87)
      const boards=Math.ceil(2*f/5)
      for(let j=0;j<boards;j++){
        const a=-f+2*f*j/boards,b=a+2*f/boards,v=grain()
        const face=inn?(upper?(axis&&a<0?(a< -25?'#725974':v>.68?'#b79b74':'#aa8168'):(v>.68?'#926955':'#765146')):(v>.54?'#794446':'#673c41')):(v>.54?'#905343':'#754345')
        trimmed(a,b-.16,floor,top,1.18,face)
        if(v>.4)trimmed(a+.88,a+1.16,floor+4+grain()*5,top-5-6*grain(),.19,beam,.63)
      }
      const n=Math.ceil(2*f/24)
      for(let i=0;i<=n;i++){
        const a=-f+2*f*i/n
        if(holes.some(q=>Math.abs(a-q.u)<q.width/2+2.32&&floor<q.z+q.height&&top>q.z))continue
        box(a-1.32,a+1.32,floor-.4,top,3.2,post)
      }
      trimmed(-f-1.44,f+1.44,floor, floor+2.31,3.38,beam)
      box(-f-1.44,f+1.44,top-3,top,3.46,post)
      box(-f,f,top-1.44,top-.5,3.62,stain)
    }
    for(const {u,z,width,height,key} of holes){
      g.section?.(key==='entry'?'通行门洞 · 双柱与过梁':'开窗 · 窗台与过梁')
      const a=u-width/2,b=u+width/2,head=z+height
      for(const x of [a-2.07,b])box(x,x+2.07,z<38?4.7:38,head,3.32,post)
      box(a-2.46,b+2.46,head,head+2.4,3.64,beam)
      box(a-1.6,b+1.6,z-1.3,z,3.44,stain)
    }
  }
}
function trussSet(g,type){
  const m=section(type),N=Math.ceil(2*m.half/24)
  // Plates sit on top of the wall. Rafters meet the underside of the
  // deck along its actual local section, including the inn's return.
  const h=v=>m.height(v)-3.35
  for(let i=0;i<=N;i++){
    const u=(2*i/N-1)*(m.half-1.4),point=(v,z)=>m.surface(u,v,z)
    g.section?.('屋架 · 横拉梁与中柱')
    g.beam(point(-m.run,-.84),point(m.run,-.84),2.63,'#4c2d39')
    g.beam(point(0,0),point(0,h(0)),2.88,'#53313a')
    for(const s of [-1,1]){
      const v=m.run*s
      g.beam(point(0,h(0)),point(v,h(v)),2.76,'#603743')
      g.beam(point(0,1),point(v*.53,h(v*.53)),2.16,'#704041')
    }
  }
  for(const s of [-1,1]){
    g.section?.('屋架 · 墙顶承檩')
    const v=s*m.run
    g.beam(m.pt(-m.half,v,.52),m.pt(m.half,v,.52),2.52,'#563440')
  }
}
export function streetFrames(reg,structures){
  for(const [style,label,W,D,H] of structures){
    if(style==='smith')continue
    reg(style+'Trusses',label+' · 独立三角屋架','街屋木构',g=>trussSet(g,style))
    for(const isPublic of [true,false]){
      const e=elevation(style,W,D,H,isPublic)
      reg(style+(isPublic?'Frame':'Lane'),label+(isPublic?' · 临街开间':' · 巷道开间'),'街屋木构',(g,seed)=>houseShell(g,e,seed))
    }
  }
}


function quarter(put,seed,structures){
  // Partitioning a street into lots is repeatable, including saved seed 0.
  let state=Math.imul(seed+109,21563)
  const random=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state*n/4294967296)}
  const vary=n=>seed?random(n*2+1)-n:0
  const names=new Map(structures.map(spec=>[spec[0],spec]))
  function lot(name,base,size=1,turn=0){
    const site=makeKit(put,base,{size,turn})
    const start=(kind,at=O,opt={})=>site.part('base','m_'+kind,at,{group:name,...opt})
    function fit(key,kind,host,mount,foot=O,opt={}){
      site.pin(host,key,mount)
      return site.attach(key,'m_'+kind,host,key,foot,{group:name,...opt})
    }
    const place=(key,kind,at,opt={})=>fit(key,kind,'base',at,O,opt)
    return {start,fit,place}
  }

  // Each paving course shares its two faces with the preceding course.
  function road(tone){
    const {start,fit}=lot('广场铺地',O)
    const kind=tone==='night'?'blueRoad':'gravel'
    const extent=tone==='night'?3:2
    const tile=()=>({seed:random(396)+(tone==='street'?404:0)})
    start(kind,O,tile())
    for(const s of [-1,1])for(let n=1;n<=extent;n++){
      fit('row'+s*n,kind,n===1?'base':'row'+s*(n-1),[0,s*75,0],[0,-s*75,0],tile())
    }
    for(let row=-extent;row<=extent;row++)for(const s of [-1,1]){
      let edge=row?'row'+row:'base'
      for(let i=1;i<=extent;i++){
        const id='tile'+row+'.'+s*i
        fit(id,kind,edge,[s*75,0,0],[-s*75,0,0],tile());edge=id
      }
    }
  }
  function garden(name,base,size,nt,turn=0,climate='topiary',openFront=false){
    const {start,place}=lot(name,base,size,turn)
    start('lawn',O,{seed:random(10000)})
    for(let i=0;i<nt;i++){
      const a=(i-(nt-1)/2)*.82-Math.PI/2
      place('elm'+i,'tree',polar(34+vary(5),a,.94),{
        seed:random(10000),scale:same(1.36+vary(12)/100),
        growth:growth(climate,71+vary(16),99+vary(13),vary(19))})
    }
    for(let i=0;i<4;i++){
      const a=(i+.18)*TAU/4+(openFront&&i===1?.55:0)
      place('edge'+i,i%2?'bush':'daisies',polar(44,a,.98),{seed:random(10000)})
    }
  }

  // A facade runs along local X. Positive Y is the shop entrance. The east
  // wall uses the same frame after a quarter turn around its bottom corner.
  function house(style,base,turn=0,size=1,front=true,district=''){
    const [,label,W,D,H]=names.get(style),w=W/2,d=D/2
    const {start,fit,place}=lot(district+label,base,size,turn)
    const grain={seed:random(10000)}
    const {entry}=elevation(style,W,D,H,front)
    start(style+(front?'Frame':'Lane'),O,grain)
    place('truss',style+'Trusses',[0,0,H])
    place('gable',style+'Gable',[0,0,H])
    place('deck',style+'Roof',[0,0,H],grain)
    const roof=section(style)
    const drip=roof.pt(0,roof.span,roof.height(roof.span))
    fit('cornice',style+'Eaves','deck',drip,drip,grain)
    const peak=roof.pt(0,0,roof.height(0))
    fit('spine',style+'Ridge','deck',peak,peak,grain)
    const flueX=-(w*.54)+vary(5),flueY=-d*.35
    const flueZ=roof.height(roof.alongY?flueX:flueY)
    fit('flue','smallVent','deck',[flueX,flueY,flueZ],[0,0,5])
    const face=(key,kind,x,z,options={})=>place(key,kind,[x,d+.72,z],options)
    const side=(key,kind,y,z,options={})=>place(key,kind,[w+.7,y,z],{turn:3,...options})
    if(!front){
      face('shutter','dark',-w*.46,11)
      face('lintel','eave',-w*.46,29,{scale:[.76,.95,.85]})
      face('service','door',entry,4.7)
      fit('stoop','porch','service',[0,3,0],[0,0,4.85],{scale:[.61,.75,4.7/4.85]})
      side('endlight','dark',0,12)
      side('sconce','brassLamp',d*.68,15)
      return
    }
    const inn=style==='inn',bakery=style==='bread'
    face('door',bakery?'redDoor':inn?'tavernEntry':'door',entry,4.7)
    fit('threshold',inn?'stairs':'porch','door',[0,3,0],[0,0,inn?4.9:4.85],{scale:[bakery?.61:1,1,4.7/(inn?4.9:4.85)]})
    if(inn)fit('curtain','innCurtain','door',O)
    else face('notice','clothes',entry+(bakery?14:-14),12,{scale:same(.64)})
    face('lantern','brassLamp',entry+(inn?16.5:-13),17)
    if(!bakery){
      if(inn)place('hearth','innFire',[w-2,d+6,15],{scale:same(1.26)})
      else face('hearth','dark',-w*.43,10)
      if(inn)face('pane','dark',-w*.78,41,{scale:same(.74)})
      else side('atticLight','dark',d*.48,12,{scale:same(.74)})
    }
    side('sideWindow',inn?'dark':'glass',-d*.33,11)
    side('sideLamp','brassLamp',bakery?-d*.76:d*.67,19)
    if(inn){
      const bay=[w-5,d+4,0]
      fit('archway','portArch','door',[0,0,0])
      fit('oculus','oculus','gable',[0,d+1.86,12])
      place('post','innGallery',bay)
      fit('upper','innArch','post',[2,2,45])
      fit('rail','tavernBalcony','upper',[0,0,0],[0,0,1.76],{scale:[1,1,.82606]})
      face('mug','kegSign',entry+17,45,{scale:same(1.125)})
      face('flag','scroll',-w*.82,40,{paint:'#525884'})
      place('kegStand','cellarRack',[-w+10,d+7,.3])
      for(const s of [-1,1])side('banner'+s,s>0?'scrollRed':'scroll',s*d*.52,46,{paint:s>0?'#883a46':'#5b537d'})
      place('board','menu',[entry+30,d+30,1.58],{turn:3,scale:same(.88)})
      place('busker','buskerCase',[w+2.77,d+27.12,.15])
      place('table','deckTable',[w+21,-11,.59],{turn:3})
      place('arrow','arrow',[-w-9,d+9,.55],{turn:3})
    }else if(bakery){
      const rack=-w*.13
      face('pass','passThrough',rack,14)
      face('apron','bakeryShade',rack,36)
      place('counter','bakeryShelf',[rack,d+14,.16])
      fit('mark','bakerySign','apron',[2,19,-8],O,{scale:same(.65)})
      const pottery=rack-34
      face('blue','potterShade',pottery,36)
      place('stand','potterStand',[pottery,d+11,.18])
      place('bin','breadBin',[rack+25,d+17,.1],{turn:3,scale:same(.78)})
      place('jar','pot',[-w-11,d+13,.24])
      place('smallBarrel','barrel',[pottery-1,d+24,.34],{scale:same(.79)})
      place('fruit','willowBasket',[rack-10,d+24,.2],{turn:2,scale:same(.94)})
      place('bread','willowBasket',[rack+9,d+24,.22],{turn:3,scale:same(.88)})
      place('wicker','willowBasket',[w+15,d+4,.22],{turn:3})
      face('hanging','breadHook',w-3,15,{scale:same(.9)})
      side('list','clothes',4,17)
      place('cart','cart',[-w-11,-4,.34],{turn:1})
      side('blueFlag','scroll',d*.56,13)
    }
    if(!bakery)for(const [i,type] of ['barrel','crate','pot'].entries()){
      const x=-w-6,y=-(d*.85)+11*i
      place('cargo'+i,type,[x,y,.3])
      if(type==='crate')fit('jars','jars','cargo'+i,[0,0,8],O,{scale:same(.74)})
    }
    for(const j of [-1,1]){
      const p=bakery?[w+10,d+14+6*j,.44]:[w*.8+j*5,d+9+vary(2),.44]
      place('shrub'+j,'bush',p,{seed:random(10000),...(inn?{scale:same(1.35)}:{})})
      if(inn&&j>0)place('bank'+j,'bush',[w+1,d+16,0],{scale:[1.42,1.42,1.34],seed:(grain.seed+1)%10000,paint:'#47714c'})
    }
    place('tankard','barrel',inn?[w+5,d-1,.39]:[w+7,d-3,.44],inn?{scale:same(1.32)}:{})
    const border=bakery?[w+17,d+27,.48]:inn?[entry+21,d+9,.19]:[-w+26,d+8,.24]
    place('herbs','herbTuft',border,{seed:grain.seed,scale:same(inn?1:1.27)})
  }
  function booth(type,base,turn=0,size=1){
    const label={trinkets:'宝物摊',armory:'刀剑摊',fish:'鲜鱼摊',bakery:'面包摊'}[type]
    const {start,fit,place}=lot(label,base,size,turn)
    start(type==='trinkets'?'curioStand':'stall')
    place('stays','stallStays',O,{scale:[1,.94,.99]})
    place('canopy',type==='trinkets'?'linenRoll':type+'Shade',[0,0,37.5])
    place('sign',type==='trinkets'?'pouchSign':type+'Sign',[0,2,37])
    place('counter',type==='trinkets'?'curioCase':type+'Shelf',type==='trinkets'?[3,12,0]:[0,14,0])
    if(type==='trinkets')fit('display','stallDisplay','counter',O)
    fit('valance','trim','canopy',[0,18,-9],[0,0,8])
    for(const s of [-1,1]){
      place('load'+s,s>0?'barrel':type==='armory'?'swordRack':'crate',[s*26,11,0])
      if(s<0&&type==='trinkets')fit('potions','jars','load-1',[0,0,8])
    }
    place('lamp','brassLamp',[-20,17,15],{scale:same(.74)})
    place('grass','bush',[26,1,.1],{seed:random(10000)})
  }

  function monument(base,size,night){
    const {start,place,fit}=lot(night?'夜祭主台':'晶石广场',base,size)
    start(night?'nightLawn':'dais',O,{seed:random(10000)})
    // Bed the coping below the turf; each pole and each tower has its own socket.
    const floor=night?.54:.99
    for(let i=0;i<4;i++)place('ring'+i,'arc'+i,[0,0,floor])
    for(const s of [-1,1]){
      const blade=s<0?'west':'east'
      if(night){
        const hub=[12*s,-12*s,0]
        place('socket'+s,'shrineSeat',[hub[0],hub[1],.77],{seed:s>0?1:0})
        fit(blade,blade,'socket'+s,[0,0,.16],hub)
      }else place(blade,blade,[0,0,floor])
      if(night){
        const tie=festivalTie(s)
        fit('cord'+s,'glimmer',blade,tie)
        for(const f of s<0?['westFlag','rearFlag']:['eastFlag','backRope']){
          // The line ends on the outside of the binding, not at the tower axis.
          const {edge,knot}=festivalTie(s,festivalPoles[f])
          fit(f,f,'cord'+s,edge,knot)
        }
        const short=s<0?'frontFlag':'frontFlagMirror',foot=s<0?[5.5,34.5,0]:[34.5,5.5,0]
        place('torch'+s,'tallCandle',[foot[0],foot[1],.89],{scale:[.73,.73,.7]})
        fit(short,short,'torch'+s,[0,0,12/.7],[foot[0],foot[1],12])
        for(let i=0;i<2;i++){
          const pi=4+s*(1+i),a=pi*TAU/32
          for(let j=-1;j<=1;j+=2){
            const point=polar(47+vary(1),a+.045*j,4.65)
            fit('votive'+s+'.'+i+'.'+j,'candle','ring'+Math.floor(pi/8),point,O,
              {scale:[.66,.66,.55+random(55)/100]})
          }
        }
      }
    }
    if(!night)place('focus','orb',[0,0,34])
    for(let i=0;i<(night?8:18);i++){
      const a=TAU*(i+.16)/(night?8:18)
      const radius=27+random(12)
      place('flowers'+i,'daisies',polar(radius,a,night?.93:floor),{seed:random(10000),scale:same(night?.54:.82)})
    }
    if(night){
      // Keep the diagonal aisle clear. The smaller offering table sits
      // in the rear bay between the ring and the two towers.
      place('altar','offering',[-14,-26,.98],{scale:same(.79)})
    }else{
      fit('lunch','coping','ring0',polar(47,2*TAU/32,4.68),O,{scale:same(.65)})
      for(const s of [-1,1])place('bench'+s,'bush',polar(55,Math.PI/4+s*.68,.86),{scale:same(.6)})
    }
    return place
  }
  function festival(){
    road('night')
    const center=[-22,-22,0],scale=2.32
    const light=monument(center,scale,true)
    // Two processions flank the diagonal gate. Both ends of the axial path
    // remain open. Wider arcs outside the lawn serve the raised viewpoint.
    for(const side of [-1,1])for(const band of [0,1]){
      const group=(side<0?'西':'东')+'祈福灯列 '+(band+1)
      const count=band?9:6,radius=band?121:78
      const normal=Math.PI/4+side*Math.PI/2
      for(let i=0;i<count;i++){
        const theta=(i/(count-1)-.5)*(band?2.19:1.78)
        const a=normal+theta+(side>0?.052:0)+vary(2)*.01
        const point=polar(radius+vary(2)+random(5),a,.31)
        const k=(.76+random(20)/100)*0.67
        light('light'+side+'.'+band+'.'+i,'lantern',point,{scale:same(k),group})
      }
    }
  }
  function plaza(){
    road('day')
    const square=[68,4,0]
    monument(square,1,false)
    // Reserve two broad streets, one along each side of the square.
    const north=-190+vary(6),west=-153+vary(7)
    garden('酒馆前庭',[12,north+26,0],1.26,0)
    garden('工坊草地',[west-89,-40,0],1.17,0)
    garden('摊街林荫',[west-20,128,0],1.55,0)
    garden('宝物街坪',[-31,171,0],1.63,0)
    // Stagger the two grass patches to leave a worn strip along the
    // counter and a clear approach for the smith on the other side.
    const turf=lot('锻造摊草地',[west+71,4,0])
    turf.start('lawn',O,{scale:[.70,.53,.91],seed:random(10000)})
    turf.place('back','lawn',[5,-116,.03],{scale:[.44,.47,.92],seed:random(10000)})
    for(const [i,at] of [[-12,16,.96],[29,21,.96],[36,-100,.96]].entries())
      turf.place('petals'+i,'daisies',at,{seed:random(10000)})
    house('inn',[10,north+1,.97],0,1.04)
    buildSmithy(put,[west+38,-80,1],seed)
    house('goods',[west-6,154,.97],3,1)
    const fair=[-39,151+vary(6),.94]
    booth('trinkets',[fair[0]-56,fair[1]-7,1],3,1.2)
    const camp=lot('商队驻地',fair,1.23)
    camp.start('rug')
    camp.place('desk','salesDesk',[-3,14,.79],{turn:3})
    camp.place('line','flags',[18.12,-36.25,.68],{turn:0,scale:same(.85)})
    camp.place('treasure','chest',[-8,60,.27],{turn:1,scale:same(.95)})
    camp.place('flask','pot',[24,37,.15])
    camp.place('wagon','cart',[26,78,.28],{turn:3,scale:same(.78)})
    const tent=lot('南巷货亭',[228+vary(6),-22,.1],1.58)
    tent.start('lawn',O,{scale:same(.38),seed:random(10000)})
    tent.fit('canopy','diagonalTent','base',[0,0,.98],O)
    tent.fit('case','stallCase','canopy',O,O)
    tent.fit('stock','crate','canopy',[9,-9,0],O,{scale:same(.62)})
    tent.fit('baskets','quayBaskets','canopy',O)
    // Roofs cap the lanes at the outer edge of the district.
    for(const [i,spec] of [[-5,315],[191,243],[295,141],[338,3]].entries()){
      house(i===3?'bread':'goods',[spec[0]+vary(7),spec[1],0],i%2,1.14,false,'南街 '+i)
    }
    const yard=lot('北园矮篱',[west-103,-51,0],1)
    yard.start('lawn',O,{scale:same(.81),seed:random(10000)})
    yard.place('elm','tree',[-14,34,.98],{seed:random(10000),scale:[1.14,1.14,.91],
      growth:growth('topiary',71+vary(16),99+vary(13),vary(19))})
    for(let i=0;i<6;i++){
      const s=1.56+random(42)/100
      yard.place('hedge'+i,'bush',[(i%2)*14,-26+15*i,.76],{scale:[s,s,1.43],paint:'#1b9e75',seed:random(10000)})
    }
  }
  function street(){
    road('street')
    const row=-109+vary(5),shop=17+vary(5)
    garden('烤炉小院',[shop,row+22,0],1.33,1,0,'city',true)
    garden('河鲜摊草地',[shop+150,row+16,0],.87,0)
    garden('巷口矮树',[-175,-88,0],1.14,2,2,'city')
    house('bread',[shop,row,.96],0,1.37)
    house('goods',[-124,156,.3],3,1,false,'对街')
    booth('fish',[shop+158,row+21,.1],0,1.28)
    const stock=lot('烤坊粮车',[shop-96,row+50,.2],1.14)
    stock.start('crate')
    stock.place('beer','barrel',[-13,1,0])
    stock.place('barrel','pot',[-4,14,0])
    stock.place('box','crate',[11,-2,0])
    stock.fit('jars','jars','box',[0,0,8])
    const margin=lot('街角草地',[-68,100,.1],1.23)
    margin.start('lawn',O,{seed:random(10000)})
    margin.place('line','flags',[26,-5,.98],{turn:1})
    margin.place('cask','barrel',[30,-33,.98])
    margin.place('box','crate',[19,17,.98],{turn:1,scale:same(1.07)})
    // End the street at a single corner house. Low banks separate the
    // delivery path from a line of dark crowns on the southern boundary.
    const verge=lot('巷尾草坡',[27,194,0],1.18)
    verge.start('lawn',O,{seed:random(10000)})
    verge.place('grass','herbTuft',[-32,14,.97],{seed:random(10000)})
    verge.place('buds','daisies',[14,-24,.97],{seed:random(10000)})
    garden('树篱入口',[65,210,0],1.56,2,2,'city')
    garden('深巷树篱',[128,225,0],1.45,3,1,'city')
    garden('墙角树篱',[291,136,0],1.18,2,1,'city')
    house('goods',[232+vary(4),106,1],0,1.06,false,'街角 ')
  }
  return {plaza,street,festival}
}
export default function district(scene,structures){
  for(const [id,title,frame] of [
    ['plaza','日间广场',{width:600,height:338,background:'#946f54'}],
    ['street','面包街',{width:540,height:304,background:'#946f54'}],
    ['festival','夜祭石台',{width:540,height:304,background:'#241e39',night:true,tint:[.40,.445,.805]}]
  ])scene(id,title,frame,({put,seed=0})=>quarter(put,seed,structures)[id]())
}
