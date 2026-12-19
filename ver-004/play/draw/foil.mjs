// The wrapper is drawn at print resolution once per finish. No NFT pixels are
// used or modified here. The front and the tear strip share the same texture.
const width=520,height=780
const finishes=[
  ['21150b','633109','935014','ae6821','ce8f36','eab54d','f9d87e','fff0ab','fff7d5','ffffff'],
  ['151c2a','38435a','606b7e','8390a5','aab6c6','c1cad7','dce3ec','f2f6fb','fffeff','ffffff'],
  ['030b28','061439','092057','0d358a','0d4fbc','166cd6','228cf3','65baff','b4eaff','ffffff']
]
const {sin,cos,min,max,exp,PI}=Math
const clamp=t=>max(0,min(1,t))
const bell=t=>exp(-t*t)
const cache=new Map()
let reflection
function emboss(){
  // Stored as an intensity field so the same creases can be lit in three metals.
  const map=new Uint16Array(width*height)
  let seed=249
  const grain=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  for(let j=0;j<height;j++){
    const y=j/height, v=min(y,1-y), top=y<.5
    const waviness=.0018*sin(y*16)+.0007*sin(y*41)
    const slope=top?1:-1
    for(let i=0;i<width;i++){
      const x=i/width, left=x<.5, u=min(x,1-x)
      const noise=grain()
      const f=sin(21*x+3*y)+.51*cos(54*x-3*y)+.24*sin(122*x+sin(41*y))+.14*sin(195*x+3*y)
      const crimp=v+.0016*f*(top?1:-1)+noise*.0005
      let a
      if(crimp<.062){
        // The pressure seal catches the light in a repeating grid of small dimples.
        const band=sin(17*x+8*v+.2*f)+.6*cos(31*x-42*v)+.34*sin(65*x+25*v)
        const dx=cos(i*PI*.40),dy=sin(j*PI*.4+x)
        a=.51+.14*band+.042*f+.058*(dx+dy)+.062*dx*dy+.075*noise
        a+=.11*bell((crimp-.004)/.002)-.23*bell((crimp-.001)/.0015)
        a-=.18*bell((crimp-.056)/.002)
        a+=.16*bell((crimp-.060)/.0016)
      }else{
        // Soft studio reflection over a convex face with four folded seams.
        const edge=u+(left?1:-1)*waviness
        const d=crimp-.062
        const corner=max(0,1-u*3.1)*max(0,1-d*6)
        const flare=sin(22*d+u*8)*corner
        const face=.53+.115*cos(3.3*y-.36)+.058*sin(7*x-5*y)+.04*cos(9*x+4*y)
          +.055*bell((x-.34+.36*y)/.17)+.062*bell((y-.72-.08*x)/.13)
        a=face+noise*.029+.005*f-.038+.045*cos(5*x-2.5*y)
        const seam=d+.002*sin(11*x+.27*f)+.002*f*corner
        const lip=edge+.009*flare+.002*sin(52*y)
        const side=clamp((d-.35*edge+.002)/.013)
        const sideLight=(left?-.11:.11)*bell((lip-.065)/.035)
          -.23*bell((lip-.044)/.013)+.28*bell((lip-.027)/.006)
          -.34*bell((lip-.011)/.007)+.43*bell((lip-.018)/.007)
          +.095*bell((lip-.082)/.048)
        const endLight=-.17*bell((seam-.004)/.005)+.14*bell((seam-.012)/.006)
          +slope*(.23*bell((seam-.028)/.009)-.083*bell((seam-.048)/.018))
          +.035*bell((seam-.026)/.032)*f
        a+=side*sideLight+(1-side)*endLight
        // Gathered foil at the four points where the crimp meets the bag.
        const crease=d-edge*.37+.003*f+.013*flare
        a+=corner*(.25*bell(crease/.006)-.21*bell((crease-.009)/.009)
          +.11*sin((d-u*.62)*85)+.054*f)
        a+=.06*bell((seam-.014)/.025)*sin(85*x+34*v)
      }
      map[j*width+i]=Math.round(clamp(a)*2047)
    }
  }
  return map
}
function sheet(finish){
  reflection??=emboss()
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  const ctx=c.getContext('2d')
  if(!ctx)return null
  const rgb=finishes[finish].map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)))
  const lut=Array.from({length:2048},(_,n)=>{
    const t=n/2048*(rgb.length-1),k=Math.floor(t)
    return rgb[k].map((v,i)=>v+(rgb[k+1][i]-v)*(t-k))
  })
  const rgba=ctx.createImageData(width,height)
  for(let i=0;i<reflection.length;i++){
    const px=lut[reflection[i]]
    rgba.data[4*i]=px[0];rgba.data[4*i+1]=px[1];rgba.data[4*i+2]=px[2];rgba.data[4*i+3]=255
  }
  ctx.putImageData(rgba,0,0)
  return c
}

// Keep the pixel logo separate so that the metallic sheet can be downsampled.
export function paint(root){
  for(const c of root.querySelectorAll('canvas[data-foil]')){
    const kind=Number(c.dataset.foil)
    if(!cache.has(kind))cache.set(kind,sheet(kind))
    const src=cache.get(kind)
    if(!src)continue
    c.width=src.width;c.height=src.height
    c.getContext('2d')?.drawImage(src,0,0)
  }
}
