import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as settle} from 'node:timers/promises'
import {createPlaza} from '../game/plaza.mjs'

function element(tag){
  return {
    tag,isConnected:true,children:[],setAttribute(){},
    append(child){this.children.push(child);child.remove=()=>{this.children=this.children.filter(c=>c!==child)}},
    visible(){return this.hidden?[]:[this,...this.children.flatMap(c=>c.visible())]},
    button(label){
      const found=this.visible().find(c=>c.tag==='button'&&c.textContent===label)
      assert.ok(found&&!found.disabled,'Expected an available button: '+label)
      return found
    }
  }
}

test('wallet and practice plazas offer Join online, ask first and return to local play',async t=>{
  const game=element('main'),request=t.mock.fn()
  const {document,RTCPeerConnection}=globalThis
  globalThis.document={getElementById:()=>game,createElement:element}
  globalThis.RTCPeerConnection=undefined
  t.after(()=>Object.assign(globalThis,{document,RTCPeerConnection}))
  t.mock.method(globalThis,'fetch',async()=>({json:async()=>({})}))
  // No WebRTC in this test. Failed joins must never display an online player count.
  for(const session of [{account:'0x'+'a'.repeat(40),provider:{request},signer:{signMessage:request}},null]){
    let dialog
    const plaza=createPlaza({
      session,sheet:()=>dialog=element('section'),close:()=>{dialog.isConnected=false;dialog=null},
      back(){},worldFocus(){},toast(){}
    })
    try{
      plaza.join(()=>{})
      await settle()
      game.button('Local · 1')
      game.button('Join online').onclick()
      await settle()
      game.button('Local · 1')
      const notice=dialog.visible().map(c=>c.textContent).join(' ')
      assert.match(notice,/IP address/i)
      assert.equal(/wallet address/i.test(notice),!!session)
      const stale=dialog.button('Join online')
      dialog.button('Stay local').onclick()
      stale.onclick()
      await settle()
      game.button('Local · 1')
      game.button('Join online').onclick()
      dialog.button('Join online').onclick()
      await settle()
      game.button('Offline · 1')
      game.button('Leave online').onclick()
      await settle()
      game.button('Local · 1')
      if(session){
        game.button('Join online').onclick()
        dialog.button('Join online').onclick()
        await settle()
        game.button('Leave online')
        plaza.leave()
        plaza.join(()=>{})
        await settle()
        game.button('Local · 1')
      }
      game.button('Join online')
      assert.equal(request.mock.callCount(),0)
    }finally{plaza.destroy()}
    assert.equal(game.children.length,0)
  }
})

test('the 005 editor reads and saves only its own plaza sculpture selection',t=>{
  const {document,localStorage}=globalThis
  t.after(()=>Object.assign(globalThis,{document,localStorage}))
  const dialog=element('section'),key='BlockShire.Ver005.Editor.sculptures',calls=[]
  globalThis.document={createElement:element}
  globalThis.localStorage={
    getItem:k=>{calls.push(['read',k]);return JSON.stringify({figure:'sprout',saved:[]})},
    setItem:(k,data)=>calls.push(['write',k,JSON.parse(data).figure])
  }
  const plaza=createPlaza({editorMode:true,sheet:()=>dialog,back(){},close(){}})
  t.after(()=>plaza.destroy())
  plaza.statues()
  const button=dialog.visible().find(x=>x.tag==='button'&&x.children.some(n=>n.textContent==='Moon Crystal'))
  button.onclick()
  assert.deepEqual(calls,[['read',key],['write',key,'crystal']])
})
