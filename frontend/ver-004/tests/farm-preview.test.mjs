import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {paintFarm,createFarmPreviews,farmPicture} from '../game/farm-preview.mjs'

test('NFT previews compose the equipped house over the current ground, crossing and crops',()=>{
  for(const farm of [0,1,2])for(const repaired of [false,true]){
    const events=[]
    const terrain={},home={},composite={}
    const painter={
      landscape(source,id,r,bg){
        assert.equal(source,home)
        assert.equal(id,2)
        assert.equal(r,farm)
        assert.equal(bg,terrain)
        return composite
      },
      forestTrail:{
        back:()=>events.push('woodland'),
        front:()=>events.push('leaves')
      },
      stoneBridge(ctx,bg,time,fixed,snow,front){
        assert.equal(bg,terrain)
        assert.equal(fixed,repaired)
        assert.equal(snow,farm===2)
        events.push(front?'parapet':'bridge')
      },
      coastTrail:{
        back(ctx,bg,time,fixed){assert.equal(fixed,repaired);events.push('coast')},
        front(ctx,bg,time,fixed){assert.equal(fixed,repaired);events.push('surf')}
      },
      kinds:['wheat'],fields:[{x:10,y:50},{x:30,y:60}],furniture:()=>[['cart',10,80]],
      drawBed(){},drawCrop:(ctx,x,y,kind,phase)=>events.push(kind+phase),
      drawLock:(ctx,x,y,next)=>events.push(next?'next':'locked'),
      drawProp:(ctx,kind)=>events.push(kind)
    }
    const context={save(){},restore(){},drawImage(img){assert.equal(img,composite);events.push('ground')}}
    const plots=[{crop:0,used:true,mature:true},{locked:true}]
    const beds=[{kind:0,phase:3},{locked:true}]
    paintFarm(context,painter,terrain,home,{farm,house:2,season:1,repaired,...(repaired?{plots}:{beds})})
    const layers=['wheat3','next','cart']
    assert.deepEqual(events,farm===1?['ground','coast',...layers,'surf']:
      ['ground','woodland','bridge',...layers,'parapet','leaves'])
  }
})

test('a panel can reuse one preview without mixing copies, repairs, seasons, houses or crop changes',async()=>{
  const previews=createFarmPreviews({})
  const input={farm:0,key:0,house:0,season:1,repaired:false,beds:[{kind:0,phase:1}]}
  const initial=previews.farm(input)
  assert.equal(initial,previews.farm({...input}))
  for(const change of [{key:4294967296},{season:2},{house:1},{repaired:true},{beds:[{kind:0,phase:2}]}])
    assert.notEqual(initial,previews.farm({...input,...change}))
  assert.equal(await previews.farm({...input,house:-1}),null)
  assert.equal(await initial,null) // no image decoder in a bare Node session
})

test('rack and detail reuse the same uncropped artwork and never fall back to the old board',async()=>{
  let renders=0
  const farm=async()=>({toDataURL:()=>{renders++;return 'data:image/png;base64,AA=='}})
  const picture=farmPicture({farm},{})
  const image=()=>({style:{},isConnected:true})
  const tile=image(),detail=image(),gone=image(),failed=image()
  gone.isConnected=false
  picture(tile);picture(detail);picture(gone)
  farmPicture({farm:async()=>null},{})(failed)
  await new Promise(setImmediate)
  assert.equal(renders,1)
  assert.equal(detail.src,tile.src)
  assert.match(tile.src,/^data:image\/png;/)
  assert.equal(tile.style.objectFit,'contain')
  assert.equal(detail.style.objectFit,'contain')
  assert.equal(gone.src,undefined)
  assert.equal(failed.src,undefined)
  assert.match(failed.alt,/unavailable/)
})

test('generated art stays in sync with all playable crossing artists',()=>{
  const read=name=>readFileSync(new URL('../game/'+name,import.meta.url),'utf8')
  const module=read('world/farm-paint.mjs')
  for(const file of ['bridge.js','forest.js','coast.js'])
    assert.ok(module.includes(read(file)),file+' changed. Run node world/build.mjs --farm-preview.')
})
