export const defaults=[7000,2500,500,5000,5000,2500,2500,2500,2500,3333,3334,3333,200,200,500,7500,1]
export const previewKey='blockshire:pet-tuning:2',designKey='blockshire:pet-design:2'
export const basePalette=[[0,6000],[0xe11f41,1400],[0xf9930a,1100],[0x14c178,800],[0x1e8eff,700]]
const labels=new Map([[0,'Original'],[0xe11f41,'Ruby'],[0xf9930a,'Amber'],[0x14c178,'Emerald'],[0x1e8eff,'Azure']])
export const colorName=rgb=>labels.get(rgb)||'#'+rgb.toString(16).padStart(6,'0').toUpperCase()
export function paletteFor(id){
  try{
    const a=JSON.parse(globalThis.localStorage?.getItem(designKey))?.[id]?.palette
    if(a?.length<=8&&a.every(([c,w])=>Number.isInteger(c)&&c>=0&&c<=0xffffff&&Number.isInteger(w)&&w>=0)&&a.reduce((s,x)=>s+x[1],0)===10000)return a
  }catch{}
  return basePalette
}
export function previewRules(){
  try{
    const a=JSON.parse(globalThis.localStorage?.getItem(previewKey))
    if(a?.length===17&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=10000)&&a[16]<=5&&
      0<a[13]&&a[13]<a[14]&&a[14]<1000&&
      [[0,3],[3,5],[5,9],[9,12]].every(([i,j])=>a.slice(i,j).reduce((s,n)=>s+n,0)===10000))return a
  }catch{}
  return defaults.slice()
}
export const mass=(a,b)=>(b-a)*(2001-a-b)/2
export const effective=(bps,tv)=>Math.min(65535,Math.floor(bps*(1000+Number(tv))/1000))
export function samplePet(v,random=Math.random,rows=basePalette){
  function pick(weights){
    let r=Math.floor(random()*10000)
    return weights.findIndex(w=>(r-=w)<0)
  }
  const grade=pick(v.slice(0,3)),bands=[0,v[13],v[14],1000]
  const lower=bands[grade],upper=bands[grade+1],roll=Math.floor(random()*mass(lower,upper))
  let talentValue=lower
  while(mass(lower,talentValue+1)<=roll)talentValue++
  const i=pick(rows.map(x=>x[1]))
  const bits=(1-pick(v.slice(3,5)))|(pick(v.slice(5,9))<<1)|(pick(v.slice(9,12))<<3)|(i<<5)|
    ((random()*10000<v[12]?1:0)<<8)|(grade<<9)
  return {seed:bits+rows[i][0]*2048,talentValue}
}
const channels=c=>[c>>16,c>>8&255,c&255]
export function coat(rgb,shimmer=false){
  const [r,g,b]=channels(rgb)
  const hue=Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b)*180/Math.PI-42
  const color=rgb?'grayscale(1) brightness(.74) sepia(1) saturate(4.8) hue-rotate('+hue+'deg) brightness(1.18) contrast(1.08)':''
  return [color,shimmer?'drop-shadow(0 0 2px #ffbe16) drop-shadow(0 0 4px #ffdc66)':''].filter(Boolean).join(' ')||'none'
}
// Tint a copy of the atlas once. This also works without Canvas filter support.
const cache=new WeakMap()
export function tinted(atlas,index){
  if(!index||!atlas)return atlas
  if(!cache.has(atlas))cache.set(atlas,new Map())
  const saved=cache.get(atlas)
  if(saved.has(index))return saved.get(index)
  const result={},tones=channels(index)
  for(const [k,strip] of Object.entries(atlas)){
    const img=document.createElement('canvas')
    img.width=strip.w*strip.n;img.height=strip.h
    const ctx=img.getContext('2d')
    ctx.drawImage(strip.img,0,0)
    let frame
    try{frame=ctx.getImageData(0,0,img.width,img.height)}catch{return atlas}
    const data=frame.data
    for(let p=0;p<data.length;p+=4){
      if(!data[p+3])continue
      const light=(data[p]*.3+data[p+1]*.59+data[p+2]*.11)/255
      if(light<.14||light>.94)continue
      for(let j=0;j<3;j++){
        const tone=tones[j]
        // Cooler shadows and warm highlights keep the original pixel clusters legible.
        const shadow=[.33,.36,.54][j],highlight=[255,246,218][j]
        const shade=light<.63?tone*(shadow+(1-shadow)*(light-.14)/.49)
          :tone+(highlight-tone)*((light-.63)/.37)**1.5
        data[p+j]=data[p+j]*.14+shade*.86
      }
    }
    ctx.putImageData(frame,0,0)
    result[k]={...strip,img}
  }
  saved.set(index,result)
  return result
}
export function sparkle(ctx,t,x,y,size){
  ctx.save();ctx.filter='none'
  for(let i=0;i<5;i++){
    const a=i*2.51+t*.35,dx=Math.round(x+Math.cos(a)*size*.41),dy=Math.round(y+Math.sin(a)*size*.43)
    const r=Math.max(1,Math.round(size*(.041+.027*Math.sin(t*5+i*3))))
    ctx.fillStyle='#ffb600'
    for(let j=-r;j<=r;j++){
      const w=Math.round(r*.8*(1-Math.abs(j)/r)**3)
      ctx.fillRect(dx-w,dy+j,2*w+1,1)
    }
    ctx.fillStyle='#fff9be';ctx.fillRect(dx-1,dy,3,1);ctx.fillRect(dx,dy-1,1,3)
  }
  ctx.restore()
}
export function individual(seed,talentValue=0){
  const n=Number(seed),rgb=Math.floor(n/2048),shimmer=!!(n&256),color=colorName(rgb)
  const gender=n&1?'Male':'Female',personality=['Calm','Brave','Curious','Playful'][n>>1&3]
  const size=['Small','Medium','Large'][n>>3&3]
  const potential=['B','A','S'][n>>9&3]||'B'
  return {gender,personality,size,color,shimmer,potential,rgb,talentValue:Number(talentValue),filter:coat(rgb,shimmer),
    text:[gender,color,shimmer?'Shimmer':'None','Potential '+potential,'Talent Value '+(Number(talentValue)/1000).toFixed(3)].join(' · ')}
}
