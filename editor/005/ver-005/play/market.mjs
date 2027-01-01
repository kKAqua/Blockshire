import {characterDesign,getDesign,baseSlot,petURL} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {characterCard} from './wardrobe-art.mjs?v=d04b8ba9a86d74f4'
import {readLook} from './wardrobe-wallet.mjs?v=d04b8ba9a86d74f4'
import {characterTransfer} from './sale-lock.mjs?v=d04b8ba9a86d74f4'
import {panelTabs} from './panel-tabs.mjs?v=d04b8ba9a86d74f4'
import {bundleSummary} from './furniture.mjs?v=d04b8ba9a86d74f4'
import {readInterior,showBundle} from './interior.mjs?v=d04b8ba9a86d74f4'
import {currentSecond,orderText,priceText,ingredients} from './tavern.mjs?v=d04b8ba9a86d74f4'
import {commodity,curveTerms,quoteBlock,readMealEffect,readDish} from './commodity.mjs?v=d04b8ba9a86d74f4'
import {animalPage,planAnimal,supportsAnimals,availableSpots,lifetime,
  supportsAnimalBuyback,animalBuybackQuote,planAnimalBuyback} from './livestock.mjs?v=d04b8ba9a86d74f4'
import {materials,readRecipes} from './balance.mjs?v=d04b8ba9a86d74f4'
// Player orders use actual token IDs. A pet's species or a character's design
// selects its artwork only, never the token transferred by a transaction.
const categories = ['Character','House','Farm','Pet','Seed','Crop','Livestock','Product',
  'Fertilizer','Item','Feed','Watering can','Bucket','Hoe','Hammer','Sickle']
const collections = ['GenesisCharacters','Houses','Farms','Wildlife','Farm','Items']
const statuses = ['Unknown','Open','Sold','Cancelled','Expired','Moved','Approval removed']
const operators = ['Marketplace','OfficialStore','Monetary']
const zero = '0x' + '0'.repeat(40)
const unique = key => ['GenesisCharacters','Wildlife','Farms','Houses'].includes(key)
const eq = (a,b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase()
const step = (target,method,...args) => ({target,method,args})
const min = (...args) => args.reduce((a,b) => a < b ? a : b)
const check = (ok,msg='The offer changed. Refresh before continuing.') => { if (!ok) throw Error(msg) }
const uint = (value,bits=256,allowZero=false) => {
  const v = String(value).trim()
  check(/^(0|[1-9]\d{0,77})$/.test(v), 'Enter a whole number.')
  const n = BigInt(v)
  check(n < (1n << BigInt(bits)) && (allowZero || n > 0n), 'That number is outside the allowed range.')
  return n
}
const units = n => uint(n,128)
const token = id => uint(id,256,true)
const coin = 10n**18n
const whole=n=>typeof n==='bigint' && n>0n && n%coin===0n
export function parsePrice(input) {
  const v = String(input).trim()
  check(/^[1-9]\d{0,20}$/.test(v),'Enter a positive whole SEED price.')
  return units(BigInt(v)*coin)
}
function commission(gross,bps) {
  check(whole(gross) && typeof bps==='bigint' && bps>0n && bps<10000n,'Invalid marketplace fee.')
  return (gross/coin*bps+99n)/100n*(coin/100n)
}
// Each fill pays one rounded fee. Show both ends, not an unconditional payout.
function proceedsText(qty,cost,bps) {
  const worst=commission(cost,bps)*qty, gross=qty*cost
  check(worst<gross,'Minimum unit price at this fee is '+price(((10099n-bps)/(10000n-bps))*coin)+'.')
  const fee=commission(gross,bps)
  return 'Receive '+price(gross-fee)+' after the '+Number(bps)/100+'% fee in one sale. The treasury receives '+price(fee)+
    '. Fees round up per purchase.'+(worst>fee?' If sold one by one, you receive '+price(gross-worst)+' in total.':'')
}
function price(n) {
  const digits = (n % coin).toString().padStart(18,'0').replace(/0+$/,'')
  return String(n/coin)+(digits ? '.'+digits : '')+' SEED'
}
function collection(a,address) {
  const key = collections.find(k => eq(a[k],address))
  check(key,'This collection is unavailable.')
  return key
}
function listingRow(ctx,key,id,design,traits){
  const generation=traits?.generation
  const find=slot=>ctx.rows.find(r=>r.collection===key&&String(r.id)===String(slot))
  if(key==='Wildlife'&&generation){
    const entry=generation===1n?find(design):getDesign(9,(BigInt(generation)<<32n)|BigInt(design))
    return {name:entry?.name,image:petURL(ctx.a.Wildlife,id)??entry?.image}
  }
  if(!generation||generation===1n)return find(design)
  if(key==='GenesisCharacters'){
    const entry=characterDesign({generation,design})
    if(!entry)return
    return {name:entry.name}
  }
  return find(design)
}
async function listingPortrait(ctx,key,order){
  const {c,provider}=ctx
  if(key!=='GenesisCharacters'||!c.Apparel||!provider)
    return item(ctx,key,order.tokenId,await c.Genesis.assetTraits(order.asset,order.tokenId))
  const at={blockTag:await provider.getBlockNumber()}
  const [traits,look]=await Promise.all([
    c.Genesis.assetTraits(order.asset,order.tokenId,at),c.Apparel.look(order.tokenId,at)])
  const hero=baseSlot(13,traits.variant)
  const row=ctx.rows.find(r=>r.collection===key&&Number(r.id)===hero)
  const card=characterCard(row,{hero,race:Number(traits.variant),...readLook(look)})
  return {...item(ctx,key,order.tokenId,traits),image:card?.image}
}
function item(ctx,key,id,traits) {
  check(collections.includes(key) && ctx.a[key])
  const design = traits?.typeId ?? id
  const row=unique(key)&&!traits?null:listingRow(ctx,key,id,design,traits)
  const alias=key==='GenesisCharacters'&&ctx.state?.journey?.characterNames?.[id]
  const name = (alias || row?.name || key)+(key==='Farm'&&id>=5000n&&id<=5010n&&supportsAnimals(ctx.c)?' voucher':'')
  return {key,id,image:row?.image,name:unique(key) || !row ? name+' #'+id : name}
}
async function held({account,c},key,id) {
  return unique(key) ? (eq(await c[key].ownerOf(id),account) ? 1n : 0n) : c[key].balanceOf(account,id)
}
async function player({c,account},service,...options) {
  const [active] = await Promise.all([c.Genesis.active(account,...options),c.Genesis.checkOpen(service,...options)])
  check(active,'Activate your account first.')
}
async function payment({c,a,account},operator,total,...options) {
  check(operators.includes(operator) && (operator==='Monetary'?total>0n&&total%10n**16n===0n:whole(total)))
  const [balance,allowance] = await Promise.all([c.Seed.balanceOf(account,...options),c.Seed.allowance(account,a[operator],...options)])
  check(balance >= total,'You need '+price(total)+' to buy this.')
  return allowance < total ? [step('Seed','approve',a[operator],total)] : []
}
export async function mealPlan(ctx,shown,vitals=ctx.state?.vitals){
  const {c,account}=ctx
  const validate=async()=>{
    const {at,deadline,timestamp}=await quoteBlock(ctx)
    const [q,meal,playing]=await Promise.all([readDish(c,shown.id,at),readMealEffect(c,account,at),
      c.Homestead.canPlay(account,at),player(ctx,4),c.NpcBoard.requireService(1,7,0,at)])
    check(playing&&!meal,'A meal is active or your farm is unavailable.')
    check(q.total&&q.total===shown.total&&q.revision===shown.revision,'The menu changed. Review your order.')
    return {...q,deadline,timestamp}
  }
  const q=await validate()
  const steps=await payment(ctx,'Monetary',q.total)
  steps.push(step('Monetary','buyMeal',q.id,q.revision,q.total,q.deadline))
  return {title:'Order from the tavern',steps,
    summary:orderText(q,vitals)+'. '+ingredients(q.units)+'. '+priceText(q)+'. This is your maximum payment for up to 2 minutes. The effect starts immediately.',
    validate:async()=>{
      check(steps.at(-1).args[3]>BigInt(currentSecond()),'Quote expired. Refresh the menu.')
      const fresh=await validate()
      check(q.deadline>BigInt(fresh.timestamp??currentSecond()),'Quote expired. Refresh the menu.')
      const approvals=await payment(ctx,'Monetary',q.total)
      check(approvals.length===steps.length-1,'Permissions changed. Review the meal again.')
    }}
}
async function approval({c,a,account},key,id,operator,...options) {
  check(collections.includes(key) && operators.includes(operator))
  if (await c[key].isApprovedForAll(account,a[operator],...options)) return 'all'
  if (unique(key) && eq(await c[key].getApproved(id,...options),a[operator])) return 'one'
  return null
}
async function transfer(ctx,key,id,operator,...options) {
  if (await approval(ctx,key,id,operator,...options)) return {steps:[],warning:''}
  if (unique(key)) return {
    steps:[step(key,'approve',ctx.a[operator],id)],
    warning:' This replaces any approval on token #'+id+'.'
  }
  return {
    steps:[step(key,'setApprovalForAll',ctx.a[operator],true)],
    warning:' '+operator+' gains ongoing transfer permission for all '+key+' tokens.'+
      (operator==='Marketplace' ? ' Reapproval also reopens unexpired orders in this collection.' : '')
  }
}
async function revoke(ctx,key,id,operator) {
  const permission = await approval(ctx,key,id,operator)
  check(permission,'Permission already removed.')
  const all = permission === 'all'
  return {title:'Remove permission',summary:'Remove '+operator+' access to '+(all?'all '+key+' tokens.':key+' #'+id+'.'),
    steps:[all ? step(key,'setApprovalForAll',ctx.a[operator],false) : step(key,'approve',zero,id)]}
}

export async function transferDetails({c,provider},key,id,preview){
  if(key==='Houses'){
    const note=' The house transfers separately. The farm stays with its owner. Management requires another house.'
    if(!c.Furniture)return c.FarmRoster?note:''
    const at={blockTag:await provider.getBlockNumber()}
    const {version,decor,issued}=await readInterior(c.Furniture,id,at)
    if(preview&&issued)showBundle(preview,await c.Houses.designOf(id,at),decor)
    return note+' Layout v'+version+' · '+(issued?bundleSummary(decor):'Original bed and wardrobe not yet claimed.')+
      ' All placed furniture transfers with the house, keeping its room, position and direction.'
  }
  if(!c.FarmRoster)return ''
  if(key==='GenesisCharacters'){
    const note=' This pass transfers without farms or houses.'
    if(!c.PaidDraw)return note
    const at=provider?.getBlockNumber?{blockTag:await provider.getBlockNumber()}:{}
    const [used,name,wear]=await Promise.all([c.PaidDraw.everEquipped(id,at),c.PaidDraw.characterName(id,at),
      c.Apparel?characterTransfer(c.Apparel,id,at):''])
    check(typeof used==='boolean'&&typeof name==='string'&&(!name||/^[a-zA-Z0-9]{1,10}$/.test(name)))
    return note+wear+(used?' Starter plantings stay with the first player and cannot be transferred.':' Never equipped. First equip enables starter planting.')+
      (name?' Name Status · Named · Renamed · Yes · '+name+' stays with the NFT. Further changes cost SEED.':' Name Status · Unnamed · Renamed · No · The new owner can name it for free after equipping it.')
  }
  if(key!=='Farms')return ''
  const at=provider?.getBlockNumber?{blockTag:await provider.getBlockNumber()}:{}
  const [[plots,pens],planted,repaired]=await Promise.all([
    c.Workshop.expansionOf(id,at),c.Homestead.plantedOn(id,at),c.Habitat.repairedFarm(id,at)])
  check(plots>=1n&&plots<=9n&&pens<=3n&&planted<=plots&&typeof repaired==='boolean')
  return ' Farm #'+id+' · '+plots+'/9 plots · '+pens+'/3 pens · '+planted+' planted · Crossing '+
    (repaired?'repaired':'unrepaired')+'. Farm progress and planted crops transfer. Houses and pets detach. Animals return to the seller, and unfinished production stops.'
}
export async function listPlan(ctx,key,tokenId,count,asking,duration) {
  const {c,a,account} = ctx, id = token(tokenId), qty = units(count), cost = parsePrice(asking)
  const blocks = uint(duration,64)
  check(collections.includes(key) && a[key] && [1800n,43200n,302400n].includes(blocks))
  check(!unique(key) || qty===1n,'Only one unique token can be listed.')
  const m = c.Marketplace, provider = m.runner?.provider || m.runner
  const [owned,prior,block,traits,fee] = await Promise.all([
    held(ctx,key,id),m.latest(account,a[key],id),provider.getBlockNumber(),
    c.Genesis.assetTraits(a[key],id),m.FEE_BPS(),player(ctx,3)
  ])
  check(owned >= qty,'You do not own this quantity.')
  if (prior) check(![1n,6n].includes(await m.status(prior)),'Cancel listing #'+prior+' before relisting.')
  const {steps,warning} = await transfer(ctx,key,id,'Marketplace')
  const expiry = uint(BigInt(block)+blocks,64)
  const details=await transferDetails(ctx,key,id)
  const summary=proceedsText(qty,cost,fee)+details
  steps.push(step('Marketplace','listAtFee',a[key],id,qty,cost,expiry,fee))
  return {title:'List '+item(ctx,key,id,traits).name,
    summary:qty+' × '+price(cost)+'. '+summary+' Expires at block '+expiry+'.'+warning,steps,
    validate:async()=>{
      check(await transferDetails(ctx,key,id)===details,key==='GenesisCharacters'?'Character status changed. Review this listing again.':key==='Houses'?'House layout changed. Review this listing again.':'Farm progress changed. Review this listing again.')
      check(await m.FEE_BPS()===fee,'Listing fee changed. Review the new quote.')
      check(await held(ctx,key,id)>=qty && await m.latest(account,a[key],id)===prior && BigInt(await provider.getBlockNumber())<expiry)
      check((await transfer(ctx,key,id,'Marketplace')).steps.length===steps.length-1,'Permissions changed. Review the trade again.')
    }}
}

export async function orderPlan(ctx,orderId,shown,count,action) {
  const {c,a,account} = ctx, id = uint(orderId)
  const [order,status] = await Promise.all([c.Marketplace.order(id),c.Marketplace.status(id)])
  const key = collection(a,order.asset)
  check(eq(order.seller,shown.seller) && eq(order.asset,shown.asset) &&
    ['tokenId','unitPrice','quantity','remaining','version','expiry'].every(k => order[k]===shown[k]))
  if (action==='cancel') {
    check(eq(account,order.seller) && [1n,6n].includes(status))
    return {title:'Cancel listing #'+id,summary:'Remove the remaining '+order.remaining+' from sale. Transfer permissions stay unchanged.',
      steps:[step('Marketplace','cancel',id)]}
  }
  const qty = units(count)
  check(action==='buy' && status===1n && !eq(account,order.seller) && qty<=order.remaining && (!unique(key) || qty===1n))
  const [[paid,fee,proceeds],traits,bps] = await Promise.all([
    c.Marketplace.quote(id,qty),c.Genesis.assetTraits(order.asset,order.tokenId),c.Marketplace.orderFeeBps(id),player(ctx,3)
  ])
  check(whole(order.unitPrice) && paid===order.unitPrice*qty && fee===commission(paid,bps) && proceeds>0n && paid===fee+proceeds)
  const steps = await payment(ctx,'Marketplace',paid)
  steps.push(step('Marketplace','buy',id,qty,paid,account))
  const summary=qty+' × '+price(order.unitPrice)+' from listing #'+id+'. Total '+price(paid)+'. Seller receives '+price(proceeds)+'. Treasury receives '+price(fee)+'.'+await transferDetails(ctx,key,order.tokenId)
  return {title:'Buy '+item(ctx,key,order.tokenId,traits).name,summary,steps,
    validate:async()=>{
      const next=await orderPlan(ctx,id,order,qty,'buy')
      check(next.steps.length===steps.length && next.summary===summary)
    }}
}

const has = (mask,index) => (BigInt(mask) & (1n << BigInt(index))) !== 0n
function serves(npc,category,action) {
  return npc.enabled && has(npc.categories,category) && has(npc.actions,action)
}
// All three limits reset at UTC midnight. Reserve funds can run out first.
export async function shopQuote(ctx,npcId,key,tokenId,request) {
  const {c,a} = ctx, id = token(tokenId), npc = uint(npcId)
  check(collections.includes(key) && a[key])
  check(key!=='Farm'||id!==6100n,'Trade Wheat Beer at the player market.')
  check(!(supportsAnimalBuyback(c)&&key==='Farm'&&id>=5000n&&id<=5010n),
    'Redeem this voucher at the ranch. Only individual animals can be sold to this merchant.')
  if(key==='Farm'&&commodity(id)&&(c.Monetary||a.Monetary)){
    check(c.Monetary,'Refresh to load the verified commodity market.')
    const at=(request?.snapshot??await quoteBlock(ctx)).at
    const [vendor,traits,pool,owned]=await Promise.all([
      c.NpcBoard.npcs(npc,at),c.Genesis.assetTraits(a.Farm,id,at),
      request?curveTerms(ctx,id,request.buy,request.qty,request.snapshot):
        Promise.resolve(c.Monetary.pools(id,at)).then(([stock,reserve])=>({stock,reserve})),
      c.Farm.balanceOf(ctx.account,id,at)])
    const {stock,reserve}=pool
    const category=id>=6000n?7n:5n
    check(a.Monetary&&traits.category===category&&stock>0n&&reserve>0n,'Commodity market unavailable.')
    return {pooled:true,npc,key,id,category,at,asset:a.Farm,product:item(ctx,key,id,traits),stock,reserve,owned,
      quote:request?pool:undefined,
      canBuy:serves(vendor,category,0),canSell:serves(vendor,category,1)}
  }
  const asset = a[key], market = c.OfficialStore
  const [vendor,traits,[hash,category,terms],[inventory,listed,stockKey],owned] = await Promise.all([
    c.NpcBoard.npcs(npc),c.Genesis.assetTraits(asset,id),market.quote(asset,id),market.stock(asset,id),held(ctx,key,id)
  ])
  check(hash===stockKey && category===traits.category && whole(terms.sale) && whole(terms.buyback) && terms.buyback<=terms.sale)
  const canBuy = serves(vendor,category,0), canSell = serves(vendor,category,1)
  let capacity = 0n
  if (canSell && terms.enabled) {
    const [[limits,budget,used,spent,categorySpent],reserve] = await Promise.all([
      market.pricing(category,traits.generation,traits.typeId), c.Seed.availableReserve()
    ])
    check(limits.version===terms.version && limits.buyback===terms.buyback)
    const left = min(terms.dailyUnits-used,(terms.dailyBudget-spent)/terms.buyback,
      (budget-categorySpent)/terms.buyback,reserve/terms.buyback)
    capacity = left>0n ? left : 0n
  }
  return {npc,asset,id,key,hash,category,terms,owned,canBuy,canSell,capacity,
    restocks:key==='Farm'&&(category===5n||category===7n),
    stock:min(listed,inventory),product:item(ctx,key,id,traits)}
}
async function prepareTrade(ctx,shown,count,action,previous) {
  const qty = units(count), {npc,key,id} = shown
  const buy = action==='buy'
  if(shown.pooled){
    check(key==='Farm'&&commodity(id)&&(buy||action==='sell'))
    // Read one snapshot per review (and a new one before signing). The board
    // resolves the default merchant used by Monetary.trade, independently
    // of the selected NPC. Only read calls run in parallel.
    const snapshot=await quoteBlock(ctx,previous?.blockTag??shown.at?.blockTag)
    const {at,timestamp}=snapshot
    if(previous){
      const deadline=previous.steps.at(-1).args[4]
      check(deadline>BigInt(Math.max(timestamp??0,currentSecond())),'Quote expired. Please review the latest price.')
    }
    const view=ctx.readAt&&at.blockTag!=null?{...ctx,c:ctx.readAt(at.blockTag)}:ctx
    const [live,sale]=await Promise.all([
      shopQuote(view,npc,key,id,{buy,qty,snapshot}),
      buy?null:transfer(view,key,id,'Monetary',at),
      player(view,4,at),view.c.NpcBoard.requireService(0,shown.category,buy?0:1,at)
    ])
    const {quote:q,product}=live
    check(live.pooled&&live.category===shown.category&&eq(live.asset,shown.asset))
    check(buy?live.canBuy:live.canSell,'This merchant cannot trade this item right now.')
    if(!buy)check(qty<=live.owned,live.owned?'You have '+live.owned+' in your wallet. Enter a smaller quantity.':'None left in your wallet. Refresh the shop.')
    const {steps,warning}=buy?{steps:await payment(view,'Monetary',q.limit,at),warning:''}:sale
    steps.push(step('Monetary','trade',id,buy,qty,q.limit,q.deadline))
    const impact=(q.impact>500n?'High price impact · ':'Price impact · ')+(Number(q.impact)/100).toFixed(2)+'%. '
    return {title:(buy?'Buy ':'Sell ')+product.name,steps,blockTag:at.blockTag,
      summary:qty+' × '+product.name+'. '+(buy?'Pay ':'Receive ')+price(q.total)+'. Gross '+price(q.gross)+
        ', tax '+price(q.tax)+' included. '+impact+(buy?'Maximum payment ':'Minimum receipt ')+price(q.limit)+
        ' · 2% tolerance · Quote valid for up to 2 minutes.'+warning}
  }
  const live = await shopQuote(ctx,npc,key,id)
  const {asset,category,terms,product} = live
  check(!live.pooled && (buy || action==='sell') && eq(asset,shown.asset) && live.hash===shown.hash &&
    category===shown.category && ['version','sale','buyback','enabled'].every(k => terms[k]===shown.terms[k]))
  check(!unique(key) || qty===1n)
  if (buy) check(live.canBuy && live.stock>=qty,'There is not enough stock.')
  else check(live.canSell && terms.enabled && min(live.capacity,live.owned)>=qty,'Check your inventory and the remaining buyback limit.')
  await Promise.all([player(ctx,4),ctx.c.Genesis.requireService(npc,category,buy?0:1)])
  const total = qty*(buy ? terms.sale : terms.buyback)
  const {steps,warning} = buy ? {steps:await payment(ctx,'OfficialStore',total),warning:''} :
    await transfer(ctx,key,id,'OfficialStore')
  steps.push(step('OfficialStore',buy?'buyAt':'sellAt',npc,asset,id,qty,total,terms.version))
  const details=await transferDetails(ctx,key,id)
  const resale = !buy && live.restocks ? ' The shop automatically lists this produce for resale.' : ''
  return {title:(buy?'Buy ':'Sell ')+product.name,
    summary:qty+' × '+product.name+'. '+(buy?'Pay ':'Receive ')+price(total)+'.'+resale+details+warning,steps}
}
// Only time out a read. The losing promise cannot open checkout, sign or send.
async function readQuote(read,message='Price check timed out. Nothing sent. Try again.') {
  let timer
  try {
    const timeout=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error(message)),12000)
    })
    return await Promise.race([read(),timeout])
  } finally { clearTimeout(timer) }
}
export async function shopPlan(ctx,shown,count,action) {
  const prepare=previous=>shown.pooled?readQuote(()=>prepareTrade(ctx,shown,count,action,previous)):
    prepareTrade(ctx,shown,count,action)
  const plan=await prepare()
  // Another player or an inventory burn can change supply during review.
  return {...plan,validate:async()=>{
    const last=plan.steps.at(-1)
    if(last.target==='Monetary')check(last.args[4]>BigInt(Math.floor(Date.now()/1000)),'Quote expired. Please review the latest price.')
    const fresh=await prepare(plan)
    check(fresh.steps.length===plan.steps.length,'Permissions changed. Review the trade again.')
    check(fresh.summary===plan.summary,shown.pooled?'Market price changed. Review the new price.':'Farm progress changed. Review the trade again.')
  }}
}

async function recipe(ctx,input) {
  check(materials.includes(input))
  const [[output,amount],owned] = await Promise.all([ctx.c.Workshop.recipe(input),held(ctx,'Farm',input)])
  check((output===7000n || output===7001n) && amount>0n)
  return {input,amount,owned,output,category:output===7000n?8:10,
    material:item(ctx,'Farm',input),product:item(ctx,'Items',output)}
}
export async function craftPlan(ctx,npcId,shown) {
  const npc = uint(npcId), r = await recipe(ctx,shown.input)
  check(shown.amount===r.amount && shown.output===r.output && r.owned>=r.amount,'Check the recipe and your materials.')
  const [playing] = await Promise.all([ctx.c.Homestead.canPlay(ctx.account),player(ctx,4),
    ctx.c.Genesis.requireService(npc,r.category,2)])
  check(playing,'Equip your character, house and farm first.')
  return {title:'Craft '+r.product.name,summary:'Use '+r.amount+' × '+r.material.name+' to make 1 × '+r.product.name+'.',
    steps:[step('Workshop','craftAtCost',npc,r.input,r.amount)],validate:()=>craftPlan(ctx,npcId,shown)}
}

// NPC names, Studio labels and errors are text, never markup.
function el(parent,tag,text,style) {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (style) node.className = style
  parent.append(node)
  return node
}
const row = parent => el(parent,'div',null,'row')
const tile = parent => el(parent,'article',null,'tile')
const note = (parent,text) => el(parent,'p',text,'muted')
function button(parent,text,run,disabled=false) {
  const node = el(parent,'button',text,'action')
  node.type = 'button'
  node.disabled = disabled
  node.onclick = run
  return node
}
function field(parent,label,value,wide=false) {
  const node = el(el(parent,'label',label+' '),'input')
  node.inputMode = 'numeric'
  node.value = value
  node.maxLength = 78
  node.style.width = wide?'10em':'6em'
  return node
}
function select(parent,label,values) {
  const node = el(el(parent,'label',label+' '),'select')
  for (const [value,text] of values) el(node,'option',text).value = value
  node.style.maxWidth = '100%'
  node.style.width = 'min(100%, 23em)'
  return node
}
function product(parent,entry) {
  const line = row(parent)
  if (entry.image) {
    const img = el(line,'img')
    img.width = img.height = 48
    img.style.cssText = 'object-fit:contain;image-rendering:pixelated'
    img.alt = ''
    img.src = entry.image
  }
  el(line,'strong',entry.name)
}
function totals(parent,qty,unit,label) {
  const text = note(parent,'')
  const update = () => {
    try { text.textContent = label+' '+price(units(qty.value)*unit) }
    catch { text.textContent = 'Enter a positive whole quantity.' }
  }
  qty.addEventListener('input',update)
  update()
}
async function permissions(parent,ui,key,id,operator,...options) {
  const read=()=>approval(ui.ctx,key,id,operator,...options)
  const permission = operator==='Monetary'?await readQuote(read,'Permission check timed out. Refresh the shop.'):await read()
  if (!permission) return
  const text = permission==='all' ? 'this entire collection' : 'token #'+id
  note(parent,operator+' has transfer permission for '+text+'.')
  button(parent,'Remove permission',()=>ui.submit(()=>revoke(ui.ctx,key,id,operator))).className='secondary'
}

async function listForm(parent,ui,key,id) {
  const {ctx} = ui, {c,a,account} = ctx
  const [traits,owned,prior] = await Promise.all([c.Genesis.assetTraits(a[key],id),held(ctx,key,id),c.Marketplace.latest(account,a[key],id)])
  product(parent,item(ctx,key,id,traits))
  const details=await transferDetails(ctx,key,id,parent)
  if(details)note(parent,details)
  note(parent,owned+' in your wallet. Equipped assets can be locked. Keep listed items until they sell.')
  if (prior && [1n,6n].includes(await c.Marketplace.status(prior))) {
    const order = await c.Marketplace.order(prior)
    note(parent,'Already listed for '+price(order.unitPrice)+' each.')
    button(parent,'Cancel listing #'+prior,()=>ui.submit(()=>orderPlan(ctx,prior,order,null,'cancel')))
  } else if (owned) {
    const fee=await c.Marketplace.FEE_BPS()
    const line = row(parent)
    const qty = field(line,'Quantity',1), asking = field(line,'SEED each','',true)
    qty.disabled = unique(key)
    const duration = select(line,'Duration',[[1800,'~1 hour'],[43200,'~1 day'],[302400,'~7 days']])
    const net = note(parent,'')
    const update = () => {
      try {
        net.textContent = proceedsText(units(qty.value),parsePrice(asking.value),fee)
      } catch (error) { net.textContent = error.message }
    }
    qty.oninput = asking.oninput = update
    update()
    button(parent,'Create listing',()=>ui.submit(()=>listPlan(ctx,key,id,qty.value,asking.value,duration.value)))
  }
  await permissions(parent,ui,key,id,'Marketplace')
}

async function shopForm(parent,ui,npc,key,id) {
  const {ctx}=ui, load=()=>shopQuote(ctx,npc.id,key,id)
  const q=key==='Farm'&&commodity(id)&&ctx.c.Monetary?await readQuote(load,'Shop sync timed out. Try again.'):await load()
  const {terms}=q
  product(parent,q.product)
  const details=await transferDetails(ctx,key,id,parent)
  if(details)note(parent,details)
  if(q.pooled){
    note(parent,q.owned+' in your wallet · '+q.stock+' in pool · '+price(q.reserve*10n**16n)+' reserve')
    note(parent,'Review the live price, tax and price impact before confirming. One unit must remain in the pool.')
    const qty=field(parent,'Quantity',1)
    const grid=el(parent,'div',null,'grid')
    const feedback=note(parent,'Checking transfer permission…')
    feedback.setAttribute('role','status')
    // Do not paint enabled controls inside the still-inert loading pane.
    await permissions(parent,ui,key,id,'Monetary',q.at)
    feedback.hidden=true
    qty.addEventListener('input',()=>{feedback.hidden=true})
    function review(label,action,disabled){
      const trigger=button(grid,label,()=>ui.submit(()=>shopPlan(ctx,q,qty.value,action),{
        trigger,feedback,progress:action==='sell'?'Checking sale…':'Checking price…'
      }),disabled)
    }
    if(q.canBuy)review('Review purchase','buy',q.stock<=1n)
    if(q.canSell)review('Review sale','sell',!q.owned)
    if(!q.canBuy&&!q.canSell)note(parent,'This merchant no longer trades this item.')
    return
  }
  note(parent,q.owned+' in your wallet · '+q.stock+' for sale')
  if(q.restocks){
    const details=el(parent,'details',null,'npc-fold')
    el(details,'summary','Shop stock')
    note(details,'The shop puts produce sold by players straight back on sale.')
  }
  const qty = field(parent,'Quantity',1)
  qty.disabled = unique(key)
  const grid = el(parent,'div',null,'grid')
  if (q.canBuy) {
    const card = tile(grid)
    el(card,'strong','Buy for '+price(terms.sale)+' each')
    totals(card,qty,terms.sale,'Pay')
    button(card,q.stock?'Buy':'Out of stock',()=>ui.submit(()=>shopPlan(ctx,q,qty.value,'buy')),q.stock===0n)
  }
  if (q.canSell) {
    const card = tile(grid)
    el(card,'strong','Sell for '+price(terms.buyback)+' each')
    if (!terms.enabled) note(card,'Buyback is closed for this item.')
    else {
      note(card,q.capacity+' more accepted today. Daily limits reset at 00:00 UTC.')
      totals(card,qty,terms.buyback,'Receive')
      button(card,'Sell',()=>ui.submit(()=>shopPlan(ctx,q,qty.value,'sell')),!q.owned || !q.capacity)
    }
  }
  if (!q.canBuy && !q.canSell) note(parent,'This merchant no longer trades this item.')
  await permissions(parent,ui,key,id,'OfficialStore')
}

// Use the bag snapshot only to bring owned goods to the top. The form checks
// current ownership on chain, including incoming transfers since that snapshot.
function inBag(state,key,id) {
  if (id===null) return 0n
  const n=Number(id), garden=state.journey?.garden
  if (key==='Items') return state.items?.[n-7000] || 0n
  if (key==='Farm') {
    if (n===6100) return state.beer?.units??0n
    if (n<5000) return garden?.stock?.[n<4000?n-3000:n-4000+16] || 0n
    return state.goods?.[n<6000?n-5000:n-6000+11] || 0n
  }
  if (key==='Wildlife') return state.ranch?.pets?.some(p=>p.id===id)?1n:0n
  const entry=state.journey?.draws?.[collections.indexOf(key)]
  return (entry?.tokens??entry?.held)?.includes(id)?1n:0n
}
async function picker(parent,ui,npc) {
  const {ctx} = ui, {state,rows} = ctx
  const options = rows.filter(r => collections.includes(r.collection) && !unique(r.collection) &&
    !(r.collection==='Farm'&&Number(r.id)===6100&&(npc||!state.beer))&&
    !(npc&&supportsAnimalBuyback(ctx.c)&&r.collection==='Farm'&&Number(r.id)>=5000&&Number(r.id)<=5010)&&
    (!npc || has(npc.categories,categories.indexOf(r.category))))
    .map(r=>[r.collection,BigInt(r.id),r.category+' · '+r.name+(r.category==='Livestock'&&supportsAnimals(ctx.c)?' voucher':'')])
  for (const [key,category] of [['GenesisCharacters',0],['Houses',1],['Farms',2],['Wildlife',3]]) {
    if (npc && !has(npc.categories,category)) continue
    const entry=state.journey?.draws?.[category]
    const ids = category===3 ? (state.ranch?.pets || []).map(p=>p.id) : entry?.tokens??entry?.held??[]
    for (const id of ids){
      const alias=category===0&&state.journey?.characterNames?.[id]
      options.push([key,BigInt(id),categories[category]+' #'+id+(alias?' · '+alias:'')])
    }
    options.push([key,null,categories[category]+' · Enter token ID'])
  }
  if (!options.length) return note(parent,'This merchant has no eligible goods.')
  if (!npc) {
    const wheat = options.findIndex(([key,id]) => key==='Farm' && id===4000n)
    if (wheat>=0) options.unshift(...options.splice(wheat,1))
  }
  for (const option of options) {
    option[3] = inBag(state,option[0],option[1])
    if (option[3]) option[2] += ' · Owned'
  }
  options.sort((a,b)=>Number(!!b[3])-Number(!!a[3]))
  const choices = row(parent)
  const selectItem = select(choices,'Item',options.map((option,i)=>[i,option[2]]))
  // After checkout, refresh the selected item even when selling the last
  // unit moves it out of the owned group. Never infer stock from the sale.
  const previous=npc?ctx.detail?.shopSelection:ctx.detail?.sellBeer?{key:'Farm',id:6100n}:null
  if(previous){
    const index=options.findIndex(([key,id])=>key===previous.key&&id===previous.id)
    if(index>=0)selectItem.value=String(index)
  }
  const manual = el(choices,'span')
  const display = el(parent,'div')
  const load = async (key,id) => {
    display.replaceChildren()
    const panel = el(display,'div',null,'stack')
    try {
      if (npc) await shopForm(panel,ui,npc,key,token(id))
      else await listForm(panel,ui,key,token(id))
    } catch (e) {
      panel.replaceChildren()
      note(panel,e.code==='CALL_EXCEPTION'?'This token is unavailable. Check its ID.':e.message)
    }
  }
  const change = async () => {
    manual.replaceChildren()
    display.replaceChildren()
    const [key,id] = options[Number(selectItem.value)]
    if(npc && ctx.detail)ctx.detail.shopSelection={key,id}
    if (id != null) return load(key,id)
    const input = field(manual,'Token ID','')
    button(manual,'Look up',()=>ui.run(()=>load(key,input.value)))
  }
  selectItem.onchange = ()=>ui.run(change)
  return change()
}

async function orders(parent,ui,end) {
  const {ctx} = ui, {c,account,a} = ctx
  const total = await c.Marketplace.orderCount()
  if (!total) return note(parent,'No one has listed an item yet. Choose Sell to post the first listing.')
  end = min(end??total,total)
  const count = min(end,8n), start = end-count+1n
  const [records,states] = await c.Marketplace.page(start,count)
  check(BigInt(records.length)===count && states.length===records.length)
  const line = row(parent)
  note(line,'Listings '+start+'–'+end+' of '+total)
  button(line,'Newer',()=>ui.view('orders',end+8n),end===total)
  button(line,'Older',()=>ui.view('orders',start-1n),start===1n)
  const grid = el(parent,'div',null,'grid')
  const portraits = []
  for (let i=records.length-1;i>=0;i--) {
    const order = records[i], id = start+BigInt(i), key = collection(a,order.asset)
    const mine = eq(order.seller,account), state = Number(states[i])
    const card = tile(grid)
    const header = el(card,'div')
    product(header,item(ctx,key,order.tokenId))
    if (unique(key)) {
      // A moved or burned token may no longer expose traits. Preserve the order history.
      portraits.push(listingPortrait(ctx,key,order).then(listed=>{
        header.replaceChildren()
        product(header,listed)
      }).catch(()=>{}))
    }
    if(state===1&&(key==='Houses'&&c.Furniture||['Farms','GenesisCharacters'].includes(key)&&c.FarmRoster)){
      const details=note(card,key==='Houses'?'Reading placed furniture…':key==='Farms'?'Reading farm progress…':'Checking equipment and character history…')
      portraits.push(transferDetails(ctx,key,order.tokenId,card).then(value=>{details.textContent=value})
        .catch(()=>{details.textContent='Asset status unavailable.'}))
    }
    const seller = mine?'Yours':order.seller.slice(0,6)+'…'+order.seller.slice(-4)
    note(card,'#'+id+' · '+statuses[state]+' · '+seller).title = order.seller
    el(card,'strong',price(order.unitPrice)+' each')
    note(card,order.remaining+' of '+order.quantity+' left · Ends at block '+order.expiry)
    if (mine && (state===1 || state===6)) {
      const fee=note(card,'Reading listing fee…')
      portraits.push(Promise.resolve(c.Marketplace.orderFeeBps(id)).then(bps=>{
        fee.textContent='Listing fee · '+Number(bps)/100+'% (locked)'
      }).catch(()=>{fee.textContent='Listing fee unavailable.'}))
      button(card,'Cancel listing',()=>ui.submit(()=>orderPlan(ctx,id,order,null,'cancel')))
    } else if (!mine && state===1) {
      const qty = field(card,'Quantity',1)
      qty.disabled = order.remaining===1n
      totals(card,qty,order.unitPrice,'Pay')
      button(card,'Buy',()=>ui.submit(()=>orderPlan(ctx,id,order,qty.value,'buy')))
    }
  }
  await Promise.all(portraits)
}
async function workshop(parent,ui,npc) {
  const {ctx} = ui
  if (!ctx.state.playing) return note(parent,'Equip a character, house and farm to craft supplies.')
  const at={blockTag:ctx.state.blockTag}
  const list=await readRecipes(ctx.c,at)
  const garden=ctx.state.journey.garden
  const goods=list.filter(r=>serves(npc,r.output===7000n?8:10,2)).map(r=>{
    const {input,output}=r
    const owned=input<5000n?garden.stock[16+Number(input-4000n)]:ctx.state.goods[11+Number(input-6000n)]
    return {...r,owned,material:item(ctx,'Farm',input),product:item(ctx,'Items',output)}
  })
  if (!goods.length) return note(parent,'This merchant has no active recipes.')
  const grid = el(parent,'div',null,'grid')
  for (const r of goods) {
    const card = tile(grid)
    product(card,r.product)
    note(card,'Use '+r.amount+' × '+r.material.name+' to make 1 × '+r.product.name+'.')
    note(card,r.owned+' × '+r.material.name+' in your wallet')
    button(card,'Craft',()=>ui.submit(()=>craftPlan(ctx,npc.id,r)),r.owned<r.amount)
  }
}

async function livestock(parent,ui,tab,end,focus,npc){
  const {ctx}=ui, buyback=tab==='buyback',mine=tab==='mine'||buyback
  const {animals,frame,count,first,last}=await animalPage(ctx,mine,end,focus)
  const bps=tab==='mine'?await ctx.c.Marketplace.FEE_BPS(frame.at):0n
  if(buyback){
    note(parent,'Sell a living animal from a pen or your bag. The shop retires it permanently. Unused adoption vouchers stay in your bag.')
    const details=el(parent,'details',null,'npc-fold')
    el(details,'summary','How offers work')
    note(details,'Offers use remaining lifespan and care history. Collecting produce while healthy can improve the grade by one step. Prices round down to whole SEED.')
    for(let i=0;i<animals.length;i+=4)await Promise.all(animals.slice(i,i+4).map(async x=>{
      x.quote=await animalBuybackQuote(ctx.c,x,frame.at)
    }))
  }
  const nav=row(parent)
  if(focus!=null)button(nav,mine?'All my animals':'All animal listings',()=>ui.view(tab))
  else if(count){
    note(nav,'Animals #'+first+'–'+last+' of '+count)
    button(nav,'Newer',()=>ui.view(tab,last+8n),last===count)
    button(nav,'Older',()=>ui.view(tab,first-1n),first===1n)
    if(count>8n){
      const serial=field(nav,'Animal #','')
      const find=button(nav,'Find',()=>ui.view(tab,undefined,BigInt(serial.value)),true)
      serial.oninput=()=>{find.disabled=!/^[1-9]\d{0,77}$/.test(serial.value)||BigInt(serial.value)>count}
    }
  }
  if(!buyback)note(parent,'Age and hunger carry over when sold. An animal in a bag cannot eat or drink. Dead animals transfer as NFTs. Disposal is optional.')
  if(!animals.length)return note(parent,count?'No matching animals on this page.':'Adopt at the ranch to start raising animals.')
  const grid=el(parent,'div',null,'grid')
  const clocks=[]
  for(const x of animals){
    const card=tile(grid),own=eq(x.owner,ctx.account)
    const {listing:o}=x, asset=item(ctx,'Farm',BigInt(x.voucher??5000+x.breed))
    product(card,{...asset,name:asset.name.replace(/ voucher$/,'')+' #'+x.id})
    note(card,(own?'Yours':x.owner.slice(0,6)+'…'+x.owner.slice(-4))+' · '+
      (x.inBag?'Bag':'Pen '+(x.slot+1)+' · spot '+(x.position+1)))
    const stage=['Healthy','Hungry','Production paused','Critical','Dead'][x.stage]
    el(card,'strong',stage+(x.dead?' · Disposal '+price(x.fee):''),x.stage>=3?'warn':'')
    const age=note(card,'')
    const schedule=x.care
    const hunger=schedule&&!x.dead?note(card,''):null
    if(schedule){
      const traits=el(card,'details',null,'ranch-notes')
      const time=ticks=>lifetime(ticks,frame.speed)
      const food=item(ctx,'Farm',4000n+schedule.food)
      el(traits,'summary','Care & production traits')
      note(traits,'Each meal · '+schedule.amount+' × '+food.name+' · Production cycle '+time(schedule.period))
      note(traits,'Water use in pen · '+schedule.water+' units per tick, '+(900n*schedule.water)+
        ' per game day ('+time(900n)+'). Check the trough in the pen.')
      note(traits,'Time since a meal · Hungry after '+time(schedule.hungry)+', production stops after '+time(schedule.stop)+
        ', critical after '+time(schedule.critical)+', starvation after '+time(schedule.starve)+'.')
      note(traits,'A stocked feeder offers meals at hunger during production, or at critical health while idle.')
      note(traits,'Adopted at tick '+x.born+' · Maximum age at tick '+x.expiresAt+'.'+
        (x.dead?'':' Moving into a pen applies its care schedule. Age and last meal carry over.'))
    }
    const busy=!x.dead&&!!x.ready
    if(busy&&!buyback)note(card,'Completed produce goes to the seller. Unfinished production ends on sale or withdrawal.')
    else if(!x.dead&&!hunger)note(card,'Hunger can shorten this lifespan.')
    const controls=row(card)
    const act=(kind,params)=>()=>ui.submit(()=>planAnimal(ctx,x,kind,params))
    if(buyback){
      const q=x.quote
      if(!x.dead)el(card,'strong','Buyback grade · '+q.condition)
      if(q.message){
        el(card,'p',q.message,'warn')
        if(o.open)button(controls,'Cancel listing',act('cancel'))
        else if(x.dead)button(controls,'Manage animal',()=>ctx.open('market',{animalTab:'mine',animalSerial:x.id}))
      }else{
        note(card,'Offer · '+price(q.amount)+' · Block '+frame.height)
        button(card,'Sell & retire · '+price(q.amount),()=>ui.submit(()=>planAnimalBuyback(ctx,BigInt(npc.id),x,q)))
      }
    }else if(o.open){
      el(card,'strong','Price · '+price(o.price))
      note(card,'Until block '+o.expiry+' · '+Number(o.bps)/100+'% fee')
      if(own)button(controls,'Cancel listing',act('cancel'))
      else{
        const total=o.price
        if(x.dead)el(card,'p','This NFT remains dead. Optional disposal costs '+price(x.fee)+'.','warn')
        button(card,(x.dead?'Buy dead NFT · ':'Buy · ')+price(total),act('buy'),total>ctx.state.balance)
      }
    }else if(own){
      const line=row(card)
      const ask=field(line,'SEED','')
      const duration=select(line,'Duration',[[1800,'~1 hour'],[43200,'~1 day'],[302400,'~7 days']])
      const estimate=note(card,'')
      const send=button(card,'List animal',()=>ui.submit(()=>planAnimal(ctx,x,'list',
        {price:parsePrice(ask.value),bps,duration:BigInt(duration.value)})),true)
      ask.oninput=()=>{
        try{
          const value=parsePrice(ask.value)
          check(value<=240000n*coin,'Price exceeds the SEED supply.')
          estimate.textContent=proceedsText(1n,value,bps)
          send.disabled=false
        }catch(error){estimate.textContent=error.message;send.disabled=true}
      }
    }
    const selected=x.farmKey===undefined||ctx.state.farmRoster?.active===x.farmKey
    if(own&&!x.inBag&&ctx.state.playing){
      if(selected)button(controls,'Visit pen',()=>ctx.open('pen',{pen:x.slot}))
      else if(ctx.visitFarm)button(controls,'Visit farm #'+x.farmKey,()=>ctx.visitFarm(x.farmKey,'ranch'))
    }
    if(own&&!o.open&&!buyback){
      if(x.dead)button(controls,'Dispose · '+price(x.fee),act('dispose'),ctx.state.balance<x.fee)
      if(!x.inBag){
        if(selected&&ctx.state.playing)button(controls,'Move to bag',act('withdraw'))
        else note(card,'Enter farm #'+x.farmKey+' to withdraw this animal.')
      }else if(!x.dead){
        const places=availableSpots(ctx,x)
        if(places.length){
          const pick=select(controls,'Return to',places.map(([s,p],i)=>[i,'Pen '+(s+1)+' · spot '+(p+1)]))
          button(controls,'Move into pen',()=>{
            const [slot,position]=places[Number(pick.value)]
            return act('restable',{slot,position})()
          })
        }else note(card,'Open a suitable spot in your ranch first.')
      }
    }
    clocks.push(({tick,blockTag})=>{
      const expired=o.open&&BigInt(blockTag)>=o.expiry
      const remaining=x.expiresAt>tick?x.expiresAt-tick:0n
      age.textContent='Max lifespan · '+lifetime(x.expiresAt-x.born,frame.speed)+
        (x.dead?'':' · '+lifetime(remaining,frame.speed)+' left')+' · Last fed at tick '+x.lastFed
      if(hunger){
        const left=x.lastFed+schedule.starve-tick
        hunger.textContent=(left>0n?'Starvation in '+lifetime(left,frame.speed)+' without food.':'Refresh to check feeding status.')+
          (x.inBag?' No meals in a bag.':' A feeder can extend this time.')
      }
      if(expired||!x.dead&&!remaining)age.textContent+=' · Refresh to check status.'
    })
  }
  const update=frame=>clocks.forEach(fn=>fn(frame))
  update({tick:frame.tick,blockTag:frame.height})
  ctx.onClock?.(update)
}

export async function renderMarket(host,ctx) {
  const {state,section,detail} = ctx
  host.replaceChildren()
  if (!state.active) return note(host,'Activate your account to trade.')
  const npc = section==='market'? null : state.npcs?.find(n => n.enabled && String(n.id)===String(detail?.npcId??2))
  if (section!=='market' && !npc) return note(host,'This merchant is unavailable.')
  if (npc && state.trade) return note(host,'Official trading and crafting are paused.')
  const live=!npc&&supportsAnimals(ctx.c)
  const buyback=!ctx.embedded&&npc&&section==='store'&&serves(npc,6,1)&&supportsAnimalBuyback(ctx.c)
  const animalTab=name=>live?['animals','mine'].includes(name):buyback&&name==='buyback'
  const routes=npc?(buyback?[['store','Shop goods'],['buyback','Sell animals']]:[]):
    [['orders','Listings'],['sell','Sell'],...(live?[['animals','Animal listings'],['mine','My animals']]:[])]
  const initial=animalTab(detail?.animalTab)?detail.animalTab:
    buyback&&BigInt(npc.categories)===64n?'buyback':
    routes.some(([id])=>detail?.marketPage===id)?detail.marketPage:
    npc?section:detail?.sellBeer?'sell':'orders'
  const tabs=routes.length?panelTabs(host,routes,{label:npc?.name||'Player market',initial,
    onChange:name=>ui.view(name)}):null
  const mount=tabs?.panes[initial]||host
  const top = el(mount,'div',null,'kit-header npc-meta')
  if(npc&&!ctx.embedded)el(top,'h3',npc.name+(section==='craft'?' · Crafting':' · Shop'))
  note(top,price(state.balance))
  const status = note(mount,'')
  status.setAttribute('role','status')
  const content = el(mount,'div',null,'stack')
  function attach(name){
    const pane=tabs?.panes[name]
    if(pane&&pane!==top.parentNode){
      pane.append(top)
      pane.append(status)
      pane.append(content)
    }
  }
  let busy = false
  const ui = {ctx}
  ui.run = async (fn,progress='Checking availability…',{trigger,feedback=status}={})=>{
    if (busy || !host.contains(status)) return
    busy = true
    const label=trigger?.textContent
    if(trigger){
      trigger.textContent=progress
      trigger.setAttribute('aria-busy','true')
      feedback.hidden=true
      status.hidden=true
    }else{
      status.hidden = false
      status.textContent = progress
    }
    const controls = [...host.querySelectorAll('button:enabled,select:enabled,input:enabled')]
    controls.forEach(n=>{ n.disabled=true })
    content.inert = !trigger
    try {
      await fn()
      feedback.hidden = true
    } catch (e) {
      if(!host.contains(feedback)||host.isConnected===false)return
      feedback.textContent = e?.code==='CALL_EXCEPTION'?
        (trigger?'No quote available. Check the quantity or refresh the shop.':'This action is unavailable. Refresh to check the latest conditions.'):
        e?.shortMessage || e?.message || 'Refresh and try again.'
      feedback.hidden=false
      // Nearest-edge scrolling puts the entire message behind the sticky tabs.
      if(!host.closest?.('[hidden]'))feedback.scrollIntoView?.({block:'center'})
    } finally {
      if(trigger){
        trigger.textContent=label
        trigger.setAttribute('aria-busy','false')
      }
      content.inert = false
      controls.forEach(n=>{ n.disabled=false })
      busy = false
    }
  }
  ui.submit = (build,review) => ui.run(async()=>{
    const plan = await build()
    if(!host.contains(status)||host.isConnected===false||host.closest?.('[hidden]'))return
    if(review){
      if(!host.contains(review.trigger))return
      ctx.checkCounter?.()
    }
    await ctx.send(plan)
  },review?.progress,review)
  ui.view = (name,end,focus)=>ui.run(async()=>{
    attach(name)
    ctx.onClock?.(null)
    if(detail)detail.marketPage=name
    if((live||buyback)&&detail){
      detail.animalTab=animalTab(name)?name:null
      detail.animalEnd=end
      detail.animalSerial=focus
    }
    content.replaceChildren()
    if(animalTab(name))return livestock(content,ui,name,end,focus,npc)
    if (name==='orders') return orders(content,ui,end)
    if (name==='craft') return workshop(content,ui,npc)
    return picker(tile(content),ui,npc)
  },'Loading goods…')
  if(ctx.refresh)button(top,'Refresh',()=>ui.run(()=>ctx.refresh())).className='secondary'
  await ui.view(initial,detail?.animalEnd,detail?.animalSerial)
}
