import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const names=['core','shops','heritage','smithyard','stalls','rooms','inn','workshops','path']
const src=names.map(f=>readFileSync(new URL('./buildings/'+f+'.js',import.meta.url),'utf8')).join('\n')
const ctx={putImageData(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})}
const {sites,roomPlan,siteModel,renderSite,walkable,visibleStep,navigationMask,modelKit,projectModel}=
  runInNewContext(src+'\n;({sites,roomPlan,siteModel,renderSite,walkable,visibleStep,navigationMask,modelKit,projectModel})',
    {atob,Math,ImageData:class{},document:{createElement:()=>({getContext:()=>ctx})}})

test('all ten floor plans expand usable space while reserving one stairwell',()=>{
  // Ground and upper walkable cells in the original 130 × 92 furnished plan.
  const original={tavern:[3398,6014],forge:[4618,6379],fishery:[4352,5604],
    tailor:[3635,5864],furnisher:[5332,5802]}
  assert(roomPlan.halfX*roomPlan.halfZ>=5*65*46)
  for(const s of sites.filter(s=>!s.small))for(const mode of ['ground','upper']){
    const r=siteModel(s,mode,0)
    const {mask,point}=navigationMask(r),key=s.id+' '+mode
    assert(mask.reduce((a,b)=>a+b,0)>=5*original[s.id][+r.upper],key)
    assert(!walkable(143,-84,r)&&!visibleStep([96,-82],[151,-82],r))
    assert(walkable(...roomPlan.bottom,r)&&walkable(...roomPlan.top,r))
    assert(!walkable(152,0,r)&&!walkable(0,-106,r))
    if(r.maid)assert(!walkable(...roomPlan.maid,r))
    // Compare the accelerated mask against direct collision sampling.
    for(let i=0;i<mask.length;i+=71)assert.equal(!!mask[i],walkable(...point(i),r),key)
    const furniture=r.parts.filter(p=>!['wall','shelf','rug','accent'].includes(p.type)&&!p.hidden)
    for(const [i,p] of furniture.entries()){
      assert(Math.abs(p.x)+p.w/2<=156&&Math.abs(p.z)+p.d/2<=110,key+' '+p.name)
      for(const q of furniture.slice(i+1)){
        assert(Math.abs(p.x-q.x)>=(p.w+q.w)/2||Math.abs(p.z-q.z)>=(p.d+q.d)/2,
          key+' '+p.name+' / '+q.name)
      }
    }
  }
})

test('a larger floor preserves player scale, compact exports and the original exploded stair',()=>{
  const s=sites.find(s=>s.id==='tavern')
  const live=renderSite(s,'ground',0,{w:1056,h:790})
  const card=renderSite(s,'ground',0,{w:624,h:454,fit:true})
  assert(live.s>=6.16&&live.w>2100&&live.h>1300&&live.w*live.h<4_500_000)
  assert(live.maid&&live.img&&live.spacious&&!live.idmap)
  assert.equal(card.w,624)
  assert.equal(card.h,454)
  assert(card.s<live.s)
  const model=siteModel(s,'exploded',0)
  const stairs=model.faces.filter(p=>p[4]==='Stairs')
  assert(stairs.length>0)
  for(const [points] of stairs)for(const [x,,z] of points)assert(x>=40&&x<=65&&z>=-45&&z<=12)
})

test('wide indoor scanline clipping preserves the edges of long diagonal boards',()=>{
  const mesh=modelKit()
  mesh.box(0,-1,0,312,2,220,'#8c4327')
  mesh.box(-61,3,0,.52,1.4,215,'#b05032')
  mesh.beam([-152,9,-104],[152,33,103],2.7,'#bf8e4c')
  const options={w:630,h:448,s:1.55,ox:315,oy:217}
  for(let turn=0;turn<4;turn++){
    const original=projectModel(mesh,{...options,turn})
    const clipped=projectModel(mesh,{...options,turn,isRoom:true})
    assert(Buffer.from(original.img).equals(Buffer.from(clipped.img)))
  }
})
