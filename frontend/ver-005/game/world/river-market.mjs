// Bind the existing game services to their models. Positions are sole points
// in Studio world coordinates, never original market atlas coordinates.
export function bindRiverMarket(map){
  const {sites,scenery,door,nearest,can}=map
  const objects={},actions=new Map(),spots={}
  const business={tavern:'inn',forge:'forge',tailor:'tailor',furnisher:'furnisher',
    produce:'seeds',trade:'trade',camp:'camp',smithyard:'smith',fishery:'fishery'}
  function anchor(id,obj,xy,face='back'){
    objects[id]=obj
    actions.set(obj,id)
    spots[id]=[...xy,face]
  }
  for(const s of sites){
    const id=business[s.id]
    if(!id)continue // the riverside storehouse is scenery
    const xy=door(s)
    const dx=s.x-xy[0],dy=s.y-xy[1]
    anchor(id,s,xy,Math.abs(dy)*1.5>=Math.abs(dx)?dy<0?'back':'front':dx<0?'left':'right')
  }
  const prop=kind=>scenery.find(s=>s.kind===kind)
  const board=prop('board'),bin=prop('bin'),pool=prop('pool'),sign=prop('sign')
  anchor('news',board,nearest(board.x,board.y+28))
  anchor('home',sign,nearest(sign.x+24,sign.y+18),'left')
  objects.wish=pool;actions.set(pool,'wish')
  objects.discard=bin;actions.set(bin,'discard')
  spots.river=[...nearest(1990,720),'right']
  // The arch is baked into the ground. Don't snap an obstructed draft exit
  // to the wrong side of the timber door or to the forge.
  const north=[1352,345],south=nearest(1120,1500)
  const entries={workshop:'forge',counter:'smith',stalls:'seeds',west:'home',east:'river'}
  const bench=prop('bench')
  const portals={north,south,bridge:[2260,704],riverfront:[2110,716],woodpath:[2990,738],
    benches:bench?[bench.x,bench.y+37]:[1045,420]}
  function arrival(entry){
    const target=spots[entries[entry]||entry]||portals[entry]
    if(Array.isArray(target))return nearest(target[0],target[1])
  }
  function gate(x,y){
    if(y<=364&&x>1310&&x<1455)return north
    if(y>1420&&x>1000&&x<1210)return south
  }
  // Tapping the arch is generous. Walking or pressing E must be on the path.
  function northLane(p){
    return Math.abs(p.x-north[0])<=14&&p.y<=north[1]+10&&map.clear(p.x,p.y,...north)
  }
  function crossedNorth(p){return p.y<=north[1]-6&&northLane(p)}
  function farmFacing(p){
    return northLane(p)?'back':gate(p.x,p.y)===south?'front':'left'
  }
  function target(x,y,hosts){
    for(const [id,p] of hosts){
      if(!p.hidden&&Math.abs(x-p.x)<=30&&y<=p.y+4&&y>=p.y-p.size-32)return id
    }
    const obj=map.pick(x,y)
    const id=actions.get(obj)
    if(id)return id
    if(gate(x,y))return 'home'
    // Keep entrances selectable where the doorstep extends past the mesh.
    for(const [key,[u,v]] of Object.entries(spots)){
      if(Math.hypot(x-u,1.65*(y-v))<27)return key
    }
  }
  function closest(p){
    if(northLane(p)||gate(p.x,p.y)===south)return 'home'
    let distance=100,match=''
    for(const [id,[x,y]] of Object.entries(spots)){
      const d=Math.hypot(p.x-x,p.y-y)
      if(d<distance&&map.clear(p.x,p.y,x,y)){match=id;distance=d}
    }
    return match
  }
  // Leave the interaction tile to the visitor. Choose a shoulder on the
  // walkable side of the transformed frontage for the animated attendants.
  function setHosts(locals,visible){
    if(map.smithPoint&&!locals.some(([id])=>id==='smith')){
      const [x,y]=map.smithPoint(objects.smith)
      locals.push(['smith',{name:'Tool Merchant',x,y,size:76,smith:true,hidden:!visible('smith')}])
    }
    for(const [id,p] of locals){
      if(p.smith)continue
      const [x,y]=spots[id],s=objects[id]
      const sign=x<s.x?-1:1
      const offsets=[[-sign*50,19],[sign*50,12],[-sign*40,-20],[sign*40,-18],[0,42]]
      const candidates=offsets.map(([a,b])=>[x+a,y+b]).filter(([a,b])=>can(a,b)&&map.clear(x,y,a,b))
      // Two vendors can share an alley. Avoid standing on the visible awning
      // in front of them, even where the physical floor is unobstructed.
      const [u,v]=candidates.find(([a,b])=>!map.pick(a,b))||candidates[0]||[x,y]
      Object.assign(p,{x:u,y:v,custom:true,hidden:!visible(id)})
    }
  }
  return Object.assign(map,{objects,spots,arrival,target,closest,setHosts,gate,northLane,crossedNorth,farmFacing,
    nextTo:p=>Math.hypot((p.x-pool.x)/238,(p.y-pool.y)/132)<1.32,
    nearBin:p=>Math.hypot(p.x-bin.x,p.y-bin.y)<78,
    spawn:()=>nearest(pool.x+Math.round((Math.random()-.5)*252),pool.y+181+Math.round(Math.random()*28)),
    // Clamp the live camera to the actual woodland bleed, including portrait
    // and riverfront arrival. Keep the regular game zoom and pointer inverse.
    constrain(view){
      const [x,y,w,h]=map.bounds
      view.x=Math.max(x,Math.min(x+w-view.w,view.x))
      view.y=Math.max(y,Math.min(y+h-view.h,view.y))
    },
    deck:x=>725-29*Math.sin(Math.PI*Math.max(0,Math.min(1,(x-2010)/485)))
  })
}
