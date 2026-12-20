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
  // The market shares its eastern edge with the bank.
  const [tradeX,tradeY]=[690,301]
  const counter=[[900,463],[900,413],[943,397],[966,417],[985,423],
    [1055,385],[1207,431],[1272,470],[1272,569],[1204,606],
    [1153,628],[1103,628],[959,581],[918,561],[892,564],[870,556],[869,539],[919,510],[919,469]]
  patch('// Feet, in the same 1672 × 941 map space as the background.  The square, gate,\n// side roads and bridge form one walkable outline, traced clockwise.',
    '// Street coordinates follow the square, gate, western road and east quay clockwise.')
  patch(boundary,`const rim=[
    // The future west road passes the steps, then bends around the board.
    [10,538],[73,531],[159,535],[228,543],[265,543],${district('[160,519]','[244,538]',110,18)},
    [392,591],[417,608],[490,617],[523,603],${district('[426,570]','[678,493]',110,18)},
    [846,452],[901,368],[925,345],[1235,345],
    // Farm gate, workshop yard, smith's counter and the door steps.
    ${district('[761,367]','[891,361]',500)},
    [1408,469],[1488,531],[1596,570],[1648,583],[1718,631],[1818,649],
    [1863,632],[1938,583],[2006,513],
    // Round the beached boat. Stop on the quay, short of the waterline.
    [2012,554],[2048,570],[2093,577],[2093,616],[2052,617],[2017,633],[1984,676],
    [1891,717],[1745,686],[1675,724],[1656,718],[1633,698],[1590,714],
    [1590,764],[1609,770],[1609,811],[1559,840],[1560,857],[1582,865],
    [1608,862],[1649,882],[1793,929],[1843,929],[1845,954],[1772,976],[1688,977],
    ${district('[1032,682]','[1104,900]',548,314)},
    // Open southern apron linking the caravan, farm lane and produce stall.
    [1718,1245],[1680,1322],[1600,1388],[1420,1426],[1270,1436],[1208,1472],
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
  const islands=[oval(1156,680,238,132,32)]`)
  patch('const edge=rim.map(([x,y],i)=>{\n    const [u,v]=rim[(i+1)%n]',`const edges=loop=>loop.map(([x,y],i)=>{
    const [u,v]=loop[(i+1)%loop.length]`)
  patch('  function can(x,y){\n    if(!Number.isFinite(x)',`  const edge=edges(rim).concat(islands.flatMap(edges))
  function can(x,y){
    if(!Number.isFinite(x)`)
  patch('const graph=corners.map', 'for(const loop of islands)corners.push(...loop)\n  const graph=corners.map')
  // Editor placements and network poses stay in street coordinates. Center
  // the camera on the body, measuring from the anchor at the character's feet.
  patch('const W=1672,H=941,','const W=2312,H=1325,west=-864,north=-640,east=3176,south=2080,')
  patch('c.drawImage(bg,0,0,W,H)','c.drawImage(bg,west,north)')
  patch('c.drawImage(bg,x,y,w,h,x,y,w,h)','c.drawImage(bg,x-west,y-north,w,h,x,y,w,h)')
  patch('const k=dt===1||reduced?1:1-Math.exp(-9*dt)','const k=dt===1||reduced?1:1-Math.exp(-28*dt)')
  patch('const targetX=clamp(player.x-view.w*.5,0,max(0,W-view.w))',
    'const targetX=clamp(player.x-view.w*.5,west,east-view.w)')
  patch('const targetY=clamp(player.y-view.h*.63,0,max(0,H-view.h))',
    'const targetY=clamp(player.y-36*heroScale-view.h*.5,north,south-view.h)')
  patch("const points={","const points={news:[466,656,'back'],")
  patch("forge:[967,383,'right']", "forge:[2058,530,'back'],smith:[1928,654,'back']")
  patch(/forge:\[\[996,266\].*\]\],/,`smith:[[1763,528],[1782,476],[1920,410],[1938,407],[1940,438],[1987,450],[2020,537],[1964,580],[1902,618],[1796,606],[1757,568]],
  forge:[[1532,314],[1568,130],[1679,127],[1730,70],[1788,19],[1837,46],[1894,83],[1960,200],[2042,276],[2040,397],[2089,453],[2089,508],[2033,534],[1957,500],[1726,474],[1522,458]],`)
  patch("trade:[1028,633,'back']",`trade:[1055,657,'back']`)
  patch(/trade:\[\[970,430\].*\]\],/,`trade:${JSON.stringify(counter)},`)
  patch("river:[1550,484,'right']", "river:[2040,615,'right']")
  patch('river:[[1456,412],[1672,432],[1672,549],[1454,513]]',
    'river:[[2060,535],[2200,535],[2200,680],[2060,680]]')
  patch('[[178,393],[254,418],[276,496],[254,545],[145,509]],x,y)',
    '[[178,393],[254,418],[276,496],[254,545],[145,509]],x-offsets.inn[0],y-offsets.inn[1])')
  patch('function hit(x,y,hosts){',`const offsets={inn:[110,18],seeds:[166,298],trade:[${tradeX},${tradeY}],camp:[548,314],home:[500,0],smith:[-62,12],forge:[-62,12]}
for(const [id,[dx,dy]] of Object.entries(offsets)){
  for(const p of [...areas[id],points[id]]){p[0]+=dx;p[1]+=dy}
}
function hit(x,y,hosts){`)
  patch("if(inside(areas.river,x,y))return 'river'",`if(x>=404&&x<=533&&y>=494&&y<=608)return 'news'
  if(inside(areas.smith,x,y))return 'smith'
  if(inside(areas.forge,x,y))return 'forge'
  if(inside(areas.river,x,y))return 'river'`)
  patch('const [original,people]=await Promise.all([load(\'plaza/plaza\')',"const [board,people]=await Promise.all([load('plaza/plaza')")
  patch("const [board,people]=await Promise.all([load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4)))])",`const [board,people,woodland,smithy,merchants,quarter]=await Promise.all([
    load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4))),
    load('estate/plains.webp',true).catch(()=>null),
    load(new URL('smithy.webp?v=quay3',location.href).href,true),
    load(new URL('vendors.png',location.href).href,true),
    load(new URL('quarter.png?v=quay3',location.href).href,true)
  ])`)
  patch('  // Never mutate the shared NPC catalogue.',`  const original=plazaGround(board,woodland,smithy,quarter)
  const square=createSquare({scene,BS,people,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})
  // Never mutate the shared NPC catalogue.`)
  patch('if(request===id)bg=image','if(request===id)bg=path?plazaGround(image,woodland,smithy,quarter):original')
  patch('if(!p.ambient)spots[id]=p.moved',`const shift=offsets[id]||[0,0]
      p.x+=shift[0];p.y+=shift[1]
      if(!p.ambient)spots[id]=p.moved`)
  patch(/const caption=id=>id==='inn'\?[^\n]*/, `const caption=id=>id==='discard'?'Trash Bin':id==='wish'?'Wishing Pool':id.startsWith('player:')?'View character':id==='inn'||id==='forge'?'Enter '+tip(id):tip(id)`)
  patch('const target=(x,y)=>state.pet>=0&&beasts[state.pet]&&hypot(x-pet.x,y-pet.y+21)<24?\'camp\':hit(x,y,hosts)',`const target=(x,y)=>square.pick(x,y,player,heroScale)||hit(x,y,hosts)`)
  patch('const sx=Number.isFinite(spawn?.x)?spawn.x:756,sy=Number.isFinite(spawn?.y)?spawn.y:668',`const [sx,sy]=square.arrival(spawn)`)
  // Fit a whole storefront on narrow screens, without shrinking the wide view.
  patch('const base=max(w/W,h/H)','const base=max(w/1672,min(h/941,max(w/564,h/1190)))')
  patch('function go(id){start(...spots[id].slice(0,2),id)}',`function go(id){
    if(id==='wish'||id==='discard'||id.startsWith('player:')){stop();square.inspect(id);return}
    start(...spots[id].slice(0,2),id)
  }`)
  patch(/\/\/ Also accept E at the workshop[^\n]*\n    let d=hypot\(player.x-1376,player.y-455\).*\n    d=min\(d,108\)/,`if(square.nearBin(player))return "discard"
    if(square.nextTo(player))return "wish"
    let d=108,id=''`)
  patch('if(player.y<336&&player.x>810&&player.x<1045)', 'if(player.y<336&&player.x>1310&&player.x<1545)')
  patch('if(player.y>876&&player.x>=548&&player.x<=900)', 'if(player.y>1390&&player.x>=1000&&player.x<=1208)')
  patch('stop();player.face=spots[id][2];open(id)', "stop();if(id==='wish'||id==='discard')return square.inspect(id);player.face=spots[id][2];open(id)")
  patch('player.x>=839&&player.x<=1029','player.x>=1339&&player.x<=1529')
  patch('if(showHero)BS.follow(c,player,t,2*heroScale)\n    if(showHero)cast(state.hero,player.x,player.y,player.face,80*heroScale,player.walk,player.stride,true)',`square.draw(c,t,player,heroScale,view,cast,showHero,hover,state.night,bg.fringe)`)
  patch('c.save();c.beginPath();c.moveTo(804,199)', 'c.save();c.translate(500,0);c.beginPath();c.moveTo(804,199)')
  patch('c.clip();restore(803,199,164,69)', 'c.clip();c.translate(-500,0);restore(1303,199,164,69)')
  patch('if(!ui.hidden){\n      const active=pending', 'square.afterLight(c,view,t,state.night)\n    if(!ui.hidden){\n      const active=pending')
  patch("const active=pending||hover||near",`const active=pending||hover||near
      speech({x:1848,y:530,size:55},active==='smith')`)
  patch('if(showHero&&player.y>80*heroScale+52)','if(showHero&&!square.speaking()&&player.y>80*heroScale+52)')
  patch(/    paintLocals\(c,t,cast,restore,state.hero[^\n]*/,`    forgeEmbers(c,t,reduced,quarter)
    drawMerchants(c,t,reduced,local,merchants,restore)`)
  patch('const hearths = [[1068,848,100,37],[1125,316,77,26]]','const hearths = [[1068,848,100,37]]')
  patch('let warmth, spark, nightMap, tint;',`function relocate(x,y){
    if(x<740)return y<=575?[x+110,y+18]:[x+166,y+298]
    if(y>575)return [x+548,y+314]
    if(x>=900&&x<=1060&&y>=400)return [x+${tradeX},y+${tradeY}]
    if(x<=1040)return [x+500,y]
    if(x===1100&&y===380)return [1568,465]
    return [x+578,y+12]
  }
  // Keep the warm windows and baked pools in the same space as live flames.
  for(const a of [lanterns,windows,hearths,candles,leaves,insects])for(const p of a){
    [p[0],p[1]]=relocate(p[0],p[1])
  }
  lanterns.push([810,238,88],[1280,238,88],[1568,426,144],[1690,357,58],[2042,430,62],[1920,489,56],[2076,496,65])
  insects.push([826,326],[1240,304],[1910,949],[1037,1162],[1310,1153],[1028,252],[235,584],[497,586])
  let warmth, spark, nightMap, tint;`)
  // Cover the full painting, including the four margins beyond the streets.
  patch('nightMap = layer(836,471); tint = layer(836,471);','nightMap = layer(2020,1360); tint = layer(2020,1360);')
  patch('c.scale(.5,.5);\n      const g=c.createLinearGradient(0,0,0,942);',
    'c.scale(.5,.5);c.translate(864,640);\n      const g=c.createLinearGradient(0,-640,0,2080);')
  patch('c.fillRect(0,0,1672,942)','c.fillRect(-864,-640,4040,2720)')
  patch('nightMap,0,0,1672,941','nightMap,-864,-640,4040,2720')
  patch('tint,0,0,1672,941','tint,-864,-640,4040,2720')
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
    smoke(ctx,t+.42,night,1736,48,56);
    smoke(ctx,t+1.09,night,1766,91,84);`)
  // Only the plaza's old bridge eddies go away. The estate has its own water pass.
  patch(/  \/\/ Separated little runs of whitewater[^\n]*\n  const stream = \[[\s\S]*?\n  const eddies = [^\n]*\n/,'')
  patch(/  function glimmer\(c,x,y,a\) \{[\s\S]*?  function water\(c,t,night\) \{[\s\S]*?\n  \}\n(?=  function smoke\()/,'')
  patch('water(ctx,t,night);','plazaRipples(ctx,t,night);')
  patch("if(hit?.kind==='crossing'){stop();", "if(globalThis.BS?.visiting&&!s.indoor&&!['door','stairs','landing','ranch','farm'].includes(hit?.kind)){stop();return}\n    if(hit?.kind==='crossing'){stop();")
  return source
}
