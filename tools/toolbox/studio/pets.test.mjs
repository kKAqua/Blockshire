import test from 'node:test'
import assert from 'node:assert/strict'
import * as studio from '../pet-flight.mjs'
import {flying,flightStep,cadence,pixels,faces,actions,timing,cell} from '../pet-motion.mjs'
import {rules} from '../../editor/encounters/rules.mjs'
import {openDesign,packageDesign} from './house-model.mjs'

test('all 90 clips animate with transparent margins',()=>{
  assert.equal(timing.walk*8,880)
  assert.deepEqual(faces,['front','side','back'])
  assert.deepEqual(actions,['idle','walk'])
  for(let id=1;id<=15;id++)for(const action of actions){
    const views=new Set()
    for(const face of faces){
      const frames=new Set()
      for(let f=0;f<8;f++){
        const g=pixels(id,face,action,f)
        assert.equal(g.length,cell*cell)
        assert.ok(g.filter(Boolean).length>50)
        assert.ok(g.every((color,i)=>!color||(
          /^#[a-f0-9]{6}$/i.test(color)&&i>=cell&&i<cell*(cell-1)&&i%cell>0&&i%cell<cell-1
        )),[id,action,face,f].join('/'))
        frames.add(g.join(','))
      }
      assert.ok(frames.size>=4)
      views.add([...frames].join(';'))
    }
    assert.equal(views.size,3)
  }
})

test('biome recipes and relative Taming modifiers',()=>{
  const bs={get:key=>({name:key,image:key}),talent:key=>({list:[{name:'Taming',bps:({'GenesisCharacters/1/8':1500,'Farms/1/2':500})[key]||0}]})}
  for(let id=1;id<=15;id++){
    const r=rules(bs,id,0)
    assert.equal(r.ticks,[900,600,450,300,150][(id-1)%5])
    assert.equal(r.food.length,id%5===0?2:1)
  }
  assert.equal(rules(bs,12,8).percent,60)
  assert.equal(rules(bs,1,0).percent,80)
  assert.deepEqual(rules(bs,5,0).food.map(o=>o.name),['Farm/1/4015','Farm/1/4014'])
  assert.deepEqual(rules(bs,10,0).food.map(o=>o.count),[50,10])
})

test('finalizing and reopening a pet preserves all strips and keeps talents out of traits',()=>{
  const id={trait_type:'Design ID',value:'12'},bonus={trait_type:'Bonus (bps)',value:600}
  const a={id:12,key:'Wildlife/1/12',collection:'Wildlife',name:'Frost Fox',revision:1,
    assets:{front:'f',side:'s',back:'b'},image:'image',metadata:{attributes:[id,bonus]}}
  const bs={seed:()=>a,get:()=>a,designTraits:()=>[],isTalent:k=>k===bonus.trait_type,reserved:()=>true,traitId:k=>k.toLowerCase()}
  const d=openDesign(a,bs)
  for(const f of faces)for(const m of actions)d.art[f+'-'+m]='test-'+f+m
  const final=packageDesign(a,d,'portrait',bs)
  assert.deepEqual(openDesign(final,bs).art,d.art)
  assert.deepEqual(final.metadata.attributes[0],id)
  assert.ok(!final.metadata.attributes.some(t=>bs.isTalent(t.trait_type)))
})

test('winged companions use eight airborne poses then settle on the original idle cel',()=>{
  const species=[5,7,9,13,15]
  for(let id=1;id<=15;id++){
    assert.equal(flying(id),species.includes(id))
    if(!flying(id))continue
    assert.ok(cadence(id,'walk')<timing.walk)
    for(const face of faces){
      const rest=pixels(id,face,'idle',0)
      const poses=new Set(Array.from({length:8},(_,f)=>pixels(id,face,'walk',f).join(',')))
      assert.equal(poses.size,8)
      assert.equal(poses.has(rest.join(',')),false)
      assert.deepEqual(pixels(id,face,'idle',0),rest)
    }
  }
  let h=0
  for(let i=0;i<6;i++)h=flightStep(h,true,.04)
  assert.equal(h,1)
  h=flightStep(h,false,.04)
  assert.ok(h>0&&h<1)
  for(let i=0;i<7;i++)h=flightStep(h,false,.04)
  assert.equal(h,0)
})

test('Studio flight folds back to the original cel and holds its feet through the full stroke',()=>{
  for(let id=1;id<=15;id++){
    assert.equal(studio.flying(id),[5,7,9,13,15].includes(id))
    if(!studio.flying(id))continue
    const period=studio.cadence(id,'walk')*8
    assert.equal(studio.frameAt(id,period),0)
    assert.deepEqual(studio.poseAt(id,32),studio.poseAt(id,0))
    for(const [v,face] of faces.entries()){
      let origin,body,wingDepth=0
      const ctx={
        save(){wingDepth++},restore(){wingDepth--},
        scale(){},transform(){},translate(){},
        fillRect(x,y){
          if(!wingDepth)body[(y-origin[1])*64+x-origin[0]]=this.fillStyle
        }
      }
      function pose(frame,level){
        body=Array(64*64).fill(null)
        origin=studio.restOrigin(id,face)
        origin[1]-=studio.poseAt(id,frame,level).lift
        studio.paintFlight(ctx,id,face,frame,level)
        assert.equal(wingDepth,0)
        return body
      }
      assert.deepEqual(pose(0,0),pixels(id,face,'idle',0))
      for(let i=0;i<4;i++){
        const cel=studio.airBody(id,v,i)
        assert.equal(cel.length,4096)
        assert.ok(cel.every(color=>color===null||/^#[a-f0-9]{6}$/i.test(color)))
      }
      const held=pose(0,1)
      assert.notDeepEqual(held,pixels(id,face,'idle',0))
      for(let i=1;i<32;i++)assert.deepEqual(pose(i,1),held)
      assert.deepEqual(pose(26,0),pixels(id,face,'idle',0))
    }
    const tips=Array.from({length:32},(_,i)=>studio.poseAt(id,i).shape)
    assert.ok(Math.max(...tips.map(a=>a[2]))>=72)
    assert.ok(Math.max(...tips.map(a=>a[3]))-Math.min(...tips.map(a=>a[3]))>=102)
  }
})

test('Coral Phoenix tucks the raised plume behind the cheek in front flight only',()=>{
  const idle=pixels(9,'front','idle',0)
  assert.ok(idle[22*cell+14])
  for(let drop=0;drop<4;drop++){
    const air=studio.airBody(9,0,drop)
    for(let y=20;y<=40;y++){
      const row=air.slice(y*cell,(y+1)*cell)
      assert.ok(row.findIndex(Boolean)>=17,'stray plume at row '+y)
    }
    for(const [x,y] of [[20,26],[17,31],[18,34],[21,37],[43,38],[49,48]]){
      assert.ok(idle[y*cell+x])
      assert.equal(air[y*cell+x],idle[y*cell+x])
    }
  }
  assert.deepEqual(pixels(9,'front','idle',0),idle)
})

test('old pet compositions reopen on Punk Blue without changing stored finals or houses',()=>{
  const store={get:()=>item,designTraits:a=>a.metadata.attributes}
  const item={id:9,key:'Wildlife/1/9',collection:'Wildlife',name:'Coral Phoenix',revision:2,
    image:'gold portrait',metadata:{attributes:[{trait_type:'Background Color',value:'#eab978'}]},
    composition:{background:'#eab978',layers:[{id:'source',zoom:82}]},
    assets:{source:'layer',front:'f',side:'s',back:'b','front-walk':'imported'}}
  const original=structuredClone(item)
  const d=openDesign(item,store)
  assert.equal(d.composition.background,'#638596')
  assert.deepEqual(d.art,item.assets)
  assert.deepEqual(item,original)
  assert.equal(openDesign({...item,collection:'Houses'},store).composition.background,'#eab978')
})

test('recognize legacy motion by exact pixels, even if a browser re-encodes the PNG',async()=>{
  const {matchesLegacy,resolveFlight}=await import('./flight-upgrade.mjs')
  for(const id of [5,7,9,13,15])for(const face of faces){
    const rgba=new Uint8ClampedArray(cell*cell*8*4)
    for(let frame=0;frame<8;frame++)pixels(id,face,'walk',frame).forEach((color,i)=>{
      if(!color)return
      const j=4*((i>>6)*cell*8+frame*cell+i%cell),rgb=parseInt(color.slice(1),16)
      rgba.set([rgb>>16,rgb>>8&255,rgb&255,255],j)
    })
    assert.ok(await matchesLegacy(id,face,rgba),id+'/'+face)
    rgba[3]=255
    assert.equal(await matchesLegacy(id,face,rgba),false)
  }
  const art={'front-walk':'keep'}
  assert.equal(await resolveFlight(1,art),art)
})

test('Studio keeps a steady body size and distinct, crisp wing and body pixels',()=>{
  const rest=studio.framing(0)
  assert.equal(rest.scale,1)
  for(let i=0;i<=100;i++){
    const {scale,zoom}=studio.framing(i/100)
    const ratio=scale*zoom/rest.zoom
    assert.ok(ratio>=.96&&ratio<=1.001)
  }
  const cruise=studio.framing(1)
  assert.equal(cruise.zoom,1)
  assert.equal(studio.previewSize,studio.viewport*2)
  for(const id of [5,7,9,13,15])for(const [v,face] of faces.entries()){
    const expected=studio.airBody(id,v,3).filter(Boolean)
    for(const f of [0,6,14,25]){
      let depth=0,count=0
      const ctx={
        save(){depth++},restore(){depth--},
        scale(){},translate(){},transform(){},
        fillRect(x,y,w,h){
          if(depth)return
          assert.equal(this.fillStyle,expected[count++])
          assert.equal(w*2,3)
          assert.equal(h*2,3)
          assert.ok(Number.isInteger(x*2)&&Number.isInteger(y*2))
          assert.ok(x>=0&&y>=0&&x+w<=studio.viewport&&y+h<=studio.viewport)
        }
      }
      studio.paintFlight(ctx,id,face,f,1,cruise)
      assert.equal(count,expected.length)
    }
  }
})
