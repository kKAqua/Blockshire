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
  const [tradeX,tradeY]=[735,238]
  const counter=[[900,463],[900,413],[943,397],[966,417],[985,423],
    [1055,385],[1207,431],[1272,470],[1272,569],[1204,606],
    [1153,628],[1103,628],[959,581],[918,561],[892,564],[870,556],[869,539],[919,510],[919,469]]
  patch(boundary,`const rim=[
    // Tavern porch and north tree line.
    ${district('[25,461]','[678,493]')},
    [770,430],[840,363],[925,345],[1235,345],[1300,358],
    // Farm gate, workshop steps and river crossing.
    ${district('[761,367]','[891,361]',640)},
    [1572,403],[1640,427],[1691,435],[1761,434],[1810,455],[1850,480],
    [1914,502],[1967,498],[2018,471],[2070,428],[2094,397],[2114,417],
    ${district('[1464,451]','[1359,554]',640)},
    // Follow the stall's upper edge west to its lamp, then the bin and crates.
    [1960,610],[1936,670],[1790,623],[1720,661],[1701,655],[1678,635],[1635,651],
    [1635,701],[1654,707],[1654,748],[1604,777],[1605,794],[1627,802],[1653,799],
    [1694,819],[1838,866],[1888,866],[1936,849],[1888,912],[1890,956],[1867,1020],[1780,1044],
    ${district('[1032,682]','[1101,926]',640,384)},
    // South gardens leave a central exit and separate paths to both stalls.
    [1480,1310],[1468,1230],[1455,1160],[1380,1185],[1280,1250],[1249,1310],
    [951,1310],[922,1265],[884,1207],[845,1195],[805,1230],[775,1310],
    ${district('[457,926]','[162,539]',0,384)},
    [155,890],[194,814],
    [187,651],[138,567],[58,536],[25,523]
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
  patch('const W=1672,H=941,','const W=2312,H=1325,')
  patch("forge:[967,383,'right']", "forge:[2094,410,'back'],smith:[1982,507,'back']")
  patch(/forge:\[\[996,266\].*\]\],/,`smith:[[1854,420],[1869,378],[1980,326],[1994,323],[1996,348],[2033,358],[2060,427],[2015,462],[1965,492],[1880,482],[1849,452]],
  forge:[[1669,249],[1698,102],[1787,99],[1828,54],[1874,13],[1913,34],[1959,64],[2012,158],[2077,218],[2076,315],[2115,360],[2115,417],[2070,425],[2009,398],[1824,392],[1661,364]],`)
  patch("trade:[1028,633,'back']",`trade:[${1790-tradeX},${886-tradeY},'back']`)
  patch(/trade:\[\[970,430\].*\]\],/,`trade:${JSON.stringify(counter)},`)
  patch('function hit(x,y,hosts){',`const offsets={seeds:[0,384],trade:[${tradeX},${tradeY}],camp:[640,384],home:[640,0],river:[640,0]}
for(const [id,[dx,dy]] of Object.entries(offsets)){
  for(const p of [...areas[id],points[id]]){p[0]+=dx;p[1]+=dy}
}
function hit(x,y,hosts){`)
  patch("if(inside(areas.river,x,y))return 'river'",`if(inside(areas.smith,x,y))return 'smith'
  if(inside(areas.forge,x,y))return 'forge'
  if(inside(areas.river,x,y))return 'river'`)
  patch('const [original,people]=await Promise.all([load(\'plaza/plaza\')',"const [board,people]=await Promise.all([load('plaza/plaza')")
  patch("const [board,people]=await Promise.all([load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4)))])",`const [board,people,woodland,smithy,merchants]=await Promise.all([
    load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4))),
    load('estate/plains.webp',true).catch(()=>null),
    load(new URL('smithy.webp',location.href).href,true),
    load(new URL('vendors.png',location.href).href,true)
  ])`)
  patch('  // Never mutate the shared NPC catalogue.',`  const original=plazaGround(board,woodland,smithy)
  const square=createSquare({scene,BS,people,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})
  // Never mutate the shared NPC catalogue.`)
  patch('if(request===id)bg=image','if(request===id)bg=path?plazaGround(image,woodland,smithy):original')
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
  patch('if(player.y<336&&player.x>810&&player.x<1045)', 'if(player.y<336&&player.x>1450&&player.x<1685)')
  patch('if(player.y>876&&player.x>=548&&player.x<=900)', 'if(player.y>1260&&player.x>=850&&player.x<=1460)')
  patch('stop();player.face=spots[id][2];open(id)', "stop();if(id==='wish'||id==='discard')return square.inspect(id);player.face=spots[id][2];open(id)")
  patch('player.x>=839&&player.x<=1029','player.x>=1479&&player.x<=1669')
  patch('if(showHero)BS.follow(c,player,t,2*heroScale)\n    if(showHero)cast(state.hero,player.x,player.y,player.face,80*heroScale,player.walk,player.stride,true)',`square.draw(c,t,player,heroScale,view,cast,showHero,hover,state.night)`)
  patch('c.save();c.beginPath();c.moveTo(804,199)', 'c.save();c.translate(640,0);c.beginPath();c.moveTo(804,199)')
  patch('c.clip();restore(803,199,164,69)', 'c.clip();c.translate(-640,0);restore(1443,199,164,69)')
  patch('if(!ui.hidden){\n      const active=pending', 'square.afterLight(c,view,t,state.night)\n    if(!ui.hidden){\n      const active=pending')
  patch("const active=pending||hover||near",`const active=pending||hover||near
      speech({x:1970,y:424,size:42},active==='smith')`)
  patch('if(showHero&&player.y>80*heroScale+52)','if(showHero&&!square.speaking()&&player.y>80*heroScale+52)')
  patch(/    paintLocals\(c,t,cast,restore,state.hero[^\n]*/,`    forgeEmbers(c,t,reduced)
    drawMerchants(c,t,reduced,local,merchants,restore)`)
  patch('const hearths = [[1068,848,100,37],[1125,316,77,26]]','const hearths = [[1068,848,100,37]]')
  patch('[1100,380,129,58]','[1084,350,129,58]')
  patch('let warmth, spark, nightMap, tint;',`function relocate(x,y){
    // Move both hanging lights and their pools of light with the market.
    if(x>=900&&x<=1060&&y>=400&&y<=575)return [x+${tradeX},y+${tradeY}]
    return [x+(x>=740?640:0),y+(y>575?384:0)]
  }
  for(const a of [lanterns,hearths,candles,leaves,insects])for(const p of a){
    [p[0],p[1]]=relocate(p[0],p[1])
  }
  lanterns.push([843,243,88],[1328,243,88],[1747,329,120],[1845,281,49],[2126,336,59],[2030,377,54])
  insects.push([856,326],[1250,304],[1955,886],[871,1248],[1402,1223],[1028,252])
  let warmth, spark, nightMap, tint;`)
  patch('nightMap = layer(836,471); tint = layer(836,471);','nightMap = layer(1156,663); tint = layer(1156,663);')
  patch('0,0,1672,942','0,0,2312,1326')
  patch('0,0,1672,941','0,0,2312,1325')
  patch('tint,0,0,1672,941','tint,0,0,2312,1325')
  patch('soft(m,775,649,542','soft(m,1156,680,630')
  patch('for (const [x,y,w,h] of [[207','for (let [x,y,w,h] of [[207')
  patch('m.save(); m.translate(x,y);', '[x,y]=relocate(x,y)\n      m.save(); m.translate(x,y);')
  patch('water(ctx,t,night);','ctx.save();ctx.translate(640,0);water(ctx,t,night);ctx.restore();')
  patch("if(hit?.kind==='crossing'){stop();", "if(globalThis.BS?.visiting&&!s.indoor&&!['door','stairs','landing','ranch','farm'].includes(hit?.kind)){stop();return}\n    if(hit?.kind==='crossing'){stop();")
  return source
}
