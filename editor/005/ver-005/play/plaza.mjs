import {baseSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {renderFriends} from './friends.mjs?v=d04b8ba9a86d74f4'
import {mountWorld} from './world/index.mjs?v=d04b8ba9a86d74f4'
import {connectTrail} from './scout.mjs?v=d04b8ba9a86d74f4'
import {createPlazaNetwork,plazaText} from './plaza-network.mjs?v=d04b8ba9a86d74f4'
import {showProfile,readPlazaProfile} from './plaza-profile.mjs?v=d04b8ba9a86d74f4'
import {readLook} from './wardrobe-wallet.mjs?v=d04b8ba9a86d74f4'
import {applyLook,initialLook} from './wardrobe-art.mjs?v=d04b8ba9a86d74f4'

const species=['chicken','cow','sheep','pig','duck','bee','peacock','buffalo','alpaca','yak','reindeer']
const $=id=>document.getElementById(id)
function add(host,tag,text,cls=''){
  const el=document.createElement(tag)
  if(text)el.textContent=text
  if(cls)el.className=cls
  host.append(el)
  return el
}
function btn(host,text,fn,cls='secondary'){
  const b=add(host,'button',text,cls)
  b.type='button'
  b.onclick=fn
  return b
}
export function sharedProfile({hero,house,region,plots,pens,repaired}){
  return {hero,house,farm:region,repaired,pets:[],
    beds:plots.map(p=>({kind:Number(p.crop||0),phase:!p.used?0:p.mature?3:p.percent>=35?2:1,locked:!!p.locked,dead:!!p.dead})),
    pens:pens.map(p=>({species:Math.max(0,species.indexOf(p.species)),count:Number(p.count||0),locked:!!p.locked}))}
}
export function visitOptions(owner,guest,design){
  const {cast,project,art}=design
  return {visiting:true,...(owner.decor?{decor:owner.decor}:{}),hero:guest.hero,house:owner.house,region:owner.farm,cast,project,art,
    weather:owner.weather||'fair',night:!!owner.night,
    plots:owner.plots||owner.beds.map(b=>({locked:b.locked,used:b.phase>0,mature:b.phase===3,dead:b.dead,crop:b.kind,percent:[0,15,60,100][b.phase]})),
    pens:owner.livePens||owner.pens.map(p=>({locked:p.locked,species:species[p.species],count:p.count}))}
}

// A visit is its own view-only renderer. No inventory, signer, menu handlers,
// payment gates or mutable game state are handed to it.
function tour(owner,guest,design,sky,finish,inspectSelf){
  const cover=add(document.body,'section',null,'plaza-tour')
  const viewport=add(cover,'div',null,'pt-scene')
  const nav=add(cover,'nav')
  add(nav,'span',(owner.name||design.cast[owner.hero]?.name||'Guest')+' · View only')
  const scene=()=>viewport.querySelector('iframe')
  const gate=connectTrail({frame:scene,active:()=>false,region:()=>owner.farm,fixed:()=>owner.repaired,interact:()=>{}})
  let world,closed=false
  function leave(){
    if(closed)return
    closed=true
    gate.destroy()
    world?.destroy()
    cover.remove()
    $('game').inert=false
    finish()
  }
  $('game').inert=true
  for(const [label,where] of [['Farm','farm'],['House','room'],['Ranch','ranch']])btn(nav,label,()=>world.travel(where))
  btn(nav,'Back to plaza',leave,'')
  world=mountWorld(viewport,{...visitOptions(owner,guest,design),...sky,exitVisit:leave,inspectSelf},action=>{
    if(action==='scene')gate.sync()
  })
  return {leave,syncLight:patch=>world.update(patch)}
}

const sculptureKey='BlockShire.Ver005.Editor.sculptures'
const defaults={figure:'sprout',saved:[]}
export function releaseStatue(art){
  const custom=art?.saved?.find?.(s=>s.id===art.figure)
  if(custom&&typeof custom.png==='string'&&custom.png.length<350000&&/^data:image\/png;base64,iVBORw0K[A-Za-z0-9+/]+=*$/.test(custom.png)){
    return {figure:'import',saved:[{id:'import',name:String(custom.name||'Sculpture').slice(0,32),png:custom.png}]}
  }
  return {figure:art?.figure==='crystal'?'crystal':'sprout',saved:[]}
}
function loadSculptures(){
  try{
    const data=JSON.parse(localStorage.getItem(sculptureKey))
    if(data&&typeof data.figure==='string'&&Array.isArray(data.saved))return data
  }catch{}
  return null
}

export function createPlaza({sheet,back,close,toast,profile,getDesign,worldFocus,wish,discard,session,talents,editorMode=false,characterSettings,shopDemo,sendShop}){
  let send,network,chat,entry,status,mode,latest,sky,visit,joined=false,onlineButton,active=true,venue=''
  const peers=new Map(),styles=new Map()
  let reads=0
  function displayPeer(id,hero,look){
    const record=styles.get(id)
    if(!record||!send)return
    const key=JSON.stringify([hero,look])
    if(record.key===key)return
    const styled=applyLook(getDesign(),hero,look)
    send({cmd:'dress',id,sheet:styled.art[styled.cast[hero].sheet]})
    record.key=key
  }
  async function dressPeer(id,p){
    const now=performance.now()
    let record=styles.get(id)
    if(!record||record.wallet!==p.wallet){
      if(record)send?.({cmd:'dress',id})
      record={wallet:p.wallet,next:0}
      styles.set(id,record)
    }
    if(!session){
      if(now<record.next)return
      record.next=now+500
      return displayPeer(id,p.hero,p.look??initialLook(p.hero))
    }
    // Never interpret a network message as an NFT. Limit simultaneous reads
    // and refresh an idle participant independently of movement frequency.
    const {c,provider}=session,wallet=p.wallet
    if(!wallet||!c.Apparel||reads>=2||now<record.next||record.pending)return
    record.next=now+45000
    record.pending=true
    reads++
    try{
      const at={blockTag:await provider.getBlockNumber()}
      const gear=await c.Homestead.equipped(wallet,at)
      if(!gear.hasCharacter)throw Error('No character')
      const [owner,identity,look]=await Promise.all([c.GenesisCharacters.ownerOf(gear.character,at),
        c.GenesisCharacters.identity(gear.character,at),c.Apparel.look(gear.character,at)])
      if(styles.get(id)!==record||owner.toLowerCase()!==wallet.toLowerCase())return
      displayPeer(id,baseSlot(13,identity[1]),{...readLook(look),race:Number(identity[1])})
    }catch{
      if(styles.get(id)===record){record.key=null;send?.({cmd:'dress',id})}
    }finally{record.pending=false;reads--}
  }
  let art=editorMode&&loadSculptures()||defaults
  let loading
  function release(){
    if(art!==defaults||loading)return
    loading=fetch(new URL('./plaza-statue.json',import.meta.url),{cache:'no-cache',credentials:'omit'})
      .then(reply=>reply.json()).then(value=>{
        if(active&&art===defaults){art=releaseStatue(value);apply()}
      }).catch(()=>{})
  }
  function apply(){
    const png=art.saved.find(s=>s.id===art.figure)?.png
    send?.({cmd:'statue',figure:art.figure,png})
  }
  function statues(){
    if(!editorMode)return
    back(null)
    const host=sheet('Plaza sculptures','sculptures')
    add(host,'p','Choose a statue for this Editor. The pool and its rewards stay the same.','muted')
    const choices=add(host,'div',null,'sculpture-grid')
    function update(next){
      try{localStorage.setItem(sculptureKey,JSON.stringify(next))}
      catch{toast('The sculpture could not be saved. Try a smaller PNG.');return}
      art=next;apply();close()
    }
    for(const statue of [{id:'sprout',name:'BlockShire Sprout'},{id:'crystal',name:'Moon Crystal'},...art.saved]){
      const item=btn(choices,'',()=>update({...art,figure:statue.id}))
      if(statue.png){const img=add(item,'img');img.alt='';img.src=statue.png}
      else if(statue.id==='sprout'){const img=add(item,'img');img.src='./sprout.svg?v=3';img.alt=''}
      else add(item,'span','◆','crystal')
      add(item,'strong',statue.name)
      item.setAttribute('aria-pressed',String(statue.id===art.figure))
    }
    const label=add(host,'label','Add a transparent PNG · up to 256 KB and 512 × 512')
    const file=add(label,'input')
    file.type='file';file.accept='image/png'
    const message=add(host,'p',null,'warn')
    file.onchange=async()=>{
      const f=file.files?.[0]
      if(!f)return
      try{
        if(f.type!=='image/png'||f.size>262144)throw Error()
        const reader=new FileReader()
        const png=await new Promise((ok,bad)=>{reader.onload=()=>ok(reader.result);reader.onerror=bad;reader.readAsDataURL(f)})
        const img=new Image()
        img.src=png;await img.decode()
        if(img.width>512||img.height>512||!png.startsWith('data:image/png;base64,iVBORw0K'))throw Error()
        if(!host.isConnected)return
        const figure=crypto.randomUUID()
        update({figure,saved:[...art.saved,{id:figure,name:f.name.slice(0,-4).slice(0,32),png}]})
      }catch{message.textContent='Choose a valid PNG within the size limits.'}
    }
    if(art.saved.some(s=>s.id===art.figure))btn(host,'Remove selected import',()=>update({figure:'sprout',saved:art.saved.filter(s=>s.id!==art.figure)}))
    btn(host,'Export selected statue',()=>{
      const url=URL.createObjectURL(new Blob([JSON.stringify(releaseStatue(art))+'\n'],{type:'application/json'}))
      const link=document.createElement('a')
      link.href=url;link.download='plaza-statue.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),2000)
    })
    add(host,'small','Your choice is saved here. Export it to include this statue in a game release.')
  }

  // Inspecting yourself needs the current equipped snapshot, even when
  // there is no plaza connection. Tours have no character-management actions.
  function inspectSelf(){
    if(!active||$('panel').open||$('review').open)return
    return inspect('self')
  }
  async function inspect(id){
    const own=id==='self'
    let person=own?profile():peers.get(id)?.profile
    if(!person)return toast('This player has left the plaza.')
    const host=sheet('Character','plaza')
    back(null)
    if(!own&&session){
      add(host,'p','Reading equipped NFTs and farm…')
      try{person=await readPlazaProfile(session,person.wallet)}
      catch{host.textContent='Unable to verify this homestead on chain.';return}
    }
    if(!host.isConnected||!active||(!own&&(!send||visit)))return
    if(!own&&session&&peers.get(id)?.profile.wallet?.toLowerCase()!==person.wallet){
      host.textContent='This visitor left or changed wallets. Reopen their profile.'
      return
    }
    const design=getDesign()
    // Render the inspected NFT in isolation even if both players share a
    // race. A farm visit must keep the guest's own clothes and sheet.
    if(!own&&person.look)displayPeer(id,person.hero,person.look)
    const inspected=own?design:applyLook(design,person.hero,person.look??(session?null:initialLook(person.hero)))
    showProfile({host,design:inspected,profile:person,own,back,characterSettings:visit?undefined:characterSettings,ctx:{...session,editorMode,talents,season:sky?.season},
      visit(){
        if(own||visit||!send||!host.isConnected)return
        close()
        const current=session?person:peers.get(id)?.profile
        if(!current)return toast('This player has left the plaza.')
        disconnect()
        visit=tour(current,profile(),design,sky,()=>{
          visit=null
          if(active&&send){connect();worldFocus()}
        },inspectSelf)
      }
    })
  }

  function count(){
    if(!status)return
    status.textContent=({public:'Online',online:'Online',local:'Local',connecting:'Joining…',offline:'Offline'})[mode]+' · '+(peers.size+1)
    status.title=mode==='local'?'Players in this browser':'Players in the plaza'
    if(onlineButton){
      onlineButton.hidden=!joined&&mode==='online'
      onlineButton.textContent=joined?'Leave online':'Join online'
    }
  }
  function disclosure(){
    if(joined){joined=false;disconnect();connect();worldFocus();return}
    const current=network
    const host=sheet(session?'Join the testnet plaza':'Join online practice','online')
    back(null)
    if(session){
      add(host,'p','Players in this public testnet room can see your wallet address, character, name, position and chat. Practice players use a separate room.')
      add(host,'p','Joining requires no signature or payment. A shared address does not prove who is chatting.')
    }else{
      add(host,'p','Share your character, equipped designs, farm preview and chat with players in this public plaza. Your wallet stays disconnected.')
    }
    add(host,'p','A player hosts the room. PeerJS, connection services and other players may see your IP address. Keep personal details out of chat.','muted')
    btn(host,'Join online',()=>{
      if(!active||!current||network!==current||!host.isConnected)return
      joined=true;close();disconnect();connect();worldFocus()
    },'')
    btn(host,'Stay local',close)
  }
  function roster(){
    const host=sheet('In the plaza','presence')
    back(null)
    const list=add(host,'div',null,'plaza-roster')
    for(const [id,p] of [['self',profile()],...[...peers].map(([id,s])=>[id,s.profile])]){
      const who=p.name||getDesign().cast[p.hero]?.name||'Character'
      const item=btn(list,'',()=>inspect(id))
      const row=getDesign().rows.find(r=>r.collection==='GenesisCharacters'&&Number(r.id)===p.hero)
      if(row){const pic=add(item,'img');pic.alt='';pic.src=row.image}
      add(item,'strong',who+(id==='self'?' · You':''))
    }
    if(!peers.size)add(host,'p',mode==='local'?'Open this plaza in another tab or join online to meet other players.':'You’re the first to arrive.','muted')
    if(session)add(host,'small','Addresses are shared by visitors and do not verify identity.')
    if(session)btn(host,'Friends',()=>{
      if(!host.isConnected||!send)return
      const book=sheet('Friends','presence')
      back(roster)
      renderFriends(book,{...session,rows:getDesign().rows})
    })
    if(editorMode)btn(host,'Plaza sculptures',statues)
    btn(host,'Wishing Pool',()=>{close();wish()},'')
  }
  function disconnect(){
    network?.close()
    network=null;peers.clear();styles.clear()
    chat?.remove()
    chat=entry=status=onlineButton=null
  }
  function connect(){
    if(!active||!send||network||venue)return
    chat=add($('game'),'div',null,'plaza-chat')
    const rail=add(chat,'div')
    status=btn(rail,'Joining…',roster)
    onlineButton=btn(rail,joined?'Leave online':'Join online',disclosure)
    if(editorMode)btn(rail,'Statue',statues)
    const form=add(chat,'form')
    entry=add(form,'input')
    entry.type='text';entry.maxLength=120;entry.autocomplete='off'
    entry.setAttribute('aria-label','Plaza message')
    entry.placeholder='Say something…'
    entry.onkeydown=e=>{if(e.key==='Escape'){entry.value='';worldFocus()}}
    btn(form,'Send',()=>{},'').type='submit'
    form.onsubmit=e=>{
      e.preventDefault()
      if(!plazaText(entry.value))return
      if(!network?.say(entry.value))return toast('Wait a moment before sending.')
      entry.value='';worldFocus()
    }
    network=createPlazaNetwork({realm:session?'wallet':'practice',
      publicPractice:joined&&!session,publicWallet:joined&&!!session,
      onPeer(id,s){
        peers.set(id,s)
        send?.({cmd:'peer',id,pose:{x:s.x,y:s.y,dir:s.dir,moving:s.moving,hero:s.profile.hero}})
        void dressPeer(id,s.profile).catch(()=>{})
        count()
      },
      onLeave(id){peers.delete(id);styles.delete(id);send?.({cmd:'leave',id});count()},
      onChat(id,text){send?.({cmd:'speech',id:id===network?.id?'self':id,text})},
      onStatus(next){
        mode=next;count()
        if(joined&&next==='offline')toast('Could not connect to the plaza. Tap Leave online to return to local play.')
      }
    })
    if(latest)network.update({...latest,profile:profile()})
  }
  function receive(m){
    if(!send||visit||!active||venue&&m.cmd!==venue)return
    if(m.cmd==='pose'){
      if(!Number.isFinite(m.x)||!Number.isFinite(m.y)||m.x<0||m.y<0||m.x>3300||m.y>1472)return
      latest={x:m.x,y:m.y,dir:m.dir,moving:!!m.moving}
      network?.update({...latest,profile:profile()})
      return
    }
    if($('panel').open||$('review').open)return
    if(m.cmd==='tailor'||m.cmd==='furnisher'){
      const post=send,openedAt=venue
      const current=()=>active&&!visit&&send===post&&venue===openedAt
      import('./boutiques.mjs?v=d04b8ba9a86d74f4').then(({showBoutique})=>{
        if(current()&&!$('panel').open&&!$('review').open)
          return showBoutique(m.cmd,{sheet,back,profile,session,shopDemo,sendShop,toast,active:current})
      }).catch(()=>{if(current())toast('Shop unavailable. Please retry.')})
      return
    }
    if(m.cmd==='chat')entry?.focus()
    if(m.cmd==='wish')wish()
    if(m.cmd==='discard')discard()
    if(m.cmd==='inspect'&&peers.has(m.id))inspect(m.id)
  }
  function setVenue(id){
    if(venue===id)return
    venue=id
    latest=null
    if(venue)disconnect()
    else connect()
  }
  function leave(){
    venue=''
    if(session)joined=false
    const end=visit?.leave
    disconnect()
    send=latest=null
    end?.()
  }
  // Follow the observer's world clock without transmitting it to peers.
  function syncLight(value){
    sky=value
    visit?.syncLight(value)
  }
  return {inspectSelf,syncLight,setVenue,join(post,id=''){send=post;venue=id;apply();release();connect()},leave,receive,statues,destroy(){active=false;leave()}}
}
