// Stage coordinates use scene units at the bottom centre of each object.
// Keep the native poses separate from edits, so reset and hidden layers stay selectable.
import {furniture,clamp,frameFor,fields} from './geometry.mjs'
import {roomFor} from './rooms.mjs'
import {ranches} from './ranch.mjs'
import {propSize} from './props.mjs'
import {imageFor} from './scene.mjs'

const number=(v,fallback)=>Number.isFinite(v)?v:fallback
const scaleOf=value=>clamp(number(value,1),.05,20)
const title=k=>k.charAt(0).toUpperCase()+k.slice(1)
const key=i=>'prop-'+i
const garden={x:fields[4].x,y:fields[4].y+51,w:218,h:121}

function definitions(s){
  if(s.ranch)return ranches[s.region].pens.map(({label,center:[x,y],species},i)=>{
    const small=['chicken','duck','peacock'].includes(species)
    return {key:key(i),name:label,x,y,w:small?36:56,h:small?32:43}
  })
  if(s.indoor)return roomFor(s).lights.map(([x,y,r,kind],i)=>{
    const [w,h]=kind==='fire'?[34,36]:kind==='wax'?[14,14]:[26,24]
    return {key:key(i),name:({wax:'Candle',fire:'Fireplace',blue:'Blue light',moon:'Moonlight'}[kind]||'Warm light')+' '+(i+1),x,y,w,h}
  })
  return furniture(s.region,s.house).map(([kind,x,y],i)=>{
    const [w,h]=propSize(kind)
    return {key:key(i),name:kind==='lantern'?(i===5?'East lantern':'West lantern'):title(kind),x,y,w,h}
  }).concat({key:key(8),name:'Garden plots',...garden})
}

function fit(s,aspect){
  const [w,h]=s.indoor?[836,470]:[768,512]
  const width=Math.abs(w-h*aspect)<2?w:Math.max(w,Math.ceil(h*aspect))
  const height=Math.abs(h-w/aspect)<2?h:Math.max(h,Math.ceil(w/aspect))
  const actorScale=s.indoor?frameFor(s.actor,w/h,true,s.house,1,null,0).actorScale:1
  return {x:(w-width)/2,y:(h-height)/2,w:width,h:height,actorScale}
}

function clearSpawn(free,p,original){
  if(free(p.x,p.y))return p
  // A newer prop can cover a saved start. Stay on the same walkable island.
  for(let radius=3;radius<=128;radius+=3){
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      const x=Math.round(p.x+Math.sin(a)*radius),y=Math.round(p.y+Math.cos(a)*radius)
      if(free(x,y))return {...p,x,y}
    }
  }
  return original
}

export function studioStage(s,host,controls){
  const defaults=definitions(s)
  const original={...s.actor}
  const native=s.ranch||s.indoor?null:furniture(s.region,s.house)
  let poseStamp,geometryStamp,currentBackground,backgroundRequest=0
  const live=()=>host.preview===true
  const visible=k=>host.visible?.(k)!==false
  function pose(def){
    const {key,x,y}=def,edit=host.settings?.props?.[key]
    return {x:number(edit?.x,x),y:number(edit?.y,y),scale:scaleOf(edit?.scale),hidden:!!edit?.hidden||!visible(key)}
  }
  function geometry(){
    const posed=defaults.map(pose)
    const stamp=JSON.stringify(posed)
    if(stamp===geometryStamp)return
    geometryStamp=stamp
    s.stageItems=posed
    if(!native)return
    s.furnishings=[]
    native.forEach(([kind,,,rx,ry],i)=>{
      const {x,y,scale,hidden}=posed[i]
      if(!hidden)s.furnishings.push([kind,x,y,rx*scale,ry*scale,scale])
    })
    // The group anchor is the south tip of the diamond. Preserve each plot
    // index and spatial offset so harvests stay attached when the beds move.
    const bed=posed[native.length]
    s.bedScale=bed.scale
    s.plotCenters=bed.hidden?[]:fields.map(({x,y})=>({
      x:bed.x+(x-garden.x)*bed.scale,y:bed.y+(y-garden.y)*bed.scale
    }))
    controls.rebuild()
    poseStamp=null
  }
  function apply(){
    const options=host.settings||{}
    s.heroScale=scaleOf(options.heroScale)
    s.night=!!options.night
    s.weather=['fair','rain','snow'].includes(options.weather)?options.weather:s.region===2?'snow':'fair'
    geometry()
    const p=options.spawn
    const spawn={x:number(p?.x,original.x),y:number(p?.y,original.y),face:['front','back','left','right'].includes(p?.face)?p.face:original.face}
    const stamp=JSON.stringify([spawn,live()])
    if(stamp!==poseStamp){
      poseStamp=stamp
      controls.reset()
      Object.assign(s.actor,live()?clearSpawn(controls.valid,spawn,original):spawn,{walk:false,stride:0})
    }
    controls.refresh()
  }
  async function update(){
    apply()
    const path=host.settings?.background||null
    if(path===currentBackground){controls.draw();return}
    currentBackground=path
    const seq=++backgroundRequest
    try{
      const art=path?await imageFor(path):null
      if(seq===backgroundRequest)s.customBG=art
    }catch(e){
      if(seq!==backgroundRequest)return
      s.customBG=null;currentBackground=null
      console.warn('Background unavailable',e)
    }
    if(seq===backgroundRequest)controls.draw()
  }
  function prepare(){
    s.heroHidden=!visible('hero')
    // Rules can change in play without a manual inspector update.
    if(s.stageItems&&defaults.some(({key},i)=>s.stageItems[i].hidden!==
        (!!host.settings?.props?.[key]?.hidden||!visible(key))))geometry()
  }
  function report(view,baseScale){
    if(!host.world||!s.actor)return
    const {x,y,w,h}=view
    const actor={x:s.actor.x,y:s.actor.y,face:s.actor.face}
    host.world({x,y,w,h,baseScale,actor,props:defaults})
  }
  host.runtime={update,valid:controls.valid,hero(id){controls.hero(id);controls.draw()}}
  return {update,report,prepare,fit:aspect=>fit(s,aspect),editing:()=>!live(),link:action=>host.link(action)}
}
