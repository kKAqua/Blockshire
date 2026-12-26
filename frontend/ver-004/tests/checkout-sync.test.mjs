import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Exercise the real checkout state machine without a wallet, DOM or signer.
const source=readFileSync(new URL('../game/checkout.mjs',import.meta.url),'utf8')
const body=source.slice(source.indexOf('export async function checkout(')+7)
function fixture(){
  const ui={replaceChildren(){},setAttribute(){},showModal(){this.open=true},close(){this.open=false}}
  const checkout=new Function('document','node',body+'\nreturn checkout')({getElementById:()=>ui},()=>ui)
  const change={blockNumber:151,steps:[{target:'Homestead',method:'water',args:[0]}]}
  const events=[]
  const session={pending:()=>null,changes:()=>change,state:{},execute:async()=>events.push('execute')}
  const plan={preference:'unsupported',steps:change.steps,title:'Care',farm:7}
  const f={valid:true,events,change,session,plan,
    notify:text=>events.push(text),refresh:async(...args)=>events.push(args)}
  f.run=()=>checkout(session,plan,f.refresh,()=>f.valid,f.notify)
  return f
}
test('mined steps refresh exactly once before success, even if the notice fails',async()=>{
  const f=fixture()
  f.notify=()=>{throw Error('view closed')}
  assert.equal(await f.run(),true)
  assert.deepEqual(f.events,['execute',[7,f.change]])
})
test('pending recovery refreshes confirmed prefixes even when the last call reverts',async()=>{
  const f=fixture()
  f.session.pending=()=>({hash:'pending'})
  f.session.resume=async()=>{throw Error('reverted')}
  await assert.rejects(f.run(),/reverted/)
  assert.match(f.events[0],/Updating game/)
  assert.deepEqual(f.events.slice(1),[[undefined,f.change]])
})
test('read-only retry never resends, and late account changes never repaint',async()=>{
  const f=fixture()
  f.session.pending=()=>({sync:true})
  assert.equal(await f.run(),false)
  assert.deepEqual(f.events.slice(1),[[undefined,f.change]])
  const g=fixture()
  g.session.execute=async()=>{g.valid=false}
  await g.run()
  assert.deepEqual(g.events,[])
})
test('no change means no refresh on rejection, confirmed prefixes ignore a planned farm switch',async()=>{
  for(const partial of [false,true]){
    const f=fixture()
    f.session.execute=async()=>{throw Error('rejected')}
    if(!partial)f.session.changes=()=>undefined
    await assert.rejects(f.run(),/rejected/)
    if(partial)assert.deepEqual(f.events.slice(1),[[undefined,f.change]])
    else assert.deepEqual(f.events,[])
  }
})
