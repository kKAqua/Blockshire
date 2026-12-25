const bs=window.BS
const pick=document.querySelector('#studioType')
const house=bs.selected.startsWith('Houses/')||(!bs.selected&&new URLSearchParams(location.search).get('studio')==='house')
const pet=bs.selected.startsWith('Wildlife/')||(!bs.selected&&new URLSearchParams(location.search).get('studio')==='pet')
const shops=new URLSearchParams(location.search).get('studio')==='shops'
const kind=shops?'Boutiques':pet?'Wildlife':house?'Houses':'GenesisCharacters'
pick.value=kind
document.title=pick.selectedOptions[0].textContent+' · BlockShire'
pick.onchange=()=>{
  const to=pick.value
  pick.value=kind
  if(to===kind)return
  if(to==='Boutiques')return location.assign('?studio=shops')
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
  if(shops)await import('./shops.mjs?v=shops1')
  else if(house||pet)await import('./houses.mjs?v=estate4')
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
