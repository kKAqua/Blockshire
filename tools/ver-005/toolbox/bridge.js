// Shared source of truth for the three QA-002 tools. Static Pages has no write API.
// IndexedDB serializes comparisons and updates across tabs. The channel only carries
// invalidations, never credentials, wallet state, image bytes or executable content.
;(() => {
  'use strict'
  const script = document.currentScript
  const root = new URL('.', script.src)
  const tool = script.dataset.tool || 'home'
  const release='ver-005-dev'
  const legacy=script.dataset.legacy==='true'
  const dbName = 'blockshire:qa002:toolbox:v1'
  const url = path => new URL(path,root).href
  const clone = v => v == null ? v : structuredClone(v)
  const assets = new Map(), rows = new Map(), listeners = new Set()
  const source = (item) => ({
    ...item, image:url(item.image), ...(item.sheet ? {sheet:url(item.sheet)} : {}),
    assets:Object.fromEntries(Object.entries(item.assets||{}).map(([k,v])=>[k,url(v)]))
  })
  // Preserve historical Ver. 003 packages. The current game mints a distinct
  // ERC-721 for every house and farm, including subsequent copies of a design.
  function currentProperty(a) {
    if(legacy||!['Houses','Farms'].includes(a?.collection))return a
    const attributes=a.metadata.attributes.map(t=>t.trait_type==='Standard'?{...t,value:'ERC-721'}:t)
    return {...a,standard:'ERC-721',metadata:{...a.metadata,attributes}}
  }
  for(const item of window.BS_CATALOG) {
    if(assets.has(item.key)||item.key!==[item.collection,item.generation,item.id].join('/'))throw Error('Invalid catalog key')
    assets.set(item.key,source(currentProperty(item)))
  }
  // Ver. 004 brewed products are peer-traded. Keep the original 27 pools and
  // the older releases' catalogue untouched.
  const beerKey='Farm/1/6100'
  if(!legacy&&!assets.has(beerKey)){
    const image='../ver-004/ops/art/ver-004/nft/items/6100.svg'
    const attributes=[['Generation','Genesis'],['Generation ID',1],['Design ID','6100'],
      ['Category','Product'],['Variant','100'],['Standard','ERC-1155'],['Mint route','Brew'],
      ['Ingredient','Wheat'],['Location','Tavern']].map(([trait_type,value])=>({trait_type,value}))
    assets.set(beerKey,source({key:beerKey,collection:'Farm',generation:1,id:6100,name:'Wheat Beer',
      nameZh:'小麦啤酒',standard:'ERC-1155',revision:1,image,assets:{},
      metadata:{name:'Wheat Beer',description:'A stackable drink brewed from wheat at the BlockShire tavern. Trade it with other players or drink it to recover.',
        image:'https://kkaqua.github.io/Blockshire/ver-004/ops/art/ver-004/nft/items/6100.svg',attributes}}))
  }
  // A published asset and a saved operating plan have independent revisions.
  const identity = ['Generation','Generation ID','Design ID','Category','Variant','Standard']
  const traitId = value=>String(value).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
  const protectedKeys=new Set(identity.map(traitId))
  const effectLabels=new Set(['Growth','First watering','Fertilizing','Coastal growth','Taming','Pet amplifier','Tropical growth','Lucky harvest','Encounter','Night growth','Flower growth','Wear reduction','Cold growth','Plains growth','Highlands growth'].map(traitId))
  const isTalent = name=>{
    const k=traitId(name)
    return effectLabels.has(k)||/^(effect|effects|condition|conditions|bonus|bonuses|talent|talents|talenteffect|天赋|天赋效果|效果|加成|加成数值|触发条件)$|bps$/.test(k)
  }
  const reserved = name=>protectedKeys.has(traitId(name))||isTalent(name)
  const designTraits = a=>(a?.metadata?.attributes||[]).filter(t=>!reserved(t.trait_type))
  const managed = a=>['GenesisCharacters','Houses','Farms','Wildlife'].includes(a?.collection)
  function talent(key){
    const seed=assets.get(key),draft=read('admin')?.assets?.[key]
    if(seed?.collection==='Wildlife'){
      let preview
      try{preview=JSON.parse(localStorage.getItem('blockshire:pet-design:2'))?.[seed.id]}catch{}
      if(preview)return {source:'Dashboard',saved:true,list:preview.talents,condition:'While equipped'}
    }
    const rows=draft?.attributes||seed?.metadata?.attributes||[]
    const get=k=>rows.find(t=>t.trait_type===k)?.value
    // Probability and price fields can use bps too. Only known effects are talents.
    const named=rows.filter(t=>t.trait_type.endsWith(' (bps)')&&effectLabels.has(traitId(t.trait_type.slice(0,-6)))&&Number(t.value)>0)
    const first=get('Effect')
    const list=!managed(seed)?[]:named.length?named.map(t=>({name:t.trait_type.slice(0,-6),bps:Number(t.value)})):
      first&&effectLabels.has(traitId(first))&&Number(get('Bonus (bps)'))>0?[{name:first,bps:Number(get('Bonus (bps)'))}]:[]
    return {source:draft?'Dashboard':'Preset',saved:!!draft,list,condition:list.length===1?String(get('Condition')||'').replace('while held','while equipped'):''}
  }
  // Older assets and drafts can predate the split. Keep the historic square
  // artwork as the source until a Studio recipe supplies its own source.
  function houseView(a){
    a=currentProperty(a)
    if(a?.collection==='Wildlife'){
      const name=assets.get(a.key)?.name||a.name
      const meta=a.metadata
      const description=!meta.description||/\p{Script=Han}/u.test(meta.description)
        ?name+' is a companion from the '+['Emerald Plains','Sunshore Coast','Frostpeak Highlands'][Math.floor((a.id-1)/5)]+' in BlockShire.':meta.description
      const attributes=meta.attributes.filter(t=>t.trait_type!=='Species')
      attributes.unshift({trait_type:'Species',value:name})
      return {...a,metadata:{...meta,description,attributes}}
    }
    if(a?.collection!=='Houses')return a
    const attributes=a.metadata.attributes.filter(t=>!isTalent(t.trait_type))
    if(a.generation===1 && a.id>=0 && a.id<3){
      for(const [trait_type,value] of [['Rooms',[1,3,5][a.id]],['Floors',[1,2,3][a.id]]])
        if(!attributes.some(t=>t.trait_type===trait_type))attributes.push({trait_type,value})
    }
    return {...a,metadata:{...a.metadata,attributes},assets:{source:a.image,...a.assets}}
  }
  function houseCheck(item,seed){
    const a=item.metadata?.attributes
    if(!Array.isArray(a)||a.some(t=>!t||typeof t.trait_type!=='string'||isTalent(t.trait_type)))
      throw Error('Only Dashboard can change talents.')
    for(const k of identity){
      if(a.find(t=>t.trait_type===k)?.value!==seed.metadata.attributes.find(t=>t.trait_type===k)?.value)
        throw Error('House identity does not match.')
    }
    const names=a.map(t=>traitId(t.trait_type))
    if(names.includes('')||new Set(names).size!==names.length)throw Error('Enter unique attribute names.')
    if(!item.composition?.layers?.length||!item.assets?.source||!item.composition.layers.every(l=>Object.hasOwn(item.assets,l.id)))
      throw Error('Missing house artwork or layers.')
  }
  const rowKey = (topic,key) => (topic==='economy'?'economy:ver-005:vitality-48':topic) + (key ? ':'+key : '')
  const getRow = (topic,key) => rows.get(rowKey(topic,key))
  const current = key => houseView(getRow('final', key)?.value.at(-1) ?? assets.get(key))
  const history = key => [...(getRow('final',key)?.value || [])].reverse().concat(assets.has(key)?[assets.get(key)]:[]).map(houseView)
  // Keep legacy deployments isolated. Only current consumers see the RC7 projection.
  // An operating preview is separate from both a signed round and a Genesis draft.
  const breedPrices=[45,165,105,95,55,125,145,185,155,200,240]
  const farmKeys=[...Array.from({length:16},(_,i)=>3000+i),...breedPrices.map((_,i)=>5000+i)]
  const operatingDefaults=()=>({
    schema:1,release,savedAt:0,starterCounts:[6,4,3],renameFee:100,
    cultivation:{tiers:[[250,5],[500,10],[1200,15],[1800,20],[2500,25],[3400,30],[4500,40],[6000,55]],life:100,price:120},
    cropCare:[0,0,0,0,0,0,0,1,1,1,1,1,4,4,6,0].map(tags=>[2500,5000,7500,tags]),
    regrowth:Array.from({length:16},(_,i)=>[6,12,13].includes(i)?[2,12500]:[1,10000]),
    lifespans:Object.fromEntries(farmKeys.map(id=>[id,id<5000?864000:6048000])),
    animalCare:breedPrices.map(()=>[9000,18000,540000,1296000,48]),
    animalTerms:breedPrices.map(()=>({rates:[5000,3500,2000,500],units:1,budget:120})),
    animalCategoryBudget:120,voucherPrices:[...breedPrices],ranchPrices:[...breedPrices],feederPrice:80
  })
  const positive=(v,min=1,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max
  const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
  const list=(o,n)=>Array.isArray(o)&&o.length===n&&Object.keys(o).length===n&&Array.from(o).every(v=>v!=null)
  function validOperating(v){
    const keys=Object.keys(operatingDefaults())
    if(v?.cropRules!==undefined){
      keys.push('cropRules')
      if(!list(v.cropRules,16)||!v.cropRules.every(r=>{
        if(!shape(r,['baseBlocks','seedCost','buyback','units','plains','coast','highlands','water'])||
           !positive(r.baseBlocks,1,0xffffffff)||!positive(r.seedCost,5,65535)||!positive(r.buyback,1,65535)||
           !positive(r.units,1,255)||!positive(r.water,1,3))return false
        const factors=[r.plains,r.coast,r.highlands]
        return factors.some(Boolean)&&factors.every(f=>positive(f,0,255)&&(!f||positive(Math.ceil(r.baseBlocks*f/10),900,324000)))
      }))return false
    }
    if(v?.production!==undefined){
      keys.push('production')
      const p=v.production
      const rates=a=>list(a,7)&&a.every((pair,i)=>list(pair,2)&&positive(pair[0],0,i===6?10000:30000)&&positive(pair[1],0,i===6?0:10000))
      if(!shape(p,['block','day','elapsed','revision','current','next'])||!(p.block===null||positive(p.block,0))||
        !positive(p.day,0)||!positive(p.elapsed,0,899)||typeof p.revision!=='string'||
        !/^(0|[1-9][0-9]{0,19})$/.test(p.revision)||BigInt(p.revision)>=2n**64n||!rates(p.current)||!rates(p.next))return false
    }
    if(v?.cultivation===undefined)keys.splice(keys.indexOf('cultivation'),1)
    else{
      const land=v.cultivation
      if(!shape(land,['tiers','life','price'])||!positive(land.life,55,10000)||
        !positive(land.price,1,Math.floor(Number.MAX_SAFE_INTEGER/100))||!list(land.tiers,8)||
        !land.tiers.every(x=>list(x,2)&&positive(x[0],1,1000000)&&positive(x[1],1,land.life)))return false
    }
    if(v?.renameFee===undefined)keys.splice(keys.indexOf('renameFee'),1)
    else if(!positive(v.renameFee,0,10000))return false
    if(v?.starterCounts===undefined)keys.splice(keys.indexOf('starterCounts'),1)
    else if(!list(v.starterCounts,3)||!v.starterCounts.every(n=>positive(n,0,12)))return false
    if(v?.cropCare===undefined)keys.splice(keys.indexOf('cropCare'),1)
    else if(!list(v.cropCare,16)||!v.cropCare.every(row=>list(row,4)&&positive(row[0],1,9998)&&
      positive(row[1],row[0]+1,9999)&&positive(row[2],row[1]+1,10000)&&positive(row[3],0,7)))return false
    if(v?.regrowth===undefined)keys.splice(keys.indexOf('regrowth'),1)
    else if(!list(v.regrowth,16)||!v.regrowth.every(x=>list(x,2)&&positive(x[0],1,8)&&positive(x[1],5000,20000)))return false
    if(!shape(v,keys)||v.schema!==1||v.release!==release||
      !positive(v.savedAt,1,8640000000000000)||!positive(v.feederPrice,1,65535)||!positive(v.animalCategoryBudget,0)||
      !shape(v.lifespans,farmKeys)||!farmKeys.every(id=>positive(v.lifespans[id],1,31536000)))return false
    if(!['animalCare','animalTerms','ranchPrices','voucherPrices'].every(k=>list(v[k],11)))return false
    return breedPrices.every((_,i)=>{
      const c=v.animalCare[i],t=v.animalTerms[i]
      return positive(v.ranchPrices[i],5,65535)&&positive(v.voucherPrices[i])&&
        list(c,5)&&positive(c[4],1,144)&&c.slice(0,4).every((n,j)=>positive(n,1,31536000)&&(!j||n>c[j-1]))&&
        shape(t,['rates','units','budget'])&&positive(t.units,0,65535)&&positive(t.budget,0,4294967295)&&
        list(t.rates,4)&&t.rates.every((n,j)=>positive(n,0,10000)&&(!j||n<t.rates[j-1]))
    })
  }
  // Map metadata and equipment caps are independent of mint quantities and wallet holdings.
  function validFarms(v){
    if(!shape(v,['limit','perType','types'])||!positive(v.limit,1,8)||!positive(v.perType,1,v.limit)||
      !Array.isArray(v.types)||v.types.length<3||!list(v.types,v.types.length))return false
    const ids=new Set()
    return v.types.every((r,i)=>{
      if(!shape(r,['id','name','region','x','y'])||!positive(r.id,0,0xffffffff)||ids.has(r.id)||
        !positive(r.region,0,2)||typeof r.name!=='string'||!r.name.trim()||r.name.length>64||
        (i<3&&(r.id!==i||r.region!==i))||!positive(r.x,70,1466)||!positive(r.y,90,934))return false
      ids.add(r.id)
      return true
    })
  }
  // The bridge validates records before exposing them in any of the tools,
  // including when there is no preview UI loaded in the current page.
  function validVitality(v){
    return list(v,48)&&v.every((n,i)=>
      i===42||i===47?positive(n,1,86400):i===43||i===44?positive(n,1,365):i<2?positive(n,10,1000):i<4?positive(n,1,86400):
      i<7?positive(n,1000,50000):i<11?positive(n,1,1000):
      i===11?positive(n,0,5000):i===13||i===14?positive(n,10000,50000):i<21||i===40||i===45?positive(n,0,10000):i===21?positive(n,0,20000):positive(n,0,1000))&&
      v[9]<=v[8]&&v[8]<v[7]&&v[7]<=v[0]&&v[10]<=v[1]&&v[13]<=v[14]&&v[41]<=v[1]&&v[46]<=v[1]
  }
  // Each entry previews one pool in isolation, using the same global budget.
  function validEconomy(v){
    if(v?.target!=null&&!positive(v.target,1,65535))return false
    if(v?.demandRules!==undefined&&(!list(v.demandRules,2)||!v.demandRules.every((n,i)=>positive(n,0,i?1000:5000))))return false
    if(v?.kitchen!==undefined&&(!list(v.kitchen,4)||!v.kitchen.every((v,i)=>positive(v,i===1||i===2?1:0,i?100:1000))))return false
    if(v?.budget!==undefined&&(!list(v.budget,3)||!v.budget.every(n=>positive(n,0,10000))||v.budget.reduce((a,b)=>a+b)!==10000))return false
    if(v?.menu!==undefined&&(!list(v.menu,5)||!v.menu.every(row=>list(row,4)&&
      list(row[0],4)&&row[0].some(Boolean)&&row[0].every(n=>positive(n,0,20))&&
      list(row[1],4)&&row[1].some(Boolean)&&row[1].every((n,i)=>positive(n,0,[5000,5000,1000,3000][i]))&&
      positive(row[2],60,86400)&&positive(row[3],0,5000))))return false
    if(v?.seasonRules!==undefined&&(!shape(v.seasonRules,Array.from({length:27},(_,i)=>String(i<16?4000+i:5984+i)))||
      !Object.values(v.seasonRules).every(row=>list(row,5)&&row.every((n,i)=>i===4?positive(n,0,500):positive(n,8000,13000)))))return false
    if(v?.vitality!==undefined&&!validVitality(v.vitality))return false
    if(v?.beer!==undefined&&(!list(v.beer,4)||!v.beer.every((n,i)=>positive(n,i===0?1:0,[100,1000,1000,86400][i]))||
       !(v.beer[1]||v.beer[2])))return false
    const additions=['budget','menu','seasonRules','vitality','beer','demandRules'].filter(k=>v?.[k]!==undefined)
    if(!shape(v,[...additions,'schema','cap','supply','rateBps','activityBps',...(v?.target===undefined?[]:['target']),...(v?.kitchen===undefined?[]:['kitchen']),'cpiBps','dayLimit','taxBps','p2pBps','income','shares','pools'])||
      v.schema!==1||!positive(v.cap)||!positive(v.supply,0,v.cap)||!positive(v.dayLimit,0,v.cap)||
      !positive(v.income,0,v.supply)||!positive(v.cpiBps,0)||!positive(v.rateBps,0,10000)||
      !positive(v.activityBps,0,10000)||!positive(v.taxBps,0,9999)||!positive(v.p2pBps,0,9999)||
      !list(v.shares,5)||!v.shares.every(n=>positive(n,0,10000))||v.shares.reduce((a,b)=>a+b)!==10000||
      !v.pools||typeof v.pools!=='object'||Array.isArray(v.pools))return false
    return Object.entries(v.pools).every(([key,pool])=>assets.has(key)&&
      /^Farm\/1\/(?:400[0-9]|401[0-5]|600[0-9]|6010)$/.test(key)&&
      shape(pool,['stock','reserve'])&&positive(pool.stock)&&positive(pool.reserve,1,v.supply-v.income))
  }
  function validDraw(v){
    const weights=(w,min)=>list(w,3)&&w.every(x=>typeof x==='string'&&/^\d{1,20}$/.test(x)&&BigInt(x)>=BigInt(min)&&BigInt(x)<(1n<<64n))
    if(!shape(v,['id','category','currency','price','supply','sold','pending','open','weights','available','starterWeights'])||
      !positive(v.id)||!positive(v.category,1,2)||!positive(v.supply,1,39)||!positive(v.sold,0,v.supply)||
      !positive(v.pending,0,v.sold)||typeof v.open!=='boolean'||(v.open&&v.sold===v.supply)||
      !weights(v.weights,0)||!v.weights.some(x=>BigInt(x)>0n)||!list(v.starterWeights,2)||!v.starterWeights.every(w=>weights(w,1))||
      !list(v.available,3)||!v.available.every((x,i)=>positive(x,0,v.category===1?[24,12,3][i]:13))||
      typeof v.price!=='string'||!(Number(v.price)>0))return false
    return v.currency==='SEED'?/^\d{1,6}$/.test(v.price)&&Number(v.price)<=160000:
      v.currency==='USDC'&&/^\d{1,4}(?:\.\d{1,6})?$/.test(v.price)&&Number(v.price)<=1000
  }
  const shopId=key=>/^[1-9][0-9]{0,3}$/.test(key)&&(Number(key)<=355||Number(key)>=1001&&Number(key)<=1255)
  const validOffer=v=>shape(v,['price','cap','sold','active'])&&positive(v.price,1,240000)&&
    positive(v.cap,1,4294967295)&&positive(v.sold,0,v.cap)&&typeof v.active==='boolean'
  const read = (topic,key) => {
    if(topic==='boutique'){
      const v=getRow(topic,key)?.value
      return !legacy&&shopId(key)&&validOffer(v)?v:null
    }
    if(topic==='economy'){
      // Keep old previews intact on disk. Only a reviewed save may replace them.
      const stored=getRow(topic)?.value,v=stored?.vitality
      const value=list(v,40)&&positive(v[1],10,1000)?
        {...stored,vitality:[...v,50,Math.min(20,v[1])]}:stored
      return !legacy&&!key&&validEconomy(value)?value:null
    }
    if(topic==='draw'){
      const value=getRow(topic)?.value
      return !legacy&&!key&&validDraw(value)?value:null
    }
    if(topic==='farms'){
      const value=getRow(topic)?.value
      return !legacy&&!key&&validFarms(value)?value:null
    }
    if(topic==='operating'){
      const stored=getRow(topic,key)?.value
      // Retire the obsolete payment field on read. Preserve the rest of an older preview.
      let value=stored
      if(stored&&Object.hasOwn(stored,'starterGrant')){
        value={...stored}
        delete value.starterGrant
      }
      return !legacy&&key===release&&validOperating(value)?value:null
    }
    if (topic==='admin'&&!key&&!legacy) {
      const current=getRow('admin',release)?.value
      if(current?.schema===1 && current.assets) return current
    }
    if(topic==='draft'&&!legacy){
      const v=getRow(topic,key)?.value
      if(v?.item)return {...v,item:currentProperty(v.item)}
    }
    return getRow(topic,key)?.value ?? null
  }
  function stats(){
    const plan=getRow('admin',release)?.value?.assets||{}, editor=read('editor')
    let finals=0,drafts=0,linked=0,covered=0,stale=0
    for(const key of assets.keys()){
      const final=read('final',key)?.at(-1)
      if(final)finals++
      if(read('draft',key))drafts++
      if(Array.isArray(editor?.usage?.[key])&&editor.usage[key].length)linked++
      if(plan[key]){
        covered++
        if(plan[key].revision!==(final||assets.get(key)).revision)stale++
      }
    }
    return {total:assets.size,finals,drafts,linked,covered,stale,
      scenes:Number.isSafeInteger(editor?.sceneCount)?editor.sceneCount:null}
  }
  let selected = new URL(location.href).searchParams.get('asset')
  if (!assets.has(selected)) selected = ''
  let db,channel,renderBar = () => {}, unavailable = false
  const badge = {unlocks:'Dashboard · 解锁目录',boutique:'Dashboard · 服装与家具',economy:'Dashboard · 经济试算',draw:'Dashboard · 创世抽卡',farms:'Dashboard · 农场',operating:'Dashboard · 农牧参数',final:'NFT Studio', draft:'Studio 草稿', admin:'Dashboard', editor:'Editor'}
  function announce(row,remote){
    const {key,topic,at,seq} = row
    renderBar()
    for(const fn of listeners) {
      try {Promise.resolve(fn({key,topic,at,seq,remote})).catch(console.error)}
      catch(e){console.error(e)}
    }
  }
  function apply(incoming,remote,quiet=false) {
    const changed=[]
    for(const r of incoming) {
      if(!r || (r.topic==='economy'&&r.id!==rowKey('economy')) || r.seq <= (rows.get(r.id)?.seq||0))continue
      rows.set(r.id,r)
      changed.push(r)
    }
    if(!quiet) for(const row of changed)announce(row,remote)
  }
  function refresh(ids,quiet=false){
    if(!db)return Promise.resolve()
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('records','readonly'), s=tx.objectStore('records')
      const queries=ids ? ids.map(id=>s.get(id)) : [s.getAll()]
      tx.oncomplete=()=>{apply(queries.flatMap(q=>q.result),true,quiet);resolve()}
      tx.onabort=()=>reject(tx.error)
    })
  }
  const reload = ids => refresh(ids).catch(e=>{console.error(e);unavailable=true;renderBar()})
  async function start(){
    try {
      db=await new Promise((resolve,reject)=>{
        const op=indexedDB.open(dbName,1)
        op.onupgradeneeded=()=>op.result.createObjectStore('records',{keyPath:'id'})
        op.onsuccess=()=>resolve(op.result)
        op.onerror=()=>reject(op.error)
        op.onblocked=()=>reject(Error('Close older toolbox tabs to upgrade'))
      })
      db.onversionchange=()=>{db.close();db=null;unavailable=true;renderBar()}
      try {
        channel=new BroadcastChannel(dbName)
        channel.onmessage=event=>{if(Array.isArray(event.data))reload(event.data)}
      } catch{}
      addEventListener('storage',e=>{if(e.key===dbName&&!channel)reload()})
      addEventListener('pageshow',e=>{if(e.persisted)reload()})
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)reload()})
      await refresh(null,true)
    } catch(e) {
      unavailable=true
      console.warn('Local storage unavailable, toolbox in read-only mode',e)
    }
    renderBar()
  }
  const artwork = assets.has('Wildlife/1/1') && typeof Image==='function'
    ? import(url('pet-release.mjs?v=studio8')).then(m=>m.install(assets,selected,tool))
      .catch(e=>console.warn('Pet artwork unavailable. Using the original catalog.',e))
    : Promise.resolve()
  const ready = Promise.all([start(),artwork]).then(()=>{renderBar()})
  async function write(topic,key,value,baseRevision,draftVersion){
    await ready
    if(unavailable||!db)throw Error('请允许浏览器使用本机存储再保存')
    if(topic==='admin'&&tool!=='admin')throw Error('Save operating settings in Dashboard.')
    const final = topic==='final'
    const id = rowKey(topic,key)
    if((final||topic==='draft')&&!assets.has(key))throw Error('Unknown NFT')
    const changed = await new Promise((resolve,reject)=>{
      const tx=db.transaction('records','readwrite'), store=tx.objectStore('records')
      const prior=store.get(id), draft=final?store.get(rowKey('draft',key)):null
      let error, updates=[]
      tx.oncomplete=()=>resolve(updates)
      tx.onabort=()=>reject(error||tx.error||Error('Save failed'))
      const put=(topic,old,value)=>{
        const row={topic,key,id:rowKey(topic,key),value,at:Date.now(),seq:(old?.seq||0)+1}
        store.put(row)
        updates.push(row)
      }
      ;(draft||prior).onsuccess=()=>{
        try {
          const old=prior.result
          if(final){
            if(draftVersion!=null&&draftVersion!==(draft.result?.seq||0))throw Object.assign(Error('另一页更新了草稿，请先重新核对。'),{status:409})
            const seed=assets.get(key), previous=old?.value.at(-1)||seed
            if(previous.revision!==baseRevision)throw Object.assign(Error('A newer revision is available. Reload it before finalizing.'),{status:409})
            if(!value.name?.trim() || !value.image || !Array.isArray(value.metadata?.attributes) ||
               ['collection','generation','id','standard'].some(f=>value[f]!==seed[f]) ||
               (seed.sheet&&(!value.sheet||!value.motion?.clips||!value.recipe||!value.rawMotion)))throw Error('Incomplete NFT package')
            if(seed.collection==='Houses')houseCheck(value,seed)
            if(seed.collection==='Wildlife'){
              const rows=value.metadata.attributes
              if(!['front','side','back'].every(k=>value.assets?.[k]))throw Error('All three pet views are required.')
              if(rows.some(t=>isTalent(t.trait_type)))throw Error('Only Dashboard can change talents.')
              for(const k of identity){
                if(rows.find(t=>t.trait_type===k)?.value!==seed.metadata.attributes.find(t=>t.trait_type===k)?.value)
                  throw Error('Pet identity does not match.')
              }
            }
            const entry={...value,revision:baseRevision+1,updatedAt:Date.now()}
            put(topic,old,[...(old?.value||[]),entry])
            if(draft.result?.value)put('draft',draft.result,null)
          } else {
            if(baseRevision!=null&&baseRevision!==(old?.seq||0))throw Object.assign(Error('另一页已更新，请先载入最新版本。'),{status:409})
            put(topic,old,value)
          }
        } catch(e) {error=e;tx.abort()}
      }
    })
    apply(changed,false)
    const ids=changed.map(x=>x.id)
    try{channel?.postMessage(ids)}catch{}
    try{localStorage.setItem(dbName,Date.now()+':'+Math.random())}catch{}
    return clone(final?changed[0].value.at(-1):changed[0].value)
  }
  function link(target,key=selected){
    const page={home:'./',studio:key&&!/^(GenesisCharacters|Houses|Wildlife)\//.test(key)?'assets/':'studio/',assets:'assets/',editor:'../editor/',admin:'../ver-005/'}[target]
    const u=new URL(page,root)
    if(key&&target!=='home'&&assets.has(key))u.searchParams.set('asset',key)
    if(target==='editor')u.searchParams.set('version','005')
    if(!legacy&&key===beerKey&&['editor','admin'].includes(target)){
      u.searchParams.set('beer','1')
      if(target==='admin')u.hash='treasury'
      else u.searchParams.set('view','play')
    }
    if(target==='editor'&&key?.startsWith('Wildlife/')&&assets.has(key)){
      u.searchParams.set('version','005')
      u.searchParams.set('view','encounters')
    }
    return u.href
  }
  const activity=()=>[...rows.values()].filter(r=>r.value).sort((a,b)=>b.at-a.at).map(({topic,key,at,seq})=>({topic,key,at,seq}))
  const api=window.BS=Object.freeze({
    ready, link, activity, stats, talent, isTalent, reserved, designTraits, traitId,
    get writable(){return !!db&&!unavailable},
    get selected(){return selected},
    select(key){selected=assets.has(key)?key:'';renderBar()},
    list:()=>clone([...assets.keys()].map(current)),
    get:key=>clone(current(key)),seed:key=>clone(assets.get(key)),history:key=>clone(history(key)),
    read:(topic,key)=>clone(read(topic,key)),version:(topic,key)=>getRow(topic,key)?.seq||0,
    operatingDefaults,
    saveBoutique(key,value,expected){
      if(legacy||tool!=='admin'||script.dataset.round!==release||typeof key!=='string'||!shopId(key)||
        !positive(expected,0)||!validOffer(value))throw Error('请在 Ver. 005 Dashboard 核对上架商品和销售上限')
      return write('boutique',key,clone(value),expected)
    },
    saveEconomy(value,expected){
      if(legacy||tool!=='admin'||script.dataset.round!==release||!positive(expected,0)||!validEconomy(value))
        throw Error('请在 Ver. 005 Dashboard 核对人物状态、试算余额、酒馆配方、交易税率和预算')
      return write('economy','',clone(value),expected)
    },
    saveDraw(value,expected){
      if(legacy||tool!=='admin'||script.dataset.round!==release||!positive(expected,0)||!validDraw(value))
        throw Error('请在 Ver. 005 Dashboard 核对抽卡批次和供应量')
      return write('draw','',clone(value),expected)
    },
    saveFarms(value,expected){
      if(legacy||tool!=='admin'||script.dataset.round!==release||!positive(expected,0)||!validFarms(value))
        throw Error('请在 Ver. 005 Dashboard 核对农场装配上限和地图设置')
      return write('farms','',clone(value),expected)
    },
    saveUnlocks(value,expected){
      if(tool!=='admin'||legacy||script.dataset.round!==release||value?.round!==release||
         !Number.isSafeInteger(expected)||expected<0||!Number.isSafeInteger(value.block)||value.block<1||
         !/^0x[0-9a-fA-F]{40}$/.test(value.catalog)||!Array.isArray(value.rows)||value.rows.length<3||
         value.rows.some((x,i)=>x.id!==i+1||!x.title||!/^[a-z0-9-]{1,32}$/.test(x.key)||
           ![0,1,2].includes(x.kind)||![0,1].includes(x.scope)||typeof x.open!=='boolean'||
           !/^[0-9]{1,21}([.][0-9]{1,18})?$/.test(x.price)||!Number.isSafeInteger(x.revision)||x.revision<1))
        throw Error('请先在 Ver. 005 Dashboard 重新读取解锁目录。')
      return write('unlocks',release,clone(value),expected)
    },
    saveOperating(value,expected){
      if(legacy||tool!=='admin'||script.dataset.round!==release||!positive(expected,0)||!validOperating(value))
        throw Error('请在 Ver. 005 Dashboard 核对农牧数据并重新同步')
      return write('operating',release,clone(value),expected)
    },
    savePlan(value,expected){
      if(tool!=='admin'||script.dataset.round!==release||value?.schema!==1||!value.assets)
        throw Error('请从当前版本的管理台保存部署草稿')
      return write('admin',release,clone(value),expected)
    },
    save(topic,value,key='',expected){
      if(!['editor','admin','draft'].includes(topic)||topic!=='draft'&&key)throw Error('Invalid record')
      return write(topic,key,clone(value),expected)
    },
    finalize:(item,baseRevision,draftVersion)=>write('final',item.key,clone(item),baseRevision,draftVersion),
    on(handler){listeners.add(handler);return ()=>listeners.delete(handler)}
  })
  if(!legacy && typeof customElements!=='undefined' &&
     (tool==='assets'||tool==='studio'||tool==='editor'||(tool==='admin'&&script.dataset.round===release))){
    const moduleURL=new URL('economy-ui.mjs',root)
    moduleURL.search=new URL(script.src).search
    import(moduleURL.href).catch(e=>console.warn('SEED preview unavailable',e))
  }
  function mount(){
    if(document.getElementById('bs-toolbar'))return
    const host=document.createElement('div')
    host.id='bs-toolbar'
    const shadow=host.attachShadow({mode:'open'})
    shadow.innerHTML=`<style>
      :host{display:block;position:fixed;z-index:2147480000;inset:0 0 auto;box-sizing:border-box;height:44px;color:#e3ebf3;background:#101727;border-bottom:1px solid #313c51;font:13px/1.25 system-ui,sans-serif;text-align:left;letter-spacing:normal}
      *{box-sizing:border-box}nav,a,button{display:flex;align-items:center}nav{height:100%;gap:5px;padding:0 clamp(9px,1.6vw,28px)}a,button{color:#b9c5d8;font:inherit;text-decoration:none;cursor:pointer;background:none;border:0;border-radius:5px;height:32px;padding:0 12px;gap:7px;white-space:nowrap}
      [aria-current],a:hover,button:hover{background:#26344a;color:#fff}a:focus-visible,button:focus-visible{outline:2px solid #a1eabc}
      a:first-child{font-weight:750;color:white;padding:0 10px 0 2px}img{width:24px;height:24px;image-rendering:pixelated}
      nav>i{background:#354255;width:1px;height:17px;margin:0 9px 0 0}button{margin-left:auto;color:#a5c8bf;font-size:12px}
      button:before{content:'';width:7px;height:7px;background:#71dba2;box-shadow:0 0 0 3px #71dba216;border-radius:50%}
      button[data-bad]:before{background:#ffbb7d}small{font-size:12px;color:#acbbd2;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:23vw;padding-left:9px}
      aside{position:absolute;top:47px;right:12px;width:min(348px,94vw);background:#162034;border:1px solid #3a4860;border-radius:10px;padding:16px;box-shadow:0 16px 46px #0006}p{color:#b7c7df;line-height:1.7;margin:8px 0}aside a{padding:0;color:#9ce0b6}
      @media(max-width:810px){small,nav>i,a:first-child span{display:none}nav{gap:2px}a,button{padding:0 7px}}
      @media(max-width:540px){nav{font-size:11px;padding:0 4px}a,button{padding:0 5px}button span,a:first-child span{display:none}img{width:20px;height:20px}nav a:first-child{padding:0 3px}}
    </style><nav aria-label="BlockShire"><a data-id="home" target="_top" title="工具箱"><img alt="BlockShire"><span>BlockShire</span></a><i></i>
    <a data-id="studio" target="_top">NFT Studio</a><a data-id="editor" target="_top">Editor</a><a data-id="admin" target="_top">Dashboard</a><a data-id="assets" target="_top">资产库</a>
    <small></small><button aria-label="同步状态" aria-expanded="false"><span>本机同步</span></button></nav>
    <aside hidden><b>本机同步</b><p></p><div></div><a data-id="home" target="_top">打开工具箱 ↗</a></aside>`
    const q=s=>shadow.querySelector(s),btn=q('button'),panel=q('aside')
    q('img').src=url('sprout.svg')
    const close=()=>{panel.hidden=true;btn.setAttribute('aria-expanded','false')}
    btn.onclick=()=>{if(!panel.hidden)return close();panel.hidden=false;btn.setAttribute('aria-expanded','true');renderBar()}
    document.addEventListener('pointerdown',e=>{if(!e.composedPath().includes(host))close()})
    document.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
    renderBar=()=>{
      for(const a of shadow.querySelectorAll('[data-id]')){
        a.href=link(a.dataset.id)
        if(a.dataset.id===tool)a.setAttribute('aria-current','page')
      }
      const item=current(selected), top=activity()[0]
      q('small').textContent=item?item.name+'  ·  #'+item.id+'  ·  v'+item.revision:''
      btn.toggleAttribute('data-bad',unavailable)
      q('button span').textContent=unavailable?'只读':top?'已同步 · '+badge[top.topic]:'本机同步'
      q('aside b').textContent=unavailable?'无法写入本机存储':'同一浏览器 · 本机同步'
      q('p').textContent=unavailable?'请允许此站点使用本机存储后刷新。':'三个工具共享当前浏览器的本地数据。清除网站数据会移除本地修改。定稿和保存均不会提交链上交易。'
      const count=stats()
      q('p').textContent+=' '+count.total+' 款 · 本机定稿 '+count.finals+' · 素材草稿 '+count.drafts+' · 场景引用 '+count.linked+' 款 · 005 配置 '+count.covered+' 款 · 待复核 '+count.stale+' 款'
      q('aside div').textContent=top?[badge[top.topic],current(top.key)?.name,new Date(top.at).toLocaleString()].filter(Boolean).join(' · '):'当前使用仓库定稿'
    }
    document.body.append(host);renderBar()
  }
  if(!legacy&&(tool==='editor'||tool==='studio')){
    const attach=()=>{
      if(!document.querySelector?.(tool==='editor'?'#routes':'.studioNav'))return
      import(url('unlock-directory.mjs')).then(m=>m.attachUnlocks(tool,api))
        .catch(error=>console.error('Cannot open unlock directory',error))
      import(url('catalog-ui.mjs')).then(m=>m.launchButton(tool))
        .catch(error=>console.error('Cannot open design catalog',error))
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach,{once:true})
    else attach()
  }
  if(script.dataset.bar==='off')return
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true})
  else mount()
})()
