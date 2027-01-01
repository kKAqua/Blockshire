// River Market is one connected map. The market, bridge and four other
// directory entries focus live objects in this map, never copied scenes.
import {makeMap,rand,obj,tiles,size,cells,land,idx} from './world.mjs'

export function marketMap(){
 const m=makeMap('market','河畔市场',64),occupied=new Set()
 m.style='town'
 m.environmentBuilt=true
 const project=(x,y)=>[(x-29-y+35)*16,(x-29+y-35)*8]
 const unproject=(u,v)=>[29+u/32+v/16,35-u/32+v/16]
 const paths=[
  [[-90,5],[-210,23],[-324,15],[-413,-43],[-530,-49],[-620,-18],[-751,-35]],
  [[-54,-43],[-64,-122],[-6,-188],[30,-296],[108,-442]],
  [[62,-51],[88,-106],[164,-137],[294,-136],[353,-183],[424,-209]],
  [[70,-22],[156,-38],[264,-18],[359,-45],[448,0],[537,44],[609,12],[773,24]],
  [[41,54],[84,100],[64,186],[16,226],[-27,343],[-65,480]],
  [[-47,44],[-117,108],[-122,154],[-194,197],[-260,283]],
  [[167,154],[208,195],[287,212],[346,236],[406,222]],
  [[-128,153],[-12,186],[132,159],[220,104],[287,76],[324,5]],
  [[-275,112],[-187,163],[-104,151]],
  [[-400,130],[-328,115],[-293,51],[-184,39]]
 ]
 const edges=paths.flatMap(path=>path.slice(1).map(([u,v],i)=>{
  const [x,y]=path[i],a=u-x,b=(v-y)*1.6
  return (p,q)=>{
   const dx=p-x,dy=(q-y)*1.6,t=Math.max(0,Math.min(1,(dx*a+dy*b)/(a*a+b*b)))
   return (dx-a*t)**2+(dy-b*t)**2
  }
 }))
 // Winding river outside the market, straight only beneath the masonry.
 for(let y=0;y<m.n;y++)for(let x=0;x<m.n;x++){
  const [u,v]=project(x+.5,y+.5),j=rand(x,y,195)
  const radius=Math.hypot(u,v*1.74),radius2=Math.hypot(u,v*1.48)
  const band=44+.5*Math.sin(y*.3)+.5*Math.cos(x*.37)+j*12
  const lane=radius>109+10*Math.sin(v*.13)+j*8&&
   (radius2<164+j*18||edges.some(d=>d(u,v)<band*band))
  const bend=Math.max(0,y-25)
  const center=44+Math.max(0,Math.min(1,(17-y)/9))*(3.4*Math.sin(y*.425)+2)+bend*1.61+.8*Math.sin(bend*.61)
  const river=Math.abs(x+.5-center)<3.3+j*.47
  const bridge=x>=40&&x<48&&y>=19&&y<=23
  const sand=Math.abs(x+.5-center)<5.1+j*.5
  const moss=Math.sin(x*.4)+Math.sin(y*.8)+j>1.7||radius>540
  tiles(m,x,y,bridge?'s':river?'w':lane?'p':sand?'a':moss?'m':'g')
 }
 function place(kind,x,y,attributes={}){
  const o=Object.assign(obj(kind,x,y,0,0,m.objs.length+1),attributes)
  const footprint=cells(o)
  if(footprint.some(([i,j])=>!land(m,i,j)||occupied.has(idx(m,i,j))))return
  for(const [i,j] of footprint)occupied.add(idx(m,i,j))
  m.objs.push(o)
  return o
 }
 // Layout is composed in the projected view. Registration rounds each
 // footprint around its centre once, before it enters the editable map.
 function at(kind,u,v,props={},radius=0){
  const [w,d]=size({kind,r:props.r||0}),[x,y]=unproject(u,v)
  const a=Math.round(x-w/2),b=Math.round(y-d/2)
  for(let r=0;r<=radius;r++){
   for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
    if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
    const o=place(kind,a+i,b+j,props)
    if(o)return o
   }
  }
 }
 function anchor(kind,u,v,props={}){
  const result=at(kind,u,v,props,4)
  if(!result)throw Error('河畔市场缺少 '+kind)
  return result
 }
 anchor('hero',-16,88)
 anchor('riv-spring',0,0,{text:'新芽在泉水中闪着光。',glow:2})
 // The five shop thresholds lead into their own editable interiors.
 for(const [id,x,y] of [['tavern',-244,-86],['forge',236,-84],['tailor',-398,103],['furnisher',-164,320],['fishery',728,-36]])
  anchor('riv-'+id,x,y,{target:id+'-0'})
 anchor('riv-produce',-229,104,{landmark:'stalls',text:'清晨从平原送来的蔬果，还带着露水。'})
 anchor('riv-trade',181,128,{landmark:'trade',text:'行商们在这里交换各地的收成。'})
 anchor('riv-camp',357,185,{landmark:'camp',text:'旅人们把一路上的见闻留在篝火旁。'})
 anchor('riv-shed',119,320,{text:'仓库外墙上挂着收货清单。'})
 anchor('riv-smithyard',218,28,{text:'盾牌和农具刚从工坊送来。'})
 anchor('riv-board',-148,4,{landmark:'news',text:'河畔市集公告 · 从这里可以查看委托。',panel:'tasks'})
 anchor('riv-waste',-351,148,{text:'这里可以整理背包。',panel:'bag'})
 for(const [i,x,y,name] of [[0,-46,386,'南行 · 平原农场'],[1,570,56,'东行 · 海岸农场'],[2,18,-218,'北行 · 雪地农场']]){
  anchor('sign',x,y,{name,target:'farm-'+i+'-0',r:i===1?1:0})
 }
 for(const y of [19,23])for(let x=40;x<48;x+=2){
  const landmark=x===40&&y===23
  if(!place('riv-parapet',x,y,landmark?{landmark:'bridge',name:'河畔石桥 · 南岸护栏'}:{}))throw Error('石桥选址冲突')
 }
 for(const x of [39,48])for(const y of [19,23])place('riv-brazier',x,y,{glow:2})
 for(const [x,y,name,text,r,v] of [
  [-153,115,'花梨','南边的路通往平原农场。',0,0],
  [139,17,'朔','灯亮的时候，石桥上可以看到鱼群。',1,1],
  [87,94,'诺拉','欢迎来市集。',3,2],
  [268,178,'篝火商人','下一站是海岸，过了石桥向东走。',1,0],
  [-188,-14,'蓝灯酒馆店员','二楼窗台的灯，还会等到最后一位旅人。',3,1],
  [616,28,'船长','河面起风了。',1,1]
 ])anchor('villager',x,y,{name,text,r,v})
 for(const [x,y,r] of [[-60,-88,0],[64,-88,1]])at('bench',x,y,{r},1)
 for(const [x,y] of [[-102,-71],[95,-65],[-265,-4],[279,18],[-263,143],[217,156],[65,235],[-85,242],[-446,126],[565,-37],[176,322],[-22,352],[341,-168],[63,-235],[753,51]])
  at('lamp',x,y,{r:x<0?1:0},1)
 for(const [x,y,r] of [[-313,153,1],[249,122,1],[-338,-8,1],[85,-131,1],[506,-69,1],[-31,-228,0],[632,65,1],[54,361,0]])
  at('riv-pennants',x,y,{r},1)
 for(const [x,y] of [[-79,-16],[80,-15],[-55,47],[55,47]])at('riv-votive',x,y,{glow:1},1)
 for(const [x,y,r,n] of [[78,-117,0,5],[-82,-122,1,4],[-345,163,0,5],[245,153,0,6],[49,279,1,4],[-466,66,1,5],[542,-90,1,5],[-320,-113,0,5]]){
  const [a,b]=unproject(x,y).map(Math.round)
  for(let i=0;i<n;i++)place('fence',a+(r?0:i),b+(r?i:0),{r})
 }
 for(const [k,x,y] of [['cart',-307,79],['barrel',-320,-55],['barrel',-303,-48],['crate',-264,110],['crate',136,151],['barrel',164,164],['cart',164,358],['barrel',562,-34],['log',-171,370],['crate',78,333],['crate',72,351],['crate',-362,112]])at(k,x,y,{},1)
 for(const [u,v] of [[-88,10],[87,14],[-68,-43],[58,-50],[30,44],[-26,44],[39,-57],[-16,-57],[-100,-23],[105,-4]])at('flowers',u,v,{},1)
 for(const [u,v] of [[-348,-4],[-333,-12],[-150,-25],[-130,-32],[-110,-40],[137,-59],[280,-25],[305,-24],[252,46],[277,32],[223,131],[-226,131],[-194,137],[-176,135],[287,117],[-336,134],[-391,159],[549,19],[511,53],[390,227],[240,50]])
  at('bush',u,v,{v:u%3===0?1:0},1)
 for(const [x,y,v] of [[-419,-57,1],[-118,-184,0],[121,-166,0],[352,-48,1],[-338,81,0],[-287,256,1],[324,115,0],[251,303,1],[496,202,1],[-440,178,0],[-383,234,0],[-553,-12,0],[-576,-70,0],[739,-44,0]])at('riv-grove',x,y,{v,form:x===352?1:x===-419?2:0},1)
 // Woodland stops at the lane verges. No vegetation is baked into the turf.
 for(let y=0;y<m.n-1;y++)for(let x=0;x<m.n-1;x++){
  const [u,v]=project(x+1,y+1),roll=rand(x,y,43),r=Math.hypot(u,v*1.55)
  const grass=(i,j)=>'gm'.includes(m.tiles[idx(m,i,j)])
  if(!grass(x,y)||!grass(x+1,y)||!grass(x,y+1)||!grass(x+1,y+1)||r<205)continue
  if(u>555&&u<811&&v>0&&v<125||Math.abs(u)<80&&v< -115&&v> -263)continue
  if(v>320&&((u> -20&&u<220)||(u< -60&&u> -270)))continue
  if(v< -157||u< -430||v>356||u>721||u>405&&v>146||u>301&&v< -101||u< -312&&v>206){
   if(roll<.26){
    const kind=roll<.106?'riv-grove':roll<.22?'oak':'pine'
    const form=kind!=='riv-grove'?0:roll<.017?2:roll<.05?1:0
    place(kind,x,y,{v:rand(x,y,74)>.73?1:0,r:y%4,form})
   }
  }
 }
 for(let y=0;y<m.n;y++)for(let x=0;x<m.n;x++){
  const [u,v]=project(x+.5,y+.5),r=rand(x,y,71)
  if(Math.hypot(u,v*1.7)<116)continue
  const t=m.tiles[idx(m,x,y)]
  if(t==='a'&&r<.28)place(r<.11?'rock':'grass',x,y)
  if('gm'.includes(t)&&r<.145)place(r<.04?'flowers':r<.085?'grass':r<.105?'rock':'bush',x,y,{v:x%2})
 }
 return m
}
