// Reference the published pieces directly. A browser-local offer has no
// authority over either a wallet's token art or the game's actual listings.
import {outfits,headwear,paintItem} from './wardrobe-catalog.mjs'
import {shopItems} from '../../ver-004/play/boutique-catalog.mjs?v=shops1'
import {decorate} from './icons.mjs'

const bs=window.BS
await bs.ready
const goods=shopItems(outfits,headwear)
const el=(parent,tag,text,cls)=>{
  const node=document.createElement(tag)
  if(text!=null)node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
}
function art(host,item){
  if(item.id>1000){
    const img=el(host,'img')
    img.src=item.art;img.alt=item.name
    return img
  }
  const canvas=el(host,'canvas')
  paintItem(canvas,item.id>100?'headwear':'outfit',item.id%100)
  return canvas
}
const nav=document.querySelector('.studioNav')
nav.replaceChildren()
el(nav,'a','Dashboard','metal').href='../../ver-004/#wardrobe'
const root=el(document.querySelector('.shell'),'section',null,'shop-studio')
const focus=el(root,'section',null,'shop-stage frame')
const library=el(root,'section',null,'shop-library frame')
const tools=el(library,'div',null,'shop-tabs')
const list=el(library,'div',null,'shop-pieces')
const categories=['Furniture','Outfits','Headwear']
const group=item=>item.id>1000?'Furniture':item.id>100?'Headwear':'Outfits'
let selected=goods.find(i=>i.id===Number(new URLSearchParams(location.search).get('item')))||
  goods.find(i=>i.id===1002)||goods[0]
function paint(){
  const item=selected
  focus.replaceChildren()
  el(focus,'small','ERC-1155  /  '+item.kind+'  /  #'+item.id)
  const tile=el(focus,'div',null,'shop-sprite')
  const src=art(tile,item)
  el(focus,'h2',item.name)
  const offer=bs.read('boutique',String(item.id))
  el(focus,'p','Suggested price · '+item.price+' SEED')
  el(focus,'small',offer?(offer.active?'Editor listing':'Editor · Closed')+' · '+offer.price+' SEED · '+offer.sold+' / '+offer.cap+' paid mints':'No saved listing · Editor uses sample prices')
  const controls=el(focus,'div',null,'shop-tabs')
  el(controls,'a','Manage listing','metal gold').href='../../ver-004/?goods='+item.id+'#wardrobe'
  el(controls,'a','Visit shop','metal').href='../../editor/?view=play&version=004&plaza=1&spot='+(item.id>1000?'furnisher':'tailor')
  const link=el(controls,'a','Export sprite','metal')
  link.href=src.src||src.toDataURL()
  link.download='BlockShire-'+item.id+'.png'
  el(focus,'small','The catalog uses approved art. The Dashboard controls minting. Editor listings are local previews.')
  for(const button of tools.children)button.setAttribute('aria-pressed',String(button.dataset.kind===group(item)))
  for(const button of list.children)button.setAttribute('aria-pressed',String(Number(button.dataset.id)===item.id))
}
function select(item){
  selected=item
  history.replaceState({},'','?studio=shops&item='+item.id)
  paint()
}
function populate(){
  list.replaceChildren()
  for(const item of goods.filter(x=>group(x)===group(selected))){
    const card=el(list,'button')
    card.dataset.id=item.id
    art(card,item)
    el(card,'small','#'+item.id)
    el(card,'strong',item.name)
    card.onclick=()=>select(item)
  }
  list.scrollTop=0
  paint()
}
for(const kind of categories){
  const b=el(tools,'button',kind,'metal')
  b.dataset.kind=kind
  b.onclick=()=>{select(goods.find(i=>group(i)===kind));populate()}
}
bs.on(e=>{if(e.topic==='boutique')paint()})
decorate(document)
populate()
