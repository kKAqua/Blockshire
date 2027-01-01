// One tab stop per strip. Hiding panes leaves in-flight reads, form values
// and the existing transaction callbacks intact.
let sequence=0
export function panelTabs(host,entries,{initial,label='Sections',onChange}={}){
  const uid='bs-tabs-'+(++sequence)
  const panes=Object.create(null),buttons=Object.create(null)
  const nav=document.createElement('div')
  nav.className='panel-tabs'
  nav.setAttribute('role','tablist')
  nav.setAttribute('aria-label',label)
  host.append(nav)
  const keys=entries.map(([key])=>key)
  let active
  function select(key,focus=false){
    if(!panes[key]||buttons[key].disabled)return
    const previous=active
    active=key
    for(const id of keys){
      const chosen=id===key
      buttons[id].tabIndex=chosen?0:-1
      buttons[id].setAttribute('aria-selected',String(chosen))
      panes[id].hidden=!chosen
    }
    if(focus)buttons[key].focus?.({preventScroll:true})
    if(previous!==undefined&&previous!==key){
      const body=nav.closest?.('#body')
      if(body?.contains?.(nav)&&nav.getBoundingClientRect().top<=body.getBoundingClientRect().top+22)body.scrollTop=0
      return onChange?.(key)
    }
  }
  entries.forEach(([key,name],i)=>{
    const tab=buttons[key]=document.createElement('button')
    const pane=panes[key]=document.createElement('div')
    tab.type='button'
    tab.id=uid+'-tab-'+i
    pane.id=uid+'-pane-'+i
    tab.textContent=name
    tab.setAttribute('role','tab')
    tab.setAttribute('aria-controls',pane.id)
    tab.onclick=()=>select(key)
    tab.onkeydown=e=>{
      const j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:keys.length-1}[e.key]
      if(j==null||e.altKey||e.ctrlKey||e.metaKey)return
      e.preventDefault()
      e.stopPropagation()
      select(keys[(j+keys.length)%keys.length],true)
    }
    pane.className='panel-pane'
    pane.setAttribute('role','tabpanel')
    pane.setAttribute('aria-labelledby',tab.id)
    nav.append(tab)
    host.append(pane)
  })
  select(keys.includes(initial)?initial:keys[0])
  return {panes,buttons,select,get active(){return active}}
}
