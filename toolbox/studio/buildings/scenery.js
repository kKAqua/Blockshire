// Independent world-space objects. The forest beyond the editable bank and
// the river remain part of the landscape. Anchors are at each object's feet.
const props={
  pool:['许愿池',237,128],lamp:['路灯',16,9],bench:['长椅',66,15],
  fence:['栅栏',33,7],tree:['青榉',27,15],oak:['大橡树',31,17],
  shrub:['灌木丛',33,15],berry:['浆果丛',23,12],flowers:['小雏菊',0,0],
  rock:['苔石',22,12],board:['公告栏',60,17],bin:['回收箱',34,18],sign:['路标',13,8]
}
const sceneryCodes=Object.keys(props),singletons=['pool','board','bin','sign']
const maxProps=180
function feature(kind,x,y,face=0){return {kind,x,y,face,name:props[kind][0]}}
const scenery=[
  ['pool',1156,680],['board',467,603],['bin',1510,854],['sign',198,529],
  ['bench',943,324],['bench',1147,324],['lamp',840,310,1],['lamp',1250,310],
  ['lamp',1554,834,1],...Array.from({length:6},(_,i)=>['fence',875+68*i,266]),
  ['fence',308,720,1],['fence',360,746,1],
  ['tree',722,248],['oak',174,400],['tree',1852,1288,1],
  ['shrub',305,543],['shrub',568,592,1],['shrub',556,1200],
  ['berry',1610,751],['berry',434,890],['berry',515,1180],
  ['berry',1520,1340],['berry',1610,1268],['berry',1287,298],
  ['rock',795,301],['rock',1045,300],['rock',1304,327],['rock',1380,469],
  ['rock',1589,1091],['rock',1898,526],['rock',1910,600],['rock',615,426],
  ['rock',375,1138],['flowers',398,591],['flowers',516,608]
].map(row=>feature(...row))
function readScenery(rows){
  if(!Array.isArray(rows)||rows.length>maxProps)invalidPlan()
  const list=rows.map(p=>{
    if(!p||!sceneryCodes.includes(p.kind)||![p.x,p.y,p.face].every(Number.isSafeInteger)||
      p.x<0||p.x>3470||p.y<0||p.y>1707||p.face<0||p.face>(p.kind==='fence'?2:p.kind==='pool'?0:1))invalidPlan()
    return feature(p.kind,p.x,p.y,p.face)
  })
  if(singletons.some(k=>list.filter(s=>s.kind===k).length!==1))invalidPlan()
  return list
}
// Sloping rails retain upright posts and a narrow row of overlapping
// footprints. Neighbouring sections share their endpoint, not a wide box.
const fenceStep=s=>[[68,0],[52,26],[52,-26]][s.face]
function obstaclesFor(s){
  const [name,w,h]=props[s.kind]
  if(!w)return []
  if(s.kind!=='fence')return [[s.x,s.y,w,h,name]]
  const [dx,dy]=fenceStep(s)
  return [-2,-1,0,1,2].map(k=>[s.x+dx*k/5,s.y+dy*k/5,9,6,name])
}
function syncObstacles(){
  townObstacles.length=0
  for(const s of scenery)townObstacles.push(...obstaclesFor(s))
  navigationMasks.delete(sites)
}
function featureIssue(s,others=scenery){
  const bank=plazaLots[s.x>2250?1:0]
  const tests=obstaclesFor(s)
  if(!tests.length)tests.push([s.x,s.y,3,2,s.name])
  for(const [x,y,w,h] of tests){
    for(let i=0;i<12;i++){
      const a=Math.PI*i/6
      if(!inBank(x+w*Math.cos(a),y+h*Math.sin(a),bank))return '请将'+s.name+'放在虚线内的陆地上'
    }
    if(Math.hypot((x-plazaEntry[0])/(w+22),(y-plazaEntry[1])/(h+12))<1)return '请留出广场落脚点'
    if(s.kind==='flowers')continue
    for(const site of sites){
      if(lotTouches(lotFootprint(site).corners,[x,y,w,h]))return '请避开'+site.name
      const [u,v]=street(site,site.dx,site.dz)
      if(Math.hypot((x-u)/(w+4),(y-v)/(h+2))<1)return '请留出'+site.name+'的入口'
    }
    for(const p of others)if(p!==s){
      if(p.kind==='fence'&&s.kind==='fence'){
        if(Math.hypot(p.x-s.x,(p.y-s.y)*2)<34)return '请避开另一段栅栏'
        continue
      }
      for(const [a,b,r,t] of obstaclesFor(p)){
        if(Math.hypot((x-a)/(w+r),(y-b)/(h+t))<.94)return '请避开'+p.name
      }
    }
  }
  return ''
}
function sceneryIssue(){
  for(const s of scenery){
    const msg=featureIssue(s)
    if(msg)return s.name+' · '+msg
  }
  return ''
}
function snapFeature(s,x,y){
  if(s.kind==='fence'){
    const [u,v]=fenceStep(s)
    for(const p of scenery)if(p!==s&&p.kind==='fence'){
      const [a,b]=fenceStep(p)
      for(const i of [-.5,.5])for(const j of [-.5,.5]){
        const cx=p.x+a*i+u*j,cy=p.y+b*i+v*j
        if(Math.abs(cx-p.x)>12&&Math.hypot(cx-x,(cy-y)*2)<26)return [cx,cy]
      }
    }
  }
  return [x,y]
}
const artCache=new Map()
function featureArt(s){
  const key=s.kind+s.face
  if(artCache.has(key))return artCache.get(key)
  let canvas,ox,oy
  if(s.kind==='pool'){
    canvas=makeCanvas(560,432);ox=280;oy=266
    const c=canvas.getContext('2d')
    c.translate(-876,-414);pool.paint(c,0,'sprout')
  }else{
    const [sx,sy,w,h,u,v]=sceneryAtlas[s.kind]
    const slope=s.kind==='fence'&&s.face
    canvas=makeCanvas(w,h+(slope?32:0))
    const c=canvas.getContext('2d');c.imageSmoothingEnabled=false
    ox=u;oy=v
    if(slope){
      oy+=16
      const [dx,dy]=fenceStep(s)
      for(let x=0;x<w;x++){
        const col=x-u,n=Math.max(-34,Math.min(34,col))
        c.drawImage(textures.scenery,sx+x,sy,1,h,u+Math.round(n*dx/68)+col-n,16+Math.round(n*dy/68),1,h)
      }
    }else{
      if(s.face){ox=w-u;c.translate(w,0);c.scale(-1,1)}
      c.drawImage(textures.scenery,sx,sy,w,h,0,0,w,h)
    }
  }
  const {width:w,height:h}=canvas
  const result={canvas,ox,oy,w,h,alpha:canvas.getContext('2d').getImageData(0,0,w,h).data}
  artCache.set(key,result)
  return result
}
function onFeature(s,x,y){
  const {ox,oy,w,h,alpha}=featureArt(s)
  const i=Math.floor(x-s.x+ox),j=Math.floor(y-s.y+oy)
  return i>=0&&i<w&&j>=0&&j<h&&alpha[(j*w+i)*4+3]>68
}
function featurePaint(c,s,time){
  if(s.kind==='pool'){
    c.save();c.translate(s.x-1156,s.y-680);pool.paint(c,time,'sprout');c.restore()
  }else{
    const {canvas,ox,oy}=featureArt(s)
    c.drawImage(canvas,s.x-ox,s.y-oy)
  }
}
function markFeature(c,s,invalid){
  c.save()
  const k=c.getTransform().a
  const {ox,oy,w,h}=featureArt(s)
  c.lineWidth=2/k;c.strokeStyle=invalid?'#ff876d':'#ffe49b'
  for(const x of [-1,1])for(const y of [-1,1]){
    const a=s.x-ox+(x>0?w:0)+x*3/k,b=s.y-oy+(y>0?h:0)+y*3/k
    c.beginPath();c.moveTo(a-x*9/k,b);c.lineTo(a,b);c.lineTo(a,b-y*9/k);c.stroke()
  }
  c.restore()
}
syncObstacles()
