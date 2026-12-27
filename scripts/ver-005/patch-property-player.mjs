// Apply only to the disposable Ver. 005 client. The 004 records and their
// decoder remain unchanged. For 005 every design comes from designOf or
// the practice mint ledger, never from the numeric value of a token.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchPropertyPlayer(root){
  const edit=(file,pairs)=>{
    const path=join(root,'frontend/ver-004',file+'.mjs')
    let src=readFileSync(path,'utf8')
    for(const [before,after] of pairs){
      if(src.split(before).length!==2)throw Error('Review property identity in '+file+' near '+before)
      src=src.replace(before,()=>after)
    }
    writeFileSync(path,src)
  }
  const game=(file,pairs)=>edit('game/'+file,pairs)

  game('farm-wallet',[
    ["row?.name||'Farm #'+id","row?.name||'Farm'"],
    ["row?.name||'House #'+design","row?.name||'House'"],
    ["// A key identifies one equipped copy. The low 32 bits of each ERC-721 token select a design.",
     "// An equipped key identifies one copy. Its design is verified at the same block as ownership."],
    ['const stride=2**32\n',''],
    ['const tokens=farms.tokens?.map(asKey)',`ensure(Array.isArray(farms.tokens))
  const tokens=farms.tokens.map(asKey).sort((a,b)=>a-b)
  ensure(new Set(tokens).size===tokens.length&&tokens.every(t=>{
    const id=farms.designs?.[t]
    return typeof id==='bigint'&&id>=0n&&id<farms.quantities.length&&farms.quantities[id]>0n
  }))`],
    [`    const asset={id,quantity:Number(q)}
    if(tokens){
      asset.tokens=tokens.filter(t=>t%stride===id)
      ensure(asset.tokens.length===asset.quantity)
    }`,`    const asset={id,quantity:Number(q),tokens:tokens.filter(t=>farms.designs[t]===BigInt(id))}
    ensure(asset.tokens.length===asset.quantity)`],
    ['ensure(tokens?tokens.includes(key):farms.quantities[key%stride]>Math.floor(key/stride))','ensure(tokens.includes(key))'],
    ['const homes=draws?.[1]?.tokens?.map(asKey)','const homes=draws?.[1]?.tokens?.map(asKey).sort((a,b)=>a-b)'],
    ['const design=id%stride','const design=asKey(draws[1].designs?.[id])'],
    [`  }else if(draws)for(const binding of bindings)ensure(binding.house===null||draws[1].quantities?.[binding.house]>0n)
  if(!homes)draws?.[1]?.quantities?.forEach((q,id)=>{
    if(q<=0n)return
    const quantity=asKey(q)
    ensure(bindings.filter(x=>x.house===id).length<=quantity)
    const row=rows.find(r=>r.collection==='Houses'&&Number(r.id)===id)
    houses.push({id,quantity,name:row?.name||'House #'+id})
  })`,'  }else ensure(!draws)'],
    ['BigInt(active%stride)','farms.designs[active]'],
    ['BigInt(house%stride)','draws[1].designs[house]']
  ])
  game('atlas',[
    ["base[id]?.label||'Farm #'+id","base[id]?.label||'Farm'"],
    ["top:y-45,hint:'Farm #'+farm.id","top:y-45,hint:farm.label"],
    ["id:'farm-'+farm.id,hint:'Farm #'+farm.id","id:'farm-'+farm.id,hint:farm.label"],
    ['const stride=2**32\nconst ordinal=key=>Math.floor(key/stride)+1\n',"import {baseSlot} from './catalog-definitions.mjs'\n"],
    ['stock.set(id,{id,design,name:name+','stock.set(id,{id,design:baseSlot(7,design),name:name+'],
    ['value<stride','value<2**32'],
    ['asset.design??id%stride','asset.design??id'],
    ['&&t%stride===asset.id',''],
    ['k%stride===id&&ordinal(k)<=quantity','k===id&&quantity>0'],
    ['ordinal(target(here))','target(here)'],
    ["const copy=farm.tokens?'#'+key+' · ':quantity>1?'#'+ordinal(key)+' · ':''","const copy=farm.tokens||quantity>1?'#'+key+' · ':''"]
  ])
  game('checkout',[
    ["roster.types.find(type=>type.id===id)?.name||'Farm #'+id","roster.types.find(type=>type.id===id)?.name||'Farm'"],
    ['const key=roster.active,id=key%2**32','const key=roster.active,id=roster.owned?.find(row=>row.tokens?.includes(key))?.id']
  ])
  game('first-equip',[
    ['// Only the verified wallet snapshot identifies an award. In particular, the\n// low 32 bits of a property identify its design, not an owned ERC-721 copy.',
     "// A property award requires the exact owned ID and its verified design.\nimport {baseSlot} from './catalog-definitions.mjs'"],
    ['&&(id&0xffffffffn)<3n',''],
    ['(e.mintedToken&0xffffffffn)===e.tokenId','e.designs?.[e.mintedToken]===e.tokenId'],
    ['property(draws[i].tokenId)&&draws[i].tokenId<3n','property(draws[i].tokenId)&&baseSlot(6+i,draws[i].tokenId)<3'],
    ['key=>key%2**32===farm%2**32','key=>f.designs[key]===f.tokenId']
  ])
  game('draw/pools',[
    ["'Mint your reserved '+name+' #'+e.tokenId","'Mint your reserved '+name"],
    ["name:row?.name || pool.label+' #'+id","name:row?.name || pool.label"],
    ['  const visible=drawn&&(seen||(!e.bundled&&!repeatOwner&&equipped===tokenId))',
     `  const sameCopy=pool===0||e.mintedToken==null||e.equippedToken===e.mintedToken
  const visible=drawn&&(seen||(!e.bundled&&!repeatOwner&&equipped===tokenId&&sameCopy))`],
    ['const equippedHere=equipped===featured','const equippedHere=equipped===featured&&(!result||!drawn||sameCopy)']
  ])
  game('release',[
    ["heading[category]+' design '+id","heading[category]"],
    ["'Genesis '+names[b.category]+' · #'+b.id","'Genesis '+names[b.category]+' · Release #'+b.id"],
    ["(t.state===4?' #'+t.tokenId:'')","(t.state===4&&!practice?' #'+t.tokenId:'')"],
    ['    if(stage===2n){',`    if(stage===4n){
      const collection=previous.category===1?c.Houses:c.Farms
      ticket.design=await collection.designOf(tokenId,at)
      ensure(unsigned(ticket.design)&&ticket.design<3n)
    }
    if(stage===2n){`],
    ['Number(BigInt(t.tokenId)&0xffffffffn)','Number(t.state===4?t.design:t.tokenId)']
  ])
  game('market',[
    ['showBundle(preview,id,decor)','showBundle(preview,await c.Houses.designOf(id,at),decor)']
  ])
  // Validate layouts against the connected wallet snapshot. An arbitrary
  // proposed transaction cannot select its own room rules or design.
  game('actions',[
    ['playerAction(a,{target,method,args,farmKey},account)','playerAction(a,{target,method,args,farmKey},account,houseDesigns)'],
    ['validPlan(a,steps,account)','validPlan(a,steps,account,houseDesigns)'],
    ['playerAction(a,step,account)','playerAction(a,step,account,houseDesigns)'],
    ['(id&0xffffffffn)<=2n','id<=BigInt(Number.MAX_SAFE_INTEGER)'],
    ['type=Number(house&0xffffffffn)','type=baseSlot(7,houseDesigns?.[house])'],
    ['house>=1n<<64n||type>2','house>BigInt(Number.MAX_SAFE_INTEGER)||!Number.isInteger(type)||type<0||type>2'],
    ['args[0]<1n<<64n&&(args[0]&0xffffffffn)<=2n','args[0]<=BigInt(Number.MAX_SAFE_INTEGER)']
  ])

  game('practice-farms',[
    ["// Disposable lesson only. A token's low word identifies its artwork. The high\n// word is the mint serial and never changes on unequip, sale or repurchase.",
     "// Independent append-only mint ledgers survive sale, repurchase and unequip."],
    ['const stride=2**32\n',''],
    ['const typeId=key=>key%stride\n',''],
    ['stride-1','2**32-1'],
    ['  const serials={1:new Map(),2:new Map()}',`  const serials={1:new Map(),2:new Map()},designs={1:[],2:[]}
  const typeId=key=>designs[2][key],houseDesign=key=>designs[1][key]`],
    ["apply('Houses',typeId(bindings.get(key)))","apply('Houses',houseDesign(bindings.get(key)))"],
    ['houses:[...houses].map(id=>','houses:[...houses].sort((a,b)=>a-b).map(id=>'],
    ['quantity:tokens.length,tokens}', 'quantity:tokens.length,tokens:tokens.sort((a,b)=>a-b)}'],
    ['design:typeId(id)','design:houseDesign(id)'],
    ['(Math.floor(key/stride)+1)','key'],
    ['const token=id+serial*stride','const token=designs[category].push(id)-1'],
    ['function houseName(token){\n    const id=typeId(token)','const houseName=token=>houseTypeName(houseDesign(token))\n  function houseTypeName(id){'],
    ['  if(!equipped.size)equip(owned.has(start)?start:owned.values().next().value,availableHouses[0])',`  const firstToken=[...owned].find(k=>typeId(k)===start)
  if(!equipped.size)equip(firstToken??owned.values().next().value,availableHouses[0])`],
    ['if(bindings.has(start))select(start)','if(bindings.has(firstToken))select(firstToken)'],
    ['issued,available,houseName,bind','issued,available,houseName,houseTypeName,houseDesign,farmDesign:typeId,bind'],
    ['undefined:typeId(token)','undefined:houseDesign(token)']
  ])
  game('practice-release',[
    ['category:batch.category,tokenId:BigInt(token)','category:batch.category,tokenId:BigInt(token),design:BigInt(id)']
  ])

  edit('tests/farm-wallet.test',[
    ['const second=2**32','const second=4'],
    ['key)=>key===0n?0n:1n','key)=>key===0n?0n:key===3n?6n:1n'],
    ['const farms={quantities:[2n,0n,0n,1n],equipped:0n}',"const farms={quantities:[2n,0n,0n,1n],tokens:[4n,3n,0n],designs:{0:0n,3:3n,4:0n},equipped:0n}"],
    ['[{id:0,quantity:2},{id:3,quantity:1}]','[{id:0,quantity:2,tokens:[0,4]},{id:3,quantity:1,tokens:[3]}]'],
    ['const farms={quantities:[2n,0n,0n,1n]}','const farms={quantities:[2n,0n,0n,1n],tokens:[0n,3n,4n],designs:{0:0n,3:3n,4:0n}}'],
    ['{quantities:[1n,2n]},farms','{quantities:[1n,2n],tokens:[0n,1n,6n],designs:{0:0n,1:1n,6:1n}},farms'],
    ['{key:3,house:1}','{key:3,house:6}'],
    ['const house=8n*2n**32n+1n,token=11n*2n**32n','const house=8n,token=11n'],
    ['tokens:[0n,token]}','tokens:[0n,token],designs:{0:0n,11:0n,4:0n}}'],
    ['{tokens:[0n,house]}','{tokens:[0n,house],designs:{0:2n,8:1n}}']
  ])
  edit('tests/practice-release.test',[
    ['assert.equal(first.tokenId,2n**32n+2n)','assert.deepEqual([first.tokenId,first.design],[3n,2n])'],
    ['assert.equal(Number(final.tokenId%2n**32n),1)','assert.deepEqual([final.tokenId,final.design],[5n,1n])']
  ])

  game('ranch',[
    ['const id=key%2**32,copy=Math.floor(key/2**32)+1','const id=state.farmRoster.owned?.find(row=>row.tokens?.includes(key))?.id'],
    ["const name=state.farmRoster.types.find(t=>t.id===id)?.name||'Farm #'+id","const name=state.farmRoster.types.find(t=>t.id===id)?.name||'Farm'"],
    ["return name+(copy>1?' · Copy '+copy:'')","return name+' #'+key"]
  ])
  // IDs on card faces, attributes and controls all use the same verified
  // copy. Keep catalog keys local to the sprite and game-rule lookups.
  game('album',[
    ["import {beerId", "import {walletRows,tokenTraits,petTraits,suffix,caption as cardCaption} from './token-display.mjs'\nimport {beerId"],
    ['    metadata:row.metadata,traits:row.visualTraits??[]}',`    metadata:row.metadata,traits:row.visualTraits??[],tokenId:row.tokenId,character:row.character,pet:row.pet,
    edition:(row.character??row.pet)?.generation>1?'Gen '+(row.character??row.pet).generation+' '+row.category:undefined}`],
    ["'Genesis '+card.category+' · #'+String(card.id).padStart(3,'0')",'cardCaption(card)'],
    ['    for(const [key,value] of traits){',`    const values=new Map([...traits,...petTraits(card.pet)])
    for(const [key,value] of tokenTraits(card.tokenId,values)){`],
    [`  const rows=catalog.map(row=>{
    const name=row.collection==='GenesisCharacters'&&state?.journey?.characterNames?.[row.id]
    return name?{...row,name}:row
  })`,`  const snapshot=ctx.practice||ctx.editorMode?undefined:state
  const rows=walletRows(catalog,snapshot)
  for(const row of rows)if(['Farm','Items'].includes(row.collection)&&albumOwns(row,snapshot))row.tokenId=BigInt(row.id)
  const key=row=>String(row.id)+suffix(row.tokenId)`],
    ['  const row=set.find(r=>String(r.id)===detail.id)',`  const matches=set.filter(r=>String(r.id)===detail.id)
  const row=detail.copy!=null?matches.find(r=>key(r)===detail.copy):matches.length===1?matches[0]:undefined`],
    ['focus:detail.id,scroll:detail.scroll','focus:key(row),scroll:detail.scroll'],
    ['owned:albumOwns(row,state)','owned:row.tokenId!=null'],
    ['const owned=new Set(rows.filter(r=>albumOwns(r,state)))','const owned=new Set(rows.filter(r=>r.tokenId!=null))'],
    ["' designs owned'","' cards owned'"],
    ['collection,id:String(asset.id),scroll:', 'collection,id:String(asset.id),copy:key(asset),scroll:'],
    ["'aria-label',asset.name+' · '","'aria-label',asset.name+suffix(asset.tokenId)+' · '"],
    ["el(tile,'span','book-name',asset.name)", "el(tile,'span','book-name',asset.name+suffix(asset.tokenId))"],
    ['if(String(asset.id)===detail.focus)','if(key(asset)===detail.focus)']
  ])
  game('live-traits',[
    ['id=card.character?.design??Number(card.id), generation=card.character?.generation??',
     'id=card.pet?.design??card.character?.design??Number(card.id), generation=card.pet?.generation??card.character?.generation??']
  ])
  edit('tests/album.test',[
    ["textContent,'Sprout0')","textContent,'Sprout0 #0')"],
    ["textContent,'Another1')","textContent,'Another1 #0')"]
  ])
  edit('tests/draw.test',[
    ['assert.match(front(c),/No\\. 000/)',`assert.doesNotMatch(front(c),/<span>#\\d|No\\. 0|Design 0/)
    assert.match(front({...c,tokenId:0n}),/<span>#0<\\/span>/)`],
    ['assert.match(luna,/No\\. 003/)', 'assert.doesNotMatch(luna,/<span>#\\d|No\\. 0/)']
  ])
  game('draw/markup',[
    ["export function front(card) {","import {suffix} from '../token-display.mjs'\nexport function front(card) {"],
    [`'<span class="id"><span>No. '+escapeText(String(card.id).padStart(3,'0'))`,`'<span class="id"><span>'+escapeText(suffix(card.tokenId).trim())`]
  ])
  game('draw/index',[
    ['import {albumTraits}',"import {packHoldings,drawToken,tokenTraits,caption,suffix} from '../token-display.mjs'\nimport {albumTraits}"],
    ['const getCard=(k,id)=>{','const getCard=(k,id,selected)=>{'],
    ['    if(c&&name)c.name=name',`    if(c&&name)c.name=name
    if(c&&!editor&&selected!==null){
      c.tokenId=drawToken(entry(k),id,selected)
      c.selected=selected??c.tokenId
    }`],
    ['  const describe=e=>{',`  const isAward=(e,c)=>e.tokenId===c.id&&(editor||e.pool===0||c.selected==null||e.mintedToken===c.selected)
  const isEquipped=(e,id,token)=>editor||e.pool===0?e.equipped===id:token!=null&&e.equippedToken===token
  const describe=e=>{`],
    [`  const holdings=()=>all().flatMap(({e,v})=>e.held.filter(id=>id<pools[e.pool].count).map(id=>({e,id,wrapped:e.tokenId===id&&v.canOpen})))
    .filter(({e,wrapped})=>!e.bundled||!wrapped)`,`  const holdings=()=>packHoldings(all(),pools,editor)`],
    ["const albumCount=()=>holdings().length+' / '+total",`const albumCount=()=>new Set(holdings().map(d=>d.e.pool+':'+d.id)).size+' / '+total`],
    ["'Inspect any design. Pick a card you own to open or equip it.'","'Pick a card to inspect it or open your pack.'"],
    [`        const id=BigInt(i),c=getCard(kind,id)
        const held=list.find(item=>item.e.pool===kind&&item.id===id)
        const state=!held?'Locked':held.wrapped?'Open pack':held.e.equipped===id?'Equipped':editor?'Practice':'Owned'
        return '<button data-op="view" data-kind="'+kind+'" data-id="'+id+'" class="'+(held?'owned':'locked')+'">'+
          '<img src="'+escapeText(c.url)+'" alt=""><small>'+escapeText(c.name)+'</small><small>'+state+'</small></button>'`,
    `        const id=BigInt(i),c=getCard(kind,id,null)
        const copies=list.filter(item=>item.e.pool===kind&&item.id===id)
        return (copies.length?copies:[null]).map(held=>{
          const token=held?.token
          const state=!held?'Locked':held.wrapped?'Open pack':isEquipped(held.e,id,token)?'Equipped':editor?'Practice':'Owned'
          return '<button data-op="view" data-kind="'+kind+'" data-id="'+id+'" data-token="'+(token??'')+'" class="'+(held?'owned':'locked')+'">'+
            '<img src="'+escapeText(c.url)+'" alt=""><small>'+escapeText(c.name+suffix(token))+'</small><small>'+state+'</small></button>'
        }).join('')`],
    ["'Genesis '+c.category+' · #'+String(c.id).padStart(3,'0')",'caption(c)'],
    ['for(const [label,value] of traits){','for(const [label,value] of tokenTraits(c.tokenId,traits)){'],
    ['if(c.metadata||c.kind!==0){','if(c.metadata||c.kind!==0||opts.c){'],
    ['  function inspect(kind,id){','  function inspect(kind,id,selected){'],
    ['    card=getCard(kind,id)','    card=getCard(kind,id,selected)'],
    ['    if(e.state>=3&&e.tokenId===card.id){',`    card=getCard(pool,card.id,card.selected)
    if(e.state>=3&&isAward(e,card)){`],
    ['return e.state===3&&e.tokenId===card.id?drawOp(e):equipOp(e,card.id)',`if(e.state===3&&isAward(e,card))return drawOp(e)
    if(!editor&&card.selected!=null&&card.tokenId==null)return null
    return equipOp(e,card.id)`],
    ['else if(activeCopy(e,card.id))','else if(isEquipped(e,card.id,card.tokenId))'],
    ['else if(!e.held.includes(card.id))','else if(!e.held.includes(card.id)||card.selected!=null&&card.tokenId==null)'],
    ['e.state===4&&e.tokenId===card.id&&','e.state===4&&isAward(e,card)&&'],
    ['      const updated=getCard(pool,card.id)','      const updated=getCard(pool,card.id,card.selected)'],
    ['if(card.url!==updated.url','if(card.tokenId!==updated.tokenId||card.url!==updated.url'],
    ['  function enlarge(card){',`  let enlarged
  function enlarge(card){
    enlarged=card`],
    ['    opts=next',`    opts=next
    if(zoom.open&&enlarged?.tokenId!=null&&
       drawToken(entry(enlarged.kind),enlarged.id,enlarged.tokenId)==null)zoom.close()`],
    ['const owned=holdings().find(d=>d.e.pool===kind&&String(d.id)===id)',`const owned=holdings().find(d=>d.e.pool===kind&&String(d.id)===id&&String(d.token??'')===(b.dataset.token??''))`],
    ['const selected=getCard(kind,BigInt(id))','const selected=getCard(kind,BigInt(id),owned?.token??null)'],
    ['else inspect(kind,owned.id)','else inspect(kind,owned.id,owned.token)']
  ])
  game('game',[
    ['          wallet:session.account,pets:petDetails.map',`          houseId:s.journey.draws[1].equippedToken,farmId:s.journey.draws[2].equippedToken,
          houseType:s.journey.draws[1].equipped,farmType:s.journey.draws[2].equipped,
          wallet:session.account,pets:petDetails.map`]
  ])
  game('plaza-profile',[
    ["import {individual}","import {tokenTraits,suffix} from './token-display.mjs'\nimport {individual}"],
    [`  let decor
  if(c.Furniture?.layout&&c.FarmRoster?.houseOf&&home.farmKey){
    const token=await c.FarmRoster.houseOf(wallet,await home.farmKey(wallet,at),at)
    requireView(await c.Houses.designOf(token,at)===gear.house)
    decor=(await readInterior(c.Furniture,token,at)).decor
  }`,`  let decor,houseId,farmId
  if(c.FarmRoster?.houseOf&&home.farmKey){
    farmId=await home.farmKey(wallet,at)
    houseId=await c.FarmRoster.houseOf(wallet,farmId,at)
    const [farmType,houseType]=await Promise.all([c.Farms.designOf(farmId,at),c.Houses.designOf(houseId,at)])
    requireView(farmType===gear.farm&&houseType===gear.house)
    if(c.Furniture?.layout)decor=(await readInterior(c.Furniture,houseId,at)).decor
  }`],
    ['return {wallet,hero,house,farm,...(decor?', 'return {wallet,hero,house,farm,houseId,farmId,houseType:gear.house,farmType:gear.farm,...(decor?'],
    [`    const row=rows.find(r=>r.collection===collection&&Number(r.id)===id)
    if(row)cards.push({label,row,pet})`,`    const exact=collection==='Farms'?p.farmType:collection==='Houses'?p.houseType:undefined
    const row=rows.find(r=>r.collection===collection&&String(r.id)===String(exact??id))??
      rows.find(r=>r.collection===collection&&Number(r.id)===id)
    const token=collection==='Houses'?p.houseId:collection==='Farms'?p.farmId:
      collection==='GenesisCharacters'?p.characterId:pet?.id
    const tokenId=token==null?undefined:BigInt(token)
    if(row)cards.push({label,row,pet,tokenId})`],
    ["'Character #'+p.characterId:card.row.name", "'Character':card.row.name"],
    ['function details(host,{row,label,pet,character},ctx){','function details(host,{row,label,pet,character,tokenId},ctx){'],
    ['  const id=pet?.id??character?.id??row.id\n',''],
    ["const category=row.collection==='Wildlife'&&!pet?'Pet design':label","const category=row.collection==='Wildlife'?'Pet':label"],
    ["+' · '+category+' #'+id", "+' · '+category+suffix(tokenId)"],
    ['for(const [k,v] of attributes){','for(const [k,v] of tokenTraits(tokenId,attributes)){'],
    ['albumTraits({...albumCard(row),character}', 'albumTraits({...albumCard(row),character,pet,tokenId}'],
    ['cards.map(({label,row,pet},i)=>{','cards.map(({label,row,pet,tokenId},i)=>{'],
    ["row.name+(pet?' #'+pet.id:'')","row.name+suffix(tokenId)"]
  ])
  game('plaza-wish',[
    ["return row?.name||((reward.collection||'NFT')+' #'+reward.token)",
     "return (row?.name||reward.collection||'NFT')+(practice||reward.token==null?'':' #'+reward.token)"],
    ["add(box,'b','#'+q.latest)","add(box,'b','Wish #'+q.latest)"]
  ])
  edit('tests/plaza-profile.test',[
    ["test('Plaza rejects invalid addresses",`test('public property numbers are read and verified at the same block as the profile',async()=>{
  const ctx=reader()
  const verify=(value,...keys)=>(...args)=>{
    assert.deepEqual(args,[...keys,{blockTag:90}])
    return value
  }
  ctx.c.Homestead.farmKey=verify(0n,wallet)
  ctx.c.FarmRoster={houseOf:verify(23n,wallet,0n)}
  ctx.c.Houses={designOf:verify(2n,23n)}
  ctx.c.Farms={designOf:verify(1n,0n)}
  const profile=await readPlazaProfile(ctx,wallet)
  assert.deepEqual([profile.houseId,profile.farmId],[23n,0n])
  ctx.c.Farms.designOf=verify(2n,0n)
  await assert.rejects(readPlazaProfile(ctx,wallet),/unavailable/)
})

test('Plaza rejects invalid addresses`]
  ])
  edit('tests/market.test',[['const ctx=setup(),id=9n*2n**32n+2n','const ctx=setup(),id=9n']])
  edit('tests/ranch.test',[['const second=2**32','const second=8']])
  edit('tests/release.test',[
    ['Delivered to your practice bag.*Cottage #/', 'Delivered to your practice bag.*Cottage(?! #)/'],
    ['const house=2n<<32n','const house=2n']])
  edit('tests/first-equip.test',[
    ['const farmId=(5n<<32n)|1n,houseId=3n<<32n','const farmId=5n,houseId=3n'],
    ['mintedToken:houseId,tokens:[0n,houseId]','mintedToken:houseId,tokens:[0n,houseId],designs:{0:0n,3:0n}'],
    ['mintedToken:farmId,tokens:[1n,farmId]','mintedToken:farmId,tokens:[1n,farmId],designs:{0:0n,1:1n,2:2n,5:1n}'],
    ['[equip,{...pair,args:[1n,3n]}]','[equip,{...pair,args:[1n,2n**53n]}]'],
    ['[wardrobe,{...room,args:[3n]},bucket]','[wardrobe,{...room,args:[2n**53n]},bucket]']
  ])
  edit('tests/practice-farms.test',[
    ['assert.equal(f.active,2)\n  f.select(1)','assert.equal(f.active,0)\n  f.select(1)'],
    ['assert.throws(()=>f.equip(0),/locked/)','assert.throws(()=>f.equip(2),/locked/)'],
    ['f.equip(1,2**32)','f.equip(1,3)'],
    ['assert.deepEqual(f.roster().equipped,[0,1])\n  assert.throws(()=>f.equip(2**32),/type/)',
     'assert.deepEqual(f.roster().equipped,[0,2])\n  assert.throws(()=>f.equip(1),/type/)'],
    ['const second=f.equip(2**32,2)\n  assert.equal(second,2**32)','const second=f.equip(1,2)\n  assert.equal(second,1)'],
    [`  assert.deepEqual(f.roster().equipped,[1])
  f.equip(2,0,1)
  assert.equal(f.active,2)
  act(s,'plant')
  f.equip(1,0,2)
  assert.equal(f.active,1)
  assert.equal(s.plots[0].used,false)
  assert.equal(s.lands.get(2).plots[0].used,true)`,`  assert.deepEqual(f.roster().equipped,[0])
  f.equip(1,0,0)
  assert.equal(f.active,1)
  act(s,'plant')
  f.equip(0,0,1)
  assert.equal(f.active,0)
  assert.equal(s.plots[0].used,false)
  assert.equal(s.lands.get(1).plots[0].used,true)`],
    ['[{key:0,house:1},{key:1,house:null}','[{key:0,house:0},{key:1,house:null}'],
    ['assert.throws(()=>f.bind(1,1),/house/)','assert.throws(()=>f.bind(1,0),/house/)'],
    ['  f.bind(0,1)\n','  f.bind(0,0)\n'],
    ['assert.throws(()=>f.equip(1,0,0),/house/)','assert.throws(()=>f.equip(1,2,0),/house/)'],
    ['  f.equip(1,2,0)','  f.equip(1,0,0)'],
    ['[{key:1,house:2}]','[{key:1,house:0}]'],
    ['  f.bind(2,2)','  f.bind(2,1)'],
    ['  f.grantHouse(0)\n  f.bind(0,0)','  const extra=f.grantHouse(0)\n  f.bind(0,extra)'],
    ['  assert.equal(f.available(2),true)','  assert.equal(f.available(1),true)'],
    ['  f.remove(2)\n  f.bind(1,2)','  f.remove(2)\n  f.bind(1,1)']
  ])
}
