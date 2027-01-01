// 005 exterior finish. Run once on a freshly projected lot, before caching
// it in the market. Never paint outside its original alpha or edit depth.
function finishMarketLot(lot,site){
 const {canvas,w,h,depth}=lot
 const ctx=canvas.getContext('2d'),frame=ctx.getImageData(0,0,w,h),rgba=frame.data
 const id=site.id,pitch=2,scale=site.scale||2.4
 const plaque=(id==='tailor'||id==='furnisher')&&lot.V?.([-64,40,85])
 const cols=Math.ceil(w/pitch),rows=Math.ceil(h/pitch)
 const samples=cols*rows,colors=new Float32Array(samples*3)
 const layers=new Float32Array(samples).fill(-1000),fire=new Float32Array(samples)
 const ink=[48,34,53],clamp=n=>Math.max(0,Math.min(1,n))
 // One sample per painted pixel. Integrate all visible fragments, retaining
 // gilding and warm glass even where the source mesh has subpixel mullions.
 for(let y=0,j=0;y<h;y+=pitch)for(let x=0;x<w;x+=pitch,j++){
  let n=0,r=0,g=0,b=0,z=-1000,light=0
  for(let v=y;v<y+pitch&&v<h;v++)for(let u=x;u<x+pitch&&u<w;u++){
   const k=u+v*w,p=4*k
   if(!rgba[p+3])continue
   n++
   r+=rgba[p];g+=rgba[p+1];b+=rgba[p+2]
   if(rgba[p]>214&&rgba[p+1]>139&&rgba[p]-rgba[p+1]>24&&rgba[p+1]-rgba[p+2]>42)light++
   if(depth[k]>z)z=depth[k]
  }
  if(!n)continue
  layers[j]=z
  const spark=light/n
  fire[j]=spark
  colors[3*j]=r/n+spark*(1-spark)*72
  colors[3*j+1]=g/n+spark*(1-spark)*46
  colors[3*j+2]=b/n+spark*(1-spark)*8
 }
 // Keep the red and green shop roofs distinct. The main slate ramps have
 // cool shadows and shallow highlight steps so the small shingles cohere.
 const slate=id==='tavern'||id==='shed',forge=id==='forge',fish=id==='fishery'
 for(let y=0,j=0;y<h;y+=pitch)for(let x=0;x<w;x+=pitch,j++){
  const z=layers[j]
  if(z<-900)continue
  const c=j*3
  const R=colors[c],G=colors[c+1],B=colors[c+2]
  const up=layers[j-cols],down=layers[j+cols],left=layers[j-1],right=layers[j+1]
  const edge=Math.min(up,down,left,right)<-900
  const alt=((lot.oy??h*.72)-y)/scale*.866+z*.5
  const cool=slate&&B-R>17&&B-G>7
  const tile=cool||fish&&B-G>18&&R-G<10||forge&&R-G<20&&B-G>4&&Math.abs(B-R)<10&&G<96
  const roof=tile&&alt>(id==='shed'?29:46)
  const wine=id==='tailor'&&alt>94&&R>G*1.6&&B-G>6
  const sea=id==='furnisher'&&alt>94&&G-R>13&&B-R>8
  const lit=fire[j]
  // Screen-space cast shadow from the fascia. The depth difference must
  // clear the slope of the wall, avoiding dark stripes on flush planks.
  let shade=0,glow=0
  for(let d=1;d<=6;d++){
   const above=layers[j-d*cols-Math.floor(d*.34)]
   if(above>z+1.1&&above<z+29)shade+=.056*(7-d)/6
  }
  for(const offset of [-1,1,-cols,cols]){
   const q=layers[j+offset]
   if(q>z+2.4&&q<z+25)shade+=.044
   glow+=(fire[j+offset]||0)*.16+(fire[j+offset*3]||0)*.075+(fire[j+offset*6]||0)*.035
  }
  let r,g,b
  if(roof){
   const value=(R+G*2+B)/4
   const t=Math.round(clamp((value-48)/(cool?110:82))*8)
   r=47+t*9;g=45+t*12;b=67+t*14
   if(forge){r+=5;g-=4;b-=8}
   if(fish){g+=4;b+=2}
  }else if(wine||sea){
   const t=Math.round((R+G+B)/36)*12
   r=wine?t+36:t-19;g=wine?t-25:t+14;b=wine?t-7:t+23
  }else if(R>G+14&&R>B+6&&R<207&&!lit){
   // A shared warm timber ramp. Retain richer reds on cloth and produce.
   const timber=Math.abs(B-G)<32&&R-G>20
   if(timber){
    const l=Math.round((R*.34+G*.5+B*.16)/9)*9
    r=l+(R-G)*.49;g=l-(R-G)*.24+2;b=l-(R-G)*.24+7+(B-G)*.48
   }else{r=R*.93+5;g=G*.94+5;b=B*.95+7}
  }else{
   r=R*.95+4;g=G*.94+5;b=B*.93+8
  }
  const recess=Math.min(.38,shade)*(1-.95*lit)
  const k=(roof?.74:1)*recess
  r+=(ink[0]-r)*k;g+=(ink[1]-g)*k;b+=(ink[2]-b)*k
  // A low horizon of reflected light, and a cool contact band below.
  const foot=alt<7?.1*clamp(1-alt/7):0
  r+=glow*32+lit*6-foot*32
  g+=glow*15+lit*4-foot*38
  b+=glow*4+lit*2-foot*12
  // Place a single cool ink line on the forward lip of a depth break.
  // Do not ink the far side as well, or every shingle gets a double rim.
  const rim=z-Math.min(down,right)
  const cut=edge?.78:rim>5?.54:rim>2.4?.24:0
  if(cut){r+=(ink[0]-r)*cut;g+=(ink[1]-g)*cut;b+=(ink[2]-b)*cut}
  const badge=plaque&&Math.abs(plaque[0]-x)<35&&Math.abs(plaque[1]-y)<39&&Math.abs(plaque[2]-z)<21
  for(let v=y;v<y+pitch&&v<h;v++)for(let u=x;u<x+pitch&&u<w;u++){
   const i=v*w+u,p=i*4
   if(!rgba[p+3]||badge)continue
   const boundary=depth[i]<-900
   rgba[p]=boundary?ink[0]:r;rgba[p+1]=boundary?ink[1]:g;rgba[p+2]=boundary?ink[2]:b
  }
 }
 // Inlaid emblems in local wall coordinates. The mesh depth test keeps
 // them behind ropes, projecting beams and the far side of a turned lot.
 function stitch(x,y,z,side,rows,step=1.2){
  if(!lot.V)return
  const px=Math.max(1,Math.round(step*scale*.48))
  for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
   const mark=rows[j][i]
   if(mark==='.')continue
   const du=(i-(rows[j].length-1)/2)*step,dv=(j-(rows.length-1)/2)*step
   const [u,v,d]=lot.V([x+(side?0:du),y-dv,z+(side?du:0)])
   const col=mark==='*'?[255,232,155]:mark==='+'?[206,139,62]:[74,44,50]
   for(let a=Math.round(u)-px;a<=u+px;a++)for(let b=Math.round(v)-px;b<=v+px;b++){
    if(a<0||b<0||a>=w||b>=h)continue
    const index=a+w*b,p=4*index
    if(!rgba[p+3]||Math.abs(depth[index]-d)>2.25)continue
    rgba[p]=col[0];rgba[p+1]=col[1];rgba[p+2]=col[2]
   }
  }
 }
 const barley=['...*...','..***..','*..+..*','**.*.**','.**+**.','*..*..*','**.+.**','.*****.','...+...','...+...']
 const gem=['...*...','..*.*..','.*.+.*.','*.+*+.*','.*.+.*.','..*.*..','...*...']
 if(id==='tavern'){
  for(const z of [-18,17,51])stitch(87.5,96,z,true,z===17?barley:gem,1.52)
  stitch(-70,89,65.5,false,barley,1.3)
  stitch(109,29,-50,true,['.****..','+****+.','+*.*+.*','+*.*+.*','+*.*++.','+*.*+..','.+++...'],1.45)
 }
 if(id==='camp')stitch(-61,67,-12,false,gem,1.26)
 if(id==='produce')stitch(25,63,-27,false,barley,1.24)
 ctx.putImageData(frame,0,0)
 return lot
}
