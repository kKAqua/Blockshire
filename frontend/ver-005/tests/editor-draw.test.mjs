import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pools} from '../game/draw/pools.mjs'
import {startEditorDraw} from '../game/editor-draw.mjs'

test('Editor issues the selected trio once, hides auto-equipped cards, restores reveals and waits for Enter Game',async t=>{
  class El {
    children=[]; nodes={}; handlers={}; dataset={}; innerHTML=''
    classList={add(){},remove(){},toggle(){}}
    style={setProperty(){},removeProperty(){}}
    querySelector(sel){
      const node=this.nodes[sel]??=new El()
      if(sel==='.wheel'&&this.innerHTML.includes('class="wheel ')){
        node.children=Array.from({length:8},(_,i)=>Object.assign(new El(),{dataset:{i:String(i)}}))
      }
      return node
    }
    querySelectorAll(){return []}
    get firstElementChild(){return this.child||this.querySelector('button')}
    attachShadow(){return this.shadowRoot=this.querySelector('shadow')}
    getContext(){return null}
    getBoundingClientRect(){return {top:10,left:10,width:200,height:260}}
    closest(){return this}
    addEventListener(name,handler){this.handlers[name]=handler}
    replaceChildren(child){this.innerHTML='';if(child)child.parentNode=this;this.child=child}
    insertAdjacentHTML(_,str){this.innerHTML+=str}
    setAttribute(){}
    showModal(){this.open=true}
    close(){this.open=false}
    focus(){}
    remove(){this.parentNode=null}
  }
  const mock={document:{createElement:()=>new El(),fonts:{load:()=>Promise.resolve()}},window:new El(),
    matchMedia:()=>({matches:true}),requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},
    ResizeObserver:class {observe(){}disconnect(){}}}
  const cache=new Map()
  mock.sessionStorage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)}
  Object.assign(globalThis,mock)
  t.after(()=>Object.keys(mock).forEach(k=>delete globalThis[k]))
  const panels=Object.fromEntries(['game','hud','dock','world','splash','admission','draw'].map(id=>[id,Object.assign(new El(),{id,hidden:!['splash','hud'].includes(id)})]))
  const host=panels.draw,calls=[]
  const hidden=()=>Object.values(panels).filter(x=>!x.hidden).map(x=>x.id)
  document.getElementById=id=>panels[id]
  const rows=pools.map(({kind,collection,label})=>({collection,id:[7,0,2][kind],name:label+' Test',image:''}))
  const design={rows,selection:{hero:7,house:0,region:2}}
  const create=()=>startEditorDraw({design,enter:v=>calls.push(v),leave:()=>calls.push('exit')})
  const lesson=create()
  assert.deepEqual(hidden(),['game','draw'])
  let root=host.child.attachShadow()
  const $=sel=>root.querySelector(sel)
  const click=(op,kind='0',id='0')=>root.handlers.click({target:Object.assign(new El(),{dataset:{op,kind,id}})})
  const pick=()=>{
    const ring=$('main').querySelector('.wheel')
    ring.onclick({target:ring.children[0],detail:0})
  }
  const phase=()=>$('.scene').dataset.phase
  assert.match($('.actions').innerHTML,/Draw Genesis/)
  lesson.visible(false)
  click('pool')
  assert.equal(phase(),'lobby')
  lesson.visible(true)
  lesson.art(design)
  click('batch')
  await new Promise(r=>setImmediate(r))
  assert.equal(cache.size,1)
  assert.ok(cache.has('blockshire:editor:005:genesis:practice:v1'))
  assert.doesNotMatch($('main').innerHTML,/Character Test|House Test|Farm Test/)
  assert.doesNotMatch($('.actions').innerHTML,/Enter Game|Equip/)
  click('visit')
  assert.equal(calls.length,0)
  for(const kind of ['1','0','2']){
    click('pool',kind)
    assert.equal(phase(),'wheel')
    pick()
    assert.match($('.hint').textContent,/seam/)
    click('open')
    assert.doesNotMatch($('.hint').textContent,/gas|wallet/i)
    await new Promise(r=>setTimeout(r,15))
    assert.equal(phase(),'cards')
    click('reveal')
    assert.match($('[data-op="flip"]').querySelector('.result').innerHTML,/Test/)
    if(kind!=='2'){
      assert.doesNotMatch($('.actions').innerHTML,/Enter Game|Equip/)
      click('next')
    }
    if(kind==='1'){
      // Simulate a reload by remounting with the same tab's session state.
      panels.game.hidden=true;panels.splash.hidden=false;panels.hud.hidden=false;panels.draw.hidden=true
      create()
      root=host.child.attachShadow()
      assert.match($('main').innerHTML,/House Test/)
      assert.doesNotMatch($('main').innerHTML,/Character Test|Farm Test/)
    }
  }
  assert.match($('.actions').innerHTML,/Enter Game/)
  click('visit')
  assert.equal(cache.size,0)
  await new Promise(r=>setImmediate(r))
  assert.deepEqual(calls,[{hero:7,house:0,region:2,scene:'farm'}])
  assert.deepEqual(hidden(),['hud','splash'])
  click('visit')
  assert.equal(calls.length,1)
  const fresh=create()
  assert.match(host.child.shadowRoot.querySelector('.actions').innerHTML,/Draw Genesis/)
  fresh.open('exit')
  assert.equal(calls[1],'exit')
  assert.deepEqual(hidden(),['hud','splash'])
})
