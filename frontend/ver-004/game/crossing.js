// In the scene frame there are only drawing and movement intents. The
// outer editor owns all practice state, costs and eligibility checks.
;(()=>{
  let fixed=false,ready=false,burst=-10,region=-1
  const origin=location.protocol==='about:'?parent.location.origin:location.origin
  const channel='bs:crossing:1'
  const send=(type,data)=>parent.postMessage({channel,type,region,...data},origin)
  function y(x){return x<=800?317:window.forestTrail.path(Math.min(1170,x))}
  function free(x,v,r){
    if(x<609)return
    if(v>=206&&v<=222&&x<=(r===1?734:744))return true
    if(x>=626&&x<=1172){
      if((r===1||x<800)&&v>=305&&v<=328)return r===1||fixed||x<=674
      if(r!==1&&x>=800)return fixed&&Math.abs(v-y(x))<=13
    }
    if((x>630&&v>299&&v<333)||x>650)return false
  }
  const atGate=(s)=>s.region===1||fixed
  function guide(s){
    return !atGate(s)?{x:652,y:317}:{x:1162,y:s.region===1?317:y(1162)}
  }
  function hit(s){
    const at=guide(s)
    return {kind:'crossing',at,destination:fixed?'Scout':s.region===1?'Repair skiff':'Repair bridge',repair:!fixed}
  }
  function near(s){
    if(!s.actor||s.indoor||s.ranch||!ready)return
    const g=hit(s)
    if(Math.hypot(s.actor.x-g.at.x,s.actor.y-g.at.y)<(atGate(s)?30:26))return g
  }
  function pick(s,p){
    if(!ready||s.ranch||s.indoor||!s.actor)return
    const {x,y:v}=p
    if(!atGate(s)){
      if((x>628&&x<=798&&v>=288&&v<=354)||(Math.abs(x-670)<24&&v>=242&&v<289))return hit(s)
    }else{
      const a=guide(s)
      if((s.region===1?x>=1141&&x<=1268:x>=1139&&x<=1208)&&v>a.y-98&&v<a.y+32)return hit(s)
    }
  }
  function use(s,g){
    const live=near(s)
    if(!live||s.editing||g.repair!==live.repair)return
    send(g.repair?'repair':'scout',{x:s.actor.x,y:s.actor.y})
  }
  addEventListener('message',e=>{
    const d=e.data
    // Design is an inline frame hosted by the scene editor. Its gate runs
    // in the enclosing workspace. The isolated play frame accepts only its parent.
    const sourceOK=e.source===parent||(location.protocol==='about:'&&e.source===parent.parent)
    if(!sourceOK||e.origin!==origin||d?.channel!==channel||d.region!==region)return
    if(d.type==='walk'){dispatchEvent(new Event('crossing-walk'));return}
    if(d.type!=='sync')return
    const changed=fixed!==!!d.fixed
    fixed=!!d.fixed
    if(changed&&fixed&&ready&&d.animate)burst=performance.now()/1000
    ready=true
    if(changed)dispatchEvent(new Event('crossing-change'))
  })
  const set=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  function sign(c,x,v,t,repair,close){
    c.save()
    c.translate(Math.round(x),Math.round(v+Math.sin(t*2.9)*1.5))
    // Miniature enamel waymarker, a brass hammer or mint paw.
    const ink='#211c31',gold='#ffd27e'
    set(c,ink,-9,-8,18,15);set(c,ink,-7,-10,14,19);set(c,ink,-4,9,8,2);set(c,ink,-2,11,4,2)
    set(c,gold,-8,-7,16,13);set(c,gold,-6,-9,12,17);set(c,gold,-2,8,4,2)
    set(c,repair?'#78412d':'#154950',-7,-6,14,11);set(c,repair?'#78412d':'#154950',-5,-8,10,15)
    if(repair){
      for(let i=0;i<8;i++)set(c,'#ffc46c',-5+i,3-i,2,2)
      for(let i=0;i<5;i++)set(c,'#fff0c7',i-1,i-6,3,3)
    }else{
      for(const [u,w] of [[-5,-2],[-2,-5],[1,-5],[4,-2]])set(c,'#97ffce',u-1,w,2,3)
      set(c,'#97ffce',-2,-1,4,5);set(c,'#97ffce',-4,1,8,3)
    }
    if(close){
      const title=repair?'Repair':'Scout'
      c.font='10px "BlockShire Pixel", monospace';c.textAlign='center'
      set(c,ink,-22,-27,44,15);set(c,gold,-21,-26,42,13);set(c,'#28303b',-20,-25,40,11)
      c.fillStyle='#fff3c7';c.fillText(title,0,-16,38)
    }
    c.restore()
  }
  function paint(c,s,v,t,front){
    if(region!==s.region){
      region=s.region;fixed=ready=false
      send('init')
    }
    const coast=s.region===1,snow=s.region===2,a=s.actor||{x:0,y:0}
    if(v.x+v.w<(coast?608:522))return
    // The woodland cuts crowns from the plains' tree-only atlas. The coast,
    // highlands and the bridge (including its shrubs) always use original art.
    const terrain=s.art.terrain||s.art.bg,scene=globalThis.BS
    const img=s.region===0?scene?.foliage?.(terrain,'farm0',scene.season?.()??1)??terrain:terrain
    c.save()
    if(coast){
      window.coastTrail[front?'front':'back'](c,img,t,fixed,a.x,a.y)
    }else{
      if(!front){
        window.forestTrail.back(c,img,t,fixed,snow)
        window.stoneBridge(c,terrain,t,fixed,snow,false)
      }else{
        window.stoneBridge(c,terrain,t,fixed,snow,true)
        window.forestTrail.front(c,img,t,fixed,a.x,a.y,snow)
      }
    }
    c.restore()
    if(!front)return
    const age=performance.now()/1000-burst
    if(!s.reduced&&age<1.35){
      c.save()
      for(let i=0;i<49;i++){
        const dt=age-(i%9)*.06
        if(dt<=0||dt>.8)continue
        const x=Math.round((coast?1215:715)+Math.sin(i*73.1)*(coast?34:47)*(1+dt*.3))
        const y=Math.round(325-dt*(35+55*(i%5)/5))
        c.globalAlpha=Math.min(1,1.8-dt*2.1)
        set(c,i%3?'#ffe696':'#fffdec',x,y,i%2?2:3,2)
        if(i%4===1)set(c,'#fffad7',x+1,y-2,1,6)
      }
      c.restore()
    }
    if(ready&&!s.editing&&(coast||!fixed||a.x>1055))sign(c,coast?1162:fixed?1187:670,coast?261:fixed?y(1170)-51:274,t,!fixed,!!near(s))
  }
  window.Crossing={get fixed(){return fixed},free,paint,pick,near,use,guide,y}
})()
