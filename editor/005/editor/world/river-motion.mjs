// Keep tiny screen-space paths, never the mesh or its depth buffer, alive
// across frames. The same visibility and part switches apply to particles.
export function riverMotion(view,id,enabled,cutoff,seed,translate){
 const {V,w,depth}=view,paths=[]
 function visible(group,name,origin,slack=3){
  const point=translate(origin,group,name)
  if(point[1]>cutoff)return
  const [x,y,z]=V(point),a=Math.round(x),b=Math.round(y)
  if((depth[a+b*w]??-1000)<=z+slack)return [a,b]
 }
 function trail(kind,origin,n=1){
  if(!origin)return
  for(let i=0;i<n;i++)paths.push({kind,origin,phase:i/n+seed*.17})
 }
 const chimneys={
  tavern:[[53,164,-46]],fishery:[[1,158,10]],forge:[[-15,167,10],[21,160,15]]
 }
 if(enabled('roof','chimney')){
  for(const p of chimneys[id]||[])trail('mist',visible('roof','chimney',p,7),6)
 }
 if(id==='forge'&&enabled('deck','kiln')){
  trail('mist',visible('deck','kiln',[-19,105,81],7),4)
  trail('spark',visible('deck','kiln',[0,8,100],4),8)
 }
 if(id==='camp'&&enabled('deck','fire'))trail('spark',visible('deck','fire',[47,15,20],7),10)
 if(id==='votive'&&enabled('base','flames')){
  for(const p of [[-3,10,2],[4,9,1],[0,13,-3]])trail('wick',visible('base','flames',p))
 }
 if(id==='grove'&&enabled('base','foliage')){
  // Only attach a falling leaf to a visible branch tip.
  for(const point of [[32,56,30],[14,56,-30],[-32,54,22]])trail('leaf',visible('base','foliage',point,18))
 }
 if(id==='spring'&&enabled('spouts')){
  for(let i=0;i<4;i++){
   const angle=i*Math.PI/2
   const arc=Array.from({length:41},(_,j)=>{
    const t=j/40,r=22+29*t,h=41+7*Math.sin(t*Math.PI)-23*t*t
    return visible('spouts',null,[Math.cos(angle)*r,h+1.5,Math.sin(angle)*r])
   })
   if(arc.some(Boolean))trail('arc',arc,3)
   if(arc[40])trail('ripple',arc[40],2)
  }
 }
 return paths.length?animate(paths):null
}

function animate(paths){
 return (g,px,py,z,time)=>{
  const opacity=g.globalAlpha
  function dot(x,y,color,alpha=1,w=1,h=1){
   g.fillStyle=color
   g.globalAlpha=opacity*alpha
   g.fillRect(px+Math.round(Math.round(x)*z),py+Math.round(Math.round(y)*z),Math.ceil(z*w),Math.ceil(z*h))
  }
  for(const {kind,origin,phase} of paths){
   const offset=phase+origin[0]*.137
   if(kind==='arc'){
    const j=Math.floor(41*((phase+time/870)%1)),p=origin[j],tail=origin[j-1]
    if(p)dot(p[0],p[1],'#ebffff')
    if(tail)dot(tail[0],tail[1],'#bcfff7',.7)
    continue
   }
   const [x,y]=origin
   if(kind==='mist'){
    const t=(offset+time/3150)%1,w=3+Math.floor(t*6)
    const a=x+8*t+3*Math.cos(t*9),b=y-39*t
    dot(a,b,'#fff0cd',.45*(1-t),w,w)
    dot(a-2,b+1,'#f7e5d6',.38*(1-t),w,w-2)
   }else if(kind==='spark'){
    const t=(offset+time/790)%1,u=Math.sin(phase*31+time/271)
    dot(x+7*u,y-t*(13+u*4),t>.5?'#ff8b34':'#ffef8c',1-t,1,t<.45?3:1)
   }else if(kind==='wick'){
    dot(x,y-1+Math.sin(time*.01+offset)*.82,'#fffec6',.92,1,2)
   }else if(kind==='leaf'){
    const t=(offset+time/7400)%1
    if(t<.54)dot(x+Math.sin(t*29)*4+t*23,y+t*86,'#e3cf70',.75-1.3*t,2)
   }else if(kind==='ripple'){
    const t=(offset+time/1140)%1
    for(const s of [-1,1]){
     dot(x-1,y+s*t*4,'#b8fff5',1-t,3)
     dot(x+s*t*7,y,'#8adbd4',1-t,1,2)
    }
   }
  }
  g.globalAlpha=opacity
 }
}
