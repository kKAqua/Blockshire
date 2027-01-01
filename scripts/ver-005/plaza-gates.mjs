// Opt-in Editor practice bridge. Only the existing game frame can talk to
// the sandbox. A destination is an opaque map id, never a URL or an action.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

export function checkedGates(rows){
  if(!Array.isArray(rows)||rows.length<1||rows.length>24)return null
  const ids=new Set(),out=[]
  for(const r of rows){
    if(!r||typeof r.id!=='string'||!/^[-a-z0-9]{1,36}$/.test(r.id)||ids.has(r.id)||
       typeof r.title!=='string'||r.title.length>36||/[\x00-\x1f\x7f]/.test(r.title)||
       !Number.isInteger(r.x)||r.x<0||r.x>3470||!Number.isInteger(r.y)||r.y<0||r.y>1707)return null
    ids.add(r.id)
    out.push({id:r.id,title:r.title,x:r.x,y:r.y})
  }
  return out
}

// Executed only inside the market walk controller. Use its path, collision,
// camera and cancellation rules for mouse, touch, keyboard and the E prompt.
function practicePortals(){
  const gates=new Map()
  function liveStreet(){return gates.size>0&&river&&!rooms?.active&&!panel.open&&!editing()&&!ui.hidden}
  const distance=g=>hypot(player.x-g.x,player.y-g.y)
  const near=g=>distance(g)<=44&&river.clear(player.x,player.y,g.x,g.y)
  function pick(x,y){
    if(!liveStreet())return
    for(const [key,g] of gates){
      if(abs(x-g.x)<max(24,18/view.z)&&y>=g.y-74-22/view.z&&y<=g.y+10)return key
    }
  }
  function closest(){
    if(!liveStreet())return
    let best,limit=Infinity
    for(const [key,g] of gates)if(distance(g)<limit&&near(g)){best=key;limit=distance(g)}
    return best
  }
  function enter(key){
    const g=gates.get(key)
    if(!liveStreet()||!g||!near(g))return
    stopGuide();unhover()
    parent.postMessage({channel:'blockshire:world:3',type:'gate-enter',id:g.id},location.origin)
  }
  function approach(key){
    const g=gates.get(key)
    if(!liveStreet()||!g)return
    stopGuide()
    if(distance(g)<=2)return enter(key)
    start(g.x,g.y,key)
    if(pending!==key)return
    if(hypot(aim[0]-g.x,aim[1]-g.y)>1.2){
      stop()
      notice('入口被阻挡，请在编辑器中调整位置')
    }
  }
  function draw(){
    if(!liveStreet())return
    for(const g of gates.values()){
      if(g.x<view.x-100||g.x>view.x+view.w+100||g.y<view.y||g.y>view.y+view.h+110)continue
      c.save()
      c.translate(g.x,g.y)
      c.fillStyle='#0f3947b0';c.fillRect(-23,-4,46,9)
      const glow=reduced?0:Math.round(2*Math.sin(t*3))
      c.fillStyle='#16ffe22e';c.fillRect(-22-glow,-61,44+2*glow,61)
      for(const side of [-1,1]){
        const x=side*18
        c.fillStyle='#12293c';c.fillRect(x-6,-54,12,56);c.fillRect(x-8,-10,16,12)
        c.fillStyle='#028c93';c.fillRect(x-4,-52,8,49)
        c.fillStyle='#76ffde';c.fillRect(x-2,-50,4,43);c.fillRect(x-6,-8,12,4)
        c.fillStyle='#12293c';c.fillRect(side*11-9,-63,18,12)
        c.fillStyle='#76ffde';c.fillRect(side*11-7,-60,14,6)
      }
      c.fillStyle='#12293c';c.fillRect(-9,-69,18,16)
      c.fillStyle='#befff2';c.fillRect(-5,-65,10,9);c.fillRect(-14,-3,28,4)
      c.fillStyle='#45dfcf';c.fillRect(-2,-44+glow,4,15);c.fillRect(-5,-37+glow,10,4)
      c.translate(0,-74);c.scale(1/view.z,1/view.z)
      c.font='bold 13px system-ui,sans-serif';c.textAlign='center'
      const title=g.title||g.id,w=Math.min(184,c.measureText(title).width+16)
      c.fillStyle='#082637e8';c.fillRect(-w/2,-21,w,22)
      c.fillStyle='#affff0';c.fillText(title,0,-5,w-8)
      c.restore()
    }
  }
  if(river&&parent!==window&&new URLSearchParams(location.search).get('sceneGates')==='1'){
    addEventListener('message',e=>{
      if(e.source!==parent||e.origin!==location.origin||e.data?.channel!=='blockshire:world:3'||e.data.type!=='gate-list')return
      const valid=checkedGates(e.data.gates)
      if(!valid)return
      if(gates.has(pending))stop()
      gates.clear()
      for(const g of valid)if(river.can(g.x,g.y))gates.set('gate:'+g.id,g)
    })
  }
  return {gates,pick,closest,enter,approach,draw}
}

const id=data=>createHash('sha256').update(data).digest('hex').slice(0,16)
function replaceOnce(src,needle,value){
  if(src.split(needle).length!==2)throw Error('Check 005 portal integration at '+needle)
  return src.replace(needle,()=>value)
}
const marker='// Editor practice gates 005'
export function installPracticeGates(playDir){
  const file=name=>join(playDir,'world',name)
  const get=name=>readFileSync(file(name),'utf8')
  let host=get('index.mjs'),scene=get('scene.html'),script=get('runtime.js')
  if(host.includes(marker)&&script.includes(marker))return
  if(!/scene\.html\?v=[a-f0-9]{16}/.test(host)||!/runtime\.js\?v=[a-f0-9]{16}/.test(scene))throw Error('Stage the pinned practice build first')
  const inject=(needle,str)=>script=replaceOnce(script,needle,str)
  const spot='  const caption=id=>id===\'tailor\''
  inject(spot,`  ${marker}
  ${checkedGates}
  ${practicePortals}
  const sceneDoors=practicePortals()
  const caption=id=>sceneDoors.gates.has(id)?'进入 '+sceneDoors.gates.get(id).title:id==='tailor'`)
  const hook=(needle,body)=>inject(needle,needle+'\n    '+body)
  hook('  open=id=>{','if(sceneDoors.gates.has(id))return sceneDoors.enter(id)')
  hook('  function go(id){\n    if(id===\'wish\'||id===\'discard\'||id.startsWith(\'player:\')){stop();square.inspect(id);return}', 'if(sceneDoors.gates.has(id))return sceneDoors.approach(id)')
  inject('const target=(x,y)=>square.pick','const target=(x,y)=>sceneDoors.pick(x,y)||square.pick')
  inject('const facingAt=id=>river','const facingAt=id=>sceneDoors.gates.has(id)?player.face:river')
  hook('  function nearest(){', 'const gate=sceneDoors.closest();if(gate)return gate')
  hook('    drawMarketWeather(c,view,reduced?0:t,live.weather,particles)','sceneDoors.draw()')
  scene=scene.replace(/runtime\.js\?v=[a-f0-9]{16}/,'runtime.js?v='+id(script))
  const base="  const send=payload=>frame?.contentWindow?.postMessage({channel,...payload},'*')"
  host=replaceOnce(host,base,base+`
  ${marker}
  ${checkedGates}
  const sandboxDoors=typeof window!=='undefined'&&parent!==window&&location.pathname.endsWith('/editor.html')&&
    new URLSearchParams(location.search).get('plaza')==='1'&&new URLSearchParams(location.search).get('sceneGates')==='1'
  let portalList=[]
  function portalMessage(e){
    if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='blockshire:005:gates'||
       closed||!loaded||scene.kind!=='market'||data.visiting)return
    const rows=checkedGates(e.data.gates)
    if(rows){
      portalList=rows
      send({type:'gate-list',gates:rows})
    }
  }
  if(sandboxDoors)addEventListener('message',portalMessage)`)
  host=host.replace(/scene\.html\?v=[a-f0-9]{16}'/,"scene.html?v="+id(scene)+"'+(sandboxDoors&&scene.kind==='market'?'&sceneGates=1':'')")
  host=replaceOnce(host,"      loaded=true;seen.add(scene.id)",`      loaded=true;seen.add(scene.id)
      if(sandboxDoors&&scene.kind==='market'&&!data.visiting){
        portalList=[]
        parent.postMessage({type:'blockshire:005:gates-ready'},location.origin)
      }`)
  host=replaceOnce(host,"    if(m.type==='walk-ended'){",`    if(m.type==='gate-enter'){
      if(sandboxDoors&&scene.kind==='market'&&!venue&&!editing&&!data.visiting&&!trip&&
         portalList.some(g=>g.id===m.id)&&!document.querySelector('dialog[open]')){
        parent.postMessage({type:'blockshire:005:enter',id:m.id},location.origin)
      }
      return
    }
    if(m.type==='walk-ended'){`)
  host=replaceOnce(host,"    removeEventListener('message',receive)","    removeEventListener('message',receive)\n    if(sandboxDoors)removeEventListener('message',portalMessage)")
  // Remap only this editor document's pinned world module. Every importer
  // keeps the same module instance and the wallet build keeps its own pins.
  const page=join(playDir,'editor.html')
  let html=readFileSync(page,'utf8')
  const specifier=readFileSync(join(playDir,'training.mjs'),'utf8').match(/from '(\.\/world\/index\.mjs\?v=[0-9a-f]{16})'/)?.[1]
  if(!specifier)throw Error('Missing practice world import')
  const map=JSON.stringify({imports:{[specifier]:'./world/index.mjs?v='+id(host)}})
  const digest=createHash('sha256').update(map).digest('base64')
  html=replaceOnce(html,"script-src 'self';","script-src 'self' 'sha256-"+digest+"';")
  const entry='<script type="module" src="./editor-game.mjs?v='
  html=replaceOnce(html,entry,'<script type="importmap">'+map+'</script>\n'+entry)
  for(const [name,body] of Object.entries({'runtime.js':script,'scene.html':scene,'index.mjs':host}))writeFileSync(file(name),body)
  writeFileSync(page,html)
}
