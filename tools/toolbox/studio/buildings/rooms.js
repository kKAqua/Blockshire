// Plaza survey. Positions are world pixels at the centre of each base.
// Width, depth and door/step are in the model's own x,z frame.
const sites=[
 ['tavern','蓝灯酒馆','Blue Lantern',429,288,2.7,80,58,4,85,0,'蓝瓦主楼保留侧露台与空桌。原版女仆在吧台内，楼上是乐师的房间。'],
 ['forge','锻造工坊','Forge',1714,362,2.56,72,52,100,0,0,'保留侧炉、石烟囱和铁砧。穿过锻造间，沿楼梯进入工匠阁楼。'],
 ['fishery','河岸鱼铺','River Fishery',2752,580,2.5,72,52,99,0,0,'深色屋顶与临水渔网棚面向石桥。鱼柜后是楼梯，阁楼设有观星角。'],
 ['tailor','服装店','Atelier',816,1242,2.32,68,50,29,85,1,'花窗与酒红色挑檐朝向南街。布卷、样衣与试衣帘留在一层，床铺移至楼上。'],
 ['furnisher','家具店','Woodwright',1335,1254,2.32,68,50,29,85,0,'绿瓦下设木工展厅，工具墙与成品分区。二层是带书架和阅读椅的卧室。'],
 ['produce','果蔬摊','Harvest',465,1056,2.36,50,30,0,48,1,'红白布篷下分层陈列鲜果和蔬菜，推车与木箱沿街排开。'],
 ['trade','交易摊','Exchange',1711,817,2.28,50,30,0,48,0,'蓝绿条纹布篷面向市集。交易柜、立柱与篷架分别建模。'],
 ['shed','河市仓棚','Storehouse',279,910,2.22,51,33,0,46,1,'保留蓝灰瓦顶和外置货箱。木桶、储物箱与梁架分层。'],
 ['camp','旅商营地','Caravan',1775,1157,2.34,77,42,0,58,1,'保留大篷车的弧顶和轮毂，营火、行囊与车架仍是可分离的构件。'],
 ['smithyard','工坊货摊','Tool Merchant',1745,592,2.04,27,45,46,0,0,'工坊门前保留独立货摊。遮雨棚下摆放盾牌、铁器与成套工具。']
].map(([id,name,title,x,y,scale,a,b,dx,dz,flip,note],i)=>({
 id,name,title,x,y,scale,a,b,dx,dz,turn:0,flip:!!flip,note,small:i>=5,index:i+1
}))
const business=s=>s.id==='tailor'||s.id==='furnisher'
const bedPlans={
 tavern:[[17,-43,-30],[3,-17,-37],[2,7,-38],[28,-54,-6],[8,-43,17],[23,-24,17,1],[10,-10,3],[27,12,35],[16,56,31],[30,34,-37],[32,-47,37]],
 forge:[[1,-43,-32],[3,-16,-37],[18,7,-33],[27,28,-36],[11,-55,-8],[19,-56,19,3],[9,-43,18],[10,-8,4],[14,18,36],[30,56,30],[16,-30,36]],
 fishery:[[33,-43,-28],[49,-18,-37],[48,6,-38],[16,28,-37],[38,-52,15,3],[9,-38,14],[37,5,25],[42,-7,-6],[47,-24,35],[46,54,32],[11,-56,-6]],
 tailor:[[17,-43,-29],[3,-17,-37],[18,5,-33],[13,-23,31],[50,-55,17,3],[22,-40,17],[43,-3,3],[16,-54,-6],[46,21,-38],[27,52,31],[32,4,36]],
 furnisher:[[33,-43,-28],[49,-18,-37],[2,3,-37],[20,26,-37],[19,-56,15,3],[23,-41,16,3],[25,-5,4],[21,11,27,2],[16,56,31],[27,-31,36],[28,-56,-7]]
}
function bedroom(g,id){
 if(g.spacious)return spaciousBedroom(g,id)
 for(const item of bedPlans[id])g.item(...item)
 if(shopWalls(g).back){
   g.item(id==='fishery'?45:31,-36,-42)
   g.item(44,-13,-42)
 }
 if(shopWalls(g).left)g.item(id==='tavern'?29:45,-61,18,3)
 g.light(-14,23,-37,42,1.35)
 g.light(17,18,3,49,.36)
}
// Keep a human-scale bed and fittings. Give each resident a separate craft
// corner, a window seat, a reading area and a clear aisle from the stairs.
function spaciousBedroom(g,id){
 const rooms={
   tavern:    {bed:17,closet:2,rug:43,desk:19,study:[[28,42,28],[51,66,28],[23,66,43],[28,91,24],[26,73,6]]},
   forge:     {bed:1,closet:18,rug:41,desk:7,study:[[27,43,22],[7,80,19],[9,76,36],[14,53,36],[6,109,15]]},
   fishery:   {bed:33,closet:48,rug:42,desk:38,study:[[37,68,21],[38,104,16,1],[9,89,15],[47,50,44],[46,87,44]]},
   tailor:    {bed:17,closet:18,rug:43,desk:19,study:[[50,62,19],[13,86,17],[21,67,48,2],[22,65,33],[46,43,17]]},
   furnisher: {bed:33,closet:2,rug:41,desk:19,study:[[51,69,18],[23,64,33],[27,102,18],[9,86,33],[16,43,19]]}
 }
 const theme=rooms[id],item=g.item
 item(theme.bed,-126,-73)
 item(3,-132,-97)
 item(theme.closet,-104,-96)
 item(27,-78,-99)
 item(theme.rug,-108,-44)
 item(20,-54,-100)
 item(30,-35,-98)
 item(16,-145,-32)
 item(14,-82,-58)
 item(34,0,-95)
 item(theme.desk,53,-95)
 item(23,53,-77,2)
 item(16,84,-97)
 item(50,-145,-2,3)
 item(8,-89,45)
 item(21,-113,45,3)
 item(21,-65,45,1)
 item(49,-134,38)
 item(26,-89,71,2)
 item(16,-136,74)
 item(id==='fishery'?42:43,68,28)
 for(const prop of theme.study)item(...prop)
 item(27,127,74,1)
 item(16,135,54)
 // The long woven runner stays unobstructed through the middle of the loft.
 const wool={tavern:'#783940',forge:'#794331',fishery:'#315473',tailor:'#87374b',furnisher:'#315949'}[id]
 g.part('Woven runner',0,42,40,98,0,'rug',()=>{
   g.box(0,.17,42,40,.22,98,'#452338')
   g.box(0,.3,42,38,.15,96,wool)
   for(const k of [-1,1]){
     g.box(k*17,.42,42,.8,.12,91,'#cf9151')
     g.box(0,.42,42+45*k,34,.12,.86,'#cf9151')
     for(let i=-7;i<=7;i++)g.box(i*2.53,.23,42+49.7*k,.85,.24,2.6,'#dcab6d')
   }
   for(const z of [10,42,74])for(const k of [-1,1])for(const m of [-1,1]){
     g.beam([0,.51,z+10*k],[9*m,.51,z],.55,'#e5ac65')
     g.beam([0,.51,z+6*k],[5*m,.51,z],.62,'#c88d56')
   }
 })
 const walls=shopWalls(g)
 if(walls.back){
   item(id==='fishery'?45:31,-135,-105)
   item(44,-59,-105)
   item(44,59,-105)
   item(id==='tavern'?62:61,-35,-105)
 }
 if(walls.left){
   item(id==='tavern'?29:45,-151,-30,3)
   item(44,-151,0,3)
   item(44,-151,79,3)
 }
 g.light(-130,22,-90,47,1.1)
 g.light(-133,25,44,59,.69)
 g.light(55,27,-90,50,.82)
 g.light(76,22,27,55,.72)
}
function stair(g,up,rise){
 if(g.spacious){
   const shift=([x,y,z])=>[x+roomPlan.stairX,y,z+roomPlan.stairZ]
   return stair({
     box:(x,y,z,...q)=>g.box(...shift([x,y,z]),...q),
     ball:(x,y,z,...q)=>g.ball(...shift([x,y,z]),...q),
     beam:(a,b,...q)=>g.beam(shift(a),shift(b),...q)
   },up,rise)
 }
 const {box,beam,ball}=g,oak='#80402e',copper='#c5793b',shade='#492437'
 const n=16,r=rise/n,step=53/n,base=up?-rise:0
 for(let i=up?14:0;i<n;i++){
   const z=10-step*(i+.5),y=base+(i+1)*r
   box(53,y-r/2,z,19.8,r,step+.02,oak)
   box(53,y-.38,z+.28,20,.76,step+.55,i%2?'#bb6437':'#ae593a')
   box(53,y-.34,z+step*.5+.38,20,.58,.41,copper)
   for(const x of [44,62])box(x,y-1,z,1.65,2.4,step+.16,shade)
 }
 if(!up){
   for(const x of [44,62]){
     beam([x,1,8],[x,rise-4,-41],2.6,shade)
     beam([x,15,8],[x,rise+7,-39],1.9,oak)
     for(let i=0;i<16;i+=3){
       const z=8-i*step,y=r*i
       box(x,y+8,z,1.74,14,1.74,oak)
       ball(x,y+15,z,1.56,1.36,1.56,copper)
     }
   }
 }else{
   // Dark shaft walls catch the stair treads below the cut line.
   box(53,-4,9,20,7,2,shade)
   box(63,-4,-17,2,7,54,shade)
   for(const z of [-24,-13,-2,10]){
     box(42,7,z,2.3,15,2.3,shade)
     ball(42,15,z,1.8,1.8,1.8,copper)
   }
   for(const y of [5,14]){
     box(42,y,-7,2,1.72,35,oak)
     box(53,y,10,22,1.72,2,oak)
   }
   box(63,7,10,2,15,2,shade)
 }
}
// Staff stand on the guest side of the counter. The visitor's landing is
// beside the host, so interacting never covers the host with the player's head.
const floorStaff={
 tavern:{name:'酒馆女仆',get pos(){return roomPlan.maid},target:[-82,-13]},
 forge:{name:'锻造师',pos:[-20,18],target:[3,18]},
 fishery:{name:'鱼铺店员',pos:[-23,17],target:[0,17]},
 tailor:{name:'裁缝',pos:[2,19],target:[19,6]},
 furnisher:{name:'家具师',pos:[-34,17],target:[-11,17]}
}
function siteModel(site,mode,turn,empty=false){
 const g=modelKit(),{id,small}=site,t=id==='tailor'
 g.rotateRoom={turn}
 const rise=business(site)?61:64
 if(mode==='ground'||mode==='upper'){
   const up=g.upper=mode==='upper'
   g.spacious=true
   if(!up&&!empty&&floorStaff[id])g.host={id,...floorStaff[id]}
   g.maid=g.host?.id==='tavern'
   shopRoom(g,t)
   if(!empty){
     if(up)bedroom(g,id)
     else if(business(site))shopInsideSpacious(g,t)
     else if(id==='tavern')tavernRoom(g)
     else workshopRoom(g,id)
   }
   g.group('frame')
   stair(g,up,rise)
 }else if(id==='smithyard')smithyard(g)
 else if(small)marketStructure(g,id)
 else{
   if(business(site)){shopStructure(g,t,'outside');g.group('details');shopDetails(g,t)}
   else heritage(g,id)
   // Stair treads meet the opening cut in the actual second-floor slab.
   if(mode==='exploded'){
     // Include the actual fittings in the take-apart model. Reuse the
     // room inventory, hiding walls to avoid drawing the shell twice.
     for(const up of [false,true]){
       const fit=modelKit()
       fit.rotateRoom={turn}
       if(up)bedroom(fit,id)
       else if(business(site))shopInside(fit,t)
       else if(id==='tavern')tavernRoom(fit)
       else workshopRoom(fit,id)
       const inset=up&&(id==='forge'||id==='fishery')
       const y0=(business(site)?6:0)+(up?rise:0)
       const inside=new Set(fit.parts.filter(p=>!['wall','shelf'].includes(p.type)).map(p=>p.name))
       for(const [pts,c,n,,key] of fit.faces){
         if(key&&!inside.has(key))continue
         const local=pts.map(([x,y,z])=>[inset?14+x*.79:x,y0+y,inset?z*.81-9:z])
         g.faces.push([local,c,n,up?'upper':'deck',key])
       }
     }
   }
   const flight=modelKit()
   stair(flight,false,rise)
   for(const [pts,c,n] of flight.faces)g.faces.push([pts.map(([x,y,z])=>[x,y+(business(site)?6:0),z]),c,n,'frame','Stairs'])
 }
 return g
}
function makeCanvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c
}
function lift(group,small){
 return ({roof:small?94:166,upper:108,frame:51,front:51,details:51,inside:11,wall:51,deck:0})[group]||0
}
// The intact exterior has no camera-dependent cutaway. Reuse a single mesh
// while scrubbing the angle instead of rebuilding tens of thousands of
// polygons per input, without retaining meshes for the entire village.
let lastExterior
function renderMesh(site,mode,turn,empty,world){
 if(!world||mode!=='outside')return siteModel(site,mode,turn,empty)
 if(lastExterior?.site!==site)lastExterior={site,mesh:siteModel(site,'outside',0)}
 return lastExterior.mesh
}
// Fit all corners of every part, including eaves, signs and projecting treads.
function renderSite(site,mode,turn=0,opt={}){
 const {w=920,h=760,grey=false,empty=false,world=false}=opt
 const inside=mode==='ground'||mode==='upper',small=site.small
 const g=renderMesh(site,mode,turn,empty,world),flip=!inside&&site.flip,explode=mode==='exploded'?1:0
 const theta=(45+90*turn)*Math.PI/180,C=Math.cos(theta),S=Math.sin(theta),mx=flip?-1:1
 let l=Infinity,r=-Infinity,b=-Infinity,t=Infinity
 for(const [pts,,,group] of g.faces){
   const dy=explode*lift(group,small)
   for(const [x,y,z] of pts){
     const u=(x*C-z*S)*mx,v=(x*S+z*C)*.5-(y+dy)*Math.sqrt(.75)
     l=Math.min(l,u);r=Math.max(r,u);b=Math.max(b,v);t=Math.min(t,v)
   }
 }
 // Preserve the actor and model resolution in the live camera. A static
 // archive board requests a fitted single-cell rendering with fit:true.
 const live=inside&&!opt.fit
 if(live)t=Math.min(t,-(roomPlan.limitX*Math.abs(S)+roomPlan.limitZ*Math.abs(C))*.5-32)
 const s=world?site.scale:live?6.2:Math.min(w/(r-l),h/(b-t))*.935
 const W=world||live?Math.ceil(s*(r-l))+6:w,H=world||live?Math.ceil(s*(b-t))+6:h
 const ox=Math.round((W-s*(r+l))/2),oy=Math.round((H-s*(b+t))/2)
 const view=projectModel(g,{w:W,h:H,ox,oy,s,flip,turn,explode,grey,small,isRoom:inside})
 if(world)for(let i=0;i<view.img.length;i+=4){
   if(!view.img[i+3])continue
   view.img[i]=view.img[i]*.88+9;view.img[i+1]=view.img[i+1]*.89+7;view.img[i+2]=view.img[i+2]*.88+11
 }
 const canvas=makeCanvas(W,H),ctx=canvas.getContext('2d')
 ctx.putImageData(new ImageData(view.img,W,H),0,0)
 Object.assign(view,{canvas,ox,oy,s,turn,parts:g.parts,maid:!!g.maid,lights:g.lights,
   spacious:inside,upper:mode==='upper',host:g.host})
 if(view.host)paintHost(view,0,true)
 if(inside&&!view.maid)delete view.img
 return view
}
