import test from 'node:test'
import assert from 'node:assert/strict'
import {createSocial} from './social.mjs'
import {BrowserProvider,ZeroAddress,getAddress,toUtf8String} from 'ethers'
import {adminSession,letterArgs,cooldownSeconds,mailAction,mailError,mailPanel} from './mail.mjs'

const wallet=n=>getAddress('0x'+n.repeat(40))
const admin=wallet('a'),to=wallet('b'),genesis=wallet('c'),other=wallet('d')
const at={blockTag:37},subject='春季来信',body='Hi!\nSee you on the farm.'

test('an admin login signs only the challenge after checking the latest role, wallet and network',async()=>{
  let client,checks=0,signatures=0,current=true,owner=admin
  const args={account:admin,chainId:84532,genesis,assertSession:()=>{checks++;assert.ok(current,'connection changed')},
    contracts:{Genesis:{owner:block=>{assert.deepEqual(block,at);return owner}}},
    provider:{getBlockNumber:()=>37,getSigner:account=>{
      assert.equal(account,admin)
      return {signMessage:msg=>{signatures++;assert.equal(msg,'sign-in');return 'proof'}}
    }}}
  const live=adminSession(options=>{client=options;return {connected:false}},args)
  assert.equal(signatures,0)
  assert.equal(client.account,admin);assert.equal(client.genesis,genesis);assert.equal(client.chainId,84532)
  assert.equal(await client.signMessage('sign-in'),'proof')
  assert.equal(checks,4)
  owner=other
  await assert.rejects(client.signMessage('sign-in'),/管理员/)
  owner=admin;current=false
  await assert.rejects(client.signMessage('sign-in'),/connection changed/)
  assert.equal(signatures,1)
  assert.equal(live.social.connected,false)
  assert.equal(adminSession(()=>{throw Error('unconfigured')},args).social,undefined)
})

test('admin letter checks byte limits, zero, self and deceptive input',()=>{
  assert.deepEqual(letterArgs(to.toLowerCase(),subject,body,admin),[to,subject,body])
  const title='春'.repeat(32),text='🌽'.repeat(128)
  assert.deepEqual(letterArgs(to,title,text,admin),[to,title,text])
  for(const addr of [admin,admin.toLowerCase(),ZeroAddress,'0x11','Alice'])assert.throws(()=>letterArgs(addr,'Hi','Body',admin))
  for(const name of [title+'x','  ','a\nb','a\u202Eb','\ud800'])assert.throws(()=>letterArgs(to,name,text,admin))
  for(const msg of [text+'x','\n','a\0b','\u200b'])assert.throws(()=>letterArgs(to,title,msg,admin))
  for(const v of ['0','30',86400])assert.equal(cooldownSeconds(v),Number(v))
  for(const v of [-1,86401,3.2,'','0x20','1e3'])assert.throws(()=>cooldownSeconds(v))
})

function fixture(t){
  const before=globalThis.document
  t.after(()=>{globalThis.document=before})
  const fields={characterId:{value:''},recipient:{value:to,isConnected:true},subject:{value:subject},body:{value:body},interval:{value:'60'}}
  const events=[],details=[{open:true,querySelector(){return this}}]
  const target={isConnected:true,querySelectorAll:()=>details}
  globalThis.document={getElementById:()=>target}
  const social={
    configured:true,connected:true,unread:1,cooldown:30,
    connect:()=>{events.push('login');social.connected=true},
    refresh:()=>events.push('sync'),
    disconnect:()=>{events.push('logout');social.connected=false},
    send:(...args)=>{events.push(args);return {id:'1'}},
    setCooldown:n=>{social.cooldown=n;events.push(['cooldown',n])}
  }
  const s={account:admin,owners:{Genesis:admin},rows:[{c:0,tokens:['0','1']}],
    characterNames:{0:'Aqua',1:'Aqua'},block:25}
  const live={social,account:admin,mailAt:()=>at,
    contracts:{GenesisCharacters:{ownerOf:()=>to},Genesis:{active:(wallet,block)=>wallet===to&&block===at}},
    prepare:()=>assert.fail('no transaction preparation'),send:()=>assert.fail('no transaction')}
  const ui={events,fields,details,target,s,social,live}
  const scope={s,live,F:k=>fields[k],value:k=>fields[k].value,current:()=>true,execute:async fn=>{await fn()},
    editor:(title,html,fn)=>{ui.submit=fn;ui.title=title},notice:t=>t,label:k=>k,field:(k,label,v)=>{if(k==='recipient')ui.prefill=v;return k},
    sel:(k,list)=>{ui.options=list},dl:JSON.stringify,notify:()=>{},show:title=>{ui.title=title},
    esc:t=>String(t).replaceAll('<','&lt;'),btn:(k,label,c,v)=>k+' '+(v??'')+' '+label,tag:k=>k,head:(k,tools)=>tools}
  return Object.assign(ui,{scope,act:(action,v)=>mailAction(scope,action,v)})
}

test('Dashboard requires login, handles disabled service and exposes explicit sync and logout',async t=>{
  const {scope,social,events,act,s}=fixture(t)
  assert.doesNotMatch(mailPanel({...scope,live:null}),/mailCompose/)
  social.configured=false
  assert.match(mailPanel(scope),/暂未配置/)
  await assert.rejects(act('mailConnect'),/暂未配置/)
  social.configured=true;social.connected=false
  assert.match(mailPanel(scope),/mailConnect/)
  await assert.rejects(act('mailCompose'),/登录/)
  await act('mailConnect')
  assert.match(mailPanel(scope),/mailCompose/)
  await act('mailRefresh')
  await act('mailDisconnect')
  assert.deepEqual(events,['login','sync','logout'])
  s.owners.Genesis=other
  await assert.rejects(act('mailConnect'),/管理员/)
  assert.match(mailError({code:'offline'}).message,/重试/)
})

test('admin sends only the reviewed address and text with no sender or role flags and no transaction',async t=>{
  const ui=fixture(t)
  await ui.act('mailCompose')
  assert.deepEqual(ui.options.slice(1),[['0','#0 · Aqua'],['1','#1 · Aqua']])
  assert.match(ui.target.textContent,/12 \/ 96/)
  await ui.submit()
  assert.deepEqual(ui.events,[])
  ui.fields.recipient.value=other;ui.fields.subject.value='Changed'
  await ui.submit()
  assert.deepEqual(ui.events,[[to,subject,body]])
  assert.equal(ui.title,'已发送')
  await ui.act('mailReply',other)
  assert.equal(ui.prefill,other)
})

test('ignore late lookups and refuse changed holder, inactive wallet, lost role or expired login',async t=>{
  const ui=fixture(t)
  const {fields,live,social,act}=ui
  let resolve
  live.contracts.GenesisCharacters.ownerOf=(id,block)=>{
    assert.deepEqual(block,{blockTag:25})
    return id==='0'?new Promise(done=>{resolve=done}):to
  }
  await act('mailCompose')
  const select=fields.characterId
  select.value='0'
  const slow=select.onchange()
  await assert.rejects(ui.submit(),/收件钱包/)
  select.value='1'
  await select.onchange()
  resolve(other)
  await slow
  assert.equal(fields.recipient.value,to)
  live.contracts.GenesisCharacters.ownerOf=(id,block)=>{assert.equal(id,'1');assert.equal(block,at);return to}
  await ui.submit()
  live.contracts.GenesisCharacters.ownerOf=()=>other
  await assert.rejects(ui.submit(),/收件人/)
  live.contracts.GenesisCharacters.ownerOf=()=>to
  live.contracts.Genesis.active=()=>false
  await assert.rejects(ui.submit(),/激活/)
  live.contracts.Genesis.active=()=>true
  social.connected=false
  await assert.rejects(ui.submit(),/过期/)
  social.connected=true
  live.mailAt=()=>{throw Error('owner changed')}
  await assert.rejects(ui.submit(),/owner changed/)
  assert.deepEqual(ui.events,[])
})

test('cooldown refreshes current cloud settings, rejects stale review and writes without a transaction',async t=>{
  const ui=fixture(t)
  await ui.act('mailInterval')
  ui.social.cooldown=12
  await assert.rejects(ui.submit(),/已变化/)
  await ui.act('mailInterval')
  await ui.submit()
  assert.equal(ui.social.cooldown,60)
  assert.deepEqual(ui.events,['sync','sync','sync','sync',['cooldown',60]])
})

test('admin pages use opaque cursors, escape mail, mark on open and scope mark-all to the newest displayed id',async t=>{
  const {social,events,target,details,act,live}=fixture(t)
  live.mailAt=()=>assert.fail('cloud inbox must stay readable during an RPC outage')
  const letter={id:'12',from:to.toLowerCase(),to:admin.toLowerCase(),sentAt:123,official:false,subject:'<script>x',body:'<img src="x">',read:false}
  const result={items:[letter],total:6,next:'cursor-1',unread:1}
  social.page=(...args)=>{events.push(args);return result}
  social.markRead=id=>events.push(['read',id])
  social.markAll=id=>events.push(['all',id])
  await act('mailInbox')
  assert.deepEqual(events,[['inbox',null,5]])
  assert.match(target.innerHTML,/mailInbox 1/)
  assert.match(target.innerHTML,/玩家邮件/)
  assert.ok(target.innerHTML.includes('mailReply '+to))
  assert.doesNotMatch(target.innerHTML,/<script|<img/)
  await details[0].ontoggle()
  await act('mailReadAll')
  await act('mailInbox','1')
  assert.deepEqual(events.slice(1),[['read','12'],['all','12'],['inbox',null,5],['inbox','cursor-1',5]])
  await assert.rejects(act('mailSent'),/当前钱包/)
  assert.doesNotMatch(target.innerHTML,/mailReply/)
  assert.match(target.innerHTML,/重试/)
  result.items=[{...letter,from:admin,to:other,official:true}]
  await act('mailSent')
  assert.match(target.innerHTML,/官方邮件/)
  assert.ok(target.innerHTML.includes('mailReply '+other))
  await assert.rejects(act('mailReadAll'),/收件箱/)
  result.items=[]
  await act('mailInbox')
  assert.match(target.textContent,/暂无来信/)
})

test('the Dashboard signs in via the EIP-1193 wallet, then uses the shared HTTP client for all writes',async t=>{
  const calls=[],api=[],proof='0x'+'11'.repeat(65)
  const walletProvider={request:async({method,params})=>{
    calls.push(method)
    if(method==='eth_accounts')return [admin.toLowerCase()]
    if(method==='eth_chainId')return '0x14a34'
    if(method==='eth_blockNumber')return '0x25'
    if(method==='personal_sign'){
      assert.equal(getAddress(params[1]),admin)
      assert.match(toUtf8String(params[0]),/^kkaqua.github.io wants you to sign in/)
      return proof
    }
    assert.fail('Unexpected wallet method '+method)
  }}
  const provider=new BrowserProvider(walletProvider,undefined,{cacheTimeout:-1})
  t.after(()=>provider.destroy())
  const token='2'.repeat(64)
  const env={
    origin:'https://kkaqua.github.io',endpoint:'https://example.supabase.co/functions/v1/blockshire-social',
    storage:{getItem:()=>null,setItem(){},removeItem(){}},
    fetch:async(url,opts)=>{
      const {action,data,account}=JSON.parse(opts.body)
      assert.equal(url,env.endpoint);assert.equal(account,admin.toLowerCase())
      api.push(action)
      const ok=body=>({ok:true,json:()=>body})
      if(action==='challenge')return ok({address:admin,nonce:'3'.repeat(32),issuedAt:new Date().toISOString()})
      if(action==='verify'){assert.equal(data.signature,proof);return ok({token})}
      assert.equal(opts.headers['X-BlockShire-Session'],token)
      if(action==='refresh')return ok({friends:[],unread:1,cooldown:60})
      if(action==='setCooldown')return ok({cooldown:data.seconds})
      if(action==='send'){
        assert.deepEqual(Object.keys(data).sort(),['body','requestId','subject','to'])
        assert.equal(data.to,to.toLowerCase())
        return ok({id:'19'})
      }
      if(action==='logout')return ok({ok:true})
      assert.fail('Unexpected request '+action)
    }
  }
  const {social}=adminSession(args=>createSocial(args,env),{account:admin,genesis,chainId:84532,provider,
    contracts:{Genesis:{owner:block=>{assert.deepEqual(block,at);return admin}}},assertSession:async()=>{
      assert.equal(Number(await walletProvider.request({method:'eth_chainId'})),84532)
      assert.equal(getAddress((await walletProvider.request({method:'eth_accounts'}))[0]),admin)
    }})
  assert.equal(social.connected,false)
  await social.connect()
  assert.equal(social.cooldown,60)
  await social.setCooldown(120)
  assert.equal(social.cooldown,120)
  assert.equal((await social.send(to,subject,body)).id,'19')
  await social.disconnect()
  assert.equal(social.connected,false)
  assert.deepEqual(api,['challenge','verify','refresh','setCooldown','send','logout'])
  assert.deepEqual(calls.filter(m=>m.includes('sign')||m.includes('Transaction')),['personal_sign'])
})
