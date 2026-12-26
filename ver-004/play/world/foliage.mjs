import {treeAtlas} from './tree-atlas.mjs?v=975a01ec41daf4e2'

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
  const atlas=[
    [0,128,24,137,46,131,75,139,96,129,128,144,141,153,129,169,137,185,119,196,
      101,193,92,207,69,217,56,236,41,239,39,259,21,274,0,267],
    [168,170,192,156,212,172,241,169,258,187,245,203,223,210,202,206,188,215,
      169,212,151,197],
    [208,131,234,119,249,104,269,107,284,124,292,140,271,148,252,161,236,148,214,150],
    [239,216,258,202,278,194,293,210,318,216,340,230,354,255,385,262,400,246,422,249,
      446,236,468,243,482,228,497,226,522,239,548,251,573,244,597,258,594,276,
      614,288,612,303,590,324,577,312,553,327,521,311,508,324,493,312,469,331,
      446,327,420,341,400,326,380,334,362,317,332,330,315,314,292,312,270,291,
      296,279,304,254,289,235,266,225],
    [348,232,374,212,395,219,410,212,427,225,416,245,397,243,382,259,357,251],
    [479,210,497,201,523,209,539,224,524,236,500,222,479,225],
    [620,290,638,276,662,284,679,270,697,270,701,292,680,307,652,314,634,324,614,308],
    [692,243,714,224,734,227,754,211,774,228,754,246,733,246,713,264,694,267],
    [0,300,34,284,50,275,69,285,91,287,113,298,135,300,137,316,162,333,190,322,
      207,333,223,315,245,320,271,308,291,325,314,324,330,341,365,334,385,351,
      410,353,433,333,456,344,475,333,495,353,480,372,453,384,435,377,412,397,
      387,412,367,408,354,426,332,433,315,416,294,423,274,408,254,421,230,413,
      211,430,189,418,162,422,126,430,106,450,88,443,60,451,47,438,24,450,0,433],
    [155,307,177,294,201,301,228,295,250,307,238,318,222,312,205,328,188,317,167,325],
    [482,388,503,367,536,359,555,336,570,337,586,326,605,339,591,356,552,376,
      524,381,507,412,480,411],
    [0,458,27,451,48,462,66,450,89,462,103,478,94,497,64,502,51,522,32,509,0,519],
    [0,536,28,518,50,530,77,519,105,536,131,554,140,578,118,594,103,586,84,596,
      55,582,43,593,14,581,0,587],
    [0,593,32,603,51,596,81,608,99,621,122,626,164,661,186,679,169,694,145,684,122,700,
      97,680,68,685,51,671,22,687,0,676],
    [0,710,26,684,51,681,78,699,102,691,124,712,150,698,174,706,192,684,222,694,257,688,
      286,704,313,719,299,740,279,748,271,768,0,768],
    [304,768,322,744,314,728,335,710,356,706,376,727,396,716,418,730,452,718,482,711,
      508,699,535,702,546,723,576,713,593,724,615,711,649,718,675,701,701,709,714,740,
      748,737,777,753,776,768],
    [508,654,530,647,552,666,576,655,603,664,619,686,593,697,563,692,546,704,525,688,515,670],
    [564,420,589,398,622,386,632,399,652,394,668,372,687,365,704,344,718,355,744,348,
      766,361,787,356,800,374,795,397,818,407,816,428,790,439,767,427,739,452,718,442,
      679,419,657,433,632,464,603,470,598,451,615,441,588,439],
    [711,338,731,316,758,306,776,287,808,284,819,272,841,283,846,312,821,319,808,338,773,331,747,345],
    [835,241,854,226,876,220,894,231,890,261,864,270,842,259],
    [887,185,908,167,933,171,950,185,930,203,900,201],
    [735,488,756,464,771,444,789,451,812,437,836,447,843,466,864,478,847,507,
      816,511,792,525,770,518,744,524],
    [576,576,608,557,648,564,683,556,714,556,743,538,773,542,800,530,818,549,
      839,555,848,574,827,588,797,581,781,600,751,596,733,619,705,610,684,629,
      651,622,630,607,601,610],
    [698,638,719,627,741,631,763,609,788,618,792,645,765,656,729,658],
    [858,570,874,547,895,555,911,576,888,589,868,584]
  ]

  const scenes={plaza:[1071,576,plaza],atlas:[1152,768,atlas]}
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
