import {rand,R} from './world.mjs'

// Screen-space textures stay continuous across cell boundaries. Only the
// active map is retained, even when cycling through a project full of maps.
const scale=2, margin=20*scale
const GRASS=0,MOSS=1,PATH=2,SAND=3,WATER=4,FLOOR=5,SNOW=6,ICE=7,SOIL=8
const kinds={g:GRASS,m:MOSS,p:PATH,a:SAND,w:WATER,n:SNOW,i:ICE,c:SOIL}
// Native meadow materials. Only their projected masks are rendered at 2x.
// One colour per source pixel and big, connected masses on either side of a lane.
const ramp=hex=>hex.split(' ').map(s=>{
  const rgb=parseInt(s,16)
  return 0xff000000|(rgb>>16)|(rgb&65280)|(rgb&255)<<16
})
const clayRamp=ramp('89614f 956c53 a57758 ac805f b58b69 bf9770')
const sandRamp=ramp('b58a62 c59c6d dab47d e3c38b eccf96 efd9a6')
const streamRamp=ramp('314465 385479 476789 507999 59889f 79a7b9')
const driftRamp=ramp('a2b6d2 b9cbe0 cbdcee d8e6f3 e6eff8 f1f7ff')
const iceRamp=ramp('6182a7 7197b8 83adcb 96bdd7 a3cddd c6e6ed')
const meadowPath=(tone,grain)=>tone<-.37?1:tone<-.20?2:tone<.22?3:tone<.4||grain<.2?4:5
let art,last
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}

function crop(image,x,y,w,h,outline){
  const c=canvas(w,h),g=c.getContext('2d')
  if(outline){
    g.beginPath()
    for(let i=0;i<outline.length;i+=2)g.lineTo(outline[i],outline[i+1])
    g.closePath();g.clip()
  }
  g.drawImage(image,x,y,w,h,0,0,w,h)
  return c
}

// Cache sprites at their final pixel sizes. Rescaling while a brush's dirty
// rectangle clips a sprite can otherwise sample a different column of pixels.
function sprite(source,w,h){
  const c=canvas(w,h),g=c.getContext('2d')
  g.drawImage(source,0,0,w,h)
  return c
}

function grassTuft(plains,x,y,w,h){
  const c=crop(plains,x,y,w,h),g=c.getContext('2d')
  const image=g.getImageData(0,0,w,h),data=image.data
  // Keep the dark leaves, dropping the flat meadow surrounding them.
  for(let i=0;i<data.length;i+=4)data[i+3]=(136-data[i])*5
  g.putImageData(image,0,0)
  return sprite(c,Math.round(w*.38),Math.round(h*.38))
}

// A periodic value field avoids both seams and white-noise speckling. Several
// wavelengths break up the banks at different scales, down to individual pixels.
function field(step,seed){
  const f=new Float32Array(512*512),mask=512/step-1
  for(let y=0;y<512;y+=step)for(let x=0;x<512;x+=step){
    const u=x/step,v=y/step
    const a=rand(u,v,seed),b=rand((u+1)&mask,v,seed)
    const c=rand(u,(v+1)&mask,seed),d=rand((u+1)&mask,(v+1)&mask,seed)
    for(let j=0;j<step;j++){
      const l=a+(c-a)*j/step,r=b+(d-b)*j/step
      for(let i=0;i<step;i++)f[x+i+(y+j)*512]=l+(r-l)*i/step-.5
    }
  }
  return f
}

function texture(image,x,y,w,h){
  const pixels=crop(image,x,y,w,h).getContext('2d').getImageData(0,0,w,h).data
  const mirror=(i,n)=>Math.abs((i+2*n)%(2*n)-n)
  const data=new Uint32Array(pixels.buffer)
  return (u,v)=>data[mirror(u,w-1)+mirror(v,h-1)*w]
}

function materials(plains){
  const broad=field(32,3),medium=field(8,7),fine=field(4,9)
  const road=texture(plains,708,908,38,26),river=texture(plains,1437,361,40,99)
  const ripples=texture(plains,1414,544,68,43)
  const lane=new Uint32Array(512*512),dirt=new Uint32Array(512*512),sand=new Uint32Array(dirt.length)
  // The native-pixel maps are half the size of the supersampled masks.
  const pasture=Array.from({length:5},()=>new Uint32Array(256*256))
  const water=new Uint32Array(dirt.length),moss=new Uint32Array(dirt.length)
  const snow=new Uint32Array(dirt.length),ice=new Uint32Array(dirt.length)
  const edge=new Float32Array(dirt.length)
  for(let y=0,i=0;y<512;y++)for(let x=0;x<512;x++,i++){
    const h=broad[i],f=fine[i],m=medium[i]
    edge[i]=h*.21+m*.16+f*.14+(rand(x,y,16)-.5)*.045
    if(!((x|y)&1)){
      const j=(x>>1)+(y<<7),band=meadowPath(h+m*.31+f*.13,m)
      pasture[0][j]=clayRamp[band]
      pasture[1][j]=sandRamp[band]
      pasture[2][j]=streamRamp[meadowPath(h+m*.46+f*.16-.16,f)]
      pasture[3][j]=driftRamp[band]
      pasture[4][j]=iceRamp[band]
    }
    const tone=Math.round(h*14+m*5+f*3)
    const u=x+Math.round(h*32),v=y+Math.round(broad[(i+217)&262143]*20)
    // Packed ABGR as in renderer.mjs. Clamp the lighter sand highlights
    // before packing, so no red channel can overflow into green.
    const clay=road(u,v)
    const red=(clay&255)+tone,green=((clay>>8)&255)+tone,blue=((clay>>16)&255)+tone
    dirt[i]=0xff000000|red|(green<<8)|(blue<<16)
    const earth=Math.round(tone*.58+f*4)
    lane[i]=0xff000000|(161+earth)|((121+earth)<<8)|((87+earth)<<16)
    sand[i]=0xff000000|Math.min(255,red+8)|((green+38)<<8)|((blue+42)<<16)
    // Snow drifts and frozen pools share one periodic texture with the
    // river. They are walkable and never fill a deleted patch of ground.
    const drift=h+m*.6+f*.32,shade=drift<-.37?-19:drift<-.22?-7:drift>.32?8:0
    const sky=Math.round(tone*.75+shade)
    snow[i]=0xff000000|(218+sky)|((229+sky)<<8)|(Math.min(255,240+sky)<<16)
    const crack=Math.abs(Math.sin((x+2*y)*Math.PI/64+.3*m+.12*f))
    const glaze=Math.round(h*25+f*12)+(crack<.08&&m>.12?27:0)
    ice[i]=0xff000000|(150+glaze)|((193+glaze)<<8)|(Math.min(255,219+glaze)<<16)
    const a=river(u,v),b=ripples(x-Math.round(h*19),v),mix=.48+h*.93
    water[i]=0xff000000|((a&255)*mix+(b&255)*(1-mix))|
      ((((a>>8)&255)*mix+((b>>8)&255)*(1-mix))<<8)|
      ((((a>>16)&255)*mix+((b>>16)&255)*(1-mix))<<16)
    moss[i]=0x00354e1c|Math.round(39+h*35+m*22+f*16)<<24
  }
  // Small, isolated silhouettes from the estate illustration, in source pixels.
  const stone=crop(plains,459,443,61,34,[0,14,13,4,23,0,40,0,54,5,61,14,61,22,48,30,29,34,11,30,0,22])
  const boulder=crop(plains,1360,786,80,43,[0,30,11,19,31,3,47,2,59,7,69,19,80,26,75,34,57,39,43,42,11,37,0,35])
  const reeds=crop(plains,1478,332,56,92,[2,41,9,41,12,35,7,23,12,19,20,44,23,32,19,7,23,1,32,22,27,30,33,52,40,29,40,23,48,17,50,35,45,41,51,39,55,44,46,60,55,55,47,74,47,91,16,90,4,84,7,63,0,57,11,59])
  const stones=[4,8,10,12,15].map(h=>sprite(stone,h*2,h))
  const rocks=[12,15,18].map(h=>sprite(boulder,h*2,h))
  const tufts=[grassTuft(plains,728,339,176,73),grassTuft(plains,629,409,131,54),grassTuft(plains,920,437,200,75)]
  return {plains,pasture,lane,dirt,sand,water,snow,ice,moss,edge,medium,fine,stones,rocks,tufts,reeds:sprite(reeds,18,29)}
}

// Interpolate membership between cell centres. Adjacent cells of the same
// material form a single shape, including at inside and outside corners.
function paint(g,grid,n,left,top,width,height){
  const {moss,edge,medium,fine}=art
  const town=last.style==='town',meadow=last.style==='meadow'
  const [dirt,sand,water,snow,ice]=meadow?art.pasture:[town?art.lane:art.dirt,art.sand,art.water,art.snow,art.ice]
  const image=g.createImageData(width,height),out=new Uint32Array(image.data.buffer)
  const stride=n+2,cx=g.canvas.width/2,mask=meadow?510:511
  for(let y=top;y<top+height;y++){
    const row=(y+.5-margin)*2
    // The padded grass ring also rounds off rivers at the edge of the map.
    const half=Math.min(row,n*32*scale-row)+16*scale
    const x0=Math.max(left,Math.ceil(cx-half)),end=Math.min(left+width,cx+half)
    for(let x=x0,i=(y-top)*width+x0-left;x<end;x++,i++){
      const dx=x+.5-cx,u=(row+dx)/(32*scale),v=(row-dx)/(32*scale)
      const here=grid[Math.floor(u)+1+(Math.floor(v)+1)*stride]
      if(here===FLOOR||here===SOIL)continue
      const a=Math.floor(u-.5),b=Math.floor(v-.5),k=a+1+(b+1)*stride
      const tl=grid[k],tr=grid[k+1],bl=grid[k+stride],br=grid[k+stride+1]
      const j=(x&mask)+((y&mask)<<9)
      const sample=meadow?((x&mask)>>1)+((y&mask)<<7):j
      if(tl===tr&&tl===bl&&tl===br){
        if(here!==GRASS)out[i]=here===MOSS?moss[j]:here===PATH?dirt[sample]:here===SAND?sand[sample]:here===SNOW?snow[sample]:here===ICE?ice[sample]:water[sample]
        continue
      }
      const s=u-.5-a,t=v-.5-b
      const l=(1-s)*(1-t),r=s*(1-t),p=(1-s)*t,q=s*t
      const w0=+(tl===WATER),w1=+(tr===WATER),w2=+(bl===WATER),w3=+(br===WATER)
      const wet=w0*l+w1*r+w2*p+w3*q
      const noise=edge[j],grain=fine[j],patch=medium[j]
      const beach=(tl===SAND)*l+(tr===SAND)*r+(bl===SAND)*p+(br===SAND)*q
      if(wet>.26){
        const depth=wet-.42+noise*.68
        if(depth>-.055){
          // South-facing banks expose a cut into the soil. At the foot of
          // the bank a broken line of reflected sky meets the deeper stream.
          const slope=(w1-w0)*(1-t)+(w3-w2)*t+(w2-w0)*(1-s)+(w3-w1)*s
          const foot=depth-.052-Math.max(0,slope)*(beach>.1 ? .054 : .15)
          if(meadow){
            if(depth<0)out[i]=beach>.1?sandRamp[1]:patch>.05?0xff496980:0xff476965
            else if(foot<0)out[i]=foot>-.026?0xff433045:patch>.15?0xff504058:0xff473848
            else if(foot<.031&&patch>-.23)out[i]=0xfff4e8c9
            else if(foot<.14+grain*.07)out[i]=streamRamp[patch<-.12?0:1]
            else out[i]=water[sample]
          }else if(depth<0)out[i]=beach>.1?0xff72b8d9:patch>0?0xff4a795a:0xff568c7d
          else if(foot<0)out[i]=foot>-.029?0xff45372b:grain+patch>.18?0xff575373:grain>.02?0xff514459:0xff4a3945
          else if(foot<.026&&grain+patch>-.19)out[i]=grain>.1?0xffece798:0xffc7c456
          else if(foot<.102+grain*.11)out[i]=patch<-.16?0xff745322:0xff89651c
          else out[i]=water[sample]
          continue
        }
      }
      // Extend soft ground right up to straight man-made floors.
      const path=(tl===PATH)*l+(tr===PATH)*r+(bl===PATH)*p+(br===PATH)*q
      const floor=(tl===FLOOR||tl===SOIL)*l+(tr===FLOOR||tr===SOIL)*r+(bl===FLOOR||bl===SOIL)*p+(br===FLOOR||br===SOIL)*q
      const white=(tl===SNOW)*l+(tr===SNOW)*r+(bl===SNOW)*p+(br===SNOW)*q
      const blue=(tl===ICE)*l+(tr===ICE)*r+(bl===ICE)*p+(br===ICE)*q
      if(white+blue>0){
        const lip=white+blue+floor-.43+noise*.87+grain*.09
        if(lip>0||wet>.16){
          const glacier=white===0||blue>0&&blue+noise>.48
          out[i]=glacier?ice[sample]:lip<.045?0xffb6a28c:lip<.11?0xfffffafa:snow[sample]
          continue
        }
        if(lip>-.08&&(path>0||beach>0)){
          out[i]=grain>.04?0xff987369:0xff76564a
          continue
        }
      }
      const edgeOfPath=path+beach+wet+floor-.46+noise*1.52+grain*.14
      if((path>0||beach>0)&&edgeOfPath>-.07){
        if(beach>path){
          out[i]=edgeOfPath<0?0xb14e849d:edgeOfPath<.067?0xff649cc4:sand[sample]
        }else{
          if(meadow)out[i]=edgeOfPath<-.02?0x88447368:edgeOfPath<.035?clayRamp[0]:
            edgeOfPath<.11+grain*.20?clayRamp[patch<0?1:2]:dirt[sample]
          else out[i]=town?(edgeOfPath<-.01?0x93477277:edgeOfPath<.065+grain*.33?0xff5a8097:dirt[sample]):edgeOfPath<-.035?0x824f753d:edgeOfPath<.015?0xbf4c7580:edgeOfPath<.145+patch*.32+grain*.31?
            (patch>0?0xff4c78bf:0xff5886cf):dirt[sample]
        }
      }else{
        const cover=(tl===MOSS)*l+(tr===MOSS)*r+(bl===MOSS)*p+(br===MOSS)*q
        const amount=Math.min(1,(cover+noise*3*Math.min(cover,1-cover)-.2)*1.65)
        if(amount>0)out[i]=0x00354e1c|((moss[j]>>>24)*amount)<<24
      }
    }
  }
  g.putImageData(image,left,top)
}

function details(g,t,x,y,seed,bank){
  const roll=rand(seed,15),flip=rand(seed,33)<.5?-1:1
  const px=x+Math.floor(rand(seed,19)*13)-6,py=y+Math.floor(rand(seed,20)*7)-3
  if(['meadow','town'].includes(last.style)){
    // Only the grain of the ground and ripples are part of a tile. All
    // identifiable plants, reeds and rocks are independent instances.
    if(last.style==='meadow'&&(t==='p'||t==='a')){
      // A group of worn loam facets, not independent rocks. Keep them inside
      // the tile by placing the longest patch at its centre.
      if(roll>.56){
        const dry=t==='a'
        for(const [u,v,w] of [[0,0,5],[6,2,3],[3,-3,2],[-6,2,2]].slice(0,roll>.84?4:2)){
          const X=x+(u*flip-(w>>1)+Math.floor(rand(seed,7)*5)-2)*2
          const Y=y+(v*(seed%3?1:-1)+Math.floor(rand(seed,9)*3)-1)*2
          g.fillStyle=dry?'#c5a977':'#98715b'
          g.fillRect(X,Y,w*2,4)
          g.fillStyle=dry?'#ecd397':w>3?'#bc9872':'#c5a27b'
          g.fillRect(X,Y-2,w*2,4)
          if(w>3)g.fillRect(X+2,Y-4,(w-2)*2,8)
        }
      }
    }else if((t==='n'||t==='i')&&roll>.67){
      g.fillStyle=t==='i'?'#ecfdffe3':'#97adcc63'
      g.fillRect(px,py,5+Math.round(roll*5),2)
      g.fillStyle='#fcffff91';g.fillRect(px+1,py-2,8,2);g.fillRect(px-5,py+1,3,1)
    }else if(t==='w'&&roll>.55){
      g.fillStyle='#98e8d8ac';g.fillRect(px,py,9,1);g.fillRect(px+5,py+2,6,2)
    }else if(last.style==='town'&&t==='p'&&roll>.67){
      // Small irregular patches of worn clay belong to the path texture.
      for(let j=0;j<2+Math.floor(rand(seed,42)*4);j++){
        const dx=px+Math.floor(rand(seed,j,63)*29)-14,dy=py+Math.floor(rand(seed,j,34)*15)-7
        const a=3+Math.floor(rand(seed,j,28)*6)
        g.fillStyle=j%2?'#d5bd8559':'#c3ad885e'
        g.fillRect(dx-2,dy,a+4,3);g.fillRect(dx,dy-2,a,7)
        g.fillStyle='#77465438';g.fillRect(dx,dy+5,a,1)
      }
    }else if((t==='p'||t==='a')&&roll>.64){
      g.fillStyle='#5d384b36';g.fillRect(px,py,5,2);g.fillRect(px+flip*7,py+3,2,1)
      g.fillStyle='#ffe5a54d';g.fillRect(px,py-1,4,2)
    }
    return
  }
  if(t==='w'){
    if(roll<(bank ? .085 : .012)){
      const rock=art.rocks[Math.floor(rand(seed,7)*3)]
      g.drawImage(rock,px-rock.width/2,py-rock.height+4)
    }else if(bank&&roll<.14){
      g.drawImage(art.reeds,px-9,py-25)
    }else if(roll>.69){
      g.fillStyle='#69e0d5ad';g.fillRect(px,py,7,1);g.fillRect(px-5,py+2,4,1)
      if(roll>.91){
        g.fillStyle='#e8fff9';g.fillRect(px,py-1,4,1);g.fillRect(px+1,py-3,1,5)
      }
    }
  }else if(t==='p'||t==='a'){
    if(roll<(t==='a' ? .028 : .152)){
      const stone=art.stones[1+Math.floor(rand(seed,7)*4)]
      g.drawImage(stone,px-stone.width/2,py-(stone.height>>1))
      if(rand(seed,8)>.5)g.drawImage(art.stones[0],px+stone.width/2,py+2)
    }else if(roll>.77){
      g.fillStyle='#a0634652';g.fillRect(px,py,4,2);g.fillRect(px+flip*5,py+3,2,1)
      g.fillStyle='#fff3af8c';g.fillRect(px,py,3,1)
    }
  }else if(t==='m'&&roll<.058){
    const tuft=art.tufts[Math.floor(rand(seed,7)*3)]
    g.drawImage(tuft,x-(tuft.width>>1),y-(tuft.height>>1))
  }
}

export function estateGround(map,r,plains,tile){
  r=R(r)
  const n=map.n,stride=n+2
  if(last?.n!==n||last.style!==map.style||last.r!==r||last.map!==map||last.plains!==plains){
    const raw=canvas((32*n+40)*scale,(16*n+40)*scale)
    raw.resolution=scale
    last={n,r,map,style:map.style,plains,raw,grid:new Uint8Array(stride*stride),tiles:Array(n*n).fill('g'),cells:[]}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=[x,n-1-y,n-1-x,y][r],v=[y,x,n-1-y,n-1-x][r]
      last.cells.push({x:raw.width/2+(u-v)*16*scale,y:margin+(u+v+1)*8*scale,
        k:u+1+(v+1)*stride,variant:Math.floor(rand(x,y,19)*16)})
    }
  }
  const {raw,grid,tiles,cells}=last
  let left=raw.width,top=raw.height,right=0,bottom=0
  for(let i=0;i<cells.length;i++){
    const t=map.tiles[i]
    if(t===tiles[i])continue
    const {x,y,k}=cells[i]
    tiles[i]=t;grid[k]=kinds[t]??FLOOR
    // A change affects the blend out to the centres of all eight neighbours.
    left=Math.min(left,x-32*scale);right=Math.max(right,x+32*scale)
    top=Math.min(top,y-24*scale);bottom=Math.max(bottom,y+24*scale)
  }
  if(left>=right)return raw
  if(art?.plains!==plains)art=materials(plains)
  const g=raw.getContext('2d')
  paint(g,grid,n,left,top,right-left,bottom-top)
  g.save()
  g.beginPath();g.rect(left,top,right-left,bottom-top);g.clip()
  g.imageSmoothingEnabled=false
  for(let i=0;i<cells.length;i++){
    const {x,y,k,variant}=cells[i],t=tiles[i]
    if(t==='g'||x<left-40||x>right+40||y<top-16||y>bottom+30)continue
    if(grid[k]===FLOOR||grid[k]===SOIL){
      g.drawImage(tile(t,variant),x-16*scale,y-8*scale,32*scale,16*scale)
      if(t==='c'){
        // Outer lips only. Adjacent tilled cells read as one raised bed.
        for(const [dx,dy,off] of [[1,-1,-stride],[-1,-1,-1],[1,1,1],[-1,1,stride]]){
          if(grid[k+off]===SOIL)continue
          g.fillStyle=dy>0?'#623637':'#ba7955'
          for(let j=0;j<8;j++){
            const left=x+(dx>0?2*j:-2*j-2)*scale
            g.fillRect(left,y+(dy>0?7-j:j-8)*scale,2*scale,scale)
          }
        }
      }
    }else{
      const bank=grid[k-1]!==WATER||grid[k+1]!==WATER||grid[k-stride]!==WATER||grid[k+stride]!==WATER
      details(g,t,x,y,i,bank)
    }
  }
  g.restore()
  return raw
}

// Unpainted land has a continuous grass texture. It contains no baked
// vegetation or buildings. Outside the working grid the colour fades out.
let turf
export function lawn(g,m,x,y,z){
 const n=m.n,town=m.style==='town'
 // Painting one snow tile must not change the entire surrounding meadow.
 const snow=(m.tiles.includes('n')||m.tiles.includes('i'))&&m.tiles.reduce((a,t)=>a+(t==='i'||t==='n'),0)>n*n/4
 const sea=!snow&&['w','f'].includes(m.tiles[0])&&m.tiles.at(-1)===m.tiles[0]&&m.tiles.includes('w')
 if(!turf||turf.n!==n||turf.town!==town||turf.snow!==snow||turf.sea!==sea){
  const w=n*46,h=n*24,fieldCanvas=canvas(w,h)
  const ctx=fieldCanvas.getContext('2d'),im=ctx.createImageData(w,h)
  const data=new Uint32Array(im.data.buffer),wide=field(64,11),small=field(16,41),fine=field(4,8)
  const margin=16*n
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=(i&511)+((2*j&511)<<9),d=wide[p],k=small[p],blades=fine[p]
   const delta=town?d*22+k*11+blades*7+(rand(i,j,4)-.5)*4:
    Math.round((d*18+k*8+blades*4)/5)*5
   const rim=(Math.abs(i-w/2)+Math.abs(j-h/2)*2)/margin
   const shade=Math.max(0,Math.min(1,(rim-.86+d*.07)/.52))
   const tone=(v,t)=>Math.floor(v+delta+(t-v-delta)*shade)
   if(rim>=1&&(snow||sea)){
    const [r,g,b]=snow?[152,174,204]:[35,104,116]
    data[j*w+i]=0xff000000|tone(r,22)|tone(g,45)<<8|tone(b,46)<<16
   }else data[j*w+i]=0xff000000|tone(town?147:149,22)|tone(town?166:167,45)<<8|tone(town?91:87,46)<<16
  }
  ctx.putImageData(im,0,0)
  if(!town){
   // Small linked strokes inside sunlit turf. Freestanding tufts and flower
   // clumps remain scene objects and are never stamped into this layer.
   for(let j=12;j<h-12;j+=12)for(let i=12;i<w-12;i+=19){
    if(rand(i,j,3)<.53||Math.abs(i-w/2)+Math.abs(j-h/2)*2>margin*.91)continue
    const x=i+Math.floor(rand(i,j,4)*12),y=j+Math.floor(rand(i,j,5)*9)
    ctx.fillStyle='#84974b'
    ctx.fillRect(x-1,y,4,1);ctx.fillRect(x,y-1,1,1);ctx.fillRect(x+2,y-2,1,2)
    ctx.fillStyle='#acba61';ctx.fillRect(x+4,y-1,2,1);ctx.fillRect(x-2,y-1,1,1)
   }
  }
  turf={n,town,snow,sea,fieldCanvas}
 }
 const {width:w,height:h}=turf.fieldCanvas
 g.fillStyle='#162d2e';g.fillRect(0,0,g.canvas.width,g.canvas.height)
 g.drawImage(turf.fieldCanvas,x-z*w/2,y-z*h/2,w*z,h*z)
}
