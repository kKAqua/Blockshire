// Project the actual silhouette onto the ground and put the local ground
// cover back over its edge. No fixed elliptical shadow or opaque base plate.
const store=new WeakMap()
const snap=x=>Math.round(x*2)*.5
function raster(w,h){
  if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h)
  if(typeof document==='undefined')return null
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el
}
function contact(src,p,region){
  const w=p.w*2,h=p.h*2,mat=raster(w,h)
  if(!mat)return null
  const c=mat.getContext('2d',{willReadFrequently:true})
  c.imageSmoothingEnabled=false
  c.drawImage(src,region*724,0,724,724,0,0,w,h)
  const pixels=c.getImageData(0,0,w,h).data
  const profile=new Int16Array(w)
  for(let x=0;x<w;x++){
    for(let y=h-1;y>h-105;y--){
      if(pixels[4*(y*w+x)+3]>166){
        profile[x]=y;break
      }
    }
  }
  const pad=72,top=h-108
  const shadows=raster(w+pad*2,216),rim=raster(w+pad*2,216)
  const g=shadows.getContext('2d'),front=rim.getContext('2d')
  let n=7193
  const rand=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
  const coast=region===1,winter=region===2
  const colors=winter?['#9fbacf','#bed5e9','#dfedf7','#f5fcff','#ffffff']:
    coast?['#516321','#90a22c','#bbcb3a','#e4df55','#ffee83']:['#434f2b','#637b3a','#89a543','#afbf52','#d8de80']
  // Indirect cool shade, dappled canopy shade, then contact darkening.
  for(let x=0;x<w;x+=2){
    if(!profile[x])continue
    const u=x+pad,v=profile[x]-top,local=x/w
    let mean=0,count=0
    for(let j=Math.max(0,x-25);j<=Math.min(w-1,x+25);j++)if(profile[j]){mean+=profile[j];count++}
    const fall=Math.sin(local*Math.PI)**.55
    const gap=Math.abs(local-.591)<.066
    const canopy=Math.round(13*fall+6*Math.sin(15*local)+3*Math.cos(132*local)+1.5*Math.sin(311*local))
    const base=Math.round(mean/count)-top
    const hue=winter?'#344f91':coast?'#4a3833':'#2c2135'
    // Each pair of columns has a single projection. Jitter on horizontal
    // offsets would leave gaps and duplicate opacity at the same time.
    const edge=base+Math.round(4*fall+canopy)
    g.fillStyle=hue+'1d'
    g.fillRect(u+12,base-17,2,Math.max(1,edge-base+17))
    g.fillStyle=hue+'27'
    g.fillRect(u+4,base-11,2,Math.round(14+canopy*.42))
    g.fillStyle=hue+'55'
    g.fillRect(u+2,v-14,2,16+Math.round(4*rand()))
    g.fillStyle=hue+'56'
    g.fillRect(u,v-5,2,7)
    if(rand()<.22){
      g.fillStyle=hue+'1b'
      g.fillRect(u+12,edge+Math.floor(rand()*4),3+Math.floor(rand()*8),2)
    }
    if(gap||rand()>.165)continue
    if(winter){
      const size=Math.floor(4+rand()*9)
      for(let j=-size;j<size;j+=2){
        const depth=Math.round((1-Math.abs(j/size)**1.8)*size*.46)
        front.fillStyle=colors[1]
        front.fillRect(u+j,v,2,5)
        front.fillStyle=colors[j<0?2:3]
        front.fillRect(u+j,v-depth,2,depth+3)
        front.fillStyle=colors[4]
        front.fillRect(u+j,v-depth,2,2)
      }
    }else{
      for(let i=0;i<4;i++){
        const len=3+Math.floor(rand()*10)
        for(let j=0;j<len;j+=2){
          front.fillStyle=colors[j===0?0:j>len-4?3:1]
          front.fillRect(u+Math.floor((i-1.5)*(j*.35+1)),v+3-j,3,2)
        }
      }
      if(rand()<.26){
        front.fillStyle=coast?'#fa6f3a':'#fbe9bd'
        front.fillRect(u,v-6,4,3)
        front.fillStyle='#ffca45';front.fillRect(u+1,v-5,2,2)
      }
    }
  }
  return {shadows,rim,x:p.x-pad/2,y:p.y+top/2}
}
function cached(src,p,region){
  if(!store.has(src))store.set(src,new Map())
  const map=store.get(src)
  if(!map.has(region))map.set(region,contact(src,p,region))
  return map.get(region)
}
export function ground(ctx,src,p,region){
  const v=cached(src,p,region)
  if(v)ctx.drawImage(v.shadows,v.x,v.y,v.shadows.width/2,v.shadows.height/2)
}
export function oakDetails(ctx,src,p,region,t){
  const v=cached(src,p,region)
  if(v)ctx.drawImage(v.rim,v.x,v.y,v.rim.width/2,v.rim.height/2)
  // The outer leaves and clusters below each deck catch different gusts.
  // Each region samples only its own cell. Keep posts, windows and branches fixed.
  const sx=p.w/724,sy=p.h/724
  for(const [a,b,r] of [[51,244,23],[651,259,25],[634,309,16],[216,271,20],[431,272,16],[372,432,15],[169,421,16],[608,506,17],[98,475,18]]){
    const x=p.x+a*sx,y=p.y+b*sy
    const wind=Math.sin(t*2.18+a*.016)+Math.sin(t*3.2+b*.036)*.36
    const dx=snap(.93*wind),dy=snap(.48*Math.cos(b+t*1.87))
    if(!dx&&!dy)continue
    ctx.save();ctx.beginPath()
    ctx.ellipse(x+dx,y+dy,r*sx,r*sy,0,0,2*Math.PI)
    ctx.clip()
    ctx.drawImage(src,region*724,0,724,724,p.x+dx,p.y+dy,p.w,p.h)
    ctx.restore()
  }
}

// The crown projects in front of the two balconies. The edges sway on a
// slower parallax plane. As the player approaches the trunk, the leaves lift.
export function canopy(ctx,leaves,p,region,t,v,actor,reduced){
  if(!leaves||v.y>145||v.x>p.x+p.w+105)return
  const row=Math.floor(leaves.height/3)
  const near=actor?Math.max(0,Math.min(1,(203-actor.y)/94))*Math.max(0,Math.min(1,(252-Math.abs(actor.x-218))/62)):0
  const shift=reduced?0:(v.x-38)*.093
  const w=p.w+171,h=w*.349
  const x=snap(p.x-81-shift),y=snap(-66-near*54-v.y*.067)
  ctx.save()
  ctx.globalAlpha=1-near*.48
  ctx.imageSmoothingEnabled=false
  // The nearer edges dip into the clearing, framing but never hiding the doorway.
  const n=100
  for(let i=0;i<n;i++){
    const l=Math.round(i*leaves.width/n),r=Math.round((i+1)*leaves.width/n)
    const u=snap(w*l/leaves.width),z=snap(w*r/leaves.width)
    const sway=reduced?0:snap(1.5*Math.sin(i*.09+t*1.72)+.9*Math.sin(t*2.3-i*.12))
    ctx.drawImage(leaves,l,row*region,r-l,row,x+u,y+sway+snap(Math.sin(i*.107)*6),z-u,h)
  }
  ctx.restore()
}
