import {assembleForge} from './smithy.mjs'
import {makeKit} from './joints.mjs'
import {buildHouse} from './architecture.mjs'
import {buildTable,buildStall} from './furnishings.mjs'
import {growth} from './grove.mjs'

// Seeds determine morphology and inventory, never camera, crop or lighting.
const zero=[0,0,0]
const random=seed=>{
 let s=Math.imul(0x45d9f3b,seed+119)
 return n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return Math.floor(n*s/4294967296)}
}
export function buildTree(kit,seed=0,light='sun',style){
 const roll=random(seed),t=style??growth(light,32+roll(62),86+roll(25),roll(41)-20)
 const group='庭院阔叶树',options={group,seed,growth:t}
 kit.part('root','h_trunk',zero,options)
 kit.pin('root','branch',[0,0,54])
 kit.pin('root','foot',[0,0,0])
 kit.attach('leaves','h_crown','root','branch',[0,0,8],options)
 kit.attach('floor','h_shade','root','foot',zero,options)
}
export const recipes={
 house:['林屋',buildHouse],stall:['摊位',buildStall],table:['宴席',buildTable],tree:['阔叶树',buildTree],forge:['铁匠工坊',assembleForge]
}
// A lot is defined by its capacity and an entrance along the central path.
// Recipes emit ordinary components that can be split, regrouped and exported.
export function generate(put,id,seed){
 if(id==='commons'){const emit=put;put=(kind,x,y,...args)=>emit(kind,x+61,y+61,...args)}
 const groups=[],roll=random(seed)
 const spawn=(group,at,recipe,style={},variant=roll(10000))=>{
  const kit=makeKit(put,at,{group,...style})
  recipe(kit,variant)
  if(kit.errors().some(n=>n>1e-6))throw Error('装配接口未对齐')
  groups.push(kit)
 }
 const lawn=put('h_lawn',-88,-27,0,0,'草地',seed)
 lawn.sx=lawn.sy=2.15
 const cover=(x,y)=>{
  const n=roll(14)
  put(n===0?'h_daisy':n===1&&(id==='grove'||Math.max(Math.abs(x),Math.abs(y))>165||x>55&&y>55)?'h_berry':'h_turf',x,y,0,roll(4),'地被',roll(10000))
 }
 if(id==='grove'){
  // Space each pair by the sum of the crown radii, plus a walking gap.
  const row=['cool','sun','topiary'].map((light,i)=>{
   const age=[42,83,62][i]+roll(13)-6
   const variant=roll(10000),t=growth(light,age,[89,105,91][i]+roll(8),roll(29)-14)
   return {t,variant,radius:46*(.82+age*.003)*t.spread/100}
  })
  let start=-row.reduce((d,o)=>d+o.radius+6,0)+6
  row.forEach(({t,variant,radius},j)=>{
   const axis=(start+radius)*Math.SQRT1_2
   const depth=(j===1?55:42)+roll(7)
   spawn(['林荫树','老橡树','庭园树'][j],[depth+axis,depth-axis,0],(kit,n)=>buildTree(kit,n,t.light,t),{},variant)
   start+=radius*2+12
  })
  for(let i=0;i<75;i++)cover(roll(310)-135,roll(310)-135)
 }else if(id==='commons'){
  // Independent quadrants. Keep both walk axes clear for 32 world units.
  const step=88,hand=roll(2)?1:-1
  spawn('北院林屋',[-step-32,-step-48,0],buildHouse,{},seed)
  spawn('廊下摊位',[hand*step,-hand*step,0],buildStall,{size:1.32,turn:hand===1?0:3},seed)
  spawn('院中长桌',[-hand*step,hand*step,0],buildTable,{size:1.12,turn:hand===1?0:1},seed)
  const trees=[[-196,-50],[-49,-198],[-139,133],[137,-136],[204,-73],[-75,202]]
  trees.forEach(([x,y],i)=>{
   const exposure=i<2?'cool':i<4?'deep':'sun'
   spawn('庭院树 '+(i+1),[x+roll(9),y+roll(9),0],(kit,n)=>buildTree(kit,n,exposure),{size:i<2?1.04:.81,turn:roll(4)})
  })
  for(let j=-8;j<=8;j++){
   put('r_track',48*j,0,0,0,'东西土路',roll(10000))
   if(j)put('r_track',0,48*j-11*Math.sign(j),0,1,'南北土路',roll(10000))
  }
  for(let i=-17;i<=17;i++){
   const d=20*i
   put('h_slab',d,roll(7)-3,0,roll(4),'石径',4+roll(5))
   if(i)put('h_slab',roll(7)-3,d,0,roll(4),'石径',3+roll(6))
  }
  for(let i=0;i<460;i++){
   const x=roll(530)-300,y=roll(530)-300,u=Math.abs(x),v=Math.abs(y)
   if(Math.min(u,v)>21&&(Math.max(u,v)>148||x>42&&y>42||Math.min(u,v)<29))cover(x,y)
  }
 }else throw Error('未知装配方案')
 return groups
}
// A 48-unit strip ends at matching sockets. Variable shoulders and flecks
// stay local to the strip and travel with it. No camera-dependent profile.
function trail(g,seed){
 const roll=random(seed),length=48
 const material=['#a48459','#ad865e','#b38b61','#bb9568','#ba9265']
 g.section?.('路床')
 g.box(-24,-14,0,length,28,.09,material[2])
 for(const side of [-1,1]){
  g.section?.('草土交界')
  for(let a=0;a<12;a++){
   const x=4*a-24,w=3+roll(5),edge=12+roll(6)
   g.box(x,side===1?10:-edge,.015,w,edge-10,.08,material[2])
   g.box(x,side===1?edge:-edge-2,.02,w,2,.09,roll(2)?'#9a985f':'#99965f')
   g.box(x+roll(3),side*edge,.06,2,1+roll(2),.08,roll(2)?'#839b60':material[1])
  }
 }
 g.section?.('路面碎石')
 for(let i=0;i<18;i++){
  const x=roll(45)-23,y=roll(24)-12
  g.box(x,y,.1,1+roll(5),.8+roll(3),.05,material[roll(5)])
  if(i%3===0)g.box(x+2,y-1,.1,2,1,.06,'#c09e74')
 }
}
export default function install({scene,part}){
 part('r_track','土路 · 直段','地形 · 道路',trail)
 for(const [id,name,width,height] of [['grove','林木试验场',476,204],['commons','自由搭建 · 庭院',680,464]]){
  scene(id,name,{width,height,background:'#617955'},({put})=>generate(put,id,17))
 }
}
