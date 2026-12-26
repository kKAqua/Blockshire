import {panelTabs} from './panel-tabs.mjs'

const categories=[['all','All'],['seeds','Seeds'],['goods','Goods'],['tools','Tools'],['animals','Animals'],['home','Home']]
const category=(collection,id)=>collection==='Wildlife'?'animals':
  collection==='Items'?(id>=7002?'tools':'goods'):
  collection!=='Farm'?'home':id<4000?'seeds':id>=5000&&id<6000?'animals':'goods'

function make(host,tag,cls,text){
  const el=document.createElement(tag)
  el.className=cls
  if(text!=null)el.textContent=text
  if(tag==='button')el.type='button'
  host.append(el)
  return el
}

// One inventory view for the wallet and practice. The caller supplies only
// owned amounts and existing actions. No item operation runs on selection.
export function inventory(rows){
  const entries=[]
  function add(collection,id,amount,options={}){
    if(!(amount>0))return
    const row=rows.find(r=>r.collection===collection&&String(r.id)===String(id))
    const name=options.name||row?.name||collection+' #'+id
    const item={collection,id,amount,group:category(collection,id),key:collection+':'+id,
      image:row?.image,...options,name}
    entries.push(item)
    return item
  }
  return {entries,add}
}

export function renderInventory(host,{entries,detail={},onBack,home,extra,inspect}){
  const initial=detail.farmId!=null?'home':detail.bagTab
  const tabs=panelTabs(host,categories,{initial,label:'Bag categories',onChange:key=>{
    detail.bagTab=key
    delete detail.bagItem
    delete detail.farmId
    onBack?.(null)
    show(key)
  }})
  let lastGrid
  function show(key){
    // Only one set of tiles, even when there are hundreds of owned NFTs.
    lastGrid?.replaceChildren()
    const pane=tabs.panes[key]
    lastGrid=pane
    const grid=make(pane,'div','bag-grid')
    const visible=entries.filter(item=>key==='all'||(item.group===key&&!item.managed))
    let chosen
    for(const item of visible){
      const tile=make(grid,'button','bag-slot')
      const qty=item.badge??'×'+item.amount
      tile.setAttribute('aria-label',item.name+' · '+qty)
      if(item.picture||item.image){
        const img=make(tile,'img','bag-icon')
        img.alt=''
        if(item.picture)item.picture(img)
        else img.src=item.image
        img.loading='lazy'
      }else make(tile,'span','bag-symbol',item.name.slice(0,1))
      make(tile,'span','bag-count',qty)
      make(tile,'span','bag-name',item.name)
      tile.onclick=()=>{
        if(item.managed){
          tabs.select('home',true)
          return
        }
        openItem(item,tile)
      }
      if(item.key===detail.bagItem)chosen=tile
    }
    if(!visible.length&&key!=='home'){
      make(pane,'p','bag-empty',key==='all'?'Your bag is empty.':'Nothing in this category yet.')
    }
    if(key==='home')home?.(pane)
    extra?.(pane,key)
    function openItem(item,tile){
      const scroll=host.closest?.('#body')
      const offset=scroll?.scrollTop||0
      const list=Array.from(pane.children)
      for(const node of list)node.hidden=true
      detail.bagItem=item.key
      const view=make(pane,'div','bag-inspect')
      const close=()=>{
        delete detail.bagItem
        onBack?.(null)
        view.remove()
        for(const node of list)node.hidden=false
        tile.focus?.({preventScroll:true})
        if(scroll)scroll.scrollTop=offset
      }
      const back=make(view,'button','text bag-back','‹ Back to bag')
      back.onclick=close
      onBack?.(close)
      if(!item.custom){
        const head=make(view,'div','bag-heading')
        if(item.image){const img=make(head,'img','bag-icon');img.src=item.image;img.alt=''}
        make(head,'h3','',item.name)
        make(head,'b','',item.badge??'×'+item.amount)
      }
      if(item.render)item.render(view,item)
      else inspect?.(view,item)
      if(scroll)scroll.scrollTop=0
      back.focus?.({preventScroll:true})
    }
    if(chosen)chosen.onclick()
    else delete detail.bagItem
  }
  show(tabs.active)
  return tabs
}

export function addEquipment(add,state,readout,purpose){
  for(const t of state.tools??[]){
    add('Items',t.id,t.held,{render:(view,item)=>{
      const status=make(view,'div','kit-status')
      readout(status,state,t,item.name)
      make(view,'small','muted',purpose(t.id))
    }})
  }
}

export function inspectStock(view,item,{open,state,travel}){
  const {group,id}=item
  const go=(label,action)=>{make(view,'button','',label).onclick=action}
  if(!state.playing)return
  if(group==='seeds')go('Choose a plot',()=>open('journal',{journalTab:'fields'}))
  else if(group==='animals')go('Go to ranch',()=>travel('ranch'))
  else if(id===7000)go('Use fertilizer',()=>open('fertilizer'))
  else if(id===7001)go('Go to ranch',()=>travel('ranch'))
  else if([4001,4004,4006,6001].includes(id)&&state.vitals)
    go('Food & rest',()=>open('vitals',{statusTab:'food'}))
  else if(group==='goods')go(id>=6000?'Visit tavern':'Visit produce stall',
    ()=>id>=6000?travel('tavern'):travel('market','stalls'))
}
