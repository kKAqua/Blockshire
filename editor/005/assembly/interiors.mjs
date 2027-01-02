// One physical building seen from the two existing camera stations. Dimensions
// are in model space. Fourteen floor courses run from the hearth to the door.
import {makeKit} from './joints.mjs'
import {buildTable} from './furnishings.mjs'
const zero=[0,0,0],equal=k=>[k,k,k]
const pitch=30,run=32,nx=8,ny=14,width=pitch*nx,length=run*ny
const bay=(i,j)=>'deck.'+i+'.'+j
const cellarHeight=1.6,wallHeight=1.36
const choices=seed=>{
  let n=(seed+1)>>>0
  return limit=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return Math.floor(n*limit/4294967296)}
}

function buildInterior(put,station,seed){
  const corner=[-9-station[0],-74-station[1],0]
  const kit=makeKit(put,corner),roll=choices(seed)
  const variant=seed%4
  let group='',seq=0
  const options=extra=>({seed:(13*seed+37*(++seq))%10000,group,...extra})
  function fit(id,kind,host,seat,foot=zero,opts={}){
    kit.pin(host,id,seat)
    return kit.attach(id,'t_'+kind,host,id,foot,options(opts))
  }
  function ground(id,kind,x,y,opts={},foot=zero,z=0){
    const i=Math.max(0,Math.min(nx-1,Math.floor(x/pitch)))
    const j=Math.max(0,Math.min(ny-1,Math.floor(y/run)))
    return fit(id,kind,bay(i,j),[(x-i*pitch)*32/pitch,y-j*run,z],foot,opts)
  }
  function west(id,kind,y,z,opts={}){
    const j=Math.min(ny-1,Math.floor(y/run)),h=j>=6?cellarHeight:wallHeight
    return fit(id,kind,'west'+j,[4,y-j*run,z/h],zero,opts)
  }
  function north(id,kind,x,z,opts={}){
    const i=Math.min(nx-1,Math.floor(x/pitch))
    return fit(id,kind,'north'+i,[4,32*(1+i-x/pitch),z/wallHeight],zero,{turn:1,...opts})
  }
  // Planks tessellate without a gap. No floor coordinates are stored in a
  // template. Every board bay after the first is seated on a neighbouring edge.
  for(let j=0;j<ny;j++){
    group='橡木铺地 · '+(j+1)
    for(let i=0;i<nx;i++){
      const id=bay(i,j),opts={scale:[pitch/32,1,1]}
      if(!i&&!j)kit.part(id,'t_floor',zero,options(opts))
      else if(i)fit(id,'floor',bay(i-1,j),[32,0,0],zero,opts)
      else fit(id,'floor',bay(0,j-1),[0,32,0],zero,opts)
      if(j===ny-1)fit('toe'+i,'band',id,[0,32,0],zero,{turn:3,scale:[1,pitch/32,1]})
    }
    fit('edge'+j,'band',bay(nx-1,j),[32,0,0])
  }
  group='西墙 · 桁架'
  for(let j=0;j<ny;j++){
    const h=j>=6?cellarHeight:wallHeight
    fit('west'+j,'wainscot',bay(0,j),zero,zero,{scale:[1,1,h]})
    if(j%2===0){
      fit('upright'+j,'post','west'+j,zero,zero,{scale:[1.34,1.32,h]})
      fit('brace'+j,'brace','west'+j,[4,0,71],zero,{scale:[1,1,1.25]})
    }
  }
  fit('endPost','post','west'+(ny-1),[0,32,0],zero,{seed:804,scale:[1.48,1.48,cellarHeight]})
  group='炉墙 · 桁架'
  for(let i=0;i<nx;i++){
    fit('north'+i,'wainscot',bay(i,0),[32,0,0],zero,{turn:1,scale:[1,pitch/32,wallHeight]})
    if(i%2){
      fit('beam'+i,'post','north'+i,zero,zero,{scale:[1.26,1.26,wallHeight]})
      fit('tie'+i,'brace','north'+i,[4,0,71],zero,{turn:1,scale:[1,pitch/32,1.24]})
    }
  }

  group='乐台 · 台基与栏杆'
  const stageHeight=20,apron=10
  for(let v=0;v<4;v++)for(let u=0;u<2;u++){
    const id='podium'+u+v,opts={scale:[1,1,stageHeight/12.8]}
    if(!u&&!v)ground(id,'stage',9,apron,opts)
    else fit(id,'stage',u?'podium0'+v:'podium0'+(v-1),u?[32,0,0]:[0,32,0],zero,opts)
    if(u&&(v===0||v===3))fit('rail'+v,'rail',id,[30,1.5,12.8])
  }
  for(let i=1;i<=2;i++)fit('step'+i,'steps','podium1'+i,[32,32,0],zero,{turn:3,scale:[1,1.25,1.56]})
  fit('stageCloth','stageRug','podium12',[0,0,12.8],zero,{turn:1,scale:[1.38,1.32,1]})
  group='乐台 · 乐器'
  const instruments=['harp','drum','stand','lute']
  for(let i=0;i<4;i++){
    const instrument=instruments[(i+variant)%4]
    fit('music'+i,instrument,'stageCloth',[(i%2?1:-1)*15,i<2?7:-7,.76],zero,{turn:3,scale:equal(instrument==='harp'?1.25:1.07)})
  }
  for(let j of [0,3]){
    fit('potStand'+j,'tun','podium0'+j,[14,16,12.8],[0,0,.2],{scale:equal(.89)})
    fit('potted'+j,'herb','potStand'+j,[0,0,24.16])
    fit('stageLamp'+j,'candles','podium1'+j,[8,16,12.8],zero,{scale:equal(.84)})
  }
  group='乐台 · 帷幕与灯'
  for(let j=0;j<2;j++)west('bunting'+j,'pennants',j*64,79,{scale:[1.2,1,1.54]})
  for(let j=0;j<3;j++)west('drape'+j,'flag',26+43*j,40,{seed:(j+seed)%3,scale:[1,1.7,1.33]})
  west('musicLamp','sconce',153,68,{scale:equal(1.15)})
  west('stageDoor','door',165,0,{scale:[1.3,1.46,1.54]})
  north('stageLight','sconce',43,67)
  north('banner','flag',85,50,{scale:[1,1.65,1.65]})

  group='炉边 · 壁炉与柴火'
  const chimney=pitch*4.5
  north('hearth','hearth',chimney,0,{turn:0,scale:[1.36,1.26,1.35]})
  fit('grate','grate','hearth',[0,18,3.6],zero,{scale:[1.31,1,1.17]})
  for(let i=-1;i<=1;i++){
    const item=i===0?'candles':i===1?'jug':'herb'
    fit('mantel'+i,item,'hearth',[i*15,12.7,41],zero,{scale:equal(.85)})
  }
  ground('woodpile','logs',183,19,{turn:1})
  ground('frontRug','mat',chimney,45,{scale:[1.21,.79,1]})
  north('hearthLight','sconce',178,64)
  group='楼梯 · 后室'
  const stairX=width-39
  ground('stairs','stairs',stairX,10)
  north('loftDoor','door',stairX+15,33.35,{scale:[1.3,1.14,1.34]})
  fit('stairLight','sconce','beam7',[0,4,47],zero,{turn:1})
  north('stairFlag','flag',193,56)
  group='炉畔散座'
  ground('tea','teaTable',111,86,{},[0,0,-.14])
  fit('teaJug','jug','tea',[0,0,14.09],zero,{scale:equal(.8)})
  for(const d of [-1,1])ground('teaSeat'+d,'seat',111+9*d,86-17*d,{scale:[1,1,.78]},[0,0,-.05953])

  group='演奏大厅 · 紫绒毯'
  // A stepped textile edge leaves the indigo backing and gold braid
  // independently selectable. The centre is seated on the topmost pile.
  ground('selvedge','rug',126,163,{scale:[1.13,1.13,.55],paint:'#5366c7'})
  fit('braid','rug','selvedge',[0,0,.62],zero,{scale:[1.075,1.075,.49],paint:'#ffb854'})
  fit('carpet','rug','braid',[0,0,.62],zero,{scale:[1.019,1.019,.78]})
  fit('tipBox','box','carpet',[-22,-12,.62],zero,{scale:equal(.82)})
  fit('tips','wine','tipBox',[3,4,15])
  fit('travel','pack','carpet',[-26,8,.62],zero,{scale:equal(.77)})
  ground('boxLight','tun',55,162,{scale:equal(.9)},[0,0,.2])
  fit('stageFire','candles','boxLight',[0,0,24.16],zero,{scale:equal(1.15)})

  // Back bar. Three post bays define the service zone. Front shelves and
  // horizontal barrels use their own joints, including the iron hoop feet.
  const start=6*run+14,end=start+6*run,barX=73,barHeight=30
  group='后吧 · 酒架与杯具'
  west('cups','cupboard',start+34,17,{scale:[1.15,1.05,1.17]})
  for(let j=0;j<2;j++)for(let i=0;i<5;i++){
    const kind=j===0&&i%2?'beer':'wine'
    fit('glass'+j+i,kind,'cups',[6,(i-2)*9,2+j*15],zero,{scale:equal(.94)})
  }
  fit('cupboardWine','wine','cups',[6,0,32])
  fit('cupboardPot','herb','cups',[6,-12,32],zero,{scale:equal(.79)})
  for(let b=0;b<2;b++){
    group=b?'桶架 · 陈酿':'桶架 · 果酒'
    const shelf='shelf'+b,walk=start+(1.5+b)*64
    ground(shelf,'shelf',22,walk,{scale:[1.27,1,1.43]})
    // Dark oak between the posts gives each tier a recessed back and
    // a projecting lower lip. These are solid rails, not a lighting layer.
    for(let tier=0;tier<2;tier++){
      fit('liner'+b+tier,'band',shelf,[-12,-27,22+22*tier],[0,0,-1],
        {scale:[.54,54/32,1.96],paint:'#553242'})
      fit('lip'+b+tier,'band',shelf,[10.15,-30,22+22*tier],[0,0,-1],
        {scale:[.45,60/32,.24],paint:'#79414a'})
    }
    for(let tier=0;tier<3;tier++){
      for(const sign of [-1,1]){
        const id='barrel'+b+'-'+tier+'-'+sign
        if(!b&&tier===2){
          fit(id,sign<0?'candles':'crate',shelf,[sign<0?5:2,sign*14,46],zero,{scale:equal(sign<0?1.33:.87)})
        }else if(!b&&tier===1){
          fit(id,sign<0?'jug':'crate',shelf,[1,sign*13,24],zero,{scale:equal(1.21)})
        }else{
          const k=tier===2?1.53:1.41
          fit(id,'keg',shelf,[2.1,sign*13.75,[3.65,24.65,46.65][tier]],[0,0,-.45],{scale:[1.34,k,k]})
          if(tier===1)fit('spout'+id,'tap',id,[11.85,0,7])
        }
      }
    }
    if(b)fit('cellarFlag','flag',shelf,[13.6,0,20.6],zero,{seed:variant,scale:[1.26,1.13,1.51]})
  }
  group='后吧 · 蓝翼与委托'
  west('trophy','dragon',start+126,94,{scale:[1.91,1.36,1.27]})
  fit('notice','board','cups',[12.7,13,32],zero,{scale:[1,1.22,1.36]})
  west('garland','pennants',start-10,91,{scale:[1,1.43,1.65]})
  west('wallHook','tap',end+18,62,{scale:equal(1.14)})
  fit('spareLute','lute','wallHook',[3,0,0],[0,0,22],{turn:3,scale:[1.46,1.06,1.3]})
  for(const [i,y] of [start-10,end+25].entries())west('wallLamp'+i,'sconce',y,i?118:67,{scale:equal(1.46)})

  group='前吧 · 主柜'
  for(let j=0;j<6;j++){
    const id='bar'+j,opts={scale:[1.47,1,barHeight/20]}
    if(!j)ground(id,'counter',barX,start+16,opts)
    else fit(id,'counter','bar'+(j-1),[0,16,0],[0,-16,0],opts)
    fit('skirt'+j,'band',id,[9,-16,16],[0,0,-1],{scale:[.36,1,.31],paint:'#703845'})
    fit('plinth'+j,'band',id,[8.7,-16,2.7],[0,0,-1],{scale:[.64,1,.285],paint:'#632f42'})
  }
  const top=(id,kind,j,x,y,opts={})=>fit(id,kind,'bar'+j,[x,y,20],zero,opts)
  fit('endcap','counter','bar0',[-10.24,0,0],[0,-16,0],{turn:1,scale:[1.56,1,barHeight/20]})
  fit('houseKeg','keg','endcap',[0,0,20],[0,0,-.45],{turn:2,scale:equal(1.13)})
  fit('houseTap','tap','houseKeg',[11.85,0,7],zero,{turn:2})
  group='前吧 · 餐酒'
  top('lever','lever',0,-3,3,{scale:equal(1.08)})
  top('pour','beer',0,6,3)
  top('serving','tray',1,1,-3,{scale:[1.07,1,1]})
  fit('food','plate','serving',[-3,0,.64])
  fit('knife','cutlery','serving',[4,0,.64],zero,{turn:1})
  for(let row of [2,4]){
    const dir=row===2?1:-1
    top('fire'+row,'candles',row,dir*3,dir*5,{scale:equal(row===2?1.38:1.15)})
    top('drink'+row,variant===row/2?'wine':'beer',row,-dir*4,-dir*8)
  }
  top('pot','jug',3,-4,5,{scale:equal(.79)})
  top('drink3','beer',3,5,-6)
  top('bowl','crate',5,0,2)
  top('bottle','wine',5,-6,-10)
  group='前吧 · 软毯和座椅'
  for(let i=0;i<3;i++){
    // The first strip stops short of the round carpet, the rest meet
    // end-to-end. Stool contacts stay in the local frame of each strip.
    const mat='runner'+i,cut=i===0?16:0
    ground(mat,'runner',barX+31,start+32+i*64+cut/2,{scale:[1.48,1-cut/64,1]})
    for(const sign of [-1,1]){
      if(i===1&&sign===(variant%2?1:-1))continue
      fit('highSeat'+i+sign,'seat',mat,[0,sign*(13+roll(5)),.49],[0,0,-.05953],{scale:[1.15,1.15,1.23]})
    }
  }
  group='门口 · 备货'
  for(let i=0;i<3;i++){
    // Keep the aisle open across the end of the bar. Only the wall-side
    // stock can shift, the two other barrels sit against the outer edge.
    const id='reserve'+i,offset=roll(5)
    ground(id,'tun',[19,40,80][i],i?length-12:end+16+offset,{scale:equal(.96)},[0,0,.2])
    fit('supply'+i,['herb','crate','jug'][(variant+i)%3],id,[0,0,24.16],zero,{turn:i?2:0,scale:equal(.86)})
  }
  ground('basket','crate',19,length-13,{turn:2,scale:equal(0.9)})
  ground('satchel','pack',60,length-13,{turn:1})
  ground('threshold','mat',133,length-14.5,{scale:[1.25,1,1]})

  // Reuse the free-standing dining recipe. Only its root goes into the
  // nearest floor bay. All other joints stay in local furniture coordinates.
  function dining(name,x,y,size,turn,n){
    group=name
    const prefix=name+'.',style=(opts={})=>({...opts,group,turn:((opts.turn||0)+turn)%4,scale:(opts.scale||[1,1,1]).map(v=>v*size)})
    buildTable({
      part(id,kind,[u,v,z],opts){
        const [a,b]=[[u,v],[-v,u],[-u,-v],[v,-u]][turn]
        return ground(prefix+id,kind.slice(2),x+a*size,y+b*size,style(opts),zero,z*size)
      },
      pin(id,key,p){kit.pin(prefix+id,key,p)},
      attach(id,kind,host,key,p,opts){
        return kit.attach(prefix+id,kind==='m_breadBin'?'t_roast':kind,prefix+host,key,p,style(opts))
      }
    },n)
  }
  dining('炉边双席',197,84,.71,variant%2,seed+2)
  dining('厅中宴席',187,259+roll(7),.89,1+2*(variant%2),seed+3)
  dining('南窗长桌',177+roll(9),366,1.03,variant===2?1:0,seed)
  group='桶架 · 橡木承托'
  for(let i=0;i<2;i++)for(let tier=0;tier<3;tier++)for(let d of [-1,1]){
    if(!i&&tier)continue
    // Shelf lips sit .65 above each clear board. The iron hoops stand
    // .45 proud of the first stave, both in their own part coordinates.
    const k=tier===2?1.53:1.41
    fit('cradle'+i+tier+d,'bearer','shelf'+i,[2.1,d*13.75,[3,24,46][tier]],zero,{scale:[0.36,k/1.41,(.65*1.43+.45*k)/1.565]})
  }
  group='演奏大厅 · 木雕面具'
  fit('face','mask','tipBox',[14,-.5,0],zero,{scale:equal(.94)})
  group='前吧 · 归盘'
  top('returnTray','tray',5,2,-10,{scale:[.7,0.56,.7]})
}

export default function interiors(scene){
  const stations={tavern:[44.5,227.5],hall:[87.5,72.5]}
  for(const [id,name] of [['tavern','酒馆 · 蓝翼吧台'],['hall','酒馆 · 演奏大厅']]){
    scene(id,name,{width:512,height:288,background:'#100e20'},({put,seed=0})=>buildInterior(put,stations[id],seed))
  }
}
