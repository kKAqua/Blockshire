import {foliage} from './nature.mjs'
import {ranches} from './ranch.mjs'
import {drawAnimal} from './ranch-animals.mjs'

const {sin,cos,round,PI}=Math
const forest=[[18,28,16,10,-6],[67,7,22,8,8],[112,26,16,10,7],[48,188,11,8,-6],
 [269,135,16,11,6],[288,67,18,11,6],[362,56,17,12,6],[394,22,18,10,-8],
 [586,28,27,13,7],[652,14,19,12,-7],[691,74,15,8,-6],[62,452,18,11,8],
 [186,471,20,12,-6],[109,438,11,9,6],[273,490,16,11,6],[519,457,19,12,-6],
 [574,410,16,10,6],[639,450,22,14,9],[716,401,20,13,-8],[740,456,23,10,8]]
const coast=[[29,31,23,12,-12],[102,33,23,12,16],[241,19,17,10,-6],[320,21,27,14,13],
 [398,40,19,13,-6],[496,16,15,12,-10],[554,25,23,17,13],[655,35,25,15,-16],
 [731,32,26,13,19],[649,91,19,11,6],[28,89,15,11,-6],[91,143,14,9,-8],[31,174,12,15,-9],
 [62,208,19,14,13],[72,303,19,14,15],[14,387,14,12,-12],[106,454,21,13,12],
 [172,484,26,14,-14],[216,451,16,10,7],[558,442,12,14,-10],[615,458,20,16,14]]
const highland=[[63,32,20,11,-7],[101,11,20,8,8],[282,70,17,10,6],[358,66,17,11,-5],
 [301,15,23,10,9],[572,26,19,11,7],[642,24,19,11,-7],[661,82,18,11,-8],
 [31,207,18,10,5],[35,238,19,10,-7],[25,309,15,11,-6],[37,398,14,10,-7],
 [141,450,20,11,6],[207,477,21,12,-8],[556,416,14,12,-7],[637,464,21,12,6]]
const lights=[[[137,83],[211,79],[192,135],[155,177],[231,162],[86,172]],
 [[206,128]],[[155,181],[231,162],[191,132],[87,171]]]

function polygon(c,points,fill,stroke,w=1){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=color;c.fill()
}
// The four linen sails rotate together in the tilted plane of the windshaft.
// Their long spars carry the fabric. The brass hub stays fixed on the tower.
function mill(c,t){
  c.save()
  c.translate(190,68)
  c.transform(.94,-.12,0,.96,0,0)
  c.rotate(PI*.24+t*.237)
  const oak='#42232a'
  for(let i=0;i<4;i++){
    c.rotate(PI/2)
    polygon(c,[[4,-2],[71,-2],[71,2],[4,2]],'#9f572a',oak,1.3)
    polygon(c,[[13,-4],[69,-14],[69,14],[13,4]],'#ac6232',oak,1.6)
    polygon(c,[[15,-2],[67,-11.5],[67,11.5],[15,2]],'#ffe4ac','#75402c')
    polygon(c,[[16,1],[64,7.5],[67,-10],[67,11]],'#edb875')
    for(const x of [28,45,60]){
      const w=(x-5)*.167
      polygon(c,[[x-1,-w],[x+1,-w],[x+1,w],[x-1,w]],'#cd834e')
      c.fillStyle='#fff4cb';c.fillRect(x+1,-w+1,1,2*w-2)
    }
    for(const y of [-13,13]){
      circle(c,69,y,2.3,oak);circle(c,69,y,1.5,'#c88137');circle(c,68.6,y-.6,.7,'#ffe594')
    }
    polygon(c,[[13,-4],[69,-14],[69,-13],[13,-3]],'#fbb955')
  }
  for(const [radius,tint] of [[11,oak],[9.5,'#a65729'],[8,'#ffc268'],[7,'#cc7a32'],[4,oak],[3,'#ffaa42']])circle(c,0,0,radius,tint)
  circle(c,-1,-1,1.2,'#fff1ab');c.restore()
}

function water(c,t,region){
  c.save()
  for(let i=0;i<66;i++){
    const phase=(t*(.28+.028*(i%6))+i*.281)%1
    const x=round(718+36*sin(i*2.1)+(region===1?21-phase*27:8*sin(i+3*phase)))
    const y=round(165+(i*41)%213+(region===1?4:17)*phase)
    if(x<707&&y>=277&&y<358||x<697&&y<203||region===2&&x<723)continue
    c.globalAlpha=.78*sin(phase*PI)**2
    c.fillStyle=i%4?'#e4fff8':'#78dee1'
    c.fillRect(x,y,1+(i%4),1)
    if(i%5===0)c.fillRect(x+1,y-1,1,3)
  }
  if(region===1)for(const [start,end,shore] of [[132,190,730],[209,274,708],[362,397,705]]){
    for(let y=start;y<end;y++){
      const f=t*1.8+sin(y*.18)+.042*y,x=round(shore+9*sin(.05*y)+12*cos(f))
      c.globalAlpha=.63*(.56+.44*sin(y*.81+f))*sin((y-start)/(end-start)*PI)
      c.fillStyle='#e0ffff';c.fillRect(x,y,2+round(1.5*cos(f)),1)
    }
  }
  for(const [x,y] of [[510,98],[595,305]]){
    c.globalAlpha=.6+.36*cos(t*3+x)
    c.fillStyle='#e0ffff';c.fillRect(x+round(sin(t*2)*4),y,3,1)
  }
  c.restore()
}

const heart=['01100110','12211221','12322221','12222221','01222210','00122100','00011000']
function affection(c,x,y,dt){
  if(dt<0||dt>1.7)return
  c.save()
  c.globalAlpha=Math.min(1,(1.7-dt)*2.5)
  c.translate(round(x)-6,round(y-dt*12))
  heart.forEach((line,v)=>[...line].forEach((n,u)=>{
    if(n==='0')return
    c.fillStyle=['','#68253b','#ff6674','#ffe3c2'][n];c.fillRect(u*1.5,v*1.5,1.5,1.5)
  }))
  c.restore()
}
// Each animal follows a short route wholly within its fenced area. Idle
// holds, grazing and the return leg use separate phases to avoid foot sliding.
function inhabitant(c,s,pen,t){
  const i=pen.pen,phase=i*4.7+s.region*1.9,span=[24,20,16][i]
  const item=s.stageItems?.[i]
  if(item?.hidden)return
  const p=(t*.68+phase)%(PI*2)
  const v=sin(p)
  const lane=s.editing?0:Math.max(-1,Math.min(1,v*1.5))
  const walking=!s.editing&&!s.reduced&&Math.abs(v)<2/3
  const x=(item?.x??pen.center[0])+lane*span,y=(item?.y??pen.center[1])+lane*(i===1?-7:6)
  const left=walking?cos(p)<0:lane>0
  const fx=s.fx?.findLast(f=>f.pen===i),dt=fx?s.time-fx.time:Infinity
  const eating=dt>2&&!walking&&sin(t*1.8+phase)>.05
  const scale=(pen.species==='chicken'||pen.species==='duck'?1.23:1.1)*(item?.scale??1)
  drawAnimal(c,pen.species,x,y,t,{walking,eating,left,phase,scale})
  if(s.hover?.pen===i&&dt>2&&!s.hideControls){
    c.fillStyle='#fff5ae';c.fillRect(round(x)-2,round(y)-48,5,2)
    c.fillRect(round(x)-1,round(y)-46,3,1);c.fillRect(round(x),round(y)-45,1,1)
  }
  if(!s.reduced)affection(c,x,y-51,dt)
}
// The near edges of these rails must hide the character's boots when
// crossing the aisle on the far side. Preserve the painted, snow-capped posts.
function occlude(c,bg,a){
  for(const [l,w,u,v,r,z] of [[76,338,182,272,314,350],[396,350,532,272,631,338],[326,148,467,72,596,148]]){
    if(a.x<l-22||a.x>r+22||a.y>Math.max(w,z)+6||a.y<v-30)continue
    const floor=a.x<u?v+(u-a.x)*(w-v)/(u-l):v+(a.x-u)*(z-v)/(r-u)
    if(a.y>floor+7)continue
    c.save()
    polygon(c,[[l,w-22],[u,v-23],[r,z-22],[r,z+1],[u,v+1],[l,w+1]])
    c.clip();c.drawImage(bg,0,0,768,512);c.restore()
  }
}

export function paintRanch(c,s,v,t,{hero,trail,glow,marker,ambient}){
  const {region:r,art,night,weather,actor}=s,bg=s.customBG??art.ranch
  c.drawImage(bg,0,0,768,512)
  if(!s.customBG&&!s.reduced){
    foliage(c,bg,null,t,v,weather==='rain'?1.22:1,[forest,coast,highland][r])
    water(c,t,r)
  }
  if(!s.customBG&&r===0)mill(c,t)
  trail(c,s)
  for(const pen of ranches[r].pens)inhabitant(c,s,pen,t)
  marker(c,s.route.at(-1),t)
  hero(c,s)
  if(!s.customBG)occlude(c,bg,actor)
  if(night){
    c.fillStyle='#0e164d8c';c.fillRect(0,0,768,512)
    if(!s.heroHidden)glow(c,actor.x,actor.y-12,52,'#ffce694d')
  }
  if(!s.customBG)for(const [x,y] of lights[r]){
    glow(c,x,y,night?40:15,night?'#ffb13bb2':'#ffb84253',.91+.08*sin(t*4+x))
    if(night)glow(c,x,y,10,'#ffe893b0')
  }
  ambient(c,{...v,t,weather,region:r,night})
}
