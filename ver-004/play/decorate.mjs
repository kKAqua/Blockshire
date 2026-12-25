import {HOMES,FURNITURE,bedroom,stock,background,unpack,pack,objects,sortObjects} from './furniture.mjs?v=d857e2212c9eb512'
import {placement,roomItems,resetRoom} from './interior.mjs?v=d857e2212c9eb512'

export function decorate(host,{house,room,decor,inventory,mode,save}){
  const sheet=HOMES[house][room],studio=mode==='editor'
  const el=(parent,tag,cls,text)=>{
    const node=document.createElement(tag)
    if(cls)node.className=cls
    if(text)node.textContent=text
    parent.append(node)
    return node
  }
  function button(parent,label,action,cls='secondary'){
    const b=el(parent,'button',cls,label)
    b.type='button';b.onclick=()=>{if(!saving)action()}
    return b
  }
  let words=[...decor],cursor,drag,saving=false,filter='All'
  const history=[]
  const root=el(host,'div','home-layout')
  const main=el(root,'div','home-main')
  const art=el(main,'div','home-stage')
  art.style.backgroundImage='url("'+background(sheet)+'")'
  const roomTitle=sheet.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())
  art.setAttribute('aria-label',roomTitle)
  const status=el(main,'div','home-note')
  status.setAttribute('aria-live','polite')
  const controls=el(main,'div','home-controls')
  const flip=button(controls,'Flip',()=>{
    if(cursor.index==null){cursor.flip=!cursor.flip;message('Tap the room to place this piece.');return}
    change(words.map((word,i)=>i===cursor.index?(word^0x40000000)>>>0:word),cursor.index)
  })
  const putBack=button(controls,'Put away',()=>change(words.filter((_,i)=>i!==cursor.index)))
  const undo=button(controls,'Undo',()=>{words=history.pop();cursor=null;refresh()})
  button(controls,'Clear room',()=>change(words.filter(n=>unpack(n).room!==room)))
  if(room===bedroom(house))button(controls,'Restore basics',()=>change(resetRoom(house,room,words)))
  const side=el(root,'section','home-side')
  el(side,'h3',null,studio?'Studio samples':'My furniture')
  const tabs=el(side,'div','home-tabs')
  const list=el(side,'div','home-list')
  const foot=el(root,'div','home-footer')
  el(foot,'small',null,roomTitle+' · '+(studio?'Editor preview · No mint':mode==='practice'?'Practice · This session only':'Wallet · Placed copies are reserved'))
  const submit=button(foot,mode==='wallet'?'Save on chain':'Save layout',async()=>{
    if(!check())return
    saving=true
    root.inert=true
    try{
      if(!await save([...words]))message('Layout not saved. You can try again.',true)
    }catch{message('Layout not saved. Check your inventory and retry.',true)}
    finally{saving=false;root.inert=false}
  },'primary')
  function message(text,error=false){
    status.textContent=text
    status.classList.toggle('bad',error)
  }
  function check(){
    if(words.length>64){message('Maximum 64 pieces per home.',true);return false}
    return true
  }
  function change(next,index){
    if(next.length>64)return message('Maximum 64 pieces per home.',true)
    if(JSON.stringify(next)!==JSON.stringify(words)){
      history.push(words);if(history.length>48)history.shift()
    }
    words=next
    cursor=objects(words,house).find(p=>p.index===index)
    refresh()
  }
  function location(e){
    const r=art.getBoundingClientRect()
    return [Math.round((e.clientX-r.left)/r.width*768),Math.round((e.clientY-r.top)/r.height*512)]
  }
  function coords(e){
    const [x,y]=location(e)
    return {x:Math.round((x-(drag?.dx||0))/4)*4,y:Math.round((y-(drag?.dy||0))/4)*4}
  }
  function place(xy){
    const p={...cursor,...xy}
    const issue=placement(sheet,p,roomItems(house,room,words).filter(q=>q.index!==p.index))
    if(issue){draw();return message(issue,true)}
    const next=words.slice(),index=p.index??words.length
    next[index]=pack(p)
    change(next,index)
  }
  function position(elem,p){
    elem.style.left=p.x/768*100+'%'
    elem.style.top=p.y/512*100+'%'
    elem.style.width=p.width/768*100+'%'
    elem.style.height=p.height/512*100+'%'
    elem.style.transform='translate(-50%,-100%) scaleX('+(p.flip?-1:1)+')'
  }
  function draw(){
    art.replaceChildren()
    for(const p of sortObjects(roomItems(house,room,words))){
      const b=el(art,'button','home-piece')
      b.type='button';b.dataset.index=p.index
      b.setAttribute('aria-label',p.name)
      b.setAttribute('aria-pressed',String(p.index===cursor?.index))
      position(b,p)
      const img=el(b,'img')
      img.draggable=false;img.alt='';img.src=p.art
      b.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){cursor=p;refresh();return}
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
        e.preventDefault();cursor=p
        place({x:p.x+(e.key==='ArrowRight'?4:e.key==='ArrowLeft'?-4:0),y:p.y+(e.key==='ArrowDown'?4:e.key==='ArrowUp'?-4:0)})
        art.querySelector('[data-index="'+p.index+'"]')?.focus()
      }
    }
  }
  art.onpointerdown=e=>{
    if(saving||drag||e.button!==0)return
    const b=e.target.closest('.home-piece')
    if(!b){if(cursor)place(coords(e));return}
    const p=objects(words,house).find(q=>q.index===Number(b.dataset.index))
    if(cursor?.index==null&&cursor?.kind==='accent'&&['table','shelf'].includes(p.kind)){
      place({x:p.x,y:Math.round(p.y-p.height*.72)});return
    }
    const [x,y]=location(e)
    cursor=p;drag={pointer:e.pointerId,dx:x-p.x,dy:y-p.y,b}
    art.setPointerCapture(e.pointerId)
    b.classList.add('moving')
  }
  art.onpointermove=e=>{
    if(drag?.pointer!==e.pointerId)return
    position(drag.b,{...cursor,...coords(e)})
  }
  art.onpointerup=e=>{
    if(drag?.pointer!==e.pointerId)return
    const xy=coords(e);drag=null
    if(Math.hypot(xy.x-cursor.x,xy.y-cursor.y)<4)refresh()
    else place(xy)
  }
  art.onpointercancel=()=>{drag=null;refresh()}
  function refresh(){
    const rows=objects(words,house)
    flip.disabled=!cursor
    putBack.disabled=cursor?.index==null
    undo.disabled=!history.length
    submit.disabled=JSON.stringify(words)===JSON.stringify(decor)
    message(cursor?cursor.name+' · Tap a spot, or drag to move.':'Pick a piece, then tap the room. Drag to move.')
    draw()
    const before=list.scrollTop
    list.replaceChildren()
    const tile=(item,starter,n)=>{
      const id=item.id,spec=stock(id,house,starter)
      const group=spec.kind==='rug'?'Rugs':['wall','shelf'].includes(spec.kind)?'Wall':spec.kind==='accent'?'Small':'Floor'
      if(filter!=='All'&&filter!==group)return
      const b=button(list,'',()=>{
        cursor={...spec,id,room,starter,flip:false}
        refresh()
      },'home-tile')
      b.disabled=!n
      b.setAttribute('aria-pressed',String(cursor?.index==null&&cursor?.id===id&&cursor?.starter===starter))
      const img=el(b,'img')
      img.alt='';img.src=spec.art;img.loading='lazy'
      el(b,'span',null,spec.name)
      el(b,'small',null,(starter?'Basic · ':'')+(n?'×'+n:'Placed'))
    }
    if(room===bedroom(house))for(const id of [1,2])tile({id},true,Number(!rows.some(p=>p.starter&&p.id===id)))
    for(const p of FURNITURE){
      if(!inventory[p.id]||p.kind==='bed'&&room!==bedroom(house))continue
      tile(p,false,Math.max(0,inventory[p.id]-rows.filter(q=>!q.starter&&q.id===p.id).length))
    }
    if(!list.childElementCount)el(list,'small',null,'No pieces here. Find furniture at the plaza.')
    list.scrollTop=before
    for(const t of tabs.children)t.setAttribute('aria-pressed',String(filter===t.textContent))
  }
  for(const type of ['All','Floor','Rugs','Wall','Small'])button(tabs,type,()=>{filter=type;cursor=null;refresh();list.scrollTop=0},'text')
  refresh()
}
