import {liveTraits} from './live-traits.mjs?v=e61a56a17ae127f1'
import {front} from './draw/markup.mjs?v=e61a56a17ae127f1'

const groups=[
  ['GenesisCharacters','Characters'], ['Houses','Houses'], ['Farms','Farms'],
  ['Farm','Produce & livestock'], ['Items','Items'], ['Wildlife','Pets']
]

// Use the same confirmed snapshot as Bag and the ranch. Never unlock from a
// draw request, a past mint, an equipped ID alone or a local reveal preference.
export function albumOwns({collection,id},state){
  if(!state||!/^\d+$/.test(String(id)))return false
  const n=Number(id),pool=groups.findIndex(([key])=>key===collection)
  if(pool>=0&&pool<3){
    const entry=state.journey?.draws?.find(d=>d.pool===pool)
    return entry?.held?.some(held=>String(held)===String(id))??false
  }
  if(collection==='Wildlife'){
    // A pet token number is independent of its generation and design number.
    return state.ranch?.pets?.some(p=>Number(p.generation)===1&&Number(p.design)===n)??false
  }
  if(collection==='Items')return state.items?.[n-7000]>0n
  if(collection!=='Farm')return false
  const stock=state.journey?.garden?.stock
  if(n>=3000&&n<3016)return stock?.[n-3000]>0n
  if(n>=4000&&n<4016)return stock?.[16+n-4000]>0n
  if(n>=6000&&n<6011)return state.goods?.[11+n-6000]>0n
  if(n<5000||n>=5011)return false
  // Stabling moves the animal out of the bag. Count living pen occupants too.
  return state.goods?.[n-5000]>0n||!!state.ranch?.pens?.some(p=>
    p.animal===n-5000&&p.animals.some(a=>a.occupied&&!a.dead))
}

const cache=new Map()
const isColor=value=>/^#[0-9a-f]{6}$/i.test(value)
const text=value=>isColor(value)?value.toUpperCase():String(value)
async function attributes(path){
  const url=new URL(path,document.baseURI)
  if(url.origin!==location.origin||!/^https?:$/.test(url.protocol))throw Error()
  if(!cache.has(url.href)){
    const job=fetch(url,{mode:'same-origin',redirect:'error'}).then(async r=>{
      if(!r.ok)throw Error()
      const {attributes}=await r.json()
      if(!Array.isArray(attributes))throw Error()
      return attributes.filter(t=>typeof t?.trait_type==='string'&&t.trait_type&&
        ['string','number','boolean'].includes(typeof t.value)).map(t=>[t.trait_type,text(t.value)])
    }).catch(error=>{cache.delete(url.href);throw error})
    cache.set(url.href,job)
  }
  return cache.get(url.href)
}

// The Editor pack catalog displays scenes in addition to NFT attributes.
// Its 1000/2000 art offsets are not part of the ERC-1155 design IDs.
function estateTraits(kind,id){
  const i=Number(id)
  if(!Number.isInteger(i)||i<0||i>2)return []
  if(kind===1)return [['Rooms',['1','3','5'][i]],['Floors',['1','2','3'][i]]]
  if(kind===2)return [['Terrain',['Plains','Coast','Highlands'][i]],
    ['Ranch',['Windmill Ranch','Palm Breeze Ranch','Snowpine Ranch'][i]]]
  return []
}

// Studio supplies the latest artwork traits. Complete them with the matching
// published metadata, including gameplay attributes, even for locked entries.
export async function albumTraits(card,onError,ctx){
  const {traits=[],metadata,kind,id}=card
  const result=new Map(traits.map(([key,value])=>[key,text(value)]))
  if(metadata)try{
    for(const [key,value] of await attributes(metadata))if(!result.has(key))result.set(key,value)
  }catch{onError?.()}
  const merged=[...new Map([...estateTraits(kind,id),...result])]
  if(!ctx?.c||ctx.state?.blockTag==null)return merged
  try{return await liveTraits(ctx,card,merged)}
  catch{
    // Avoid presenting the launch settings as live when an RPC fails.
    onError?.()
    return [...new Map([...estateTraits(kind,id),...traits])]
  }
}

function el(parent,tag,cls,value){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(value!=null)node.textContent=value
  parent.append(node)
  return node
}
function button(parent,cls,label,click){
  const node=el(parent,'button',cls,label)
  node.type='button'
  node.onclick=click
  return node
}
function badge(host,owned){
  const status=el(host,'span',owned?'book-check':'book-lock')
  status.setAttribute('aria-hidden','true')
}
export function albumCard(row){
  const group=groups.findIndex(([key])=>key===row.collection)
  return {collection:row.collection,kind:group>=0&&group<3?group:3,id:BigInt(row.id),category:row.category,
    standard:group===0||group===5?'ERC-721':'ERC-1155',name:row.name,url:row.image,
    metadata:row.metadata,traits:row.visualTraits??[]}
}

export function renderCardDetail(host,row,{onBack,owned,ctx}){
  const card=albumCard(row)
  const back=button(host,'book-back','‹  Back to '+groups.find(([key])=>key===row.collection)[1],onBack)
  const detail=el(host,'div','book-detail')
  // Same escaped, non-interactive card face as the Genesis Draw reveal.
  const art=el(detail,'div','book-front')
  art.innerHTML=front(card)
  const info=el(detail,'section','book-info')
  const caption=el(info,'div','book-caption')
  el(caption,'span','','Genesis '+card.category+' · #'+String(card.id).padStart(3,'0'))
  const label=el(caption,'span','book-status',owned?'Owned':'Locked')
  badge(label,owned)
  el(info,'h3','',card.name)
  const attrs=el(info,'dl','book-attrs')
  attrs.setAttribute('aria-label',card.name+' attributes')
  attrs.tabIndex=0
  const status=el(info,'span','book-loading','Loading attributes…')
  status.setAttribute('role','status')
  function list(traits){
    attrs.replaceChildren()
    for(const [key,value] of traits){
      el(attrs,'dt','',key)
      const d=el(attrs,'dd')
      if(isColor(value)){
        const swatch=el(d,'span','book-swatch')
        swatch.style.backgroundColor=value
      }
      el(d,'span','',text(value))
    }
  }
  list([...new Map([...estateTraits(card.kind,card.id),...card.traits])])
  back.focus({preventScroll:true})
  let failed=false
  return albumTraits(card,()=>{failed=true},ctx).then(traits=>{
    if(!info.isConnected)return
    list(traits)
    if(failed)status.textContent='Some attributes could not load. Reopen this card to retry.'
    else if(!traits.length)status.textContent='No attributes listed.'
    else if(!ctx?.c)status.textContent=ctx?.practice?'Launch values · Practice does not unlock NFTs.':'Launch values · Connect your wallet for current game rules.'
    else status.remove()
  })
}

export function renderAlbum(host,ctx){
  const {rows,state,open,detail={}}=ctx
  const [collection]=groups.find(([key])=>key===detail.collection)??groups[0]
  const set=rows.filter(r=>r.collection===collection)
  const row=set.find(r=>String(r.id)===detail.id)
  const panel=host.closest('dialog')
  if(row){
    const onBack=()=>open('album',{collection,focus:detail.id,scroll:detail.scroll})
    ctx.onBack?.(onBack)
    return renderCardDetail(host,row,{owned:albumOwns(row,state),onBack,ctx})
  }
  const owned=new Set(rows.filter(r=>albumOwns(r,state)))
  const top=el(host,'div','book-top')
  const tabs=el(top,'nav','book-tabs')
  tabs.setAttribute('aria-label','Collections')
  for(const [key,title] of groups){
    const tab=button(tabs,'book-tab',title,()=>open('album',{collection:key}))
    tab.setAttribute('aria-pressed',String(collection===key))
    if(key===detail.collection&&detail.focus==null)tab.focus({preventScroll:true})
  }
  const score=el(top,'span','book-score',owned.size+' / '+rows.length)
  score.setAttribute('aria-label',owned.size+' of '+rows.length+' designs owned')
  const grid=el(host,'div','book-grid')
  let focus
  for(const asset of set){
    const has=owned.has(asset)
    const tile=button(grid,'book-tile '+(has?'owned':'locked'),null,()=>
      open('album',{collection,id:String(asset.id),scroll:panel?.scrollTop??0}))
    tile.setAttribute('aria-label',asset.name+' · '+(has?'Owned':'Locked')+' · View details')
    const image=el(tile,'img')
    image.alt=''
    image.loading='lazy'
    image.src=asset.image
    badge(tile,has)
    el(tile,'span','book-name',asset.name)
    if(String(asset.id)===detail.focus)focus=tile
  }
  if(focus){
    if(panel)panel.scrollTop=detail.scroll??0
    focus.focus({preventScroll:true})
  }
}
