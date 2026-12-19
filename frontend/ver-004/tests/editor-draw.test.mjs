import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pools} from '../game/draw/pools.mjs'
import {startEditorDraw} from '../game/editor-draw.mjs'

test('Editor draws use the selected cards, stay in memory, and restore the original panels on exit or equipment',async t=>{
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
  const root=host.child.attachShadow()
  const $=sel=>root.querySelector(sel)
  const click=(op,kind='0',id='0')=>root.handlers.click({target:Object.assign(new El(),{dataset:{op,kind,id}})})
  const pick=()=>{
    const ring=$('main').querySelector('.wheel')
    ring.onclick({target:ring.children[0],detail:0})
  }
  const phase=()=>$('.scene').dataset.phase
  assert.match($('.actions').innerHTML,/Draw 3 packs/)
  lesson.visible(false)
  click('pool')
  assert.equal(phase(),'lobby')
  lesson.visible(true)
  lesson.art(design)
  for(const kind of ['1','0','2']){
    click('pool',kind)
    assert.equal(phase(),'wheel')
    pick()
    assert.match($('.hint').textContent,/Editor/)
    click('open')
    assert.doesNotMatch($('.hint').textContent,/gas|wallet/i)
    await new Promise(r=>setTimeout(r,15))
    assert.equal(phase(),'cards')
    click('reveal')
    assert.match($('[data-op="flip"]').querySelector('.result').innerHTML,/Test/)
    if(kind!=='2')click('next')
  }
  assert.match($('.actions').innerHTML,/Equip 3 cards/)
  click('batch')
  await new Promise(r=>setImmediate(r))
  assert.deepEqual(calls,[{hero:7,house:0,region:2,scene:'farm'}])
  assert.deepEqual(hidden(),['hud','splash'])
  lesson.open('exit')
  assert.equal(calls.length,1)
  const fresh=create()
  assert.match(host.child.shadowRoot.querySelector('.actions').innerHTML,/Draw 3 packs/)
  fresh.open('exit')
  assert.equal(calls[1],'exit')
  assert.deepEqual(hidden(),['hud','splash'])
})
