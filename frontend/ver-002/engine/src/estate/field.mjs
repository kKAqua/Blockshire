// Ground coordinates are the centres of the diamonds. Crop feet use the same
// origin, so picking and the character's depth order can share one plot list.
export function plots(cx,cy){
  return Array.from({length:9},(_,n)=>{
    const i=n%3,j=Math.floor(n/3)
    return {x:cx+(i-j)*36,y:cy+(i+j-2)*17}
  })
}

const cache=new Map()
function layer(ctx,id,w,h,x,y,paint){
  let bitmap=cache.get(id)
  if(!bitmap){
    if(typeof OffscreenCanvas==='function') bitmap=new OffscreenCanvas(w,h)
    else if(typeof document!=='undefined') bitmap=document.createElement('canvas')
    if(!bitmap){
      ctx.save();ctx.translate(x,y);paint(ctx);ctx.restore()
      return
    }
    bitmap.width=w;bitmap.height=h
    paint(bitmap.getContext('2d'))
    cache.set(id,bitmap)
  }
  const smooth=ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(bitmap,x,y)
  ctx.imageSmoothingEnabled=smooth
}
function random(seed){
  let n=seed|0
  return ()=>((n=(Math.imul(n,1664525)+1013904223)|0)>>>0)/4294967296
}
function ink(ctx){
  return (c,x,y,w=1,h=1)=>{
    ctx.fillStyle=c
    ctx.fillRect(x,y,w,h)
  }
}
const rims=[
  ['#3e503c','#5e763b','#89a849','#bacc67','#ede9b6'],
  ['#776039','#9f853f','#b9bd55','#e9d680','#ffefa8'],
  ['#677689','#94acbb','#b6cfda','#dcebf1','#fff']
]
const earth=[
  ['#593038','#733e33','#884735','#a15b3c','#b56c45','#cb864f','#e79b59'],
  ['#4d2b34','#5e3231','#6d3b34','#834733','#975338','#b06a45','#e29c6c']
]
function bed(ctx,region,wet,seed){
  const dot=ink(ctx),r=random(754+seed*691)
  const grass=rims[region]||rims[0],soil=earth[+!!wet]
  ctx.translate(39,21)
  // Cutaway lip, low turf and raised ridges. The furrows change height
  // on the projected short axis rather than along scan lines.
  for(let y=-17;y<=19;y++){
    for(let x=-36;x<36;x++){
      const dx=(x+.5)*17/36,d=Math.abs(dx)+Math.abs(y+.5)
      const front=y+.5>0,lit=x<0
      if(d>17.1){
        if(front&&d<18.5)dot('#39253a35',x,y)
        continue
      }
      const rough=(r()-.5)*1.15+.28*Math.sin(x*.91+y)
      const a=d+rough
      if(a>16.2){
        if(a<17.05)dot(grass[(front?0:1)+Math.floor(r()*2)],x,y)
        continue
      }
      if(a>15.3){
        dot(soil[front?0:1],x,y)
        continue
      }
      if(a>14.15&&front){
        dot(soil[r()<.32?1:2],x,y)
        continue
      }
      if(a>13.9&&!front){
        dot(soil[lit?5:4],x,y)
        continue
      }
      const v=dx-y-.5
      const band=(v+36+.35*Math.sin(x*.63)+rough+8)%8
      let c=band<1.1?2:band<2.7?3:band<5.8?4:band<7?5:3
      const fleck=r()
      if(fleck<.11)c++
      if(fleck>.89)c--
      if(a>13&&front)c--
      dot(soil[Math.max(1,c)],x,y)
    }
  }
  for(let i=0;i<30;i++){
    const x=Math.floor(r()*54)-27,y=Math.floor((13-Math.abs(x)*.48)*(r()*2-1))
    const n=r()<.45?1:2
    dot(soil[2],x,y+1,n)
    dot(soil[r()<.28?6:5],x,y,n)
  }
  for(let i=0;i<24;i++){
    const x=Math.round(r()*64)-32
    const y=Math.round((16.4-Math.abs(x)*17/36)*(r()<.5?-1:1))
    if(region===2){
      const n=2+Math.floor(r()*3)
      dot(grass[1],x-1,y+1,n)
      dot(grass[3],x-1,y,n)
      dot(grass[4],x,y-1,n-1)
    }else{
      const h=1+Math.floor(r()*3)
      dot(grass[0],x-1,y,3)
      dot(grass[1],x,y-h+1,1,h)
      dot(grass[2],x+1,y-1)
      dot(grass[3],x-1,y-2)
      if(i%7===1)dot(grass[4],x+1,y-2)
    }
  }
  if(wet){
    for(const [a,b] of [[-19,-2],[17,4],[8,-6],[-5,8]]){
      dot('#694748',a-2,b,6)
      dot('#99a2a2',a,b,2)
      dot('#d1c3ad',a+3,b-1)
    }
  }
}
export function drawBed(ctx,x,y,region=0,wet=false,hover=false){
  x=Math.round(x);y=Math.round(y)
  const seed=((x*3+y*11)^((x+y)>>2))&7
  layer(ctx,'bed'+region+Number(!!wet)+seed,78,42,x-39,y-21,c=>bed(c,region,wet,seed))
  if(hover){
    layer(ctx,'select-bed',76,40,x-38,y-20,c=>{
      const dot=ink(c)
      c.translate(38,20)
      for(let x=-36;x<36;x++){
        const h=Math.round((36-Math.abs(x+.5))*17/36)
        dot('#ffd6702a',x,-h,1,h*2)
        for(const s of [-1,1]){
          dot('#6d4134',x,s*h+1)
          dot('#ffc944',x,s*h)
          dot('#fff5b9',x,s*h-1)
        }
      }
    })
  }
}

const plum='#392438'
const leaf=['#253636','#2e553d','#448244','#7ea940','#b4ce4f','#e5e779']
const blue=['#203847','#266459','#348975','#64af77','#aaca74','#e1e99a']
const ice=['#263355','#236273','#35979e','#71c7bd','#a3efe2','#e2ffff']
const golden=['#6a3730','#935033','#be7228','#edab35','#f8d968','#fff1af']
const pumpkin=['#76302b','#a44221','#ce581d','#ea7e1d','#ffa933','#ffda76']
const berry=['#662033','#942532','#cb3033','#f44936','#ff8760','#ffe2a2']
const orchid=['#413258','#56457b','#6968ad','#7f95cf','#c5ceff','#ffe7f2']
const bark=['#40222e','#623638','#894f35','#bc7448','#d49958','#ffdc89']
const sand=['#703c33','#925231','#af6c43','#d59657','#e6b76d','#ffe4a2']
const frost=['#333864','#415594','#4f91c8','#75ccf2','#b3eeff','#ffffff']

// Sprites are built on an integer grid. Only the outside contour is inked,
// keeping the folded leaves and the fruit legible at actual game scale.
function brush(){
  const px=new Map()
  const key=(x,y)=>x+y*128
  const put=(x,y,c)=>px.set(key(x,y),c)
  function line(x,y,u,v,c){
    const n=Math.max(Math.abs(u-x),Math.abs(v-y),1)
    for(let i=0;i<=n;i++)put(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),c)
  }
  function block(x,y,w,h,c){
    for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)put(i,j,c)
  }
  function stamp(x,y,colors,rows,dir=1){
    for(let j=0;j<rows.length;j++){
      const row=rows[j]
      for(let i=0;i<row.length;i++)if(row[i]!=='.')put(x+i*dir,y+j,colors[+row[i]])
    }
  }
  function render(ctx,x,y,flip,lean){
    const dot=ink(ctx)
    for(const border of [true,false]){
      for(const [p,c] of px){
        const j=Math.floor((p+64)/128),i=(p-j*128)*(flip?-1:1)
        const dx=x+i+(j< -8?lean:0),dy=y+j
        if(border){
          dot(plum,dx-1,dy,3)
          dot(plum,dx,dy-1)
          dot(plum,dx,dy+1)
        }else dot(c,dx,dy)
      }
    }
  }
  return {put,line,block,stamp,render}
}
function sprig(p,x,y,dir,pal=leaf,up=false){
  if(up)p.stamp(x+dir,y-5,pal,['..44','..53','.453','.432','232.','11..'],dir)
  else p.stamp(x+dir,y-3,pal,['..44.','.3544','34221','211..'],dir)
}
function shoot(p,x,y,pal=leaf){
  p.line(x,y,x,y-3,pal[1])
  p.stamp(x-4,y-5,pal,['44...','353..','.221.'])
  p.stamp(x+1,y-6,pal,['..44','.453','332.','21..'])
}
function floret(p,x,y,col){
  p.stamp(x-2,y-2,col,['.5.5.','54345','.343.','43.34'])
  p.put(x,y,golden[4])
}
function greens(p,x,y,pal){
  p.line(x,y,x,y-8,pal[1])
  sprig(p,x,y,-1,pal)
  sprig(p,x,y-1,1,pal)
  sprig(p,x,y-4,-1,pal,true)
  sprig(p,x,y-5,1,pal)
  p.put(x,y-9,pal[3])
}
function fruit(p,x,y,col){
  p.stamp(x-2,y-2,col,['.343.','45332','33222','32211','.110.'])
}
function cob(p,x,y,dir,col){
  p.stamp(x,y-10,col,['..4.','.534','.454','4534','3443','4432','3332','2321','221.','11..'],dir)
  p.stamp(x,y-6,leaf,['...4','..43','.432','3431','321.','21..'],dir)
}
function ear(p,x,y,side){
  p.line(x,y,x+side*2,y-7,golden[3])
  p.stamp(x,y-11,golden,['..5.','.454','.343','4542','3431','5542','3431','442.','23..'],side)
}
function harvest(p,kind){
  switch(kind){
    case 'wheat':
      p.line(0,0,0,-16,golden[2])
      for(const d of [-1,1]){
        p.line(d,0,d*5,-11,golden[2])
        p.line(d,0,d*3,-10,golden[4])
        p.line(0,0,d*6,-6,golden[1])
        p.line(d,0,d*6,-5,golden[3])
        ear(p,d*3,d===1?-3:-5,d)
      }
      ear(p,-1,-8,1)
      ear(p,-1,-2,-1)
      p.line(1,-1,3,-7,golden[4])
      break
    case 'carrot':
      for(const d of [-1,1]){
        p.line(0,-3,d*3,-11,leaf[2])
        p.stamp(d*2,-13,leaf,['.4...','354..','.332.','.4254','..232','..12.'],d)
        p.stamp(d,-10,leaf,['...43','.4532','3431.','221..'],d)
      }
      p.stamp(-1,-15,leaf,['.4.','452','.32','432','.32','.2.','.2.'])
      p.stamp(-4,-6,pumpkin,['..23232..','.4544432.','455433332','343332222','322333111','.2211100.','..1000...'])
      p.put(0,-6,leaf[2]);p.put(1,-7,leaf[3])
      break
    case 'cabbage':
      p.stamp(-8,-11,blue,[
        '......3443.......','....44554433.....','...4533345533....',
        '..343445334432...','.34234454334423..','4533455433332454.',
        '24332444333234432','13443223322344321','.123432223354322.',
        '..1233444453321..','....112233211....','......1111.......'])
      break
    case 'corn':
      p.line(0,0,-1,-19,leaf[1]);p.line(1,-1,0,-17,leaf[3])
      p.stamp(-3,-24,golden,['..4...','4.5..4','.4443.','..43..','..3...'])
      sprig(p,0,-11,-1,leaf,true);sprig(p,-1,-14,1,leaf)
      sprig(p,1,-7,1,leaf,true);sprig(p,0,-4,-1,leaf)
      cob(p,0,-4,-1,golden)
      sprig(p,1,-1,1,leaf,true)
      break
    case 'pumpkin':
      sprig(p,-3,-1,-1,blue);sprig(p,4,-1,1,leaf)
      p.stamp(-7,-9,pumpkin,[
        '...343.3.343...','.344344344333..','34534553434332.',
        '343345433443332','242344432343332','232344432343232',
        '122233321232221','.1122332122211.','..1112221111...','.....11111.....'])
      p.stamp(-2,-12,leaf,['...43','..32.','.231.','2111.'])
      break
    case 'tomato':
      p.line(0,0,0,-19,bark[3]);p.line(1,0,1,-18,bark[1])
      greens(p,0,-1,leaf);greens(p,0,-7,leaf)
      sprig(p,1,-1,1,leaf);sprig(p,-1,-6,-1,leaf)
      for(const [x,y] of [[3,-12],[-4,-8],[2,-4]]){
        fruit(p,x,y,berry);p.put(x,y-2,leaf[2]);p.put(x-1,y-3,leaf[4])
      }
      break
    case 'potato':
      greens(p,0,-2,blue);sprig(p,-2,-3,-1,leaf)
      sprig(p,2,-5,1,leaf,true)
      floret(p,-4,-10,orchid);floret(p,3,-12,orchid)
      p.stamp(-6,-4,sand,['.3432...3343.','454432.455432','333221.333222','.2110...1111.'])
      break
    case 'pineapple':
      for(const d of [-1,1]){
        sprig(p,d,-1,d,blue,true)
        sprig(p,d,-10,d,leaf,true)
        p.line(0,-1,7*d,-7,leaf[2])
      }
      p.line(0,-11,0,-17,leaf[3])
      p.stamp(-4,-10,golden,['..43432..','.3424422.','435345332','242443421','534534332','342442421','435343321','242432311','.3322211.','..21111..'])
      break
    case 'sugarcane':
      for(const [x,h] of [[-4,12],[0,17],[4,14]]){
        for(let i=0;i<h;i++){
          p.put(x,-i,i%5===0?bark[2]:leaf[4])
          p.put(x+1,-i,i%5===0?bark[1]:leaf[2])
        }
        sprig(p,x,-h+1,x<0?-1:1,leaf,true)
        sprig(p,x,-h+1,x<0?1:-1,blue)
      }
      sprig(p,-3,-4,-1,leaf,true);sprig(p,2,-2,1,leaf,true)
      sprig(p,0,-1,-1,blue)
      break
    case 'banana':
    case 'coconut':
      p.stamp(-2,-14,bark,['.343.','.232.','.121.','.343.','.232.','.121.','.343.','.232.','.121.','.343.','.232.','.121.','34332','23221','12111'])
      for(const d of [-1,1]){
        p.stamp(d,-19,leaf,['..4443..','.455433.','3433221.','332.21..','21......'],d)
        p.stamp(0,-16,blue,['..44333...','.45544332.','3433322232','222.21..21','.........1'],d)
      }
      if(kind==='coconut'){
        fruit(p,-3,-11,bark);fruit(p,2,-12,bark)
      }else{
        p.stamp(-3,-13,golden,['.3213..','14343.3','3443532','434432.','344321.','.2211..'])
      }
      break
    case 'iceflower':
      greens(p,0,-1,ice)
      p.stamp(-5,-16,frost,['.....5.....','.4..454..4.','.345434543.','..3345433..','..4455544..','23345554332','.234454432.','..3433343..','..32.3.23..'])
      floret(p,-4,-6,frost)
      break
    case 'clover':
      p.line(-1,0,0,-5,leaf[2]);sprig(p,0,-1,-1,blue)
      for(const d of [-1,1]){
        p.stamp(d,-12,leaf,['.443.','45433','34332','23321','1211.'],d)
        p.stamp(d,-7,leaf,['3433.','45432','34332','23321','.111.'],d)
      }
      p.put(0,-8,golden[4])
      break
    default:{
      const pal=kind==='blueberry'?orchid:kind==='coffee'?bark:berry
      greens(p,0,-2,blue)
      sprig(p,-2,-3,-1,leaf,true);sprig(p,2,-3,1,leaf,true)
      for(const [x,y] of [[-4,-5],[3,-8],[1,-3]]){
        if(kind==='strawberry'){
          p.stamp(x-2,y-2,pal,['.3.3.','45343','33422','.332.','..1..'])
          p.put(x,y-2,leaf[3])
        }else{
          p.stamp(x-2,y-1,pal,['.432.','53143','32132','11.1.'])
        }
      }
      if(kind==='strawberry'||kind==='cranberry')floret(p,-2,-11,berry)
    }
  }
}
const aliases={'ice-flower':'iceflower','ice_flower':'iceflower','sugar-cane':'sugarcane','coffee-bean':'coffee','four-leaf-clover':'clover'}
const varieties=new Set('wheat carrot cabbage corn pumpkin tomato potato strawberry blueberry cranberry iceflower clover pineapple sugarcane banana coconut coffee'.split(' '))
function nameOf(kind){
  const id=String(kind).toLowerCase().replaceAll(' ','-')
  const slug=aliases[id]||id
  return varieties.has(slug)?slug:'wheat'
}
const sprites=new Map()
function cropSprite(kind,phase){
  const key=kind+phase
  if(sprites.has(key))return sprites.get(key)
  const p=brush(),pal=kind==='iceflower'?ice:['cabbage','blueberry','potato'].includes(kind)?blue:leaf
  if(phase===1)shoot(p,0,0,pal)
  if(phase===2){
    if(['wheat','corn','sugarcane'].includes(kind)){
      for(let i=-2;i<=2;i++){
        p.line(0,0,i*2,-10+Math.abs(i)*2,pal[2])
        p.line(1,0,i*2+1,-9+Math.abs(i)*2,pal[3])
      }
      p.put(0,-10,pal[4])
    }else{
      greens(p,0,0,pal)
      if(['tomato','strawberry','pumpkin','potato','coffee'].includes(kind))floret(p,3,-7,kind==='potato'?orchid:golden)
    }
  }
  if(phase===3)harvest(p,kind)
  sprites.set(key,p)
  return p
}
const four=[[0,-7],[-17,1],[17,1],[0,9]]
const five=[[0,-8],[-18,0],[18,0],[-7,7],[7,7]]
const grain=[[-5,-9],[8,-5],[-17,-3],[19,1],[-6,4],[5,9]]
function cropClump(ctx,kind,phase,variant,wind){
  const dot=ink(ctx)
  const spots=kind==='wheat'?grain:['carrot','potato','strawberry','iceflower','clover','cranberry','blueberry','coffee'].includes(kind)?five:four
  const p=cropSprite(kind,phase),r=random(1234+variant*791)
  const moved=phase>1&&kind!=='pumpkin'&&kind!=='cabbage'
  ctx.translate(34,36)
  for(const [u,v] of spots){
    const x=u+Math.floor(r()*3)-1,y=v+Math.floor(r()*3)-1,w=[0,5,6,8][phase]
    dot('#3d182d48',x-w+2,y-1,w*2,3)
    dot('#351d2e70',x-w+4,y,w*2-4,2)
    dot('#2d1e2e9c',x-3,y,7)
    p.render(ctx,x,y,r()<.5,moved&&r()>.15?wind:0)
  }
}
export function drawCrop(ctx,x,y,kind,phase,t=0){
  if(!(phase>=1))return
  x=Math.round(x);y=Math.round(y)
  kind=nameOf(kind)
  phase=Math.min(3,Math.floor(phase))
  const variant=((x>>3)^(y>>2))&3
  const gust=Math.sin(t*1.67+x*.017+y*.026)+.4*Math.sin(t*3.21+y*.15)
  const wind=phase===1||kind==='pumpkin'||kind==='cabbage'?0:gust>.89?1:gust<-.95?-1:0
  layer(ctx,'plant/'+kind+phase+variant+wind,68,50,x-34,y-36,c=>cropClump(c,kind,phase,variant,wind))
}
function icon(ctx,k){
  const p=brush()
  switch(k){
    case 'carrot':
      p.stamp(-5,-3,pumpkin,['.....343.','....45443','...453332','..4332221','.343321..','.33221...','2321.....','21.......','1........'])
      sprig(p,2,-2,1,leaf);p.line(2,-3,2,-6,leaf[3]);p.line(3,-3,5,-6,leaf[4])
      break
    case 'wheat':
      ear(p,-2,5,1);ear(p,2,6,1);ear(p,-2,6,-1)
      p.block(-3,3,6,2,bark[2]);p.line(-2,3,1,3,bark[4])
      break
    case 'tomato':
      p.stamp(-5,-4,berry,['..334.333..','.445433332.','45543333332','34333233222','33333223221','33233222221','22222222111','.222211111.','..111111...'])
      p.stamp(-3,-6,leaf,['..33.4.','33443..','.333332','22.22.2'])
      break
    case 'strawberry':
      p.stamp(-5,-4,berry,['..333.333..','.444333332.','45435333532','34333233222','33533353221','.332332222.','.325332521.','..3322221..','...23521...','....111....'])
      p.stamp(-4,-6,leaf,['...4.44..','4433432..','.33422332','22.32.112','...2.....'])
      break
    case 'cabbage':
      p.stamp(-6,-5,blue,['...44443.....','..45534543...','.4533444343..','343445543342.','5434444332453','2433333323442','1334322234321','.12334443321.','..112332211..','....1111.....'])
      break
    case 'pumpkin':
      p.stamp(-6,-4,pumpkin,['..343.3.343..','.34434434433.','3434543434322','2434533434332','2323433323232','2323433323232','1222333212221','.11233212211.','..111211111..','.....111.....'])
      p.stamp(-2,-7,leaf,['...43','..32.','.231.','2111.'])
      break
    case 'pineapple':
      p.stamp(-4,-7,leaf,['..4..4...','4.3543.4.','34343243.','.231232..','..1211...'])
      p.stamp(-4,-3,golden,['..43432..','.3424422.','435345332','242443421','534534332','342442421','435343321','242432311','.3322211.','..21111..'])
      break
    case 'iceflower':
      sprig(p,0,6,1,ice);sprig(p,0,5,-1,ice)
      p.line(0,5,0,0,ice[3])
      p.stamp(-5,-7,frost,['.....5.....','.4..454..4.','.345434543.','..3345433..','..4455544..','23345554332','.234454432.','..3433343..','..32.3.23..'])
      break
    case 'corn':
      cob(p,-2,5,1,golden);sprig(p,-2,6,-1,leaf,true)
      break
    case 'potato':
      p.stamp(-6,-5,sand,['....334443..','..445554432.','.45544334321','454344444321','344444433321','444334333221','344433332211','23333222111.','.22222111...','..11111.....'])
      break
    case 'coconut':
      p.stamp(-6,-6,bark,['....33443...','..345544432.','.3454344432.','343424333321','334333333221','343334332221','234333322121','233333322211','.2233322111.','.1222212111.','..11211111..','....1111....'])
      for(const [x,y] of [[0,-3],[-3,-1],[0,0]])p.block(x,y,2,2,plum)
      break
    case 'coffee':
      p.stamp(-5,-6,bark,['....23432.','...3453321','..34432131','.345421231','.344212321','3432123221','3431233221','231123321.','232123321.','12123221..','.112221...','..1111....'])
      break
    case 'banana':
      p.stamp(-6,-5,golden,['.........33.','.........432','.........542','3.......4542','33.....34432','243..3453431','245544334321','.2343343321.','..12333221..','...111111...'])
      break
    case 'blueberry':
    case 'cranberry':
      sprig(p,-1,-2,1,leaf)
      for(const [x,y] of [[-3,-2],[2,0],[-1,3]])fruit(p,x,y,k==='blueberry'?orchid:berry)
      break
    case 'sugarcane':
      for(const a of [-4,0,4])for(let i=0;i<11;i++){
        const x=a-2+Math.floor(i/4)
        p.block(x,5-i,3,1,i%5===0?bark[2]:leaf[3])
        p.put(x,5-i,i%5===0?bark[4]:leaf[5])
        p.put(x+2,5-i,i%5===0?bark[1]:leaf[1])
      }
      sprig(p,-1,1,1,leaf,true)
      break
    default:
      cropSprite(k,3).render(ctx,8,14,false,0)
      return
  }
  p.render(ctx,8,8,false,0)
}
export function drawProduce(ctx,x,y,kind){
  kind=nameOf(kind)
  layer(ctx,'produce/'+kind,16,16,Math.round(x)-8,Math.round(y)-8,c=>icon(c,kind))
}
