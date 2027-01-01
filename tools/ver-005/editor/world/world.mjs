import {validScreens} from './realm-screens.mjs'
import {interiorModels,interiorTerrain,interiorLights,interiorSoft,layeredPair} from './interior-models.mjs'
import {riverModels,riverParts,riverLights} from './river-models.mjs'
import {homesteadModels,homesteadTerrain,crops,herds,fauna} from './homestead-models.mjs'
import {buildings} from './models-buildings.mjs'
import {nature} from './models-nature.mjs'
import {props} from './models-props.mjs'
export const items={...buildings,...props,...nature,...riverModels,...homesteadModels,...interiorModels}
export const groups={'街市':Object.keys(riverModels),'建筑':Object.keys(buildings),
 '室内':Object.keys(interiorModels).filter(k=>!k.startsWith('ft')),'家具':Object.keys(interiorModels).filter(k=>k.startsWith('ft')),
 '农场':Object.keys(homesteadModels).filter(k=>![...crops,...herds,...fauna].includes(k)),
 '作物':crops,'牲畜':herds,'宠物':fauna,'设施':Object.keys(props).filter(k=>!['hero','villager'].includes(k)),'自然':Object.keys(nature),'人物':['hero','villager']}
export const panels=Object.freeze({profile:'角色资料',bag:'背包',album:'收藏与装配',tasks:'任务',forecast:'天气预报',vitals:'耐力与饱腹',journal:'农场手册'})
export const terrain={g:['草地','#829856'],s:['石砖','#a79b87'],p:['泥路','#b79165'],w:['河流','#377891'],b:['木板','#996647'],f:['深色岩石','#544458'],r:['地毯','#923e48'],m:['苔藓','#596f49'],a:['细沙','#d5ac70'],v:['深渊','#201d33'],...interiorTerrain,...homesteadTerrain}
export const R=n=>((n%4)+4)%4
export const size=o=>{const {w,d}=items[o.kind];return o.r%2?[d,w]:[w,d]}
export const cells=o=>{let [w,d]=size(o),a=[];for(let j=0;j<d;j++)for(let i=0;i<w;i++)a.push([o.x+i,o.y+j]);return a}
const soft=[...interiorSoft,'flowers','grass','mushroom','hero','villager','arch']
export const idx=(m,x,y)=>y*m.n+x
export const inside=(m,x,y)=>x>=0&&y>=0&&x<m.n&&y<m.n
export const land=(m,x,y)=>inside(m,x,y)&&!['w','v'].includes(m.tiles[idx(m,x,y)])
export function spot(m,o,ignore=o.id){
 const taken=new Set()
 for(const a of m.objs)if(a.id!==ignore&&(!layeredPair(a,o)&&(a.solid||o.solid||a.kind===o.kind)))for(const [x,y] of cells(a))taken.add(idx(m,x,y))
 return cells(o).every(([x,y])=>land(m,x,y)&&!taken.has(idx(m,x,y)))
}
export const obj=(kind,x,y,r=0,v=0,id=1)=>({kind,x,y,r,v,id,solid:!soft.includes(kind),h:0,name:items[kind].name,locked:false,text:'',target:''})
export const tiles=(m,x,y,s)=>{if(inside(m,x,y))m.tiles[idx(m,x,y)]=s}
export const hero=m=>m.objs.find(o=>o.kind==='hero')
export function grid(m){
 let pass=m.tiles.map(t=>!['v','w'].includes(t))
 for(const o of m.objs)if(o.solid)for(const [x,y] of cells(o))pass[idx(m,x,y)]=false
 else if(o.kind==='arch'){const a=cells(o);for(const [x,y] of [a[0],a[2]])pass[idx(m,x,y)]=false}
 return pass
}
export function reach(m,start,ground=grid(m)){
 if(!start||!Number.isInteger(start.x)||!Number.isInteger(start.y)||!inside(m,start.x,start.y)||!ground[idx(m,start.x,start.y)])return {has:()=>false,path:()=>null}
 const queue=[start],parent=new Map([[idx(m,start.x,start.y),null]])
 for(let i=0;i<queue.length;i++){
  const p=queue[i]
  for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const x=p.x+dx,y=p.y+dy,k=idx(m,x,y)
   if(inside(m,x,y)&&ground[k]&&!parent.has(k)){parent.set(k,p);queue.push({x,y})}
  }
 }
 return {has:(x,y)=>inside(m,x,y)&&parent.has(idx(m,x,y)),path(x,y){
   if(!inside(m,x,y)||!parent.has(idx(m,x,y)))return null
   const a=[]
   for(let p={x,y};p&&parent.get(idx(m,p.x,p.y));p=parent.get(idx(m,p.x,p.y)))a.unshift(p)
   return a
 }}
}
export function nearby(m,graph,o){
 const [w,d]=size(o),choices=[]
 for(let x=o.x-1;x<=o.x+w;x++)for(let y=o.y-1;y<=o.y+d;y++){
  if((x>=o.x&&x<o.x+w)||(y>=o.y&&y<o.y+d)){
   const path=graph.path(x,y);if(path)choices.push(path)
  }
 }
 return choices.sort((a,b)=>a.length-b.length)[0]??null
}
// Older exterior drafts inherit the new artwork without changing saved data.
// Dungeon and interior maps have a void surround and retain their own look.
export const estate=m=>m.style?['estate','town','meadow'].includes(m.style):m.id!=='mine'&&m.id!=='hall'&&!m.tiles.includes('v')
export const trees=['riv-grove','oak','pine','willow','maple']
export const facades=['cottage','inn','shop']
export function forms(o){
 if(trees.includes(o.kind))return ['成树','幼树','古树']
 if(facades.includes(o.kind))return ['原貌','招牌','雨棚']
}
export const lightSources=['lamp','campfire','forge','fountain','tower',...facades,...riverLights,...interiorLights,'waystone','cabana','lodge','villa','treehouse','barn']
// A library entry deliberately carries appearance, never another instance's
// interaction, entry point, collision switches, section cut or location.
export function appearance(o){
 const result={kind:o.kind,v:o.v}
 for(const key of ['form','glow','tint'])if(o[key]!=null)result[key]=o[key]
 if(o.partOffsets)result.partOffsets=structuredClone(o.partOffsets)
 if(o.partTints)result.partTints={...o.partTints}
 if(o.actor!=null)result.actor=o.actor
 if(o.hiddenParts?.length)result.hiddenParts=[...o.hiddenParts]
 return result
}
export function copyLook(source,target){
 if(source.kind!==target.kind||target.locked||source===target)return false
 delete target.partOffsets;delete target.partTints;delete target.actor;delete target.hiddenParts;delete target.glow;delete target.tint;delete target.form
 Object.assign(target,appearance(source))
 return true
}
export const maxMaps=72
function validParts(o){
 const keys=riverParts(o).map(([id])=>id)
 if(o.actor!==undefined&&(!['villager','hero'].includes(o.kind)||!Number.isInteger(o.actor)||o.actor<0||o.actor>12))return false
 if(o.partOffsets!==undefined&&(!o.partOffsets||typeof o.partOffsets!=='object'||Array.isArray(o.partOffsets)||
  !Object.entries(o.partOffsets).every(([key,xyz])=>keys.includes(key)&&Array.isArray(xyz)&&xyz.length===3&&xyz.every(v=>Number.isInteger(v)&&Math.abs(v)<=24))))return false
 if(o.partTints!==undefined&&(!o.partTints||typeof o.partTints!=='object'||Array.isArray(o.partTints)||
  !Object.entries(o.partTints).every(([id,value])=>keys.includes(id)&&typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value))))return false
 return o.hiddenParts===undefined||Array.isArray(o.hiddenParts)&&o.hiddenParts.length<=keys.length&&
   new Set(o.hiddenParts).size===o.hiddenParts.length&&o.hiddenParts.every(k=>keys.includes(k))
}
export function validate(project,strict=false){
 const check=(ok,reason='场景数据格式错误')=>{if(!ok)throw Error(reason)}
 const num=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b
 const str=(s,n)=>typeof s==='string'&&s.length<=n
 check(project?.format==='blockshire.world.005'&&Array.isArray(project.maps)&&num(project.maps.length,1,maxMaps))
 if(project.presets!==undefined){
  check(Array.isArray(project.presets)&&project.presets.length<=64,'预设数量无效')
  for(const p of project.presets){
   check(p&&typeof p==='object'&&!Array.isArray(p)&&str(p.kind,18)&&Object.hasOwn(items,p.kind)&&str(p.name,32)&&p.name.trim()&&num(p.v,0,2),'组件预设无效')
   check(Object.keys(p).every(k=>['name','kind','v','form','glow','tint','hiddenParts','partTints','partOffsets','actor'].includes(k)),'预设不能携带交互或位置')
   check(validParts(p),'预设部件无效')
   if(p.form!==undefined)check(forms(p)&&num(p.form,0,2),'预设造型无效')
   if(p.glow!==undefined)check(lightSources.includes(p.kind)&&num(p.glow,0,3),'预设光源无效')
   if(p.tint!==undefined)check(str(p.tint,7)&&/^#[0-9a-f]{6}$/i.test(p.tint),'预设配色无效')
  }
 }
 if(project.clusters!==undefined){
  check(Array.isArray(project.clusters)&&project.clusters.length<=48,'组合库数量超限')
  for(const kit of project.clusters){
   check(kit&&str(kit.name,32)&&kit.name.trim()&&Array.isArray(kit.objects)&&num(kit.objects.length,2,100),'组合内容无效')
   check(kit.objects.every(o=>o&&o.kind!=='hero'&&!o.target&&!o.locked&&!o.panel&&!o.text&&!o.landmark&&!o.unlock),'组合不能携带入口或交互')
   validate({format:project.format,start:'kit',maps:[{...makeMap('kit','组合',64),objs:kit.objects}]})
  }
 }
 const gates=new Set()
 const ids=new Set(project.maps.map(m=>m.id))
 if(project.opening!==undefined)check(['entry','draw'].includes(project.opening)&&project.screens,'开场界面不存在')
 if(project.screens!==undefined)check(validScreens(project.screens,ids),'界面图层或跳转位置无效')
 check(ids.size===project.maps.length&&ids.has(project.start))
 for(const m of project.maps){
  check(str(m.id,36)&&/^[a-z0-9-]{1,36}$/.test(m.id)&&str(m.title,36)&&num(m.n,12,64)&&['day','dawn','dusk','night'].includes(m.light)&&Array.isArray(m.tiles)&&m.tiles.length===m.n**2&&m.tiles.every(t=>str(t,1)&&Object.hasOwn(terrain,t)))
  check(Array.isArray(m.objs)&&m.objs.length<=1200&&new Set(m.objs.map(o=>o.id)).size===m.objs.length)
  if(m.environmentBuilt!==undefined)check(typeof m.environmentBuilt==='boolean','场景环境标志无效')
  if(m.style!==undefined)check(['estate','town','meadow','model'].includes(m.style),'未知场景画风')
  if(m.plazaGate!==undefined){
   const g=m.plazaGate
   check(g&&!Array.isArray(g)&&num(g.x,0,3470)&&num(g.y,0,1707)&&!gates.has(g.x+','+g.y),'广场入口坐标无效或重叠')
   gates.add(g.x+','+g.y)
  }
  const occupied=new Map()
  for(const o of m.objs){
   check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.hasOwn(items,o.kind)&&str(o.kind,18)&&num(o.id,1,1e8)&&num(o.x,0,m.n-1)&&num(o.y,0,m.n-1)&&num(o.h,0,40)&&num(o.v,0,2)&&num(o.r,0,3)&&str(o.name,32)&&str(o.text,240)&&str(o.target,36)&&typeof o.solid==='boolean'&&typeof o.locked==='boolean')
   check(!o.target||ids.has(o.target)||(o.target==='@plaza'&&o.kind!=='hero'),m.title+' · 目标场景不存在')
   if(o.panel!==undefined)check(str(o.panel,10)&&(!o.panel||Object.hasOwn(panels,o.panel)),'未知的练习面板')
   check(validParts(o),'模型部件无效')
   if(o.actor!==undefined)check(['villager','hero'].includes(o.kind)&&num(o.actor,0,12),'人物素材无效')
   if(o.landmark!==undefined)check(['stalls','trade','camp','news','bridge'].includes(o.landmark),'未知地标')
   if(o.unlock!==undefined)check(str(o.unlock,64)&&(!o.unlock||/^[a-z0-9][a-z0-9-]*$/.test(o.unlock)),'区域解锁标识无效')
   if(o.form!==undefined)check(forms(o)&&num(o.form,0,2),'建筑门面或树形无效')
   if(o.glow!==undefined)check(lightSources.includes(o.kind)&&num(o.glow,0,3),'灯光强度无效')
   if(o.tint!==undefined)check(str(o.tint,7)&&/^#[0-9a-f]{6}$/i.test(o.tint))
   if(o.slice!=null)check(num(o.slice,1,140))
   for(const [x,y] of cells(o)){
    check(inside(m,x,y),'组件越界')
    if(strict){
     check(land(m,x,y),m.title+' · '+o.name+' 位于水面或深渊')
     const k=idx(m,x,y)
     const list=occupied.get(k)||[]
     check(!list.some(a=>!layeredPair(a,o)&&(a.solid||o.solid||a.kind===o.kind)),m.title+' · 碰撞重叠')
     list.push(o);occupied.set(k,list)
    }
   }
  }
  if(strict){
   const p=hero(m)
   check(p&&m.objs.filter(o=>o.kind==='hero').length===1,m.title+' · 需放置一名旅人作为出生点')
   check(grid(m)[idx(m,p.x,p.y)],m.title+' · 出生点被遮挡')
   const graph=reach(m,p)
   for(const o of m.objs)if((o.target||o.text||o.panel)&&o!==p)check(nearby(m,graph,o),m.title+' · 无法走到'+o.name)
  }
 }
 return project
}
export function makeMap(id,title,n=36,tile='g'){
 return {id,title,n,light:'day',tiles:Array(n*n).fill(tile),objs:[]}
}
export const rand=(a,b=0,c=0)=>{let n=Math.imul(a+999,1597334677)^Math.imul(b+71,3812015801)^Math.imul(c+37,2246822519);n=Math.imul(n^n>>>15,2246822519);return ((n^n>>>13)>>>0)/4294967296}
export function initial(){
 let m=makeMap('quay','溪谷集市',40),town=m,serial=1
 const put=(kind,x,y,r=0,v=0,text='',target='')=>{
  const o={...obj(kind,x,y,r,v,serial++),text,target}
  if(spot(m,o)){m.objs.push(o);return o}
 }
 const fill=(x,y,w,d,s)=>{for(let i=x;i<x+w;i++)for(let j=y;j<y+d;j++)tiles(m,i,j,s)}
 for(let x=0;x<m.n;x++)for(let y=0;y<m.n;y++){
  const r=rand(x,y)
  const creek=28+Math.round(1.5*Math.sin(y*.43)+.04*(y-20))
  if(Math.abs(x-creek)<2)tiles(m,x,y,'w')
  else if(Math.abs(x-creek)===2)tiles(m,x,y,'a')
  else if((x-19)**2+(y-19)**2<31+r*6)tiles(m,x,y,'s')
  else if(Math.abs(y-19-Math.sin(x*.5)*.8)<1.6+r*.65||Math.abs(x-19-Math.cos(y*.36))<1.7+r*.8)tiles(m,x,y,'p')
  else if(Math.sin(x*.8)+Math.sin(y*.6)+r>.2)tiles(m,x,y,'m')
 }
 fill(25,18,7,3,'b');fill(17,10,5,5,'p')
 put('inn',12,12,0,0,'','hall')
 put('forge',21,11,1,0,'炉火正旺。磨好工具，再出发吧。')
 put('fountain',18,18,0,0,'一枚铜币沉入水中，映出山谷的星空。')
 put('stall',13,22,3,0,'今天只卖山谷里的草药。')
 put('market',17,25,2,1,'新摘的莓果！')
 put('tower',10,18,1,0);put('shop',22,23,2,0,'每本书都是一扇门。')
 put('cottage',8,23);put('cottage',21,5,0,2);put('market',23,16,1,0)
 put('hero',18,21);put('villager',17,17,3,0,'穿过木桥可以进入矿洞。')
 put('villager',22,19,0,1,'欢迎来到溪谷集市。').panel='tasks';put('villager',16,24,2,2)
 put('arch',32,18,1,0,'','mine')
 for(const [k,x,y,r] of [['lamp',16,16],['lamp',22,16],['lamp',16,22],['lamp',22,22],['banner',12,16],['banner',23,15],['cart',13,17],['barrel',11,17],['crate',12,17],['bench',18,15],['well',23,26],['bench',20,23],['sign',25,18],['oak',10,13],['maple',13,10],['pine',17,11],['oak',20,9],['pine',24,9],['oak',25,13],['oak',11,22],['maple',14,25],['oak',20,26],['pine',26,21],['flowers',24,21],['bush',17,16],['flowers',15,16],['flowers',21,16],['flowers',17,22],['flowers',23,22]])put(k,x,y,r)
 for(let j=0;j<5;j++){put('fence',9+j,20);put('fence',24,10-j,1);put('lamp',25+j*6,20)}
 for(let x=0;x<m.n;x++)for(let y=0;y<m.n;y++){
  const type=m.tiles[idx(m,x,y)],d=(x-19)**2+(y-19)**2,k=rand(x,y,1)
  if(!'gm'.includes(type))continue
  if(d>106&&k<.38)put(['pine','oak','pine','maple','willow'][Math.floor(rand(x,y,4)*5)],x,y,0,+(rand(x,y,2)<.15))
  if(k>.67)put(['bush','grass','rock','flowers','flowers','mushroom'][Math.floor(rand(x,y,7)*6)],x,y,0,x%3)
 }
 m=makeMap('hall','烛火酒馆',22,'v');const hall=m
 m.light='dusk';fill(3,3,16,16,'b');fill(9,6,4,13,'r');fill(6,9,10,5,'r')
 for(let i=3;i<19;i++){for(let j=0;j<3;j++){let a=put('wall',i,3);if(a)a.h=0}if(i>3)put('wall',3,i,1)}
 put('hero',11,16,2);put('arch',10,18,0,0,'','quay')
 for(let x of [5,13])for(let y of [9,14]){put('table',x,y);put('bench',x,y-1,2);put('bench',x,y+1)}
 for(let i=6;i<16;i+=2)put('table',i,6)
 for(let x of [4,17])for(let y of [4,8,12,16])put('lamp',x,y)
 for(let i=0;i<5;i++){put('barrel',5+i,4);put('crate',18,4+i)}
 put('campfire',10,11);put('banner',16,5);put('chest',15,4);put('villager',11,5,0,2,'热苹果酒刚煮好，坐一会儿吧。');put('villager',8,10)
 m=makeMap('mine','幽光矿道',28,'v');m.light='night'
 for(let x=1;x<27;x++)for(let y=1;y<27;y++)if((x-14)**2+(y-14)**2<104+rand(x,y)*48||Math.abs(y-14)<2)tiles(m,x,y,'f')
 fill(3,13,22,2,'b');put('hero',7,14);put('arch',3,13,1,0,'','quay')
 put('chest',21,14,0,0,'你发现了一颗月光石。').panel='bag';put('campfire',14,13)
 for(let i=0;i<90;i++){
  const x=3+Math.floor(rand(i,5)*22),y=3+Math.floor(rand(i,8)*22)
  if(Math.abs(y-14)<3)continue
  put(i%3===0?'mushroom':i%5===0?'crate':'rock',x,y,0,i%3)
 }
 for(let x=6;x<25;x+=4){put('lamp',x,12);put('lamp',x,16)}
 return {format:'blockshire.world.005',start:'quay',maps:[town,hall,m]}
}
