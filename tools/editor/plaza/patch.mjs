// Ver.004 only. Reuse the released street walker, path solver, original residents
// and ambient effects. Pin every cut to its actual source so a rebuild fails loudly
// if the shared Ver.002 engine changes underneath this map.
export function extendPlaza(source){
  function patch(find,value){
    if(typeof find==='string'?!source.includes(find):!find.test(source)) throw Error('Market engine has changed: '+find)
    source=source.replace(find,()=>value)
  }
  // The old street outline is still exact around the original four districts.
  patch('const n=rim.length, eps=1e-7',`const east=640,south=384
  for(const [i,p] of rim.entries()){
    if(i>=22&&i<106)p[0]+=east
    if(i>=91&&i<130)p[1]+=south
  }
  rim.splice(87,5,[1930,647],[1870,724],[1895,831],[1864,914],[1890,956],[1867,1020],[1780,1044])
  rim.splice(19,3,[770,430],[840,381],[967,358],[1150,365],[1300,361])
  rim.splice(-2,2,[155,890],[194,814],[187,651],[138,567],[58,536],[25,523])
  const pool=Array.from({length:32},(_,i)=>[1156+238*Math.cos(i*Math.PI/16),680-132*Math.sin(i*Math.PI/16)])
  const n=rim.length, eps=1e-7`)
  patch('const edge=rim.map(([x,y],i)=>{\n    const [u,v]=rim[(i+1)%n]',`const edges=loop=>loop.map(([x,y],i)=>{
    const [u,v]=loop[(i+1)%loop.length]`)
  patch('  function can(x,y){\n    if(!Number.isFinite(x)',`  const edge=edges(rim).concat(edges(pool))
  function can(x,y){
    if(!Number.isFinite(x)`)
  patch('const graph=corners.map', 'corners.push(...pool)\n  const graph=corners.map')
  patch('const W=1672,H=941,','const W=2312,H=1325,')
  patch('function hit(x,y,hosts){',`const offsets={seeds:[0,384],trade:[640,0],forge:[640,0],camp:[640,384],home:[640,0],river:[640,0]}
for(const [id,[dx,dy]] of Object.entries(offsets)){
  for(const p of [...areas[id],points[id]]){p[0]+=dx;p[1]+=dy}
}
function hit(x,y,hosts){`)
  patch('const [original,people]=await Promise.all([load(\'plaza/plaza\')',"const [board,people]=await Promise.all([load('plaza/plaza')")
  patch('  // Never mutate the shared NPC catalogue.',`  const original=plazaGround(board)
  const square=createSquare({scene,BS,people,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})
  // Never mutate the shared NPC catalogue.`)
  patch('if(request===id)bg=image','if(request===id)bg=path?plazaGround(image):original')
  patch('if(!p.ambient)spots[id]=p.moved',`const shift=offsets[id]||[0,0]
      p.x+=shift[0];p.y+=shift[1]
      if(!p.ambient)spots[id]=p.moved`)
  patch("const caption=id=>id==='inn'?", "const caption=id=>id==='discard'?'Trash Bin':id==='wish'?'Wishing Pool':id.startsWith('player:')?'View character':id==='inn'?")
  patch('const target=(x,y)=>state.pet>=0&&beasts[state.pet]&&hypot(x-pet.x,y-pet.y+21)<24?\'camp\':hit(x,y,hosts)',`const target=(x,y)=>square.pick(x,y,player,heroScale)||hit(x,y,hosts)`)
  patch('const sx=Number.isFinite(spawn?.x)?spawn.x:756,sy=Number.isFinite(spawn?.y)?spawn.y:668',`const [sx,sy]=square.arrival(spawn)`)
  patch('const base=max(w/W,h/H)','const base=max(w/1672,h/941)')
  patch('function go(id){start(...spots[id].slice(0,2),id)}',`function go(id){
    if(id==='wish'||id==='discard'||id.startsWith('player:')){stop();square.inspect(id);return}
    start(...spots[id].slice(0,2),id)
  }`)
  patch('let d=hypot(player.x-1376,player.y-455)', 'if(square.nearBin(player))return "discard"\n    if(square.nextTo(player))return "wish"\n    let d=hypot(player.x-2016,player.y-455)')
  patch('if(player.y<336&&player.x>810&&player.x<1045)', 'if(player.y<336&&player.x>1450&&player.x<1685)')
  patch('if(player.y>876&&player.x>=548&&player.x<=900)', 'if(player.y>1260&&player.x>=850&&player.x<=1460)')
  patch('stop();player.face=spots[id][2];open(id)', "stop();if(id==='wish'||id==='discard')return square.inspect(id);player.face=spots[id][2];open(id)")
  patch('player.x>=839&&player.x<=1029','player.x>=1479&&player.x<=1669')
  patch('if(showHero)BS.follow(c,player,t,2*heroScale)\n    if(showHero)cast(state.hero,player.x,player.y,player.face,80*heroScale,player.walk,player.stride,true)',`square.draw(c,t,player,heroScale,view,cast,showHero,hover,state.night)`)
  patch('c.save();c.beginPath();c.moveTo(804,199)', 'c.save();c.translate(640,0);c.beginPath();c.moveTo(804,199)')
  patch('c.clip();restore(803,199,164,69)', 'c.clip();c.translate(-640,0);restore(1443,199,164,69)')
  patch('if(!ui.hidden){\n      const active=pending', 'square.afterLight(c,view,t,state.night)\n    if(!ui.hidden){\n      const active=pending')
  patch('if(showHero&&player.y>80*heroScale+52)','if(showHero&&!square.speaking()&&player.y>80*heroScale+52)')
  // Move the original hand animations and foreground occluders with the buildings.
  for(const [start,end,x,y] of [
    ['// A fruit seller','// Brasswork',0,384],['// Brasswork','// The overhanging',640,0],
    ['// The overhanging','// Camp musician',640,0],['// Camp musician','// A guide watches',640,384]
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
  patch('let warmth, spark, nightMap, tint;',`for(const a of [lanterns,hearths,candles,leaves,insects])for(const p of a){
    if(p[0]>=740)p[0]+=640
    if(p[1]>575)p[1]+=384
  }
  lanterns.push([929,250,88],[1324,250,88])
  let warmth, spark, nightMap, tint;`)
  patch('nightMap = layer(836,471); tint = layer(836,471);','nightMap = layer(1156,663); tint = layer(1156,663);')
  patch('0,0,1672,942','0,0,2312,1326')
  patch('0,0,1672,941','0,0,2312,1325')
  patch('tint,0,0,1672,941','tint,0,0,2312,1325')
  patch('soft(m,775,649,542','soft(m,1156,680,630')
  patch('for (const [x,y,w,h] of [[207','for (let [x,y,w,h] of [[207')
  patch('m.save(); m.translate(x,y);', 'if(x>=740)x+=640;if(y>575)y+=384\n      m.save(); m.translate(x,y);')
  patch('water(ctx,t,night);','ctx.save();ctx.translate(640,0);water(ctx,t,night);ctx.restore();')
  patch("if(hit?.kind==='crossing'){stop();", "if(globalThis.BS?.visiting&&!s.indoor&&!['door','stairs','landing','ranch','farm'].includes(hit?.kind)){stop();return}\n    if(hit?.kind==='crossing'){stop();")
  return source
}
