// OUTFIT-04 · Fairy Dress. Reuse the fitted dress pattern and its pose
// landmarks, including the moving neckline, palm mask and boot contacts.
// Embroidery, cuffs and split leaf panels belong only to this outfit.
const cloth={
 K:'#110916',D:'#12393b',T:'#1b6356',S:'#368254',G:'#66b554',L:'#a4db70',
 W:'#fff9df',w:'#d7e7dc',v:'#95babe',B:'#34212c',b:'#563933',r:'#875540',
 g:'#d98d36',Y:'#ffda65'
}
const key=(x,y)=>32*y+x
// Half-patterns run from the trailing point toward the center seam.
const front=['..KSGLGW','.KTGGLWw','KTSGGLWw','KTSGGWwv','KTGWwTDK']
const back =['..KSGGLS','.KTGGLGS','KTSGLGGS','KTGLGGLS','KTGWwwwv']
const side =['....KDTSGGLGWwwK','...KDTSGGGLGWwwK.','..KDTSGGGLGWwwwvK','.KDTSSGGLGWwwvvvK','KDTSSGGWvKKKKKKKK']
export function fairyDress(layer,view,{neck,edge,waist,hem,guard,base,bridge,near,nrow}){
 const right=view==='right',rear=view==='back'
 const put=(x,y,c)=>{
   const i=key(x,y)
   if(cloth[c]&&!guard[i])layer[i]=cloth[c]
 }
 // Trace the fitted cotton pieces. Keep holes for the jaw and fingers.
 layer.forEach((color,i)=>{
   const y=i>>5,x=i%32,r=y-neck,u=Math.min(x,31-x)
   if(color===cloth.K)return
   if(y>hem){put(x,y,y===hem+1?'r':'B');return}
   if(y>=waist+2)return
   if(y>=waist){
     const pattern=right?(y===waist?'BbrbbrYgB':'BBbbrrgbB'):(y===waist?'BbrbrYYrbrbB':'BBbbbggbbbBB')
     put(x,y,pattern[x-(right?13:10)]||'B')
   }else if(rear){
     const bands=['...DSW','..SLwTSGG','..GGWTGLS','..SwTGSSS','..TSTSSSS','...DTSGGL','...DTSGGS']
     put(x,y,bands[Math.min(r,6)]?.[u-8]||'T')
   }else if(right){
     const arm=10+Math.round((near-10)*(r-2)/Math.max(1,nrow-2))
     if(r>=2&&r<nrow&&x>arm&&x<arm+3){
       put(x,y,r===2?(x===11?'L':'G'):r===3?'G':r===4?'w':'T')
     }else if(x<14){
       put(x,y,x===13?'w':r===1?'S':r===2?x===11?'L':'G':r===3?'G':r===4?'w':'T')
     }else if(y<edge)put(x,y,x>21?'T':'W')
     else if(y===edge)put(x,y,x===bridge-2||x===bridge+1?'Y':'W')
     else put(x,y,x===bridge-1&&y===edge+1?'g':x===14?'v':x<bridge?'w':'W')
   }else{
     if(u<=11)put(x,y,r===1?'S':r===2?u===10?'L':'G':r===3?u===10?'G':'S':r===4?'w':'T')
     else if(y<edge)put(x,y,'W')
     else if(y===edge)put(x,y,u===14?'Y':'W')
     else put(x,y,u===15&&y===edge+1?'g':u===12?'v':u===13?'w':'W')
   }
 })
 // Old apron is replaced entirely. Hem length follows the lifted leg.
 for(let y=waist+2;y<=hem;y++){
   const index=y===hem?4:Math.min(y-waist-2,3)
   const row=(right?side:rear?back:front)[index]
   for(let x=5;x<26;x++){
     const i=key(x,y)
     if(guard[i])continue
     const c=row[right?x-6:Math.min(x,31-x)-8]
     if(c&&c!=='.')put(x,y,c)
     else if(layer[i])delete layer[i]
   }
 }
 // A contrasting teal lining under the split green overskirt.
 for(const [j,s] of (right?['KTSWKK','KKKKK']:['KWK','KK']).entries()){
   const y=hem+1+j
   if(y>=40)continue
   for(let n=0;n<s.length;n++){
     const x=(right?5:8)+n
     for(const col of right?[x]:[x,31-x]){
       const i=key(col,y)
       if(!base[i]||layer[i]===cloth.K)put(col,y,s[n])
     }
   }
 }
}
