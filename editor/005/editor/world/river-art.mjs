import {riverModels,riverParts} from './river-models.mjs'
import {riverMotion} from './river-motion.mjs'
import {riverOrnament} from './river-ornaments.mjs'
// Node geometry and path tests do not depend on generated browser assets.
const meshes=typeof document==='undefined'?null:await import('./river-mesh.mjs')
const cache=new Map(),paletteCache=new Map()
const aliases={
 'Orchard crates':'goods','Merchant goods':'goods',Counter:'counter','Crimson trade counter':'counter','Fire ring':'fire',
 'Camp supplies':'supplies','Caravan body':'body','Store door':'door',
 'Tool chest':'chest','Hammer barrel':'barrel','Parts bin':'bin','Spare round shield':'shield',
 'Sample blades':'blades','Rack of long tools':'rack','Twin shield crest':'crest',
 'Loft gallery':'gallery','Joiner bay':'bay'
}
function createMesh(meshes,id,v,seed){
 const g=meshes.modelKit()
 if(id==='tavern'||id==='forge'||id==='fishery')meshes.heritage(g,id)
 else if(id==='tailor'||id==='furnisher'){
  meshes.shopStructure(g,id==='tailor','outside')
  g.group('details');meshes.shopDetails(g,id==='tailor')
 }else if(id==='smithyard'){
  meshes.smithyard(g)
  g.group('lanterns')
  g.box(21,39,37,9,1.5,2,'#925734')
  g.cyl(25,32,37,3.5,8,'#ffe88f',8)
  for(const h of [27,37])g.cyl(25,h,37,4.5,2,'#573041',8)
  g.light(25,32,37,14,1)
 }
 else if(['camp','trade','produce','shed'].includes(id))meshes.marketStructure(g,id)
 else riverOrnament(g,id,v,seed)
 return g
}
// Clip each polygon at the chosen floor. Dropping whole overlapping faces
// would cut holes in vertical beams and in the shafts of the window frames.
function clip(points,height){
 const clipped=[]
 let a=points.at(-1)
 for(const b of points){
  if((a[1]<=height)!==(b[1]<=height)){
   const t=(height-a[1])/(b[1]-a[1])
   clipped.push([a[0]+(b[0]-a[0])*t,height,a[2]+(b[2]-a[2])*t])
  }
  if(b[1]<=height)clipped.push(b)
  a=b
 }
 return clipped
}
// Named material ramps at native resolution. The darks deliberately overlap
// across roof, plaster and timber. Instance dyes are applied after the ramps.
const blue=['302c43','3c384f','4c4864','585878','686e93','7a88a8','97adc4']
const teal=['292a41','31394f','354e64','43667b','527b89','729895','a2b4ab']
const berry=['36283d','4c3044','6d3e51','884d60','a56467','be7c74','d79e85']
const timber=['2b2034','392438','4c2d3c','623941','784747','91584d','ad7159','c68a65','dfac7b']
const linen=['413247','654451','8e6058','ad7a64','d7a477','edd09c','fae4b9']
const slate=['2b2439','3e3449','53475c','695c6c','827281','9b8991','b9a8a5','d5c7b7']
const amber=['7e3d34','a35037','c76b39','e69549','f6bd62','ffdf87','fff2b4']
const rose=['3c273e','562e43','7d3d4b','a84c58','c86763','df8978','f2b087']
const mint=['202337','203443','1b4c50','296761','41806c','6a9b73','a4bb77']
const aqua=['25233c','283854','315376','396e89','5093a1','78b8ba','b2ddcc']
const leaf=[
 ['252236','253345','1b454c','205651','2e7060','548c61','94b961'],
 ['272238','223443','203c4c','1c4c59','20515c','296362','448871'],
 ['33233d','483443','704840','90523c','af6a3b','cd8c43','e8b456']
]
function colors(ramp){
 if(!paletteCache.has(ramp))paletteCache.set(ramp,ramp.map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16))))
 return paletteCache.get(ramp)
}
function noise(x,y){
 const z=Math.imul(x+193,91771)^Math.imul(y+21,2654435761)
 return (Math.imul(z^(z>>>13),1597334677)>>>0)/4294967296
}
function shade(view,o,id,oy,s){
 const {img,w,h,depth}=view,buf=new Uint8Array(w*h)
 const pigment=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/142)
 const fallback=o.tint&&pigment(o.tint)
 const dyes=view.ids.map(part=>o.partTints?.[part]?pigment(o.partTints[part]):fallback)
 const v=o.v||0,baseline=id==='tailor'?2:id==='furnisher'?1:0
 const roof=colors([blue,teal,berry][(baseline+v)%3])
 const leaves=colors(leaf[v]),tree=id==='grove',small=['produce','trade','camp','smithyard'].includes(id)
 const house=['tavern','forge','fishery','tailor','furnisher','shed'].includes(id)
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 for(let y=1;y<h-1;y++)for(let x=1,k=y*w+1;x<w-1;x++,k++){
  const j=k*4,z=depth[k]
  if(!img[j+3])continue
  buf[k]=1
  if(z< -900){img[j]=43;img[j+1]=33;img[j+2]=55;continue}
  const height=(oy-y)*.866/s+z*.5
  const R=img[j],G=img[j+1],B=img[j+2],l=R*.29+G*.56+B*.15
  const above=depth[k-w],below=depth[k+w],right=depth[k+1],left=depth[k-1]
  const lit=R>203&&G>119&&R-B>100
  let r,g,b
  if(tree&&G>R+36&&G>B+16){
   // Give a whole mass one midtone. Shade only the lower silhouettes and
   // the folds between boughs. Reserve small light clusters for the crown.
   const fold=above>z+2||left>z+2,rim=below<z-4||right<z-4
   const tip=noise((x+(y>>1))>>2,(y+((x>>1)&1))>>2)
   const exposure=height+.36*(G-125)+(tip-.5)*8
   let i=exposure<43?1:exposure<60?2:exposure<82?3:exposure<98?4:5
   if(fold||rim)i=Math.max(0,i-2)
   else if(i>=4&&G>135&&tip>.86)i++
   ;[r,g,b]=leaves[i]
  }else{
   const slot=view.ids[view.idmap[k]]
   const cool=B>R+6&&B>G+1
   const shingle=slot!=='chimney'&&slot!=='kiln'&&house&&(height>(id==='shed'?42:id==='forge'||id==='fishery'?52:93))&&
    (cool||(id==='forge'||id==='fishery')&&Math.abs(R-B)<14&&G<112||id==='furnisher'&&G>R+7||id==='tailor'&&R>G*1.3&&B>G+5)
   const fabric=small&&slot==='roof'&&(R>G*1.6&&R>110||G>R+25&&B>R+25||id==='smithyard'&&R>120&&G>82&&B<G-30)
   // Use interlocking form shadows, not a continuous gradient on every edge.
   const rim=z-Math.min(right,below)
   const shade=(above-z>3&&above-z<24?1:0)+(left-z>3&&left-z<24?.5:0)
   const value=l-shade*9-(rim>6?10:0)-(height<6?7:0)
   let ramp,index
   if(shingle||fabric&&v){
    ramp=roof
    index=shingle?(value-34)/23+(id==='tavern'?-.15:.92):(value-35)/19
   }else if(slot==='chimney'||slot==='kiln'&&!lit&&R-G<46){
    ramp=colors(slate);index=(value-25)/26
   }else if(lit){
    ramp=colors(amber);index=(l-108)/21
    if(slot==='windows')index-=1.75
   }else if(G>R+10&&G>B+3){
    ramp=colors(mint);index=(value-23)/25
   }else if(B>R+12||G>R+11){
    ramp=colors(aqua);index=(value-27)/27
   }else if(R>G*1.37&&B>G+4&&R>G+32){
    ramp=colors(rose);index=(value-27)/25
   }else if(R>G+12&&G>B+16&&value>129){
    ramp=colors(linen);index=(value-45)/30
   }else if(R>G+10&&R>B+4){
    ramp=colors(timber);index=(value-31)/19
   }else{
    ramp=colors(slate);index=(value-31)/24
   }
   ;[r,g,b]=ramp[clamp(Math.round(index),0,ramp.length-1)]
  }
  const tint=dyes[view.idmap[k]]
  if(tint){
   const lum=.3*r+.5*g+.2*b
   r=.55*r+.45*lum*tint[0];g=.55*g+.45*lum*tint[1];b=.55*b+.45*lum*tint[2]
  }
  img[j]=r;img[j+1]=g;img[j+2]=b
 }
 if(house||small)joinHighlights(view)
 return buf
}

// Remove stray glints at subpixel joins. Preserve the outline, inlaid
// emblems, lanterns and visible edges between separately editable parts.
function joinHighlights({img,w,h,depth,idmap,ids}){
 const luma=new Uint8Array(w*h)
 const paint=new Uint32Array(img.buffer)
 for(let i=0;i<luma.length;i++){
  const k=i*4
  luma[i]=(img[k]*3+img[k+1]*6+img[k+2])/10
 }
 const preserve=ids.map(id=>['crests','lanterns','flags','kiln','tools','goods'].includes(id))
 for(let i=w;i<luma.length-w;i++){
  if(depth[i]<-900||preserve[idmap[i]]||luma[i]<82)continue
  const max=Math.max(luma[i-1],luma[i+1],luma[i+w],luma[i-w])
  if(luma[i]-max<25)continue
  let best=-1
  for(const j of [i-1,i+1,i-w,i+w,i-w+1,i+w-1,i-w-1,i+w+1]){
   if(idmap[j]!==idmap[i]||Math.abs(depth[i]-depth[j])>4)continue
   if(best<0||luma[j]>luma[best])best=j
  }
  if(best>=0&&luma[best]<luma[i]-19)paint[i]=paint[best]
 }
}
export function riverRaster(meshes,o,r=0,seed=0){
 const {id,w,d,scale}=riverModels[o.kind],kit=createMesh(meshes,id,o.v||0,seed)
 const hidden=new Set(o.hiddenParts),keys=new Set(riverParts(o).map(([id])=>id))
 const slot=name=>name==='crests'&&id!=='tavern'?'garlands':aliases[name]||name
 const enabled=(group,name)=>!hidden.has(group)&&!hidden.has(slot(name))
 // Model-space offsets rotate with the whole building. A child inherits
 // the displacement of its storey, then adds its own local adjustment.
 const offsets=o.partOffsets
 function translate(point,group,name){
  if(!offsets)return point
  const a=offsets[group],b=group===name?null:offsets[name]
  if(!a&&!b)return point
  if(!a||!b){
   const d=a||b
   return [point[0]+d[0],point[1]+d[1],point[2]+d[2]]
  }
  return [point[0]+a[0]+b[0],point[1]+a[1]+b[1],point[2]+a[2]+b[2]]
 }
 const s=scale*(id==='grove'?[1,.72,1.23][o.form||0]:1)
 const faces=[],a=(45+90*r)*Math.PI/180,C=Math.cos(a),S=Math.sin(a)
 const cutoff=o.slice==null?Infinity:o.slice/.75
 let xmin=0,xmax=0,ymin=0,ymax=0,top=0
 for(const [points,paint,normal,group,name] of kit.faces){
  if(!enabled(group,name))continue
  const subpart=slot(name)
  const local=offsets&&(offsets[group]||offsets[subpart])?points.map(p=>translate(p,group,subpart)):points
  const pts=cutoff===Infinity?local:clip(local,cutoff)
  if(pts.length<3)continue
  for(const [x,y,z] of pts){
   const i=(x*C-z*S)*s,j=((x*S+z*C)*.5-y*Math.sqrt(.75))*s
   if(i<xmin)xmin=i
   if(i>xmax)xmax=i
   if(j<ymin)ymin=j
   if(j>ymax)ymax=j
   if(y>top)top=y
  }
  faces.push([pts,paint,normal,group,keys.has(subpart)?subpart:group])
 }
 const width=Math.ceil(xmax-xmin)+16,height=Math.ceil(ymax-ymin)+18
 const ox=Math.ceil(-xmin)+8,oy=Math.ceil(-ymin)+8
 const bulbs=[]
 for(const [x,y,z,radius,brightness,group,name] of kit.lights){
  if(!enabled(group,name))continue
  const p=translate([x,y,z],group,slot(name))
  if(p[1]<=cutoff)bulbs.push([...p,radius,brightness,group,name])
 }
 const view=meshes.projectModel({faces,lights:bulbs},{w:width,h:height,ox,oy,s,turn:r,lights:o.glow===0?0:.56})
 const lights=[]
 for(const [x,y,z] of bulbs){
  const [i,j,depth]=view.V([x,y,z])
  if((view.depth[Math.round(i)+Math.round(j)*width]??1e3)>depth+10)continue
  const dx=i-ox,dy=j-oy
  if(!lights.some(([u,v])=>Math.hypot(dx-u,dy-v)<22))lights.push([dx,dy,id==='spring'?'fountain':'lamp'])
 }
 const buf=shade(view,o,id,oy,s),animate=riverMotion(view,id,enabled,cutoff,seed,translate)
 const ax=ox-(r%2?d-w:w-d)*8,ay=oy-(w+d)*4
 return {img:view.img,width,height,ox,oy,ax,ay,animate,top:Math.min(140,Math.ceil(top*.75)),sprite:true,buf,lights,boxes:faces.length}
}
function render(o,r,seed){
 const {img,ox,oy,...sprite}=riverRaster(meshes,o,r,seed),{width,height}=sprite
 const {w,d}=riverModels[o.kind],dest=document.createElement('canvas')
 dest.width=width;dest.height=height
 const g=dest.getContext('2d')
 g.putImageData(new ImageData(img,width,height),0,0)
 // The contact shadow has no entry in the picking buffer.
 g.globalCompositeOperation='destination-over';g.fillStyle='#30203554'
 g.beginPath();g.ellipse(ox,oy+2,(w+d)*6.5,(w+d)*2.72,0,0,Math.PI*2);g.fill()
 return {...sprite,dest}
}
export function riverSprite(o,angle=0){
 if(!meshes||!Object.hasOwn(riverModels,o.kind))return null
 const r=((o.r||0)+angle)&3,seed=o.kind==='riv-grove'?(o.id||0)%7:0
 const key=[o.kind,r,seed,o.v,o.form,o.slice,o.tint,JSON.stringify(o.partTints),JSON.stringify(o.partOffsets),o.glow===0,(o.hiddenParts||[]).join(',')].join('/')
 if(cache.has(key))return cache.get(key)
 const sprite=render(o,r,seed)
 if(cache.size>=120)cache.delete(cache.keys().next().value)
 cache.set(key,sprite)
 return sprite
}
