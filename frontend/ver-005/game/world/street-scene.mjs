// The street keeps its original ground and each prop's original silhouette.
// Only swap display canvases, once per season, before the first outdoor draw.
// In particular, do not recolor the completed street or change its hit masks.
export function streetCanopies(surface,layers,readable,world){
  // The smaller 'tree' is evergreen. Oaks sharing an atlas orientation
  // also share the same canvas, including after a season change.
  const oaks=new Map()
  for(const {s,lot} of layers){
    if(s.kind!=='oak')continue
    if(!oaks.has(lot.canvas))oaks.set(lot.canvas,[])
    oaks.get(lot.canvas).push(lot)
  }
  let season=1,ground=surface
  return function seasonalSurface(){
    const next=world?.season?.()??1
    if(next===season)return ground
    const tint=(source,kind)=>next===1?source:world.foliage(source,kind,next)
    if(readable)ground=tint(surface,'plaza')
    for(const [source,lots] of oaks){
      const canvas=tint(source,'tree')
      for(const lot of lots)lot.canvas=canvas
    }
    season=next
    return ground
  }
}

export async function renderRiverStreet(draft){
  // Validate the complete Editor snapshot before deriving paths, doorways,
  // lights and meshes. A damaged draft cannot partially override the street.
  function install(doc){
    if(doc?.version!==2)invalidPlan()
    parsePlan(doc).forEach((p,i)=>Object.assign(sites[i],p))
    scenery.splice(0,scenery.length,...readScenery(doc.scenery))
    applyPaving(doc.paving)
    syncObstacles()
    facades.sort((a,b)=>a.y-b.y||a.index-b.index)
  }
  let preview=false
  if(draft){
    try{
      install(draft)
      preview=!sceneryIssue()&&!layoutIssue()
    }catch{ /* Fall back to the packaged plan below. */ }
  }
  if(!preview)install(plan)

  // The frame has an opaque origin. Request readable woodland anonymously.
  // A mirror without CORS still gets the original ground and seasonal trees
  // from the inline atlas. The bridge rail never needs pixel access.
  let readable=false
  await Promise.all(Object.entries({ground:'ground.webp',rail:'rail.png',scenery:atlasURI}).map(async ([key,url])=>{
    if(key==='ground'){
      const ground=new Image()
      ground.crossOrigin='anonymous'
      ground.src=url
      try{
        await ground.decode()
        textures.ground=ground
        readable=true
        return
      }catch{ /* retry as display-only below */ }
    }
    const img=new Image()
    img.src=url
    await img.decode()
    textures[key]=img
  }))
  pave()
  textures.ground=null

  // An off-bank destination makes Studio's solver visit the whole connected
  // component. Retain its coastline, not the mutable BFS workspace. Movement
  // and spawn projections can then snap without a new path search every frame.
  route(plazaEntry,[0,0])
  const grid=navigationMask(null),reachable=Uint8Array.from(grid.from,k=>k>=0)
  const shore=[]
  for(let k=0;k<reachable.length;k++)if(reachable[k]&&grid.edges[k])shore.push(grid.point(k))
  function clear(x,y,u,v){
    return walkable(x,y)&&walkable(u,v)&&visibleStep([x,y],[u,v])
  }
  function nearest(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y))return [...plazaEntry]
    if(walkable(x,y)){
      const i=Math.round((x-grid.ax)/grid.pitch),j=Math.round((y-grid.ay)/grid.pitch)
      for(let r=0;r<=2;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue
        const k=i+dx+(j+dy)*grid.cols
        if(reachable[k]&&visibleStep([x,y],grid.point(k)))return [x,y]
      }
    }
    let start=plazaEntry,best=Infinity
    for(const p of shore){
      const d=(p[0]-x)**2+(p[1]-y)**2
      if(d<best){best=d;start=p}
    }
    // Approach the actual edge of the ellipse, angled wall or riverbank.
    // Do not jump past a thin fence into an isolated pocket on its far side.
    const [a,b]=start
    let lo=0,hi=1
    for(let i=0;i<12;i++){
      const t=(lo+hi)/2
      if(clear(a,b,a+(x-a)*t,b+(y-b)*t))lo=t
      else hi=t
    }
    return [a+(x-a)*lo,b+(y-b)*lo]
  }

  const bulbs=[]
  for(const s of sites){
    const v=renderSite(s,'outside',cameraTurn(s),{world:true})
    const {canvas,w,h,depth}=v,left=s.x-v.ox,top=s.y-v.oy
    const lot={canvas,w,h,depth,left,top}
    lots.set(s,lot)
    for(const [x,y,z,r,p] of v.lights){
      const [u,t,d]=v.V([x,y,z])
      if(propAt(lot,u+left,t+top)>d+r*.55)continue
      bulbs.push([u+left,t+top,Math.min(125,r*s.scale*1.64),'rgba(255,156,66,'+Math.min(.65,p*.5)+')'])
    }
    const [u,t]=door(s)
    bulbs.push([u,t-21,98,'#ffbd5f67'])
  }
  lastExterior=null
  for(const s of scenery)if(s.kind==='lamp')bulbs.push([s.x+(s.face?-30:30),s.y-74,116,'#ffb942b0'])
  bulbs.push([2078,610,92,'#ffb94294'],[2429,615,92,'#ffb94294'])
  const fountain=scenery.find(s=>s.kind==='pool')
  const layers=orderedPlaza().map(s=>{
    if(!s.kind)return {s,lot:lots.get(s)}
    const {canvas,w,h,ox,oy}=featureArt(s)
    return {s,lot:{canvas,w,h,left:s.x-ox,top:s.y-oy}}
  })
  const seasonalSurface=streetCanopies(surface,layers,readable,globalThis.BS)
  seasonalSurface()
  const targets=layers.filter(({s})=>!s.kind||singletons.includes(s.kind)).reverse()
  function pick(x,y){
    for(const {s,lot} of targets){
      if(s.kind?onFeature(s,x,y):propAt(lot,x,y)>-900)return s
    }
  }

  // Match Studio's depth test at the native two-world-pixel sprite pitch.
  // Destination-out works on opaque-origin avatar sheets without reading them
  // back. Draw a masked actor only once so animations advance exactly once.
  const sprite=makeCanvas(160,160),ink=sprite.getContext('2d')
  function drawActor(c,item,draw){
    const {actor,occluders,left,top,right,bottom}=item
    if(!occluders.length)return draw(actor,c)
    const w=right-left,h=bottom-top
    if(w>sprite.width)sprite.width=w
    if(h>sprite.height)sprite.height=h
    ink.save()
    ink.clearRect(0,0,w,h)
    ink.translate(-left,-top)
    ink.imageSmoothingEnabled=false
    draw(actor,ink)
    ink.restore()
    ink.save()
    ink.beginPath()
    for(let y=top;y<bottom;y+=2){
      let start=null
      for(let x=left;x<right;x+=2){
        let covered=false
        for(const {s,lot,z} of occluders){
          if(s.kind?onFeature(s,x+1,y+1):propAt(lot,x+1,y+1)>z+(actor.y-y-1)/(Math.sqrt(3)*s.scale)+4){
            covered=true
            break
          }
        }
        if(covered&&start===null)start=x
        if(!covered&&start!==null){ink.rect(start-left,y-top,x-start,2);start=null}
      }
      if(start!==null)ink.rect(start-left,y-top,right-start,2)
    }
    ink.globalCompositeOperation='destination-out'
    ink.fillStyle='#000'
    ink.globalAlpha=.75
    ink.fill()
    ink.restore()
    c.drawImage(sprite,0,0,w,h,left,top,w,h)
  }
  function paint(c,time,actors,draw,hover,figure,art,night=0){
    c.save()
    c.imageSmoothingEnabled=false
    plazaRipples(c,time,night)
    const frame=c.getTransform?.()
    const people=actors.map(actor=>{
      // Vendors use 80 × 72 cells at size / 64. Allow for their full sleeves.
      const {x,y,size=80}=actor,r=Math.ceil(size*(actor.row==null&&!actor.smith?.5:.625))+2
      const u=Math.round(x),v=Math.round(y)
      return {actor,left:u-r,right:u+r,top:v-2*r,bottom:v+12,occluders:[]}
    })
    for(const {s,lot} of layers){
      const {left,top,w,h,canvas}=lot
      if(frame&&frame.a>0&&frame.d>0&&!frame.b&&!frame.c&&(
        (left+w)*frame.a+frame.e<0||left*frame.a+frame.e>c.canvas.width||
        (top+h)*frame.d+frame.f<0||top*frame.d+frame.f>c.canvas.height))continue
      let fade=false
      for(const p of people){
        if(p.right<=left||p.bottom<=top||p.left>=left+w||p.top>=top+h)continue
        const {x,y,size=80,row}=p.actor
        if(s.kind&&y>=s.y)continue
        const z=s.kind?0:(y-s.y)*Math.sqrt(3)/s.scale
        p.occluders.push({s,lot,z})
        if(row==null&&!p.actor.smith&&(s.kind?onFeature(s,x,y-size*.44):propAt(lot,x,y-size*.39)>z+12))fade=true
      }
      c.globalAlpha=fade?(s.kind?.55:.49):1
      if(s===fountain){
        c.save()
        c.translate(s.x-1156,s.y-680)
        pool.paint(c,time,figure,art)
        if(hover===s){
          c.globalAlpha=.19
          c.globalCompositeOperation='screen'
          pool.paint(c,time,figure,art)
        }
        c.restore()
      }else c.drawImage(canvas,left,top)
      if(hover===s&&s!==fountain){
        c.save()
        c.globalAlpha=.19
        c.globalCompositeOperation='screen'
        c.drawImage(canvas,left,top)
        c.restore()
      }
    }
    c.globalAlpha=1
    for(const p of people)drawActor(c,p,draw)
    c.drawImage(textures.rail,2010,575)
    c.restore()
  }
  function lights(c,time,night){
    c.save()
    if(night>0){
      c.globalAlpha=night
      c.globalCompositeOperation='screen'
      for(const bulb of bulbs)glowSpot(c,...bulb)
    }
    c.translate(fountain.x-1156,fountain.y-680)
    pool.lights(c,time,night)
    c.restore()
  }
  return {surface,seasonalSurface,bounds,sites,scenery,door,street,can:walkable,clear,preview,
    smithPoint:smithClerkPoint,paintSmith:paintSmithClerk,
    route:(x,y,u,v)=>route([x,y],[u,v]),nearest,pick,paint,lights}
}
