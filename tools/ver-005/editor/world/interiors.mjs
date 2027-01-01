import {makeMap,tiles,obj,cells,idx} from './world.mjs'
import {accent,surfaces,trim,walls} from './interior-models.mjs'

// Local plans use the corner of the two tall walls as (0,0). Each wood
// panel, opening, light, floor tile and furnishing remains addressable.
function room(id,title,width,depth,wood,trim,light='day',cut=1){
 const n=Math.max(width,depth)+4,x0=Math.floor((n-width)/2),y0=Math.floor((n-depth)/2)+1
 const map=makeMap(id,title,n,'v')
 map.style='model';map.light=light
 function floor(x,y,w,d,t){
  for(let i=x;i<x+w;i++)for(let j=y;j<y+d;j++)tiles(map,x0+i,y0+j,t)
 }
 floor(0,0,width,depth,wood)
 for(let j=0;j<cut;j++)floor(width-cut+j,depth-1-j,cut-j,1,'v')
 const kind=k=>typeof k==='number'?'ft'+k:k
 function put(k,x,y,r=0,v=0,h=0){
  const o=obj(kind(k),x0+x,y0+y,r,v,map.objs.length+1)
  if(cells(o).some(([x,y])=>map.tiles[idx(map,x,y)]==='v'))throw Error(id+' · '+k+' outside room')
  o.h=h
  map.objs.push(o)
  return o
 }
 function door(k,x,y,r,name,target){
  const o=put(k,x,y,r,trim)
  o.name=name;o.target=target
  return o
 }
 function talk(k,x,y,r,name,text,panel,v=0){
  const o=put(k,x,y,r,v)
  o.name=name;o.text=text
  if(panel)o.panel=panel
  return o
 }
 function lightAt(k,x,y,r=0,h=0,glow=2){
  const o=put(k,x,y,r,0,h)
  o.glow=glow
  return o
 }
 function dress(...rows){for(const row of rows)put(...row)}
 function table(k,x,y,contents,r=0){
  const base=put(k,x,y,r,trim)
  const slots=cells(base)
  for(const [i,id] of contents.entries())if(id){
   const [a,b]=slots[i]
   const piece=put(id,a-x0,b-y0,r,0,surfaces[base.kind])
   if(id===60||id===54)piece.glow=2
  }
 }
 // The individual mullions belong to the window model. The wall tiles on
 // either side are distinct pieces, including end posts and sconces.
 put('beamPost',0,0,0,trim)
 for(const side of [0,1]){
  const span=side?depth:width,r=side?3:0
  const at=(slot,i,v=trim,h=0)=>put(slot,side?0:i,side?i:0,r,v,h)
  const windows=[2,span-4]
  if(id==='room-2-2')windows.push(5,8)
  for(let i=1;i<span;i++){
   if(windows.includes(i)){at('fanlight',i++,side&&trim===0?1:trim);continue}
   const post=i===span-1||i%5===0
   at(post?'beamPost':'wainscot',i)
  }
  if(side)at(44,1,0,32).glow=1
  at(44,span-2,0,29).glow=1
 }
 return {map,put,floor,dress,door,talk,table,lightAt}
}

function shops(){
 const maps=[]
 const names=['蓝灯酒馆','锻造工坊','服装店','家具店','河岸鱼铺']
 const ids=['tavern','forge','tailor','furnisher','fishery']
 const staff=[
  ['酒馆女仆','今天有烤面包和炖菜。出门前别忘了吃一顿。','vitals'],
  ['铁匠','工坊的火还没熄，来看看要修的工具吧。','bag'],
  ['裁缝','靠窗的试衣帘已经打开。','album'],
  ['木工','看看展厅里新做的家具，所有样品都能转动。','album'],
  ['鱼贩','涨潮前出发，就能赶上河口最好的鱼汛。','forecast']
 ]
 for(let i=0;i<ids.length;i++){
  const id=ids[i],name=names[i],v=[0,1,0,2,1][i]
  const {map,put,floor,dress,door,talk,table,lightAt}=room(id+'-0',name+' · 一楼',20,17,['J','M','K','K','L'][i],v,i===0?'dusk':'day',i%3+1)
  maps.push(map)
  put('hero',9,9,2)
  floor(9,13,2,4,i===1?'J':i===4?'O':'N')
  door('roomDoor',9,16,0,'出门 · 河畔广场','market')
  door('roomSteps',17,1,0,'上楼 · '+name,id+'-1')
  dress([44,15,0,0,0,28],[44,0,9,3,0,32],[i===4?61:62,6,0,0,v,27])
  talk('host'+id[0].toUpperCase()+id.slice(1),6,3,0,...staff[i])
  if(id==='tavern'){
   // The serving counter has its own mugs and lights. Leave the lane at
   // each end open for the maid and for the street entrance.
   floor(2,6,8,2,'N')
   dress([11,1,1],[11,2,1],[11,1,2],[11,3,1],[36,4,1],[20,7,1],[11,10,1],[11,11,1],[11,10,2],
    [15,0,5,3,0,30],[29,0,11,3,0,23],[12,1,4],[16,1,6],[14,1,7],
    [9,3,6],[9,5,6],[9,7,6],[9,9,6],[11,2,5],[13,3,3],[41,12,4],[28,14,3],[16,16,1])
   table('barOak',3,5,[60,53]);table('barOak',6,5,[null,null,59]);table('barOak',9,5,[54,53,55])
   lightAt('hearthFire',12,1,0,0,3)
   for(const [x,y] of [[3,11],[13,11]]){
    put(10,x-1,y-1)
    table(51,x,y,[60,null,53,null,null,59,null,54])
    dress([26,x,y-1,2],[9,x-1,y+1],[26,x+1,y+2],[9,x+4,y])
   }
   dress([16,1,15],[11,2,15],[11,3,15],[46,8,15],[32,13,15],[11,18,7],[16,18,8],
    ['villager',17,13,3])
   put('villager',5,9,1).actor=4;put('villager',14,6,2).actor=3
   talk('villager',13,7,1,'驻唱乐师','今晚，舞台留给远道来的旅人。','tasks').actor=5
  }else if(id==='forge'){
   floor(1,10,9,7,'J')
   lightAt('hearthFire',3,1,0,0,3);lightAt('hearthFire',7,1,0,0,3)
   dress([39,1,1],[11,2,4],[11,1,5],[27,2,5],[7,11,1],[27,15,2],[47,15,3],[11,16,6],
    ['ironBlock',5,6],['ironBlock',8,6,1],[9,4,6],[14,3,7],[7,1,10,3],[11,1,14],[27,2,15],[19,5,11,1],
    [23,6,12,3],[31,0,11,3,0,29],[29,0,6,3,0,22],[27,15,9],[27,15,10],[27,15,11],
    ['ironBlock',14,7,2],[11,18,6],[11,18,7],[14,12,13],[9,11,6],[46,1,9])
   table(51,11,4,[54,56,null,55])
   table(50,12,14,[58,null,54])
   talk('villager',3,11,2,'铸造学徒','熔炉旁有一箱旧工具。','tasks').actor=6
  }else if(id==='tailor'){
   floor(1,3,8,4,'O')
   dress([18,1,1],[2,4,1],[48,7,1],[13,4,3],[13,5,3],[16,10,1],[29,0,8,3,0,27],[31,12,0,0,0,28],
    [34,12,1],[9,16,3],[43,12,5],[50,1,9,3],[21,3,10,1],[22,5,11],[13,3,12],
    [43,3,13],[46,1,13],[32,1,15],[27,5,15],[14,7,15],[32,12,15],[18,17,11,3],[13,15,13])
   for(let k=0;k<3;k++){
    put('tailorForm',12+k*2,6,0,k)
    put('tailorForm',4+k*2,13,2,2-k)
   }
   table('barOak',3,5,[60,null,56]);table('barOak',6,5,[null,55,54])
   table(51,12,10,[60,null,null,56,null,55])
   talk(2,1,5,3,'试衣帘','在此检查服饰和装配。','album')
  }else if(id==='furnisher'){
   floor(12,7,7,8,'J')
   dress([20,1,1],[7,5,1],[27,9,1],[34,11,1],[16,16,1],[15,0,7,3,0,29],[31,0,11,3,0,26],
    [25,2,8],[21,3,8],[22,5,9],[8,5,10],[21,3,10,3],[46,2,10],[4,12,4],[33,13,4],
    [32,1,15],[11,5,14],[13,6,14],[27,7,15],[10,12,10],[24,13,11],[26,13,10,2],[26,13,13],
    [23,12,11,3],[23,16,12,1],[16,18,12],[16,11,7])
   table(51,4,5,[59,null,null,54,null,63])
   table(50,12,8,[54,55,56])
   talk('villager',14,14,2,'学徒','这一组餐桌与长凳的木料来自平原。','tasks').actor=8
  }else{
   floor(1,1,9,7,'M')
   dress([11,1,2],[11,2,1],[11,2,2],[5,4,1],[6,11,1],[40,13,1],[45,0,12,3,0,23],
    [15,0,5,3,0,27],[11,1,5],[11,1,6],[11,1,7],[27,2,6],[11,4,3],[11,9,3],
    ['fishIce',3,5],['fishIce',6,5],['fishIce',9,5],[12,12,5],[11,14,5],[11,15,5],
    [11,14,6],[11,18,7],[11,17,7],[11,18,8],[47,14,9],[47,14,10],
    [34,1,10,3],[16,1,15],[11,2,15],[11,3,15],[24,5,12],[26,5,14],[9,8,13],[9,5,11],
    [32,12,15],[12,16,13],[43,11,11])
   table(50,12,12,[54,55,59])
   talk('villager',6,9,3,'摆渡人','往东过了桥就能到海边。','tasks').actor=7
  }
  maps.push(upper(id,name,i,v))
 }
 return maps
}

function upper(id,name,i,v){
 const {map,put,floor,dress,door,talk,table}=room(id+'-1',name+' · 二楼',17,15,['J','K','J','K','L'][i],v,'day',2)
 put('hero',9,9,2)
 door('roomSteps',14,1,0,'回到一楼',id+'-0')
 floor(9,8,2,6,i%2?'N':'O')
 dress([[17,1,17,33,33][i],2,2],[3,1,1],[[2,18,18,2,48][i],7,1],[20,10,1],
  [16,13,1],[[43,41,43,25,42][i],2,6],[16,1,12],[27,3,12],[32,5,13],[44,0,8,3,0,27],
  [i===4?61:31,5,0,0,v,24],[i===0?29:45,0,10,3,0,23],[14,7,4])
 table(49,7,5,[60])
 if(id==='tavern'){
  dress([28,2,7],[8,3,7],[23,6,8,1],[28,13,12],[26,12,7],[9,13,11],[28,15,7])
  table(51,11,9,[54,null,56,null,55])
 }else if(id==='forge'){
  dress([27,2,8],[27,2,9],[7,11,6],[9,12,8],[14,14,9],[6,11,12],[11,13,12],['ironBlock',4,7,1])
  table(50,11,10,[58,56,54])
 }else if(id==='tailor'){
  dress([50,1,7,3],[13,4,8],[21,5,8,2],[22,6,7],[19,11,6],[23,12,7,2],['tailorForm',13,11,0,1],[13,14,11],[13,12,12])
  table(50,11,9,[55,56,60])
 }else if(id==='furnisher'){
  dress([19,1,6,3],[23,2,7,3],[21,12,8],[22,11,9],[8,12,11],[28,15,7],[16,14,8],[26,5,6])
  table(49,12,7,[60])
 }else{
  dress([38,1,7,3],[9,3,8],[37,12,7],[47,13,12],[46,14,11],[11,12,12],[11,4,11])
  table(51,10,10,[57,56,null,54])
 }
 talk('villager',10,5,0,['乐师','工匠','设计师','藏书人','观星者'][i],
  ['乐谱就放在琴旁。','铜件要打磨到能映出火光。','绣样可以在织机旁找到。','书架顶上还有老木屋的图纸。','东窗能看到今晚的星轨。'][i],'tasks').actor=[5,6,11,9,7][i]
 return map
}

function homes(){
 const wings=[['起居室'],['大厅','厨房','主卧'],['树根厅','炼金室','花房','卧室','观星室']]
 const houses=['小木屋','别墅','树屋']
 return wings.flatMap((rooms,i)=>rooms.map((label,j)=>{
  const id='room-'+i+'-'+j,root=j===0,house=houses[i],v=i===1?0:i
  const {map,put,dress,door,floor,table,talk,lightAt}=room(id,house+' · '+label,19,16,
   i===0?'J':i===1?'K':j===4?'L':'J',v,j===4?'dusk':'day',i+1)
  put('hero',9,9,2)
  floor(9,12,2,4,i===2?'O':'N')
  door('roomDoor',9,15,0,root?'出门 · 农场':'回到'+rooms[0],root?'farm-0-'+i:'room-'+i+'-0')
  if(root){
   if(i===1){
    door('roomDoor',1,9,3,'去厨房','room-1-1')
    door('roomSteps',16,1,0,'去主卧','room-1-2')
   }
   if(i===2){
    door('roomDoor',1,8,3,'去炼金室','room-2-1')
    door('roomDoor',1,12,3,'去花房','room-2-2')
    door('roomSteps',16,1,0,'去卧室','room-2-3')
    door('roomSteps',16,8,0,'去观星室','room-2-4')
   }
  }
  dress([i===2?61:31,6,0,0,v,26],[44,0,6,3,0,27],[44,13,0,0,0,25])
  if([0,2,3][i]===j){
   // The closet and bed each keep their own interaction and collision.
   talk([1,17,33][i],2,2,0,'床 · 休息','躺下休息前可以先查看耐力与饱腹。','vitals')
   talk(2,7,1,0,'衣柜 · 试衣间','检查角色和服饰装配。','album')
   dress([3,1,1],[14,6,4],[27,1,6],[16,1,13],[32,4,14],[30,0,11,3,0,19])
  }
  switch(id){
   case 'room-0-0':
    dress([4,3,6],[6,10,1],[5,12,1],[15,10,0,0,0,33],[20,1,8,3],[21,5,8],[22,7,9],[11,2,13],
     [11,3,13],[11,17,4],[12,16,4],[16,17,8],[34,13,13],[43,11,8],[26,12,11])
    table(49,3,8,[56])
    table(51,12,9,[53,60,null,55,null,null,59])
    break
   case 'room-1-0':
    lightAt('hearthFire',8,1,0,0,3)
    dress([20,1,1],[34,4,1],[20,11,1],[16,14,1],[16,15,3],[29,0,4,3,0,26],[45,0,11,3,0,30],
     [25,6,6],[21,7,7],[21,10,7,1],[22,8,9],[22,10,9],[8,8,5],[16,1,7],[16,1,12],
     [32,3,14],[32,12,14],[24,13,10],[26,13,9,2],[26,13,12],[23,16,10,1],[23,12,11,3],[46,1,13])
    table(50,1,3,[54,55,56],3);table(49,12,7,[60])
    talk(19,4,8,1,'庄园账簿','农场近况都记在这里。','journal')
    break
   case 'room-1-1':
    floor(1,1,17,5,'M')
    dress([39,1,1],[39,3,1],[6,5,1],[5,7,1],[20,13,1],[11,16,1],[11,16,2],[11,17,1],
     [15,0,8,3,0,32],[15,4,0,0,0,38],[11,1,6],[11,1,7],[12,2,7],[12,2,8],[16,1,12],
     [10,3,9],[24,4,10],[26,4,9,2],[26,4,12],[23,3,10,3],[23,7,11,1],[32,12,14],[46,16,8],
     [50,16,9,1],[9,12,6],[9,10,6],[14,14,4],[27,14,10])
    table(51,5,4,[54,null,53,null,null,59])
    table(51,10,4,[59,null,null,55])
    talk(50,11,10,0,'储藏柜','记得检查食物和背包。','bag')
    break
   case 'room-1-2':
    dress([43,3,5],[29,0,3,3,0,25],[18,10,1],[20,13,1],[46,16,1],[34,11,5],[16,16,5],
     [19,1,8,3],[23,2,10,3],[28,5,9],[10,11,9],[21,12,10],[22,13,12],[8,14,10,1],[27,13,14],[13,16,9])
    table(50,5,12,[60,55,56])
    break
   case 'room-2-0':
    dress([16,1,1],[20,2,1],[34,5,1],[48,10,1],[16,14,1],[16,15,4],[41,6,6],[8,7,7],[21,5,7,3],[21,10,6,1],
     [22,7,9],[45,0,10,3,0,25],[45,12,0,0,0,35],[16,1,7],[16,1,10],[16,1,11],[16,2,14],[16,15,12],
     [32,4,14],[32,12,14],[32,12,4],[27,4,11],[46,12,9],[28,13,6])
    table(50,1,3,[56,60,64],3);table(49,11,8,[58])
    talk(38,6,11,0,'树屋手记','查阅农场手册。','journal')
    break
   case 'room-2-1':
    dress([20,1,1],[36,4,1],[36,7,1],[48,10,1],[35,13,1],[47,1,3],[47,1,4],[15,0,9,3,0,29],
     [15,0,11,3,0,31],[42,5,6],[35,6,6],[9,8,8],[21,11,6],[22,11,8],[19,1,7,3],[23,2,9,3],[11,1,13],
     [11,2,13],[27,5,13],[16,14,13],[47,15,9],[47,15,10],[46,13,3])
    table(51,13,5,[57,58,null,60,null,56])
    table(50,12,12,[54,64,58])
    talk(27,3,6,0,'药材箱','先检查自己的材料。','bag')
    break
   case 'room-2-2':
    dress([16,1,1],[40,2,1],[40,7,1],[40,12,1],[16,17,1],[32,1,4,3],[32,1,8,3],[32,1,12,3],[32,6,14],[32,12,14],
     [45,0,8,3,0,27],[45,12,0,0,0,32],[16,3,6],[16,3,9],[16,3,12],[16,13,5],[16,16,7],[16,16,10],
     [41,5,7],[34,5,8],[9,8,10],[63,11,4],[63,5,4],[11,12,4],[12,14,8])
    table(51,11,9,[64,64,64,64,60,63,64,64])
    talk(49,5,11,0,'花房日历','先看看今天的天气。','forecast')
    break
   case 'room-2-3':
    dress([41,3,6],[34,10,1],[16,14,1],[48,15,1],[45,0,7,3,0,25],[20,1,9,3],[21,4,8],[22,5,10],
     [8,6,7,1],[28,7,12],[43,11,8],[38,12,9],[23,13,11,2],[16,17,6],[46,14,7],[32,12,14])
    table(50,12,5,[58,60,56])
    break
   case 'room-2-4':
    dress([48,1,1],[20,4,1],[48,8,1],[34,12,1],[16,16,1],[61,0,9,3,0,29],[42,6,5],[37,7,6],[9,9,8],
     [37,2,9,1],[38,1,4,3],[9,3,5],[38,13,9],[9,14,11],[16,1,13],[47,5,13],[28,12,13],[47,16,7])
    table(50,4,9,[54,58,56],3);table(51,12,4,[60,57,null,56,null,58])
    talk(19,7,12,0,'观测日志','查看今晚的天气。','forecast')
    break
  }
  return map
 }))
}

export function interiorMaps(){return [...shops(),...homes()]}

// The pointer lies over a raised tabletop, not its footprint. Compare
// projected sockets in screen space, regardless of camera turn and zoom.
// Only the candidate changes. Locked neighbours never move implicitly.
export function snapFurnishing(m,copy,hit,p,project,r,zoom){
 if(trim.includes(copy.kind)){
  if(hit&&walls.includes(hit.kind)){
   const [slot]=cells(hit)
   copy.r=hit.r
   const offsets=cells({...copy,x:0,y:0})
   const [dx,dy]=offsets[Math.floor((offsets.length-1)/2)]
   copy.x=slot[0]-dx;copy.y=slot[1]-dy
   if(!copy.h)copy.h=copy.kind==='ft44'?30:21
  }
  return
 }
 if(!accent.includes(copy.kind))return
 if(hit&&Object.hasOwn(surfaces,hit.kind)){
  const h=hit.h+surfaces[hit.kind]
  if(h>40)return
  let best=Infinity
  for(const [x,y] of cells(hit)){
   if(m.objs.some(o=>o.id!==copy.id&&accent.includes(o.kind)&&o.x===x&&o.y===y))continue
   const [u,v]=project(x+.5-(p.gx??p.x+.5),y+.5-(p.gy??p.y+.5),r)
   const gap=Math.hypot(u,2*(v-h))*zoom
   if(gap<best){best=gap;Object.assign(copy,{x,y,h})}
  }
  if(best===Infinity)Object.assign(copy,{x:hit.x,y:hit.y,h:0})
 }else if(Object.values(surfaces).includes(copy.h)&&(!hit||hit.id!==copy.id)){
  // Leaving a standard support returns the accessory to the ground. Keep
  // custom heights for freeform sculpture and hanging decorations.
  copy.h=0;copy.x=p.x;copy.y=p.y
 }
}

// Authoring starts with a clear floor, structural components and one spawn.
// New rooms have no implicit merchant, business logic or outbound link.
export function interiorShell(id,title,n,tile='J'){
 if(!Number.isInteger(n)||n<16||n>64)throw Error('室内边长应为 16 至 64 格')
 const wood=['J','K','L','M','N','O','b','f','s','r'].includes(tile)?tile:'J'
 const v=['L','M','f','s'].includes(wood)?1:wood==='O'?2:0
 const {map,put}=room(id,title,n-4,n-4,wood,v,'day',0)
 const center=Math.floor(n/2)-2
 put('hero',center,center-1)
 put('roomDoor',center-1,n-5,0,v).name='门 · 设置目标场景'
 return map
}
