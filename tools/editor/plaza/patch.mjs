// Ver.004 only. Reuse the released street walker, path solver
// and ambient effects. Pin every cut to its actual source so a rebuild fails loudly
// if the shared Ver.002 engine changes underneath this map.
export function extendPlaza(source){
  function patch(find,value){
    if(typeof find==='string'?!source.includes(find):!find.test(source)) throw Error('Market engine has changed: '+find)
    source=source.replace(find,()=>value)
  }
  // Cut at map landmarks, not vertex numbers. Move each district with the
  // corresponding background mask and generate the final coordinates once.
  const boundary=source.match(/const rim=\[[\s\S]*?\n  \](?=\n  const n=rim.length, eps=1e-7)/)?.[0]
  if(!boundary)throw Error('Market outline missing')
  function district(first,last,dx=0,dy=0){
    const a=boundary.indexOf(first),b=boundary.indexOf(last,a)
    if(a<0||b<0)throw Error('Market outline changed at '+first+' or '+last)
    return boundary.slice(a,b+last.length).replace(/\[(\d+),(\d+)\]/g,
      (_,x,y)=>'['+(Number(x)+dx)+','+(Number(y)+dy)+']')
  }
  // Sample both parapets from the same elevation used by lateral controls.
  // Generate the vertices once here, not on each path search in the browser.
  function deckY(x){
    const t=Math.max(0,Math.min(1,(x-2050)/420))
    return 728-96*t*(1-t)
  }
  function deckEdge(side){
    const samples=Array.from({length:15},(_,i)=>{
      const x=2050+30*(side<=0?i:14-i)
      return [x,Math.round((deckY(x)+38*side)*1000)/1000]
    })
    return samples.map(p=>JSON.stringify(p)).join(',')
  }
  // [x, foot line, half width] along the east forest track. The painter
  // uses these same bends, then continues under leaves beyond the walk limit.
  const woodpath=[[2960,717,25],[2986,731,26],[3016,756,24],[3050,775,24],
    [3088,782,23],[3125,785,22],[3150,803,23],[3192,836,24],
    [3232,855,22],[3266,857,23],[3300,846,21]]
  const bank=side=>woodpath.map(([x,y,r])=>[x,y+side*r])
  const track=bank(-1).concat(bank(1).reverse())
  // The market stands on its own footprint between the fountain and the river.
  const [tradeX,tradeY]=[610,301]
  const counter=[[900,463],[900,413],[943,397],[966,417],[985,423],
    [1055,385],[1207,431],[1272,470],[1272,569],[1204,606],
    [1153,628],[1103,628],[959,581],[918,561],[892,564],[870,556],[869,539],[919,510],[919,469]]
  patch('// Feet, in the same 1672 × 941 map space as the background.  The square, gate,\n// side roads and bridge form one walkable outline, traced clockwise.',
    '// Street coordinates follow the square, gate, western road, stone bridge and fishery clockwise.')
  patch(boundary,`const rim=[
    // The future west road passes the steps, then bends around the board.
    [10,538],[73,531],[159,535],[228,543],[265,543],${district('[160,519]','[244,538]',110,18)},
    [392,591],[417,608],[490,617],[523,603],${district('[426,570]','[678,493]',110,18)},
    [846,452],[901,368],[925,345],[1235,345],
    // Farm gate, workshop yard, smith's counter and the door steps.
    ${district('[761,367]','[891,361]',500)},
    [1408,469],[1488,531],[1566,562],[1614,605],[1659,637],[1735,651],
    [1813,623],[1879,578],[1896,531],[1912,470],[1946,451],[1977,469],[2012,497],
    // The empty landing runs all the way to the workshop steps. Bend
    // around the lamp post, then stop short of the reeds and water.
    [2031,503],[2054,497],[2086,491],[2110,509],[2113,550],[2093,577],[2093,616],[2052,617],[2017,633],[2012,653],[2023,677],
    ${deckEdge(-1)},
    // Curve around the ice trays and rope coils, then up to the door.
    [2501,696],[2550,691],[2610,688],[2688,690],[2750,696],
    [2790,661],[2840,666],[2876,675],[2912,664],[2944,665],[2960,684],
    ${track.map(p=>JSON.stringify(p)).join(',')},
    [2919,747],[2880,767],[2851,796],[2784,815],[2698,830],
    [2616,823],[2550,802],[2505,789],
    ${deckEdge(1)},
    // The footpath bends between the counter and the edge of the river.
    [2017,758],[2001,776],[1992,804],[1978,855],[1962,925],
    [1933,966],[1890,1004],[1844,1017],[1700,1025],[1655,1045],
    ${district('[1032,682]','[1104,900]',548,382)},
    // Open southern apron linking the caravan, farm lane and produce stall.
    [1718,1313],[1680,1350],[1600,1388],[1420,1426],[1270,1436],[1208,1472],
    [1000,1472],[921,1435],[740,1417],[560,1375],[446,1318],[466,1244],
    ${district('[322,903]','[162,539]',166,298)},
    [432,837],[419,780],[388,701],[349,665],[272,644],
    [208,641],[127,622],[70,619],[10,624]
  ]
  // All islands have closed footprints. Use the same vertices
  // for footsteps, projection of taps and the visibility graph.
  const oval=(x,y,rx,ry,n)=>Array.from({length:n},(_,i)=>{
    const a=i*2*Math.PI/n
    return [x+rx*Math.cos(a),y-ry*Math.sin(a)]
  })
  const market=${JSON.stringify(counter.map(([x,y])=>[x+tradeX,y+tradeY]))}
  // Paired booths border the south lane. Keep the space below the signs
  // open for keyboard arrivals and a clear path down to the farm exit.
  const booth=x=>[[x-99,1172],[x-83,1158],[x+83,1158],[x+99,1172],[x+99,1216],[x+78,1224],[x-78,1224],[x-99,1216]]
  const islands=[oval(1156,680,238,132,32),market,booth(892),booth(1310)]`)
  patch('const edge=rim.map(([x,y],i)=>{\n    const [u,v]=rim[(i+1)%n]',`const edges=loop=>loop.map(([x,y],i)=>{
    const [u,v]=loop[(i+1)%loop.length]`)
  patch('  function can(x,y){\n    if(!Number.isFinite(x)',`  const edge=edges(rim).concat(islands.flatMap(edges))
  function can(x,y){
    if(!Number.isFinite(x)`)
  patch('const graph=corners.map', 'for(const loop of islands)corners.push(...loop)\n  const graph=corners.map')
  // Keep taps on the same gentle arch as the keyboard. Route across the
  // two plazas normally, then interpolate the player's lateral offset on
  // the deck. The wooden quay projects past its west end but sits upstream.
  patch('function route(x,y,tx,ty){\n    const from=nearest(x,y),to=nearest(tx,ty)', 'function shortest(from,to){')
  patch('  return {can,nearest,route}',`  const deck=[${deckEdge(0)}]
  const elevation=${deckY}
  const offset=([x,y])=>Math.min(38,Math.max(-38,y-elevation(x)))
  const ramp=p=>p[0]<2050||p[1]<640?deck[0]:p[0]>2470?deck.at(-1):p
  function route(x,y,tx,ty){
    const from=nearest(x,y),to=nearest(tx,ty)
    if(!from||!to)return []
    const a=ramp(from),b=ramp(to),dx=b[0]-a[0]
    if(!dx)return shortest(from,to)
    const path=a===from?[]:shortest(from,a)
    const tail=b===to?[]:shortest(b,to)
    if((a!==from&&!path.length)||(b!==to&&!tail.length))return []
    const start=offset(a),end=offset(b)
    for(const [u,v] of dx>0?deck:[...deck].reverse()){
      const t=(u-a[0])/dx
      if(t>0&&t<1)path.push([u,v+start+(end-start)*t])
    }
    return [...path,[...b],...tail]
  }
  return {can,nearest,route,woodpath:${JSON.stringify(woodpath)}}`)
  // Editor placements and network poses stay in street coordinates. Center
  // the camera on the body, measuring from the anchor at the character's feet.
  patch('const W=1672,H=941,','const W=3420,H=1325,west=-864,north=-640,east=4160,south=2080,')
  patch('c.drawImage(bg,0,0,W,H)',`if(view.overview){
      // Portrait and ultrawide previews may extend past the painted forest.
      c.fillStyle='#0b1a31'
      c.fillRect(view.x,view.y,view.w,view.h)
    }
    c.drawImage(bg,west,north)`)
  patch('c.drawImage(bg,x,y,w,h,x,y,w,h)','c.drawImage(bg,x-west,y-north,w,h,x,y,w,h)')
  patch('const k=dt===1||reduced?1:1-Math.exp(-9*dt)','const k=dt===1||reduced?1:1-Math.exp(-28*dt)')
  patch('const targetX=clamp(player.x-view.w*.5,0,max(0,W-view.w))',
    'const targetX=clamp(player.x-view.w*.5,west,east-view.w)')
  patch('const targetY=clamp(player.y-view.h*.63,0,max(0,H-view.h))',
    'const targetY=clamp(player.y-36*heroScale-view.h*.5,north,south-view.h)')
  patch('function advance(dt){',`const bridgeHeight=${deckY}
  function advance(dt){`)
  patch('const x=player.x+dx*step,y=player.y+dy*step',`const x=player.x+dx*step
      // East/west motion follows the arch. Steering across its width still
      // works, and the flat wooden landing immediately above stays level.
      const rise=dx&&player.y>=640&&(x>=2050||player.x>=2050)&&(x<=2470||player.x<=2470)
        ?bridgeHeight(x)-bridgeHeight(player.x):0
      const y=player.y+dy*step+rise`)
  patch("const points={","const points={tailor:[892,1265,'back'],furnisher:[1310,1265,'back'],news:[466,656,'back'],")
  patch("forge:[967,383,'right']", "forge:[1998,462,'back'],smith:[1928,654,'back']")
  patch(/forge:\[\[996,266\].*\]\],/,`smith:[[1759,531],[1784,480],[1883,435],[1887,400],[1935,381],[1939,409],[1951,410],[1989,451],[1976,492],[2020,518],[2023,554],[1914,612],[1804,609],[1758,571]],
  forge:[[1532,314],[1568,130],[1679,127],[1730,70],[1788,19],[1837,46],[1894,83],[1960,200],[2042,244],[2040,395],[2080,437],[2086,476],[2046,504],[1953,511],[1906,467],[1726,474],[1522,458]],`)
  patch("trade:[1028,633,'back']",`trade:[1055,657,'back']`)
  patch(/trade:\[\[970,430\].*\]\],/,`trade:${JSON.stringify(counter)},`)
  patch("river:[1550,484,'right']", "river:[2040,615,'right']")
  patch('river:[[1456,412],[1672,432],[1672,549],[1454,513]]',
    'river:[[2102,623],[2219,545],[2223,595],[2103,674]]')
  patch('[[178,393],[254,418],[276,496],[254,545],[145,509]],x,y)',
    '[[178,393],[254,418],[276,496],[254,545],[145,509]],x-offsets.inn[0],y-offsets.inn[1])')
  patch('function hit(x,y,hosts){',`const offsets={inn:[110,18],seeds:[166,298],trade:[${tradeX},${tradeY}],camp:[548,382],home:[500,0],smith:[-140,22],forge:[-62,12]}
for(const [id,[dx,dy]] of Object.entries(offsets)){
  for(const p of [...areas[id],points[id]]){p[0]+=dx;p[1]+=dy}
}
function hit(x,y,hosts){`)
  patch("if(inside(areas.river,x,y))return 'river'",`if(x>=404&&x<=533&&y>=494&&y<=608)return 'news'
  if(inside(areas.smith,x,y))return 'smith'
  if(inside(areas.forge,x,y))return 'forge'
  if(!streets.can(x,y)&&inside(areas.river,x,y))return 'river'`)
  patch('const [original,people]=await Promise.all([load(\'plaza/plaza\')',"const [board,people]=await Promise.all([load('plaza/plaza')")
  patch("const [board,people]=await Promise.all([load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4)))])",`const [board,people,woodland,smithy,merchants,quarter]=await Promise.all([
    load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4))),
    load('estate/plains.webp',true).catch(()=>null),
    load(new URL('smithy.webp?v=wharf5',location.href).href,true),
    load(new URL('vendors.png',location.href).href,true),
    load(new URL('quarter.png?v=harbor7',location.href).href,true)
  ])`)
  patch('  // Never mutate the shared NPC catalogue.',`  const original=plazaGround(board,woodland,smithy,quarter,streets.woodpath)
  const square=createSquare({scene,BS,people,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})
  // Never mutate the shared NPC catalogue.`)
  patch('  const square=createSquare({scene,BS,people,reduced:',`  const openMerchant=open
  open=id=>id==='tailor'||id==='furnisher'?square.inspect(id):openMerchant(id)
  const square=createSquare({scene,BS,people,reduced:`)
  patch('if(request===id)bg=image','if(request===id)bg=path?plazaGround(image,woodland,smithy,quarter,streets.woodpath):original')
  patch('if(!p.ambient)spots[id]=p.moved',`const shift=offsets[id]||[0,0]
      p.x+=shift[0];p.y+=shift[1]
      if(!p.ambient)spots[id]=p.moved`)
  patch(/const caption=id=>id==='inn'\?[^\n]*/, `const caption=id=>id==='tailor'?'Clothing Shop':id==='furnisher'?'Furniture Shop':id==='discard'?'Trash Bin':id==='wish'?'Wishing Pool':id.startsWith('player:')?'View character':id==='inn'||id==='forge'?'Enter '+tip(id):tip(id)`)
  patch('const target=(x,y)=>state.pet>=0&&beasts[state.pet]&&hypot(x-pet.x,y-pet.y+21)<24?\'camp\':hit(x,y,hosts)',`const target=(x,y)=>square.pick(x,y,player,heroScale)||hit(x,y,hosts)`)
  patch('const sx=Number.isFinite(spawn?.x)?spawn.x:756,sy=Number.isFinite(spawn?.y)?spawn.y:668',`const [sx,sy]=square.arrival(spawn)`)
  // Fit a whole storefront on narrow screens, without shrinking the wide view.
  patch('const base=max(w/W,h/H)','const base=max(w/1672,min(h/941,max(w/564,h/1190)))')
  // The riverfront deep link opens on both shops and the full bridge.
  // Keep pointer projection in world space during the return to follow mode.
  patch('view={x:0,y:0,z:1}',`view={x:0,y:0,z:1,overview:new URLSearchParams(BS.query).get('arrival')==='riverfront'?1:0}`)
  patch('view.w=w/z;view.h=h/z;view.z=z','view.w=w/z;view.h=h/z;view.z=z;view.followZ=z')
  patch('function camera(dt){',`function camera(dt){
    if(view.overview){
      if(player.walk||zoom!==1||view.overview<1){
        view.overview=reduced?0:max(0,view.overview-dt/.44)
      }
      const t=view.overview,wide=t*t*(3-2*t)
      const fit=min(innerWidth/2200,innerHeight/1190)
      view.z=fit*wide+view.followZ*(1-wide)
      view.w=innerWidth/view.z;view.h=innerHeight/view.z
      // Center the forest in any extra space on tall or ultrawide screens.
      const cx=clamp(east-view.w/2,(west+east)/2,2340)
      const cy=clamp(north+view.h/2,457,(north+south)/2)
      view.x=cx*wide+player.x*(1-wide)-view.w/2
      view.y=cy*wide+(player.y-36*heroScale)*(1-wide)-view.h/2
      return
    }`)
  patch('function go(id){start(...spots[id].slice(0,2),id)}',`function go(id){
    if(id==='wish'||id==='discard'||id.startsWith('player:')){stop();square.inspect(id);return}
    start(...spots[id].slice(0,2),id)
  }`)
  patch(/\/\/ Also accept E at the workshop[^\n]*\n    let d=hypot\(player.x-1376,player.y-455\).*\n    d=min\(d,108\)/,`if(square.nearBin(player))return "discard"
    if(square.nextTo(player))return "wish"
    let d=108,id=''`)
  patch('const a=hypot(player.x-x,player.y-y)',"if(k==='river'&&player.y>=640)continue\n      const a=hypot(player.x-x,player.y-y)")
  patch('if(player.y<336&&player.x>810&&player.x<1045)', 'if(player.y<336&&player.x>1310&&player.x<1545)')
  patch('if(player.y>876&&player.x>=548&&player.x<=900)', 'if(player.y>1390&&player.x>=1000&&player.x<=1208)')
  patch('stop();player.face=spots[id][2];open(id)', "stop();if(id==='wish'||id==='discard')return square.inspect(id);player.face=spots[id][2];open(id)")
  patch('player.x>=839&&player.x<=1029','player.x>=1339&&player.x<=1529')
  patch('if(showHero)BS.follow(c,player,t,2*heroScale)\n    if(showHero)cast(state.hero,player.x,player.y,player.face,80*heroScale,player.walk,player.stride,true)',`square.draw(c,t,player,heroScale,view,cast,showHero,hover,state.night,bg.fringe,bg.bridgeFront,bg.trail)`)
  patch('c.save();c.beginPath();c.moveTo(804,199)', 'c.save();c.translate(500,0);c.beginPath();c.moveTo(804,199)')
  patch('c.clip();restore(803,199,164,69)', 'c.clip();c.translate(-500,0);restore(1303,199,164,69)')
  patch('if(!ui.hidden){\n      const active=pending', 'square.afterLight(c,view,t,state.night)\n    if(!ui.hidden){\n      const active=pending')
  patch("const active=pending||hover||near",`const active=pending||hover||near
      speech({x:1770,y:540,size:55},active==='smith')`)
  patch('if(showHero&&player.y>80*heroScale+52)','if(showHero&&!square.speaking()&&player.y>80*heroScale+52)')
  patch(/    paintLocals\(c,t,cast,restore,state.hero[^\n]*/,`    forgeEmbers(c,t,reduced,quarter)
    drawMerchants(c,t,reduced,local,merchants,restore)`)
  patch('const hearths = [[1068,848,100,37],[1125,316,77,26]]','const hearths = [[1068,848,100,37]]')
  patch('let warmth, spark, nightMap, tint;',`function relocate(x,y){
    if(x<740)return y<=575?[x+110,y+18]:[x+166,y+298]
    if(y>575)return [x+548,y+382]
    if(x>=900&&x<=1060&&y>=400)return [x+${tradeX},y+${tradeY}]
    if(x<=1040)return [x+500,y]
    if(x===1100&&y===380)return [1568,465]
    return [x+578,y+12]
  }
  // Keep the warm windows and baked pools in the same space as live flames.
  for(const a of [lanterns,windows,hearths,candles,leaves,insects])for(const p of a){
    [p[0],p[1]]=relocate(p[0],p[1])
  }
  lanterns.push([810,238,88],[1280,238,88],[1568,426,144],[1690,357,58],[2042,430,62],[1842,499,56])
  insects.push([826,326],[1240,304],[1830,949],[1037,1162],[1310,1221],[1028,252],[235,584],[497,586])
  insects.push([3035,725],[3088,795],[3124,749],[3188,800],[3224,843],[3289,800])
  // Bridge lanterns, shop lamp and loft window are painted in the atlas. Only add their pools of light.
  const bridgeLights=[[2072,639,69],[2448,639,69],
    [2978,543,86],[2920,386,68]]
  let warmth, spark, nightMap, tint;`)
  patch('[...lanterns,...windows,...hearths', '[...lanterns,...bridgeLights,...windows,...hearths')
  patch('    lanterns.forEach(([x,y,r],i)=>{', `    for(const [x,y,r] of bridgeLights){
      light(c,warmth,x,y,r,night*(.50+.04*sin(4*t+x)))
    }
    lanterns.forEach(([x,y,r],i)=>{`)
  // Cover the full painting, including the four margins beyond the streets.
  patch('nightMap = layer(836,471); tint = layer(836,471);','nightMap = layer(2512,1360); tint = layer(2512,1360);')
  patch('c.scale(.5,.5);\n      const g=c.createLinearGradient(0,0,0,942);',
    'c.scale(.5,.5);c.translate(864,640);\n      const g=c.createLinearGradient(0,-640,0,2080);')
  patch('c.fillRect(0,0,1672,942)','c.fillRect(-864,-640,5024,2720)')
  patch('nightMap,0,0,1672,941','nightMap,-864,-640,5024,2720')
  patch('tint,0,0,1672,941','tint,-864,-640,5024,2720')
  patch('soft(m,775,649,542','soft(m,1156,680,630')
  patch('soft(m,1527,358,590','soft(m,2280,590,675')
  patch('for (const [x,y,w,h] of [[207','for (let [x,y,w,h] of [[207')
  patch('m.save(); m.translate(x,y);', '[x,y]=relocate(x,y)\n      m.save(); m.translate(x,y);')
  // Keep the tavern flue and stagger the workshop's two smoke trails.
  patch('      if(y+r*2<0)continue;\n','')
  patch('function smoke(c,t,night) {','function smoke(c,t,night,x0=676,y0=44,rise=43) {')
  patch('pixel(566+48*f*f+sin(4*t+f*9)*4), y=pixel(26-f*43)',
    'pixel(x0+48*f*f+sin(4*t+f*9)*4), y=pixel(y0-f*rise)')
  patch('smoke(ctx,t,night);',`smoke(ctx,t,night);
    smoke(ctx,t+.42,night,1736,9,56);
    smoke(ctx,t+1.09,night,1766,52,84);
    smoke(ctx,t+1.84,night,2848,278,58);`)
  // Only the plaza's old bridge eddies go away. The estate has its own water pass.
  patch(/  \/\/ Separated little runs of whitewater[^\n]*\n  const stream = \[[\s\S]*?\n  const eddies = [^\n]*\n/,'')
  patch(/  function glimmer\(c,x,y,a\) \{[\s\S]*?  function water\(c,t,night\) \{[\s\S]*?\n  \}\n(?=  function smoke\()/,'')
  patch('water(ctx,t,night);','plazaRipples(ctx,t,night);')
  patch("if(hit?.kind==='crossing'){stop();", "if(globalThis.BS?.visiting&&!s.indoor&&!['door','stairs','landing','ranch','farm'].includes(hit?.kind)){stop();return}\n    if(hit?.kind==='crossing'){stop();")
  return source
}
