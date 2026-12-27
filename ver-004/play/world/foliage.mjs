import {treeAtlas} from './tree-atlas.mjs?v=60e05b866b16ff07'

// Keep the original bitmap for summer, for every subsequent season and
// for non-leaf materials. build.mjs also embeds this factory in the sandbox.
export function makeFoliage(){
  const cache=new WeakMap()
  const clamp=x=>x<0?0:x>1?1:x
  // Opaque palette swaps preserve the artist's highlights and deep shadows.
  function palette(colors){
    const stops=colors.split(' ').map(c=>parseInt(c,16))
    const ramp=new Uint8ClampedArray(256*3)
    for(let i=0;i<256;i++){
      const x=i*(stops.length-1)/255,a=stops[Math.floor(x)],b=stops[Math.ceil(x)]
      for(let k=0;k<3;k++){
        const shift=16-k*8,p=(a>>shift)&255,q=(b>>shift)&255
        ramp[i*3+k]=p+(q-p)*(x%1)
      }
    }
    return ramp
  }
  const cherry=palette('321d37 5c2547 8c345b b64870 e4638c fa90ad ffb2c8 ffd6df ffe8ec')
  const gold=palette('39212b 652e20 974019 c55d18 e98619 ffb627 ffd34b ffeb87 fff2ba')
  const snow=palette('44638a 6185ac 84a6c8 aac8e4 cbe1f4 e4f2ff f4faff fffdf9 ffffff')

  // Each tree is registered at its root, with two local, transparent
  // textures. The native atlas records visible pixels only: fences, grass
  // through a fork and roof ornaments stay in the scenery below.
  const {parts,layouts}=treeAtlas()
  const scans=new Map()
  function scan(id){
    if(scans.has(id))return scans.get(id)
    const [,,,,w,h,code]=parts[id],bytes=atob(code)
    const map=new Uint8Array(w*h)
    for(let i=0,n=0;i<bytes.length;){
      let k=0,shift=0,b
      do{
        b=bytes.charCodeAt(i++)
        k|=(b&127)<<shift
        shift+=7
      }while(b&128)
      const end=n+(k>>>2)+1
      if(k&3)map.fill(k&3,n,end)
      n=end
    }
    scans.set(id,map)
    return map
  }

  function splitTrees(image,kind){
    const {width:w,height:h,data}=image
    const sx=w/1536,sy=h/1024
    const base=data.slice()
    const trees=layouts[kind].map(id=>{
      const [rx,ry,dx,dy,tw,th]=parts[id],mask=scan(id)
      const x=Math.round(rx*sx),y=Math.round(ry*sy)
      const left=Math.round((rx+dx)*sx),top=Math.round((ry+dy)*sy)
      const width=Math.round((rx+dx+tw)*sx)-left,height=Math.round((ry+dy+th)*sy)-top
      const wood=new Uint8ClampedArray(width*height*4),leaves=new Uint8ClampedArray(wood.length)
      for(let row=0;row<height;row++){
        const line=Math.floor((row+top)/sy-ry-dy+.5)*tw
        for(let col=0;col<width;col++){
          const layer=mask[line+Math.floor((col+left)/sx-rx-dx+.5)]
          if(!layer)continue
          const i=((row+top)*w+left+col)*4,j=(row*width+col)*4
          if(!data[i+3])continue
          // Custom artwork may have replaced a tree with sky or masonry.
          if(layer===2&&(!leafColor(data[i],data[i+1],data[i+2])))continue
          const part=layer===1?wood:leaves
          for(let k=0;k<4;k++){part[j+k]=data[i+k];base[i+k]=0}
        }
      }
      return {id,x,y,dx:left-x,dy:top-y,width,height,wood,leaves}
    })
    return {base,trees}
  }

  function leafColor(r,g,b){
    return g>=14&&((g>r+4&&b<g+35&&b<160)||(g>98&&r<g+28&&b<g-16))
  }
  function colorLeaf(d,i,step,ramp,winter,low,range){
    const g=d[i+1]
    let light=clamp((g+.085*d[i]-low)/range)
    if(winter){
      const edge=i>=step&&d[i-step+3]?clamp((g-d[i-step+1]-12)/73):0
      const cap=light+.14*edge
      if(cap<.43)return
      light=clamp(.16+(cap-.4)*1.42)
    }
    const k=Math.round(light*255)*3
    d[i]=ramp[k];d[i+1]=ramp[k+1];d[i+2]=ramp[k+2]
  }

  // Every variant starts from summer. Only winter retains shaded greens.
  function crown(tree,season){
    if(season===1||![0,2,3].includes(season))return tree.leaves
    const winter=season===3,ramp=winter?snow:season===0?cherry:gold
    const pixels=tree.leaves.slice()
    for(let i=pixels.length-4;i>=0;i-=4){
      if(pixels[i+3])colorLeaf(pixels,i,24*tree.width,ramp,winter,47,179)
    }
    return pixels
  }
  function assemble(image,grove,season){
    const {width:w,height:h,data}=image
    data.set(grove.base)
    for(const tree of grove.trees){
      const left=tree.x+tree.dx,top=tree.y+tree.dy
      const leaves=crown(tree,season)
      for(let row=0;row<tree.height;row++){
        if(top+row<0||top+row>=h)continue
        for(let col=0;col<tree.width;col++){
          if(left+col<0||left+col>=w)continue
          const j=(row*tree.width+col)*4,part=leaves[j+3]?leaves:tree.wood
          if(!part[j+3])continue
          const i=((top+row)*w+left+col)*4
          for(let k=0;k<4;k++)data[i+k]=part[j+k]
        }
      }
    }
    return image
  }

  // River Market. Keep smaller bank trees and islands of mature green
  // canopies between the deciduous groves, including behind the atelier.
  const plaza=[
    [0,0,115,0,111,16,120,33,110,46,114,61,103,74,89,80,77,96,57,98,45,105,
      26,103,20,114,0,115],
    [151,0,310,0,301,14,312,22,311,32,288,40,272,38,259,55,250,70,253,83,
      241,80,229,71,218,69,201,67,186,64,176,69,163,74,148,69,138,54,132,37,
      146,26,137,17],
    [340,0,514,0,505,19,518,37,504,57,509,70,483,87,470,85,455,78,442,84,423,88,
      410,95,385,87,374,74,355,71,341,54,332,34,345,24],
    [534,0,680,0,668,28,653,35,662,54,667,75,651,89,633,85,622,96,601,95,592,84,
      566,84,561,64,540,58,531,42,544,26],
    [0,118,23,127,39,132,53,139,78,144,83,168,99,176,102,191,87,195,65,191,
      48,201,29,199,17,207,0,200],
    [0,228,18,235,26,227,49,225,63,235,84,234,105,249,114,270,126,279,118,297,
      99,300,86,294,68,279,47,284,30,275,17,282,0,280],
    [0,303,20,301,33,314,41,327,62,322,80,327,86,343,72,349,56,343,44,353,
      27,351,19,366,0,366],
    [0,374,18,369,36,378,45,391,63,384,78,387,84,380,97,389,
      102,401,86,405,73,417,56,424,42,413,21,420,0,410],
    [0,417,19,430,39,425,55,440,68,437,77,452,61,466,66,480,37,491,15,482,0,485],
    [71,450,92,432,111,439,131,447,153,466,179,478,191,496,185,515,162,524,144,513,
      126,514,99,505,86,489,67,475],
    [0,488,25,497,38,518,62,510,86,518,97,529,120,533,132,554,149,559,158,576,0,576],
    [170,576,172,556,199,548,185,527,201,513,219,505,239,515,264,506,282,515,315,522,
      333,539,352,557,358,576],
    [379,576,396,546,427,536,444,523,463,505,493,496,514,494,519,515,546,509,569,520,
      584,535,579,553,598,561,607,576],
    [601,486,604,475,629,472,639,481,658,486,668,500,695,502,681,527,656,534,
      642,548,613,542,585,527,601,513,622,505],
    [627,453,625,435,640,424,657,417,680,416,696,427,699,449,685,465,653,471,634,469],
    [802,0,956,0,954,19,963,48,952,61,940,73,923,73,911,90,891,89,879,73,864,77,
      844,63,825,70,811,56,802,36],
    [1071,0,1071,77,1052,71,1032,90,1009,88,985,78,970,57,976,33,964,12,972,0],
    [744,126,766,107,785,103,803,106,818,113,831,132,847,148,829,156,805,153,
      803,162,771,168,759,154],
    [842,111,869,94,886,101,906,91,927,90,949,99,961,125,980,148,973,164,955,156,
      946,167,916,159,902,148,881,151,857,144],
    [918,232,926,204,947,183,973,176,993,187,1014,183,1027,172,1051,170,1071,158,
      1071,236,1049,253,1034,241,1013,243,1002,225,983,232,974,251,953,254,938,244],
    [766,353,778,329,803,321,829,322,849,330,865,320,891,323,905,344,930,345,
      945,361,942,383,921,391,897,383,879,400,849,388,824,399,802,390,778,387],
    [978,343,1005,329,1027,331,1040,310,1051,300,1071,286,1071,408,1055,414,
      1036,401,1029,384,1012,380,996,369,978,373],
    [818,464,837,446,862,435,883,418,909,419,929,435,946,445,951,470,929,482,926,505,
      902,512,880,503,863,482,848,488],
    [946,576,940,542,947,519,970,516,979,495,994,478,987,457,1012,438,1025,417,1050,418,
      1071,407,1071,576]
  ]

  // World map. The mountain pines, palm coast, beach and riparian fringe
  // are permanent. Follow the irregular lowland tree line on both banks.
  // Deciduous stands on the expanded south map. Leave gaps for firs,
  // fences, the new plains clearing, the market and the river banks.
  const atlas=[
    [0,110,47,95,85,115,120,98,187,122,213,114,246,135,232,159,192,156,163,177,
      111,168,86,182,49,168,19,184,0,174],
    [277,138,335,116,354,125,395,115,408,135,440,133,471,160,437,181,389,169,
      365,196,342,183,314,195,289,179],
    [493,160,524,137,558,150,573,183,553,218,508,220,493,206,469,194],
    [0,197,55,188,104,204,137,193,174,214,207,193,247,200,272,176,293,203,
      305,224,283,239,251,234,215,268,189,259,154,282,143,251,106,266,81,248,
      53,270,15,261,0,278],
    [335,225,362,196,384,214,434,193,472,215,502,202,532,231,565,220,593,234,621,213,
      660,219,668,246,710,245,731,274,712,294,681,281,645,309,602,296,568,314,521,291,
      490,302,447,270,398,289,363,269,336,270,308,254],
    [0,300,44,287,75,308,116,283,138,292,152,325,138,343,95,337,73,363,32,337,0,360],
    [193,292,237,267,258,278,286,256,322,282,352,279,389,301,419,286,457,308,
      487,287,526,314,566,298,595,318,567,329,525,337,484,343,460,311,
      386,311,355,335,305,348,283,370,230,382,208,358,172,368,159,343,179,314],
    [0,392,35,365,77,386,115,355,174,377,201,360,229,397,249,437,276,452,
      298,441,322,461,296,494,243,507,212,532,171,552,136,538,103,549,66,529,
      34,552,0,527],
    [0,571,52,546,83,566,133,554,166,574,201,544,247,557,282,529,302,550,286,588,
      308,604,332,606,345,641,317,656,276,615,249,643,214,623,196,651,145,625,118,647,
      70,631,42,655,0,636],
    [504,391,564,381,598,361,642,341,659,368,627,392,566,414,538,404,509,414],
    [751,338,789,328,819,363,854,372,861,401,829,416,789,403,782,378,743,354],
    [673,245,719,239,766,255,814,260,851,278,832,292,796,282,751,294,702,280],
    [775,419,799,416,817,429,794,458,771,449],
    [0,675,53,670,84,647,139,666,168,650,213,665,242,656,271,673,304,648,335,660,
      353,669,380,677,415,709,477,727,511,742,472,770,411,794,376,785,329,752,
      280,758,263,774,225,742,175,735,139,752,109,790,75,778,30,800,0,775],
    [592,777,612,750,654,762,702,750,749,770,735,791,680,787,637,820,599,814,
      568,834,538,813,508,845,472,829,468,797,488,782,516,805,565,799],
    [659,682,687,660,714,678,762,656,784,674,757,697,713,703,667,698],
    [390,620,405,601,426,601,435,620,416,633,425,653,393,649],
    [653,579,668,556,690,553,714,577,692,593,665,596],
    [0,826,63,798,94,823,99,859,158,880,201,885,249,902,288,917,350,896,
      383,894,408,879,445,842,510,861,543,843,587,867,617,845,644,865,686,851,
      743,876,769,904,753,941,713,917,674,943,642,930,611,961,564,938,533,967,
      486,941,444,957,395,934,363,961,313,942,267,963,223,931,181,952,140,921,
      91,938,72,901,34,929,0,913],
    [0,968,42,936,91,952,123,932,177,971,217,953,258,981,309,961,360,980,
      402,965,451,978,489,954,534,985,602,977,657,1002,705,969,775,986,803,1024,0,1024],
    [772,796,798,755,835,761,857,740,895,754,941,786,970,791,984,824,948,838,
      939,873,895,852,853,884,799,857,751,876,723,838],
    [788,954,773,910,801,876,839,893,866,879,921,900,976,886,1027,914,1075,884,
      1130,918,1194,948,1168,994,1130,973,1078,1003,1035,969,1000,980,975,955,
      933,995,887,972,847,993],
    [930,382,975,357,1009,364,1048,346,1080,364,1116,341,1145,312,1175,317,
      1194,350,1165,390,1138,384,1108,421,1079,411,1047,427,986,403,959,403],
    [888,621,920,602,945,616,988,594,1033,609,1067,588,1098,604,1143,567,1175,575,
      1198,586,1181,638,1143,651,1117,626,1089,659,1061,650,1040,673,990,638,
      959,647,920,630],
    [1105,498,1109,450,1148,413,1177,426,1207,470,1195,500,1168,495,1153,529,1128,538],
    [1212,175,1252,146,1292,164,1288,190,1268,221,1230,217,1207,248,
      1173,245,1148,277,1127,259,1150,211,1193,200]
  ]
  const scenes={plaza:[1071,576,plaza],atlas:[1536,1024,atlas]}
  const active=(kind,season)=>[0,2,3].includes(season)&&
    (kind==='tree'||kind==='firefly'||Object.hasOwn(layouts,kind)||Object.hasOwn(scenes,kind))

  // Rasterize reference outlines at source resolution, sampling pixel centres.
  // Hard edges avoid green fringes around the pink and gold pixel clusters.
  function crowns(kind,w,h){
    const mask=new Uint8Array(w*h)
    if(kind==='tree')return mask.fill(1,0,Math.round(.58*h)*w) // exclude moss at the roots
    if(kind==='firefly')return mask.fill(1) // the expedition renderer clips these crowns
    const [width,height,paths]=scenes[kind]
    const col=x=>Math.round(x*w/width),row=y=>Math.round(y*h/height)
    for(const p of paths){
      const ys=p.filter((_,i)=>i%2),end=row(Math.max(...ys))
      for(let y=row(Math.min(...ys));y<end;y++){
        const v=(y+.5)*height/h,cuts=[]
        for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
          const a=p[i+1],b=p[j+1]
          if((a>v)!==(b>v))cuts.push(col(p[i]+(p[j]-p[i])*(v-a)/(b-a)))
        }
        cuts.sort((a,b)=>a-b)
        for(let i=0;i<cuts.length;i+=2)mask.fill(1,y*w+cuts[i],y*w+cuts[i+1])
      }
    }
    return mask
  }

  // Adjacent crowns overlap on the baked market and map artwork. Anchor
  // both species in the interior, then propagate the closest leaf cluster
  // across the narrow border. Strong colour edges and dark clefts stop it.
  function followEdges(mask,d,w,h,band){
    const spans=[],cost=new Float32Array(mask.length)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const n=y*w+x
      if(!((x&&mask[n-1]!==mask[n])||(y&&mask[n-w]!==mask[n])))continue
      spans.push(n);cost[n]=1
    }
    for(let start=0,depth=1;depth<band;depth++){
      const end=spans.length
      for(let i=start;i<end;i++){
        const n=spans[i]
        if(n>=w&&!cost[n-w]){cost[n-w]=1;spans.push(n-w)}
        if(n<mask.length-w&&!cost[n+w]){cost[n+w]=1;spans.push(n+w)}
        if(n%w&&!cost[n-1]){cost[n-1]=1;spans.push(n-1)}
        if(n%w!==w-1&&!cost[n+1]){cost[n+1]=1;spans.push(n+1)}
      }
      start=end
    }
    for(const n of spans)cost[n]=Infinity
    function visit(n,j){
      if(cost[j]>=cost[n])return
      const a=4*n,b=4*j
      const gap=Math.abs(d[a+1]-d[b+1])+.35*Math.abs(d[a]-d[b])+.35*Math.abs(d[a+2]-d[b+2])
      const next=cost[j]+4+gap*gap*.05
      if(next<cost[n]){
        cost[n]=next
        mask[n]=mask[j]
      }
    }
    for(let pass=0;pass<5;pass++)for(let i=0;i<spans.length;i++){
      const n=spans[pass%2?i:spans.length-1-i]
      if(n>=w)visit(n,n-w)
      if(n<mask.length-w)visit(n,n+w)
      if(n%w)visit(n,n-1)
      if(n%w!==w-1)visit(n,n+1)
    }
  }
  function recolor(image,kind,season){
    if(!active(kind,season))return image
    if(layouts[kind])return assemble(image,splitTrees(image,kind),season)
    const {data:d,width:w,height:h}=image
    const winter=season===3
    const ramp=season===0?cherry:winter?snow:gold
    const forest=kind==='plaza'||kind==='atlas',low=forest?37:47,range=forest?169:179
    // Determine borders in artwork space instead of doing a flood fill
    // on millions of identical upscaled pixels in the plaza.
    const stride=kind==='plaza'&&w>=3000?3:1
    const mw=Math.ceil(w/stride),mh=Math.ceil(h/stride)
    const mask=crowns(kind,mw,mh)
    if(forest){
      let sample=d
      if(stride>1){
        sample=new Uint8Array(mw*mh*4)
        for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
          const pos=4*(Math.min(y*stride+1,h-1)*w+Math.min(x*stride+1,w-1)),out=4*(y*mw+x)
          sample[out]=d[pos];sample[out+1]=d[pos+1];sample[out+2]=d[pos+2]
        }
      }
      followEdges(mask,sample,mw,mh,Math.round(mw/(kind==='plaza'?100:195)))
    }
    // Read upwards so snow samples untouched leaves above the current pixel.
    const step=Math.min(6,Math.max(1,Math.round(h/120)))*w
    for(let y=h-1;y>=0;y--){
      const offset=Math.floor(y/stride)*mw
      for(let x=0;x<w;x++){
        if(!mask[offset+Math.floor(x/stride)])continue
        const n=y*w+x
        const i=4*n,r=d[i],g=d[i+1],b=d[i+2]
        if(d[i+3]&&leafColor(r,g,b))colorLeaf(d,i,4*step,ramp,winter,low,range)
      }
    }
    return image
  }
  function foliage(source,kind,season,house){
    if(kind==='farm0'&&house===0)kind='cabin0'
    if(kind==='farm0'&&house===1)kind='hall0'
    if(kind==='farm0'&&house===2)kind='tree0'
    if(!source||!active(kind,season))return source
    const entry=cache.get(source)
    if(entry?.blocked)return source
    if(entry?.season===season&&entry.kind===kind)return entry.canvas
    const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height
    if(!w||!h)return source
    const canvas=document.createElement('canvas')
    let grove=entry?.kind===kind?entry.grove:null
    canvas.width=w;canvas.height=h
    const c=canvas.getContext('2d')
    if(!c)return source
    c.drawImage(source,0,0)
    try{
      const pixels=c.getImageData(0,0,w,h)
      if(layouts[kind]){
        grove??=splitTrees(pixels,kind)
        c.putImageData(assemble(pixels,grove,season),0,0)
      }else c.putImageData(recolor(pixels,kind,season),0,0)
    }catch(e){
      if(e.name!=='SecurityError')throw e
      // Static mirrors without anonymous CORS still display the original art.
      cache.set(source,{blocked:true})
      return source
    }
    cache.set(source,{season,kind,canvas,grove})
    return canvas
  }
  return {foliage,recolor,splitTrees,crown,assemble}
}
export const {foliage,recolor}=makeFoliage()
