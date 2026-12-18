// Live operational values never form part of a Studio recipe.
export function effects(key,dl,link,info){
  const bs=window.BS,profile=bs.talent(key)
  const summary=profile.list.map(t=>t.name+' +'+t.bps/100+'%').join(' · ')||'None'
  if(link)link.href=bs.link('admin',key)
  if(info)info.textContent=profile.saved?'Saved plan · Read only':'Preset · Read only'
  for(const old of dl.querySelectorAll('[data-talent]'))old.remove()
  function add(label,value,first){
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    for(const el of [dt,dd])el.dataset.talent=first?'first':'more'
    dt.textContent=label
    dd.textContent=value
    dl.append(dt,dd)
  }
  add('Talent',summary,true)
  if(profile.condition&&profile.list.length===1)add('Condition',profile.condition,false)
}
export function tools(key,editor){
  const bs=window.BS
  const scenes=bs.read('editor')?.usage?.[key]||[]
  const u=new URL(bs.link('editor',key))
  if(key.startsWith('Houses/1/'))u.searchParams.set('scene','farm-0-'+key.split('/').pop())
  editor.href=u.href
  const sub=editor.querySelector('span')
  if(sub)sub.textContent=scenes.length?scenes.length+' linked scenes':'Preview latest revision'
}
