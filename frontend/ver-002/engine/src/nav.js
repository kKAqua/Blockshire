// Feet, in the same 1672 × 941 map space as the background.  The square, gate,
// side roads and bridge form one walkable outline, traced clockwise.
const streets=(()=>{
  const rim=[
    // West road, tavern and its porch.
    [25,461],[65,467],[100,492],[130,515],[160,519],[188,486],
    [243,506],[244,538],[271,552],[354,566],[383,557],[426,570],
    [495,556],[533,552],[593,515],[613,512],[652,487],[669,481],
    [678,493],[760,455],[792,413],[786,389],[761,367],[769,346],
    // The two gateposts and the narrow trail into the woods.
    [835,331],[851,313],[851,280],[870,252],[927,207],[955,194],
    [977,166],[978,145],[1004,119],[1002,100],[1028,97],
    [1030,125],[997,157],[991,184],[974,205],[941,225],
    [895,264],[874,290],[873,345],[891,361],
    // North edge of the clearing, lamp and the trading counter.
    [960,347],[988,384],[980,403],[956,408],[923,401],
    [887,422],[882,464],[904,483],[891,498],[863,510],
    [846,542],[885,569],[917,583],[968,601],[1028,621],
    [1101,639],[1151,642],[1196,622],[1263,593],
    // From the back of the counter to the forge.
    [1294,563],[1296,515],[1278,479],[1264,454],[1329,432],
    [1359,435],[1382,421],[1374,399],[1419,380],[1432,406],
    [1464,428],[1464,451],
    // Plank bridge and return lane to the caravan.
    [1499,471],[1582,487],[1608,497],[1604,511],[1530,496],
    [1473,485],[1437,496],[1416,516],[1379,527],[1359,554],
    [1335,594],[1270,609],[1227,636],[1175,657],[1143,663],
    [1096,655],[1055,668],[1032,682],[992,683],
    // West side of the camp, stopping before crates and the fire ring.
    [934,712],[903,744],[891,787],[908,815],[931,834],[939,852],
    [978,859],[1001,858],[1020,886],[1060,898],[1104,900],[1101,926],
    // Southern entrance and the path which bends south of the lamp.
    [457,926],[411,911],[322,903],[311,879],[385,851],
    [476,824],[509,836],[525,863],[544,870],[573,865],[595,844],
    [603,772],[588,729],[536,711],[504,685],
    // Fruit stall and west road.
    [461,653],[433,646],[419,619],[371,596],[344,588],
    [227,598],[191,561],[162,539],[88,546],[64,530],[25,523]
  ]
  const n=rim.length, eps=1e-7
  const edge=rim.map(([x,y],i)=>{
    const [u,v]=rim[(i+1)%n],dx=u-x,dy=v-y
    return {x,y,u,v,dx,dy,dd:dx*dx+dy*dy}
  })
  function can(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y))return false
    let inside=false
    for(const s of edge){
      if(y<Math.min(s.y,s.v)-eps||y>Math.max(s.y,s.v)+eps)continue
      const d=s.dx*(y-s.y)-s.dy*(x-s.x)
      if(Math.abs(d)<=eps&&x>=Math.min(s.x,s.u)-eps&&x<=Math.max(s.x,s.u)+eps)return true
      if((s.y>y)!==(s.v>y)&&(d>0)===(s.dy>0))inside=!inside
    }
    return inside
  }
  function nearest(x,y){
    if(can(x,y))return [x,y]
    let best=Infinity, point=null
    for(const s of edge){
      const t=Math.min(1,Math.max(0,((x-s.x)*s.dx+(y-s.y)*s.dy)/s.dd))
      const u=s.x+t*s.dx,v=s.y+t*s.dy,d=(u-x)**2+(v-y)**2
      if(d<best){best=d;point=[u,v]}
    }
    return point
  }

  // Exact line-of-sight tests. A crossing within a side blocks a straight
  // walk. At shared vertices test the open intervals, so that touching a
  // corner or walking along a wall is legal without slipping through it.
  function clear([x,y],[u,v]){
    const dx=u-x,dy=v-y,dd=dx*dx+dy*dy
    if(dd<eps)return true
    let cuts
    for(const s of edge){
      const a=s.x-x,b=s.y-y,k=dx*s.dy-dy*s.dx,h=a*dy-b*dx
      if(Math.abs(k)>eps){
        const t=(a*s.dy-b*s.dx)/k
        if(t<=1e-10||t>=1-1e-10)continue
        const w=h/k
        if(w>1e-10&&w<1-1e-10)return false
      }
      if(Math.abs(h)<=eps){
        const t=(a*dx+b*dy)/dd
        if(t>0&&t<1)(cuts??=[]).push(t)
      }
    }
    if(!cuts)return can((x+u)/2,(y+v)/2)
    cuts.sort((a,b)=>a-b)
    cuts.push(1)
    let lo=0
    for(const hi of cuts){
      const m=(lo+hi)/2
      if(!can(x+m*dx,y+m*dy))return false
      lo=hi
    }
    return true
  }
  // Shortest paths inside an outline can turn only at inward corners.
  const corners=rim.filter((_,i)=>{
    const a=edge[(i+n-1)%n],b=edge[i]
    return a.dx*b.dy-a.dy*b.dx<0
  })
  const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const graph=corners.map(()=>[])
  for(let i=0;i<corners.length;i++)for(let j=0;j<i;j++){
    const a=corners[i],b=corners[j]
    if(!clear(a,b))continue
    const d=len(a,b)
    graph[i].push([j,d]);graph[j].push([i,d])
  }
  function route(x,y,tx,ty){
    const from=nearest(x,y),to=nearest(tx,ty)
    if(!from||!to)return []
    if(clear(from,to))return [to]
    const count=corners.length,prev=new Int16Array(count).fill(-1)
    const cost=new Float64Array(count).fill(Infinity),seen=new Uint8Array(count)
    const rem=corners.map(p=>len(p,to))
    for(let i=0;i<count;i++)if(clear(from,corners[i]))cost[i]=len(from,corners[i])
    while(true){
      let best=Infinity,i=-1
      for(let j=0;j<count;j++){
        if(!seen[j]&&cost[j]+rem[j]<best){best=cost[j]+rem[j];i=j}
      }
      if(i<0)return []
      if(clear(corners[i],to)){
        const path=[to]
        while(i>=0){
          if(len(corners[i],path[0])>eps&&len(corners[i],from)>eps)path.unshift([...corners[i]])
          i=prev[i]
        }
        return path
      }
      seen[i]=1
      for(const [j,d] of graph[i]){
        if(cost[i]+d<cost[j]){cost[j]=cost[i]+d;prev[j]=i}
      }
    }
  }
  return {can,nearest,route}
})();
