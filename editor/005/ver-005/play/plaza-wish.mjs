import {panelTabs} from './panel-tabs.mjs?v=d04b8ba9a86d74f4'
import {receipt,seedWei,treasuryBalance} from './practice.mjs?v=d04b8ba9a86d74f4'
// The Editor has no signer and never reads wallet funds. Practice outcomes live
// only as long as their training farm. The wallet build reads a single block.
import {practiceInventory,deliverPracticePrize} from './discard-practice.mjs?v=d04b8ba9a86d74f4'
const unit=10n**18n
const month=30n*900n
const choices=[1,5,10]
const defaults={playerLimit:1n,globalLimit:13n}
const ledgers=new WeakMap()
const check=(ok,message)=>{if(!ok)throw Error(message)}
const num=n=>n.toLocaleString('en-US')
const seed=wei=>decimal(wei,18)
function decimal(wei,digits){
  const scale=10n**BigInt(digits)
  const part=String(wei%scale).padStart(digits,'0').replace(/0+$/,'')
  return num(wei/scale)+(part?'.'+part:'')
}
function ledger(s){
  if(!ledgers.has(s))ledgers.set(s,{
    mature:false,calendarOffset:0n,monthly:new Map(),limits:defaults,latest:0n
  })
  return ledgers.get(s)
}
function editorLimits(){
  try{
    const v=JSON.parse(localStorage.getItem('blockshire:wish-limits:1'))
    if(Array.isArray(v)&&v.length===2&&v[0]>0&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff)){
      return {playerLimit:BigInt(v[0]),globalLimit:BigInt(v[1])}
    }
  }catch{}
  return defaults
}
export function wishRewards(s){
  // Produce, chickens and tools with native practice actions bypass this list.
  return [...(s.practicePrizes||[])].map(([id,count])=>({id,count}))
}
export function practiceQuote(s,amount){
  check(choices.includes(amount),'Choose 1, 5 or 10 SEED.')
  const reserve=seedWei(treasuryBalance(s))
  const {mature,calendarOffset,monthly,limits,latest,reward}=ledger(s)
  // The age switch changes eligibility only. Moving the pool calendar forward
  // never ages crops or animals, and switching back cannot restore a used wish.
  const tick=BigInt(s.tick)+calendarOffset
  const monthIndex=tick/month
  const playerUsed=monthly.get(monthIndex)||0n
  let total=0n,count=0n,value=0n
  const entries=practiceInventory(s).map(item=>{
    const weight=unit/BigInt(item.price+amount-1)*BigInt(item.count)
    total+=weight
    count+=BigInt(item.count)
    value+=BigInt(item.price)*BigInt(item.count)*unit
    return {...item,weight}
  })
  const available=count
  return {reserve,entries,total,count,value,available,latest,reward,
    monthIndex,ticksLeft:month-tick%month,playerUsed,globalUsed:playerUsed,...limits,
    wallet:seedWei(s.seed),age:BigInt(s.tick)+(mature?month+1n:0n),active:true,trial:mature}
}
function randomWord(){
  return crypto.getRandomValues(new Uint32Array(8)).reduce((v,n)=>(v<<32n)+BigInt(n),0n)
}
export function practiceWish(s,amount,word=randomWord()){
  const q=practiceQuote(s,amount)
  const reason=blocked(q,amount)
  check(!reason,reason)
  const book=ledger(s)
  let ticket=word%q.total
  const i=q.entries.findIndex(e=>(ticket-=e.weight)<0n)
  const item=q.entries[i]
  deliverPracticePrize(s,item)
  book.monthly.set(q.monthIndex,q.playerUsed+1n)
  book.latest++
  receipt(s,amount)
  s.seed-=amount
  return book.reward={collection:item.collection,id:item.id,token:item.id,price:item.price}
}

const same=(a,b)=>!!a&&!!b&&a.toLowerCase()===b.toLowerCase()
const binding='The Wishing Pool is unavailable on this deployment.'
// The pool may be installed once, after the round is deployed. Its only
// discovery source is the verified Genesis contract, never URL or scene data.
const wishABI=[
  'function game() view returns (address)',
  'function home() view returns (address)',
  'function seed() view returns (address)',
  'function store() view returns (address)',
  'function treasury() view returns (uint256,uint256,uint256,uint256)',
  'function escrowedSeed() view returns (uint256)',
  'function reserveBalance() view returns (uint256)',
  'function reserved() view returns (uint256)',
  'function requested() view returns (uint256)',
  'function inventoryPage(uint256,uint256) view returns (uint256,uint256,uint256)',
  'function status(address) view returns (bool,uint256,uint256,bool)',
  'function quota(address) view returns (uint256,uint256,uint256,uint256,uint256,uint256)',
  'function latest(address) view returns (uint256)',
  'function wishes(uint256) view returns (address,uint8,uint8,address,uint256,uint256)',
  'function resolved() view returns (uint256)',
  'function received(uint256) view returns (bool)',
  'function needsSnapshot(uint256) view returns (bool)',
  'function expired(uint256) view returns (bool)',
  'function wish(uint8) returns (uint256)',
  'function DISCARD_VERSION() view returns (uint256)',
  'function discard((address asset,uint256 id,uint256 units)[] entries)',
  'function claim(uint256)',
  'function settle()'
]
export async function bindWish({a,c,provider},Contract,at){
  check(c.Genesis.interface.hasFunction('wishingPool'),binding)
  const target=await c.Genesis.wishingPool(at)
  check(!/^0x0{40}$/i.test(target)&&(!a.WishingPool||same(target,a.WishingPool)),binding)
  const code=await provider.getCode(target,at.blockTag)
  check(code&&code!=='0x',binding)
  const pool=new Contract(target,wishABI,provider)
  const [game,home,store,currency]=await Promise.all([pool.game(at),pool.home(at),pool.store(at),pool.seed(at)])
  check(same(game,a.Genesis)&&same(home,a.Homestead)&&same(store,a.OfficialStore)&&same(currency,a.Seed),binding)
  a.WishingPool=target
  c.WishingPool=pool
  return code
}
async function treasury(pool,at){
  try{return await pool.treasury(at)}catch(error){
    // Large inventories can exceed an RPC's per-call gas budget. Never mix
    // blocks, estimate uncounted units or treat an incomplete scan as zero.
    if(!pool.inventoryPage||error.code==='ACTION_REJECTED')throw error
    const [balance,reserved]=await Promise.all([pool.reserveBalance(at),pool.reserved(at)])
    let count=0n,value=0n,cursor=0n
    do{
      const [n,v,next]=await pool.inventoryPage(cursor,32,at)
      check(!next||next>cursor,'Inventory scan failed.')
      count+=n
      value+=v
      cursor=next
    }while(cursor)
    return [balance,count,value,count>reserved?count-reserved:0n]
  }
}
export async function walletQuote({a,c,account,provider,discoverWish}){
  const at={blockTag:Number(await provider.send('eth_blockNumber',[]))}
  if(!c.WishingPool&&discoverWish)await discoverWish(at)
  const pool=c.WishingPool
  check(same(pool?.target,a.WishingPool)&&c.Genesis.wishingPool&&typeof pool.quota==='function',binding)
  const [registered,game,home,store,currency]=await Promise.all([
    c.Genesis.wishingPool(at),pool.game(at),pool.home(at),pool.store(at),pool.seed(at)
  ])
  check(same(registered,a.WishingPool)&&same(game,a.Genesis)&&same(home,a.Homestead)&&same(store,a.OfficialStore)&&same(currency,a.Seed),binding)
  const [[reserve,count,value,available],[active,age,pending,claimable],quota,latest,wallet,allowance,paused,requested]=await Promise.all([
    treasury(pool,at),pool.status(account,at),pool.quota(account,at),pool.latest(account,at),
    c.Seed.balanceOf(account,at),c.Seed.allowance(account,a.WishingPool,at),c.RoundPolicy.paused(4,at),pool.requested(at)
  ])
  const [monthIndex,ticksLeft,playerUsed,playerLimit,globalUsed,globalLimit]=quota
  const q={reserve,count,value,available,active,age,pending,claimable,latest,wallet,allowance,paused,block:at.blockTag,
    monthIndex,ticksLeft,playerUsed,playerLimit,globalUsed,globalLimit}
  check(validQuota(q),binding)
  // settle() always completes an outstanding inventory scan first.
  if(!claimable&&requested&&await pool.needsSnapshot(requested,at)){
    const expired=await pool.expired(requested,at)
    return {...q,settle:true,snapshot:true,scanId:requested,expired}
  }
  if(!latest)return q
  const [player,pledge,state,asset,token]=await pool.wishes(latest,at)
  check(same(player,account)&&(!pending||pending===latest),'The wish changed. Refresh the pool.')
  if(state===4n)return pledge?{...q,refunded:pledge}:{...q,cancelled:true}
  if(state===2n||state===3n){
    const collection=['Farm','Items','Wildlife','Houses','Farms','GenesisCharacters'].find(key=>same(asset,a[key]))
    let id=token
    if(collection==='Wildlife'||collection==='GenesisCharacters'||collection==='Houses'||collection==='Farms'){
      // A token serial number is not a design ID. A missing/burned token
      // must not hide a confirmed delivery or prevent a subsequent wish.
      id=null
      try{
        const traits=await c.Genesis.assetTraits(asset,token,at)
        if(traits.generation===1n)id=traits.typeId
      }catch{}
    }
    q.reward={collection,id,token}
  }else if(pending){
    // Genesis routes wishes under its high bit. Delivery is permissionless
    // and always goes to the original donor, in submission order.
    const next=await pool.resolved(at)+1n
    if(next<pending)q.ahead=next
    const [snapshot,expired]=await Promise.all([pool.needsSnapshot(next,at),pool.expired(next,at)])
    if(expired||snapshot)return {...q,settle:true,expired,snapshot}
    if(claimable)return q
    if(await pool.received(next,at))return {...q,settle:true}
    const request=(1n<<255n)|next
    const key=await c.RoundRandomness.vrfId(a.Genesis,request,at)
    if(key){
      const [consumer,stage,local]=await c.RoundRandomness.requests(key,at)
      if(same(consumer,a.Genesis)&&stage===2n&&local===request)q.relay=key
    }
  }
  return q
}
function validQuota(q){
  return [q.monthIndex,q.ticksLeft,q.playerUsed,q.playerLimit,q.globalUsed,q.globalLimit].every(n=>typeof n==='bigint'&&n>=0n)
    &&q.ticksLeft>0n&&q.ticksLeft<=month&&q.playerLimit>0n
}
function monthlyLimit(q){
  if(q.playerUsed>=q.playerLimit)return 'You’ve used all your wishes this game month.'
  if(q.globalLimit&&q.globalUsed>=q.globalLimit)return 'All rewards for this game month have been reserved.'
  return ''
}
function blocked(q,amount){
  if(q.pending)return 'Waiting for the random draw.'
  if(!validQuota(q))return binding
  if(!q.active)return 'Activate your account first.'
  if(q.age<=month)return 'Wishes unlock after 30 game days. '+num(month+1n-q.age)+' ticks left.'
  if(q.paused)return 'New wishes are paused.'
  if(!q.available)return 'The pool is empty. Check back when the treasury restocks.'
  const limit=monthlyLimit(q)
  if(limit)return limit
  if(q.wallet<BigInt(amount)*unit)return 'You need more SEED for this wish.'
  return ''
}
export function wishPlan(session,q,amount){
  const steps=[]
  let title,summary
  if(q.settle||q.pending&&(q.claimable||q.relay)){
    title=q.ahead?'Advance the wish queue':'Collect wish #'+q.pending
    summary=q.ahead?'Process earlier wishes first, starting with #'+q.ahead+'. Each reward goes to its original donor. Only network fees apply.':
      'Complete the existing draw. No additional SEED is charged.'
    if(q.settle){
      const id=q.scanId||q.ahead||q.pending
      if(q.expired&&q.scanId){
        title='Close expired inventory check'
        summary='Release the inventory lock. No SEED is charged for an incomplete inventory check.'
      }else if(q.expired){
        title='Close wish #'+id
        summary='Release the original monthly wish and return any SEED collected to the donor.'
      }else if(q.snapshot){
        title='Continue wish #'+id
        summary='Finish checking treasury inventory. The original donor pays the pledged SEED when the check succeeds.'
      }else if(!q.ahead)title='Complete wish #'+id
      steps.push({target:'WishingPool',method:'settle',args:[]})
    }
    else if(q.claimable)steps.push({target:'WishingPool',method:'claim',args:[q.pending]})
    else steps.push({target:'RoundRandomness',method:'deliver',args:[q.relay]})
  }else{
    check(choices.includes(amount),'Choose 1, 5 or 10 SEED.')
    const reason=blocked(q,amount)
    check(!reason,reason)
    title='Make a wish'
    summary='Donate '+amount+' SEED for one existing treasury NFT. This uses one monthly wish. Large inventories may take several steps. Payment occurs only after the inventory check succeeds.'
    const price=BigInt(amount)*unit
    if(q.allowance<price)steps.push({target:'Seed',method:'approve',args:[session.a.WishingPool,price]})
    steps.push({target:'WishingPool',method:'wish',args:[amount]})
  }
  return {title,summary,steps,validate:async()=>{
    await session.identity()
    const next=await walletQuote(session)
    check(next.latest===q.latest&&next.pending===q.pending&&next.claimable===q.claimable&&next.relay===q.relay&&
      next.ahead===q.ahead&&next.settle===q.settle&&next.snapshot===q.snapshot&&next.expired===q.expired&&next.scanId===q.scanId,
      'Your wish changed. Review the latest result.')
    if(!q.pending&&!q.settle){
      const reason=blocked(next,amount)
      check(!reason,reason)
      check(next.monthIndex===q.monthIndex&&next.playerUsed===q.playerUsed&&next.playerLimit===q.playerLimit&&next.globalLimit===q.globalLimit,
        'Monthly wishes changed. Review your updated limit.')
      check(next.allowance===q.allowance,'Your SEED approval changed. Review the updated request.')
    }
  }}
}

function add(parent,tag,text,cls){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!=null)el.textContent=text
  parent.append(el)
  return el
}
function button(parent,text,click,cls='secondary'){
  const el=add(parent,'button',text,cls)
  el.type='button'
  el.onclick=click
  return el
}
// The pool reports five custody addresses. The monetary ledger separately
// holds both the fiscal budget and the principal backing commodity trades.
// Only the Treasury tab needs these reads. Keep them off the donation path.
async function readFiscal({a,c},q,at){
  const policy=c.MonetaryPolicy
  check(same(policy?.target,a.MonetaryPolicy)&&same(a.Monetary,a.MonetaryPolicy)&&
    same(c.WishingPool.target,a.WishingPool),binding)
  const [cash,escrow,...accounts]=await Promise.all([
    c.Seed.balanceOf(a.MonetaryPolicy,at),c.WishingPool.escrowedSeed(at),
    policy.liquidity(at),policy.npc(at),policy.strategy(at),policy.ops(at),policy.market(at)
  ])
  // Budget getters use hundredths of SEED. Token balances and wish escrow
  // already use wei. The NPC figure includes commitments and village budgets.
  const [liquidity,npc,strategy,ops,market]=accounts.map(n=>n*10n**16n)
  const receipts=cash-liquidity-npc-strategy-ops-market
  check(receipts>=0n&&escrow<=q.reserve,binding)
  const fiscal=cash-liquidity+q.reserve-escrow
  return {fiscal,liquidity,npc,strategy,ops,market,pending:receipts+q.reserve-escrow,escrow}
}
function localFiscal(s,q){
  const m=s.market
  return {fiscal:q.reserve,liquidity:Object.values(m.pools).reduce((n,p)=>n+seedWei(p.reserve),0n),
    npc:seedWei(m.npc+m.livestock+m.events),strategy:seedWei(m.strategy),ops:seedWei(m.ops),
    market:seedWei(m.market),pending:seedWei(m.unallocated??0),escrow:0n}
}
function renderFunds(box,funds,usdc,valuation,q){
  box.replaceChildren()
  box.removeAttribute('aria-busy')
  const line=(parent,label,value,cls)=>{
    const row=add(parent,'div',null,cls)
    add(row,'span',label)
    add(row,'strong',value)
  }
  if(funds){
    const {fiscal,liquidity,npc,strategy,ops,market,pending,escrow}=funds
    line(box,'Total SEED',seed(fiscal+liquidity),'wish-sum')
    const budget=add(box,'div',null,'wish-budget')
    line(budget,'Treasury funds',seed(fiscal)+' SEED','wish-subtotal')
    line(budget,'Public budget',seed(npc))
    line(budget,'Strategic reserve',seed(strategy))
    line(budget,'Operations',seed(ops))
    if(market)line(budget,'Market budget',seed(market))
    if(pending)line(budget,'Unallocated funds',seed(pending))
    line(box,'Commodity pools',seed(liquidity)+' SEED','wish-subtotal')
    if(escrow)line(box,'Wish escrow · excluded',seed(escrow)+' SEED','wish-escrow')
  }else add(box,'small','SEED balances unavailable. Refresh to retry.','warn')
  line(box,'Test USDC',usdc==null?'Unavailable':decimal(usdc,6)+' USDC','wish-subtotal')
  if(funds){
    valuation.hidden=false
    add(valuation,'span','Treasury funds + NFTs at official prices')
    add(valuation,'strong',seed(funds.fiscal+q.value)+' SEED')
  }
}
function renderVault(vault,q,practice,editorMode,session,load){
  const header=add(vault,'div',null,'wish-line')
  add(header,'h3','Game treasury')
  add(header,'small',practice?(editorMode?'Editor practice':'Local practice'):'Block '+num(q.block))
  const box=add(vault,'div',null,'wish-funds')
  box.setAttribute('aria-live','polite')
  const stats=add(vault,'dl',null,'wish-stats')
  for(const [label,value] of [['Treasury NFTs',num(q.count)],['Available to win',num(q.available)],['NFT value · SEED',seed(q.value)]]){
    const cell=add(stats,'div')
    add(cell,'dt',label)
    add(cell,'dd',value)
  }
  const valuation=add(vault,'div',null,'wish-total')
  valuation.hidden=true
  if(q.available<q.count)add(vault,'small',num(q.count-q.available)+' reserved for pending wishes')
  button(vault,'Refresh treasury',load,'secondary')
  if(practice){
    renderFunds(box,localFiscal(practice,q),BigInt(practice.drawReceipts.usdc),valuation,q)
    return
  }
  // Each refresh owns a new box. An older response can never overwrite it.
  box.setAttribute('aria-busy','true')
  add(box,'small','Reading balances…')
  const at={blockTag:q.block}
  const {a,c}=session
  async function readUSDC(){
    return c.USDC.balanceOf(a.Treasury,at)
  }
  return Promise.allSettled([readFiscal({a,c},q,at),readUSDC()])
    .then(([funds,usdc])=>renderFunds(box,funds.value,usdc.value,valuation,q))
}
export function showWish({host,design,practice,session,editorMode,repaint,send,openRelease}){
  let openVault
  const tabs=panelTabs(host,[['wish','Wish'],['vault','Treasury'],['rules','Rules']],{label:'Wishing Pool',
    onChange:key=>{if(key==='vault')return openVault?.()}})
  const {wish:root,vault,rules}=tabs.panes
  if(openRelease){
    const entry=button(host,'Genesis draw  ›',openRelease,'text wish-genesis')
    entry.setAttribute('aria-label','Open Genesis draw')
  }
  if(practice)ledger(practice).limits=editorMode?editorLimits():defaults
  const clear=()=>{openVault=null;for(const pane of [root,vault,rules])pane.replaceChildren()}
  function loading(text,failed=false){
    clear()
    for(const pane of [root,vault,rules]){
      add(pane,'p',text,failed?'warn':'muted')
      if(failed)button(pane,'Refresh',load)
    }
  }
  const art=(p,reward)=>{
    const row=design.rows.find(r=>r.collection===reward.collection&&String(r.id)===String(reward.id))
    if(row?.image){
      const img=add(p,'img')
      img.alt=''
      img.src=row.image
    }
    return (row?.name||reward.collection||'NFT')+(practice||reward.token==null?'':' #'+reward.token)
  }
  let amount=1,busy=false,timer
  const alive=()=>root.isConnected&&(!root.closest('dialog')||root.closest('dialog').open)
  async function load(){
    clearTimeout(timer)
    if(!alive()||busy)return
    busy=true
    if(tabs.active==='vault')vault.setAttribute('aria-busy','true')
    root.setAttribute('aria-busy','true')
    try{
      const q=practice?practiceQuote(practice,amount):await walletQuote(session)
      if(alive())render(q)
    }catch(e){
      loading(e.message===binding?binding:'Could not verify the treasury. Check your wallet and refresh.',true)
    }finally{
      busy=false
      root.removeAttribute('aria-busy')
      vault.removeAttribute('aria-busy')
    }
  }
  function render(q){
    clearTimeout(timer)
    clear()
    openVault=()=>{
      openVault=null
      return renderVault(vault,q,practice,editorMode,session,load)
    }
    if(practice||tabs.active==='vault')openVault()
    const usage=add(rules,'div',null,'wish-line wish-usage')
    add(usage,'small','Monthly wishes · '+num(q.playerUsed)+' / '+num(q.playerLimit)+' used')
    if(q.globalLimit)add(usage,'small','All players · '+num(q.globalUsed)+' / '+num(q.globalLimit))
    add(usage,'small','Next month in '+num(q.ticksLeft)+' ticks')
    add(rules,'p','Each wish draws one available treasury NFT. Commodity pool funds and stock stay in the market. Higher-priced NFTs are rarer. Larger donations improve your odds. All amounts share the same limit.','wish-rule')
    if(!practice)add(rules,'small','Confirm the donation amount in your wallet.')
    if(q.cancelled)add(root,'p','Wish #'+q.latest+' cancelled. No SEED charged. The original month’s wish was restored.','wish-lock')
    if(q.refunded)add(root,'p','Wish #'+q.latest+' refunded. '+q.refunded+' SEED returned and the original month’s wish restored.','wish-lock')
    if(q.reward){
      const box=add(root,'div',null,'wish-won')
      box.setAttribute('role','status')
      const name=art(box,q.reward)
      const caption=add(box,'div')
      add(caption,'small',q.pending?'Your wish is ready':'Last wish · Delivered to your '+(practice?'practice bag':'wallet'))
      add(caption,'h3',name)
      add(box,'b','Wish #'+q.latest)
    }
    if(q.pending||q.settle){
      if(q.ahead)add(root,'small','Wish #'+q.pending+' is queued behind #'+q.ahead+'.')
      if(!q.claimable&&!q.relay&&!q.settle){
        add(root,'p',blocked(q,amount),'muted')
        button(root,'Check wish #'+q.pending,load)
        timer=setTimeout(load,8000)
        return
      }
      if(q.snapshot&&!q.expired)add(root,'p','Wish #'+q.scanId+' is checking the treasury. Anyone can continue. The donor pays only when the check succeeds.','muted')
      if(q.expired)add(root,'p',q.scanId?'Inventory check expired. No SEED charged.':'Closing this wish returns any SEED collected to the original donor.','muted')
      button(root,q.expired?'Close expired wish':q.snapshot?'Continue inventory check':q.ahead?'Advance the queue':q.claimable?'Collect NFT':'Complete draw',submit,'wish-go')
      button(root,'Refresh treasury',load,'text')
      return
    }
    const balances=add(root,'div',null,'wish-balance')
    add(balances,'span','Your balance')
    add(balances,'b',seed(q.wallet)+' SEED')
    const intro=add(root,'div',null,'wish-intro')
    const mark=add(intro,'img')
    mark.src='./sprout.svg'
    mark.alt=''
    add(intro,'h3','Choose a donation')
    add(intro,'small','One random treasury NFT per wish.')
    const choose=add(root,'div',null,'wish-tiers')
    choose.setAttribute('role','group')
    choose.setAttribute('aria-label','Donation in SEED')
    for(const n of choices){
      const b=button(choose,'+'+n+' SEED',()=>{
        if(busy)return
        amount=n
        render(practice?practiceQuote(practice,amount):q)
        root.querySelector('[aria-pressed="true"]').focus({preventScroll:true})
      },'')
      b.setAttribute('aria-pressed',String(amount===n))
    }
    if(practice&&q.available){
      const odds=add(rules,'div',null,'wish-odds')
      for(const entry of q.entries){
        const cell=add(odds,'div')
        const name=art(cell,entry)
        add(cell,'span',name)
        add(cell,'strong',(Number(entry.weight)/Number(q.total)*100).toFixed(1)+'%')
        add(cell,'small',entry.price+' SEED · ×'+entry.count)
      }
      add(rules,'small','Practice inventory and odds. No wallet transaction.','wish-note')
    }
    const reason=blocked(q,amount)
    if(reason)add(root,'p',reason,'wish-lock')
    const main=button(root,'Make a wish · '+amount+' SEED',submit,'wish-go')
    main.disabled=!!reason
    add(root,'small',num(q.playerUsed)+' / '+num(q.playerLimit)+' wishes used this month','wish-quota')
    if(editorMode&&practice){
      const demo=add(root,'details',null,'wish-preview')
      add(demo,'summary','Editor controls')
      const controls=add(demo,'div',null,'wish-controls')
      if(q.age<=month||q.trial)button(controls,q.trial?'Use actual practice age':'Simulate an account over 30 days old',()=>{
        ledger(practice).mature=!q.trial
        load()
      },'secondary wish-demo')
      if(q.age>month&&q.available&&monthlyLimit(q))button(controls,'Simulate next month',()=>{
        ledger(practice).calendarOffset+=q.ticksLeft
        load()
      },'secondary wish-demo')
    }
    if(!practice){
      if(q.active&&(q.age<=month||monthlyLimit(q)))timer=setTimeout(load,15000)
    }
    async function submit(e){
      if(busy||!alive())return
      clearTimeout(timer)
      busy=true
      e.currentTarget.disabled=true
      try{
        if(practice){
          practiceWish(practice,amount)
          repaint()
        }else await send(wishPlan(session,q,amount))
      }finally{
        busy=false
        if(alive())load()
      }
    }
  }
  loading('Reading treasury…')
  return load()
}
