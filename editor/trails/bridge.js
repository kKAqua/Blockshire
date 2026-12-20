// Half-unit grid to match the 1536 x 1024 terrain. Separate the apron,
// arch and raised parapet so the player can walk between the stone rails.
;(()=>{
  const cache=new WeakMap()
  function build(img,fixed,snow,front){
    const layer=document.createElement('canvas')
    layer.width=448;layer.height=422
    const c=layer.getContext('2d')
    c.imageSmoothingEnabled=false
    c.translate(-1180,-354)
    let seed=18573
    const rand=m=>(seed=(1664525*seed+1013904223)>>>0,Math.floor(m*seed/4294967296))
    function box(color,x,y,w,h){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
    function shape(color,p,edge){
      c.beginPath()
      p.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)))
      c.closePath();c.fillStyle=color;c.fill()
      if(edge){c.lineWidth=2;c.strokeStyle=edge;c.stroke()}
    }
    const outline=snow?'#262b4b':'#30273b',mortar=snow?'#484b67':'#594754'
    const side=snow?['#666e8e','#858aa3','#7d8398','#9597a8','#747b9c']:['#927562','#8e7367','#ab8970','#75606a','#9d8067']
    const top=snow?['#b4bfd5','#c6ccda','#adb4cd','#d1d7e2','#afbbd0']:['#c8a37b','#d7b789','#d2af80','#bb9d7d','#e3c396']
    const light=snow?'#e9fbff':'#ffe0a3'
    const height=x=>Math.round(13*Math.max(0,1-((x-1429)/154)**2))
    // Jagged sections of deck cantilever beyond the surviving buttresses.
    function end(row,east){
      return fixed?(east?1589:1258):east?[1470,1484,1479,1491,1477,1487][row]:[1377,1361,1381,1366,1373,1359][row]
    }
    function stone(x,Y,w,h,colors,hi,vertical=false){
      const y=Y-height(x),v=Y-height(x+w),k=rand(3)+1
      const fill=colors[rand(colors.length)]
      shape(fill,[[x+1,y+2],[x+4,y],[x+w-k,v],[x+w-1,v+2],[x+w-1,v+h-2],[x+w-3,v+h-1],[x+3,y+h-1],[x+1,y+h-3]])
      shape(hi,[[x+2,y+2],[x+4,y],[x+w-3,v],[x+w-4,v+2],[x+4,y+2]])
      if(w>8){
        box(hi,x+2,y+3,1,rand(3)+1)
        box('#2b203d47',x+w-4,v+3,2,Math.max(1,h-5))
        for(let i=0;i<w/4;i++)box(rand(3)?'#3e254127':'#ffedd344',x+3+rand(w-6),y+2+rand(h-4),rand(3)+1,rand(2)+1)
        if(rand(8)===1){
          const nx=x+4+rand(w-8)
          box(mortar,nx,y+1,2,2);box(mortar,nx-2,y+3,3,1);box(mortar,nx-2,y+4,1,2)
        }
      }
      if(snow&&(!vertical||rand(4)===1)){
        const thick=vertical?2:rand(4)+3
        shape('#f1fbff',[[x+1,y+2],[x+3,y-2],[x+w-3,v-2],[x+w-1,v+1],[x+w-5,v+thick],[x+4,y+thick]])
      }
    }
    function course(row,Y,h,colors,hi,vertical=false){
      const ranges=fixed?[[1258,1589]]:[[1258,end(row,false)],[end(row,true),1589]]
      for(let [a,b] of ranges){
        let x=a
        while(x<b){
          let w=Math.min(b-x,((row%2===1&&x===a)?12:20)+rand(12))
          if(b-x-w<10)w=b-x
          stone(x,Y,w,h,colors,hi,vertical);x+=w
        }
      }
    }
    function rail(front){
      const v=front?660:600
      const ranges=fixed?[[1258,1589]]:[[1258,end(front?5:0,false)],[end(front?5:0,true),1589]]
      for(const [a,b] of ranges){
        for(let k=a;k<b;k++)box(outline,k,v-14-height(k),1,25)
      }
      course(front?5:0,v-4,13,side,top[1],true)
      course(front?5:0,v-13,10,top,light)
      for(const [a,b] of ranges)for(let x=a+4;x<b-3;x+=3+rand(5)){
        const y=v+5-height(x)
        if(rand(4))continue
        if(snow){
          box('#8caed2',x,y,4,5);box('#cdedff',x,y,2,5+rand(7))
        }else{
          box('#59633b',x,y-1,6,4);box('#a7ae54',x+1,y-2,3,3);box('#465232',x+2,y+3,2,rand(6))
        }
      }
      for(const x of [1256,1570]){
        const y=v-height(x)-21
        box(outline,x-1,y-1,21,34)
        box(side[2],x+1,y+5,17,25);box(side[3],x+13,y+6,5,24)
        box(mortar,x+1,y+11,16,3);box(mortar,x+1,y+23,16,2)
        stone(x-2,v-21,23,9,top,light)
        box(light,x+2,y+14,2,7)
      }
    }
    if(front){rail(true);return layer}
    // Restore the water behind the old timber landing. Its west post and
    // the stonework overlap. Transfer the landing uphill at native scale.
    c.save()
    c.clip(new Path2D('M1290 630L1340 603L1353 592L1376 592L1387 607L1411 612L1427 609L1436 618L1446 624L1442 644L1462 665L1452 691L1437 704L1412 703L1382 723L1350 724L1346 688L1300 678Z'))
    // Remove piles without stretching the ice and foam under the broken span.
    const river=c.createLinearGradient(1350,600,1430,709)
    for(const [u,k] of [[0,snow?'#105684':'#087881'],[.45,snow?'#093963':'#08697a'],[1,snow?'#0c4b73':'#086276']])river.addColorStop(u,k)
    box(river,1270,579,210,159)
    for(let i=0;i<125;i++){
      const u=1310+rand(155),v=590+rand(135)
      box(rand(2)?'#4ee5d62b':'#08225129',u,v,2+rand(15),rand(4)+1)
      if(i%3===0)box('#98f8f667',u+2,v-1,rand(6)+1,1)
    }
    if(snow){
      shape('#407da1',[[1366,619],[1400,603],[1431,614],[1414,632],[1385,640],[1366,634]])
      shape('#8fd0ec',[[1365,613],[1399,598],[1431,608],[1411,626],[1382,633],[1366,627]],'#d6f6ff')
      shape('#b8eaff',[[1370,615],[1390,605],[1406,606],[1397,613],[1378,620]])
    }
    seed=18573
    c.restore()
    c.save();c.translate(84,-203)
    c.beginPath();c.ellipse(1370,680,72,27,.14,0,2*Math.PI);c.fillStyle='#11214470';c.fill()
    c.clip(new Path2D('M1280 623L1294 616L1305 621L1344 603L1344 596L1358 587L1371 595L1371 613L1412 634L1412 631L1426 623L1439 632V697L1412 697V669L1378 690V722L1350 722V682L1307 659V682H1280Z'))
    c.drawImage(img,0,0,1536,1024);c.restore()
    // Gravel approach softens the seam at the edge of the old meadow.
    for(let i=0;i<95;i++){
      const x=1198+rand(84),y=635+(rand(3)-1)*(rand(26))
      const w=3+rand(11)
      if(x<1230&&rand(4))continue
      box(snow?'#aec1d18a':'#cf995e9e',x,y,w,3+rand(6))
      if(rand(4)===0)box(light,x+1,y,rand(5)+1,2)
    }
    shape('#0a20477a',[[1283,664],[1571,658],[1557,714],[1460,721],[1370,727],[1295,709]])
    if(!fixed){
      for(let i=0;i<17;i++){
        const x=1366+rand(119),y=658+rand(78),r=4+rand(11)
        box('#94f3e69c',x-r-5,y+3,r*2+10,2)
        shape(side[3],[[x-r,y-4],[x-3,y-r],[x+r,y-6],[x+r-1,y+2],[x+2,y+6],[x-r,y+2]],outline)
        shape(top[rand(4)],[[x-r,y-5],[x-3,y-r],[x+r,y-6],[x+r-3,y-2],[x-3,y+1]])
        box(light,x-4,y-r,6,2)
      }
    }
    const bottom=x=>Math.round(715-47*Math.sqrt(Math.max(0,1-((x-1426)/96)**2)))
    // Spandrels and a deep shadow beneath each end of the arch.
    for(let x=1258;x<1589;x++){
      if(!fixed&&x>1362&&x<1485)continue
      const yy=bottom(x)
      box(outline,x,638,1,yy-635)
      if(x>1326&&x<1524)box('#14172989',x,yy+2,1,7)
    }
    c.save();c.beginPath()
    for(let x=1258;x<1589;x++)if(fixed||x<1363||x>=1485)c.rect(x,638,1,bottom(x)-640)
    c.clip()
    for(let i=0;i<6;i++)course(5,655+i*12,12,side,top[3],true)
    c.restore()
    for(let i=0;i<19;i++){
      const a=Math.PI*i/19,b=Math.PI*(i+1)/19
      if(!fixed&&i>4&&i<14)continue
      const p=(u,d)=>[1426-(96+d)*Math.cos(u),715-(47+d)*Math.sin(u)]
      shape(i===9?top[1]:side[(i+2)%5],[p(a,0),p(a,15),p(b,15),p(b,0)],mortar)
      shape(top[0],[p(a,13),p(a,15),p(b,15),p(b,13)])
    }
    for(let i=0;i<6;i++){
      const Y=599+i*10
      const a=end(i,false),b=end(i,true)
      for(let x=1258;x<1589;x++){
        if(!fixed&&x>a&&x<b)continue
        box(mortar,x,Y-height(x),1,13)
      }
      if(!fixed){
        for(const x of [a-16,b]){
          box(outline,x,Y+6-height(x),16,15)
          stone(x,Y+7,16,13,side,top[3],true)
        }
      }
      course(i,Y,11,top,light)
    }
    // Shadows, ivy and foam where the masonry meets the shore.
    for(let i=0;i<56;i++){
      const x=1252+rand(82),y=714+rand(6)
      box('#192d379a',x,y,rand(11)+1,3)
      if(x<1303){
        box(snow?'#9cb6cf':'#536635',x,y-3,4+rand(7),5)
        box(snow?'#ecf8ff':'#a4b952',x,y-3-rand(3),rand(6)+1,3)
      }else box('#a6ebf0a1',x,y+3,rand(7)+1,1)
    }
    for(let i=0;i<19;i++){
      const x=1254+rand(9),y=677+rand(40)
      box(snow?'#c4d8f0':'#596438',x,y,4,6)
      box(snow?'#f7fdff':'#a3ad54',x,y,5,2)
    }
    rail(false)
    return layer
  }
  window.stoneBridge=(c,img,t,fixed,snow,front)=>{
    let layers=cache.get(img)
    if(!layers){layers={};cache.set(img,layers)}
    const k=+front+2*fixed+4*snow
    const tile=layers[k]??=build(img,fixed,snow,front)
    c.drawImage(tile,590,177,224,211)
    if(!front){
      c.fillStyle='#c3fff9ad'
      for(let i=0;i<15;i++){
        const u=Math.round(Math.sin(t*2+i)*4)
        c.fillRect(667+i*5+u,361+Math.round(Math.sin(t*1.5+i*2)*3)+i%5,1.5+(i%3),.5)
      }
    }
  }
})()
