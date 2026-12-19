// The regular site and the portable edition use the same art and routes.
export const asset=path=>globalThis.BS?.art(path)??'./art/'+path
export const params=()=>new URLSearchParams(globalThis.BS?.query??location.search)
export function navigate(url){
  if(globalThis.BS)return BS.go(url)
  location.assign(url)
}
export function replaceQuery(query){
  if(globalThis.BS)return BS.replace(String(query))
  try{history.replaceState(null,'',location.pathname+'?'+query)}catch{}
}
export const storage={
  getItem(key){return (globalThis.BS?.storage??sessionStorage).getItem(key)},
  setItem(key,value){(globalThis.BS?.storage??sessionStorage).setItem(key,value)},
  removeItem(key){(globalThis.BS?.storage??sessionStorage).removeItem(key)}
}

// Names are editable in Studio. HTML fragments must preserve their literal
// text, including quotes and ampersands. textContent receives the raw name.
export const tokenText=value=>String(value).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
