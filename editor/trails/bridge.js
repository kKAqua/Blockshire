// Half-unit grid to match the 1536 x 1024 terrain. Separate the apron,
// arch and raised parapet so the player can walk between the stone rails.
;(()=>{
  const cache=new WeakMap()
  function build(img,fixed,snow,front){
    const layer=document.createElement('canvas')
    layer.width=680;layer.height=448
    const c=layer.getContext('2d')
    c.imageSmoothingEnabled=false
    c.translate(-1040,-354)
    let seed=18573
    const rand=m=>(seed=(1664525*seed+1013904223)>>>0,Math.floor(m*seed/4294967296))
    function box(color,x,y,w,h){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
    function shape(color,p,edge){
      c.beginPath()
      p.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)))
      c.closePath();c.fillStyle=color;c.fill()
      if(edge){c.lineWidth=2;c.strokeStyle=edge;c.stroke()}
    }
    const outline=snow?'#262b4b':'#30273b',mortar=snow?'#5b627a':'#695651'
    const side=snow?['#666e8e','#858aa3','#7d8398','#9597a8','#747b9c']:['#756257','#746260','#917864','#645461','#85705e']
    const top=snow?['#b4bfd5','#c6ccda','#adb4cd','#d1d7e2','#afbbd0']:['#bda57b','#c4ad87','#c9af83','#b79c79','#d3b98e']
    const light=snow?'#e9fbff':'#edd5a2'
    const height=x=>Math.round(11*Math.max(0,1-((x-1429)/154)**2))
    // Jagged sections of deck cantilever beyond the surviving buttresses.
    function end(row,east){
      return fixed?(east?1589:1258):east?[1476,1462,1452,1471,1464,1484][row]:[1374,1397,1381,1407,1395,1374][row]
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
    function course(row,Y,h,colors,hi,vertical=false,edges){
      const ranges=edges||(fixed?[[1258,1589]]:[[1258,end(row,false)],[end(row,true),1589]])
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
      const ranges=fixed?[[1258,1589]]:[[1258,front?1353:1358],[front?1496:1488,1589]]
      for(const [a,b] of ranges){
        for(let k=a;k<b;k++){
          const y=v-14-height(k)
          box(outline,k,y,1,25)
          box(mortar,k,y+2,1,21)
          box(side[2],k,y+2,1,7)
        }
      }
      course(front?5:0,v-4,13,side,top[1],true,ranges)
      course(front?5:0,v-13,10,top,light,false,ranges)
      for(const [a,b] of ranges)for(let x=a+4;x<b-3;x+=3+rand(5)){
        const y=v+5-height(x)
        if(rand(4))continue
        if(snow){
          box('#8caed2',x,y,4,5);box('#cdedff',x,y,2,5+rand(7))
        }else{
          box('#59633b',x,y-1,6,4);box('#a7ae54',x+1,y-2,3,3);box('#465232',x+2,y+3,2,rand(6))
        }
      }
      // Shallow flares on both approaches, with one chipped coping slab.
      for(const x of [1256,1570]){
        const y=v-height(x)-21
        box(outline,x-1,y-1,21,34)
        box(side[2],x+1,y+5,17,25);box(side[3],x+13,y+6,5,24)
        box(mortar,x+1,y+11,16,3);box(mortar,x+1,y+23,16,2)
        stone(x-2,v-21,23,9,top,light)
        box(light,x+2,y+14,2,7)
      }
    }
    // Use the same quarry, path and seasonal ground cover as the farm.
    // Masks are authored on the original 1536 × 1024 terrain atlas.
    function stamp(x,y,size,sx,sy,mask,flip=false){
      c.save();c.translate(Math.round(x),Math.round(y));c.scale(flip?-size:size,size);c.translate(-sx,-sy)
      c.clip(new Path2D(mask))
      c.drawImage(img,0,0,1536,1024)
      c.restore()
    }
    function pool(x,y,w,h,tint){
      c.save();c.translate(x,y);c.scale(w,h)
      const g=c.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0,tint);g.addColorStop(1,tint.slice(0,7)+'00')
      box(g,-1,-1,2,2);c.restore()
    }
    function rock(x,y,size,flip=false,big=false){
      pool(x,y+2,52*size,11*size,'#161c35bb')
      if(big)stamp(x,y,size,475,160,'M430 130L436 110L450 97L469 91L487 92L495 100L507 103L516 116L521 139L514 141L503 153L490 157L477 159L451 157L436 149Z',flip)
      else stamp(x,y,size,1333,588,'M1294 569L1302 552L1314 544L1330 538L1346 539L1358 545L1367 557L1370 576L1356 584L1342 588L1322 588L1308 577Z',flip)
    }
    function flowers(x,y,k,flip=false){
      stamp(x,y,k,1228,582,'M1181 584L1197 566L1218 562L1226 548L1244 548L1256 535L1274 538L1280 549L1261 563L1241 568L1236 583L1219 588L1203 596L1185 597Z',flip)
    }
    function cover(x,y,k,flip=false){
      pool(x,y+3,k*61,k*15,'#1326367a')
      stamp(x,y,k,237,770,'M179 736L189 711L206 705L225 691L239 687L247 694L265 694L285 709L298 731L292 750L279 758L257 771L248 766L244 780L218 774L206 778L189 766Z',flip)
    }
    function road(start,stop,east){
      const w=stop-start
      const strip=document.createElement('canvas');strip.width=w;strip.height=108
      const d=strip.getContext('2d');d.imageSmoothingEnabled=false
      for(let i=0;i<w;i++){
        const u=i/w
        const px=Math.round(476+222*(east?1-u:u))
        const sourceY=Math.round(637+.293*(px-476)+4*Math.sin((px-517)*.03))
        const turn=6*Math.sin(u*4)*(east?1:-1)
        const height=Math.round(57+13*u+4*Math.sin(i*.11))
        d.drawImage(img,px,sourceY-37,1,76,i,Math.round(53+turn-height/2),1,height)
      }
      d.globalCompositeOperation='destination-in'
      const fade=(g,stops)=>{
        for(const [u,a] of stops)g.addColorStop(u,'rgba(0,0,0,'+a+')')
        d.fillStyle=g;d.fillRect(0,0,w,108)
      }
      fade(d.createLinearGradient(0,0,w,0),east?[[0,1],[.32,1],[1,0]]:[[0,0],[.32,.72],[.52,.95],[1,1]])
      fade(d.createLinearGradient(0,0,0,108),[[0,0],[.2,0],[.32,.88],[.39,1],[.62,1],[.77,.45],[.86,0],[1,0]])
      c.drawImage(strip,start,577)
    }
    // The road tucks under the first coping stones; the riverbank cuts in
    // front of the bridge wall. The stone ends must never stand on the grass.
    function abutments(){
      rock(1282,605,.78,true);rock(1310,599,.44)
      rock(1549,601,.67,true,true);rock(1588,602,.58)
      cover(1605,598,.60,true)
      road(1070,1282,false);road(1566,1690,true)
      pool(1262,632,45,40,'#52354f4d')
      pool(1578,632,56,39,'#22334a59')
      // Stepping stones embedded into each approach.
      const slab='M459 460L469 450L484 445L501 446L515 451L520 462L511 470L496 474L479 472L463 467Z'
      for(const [x,y,k,f] of [[1157,629,.36,0],[1183,638,.49,0],[1218,623,.54,1],[1240,639,.57,0],[1605,628,.6,1],[1637,638,.43,0]]){
        stamp(x,y,k,489,458,slab,f)
      }
      rock(1516,753,.68,false,true)
      rock(1557,746,.86,true)
      rock(1272,774,.6,true)
      flowers(1161,672,.72,true)
      if(!snow)flowers(1183,605,.63)
      // Two flared wing walls bedded into the river rocks.
      for(const right of [false,true]){
        c.save()
        if(right){c.translate(2847,0);c.scale(-1,1)}
        shape(mortar,[[1221,658],[1262,644],[1285,655],[1280,692],[1230,677]],outline)
        shape(side[0],[[1223,661],[1265,648],[1265,668],[1226,676]])
        shape(top[1],[[1220,653],[1258,642],[1266,649],[1223,664]],outline)
        shape(snow?'#ebf8ff':light,[[1220,653],[1258,642],[1261,646],[1222,658]])
        shape(mortar,[[1243,647],[1245,647],[1248,657],[1246,659]])
        c.restore()
      }
    }
    function footings(){
      // Low plants and rock ledges overlap the vertical joints. Leave
      // the centre of the stone arch open down to the moving water.
      rock(1293,723,.91,true,true);rock(1254,705,.80)
      rock(1328,720,.51,true);rock(1281,736,.53)
      cover(1216,700,.76)
      rock(1233,723,.52,true);flowers(1260,698,.64)
      rock(1559,722,.96,true);rock(1521,733,.6,false,true)
      rock(1590,698,.72,true,true)
      rock(1548,747,.63);cover(1618,705,.68,true)
      rock(1644,688,.44);flowers(1594,681,.61,true)
      rock(1611,671,.47,true);flowers(1614,666,.53,true)
      for(const [x,y,k,flip] of [[1311,741,.48,false],[1567,763,.61,true]]){
        stamp(x,y,k,1354,538,'M1316 505L1320 504L1336 520L1329 477L1335 469L1348 507L1347 455L1357 448L1361 499L1371 461L1378 463L1372 514L1391 485L1396 486L1376 536L1356 548L1332 537Z',flip)
      }
      for(const [x,y,h] of [[1260,664,15],[1276,664,9],[1300,662,22],[1314,658,9],[1539,654,15],[1554,657,18],[1585,670,14]]){
        if(snow){
          for(let p=0;p<3;p++){
            const u=x+p*5,v=y+rand(4),d=rand(h)+5
            shape('#80aaca',[[u,v],[u+5,v-2],[u+2,v+d]])
            box('#d6faff',u+1,v,2,Math.round(d*.65))
          }
        }else{
          box('#37483b',x,y,2,h)
          for(let j=0;j<h;j+=3){
            const u=x+Math.sin(j)*4
            box('#44542d',u,y+j,6,5);box(j%2?'#80963e':'#678642',u,y+j,5,3)
            box('#bbbe53',u+1,y+j,2,1)
          }
        }
      }
    }
    // Loose flagstones ease into the ground instead of ending in a vertical seam.
    function thresholds(){
      for(const east of [false,true]){
        const dir=east?1:-1
        for(let i=0;i<4;i++){
          const x=east?1589:1258,y=608+i*10,w=[6,13,8,5][i]
          const u=x+dir*w,v=x+dir*2,a=x-dir*5
          shape(snow?'#918690':'#937556',[[a,y],[v,y],[u,y+2],[u,y+9],[v,y+11],[a,y+11]])
          shape(top[(i+1)%top.length],[[a,y+1],[v,y+1],[u,y+3],[u-dir,y+7],[v,y+9],[a,y+8]])
          box(light,Math.min(v,a),y+1,6,1)
          for(let k=0;k<8;k++){
            const j=u+dir*rand(9)
            box(snow?'#eceef5a0':'#cfac7390',j,y+rand(10),1+rand(3),1+rand(2))
          }
        }
      }
    }
    if(front){rail(true);footings();return layer}
    // Restore the water behind the old timber landing. Its west post and
    // the stonework overlap. Transfer the landing uphill at native scale.
    c.save()
    c.clip(new Path2D('M1290 630L1340 603L1353 592L1376 592L1387 607L1411 612L1427 609L1436 618L1446 624L1442 644L1462 665L1452 691L1437 704L1412 703L1382 723L1350 724L1346 688L1300 678Z'))
    // Remove piles without stretching the ice and foam under the broken span.
    const river=c.createLinearGradient(1350,600,1430,709)
    for(const [u,k] of [[0,snow?'#105684':'#087881'],[.45,snow?'#093963':'#08697a'],[1,snow?'#0c4b73':'#086276']])river.addColorStop(u,k)
    box(river,1270,579,210,159)
    // Carry a little of the original upstream current into the open breach.
    c.save();c.globalAlpha=.5
    c.drawImage(img,1384,524,99,60,1353,588,130,98)
    c.restore()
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
    abutments()
    // Ambient occlusion under both broken ledges and the reconstructed span.
    pool(1425,676,172,73,fixed?'#061635b5':'#15273c36')
    pool(1337,673,69,57,'#071731ae')
    pool(1524,675,63,63,'#10203b9e')
    if(!fixed){
      for(const [x,y,scale] of [[1393,659,.36],[1438,668,.26],[1415,681,.23],[1374,687,.45],[1459,701,.35],[1393,718,.28],[1424,720,.49],[1359,739,.24],[1443,741,.18]]){
        const w=Math.round(40*scale)
        pool(x,y,w+11,6,'#05253ac0')
        for(let i=-w-3;i<w+4;i++){
          const v=y+Math.round(2-5*(i/w)**2+Math.sin(i*.6))
          box('#7de5e9a1',x+i,v-1,1,2)
          if((i+x)%5)box('#d6fafaac',x+i,v,1,1)
        }
        rock(x,y,scale,x%2===0)
        box('#c3fcfdd4',x-w+3,y,Math.round(w*.85),1)
      }
    }
    seed=9701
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
        for(const x of [a-20,b]){
          box(outline,x,Y+6-height(x),20,20)
          stone(x,Y+7,20,17,side,top[3],true)
        }
      }
      course(i,Y,11,top,light)
    }
    // Warm tread worn into the stone, cooler recessed courses on both sides.
    c.save()
    const mask=new Path2D()
    for(let i=0;i<6;i++){
      const a=end(i,false),b=end(i,true)
      for(let x=1258;x<1589;x++)if(fixed||x<a||x>=b)mask.rect(x,599+i*10-height(x),1,11)
    }
    c.clip(mask)
    const wash=c.createLinearGradient(0,593,0,651)
    wash.addColorStop(0,'#281e3f63');wash.addColorStop(.34,snow?'#abc5e466':'#e2bf876b')
    wash.addColorStop(.64,snow?'#aec7df60':'#d8b58675');wash.addColorStop(1,'#35274952')
    box(wash,1258,580,340,96)
    for(let i=0;i<170;i++){
      const x=1258+rand(330),y=606+rand(44)-height(x)
      box(rand(2)?'#4e31512b':'#ffedc64f',x,y,rand(5)+1,1+rand(2))
    }
    c.restore()
    thresholds()
    // Tufts and grit creep over the shaded corners of the outermost slabs.
    for(const x of [1258,1586])for(let i=0;i<23;i++){
      const u=x+rand(14)-6,v=(i%2?611:646)+rand(8)-4
      box(snow?'#cdddea':i%3?'#7c8548':'#a5b242',u,v,2+rand(3),1+rand(2))
      if(!(i%4))box(snow?'#f6fdff':'#bac75c',u,v-2,2,3)
    }
    // Only the centre falls away. Expose the fracture edge and loose rubble.
    if(!fixed){
      // Expose the snapped blocks from the underside up. Keep their top
      // faces sunlit and let a few project further than the parapet.
      for(const east of [false,true]){
        const d=east?-1:1
        for(let row=0;row<6;row++){
          const x=end(row,east),y=599+row*10-height(x)
          const j=x-d*(row===5?18:13)
          const next=row===5?j:end(row+1,east)
          const span=Math.max(0,(x-next)*d)
          if(span>0){
            const h=13+rand(7)
            const a=x-d*span
            shape(outline,[[a,y+6],[x,y+6],[x,y+9+h],[x-5*d,y+h+13],[a,y+11+h]])
            shape(side[2],[[a,y+8],[x-d,y+7],[x-d,y+7+h],[x-4*d,y+9+h],[a,y+8+h]])
            shape(side[0],[[a,y+12],[x-8*d,y+14],[x-3*d,y+h+8],[a,y+9+h]])
            box(top[2],x-3*d,y+10,2,6)
          }
          shape(top[(row+2)%5],[[j,y+1],[x-4*d,y],[x,y+3],[x-2*d,y+9],[j,y+10]])
          box(light,x-5*d,y+1,3,2)
        }
      }
      for(let row=0;row<6;row++)for(const east of [false,true]){
        const u=end(row,east),v=599+row*10-height(u),dir=east?1:-1
        for(let i=0;i<3;i++){
          const x=u+dir*rand(5)
          box(side[2],x,v+rand(9),rand(3)+1,rand(2)+1)
          box(top[rand(4)],x,v+rand(6),3,2)
        }
        box(mortar,u-1,v+11,2,rand(4)+3)
      }
    }
    // The parapet shades the first row of paving. Interrupted seams keep
    // the flagstones relatively quiet compared with the jagged fracture.
    for(let x=1258;x<1589;x++){
      if(!fixed&&x>end(0,false)&&x<end(0,true))continue
      box('#30233c38',x,606-height(x),1,5)
    }
    rail(false)
    return layer
  }
  window.stoneBridge=(c,img,t,fixed,snow,front)=>{
    let layers=cache.get(img)
    if(!layers){layers={};cache.set(img,layers)}
    const k=+front+2*fixed+4*snow
    const tile=layers[k]??=build(img,fixed,snow,front)
    c.drawImage(tile,520,177,340,224)
    if(!front){
      c.save()
      // Use the current direction and the local river palette. Ripples cling
      // to the rocks and piers instead of forming a straight line across the arch.
      for(const [x,y,k] of [[676,364,1],[752,369,.85],[732,384,.75],...(fixed?[]:[[687,345,.8],[712,361,.8],[730,351,.66],[698,330,.45]])]){
        for(let i=0;i<12;i++){
          const phase=i*.92+Math.floor(t*7)/7*2.7+x*.7
          const u=x-8*k+i*1.6*k+Math.sin(phase)*1.5
          const v=y+Math.cos((i-5)*.39)*1.3+Math.sin(phase*.73)*.95
          c.globalAlpha=.49+.45*Math.cos(phase)
          c.fillStyle=i%3===0?'#79daef':'#e6ffff'
          c.fillRect(Math.round(u*2)/2,Math.round(v*2)/2,1+(i%4),i%2?1:.5)
        }
      }
      c.restore()
    }
  }
})()
