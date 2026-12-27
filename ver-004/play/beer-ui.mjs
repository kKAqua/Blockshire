import {beerId,beerBenefits,beerTime,drinkBlock} from './beer.mjs?v=60e05b866b16ff07'

function add(parent,tag,text,cls=''){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(cls)el.className=cls
  parent.append(el)
  return el
}
function button(parent,label,fn,cls){
  const b=add(parent,'button',label,cls)
  b.type='button'
  b.onclick=fn
  return b
}
function card(parent,rows,beer){
  const box=add(parent,'article',null,'beer-card')
  const header=add(box,'header')
  const row=rows.find(r=>r.collection==='Farm'&&Number(r.id)===beerId)
  if(row?.image){
    const image=add(header,'img')
    image.src=row.image
    image.alt=''
  }
  const title=add(header,'div')
  add(title,'strong','Wheat Beer × '+beer.units)
  const time=beer.rules[3]
  add(title,'small',beerBenefits(beer.rules),'muted')
  if(time)add(title,'small','Drink cooldown · '+beerTime(time),'muted')
  return box
}
function action(container,label,message,run){
  let busy=false
  const b=button(container,label,async()=>{
    if(busy||b.disabled)return
    busy=b.disabled=true
    try{await run()}
    catch(err){
      message.textContent=err.code==='CALL_EXCEPTION'?'Unavailable. Check your bag or refresh.':err.message
      message.className='warn'
    }
    finally{busy=b.disabled=false}
  })
  return b
}

export function renderBrew(host,{rows,beer,wheat,brew,bag,paused=false}){
  if(!beer)return
  const box=card(host,rows,beer)
  const [cost]=beer.rules,limit=Math.min(100,Math.floor(Number(wheat)/cost))
  const note=add(box,'small',cost+' wheat per cup · '+wheat+' wheat in bag. Keep, drink or trade.','muted')
  if(paused){
    note.textContent='Brewing is paused.'
    if(beer.units)button(box,'Open bag',bag,'secondary')
    return
  }
  const line=add(box,'div',null,'study-controls')
  const label=add(line,'label','Cups ')
  const select=add(label,'select')
  select.setAttribute('aria-label','Cups of Wheat Beer')
  for(let i=1;i<=Math.max(limit,1);i++)add(select,'option',i).value=String(i)
  select.disabled=!limit
  const submit=action(line,'Brew',note,async()=>{
    select.disabled=true
    try{await brew(Number(select.value))}
    finally{select.disabled=!limit}
  })
  submit.disabled=!limit
  select.onchange=()=>{submit.textContent=limit?'Brew · '+cost*Number(select.value)+' wheat':'Need '+(cost-Number(wheat))+' more wheat'}
  select.onchange()
  if(beer.units)button(line,'Open bag',bag,'secondary')
}

export function renderDrink(host,{rows,beer,vitals,drink,sell,heldItem,paused=false}){
  if(!beer?.units)return
  const box=card(host,rows,beer)
  const msg=add(box,'small',null,'muted')
  const line=add(box,'div',null,'study-controls')
  const selected=()=>heldItem?.()===beerId
  const drinkButton=selected()?action(line,'Drink 1',msg,()=>{
    if(selected())return drink()
  }):null
  if(sell)button(line,'Player market',sell,'secondary')
  const update=v=>{
    if(!drinkButton||!selected()){
      if(drinkButton)drinkButton.hidden=true
      msg.textContent='Select Wheat Beer in your hotbar to drink.'
      return
    }
    const reason=paused?'Drinking is paused.':drinkBlock(beer,v)
    const text=reason||(beer.sale?'Drinking cancels your listing.':v.sleeping?'Drinking wakes you up. Keeps your meal bonus.':'One cup per drink. Keeps your meal bonus.')
    if(text!==msg.textContent&&msg.className!=='warn')msg.textContent=text
    drinkButton.disabled=!!reason
  }
  update(vitals)
  return update
}
