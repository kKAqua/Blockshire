// Paid Genesis releases and ordinary wishes have independent contracts and
// permissions. Only the Wishing Pool opens this screen. Mail can navigate to
// the fountain, but never supplies a transaction, price or destination.
const seed=10n**18n
const changed='This release changed. Refresh the Wishing Pool and review the new terms.'
const ensure=(value,reason=changed)=>{if(!value)throw Error(reason)}
const unsigned=n=>typeof n==='bigint'&&n>=0n&&n<1n<<256n
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase()
const names=['','Houses','Farms']
const heading=['','House','Farm']
const remaining=b=>b.supply-b.sold
const stock=b=>remaining(b)===0?'Sold out':!b.open?'Closed':remaining(b)+' / '+b.supply+' left'
function price(b){
  if(b.currency==='Seed')return (b.price/seed).toLocaleString('en-US')+' SEED'
  const part=String(b.price%1000000n).padStart(6,'0').replace(/0+$/,'')
  return String(b.price/1000000n)+(part?'.'+part:'')+' test USDC'
}
const asset=(rows,category,id)=>rows.find(r=>r.collection===names[category]&&String(r.id)===String(id))
const title=(rows,category,id)=>asset(rows,category,id)?.name||heading[category]+' design '+id
const eligible=(b,i)=>!b.remaining||b.remaining[i]>0
const pool=(b,rows)=>b.weights.map((w,i)=>w>0&&eligible(b,i)?title(rows,b.category,i):null).filter(Boolean)

const abi=[
  'function game() view returns(address)',
  'function characterName(uint256) view returns(string)',
  'function renameCharacter(uint256,string)',
  'function renameFee() view returns(uint256)',
  'function paidRename(uint256,string,uint256)',
  'function starterRecovery(uint256) view returns(uint64 expiresAt,uint8 pending,bool harvested,bool used)',
  'function starterPlanting(uint256) view returns(address player,uint256 farm,uint8 crop,uint8 remaining,bool assigned)',
  'function everEquipped(uint256) view returns(bool)',
  'function currentBatch() view returns(uint256)',
  'function batch(uint256) view returns(uint8,address,uint256,uint8,uint8,uint8,bool,uint64[3])',
  'function paidRequest(address) view returns(uint256)',
  'function tickets(uint256) view returns(address,uint256,uint8,uint256)',
  'function starterLeft(uint8) view returns(uint256)',
  'function canStart(address,uint8) view returns(bool)',
  'function settled() view returns(uint256)',
  'function received(uint256) view returns(bool)',
  'function settlePaid()',
  'function claimPaid()',
  'function buyDraw(uint256,address,uint256) returns(uint256)'
]
export async function bindPaidDraw(c,a,provider,Contract,digest){
  if(!c.Genesis.interface.hasFunction('paidDraw'))return
  const blockTag=await provider.getBlockNumber()
  const address=await c.Genesis.paidDraw({blockTag})
  ensure(/^0x[0-9a-f]{40}$/i.test(address)&&BigInt(address)>0n&&(!a.PaidDraw||a.PaidDraw===address),'Missing Genesis draw service.')
  const code=await provider.getCode(address,blockTag)
  ensure(code&&code!=='0x','Missing Genesis draw service.')
  const service=new Contract(address,abi,provider)
  ensure(await service.game({blockTag})===a.Genesis,'Unexpected Genesis draw service.')
  a.PaidDraw=address
  c.PaidDraw=service
  return {address,codeHash:digest(code)}
}

async function readBatch({c,a},id,at){
  const [category,token,cost,supply,sold,pending,open,weights]=await c.PaidDraw.batch(id,at)
  const currency=same(token,a.Seed)?'Seed':same(token,a.USDC)?'USDC':null
  ensure((category===1n||category===2n)&&currency&&unsigned(cost)&&cost>0n&&
    (currency==='Seed'?cost%seed===0n&&cost<=160000n*seed:cost<=1000000000n)&&
    [supply,sold,pending].every(unsigned)&&supply>0n&&supply<=39n&&sold<=supply&&pending<=sold&&
    typeof open==='boolean'&&weights.length===3&&weights.every(unsigned)&&weights.some(x=>x>0n))
  return {id,category:Number(category),currency,token,price:cost,supply:Number(supply),
    sold:Number(sold),pending:Number(pending),open,weights:Array.from(weights)}
}

// An active wallet can visit from the pack lobby while its management
// pass is unequipped. In the world, use the town fountain as before.
export function canOpenPool(state,scene){
  return !!state?.active&&(!state.playing||scene==='market')
}

export async function readRelease(ctx){
  const {c,a,account,provider}=ctx
  const at={blockTag:await provider.getBlockNumber()}
  const [id,latest,enabled,paused]=await Promise.all([
    c.PaidDraw.currentBatch(at),c.PaidDraw.paidRequest(account,at),
    c.Genesis.active(account,at),c.RoundPolicy.paused(2,at)
  ])
  ensure(unsigned(id)&&unsigned(latest)&&enabled)
  if(!id){ensure(!latest);return null}
  const b=await readBatch(ctx,id,at)
  const token=c[b.currency]
  const [balance,allowance,[,free]]=await Promise.all([
    token.balanceOf(account,at),token.allowance(account,a.PaidDraw,at),
    c.AttributeRegistry.genesisAvailability(b.category,at)
  ])
  ensure(unsigned(balance)&&unsigned(allowance)&&free.length===3&&free.every(unsigned))
  const batch={...b,paused,balance,allowance,remaining:Array.from(free,Number)}
  if(latest){
    const [owner,batchId,stage,tokenId]=await c.PaidDraw.tickets(latest,at)
    ensure(same(owner,account)&&batchId>0n&&batchId<=id&&[2n,3n,4n].includes(stage)&&unsigned(tokenId))
    const previous=batchId===id?b:await readBatch(ctx,batchId,at)
    const ticket=batch.ticket={id:latest,category:previous.category,batchId,state:Number(stage),tokenId}
    if(stage===2n){
      const head=ticket.head=await c.PaidDraw.settled(at)+1n
      ensure(head<=latest)
      if(await c.PaidDraw.received(head,at)){
        ticket.ready=true
        return batch
      }
      const localId=(1n<<254n)|head
      const key=await c.RoundRandomness.vrfId(a.Genesis,localId,at)
      ensure(unsigned(key)&&key>0n)
      const req=await c.RoundRandomness.requests(key,at)
      ensure(same(req.consumer,a.Genesis)&&req.localId===localId)
      if(req.state===2n)ticket.relay=key
    }
  }
  return batch
}

function blocked(b){
  if(b.ticket?.state===2)return 'Waiting for the draw. Your payment is already recorded.'
  if(b.ticket?.state===3)return 'Claim your reserved NFT first.'
  if(!remaining(b))return 'Sold out'
  if(!b.open)return 'This release has ended.'
  if(b.remaining&&b.weights.every((w,i)=>!w||!eligible(b,i)))return 'No eligible designs remain.'
  if(b.paused)return 'Draws are paused.'
  if(b.balance<b.price)return 'Insufficient '+(b.currency==='Seed'?'SEED':'test USDC')+'.'
  return ''
}
export function releasePlan(ctx,b){
  const {a,rows}=ctx
  const {ticket:t}=b
  const steps=[]
  let label,summary
  if(t?.state===2&&t.ready){
    label='Resolve draws'
    summary='Resolve available draws in purchase order, starting with #'+t.head+'. There is no additional draw fee.'
    steps.push({target:'PaidDraw',method:'settlePaid',args:[]})
  }else if(t?.state===2){
    ensure(t.relay)
    label='Deliver draw #'+t.head
    summary='Deliver the recorded result for the next draw in the queue. There is no additional draw fee.'
    steps.push({target:'RoundRandomness',method:'deliver',args:[t.relay]})
  }else if(t?.state===3){
    label='Claim '+title(rows,t.category,t.tokenId)
    summary='Mint the reserved NFT from release #'+t.batchId+' into your wallet. There is no additional draw fee.'
    steps.push({target:'PaidDraw',method:'claimPaid',args:[]})
  }else{
    ensure(!blocked(b),blocked(b))
    ensure(same(b.token,a[b.currency])&&a.PaidDraw&&pool(b,rows).length)
    label='Draw one Genesis '+heading[b.category].toLowerCase()
    summary='Spend '+price(b)+' for a random NFT from release #'+b.id+'. Eligible designs now include '+pool(b,rows).join(', ')+
      '. Sold-out designs drop out before selection. The NFT goes to your wallet without changing equipment.'
    if(b.allowance<b.price)steps.push({target:b.currency,method:'approve',args:[a.PaidDraw,b.price]})
    steps.push({target:'PaidDraw',method:'buyDraw',args:[b.id,b.token,b.price]})
  }
  return {title:label,summary,steps,validate:async()=>{
    const live=await readRelease(ctx)
    ensure(live&&live.ticket?.head===t?.head&&live.ticket?.ready===t?.ready&&live.ticket?.id===t?.id&&live.ticket?.state===t?.state&&live.ticket?.relay===t?.relay&&live.ticket?.batchId===t?.batchId)
    ensure(live.ticket?.tokenId===t?.tokenId&&live.ticket?.category===t?.category)
    if(!t||t.state===4)ensure(!blocked(live)&&b.id===live.id&&b.category===live.category&&b.price===live.price&&
      b.currency===live.currency&&b.supply===live.supply&&b.sold===live.sold&&b.pending===live.pending&&
      b.weights.every((w,i)=>w===live.weights[i])&&b.remaining.every((n,i)=>n===live.remaining[i])&&
      (live.allowance<live.price)===(b.allowance<b.price))
  }}
}

function add(host,tag,text,cls){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(cls)el.className=cls
  host.append(el)
  return el
}
function button(host,label,act,cls='secondary'){
  const b=add(host,'button',label,cls)
  b.type='button'
  b.onclick=()=>{if(!b.disabled&&b.isConnected!==false)return act()}
  return b
}
function face(host,row){
  if(!row?.image)return
  const pic=add(host,'img')
  pic.alt=''
  pic.src=row.image
}
export async function renderRelease(host,ctx){
  const {practice,rows}=ctx
  const back=()=>ctx.open('wish')
  const bar=add(host,'div',null,'wish-line')
  button(bar,'‹ Wishing Pool',back,'text')
  if(practice)add(bar,'small','Practice · No wallet')
  const root=add(host,'section',null,'release-pool')
  root.setAttribute('aria-live','polite')
  let busy=false,timer
  const alive=()=>root.isConnected!==false&&(!root.closest?.('dialog')||root.closest('dialog').open)
  async function sync(){
    clearTimeout(timer)
    if(!alive()||busy)return
    busy=true
    try{
      const b=practice?await ctx.previewRelease():await readRelease(ctx)
      if(!alive())return
      root.replaceChildren()
      if(!b){
        add(root,'p','No Genesis release is open. Check your house mailbox for new releases.')
        return
      }
      const {ticket:t}=b
      const headingRow=add(root,'div',null,'wish-line')
      add(headingRow,'h3','Genesis '+names[b.category]+' · #'+b.id)
      add(headingRow,'strong',stock(b))
      if(t){
        const receipt=add(root,'article',null,'wish-won')
        const id=Number(BigInt(t.tokenId)&0xffffffffn)
        if(t.state>2)face(receipt,asset(rows,t.category,id))
        const text=add(receipt,'div')
        add(text,'small','Release #'+t.batchId+' · '+(t.state===2?'Paid':t.state===3?'Reserved':practice?'Added to your practice wardrobe':'Minted to your wallet'))
        add(text,'h3',t.state===2?'Drawing…':title(rows,t.category,id)+(t.state===4?' #'+t.tokenId:''))
        if(t.state===4)button(receipt,'Wardrobe',()=>ctx.open('wardrobe',{wardrobeTab:'farms'}))
      }
      const odds=add(root,'div',null,'release-designs')
      const weights=b.weights.map((w,i)=>eligible(b,i)?BigInt(w):0n)
      const total=weights.reduce((a,x)=>a+x,0n)
      for(let i=0;i<3;i++){
        if(!Number(b.weights[i]))continue
        const cell=add(odds,'div')
        face(cell,asset(rows,b.category,i))
        add(cell,'strong',title(rows,b.category,i))
        const chance=weights[i]&&total?(Number((weights[i]*10000n+total/2n)/total)/100):0
        add(cell,'small',weights[i]?(chance?chance+'%':'<0.01%'):'Sold out')
      }
      add(root,'small','Current odds. Designs leave the pool when sold out. Pending draws can change the odds before your result arrives.','muted')
      const terms=add(root,'div',null,'wish-line')
      add(terms,'span','Your balance')
      add(terms,'strong',price({...b,price:b.balance}))
      add(root,'p','Any active wallet can draw, even without a character. One NFT per draw. Monthly wishes and equipment stay unchanged.','wish-rule')
      add(root,'p','Draw price · '+price(b),'muted')
      const reason=blocked(b)
      if(reason)add(root,'p',reason,'wish-lock')
      const collect=t?.state===3||t?.relay||t?.ready
      if(collect||!reason){
        const label=collect?(t.state===3?'Claim NFT':t.ready?'Resolve draws':'Deliver result'):(practice?'Practice draw':'Draw one')+' · '+price(b)
        const buy=button(root,label,async()=>{
          if(busy||!alive())return
          busy=true
          buy.disabled=true
          try{
            if(practice)await ctx.buyPreview(b)
            else await ctx.send(releasePlan(ctx,b))
          }catch{add(root,'p',changed,'warn')}
          finally{busy=false;if(alive())await sync()}
        },'wish-go')
      }
      if(!practice&&t?.state===2&&!collect)timer=setTimeout(sync,6000)
    }catch{
      if(alive()){
        root.replaceChildren()
        add(root,'p','Could not verify the release. Refresh before drawing.','warn')
      }
    }finally{busy=false}
  }
  add(root,'p','Reading release…')
  button(bar,'Refresh',sync)
  await sync()
}

function mailKey({account,a},house){return ['blockshire','mail',a.PaidDraw,account,house].join(':')}
function lastSeen(ctx,house){
  try{return BigInt(localStorage.getItem(mailKey(ctx,house))||0)}catch{return 0n}
}
// Read receipts are local display preferences. Delivery comes from the roster
// history, so buying a used house never reveals its previous owner's mail.
export async function hasMail(ctx,house,at){
  if(house==null||!ctx.c.PaidDraw)return false
  return await ctx.c.FarmRoster.mailCount(ctx.account,house,at)>lastSeen(ctx,house)
}
export async function renderMail(host,ctx){
  const {rows,practice}=ctx
  const bar=add(host,'div',null,'wish-line')
  button(bar,'Requests',()=>ctx.open('tasks'))
  button(bar,'Go to Wishing Pool',ctx.goToPool,'wish-go')
  let count,letters,house,at
  if(practice)letters=await ctx.previewMail()
  else{
    const {c,account,state}=ctx
    house=state.journey.draws[1].equippedToken
    at={blockTag:await ctx.provider.getBlockNumber()}
    ensure(house!=null&&await c.FarmRoster.houseOf(account,BigInt(state.farmRoster.active),at)===house)
    count=await c.FarmRoster.mailCount(account,house,at)
    add(host,'small','House #'+house+' · '+count+' notices','muted')
  }
  let cursor=practice?letters.length:Number(count)
  if(!cursor)return add(host,'p','No new releases for this house.')
  const list=add(host,'section',null,'release-pool')
  const earlier=button(host,'Older notices',()=>load())
  async function load(){
    earlier.disabled=true
    const end=Math.max(0,cursor-5)
    try{
      for(;cursor>end;cursor--){
        const id=practice?null:await ctx.c.FarmRoster.mailAt(ctx.account,house,cursor-1,at)
        const b=practice?letters[letters.length-cursor]:await readBatch(ctx,id,at)
        const card=add(list,'article',null,'release-mail')
        add(card,'small','Genesis '+names[b.category]+' · Release #'+b.id)
        add(card,'h3',b.weights.map((w,i)=>w>0?title(rows,b.category,i):null).filter(Boolean).join(' · '))
        add(card,'p',price(b)+' per draw · '+b.supply+' offered · '+stock(b))
      }
      if(!practice&&host.isConnected!==false){
        try{localStorage.setItem(mailKey(ctx,house),String(count))}catch{}
        ctx.readMail?.()
      }
    }catch{add(host,'p','Could not read all notices. Reopen the mailbox to try again.','warn')}
    finally{earlier.hidden=!cursor;earlier.disabled=false}
  }
  await load()
}

// The noticeboard can open a panel, never choose a token, fee, name or spender.
// Read all four conditions at one block and repeat before authorizing payment.
const renameChanged='The character or price changed. Refresh and review the name again.'
const renameValid=text=>typeof text==='string'&&/^[A-Za-z0-9]{1,10}$/.test(text)
const coins=value=>(value/seed).toLocaleString('en-US')+' SEED'
export async function readPaidRename({c,a,state,account,provider}){
  const id=state?.journey?.draws?.[0]?.equipped
  ensure(state?.active&&state.playing&&unsigned(id)&&a.PaidDraw,renameChanged)
  const at={blockTag:await provider.getBlockNumber()}
  const [active,gear,owner,used,name,fee,balance,allowance]=await Promise.all([
    c.Genesis.active(account,at),c.Homestead.equipped(account,at),c.GenesisCharacters.ownerOf(id,at),
    c.PaidDraw.everEquipped(id,at),c.PaidDraw.characterName(id,at),c.PaidDraw.renameFee(at),
    c.Seed.balanceOf(account,at),c.Seed.allowance(account,a.PaidDraw,at)
  ])
  ensure(active&&gear.hasCharacter&&gear.character===id&&same(owner,account)&&used&&
    (name===''||renameValid(name))&&unsigned(fee)&&fee%seed===0n&&fee<=10000n*seed&&
    unsigned(balance)&&unsigned(allowance),renameChanged)
  return {id,name,fee,balance,allowance}
}
export function paidRenamePlan(ctx,q,name){
  ensure(renameValid(q.name)&&renameValid(name)&&q.name!==name&&q.fee>0n&&q.balance>=q.fee,renameChanged)
  const steps=[]
  if(q.allowance<q.fee)steps.push({target:'Seed',method:'approve',args:[ctx.a.PaidDraw,q.fee]})
  steps.push({target:'PaidDraw',method:'paidRename',args:[q.id,name,q.fee]})
  return {title:'Rename character #'+q.id,
    summary:'Pay '+coins(q.fee)+' to the game treasury to change '+q.name+' to '+name+'. This cancels any listing for this character. The new name follows the NFT.',
    steps,validate:async()=>{
      const next=await readPaidRename(ctx)
      ensure(q.id===next.id&&q.fee===next.fee&&q.name===next.name&&next.balance>=next.fee&&
        next.allowance===q.allowance,renameChanged)
    }}
}
export async function renderPaidRename(host,ctx){
  const root=add(host,'section',null,'release-pool character-name')
  const live=()=>root.isConnected!==false&&(!root.closest?.('dialog')||root.closest('dialog').open)
  let busy=false
  async function load(){
    if(busy||!live())return
    busy=true
    root.replaceChildren()
    add(root,'p','Checking the equipped character and current price…','muted')
    try{
      const q=ctx.practice?await ctx.previewRename():await readPaidRename(ctx)
      if(!live())return
      root.replaceChildren()
      const bar=add(root,'div',null,'wish-line')
      add(bar,'h3','Character #'+q.id)
      add(bar,'strong',q.name||'Unnamed')
      if(ctx.practice)add(root,'small','Practice · No wallet','muted')
      if(!q.name){
        add(root,'p','Choose your first name for free in Wardrobe under Characters.')
        button(root,'Open Wardrobe',()=>ctx.open('wardrobe',{wardrobeTab:'characters'}))
        return
      }
      if(!q.fee){
        add(root,'p','Paid name changes are currently closed.')
        button(root,'Refresh',load)
        return
      }
      const cost=add(root,'div',null,'wish-line')
      add(cost,'span','Rename fee')
      add(cost,'strong',coins(q.fee))
      add(root,'small','Balance · '+coins(q.balance),'muted')
      if(q.balance<q.fee){
        add(root,'p','Insufficient SEED for this name change.','warn')
        button(root,'Refresh',load)
        return
      }
      const label=add(root,'label','New name · 1–10 letters (A–Z, a–z) or digits')
      const input=add(label,'input')
      input.type='text'
      input.autocomplete='off'
      input.autocapitalize='off'
      input.spellcheck=false
      input.required=true
      input.pattern='[A-Za-z0-9]{1,10}'
      input.placeholder='New character name'
      const summary=add(root,'p',null,'muted')
      summary.setAttribute('aria-live','polite')
      const review=button(root,'Review · '+coins(q.fee),async()=>{
        const next=input.value
        if(!live()||busy||!renameValid(next)||next===q.name)return
        busy=true
        input.disabled=review.disabled=true
        try{
          const ok=ctx.practice?await ctx.buyRename(q,next):await ctx.send(paidRenamePlan(ctx,q,next))
          if(ok&&live()){
            root.replaceChildren()
            add(root,'h3',next)
            add(root,'p','Name updated for character #'+q.id+'.')
          }
        }catch{if(live())add(root,'p',renameChanged,'warn')}
        finally{
          busy=false
          if(live()){input.disabled=false;update()}
        }
      },'wish-go')
      function update(){
        const next=input.value
        review.disabled=!renameValid(next)||next===q.name
        summary.textContent=!next?'The new name follows this NFT. It cancels any open listing.':
          next===q.name?'Choose a different name.':review.disabled?'Use 1–10 English letters or digits.':q.name+' → '+next
      }
      input.oninput=update
      update()
      button(root,'Refresh price',load,'text')
    }catch{
      if(live()){
        root.replaceChildren()
        add(root,'p',renameChanged,'warn')
        button(root,'Refresh',load)
      }
    }finally{busy=false}
  }
  await load()
}
