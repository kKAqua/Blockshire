import {HOMES,FURNITURE,bedroom,stock,background,unpack,pack,objects,sortObjects,oriented,elementary,size,tileBox,supports,surface,order} from './furniture.mjs?v=17198e80dbb45e37'
import {roomItems,resetRoom} from './interior.mjs?v=17198e80dbb45e37'
import {allowed,snap,rotateAt,roomTiles,project} from './room-grid.mjs?v=17198e80dbb45e37'
import {ROOM_PLANS,PORTALS} from './room-plans.mjs?v=17198e80dbb45e37'
import {OUTLINES} from './room-outlines.mjs?v=17198e80dbb45e37'
import {paintLook} from './wardrobe-art.mjs?v=17198e80dbb45e37'

const groups=['Bedroom','Seats','Tables','Storage','Kitchen','Rugs','Wall','Plants','Small']
function family(p){
  if(p.kind==='wardrobe'||p.kind==='bed')return 'Bedroom'
  if(p.kind==='rug')return 'Rugs'
  if(elementary(p))return 'Wall'
  if([9,21,22,23,26,34].includes(p.sku))return 'Seats'
  if([5,6,39].includes(p.sku))return 'Kitchen'
  if([16,32,40,46,64].includes(p.sku))return 'Plants'
  if([11,20,27,36,47,48].includes(p.sku))return 'Storage'
  if([3,7,8,19,24,35,38].includes(p.sku)||surface(p))return 'Tables'
  return 'Small'
}
const facing=['SE','SW','NW','NE']
function caption(p){
  const [a,b]=size(p)
  return elementary(p)?'Wall '+p.span:p.kind==='accent'?'Top':a+'×'+b
}
function path(c,points){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
}
function layer(art,cls){
  const c=document.createElement('canvas')
  c.className=cls
  c.width=1536;c.height=1024
  c.setAttribute('aria-hidden','true')
  art.append(c)
  const ctx=c.getContext('2d')
  ctx.scale(2,2)
  return ctx
}
function lattice(canvas,sheet){
  canvas.save()
  path(canvas,ROOM_PLANS[sheet].walk)
  canvas.clip()
  canvas.lineWidth=.58
  canvas.strokeStyle='#ffe7b096'
  canvas.beginPath()
  for(const [u,v] of roomTiles(sheet)){
    canvas.moveTo(...project(u+1,v));canvas.lineTo(...project(u,v));canvas.lineTo(...project(u,v+1))
  }
  canvas.stroke()
  canvas.restore()
}
function paintZone(c,p,bad=false){
  c.clearRect(0,0,768,512)
  if(!p)return
  c.lineWidth=1.6
  c.strokeStyle=bad?'#ff7465':'#76ffd7'
  c.fillStyle=bad?'#ff433f67':'#23fac655'
  if(elementary(p))path(c,[[p.x-p.width/2,p.y],[p.x+p.width/2,p.y],[p.x+p.width/2,p.y-p.height],[p.x-p.width/2,p.y-p.height]])
  else path(c,tileBox(p))
  c.fill();c.stroke()
}
function position(b,p){
  b.style.left=(p.x-p.width/2)/768*100+'%'
  b.style.top=(p.y-p.height)/512*100+'%'
  b.style.width=p.width/768*100+'%'
  b.style.height=p.height/512*100+'%'
  b.dataset.turn=p.turn
  const sprite=b.firstElementChild
  sprite.style.backgroundImage='url("'+p.art+'")'
  sprite.style.backgroundSize=p.cell==null?'100% 100%':'400% 400%'
  sprite.style.backgroundPosition=p.cell==null?'center':(p.cell%4)*100/3+'% '+(p.cell>>2)*100/3+'%'
  sprite.style.transform=p.kind==='rug'?['none','matrix(0,.5,-2,0,0,0)','scale(-1)','matrix(0,-.5,2,0,0,0)'][p.turn]:p.flip?'scaleX(-1)':'none'
}

export function decorate(host,{house,room,hero,look,pose,decor,inventory,mode,save}){
  const sheet=HOMES[house][room],studio=mode==='editor'
  const title=sheet.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())
  const who=pose??{x:PORTALS[sheet][0][0],y:PORTALS[sheet][0][1]}
  let words=[...decor],current=null,ghost=null,drag=null,saving=false,filter='All',lastSpot=null
  const history=[],future=[]
  const el=(parent,tag,cls,text)=>{
    const node=document.createElement(tag)
    if(cls)node.className=cls
    if(text)node.textContent=text
    parent.append(node)
    return node
  }
  function button(parent,label,action,cls=''){
    const b=el(parent,'button',cls,label)
    b.type='button'
    b.onclick=e=>{if(!saving)action(e)}
    return b
  }
  const root=el(host,'div','home-layout')
  const side=el(root,'aside','home-side')
  const top=el(side,'div','home-top')
  el(top,'strong',null,'Furnishings')
  const count=el(top,'small')
  const filters=el(side,'div','home-filter')
  const search=el(filters,'input','home-search')
  search.type='search'
  search.placeholder='Find furniture'
  search.setAttribute('aria-label','Find furniture')
  const folded=button(filters,'Group',()=>{grouped=!grouped;renderList()},'home-group')
  let grouped=true
  const tabs=el(side,'div','home-tabs')
  const list=el(side,'div','home-list')
  const details=el(side,'div','home-details')
  const selected=el(details,'strong')
  const label=el(details,'small')
  const actions=el(side,'div','home-actions')
  const rotate=button(actions,'Rotate',rotatePiece,'turn')
  const store=button(actions,'Store',putAway,'put')
  const saveButton=button(actions,mode==='wallet'?'Save on chain':'Save layout',submit,'save')
  const main=el(root,'div','home-main')
  const head=el(main,'div','home-head')
  const tuck=button(head,'Hide list',()=>{
    tuck.textContent=root.classList.toggle('folded')?'Show list':'Hide list'
  },'home-toggle')
  el(head,'strong',null,title)
  const done=button(head,'Done',()=>{if(changed())submit();else document.getElementById('dismiss').click() },'done')
  const view=el(main,'div','home-view')
  const art=el(view,'div','home-stage')
  art.setAttribute('aria-label',title)
  art.tabIndex=0
  const shell=el(art,'div','home-shell')
  shell.style.backgroundImage='url("'+background(sheet)+'")'
  shell.style.clipPath='polygon('+OUTLINES[sheet].map(([x,y])=>x/768*100+'% '+y/512*100+'%').join(',')+')'
  const grid=layer(art,'home-lattice')
  lattice(grid,sheet)
  const shade=layer(art,'home-zone')
  const stage=el(art,'div','home-items')
  const brush=el(art,'div','home-ghost')
  el(brush,'i')
  const pop=el(art,'div','home-pop')
  const popup=(name,desc,fn)=>{
    const b=button(pop,name,fn)
    b.setAttribute('aria-label',desc);b.title=desc
    return b
  }
  popup('Move','Move selected',()=>{ghost=current;hideTools();message('Choose a new spot.')})
  popup('R','Rotate selected',rotatePiece)
  const copy=popup('+','Place another',()=>choose(current,false))
  popup('Box','Store selected',putAway)
  const status=el(main,'div','home-note')
  status.setAttribute('aria-live','polite')
  const bar=el(main,'div','home-controls')
  const undo=button(bar,'Undo',()=>restore(history,future))
  const redo=button(bar,'Redo',()=>restore(future,history))
  const toggle=button(bar,'Grid',()=>{
    grid.canvas.hidden=!grid.canvas.hidden
    toggle.setAttribute('aria-pressed',String(!grid.canvas.hidden))
  })
  toggle.setAttribute('aria-pressed','true')
  const clear=button(bar,'Clear room',()=>change(words.filter(n=>unpack(n).room!==room)))
  if(room===bedroom(house))button(bar,'Restore basics',()=>change(resetRoom(house,room,words)))
  el(main,'small','home-foot',studio?'Editor samples · Session only':mode==='practice'?'Practice · Session only':'Placed NFTs are reserved in your wallet')
  const selections=()=>roomItems(house,room,words)
  const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i])
  const changed=()=>!same(words,decor)
  const peers=()=>selections().filter(p=>p.index!==current?.index)
  const available=(p,basic)=>Number(basic?1:inventory[p.id]||0)-objects(words,house).filter(o=>o.id===p.id&&o.starter===basic).length
  function message(text,error=false){
    status.textContent=text;status.classList.toggle('bad',error)
  }
  function hideTools(){pop.hidden=true}
  function showTools(){
    if(!current||current.index==null||ghost){hideTools();return}
    pop.hidden=false
    copy.disabled=current.starter||available(current,false)<=0
    pop.style.left=Math.max(21,Math.min(79,current.x/768*100))+'%'
    pop.style.top=Math.max(16,(current.y-current.height-8)/512*100)+'%'
  }
  function change(next,index){
    if(next.length>64){message('Maximum 64 pieces per house.',true);return}
    if(!same(words,next)){
      history.push(words);future.length=0
      if(history.length>60)history.shift()
    }
    words=next
    current=selections().find(p=>p.index===index)
    ghost=drag=null
    refresh()
  }
  function restore(from,to){
    if(!from.length)return
    to.push(words);words=from.pop();current=ghost=drag=null
    refresh()
  }
  function putAway(){
    if(current?.index==null)return cancel()
    const affected=new Set([current.index,...selections().filter(q=>supports(current,q)).map(q=>q.index)])
    change(words.filter((_,i)=>!affected.has(i)))
    if(affected.size>1)message('Furniture and tabletop pieces returned to inventory.')
  }
  function cancel(){
    current=ghost=drag=null
    refresh()
  }
  async function submit(){
    if(!changed()||saving)return
    saving=true;root.inert=true
    message(mode==='wallet'?'Confirm the layout in your wallet.':'Saving layout…')
    try{if(!await save([...words]))message('Layout not saved. Review your inventory.',true)}
    catch{message('Layout not saved. Check your inventory and retry.',true)}
    finally{saving=false;root.inert=false}
  }
  function choose(spec,starter){
    if(!available(spec,starter))return
    current=oriented({...stock(spec.id,house,starter),id:spec.id,room,turn:0,starter})
    ghost=null
    refresh()
    if(lastSpot)preview(lastSpot)
  }
  function renderList(){
    const offset=list.scrollTop
    const query=search.value.trim().toLowerCase()
    const choices=[]
    function add(id,starter){
      const p={...stock(id,house,starter),id,starter},group=family(p)
      if(!starter&&!inventory[id]||p.kind==='bed'&&room!==bedroom(house))return
      if(filter!=='All'&&filter!==group)return
      const name=p.name.toLowerCase()
      if(query&&!(name+' '+group.toLowerCase()+' '+(starter?'basic':1000+p.sku)).includes(query))return
      choices.push({p,group:starter?'House basics':group,n:available(p,starter)})
    }
    if(room===bedroom(house)){add(1,true);add(2,true)}
    for(const p of FURNITURE)add(p.id,false)
    list.replaceChildren()
    count.textContent=selections().length+' in room'
    folded.setAttribute('aria-pressed',String(grouped))
    for(const g of grouped?['House basics',...groups]:['All pieces']){
      const rows=choices.filter(r=>!grouped||r.group===g)
      if(!rows.length)continue
      const heading=el(list,'div','home-label',g)
      el(heading,'span',null,String(rows.length))
      const section=el(list,'div','home-tray')
      for(const {p,n} of rows){
        const b=button(section,'',()=>choose(p,p.starter),'home-tile')
        b.dataset.sku=p.sku;b.dataset.starter=Number(p.starter)
        b.disabled=n<=0
        const text=p.name+' · '+caption(p)+' · '+(n?'×'+n:'Placed')
        b.setAttribute('aria-label',text);b.title=text
        b.setAttribute('aria-pressed',String(current?.id===p.id&&current?.starter===p.starter))
        el(b,'small','home-size',caption(p))
        const img=el(b,'img')
        img.alt='';img.draggable=false;img.src=p.art
        el(b,'small','home-qty',n?'×'+n:'In use')
        el(b,'span','home-name',p.name)
        b.onpointerdown=e=>{
          if(e.button!==0||e.pointerType==='touch'||saving)return
          drag={id:e.pointerId,fromTile:p,source:b,x:e.clientX,y:e.clientY}
          b.setPointerCapture(e.pointerId)
        }
        b.onpointermove=e=>{
          if(!drag?.fromTile||e.pointerId!==drag.id||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
          if(!drag.moved){
            drag.moved=true
            current=oriented({...p,room,turn:0})
            draw();controls()
          }
          preview(point(e))
        }
        b.onpointerup=e=>{
          if(drag?.id!==e.pointerId)return
          const moved=drag.moved;drag=null
          if(!moved)return
          b.onclick=null
          if(inRoomView(e))commit(candidate(point(e)))
          else cancel()
          renderList()
        }
        b.onpointercancel=()=>{drag=null;cancel()}
      }
    }
    if(!choices.length)el(list,'div','home-empty',query?'No matching pieces.':'No pieces in this category.')
    list.scrollTop=offset
    for(const t of tabs.children)t.setAttribute('aria-pressed',String(t.dataset.group===filter))
  }
  function draw(){
    stage.replaceChildren()
    const sorted=sortObjects(selections())
    const player=el(stage,'canvas','home-resident')
    paintLook(player,hero??0,look)
    player.style.left=who.x/768*100+'%';player.style.top=who.y/512*100+'%'
    player.style.zIndex=1
    for(const p of sorted){
      const b=el(stage,'button','home-piece')
      b.setAttribute('aria-label',p.name);b.type='button'
      b.dataset.index=p.index
      b.style.zIndex=(p.depth??order(p))>who.y?2:0
      b.setAttribute('aria-pressed',String(p.index===current?.index))
      el(b,'i')
      position(b,p)
      b.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();current=p;ghost=null;refresh();return}
        const delta={ArrowLeft:[-16,-8],ArrowRight:[16,8],ArrowUp:[16,-8],ArrowDown:[-16,8]}[e.key]
        if(!delta)return
        e.preventDefault();current=p
        commit(candidate({x:p.x+delta[0],y:p.y+delta[1]}))
        stage.querySelector('[data-index="'+p.index+'"]')?.focus()
      }
    }
    brush.hidden=true
    paintZone(shade,current?.index!=null?current:null)
    showTools()
  }
  function controls(){
    rotate.disabled=!current;store.disabled=current?.index==null
    undo.disabled=!history.length;redo.disabled=!future.length
    saveButton.disabled=!changed()
    clear.disabled=!selections().length
    done.textContent=changed()?'Save & exit':'Done'
    selected.textContent=current?.name??title
    label.textContent=current?caption(current)+'  ·  '+facing[current.turn]+'  ·  '+(current.starter?'Basic':'#'+(1000+current.id)):words.length+' / 64 in house'
    message(!current?'Choose furniture or drag a placed piece.':current.index==null?'Point to place · R to rotate · Esc to cancel.':'Drag to move · R to rotate · Del to store.')
  }
  function refresh(){draw();controls();renderList()}
  function point(e){
    const r=art.getBoundingClientRect()
    return {x:(e.clientX-r.left)/r.width*768,y:(e.clientY-r.top)/r.height*512}
  }
  function inRoomView(e){
    const {x,y}=point(e)
    return x>=0&&x<=768&&y>=0&&y<=512
  }
  function candidate(aim){
    return snap(sheet,current,aim,peers())
  }
  function preview(aim){
    if(!current)return
    lastSpot=aim
    const p=candidate(aim)
    const issue=allowed(sheet,p,peers(),who,true)
    ghost=p
    brush.hidden=false
    position(brush,p)
    brush.classList.toggle('bad',!!issue)
    paintZone(shade,p,!!issue)
    hideTools()
    if(current.index!=null)stage.querySelector('[data-index="'+current.index+'"]')?.classList.add('held')
    message(issue||p.name+' · '+caption(p)+' · '+facing[p.turn],!!issue)
  }
  function commit(p){
    const others=peers(),attachments=current.index!=null?others.filter(q=>supports(current,q)):[]
    let issue=allowed(sheet,p,others.filter(q=>!attachments.includes(q)),who)
    const next=words.slice()
    if(!issue){
      for(const q of attachments){
        const nextProp={...q,x:p.x+(q.x-current.x)*(p.flip===current.flip?1:-1),y:q.y+p.y-current.y}
        if(nextProp.x<0||nextProp.x>764||nextProp.y<=0||nextProp.y>510){issue='Leave enough space for the objects on top.';break}
        next[q.index]=pack(nextProp)
      }
    }
    if(issue){
      ghost=null;drag=null
      if(current.index!=null)current=selections().find(q=>q.index===current.index)
      refresh();message(issue,true);return
    }
    const index=current.index??words.length
    next[index]=pack(p)
    change(next,index)
  }
  function rotatePiece(){
    if(!current)return
    if(current.index==null||ghost){
      current=oriented({...current,turn:(current.turn+1)%4})
      controls()
      if(lastSpot)preview(lastSpot)
    }else commit(rotateAt(sheet,current,peers()))
  }
  art.onpointerdown=e=>{
    if(saving||drag||e.button!==0||e.target.closest('.home-pop'))return
    const aim=point(e),b=e.target.closest('.home-piece')
    if(current&&(current.index==null||ghost||!b)){
      commit(candidate(aim));return
    }
    if(!b){cancel();return}
    const p=selections().find(q=>q.index===Number(b.dataset.index))
    if(!p)return
    current=p;ghost=null
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:aim.x-p.x,dy:aim.y-p.y}
    art.setPointerCapture(e.pointerId)
    hideTools()
  }
  art.onpointermove=e=>{
    if(saving||!current||e.target.closest('.home-pop'))return
    const aim=point(e)
    if(drag){
      if(drag.id!==e.pointerId||drag.fromTile)return
      if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
      drag.moved=true
      preview({x:aim.x-drag.dx,y:aim.y-drag.dy})
    }else if(current.index==null||ghost)preview(aim)
  }
  art.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId||drag.fromTile)return
    const moved=drag.moved
    drag=null
    if(moved&&ghost&&inRoomView(e))commit(ghost)
    else {ghost=null;refresh()}
  }
  art.onpointercancel=()=>{drag=null;ghost=null;refresh()}
  art.onpointerleave=()=>{if(!drag&&current?.index==null){brush.hidden=true;paintZone(shade,null)}}
  search.oninput=()=>{list.scrollTop=0;renderList()}
  const categories=['All',...groups.filter(g=>FURNITURE.some(p=>family(p)===g))]
  for(const g of categories){
    const tab=button(tabs,g,()=>{filter=g;list.scrollTop=0;renderList()})
    tab.dataset.group=g
  }
  const panel=host.closest('dialog')
  const keys=e=>{
    if(!host.isConnected||e.target===search||saving||e.metaKey||e.ctrlKey||e.altKey)return
    if(e.key==='Escape'&&current){e.preventDefault();cancel()}
    if(e.key==='r'||e.key==='R'){e.preventDefault();rotatePiece()}
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();putAway()}
  }
  panel.addEventListener('keydown',keys)
  const off=()=>panel.removeEventListener('keydown',keys)
  panel.addEventListener('close',off,{once:true})
  refresh()
}
