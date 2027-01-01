import {isAddress,byteLength,validLetter} from './mail-core.mjs?v=d04b8ba9a86d74f4'

const short=s=>s.slice(0,8)+'…'+s.slice(-6)
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase()
const when=n=>new Date(Number(n)*1000).toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const networkNote='Your device encrypts the subject and text. Addresses, time and ciphertext are public on-chain. Sending costs gas.'
const feedbackNote='Feedback is encrypted on your device. Your wallet address and the fact that you sent feedback are public. Sending costs gas.'
const backupNote='Keep each backup and its code in separate, safe places. You need both to read old letters on another device.'
function make(host,tag,text,cls){
  const n=document.createElement(tag)
  if(text!=null)n.textContent=text
  if(cls)n.className=cls
  host.append(n)
  return n
}
function fileDownload(root,backup,key){
  const url=URL.createObjectURL(new Blob([backup],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url
  a.download='BlockShire-Sealed-'+key.slice(2,14)+'.json'
  try{
    a.hidden=true
    root.append(a)
    a.click()
  }finally{
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
}

// This view deliberately has no ordinary-mail transport, local plaintext
// storage or wallet-secret fields. The only social data used are suggestions.
export async function renderSealed(host,ctx){
  if(ctx.practice)return
  const service=ctx.sealed,account=ctx.account
  const officialForm=ctx.feedbackCompose===true
  const root=make(host,'section',null,'bs-sealed')
  let page,view=0,busy=false,status,notice,pending
  const dialog=root.closest?.('dialog')
  function discard(){
    if(pending)service.discardKey?.(pending)
    pending=null
  }
  function leave(){
    view++
    discard()
    root.replaceChildren()
    dialog?.removeEventListener?.('close',leave)
  }
  dialog?.addEventListener?.('close',leave,{once:true})
  ctx.onLeave?.(leave)
  const here=()=>root.isConnected!==false&&(!root.closest?.('dialog')||root.closest('dialog').open)
  const active=token=>token===view&&here()
  function button(parent,label,run,kind=''){
    const el=make(parent,'button',label,kind)
    const id=view
    el.type='button'
    el.onclick=()=>{if(active(id)&&!busy&&!el.disabled)return run()}
    return el
  }
  function begin(back){
    discard()
    view++
    root.replaceChildren()
    const scroll=root.closest?.('#body')
    if(scroll)scroll.scrollTop=0
    const id=view
    ctx.onBack?.(back?()=>{if(active(id)&&!busy)return back()}:null)
    page=make(root,'div',null,'bs-surface')
    notice=make(root,'small',null,'bs-status')
    notice.setAttribute('role','status')
    return id
  }
  const stack=()=>make(page,'div',null,'bs-stack')
  const row=(parent=page)=>make(parent,'div',null,'bs-actions')
  const note=(text,parent=page)=>make(parent,'small',text,'bs-note')
  function heading(title,caption){
    const bar=make(page,'div',null,'bs-head')
    make(bar,'span',null,'bs-seal').setAttribute('aria-hidden','true')
    const copy=make(bar,'div')
    make(copy,'strong',title)
    make(copy,'small',caption)
  }
  function address(parent,text){
    return make(parent,'code',text,'bs-address')
  }
  function backToKeys(){return load('keys')}
  function tabs(folder){
    const buttons=make(page,'nav',null,'bs-tools')
    buttons.setAttribute('aria-label','Sealed letters')
    const folders=[['inbox','Received'],['sent','Sent'],['keys','Keys']]
    if(ctx.feedbackInbox)folders.splice(1,0,['feedback','Feedback'])
    for(const [key,label] of folders){
      const tab=button(buttons,label,()=>load(key))
      tab.setAttribute('aria-pressed',String(folder===key))
    }
    if(status.ready)button(buttons,'Write sealed',()=>compose(),'bs-primary')
  }
  // Each mutation has one submission path. Leaving a dialog detaches it so
  // late promises cannot write a letter or recovery code into another view.
  async function perform(label,run,success,fallback){
    if(busy||!here())return
    const id=view
    busy=true
    ctx.onBusy?.(true)
    root.setAttribute('aria-busy','true')
    notice.textContent=label
    let result
    try{
      result=await run()
      if(result===false)throw Error()
    }catch(error){
      if(active(id))notice.textContent=error?.message||fallback
      return
    }finally{
      busy=false
      root.setAttribute('aria-busy','false')
      ctx.onBusy?.(false)
    }
    if(active(id)){notice.textContent='';return success(result)}
  }
  function keyHeading(){
    if(status.ready)heading('Sealed letters','Your current key is on this device.')
    else if(status.keyIndex)heading('Restore your key','This device needs your backup before you can send or open new letters.')
    else heading('Choose a letter key','Register a public key to send and receive sealed letters. Registration costs gas.')
  }
  function keyActions(){
    const bar=row()
    if(!status.keyIndex)button(bar,'Create key',createKey,'bs-primary')
    button(bar,'Restore backup',()=>restore(),status.keyIndex&&!status.ready?'bs-primary':'')
    if(status.keyIndex){
      button(bar,'Rotate key',()=>confirmChange(false))
      button(bar,'Revoke key',()=>confirmChange(true),'bs-danger')
    }
  }
  function keys(){
    keyHeading()
    const details=stack()
    make(details,'small','Wallet')
    address(details,account)
    if(status.keyIndex){
      make(details,'small','Current public key ID')
      address(details,status.keyIndex)
    }
    if(status.localKeys.length){
      make(details,'small','Keys on this device · '+status.localKeys.length)
      for(const key of status.localKeys){
        const line=row(details)
        address(line,short(key)+(same(key,status.keyIndex)?' · Active':''))
        if(service.forgetKey)button(line,'Forget on device',()=>forget(key))
      }
    }
    note(backupNote+' A new key cannot recover old letters.')
    keyActions()
  }
  function forget(key){
    begin(backToKeys)
    heading('Forget this key here?',short(key))
    address(page,key)
    note('Only this device will lose access. The registered key stays on-chain. To read these letters again, you need the matching backup and recovery code.')
    const controls=row()
    button(controls,'Cancel',backToKeys)
    button(controls,'Confirm removal',()=>perform('Removing local key…',()=>service.forgetKey(key),
      ()=>load('keys','Key removed from this device.'),'Could not remove this key.'),'bs-danger')
  }
  function confirmChange(revoke){
    begin(backToKeys)
    heading(revoke?'Revoke this key?':'Replace this key?',short(status.keyIndex))
    address(page,status.keyIndex)
    note((revoke?'New deliveries stop until you register another key. ':'New deliveries will use the replacement key. ')+
      'Old letters still require their original keys. Keep all backups. Confirming on-chain costs gas.')
    const controls=row()
    button(controls,'Cancel',backToKeys)
    if(revoke)button(controls,'Confirm revocation',()=>perform('Waiting for your wallet…',
      ()=>service.revokeKey(status.keyIndex),()=>load('keys','Key revoked.'),'Revocation was not confirmed. Check Keys before trying again.'),'bs-danger')
    else button(controls,'Prepare replacement',createKey,'bs-primary')
  }
  function createKey(){
    const token=view
    return perform('Generating your letter key…',async()=>{
      const next=await service.prepareKey()
      if(!active(token))service.discardKey?.(next.keyIndex)
      return next
    },saveBackup,'This device could not create a key.')
  }
  function saveBackup({keyIndex,backup,code}){
    begin(backToKeys)
    pending=keyIndex
    heading('Save your backup',short(keyIndex)+' · New letter key')
    note('This code is shown once. '+backupNote+' This backup covers the new key only.')
    const holder=stack()
    let downloaded=false
    const download=button(holder,'Download encrypted backup',()=>{
      try{
        fileDownload(root,backup,keyIndex)
        downloaded=true
        download.textContent='Download again'
        notice.textContent=''
        check()
      }catch{notice.textContent='Backup could not be downloaded. Allow downloads and try again.'}
    })
    make(holder,'small','Letter recovery code')
    make(holder,'code',code,'bs-secret')
    const entry=field(holder,'Last 6 characters of the saved code','password')
    entry.maxLength=6
    note('Confirm only after saving both items. Your wallet will publish this public key ID on-chain. A network fee applies.')
    address(page,keyIndex)
    const actions=row()
    button(actions,'Cancel',backToKeys)
    const post=button(actions,'Register on-chain',()=>{
      if(!downloaded||entry.value!==code.slice(-6))return
      return perform('Waiting for your wallet…',()=>service.publishKey(keyIndex),
        ()=>{pending=null;return load('keys','Public key registered.')},'Registration was not confirmed. Check Keys before trying again.')
    },'bs-primary')
    function check(){post.disabled=!downloaded||entry.value!==code.slice(-6)}
    entry.oninput=check
    check()
  }
  function field(parent,title,type){
    const label=make(parent,'label',title)
    const input=make(label,type==='textarea'?'textarea':'input')
    if(type!=='textarea')input.type=type
    input.setAttribute('aria-label',title)
    input.autocomplete='off'
    input.autocapitalize='none'
    input.spellcheck=false
    return input
  }
  function restore(expected){
    begin(backToKeys)
    heading('Restore a letter key',expected?'Needed for this letter · '+short(expected):'Import a current or earlier key on this device.')
    note('Select the encrypted JSON file and enter its letter recovery code. Never enter a wallet seed phrase or private key.')
    const group=stack()
    const file=field(group,'Encrypted backup','file')
    file.accept='.json,application/json'
    const code=field(group,'Letter recovery code','password')
    code.maxLength=200
    const actions=row()
    button(actions,'Cancel',backToKeys)
    const submit=button(actions,'Restore on device',()=>{
      const selection=file.files?.[0],value=code.value.trim(),id=view
      if(!selection||!value)return
      if(selection.size>4096){notice.textContent='Choose a BlockShire letter backup up to 4 KB.';return}
      code.value=''
      check()
      return perform('Checking your backup…',async()=>{
        let backup
        try{backup=await selection.text()}catch{throw Error('Could not read the backup file.')}
        if(!active(id))return
        try{return await service.restore(backup,value)}catch(error){
          if(error?.sealed)throw error
          throw Error('Check the backup file, wallet and recovery code.')
        }
      },key=>load('keys',expected&&!same(key,expected)?
        'Key restored. This letter requires a different backup.':'Key restored on this device.'),
        'Check the backup file, wallet and recovery code.')
    },'bs-primary')
    function check(){submit.disabled=!file.files?.[0]||!code.value.trim()}
    file.onchange=code.oninput=check
    check()
  }
  function letter(parent,subject,body,other,caption){
    const paper=make(parent,'article',null,'bs-paper')
    make(paper,'strong',caption)
    address(paper,other)
    make(paper,'h3',subject)
    make(paper,'p',body)
  }
  function feedbackActions(retry=false){
    const bar=row()
    if(ctx.closeFeedback)button(bar,'Back to mailbox',ctx.closeFeedback)
    if(ctx.viewSent)button(bar,'View sent',ctx.viewSent)
    if(retry)button(bar,'Retry',()=>startFeedback())
  }
  // The official destination comes only from the bound deployment. Never
  // replace it with an address from the DOM or a saved contact.
  async function startFeedback(flash=''){
    const token=begin(ctx.closeFeedback)
    notice.textContent='Checking the official mailbox…'
    try{
      const target=await service.feedbackTarget()
      if(!active(token))return
      if(!isAddress(target.address))throw Error()
      notice.textContent=''
      if(same(target.address,account)){
        heading('Official feedback','This wallet receives player feedback. You cannot send feedback to yourself.')
        return feedbackActions()
      }
      if(!target.ready){
        heading('Feedback unavailable','The current administrator has no active letter key. No message will be sent.')
        return feedbackActions(true)
      }
      status=await service.status()
      if(!active(token))return
      if(status.ready)return compose(target.address,'','',flash)
      heading('Official feedback','Send BlockShire an idea or report a problem. The team can reply with a sealed letter.')
      if(flash)make(page,'small',flash,'bs-success')
      note(feedbackNote)
      keyHeading()
      keyActions()
      feedbackActions()
    }catch{
      if(!active(token))return
      notice.textContent=''
      heading('Feedback unavailable','Could not verify the official mailbox. Check your network and try again.')
      feedbackActions(true)
    }
  }
  async function deliverFeedback(to,subject,body){
    const token=view
    const target=await service.feedbackTarget()
    if(!active(token))return
    if(!target.ready||!same(target.address,to)||same(to,account))
      throw Error('The official mailbox changed or has no active key. Nothing was sent. Reopen Feedback to check the address.')
    if(await service.sendFeedback(to,subject,body)!==true)
      throw Error('Delivery could not be confirmed. Check Sent before trying again.')
    return true
  }
  function sentFeedback(){
    begin(ctx.closeFeedback)
    heading('Feedback sent','Thank you for helping improve BlockShire. Look for a reply in Sealed → Received.')
    feedbackActions()
  }
  function review(to,subject,body){
    const edit=()=>compose(to,subject,body)
    begin(edit)
    heading(officialForm?'Review feedback':'Review sealed letter','Check the full recipient address before signing.')
    letter(page,subject,body,to,officialForm?'BlockShire · Official feedback':'To')
    note((officialForm?feedbackNote:networkNote)+' Once confirmed, this letter cannot be recalled.')
    const controls=row()
    button(controls,'Edit',edit)
    button(controls,officialForm?'Seal & send feedback':'Seal & send',()=>perform('Encrypting and waiting for your wallet…',
      ()=>officialForm?deliverFeedback(to,subject,body):service.send(to,subject,body),
      officialForm?sentFeedback:()=>load('sent','Sealed letter sent.'),'Delivery was not confirmed. Check Sent before retrying.'),'bs-primary')
  }
  function compose(to='',subject='',body='',flash=''){
    const cancel=officialForm?ctx.closeFeedback:()=>load('inbox')
    begin(cancel)
    if(flash)make(page,'small',flash,'bs-success')
    if(officialForm)heading('Official feedback','Share an idea or report a problem. The BlockShire team can reply with a sealed letter.')
    else heading('Write a sealed letter','Both wallets need a registered letter key.')
    const form=stack()
    const friends=!officialForm&&ctx.social?.connected&&Array.isArray(ctx.social.friends)?ctx.social.friends.filter(f=>isAddress(f.address)&&!same(f.address,account)):[]
    let select,receiver
    if(friends.length){
      select=make(form,'select')
      select.setAttribute('aria-label','Choose friend')
      make(select,'option','Choose a friend or enter an address').value=''
      for(const f of friends)make(select,'option',(f.name||'Player')+' · '+short(f.address)).value=f.address
    }
    if(officialForm){
      make(form,'small','To · BlockShire administrator · Locked','bs-locked')
      address(form,to)
    }else{
      receiver=field(form,'Recipient wallet','text')
      receiver.value=to
      receiver.placeholder='0x…'
      receiver.className='bs-address'
    }
    const title=field(form,'Subject','text')
    title.value=subject
    const text=field(form,'Message','textarea')
    text.rows=4
    text.value=body
    const meter=make(form,'small')
    note(officialForm?feedbackNote:networkNote+' Verify the full recipient address.')
    const actions=row()
    if(cancel)button(actions,'Cancel',cancel)
    if(officialForm&&ctx.viewSent)button(actions,'View sent',ctx.viewSent)
    const next=button(actions,officialForm?'Review feedback':'Review sealed letter',()=>{
      const recipient=check()
      if(!next.disabled)review(recipient,title.value,text.value)
    },'bs-primary')
    function check(){
      const value=officialForm?to:receiver.value.trim()
      let recipient
      if(officialForm)recipient=to
      else try{recipient=ctx.getAddress(value)}catch{}
      if(select)select.value=friends.find(f=>same(f.address,value))?.address||''
      const sizes=[byteLength(title.value),byteLength(text.value)]
      meter.textContent='Subject '+sizes[0]+' / 96 · Message '+sizes[1]+' / 512 bytes'
      meter.className=sizes[0]>96||sizes[1]>512?'bs-over':''
      const ok=validLetter([recipient,'x','x'],account)
      const valid=validLetter([recipient,title.value,text.value],account)
      notice.textContent=value&&!ok?'Check the recipient or choose a different wallet.':
        ok&&title.value&&text.value&&!valid?'Check the byte limits and remove unsupported characters.':''
      next.disabled=!valid
      return recipient
    }
    if(select)select.onchange=()=>{receiver.value=select.value;check()}
    if(receiver)receiver.oninput=check
    title.oninput=text.oninput=check
    check()
    if(to&&!officialForm)title.focus?.()
  }
  function read(folder,item){
    const back=()=>load(folder)
    const sent=folder==='sent'
    const token=begin(back)
    button(row(),sent?'‹ Sent':folder==='feedback'?'‹ Feedback':'‹ Received',back)
    if(item.locked){
      heading('Key required',item.feedback?'Restore the key used for this player feedback.':'Restore the key used for this letter.')
      address(page,item.keyIndex)
      button(page,'Restore backup',()=>restore(item.keyIndex),'bs-primary')
      return
    }
    return perform('Opening on this device…',async()=>{
      const m=await service.open(folder,item.id)
      if(!same(m.to,item.to)||!same(m.from,item.from)||!!item.feedback!==!!m.feedback||!validLetter([m.to,m.subject,m.body],m.from))
        throw Error('This letter could not be verified.')
      return m
    },m=>{
      if(!active(token))return
      const other=sent?m.to:m.from
      const who=sent?'To':item.official?'From BlockShire · Official':'From'
      letter(page,m.subject,m.body,other,(m.feedback?'Player feedback · ':'')+who+' · '+when(item.sentAt))
      if(sent&&m.feedback)return
      if(status.ready){
        const subject=/^Re: /i.test(m.subject)?m.subject:'Re: '+m.subject
        button(page,sent?'Write again':'Reply sealed',()=>compose(other,sent||byteLength(subject)>96?'':subject),'bs-primary')
      }else button(page,'Manage keys',backToKeys)
    },'This letter could not be opened on this device.')
  }
  function itemRow(list,folder,item){
    const sent=folder==='sent'
    const other=sent?item.to:item.from
    const el=button(list,'',()=>read(folder,item),'bs-letter')
    make(el,'span',null,'bs-seal').setAttribute('aria-hidden','true')
    const info=make(el,'span')
    make(info,'strong',sent?'To '+short(other):item.official?'BlockShire · Official':'From '+short(other))
    const kind=item.feedback?'Player feedback':'Sealed letter'
    make(info,'small',(item.locked?kind+' · Key required':kind)+' · '+when(item.sentAt),item.feedback?'bs-locked':'')
    make(el,'span','›').setAttribute('aria-hidden','true')
  }
  async function load(folder,flash=''){
    if(!here())return
    if(officialForm)return startFeedback(flash)
    const token=begin(folder==='inbox'?null:()=>load('inbox'))
    notice.textContent='Checking your letter key…'
    try{
      const snapshot=await service.status()
      if(!active(token))return
      status=snapshot
      notice.textContent=''
      tabs(folder)
      if(flash)make(page,'small',flash,'bs-success').setAttribute('role','status')
      if(folder==='keys')return keys()
      if(!status.ready){
        keyHeading()
        keyActions()
      }
      const meta=row()
      const count=make(meta,'small','Opening sealed letters…')
      button(meta,'Refresh',()=>load(folder))
      const list=make(page,'div',null,'bs-list')
      const older=button(page,'Older letters',()=>fetchPage())
      let cursor=null
      async function fetchPage(){
        if(older.disabled)return
        older.disabled=true
        older.hidden=true
        notice.textContent=''
        try{
          const result=await service.page(folder,cursor,5)
          if(!active(token))return
          const sent=folder==='sent'
          if(!result.items.every(item=>(folder!=='feedback'||item.feedback===true)&&same(sent?item.from:item.to,account)&&isAddress(sent?item.to:item.from)))
            throw Error('Unable to verify this page.')
          for(const item of result.items)itemRow(list,folder,item)
          count.textContent=(sent?'Sent':folder==='feedback'?'Player feedback':'Received')+' · '+result.total
          if(result.total===0)make(list,'small',sent?'No sealed letters sent yet.':folder==='feedback'?'No player feedback yet.':'No sealed letters yet.','bs-empty')
          older.textContent='Older letters'
          cursor=result.next
          older.hidden=cursor==null
        }catch{
          if(!active(token))return
          count.textContent='Sealed letters unavailable'
          older.textContent='Retry'
          older.hidden=false
        }finally{older.disabled=false}
      }
      return fetchPage()
    }catch(error){
      if(active(token)){
        notice.textContent=error?.message||'Could not verify the sealed mailbox.'
        button(page,'Retry',()=>load(folder))
      }
    }
  }
  if(!service?.configured||!same(service.account,account)){
    begin()
    heading(officialForm?'Feedback unavailable':'Sealed letters unavailable','Connect to a game with a configured sealed mailbox.')
    if(officialForm&&ctx.closeFeedback)button(page,'Back to mailbox',ctx.closeFeedback)
    return
  }
  return load(ctx.feedbackInbox?'feedback':ctx.startSent?'sent':'inbox')
}
