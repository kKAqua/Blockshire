// A screen references a live map, not a rasterised background. Coordinates
// are percentages of the viewport so each layer also works on touch screens.
export const screenNames={entry:'欢迎页',draw:'创世抽卡'}
const layer=(text,x,y,size,action='',color='#fff3cb')=>({text,x,y,size,action,color,visible:true})
export function newScreens(){
 return {
  entry:{map:'market',shade:32,layers:[
   layer('B L O C K S H I R E',50,33,48),
   layer('河畔镇 · 第一季',50,43,17,'','#b7ead4'),
   layer('开始旅程',50,71,18,'draw')]},
  draw:{map:'farm-0-0',shade:46,layers:[
   layer('选择你的起点',50,23,32),
   layer('小木屋',23,54,16,'farm-0-0'),layer('别墅',50,54,16,'farm-0-1'),layer('树屋',77,54,16,'farm-0-2'),
   layer('体验模式 · 不签名，也不铸造资产',50,80,13,'','#dae5e2')]}
 }
}
export function validScreens(screens,ids){
 return !!screens&&Object.keys(screens).length===2&&Object.keys(screenNames).every(key=>{
  const screen=screens[key]
  return screen&&ids.has(screen.map)&&Number.isInteger(screen.shade)&&screen.shade>=0&&screen.shade<=90&&
    Array.isArray(screen.layers)&&screen.layers.length>=1&&screen.layers.length<=32&&screen.layers.every(o=>
     o&&typeof o.text==='string'&&o.text.length<=80&&typeof o.visible==='boolean'&&
     typeof o.color==='string'&&/^#[a-f0-9]{6}$/i.test(o.color)&&Number.isInteger(o.x)&&o.x>=0&&o.x<=100&&Number.isInteger(o.y)&&o.y>=0&&o.y<=100&&
     Number.isInteger(o.size)&&o.size>=10&&o.size<=80&&typeof o.action==='string'&&(!o.action||ids.has(o.action)||Object.hasOwn(screenNames,o.action)))
 })
}
export function drawScreen(host,screen,editing,index,choose,move){
 host.hidden=!screen
 host.replaceChildren()
 if(!screen)return
 host.style.background='rgba(11,15,33,'+screen.shade/100+')'
 for(const [i,o] of screen.layers.entries()){
  if(!o.visible)continue
  const el=document.createElement(o.action?'button':'span')
  el.textContent=o.text
  el.className='caption'+(editing&&index===i?' selected':'')
  Object.assign(el.style,{left:o.x+'%',top:o.y+'%',color:o.color,fontSize:'clamp(11px,'+(o.size/7)+'cqw,'+o.size+'px)'})
  host.append(el)
  if(!editing){
   if(o.action)el.onclick=()=>choose(o.action)
   continue
  }
  el.onpointerdown=e=>{
   e.preventDefault()
   el.setPointerCapture(e.pointerId)
   const rect=host.getBoundingClientRect(),x=e.clientX,y=e.clientY
   const coord=(v,d)=>Math.round(Math.max(0,Math.min(100,v+d*100)))
   let a=o.x,b=o.y
   el.onpointermove=ev=>{
    a=coord(o.x,(ev.clientX-x)/rect.width);b=coord(o.y,(ev.clientY-y)/rect.height)
    el.style.left=a+'%';el.style.top=b+'%'
   }
   el.onpointercancel=()=>{el.onpointermove=null;choose(i)}
   el.onpointerup=()=>{el.onpointermove=null;move(i,a,b)}
  }
 }
}
