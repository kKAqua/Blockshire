import test from 'node:test'
import assert from 'node:assert/strict'
import {renderMailbox} from '../game/mailbox.mjs'
import {renderSealed} from '../game/sealed-ui.mjs'

const wallet=n=>'0x'+n.repeat(40),key=n=>'0x'+n.repeat(64)
const me=wallet('1'),peer=wallet('2'),current=key('a'),old=key('b')
const code='38d917ce-434a4aa9-7e5f021b',backup='{"encrypted":"only-the-file"}'
function dom(t){
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>prior?Object.defineProperty(globalThis,'document',prior):delete globalThis.document)
  function make(tag){
    return {tag,children:[],isConnected:true,textContent:'',value:'',
      append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this}},
      remove(){this.isConnected=false;this.parent.children=this.parent.children.filter(x=>x!==this)},
      replaceChildren(){for(const n of this.all().slice(1))n.isConnected=false;this.children=[];this.textContent=''},
      all(){return [this,...this.children.flatMap(c=>c.all())]},
      text(){return this.all().map(n=>n.textContent).join(' ')},
      setAttribute(k,v){this[k]=v},
      click(){if(tag==='a')document.download=this.download;else return this.onclick()},
      btn(label){
        const result=this.all().find(n=>n.tag==='button'&&!n.hidden&&n.text().trim().includes(label))
        assert.ok(result,'No '+label+' in '+this.text())
        return result
      },
      field(label,value){
        const field=this.all().find(n=>n['aria-label']===label)
        assert.ok(field,'No field '+label)
        if(value!=null){field.value=value;field.oninput?.()}
        return field
      }
    }
  }
  globalThis.document={createElement:make,body:make('body')}
  return make('section')
}
function fixture(){
  const snapshot={ready:true,keyIndex:current,localKeys:[current]}
  const mutations=[],access=[]
  const first={from:peer,to:me,id:'1',keyIndex:current,sentAt:1777700200,official:true,locked:false}
  const sealed={
    configured:true,account:me,
    status:async()=>({...snapshot}),
    prepareKey:async()=>({keyIndex:old,code,backup}),
    publishKey:async id=>mutations.push(['publish',id]),
    discardKey:id=>mutations.push(['discard',id]),
    revokeKey:async id=>mutations.push(['revoke',id]),
    forgetKey:async id=>mutations.push(['forget',id]),
    restore:async (file,secret)=>{mutations.push(['restore',file,secret]);return old},
    page:async(folder,before,limit)=>{
      access.push([folder,before,limit])
      return folder==='inbox'?{items:[first],total:1,next:null}:{items:[],total:0,next:null}
    },
    open:async()=>({...first,subject:'Gathering',body:'<img src=x> Meet at the bridge.'}),
    send:async(...args)=>{mutations.push(['send',...args]);return true}
  }
  const ctx={sealed,account:me,getAddress:x=>x,provider:{getBlockNumber:()=>1},
    social:{connected:false,configured:true,friends:[{address:peer,name:'Elowen'}],
      send:async()=>mutations.push(['unsafe']),page:async()=>({items:[],total:0,next:null})}}
  return {ctx,snapshot,sealed,mutations,access,first}
}
const notices=async()=>({count:0,house:1})
test('Sealed can open without cloud credentials and keeps an independent session and reply path',async t=>{
  const host=dom(t),{ctx,mutations}=fixture()
  let heartbeat
  await renderMailbox(host,{...ctx,onClock:run=>{heartbeat=run}},notices)
  assert.match(host.text(),/Sign in to sync/)
  await host.btn('Sealed').click()
  ctx.social.connected=true;heartbeat()
  ctx.social.connected=false;heartbeat()
  assert.doesNotMatch(host.text(),/Gathering|Meet at the bridge|Sign in to sync/)
  await host.btn('BlockShire · Official').click()
  assert.match(host.text(),/<img src=x> Meet at the bridge/)
  assert.ok(!host.all().some(n=>n.tag==='img'))
  await host.btn('Reply sealed').click()
  assert.equal(host.field('Recipient wallet').value,peer)
  assert.equal(host.field('Subject').value,'Re: Gathering')
  host.field('Message','On my way')
  await host.btn('Review sealed letter').click()
  assert.match(host.text(),/public on-chain/)
  assert.match(host.text(),/gas/)
  assert.deepEqual(mutations,[])
  const confirm=host.btn('Seal & send')
  await Promise.all([confirm.click(),confirm.click()])
  assert.deepEqual(mutations,[['send',peer,'Re: Gathering','On my way']])
  assert.match(host.text(),/Sealed letter sent/)
})
test('A failed sealed submission is editable and never falls back to ordinary mail',async t=>{
  const host=dom(t),{ctx,sealed,mutations}=fixture()
  ctx.social.connected=true
  sealed.send=async()=>{throw Error('Recipient has no active key.')}
  await renderSealed(host,ctx)
  await host.btn('Write sealed').click()
  const select=host.field('Choose friend',peer)
  select.onchange()
  assert.equal(host.field('Recipient wallet').value,peer)
  const submit=host.btn('Review sealed letter')
  host.field('Subject','界'.repeat(33))
  host.field('Message','多谢')
  assert.ok(submit.disabled)
  host.field('Subject','新朋友')
  host.field('Recipient wallet',me)
  assert.ok(submit.disabled)
  host.field('Recipient wallet',peer)
  await submit.click()
  await host.btn('Seal & send').click()
  assert.match(host.text(),/no active key/)
  await host.btn('Edit').click()
  assert.equal(host.field('Message').value,'多谢')
  assert.deepEqual(mutations,[])
})
test('Backup download and code confirmation are required before key publication',async t=>{
  const host=dom(t),{ctx,snapshot,mutations}=fixture()
  Object.assign(snapshot,{ready:false,keyIndex:null,localKeys:[]})
  await renderMailbox(host,ctx,notices)
  await host.btn('Sealed').click()
  await host.btn('Create key').click()
  assert.ok(host.text().includes(code))
  assert.ok(!host.text().includes(backup))
  const label='Last 6 characters of the saved code'
  host.field(label,code.slice(-6))
  const publish=host.btn('Register on-chain')
  assert.ok(publish.disabled)
  const timer=t.mock.method(globalThis,'setTimeout',fn=>fn())
  host.btn('Download encrypted backup').click()
  timer.mock.restore()
  assert.match(document.download,/^BlockShire-Sealed-[a-f0-9]+\.json$/)
  host.field(label,'000000')
  assert.ok(publish.disabled)
  host.field(label,code.slice(-6))
  assert.ok(!publish.disabled)
  await publish.click()
  assert.ok(!host.text().includes(code))
  assert.deepEqual(mutations,[['publish',old]])
  await host.btn('Create key').click()
  await host.btn('Notices').click()
  assert.deepEqual(mutations.at(-1),['discard',old])
  assert.ok(!host.text().includes(code))
})
test('Rotating, revoking, and removing a local key require separate explicit confirmation',async t=>{
  const host=dom(t),{ctx,mutations}=fixture()
  await renderSealed(host,ctx)
  await host.btn('Keys').click()
  await host.btn('Rotate key').click()
  assert.match(host.text(),/Old letters still require/)
  await host.btn('Cancel').click()
  await host.btn('Revoke key').click()
  assert.deepEqual(mutations,[])
  await host.btn('Confirm revocation').click()
  await host.btn('Forget on device').click()
  assert.deepEqual(mutations,[['revoke',current]])
  await host.btn('Confirm removal').click()
  assert.deepEqual(mutations,[['revoke',current],['forget',current]])
})
test('Locked mail guides users to an earlier backup and never shows its contents or recovery secret',async t=>{
  const host=dom(t),{ctx,sealed,first,mutations}=fixture()
  Object.assign(first,{locked:true,keyIndex:old})
  let opens=0
  sealed.open=async()=>{opens++}
  await renderSealed(host,ctx)
  await host.btn('Key required').click()
  assert.ok(host.text().includes(old))
  await host.btn('Restore backup').click()
  const file=host.field('Encrypted backup')
  file.files=[{size:backup.length,text:async()=>backup}]
  file.onchange()
  const secret=host.field('Letter recovery code',code)
  const restore=host.btn('Restore on device')
  const original=sealed.restore
  sealed.restore=async()=>{throw Error(backup)}
  await restore.click()
  assert.equal(secret.value,'')
  assert.ok(!host.text().includes(backup))
  assert.ok(!host.text().includes(code))
  sealed.restore=original
  host.field('Letter recovery code',code)
  await restore.click()
  assert.equal(opens,0)
  assert.deepEqual(mutations,[['restore',backup,code]])
  assert.match(host.text(),/Key restored on this device/)
})
test('Inbox and sent views use distinct paginated cursors and ignore stale page replies',async t=>{
  const host=dom(t),{ctx,sealed,first}=fixture()
  const calls=[]
  let resolve
  sealed.page=async(folder,before,limit)=>{
    calls.push([folder,before,limit])
    if(before)return new Promise(r=>{resolve=r})
    if(folder==='inbox')return {items:[first],next:'4',total:6}
    return {items:[{...first,id:'7',from:me,to:peer,official:false}],next:null,total:1}
  }
  await renderSealed(host,ctx)
  const older=host.btn('Older letters').click()
  await host.btn('Sent').click()
  resolve({items:[first],next:null,total:6})
  await older
  assert.deepEqual(calls,[['inbox',null,5],['inbox','4',5],['sent',null,5]])
  assert.match(host.text(),/To 0x222222/)
  assert.doesNotMatch(host.text(),/BlockShire · Official/)
})
test('Practice, unconfigured deployments and mismatched wallets never query private views',async t=>{
  const host=dom(t),{ctx,sealed,access}=fixture()
  await renderMailbox(host,{...ctx,practice:true},notices)
  assert.doesNotMatch(host.text(),/Sealed/)
  host.replaceChildren()
  sealed.configured=false
  await renderSealed(host,ctx)
  assert.match(host.text(),/unavailable/)
  host.replaceChildren()
  sealed.configured=true
  await renderSealed(host,{...ctx,account:peer})
  assert.match(host.text(),/unavailable/)
  assert.deepEqual(access,[])
})
