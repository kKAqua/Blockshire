import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const src=['core','shops','heritage','smithyard','stalls','rooms','path','placement','plan']
  .map(name=>readFileSync(new URL('./buildings/'+name+'.js',import.meta.url),'utf8')).join('\n')
function village(){
  const document={createElement:()=>({getContext:()=>({putImageData(){}})})}
  return runInNewContext(src+'\n;({sites,street,cameraTurn,projectModel,renderSite,door,route,'+
    'walkable,visibleStep,lotsOverlap,placementIssue,layoutIssue,townObstacles})',
    {atob,Math,document,ImageData:class{}})
}

test('all 360 bearings project each building and mirrored entrance onto the correct lot',()=>{
  const {sites,street,cameraTurn,projectModel}=village()
  for(const s of sites)for(let angle=0;angle<360;angle++){
    s.turn=angle/90
    const {V}=projectModel({faces:[],lights:[]},{
      w:1,h:1,ox:s.x,oy:s.y,s:s.scale,flip:s.flip,turn:cameraTurn(s)
    })
    for(const [x,z] of [[s.dx,s.dz],[-s.a,s.b],[s.a,s.b]]){
      const [a,b]=street(s,x,z),[u,v]=V([x,0,z])
      assert(Math.hypot(u-a,v-b)<1e-7,s.id+' '+angle)
    }
  }
})

test('rendered roofs and signs remain inside the canvas away from cardinal angles',()=>{
  const {sites,renderSite,cameraTurn}=village()
  for(const [i,s] of sites.entries()){
    s.turn=(17+i*37)/90
    const {img,w,h}=renderSite(s,'outside',cameraTurn(s),{world:true})
    const alpha=(x,y)=>img[4*(x+w*y)+3]
    for(let x=0;x<w;x++)assert(!alpha(x,0)&&!alpha(x,h-1),s.id)
    for(let y=0;y<h;y++)assert(!alpha(0,y)&&!alpha(w-1,y),s.id)
    assert(img.some(v=>v),s.id)
  }
})

test('a diagonal separation visible only on the second foundation is preserved',()=>{
  const {street,lotsOverlap}=village()
  const a={x:0,y:0,a:50,b:5,scale:1,turn:13/90},b={...a,turn:33/90}
  const delta=20*Math.PI/180,clearance=10+55*Math.sin(delta)+10*Math.cos(delta)
  for(const gap of [-.01,.01]){
    const [x,y]=street(b,0,clearance+gap),other={...b,x,y}
    assert.equal(lotsOverlap(a,other),gap<0)
    assert.equal(lotsOverlap(other,a),gap<0)
  }
})

test('foot traffic follows a rotated rectangular stall and movable obstacles invalidate its location',()=>{
  const {sites,street,visibleStep,walkable,layoutIssue,door,route,townObstacles,placementIssue}=village()
  const s=sites.find(s=>s.id==='trade')
  Object.assign(s,{x:795,y:885})
  const p=(x,z)=>street(s,x,z)
  for(let a=0;a<360;a++){
    s.turn=a/90
    assert(!walkable(...p(44,0)))
    assert(walkable(...p(0,44)))
    assert(!visibleStep(p(44,-42),p(44,42)))
    assert(visibleStep(p(-58,44),p(58,44)))
  }
  s.turn=37/90
  assert.equal(layoutIssue(),'')
  assert.deepEqual(route([1110,925],door(s)).at(-1),p(0,48))
  townObstacles.push([...p(37,12),8,6,'新路灯'])
  assert.match(placementIssue(s),/新路灯/)
})
