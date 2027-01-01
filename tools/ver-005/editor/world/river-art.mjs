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
const blue=['313148','423e5a','4e5070','555e88','667caa','7d9bc1','a0bbd8']
const teal=['292f46','253d56','295b72','3a707e','4c878f','6c9f9b','95bea8']
const berry=['39283e','562f4b','74394b','904658','ab5a61','c3796c','de9b83']
const leaf=[
 ['27213d','173345','1a444b','1e574a','2a704c','3d864e','6c9e4f','a6bc58','dcd880'],
 ['25223d','193343','163d50','1b555f','236865','328366','509f70','84ba76','bedd8b'],
 ['31233f','3c3240','5e473a','775b36','997235','b88b3c','dba548','e9be62','fbe69c']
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
   // Two scales of clustered leaf tips. Crown depth and luminance keep
   // sunlit tips on the upper ridges and cool shade between the boughs.
   const t=noise((x+(y>>1))>>2,y>>2),p=noise((x+((y>>1)&1))>>1,y>>1),q=noise(x,y)
   const occluded=above>z+1.4||left>z+1.4
   const exposure=clamp((height-39)/62,0,1)
   let i=(G-89)/29+exposure*3.55+(t-.5)*2+(p-.5)*1.45
   if(occluded)i-=.8
   else if(q>.85&&p>.63)i+=1.9
   ;[r,g,b]=leaves[clamp(Math.round(i),0,8)]
  }else{
   const cool=B>R+6&&B>G+1
   const slot=view.ids[view.idmap[k]]
   const shingle=slot!=='chimney'&&slot!=='kiln'&&house&&(height>(id==='shed'?42:id==='forge'||id==='fishery'?52:93))&&
    (cool||(id==='forge'||id==='fishery')&&Math.abs(R-B)<14&&G<112||id==='furnisher'&&G>R+7||id==='tailor'&&R>G*1.3&&B>G+5)
   const fabric=small&&slot==='roof'&&(R>G*1.6&&R>110||G>R+25&&B>R+25||id==='smithyard'&&R>120&&G>82&&B<G-30)
   if(id==='pennants'&&slot==='flags'){
    r=R*1.17+13;g=G*1.17+11;b=B*1.14+12
   }else if(shingle||fabric&&v){
    const value=shingle?(l-43)/20+(id==='tavern'?-.15:.9):(l-38)/17
    ;[r,g,b]=roof[clamp(Math.round(value),0,6)]
   }else if(lit){
    r=R*.85+23;g=G*.91+11;b=B*.89+11
   }else if(R-G>14&&Math.abs(B-G)<39&&R>B+11){
    // Warm wood, deliberately violet in the joints and cast shadows.
    const plank=Math.round(l/8)*8
    r=plank+(R-G)*.48;g=plank-(R-G)*.28+3;b=plank-(R-G)*.19+9+(B-G)*.5
   }else{
    r=R*.86+l*.07+5;g=G*.86+l*.07+4;b=B*.86+l*.07+9
   }
   // Ambient occlusion at fascia lips, jambs and counters, never at the
   // transparent outer border. Inset amber panes retain their own light.
   let occlusion=0
   for(let m=1;m<=5;m++){
    const d=depth[k-w*m-(m>>1)]-z
    if(d>2.25&&d<27)occlusion+=(6-m)*.019
   }
   const rim=z-Math.min(right,below)
   const shadow=lit||id==='pennants'?0:occlusion+(rim>6?.22:rim>2?.12:0)+clamp((7-height)*.016,0,.12)
   r+=(44-r)*shadow;g+=(29-g)*shadow;b+=(51-b)*shadow
  }
  const tint=dyes[view.idmap[k]]
  if(tint){
   const lum=.3*r+.5*g+.2*b
   r=.55*r+.45*lum*tint[0];g=.55*g+.45*lum*tint[1];b=.55*b+.45*lum*tint[2]
  }
  img[j]=r;img[j+1]=g;img[j+2]=b
 }
 return buf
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
