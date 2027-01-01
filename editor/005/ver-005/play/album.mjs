import {collectionCopies,equipmentChoice} from './collection-equipment.mjs?v=d04b8ba9a86d74f4'
import {baseSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {walletRows,tokenTraits,petTraits,suffix,caption as cardCaption} from './token-display.mjs?v=d04b8ba9a86d74f4'
import {beerId,beerTraits} from './beer.mjs?v=d04b8ba9a86d74f4'
import {liveTraits} from './live-traits.mjs?v=d04b8ba9a86d74f4'
import {front} from './draw/markup.mjs?v=d04b8ba9a86d74f4'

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
  if(state.styleStock?.[collection+':'+id]>0n)return true
  if(collection==='Items')return state.items?.[n-7000]>0n
  if(collection!=='Farm')return false
  if(n===beerId)return state.beer?.units>0n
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
// Its 1000/2000 art offsets are not part of the design IDs.
function estateTraits(kind,id){
  const i=kind===1||kind===2?baseSlot(kind+6,id):Number(id)
  if(!Number.isInteger(i)||i<0||i>2)return []
  if(kind===1)return [['Rooms',['1','3','5'][i]],['Floors',['1','2','3'][i]]]
  if(kind===2)return [['Terrain',['Plains','Coast','Highlands'][i]],
    ['Ranch',['Windmill Ranch','Palm Breeze Ranch','Snowpine Ranch'][i]]]
  return []
}

// Keep the Studio artwork distinct from operational attributes. Only the
// separately built Editor may read a draft, never the wallet or public game.
const ruleFields=new Set([
  'Rule source','Scout','Farm harvests','Live crop types','Game time','After rain','Seasons','Weather',
  'Mature crop','Pool weight','Scout base rate','Scout cooldown','Visit duration','Feeding limit','Taming per feed','Meal',
  'Scout enabled','Required harvests','Scout hours','After-rain bonus hours','Encounter weight',
  'Max feed attempts','Visit (ticks)','Visit window (ticks)','Visitor meal','Taming chance (bps)',
  'Base scout rate','Base taming chance'
].map(key=>key.toLowerCase()))
const appearance=rows=>rows.filter(([key])=>!ruleFields.has(String(key).trim().toLowerCase()))
const editorPet=(card,ctx)=>card.collection==='Wildlife'&&ctx?.editorMode===true&&!ctx.c
const editorRules=()=>import('../../toolbox/pet-rules.mjs?v=d04b8ba9a86d74f4')

// Studio supplies the latest artwork traits. Complete them with the matching
// published metadata, including gameplay attributes, even for locked entries.
export async function albumTraits(card,onError,ctx){
  const {traits=[],metadata,kind,id}=card
  const result=new Map(traits.map(([key,value])=>[key,text(value)]))
  if(metadata)try{
    for(const [key,value] of await attributes(metadata))if(!result.has(key))result.set(key,value)
  }catch{onError?.()}
  const merged=[...new Map([...estateTraits(kind,id),...result])]
  if(editorPet(card,ctx)){
    try{
      const {ruleTraits}=await editorRules()
      return [...ruleTraits(Number(id),undefined,'en'),...appearance(merged)]
    }catch{onError?.();return appearance(merged)}
  }
  if(!ctx?.c&&card.collection==='Farm'&&Number(id)===beerId&&ctx?.state?.beer)
    return [...new Map([...merged,...beerTraits(ctx.state.beer.rules)])]
  if(!ctx?.c)return merged
  const visual=card.collection==='Wildlife'?appearance(traits):traits
  if(ctx.state?.blockTag==null){onError?.();return visual}
  try{return await liveTraits(ctx,card,card.collection==='Wildlife'?appearance(merged):merged)}
  catch{
    // Avoid presenting the launch settings as live when an RPC fails.
    onError?.()
    return [...new Map([...estateTraits(kind,id),...visual])]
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
    standard:group<3||group===5?'ERC-721':'ERC-1155',name:row.name,url:row.image,
    metadata:row.metadata,traits:row.visualTraits??[],tokenId:row.tokenId,character:row.character,pet:row.pet,
    edition:(row.character??row.pet)?.generation>1?'Gen '+(row.character??row.pet).generation+' '+row.category:undefined}
}

const home='Equipment'
const pages=[[home,home],...groups]
const slots={GenesisCharacters:'Character',Farms:'Farm',Houses:'House',Wildlife:'Pet'}

// An equipment slot and a category card always open the same exact copy.
// The roster links a farm to its own house, even when two farms look alike.
function equipmentHome(host,ctx,rows,owned,panel){
  const {state,practice,open,detail={}}=ctx
  const roster=practice?ctx.practiceRoster:state?.farmRoster
  if(!roster&&(practice||!state?.active)){
    el(host,'p','book-hint',practice?'Start practice to choose your equipment.':
      state?'Activate your account to manage equipment.':'Connect your wallet to see your equipment.')
    const grid=el(host,'div','book-slots browse')
    for(const [collection,title] of groups.filter(([key])=>slots[key])){
      const row=rows.find(r=>r.collection===collection)
      if(!row)continue
      const link=button(grid,'book-slot',null,()=>open('album',{collection}))
      const image=el(link,'img')
      image.alt=''
      image.src=row.image
      el(link,'span','',title+' ›')
    }
    return
  }

  const copies=[]
  for(const row of rows){
    if(!slots[row.collection]||!practice&&!owned.has(row))continue
    const card=albumCard(row)
    for(const token of collectionCopies(card,ctx))copies.push({row,token})
  }
  const remaining=new Set(copies)
  let focus
  function tile(grid,item,collection,caption){
    const label=slots[collection]
    if(!item){
      const link=button(grid,'book-slot empty',null,()=>open('album',{collection}))
      el(link,'span','book-plus','+')
      el(link,'span','','Choose '+label.toLowerCase())
      return
    }
    remaining.delete(item)
    const {row,token}=item,id=String(row.id),ref=collection+'-'+token
    const link=button(grid,'book-slot',null,()=>open('album',{
      collection,id,copy:copyKey(row),selectedToken:token,fromHome:ref,scroll:panel?.scrollTop??0
    }))
    link.setAttribute('aria-label',[label,row.name,'#'+token,caption,'View details'].filter(Boolean).join(' · '))
    const image=el(link,'img')
    image.alt=''
    image.src=row.image
    const info=el(link,'span','book-slot-info')
    el(info,'span','book-slot-kind',caption||label)
    el(info,'strong','',row.name)
    el(info,'span','book-serial','#'+token)
    if(ref===detail.focus)focus=link
  }
  function active(grid,collection,token,caption){
    const item=copies.find(c=>c.row.collection===collection&&String(c.token)===String(token))
    tile(grid,item,collection,caption)
  }
  const heading=el(host,'div','book-section')
  el(heading,'h3','',practice?'Practice equipment':'Equipped')
  if(roster)el(heading,'span','',roster.equipped.length+' / '+roster.limit+' farms')
  const grid=el(host,'div','book-slots equipped')
  const character=practice?roster.character:state.journey?.draws?.find(d=>d.pool===0)?.equipped
  active(grid,'GenesisCharacters',character)
  const selected=roster?.active
  function estate(parent,key){
    const house=roster?.bindings?.find(b=>b.key===key)?.house
    active(parent,'Farms',key,key!=null&&key===selected?'Selected farm':'Farm')
    active(parent,'Houses',house,house!=null?'House · Farm #'+key:'House')
  }
  estate(grid,selected)
  const others=roster?.equipped.filter(k=>k!==selected)??[]
  if(others.length){
    const extra=el(host,'div','book-slots equipped estates')
    for(const key of others)estate(extra,key)
  }
  const ranch=state?.ranch
  if(!practice&&ranch?.camp){
    const pets=ranch.pets.filter(p=>p.active)
    const line=el(host,'div','book-section')
    el(line,'h3','','Pets')
    el(line,'span','',pets.length+' / '+ranch.camp.slots+' slots')
    const team=el(host,'div','book-slots equipped')
    for(const pet of pets)active(team,'Wildlife',pet.id,pet.farmKey==null?'Pet':'Farm #'+pet.farmKey)
    if(pets.length<ranch.camp.slots)tile(team,null,'Wildlife')
  }
  if(remaining.size){
    const line=el(host,'div','book-section')
    el(line,'h3','',practice?'Practice options':'In wallet')
    el(line,'span','','Select an NFT to manage it')
    const available=el(host,'div','book-slots')
    for(const item of remaining)tile(available,item,item.row.collection)
  }
  if(focus){
    if(panel)panel.scrollTop=detail.scroll??0
    focus.focus({preventScroll:true})
  }
}

function equipment(info,card,ctx,owned,label){
  if(!ctx||!owned&&!ctx.practice)return
  const tokens=collectionCopies(card,ctx)
  if(!tokens.length)return
  if(ctx.practice)label.textContent='Practice'
  const controls=el(info,'div','book-equipment')
  const selected=ctx.detail?.selectedToken
  // A transfer can leave exactly one other copy. Never retarget a choice.
  if(selected!=null&&!tokens.includes(selected)){
    el(controls,'span','','This copy is no longer available. Reopen the card to choose another.')
    return
  }
  let token=selected??(tokens.length===1?tokens[0]:undefined)
  if(ctx.detail)ctx.detail.selectedToken=token
  // Preserve explicit picks across a title renewal only for this copy.
  const choices=ctx.detail?.choices??{}
  if(ctx.detail)ctx.detail.choices=choices
  function picker(host,title,options,selected,change){
    const select=el(host,'select')
    select.setAttribute('aria-label',title)
    el(select,'option','',title).value=''
    for(const o of options)el(select,'option','',o.label).value=String(o.id)
    select.value=selected==null?'':String(selected)
    select.onchange=()=>change(options.find(o=>String(o.id)===select.value)?.id)
  }
  const noun=['Character','House','Farm','Pet'][card.kind]
  if(tokens.length>1)picker(controls,'Choose '+noun.toLowerCase()+' ID',tokens.map(id=>{
    const {status}=equipmentChoice(card,ctx,id)
    return {id,label:noun+' #'+id+(status?' · '+status:'')}
  }),token,id=>{
    token=id
    for(const key of Object.keys(choices))delete choices[key]
    if(ctx.detail)ctx.detail.selectedToken=id
    update()
  })
  else if(card.kind!==0)el(controls,'span','',noun+' #'+token)
  const line=el(controls,'div','book-choice')
  function update(){
    line.replaceChildren()
    if(token==null){
      button(line,'book-equip','Equip now',null).disabled=true
      return
    }
    const choice=equipmentChoice(card,ctx,token,choices)
    if(choice.status)el(line,'span','',choice.status)
    for(const {key,prompt,options} of choice.fields??[]){
      picker(line,prompt,options,choices[key],id=>{
        choices[key]=id
        if(key==='outgoing')delete choices.home
        update()
        line.querySelectorAll?.('select')[choice.fields.findIndex(f=>f.key===key)]?.focus({preventScroll:true})
      })
    }
    if(!choice.run){
      if(choice.fields?.length)button(line,'book-equip','Equip now',null).disabled=true
      return
    }
    const action=button(line,'book-equip',choice.label,async()=>{
      if(!action.isConnected||action.disabled)return
      action.disabled=true
      try{
        const current=equipmentChoice(card,ctx,token,choices)
        if(!current.run||current.label!==choice.label)throw Error('Selection changed')
        await current.run()
      }
      catch{if(action.isConnected)el(line,'span','','Refresh your collection and try again.')}
      finally{if(action.isConnected)action.disabled=false}
    })
  }
  update()
}

const copyKey=row=>String(row.id)+suffix(row.tokenId)

export function renderCardDetail(host,row,{onBack,owned,ctx}){
  const card=albumCard(row)
  const parent=ctx?.detail?.fromHome?home:groups.find(([key])=>key===row.collection)[1]
  const back=button(host,'book-back','‹  Back to '+parent,onBack)
  const detail=el(host,'div','book-detail')
  // Same escaped, non-interactive card face as the Genesis Draw reveal.
  const art=el(detail,'div','book-front')
  art.innerHTML=front(card)
  const info=el(detail,'section','book-info')
  const caption=el(info,'div','book-caption')
  el(caption,'span','',cardCaption(card))
  const label=el(caption,'span','book-status',owned?'Owned':'Locked')
  badge(label,owned)
  const title=el(info,'h3','',card.name)
  equipment(info,card,ctx,owned,label)
  if(owned&&ctx?.saleDetails&&((card.kind===0&&ctx.c?.Apparel)||(card.kind===1&&ctx.c?.Furniture)))
    button(info,'book-equip','Sale details',()=>ctx.saleDetails(card.kind===1?'house':'character',card.tokenId))
  const attrs=el(info,'dl','book-attrs')
  attrs.setAttribute('aria-label',card.name+' attributes')
  attrs.tabIndex=0
  const status=el(info,'span','book-loading','Loading attributes…')
  status.setAttribute('role','status')
  function list(traits){
    attrs.replaceChildren()
    const values=new Map([...traits,...petTraits(card.pet)])
    for(const [key,value] of tokenTraits(card.tokenId,values)){
      el(attrs,'dt','',key)
      const d=el(attrs,'dd')
      if(isColor(value)){
        const swatch=el(d,'span','book-swatch')
        swatch.style.backgroundColor=value
      }
      el(d,'span','',text(value))
    }
  }
  const initial=card.collection==='Wildlife'?appearance(card.traits):card.traits
  list([...new Map([...estateTraits(card.kind,card.id),...initial])])
  back.focus({preventScroll:true})
  let failed=false
  return albumTraits(card,()=>{failed=true},ctx).then(async traits=>{
    if(!info.isConnected)return
    list(traits)
    const name=card.kind===0&&new Map(traits).get('Character Name')
    if(name&&name!==card.name&&/^[A-Za-z0-9]{1,10}$/.test(name)){
      title.textContent=name
      attrs.setAttribute('aria-label',name+' attributes')
      art.innerHTML=front({...card,name})
    }
    if(editorPet(card,ctx)&&!failed){
      const {subscribeRules,ruleTraits}=await editorRules()
      if(!info.isConnected)return
      const stable=traits.slice(ruleTraits(Number(card.id),undefined,'en').length)
      status.textContent='Editor preview · Conditions are read only.'
      const update=()=>{
        if(!info.isConnected)return
        list([...ruleTraits(Number(card.id),undefined,'en'),...stable])
      }
      subscribeCard(update,subscribeRules,host.closest('dialog'))
    }
    else if(failed)status.textContent='Some attributes could not load. Reopen this card to retry.'
    else if(!traits.length)status.textContent='No attributes listed.'
    else if(ctx?.practice&&card.collection==='Farm'&&Number(card.id)===beerId)status.textContent='Practice recipe · No items transfer to your wallet.'
    else if(!ctx?.c)status.textContent=ctx?.practice?'Launch values · Practice does not unlock NFTs.':'Launch values · Connect your wallet for current game rules.'
    else status.remove()
  })
}

// The gallery has one active card. Release its listener on Back or Close.
let stopWatching
function subscribeCard(update,subscribe,panel){
  stopWatching?.()
  const unsubscribe=subscribe(topic=>{if(topic==='rules')update()})
  stopWatching=()=>{
    unsubscribe?.()
    panel?.removeEventListener('close',stopWatching)
    stopWatching=undefined
  }
  panel?.addEventListener('close',stopWatching,{once:true})
}
export function renderAlbum(host,ctx){
  stopWatching?.()
  const {rows:catalog,state,open,detail={}}=ctx
  const snapshot=ctx.practice||ctx.editorMode?undefined:state
  const rows=walletRows(catalog,snapshot)
  for(const row of rows)if(['Farm','Items'].includes(row.collection)&&albumOwns(row,snapshot))row.tokenId=BigInt(row.id)
  const key=copyKey
  const [collection]=pages.find(([key])=>key===detail.collection)??pages[0]
  const set=rows.filter(r=>r.collection===collection)
  const matches=set.filter(r=>String(r.id)===detail.id)
  const row=detail.copy!=null?matches.find(r=>key(r)===detail.copy):matches.length===1?matches[0]:undefined
  const panel=host.closest('dialog')
  if(row){
    const onBack=()=>open('album',{collection:detail.fromHome?home:collection,
      focus:detail.fromHome||key(row),scroll:detail.scroll})
    ctx.onBack?.(onBack)
    return renderCardDetail(host,row,{owned:row.tokenId!=null,onBack,ctx})
  }
  const owned=new Set(rows.filter(r=>r.tokenId!=null))
  const top=el(host,'div','book-top')
  const tabs=el(top,'nav','book-tabs')
  tabs.setAttribute('aria-label','Collections')
  for(const [key,title] of pages){
    const tab=button(tabs,'book-tab',title,()=>open('album',{collection:key}))
    tab.setAttribute('aria-pressed',String(collection===key))
    if(key===detail.collection&&detail.focus==null)tab.focus({preventScroll:true})
  }
  if(snapshot?.active){
    const score=el(top,'span','book-score',owned.size+' / '+rows.length)
    score.setAttribute('aria-label',owned.size+' of '+rows.length+' cards owned')
  }
  if(collection===home)return equipmentHome(host,ctx,rows,owned,panel)
  const grid=el(host,'div','book-grid')
  if(detail.fromHome&&detail.copy!=null){
    el(host,'p','book-hint','This copy is no longer available. Reopen the card to choose another.')
    button(host,'book-back','‹  Back to Equipment',()=>open('album',{collection:home,scroll:detail.scroll}))
  }
  let focus
  for(const asset of set){
    const has=owned.has(asset)
    const tile=button(grid,'book-tile '+(has?'owned':'locked'),null,()=>
      open('album',{collection,id:String(asset.id),copy:key(asset),scroll:panel?.scrollTop??0}))
    tile.setAttribute('aria-label',asset.name+suffix(asset.tokenId)+' · '+(has?'Owned':'Locked')+' · View details')
    const image=el(tile,'img')
    image.alt=''
    image.loading='lazy'
    image.src=asset.image
    badge(tile,has)
    el(tile,'span','book-name',asset.name+suffix(asset.tokenId))
    if(key(asset)===detail.focus)focus=tile
  }
  if(focus){
    if(panel)panel.scrollTop=detail.scroll??0
    focus.focus({preventScroll:true})
  }
}
