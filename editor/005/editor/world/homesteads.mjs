import {obj,tiles,idx,cells,makeMap,rand,hero,reach,nearby,land} from './world.mjs'
import {crops,herds,fauna} from './homestead-models.mjs'
const climates=['平原','海岸','雪地']
const homes=['小木屋','别墅','树屋']
const ranches=['风车牧场','椰风牧场','雪松牧场']
const realms=['萤火森林','潮汐洞窟','极光遗迹']
export function homesteadMaps(){
 return climates.flatMap((_,r)=>[...homes.map((_,h)=>farm(r,h)),ranch(r),wild(r)])
}

// All brushes below run only when a new project is created. Every item and
// every painted cell becomes ordinary World data, including the perimeter.
function landscape(id,title,region,n,kind){
 const m=makeMap(id,title,n)
 m.style='meadow'
 m.environmentBuilt=true
 const taken=new Set()
 const forest=kind==='wild'&&region===0,coast=region===1,snow=region===2
 const seed=31*region+9*kind.length
 const forTiles=fn=>{
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)tiles(m,x,y,fn(x,y))
 }
 forTiles((x,y)=>{
  const wave=Math.sin(y*.78)+Math.cos(x*.62),noise=rand(x,y,seed)
  if(kind==='wild'){
   const radius=Math.hypot(x-n*.5,y-n*.5)
   if(coast)return radius>14+wave?'f':radius>10+wave*.95?'w':'a'
   if(snow)return radius>13+wave?'f':radius<8+wave?'i':'n'
   if(radius>11+wave||noise<.19)return 'm'
   return 'g'
  }
  // North-east bank. The bridge, quay, and trail are editable tiles.
  const bank=x-y+wave*.9
  if(bank>n*.5+1&&(coast||bank<n*.66))return 'w'
  if(coast&&bank>n*.4)return 'a'
  if(snow)return bank>n*.45||wave+noise>2.13?'i':'n'
  return wave+.4*noise>.93?'m':'g'
 })
 function stroke(nodes,tile,radius=1){
  let [x,y]=nodes[0]
  for(const [a,b] of nodes){
   const steps=Math.max(1,Math.abs(a-x),Math.abs(b-y))
   for(let j=0;j<=steps;j++){
    const u=Math.round(x+(a-x)*j/steps),v=Math.round(y+(b-y)*j/steps)
    for(let i=-radius;i<=radius;i++)for(let k=-radius;k<=radius;k++)
     if(i*i+k*k<=radius*radius)tiles(m,u+i,v+k,tile)
   }
   x=a;y=b
  }
 }
 function patch(x,y,w,d,t){
  for(let i=0;i<w;i++)for(let j=0;j<d;j++)tiles(m,x+i,y+j,t)
 }
 function free(x,y){
  return land(m,x,y)&&!taken.has(idx(m,x,y))
 }
 function put(k,x,y,extra={},required=true){
  const o=Object.assign(obj(k,x,y,0,0,m.objs.length+1),extra)
  const footprint=cells(o)
  if(!footprint.every(([i,j])=>free(i,j))){
   if(required)throw Error(m.id+' · '+k+' '+x+','+y+' 无法布置')
   return
  }
  for(const [i,j] of footprint)taken.add(idx(m,i,j))
  m.objs.push(o)
  return o
 }
 function finish(){
  const graph=reach(m,hero(m))
  // Leave an approach to each interactive component. Replanting and
  // removing a tree later never changes any other instance.
  for(const o of m.objs){
   if(!o.target&&!o.panel&&!o.text)continue
   const path=nearby(m,graph,o)
   if(!path)throw Error(m.id+' · '+o.name+' 没有可达路径')
   for(const p of path)taken.add(idx(m,p.x,p.y))
  }
  const protectedViews=m.objs.filter(o=>o.target||o.panel||o.text||o.kind==='hero'||o.kind==='barn')
  const near=(x,y)=>Math.min(x,y,n-1-x,n-1-y)
  const turf=(x,y)=>free(x,y)&&'gmnifa'.includes(m.tiles[idx(m,x,y)])
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const rim=near(x,y)
   if(rim>4||!turf(x,y)||rand(x,y,seed+17)>(rim<2?.42:.17))continue
   if(protectedViews.some(o=>Math.abs(o.x-o.y-x+y)<5&&x+y>=o.x+o.y-1&&x+y<o.x+o.y+17))continue
   if(coast&&kind==='wild'){
    if(rand(x,y,44)<.38)put('spire',x,y,{v:1,r:(x+y)%2},false)
    else if(rand(x,y,47)<.53)put('reef',x,y,{v:1},false)
   }else if([[1,0],[0,1],[1,1]].every(([i,j])=>turf(x+i,y+j))){
    const young=x+y>n&&rand(x,y,60)<.79
    if(coast)put('palm',x,y,{v:young?1:x+y<n&&y%4===0?2:0,r:x%2})
    else if(snow)put('snowpine',x,y,{v:young?1:0,r:x%2})
    else{
     const species=['oak','willow','pine','oak','oak','maple','willow']
     put(species[Math.floor(rand(x,y,seed)*species.length)],x,y,{v:(x+y)%2,r:x%2,form:young?1:rand(x,y,98)<.24?2:0})
    }
   }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   if(!turf(x,y)||rand(x,y,126)>(near(x,y)<6?.17:.037))continue
   const options=snow?['rock','bush','rock','grass']:forest?['mushroom','flowers','bush','grass']:coast&&kind==='wild'?['rock','reef','rock','spire']:['grass','flowers','bush','rock','grass','flowers']
   const k=options[Math.floor(rand(x,y,112)*options.length)]
   const extra={r:x%2,v:coast&&kind==='wild'?1:y%3}
   if(snow)extra.tint='#c1e0ff'
   put(k,x,y,extra,false)
  }
  return m
 }
 return {m,put,patch,stroke,finish}
}

function farm(r,h){
 const {put,stroke,patch,finish}=landscape('farm-'+r+'-'+h,climates[r]+' · '+homes[h],r,40,'farm')
 const route=[[12,20],[14,20],[17,21],[20,20],[23,23],[23,26],[28,29],[33,32],[37,37]]
 stroke(route,'p')
 stroke([[18,20],[17,16],[18,12],[17,7],[18,3]],'p')
 stroke([[23,23],[28,23],[31,20],[32,15],[31,10]],'p')
 patch(29,8,8,4,r===1?'b':'s')
 put('hero',18,20)
 const house=put([['cottage','cabana','lodge'][r],'villa','treehouse'][h],8,18,{v:h?r:0,name:homes[h],target:'room-'+h+'-0'})
 if(h===0&&r===0)house.name='蓝瓦小屋'
 put('well',11,10,{name:'石井',text:'井水映着天空。',panel:'journal'})
 put('mailbox',15,23,{v:r,text:'今日的来信藏在红旗下面。'})
 put('cart',15,29,{r:1,name:'农具小车',panel:'bag'})
 put('scarecrow',24,11,{v:r})
 put(r===2?'snowman':'stump',13,14,{v:r})
 put('arch',17,5,{target:'ranch-'+r,name:ranches[r]})
 put('sign',33,33,{target:'market',name:'前往河畔市场'})
 put('sign',25,26,{r:1,name:'田园手记',panel:'journal'})
 put('lamp',16,26,{glow:2})
 put('lamp',31,21,{glow:2})
 put('lamp',29,28)
 for(let i=0;i<4;i++)put('fence',20+i,5)
 for(let i=0;i<4;i++)put('fence',23,6+i,{r:1})
 if(r===1){
  put('skiff',34,8,{v:1,target:'wild-1',name:'渡船 · 潮汐洞窟'})
  put('barrel',30,8)
  put('crate',31,8)
 }else{
  for(let x=29;x<35;x+=2)for(const y of [8,11])put('riv-parapet',x,y,{v:r,name:'石桥护栏'})
  put('waystone',36,9,{v:r,glow:2,target:'wild-'+r,name:'石桥 · '+realms[r]})
 }
 // 3 × 3 surveyed beds, each with four independently editable soil cells.
 // Plants are scenery instances. No ownership, timer, or yield in scene JSON.
 const varieties=[[0,0,3,0,2,3,4,1,5],[7,8,9,10,8,11,9,7,10],[12,12,13,14,14,12,13,15,14]][r]
 for(let j=0;j<3;j++)for(let i=0;i<3;i++){
  const k=i+3*j,x=22+i*3,y=13+j*3
  patch(x,y,2,2,'c')
  const crop=put(crops[varieties[k]],x,y,{solid:false,panel:'journal',v:(k+h)%7===4?1:0})
  crop.name='田块 '+(k+1)+' · '+crop.name
  for(const [dx,dy] of [[1,0],[0,1],[1,1]])put(crop.kind,x+dx,y+dy,{name:crop.name,solid:false,v:crop.v})
 }
 for(const [x,y] of [[4,16],[6,14],[9,22],[11,22],[12,22],[14,24],[16,25],[20,14],[23,13],[26,22],[29,15],[17,29],[21,26],[28,31],[19,9],[14,10],[17,14],[26,8],[16,17],[13,26]]){
  put(r===2?'rock':(x+y)%2?'flowers':'bush',x,y,{v:(x+y)%3},false)
 }
 return finish()
}

function ranch(r){
 const {put,stroke,patch,finish}=landscape('ranch-'+r,ranches[r],r,44,'ranch')
 stroke([[11,24],[15,24],[20,23],[23,23],[25,26],[30,29],[31,33],[38,38]],'p')
 stroke([[22,23],[21,18],[20,14]],'p')
 stroke([[21,23],[23,25],[24,29]],'p')
 stroke([[23,24],[27,23],[30,21]],'p')
 put('hero',22,23)
 put('barn',7,19,{v:r,panel:'bag',name:ranches[r]+' · 仓库'})
 put('lamp',14,23,{glow:2})
 put('barrel',12,19)
 put('crate',12,20)
 put('cart',10,26,{r:1})
 put('well',10,12,{panel:'journal',name:'牧场水井'})
 put('bench',17,16,{r:1})
 put('barrel',12,12)
 put('crate',12,13)
 put('bush',10,14)
 put('lamp',13,16)
 put('villager',16,21,{v:r,name:'牧场看护人',text:'推开围栏门看看。每座牧栏都有自己的水和饲料。',panel:'journal'})
 put('sign',36,37,{name:'返回'+climates[r]+'农场',target:'farm-'+r+'-0'})
 // One gate in each enclosure. Animals stay in the same breed per pen.
 const stock=[[1,2,0],[7,4,6],[9,8,10]][r]
 const pens=[[16,5],[15,26],[27,15]]
 for(let k=0;k<3;k++){
  const [x,y]=pens[k],number='牧栏 '+(k+1)
  patch(x,y,9,9,r===2?'a':r===1?'g':'m')
  for(let i=0;i<9;i++){
   if(!(k===1&&i>=3&&i<=4))put('fence',x+i,y,{name:number+' · 后栏'})
   if(!(k===0&&i>=3&&i<=4))put('fence',x+i,y+8,{name:number+' · 前栏'})
   if(i>0&&i<8){
    if(!(k===2&&i>=5&&i<=6))put('fence',x,y+i,{r:1,name:number+' · 左栏'})
    put('fence',x+8,y+i,{r:1,name:number+' · 右栏'})
   }
  }
  put('waterer',x+5,y+1,{v:r,name:number+' · 饮水槽',text:'这只木槽为同一栏里的动物供水。'})
  put('feeder',x+1,y+1,{v:r,name:number+' · 喂食槽',panel:'journal'})
  put('lamp',x+1,y+7)
  put('grass',x+3,y+2,{v:1})
  put('grass',x+2,y+6,{v:1})
  for(const [j,[i,l]] of [[2,4],[5,3],[6,6]].entries()){
   const a=put(herds[stock[k]],x+i,y+l,{r:j===1?1:0,panel:'journal'})
   a.name=number+' · '+a.name+' '+(j+1)
  }
 }
 return finish()
}

function wild(r){
 const {m,put,patch,stroke,finish}=landscape('wild-'+r,realms[r],r,32,'wild')
 const guides=['林间的萤光聚在古树根下。','退潮时，紫晶里才听得见潮声。','冰面倒映着遗迹上方的极光。']
 m.light=['dusk','night','dawn'][r]
 put('hero',19,20)
 put('sign',22,22,{target:'farm-'+r+'-0',name:'返回'+climates[r]+'农场'})
 // The glade has a central tree, the cavern is reached across a timber
 // causeway, and the observatory has opposing stone terraces. Their
 // approach and return routes stay open when decorative foliage is added.
 if(r===0){
  stroke([[10,10],[12,12],[15,13],[18,17],[22,22]],'m')
  put('oak',8,8,{form:2,name:'萤火古树'})
  put('waystone',11,11,{v:0,text:guides[r],glow:3})
  for(const [x,y] of [[7,16],[12,20],[21,9],[23,15],[16,24],[20,24]]){
   put('mushroom',x,y,{v:x%3})
   put('flowers',x,y+1,{v:1})
   put('bush',x-1,y,{v:2})
  }
  for(const [x,y] of [[6,11],[12,6],[18,8],[9,18],[24,18],[18,23]])put('waystone',x,y,{v:0,glow:1})
  for(const [x,y] of [[9,12],[14,8],[17,9],[8,17],[24,12],[21,8],[12,24],[25,18]])put('willow',x,y,{v:1,form:1},false)
 }else if(r===1){
  patch(4,4,6,6,'f')
  stroke([[7,7],[10,10],[12,12]],'b')
  put('waystone',7,7,{v:1,text:guides[r],glow:3})
  for(const [x,y] of [[12,9],[10,18],[19,10],[21,17],[17,22]])put('waystone',x,y,{v:1,glow:2})
  for(const [x,y] of [[4,8],[7,5],[9,4],[24,16],[19,23],[11,20],[11,17],[16,10],[12,11],[22,16],[14,21],[23,18],[12,13],[18,17],[14,9],[19,13]]){
   put('reef',x,y,{v:1},false)
  }
  for(const [x,y] of [[3,5],[5,3],[7,3],[3,7]])put('spire',x,y,{v:1},false)
  put('chest',5,6,{panel:'bag',name:'潮汐宝匣'})
  put('barrel',7,9)
 }else{
  stroke([[6,6],[11,11],[13,14],[16,17],[19,20],[22,22]],'n')
  patch(5,5,6,6,'s')
  put('arch',5,5,{name:'极光门'})
  put('waystone',8,8,{v:2,text:guides[r],glow:3})
  for(const i of [8,10,12,14,16,18]){
   put('wall',5,i,{r:1})
   put('wall',i,5)
   put('reef',6,i,{v:2},false)
   put('reef',i,6,{v:2},false)
  }
  for(const [x,y] of [[13,7],[7,13],[19,8],[8,19],[24,17],[17,24]])put('waystone',x,y,{v:2,glow:2})
 }
 const positions=[
  [[13,19],[11,14],[17,12],[20,16],[15,15]],
  [[14,19],[13,14],[16,12],[20,15],[16,16]],
  [[15,20],[10,15],[18,12],[22,15],[15,14]]
 ]
 for(const [k,[x,y]] of positions[r].entries()){
  const pet=put(fauna[r*5+k],x,y,{r:k%2,panel:'album'})
  pet.name=realms[r]+' · '+pet.name
 }
 return finish()
}
