// Ver.004 only. Reuse the released street walker, path solver, original residents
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
  // The counter is a free-standing island now. Trace the canopy, left-hand
  // lantern and front crates in the original sprite's coordinates.
  const [tradeX,tradeY]=[605,182]
  const counter=[[900,463],[900,413],[943,397],[966,417],[985,423],
    [1055,385],[1207,431],[1272,470],[1272,569],[1204,606],
    [1153,628],[1103,628],[959,581],[918,561],[892,564],[870,556],[869,539],[919,510],[919,469]]
  patch(boundary,`const rim=[
    // Tavern porch and north tree line.
    ${district('[25,461]','[678,493]')},
    [770,430],[840,381],[967,358],[1150,365],[1300,361],
    // Farm gate, workshop steps and river crossing.
    ${district('[761,367]','[891,361]',640)},
    [1598,379],[1640,415],[1700,450],[1820,440],[1950,422],
    [1996,429],[2045,438],[2094,428],
    ${district('[1464,451]','[1359,554]',640)},
    // Leave a lane between the trading counter and the riverbank.
    [1960,610],[1944,675],[1921,754],[1936,816],[1912,906],[1890,956],[1867,1020],[1780,1044],
    ${district('[1032,682]','[1101,926]',640,384)},
    // South gardens leave a central exit and separate paths to both stalls.
    [1480,1310],[1468,1230],[1455,1160],[1380,1185],[1280,1250],[1249,1310],
    [951,1310],[922,1265],[884,1207],[845,1195],[805,1230],[775,1310],
    ${district('[457,926]','[162,539]',0,384)},
    [155,890],[179,877],[283,877],[335,866],[354,838],[322,783],[287,748],[195,740],
    [187,651],[138,567],[58,536],[25,523]
  ]
  // All islands have closed footprints. Use the same vertices
  // for footsteps, projection of taps and the visibility graph.
  const oval=(x,y,rx,ry,n)=>Array.from({length:n},(_,i)=>{
    const a=i*2*Math.PI/n
    return [x+rx*Math.cos(a),y-ry*Math.sin(a)]
  })
  const islands=[
    oval(1156,680,238,132,32),oval(640,825,144,58,24),oval(1490,966,141,54,24),
    [[585,1077],[599,1013],[641,986],[766,1010],[785,1106],[731,1141],[608,1115]],
    ${JSON.stringify(counter.map(([x,y])=>[x+tradeX,y+tradeY]))}
  ]`)
  patch('const edge=rim.map(([x,y],i)=>{\n    const [u,v]=rim[(i+1)%n]',`const edges=loop=>loop.map(([x,y],i)=>{
    const [u,v]=loop[(i+1)%loop.length]`)
  patch('  function can(x,y){\n    if(!Number.isFinite(x)',`  const edge=edges(rim).concat(islands.flatMap(edges))
  function can(x,y){
    if(!Number.isFinite(x)`)
  patch('const graph=corners.map', 'for(const loop of islands)corners.push(...loop)\n  const graph=corners.map')
  patch('const W=1672,H=941,','const W=2312,H=1325,')
  patch("const points={", "const points={herbs:[244,901,'back'],baker:[672,1154,'back'],")
  patch("const areas={", `const areas={
  herbs:[[132,730],[240,640],[344,715],[351,847],[327,866],[148,865]],
  baker:[[573,956],[734,924],[775,962],[788,1118],[727,1142],[594,1114]],`)
  patch("forge:[967,383,'right']", "forge:[2045,441,'back']")
  patch(/forge:\[\[996,266\].*\]\],/,'forge:[[1640,240],[1715,129],[1785,35],[1900,30],[2040,84],[2100,183],[2100,398],[2094,438],[1996,438],[1996,414],[1820,424],[1700,410],[1640,380]],')
  patch("trade:[1028,633,'back']",`trade:[${1660-tradeX},${830-tradeY},'back']`)
  patch(/trade:\[\[970,430\].*\]\],/,`trade:${JSON.stringify(counter)},`)
  patch('function hit(x,y,hosts){',`const offsets={seeds:[0,384],trade:[${tradeX},${tradeY}],camp:[640,384],home:[640,0],river:[640,0]}
for(const [id,[dx,dy]] of Object.entries(offsets)){
  for(const p of [...areas[id],points[id]]){p[0]+=dx;p[1]+=dy}
}
function hit(x,y,hosts){`)
  patch("if(inside(areas.river,x,y))return 'river'",`if(x>=1996&&x<=2094&&y>=381&&y<=438)return 'forge'
  if(inside(areas.herbs,x,y))return 'herbs'
  if(inside(areas.baker,x,y))return 'baker'
  if(inside(areas.river,x,y))return 'river'`)
  patch("p.hidden=id==='home'||!residentVisible(id,studio)","p.hidden=id==='home'||id==='forge'||!residentVisible(id,studio)")
  patch('const [original,people]=await Promise.all([load(\'plaza/plaza\')',"const [board,people]=await Promise.all([load('plaza/plaza')")
  patch("const [board,people]=await Promise.all([load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4)))])",`const [board,people,woodland]=await Promise.all([
    load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4))),
    load('estate/plains.webp',true).catch(()=>null)
  ])`)
  patch('  // Never mutate the shared NPC catalogue.',`  const original=plazaGround(board,woodland)
  const square=createSquare({scene,BS,people,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})
  // Never mutate the shared NPC catalogue.`)
  patch('if(request===id)bg=image','if(request===id)bg=path?plazaGround(image,woodland):original')
  patch('if(!p.ambient)spots[id]=p.moved',`const shift=offsets[id]||[0,0]
      p.x+=shift[0];p.y+=shift[1]
      if(!p.ambient)spots[id]=p.moved`)
  patch("const caption=id=>id==='inn'?", "const caption=id=>id==='discard'?'Trash Bin':id==='wish'?'Wishing Pool':id.startsWith('player:')?'View character':id==='inn'||id==='forge'?")
  patch('const target=(x,y)=>state.pet>=0&&beasts[state.pet]&&hypot(x-pet.x,y-pet.y+21)<24?\'camp\':hit(x,y,hosts)',`const target=(x,y)=>square.pick(x,y,player,heroScale)||hit(x,y,hosts)`)
  patch('const sx=Number.isFinite(spawn?.x)?spawn.x:756,sy=Number.isFinite(spawn?.y)?spawn.y:668',`const [sx,sy]=square.arrival(spawn)`)
  patch('const base=max(w/W,h/H)','const base=max(w/1672,h/941)')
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
  patch('if(showHero)BS.follow(c,player,t,2*heroScale)\n    if(showHero)cast(state.hero,player.x,player.y,player.face,80*heroScale,player.walk,player.stride,true)',`square.draw(c,t,player,heroScale,view,cast,showHero,hover,state.night,bg.foreground)`)
  patch('c.save();c.beginPath();c.moveTo(804,199)', 'c.save();c.translate(640,0);c.beginPath();c.moveTo(804,199)')
  patch('c.clip();restore(803,199,164,69)', 'c.clip();c.translate(-640,0);restore(1443,199,164,69)')
  patch('if(!ui.hidden){\n      const active=pending', 'square.afterLight(c,view,t,state.night)\n    if(!ui.hidden){\n      const active=pending')
  patch("const active=pending||hover||near",`const active=pending||hover||near
      for(const {vendor} of bg.foreground)if(vendor){
        speech({x:vendor.u,y:vendor.v,size:54},vendor.key===active)
      }`)
  patch('if(showHero&&player.y>80*heroScale+52)','if(showHero&&!square.speaking()&&player.y>80*heroScale+52)')
  // The smith works inside. Never draw an extra body or hammer at the gate.
  patch(/\/\/ Brasswork[\s\S]*?(?=\/\/ The overhanging)/,'')
  // Move the original hand animations and foreground occluders with the buildings.
  for(const [start,end,x,y] of [
    ['// A fruit seller','// The overhanging',0,384],
    ['// The overhanging','// Camp musician',tradeX,tradeY],['// Camp musician','// A guide watches',640,384]
  ]){
    const a=source.indexOf(start),b=source.indexOf(end,a)
    if(a<0||b<0)throw Error('Resident layer missing')
    const part=source.slice(a,b).replace(/resident\(hosts\.(\w+),/g,'resident(lower(hosts.$1),')
    source=source.slice(0,a)+`{c.save();c.translate(${x},${y})
    const lower=p=>({...p,x:p.x-${x},y:p.y-${y}})
    const restore=(u,v,w,h)=>{if(!customBackground)restorePiece(u+${x},v+${y},w,h,u,v)}
    `+part+'c.restore()}\n  '+source.slice(b)
  }
  patch('const resident=({actor,x,y,size,hidden,custom}', 'const restorePiece=restore\n  const resident=({actor,x,y,size,hidden,custom}')
  patch('const restore=(x,y,w,h)=>{if(bg===original)c.drawImage(bg,x,y,w,h,x,y,w,h)}','const restore=(x,y,w,h,u=x,v=y)=>{if(bg===original)c.drawImage(bg,x,y,w,h,u,v,w,h)}')
  patch('const hearths = [[1068,848,100,37],[1125,316,77,26]]','const hearths = [[1068,848,100,37]]')
  patch('[1100,380,129,58]','[1084,350,129,58]')
  patch('    paintLocals(c,t,cast,restore,state.hero','    forgeEmbers(c,t,reduced)\n    paintLocals(c,t,cast,restore,state.hero')
  patch('let warmth, spark, nightMap, tint;',`function relocate(x,y){
    // Move both hanging lights and their pools of light with the market.
    if(x>=900&&x<=1060&&y>=400&&y<=575)return [x+${tradeX},y+${tradeY}]
    return [x+(x>=740?640:0),y+(y>575?384:0)]
  }
  for(const a of [lanterns,hearths,candles,leaves,insects])for(const p of a){
    [p[0],p[1]]=relocate(p[0],p[1])
  }
  lanterns.push([929,250,88],[1324,250,88],[518,735,84],[1611,876,84],[184,766,73],[752,1040,69],[1724,339,126])
  insects.push([584,812],[719,832],[1423,973],[1586,949],[871,1248],[1402,1223],[1028,252])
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
