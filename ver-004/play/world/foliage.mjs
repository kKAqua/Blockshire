// One material pass per board and season. The original bitmap remains the
// source for every pass, including the foliage sprites sampled by the wind.
export function makeFoliage(){
  const cache=new WeakMap()
  const clamp=x=>x<0?0:x>1?1:x
  const mix=(a,b,f)=>a+(b-a)*f
  // Grove's cherry and amber ramps, with a sunnier gold for the outer leaves.
  const ramps=[
    '48233f 713356 9c4164 c55675 e67588 f9969b ffb8b3 ffd8c6 ffebd9',
    '512433 7e3035 a94634 cb5631 e97632 f79b3d ffb957 ffd578 ffedac',
    '48312c 754528 a96a26 d48e26 efb32c ffc83d ffdd63 ffeb98 fff4c4',
    '344a69 556c96 708eb4 92b0d1 bdd7ec d9ebfb eff8ff fffdf9 ffffff'
  ].map(row=>{
    const stops=row.split(' ').map(h=>parseInt(h,16))
    const palette=new Uint8Array(768)
    for(let i=0;i<256;i++){
      const k=i/32,j=k|0
      for(let c=0;c<3;c++){
        const shift=(2-c)*8
        palette[i*3+c]=Math.round(mix((stops[j]>>shift)&255,(stops[j+1]>>shift)&255,k-j))
      }
    }
    return palette
  })
  function hash(x,y){
    let v=Math.imul(x+37,374761393)+Math.imul(y-19,668265263)
    v=Math.imul(v^(v>>>13),1274126177)
    return ((v^(v>>>16))>>>0)/4294967296
  }
  function noise(x,y){
    const l=Math.floor(x),t=Math.floor(y),u=x-l,v=y-t
    return mix(mix(hash(l,t),hash(l+1,t),u),mix(hash(l,t+1),hash(l+1,t+1),u),v)
  }

  // Soft crown footprints, in the same 768 × 512 space as the wind pins.
  // A palm tip and the ground beneath it can have exactly the same colour.
  // Limit the material test to the boughs, not their shadows on the trail.
  const woodland=[
    [90,-4,242,65],[370,-30,270,73],[580,-17,188,67],[693,15,89,62],
    [49,38,133,119],[-22,157,108,94],[32,306,94,75],
    [14,463,126,88],[133,515,101,66],[207,475,83,59],
    [549,454,95,69],[643,505,100,53],[762,483,100,91]
  ]
  const palms=[
    [67,7,150,119],[218,-6,128,90],[416,-9,154,87],[548,1,88,83],[691,29,92,89],
    [23,199,91,71],[23,340,108,67],[8,450,103,120]
  ]
  const belts={
    farm0:[...woodland,[128,123,45,37],[131,196,25,30],[375,59,49,34],[119,369,45,31],[594,391,47,32],[279,79,32,27]],
    ranch0:[...woodland,[240,85,39,35],[285,56,58,37],[366,67,46,29],[265,142,43,29],[44,241,46,25],[596,390,42,30]],
    farm1:[...palms,[76,99,105,88],[33,268,58,51],[158,480,97,80],[247,501,58,43],[552,459,84,79],[487,504,111,44],[630,509,74,55]],
    ranch1:[...palms,[310,15,88,56],[525,-3,75,67],[61,474,99,76],[564,471,92,79],[157,515,137,42]]
  }
  function footprint(kind,cols,rows,w,h,stride){
    const belt=belts[kind]
    if(!belt)return
    const mask=new Float32Array(cols*rows)
    for(const [x,y,rx,ry] of belt){
      const sx=768*stride/w,sy=512*stride/h
      for(let j=Math.max(0,Math.floor((y-ry)/sy));j<=Math.ceil((y+ry)/sy)&&j<rows;j++){
        for(let i=Math.max(0,Math.floor((x-rx)/sx));i<=Math.ceil((x+rx)/sx)&&i<cols;i++){
          const edge=1-((i*sx-x)/rx)**2-((j*sy-y)/ry)**2
          mask[j*cols+i]=Math.max(mask[j*cols+i],clamp(edge*3.6))
        }
      }
    }
    return mask
  }

  function recolor(image,kind,season){
    const {data:d,width:w,height:h}=image
    const plaza=kind==='plaza',ranch=kind.startsWith('ranch')
    const board=plaza||ranch||kind.startsWith('farm')
    const coast=kind.endsWith('1'),pine=kind.endsWith('2')
    const spring=season===0,winter=season===3
    const stride=8,cols=Math.ceil(w/stride),rows=Math.ceil(h/stride)
    const size=cols*rows
    const mask=footprint(pine?(ranch?'ranch0':'farm0'):kind,cols,rows,w,h,stride)
    const weight=new Uint8Array(size),cluster=new Float32Array(size)
    const pitch=plaza?3.25:2
    // Find cool, saturated leaf shadows. Include nearby yellow sunlit edges
    // without keying on the yellow of meadows, roads or rippling water.
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const X=col*stride,Y=row*stride,k=row*cols+col
      if(mask&&!mask[k])continue
      if(plaza&&X>w*.18&&X<w*.54&&Y>h*.24&&Y<h*.81)continue
      let dark=0
      if(board){
        for(let y=Y;y<Y+stride&&y<h;y+=2)for(let x=X;x<X+stride&&x<w;x+=2){
          const i=(y*w+x)*4,g=d[i+1],r=d[i],b=d[i+2]
          if(pine?g>r+19&&g>42&&g<126&&b<g+36:
            coast?g>r+24&&g<170&&r<114&&b<74&&g>b+8:
            g>r+34&&r<95&&b<g+(plaza?-2:13)&&g>54)dark++
        }
      }else dark=16
      if(dark>0)weight[k]=dark
    }
    // Coherent colour islands, stable in texture coordinates under camera
    // movement. Interpolate them at pixel resolution to avoid grid seams.
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const x=col*stride/pitch,y=row*stride/pitch
      cluster[row*cols+col]=.62*noise(x/83+1.2,y/56+.3)+.26*noise(x/26,y/21)+.12*noise(x/9,y/7)
    }
    const red=ramps[0],amber=ramps[1],gold=ramps[2],ice=ramps[3]
    // Bottom up so the untouched row above tells us which tips are raised.
    for(let row=rows-1;row>=0;row--)for(let col=0;col<cols;col++){
      const k=row*cols+col,X=col*stride,Y=row*stride
      let strength=weight[k]*.25
      if(strength<1){
        for(let b=Math.max(row-2,0);b<=row+2&&b<rows;b++)for(let a=Math.max(col-2,0);a<=col+2&&a<cols;a++){
          const n=weight[b*cols+a]
          if(n)strength=Math.max(strength,Math.min(1,n*.22)*(1.35-.18*((a-col)**2+(b-row)**2)))
        }
      }
      if(strength<=0)continue
      const dx=col+1<cols?1:0,dy=row+1<rows?cols:0
      const amount=clamp(strength)
      for(let y=Math.min(Y+stride,h)-1;y>=Y;y--){
        const f=(y-Y)/stride
        const a=mix(cluster[k],cluster[k+dy],f),b=mix(cluster[k+dx],cluster[k+dx+dy],f)
        const l=mask?mix(mask[k],mask[k+dy],f):1,rim=mask?mix(mask[k+dx],mask[k+dx+dy],f):1
        if(!l&&!rim)continue
        for(let x=X;x<X+stride&&x<w;x++){
          const i=(y*w+x)*4,r=d[i],g=d[i+1],blue=d[i+2]
          if(!d[i+3]||g<27||g<r-15)continue
          let cover=amount*mix(l,rim,(x-X)/stride)
          if(pine){
            if(blue>g+39||g>153||g-r<14)continue
            cover*=clamp((g-r-14)/21)*clamp((151-g)/33)
          }else if(coast){
            if(g<blue+4||r>g+9)continue
            cover*=clamp((g-blue-4)/26)*clamp((g-r+10)/20)
          }else{
            if(blue>g+19||r>=g+4)continue
            if(plaza&&x>w*.56&&x<w*.84)cover*=clamp((g-blue-2)/12)
            if(!plaza&&x>w*.81&&y>h*.15&&y<h*.82)cover*=clamp((g-blue-2)/16)
            cover*=clamp((g-blue+19)/20)*clamp((g-r+4)/22)
            if(board&&r>84&&g<183)cover*=clamp((g-r-22)/42+(g-166)/23)
          }
          if(cover<=0)continue
          const tuft=mix(a,b,(x-X)/stride)
          const light=clamp(pine?(g-32)/102:coast?(g-36)/221:plaza?(g-39+r*.08)/170:(g-47+r*.09)/179)
          let R,G,B
          if(spring){
            // Small interlocking pink clusters follow the old leaf shading.
            const floret=hash(x>>2,y>>2)
            const petal=clamp((tuft+light*.25+(floret-.5)*.065-.52)*15)
            const pink=petal*clamp(light*3.6+.17)
            const index=3*(clamp(light*.95+.067+(floret>.92?.21:floret<.09?-.09:0))*255|0)
            R=mix(r*1.03+light*13,red[index],pink)
            G=mix(g*1.045+4,red[index+1],pink)
            B=mix(blue*.96+light*2,red[index+2],pink)
          }else if(winter){
            // Preserve dark green undersides. Snow settles on the bright
            // raised parts of each painted bough with a cool blue lip.
            const rise=y>=6?clamp((g-d[i-24*w+1]-12)/73):0
            const cap=light+tuft*.18+rise*.15
            const snow=pine?0:clamp((cap-.451)*8)
            const index=3*(clamp(.19+(cap-.44)*1.22)*255|0)
            R=mix(r*.64+8,ice[index],snow)
            G=mix(g*.85+10,ice[index+1],snow)
            B=mix(blue*.87+13,ice[index+2],snow)
          }else{
            const sun=clamp((tuft+.22*light-.41)*3.7)
            const index=3*(clamp(light*1.09+.035)*255|0)
            R=mix(amber[index],gold[index],sun)
            G=mix(amber[index+1],gold[index+1],sun)
            B=mix(amber[index+2],gold[index+2],sun)
          }
          d[i]=mix(r,R,cover)
          d[i+1]=mix(g,G,cover)
          d[i+2]=mix(blue,B,cover)
        }
      }
    }
    return image
  }
  function foliage(source,kind,season){
    if(!source||![0,2,3].includes(season))return source
    const entry=cache.get(source)
    if(entry?.blocked)return source
    if(entry?.season===season&&entry.kind===kind)return entry.canvas
    const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height
    if(!w||!h)return source
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const c=canvas.getContext('2d')
    if(!c)return source
    c.drawImage(source,0,0)
    try{
      const pixels=c.getImageData(0,0,w,h)
      c.putImageData(recolor(pixels,kind,season),0,0)
    }catch(e){
      if(e.name!=='SecurityError')throw e
      // Static mirrors without anonymous CORS still display the original art.
      cache.set(source,{blocked:true})
      return source
    }
    cache.set(source,{season,kind,canvas})
    return canvas
  }
  return {foliage,recolor}
}
export const {foliage,recolor}=makeFoliage()
