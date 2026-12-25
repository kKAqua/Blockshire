import {animalFee,beerListing,listBeer,beerQuote,tradeBeer} from './practice.mjs?v=365fa87df8d7a506'

export function beerMarket(s,{entry,nav,node,line,button,order}){
  if(!s.beer.units&&!s.neighbor?.beer?.units)return
  entry(6100,'Wheat Beer × '+s.beer.units,'Player trades only. Drinking invalidates your listing.')
  const amount=(row,label,max,init=1)=>{
    const f=node(node(row,'label',label+' '),'input')
    f.type='number'
    f.min='1'
    f.max=String(max)
    f.value=String(init)
    f.style.width='6em'
    f.inputMode='numeric'
    return f
  }
  if(s.beer.units&&!beerListing(s)){
    const row=nav()
    const qty=amount(row,'Cups',s.beer.units)
    const ask=amount(row,'SEED each',240000,12)
    const duration=node(node(row,'label','Duration '),'select')
    for(const [n,label] of [[1800,'1 hour'],[43200,'1 day'],[302400,'7 days']])node(duration,'option',label).value=String(n)
    duration.value='43200'
    const note=line('','study-info')
    const submit=button(nav(),'List Wheat Beer',()=>order(()=>listBeer(s,Number(qty.value),Number(ask.value),Number(duration.value))))
    qty.oninput=ask.oninput=()=>{
      const n=Number(qty.value),price=Number(ask.value)
      submit.disabled=true
      if(!Number.isInteger(n)||n<1||n>s.beer.units){note.textContent='Choose up to '+s.beer.units+' cups.';return}
      try{
        animalFee(price,s.market.p2pBps)
        const total=n*price,fee=Math.ceil(total*s.market.p2pBps/100)/100
        note.textContent='If sold together, receive '+Math.round((total-fee)*100)/100+' SEED after the '+fee+' SEED fee.'
        submit.disabled=false
      }catch(e){note.textContent=e.message}
    }
    qty.oninput()
  }
  for(const other of [false,true]){
    const sale=beerListing(s,other)
    if(!sale)continue
    line((other?'Neighbor’s resale':'Your listing')+' · '+sale.remaining+' cups · '+sale.price+' SEED each')
    const row=nav()
    if(!other)button(row,'Cancel listing',()=>order(()=>{delete s.beer.sale;return 'Listing canceled.'}),'secondary')
    if(!s.neighbor)continue
    const qty=amount(row,'Cups',sale.remaining)
    const text=line('','study-info')
    let quote
    const submit=button(nav(),other?'Buy Wheat Beer':'Confirm practice sale',()=>order(()=>tradeBeer(s,quote)))
    qty.oninput=()=>{
      submit.disabled=true
      try{
        quote=beerQuote(s,other,Number(qty.value))
        text.textContent='Buyer pays '+quote.total+' SEED · Seller receives '+quote.net+' · Fee '+quote.fee
        submit.disabled=(other?s:s.neighbor).seed<quote.total
        if(submit.disabled)text.textContent+=' · Insufficient SEED'
      }catch(e){text.textContent=e.message}
    }
    qty.oninput()
  }
}
