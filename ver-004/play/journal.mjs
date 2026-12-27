import {panelTabs} from './panel-tabs.mjs?v=72f741d92681ed3c'
// Navigation only. All game operations stay in the existing, location-checked panels.
const make=(host,tag,value,cls)=>{
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(value!=null)el.textContent=value
  host.append(el)
  return el
}
const key=(host,label,fn,cls='secondary')=>{
  const b=make(host,'button',label,cls)
  b.type='button'
  b.onclick=fn
  return b
}
export function activity(plots,pens){
  const living=plots.filter(p=>p.used&&!p.dead&&!p.mature)
  const animals=pens.flatMap(p=>p.animals||[]).filter(a=>a.occupied)
  return {
    harvested:plots.filter(p=>p.used&&p.mature&&!p.dead).length,
    produce:animals.filter(a=>a.resolved&&!a.dead&&a.units!==0).length,
    lost:plots.filter(p=>p.dead).length+animals.filter(a=>a.dead).length,
    feeding:animals.filter(a=>!a.dead&&a.hungry).length,
    open:plots.filter(p=>!p.locked).length, growing:living.length,
    built:pens.filter(p=>!p.locked).length,stock:animals.length
  }
}
export function locationIntent(site,place,index){
  const target=place==='plot'?'farm':'ranch'
  return target===site?{section:place,detail:{site,[place]:index}}:{travel:target}
}
export function renderJournal(host,{detail={},plots,pens,rain,rows,open,travel,site,practice=false,refresh,heldItem}){
  const a=activity(plots,pens)
  const held=heldItem?.(),seed=held>=3000&&held<3016,sickle=held===7006
  const icon=(parent,id)=>{
    const src=rows.find(r=>r.collection===(id>=7000?'Items':'Farm')&&Number(r.id)===id)?.image
    if(src){const img=make(parent,'img');img.alt='';img.src=src}
  }
  const notices=[
    a.harvested&&a.harvested+' ripe',
    a.produce&&a.produce+' to collect',
    a.lost&&a.lost+' to clear',
    a.feeding&&a.feeding+' hungry'
  ].filter(Boolean)
  const tabs=panelTabs(host,[['fields','Fields'],['ranch','Ranch']],{
    label:'Farm journal',initial:detail.journalTab||(site==='ranch'?'ranch':'fields'),
    onChange:key=>{detail.journalTab=key}})
  const lead=make(host,'div',null,'log-lead')
  if(notices.length)make(lead,'strong',notices.join('  ·  '))
  if(rain)make(lead,'small','Rain is watering crops and filling troughs.')

  for(const field of [true,false]){
    const slots=field?plots:pens,kind=field?'plot':'pen',name=field?'Plot':'Pen'
    const pane=make(field?tabs.panes.fields:tabs.panes.ranch,'section',null,'log-page')
    const head=make(pane,'div',null,'bar')
    make(head,'h3',field?'Plots':'Pens')
    make(head,'small',field?a.open+' / 9 open':a.built+' / 3 open')
    const grid=make(pane,'div',null,field?'log-grid':'log-pens')
    const next=slots.findIndex(p=>p.locked)
    slots.forEach((p,i)=>{
      const intent=locationIntent(site,kind,i)
      const act=()=>intent.travel?travel(intent.travel):open(intent.section,intent.detail)
      const animals=(p.animals||[]).filter(a=>a.occupied)
      const expand=i===next&&held===(field?7004:7005)
      const text=p.locked?(expand?'Expand':'Locked'):field?(
        !p.used?(seed?'Plant':'Empty'):p.dead?(sickle?'Clear':'Withered'):p.mature?(sickle?'Harvest':'Ripe'):p.percent+'%'):
        animals.some(x=>x.dead)?'Clear spot':animals.some(x=>x.stage===3)?'Critical':animals.some(x=>x.stage===2)?'Paused':animals.some(x=>x.hungry)?'Hungry':animals.some(x=>x.resolved&&x.units!==0)?'Collect':animals.some(x=>x.resolved)?'Clear cycle':animals.length+' / 3 spots'
      const item=key(grid,'',act,'log-cell')
      item.dataset.state=p.locked?(i===next?'next':'locked'):['Clear','Withered','Clear spot','Hungry'].includes(text)?'urgent':
        ['Harvest','Ripe','Collect'].includes(text)?'ready':'open'
      const title=name+' '+(i+1)
      item.setAttribute('aria-label',title+' · '+text+(intent.travel?' · Go to '+intent.travel:''))
      make(item,'span',field?String(i+1):title,'log-index')
      if(p.locked&&i!==next)make(item,'span','','log-lock')
      else icon(item,p.locked?(field?7004:7005):field?(p.used?4000+p.crop:seed?held:3000):(5000+(p.animal??0)))
      make(item,'strong',text)
      if(!field&&!p.locked){
        const amount=Math.floor(100*Number(p.level)/Number(p.capacity))
        make(item,'small',(rain?'100':Number.isFinite(amount)?amount:'–')+'% water')
      }
    })
    const location=field?'farm':'ranch'
    if(site!==location)key(pane,field?'Go to farm':'Go to ranch',()=>travel(location))
    else if(field)key(pane,'Visit the well',()=>open('well',{site}))
    else key(pane,'Go to farm',()=>travel('farm'))
  }
  const controls=make(host,'div',null,'actions')
  if(site!=='market')key(controls,'Go to market',()=>travel('market'))
  else make(controls,'small','Find the Workshop in the market to get tools.')
  key(controls,'Check tools',()=>open('bag',{bagTab:'tools'}))
  key(controls,practice?'Time & rain':'Forecast',()=>open('forecast'))
  if(!practice&&refresh)key(controls,'Refresh',refresh)
}
