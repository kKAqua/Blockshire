import {outfits,headwear,paintItem,initialLook,paintLook} from './wardrobe-art.mjs?v=d04b8ba9a86d74f4'
import {shopItems,listing,purchasePlan,practiceOffer,practicePurchase,orderable} from './boutique-catalog.mjs?v=d04b8ba9a86d74f4'
import {worn} from './welcome-farm.mjs?v=d04b8ba9a86d74f4'


function add(host,tag,text,cls){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(cls)el.className=cls
  host.append(el)
  return el
}
function button(host,text,fn,style='secondary'){
  const btn=add(host,'button',text,style)
  btn.type='button';btn.onclick=fn
  return btn
}
function thumb(host,item){
  if(item.id>1000){
    const img=add(host,'img')
    img.alt='';img.src=item.art
  }else paintItem(add(host,'canvas'),item.id>100?'headwear':'outfit',item.id>100?item.id-100:item.id)
}

// The mirror borrows the player's appearance, never their inventory or save callback.
// Quotes may arrive later or fail entirely. Neither can replace an in-progress look.
function fittingRoom(host,{hero,look},items,wallet,buy,reload){
  const original={...(look??initialLook(hero))}
  const slots=[['Outfit','Outfits','outfit'],['Headwear','Headwear','headwear']]
  const faces=['front','right','back','left']
  const picks={},cards=new Map()
  let tab='Outfit',facing=0,walking=false,phase=0,compare=false,timer
  let quotes=new Map(),balance,loading=true

  const room=add(host,'div',null,'fit-room')
  const mirror=add(room,'div',null,'fit-view')
  const stage=add(mirror,'div',null,'wd-stage fit-stage')
  for(const cls of ['wd-glints','wd-platform'])add(stage,'i',null,cls).setAttribute('aria-hidden','true')
  const sprite=add(stage,'canvas',null,'wd-sprite')
  sprite.setAttribute('role','img')
  const turn=add(stage,'div',null,'wd-turn')
  function rotate(step){
    facing=(facing+step+4)%4
    phase=0
    render()
  }
  button(turn,'',()=>rotate(-1),'wd-left secondary').setAttribute('aria-label','Turn left')
  const direction=add(turn,'span')
  button(turn,'',()=>rotate(1),'wd-right secondary').setAttribute('aria-label','Turn right')
  const tools=add(mirror,'div',null,'fit-controls')
  const walk=button(tools,'Walk',()=>{walking=!walking;phase=0;render()})
  const before=button(tools,'Original',()=>{compare=!compare;render()})
  const reset=button(tools,'Reset',()=>{
    for(const [kind] of slots)delete picks[kind]
    compare=false
    render()
  })

  const shelf=add(room,'div',null,'fit-shelf')
  const tabs=add(shelf,'div',null,'bt-tabs')
  tabs.setAttribute('role','group')
  tabs.setAttribute('aria-label','Clothing category')
  const grid=add(shelf,'div',null,'bt-grid')
  for(const [kind,label] of slots){
    const btn=button(tabs,label,()=>{
      tab=kind
      compare=false
      grid.scrollTop=0
      render()
    })
    for(const item of items.filter(i=>i.kind===kind)){
      const card=button(grid,'',()=>{
        picks[kind]=item
        compare=false
        render()
      },'bt-card')
      thumb(card,item)
      add(card,'span',item.name)
      cards.set(item,{card,btn,price:add(card,'small')})
    }
  }

  const footer=add(room,'div',null,'fit-footer')
  const description=add(footer,'div',null,'fit-summary')
  description.setAttribute('role','status')
  const product=add(description,'strong'),stock=add(description,'small')
  const refresh=button(footer,'Refresh',reload)
  const action=button(footer,'',()=>{
    const row=quotes.get(picks[tab])
    if(!compare&&row&&!action.disabled)return buy(row)
  },'bt-buy')

  function preview(){
    clearTimeout(timer)
    const draft={...original}
    if(!compare)for(const [kind,,slot] of slots){
      if(picks[kind])draft[slot]=picks[kind].id-(slot==='headwear'?100:0)
    }
    const face=faces[facing]
    direction.textContent=face[0].toUpperCase()+face.slice(1)
    sprite.setAttribute('aria-label',[compare?'Original':'Preview',face,
      outfits.find(i=>i.id===draft.outfit)?.name,headwear.find(i=>i.id===draft.headwear)?.name].filter(Boolean).join(' · '))
    function frame(){
      if(!room.isConnected)return
      paintLook(sprite,hero,draft,face,phase,walking)
      if(walking)timer=setTimeout(()=>{phase=(phase+1)%8;frame()},120)
    }
    frame()
  }
  function render(){
    const item=picks[tab],row=quotes.get(item),offer=row?.offer
    const any=!!(picks.Outfit||picks.Headwear)
    before.disabled=reset.disabled=!any
    before.textContent=compare?'Try-on':'Original'
    before.setAttribute('aria-pressed',String(compare))
    walk.setAttribute('aria-pressed',String(walking))
    for(const [i,{card,btn,price}] of cards){
      const q=quotes.get(i)?.offer
      btn.setAttribute('aria-pressed',String(tab===i.kind))
      card.hidden=tab!==i.kind
      card.setAttribute('aria-pressed',String(!compare&&picks[tab]===i))
      price.textContent=!q?'Preview':!q.active?'Off sale':!orderable(q)?'Sold out':q.price+' SEED'
    }
    product.textContent=compare?'Your original look':item?.name??'Select an item to try it on'
    const status=loading?'Checking prices…':balance==null?'Prices unavailable · Preview only':
      (wallet?'':'Practice · ')+balance.toLocaleString('en-US')+' SEED'
    stock.textContent=status+(row&&!compare?' · Owned '+row.owned+
      (offer.active&&!offer.sample?' · '+Math.max(0,offer.cap-offer.sold)+' left':''):'')
    refresh.disabled=loading
    action.hidden=compare||!item||!row
    action.disabled=action.hidden||!orderable(offer)||balance<offer.price
    action.textContent=!row?'':!offer.active?'Off sale':!orderable(offer)?'Sold out':balance<offer.price?'Low balance':
      (wallet?'Buy':'Practice buy')+' · '+offer.price+' SEED'
    preview()
  }
  render()
  return (rows,funds,busy=false)=>{
    quotes=new Map(rows.map(r=>[r.item,r]))
    balance=funds
    loading=busy
    render()
  }
}

export async function showBoutique(id,{sheet,back,session,shopDemo,sendShop,toast,active,profile}){
  const home=id==='furnisher',items=shopItems(outfits,headwear).filter(g=>(g.id>1000)===home)
  const host=sheet(home?'Furniture Shop':'Fitting Room',home?'boutique':'fitting')
  back(null)
  const valid=()=>host.isConnected&&active()
  const wallet=!!session
  let filter='',selected,busy=false,pending=false
  let rows=[],balance=0
  const fitting=!home&&fittingRoom(host,avatar(),items,wallet,buy,load)
  function avatar(){
    const {hero,look}=profile()
    return {hero,look:wallet?worn(session.state):look}
  }
  async function buy({item,offer}){
    if(!valid()||busy||pending||!orderable(offer)||balance<offer.price)return
    pending=host.inert=true
    try{
      if(wallet){
        const plan=await purchasePlan(session,item,offer)
        if(valid()&&await sendShop(plan))toast(item.name+' minted.')
      }else{
        practicePurchase(shopDemo,item,offer)
        shopDemo.changed()
        toast(item.name+(home?' · Place it in your house.':' · Wear it in the dressing room.'))
      }
    }catch(e){if(valid())toast(wallet?'Review the current price, stock and balance.':e.message)}
    finally{pending=host.inert=false;if(valid())await load()}
  }
  // Selection, filters and local purchases repaint the list. Restore the right
  // scroll container so a long catalogue doesn't jump back to its first item.
  function scrollState(){
    return {left:host.querySelector('.bt-tabs')?.scrollLeft||0,top:host.querySelector('.bt-grid')?.scrollTop||0}
  }
  async function load(){
    if(!valid()||busy||pending)return
    busy=true
    const scroll=scrollState()
    if(fitting)fitting([],null,true)
    else host.replaceChildren()
    if(!wallet){
      if(!shopDemo)return unavailable('Shop preview unavailable.')
      const {state,wardrobe}=shopDemo
      balance=state.seed
      const inventory=wardrobe.inventory
      rows=items.map(item=>({item,offer:practiceOffer(shopDemo,item),
        owned:home?state.furniture?.[item.id-1000]??0:inventory[item.id]??0}))
    }else{
      const {account,c,provider}=session
      const collection=home?c.Furniture:c.Apparel
      if(!collection?.listings)return unavailable('This round has no verified shop.')
      if(home)add(host,'p','Checking stock and prices…')
      try{
        const at={blockTag:await provider.getBlockNumber()}
        const [held,funds]=await Promise.all([collection.balanceOfBatch(items.map(()=>account),items.map(i=>i.id),at),
          c.Seed.balanceOf(account,at)])
        const terms=[]
        for(let j=0;j<items.length;j+=8){
          if(!valid())return
          terms.push(...await Promise.all(items.slice(j,j+8).map(item=>collection.listings(item.id,at))))
        }
        balance=Number(funds/10n**16n)/100
        rows=items.map((item,i)=>({item,offer:listing(terms[i]),owned:held[i]})).filter(x=>!home||x.offer.active)
      }catch{
        return unavailable('Could not verify shop offers. No order was sent.')
      }
    }
    busy=false
    if(!valid())return
    if(fitting)fitting(rows,balance)
    else paint(scroll)
  }
  function unavailable(message){
    busy=false
    if(!valid())return
    if(fitting)return fitting([],null)
    host.replaceChildren()
    add(host,'p',message)
    button(host,'Retry',load)
  }
  function paint({left,top}){
    host.replaceChildren()
    const ribbon=add(host,'div',null,'bt-ribbon')
    add(ribbon,'strong',balance.toLocaleString('en-US')+' SEED')
    add(ribbon,'small',wallet?'Verified offers':'Practice only · No wallet')
    button(ribbon,'Refresh',()=>{if(!pending)return load()})
    if(!rows.length){add(host,'p','The shop has no active listings yet.');return}
    if(!wallet)add(host,'small','Sample prices are suggestions. Practice purchases reset when you leave.','muted')
    const tabs=add(host,'div',null,'bt-tabs')
    const kinds=['',...new Set(rows.map(r=>r.item.kind))]
    if(!kinds.includes(filter))filter=''
    for(const k of kinds){
      const tab=button(tabs,k||'All',()=>{if(!pending){filter=k;paint({left:tabs.scrollLeft,top:0})}})
      tab.setAttribute('aria-pressed',String(k===filter))
    }
    const filtered=rows.filter(r=>!filter||r.item.kind===filter)
    const row=filtered.find(r=>r.item.id===selected)||filtered.find(r=>orderable(r.offer))||filtered[0]
    const {item,offer,owned}=row
    selected=item.id
    const details=add(host,'div',null,'bt-details')
    thumb(details,item)
    const about=add(details,'div')
    add(about,'strong',item.name)
    add(about,'small',item.collection+' #'+item.id+' · '+item.kind+' · Owned '+owned)
    add(about,'small',offer.sample?'Sample · '+offer.price+' SEED':
      !offer.active?'Off sale':Math.max(0,offer.cap-offer.sold)+' of '+offer.cap+' left')
    if(home)add(about,'small','All placed furniture transfers with the house. Store and save to keep it.')
    if(!home)add(about,'small','Save in the Dressing Room to wear it. Worn items transfer with the character.')
    const enough=balance>=offer.price
    const enabled=orderable(offer)
    const action=button(details,!offer.active?'Off sale':!enabled?'Sold out':!enough?'Low balance':
      (wallet?'Mint':'Practice buy')+' · '+offer.price+' SEED',()=>buy(row),'bt-buy')
    action.disabled=!enough||!enabled
    const grid=add(host,'div',null,'bt-grid')
    for(const {item:i,offer:q} of filtered){
      const card=button(grid,'',()=>{
        if(pending||busy)return
        selected=i.id
        paint(scrollState())
      },'bt-card')
      card.setAttribute('aria-pressed',String(i.id===item.id))
      thumb(card,i)
      add(card,'span',i.name)
      add(card,'small',!q.active?'Off sale':!orderable(q)?'Sold out':q.price+' SEED')
    }
    tabs.scrollLeft=left
    grid.scrollTop=top
  }
  await load()
  if(!wallet&&valid()&&shopDemo?.bridge?.on){
    const stop=shopDemo.bridge.on(({topic,key})=>{
      if(topic==='boutique'&&valid()&&!pending&&items.some(i=>String(i.id)===key))return load()
    })
    const release=()=>{stop();window.removeEventListener('pagehide',release)}
    window.addEventListener('pagehide',release,{once:true})
    host.closest('dialog')?.addEventListener('close',release,{once:true})
  }
}
