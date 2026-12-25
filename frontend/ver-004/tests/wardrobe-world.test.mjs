import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const root=['../game/','../ver-004/play/'].map(path=>new URL(path,import.meta.url))
  .find(path=>existsSync(new URL('world/look.mjs',path)))
const {mountWorld}=await import(new URL('world/index.mjs',root))
const {publishedDesign}=await import(new URL('design.mjs',root))
const {initialLook,applyLook}=await import(new URL('wardrobe-art.mjs',root))
const channel='blockshire:world:3'
const tick=()=>new Promise(resolve=>setImmediate(resolve))

test('wardrobe-only changes keep the live frame, while equipment and Studio changes still reload it',t=>{
  const sent=[],ready=[],events={}
  const prior={document:globalThis.document,addEventListener:globalThis.addEventListener,removeEventListener:globalThis.removeEventListener}
  let frame,serial=0
  const host={replaceChildren(f){frame=f},style:{}}
  globalThis.document={createElement:tag=>tag==='canvas'?
    {getContext:()=>({fillRect(){}}),toDataURL:()=>'data:image/png;base64,'+(++serial)}:
    {style:{},remove(){},setAttribute(){},addEventListener(k,v){this[k]=v},
      contentWindow:{focus(){},postMessage(m){sent.push(m)}}}}
  globalThis.addEventListener=(k,v)=>{events[k]=v}
  globalThis.removeEventListener=()=>{}
  const base=publishedDesign([]),gear={hero:0,house:0,region:0}
  const world=mountWorld(host,{...gear,...base},type=>ready.push(type))
  t.after(()=>{
    world.destroy()
    for(const [key,value] of Object.entries(prior))if(value===undefined)delete globalThis[key];else globalThis[key]=value
  })
  const enter=()=>events.message({source:frame.contentWindow,origin:'null',data:{channel,type:'ready'}})
  const first=frame
  first.load()
  const changed=applyLook(base,0,{...initialLook(0),hair:8})
  world.update(changed)
  assert.equal(frame,first)
  assert.deepEqual(sent.map(m=>m.type),['boot'])
  enter()
  assert.deepEqual(sent.map(m=>m.type),['boot','look'])
  assert.equal(sent.at(-1).sheet,changed.art[changed.cast[0].sheet])
  assert.equal(sent.at(-1).actor,changed.cast[0])
  const again=applyLook(base,0,{...initialLook(0),headwear:1})
  world.update({...again,dayBlock:228})
  world.update(again)
  assert.equal(frame,first)
  assert.deepEqual(ready,['scene'])
  assert.deepEqual(sent.map(m=>m.type),['boot','look','look','light'])
  assert.equal(sent[2].sheet,again.art[again.cast[0].sheet])
  world.update({art:{...again.art,terrain:'different.png'}})
  assert.notEqual(frame,first)
  const second=frame
  world.update({...changed,project:{...base.project}})
  assert.notEqual(frame,second)
  const third=frame
  world.update({hero:1})
  assert.notEqual(frame,third)
})

test('the generated runtime swaps decoded sheets atomically, ignoring a late previous result',async()=>{
  const origin='https://example.test',events={},responses=[],decodes=new Map()
  const parent={postMessage:m=>responses.push(m.type)}
  const original={sheet:'hero.png',width:32,height:42},art={'hero.png':'data:image/png;base64,AAAA'}
  let images
  class Image{
    naturalWidth=32
    naturalHeight=42
    decode(){if(this.src!==art['hero.png'])return new Promise(ok=>decodes.set(this.src,ok))}
  }
  const env={URL,URLSearchParams,console,parent,Image,performance,matchMedia:()=>({matches:true}),
    location:{origin,href:origin+'/game/world/scene.html'},document:{querySelector:()=>({focus(){}})},
    addEventListener:(type,fn)=>{events[type]=fn},requestAnimationFrame:fn=>fn(),
    enterWorkshop({people}){images=people;return {update(){}}}}
  env.window=env
  runInNewContext(readFileSync(new URL('world/runtime.js',root),'utf8'),env)
  const post=data=>events.message({source:parent,origin,data:{channel,...data}})
  post({type:'boot',gear:{hero:0,house:0,region:0},cast:[original],art:{...art},flags:{},seen:[],
    state:{},scene:{kind:'workshop',settings:{},layers:[],links:[]}})
  await tick()
  assert.deepEqual(responses,['ready'])
  const first='data:image/png;base64,BBBB',second='data:image/png;base64,CCCC'
  post({type:'look',hero:0,sheet:first,actor:{...original,portrait:'old'}})
  post({type:'look',hero:0,sheet:second,actor:{...original,portrait:'new'}})
  assert.equal(images[0].src,art['hero.png'])
  assert.equal(env.BS.cast[0],original)
  decodes.get(second)()
  await tick()
  assert.equal(images[0].src,second)
  assert.equal(env.BS.cast[0].portrait,'new')
  decodes.get(first)()
  await tick()
  assert.equal(images[0].src,second)
  assert.equal(env.BS.art('hero.png'),second)
  assert.equal(env.BS.cast[0].portrait,'new')
  assert.deepEqual(responses,['ready'])
})

test('two visitors of the same race keep distinct sheets, including out-of-order decodes',async()=>{
  const events={},parent={postMessage(){}},origin='https://demo.invalid',pixels=new Map()
  const people=[{}],BS={query:'',cast:[{}],raster:key=>new Promise(resolve=>pixels.set(key,resolve))}
  const square=runInNewContext(readFileSync(new URL('world/plaza.js',root),'utf8')+'\ncreateSquare({BS,people})',{
    BS,people,parent,location:{origin},performance,URLSearchParams,addEventListener:(event,fn)=>{events[event]=fn},
    document:{body:{}},makeWishingPool:()=>({paint(){}}),makePlazaBin:()=>({y:830,paint(){}})
  })
  function push(id,cmd,data){
    events.message({source:parent,origin,data:{channel,type:'square',cmd,id,...data}})
  }
  const sheet=n=>'data:image/png;base64,'+n
  for(const [id,y] of [['alice',300],['bob',311]]){
    push(id,'peer',{pose:{hero:0,x:200,y,dir:'down'}})
    push(id,'dress',{sheet:sheet(id)})
  }
  push('alice','dress',{sheet:sheet('new')})
  pixels.get(sheet('new'))('cloak')
  pixels.get(sheet('alice'))('former')
  pixels.get(sheet('bob'))('robe')
  await tick()
  const drawn=[]
  square.draw({},1,{x:200,y:201},1,{},(...args)=>drawn.push(args.at(-1)?.[0]),false)
  assert.deepEqual(drawn,['cloak','robe'])
  assert.deepEqual(people,[{}])
})
