// Wallet addresses are stable. Names, character IDs and portraits are display
// hints, not proof that a plaza visitor controls the address they shared.
const addressOf=value=>typeof value==='string'&&/^0x[0-9a-f]{40}$/i.test(value)&&!/^0x0{40}$/i.test(value)?value.toLowerCase():null
const demo=ctx=>ctx.practice&&Array.isArray(ctx.demoFriends)
function record(ctx,item){
  const address=addressOf(item?.address)
  if(!address||address===addressOf(ctx.account))return null
  const name=typeof item.name==='string'&&/^[a-z0-9]{1,10}$/i.test(item.name)?item.name:''
  const token=item.characterId
  const characterId=['string','bigint','number'].includes(typeof token)&&/^\d{1,78}$/.test(String(token))?String(token):null
  const hero=Number.isInteger(item.hero)&&item.hero>=0&&item.hero<13?item.hero:null
  return {address,name,characterId,hero}
}
export function listFriends(ctx){
  const items=demo(ctx)?ctx.demoFriends:!ctx.practice&&ctx.social?.connected?ctx.social.friends:[]
  const unique=new Map()
  if(Array.isArray(items))for(const item of items){
    const friend=record(ctx,item)
    if(friend&&!unique.has(friend.address))unique.set(friend.address,friend)
  }
  return [...unique.values()]
}
export async function addFriend(ctx,item){
  const next=record(ctx,item)
  if(!next)return false
  if(demo(ctx)){
    if(listFriends(ctx).some(f=>f.address===next.address))return false
    ctx.demoFriends.unshift(next)
  }else{
    if(ctx.practice||!ctx.social?.connected)return false
    await ctx.social.addFriend(next)
  }
  return true
}
export async function removeFriend(ctx,address){
  const id=addressOf(address)
  if(!id||id===addressOf(ctx.account))return false
  if(demo(ctx)){
    const index=ctx.demoFriends.findIndex(f=>addressOf(f.address)===id)
    if(index<0)return false
    ctx.demoFriends.splice(index,1)
  }else{
    if(ctx.practice||!ctx.social?.connected)return false
    await ctx.social.removeFriend(id)
  }
  return true
}

function node(host,tag,text,cls){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(cls)el.className=cls
  host.append(el)
  return el
}
function button(host,label,run,cls='secondary'){
  const el=node(host,'button',label,cls)
  el.type='button'
  el.onclick=()=>{if(!el.disabled&&el.isConnected!==false)return run()}
  return el
}
const unavailable='Friends and letters are unavailable on this server. House notices still work.'
const loginHint='Sign a message to sync friends and letters across devices. No transaction or gas fee.'
const warning='Visitors can share any wallet. Check the address before saving.'
const live=el=>el.isConnected!==false&&(!el.closest?.('dialog')||el.closest('dialog').open)
export function renderSocialAccess(host,ctx,onReady){
  const frame=node(host,'section',null,'social-access')
  const note=node(frame,'p',null,'muted')
  note.setAttribute('role','status')
  const social=ctx.social
  if(ctx.practice||!social?.configured){
    note.textContent=unavailable
    return frame
  }
  note.textContent=loginHint
  const login=button(frame,'Sign in to sync',async()=>{
    login.disabled=true
    note.textContent='Waiting for wallet…'
    try{
      if(!social.connected)await social.connect()
      if(!social.connected)throw Error()
    }catch{
      note.textContent='Sign-in did not finish. Check your wallet and try again.'
      login.disabled=false
      return
    }
    if(live(frame))return onReady()
  },'')
  return frame
}

export function renderFriendAction(bar,ctx,profile){
  if(!demo(ctx)&&(ctx.practice||!addressOf(ctx.account)||!ctx.c?.Apparel||!Number.isSafeInteger(profile?.blockTag)))return
  const friend=record(ctx,{...profile,address:profile?.wallet})
  if(!friend||friend.characterId==null||friend.hero==null)return
  const social=ctx.social
  const saved=()=>listFriends(ctx).some(f=>f.address===friend.address)
  let requestLogin=false,adding=false
  const action=button(bar,'Add friend',async()=>{
    action.disabled=true
    adding=true
    try{
      if(!demo(ctx)&&!social.connected){
        if(!requestLogin)return state()
        hint.textContent='Waiting for wallet…'
        await social.connect()
        if(!live(action))return
      }
      if(!saved()&&!await addFriend(ctx,friend))throw Error()
      action.textContent='Friend added'
      hint.textContent=demo(ctx)?'Preview only':'Synced across devices. This player is not notified.'
    }catch{
      state()
      if(social?.connected)hint.textContent='Could not confirm the change. Check your friends or try again.'
    }finally{adding=false}
  },'friend-add')
  const info=node(bar,'div',null,'friend-shared')
  node(info,'code',friend.address)
  const hint=node(info,'small',null)
  hint.setAttribute('role','status')
  function state(){
    const enabled=demo(ctx)||social?.configured
    const signedOut=!demo(ctx)&&!social?.connected
    requestLogin=enabled&&signedOut
    action.disabled=!enabled||saved()
    action.textContent=saved()?'Already added':enabled&&signedOut?'Sign in & add':'Add friend'
    hint.textContent=demo(ctx)?'Preview only':!enabled?unavailable:warning+(signedOut?' '+loginHint:'')
  }
  state()
  // A cached contact may have been removed on another device.
  if(!demo(ctx)&&social?.connected)Promise.resolve().then(()=>social.refresh()).then(()=>{
    if(live(action)&&!adding)state()
  }).catch(()=>{if(live(action)&&!social.connected)state()})
  return action
}

// Resolve a manually entered wallet at one block before confirming the contact.
async function lookup(ctx,input){
  const address=addressOf(ctx.getAddress(input.trim()))
  if(!address||address===addressOf(ctx.account))throw Error()
  const {c,provider}=ctx
  const at={blockTag:await provider.getBlockNumber()}
  if(!await c.Genesis.active(address,at))throw Error()
  const gear=await c.Homestead.equipped(address,at)
  if(!gear.hasCharacter)return {address}
  const [owner,name,identity]=await Promise.all([
    c.GenesisCharacters.ownerOf(gear.character,at),c.PaidDraw.characterName(gear.character,at),
    c.GenesisCharacters.identity(gear.character,at)
  ])
  if(addressOf(owner)!==address)throw Error()
  return record(ctx,{address,name,characterId:gear.character,hero:Number(identity[1])})
}
const label=f=>f.name||(f.characterId!=null?'Character #'+f.characterId:'Player')
export async function renderFriends(host,ctx,onWrite,onSync){
  const root=node(host,'section',null,'friend-book')
  const social=ctx.social
  const ready=()=>demo(ctx)||!ctx.practice&&social?.connected
  const reopen=()=>{if(live(root)){host.replaceChildren();return renderFriends(host,ctx,onWrite,onSync)}}
  const login=()=>{root.replaceChildren();return renderSocialAccess(root,ctx,reopen)}
  if(!ready())return login()
  const tools=node(root,'div',null,'friend-tools')
  const note=node(tools,'small',null,'muted')
  note.setAttribute('role','status')
  if(!demo(ctx)){
    note.textContent='Syncing friends…'
    try{await social.refresh()}catch{
      if(!ready())return login()
      note.textContent='Could not sync your friends.'
      button(tools,'Retry',reopen)
      return root
    }
    if(!live(root))return
    if(!ready())return login()
    button(tools,'Refresh',reopen,'text')
    button(tools,'Sign out of sync',async()=>{
      root.replaceChildren()
      node(root,'small','Signing out…','muted')
      try{
        const done=social.disconnect()
        if(!social.connected)onSync?.()
        await done
      }catch{
        if(social.connected)return reopen()
      }
      if(live(root)){onSync?.();return login()}
    },'text')
  }
  let pending=0
  async function change(control,save){
    if(!ready())return login()
    control.disabled=true
    pending++
    try{
      if(!await save())throw Error()
      if(live(root))refresh()
      return true
    }catch{
      if(!ready())return login()
      note.textContent='Could not confirm the change. Refresh to check or try again.'
      control.disabled=false
    }finally{pending--}
  }
  if(!demo(ctx)&&ctx.getAddress&&ctx.provider&&ctx.c){
    const form=node(root,'div',null,'friend-find')
    const input=node(form,'input')
    input.placeholder='0x… player wallet'
    input.autocomplete='off'
    input.spellcheck=false
    input.setAttribute('aria-label','Find a player by wallet')
    const find=button(form,'Look up',async()=>{
      if(!ready())return login()
      find.disabled=true
      const value=input.value
      result.replaceChildren()
      result.textContent='Checking player…'
      try{
        const f=await lookup(ctx,value)
        if(!live(root)||input.value!==value)return
        result.replaceChildren()
        node(result,'strong',label(f))
        node(result,'code',f.address)
        if(listFriends(ctx).some(row=>row.address===f.address))node(result,'small','Already in friends.')
        else{
          const save=button(result,'Add friend',async()=>{
            if(await change(save,()=>addFriend(ctx,f))===true&&input.value===value){
              result.replaceChildren()
              input.value=''
            }
          })
        }
      }catch{
        if(input.value===value)result.textContent='Could not verify another active player. Check the address and try again.'
      }finally{find.disabled=false}
    })
    const result=node(root,'div',null,'friend-result')
    result.setAttribute('role','status')
    input.oninput=()=>result.replaceChildren()
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find.click()}}
  }
  const list=node(root,'div',null,'friend-list')
  let snapshot
  function refresh(passive=false){
    const items=listFriends(ctx)
    const next=JSON.stringify(items)
    if(passive&&snapshot===next)return
    snapshot=next
    onSync?.()
    note.textContent=demo(ctx)?'Preview only · Friends reset when you leave.':'Synced across devices. Adding a friend is one-way.'
    list.replaceChildren()
    if(!items.length)return node(list,'p','No friends yet. Select a player in the plaza and choose Add friend.','muted')
    if(!onWrite)node(list,'small','Write to friends from your house mailbox.','muted')
    for(const f of items){
      const card=node(list,'article',null,'friend-card')
      const image=ctx.rows?.find(r=>r.collection==='GenesisCharacters'&&f.hero!=null&&Number(r.id)===f.hero)?.image
      if(image){
        const pic=node(card,'img')
        pic.alt=''
        pic.src=image
      }
      const copy=node(card,'div',null,'friend-copy')
      node(copy,'strong',label(f))
      node(copy,'code',f.address)
      const actions=node(card,'div',null,'friend-buttons')
      function controls(){
        actions.replaceChildren()
        if(onWrite)button(actions,'Write',()=>ready()?onWrite(f.address):login(),'')
        button(actions,'Remove',()=>{
          actions.replaceChildren()
          const cancel=button(actions,'Cancel',controls)
          const remove=button(actions,'Remove friend',async()=>{
            cancel.disabled=true
            await change(remove,()=>removeFriend(ctx,f.address))
            cancel.disabled=false
          })
        },'text')
      }
      controls()
    }
  }
  refresh()
  // Both the plaza and the mailbox use the session's existing heartbeat.
  // Observe only the in-memory cache and leave the lookup field untouched.
  const view=root.ownerDocument?.defaultView
  if(view&&!demo(ctx)){
    function check(){
      if(!live(list))return
      if(!ready()){onSync?.();login();return}
      if(!pending&&!root.ownerDocument.hidden)refresh(true)
      view.setTimeout(check,1500)
    }
    view.setTimeout(check,1500)
  }
  return root
}
