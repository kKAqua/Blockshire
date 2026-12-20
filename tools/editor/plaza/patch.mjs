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
  const [tradeX,tradeY]=[755,303]
  const counter=[[900,463],[900,413],[943,397],[966,417],[985,423],
    [1055,385],[1207,431],[1272,470],[1272,569],[1204,606],
    [1153,628],[1103,628],[959,581],[918,561],[892,564],[870,556],[869,539],[919,510],[919,469]]
  patch(boundary,`const rim=[
    // The future west road passes the steps, then bends around the board.
    [10,506],[60,514],[118,523],[155,525],${district('[160,519]','[244,538]')},
    [282,573],[307,590],[380,599],[413,585],${district('[426,570]','[678,493]')},
    [770,430],[840,363],[925,345],[1235,345],[1300,358],
    // Farm gate, workshop yard, counter, steps and river crossing.
    ${district('[761,367]','[891,361]',560)},
    [1470,457],[1550,519],[1658,558],[1710,571],[1780,619],[1880,637],
    [1925,620],[2000,571],[2068,501],[2104,451],
    ${district('[1499,471]','[1437,496]',640)},
    // Keep the gap between the stall roof and the counter open to the bridge.
    [2066,540],[2020,598],[1993,641],[1956,735],[1810,688],[1740,726],
    [1721,720],[1698,700],[1655,716],[1655,766],[1674,772],[1674,813],
    [1624,842],[1625,859],[1647,867],[1673,864],[1714,884],[1858,931],
    [1908,931],[1910,956],[1867,1020],[1780,1044],
    ${district('[1032,682]','[1104,900]',640,384)},
    // Open southern apron linking the caravan, farm lane and produce stall.
    [1810,1315],[1760,1364],[1610,1404],[1420,1426],[1270,1436],[1208,1472],
    [1000,1472],[921,1435],[740,1417],[560,1402],[415,1353],[366,1310],
    ${district('[322,903]','[162,539]',0,384)},
    [281,935],[284,878],[262,820],[271,743],[249,678],[220,640],[191,621],
    [136,601],[70,586],[10,578]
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
  patch("const points={","const points={news:[356,638,'back'],")
  patch("forge:[967,383,'right']", "forge:[2058,530,'back'],smith:[1928,654,'back']")
  patch(/forge:\[\[996,266\].*\]\],/,`smith:[[1763,528],[1782,476],[1920,410],[1938,407],[1940,438],[1987,450],[2020,537],[1964,580],[1902,618],[1796,606],[1757,568]],
  forge:[[1532,314],[1568,130],[1679,127],[1730,70],[1788,19],[1837,46],[1894,83],[1960,200],[2042,276],[2040,397],[2089,453],[2089,508],[2033,534],[1957,500],[1726,474],[1522,458]],`)
  patch("trade:[1028,633,'back']",`trade:[${1810-tradeX},${960-tradeY},'back']`)
  patch(/trade:\[\[970,430\].*\]\],/,`trade:${JSON.stringify(counter)},`)
  patch('function hit(x,y,hosts){',`const offsets={seeds:[0,384],trade:[${tradeX},${tradeY}],camp:[640,384],home:[560,0],river:[640,0]}
for(const [id,[dx,dy]] of Object.entries(offsets)){
  for(const p of [...areas[id],points[id]]){p[0]+=dx;p[1]+=dy}
}
function hit(x,y,hosts){`)
  patch("if(inside(areas.river,x,y))return 'river'",`if(x>=294&&x<=423&&y>=476&&y<=590)return 'news'
  if(inside(areas.smith,x,y))return 'smith'
  if(inside(areas.forge,x,y))return 'forge'
  if(inside(areas.river,x,y))return 'river'`)
  patch('const [original,people]=await Promise.all([load(\'plaza/plaza\')',"const [board,people]=await Promise.all([load('plaza/plaza')")
  patch("const [board,people]=await Promise.all([load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4)))])",`const [board,people,woodland,smithy,merchants,quarter]=await Promise.all([
    load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4))),
    load('estate/plains.webp',true).catch(()=>null),
    load(new URL('smithy.webp?v=west1',location.href).href,true),
    load(new URL('vendors.png',location.href).href,true),
    load(new URL('quarter.png',location.href).href,true)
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
  patch('if(player.y<336&&player.x>810&&player.x<1045)', 'if(player.y<336&&player.x>1370&&player.x<1605)')
  patch('if(player.y>876&&player.x>=548&&player.x<=900)', 'if(player.y>1390&&player.x>=1000&&player.x<=1208)')
  patch('stop();player.face=spots[id][2];open(id)', "stop();if(id==='wish'||id==='discard')return square.inspect(id);player.face=spots[id][2];open(id)")
  patch('player.x>=839&&player.x<=1029','player.x>=1399&&player.x<=1589')
  patch('if(showHero)BS.follow(c,player,t,2*heroScale)\n    if(showHero)cast(state.hero,player.x,player.y,player.face,80*heroScale,player.walk,player.stride,true)',`square.draw(c,t,player,heroScale,view,cast,showHero,hover,state.night,bg.fringe)`)
  patch('c.save();c.beginPath();c.moveTo(804,199)', 'c.save();c.translate(560,0);c.beginPath();c.moveTo(804,199)')
  patch('c.clip();restore(803,199,164,69)', 'c.clip();c.translate(-560,0);restore(1363,199,164,69)')
  patch('if(!ui.hidden){\n      const active=pending', 'square.afterLight(c,view,t,state.night)\n    if(!ui.hidden){\n      const active=pending')
  patch("const active=pending||hover||near",`const active=pending||hover||near
      speech({x:1910,y:518,size:55},active==='smith')`)
  patch('if(showHero&&player.y>80*heroScale+52)','if(showHero&&!square.speaking()&&player.y>80*heroScale+52)')
  patch(/    paintLocals\(c,t,cast,restore,state.hero[^\n]*/,`    forgeEmbers(c,t,reduced,quarter)
    drawMerchants(c,t,reduced,local,merchants,restore)`)
  patch('const hearths = [[1068,848,100,37],[1125,316,77,26]]','const hearths = [[1068,848,100,37]]')
  patch('let warmth, spark, nightMap, tint;',`function relocate(x,y){
    if(x===1100&&y===380)return [1630,453]
    if(x>=740&&x<=1040&&y<400)return [x+560,y]
    // Move both hanging lights and their pools of light with the market.
    if(x>=900&&x<=1060&&y>=400&&y<=575)return [x+${tradeX},y+${tradeY}]
    return [x+(x>=740?640:0),y+(y>575?384:0)]
  }
  for(const a of [lanterns,hearths,candles,leaves,insects])for(const p of a){
    [p[0],p[1]]=relocate(p[0],p[1])
  }
  lanterns.push([810,238,88],[1280,238,88],[1630,414,144],[1752,345,58],[2104,418,62],[1982,477,56])
  insects.push([826,326],[1240,304],[1975,951],[871,1248],[1402,1223],[1028,252],[125,566],[387,568])
  let warmth, spark, nightMap, tint;`)
  // Cover the full painting, including the four margins beyond the streets.
  patch('nightMap = layer(836,471); tint = layer(836,471);','nightMap = layer(2020,1360); tint = layer(2020,1360);')
  patch('c.scale(.5,.5);\n      const g=c.createLinearGradient(0,0,0,942);',
    'c.scale(.5,.5);c.translate(864,640);\n      const g=c.createLinearGradient(0,-640,0,2080);')
  patch('c.fillRect(0,0,1672,942)','c.fillRect(-864,-640,4040,2720)')
  patch('nightMap,0,0,1672,941','nightMap,-864,-640,4040,2720')
  patch('tint,0,0,1672,941','tint,-864,-640,4040,2720')
  patch('soft(m,775,649,542','soft(m,1156,680,630')
  patch('for (const [x,y,w,h] of [[207','for (let [x,y,w,h] of [[207')
  patch('m.save(); m.translate(x,y);', '[x,y]=relocate(x,y)\n      m.save(); m.translate(x,y);')
  // Keep the tavern flue and stagger the workshop's two smoke trails.
  patch('      if(y+r*2<0)continue;\n','')
  patch('function smoke(c,t,night) {','function smoke(c,t,night,x0=566,y0=26,rise=43) {')
  patch('pixel(566+48*f*f+sin(4*t+f*9)*4), y=pixel(26-f*43)',
    'pixel(x0+48*f*f+sin(4*t+f*9)*4), y=pixel(y0-f*rise)')
  patch('smoke(ctx,t,night);',`smoke(ctx,t,night);
    smoke(ctx,t+.42,night,1798,36,56);
    smoke(ctx,t+1.09,night,1828,79,84);`)
  patch('water(ctx,t,night);','ctx.save();ctx.translate(640,0);water(ctx,t,night);ctx.restore();')
  patch("if(hit?.kind==='crossing'){stop();", "if(globalThis.BS?.visiting&&!s.indoor&&!['door','stairs','landing','ranch','farm'].includes(hit?.kind)){stop();return}\n    if(hit?.kind==='crossing'){stop();")
  return source
}
