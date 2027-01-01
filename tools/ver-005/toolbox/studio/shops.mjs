// The game catalog supplies all art and IDs. Local offers affect only the
// Editor listing label, never the artwork, price on chain or token supply.
import {paintItem,prepareFurniture,installDesigns,stock} from '../../ver-005/play/wardrobe-art.mjs'
import {draftKey,withGoods,readDrafts} from '../catalog-codec.mjs'
import {launchButton} from '../catalog-ui.mjs'
const goods=[]
const byId=id=>goods.find(r=>r.id===Number(id))
const collectionItems=name=>goods.filter(r=>r.collection===name)
let revision=0
async function syncDesigns(update){
  const ticket=++revision
  let rows
  try{rows=await prepareFurniture(readDrafts())}
  catch(error){console.warn('Cannot load local catalog.',error);if(update)return;rows=[]}
  if(ticket!==revision)return
  installDesigns(rows)
  goods.splice(0,goods.length,...withGoods(originalGoods,rows))
  for(const item of goods)if(item.base&&item.collection==='Furniture')item.art=stock(item.id-1000).art
  if(!update)return
  furniture.splice(0,furniture.length,...collectionItems('Furniture'))
  selected=byId(selected.id)??goods[0]
  for(const b of tools.querySelectorAll('[data-kind]'))b.textContent=b.dataset.kind+' · '+collectionItems(b.dataset.kind).length
  populate()
}
await syncDesigns(false)
window.addEventListener('blockshire:catalog',()=>syncDesigns(true))
window.addEventListener('storage',e=>{if(e.key===draftKey)syncDesigns(true)})

import {goods as originalGoods,collections,starterHome} from './shop-catalog.mjs?v=collections1'
import {furnitureViews} from './furniture-views.mjs?v=iso5'
import {decorate} from './icons.mjs'

const bs=window.BS
await bs.ready
const furniture=collectionItems('Furniture')
const query=new URLSearchParams(location.search)
let selected=byId(query.get('item'))??(query.get('studio')==='apparel'?goods[0]:furniture[0])
let turn=/^[0-3]$/.test(query.get('turn'))?Number(query.get('turn')):0
let display

function el(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(text!=null)node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
}
function art(host,item){
  if(item.id>1000){
    const img=el(host,'img')
    img.src=item.art;img.alt=''
    return img
  }
  const canvas=el(host,'canvas')
  paintItem(canvas,item.id>100?'headwear':'outfit',item.id>100?item.id-100:item.id)
  return canvas
}

document.body.classList.add('shopsMode')
const nav=document.querySelector('.studioNav')
nav.replaceChildren()
launchButton('studio')
el(nav,'a','Dashboard','metal').href='../../ver-005/#wardrobe'
const root=el(document.querySelector('.shell'),'section',null,'shop-studio')
const stage=el(root,'section',null,'shop-stage frame')
const heading=el(stage,'div',null,'shop-heading')
const stepButton=(text,label,delta)=>{
  const b=el(heading,'button',text,'metal')
  b.setAttribute('aria-label',label)
  b.title=label
  b.onclick=()=>step(delta)
  return b
}
const previous=stepButton('‹','Previous furniture',-1)
const title=el(heading,'div')
title.setAttribute('aria-live','polite')
const name=el(title,'h2')
const summary=el(title,'small')
const next=stepButton('›','Next furniture',1)
const viewer=el(stage,'div',null,'shop-viewer')
const info=el(stage,'div',null,'shop-info')
const price=el(info,'p')
const listing=el(info,'small')
const binding=el(info,'small',null,'shop-binding')
const controls=el(stage,'div',null,'shop-tabs')
const manage=el(controls,'a','Manage listing','metal gold')
const visit=el(controls,'a','Visit shop','metal')
const download=el(controls,'a','Export sprite','metal')
const library=el(root,'section',null,'shop-library frame')
const tools=el(library,'div',null,'shop-tabs')
const search=el(library,'input',null,'shop-search')
search.type='search'
search.placeholder='Find by name or ID'
search.setAttribute('aria-label','Find by name or ID')
const list=el(library,'div',null,'shop-pieces')
const empty=el(library,'small','No matching items.','shop-empty')
empty.hidden=true

function url(){
  const params=new URLSearchParams({studio:'shops',item:selected.id})
  if(display&&turn)params.set('turn',turn)
  history.replaceState(null,'','?'+params)
}
function change(direction){
  if(!display)return
  turn=direction
  display(turn)
  url()
}
function updateListing(){
  const offer=bs.read('boutique',String(selected.id))
  listing.textContent=offer?(offer.active?'Editor listing':'Editor · Closed')+' · '+offer.price+
    ' SEED · '+offer.sold+' / '+offer.cap+' paid mints':'No saved listing · Editor uses sample prices'
}
function paint(){
  const item=selected
  viewer.replaceChildren()
  const position=furniture.indexOf(item)
  previous.hidden=next.hidden=position<0
  name.textContent=item.name
  document.querySelector('#studioType').dispatchEvent(new CustomEvent('collection',{detail:item.collection}))
  summary.textContent=item.collection+' #'+item.id+'  /  '+item.kind+'  /  ERC-1155'
  const home=starterHome(item.id)
  binding.textContent=item.collection==='Furniture'
    ?(home?'Included with '+home+' at mint and already placed. ':'')+
      'All placed furniture transfers with the house. Store a piece and save the layout to keep it.'
    :'Every saved outfit and headpiece transfers with the character. Remove an item and save to keep it.'
  if(position>=0){
    summary.textContent+='  /  '+(position+1)+' of '+furniture.length
    display=furnitureViews({el,host:viewer,item,turn,change,download})
  }else{
    display=null
    const tile=el(viewer,'div',null,'shop-sprite')
    const canvas=art(tile,item)
    download.href=canvas.toDataURL()
    download.download='BlockShire-'+item.id+'.png'
  }
  price.textContent='Suggested price · '+item.price+' SEED'
  updateListing()
  manage.href='../../ver-005/?goods='+item.id+'#wardrobe'
  visit.href='../../editor/?view=play&version=005&plaza=1&spot='+(item.id>1000?'furnisher':'tailor')
  for(const button of tools.children)button.setAttribute('aria-pressed',String(button.dataset.kind===item.collection))
  for(const button of list.children)button.setAttribute('aria-pressed',String(Number(button.dataset.id)===item.id))
}
function reveal(){
  const card=list.querySelector('[aria-pressed=true]')
  if(!card||card.hidden)return
  const rect=card.getBoundingClientRect(),bounds=list.getBoundingClientRect()
  if(rect.top<bounds.top)list.scrollTop+=rect.top-bounds.top-5
  else if(rect.bottom>bounds.bottom)list.scrollTop+=rect.bottom-bounds.bottom+5
}
function select(item){
  selected=item
  paint()
  url()
  if(list.querySelector('[aria-pressed=true]')?.hidden){
    search.value=''
    filter()
  }
  reveal()
  if(stage.getBoundingClientRect().top<0)stage.scrollIntoView({block:'start'})
}
function step(delta){
  const i=furniture.indexOf(selected)
  if(i>=0)select(furniture[(i+delta+furniture.length)%furniture.length])
}
function filter(){
  const term=search.value.trim().toLowerCase()
  let count=0
  for(const card of list.children){
    card.hidden=!card.dataset.search.includes(term)
    if(!card.hidden)count++
  }
  empty.hidden=count>0
  list.scrollTop=0
}
function populate(){
  search.value=''
  empty.hidden=true
  list.replaceChildren()
  for(const item of collectionItems(selected.collection)){
    const card=el(list,'button')
    card.dataset.id=item.id
    card.dataset.search=('#'+item.id+' '+item.name+' '+item.kind+' '+item.collection).toLowerCase()
    art(card,item)
    el(card,'small','#'+item.id)
    el(card,'strong',item.name)
    card.onclick=()=>select(item)
  }
  list.scrollTop=0
  paint()
  reveal()
}
for(const kind of collections){
  const b=el(tools,'button',kind+' · '+collectionItems(kind).length,'metal')
  b.dataset.kind=kind
  b.onclick=()=>{
    if(selected.collection===kind)return
    selected=collectionItems(kind)[0]
    populate()
    url()
    if(stage.getBoundingClientRect().top<0)stage.scrollIntoView({block:'start'})
  }
}
search.oninput=filter
document.addEventListener('keydown',e=>{
  if(!display||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||
    e.target.closest('input,select,textarea,[contenteditable]'))return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault()
    step(e.key==='ArrowLeft'?-1:1)
  }else if(e.key.toLowerCase()==='r'){
    e.preventDefault()
    change((turn+1)%4)
  }
})
bs.on(e=>{if(e.topic==='boutique')updateListing()})
decorate(document)
populate()
