// Slots and generated outcomes are independent. The immutable appearance code comes from Habitat.
export const colors=['Original','Ruby','Amber','Emerald','Azure','Violet','Rose','Frost']
export const defaults=[6000,1000,900,700,500,400,300,200,7000,2500,500,5000,5000,2500,2500,2500,2500,3333,3334,3333,200,100,105,110,7500,1]
export const previewKey='blockshire:pet-tuning:1'
export function previewRules(){
  try{
    const a=JSON.parse(globalThis.localStorage?.getItem(previewKey))
    if(Array.isArray(a)&&a.length===26&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=10000)&&
      a[25]<=5&&a[21]>=1&&a[21]<=a[22]&&a[22]<=a[23]&&a[23]<=200&&
      [[0,8],[8,11],[11,13],[13,17],[17,20]].every(([i,j])=>a.slice(i,j).reduce((s,n)=>s+n,0)===10000))return a
  }catch{}
  return defaults.slice()
}
export function samplePet(v,random=Math.random){
  const pick=(i,n)=>{
    let r=Math.floor(random()*10000)
    for(let k=0;k<n-1;k++){if(r<v[i+k])return k;r-=v[i+k]}
    return n-1
  }
  const grade=pick(8,3)
  return {seed:(1-pick(11,2))|(pick(13,4)<<1)|(pick(17,3)<<3)|(pick(0,8)<<5)|
    ((random()*10000<v[20]?1:0)<<8)|(grade<<9),factor:v[21+grade]}
}
export function coat(i,shimmer=false){
  const hue=[0,-42,2,100,173,234,289,164][i]
  const color=i?'grayscale(1) brightness(.74) sepia(1) saturate('+(i===7?1.8:4.8)+') hue-rotate('+hue+'deg) brightness('+(i===7?1.55:1.18)+') contrast(1.08)':''
  return [color,shimmer?'drop-shadow(0 0 2px #ffbe16) drop-shadow(0 0 4px #ffdc66)':''].filter(Boolean).join(' ')||'none'
}
// Tint a copy of the atlas once. This also works without Canvas filter support.
const cache=new WeakMap()
const palette=[null,[225,31,65],[249,147,10],[20,193,120],[30,142,255],[137,67,238],[251,95,179],[153,228,250]]
export function tinted(atlas,index){
  if(!index||!atlas||!palette[index])return atlas
  if(!cache.has(atlas))cache.set(atlas,new Map())
  const saved=cache.get(atlas)
  if(saved.has(index))return saved.get(index)
  const result={}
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
      if(light<.14)continue
      for(let j=0;j<3;j++){
        const tone=palette[index][j]
        const shade=light<.68?tone*(light/.68):tone+(255-tone)*((light-.68)/.32)**2*.81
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
export function individual(seed,factor=100){
  const n=Number(seed),index=n>>5&7,shimmer=!!(n&256),color=colors[index]
  const gender=n&1?'Male':'Female',personality=['Calm','Brave','Curious','Playful'][n>>1&3]
  const size=['Small','Medium','Large'][n>>3&3]
  const potential=['B','A','S'][n>>9&3]||'B'
  return {gender,personality,size,color,shimmer,potential,factor:Number(factor),filter:coat(index,shimmer),
    text:[gender,color,shimmer?'Shimmer':'None'].join(' · ')}
}
