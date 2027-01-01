import {renderSealed} from './sealed-ui.mjs?v=d04b8ba9a86d74f4'
import {listFriends,renderFriends,renderSocialAccess} from './friends.mjs?v=d04b8ba9a86d74f4'
import {asCount,byteLength,loadPage,receipts,validLetter} from './mail-core.mjs?v=d04b8ba9a86d74f4'

function add(parent,tag,value,cls){
  const node=document.createElement(tag)
  if(value!=null)node.textContent=value
  if(cls)node.className=cls
  parent.append(node)
  return node
}
function action(parent,text,run,cls='secondary'){
  const node=add(parent,'button',text,cls)
  node.type='button'
  node.onclick=()=>{if(node.isConnected!==false&&!node.disabled)return run()}
  return node
}
const short=a=>a.slice(0,6)+'…'+a.slice(-4)
const safe=text=>text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'�')
const stamp=(seconds,full=false)=>new Date(Number(seconds)*1000).toLocaleString('en-US',{
  ...(full?{year:'numeric'}:{}),month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const folders={inbox:'Inbox',sent:'Sent',notices:'Notices',friends:'Friends',sealed:'Sealed',feedback:'Feedback'}
const onChain=k=>k==='sealed'||k==='feedback'
export async function renderMailbox(host,ctx,houseFeed,previewRecipient){
  const {practice,account}=ctx
  const service=practice?ctx.demoMail:ctx.social
  const connected=()=>practice?!!service:!!service?.connected
  const root=add(host,'section',null,'mailbox')
  const nav=add(root,'nav',null,'mail-tabs')
  nav.setAttribute('aria-label','Mailbox folders')
  const screen=add(root,'div',null,'mail-screen')
  const tabs={},counts={},markers={},feeds={}
  const home=(practice?service:service?.configured)?'inbox':'notices'
  let folder=home,generation=0,draft=null,sending=false
  const alive=()=>root.isConnected!==false&&host.isConnected!==false&&(!root.closest?.('dialog')||root.closest('dialog').open)
  const unread=k=>!practice&&k==='inbox'?(connected()?service.unread:0):markers[k]?.unread(counts[k])||0
  const friendOf=address=>listFriends(ctx).find(f=>f.address===address.toLowerCase())
  function label(address){
    return friendOf(address)?.name||ctx.demoPeople?.find(p=>p.address===address.toLowerCase())?.name||short(address)
  }
  function portrait(parent,address,official){
    const person=friendOf(address)||ctx.demoPeople?.find(p=>p.address===address.toLowerCase())
    const image=!official&&person?.hero!=null&&ctx.rows?.find(r=>r.collection==='GenesisCharacters'&&Number(r.id)===person.hero)?.image
    if(image){
      const icon=add(parent,'img',null,'mail-face')
      icon.alt=''
      icon.src=image
    }else add(parent,'span',null,official?'mail-seal':'mail-envelope').setAttribute('aria-hidden','true')
  }
  let shownConnected,shownUnread,refreshRecipients,inboxView
  function update(){
    shownConnected=connected()
    shownUnread=unread('inbox')
    if(inboxView&&inboxView.unread!==shownUnread)inboxView.total.textContent=shownUnread+' unread · Refresh for updates'
    for(const [k,b] of Object.entries(tabs)){
      b.textContent=folders[k]+(unread(k)?' · '+unread(k):'')
      b.setAttribute('aria-pressed',String(folder===k))
    }
    if(!alive())return
    const anyUnread=!!(unread('inbox')+unread('notices'))
    if(anyUnread||(!practice||markers.inbox||!service)&&markers.notices)ctx.readMail?.(anyUnread)
  }
  let leaveSealed
  function reset(name){
    leaveSealed?.()
    leaveSealed=null
    ++generation
    folder=name
    refreshRecipients=inboxView=null
    screen.replaceChildren()
    update()
    const body=root.closest?.('#body')
    if(body)body.scrollTop=0
    ctx.onBack?.(null)
  }
  const line=()=>add(screen,'div',null,'mail-line')
  function signIn(resume){
    screen.replaceChildren()
    update()
    const token=generation
    return renderSocialAccess(screen,ctx,()=>{if(alive()&&token===generation)return resume()})
  }
  async function detail(index,value,fresh){
    if(folder!=='notices'&&!connected())return show(folder)
    reset(folder)
    const sent=folder==='sent',isNews=folder==='notices'
    const back=()=>show(folder)
    ctx.onBack?.(back)
    const bar=line()
    action(bar,'‹ '+folders[folder],back,'text')
    if(isNews){
      add(bar,'small','House #'+feeds.notices.house)
      const paper=add(screen,'article',null,'mail-paper')
      add(paper,'small',value.sender)
      add(paper,'h3',value.subject)
      add(paper,'p',value.body)
      if(ctx.goToPool)action(screen,'Go to Wishing Pool',ctx.goToPool,'')
    }else{
      const [from,to,when,official,subject,body]=value
      const other=sent?to:from
      add(bar,'small',stamp(when,true))
      const paper=add(screen,'article',null,'mail-paper')
      const byline=add(paper,'div',null,'mail-byline')
      portrait(byline,other,!sent&&official)
      const who=add(byline,'div')
      add(who,'strong',sent?'To '+label(to):official?'BlockShire · Official':'From '+label(from))
      add(who,'code',other)
      add(paper,'h3',safe(subject))
      add(paper,'p',safe(body))
      const reply=/^Re: /i.test(subject)?subject:'Re: '+safe(subject)
      action(screen,sent?'Write again':'Reply',()=>write(other,sent||byteLength(reply)>96?'':reply),'')
    }
    if(!sent&&fresh){
      if(practice||isNews){markers[folder].mark(index);update();return}
      const token=generation
      const status=line()
      const mark=async()=>{
        status.replaceChildren()
        try{
          await service.markRead(index)
          if(alive()&&token===generation){status.remove?.();update()}
        }catch{
          if(!alive()||token!==generation)return
          if(!connected())return signIn(()=>show('inbox'))
          add(status,'small','Read status could not sync.','warn')
          action(status,'Retry',mark)
        }
      }
      await mark()
    }
  }
  function write(address,subject=''){
    if(sending||!alive())return
    if(address&&(!draft||draft.to.toLowerCase()!==address.toLowerCase()||subject))draft={to:address,subject,body:''}
    draft??={to:'',subject:'',body:''}
    reset('write')
    const myGeneration=generation
    const back=()=>show('inbox')
    ctx.onBack?.(back)
    if(!connected())return signIn(()=>write())
    const bar=line()
    const goBack=action(bar,'‹ Inbox',back,'text')
    add(bar,'strong','New letter')
    const form=add(screen,'div',null,'mail-form')
    const toBox=add(form,'label','To')
    const select=add(toBox,'select')
    let peers=[],previous
    refreshRecipients=()=>{
      if(select.ownerDocument?.activeElement===select)return
      const fresh=ctx.demoPeople?.filter(p=>p.address!==account)??listFriends(ctx)
      const snapshot=JSON.stringify(fresh)
      if(previous===snapshot)return
      previous=snapshot
      peers=fresh
      select.replaceChildren()
      select.hidden=!peers.length
      add(select,'option',practice?'Choose a player':'Choose a friend or enter a wallet').value=''
      for(const f of peers)add(select,'option',(f.name||'Player')+' · '+short(f.address)).value=f.address
      select.value=peers.some(p=>p.address===draft.to.toLowerCase())?draft.to.toLowerCase():''
    }
    refreshRecipients()
    const to=add(toBox,'input')
    to.setAttribute('aria-label','Recipient wallet')
    to.value=draft.to
    to.placeholder='0x… player wallet'
    to.spellcheck=false
    to.autocomplete='off'
    to.readOnly=!!practice
    to.maxLength=42
    const field=(name,tag,caption,max)=>{
      const label=add(form,'label'),heading=add(label,'span',caption,'mail-line')
      const meter=add(heading,'small')
      const input=add(label,tag)
      input.setAttribute('aria-label',caption)
      input.value=draft[name]
      input.maxLength=max
      const sync=()=>{
        draft[name]=input.value
        const size=byteLength(input.value)
        meter.textContent=size+' / '+max+' bytes'
        meter.className=size>max?'warn':''
      }
      sync()
      input.oninput=()=>{sync();check()}
      return input
    }
    const title=field('subject','input','Subject',96)
    const message=field('body','textarea','Message',512)
    message.rows=4
    title.placeholder='What’s the news?'
    message.placeholder='Write a letter…'
    add(form,'small',practice?'Preview only. No wallet or network fees.':
      'Letters sync through the game server. Sending is free. Never share passwords or recovery phrases.','mail-warning')
    const error=add(form,'small','','warn')
    error.setAttribute('role','status')
    function recipient(){
      const v=to.value.trim()
      try{return practice?v:ctx.getAddress(v)}catch{return ''}
    }
    function check(){
      draft.to=to.value.trim()
      const address=recipient()
      select.value=peers.some(p=>p.address===draft.to.toLowerCase())?draft.to.toLowerCase():''
      const validTo=validLetter([address,'x','x'],account)
      error.textContent=draft.to&&!validTo?'Choose a different player or check the wallet address.':''
      send.disabled=sending||!validLetter([address,title.value,message.value],account)
    }
    select.onchange=()=>{to.value=select.value;check()}
    to.oninput=check
    const send=action(form,practice?'Send preview':'Send letter',async()=>{
      if(sending||!alive()||myGeneration!==generation)return
      const args=[recipient(),title.value,message.value]
      if(!validLetter(args,account))return
      sending=true
      for(const tab of Object.values(tabs))tab.disabled=true
      goBack.disabled=true
      send.disabled=to.disabled=title.disabled=message.disabled=true
      select.disabled=true
      try{
        const ok=practice?await ctx.sendPreview(...args):(await service.send(...args))?.id
        if(!ok)throw Error()
        if(!alive())return
        draft=null
        sending=false
        if(myGeneration!==generation)return
        await show('sent','Sent to '+label(args[0]))
        if(alive())ctx.onDelivered?.(args[0])
      }catch(reason){
        if(!alive()||myGeneration!==generation)return
        if(!connected())return signIn(()=>write())
        error.textContent=reason?.code==='denied'?'Check that both wallets are eligible to exchange letters.':
          ['cooldown','invalid','offline','forbidden','rate_limited','conflict'].includes(reason?.code)?reason.message:
          'Delivery could not be confirmed. Check Sent or retry this draft.'
      }finally{
        sending=false
        for(const tab of Object.values(tabs))tab.disabled=false
        if(myGeneration===generation){
          goBack.disabled=false
          send.disabled=to.disabled=title.disabled=message.disabled=false
          select.disabled=false
        }
      }
    },'')
    check()
    if(address)title.focus?.()
  }
  function row(list,key,index,value,fresh=markers[key]&&!markers[key].read(index)){
    const card=action(list,'',()=>detail(index,value,fresh),'mail-item'+(fresh?' fresh':''))
    const sent=key==='sent',news=key==='notices'
    const [from,to,when,official,subject,body]=news?[]:value
    if(news)add(card,'span',null,'mail-envelope')
    else portrait(card,sent?to:from,!sent&&official)
    const copy=add(card,'span',null,'mail-copy')
    const meta=add(copy,'span',null,'mail-line')
    const sender=news?value.sender:sent?'To '+label(to):official?'BlockShire':label(from)
    add(meta,'strong',sender)
    if(!sent&&official)add(meta,'small','Official','mail-official')
    if(!news)add(meta,'small',stamp(when))
    add(copy,'b',news?value.subject:safe(subject))
    add(copy,'span',news?value.body:safe(body),'mail-excerpt')
    add(card,'span',fresh?'●':'›','mail-dot').setAttribute('aria-label',fresh?'Unread':'Open')
  }
  async function show(k,flash='',startSent=false){
    if(sending||!alive())return
    reset(k)
    const token=generation
    const valid=()=>alive()&&generation===token
    async function notices(){
      const at=practice?{}:{blockTag:await ctx.provider.getBlockNumber()}
      const feed=await houseFeed(at)
      if(!valid())return
      feeds.notices=feed
      counts.notices=feed.count
      markers.notices=feed.markers||receipts(ctx,feed.house)
      update()
      return feed
    }
    // House notices are independent of the cloud inbox and its login.
    if(k!=='notices')notices().catch(()=>{})
    if(onChain(k))return renderSealed(screen,{
      ...ctx,feedbackCompose:k==='feedback',startSent,
      closeFeedback:()=>valid()&&show(home),viewSent:()=>valid()&&show('sealed','',true),
      onLeave:leave=>{leaveSealed=leave},
      onBusy:locked=>{
        if(!valid())return
        for(const tab of Object.values(tabs))tab.disabled=locked
      }
    })
    if(k!=='notices'&&!connected())return signIn(()=>show(k))
    if(k==='friends')return renderFriends(screen,ctx,address=>{if(valid())return write(address)},()=>{
      if(!valid())return
      if(!connected())draft=null
      update()
    })
    const bar=line()
    const total=add(bar,'small','Checking mail…')
    const buttons=add(bar,'div',null,'mail-buttons')
    action(buttons,'Refresh',()=>show(k),'text')
    if(connected())action(buttons,draft?'Resume draft':'Write',()=>write(),'')
    if(flash)add(screen,'strong',flash,'mail-confirm').setAttribute('role','status')
    const list=add(screen,'div',null,'mail-list')
    const footer=add(screen,'div',null,'mail-footer')
    if(k==='notices'){
      if(ctx.open)action(footer,'Requests',()=>ctx.open('tasks'))
      if(ctx.goToPool)action(footer,'Go to Wishing Pool',ctx.goToPool)
    }
    async function preview(name){
      const count=asCount(await service[name+'Count'](account))
      const feed={count,fetchAt:i=>service[name+'At'](account,i)}
      if(!valid())return
      counts[name]=count
      if(name!=='sent')markers[name]=receipts(ctx)
      update()
      return feed
    }
    if(practice&&service&&k!=='inbox')preview('inbox').catch(()=>{})
    function failed(retry){
      const warning=add(list,'div',null,'mail-line')
      add(warning,'small','Could not load mail.','warn')
      action(warning,'Retry',()=>{warning.remove();return retry()})
    }
    function emptyBox(){
      const empty=add(list,'div',null,'mail-empty')
      add(empty,'span',null,'mail-envelope')
      add(empty,'strong',k==='notices'?'No releases for this house yet.':k==='sent'?'No letters sent yet.':'No letters yet.')
      if(k==='inbox')action(empty,'Choose a friend',()=>show('friends'))
    }
    if(!practice&&k!=='notices'){
      // Keep the snapshot boundary when marking all read. Mail received on a
      // second device after this page loaded must stay unread.
      const incoming=k==='inbox'
      let cursor=null
      const more=action(footer,'Older',loadCloud)
      async function loadCloud(){
        more.disabled=true
        more.hidden=true
        try{
          const page=await service.page(k,cursor,5)
          if(!valid())return
          if(!connected())return signIn(()=>show(k))
          for(const m of page.items){
            const owner=incoming?m.to:m.from
            if(owner.toLowerCase()!==account.toLowerCase()||typeof m.id!=='string'||
               !validLetter([m.to,m.subject,m.body],m.from)||typeof m.official!=='boolean'||
               !Number.isFinite(m.sentAt))throw Error('Invalid mailbox page.')
          }
          if(cursor==null){
            total.textContent=incoming?page.unread+' unread':page.total+' sent'
            if(incoming)inboxView={total,unread:page.unread}
            if(!page.items.length)return emptyBox()
            if(incoming&&page.unread){
              const latest=page.items[0].id
              const mark=action(footer,'Mark all read',async()=>{
                mark.disabled=true
                try{
                  await service.markAll(latest)
                  if(valid())return show(k)
                }catch{
                  if(!valid())return
                  if(!connected())return signIn(()=>show(k))
                  total.textContent='Could not sync read status. Try again.'
                  mark.disabled=false
                }
              },'text')
            }
          }
          for(const m of page.items)row(list,k,m.id,[m.from,m.to,m.sentAt,m.official,m.subject,m.body],incoming&&!m.read)
          cursor=page.next
          more.hidden=cursor==null
          more.disabled=false
        }catch{
          if(!valid())return
          if(!connected())return signIn(()=>show(k))
          if(cursor==null)total.textContent='Unavailable'
          failed(loadCloud)
        }finally{if(valid())update()}
      }
      return loadCloud()
    }
    let feed
    try{feed=k==='notices'?await notices():await preview(k)}catch{
      if(valid()){total.textContent='Unavailable';failed(()=>show(k))}
      return
    }
    if(!valid())return
    const {count}=feed
    const n=unread(k)
    total.textContent=k==='sent'?count+' sent':(k==='notices'?'House #'+feed.house+' · ':'')+n+' unread'
    if(!count)return emptyBox()
    if(n)action(footer,'Mark all read',()=>{markers[k].all(count);return show(k)},'text')
    let cursor=count
    const more=action(footer,'Older',load)
    async function load(){
      more.disabled=true
      const status=add(list,'small','Opening mailbox…')
      try{
        const page=await loadPage(count,cursor,feed.fetchAt)
        if(!valid())return
        for(const {index,value} of page.entries)row(list,k,index,value)
        cursor=page.next
        more.hidden=!cursor
        more.disabled=false
      }catch{
        if(valid()){more.hidden=true;failed(load)}
      }finally{status.remove?.()}
    }
    await load()
  }
  for(const [key,name] of Object.entries(folders)){
    if(onChain(key)?practice||!ctx.sealed:!service&&key!=='notices')continue
    tabs[key]=action(nav,name,()=>show(key),key==='feedback'?'bs-feedback-entry':'')
  }
  // The game's heartbeat refreshes the shared client. Follow its badge and
  // session without replacing a letter, scroll position or in-progress draft.
  if(!practice&&service)ctx.onClock?.(()=>{
    if(!alive()||sending)return
    if(shownConnected&&!connected()&&folder!=='notices'&&!onChain(folder)){
      reset(folder)
      return signIn(()=>folder==='write'?write():show(folder))
    }
    if(connected())refreshRecipients?.()
    if(connected()!==shownConnected||service.unread!==shownUnread)update()
  })
  if(practice&&previewRecipient&&ctx.demoPeople?.some(p=>p.address===previewRecipient&&p.address!==account))return write(previewRecipient)
  return show(folder)
}
