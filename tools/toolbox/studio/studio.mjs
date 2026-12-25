const bs=window.BS
const pick=document.querySelector('#studioType')
const house=bs.selected.startsWith('Houses/')||(!bs.selected&&new URLSearchParams(location.search).get('studio')==='house')
const pet=bs.selected.startsWith('Wildlife/')||(!bs.selected&&new URLSearchParams(location.search).get('studio')==='pet')
const params=new URLSearchParams(location.search)
if(params.get('studio')==='buildings')location.replace('./buildings/'+location.hash)
const shops=['shops','apparel','furniture'].includes(params.get('studio'))
let kind=shops?(params.get('studio')==='apparel'||(params.get('item')&&Number(params.get('item'))<1000)?'Apparel':'Furniture')
  :pet?'Wildlife':house?'Houses':'GenesisCharacters'
pick.value=kind
document.title=pick.selectedOptions[0].textContent+' · BlockShire'
pick.onchange=()=>{
  const to=pick.value
  pick.value=kind
  if(to===kind)return
  if(to==="Buildings")return location.assign("./buildings/")
  if(to==='Apparel'||to==='Furniture')return location.assign('?studio=shops&item='+(to==='Apparel'?1:1001))
  const here=bs.selected
  let key=to+(to==='Wildlife'?'/1/1':'/1/0')
  try{
    const last=sessionStorage.getItem('bs.studio.last.'+to)
    if(last?.startsWith(to+'/')&&bs.get(last))key=last
    if(here)sessionStorage.setItem('bs.studio.last.'+kind,here)
  }catch{}
  location.assign(bs.link('studio',key))
}
addEventListener('pageshow',()=>{pick.value=kind})
try{
  if(shops){
    pick.addEventListener('collection',event=>{
      pick.value=kind=event.detail
      document.title=pick.selectedOptions[0].textContent+' · BlockShire'
    })
    await import('./shops.mjs?v=collections1')
  }
  else if(house||pet)await import('./houses.mjs?v=collections1')
  else {
    document.querySelector('main').hidden=false
    await import('./review.mjs?v=wardrobe1')
  }
}catch(err){
  const out=document.getElementById('notice')
  out.textContent='Could not load Studio. Refresh to retry. '+err.message
  out.classList.add('shown')
  console.error(err)
}
