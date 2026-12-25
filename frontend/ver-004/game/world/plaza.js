// Runs in the opaque scene frame. No storage, network or wallet access.
// Project saved Editor coordinates once for both layers and spawn points.
// Coordinates beyond the old 1672 × 941 atlas are already world positions.
globalThis.plazaPosition=function(x,y){
  if(x>1672||y>941)return [x,y]
  if(x>=895&&x<=1296&&y>=400&&y<=643)return [x+610,y+301]
  if(x>760&&x<=1055&&y<400)return [x+500,y]
  if(x<=760)return y<605?[x+110,y+18]:[x+166,y+298]
  return y>575?[x+548,y+382]:[x+578,y+12]
}
globalThis.createSquare=function({scene,BS,people,reduced}){
  document.body.classList?.add('in-plaza')
  const pool=makeWishingPool(),bin=makePlazaBin(),peers=new Map(),bubbles=new Map()
  const send=payload=>parent.postMessage({channel:'blockshire:world:3',type:'plaza',...payload},location.origin)
  const dist=(x,y)=>Math.hypot((x-1156)/238,(y-680)/132)
  const faces={left:'left',right:'right',down:'front',up:'back'}
  let last=-Infinity,figure='sprout',art,actors=[],size,me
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
    if(e.key==='Enter'&&!e.repeat&&!document.getElementById('plaza-notices')?.open){e.preventDefault();send({cmd:'chat'})}
  })
  return {
    arrival(spawn){
      const entry=new URLSearchParams(BS.query).get('arrival')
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
    nextTo:p=>dist(p.x,p.y)<1.32,
    nearBin:bin.near,
    pick(x,y){
      const hit=actors.findLast(a=>Math.abs(a.x-x)<size*.38&&y>=a.y-size&&y<a.y+5)
      if(bin.contains(x,y)&&(!hit||hit.y<bin.y))return 'discard'
      if(hit)return 'player:'+hit.id
      if(dist(x,y)<1||Math.abs(x-1156)<87&&y>=441&&y<640)return 'wish'
    },
    inspect(id){
      if(id==='wish'||id==='discard')send({cmd:id})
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
      const draw=a=>{
        if(a===me)BS.follow(c,player,t,2*scale)
        cast(a.hero,a.x,a.y,a.face,size,a.walk,a.stride,true,a.dressed)
      }
      for(const a of actors)if(a.y<680)draw(a)
      const behind=actors.some(a=>Math.abs(a.x-1156)<95&&a.y>445&&a.y<570)
      if(behind)c.globalAlpha=.65
      pool.paint(c,reduced?1:t,figure,art)
      c.globalAlpha=1
      for(const a of actors)if(a.y>=680&&a.y<bin.y)draw(a)
      bin.paint(c,hover==='discard')
      for(const a of actors)if(a.y>=bin.y)draw(a)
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
      pool.lights(c,reduced?1:t,night)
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
