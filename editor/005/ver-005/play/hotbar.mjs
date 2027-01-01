import {toolGauge} from './balance.mjs?v=d04b8ba9a86d74f4'
import {walletPlanting} from './starter.mjs?v=d04b8ba9a86d74f4'

const tools=[7002,7003,7004,7005,7006]
const seed=id=>id>=3000&&id<3016
const names=['Watering can','Bucket','Hoe','Hammer','Sickle']

// Quantities are projections of the current inventory. The shortcuts never
// own items or reserve a particular tool in a FIFO stack.
export function hotbarStock(rows,rack,seeds,free,items=[],crops=[],animals=[],extras={}){
  const stock=new Map()
  function add(id,amount,fallback,extra){
    if(!(amount>0))return
    const row=rows.find(r=>r.collection===(id>=7000?'Items':'Farm')&&Number(r.id)===id)
    stock.set(id,{id,name:row?.name||fallback,image:row?.image,count:String(amount),...extra})
  }
  for(const t of rack.tools??[]){
    if(!tools.includes(t.id)||!(t.held>0))continue
    const vessel=t.id===7002?'can':t.id===7003?'bucket':null
    const extra={}
    if(vessel){
      extra.uses=Number(t.uses)
      extra.capacity=Number(rack.gearRules[vessel].uses)
    }
    if(t.limit>0&&t.wear!=null){
      const {left,full}=toolGauge(t)
      // Vessel wear uses ten-thousandths. Preserve the fractional damage
      // shown in the bag instead of rounding a used can back to 100%.
      extra.life=Number(left*1000000n/full)/10000
    }
    add(t.id,t.held,names[t.id-7002],extra)
  }
  // An eligible starter planting is separate from transferable seeds. The
  // game spends that allowance first, so label it explicitly.
  seeds.forEach((n,i)=>{
    const starter=free(i)
    add(3000+i,starter||n,'Seeds #'+(3000+i),{starter:!!starter})
  })
  add(7000,items[0],'Fertilizer')
  add(7001,items[1],'Feed')
  crops.forEach((amount,i)=>add(4000+i,amount,'Crop #'+(4000+i)))
  animals.forEach((amount,i)=>add(5000+i,amount,'Voucher #'+(5000+i),{voucher:true}))
  add(6001,extras.milk,'Milk')
  add(6100,extras.beer,'Wheat Beer')
  return stock
}
export function walletStock(rows,state){
  const stock=state.journey.garden.stock
  const split=stock.length/2
  const result=hotbarStock(rows,state,stock.slice(0,split),i=>walletPlanting(state,i),state.items,
    stock.slice(split),state.goods?.slice(0,11)??state.ranch?.animals,
    {milk:state.goods?.[12],beer:state.beer?.units})
  // New catalog IDs are uint64. Keep them as bigint all the way to the
  // redemption plan so that adjacent high-numbered styles stay distinct.
  if(state.styleStock)for(const row of rows){
    if(row.collection!=='Farm'||row.kind!==12)continue
    const owned=state.styleStock['Farm:'+row.id]
    if(owned>0n){
      const id=BigInt(row.id)
      result.set(id,{id,name:row.name,image:row.image,count:String(owned),voucher:true})
    }
  }
  return result
}

export function quickSlots(){
  // Stable tool bindings even if a tool breaks. Never silently put the next
  // available item in the player's hand when a stack runs out.
  const ids=[...tools,null,null,null,null]
  let stock=new Map(),active=-1
  const slots=()=>ids.map(id=>stock.get(id))
  const heldItem=()=>stock.get(ids[active])?.id??null
  function sync(next){
    const previous=heldItem()
    stock=next
    for(let i=0;i<ids.length;i++){
      if(!tools.includes(ids[i])&&!stock.has(ids[i]))ids[i]=null
    }
    for(const id of stock.keys())if(!ids.includes(id)){
      const i=ids.indexOf(null)
      if(i<0)break
      ids[i]=id
    }
    if(heldItem()!==previous)active=-1
  }
  function select(index){
    if(index==='next')index=(active+1)%9
    if(index==='prev')index=active<=0?8:active-1
    if(!Number.isInteger(index)||index<0||index>8)return
    active=active===index?-1:index
  }
  function pin(id,index){
    if(!stock.has(id)||!Number.isInteger(index)||index<0||index>=9)return false
    const from=ids.indexOf(id)
    if(from<0&&tools.includes(ids[index]))return false
    if(from>=0)ids[from]=ids[index]
    ids[index]=id
    active=index
    return true
  }
  function projection(){
    const id=heldItem(),canUses=stock.get(7002)?.uses||0
    const hand=id===null?'none':id===7002?(canUses?'can':'emptyCan'):
      id===7003?(stock.get(id).uses?'bucket':'emptyBucket'):
      id===7004?'hoe':id===7005?'hammer':id===7006?'sickle':
      id===7000?'fertilizer':id===7001?'feed':seed(id)?'seed':
      id>=4000&&id<4016?'crop':stock.get(id)?.voucher?'voucher':'other'
    return {hand,canUses:hand==='can'?canUses:0}
  }
  return {sync,select,pin,heldItem,slots,projection,get active(){return active},
    canPin:(id,index)=>stock.has(id)&&(ids.includes(id)||!tools.includes(ids[index]))}
}

function label(item){
  if(!item)return 'Empty'
  const parts=[item.name+(item.voucher?' voucher':'')]
  if(item.uses!=null)parts.push(item.uses+' / '+item.capacity+' water')
  if(item.life!=null)parts.push(item.life+'% durability')
  if(!tools.includes(item.id)||item.count!=='1')parts.push(item.starter?item.count+' free plantings':'×'+item.count)
  return parts.join(' · ')
}
function make(parent,tag,cls,text){
  const el=document.createElement(tag)
  el.className=cls
  if(text!=null)el.textContent=text
  parent.append(el)
  return el
}

export function mountHotbar(host,{enabled,changed,focus}){
  const model=quickSlots()
  const buttons=Array.from({length:9},(_,i)=>{
    const el=make(host,'button','quick-slot')
    el.type='button'
    el.setAttribute('aria-keyshortcuts',String(i+1))
    el.onclick=()=>{choose(i);focus()}
    return el
  })
  const last=[]
  function paint(){
    model.slots().forEach((item,i)=>{
      const el=buttons[i]
      el.setAttribute('aria-pressed',String(model.active===i))
      const caption=label(item)
      if(last[i]===caption&&el.dataset.item===String(item?.id??'')&&el.firstElementChild?.getAttribute('src')===(item?.image??null))return
      last[i]=caption
      el.title=(i+1)+' · '+caption
      el.setAttribute('aria-label',el.title)
      el.dataset.item=String(item?.id??'')
      el.replaceChildren()
      if(item?.image){
        const icon=make(el,'img','quick-icon')
        icon.alt='';icon.src=item.image;icon.draggable=false
      }else if(item)make(el,'span','quick-icon',item.name.slice(0,1))
      make(el,'span','quick-key',i+1)
      if(!item)return
      if(item.uses!=null){
        const water=make(el,'span','quick-water',item.uses)
        water.dataset.empty=String(!item.uses)
      }else if(item.count!=='1'||!tools.includes(item.id)){
        make(el,'span','quick-qty',(item.starter?'★':'')+(Number(item.count)>999?'999+':item.count))
      }
      if(item.life!=null){
        const bar=make(el,'span','quick-life')
        const fill=make(bar,'i','')
        fill.style.width=item.life+'%'
        if(item.life<=20)fill.style.background='#ff9161'
      }
    })
  }
  function choose(index){
    if(host.hidden||!enabled())return
    model.select(index)
    paint()
    changed(model.projection())
  }
  function key(event){
    if(event.repeat||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||
      event.target?.closest?.('input,select,textarea,[contenteditable],dialog')||host.hidden||!enabled())return
    if(!/^(Digit|Numpad)[1-9]$/.test(event.code))return
    event.preventDefault()
    choose(Number(event.code.at(-1))-1)
    focus()
  }
  let lastWheel=-Infinity
  function wheel(event){
    if(event.ctrlKey||event.altKey||event.metaKey||!event.deltaY||host.hidden||!enabled())return
    event.preventDefault()
    if(event.timeStamp-lastWheel<110)return
    lastWheel=event.timeStamp
    choose(event.deltaY>0?'next':'prev')
  }
  function assign(view,item,close){
    if(item.collection==='Wildlife'||item.key?.startsWith('animal:'))return
    if(!model.slots().some((_,i)=>model.canPin(item.id,i)))return
    const section=make(view,'div','quick-assign')
    make(section,'small','','Hold in hotbar slot')
    const group=make(section,'div','quick-picker')
    model.slots().forEach((current,i)=>{
      const b=make(group,'button','secondary',i+1)
      b.type='button'
      b.title=(i+1)+' · '+label(current)
      b.setAttribute('aria-label',b.title)
      b.setAttribute('aria-pressed',String(current?.id===item.id))
      b.disabled=!model.canPin(item.id,i)
      if(current?.image){const icon=make(b,'img','');icon.alt='';icon.src=current.image}
      b.onclick=()=>{
        if(!view.isConnected||!model.pin(item.id,i))return
        paint()
        changed(model.projection())
        close()
      }
    })
  }
  host.addEventListener('wheel',wheel,{passive:false})
  document.addEventListener('keydown',key)
  return {
    heldItem:model.heldItem,projection:model.projection,onSlot:choose,assign,
    update(stock){
      host.hidden=!stock
      if(!stock)return
      model.sync(stock)
      paint()
    },
    destroy(){
      document.removeEventListener('keydown',key)
      host.removeEventListener('wheel',wheel)
      host.replaceChildren()
      host.hidden=true
    }
  }
}
