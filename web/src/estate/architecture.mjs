// Orthographic elevation guides in the native 1536 x 1024 artwork.
// Each survey records the ends of parallel courses, from ridge to
// foundation. The curved lip and small chips in individual slates stay intact.
// The surveyed endpoints keep each correction inside the building's own elevation.
export const rise=.46
const cabin=[
  [[315,270,488,193],[402,389,602,308],[470,392,529,368],[404,496,585,429]],
  [[302,261,504,184],[391,394,615,302],[470,399,538,371],[391,516,594,437]],
  [[313,231,492,148],[405,371,620,282],[468,374,528,350],[407,480,579,412]]
]
const hall=[
  [[250,134,535,16],[362,270,650,158],[364,358,624,258],[365,475,736,352]],
  [[252,145,539,48],[361,250,647,150],[365,347,622,250],[361,465,731,333]],
  [[252,128,518,64],[351,271,628,164],[355,346,595,250],[351,460,717,326]]
]
const tree=[[225,94,333,65],[282,160,364,132],[244,262,425,186],[245,301,427,226]]
export const courses=(house,region)=>[cabin[region],hall[region],tree][house]
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))

// The camera has a single rise per unit run. A column's x never changes,
// so posts remain plumb. The mapping fades to identity in the surrounding
// forest and ends above the path. Landings retain their map coordinates.
export function elevation(house,region,x){
  const rows=courses(house,region)
  if(!rows)return []
  const anchors=[[0,0]]
  for(const [a,b,u,v] of rows){
    const k=(v-b)/(u-a)
    const centre=(u+a)/2
    const d=clamp(x-centre,(a-u)/2,(u-a)/2)
    const distance=Math.max(0,a-x,x-u)
    const weight=clamp(1-distance/105,0,1)
    const y=(b+v)/2+k*clamp(x-centre,-150,150)
    // Preserve clearance over the upper ridge on the cropped woodland map.
    const headroom=house===1&&b===rows[0][1] ? [19,11,0][region] : 0
    const offset=(headroom-(rise+k)*d)*weight
    const last=anchors.at(-1)
    anchors.push([Math.max(last[0]+2,y),Math.max(last[1]+2,y+offset)])
  }
  if(house===2)anchors.push([423,423])
  anchors.push([560,560])
  return anchors
}
export function level(house,region,x,y){
  const knots=elevation(house,region,x*2)
  for(let i=1;i<knots.length;i++){
    const [a,b]=knots[i-1],[c,d]=knots[i]
    if(y*2<=c)return Math.round(b+(y*2-a)*(d-b)/(c-a))/2
  }
  return y
}

// The first slab is part of the farm. Register the surveyed foot of each
// doorstep to it. Only the residence and its collision / light pins move.
export const firstSlab=Object.freeze({x:245,y:230})
export const doorstep=Object.freeze({x:firstSlab.x-9,y:firstSlab.y-9})
const sills=[
  [[498,458],[499,475],[498,446]],
  [[544,455],[544,477],[547,453]],
  [[472,442],[472,442],[472,442]]
]
export function landing(house,region){
  const [x,y]=sills[house][region]
  return {stone:firstSlab,dx:doorstep.x-x/2,dy:doorstep.y-y/2}
}

// The edge of the garden runs around the roots and under the doorstep.
// Contours are in native terrain pixels. The ground below the sill, including
// the bend and every flagstone, is always sampled directly from the farm.
// Protect the front stones, including chips on either side. No part of a
// residence's verge may paint inside this shared stretch of ground.
const pathEdge=[[397,522],[426,462],[451,458],[465,450],[476,444],[490,442],[508,445],[522,452],[582,452],[620,478]]
const fringe=[
  [[0,380],[95,453],[175,507],[303,521],[362,522],[406,496],[424,464],[436,462],[449,460],[503,436],[528,435],[541,447],[610,446],[722,413]],
  [[0,358],[44,414],[77,470],[224,532],[296,524],[351,497],[376,480],[405,457],[422,450],[449,459],[526,426],[539,433],[553,443],[603,435],[680,409],[764,398]],
  [[0,440],[59,424],[133,531],[243,559],[340,546],[374,493],[412,476],[426,461],[447,459],[518,429],[539,449],[602,458],[710,452]]
]
// The kitchen garden and snow bank meet the threshold differently.
function verge(house,region,x){
  if(house===1&&region===0&&x>=422&&x<539)
    return edgeAt([[422,450],[449,457],[469,446],[487,445],[513,434],[539,433]],x)
  if(house===1&&region===2&&x>=296&&x<449)
    return edgeAt([[296,524],[340,484],[367,458],[408,445],[427,450],[449,459]],x)
  if(house===1&&region===1&&x>=351&&x<449)
    return edgeAt([[351,497],[397,475],[409,455],[430,445],[449,459]],x)
  if(house===0&&region===1&&x>=406&&x<610)
    return edgeAt([[406,496],[429,461],[452,457],[493,433],[514,440],[532,435],[610,446]],x)
  return edgeAt(fringe[house],x)
}
function edgeAt(points,x){
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[u,v]=points[i]
    if(x<=u)return b+(v-b)*(x-a)/(u-a)
  }
  return points.at(-1)[1]
}
const cache=new WeakMap()
export function landscape(source,house,region,terrain){
  if(house<0||source.width!==1536||source.height!==1024)return source
  const cached=cache.get(source)
  if(cached)return cached
  const panel=typeof OffscreenCanvas==='function'?new OffscreenCanvas(1536,1024):document.createElement('canvas')
  panel.width=1536;panel.height=1024
  const ctx=panel.getContext('2d')
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(source,0,0)
  const w=896,h=608
  const grid=ctx.getImageData(0,0,w,h)
  const original=new Uint32Array(grid.data.buffer.slice(0)),out=new Uint32Array(grid.data.buffer)
  for(let x=0;x<w;x++){
    const knots=elevation(house,region,x)
    for(let i=1;i<knots.length;i++){
      const [a,b]=knots[i-1],[c,d]=knots[i]
      if(a===b&&c===d)continue
      for(let y=Math.ceil(b);y<d;y++){
        const row=Math.min(h-1,Math.round(a+(y-b)*(c-a)/(d-b)))
        out[y*w+x]=original[row*w+x]
      }
    }
  }
  // Draw the common ground first. Register the woodland in the upper left
  // only, fading through its plants but keeping the stone edge pixel sharp.
  ctx.drawImage(terrain,0,0)
  const land=ctx.getImageData(0,0,w,h)
  const ground=new Uint32Array(land.data.buffer)
  const {dx,dy}=landing(house,region)
  const limit=house===1&&region===2?[[0,624],[100,594],[141,600],[181,697],[270,765]]:null
  const boundary=Array.from({length:h},(_,y)=>limit?edgeAt(limit,y):clamp(638+(y-100)*1.25,638,770))
  for(let x=0;x<770;x++){
    const edge=Math.min(verge(house,region,x),edgeAt(pathEdge,x))
    const feather=clamp((Math.abs(x-477)-30)*.29,1,18)
    for(let y=0;y<edge;y++){
      const strength=clamp((boundary[y]-x)/18,0,1)
      if(!strength)continue
      const t=strength*clamp((edge-y)/feather,0,1)
      const u=x-2*dx,v=y-2*dy
      if(u<0||v<0||u>=w||v>=h)continue
      const i=y*w+x,j=v*w+u
      if(t===1)ground[i]=out[j]
      else for(let k=0;k<3;k++)land.data[4*i+k]+=(grid.data[4*j+k]-land.data[4*i+k])*t
    }
  }
  ctx.putImageData(land,0,0)
  cache.set(source,panel)
  return panel
}
