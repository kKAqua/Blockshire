// Only the packaged world supplies this relative, build-pinned script.
// Do not load models on farms or read a Studio draft in the player.
{
  const street=document.currentScript?.dataset?.street
  globalThis.loadRiverMarket=async function(draft){
    if(!street)return null
    try{
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.onload=resolve;script.onerror=reject;script.src=street
        document.head.append(script)
      })
      return await globalThis.createRiverStreet(draft)
    }catch(error){
      console.warn('Published plaza unavailable, using the classic market.',error)
      return null
    }
  }
}
// Project saved Editor coordinates once for both layers and spawn points.
// Coordinates beyond the old 1672 × 941 atlas are already world positions.
globalThis.plazaPosition=function(x,y){
  if(x>1672||y>941)return [x,y]
  if(x>=895&&x<=1296&&y>=400&&y<=643)return [x+610,y+301]
  if(x>760&&x<=1055&&y<400)return [x+500,y]
  if(x<=760)return y<605?[x+110,y+18]:[x+166,y+298]
  return y>575?[x+548,y+382]:[x+578,y+12]
}
globalThis.createSquare=function({scene,BS,people,reduced,river,locals=[],merchants}){
  document.body.classList?.add('in-plaza')
  if(river&&document.body.dataset)document.body.dataset.plaza=river.preview?'draft':'published'
  const pool=river?null:makeWishingPool(),bin=river?null:makePlazaBin(),peers=new Map(),bubbles=new Map()
  const booths=[['tailor',892],['furnisher',1310]].map(([id,x])=>({id,x}))
  const send=payload=>parent.postMessage({channel:'blockshire:world:3',type:'plaza',...payload},location.origin)
  const dist=(x,y)=>Math.hypot((x-1156)/238,(y-680)/132)
  const faces={left:'left',right:'right',down:'front',up:'back'}
  let last=-Infinity,figure='sprout',art,actors=[],size,me
  let inside=''
  function venue(id){
    inside=id
    for(const {el} of bubbles.values())el.remove()
    bubbles.clear();peers.clear();actors=[];last=-Infinity
    send({type:'venue',id})
  }
  const look=who=>who.id==='self'?me:peers.get(who.id)
  function bubble(id,text){
    bubbles.get(id)?.el.remove()
    const el=document.createElement('div')
    el.className='speech'
    el.textContent=text
    el.dir='auto'
    document.body.append(el)
    bubbles.set(id,{id,el,expires:performance.now()+6200})
  }
  function remove(id){
    peers.delete(id)
    bubbles.get(id)?.el.remove()
    bubbles.delete(id)
  }
  function receive({data,origin,source}){
    if(source!==parent||origin!==location.origin||data?.channel!=='blockshire:world:3'||data.type!=='square')return
    const {cmd,id,pose}=data
    if(inside&&cmd!=='statue')return
    if(cmd==='leave')return remove(id)
    if(cmd==='dress'){
      const peer=peers.get(id)
      if(!peer)return
      peer.sheet=data.sheet
      if(!data.sheet){peer.dressed=null;return}
      // The parent sends a locally composed PNG, never an image URL from a peer.
      if(!/^data:image\/png;base64,/.test(data.sheet))return
      BS.raster(data.sheet).then(sprite=>{
        if(peers.get(id)===peer&&peer.sheet===data.sheet)peer.dressed=[sprite]
      }).catch(()=>{})
      return
    }
    if(cmd==='speech')return bubble(id,data.text)
    if(cmd==='statue'){
      figure=data.figure;art=null
      if(data.png&&/^data:image\/png;base64,/.test(data.png)){
        art=new Image()
        art.src=data.png
      }
    }
    if(cmd==='peer'&&BS.cast[pose.hero]){
      const current=peers.get(id)||{id,x:pose.x,y:pose.y,stride:0}
      if(!people[pose.hero]&&!current.loading){
        current.loading=true
        BS.raster(BS.cast[pose.hero].sheet).then(img=>{people[pose.hero]=img}).catch(()=>{}).finally(()=>{current.loading=false})
      }
      peers.set(id,Object.assign(current,{hero:pose.hero,tx:pose.x,ty:pose.y,face:faces[pose.dir],moving:pose.moving,at:performance.now()}))
    }
  }
  addEventListener('message',receive)
  addEventListener('keydown',e=>{
    if(!inside&&e.key==='Enter'&&!e.repeat&&!document.getElementById('plaza-notices')?.open){e.preventDefault();send({cmd:'chat'})}
  })
  return {
    venue,
    arrival(spawn){
      const entry=new URLSearchParams(BS.query).get('arrival')
      if(river){
        const destination=entry?.replace(/^(inside|upper)-/,'')
        const at=river.arrival(destination==='tavern'?'inn':destination)
        if(at)return at
        if(spawn&&Number.isFinite(spawn.x)&&Number.isFinite(spawn.y)&&Math.hypot(spawn.x-756,spawn.y-668)>140)
          return river.nearest(...plazaPosition(spawn.x,spawn.y))
        return river.spawn()
      }
      const booth=booths.find(b=>b.id===entry)
      if(booth)return [booth.x,1265]
      if(entry==='workshop')return [1936,474]
      if(entry==='forge')return [1910,596]
      if(entry==='counter')return [1788,688]
      if(entry==='benches')return [1045,420]
      if(entry==='trade')return [1665,976]
      if(entry==='west')return [260,606]
      if(entry==='news')return [496,712]
      if(entry==='stalls')return [525,1184]
      if(entry==='camp')return [1592,1292]
      if(entry==='north')return [1352,359]
      if(entry==='east')return [2040,615]
      if(entry==='riverfront')return [2110,716]
      if(entry==='bridge')return [2260,704]
      if(entry==='woodpath')return [2990,738]
      if(entry==='fishery')return [2700,755]
      if(entry==='south')return [1100,1380]
      if(spawn&&Number.isFinite(spawn.x)&&Number.isFinite(spawn.y)&&Math.hypot(spawn.x-756,spawn.y-668)>140){
        return plazaPosition(spawn.x,spawn.y)
      }
      // Leave the front of the plinth clear and avoid identical join positions.
      return [1156+Math.round((Math.random()-.5)*252),861+Math.round(Math.random()*28)]
    },
    speaking:()=>bubbles.has('self'),
    nextTo:river?.nextTo||(p=>dist(p.x,p.y)<1.32),
    nearBin:river?.nearBin||bin.near,
    closest:river?.closest,
    pick(x,y){
      const hit=actors.findLast(a=>Math.abs(a.x-x)<size*.38&&y>=a.y-size&&y<a.y+5)
      if(river)return hit?'player:'+hit.id:river.target(x,y,locals)
      if(bin.contains(x,y)&&(!hit||hit.y<bin.y))return 'discard'
      const shop=booths.find(({x:u})=>Math.abs(u-x)<(y<1060?78:108)&&y>=1028&&y<=1224)
      if(shop&&(!hit||hit.y<1158))return shop.id
      if(hit)return 'player:'+hit.id
      if(dist(x,y)<1||Math.abs(x-1156)<87&&y>=441&&y<640)return 'wish'
    },
    inspect(id){
      if(id==='wish'||id==='discard'||booths.some(b=>b.id===id))send({cmd:id})
      else send({cmd:'inspect',id:id.slice(7)})
    },
    draw(c,t,player,scale,view,cast,showHero,hover,night,fringe,bridgeFront,trail){
      const now=performance.now()
      if(now-last>=80){
        last=now
        send({cmd:'pose',x:player.x,y:player.y,dir:({front:'down',back:'up'})[player.face]||player.face,moving:player.walk})
      }
      size=80*scale
      actors=[]
      for(const p of peers.values()){
        const d=Math.hypot(p.tx-p.x,p.ty-p.y),speed=d>120||d<.6?1:.33
        p.stride+=d*speed
        p.walk=d>1||p.moving&&now-p.at<300
        p.x+=(p.tx-p.x)*speed;p.y+=(p.ty-p.y)*speed
        if(people[p.hero])actors.push(p)
      }
      if(showHero){
        me={...player,hero:BS.loadout.hero,id:'self'}
        actors.push(me)
      }
      actors.sort((a,b)=>a.y-b.y)
      const draw=(a,ctx=c)=>{
        if(a.smith)return river.paintSmith(ctx,a.x,a.y,reduced?0:t,a.size)
        if(a.row!=null)return drawMerchants(ctx,t,reduced,[a],merchants)
        if(a===me)BS.follow(c,player,t,2*scale)
        cast(a.hero,a.x,a.y,a.face,size,a.walk,a.stride,true,a.dressed,...(ctx===c?[]:[ctx]))
      }
      if(river){
        for(const a of actors)a.size=size
        const crowd=actors.concat(locals.map(([,p])=>p).filter(p=>!p.hidden)).sort((a,b)=>a.y-b.y)
        return river.paint(c,reduced?1:t,crowd,draw,river.objects[hover],figure,art,night)
      }
      for(const a of actors)if(a.y<680)draw(a)
      const behind=actors.some(a=>Math.abs(a.x-1156)<95&&a.y>445&&a.y<570)
      if(behind)c.globalAlpha=.65
      pool.paint(c,reduced?1:t,figure,art)
      c.globalAlpha=1
      for(const a of actors)if(a.y>=680&&a.y<bin.y)draw(a)
      bin.paint(c,hover==='discard')
      for(const a of actors)if(a.y>=bin.y&&a.y<1158)draw(a)
      for(const shop of booths){
        if(!view.w||view.x>shop.x+128||view.x+view.w<shop.x-128||view.y>1250||view.y+view.h<1000)continue
        shop.tile??=merchantBooth(shop.id==='tailor')
        const behind=actors.some(a=>Math.abs(a.x-shop.x)<115&&a.y>=1020&&a.y<1158)
        c.save()
        if(behind)c.globalAlpha=.53
        if(hover===shop.id)c.filter='brightness(1.16)'
        c.drawImage(shop.tile,shop.x-124,1016,248,232)
        c.restore()
      }
      for(const a of actors)if(a.y>=1158)draw(a)
      if(fringe&&view.x<fringe.width){
        c.save()
        // Keep walkers visible under the western boughs.
        if(actors.some(a=>a.x<125&&a.y<653)){
          for(let y=0;y<fringe.height;y+=6){
            c.globalAlpha=.55+.45*Math.max(0,Math.min(1,(y-120)/48))
            c.drawImage(fringe,0,y,fringe.width,6,-190,435+y,fringe.width,6)
          }
        }else c.drawImage(fringe,-190,435)
        c.restore()
      }
      if(trail&&view.x+view.w>trail.x)trail.paint(c,actors,size)
      // The south parapet occludes both the local party and visitors.
      if(bridgeFront&&view.x<2010+bridgeFront.width&&view.x+view.w>2010){
        c.drawImage(bridgeFront,2010,575)
      }
    },
    afterLight(c,view,t,night){
      if(river)river.lights(c,reduced?1:t,night)
      else pool.lights(c,reduced?1:t,night)
      if(!river&&night>0)for(const {x} of booths){
        c.save()
        c.globalAlpha=Math.min(1,night)*.72
        c.globalCompositeOperation='lighter'
        for(const u of [x-80,x+80]){
          const g=c.createRadialGradient(u,1132,0,u,1132,57)
          g.addColorStop(0,'#ffc46a');g.addColorStop(.25,'#ff8a3644');g.addColorStop(1,'#ff731900')
          c.fillStyle=g;c.fillRect(u-58,1074,116,116)
        }
        c.restore()
      }
      const placed=[]
      for(const [id,b] of bubbles){
        const a=look(b)
        if(!a||b.expires<performance.now()){b.el.remove();bubbles.delete(id);continue}
        const x=(a.x-view.x)*view.z,y=(a.y-size-15-view.y)*view.z
        b.el.hidden=x<0||x>innerWidth||y>innerHeight||y<0
        if(b.el.hidden)continue
        const w=b.el.offsetWidth,h=b.el.offsetHeight
        const l=Math.max(6,Math.min(innerWidth-w-6,x-w/2))
        let top=y-h
        for(const p of placed)if(l<p.r&&l+w>p.l&&top+h>p.t&&top<p.b)top=p.t-h-6
        top=Math.max(5,top)
        placed.push({l,r:l+w,t:top,b:top+h})
        b.el.style.transform='translate('+Math.round(l)+'px,'+Math.round(top)+'px)'
      }
    }
  }
}

// Two small timber shops on either side of the south walk. The silhouettes
// are cached at two world pixels per texel, like the market bin.
function merchantBooth(cloth){
  const el=document.createElement('canvas')
  el.width=124;el.height=116
  const c=el.getContext('2d')
  const ink='#352439',dark='#563040',walnut='#824337',wood='#b2643a',trim='#e6924b',gold='#ffc65d',cream='#ffe19c'
  const dyes=cloth?['#66274b','#a8345a','#df4d65','#ff8d7b']:['#164150','#1c675e','#299172','#69c696']
  const r=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)}
  function oval(x,y,w,h,t){
    for(let j=-h;j<=h;j++){
      const dx=Math.round(w*Math.sqrt(1-(j/(h+.4))**2))
      r(x-dx,y+j,2*dx+1,1,t)
    }
  }
  function panel(x,y,w,h,t=wood){
    r(x,y,w,h,ink);r(x+1,y+1,w-2,h-2,walnut)
    r(x+2,y+1,w-4,h-4,t);r(x+2,y+1,w-4,1,trim)
    if(w>10)for(let u=4;u<w-5;u+=15){
      r(x+u,y+2,Math.min(4,w-u-3),1,'#ffba552e')
      r(x+u+1,y+h-3,Math.min(6,w-u-4),1,'#42233455')
    }
  }
  oval(62,101,61,10,'#60303944')
  oval(62,100,53,7,'#46304299')
  for(let i=0;i<3;i++)panel(12-i*2,89+i*5,100+i*4,6)
  for(let i=0;i<8;i++)r(17+i*12,96,1,7,walnut)
  r(15,37,94,57,ink)
  for(let i=0;i<11;i++){
    const x=18+i*8
    r(x,43,7,49,i%3?dark:'#65353a');r(x,50,1,38,walnut)
  }
  for(const x of [12,103]){
    panel(x,39,9,59)
    r(x+2,40,1,55,trim)
    for(const y of [39,86]){r(x-1,y,11,5,ink);r(x,y+1,9,2,walnut);r(x+1,y+1,2,2,gold)}
  }
  function shirt(x,y,color,light){
    r(x+6,y-3,2,6,trim);r(x+4,y,6,18,ink);r(x+2,y+1,10,5,ink)
    r(x,y+3,14,6,ink);r(x+3,y+2,8,6,color);r(x+1,y+4,12,4,color)
    r(x+3,y+6,8,11,ink);r(x+4,y+5,6,11,color)
    r(x+5,y+1,4,2,ink);r(x+6,y+3,2,1,light);r(x+4,y+9,1,6,light)
    r(x+4,y+10,6,1,light);r(x+6,y+10,2,1,gold)
    r(x+2,y+4,1,2,light);r(x+10,y+3,2,1,light)
    r(x+4,y+3,1,3,light);r(x+6,y+5,1,4,'#ffecad77')
    r(x+7,y+6,1,1,gold);r(x+7,y+8,1,1,gold)
    r(x+9,y+5,1,11,'#48234455');r(x+6,y+15,4,1,'#48234455')
  }
  if(cloth){
    panel(26,57,71,5)
    for(const [i,t] of ['#5683af','#a8bf62','#f4cb88','#c84159'].entries())
      shirt(28+17*i,62,t,i===2?'#ffefd2':cream)
    panel(24,82,76,14)
    for(let x=26;x<97;x+=10)r(x,84,1,9,walnut)
    panel(21,80,82,5)
    for(const [i,t] of ['#c64256','#635b9c','#f3b963'].entries()){
      const x=30+i*21
      r(x,79,17,18,ink);r(x+1,80,15,16,t)
      for(const u of [x+2,x+13])r(u,81,1,15,cream)
      r(x+1,93,15,1,cream)
      r(x+4,82,8,1,'#ffd89175')
      for(const u of [3,5,7,9,11,13])r(x+u,95,1,2,cream)
      for(const [u,v] of [[5,0],[6,1],[7,2],[8,3],[9,2],[10,1],[11,0]])r(x+u,86+v,1,1,cream)
    }
  }else{
    panel(29,56,30,38)
    panel(27,54,34,5)
    for(let i=0;i<2;i++){
      const x=31+i*13
      panel(x,59,13,28,walnut)
      r(x+6,65,1,7,gold);r(x+3,65,3,2,gold);r(x+7,64,3,2,gold);r(x+6,66,2,2,gold)
      r(x+(i?2:9),76,2,3,gold)
    }
    panel(65,74,30,5)
    for(const x of [67,88])panel(x,78,5,17)
    for(const x of [71,77,85]){r(x,66,4,9,dark);r(x+1,67,2,7,wood)}
    panel(68,65,22,4)
    oval(78,63,4,2,'#204d48');r(75,59,7,5,'#469878');r(75,60,1,3,'#b6d384')
    for(const [x,y] of [[74,57],[78,55],[82,57]]){
      oval(x,y+1,3,2,'#61743e');oval(x,y,2,2,'#e75059');r(x,y,1,1,gold)
    }
    for(const x of [59,92]){
      panel(x,80,13,11,walnut);panel(x-1,89,15,6)
      r(x,95,2,5,dark);r(x+11,95,2,5,dark)
      r(x+2,83,9,5,dark);r(x+3,83,7,4,'#bb3852');r(x+4,84,4,1,'#f5826b')
      r(x,90,13,2,'#cd4457');r(x+1,90,8,1,'#ffac75')
    }
  }
  // Graded striped canvas, brass end caps and golden stitched scallops.
  for(let j=0;j<21;j++){
    const x=18-Math.floor(j*.64),w=124-2*x
    r(x-2,21+j,w+4,2,ink)
    for(let i=0;i<9;i++){
      const u=x+Math.round(i*w/9),v=x+Math.round((i+1)*w/9)
      const tone=j<3?2:j<8?3:j<15?2:1
      r(u,21+j,v-u,1,i%2?[walnut,'#d99053','#ffc87a','#ffe4a5'][tone]:dyes[tone])
      r(u,21+j,1,1,i%2?'#c17147':dyes[0])
      r(v-2,21+j,1,1,'#3513332e')
      r(u+2,21+j,1,1,'#fff5bd44')
      if(j===12+i%4)r(u+3,21+j,3,1,'#ffed9855')
    }
  }
  for(let i=0;i<9;i++){
    const x=8+12*i,d=i%2?['#8d493b','#d27f47','#ffbe6c','#ffe5a9']:dyes
    r(x-1,41,14,9,ink);r(x+1,50,10,2,ink)
    r(x,41,12,7,d[1]);r(x+1,41,10,8,d[2]);r(x+2,48,8,2,d[1])
    r(x+1,42,10,1,d[3]);r(x+2,48,8,1,cream)
  }
  panel(11,18,102,5)
  for(const x of [14,101]){
    for(let i=0;i<7;i++){
      const u=x+i%3*3,v=14+i*2
      r(u,v,4,3,'#365139')
      r(u+1,v-1,2,3,i%2?'#74a53d':'#92ba56')
      if(i===2||i===5)r(u+2,v,2,2,'#fff6bf')
    }
  }
  for(const x of [14,109]){r(x,11,2,8,ink);oval(x,11,2,3,walnut);r(x,9,1,3,gold)}
  // Hand-cut 5 x 7 sign lettering, independent of the browser font.
  const glyphs={T:[31,4,4,4,4,4,4],A:[14,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],L:[16,16,16,16,16,16,31],
    O:[14,17,17,17,17,17,14],R:[30,17,17,30,20,18,17],F:[31,16,16,30,16,16,16],U:[17,17,17,17,17,17,14],
    N:[17,25,25,21,19,19,17],E:[31,16,16,30,16,16,31]}
  const label=cloth?'TAILOR':'FURNITURE',a=62-3*label.length
  panel(a-9,8,2*(62-a)+18,18,dark)
  for(const x of [a-6,121-a+6])r(x,16,2,2,gold)
  for(const [i,ch] of [...label].entries())glyphs[ch].forEach((row,j)=>{
    for(let k=0;k<5;k++)if(row&(16>>k))r(a+6*i+k,13+j,1,1,j>5?gold:cream)
  })
  for(const x of [22,102]){
    r(x,50,1,8,ink);r(x-3,54,7,9,ink);r(x-2,55,5,6,'#ff9737')
    r(x-1,56,3,4,'#fff6ac');r(x-2,53,5,1,trim);r(x,62,1,2,gold)
  }
  for(const x of [9,114]){
    oval(x,101,8,3,'#45343e88');panel(x-5,92,10,10,walnut)
    for(let i=0;i<5;i++)r(x-4+i*2,95,1,4,i%2?trim:wood)
    for(const [j,u] of [-4,2,-2,5,0].entries()){
      oval(x+u,91-j,3,3,j%2?'#3b7c4f':'#639441')
      r(x+u-1,88-j,2,2,j%2?cream:'#f58b73')
    }
  }
  return el
}
