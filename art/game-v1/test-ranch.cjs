'use strict'
// Offline gameplay regression. Run with Node and @napi-rs/canvas, no network or wallet.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {createCanvas,loadImage} = require('@napi-rs/canvas')
const dir = __dirname
const layout = require('./manifest.json').regions
const manifest = require(path.join(dir,'manifest.json'))
const html = fs.readFileSync(path.join(dir,manifest.extras['preview.game'].path),'utf8')
const code = html.split('<script>')[2].split('</script>')[0]
const src = JSON.parse(html.match(/const source=(\{[\s\S]*?\n\})\nconst el=/)[1].replace(/"\+\n"/g,''))
const localStorage = {getItem:()=>null,setItem:()=>{}}
const rng = Object.create(Math)
let seed=131
rng.random=()=>((seed=seed*16807%2147483647)/2147483647)

async function main(){
  const art={}
  for(const [k,data] of Object.entries(src)){
    art[k]=await loadImage(Buffer.from(data.split(',')[1],'base64'))
  }
  const canvas=createCanvas(1280,720),ctx=canvas.getContext('2d')
  const draws = new Set(), render=ctx.drawImage.bind(ctx)
  let paint=true
  ctx.drawImage=(image,...args)=>{
    draws.add(image)
    if(paint)render(image,...args)
  }
  const game=Function('localStorage','Math',code+';return studio')(localStorage,rng)(canvas,art)
  assert.equal(typeof game.pasture,'function','Build the ranch demo before running this test.')
  let t=0
  function tick(n=1){
    for(let j=0;j<n;j++){
      draws.clear()
      game.tick(t+=100)
      if(game.phase()==='ranch'){
        const {x,y}=game.location()
        assert(game.free(x,y),'non-walkable tile '+[x,y])
        for(const [l,top,r,b] of layout.farms[game.mode()].pens)
          assert(x<=l || x>=r || y<=top || y>=b,'entered a fenced pen at '+[x,y])
      }
    }
  }
  function press(k,n=1){
    game.input(k,true);tick(n);game.input(k,false)
  }
  function stepIntoRanch(map){
    game.click(895,668);tick()
    assert.equal(game.phase(),'ranch')
    assert.ok(art[map.ranch] && draws.has(art[map.ranch]),map.ranch+' was not drawn')
    assert(!draws.has(art['bg'+game.mode()]),'painted farm beneath ranch')
    assert.equal(game.pasture().pens.length,3)
  }
  for(const [i,map] of layout.farms.entries()){
    paint=true
    t=0
    game.start(i); tick(2)
    assert.equal(game.phase(),'farm')
    const orig=game.location()
    const fields=JSON.stringify(game.state().fields)
    stepIntoRanch(map)
    const state=()=>game.pasture()
    assert.equal(state().selected,1)
    assert.deepEqual(state().pens.map(p=>p.breed),map.animals)
    const type=map.animals[1],spec=layout.breeds[type]
    const food=()=>state().feed[spec.crop]
    const goods=()=>state().products[type]
    const center=()=>state().pens[1]
    assert.equal(center().ready,0,'center must start unfed')
    const available=food(),made=goods()
    assert(available>=spec.qty)
    const startedAt=game.ranchBlocks()
    press('e')
    const deadline=center().ready
    assert(deadline>0,'E failed to feed '+spec.name)
    assert.equal(food(),available-spec.qty)
    assert.equal(goods(),made)
    press('e')
    assert.equal(center().ready,deadline,'repeated feeding reset the deadline')
    assert.equal(food(),available-spec.qty,'repeated feeding charged twice')
    assert.equal(goods(),made,'premature harvest')
    if(game.hit(804,644)){game.click(804,644);tick()}
    assert.equal(center().breed,type,'removed a producing animal')
    assert.equal(center().ready,deadline)
    // Time is stepped in 100ms intervals. One simulated second covers 60 blocks.
    const cycle=Math.ceil(spec.blocks*spec.rates[i]/10)
    assert(cycle>0)
    assert.equal(deadline,startedAt+cycle,'wrong production cycle for this climate')
    paint=false
    const remaining=deadline-game.ranchBlocks()
    tick(Math.ceil(remaining/6)-1)
    assert(game.ranchBlocks()<deadline)
    press('e')
    assert.equal(goods(),made,'collection allowed before the completion block')
    assert(game.ranchBlocks()>=deadline)
    press('e')
    assert.equal(goods(),made+1,'collection failed for '+spec.product)
    assert.equal(food(),available-spec.qty)
    assert.equal(center().ready,0,'collect did not clear the production cycle')
    const baseline=JSON.stringify([state().feed,state().products,state().stock])
    const oldStock=state().stock[type]
    game.click(804,644);tick()
    assert.equal(center().breed,-1,'failed to remove idle animal')
    assert.equal(state().stock[type],oldStock+1)
    game.click(985,644);tick()
    const selectBreed=id=>{
      game.click(285+236*(id%4),216+132*Math.floor(id/4));tick()
    }
    const invalid=layout.breeds.find(b=>!b.rates[i] && state().stock[b.id]>0)
    assert(invalid)
    selectBreed(invalid.id)
    assert.equal(center().breed,-1,'admitted an incompatible breed')
    selectBreed(map.animals[0])
    assert.equal(center().breed,-1,'duplicated an animal already in another pen')
    selectBreed(type)
    assert.equal(center().breed,type,'failed to return animal to its pen')
    assert.equal(center().ready,0)
    assert.equal(JSON.stringify([state().feed,state().products,state().stock]),baseline,'removal and restabling changed inventory')
    for(const slot of [2,0,1]){
      const [l,top,r,b]=map.pens[slot]
      const x=(l+r)/2,y=(top+b)/2
      const [gx,gy]=map.gates[slot]
      assert(!game.free(x,y),'pen centre must be blocked')
      assert(game.free(gx,gy),'gate is unreachable')
      const {cam}=game.location()
      game.click(x-cam.x,y-cam.y);tick(40)
      const p=game.location()
      assert.equal(state().selected,slot,map.slug+' wrong selected pen')
      assert(Math.hypot(gx-p.x,gy-p.y)<=16,map.slug+' missed gate '+slot+' at '+[p.x,p.y])
      press('w',7)
      assert(game.location().y>=b-2,'crossed the front fence')
      assert.equal(JSON.stringify([state().feed,state().products,state().stock]),baseline,'movement changed inventory')
    }
    paint=true
    press('escape')
    assert.equal(game.phase(),'farm')
    assert.equal(game.mode(),i)
    assert.equal(JSON.stringify(game.state().fields),fields)
    const after=game.location()
    assert(Math.hypot(after.x-orig.x,after.y-orig.y)<2,'farm position was lost')
    stepIntoRanch(map)
    assert.equal(JSON.stringify([state().feed,state().products,state().stock]),baseline,'ranch inventory changed on re-entry')
    press('escape')
    game.click(1120,661);tick()
    assert.equal(game.phase(),'search','scouting broke after ranch visit')
    assert.equal(game.mode(),i)
    console.log('PASS',map.farmId,map.name,'all three gates, collisions, feed once, collect, restable, climate limits, return and scout')
  }
}
main().catch(err=>{console.error(err);process.exitCode=1})
