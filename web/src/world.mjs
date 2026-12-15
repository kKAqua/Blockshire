// Rendering and local movement only. Every game object is derived from the
// current confirmed snapshot. No action here sends a transaction or advances time.
const W = 1280, H = 720
const gold = '#ffdc79', ink = '#182e27', ivory = '#fff9cf'
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
const dist = ([x,y], [u,v]) => Math.hypot(x-u, y-v)
const isId = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
const inRect = (x,y,[u,v,w,h],d=0) => x>=u-d && y>=v-d && x<=u+w+d && y<=v+h+d
const inBox = (x,y,[u,v,r,b],d=0) => x>=u-d && y>=v-d && x<=r+d && y<=b+d

// Walkable regions match the art pack's 800 × 450 design coordinates.
// Ranch and interior walkable areas are already part of the manifest.
const grass = [[51,191],[88,148],[137,143],[140,136],[183,136],[185,144],[245,144],[253,105],[395,99],[570,94],[610,135],[615,217],[705,217],[722,210],[785,217],[785,235],[703,235],[615,235],[589,345],[535,380],[397,395],[287,404],[124,373],[117,326],[94,274],[110,239],[117,207],[58,206]]
const sand = [[79,164],[85,142],[147,141],[151,125],[177,125],[181,142],[229,140],[255,101],[391,90],[458,104],[528,94],[535,112],[580,151],[557,198],[592,220],[668,220],[668,235],[589,235],[540,283],[551,305],[507,366],[399,379],[251,407],[194,371],[110,364],[120,319],[86,308],[64,278],[89,247],[81,227],[124,216],[115,183]]
const clearings = [
  [[53,257],[122,166],[242,109],[375,134],[548,126],[625,96],[700,165],[743,249],[694,335],[596,397],[413,430],[163,393],[103,317]],
  [[91,164],[226,91],[406,105],[569,93],[627,149],[718,176],[681,282],[576,396],[233,416],[111,336]],
  [[92,186],[198,116],[410,134],[580,109],[703,172],[727,270],[650,343],[511,421],[267,413],[127,352]]
]
const beds = Array.from({length:9}, (_,i) => [612+143*(i%3), 402+99*Math.floor(i/3)])
const enclosureScale = [88,154,123,115,90,71,128,160,119,161,136]
const animalFeet = [144,131,133,128,137,138,137,126,144,128,144]

function inside(x, y, polygon) {
  let yes=false
  for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const [a,b]=polygon[i], [u,v]=polygon[j]
    if ((b>y)!==(v>y) && x<(u-a)*(y-b)/(v-b)+a) yes=!yes
  }
  return yes
}

// Ten-pixel navigation grid. Snap blocked targets to the nearest reachable
// tile, never teleport across furniture or cut a diagonal between fences.
function navigatorFor([w,h], free) {
  const cols=Math.ceil(w/10), count=cols*Math.ceil(h/10)
  const point = i => [i%cols*10, Math.floor(i/cols)*10]
  const walk = Uint8Array.from({length:count}, (_,i)=>free(...point(i)) ? 1 : 0)
  return (start, target)=>{
    const origin=Math.round(start[1]/10)*cols+Math.round(start[0]/10)
    const queue=[origin], from=new Int32Array(count).fill(-1)
    from[origin]=origin
    let best=origin, score=Infinity
    for (let k=0;k<queue.length;k++) {
      const n=queue[k], d=dist(point(n),target)
      if (d<score) { best=n; score=d; if (d<=7.1) break }
      for (const a of [-1,0,1]) for (const b of [-cols,0,cols]) {
        const j=n+a+b
        if (!walk[j] || from[j]!==-1 || (a&&b&&(!walk[n+a]||!walk[n+b]))) continue
        from[j]=n
        queue.push(j)
      }
    }
    const path=[]
    for (let n=best;n!==origin;n=from[n]) path.push(point(n))
    // Omit redundant waypoints on straight runs.
    return path.reverse().filter(([x,y],i,a)=>!i || i===a.length-1 ||
      x*2!==a[i-1][0]+a[i+1][0] || y*2!==a[i-1][1]+a[i+1][1])
  }
}

export function createWorld(canvas, art, onPick=()=>{}) {
  canvas.width=W
  canvas.height=H
  canvas.tabIndex=0
  if (!canvas.hasAttribute('aria-label')) canvas.setAttribute('aria-label','领地地图。点击移动，方向键行走，数字键选地块或栏位，E 互动。')
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingEnabled=false
  const images=new Map(), held=new Set()
  const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const stop=new AbortController()
  let scene=null, map=null, house=null, room=null, area='', size, camera, actor
  let facing='front', walking=false, stride=0, route=[], pathfind=null, pointer=null
  let frame=null, last=0, time=0, signature='', broken=false

  function bitmap(ref) {
    const {url}=typeof ref==='string'?art.get(ref):ref
    if (!images.has(url)) {
      const img=new Image()
      img.onerror=()=>{if (images.has(url)) broken=true}
      img.src=url
      images.set(url,img)
    }
    const img=images.get(url)
    return img.complete&&img.naturalWidth?img:null
  }
  function draw(ref,x,y,w,h=w,flip=false) {
    const img=bitmap(ref)
    if (!img) return
    if (flip) { ctx.save(); ctx.translate(Math.round(x+w),Math.round(y)); ctx.scale(-1,1); ctx.drawImage(img,0,0,w,h); ctx.restore() }
    else ctx.drawImage(img,Math.round(x),Math.round(y),w,h)
  }
  function fill(x,y,w,h,color) {
    ctx.fillStyle=color
    ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  function plate(x,y,w,h,color,r=4) {
    fill(x+r,y,w-2*r,h,color)
    fill(x,y+r,w,h-2*r,color)
  }
  function oval(x,y,w,h,color) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.ellipse(x,y,w,h,0,0,Math.PI*2)
    ctx.fill()
  }
  function glow(x,y,r,c) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,c+'aa')
    g.addColorStop(1,c+'00')
    fill(x-r,y-r,2*r,2*r,g)
  }
  function glint(x,y,r,c=ivory) {
    fill(x-r,y-1,2*r,3,c)
    fill(x-1,y-r,3,2*r,c)
    fill(x-2,y-2,5,5,'#fff')
  }
  function label(x,y,text,accent=false) {
    ctx.font='bold 21px system-ui, sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    const w=Math.ceil(ctx.measureText(text).width/2)+15
    plate(x-w-2,y-20,w*2+4,42,'#121f20a0')
    plate(x-w,y-19,w*2,38,accent?gold:ink)
    plate(x-w+2,y-17,w*2-4,34,accent?gold:'#203e34')
    ctx.fillStyle=accent?ink:ivory
    ctx.fillText(text,Math.round(x),Math.round(y)+1)
  }
  function corners(x,y,w,h) {
    for (const sx of [-1,1]) for (const sy of [-1,1]) {
      const u=x+w*sx/2, v=y+h*sy/2
      fill(u-3,v+sy*3,7,-sy*24,ink)
      fill(u+sx*3,v-3,-sx*24,7,ink)
      fill(u-2,v+sy*2,5,-sy*22,ivory)
      fill(u+sx*2,v-2,-sx*22,5,ivory)
    }
  }
  function arrow(x,y) {
    y+=Math.round(Math.sin(time*4)*4)
    for (const border of [3,0]) for (let i=0;i<5;i++) {
      const w=16-i*3+border
      fill(x-w,y+i*4-border,w*2,4+2*border,border?ink:i===0?ivory:gold)
    }
  }

  function walkable(x,y) {
    if (room) return inRect(x,y,room.bounds)&&!room.obstacles.some(b=>inRect(x,y,b))
    if (area==='ranch') return map.land.some(b=>inBox(x,y,b))&&!map.pens.some(b=>inBox(x,y,b,11))
    if (area==='farm' && house) {
      if (inRect(x,y,house.collision,7)) return false
      if (Math.abs(x-house.door[0])<=34 && y>=house.door[1] && y<=house.door[1]+48) return true
    }
    const poly=area==='farm'?(map.climate===2?sand:grass):clearings[map.climate-1]
    return inside(x/2-5,y/2,poly) && inside(x/2+5,y/2,poly)
  }
  function follow() {
    camera=size.map((bound,i)=>{
      const width=i?H:W
      if (bound<=width) return Math.round((bound-width)/2)
      return Math.round(clamp(actor[i]-width/2-(i?38:0),0,bound-width))
    })
  }
  function place(where) {
    area=where
    room=where==='indoor'?house.room:null
    size=room?.world ?? (where==='ranch'?map.world:[1600,900])
    actor=room?[...room.spawn]:where==='ranch'?[...map.gates[1]]:where==='scout'?[670,482]:[454,344]
    facing=room?'back':'front'
    pathfind=null
    route=[]
    held.clear()
    pointer=null
    stride=0
    walking=false
    follow()
  }
  function enterHouse() {
    if (!scene || !house || area!=='farm') return false
    place('indoor')
    onPick('indoor',true)
    return true
  }
  function exitHouse() {
    if (!scene || !room) return false
    place('farm')
    actor=[house.door[0],house.door[1]+32]
    follow()
    onPick('indoor',false)
    return true
  }
  function moveTo(target) {
    if (!isId(scene.equipment.character,0,12)) return
    pathfind ??= navigatorFor(size,walkable)
    route=pathfind(actor,target)
  }
  function move(dt) {
    const down=(a,b)=>Number(held.has(a)||held.has(b))
    const dx=down('d','arrowright')-down('a','arrowleft')
    const dy=down('s','arrowdown')-down('w','arrowup')
    if (dx||dy) route=[]
    let budget=dt*(held.has('shift')?402:265)
    walking=false
    if (!isId(scene.equipment.character,0,12)) return
    while (budget>0.01) {
      const [x,y]=actor
      const u=route.length?route[0][0]-x:dx, v=route.length?route[0][1]-y:dy
      const length=Math.hypot(u,v)
      if (length<0.01) { if(route.length) {route.shift(); continue} break }
      const step=Math.min(3,budget,route.length?length:Infinity)
      budget-=step
      const a=u*step/length, b=v*step/length
      facing=Math.abs(u)>Math.abs(v)+0.001?(u>0?'right':'left'):(v>0?'front':'back')
      if (walkable(x+a,y+b)) actor=[x+a,y+b]
      else if (a&&walkable(x+a,y)) actor=[x+a,y]
      else if (b&&walkable(x,y+b)) actor=[x,y+b]
      else {route=[];break}
      stride+=dist([x,y],actor)
      walking=true
      if (route.length&&dist(route[0],actor)<0.01) route.shift()
    }
    follow()
  }
  function hero() {
    const id=scene.equipment.character
    if (!isId(id,0,12)) return
    const [x,y]=actor.map(Math.round)
    const side=facing==='left'||facing==='right'
    const img=bitmap('character.'+id+'.'+facing)
    if (!img) return
    const step=walking&&!motion?.matches?[0,1,0,-1][Math.floor(stride/15)%4]:0
    oval(x,y,24,7,'#23173568')
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(facing==='left'?-2:2,2)
    if (!step) ctx.drawImage(img,-20,-40,40,40)
    else {
      const shoe=(left,width,dx,dy)=>ctx.drawImage(img,left,35,width,5,left-20+dx,-5+dy,width,5)
      if (side) { shoe(0,40,-3*step,-1); shoe(0,40,3*step,0) }
      else { shoe(0,20,0,step>0?-2:0); shoe(20,20,0,step<0?-2:0) }
      ctx.drawImage(img,0,0,40,36,-20,-41,40,36)
    }
    ctx.restore()
  }

  function plot([x,y],i) {
    const bed=scene.data?.plots?.[i]
    if (!bed) return
    const wet=bed.watered
    plate(x-67,y-43,134,91,'#311c2266',9)
    plate(x-65,y-42,130,85,'#603419',7)
    plate(x-62,y-39,124,77,wet?'#bf8654':'#f4b46d',6)
    plate(x-59,y-35,118,70,wet?'#643721':'#8e4829',6)
    for (let j=0;j<4;j++) {
      const v=y-30+j*16
      plate(x-55,v,110,10,wet?'#915438':'#c67740',3)
      for (let k=0;k<6;k++) fill(x-51+(k*31+j*19+i*7)%99,v+(k%3),6,4,wet?'#aa6e48':'#df9651')
    }
    if (!bed.empty && isId(bed.crop,0,15)) {
      const progress=clamp(Number(bed.progress)||0,0,1)
      for (const k of [-1,0,1]) {
        const a=x+35*k,b=y+(k?14:-4)
        const h=bed.mature?45:18+Math.round(21*progress)
        oval(a,b,16,5,'#411c29a0')
        draw(bed.mature?'nft.item.'+(4000+bed.crop):'item.sprout',a-h/2,b-h+4,h)
      }
      if (!bed.mature) {
        plate(x-38,y+23,76,8,ink,2)
        fill(x-36,y+25,72*progress,4,'#9ede72')
      } else glint(x+42,y-34,7+Math.sin(time*4+i)*2,gold)
      if (bed.fertilized) draw('item.fertilizer',x-60,y+9,24)
      if (wet) draw('item.watering-can',x+37,y+9,24)
    }
    if (bed.empty) {
      ctx.fillStyle='#fff4bdb8'
      ctx.font='bold 24px monospace'
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      ctx.fillText(String(i+1),x,y)
    }
    if (i===scene.plot || pointer?.plot===i) corners(x,y,138,92)
  }
  function farm() {
    if (house) {
      const [a,b,w,h]=house.collision
      oval(a+w/2,b+h-6,w*0.52,20,'#27152e55')
      draw(house.exterior,...house.rect)
      const [x,y]=house.door
      if (pointer?.door || dist(actor,house.door)<100) label(x,y-65,'进入房屋',true)
      else arrow(x,y-30)
    }
    beds.forEach(plot)
    marker()
    hero()
    const i=pointer?.plot
    if (isId(i,0,8)) {
      const bed=scene.data?.plots?.[i]
      if (bed) label(beds[i][0],beds[i][1]-71,'#'+(i+1)+'  '+(bed.empty?'空地':bed.name+(bed.mature?' · 可采摘':'')),true)
    }
  }
  function ranch() {
    map.pens.forEach(([l,a,r,b],i)=>{
      const pen=scene.data?.pens?.[i]
      if (!pen) return
      const selected=scene.pen===i, x=(l+r)/2
      let state='空栏'
      if (pen.occupied&&isId(pen.animal,0,10)) {
        const id=pen.animal
        const size=enclosureScale[id], phase=time*0.61+i*2
        const u=x+Math.sin(phase)*40, v=b-57+Math.cos(phase*1.5)*12
        const airborne=id===5?17:0
        oval(u,v,size*0.30,7,'#23162c55')
        draw('nft.item.'+(5000+id), u-size/2, v-size*animalFeet[id]/160-airborne-4*Math.abs(Math.sin(phase*5)),size,size,Math.cos(phase)>0)
        state=!pen.ready?'待投喂':pen.ready<=scene.block?'可收取':'生产中'
      }
      label(x,a-24,(i+1)+' · '+state,selected)
      if (selected) arrow(x,b-20)
      if (pointer?.pen===i) corners(x,(a+b)/2,r-l,b-a)
    })
    marker()
    hero()
  }
  function scout() {
    const e=scene.data?.encounter
    const x=984+Math.sin(time*0.8)*50, y=414+Math.cos(time*0.65)*17
    if (e?.stage===1) {
      for (let i=0;i<6;i++) glint(x+Math.cos(i+time)*48,y+Math.sin(i+time)*21,5,gold)
    } else if (e?.stage>=2&&e.stage<=4&&isId(e.species,1,15)) {
      const tier=(e.species-1)%5, h=[84,84,96,108,120][tier]
      const color=['#cff89a','#80e1ff','#d9abff','#ffa66c','#ffdc70'][tier]
      glow(x,y-h/2,h,color)
      oval(x,y,h*0.35,9,'#1a102473')
      draw('monster.'+(e.species-1)+'.front',x-h/2,y-h-Math.round(Math.sin(time*3)*4),h)
      for (let i=0;i<5;i++) glint(x+Math.cos(i*3+time)*71,y-54+Math.sin(i*5+time)*47,4,color)
      const expired=e.stage===2&&e.deadline&&e.deadline<=scene.block
      label(x,y-h-35,expired?'已过期':e.stage===4?'待领取':e.stage===3?'投喂中':'野生访客',e.stage===4)
    }
    const companions=(scene.data?.pets??[]).filter(p=>isId(p.species,1,15)).slice(0,3)
    companions.forEach((p,i)=>{
      const u=actor[0]+[-62,62,0][i], v=actor[1]+[18,18,52][i]
      if (!walkable(u,v)) return
      oval(u,v,17,5,'#261c3177')
      draw('monster.'+(p.species-1)+'.front',u-26,v-52+Math.sin(time*3+i)*3,52)
    })
    marker()
    hero()
  }
  function interior() {
    const [x,y,w,h]=room.threshold
    fill(x,y,w,h,'#361f21')
    for (let i=0;i<h;i+=15) {
      fill(x+3,y+i,w-6,12,'#885033')
      fill(x+3,y+i,w-6,3,'#ca8545')
    }
    for (const [u,v,r,color] of room.lights) {
      ctx.globalAlpha=0.58+Math.sin(time*4+u)*0.1
      glow(u,v,r,color)
    }
    ctx.globalAlpha=1
    marker()
    hero()
    arrow(room.exit[0],room.exit[1]-20)
    if (pointer?.exit) label(room.exit[0],room.exit[1]-65,'返回农场',true)
  }
  function marker() {
    const point=route.at(-1)
    if (!point) return
    oval(...point,16,7,'#14322d84')
    glint(...point,11)
  }
  function weather() {
    const snow=map.climate===3, grove=map.climate===1
    if (!snow && area!=='scout' && area!=='farm') return
    for (let i=0;i<(snow?86:33);i++) {
      const speed=0.5+(i%7)*0.11
      const x=(i*227+Math.sin(time*speed+i)*40+(snow?-time*29*speed:0))%1390
      const y=(i*139+time*(snow?85:20)*speed)%780-24
      ctx.globalAlpha=0.2+Math.sin(time*1.5+i)**2*0.6
      const u=(x+1390)%1390-44
      if (snow) fill(u,y,2+i%4,2+i%4,'#f7fcff')
      else if (grove) {
        if (area==='scout') glow(u,y,15,'#fff373')
        fill(u,y,4,4,'#fff9a9')
      } else if (area==='scout'||u+camera[0]>1200) glint(u,y,5,'#b9ffff')
    }
    ctx.globalAlpha=1
  }

  function paint() {
    fill(0,0,W,H,'#112a25')
    const ref=room?house.interior:area==='scout'?map.encounter:map[area]
    ctx.save()
    ctx.translate(-camera[0],-camera[1])
    if (room) {
      fill(-camera[0],-camera[1],W,H,'#162a26')
      glow(size[0]/2,size[1]/2,size[0],'#67472f')
      fill(-4,-4,size[0]+8,size[1]+8,'#c99551')
    }
    draw(ref,0,0,...size)
    if (room) interior()
    else if (area==='farm') farm()
    else if (area==='ranch') ranch()
    else scout()
    ctx.restore()
    if (!room) weather()
    if (broken) label(W/2,38,'部分场景素材读取失败，请刷新')
  }
  function tick(now) {
    frame=null
    if (!scene) return
    const elapsed=now-last
    if (elapsed>=30 || !last) {
      last=now
      const dt=clamp(elapsed/1000,0,0.08)
      if (!motion?.matches) time+=dt
      move(dt)
      paint()
    }
    frame=requestAnimationFrame(tick)
  }
  function update(snapshot) {
    const {account, tab, equipment}=snapshot??{}
    if (!account || !['farm','ranch','scout'].includes(tab) || !isId(equipment?.farm,2000,2002)) return pause()
    const key=[account,tab,equipment.farm,equipment.house,equipment.character].join('/')
    scene=snapshot
    if (key!==signature) {
      const indoors=!!room
      signature=key
      map=art.region(equipment.farm)
      house=isId(equipment.house,1000,1002)?art.house(equipment.house,equipment.farm):null
      place(tab)
      if (indoors) onPick('indoor',false)
    }
    if (!scene) return
    paint()
    if (frame===null) frame=requestAnimationFrame(tick)
  }
  function pause() {
    if (frame!==null) cancelAnimationFrame(frame)
    frame=null
    scene=map=room=house=pointer=null
    signature=''
    last=0
    held.clear()
    ctx.clearRect(0,0,W,H)
    canvas.style.cursor=''
  }

  function target(event) {
    const b=canvas.getBoundingClientRect()
    const scale=Math.min(b.width/W,b.height/H)
    const x=(event.clientX-b.left-b.width/2)/scale+W/2+camera[0]
    const y=(event.clientY-b.top-b.height/2)/scale+H/2+camera[1]
    const p={x,y}
    if (room) p.exit=dist(room.exit,[x,y])<66 || inRect(x,y,room.threshold)
    else if (area==='farm') {
      p.door=house&&inRect(x,y,house.visibleRect)
      p.plot=beds.findIndex(([u,v])=>Math.abs(u-x)<70&&Math.abs(v-y)<48)
    } else if (area==='ranch') p.pen=map.pens.findIndex(([l,t,r,b])=>inBox(x,y,[l,t-48,r,b+9]))
    return p
  }
  function select(i) {
    if (area==='farm' && isId(i,0,8)) {
      const [x,y]=beds[i]
      // Approach from the outside so the selected crop remains visible.
      moveTo(i%3===1 ? [x,i<6?343:720] : [x+(i%3===2?112:-112), y+32])
      onPick('plot',i)
    } else if (area==='ranch' && isId(i,0,2)) {
      moveTo(map.gates[i])
      onPick('pen',i)
    }
  }
  function interact() {
    if (room) { if (dist(room.exit,actor)<130) exitHouse(); return }
    if (area==='farm'&&house&&dist(actor,house.door)<110) { enterHouse(); return }
    if (area==='scout') return
    const nearest=(area==='farm'?beds:map.gates).map(a=>dist(actor,a))
    if (Math.min(...nearest)<126) select(nearest.indexOf(Math.min(...nearest)))
  }
  function listen(event,fn) { canvas.addEventListener(event,fn,{signal:stop.signal}) }
  listen('pointermove',event=>{
    if (!scene || event.pointerType==='touch') return
    pointer=target(event)
    canvas.style.cursor=pointer.door||pointer.exit||pointer.plot>=0||pointer.pen>=0?'pointer':'crosshair'
  })
  listen('pointerleave',()=>{pointer=null})
  listen('click',event=>{
    if (!scene) return
    canvas.focus({preventScroll:true})
    const p=target(event)
    pointer=null
    if (p.door) enterHouse()
    else if (p.exit) exitHouse()
    else if (p.plot>=0) select(p.plot)
    else if (p.pen>=0) select(p.pen)
    else moveTo([p.x,p.y])
  })
  listen('keydown',event=>{
    if (!scene || event.altKey || event.ctrlKey || event.metaKey) return
    const key=event.key.toLowerCase()
    if (['arrowup','arrowdown','arrowleft','arrowright','shift','a','w','s','d'].includes(key)) held.add(key)
    else if (event.repeat) return
    else if (key==='escape'&&room) exitHouse()
    else if (key==='e'||key==='enter') interact()
    else if (/^[1-9]$/.test(key)) select(Number(key)-1)
    else return
    event.preventDefault()
  })
  listen('keyup',event=>held.delete(event.key.toLowerCase()))
  listen('blur',()=>held.clear())
  return {update,pause,enterHouse,exitHouse,dispose(){pause();stop.abort();images.clear()}}
}
