import test from 'node:test'
import assert from 'node:assert/strict'
import {receipts,validLetter,hasMail,loadPage} from '../game/mail-core.mjs'
import {renderMailbox} from '../game/mailbox.mjs'
import {practicePost} from '../game/mail-practice.mjs'
import {renderFriendAction,listFriends} from '../game/friends.mjs'

const addr=n=>'0x'+String(n).repeat(40)
const [alice,bob,admin]=[1,2,3].map(addr)
const at={blockTag:120}
const makeHost=t=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>prior?Object.defineProperty(globalThis,'document',prior):delete globalThis.document)
  function make(tag){
    return {tag,value:'',children:[],isConnected:true,
      append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this}},
      setAttribute(k,v){this[k]=v},
      remove(){this.isConnected=false;this.parent.children=this.parent.children.filter(n=>n!==this)},
      replaceChildren(){for(const item of this.all().slice(1))item.isConnected=false;this.children=[];this.textContent=''},
      all(){return [this,...this.children.flatMap(e=>e.all())]},
      text(){return this.all().map(n=>n.textContent).join(' ')},
      find(text){const b=this.all().find(n=>n.tag==='button'&&n.text().trim().includes(text));assert.ok(b,text+' missing in '+this.text());return b},
      field(name,value){
        const n=this.all().find(el=>el['aria-label']===name)
        assert.ok(n)
        if(value!==undefined){n.value=value;n.oninput?.()}
        return n.value
      }
    }
  }
  globalThis.document={createElement:make}
  return make('section')
}
const noNews=async()=>({house:0,count:0})
test('Preview in the plaza, add locally, write, receive, reply, switch back and check the original recipient',async t=>{
  const post=practicePost(),[a,b]=post.people
  const root=makeHost(t),ctx=post.context(a)
  const profile=renderFriendAction(root,ctx,{...b,wallet:b.address})
  profile.onclick()
  assert.equal(listFriends(ctx)[0].address,b.address)
  assert.equal(listFriends(post.context(b)).length,0)
  root.replaceChildren()
  await renderMailbox(root,ctx,noNews)
  assert.match(root.text(),/Inbox · 3/)
  await root.find('Friends').onclick()
  await root.find('Write').onclick()
  assert.equal(root.field('Recipient wallet'),b.address)
  root.field('Subject','新朋友')
  root.field('Message','<b>明天在桥边见</b>')
  const send=root.find('Send preview')
  await Promise.all([send.onclick(),send.onclick()])
  assert.match(root.text(),/Sent to Elowen/)
  assert.equal(post.context(b).demoMail.inboxCount(),1n)
  root.replaceChildren()
  await renderMailbox(root,post.context(b),noNews)
  assert.doesNotMatch(root.text(),/Official/)
  assert.match(root.text(),/Inbox · 1/)
  await root.find('新朋友').onclick()
  assert.doesNotMatch(root.text(),/Inbox · 1/)
  assert.ok(root.text().includes('<b>明天在桥边见</b>'))
  await root.find('Reply').onclick()
  assert.equal(root.field('Recipient wallet'),a.address)
  assert.equal(root.field('Subject'),'Re: 新朋友')
  root.field('Message','See you!')
  await root.find('Send preview').onclick()
  root.replaceChildren()
  await renderMailbox(root,post.context(a),noNews)
  assert.match(root.text(),/Inbox · 4/)
  await root.find('Re: 新朋友').onclick()
  assert.ok(root.text().includes('See you!'))
  assert.match(root.text(),/Inbox · 3/)
})
test('only the simulated administration account supplies the official badge; preview is disposable',async t=>{
  const post=practicePost(),[a,b,,admin]=post.people,host=makeHost(t)
  post.context(a).sendPreview(b.address,'Official','Player-written')
  post.context(admin).sendPreview(b.address,'Hello','From the team')
  await renderMailbox(host,post.context(b),noNews)
  assert.equal(host.all().filter(x=>x.className==='mail-official').length,1)
  await host.find('Mark all read').onclick()
  assert.equal(receipts(post.context(b)).unread(2),0)
  assert.equal(practicePost().context(b).demoMail.inboxCount(),0n)
})
test('per-notice receipts do not clear older pages or another wallet, deployment or house',async t=>{
  const stored=new Map()
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  t.after(()=>prior?Object.defineProperty(globalThis,'localStorage',prior):delete globalThis.localStorage)
  globalThis.localStorage={getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)}
  const ctx={a:{PaidDraw:addr(8)},account:alice,c:{PaidDraw:{},FarmRoster:{mailCount:()=>2n}}}
  assert.throws(()=>receipts(ctx),/server/)
  const m=receipts(ctx,2)
  m.mark(6);m.mark(1);m.mark(6)
  assert.equal(m.unread(7),5)
  m.mark(0);assert.ok(m.read(1))
  assert.equal(receipts(ctx,2).unread(7),4)
  assert.equal(receipts({...ctx,account:bob},2).unread(7),7)
  assert.equal(receipts({...ctx,a:{PaidDraw:addr(9)}},2).unread(7),7)
  stored.set(['blockshire','mail',ctx.a.PaidDraw,alice,0].join(':'),'2')
  assert.equal(receipts(ctx,0).unread(2),0)
  assert.equal(receipts(ctx,3).unread(2),2)
  m.all(7)
  assert.equal(await hasMail(ctx,0n,at),false)
  assert.equal(await hasMail(ctx,3n,at),true)
  ctx.social={connected:true,unread:1}
  assert.ok(await hasMail(ctx,0n,at))
  ctx.social.connected=false
  assert.equal(await hasMail(ctx,0n,at),false)
  assert.equal(m.unread(8),1)
})
test('inbox and sent paginated reads use newest-first, with a retryable page and no false read receipts',async t=>{
  const host=makeHost(t),post=practicePost(),[a,b]=post.people,ctx=post.context(b)
  for(let i=0;i<7;i++)post.context(a).sendPreview(b.address,'Letter #'+i,'test')
  const read=ctx.demoMail.inboxAt
  ctx.demoMail.inboxAt=(_,i)=>{if(i===4)throw Error('offline');return read(_,i)}
  await renderMailbox(host,ctx,noNews)
  assert.match(host.text(),/Could not load mail/)
  assert.equal(receipts(ctx).unread(7),7)
  ctx.demoMail.inboxAt=read
  await host.find('Retry').onclick()
  assert.ok(host.text().indexOf('Letter #6')<host.text().indexOf('Letter #3'))
  assert.doesNotMatch(host.text(),/Letter #1/)
  await host.find('Older').onclick()
  assert.ok(host.text().includes('Letter #0'))
  assert.equal(receipts(ctx).unread(7),7)
  await host.find('Letter #0').onclick()
  assert.equal(receipts(ctx).unread(7),6)
  assert.deepEqual((await loadPage(1,1,i=>i)).entries,[{index:0,value:0}])
})
test('letter length uses bytes, self-addressed mail and unsafe input remain invalid',()=>{
  assert.ok(validLetter([bob,'🍀'.repeat(24),'果'.repeat(170)],alice))
  for(const next of [[bob,'a'.repeat(97),'b'],[bob,'a','果'.repeat(171)],[bob,' ','body'],[bob,'x','\u202eFake'],
    [alice,'a','b'],[addr(0),'a','b'],[bob,'a','b',true],[bob,'x',''],[bob,'\u200d','x'],[bob,'a\u2028b','x']])assert.equal(validLetter(next,alice),false)
})

// Each call creates a distinct device session. Only the backing service has
// access to shared state. The game has no transaction method in this fixture.
function service(){
  const rows=[]
  return account=>{
    const inbox=()=>rows.filter(m=>m.to===account)
    const sync=()=>{social.unread=inbox().filter(m=>!m.read).length}
    const social={
      configured:true,connected:false,logins:0,unread:0,friends:[],
      async connect(){this.logins++;this.connected=true;sync()},
      async refresh(){sync()},
      async send(to,subject,body){
        if(!this.connected)throw Error()
        const id=String(rows.length+1)
        rows.unshift({id,from:account,to,subject,body,official:account===admin,sentAt:1777700000,read:false})
        return {id}
      },
      async page(folder,before,limit){
        if(!this.connected)throw Error()
        sync()
        const all=folder==='inbox'?inbox():rows.filter(m=>m.from===account)
        const rest=all.filter(m=>before==null||Number(m.id)<Number(before))
        const items=rest.slice(0,limit).map(row=>({...row}))
        return {total:all.length,unread:this.unread,items,next:rest.length>limit?items.at(-1).id:null}
      },
      async markRead(id){inbox().find(m=>m.id===id).read=true;sync()},
      async markAll(id){inbox().filter(m=>Number(m.id)<=Number(id)).forEach(m=>{m.read=true});sync()}
    }
    return {account,social,a:{PaidDraw:addr(5)},getAddress:v=>v,provider:{getBlockNumber:()=>42}}
  }
}

test('cloud inbox, reply and official badge are available across fresh sessions without transactions',async t=>{
  const host=makeHost(t)
  const device=service(),a=device(alice),b=device(bob),other=device(bob),adminDevice=device(admin)
  await renderMailbox(host,a,noNews)
  assert.equal(a.social.logins,0)
  await host.find('Sign in to sync').onclick()
  assert.equal(a.social.logins,1)
  await host.find('Write').onclick()
  host.field('Recipient wallet',bob)
  host.field('Subject','Harvest')
  host.field('Message','See you at the bridge')
  const send=host.find('Send letter')
  await Promise.all([send.onclick(),send.onclick()])
  assert.match(host.text(),/1 sent/)
  assert.equal(a.social.logins,1)
  await adminDevice.social.connect()
  await adminDevice.social.send(bob,'Farm event','Details')
  host.replaceChildren()
  await b.social.connect()
  await renderMailbox(host,b,noNews)
  assert.equal(host.all().filter(n=>n.className==='mail-official').length,1)
  assert.match(host.text(),/Inbox · 2/)
  await host.find('Harvest').onclick()
  assert.equal(b.social.unread,1)
  await host.find('Reply').onclick()
  assert.equal(host.field('Recipient wallet'),alice)
  host.field('Message','Okay')
  await host.find('Send letter').onclick()
  host.replaceChildren()
  await renderMailbox(host,other,noNews)
  await host.find('Sign in to sync').onclick()
  assert.match(host.text(),/Inbox · 1/)
  await host.find('Sent').onclick()
  assert.match(host.text(),/Re: Harvest/)
  host.replaceChildren()
  await renderMailbox(host,a,noNews)
  await host.find('Re: Harvest').onclick()
  assert.match(host.text(),/Okay/)
})
test('new arrivals stay unread when marking a paginated inbox read',async t=>{
  const host=makeHost(t),device=service(),a=device(alice),b=device(bob)
  await a.social.connect()
  for(let i=0;i<8;i++)await a.social.send(bob,'Letter #'+i,'Body')
  await b.social.connect()
  await renderMailbox(host,b,noNews)
  assert.match(host.text(),/Letter #7/)
  assert.doesNotMatch(host.text(),/Letter #0/)
  await a.social.send(bob,'Newest','Body')
  await host.find('Older').onclick()
  assert.match(host.text(),/Letter #0/)
  assert.doesNotMatch(host.text(),/Newest/)
  await host.find('Mark all read').onclick()
  assert.match(host.text(),/Newest/)
  assert.equal(b.social.unread,1)
})
test('a failed read update is retryable, untrusted address and offline pages stay hidden',async t=>{
  const host=makeHost(t),device=service(),a=device(alice),b=device(bob)
  await a.social.connect()
  await a.social.send(bob,'Hidden','Body')
  await b.social.connect()
  const page=b.social.page
  b.social.page=()=>{throw Error('offline')}
  await renderMailbox(host,b,noNews)
  assert.match(host.text(),/Could not load mail/)
  b.social.page=async(...args)=>{
    const result=await page.call(b.social,...args)
    result.items[0].to=admin
    return result
  }
  await host.find('Retry').onclick()
  assert.doesNotMatch(host.text(),/Hidden/)
  b.social.page=page
  await host.find('Retry').onclick()
  const mark=b.social.markRead
  b.social.markRead=()=>{throw Error('offline')}
  await host.find('Hidden').onclick()
  assert.equal(b.social.unread,1)
  b.social.markRead=mark
  await host.find('Retry').onclick()
  assert.equal(b.social.unread,0)
})
test('send failures keep the draft, session renewal is explicit and never sends automatically',async t=>{
  const host=makeHost(t),a=service()(alice)
  await a.social.connect()
  await renderMailbox(host,a,noNews)
  await host.find('Write').onclick()
  host.field('Recipient wallet',bob)
  host.field('Subject','Check')
  host.field('Message','Hello')
  const send=a.social.send
  a.social.send=()=>{throw Object.assign(Error('Wait 15 seconds.'),{code:'cooldown'})}
  await host.find('Send letter').onclick()
  assert.match(host.text(),/Wait 15 seconds/)
  a.social.send=()=>{a.social.connected=false;throw Error('expired')}
  await host.find('Send letter').onclick()
  assert.equal(a.social.logins,1)
  a.social.send=send
  await host.find('Sign in to sync').onclick()
  assert.equal(host.field('Message'),'Hello')
  assert.equal(a.social.logins,2)
  assert.equal((await a.social.page('sent',null,5)).total,0)
  await host.find('Send letter').onclick()
  assert.match(host.text(),/1 sent/)
})
test('house notices work without a social deployment and cloud mail works during RPC failure',async t=>{
  const host=makeHost(t),a=service()(alice)
  a.social.configured=false
  const notices=async()=>({house:1,count:1,fetchAt:()=>({subject:'Cottage',sender:'Houses',body:'News'})})
  await renderMailbox(host,a,notices)
  assert.match(host.text(),/Cottage/)
  await host.find('Inbox').onclick()
  assert.match(host.text(),/unavailable/)
  await host.find('Notices').onclick()
  assert.match(host.text(),/Cottage/)
  host.replaceChildren()
  a.social.configured=true
  await a.social.connect()
  a.provider.getBlockNumber=()=>{throw Error('offline')}
  await renderMailbox(host,a,notices)
  assert.match(host.text(),/No letters yet/)
})
test('heartbeat refreshes contacts and unread count without disturbing a draft',async t=>{
  const host=makeHost(t),a=service()(alice)
  let tick
  a.onClock=fn=>{tick=fn}
  await a.social.connect()
  await renderMailbox(host,a,noNews)
  a.social.unread=1
  tick()
  assert.match(host.text(),/1 unread · Refresh for updates/)
  await host.find('Write').onclick()
  host.field('Recipient wallet',bob)
  host.field('Subject','Market')
  host.field('Message','Keep this draft.')
  a.social.friends=[{address:admin,name:'Team'}]
  a.social.unread=3
  tick()
  assert.match(host.text(),/Team/)
  assert.match(host.text(),/Inbox · 3/)
  assert.equal(host.field('Recipient wallet'),bob)
  assert.equal(host.field('Message'),'Keep this draft.')
  a.social.friends=[]
  tick()
  assert.doesNotMatch(host.text(),/Team/)
  a.social.connected=false
  tick()
  assert.ok(host.find('Sign in to sync'))
  assert.equal(a.social.logins,1)
  await host.find('Sign in to sync').onclick()
  assert.equal(host.field('Message'),'Keep this draft.')
})
