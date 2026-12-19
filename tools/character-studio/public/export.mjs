import {W,H,ground,dirs,paint,pixels} from './human.mjs'
import {fixedPixels} from './fixed-races.mjs'
import {normalize,describe} from './model.mjs'
import {resting,walkFrameMs} from './idle.mjs'

// The first four rows match the component kit. Append the complete
// idle strips for front and both sides below those four rows.
const scale=8, columns=10
const range=n=>Array.from({length:n},(_,i)=>i)
export function layout(t,timing){
 const extended=dirs.filter(dir=>resting(t,dir,false))
 const cells=[],animations={}
 function add(dir,walk,row,start,count){
   const key=dir+(walk?'-walk':'-idle')
   const strip=range(count).map(phase=>{
     const cell={dir,walk,phase,x:(start+phase)*W,y:row*H}
     cells.push(cell)
     return {phase,x:cell.x,y:cell.y}
   })
   if(!walk&&extended.includes(dir)){
     // Each primary row retains two standard idle cells for compatible readers.
     if(row<dirs.length)return
     const frames=[]
     for(const phase of timing.frames){
       const last=frames[frames.length-1]
       if(last?.phase===phase)last.ticks++
       else frames.push({...strip[phase],ticks:1})
     }
     for(const frame of frames)frame.durationMs=frame.ticks*1000/timing.fps
     animations[key]={fps:timing.fps,frames}
   }else{
     const durationMs=walk?walkFrameMs(dir):390
     animations[key]={frames:strip.map(frame=>({...frame,durationMs}))}
   }
 }
 dirs.forEach((dir,i)=>{
   add(dir,false,i,0,2)
   add(dir,true,i,2,8)
 })
 extended.forEach((dir,i)=>add(dir,false,dirs.length+i,0,timing.cols))
 const width=columns*W,height=(dirs.length+extended.length)*H
 return {cells,width,height,animations,rows:[...dirs,...extended.map(d=>d+'-idle')]}
}

// All live previews, exports and new archive revisions use this dispatcher.
export function frameFor(t,dir,phase,moving,token){
 return token?.fixed?fixedPixels(token.id,dir,phase,moving):pixels(t,dir,phase,moving)
}

export function buildExport(t,kind,dir='front',phase=0,moving=false,timing,identity={},token=null){
 const fixed=token?.fixed
 t=fixed?{}:normalize(t)
 if(!dirs.includes(dir))dir='front'
 const recipe=fixed?{fixed:true,race:{code:token.code,name:token.race}}:describe(t)
 const stem='blockshire-'+recipe.race.name.toLowerCase()+(fixed?'':'-'+recipe.gender.name.toLowerCase())
 const animation=dir+(moving?'-walk':'-idle')
 const pngName=stem+'-'+animation+'.png',sheetName=stem+'-sheet.png'
 const sheet=kind==='png'?null:layout(t,timing)
 if(kind==='json'){
   const {width,height,animations}=sheet
   const data={
     ...identity,...recipe,
     pose:{filename:pngName,animation,phase,scale,width:W*scale,height:H*scale},
     sheet:{
       filename:sheetName,width,height,cell:[W,H],anchor:[W/2,ground],
       rows:sheet.rows,
       columns:['idle-0','idle-1',...range(8).map(i=>'walk-'+i)],
       animations
     }
   }
   return {filename:stem+'.json',href:'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(data,null,2))}
 }
 const canvas=document.createElement('canvas')
 canvas.width=sheet?.width??W*scale
 canvas.height=sheet?.height??H*scale
 const ctx=canvas.getContext('2d')
 if(kind==='png')paint(ctx,frameFor(t,dir,phase,moving,token),0,0,scale)
 else if(kind==='sheet'){
   for(const cell of sheet.cells)
     paint(ctx,frameFor(t,cell.dir,cell.phase,cell.walk,token),cell.x,cell.y)
 }else throw new RangeError('Unsupported export type')
 return {filename:sheet?sheetName:pngName,href:canvas.toDataURL('image/png')}
}
