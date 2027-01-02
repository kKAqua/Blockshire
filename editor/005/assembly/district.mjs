// Local lots are measured in world units. The same joinery works for every
// frontage. Spacing is independent of the viewport and of all camera presets.
import {makeKit} from './joints.mjs'
import {growth} from './grove.mjs'
import {section} from './roofs.mjs'
import {buildSmithy} from './smithy.mjs'

const O=[0,0,0],TAU=2*Math.PI
const polar=(r,a,z=0)=>[r*Math.cos(a),r*Math.sin(a),z]
const same=k=>[k,k,k]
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
    start(style+'Hull',O,grain)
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
      face('service','door',w*.41,4.7)
      side('endlight','dark',0,12)
      side('sconce','brassLamp',d*.68,15)
      return
    }
    const inn=style==='inn',bakery=style==='bread'
    const entry=inn?-w*.31:bakery?w*.63:w*.48
    face('door',bakery?'redDoor':inn?'blueDoor':'door',entry,4.7)
    fit('threshold',inn?'stairs':'porch','door',[0,3,0],[0,0,4.75])
    fit('notice','clothes','door',[3,4,19],[0,0,15],{scale:same(.76)})
    face('lantern','brassLamp',entry+(inn?16.5:-13),17)
    if(!bakery){
      if(inn)place('hearth','innFire',[w-2,d+6,15],{scale:same(1.26)})
      else face('hearth','dark',-w*.43,10)
      face('pane','dark',-w*.78,inn?39:10,{scale:same(.74)})
    }
    side('sideWindow',inn?'dark':'glass',-d*.33,11)
    side('sideLamp','brassLamp',bakery?-d*.76:d*.67,19)
    if(inn){
      const bay=[w-5,d+4,0]
      fit('archway','portArch','door',[0,0,0])
      fit('oculus','oculus','gable',[0,d+1.86,12])
      place('post','innBay',bay)
      fit('upper','innArch','post',[2,2,45])
      fit('rail','innRail','upper',[0,0,0],[0,0,1.6],{scale:[1,1,1.25]})
      face('mug','kegSign',entry+17,45,{scale:same(1.125)})
      face('flag','scroll',-w*.82,40)
      place('kegStand','cellarRack',[-w+10,d+7,.3])
      for(const s of [-1,1])side('banner'+s,s>0?'scrollRed':'scroll',s*d*.52,46)
      place('board','menu',[entry+30,d+30,1.58],{turn:3,scale:same(.88)})
      place('table','deckTable',[w+21,-11,.65],{turn:3})
      place('arrow','arrow',[-w-9,d+9,.55],{turn:3})
    }else if(bakery){
      const rack=-w*.13
      face('apron','bakeryShade',rack,36)
      place('counter','bakeryShelf',[rack,d+14,.16])
      fit('mark','bakerySign','apron',[2,19,-8],O,{scale:same(.65)})
      const pottery=rack-34
      face('blue','potterShade',pottery,36)
      place('stand','potterStand',[pottery,d+11,.18])
      place('bin','breadBin',[rack+5,d+29,.4])
      place('jar','pot',[-w-11,d+13,.24])
      place('smallBarrel','barrel',[pottery-1,d+24,.34],{scale:same(.79)})
      place('fruit','willowBasket',[rack-10,d+24,.2],{turn:2,scale:same(.94)})
      place('bread','willowBasket',[rack+10,d+42,.22],{turn:3,scale:same(.88)})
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
    }
    place('tankard','barrel',[w+7,d-3,.44],inn?{scale:same(1.45)}:{})
    const border=bakery?[w+17,d+27,.48]:inn?[entry+21,d+9,.19]:[-w+26,d+8,.24]
    place('herbs','herbTuft',border,{seed:grain.seed,scale:same(inn?1:1.27)})
  }
  function booth(type,base,turn=0,size=1){
    const label={trinkets:'宝物摊',armory:'刀剑摊',fish:'鲜鱼摊',bakery:'面包摊'}[type]
    const {start,fit,place}=lot(label,base,size,turn)
    start('stall')
    place('canopy',type==='trinkets'?'marketRoll':type+'Shade',[0,0,37.5])
    place('sign',type==='trinkets'?'pouchSign':type+'Sign',[0,2,37])
    place('counter',type+'Shelf',type==='trinkets'?[3,12,0]:[0,14,0])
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
    const floor=night?.93:.99
    for(let i=0;i<4;i++)place('ring'+i,'arc'+i,[0,0,floor])
    for(const s of [-1,1]){
      const blade=s<0?'west':'east'
      place(blade,blade,[0,0,floor])
      if(night){
        const tie=[10*s,-10*s,s<0?43:44]
        fit('cord'+s,'glimmer',blade,tie)
        for(const f of s<0?['westFlag','rearFlag']:['eastFlag','backRope'])fit(f,f,blade,tie,tie)
        const short=s<0?'frontFlag':'frontFlagMirror',foot=s<0?[5.5,34.5,0]:[34.5,5.5,0]
        place(short,short,[0,0,floor])
        fit('torch'+s,'tallCandle',short,foot,O,{scale:same(.73)})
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
      place('flowers'+i,'daisies',polar(27+random(12),a,floor),{seed:random(10000),scale:same(night?.54:.82)})
    }
    if(night){
      place('altar','offering',[40,40,.44],{scale:same(.79)})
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
    house('inn',[7,north,.97])
    buildSmithy(put,[west+38,-80,1],seed)
    house('goods',[west-10,149,.97],3,1.00)
    const fair=[-39,151+vary(6),.94]
    booth('trinkets',[fair[0]-54,fair[1]-7,1],3,1.28)
    const camp=lot('商队驻地',fair,1.23)
    camp.start('rug')
    camp.place('desk','salesDesk',[-3,14,.64],{turn:3})
    camp.place('line','flags',[18.12,-36.25,.68],{turn:0,scale:same(.85)})
    camp.place('treasure','chest',[-8,60,.27],{turn:1,scale:same(.95)})
    camp.place('flask','pot',[24,37,.15])
    camp.place('wagon','cart',[26,78,.28],{turn:3,scale:same(.78)})
    const tent=lot('南巷货亭',[230+vary(6),-22,.1],1.58)
    tent.start('lawn',O,{scale:same(.38),seed:random(10000)})
    tent.fit('canopy','diagonalTent','base',[0,0,.98])
    tent.fit('stock','crate','canopy',[12,3,0],O,{scale:same(.77)})
    tent.fit('load','barrel','canopy',[1,12,0],O,{scale:same(.7)})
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
    house('goods',[-118,158,.3],3,1,false,'对街')
    booth('fish',[shop+148,row+8,.72],0,1.14)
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
    garden('树篱入口',[57,205,0],1.37,2,2,'city')
    garden('深巷树篱',[128,225,0],1.45,3,1,'city')
    garden('墙角树篱',[291,136,0],1.18,2,1,'city')
    house('goods',[244+vary(4),91,1],0,1.22,false,'街角 ')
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
