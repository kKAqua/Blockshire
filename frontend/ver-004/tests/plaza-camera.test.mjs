import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

// Run the actual bundled camera and pointer projection against the street outline.
const runtime=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
const walk=runtime.slice(runtime.indexOf('"walk.mjs":()=>{'))
const dimensions=walk.slice(walk.indexOf('const W='),walk.indexOf('const residents='))
const camera=walk.slice(walk.indexOf('function resize(){'),walk.indexOf('document.addEventListener("visibilitychange"'))
const project=walk.slice(walk.indexOf('function project(e)'),walk.indexOf('function unhover()'))
const rim=runInNewContext(runtime.match(/const rim=\[[\s\S]*?\n  \]/)[0]+'\nrim')
function mount(innerWidth,innerHeight,zoom=1,heroScale=1){
  return runInNewContext(dimensions+'\n'+camera+'\n'+project+'\n({view,player,resize,camera,project})',{
    innerWidth,innerHeight,zoom,heroScale,player:{},view:{x:0,y:0},scene:{},
    devicePixelRatio:2,rooms:null,editing:()=>false,reduced:false
  })
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' should equal '+b)

test('the player stays centered at every street edge on portrait, wide and tall screens',()=>{
  for(const [w,h] of [[320,740],[390,844],[844,390],[1156,700],[2560,1080],[375,1200]]){
    for(const [zoom,scale] of [[1,1],[1,.75],[1,2],[1.65,1]]){
      const {player,view,resize,project}=mount(w,h,zoom,scale)
      for(const [x,y] of rim){
        Object.assign(player,{x,y})
        resize()
        const [u,v]=project({clientX:w/2,clientY:h/2})
        close(u,x)
        close(v,y-36*scale)
        assert.ok(view.x>=-864&&view.y>=-640)
        assert.ok(view.x+view.w<=4160&&view.y+view.h<=2080)
      }
    }
  }
})

test('the camera tracks the final steps in all directions without exposing blank scenery',()=>{
  const {view,player,resize,camera}=mount(390,844)
  for(const [x,y,dx,dy] of [[20,580,-10,0],[2083,600,10,0],[2950,684,10,0],[3290,846,10,0],[1360,295,0,-10],[1100,1462,0,10]]){
    Object.assign(player,{x,y})
    resize()
    const before={...view}
    player.x+=dx
    player.y+=dy
    camera(1/60)
    assert.ok((view.x-before.x)*dx+(view.y-before.y)*dy>0)
    for(let i=0;i<60;i++)camera(1/60)
    close(view.x+view.w/2,player.x)
    close(view.y+view.h/2,player.y-36)
  }
  Object.assign(player,{x:-1e4,y:-1e4})
  resize()
  close(view.x,-864)
  close(view.y,-640)
  Object.assign(player,{x:1e4,y:1e4})
  resize()
  close(view.x+view.w,4160)
  close(view.y+view.h,2080)
})

test('riverfront arrival frames both roofs and the arch, then hands off to the player',()=>{
  for(const [w,h] of [[390,844],[844,340],[1156,700],[2560,1080]]){
    const {player,view,resize,camera,project}=mount(w,h)
    Object.assign(player,{x:2110,y:716,walk:false})
    view.overview=1
    resize()
    for(const [x,y] of [[1390,-45],[3030,655],[2260,847],[3300,846]]){
      const clientX=(x-view.x)*view.z,clientY=(y-view.y)*view.z
      assert.ok(clientX>0&&clientX<w&&clientY>0&&clientY<h)
      const [u,v]=project({clientX,clientY})
      close(u,x);close(v,y)
    }
    player.walk=true
    camera(1/60)
    player.walk=false
    for(let i=0;i<30;i++)camera(1/60)
    const [x,y]=project({clientX:w/2,clientY:h/2})
    close(view.overview,0);close(x,player.x);close(y,player.y-36)
    resize()
    close(view.x+view.w/2,player.x)
  }
})
