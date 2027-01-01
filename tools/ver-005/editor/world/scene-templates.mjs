import {surround} from './estate-layout.mjs'
// Templates only produce ordinary editable world objects. The grid has no
// authority to create a shop, transfer items or change the native plaza.
import {makeMap,terrain,tiles,land,obj,cells,size,idx,rand,validate} from './world.mjs'

function layout(m){
  const c=Math.floor(m.n/2)
  const occupied=new Set()
  // Leave all eight neighbours free for a return sign and player movement.
  const spawn=(x,y)=>Math.abs(x-c)<=1&&Math.abs(y-c)<=1
  function put(kind,x,y,r=0,v=0,name='',text=''){
    const o=obj(kind,x,y,r,v,m.objs.length+1)
    const scope=cells(o)
    if(!scope.every(([i,j])=>land(m,i,j)&&!occupied.has(idx(m,i,j))&&(kind==='hero'||!spawn(i,j))))return
    for(const [i,j] of scope)occupied.add(idx(m,i,j))
    if(name)o.name=name
    o.text=text
    m.objs.push(o)
    return o
  }
  function fill(x,y,w,h,t){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)tiles(m,i,j,t)
  }
  return {c,put,fill}
}

function meadow(x,y){
  return Math.cos(x*.64)+Math.sin(y*.72)+rand(x,y)>.88?'g':'m'
}

// Keep paths clear of both roots and overhanging 2 × 2 tree footprints.
function woodland(m,put,woods){
  const trees=['oak','maple','willow','pine','pine']
  const small=['bush','rock','flowers','grass','mushroom','stump']
  for(let y=0;y<m.n;y++)for(let x=0;x<m.n;x++){
    const green=(i,j)=>['g','m'].includes(m.tiles[idx(m,i,j)])
    if(!green(x,y))continue
    const roll=rand(x,y,51)
    if(woods(x,y)&&roll<.33&&green(x+1,y)&&green(x,y+1)&&green(x+1,y+1))
      put(trees[Math.floor(rand(x,y,19)*trees.length)],x,y,0,x%3)
    else if(roll>.92)
      put(small[Math.floor(rand(x,y,21)*small.length)],x,y,0,y%3)
  }
}

// The lane, cottage, well and vegetation remain separate, editable entities.
// Coordinates follow the screen composition of the plains farm on a 32² grid.
function farm(m,{put}){
  const n=m.n,at=x=>Math.round(x*(n-1)/31)
  const hx=Math.max(0,at(4)-2),hy=at(18)-1
  put('cottage',hx,hy,0,0,'蓝瓦小屋','窗台的花开了，屋檐下还挂着一盏灯。')
  const bends=[[9,19],[10,23],[12,23],[18,21],[21,22],[22,26],[26,27],[31,31]]
  const turns=[[hx+4,hy+1],...bends.map(p=>p.map(at))]
  let [x,y]=turns[0]
  for(const [a,b] of turns){
    const steps=Math.max(1,Math.abs(a-x),Math.abs(b-y))
    for(let k=0;k<=steps;k++){
      const u=Math.round(x+(a-x)*k/steps),v=Math.round(y+(b-y)*k/steps)
      tiles(m,u,v,'p');tiles(m,u,v+1,'p')
      if(n>=24)tiles(m,u+1,v,'p')
      if(n>=40){tiles(m,u-1,v,'p');tiles(m,u,v-1,'p')}
    }
    x=a;y=b
  }
  function place(kind,x,y,r=0){
    return put(kind,at(x),at(y),r)
  }
  place('well',16,5)
  place('lamp',9,17)
  if(n>=24)place('field',21,12)
  place('bench',23,9,1)
  place('villager',19,10)
  for(const [i,j] of [[3,23],[8,22],[3,10],[15,7],[16,8],[23,8],[25,12],[12,25],[28,20],[30,6]])
    place('flowers',i,j)
  for(const [i,j] of [[4,23],[11,27],[9,26],[15,5],[24,8],[25,8],[29,20],[2,5]])place('bush',i,j)
  for(const [i,j] of [[6,2],[12,1],[1,25],[5,29],[27,3],[27,1],[30,25],[16,30]])place('oak',i,j)
  for(const [i,j] of [[8,25],[13,29],[25,4],[29,21]])place('rock',i,j)
  if(n>=24){
    for(let i=0;i<6;i++)put('fence',at(17)+i,at(2))
    for(let i=0;i<4;i++)put('fence',at(23),at(2)+i,1)
    place('cart',11,29)
    for(const [i,j] of [[7,10],[12,10],[13,10],[8,15],[9,15],[7,17],[12,21],[18,11],[19,11],[19,13],[20,15],[25,17],[26,17],[26,20],[17,25],[10,27]])
      place((i+j)%3?'grass':'flowers',i,j)
    for(const [i,j] of [[7,11],[8,11],[19,7],[26,18],[17,26]])place('bush',i,j)
  }
}
function river(m,{c,put}){
  const n=m.n
  const width=n>=32?2:1
  for(let y=0;y<n;y++){
    const bank=c+Math.round(n*(.23+.09*Math.sin((y-c)*.28)))
    for(let x=0;x<n;x++){
      const d=Math.abs(x-bank)
      const lane=Math.abs(y-c)<=1
      const tile=lane?(d<=width+1?'b':'p'):
        d<=width?'w':d===width+1?'a':meadow(x,y)
      tiles(m,x,y,tile)
    }
  }
  for(const x of [c+2,n-2])for(const y of [c-2,c+2])put('lamp',x,y)
  put('campfire',c-3,c-2)
  put('log',c-4,c-3)
  put('chest',c-5,c-2)
  woodland(m,put,(x,y)=>Math.hypot(x-c,y-c)>4&&Math.abs(y-c)>2)
}

// Orchard Lane is centred on a garden and well, with an arcade to the
// north and workshops along the west road. Scale the layout, not the art.
function village(m,{c,put}){
 const n=m.n
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=(x-y)*32/n,v=(x+y+1-n)*32/n
  const j=rand(x,y,26)
  const green=Math.hypot((u-6)*.86,v+1)<5+j
  const lane=Math.abs(v-1.2*Math.sin(u*.31))<3.6+j||
    Math.abs(u+Math.sin(v*.34)*2)<3.3+j||
    Math.abs(v-10+u*.23)<2.9+j&&u<3&&u>-17||
    Math.hypot(u*.75,v)<7+j
  tiles(m,x,y,lane&&!green?'p':meadow(x,y))
 }
 const at=(k,x,y,r=0,form=0,v=0,name='',text='')=>{
  const o=put(k,c+Math.round(x*n/32),c+Math.round(y*n/32),r,v,name,text)
  if(o&&form)o.form=form
  return o
 }
 if(n<24){
   const inn=put('inn',c-7,c-4,0,0,'青瓦酒馆')
   if(inn)inn.form=1
   put('cottage',c+1,c-7,1)
   put('market',c+3,c+1)
   put('oak',c-3,c+4)
   put('lamp',c-2,c+2)
   put('villager',c+2,c,0,0,'集市向导','沿小路往北，屋檐下挂着木牌的就是酒馆。')
   return
 }
 const inn=at('inn',-13,0,0,1,0,'青瓦酒馆','木牌轻轻晃着，屋里飘出烤苹果的香味。')
 if(!inn)throw Error('酒馆选址超出了村界')
 at('cottage',-5,-10,1,2,0,'裁缝铺')
 at('shop',3,-13,1,1,0,'林间书屋')
 at('forge',-5,9,0,0,0,'溪岸铁铺')
 at('stall',-6,-2,0,0,1,'香草摊')
 at('market',9,-5,1,0,0,'鲜果摊')
 at('well',1,-4)
 at('bench',3,-1,1)
 at('oak',4,-4,0,1)
 at('villager',-3,0,0,0,0,'集市向导','傍晚，酒馆窗台和林间的路灯会一起亮起来。')
 for(const [x,y] of [[-7,2],[-2,-6],[6,-2],[7,3],[0,8],[-3,6],[0,-8]]){
   const lamp=at('lamp',x,y)
   if(lamp)lamp.glow=2
 }
 for(const [x,y] of [[-8,0],[-8,4],[-2,-7],[1,-6],[2,0],[6,-3],[4,-2],[7,-4],[2,10],[8,4],[9,-2],[8,8],[-4,7]])
   at('flowers',x,y)
 for(const [x,y] of [[-10,6],[-7,5],[0,-7],[1,-7],[2,-5],[4,-5],[5,-3],[4,0],[13,0],[-2,13],[6,8],[1,11]])
   at('bush',x,y,0,0,rand(x,y)>.6?1:0)
 for(const [k,x,y,form] of [
   ['oak',-15,6,2],['pine',-15,9,0],['oak',-12,10,0],['willow',-10,13,2],
   ['oak',-9,-5,0],['pine',-11,-7,0],['pine',-12,-8,1],['oak',-4,-15,2],['pine',-1,-14,0],
   ['willow',7,-14,0],['oak',10,-13,2],['pine',12,-11,0],['oak',13,-7,1],
   ['oak',14,-5,1],['pine',12,2,0],['maple',11,5,0],['oak',13,6,0],
   ['willow',6,9,1],['oak',5,12,0],['pine',2,13,1],['oak',0,14,1],['pine',-5,13,1]
 ])at(k,x,y,0,form)
 if(n>40){
  at('tower',-10,-10)
  at('cottage',10,0,1,1,1)
  at('cart',-8,7)
 }
}

function room(m,{c,put,fill}){
  const start=Math.floor(m.n/9),end=m.n-start-1
  const span=end-start+1
  m.light='dusk'
  fill(start,start,span,span,'b')
  fill(c-1,start+1,3,span-1,'r')
  fill(start+1,c-1,span-1,3,'r')
  for(let i=start;i<=end;i++){
    put('wall',i,start)
    if(i>start)put('wall',start,i,1)
  }
  for(let x=start+2;x<=end-2;x+=5){
    if(x+1>=c-1&&x<=c+1)continue
    for(let y=start+4;y<=end-2;y+=5){
      if(Math.abs(y-c)<=2)continue
      put('table',x,y)
      put('bench',x,y-1,2)
      put('bench',x,y+1)
    }
  }
  for(const x of [start+1,end])for(const y of [start+1,end])put('lamp',x,y)
  put('chest',c-2,start+1)
  put('barrel',c+2,start+1)
  put('banner',c,start+1)
  put('villager',c,start+2,0,2,'旅店主人','坐下来，喝杯热茶吧。')
  put('arch',c-1,end)
}

// This is the immutable v2 paving dictionary, starting at row 21. The editor
// saves deltas against these lanes or [0, ...absoluteIds] for sparse layouts.
// A compatibility test compares the dictionary with Studio's own decoder.
const oldRows=[
  [35,36,37],[9,35,36,37],[8,11,35,36],[8,9,10,11,12,13,14,15,24,35,36],
  [10,11,12,13,15,22,24,29,30,31,32,34,35,36],[14,15,17,18,24,27,28,30,31,32,33,34,35,36],
  [18,21,22,26,27,28,29,30,31,32,33,34,35,36,56],[18,23,24,25,26,27,28,29,34,35,36,38,53,56],
  [2,3,4,5,20,23,24,26,36,37,38,39,52,53],[5,6,7,22,24,25,26,36,37,38,40,41,42,52,53,55],
  [6,7,8,19,23,24,37,38,39,40,41,43,51,52,53],[7,8,9,10,18,20,21,22,23,38,39,40,41,42,43,44,51,52],
  [7,8,9,11,12,18,19,22,23,38,39,42,44,45,46,47,50,51,52,54],[8,9,10,12,13,14,15,16,17,18,19,20,21,22,23,39,40,41,45,46,47,49,50],
  [9,10,11,12,13,14,15,16,17,18,19,20,22,23,24,39,40,45,46,47,48,49,52],
  [13,14,15,16,18,19,20,22,23,39,40,41,47,48,50,51,52,53,54,78,79,80],
  [13,14,19,21,22,23,38,39,40,48,52,53,54,67,77,78,79],[13,14,22,24,38,39,40,54,68,74,75,77,78,79,80],
  [12,13,22,23,38,39,40,52,53,54,67,68,69,70,71,72,73,74,75,76,77,78,80],[23,24,25,38,39,40,53,54,68,69,71,72,73,74,75,76,77,81],
  [22,23,24,25,38,39,52,68,69,70,71,72,73,74,75,76,82],[13,20,22,24,25,26,36,37,38,39,52],
  [12,13,14,20,21,22,25,26,35,36,37,39,53],[13,14,15,19,20,22,24,25,26,28,33,34,35,36,38,39],
  [13,18,19,20,21,24,25,26,28,29,30,31,32,33,34,36,37,52],[15,17,18,19,20,28,29,30,31,32,34,35,36,39,52,53],
  [14,15,17,23,25,29,31,32,34,36,41,42,51,52],[15,16,17,18,19,25,30,32,35,37,41,42,43,51,52],
  [15,16,17,18,23,24,37,42,44,50,51],[15,17,24,30,31,36,37,44,45,46,48,51,52],
  [15,16,22,23,31,35,37,45,48,50,51],[30,31,32,37,38,46,47,49,50],[21,23,29,30,31,36],
  [21,22,31,32,37,38,39],[19,20,21,22,31,38],[19,20,21,22,30,32,39],
  [17,18,19,20,29,30,31,40],[30,31],[29,30,31,41],[31,41,42],
  [30,31],[19,20,31,42],[20,28,29,30,42],[19,21,22,30],[22,29,30],
  [20,22,28,29],[21,22,23],[21,23,24,27,30,31],[21,22,23,24,26,27,28,29,30,37],
  [22,23,24,26,27,28,29,30,31,32,35,36,37,38,39],[23,24,29,33,34,35,36,37],
  [24,25,28,29,30,31,34,36],[24,27,29,31,32,33,34],[27,29],[28],[29,30],
  [28,29,30],[29,30,31],[29,30],[29,30,31],[29,30],[30],[29],[30,31],
  [29,30,31],[30,32],[31],[30,31]
]
function paving(ids){
  const original=oldRows.flatMap((row,i)=>row.map(col=>(i+21)*100+col))
  const stones=new Set(ids[0]===0?[]:original)
  for(const id of ids)if(id!==0&&!stones.delete(id))stones.add(id)
  return stones
}

const buildings={
  tavern:['inn','蓝灯酒馆'],forge:['forge','锻造工坊'],fishery:['shop','河岸鱼铺',1],
  tailor:['shop','服装店',2],furnisher:['shop','家具店'],produce:['market','果蔬摊'],
  trade:['stall','交易摊',1],shed:['cottage','河市仓棚'],camp:['stall','旅商营地',2],
  smithyard:['stall','工坊货摊']
}
const decor={
  pool:['fountain','许愿池'],lamp:['lamp','路灯'],bench:['bench','长椅'],fence:['fence','栅栏'],
  tree:['willow','青榉'],oak:['oak','大橡树'],shrub:['bush','灌木丛'],berry:['bush','浆果丛',1],
  flowers:['flowers','小雏菊'],rock:['rock','苔石'],board:['sign','公告栏',1],
  bin:['barrel','回收箱'],sign:['sign','路标']
}

function requirePlan(plan){
  const valid=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
  const anchor=p=>valid(p?.x,3470)&&valid(p.y,1707)
  if(plan?.version!==2||!Array.isArray(plan.buildings)||plan.buildings.length!==10||
     !plan.buildings.every(s=>anchor(s)&&Object.hasOwn(buildings,s.id)&&valid(s.angle,359))||
     new Set(plan.buildings.map(s=>s.id)).size!==10||
     !Array.isArray(plan.scenery)||plan.scenery.length>180||
     !plan.scenery.every(s=>anchor(s)&&Object.hasOwn(decor,s.kind)&&valid(s.face,s.kind==='fence'?2:s.kind==='pool'?0:1))||
     !['pool','board','bin','sign'].every(k=>plan.scenery.filter(s=>s.kind===k).length===1)||
     !Array.isArray(plan.paving)||plan.paving.length>9000||new Set(plan.paving).size!==plan.paving.length||
     !plan.paving.every((id,i)=>valid(id,8999)&&(id!==0||i===0)))
    throw Error('请先载入有效的河畔广场 v2 布局')
}

function plaza(m,{c,put},plan){
  requirePlan(plan)
  // Invert the plaza's projected 2:1 frame about the original player entry.
  // Grid models use quarter turns. Relocate compressed overlaps to the
  // nearest free plot and leave the bridge clear for the return trip.
  const project=(x,y)=>[1110+40*(x-y),925+20*(x+y-2*c)]
  const unproject=(u,v)=>[c+((u-1110)/2+v-925)/40,c-((u-1110)/2-v+925)/40]
  const bridge=(u,v)=>u>=1920&&u<=2580&&Math.abs(v-710)<=50
  const riverEdge=v=>Math.abs(v-710)<160?2250:2250+Math.sin((v-710)/120)*65
  const forest=(u,v)=>u<70||u>3180||v<185||v>1430||
    (u>2460&&(v>870||v<390))||(u<700&&v>1260)
  for(let y=0;y<m.n;y++)for(let x=0;x<m.n;x++){
    const [u,v]=project(x,y),d=Math.abs(u-riverEdge(v))
    const tile=bridge(u,v)?'b':d<=235?'w':d<=275?'a':forest(u,v)?'m':meadow(x,y)
    tiles(m,x,y,tile)
  }
  for(const id of paving(plan.paving)){
    const row=Math.floor(id/100)
    const [x,y]=unproject((id%100)*37+(row%2)*18,row*19).map(Math.round)
    if(land(m,x,y)&&m.tiles[idx(m,x,y)]!=='b')tiles(m,x,y,'s')
  }
  function place(s,[kind,label,v=0],turn){
    const [w,d]=size({kind,r:turn})
    const [x,y]=unproject(s.x,s.y)
    const i=Math.round(x-(w-1)/2),j=Math.round(y-(d-1)/2)
    const name=s.id?label+' · '+s.id:label
    for(let r=0;r<=m.n;r++){
      for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue
        const a=i+dx,b=j+dy
        if(cells({kind,r:turn,x:a,y:b}).some(([u,v])=>bridge(...project(u,v))))continue
        if(put(kind,a,b,turn,v,name))return
      }
    }
    throw Error('无法放置'+label)
  }
  for(const s of plan.buildings)place(s,buildings[s.id],Math.round(s.angle/90)%4)
  for(const s of plan.scenery)place(s,decor[s.kind],s.face)
  woodland(m,put,(x,y)=>forest(...project(x,y)))
}

// Each call creates an independent map with one spawn and no external links.
export function createScene({id,title,n=32,template='blank',tile='g',plan}){
  if(template==='plaza')n=64
  if(!Number.isInteger(n)||n<16||n>64)throw Error('场景边长应为 16 至 64 格')
  if(!['blank','farm','river','village','room','plaza'].includes(template))throw Error('未知场景模板')
  if(template==='blank'&&(!Object.hasOwn(terrain,tile)||tile==='w'||tile==='v'))throw Error('请选择可行走的起始地面')
  const m=makeMap(id,title,n,template==='blank'?tile:template==='room'?'v':'g')
  m.style=template==='room'?'model':template==='village'?'town':'meadow'
  const scene=layout(m)
  if(template==='farm')farm(m,scene)
  if(template==='river')river(m,scene)
  if(template==='village')village(m,scene)
  if(template==='room')room(m,scene)
  if(template==='plaza')plaza(m,scene,plan)
  scene.put('hero',scene.c,scene.c)
  if(['farm','village'].includes(template)){
    surround(m,{brook:template==='farm'})
    m.environmentBuilt=true
  }
  validate({format:'blockshire.world.005',maps:[m],start:m.id},true)
  return m
}
