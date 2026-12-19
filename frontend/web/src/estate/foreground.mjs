// Silhouettes in the original 1536 × 1024 map texture. The upper bough,
// middle leaves and near crown belong in front of the left edge of large
// homes. The trunks, rocks, fence, flowers and grass stay at their own depth.
const deciduous=[
  [
    0,0, 161,0, 161,10, 166,12, 173,6, 178,10, 183,9, 185,14, 196,6, 201,10, 200,18,
    211,19, 212,27, 205,29, 211,35, 207,40, 213,43, 202,53, 196,52, 189,62, 184,60, 187,69,
    178,67, 181,76, 169,72, 166,80, 158,78, 158,86, 149,83, 154,92, 147,93, 145,105, 136,99,
    134,105, 127,103, 129,108, 114,105, 116,114, 128,109, 143,116, 139,124, 149,129, 141,135, 144,142,
    133,141, 129,150, 120,144, 119,152, 129,161, 139,159, 148,168, 154,184, 145,183, 146,193, 135,198,
    130,192, 124,198, 119,193, 115,204, 106,202, 101,208, 92,203, 83,209, 78,201, 70,206, 67,198,
    48,202, 34,192, 0,191
  ],
  [
    0,197, 14,196, 23,208, 32,204, 42,207, 51,205, 60,219, 58,227, 71,232, 80,226, 83,232,
    92,226, 100,231, 99,236, 114,243, 109,251, 115,257, 109,260, 123,265, 119,272, 128,282, 123,294,
    109,298, 102,313, 87,306, 80,311, 72,308, 70,317, 58,312, 40,318, 0,315
  ],
  [
    0,322, 9,327, 16,321, 19,328, 30,317, 33,324, 41,316, 52,324, 55,337, 70,328, 74,335,
    85,335, 83,340, 92,339, 95,346, 88,347, 100,354, 92,359, 103,363, 109,358, 112,364, 121,363,
    125,374, 120,376, 126,380, 121,385, 140,392, 134,401, 139,409, 133,412, 136,421, 126,422, 128,432,
    120,431, 117,438, 112,434, 103,440, 96,434, 88,440, 98,449, 90,466, 82,464, 78,472, 74,468,
    68,474, 55,467, 64,446, 49,453, 0,451
  ]
]
const palms=[
  [
    0,0, 206,0, 197,8, 182,10, 198,12, 190,23, 179,25, 193,27, 179,41, 194,33, 214,23,
    240,17, 264,23, 281,34, 291,46, 265,37, 278,47, 256,43, 253,49, 217,39, 243,50, 222,59,
    238,60, 258,71, 232,68, 275,85, 295,109, 281,102, 289,116, 290,133, 284,124, 291,152, 277,122,
    254,110, 255,119, 231,106, 242,123, 244,155, 234,136, 211,119, 221,144, 200,135, 218,166, 225,186,
    218,178, 226,209, 216,198, 213,229, 199,201, 199,191, 196,197, 190,177, 184,181, 180,150, 147,143,
    104,182, 84,198, 60,215, 0,199
  ],
  [
    0,158, 21,162, 44,160, 54,170, 78,163, 90,183, 96,192, 91,198, 105,199, 115,224, 96,211,
    89,225, 103,233, 97,240, 115,244, 108,253, 126,263, 113,266, 115,278, 132,288, 102,285, 91,300,
    63,321, 0,327
  ],
  [
    148,130, 173,133, 168,180, 159,215, 157,233, 147,269, 143,291, 136,322, 130,332, 89,330, 105,294,
    113,266, 120,239, 132,206, 138,182
  ],
  [
    0,296, 20,301, 38,317, 47,331, 62,309, 92,295, 114,301, 93,304, 103,311, 89,312, 97,316,
    80,317, 93,322, 78,333, 97,324, 125,321, 156,329, 180,351, 151,341, 156,349, 144,343, 139,349,
    120,340, 132,362, 101,355, 108,362, 90,374, 68,381, 99,380, 126,387, 159,409, 168,423, 152,409,
    173,435, 176,462, 171,483, 157,457, 157,466, 145,450, 137,448, 140,461, 136,483, 131,490, 128,474,
    124,482, 114,456, 110,464, 102,442, 96,451, 89,436, 90,472, 77,455, 69,448, 51,452, 34,465,
    0,448
  ]
]
const firs=[
  [
    0,0, 214,0, 221,13, 240,32, 219,24, 230,38, 206,33, 212,42, 199,43, 194,52, 207,55,
    199,66, 182,70, 186,80, 177,87, 160,80, 151,89, 146,84, 134,101, 122,101, 126,108, 110,114,
    124,111, 144,99, 152,93, 168,100, 181,114, 178,127, 168,125, 155,139, 145,135, 132,145, 126,140,
    120,149, 130,158, 144,160, 153,179, 141,177, 140,186, 130,182, 125,193, 117,190, 112,205, 105,200,
    99,207, 91,199, 85,205, 81,199, 58,204, 48,197, 0,203
  ],
  [
    0,198, 17,191, 29,199, 29,210, 38,221, 36,226, 57,234, 73,229, 81,239, 100,250, 103,257,
    91,256, 93,267, 108,263, 120,273, 124,286, 128,290, 119,292, 125,301, 108,301, 99,314, 87,310,
    78,313, 70,325, 0,326
  ],
  [
    0,325, 13,320, 29,314, 45,318, 54,328, 60,334, 74,337, 86,342, 93,345, 91,350, 113,362,
    105,368, 117,370, 116,382, 133,397, 123,399, 136,404, 133,411, 128,411, 132,421, 123,423, 124,434,
    117,430, 115,437, 110,434, 106,442, 99,437, 92,439, 88,435, 85,442, 99,448, 97,455, 88,462,
    80,472, 74,469, 63,473, 54,464, 59,453, 48,452, 0,452
  ]
]

// Scan once at individual texture-pixel centres. This keeps the edges crisp
// and allows gaps between the hooked tips of different palm fronds.
const cache=new WeakMap()
function raster(bg,poly){
  const xs=poly.filter((_,i)=>!(i%2)),ys=poly.filter((_,i)=>i%2)
  const width=Math.max(...xs)+4,top=Math.min(...ys),height=Math.max(...ys)-top+5
  let tile
  if(typeof OffscreenCanvas==='function')tile=new OffscreenCanvas(width,height)
  else if(typeof document!=='undefined'){
    tile=document.createElement('canvas')
    tile.width=width;tile.height=height
  }else return null
  const c=tile.getContext('2d')
  c.imageSmoothingEnabled=false
  const spans=[]
  for(let row=0;row<height;row++){
    const y=row+top+.5,edges=[]
    for(let i=0,j=xs.length-1;i<xs.length;j=i++){
      if((ys[i]>y)!==(ys[j]>y)){
        edges.push(Math.round(xs[i]+(xs[j]-xs[i])*(y-ys[i])/(ys[j]-ys[i])))
      }
    }
    edges.sort((a,b)=>a-b)
    for(let i=1;i<edges.length;i+=2)spans.push([edges[i-1],row,edges[i]-edges[i-1]])
  }
  c.beginPath()
  for(const [x,y,w] of spans)c.rect(x+3,y+4,w,1)
  c.fillStyle='#120e2638'
  c.fill()
  c.beginPath()
  for(const [x,y,w] of spans)c.rect(x,y,w,1)
  c.clip()
  c.drawImage(bg,0,top,width,height,0,0,width,height)
  return {tile,top}
}
export function foreground(ctx,s,v){
  const bg=s.art?.bg
  if(!bg||s.house<1||s.indoor||v.x>165||v.y>250)return
  const coast=s.region===1
  let layers=cache.get(bg)
  if(!layers){
    // The palm stem runs behind both the crown and the hibiscus.
    const shapes=coast?[palms[2],palms[0],palms[1],palms[3]]:s.region===2?firs:deciduous
    layers=shapes.map(poly=>raster(bg,poly))
    cache.set(bg,layers)
  }
  const power=s.reduced?0:s.weather==='rain'?1.3:s.weather==='snow'? .67:1
  ctx.save()
  ctx.imageSmoothingEnabled=false
  const opacity=ctx.globalAlpha
  for(const [i,layer] of layers.entries()){
    if(!layer)continue
    const {tile,top}=layer
    if(v.x*2>tile.width+4||v.y*2>top+tile.height+4||(v.y+v.h)*2<top-4)continue
    const t=s.time||0
    const sway=power*(Math.sin(t*1.86+.92*i-1)+.43*Math.sin(t*3.48+i-1.6))
    const trunk=coast&&i===0
    const dx=trunk?0:Math.round(sway*(coast?3:2)),dy=top===0||trunk?0:Math.round(sway)
    // The inner edge stays rooted at the map border, while the crown tips
    // swing. Reveal a walker stepping behind the low branches near the path.
    const w=(tile.width+dx)/2,y=(top+dy)/2,h=tile.height/2
    const a=s.actor
    const near=a?Math.min(w+19-a.x,a.y-y+5,y+h+36-a.y):0
    ctx.globalAlpha=opacity*(1-.72*Math.min(1,Math.max(0,near/18)))
    if(coast&&i===1&&s.house===2){
      // The treehouse's eaves project past the palm. Tuck the outer
      // fronds inward so its lit window and chain lantern show through.
      ctx.drawImage(tile,0,0,102,tile.height,0,y,51,h)
      ctx.drawImage(tile,102,0,tile.width-102,tile.height,51,y,61+dx/2,h)
    }else ctx.drawImage(tile,0,y,w,h)
  }
  ctx.restore()
}
