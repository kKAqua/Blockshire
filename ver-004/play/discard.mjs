// The bin only stages selections. A practice transfer or a verified wallet
// checkout is the sole point at which inventory can leave the player.
import {practiceDiscards,discardPractice} from './discard-practice.mjs?v=ce0a279d2fd01442'
import {walletDiscards,submitDiscards,discardRevocations} from './discard-wallet.mjs?v=ce0a279d2fd01442'

const types=new Set(['Farm','Items','Wildlife'])
const fmt=n=>n.toLocaleString('en-US')
const units=n=>fmt(n)+(n===1n?' NFT':' NFTs')
const serial=r=>r.collection+' #'+r.tokenId
function add(parent,tag,cls,text){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!=null)el.textContent=text
  parent.append(el)
  return el
}
function button(parent,label,cls,click,description){
  const b=add(parent,'button',cls,label)
  b.type='button'
  b.onclick=click
  if(description)b.setAttribute('aria-label',description)
  return b
}

export function discardRows(rows){
  const seen=new Set(),items=[]
  for(const row of rows){
    // Deliberately distinguish Farm (supplies) from Farms (land).
    if(!types.has(row.collection)||(!row.available&&!row.locked))continue
    const tokenId=BigInt(row.tokenId),available=row.locked?0n:BigInt(row.available)
    const key=serial({...row,tokenId})
    if(tokenId<=0n||available<0n||seen.has(key)||(row.collection==='Wildlife'&&available>1n))
      throw Error('Could not verify the backpack.')
    seen.add(key)
    items.push({...row,tokenId,available})
  }
  return items
}

export async function showDiscard({host,practice,design,session,send,repaint,editorMode}){
  const root=add(host,'div','discard')
  const alive=()=>root.isConnected&&(!root.closest('dialog')||root.closest('dialog').open)
  const rule='Transfers to the game treasury are final. You receive no SEED or reward.'
  let busy=false
  async function load(receipt){
    if(!alive()||busy)return
    busy=true
    root.replaceChildren()
    if(receipt)add(root,'div','discard-success',receipt).setAttribute('role','status')
    const loading=add(root,'p','muted','Checking your backpack…')
    try{
      const rows=practice?practiceDiscards(practice,design):await walletDiscards(session,design)
      const revoke=practice?[]:await discardRevocations(session)
      if(alive()){
        loading.remove()
        render(discardRows(rows),revoke)
      }
    }catch{
      if(!alive())return
      loading.remove()
      add(root,'p','warn','Could not verify your backpack. Check your connection and try again.')
      button(root,'Refresh','secondary',()=>load())
    }finally{busy=false}
  }
  function render(rows,revoke){
    const board=add(root,'div','discard-board')
    const head=add(board,'div','discard-intro')
    add(head,'span',null,'Choose items to send to the game treasury.')
    add(head,'small',null,practice?(editorMode?'Editor practice':'Local practice'):'Wallet')
    const columns=add(board,'div','discard-columns')
    function column(cls,title){
      const col=add(columns,'section',cls)
      const bar=add(col,'div','discard-bar')
      add(bar,'h3',null,title)
      return {list:add(col,'div','discard-list'),count:add(bar,'b')}
    }
    const bag=column('discard-bag','Backpack'),pending=column('discard-pending','To discard')
    const empty=add(pending.list,'div','discard-empty')
    add(empty,'i','discard-bin').setAttribute('aria-hidden','true')
    add(empty,'span',null,'Tap an item in your backpack to add it here.')
    if(!rows.length){
      const tip=practice&&!practice.claimed?'Visit the Workshop to claim your five starter tools.':'Harvest crops or collect animal products to fill your bag.'
      const intro=add(bag.list,'div','discard-empty')
      add(intro,'strong',null,'No items to discard')
      add(intro,'span',null,tip)
    }
    add(board,'small','discard-protection','Characters, houses and farms are protected. Unequip pets at Camp first.')
    const warning=add(board,'div','discard-note')
    add(warning,'strong',null,rule)
    add(warning,'span',null,'These NFTs can become Wishing Pool rewards.'+(practice?' Practice only. Your wallet stays disconnected.':' Transfers invalidate affected market listings.'))
    const water=add(warning,'span',null,'Water in discarded cans and buckets will be lost.')
    const notice=add(board,'div','discard-notice')
    notice.setAttribute('role','status')
    const actions=add(board,'div','discard-actions')
    const clear=button(actions,'Clear','secondary',()=>{
      if(busy)return
      for(const item of items)item.set(0n)
      sync()
    })
    const review=button(actions,'Review transfer','discard-review',reviewBatch)
    if(revoke.length){
      const names=revoke.map(step=>step.target).join(' and ')
      button(board,'Revoke bin access · '+names,'secondary',async()=>{
        if(busy||!alive())return
        busy=true
        board.inert=true
        try{
          await send({title:'Revoke bin access',steps:revoke,
            summary:'Remove Wishing Pool transfer permission for all '+names+' items. Your inventory stays unchanged.'})
        }finally{
          busy=false
          if(alive())await load()
        }
      })
    }
    const items=[]
    const selected=()=>items.filter(i=>i.amount>0n).map(i=>({...i.row,amount:i.amount}))
    function sync(){
      const batch=selected()
      const count=batch.reduce((n,r)=>n+r.amount,0n)
      const available=rows.reduce((n,r)=>n+r.available,0n)
      const invalid=items.some(i=>i.invalid)
      clear.disabled=busy||!count
      review.disabled=busy||!count||invalid
      bag.count.textContent=fmt(available-count)
      pending.count.textContent=fmt(count)
      empty.hidden=!!count
      water.hidden=!batch.some(r=>r.collection==='Items'&&(r.tokenId===7002n||r.tokenId===7003n))
      notice.textContent=invalid?'Enter a whole number within the available quantity.':''
      review.textContent=busy?'Checking…':count?'Review transfer · '+units(count):'Review transfer'
    }
    function identify(parent,row){
      const icon=add(parent,'span','discard-icon')
      if(row.image){
        const img=add(icon,'img')
        img.alt=''
        img.src=row.image
        img.onerror=()=>{icon.textContent='?'}
      }else icon.textContent='?'
      const label=add(parent,'span','discard-title')
      add(label,'strong',null,row.name||'NFT')
      add(label,'small',null,serial(row))
    }
    for(const row of rows){
      const name=row.name||serial(row)
      const item={row,amount:0n,invalid:false}
      items.push(item)
      const pick=button(bag.list,'','discard-add',()=>{
        if(busy||item.amount>=row.available)return
        item.set(item.amount+1n)
        sync()
        slot.scrollIntoView?.({block:'nearest'})
      })
      identify(pick,row)
      const stock=add(pick,'span','discard-stock')
      const slot=add(pending.list,'div','discard-row')
      const line=add(slot,'div','discard-line')
      identify(line,row)
      const controls=add(slot,'div','discard-controls')
      let input,plus,max
      const change=value=>{
        if(busy||value<0n||value>row.available)return
        item.set(value)
        sync()
        if(value===0n)pick.focus({preventScroll:true})
      }
      if(row.available>1n){
        const step=add(controls,'div','discard-step')
        button(step,'−','secondary',()=>change(item.amount-1n),'Decrease '+name)
        input=add(step,'input')
        input.type='text'
        input.inputMode='numeric'
        input.maxLength=78
        input.setAttribute('aria-label','Quantity of '+name)
        input.oninput=()=>{
          if(busy)return
          const value=/^[0-9]{1,78}$/.test(input.value)?BigInt(input.value):0n
          if(value>=1n&&value<=row.available)item.set(value,false)
          else {
            item.invalid=true
            input.setAttribute('aria-invalid','true')
          }
          sync()
        }
        plus=button(step,'+','secondary',()=>change(item.amount+1n),'Increase '+name)
        max=button(controls,'Max','text',()=>change(row.available),'Select all '+name)
      }
      if(row.available===1n)add(line,'b',null,'×1')
      button(controls,'Remove','text',()=>change(0n),'Remove '+name)
      item.set=(amount,write=true)=>{
        item.amount=amount
        item.invalid=false
        slot.hidden=amount===0n
        pick.disabled=amount===row.available
        pick.setAttribute('data-chosen',String(amount>0n))
        stock.textContent=row.locked||(pick.disabled?'Added':'×'+fmt(row.available-amount)+'  +')
        if(input){
          if(write)input.value=String(amount)
          input.removeAttribute('aria-invalid')
          plus.disabled=max.disabled=amount===row.available
        }
      }
      item.set(0n)
    }
    sync()

    async function submit(batch){
      if(busy||!alive())return
      busy=true
      board.inert=true
      sync()
      let receipt
      try{
        if(practice){
          const {count}=discardPractice(practice,batch)
          receipt=units(count)+' transferred to the practice treasury.'
          repaint()
        }else if(await submitDiscards(session,batch,plan=>alive()&&send(plan))){
          receipt='Transfer confirmed. Your NFTs are in the game treasury.'
        }
      }catch{
        if(alive()){
          root.replaceChildren()
          add(root,'p','warn','Could not verify the transfer. Check your backpack before trying again.')
          button(root,'Refresh backpack','secondary',()=>load())
        }
      }finally{
        busy=false
        if(board.isConnected){
          board.inert=false
          sync()
        }
      }
      if((receipt||!practice)&&alive())await load(receipt)
    }

    function reviewBatch(){
      if(busy||board.hidden||!alive()||items.some(i=>i.invalid))return
      const batch=selected()
      if(!batch.length)return
      // The wallet checkout has its own itemized review and revalidation.
      if(!practice)return submit(batch)
      board.hidden=true
      const check=add(root,'div','discard-check')
      add(check,'h3',null,'Send to the practice treasury?')
      const list=add(check,'div','discard-list')
      for(const row of batch){
        const line=add(list,'div','discard-line')
        identify(line,row)
        add(line,'b',null,'×'+fmt(row.amount))
      }
      add(check,'p','warn',rule)
      if(!water.hidden)add(check,'small',null,water.textContent)
      add(check,'small',null,'This practice transfer uses no wallet funds.')
      const buttons=add(check,'div','discard-actions')
      const back=button(buttons,'Back','secondary',()=>{
        check.remove()
        board.hidden=false
        review.focus()
      })
      const confirm=button(buttons,'Confirm discard','discard-confirm',event=>{
        if(event?.detail>1||!check.isConnected||busy||confirm.disabled)return
        confirm.disabled=back.disabled=true
        return submit(batch)
      })
      back.focus()
    }
  }
  return load()
}
