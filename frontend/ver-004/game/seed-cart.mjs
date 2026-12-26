// Both the wallet and the Editor show the same cart. Only the caller handles
// pricing, authorization and inventory. A scene can never choose a purchase.
function add(host,tag,cls,text){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!=null)el.textContent=text
  if(tag==='button')el.type='button'
  host.append(el)
  return el
}
export function renderSeedCart(host,{balance,items,buy,openBag,selectedId}){
  const cart=add(host,'div','seed-cart')
  const bar=add(cart,'div','sc-bar')
  add(bar,'strong','',balance+' SEED')
  add(bar,'button','secondary','Open bag').onclick=openBag
  if(!items.length)return add(cart,'p','muted','No seeds available.')
  const grid=add(cart,'div','sc-grid')
  const order=add(cart,'div','sc-order')
  const info=add(order,'div')
  info.setAttribute('aria-live','polite')
  const label=add(info,'strong')
  const stock=add(info,'small')
  const purchase=add(order,'button')
  const error=add(cart,'small','warn')
  error.setAttribute('role','alert')
  let busy=false
  let item=items.find(p=>p.id===selectedId)??items.find(p=>p.enabled)??items[0]
  const tiles=items.map(p=>{
    const tile=add(grid,'button','secondary')
    const name=p.name.replace(/\s+seeds?$/i,'')
    if(p.image){
      const img=add(tile,'img')
      img.alt=''
      img.src=p.image
    }
    add(tile,'span','',name)
    add(tile,'small','',p.cost+' SEED')
    if(!p.enabled)tile.classList.add('sc-off')
    tile.setAttribute('aria-label',p.name+' · '+p.cost+' SEED · '+p.owned+' in bag')
    tile.onclick=()=>{if(!busy){item=p;error.textContent='';paint()}}
    return tile
  })
  function paint(){
    tiles.forEach((t,i)=>t.setAttribute('aria-pressed',String(items[i]===item)))
    label.textContent=item.name
    stock.textContent='In bag × '+item.owned+(item.reason?' · '+item.reason:'')
    const short=BigInt(balance)<BigInt(item.cost)
    purchase.textContent=busy?'Checking…':!item.enabled?'Unavailable':short?'Not enough SEED':'Buy 1 · '+item.cost+' SEED'
    purchase.disabled=busy||!item.enabled||short
  }
  purchase.onclick=async()=>{
    if(busy||purchase.disabled||!cart.isConnected)return
    busy=true
    error.textContent=''
    paint()
    try{await buy(item.id,1)}
    catch(e){error.textContent=e?.message||'Unable to buy seeds. Refresh and try again.'}
    finally{busy=false;if(cart.isConnected)paint()}
  }
  paint()
  if(selectedId!=null)tiles[items.indexOf(item)].scrollIntoView?.({block:'nearest'})
}
