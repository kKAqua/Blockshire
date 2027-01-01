import test from 'node:test'
import assert from 'node:assert/strict'
import {mountPracticeScene,previewRequested} from '../game/practice-scene.mjs'

test('direct scene preview is an explicit editor practice entry only',()=>{
  for(const editor of [false,true])for(const practice of [false,true]){
    for(const query of ['','world=0','world=true','scene=1','world=1']){
      assert.equal(previewRequested(editor,practice,new URLSearchParams(query)),
        editor&&practice&&query==='world=1')
    }
  }
})

function fixture(inert=false){
  const listeners=new Set(),actions=[],origin='https://preview.test'
  let active=true,exits=0,focuses=0,layer
  const doc={
    defaultView:{
      location:{origin},
      addEventListener(type,fn){assert.equal(type,'message');listeners.add(fn)},
      removeEventListener(type,fn){assert.equal(type,'message');listeners.delete(fn)}
    },
    createElement(tag){
      return {tag,style:{},contentWindow:tag==='iframe'?{focus(){focuses++}}:null,
        setAttribute(){},append(...nodes){this.children=nodes},remove(){this.isConnected=false}}
    },
    body:{append(node){layer=node;layer.isConnected=true}}
  }
  const game={ownerDocument:doc,inert},panel={open:false},review={open:false}
  const api=mountPracticeScene({game,panel,review,active:()=>active,
    open:(...args)=>actions.push(args),onExit:()=>exits++})
  const [frame,button]=layer.children
  function send(action,patch={}){
    const data={type:'blockshire:005:inspect',action,detail:{fee:999,plot:1},steps:['buy']}
    for(const receive of listeners)receive({origin,source:frame.contentWindow,data,...patch})
  }
  return {api,frame,button,game,panel,review,actions,send,layer,listeners,
    visible(value){active=value},get exits(){return exits},get focuses(){return focuses}}
}

test('only the same-origin scene frame may request the seven existing practice panels',()=>{
  const p=fixture()
  assert.equal(p.frame.src,'../scenes/?practice=1')
  assert.equal(p.game.inert,true)
  for(const patch of [{origin:'null'},{origin:'https://other.test'},{source:null},{source:{}},
    {data:null},{data:{type:'other',action:'bag'}}])p.send('bag',patch)
  for(const action of [null,{},['bag'],'__proto__','market','plot','account','gameSession','open','trade'])p.send(action)
  assert.deepEqual(p.actions,[])
  const allowed=['profile','bag','album','tasks','forecast','vitals','journal']
  for(const action of allowed)p.send(action)
  assert.deepEqual(p.actions,allowed.map(action=>[action]),'do not forward caller-controlled detail or plans')
  p.api.close()
})

test('modal panels retain focus, hidden previews ignore commands and closing restores the same farm',()=>{
  for(const inert of [true,false]){
    const p=fixture(inert)
    p.frame.onload()
    assert.equal(p.focuses,1)
    for(const modal of [p.panel,p.review]){
      modal.open=true
      p.send('tasks')
      p.api.focus()
      p.button.onclick()
      modal.open=false
    }
    p.visible(false)
    p.send('vitals')
    p.api.focus()
    assert.equal(p.focuses,1)
    assert.deepEqual(p.actions,[])
    assert.equal(p.exits,0)
    p.visible(true)
    p.api.focus()
    assert.equal(p.focuses,2)
    p.button.onclick()
    p.api.close()
    assert.equal(p.game.inert,inert)
    assert.equal(p.layer.isConnected,false)
    assert.equal(p.exits,1)
    assert.equal(p.listeners.size,0)
    p.send('album')
    assert.deepEqual(p.actions,[])
  }
})
