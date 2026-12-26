import {outfits,headwear,paintItem} from './wardrobe-art.mjs?v=2a29bcac484d7862'
import {shopItems,listing,purchasePlan,practiceOffer,practicePurchase,orderable} from './boutique-catalog.mjs?v=2a29bcac484d7862'

const catalog=shopItems(outfits,headwear)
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
  }else paintItem(add(host,'canvas'),item.id>100?'headwear':'outfit',item.id%100)
}

export async function showBoutique(id,{sheet,back,session,shopDemo,sendShop,toast,active}){
  const home=id==='furnisher',items=catalog.filter(g=>(g.id>1000)===home)
  const host=sheet(home?'Furniture Shop':'Clothing Shop','boutique')
  back(null)
  const valid=()=>host.isConnected&&active()
  const wallet=!!session
  let filter='',selected,busy=false,pending=false
  let rows=[],balance=0
  // Selection, filters and local purchases repaint the list. Restore the right
  // scroll container so a long catalogue doesn't jump back to its first item.
  function scrollState(){
    return {left:host.querySelector('.bt-tabs')?.scrollLeft||0,top:host.querySelector('.bt-grid')?.scrollTop||0}
  }
  async function load(){
    if(!valid()||busy)return
    busy=true
    const scroll=scrollState()
    host.replaceChildren()
    if(!wallet){
      if(!shopDemo){add(host,'p','Shop preview unavailable.');return}
      const {state,wardrobe}=shopDemo
      balance=state.seed
      const inventory=wardrobe.inventory
      rows=items.map(item=>({item,offer:practiceOffer(shopDemo,item),
        owned:home?state.furniture?.[item.id-1000]??0:inventory[item.id]??0}))
    }else{
      const {account,c,provider}=session
      const collection=home?c.Furniture:c.Apparel
      if(!collection?.listings){add(host,'p','This round has no verified shop.');return}
      add(host,'p','Checking stock and prices…')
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
        rows=items.map((item,i)=>({item,offer:listing(terms[i]),owned:held[i]})).filter(x=>x.offer.active)
      }catch{
        if(valid()){
          busy=false
          host.replaceChildren()
          add(host,'p','Could not verify shop offers. No order was sent.')
          button(host,'Retry',load)
        }
        return
      }
    }
    busy=false
    if(valid())paint(scroll)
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
    const enough=balance>=offer.price
    const enabled=orderable(offer)
    const action=button(details,!offer.active?'Off sale':!enabled?'Sold out':!enough?'Low balance':
      (wallet?'Mint':'Practice buy')+' · '+offer.price+' SEED',async()=>{
      if(!valid()||busy||pending||!enabled||!enough)return
      pending=action.disabled=true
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
      finally{pending=false;if(valid())await load()}
    },'bt-buy')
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
