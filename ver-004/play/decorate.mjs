import {HOMES,FURNITURE,bedroom,stock,unpack,pack,toggleBond,isBound,objects,sortObjects,oriented,elementary,size,tileBox,supports,surface,carry} from './furniture.mjs?v=607057533bb6e7ad'
import {sheets} from './furniture-sprites.mjs?v=607057533bb6e7ad'
import {roomItems,resetRoom} from './interior.mjs?v=607057533bb6e7ad'
import {allowed,snap,rotateAt} from './room-grid.mjs?v=607057533bb6e7ad'
import {PORTALS} from './room-plans.mjs?v=607057533bb6e7ad'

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
  if(!sprite)return // Placed pieces are painted by the game, only the cursor needs art.
  sprite.style.backgroundImage='url("'+p.art+'")'
  if(p.crop){
    const [x,y,w,h]=p.crop,[width,height]=sheets[(p.sku-1)>>3]
    sprite.style.backgroundSize=width/w*100+'% '+height/h*100+'%'
    sprite.style.backgroundPosition=x/(width-w)*100+'% '+y/(height-h)*100+'%'
  }else{
    sprite.style.backgroundSize='100% 100%'
    sprite.style.backgroundPosition='center'
  }
}

let active
export const arranging=()=>!!active
export function stopDecorating(){active?.finish(true)}
export function decorate(world,{house,room,pose,decor,inventory,mode,save,valid=()=>true}){
  if(active)return
  const host=document.getElementById('game')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let grid=true,closing=false,loading=!!inventory?.then,failed=false
  const bag=inventory
  if(loading)inventory={}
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
    b.onclick=e=>{if(!saving&&!closing)action(e)}
    return b
  }
  const root=el(host,'section','home-layout')
  root.id='room-layout'
  root.setAttribute('aria-label','Decorate '+title)
  host.classList.add('arranging')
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
    const hidden=root.classList.toggle('folded')
    side.inert=hidden
    tuck.textContent=hidden?'Show list':'Hide list'
    sync()
  },'home-toggle')
  el(head,'strong',null,title)
  const exits=el(head,'div','home-exits')
  const discard=button(exits,'Cancel',()=>finish(),'discard')
  const done=button(exits,'Done',()=>{if(changed())submit();else finish()},'done')
  const view=el(main,'div','home-view')
  const art=el(view,'div','home-stage')
  art.setAttribute('aria-label',title)
  art.tabIndex=0
  // This transparent coordinate plane sits above the existing game canvas.
  // It never owns a copy of the room, the hero or the lighting.
  const shade=layer(art,'home-zone')
  const stage=el(art,'div','home-items')
  const brush=el(art,'div','home-ghost')
  el(brush,'i')
  const carried=el(art,'div','home-carried')
  const pop=el(art,'div','home-pop')
  const popup=(name,desc,fn)=>{
    const b=button(pop,name,fn)
    b.setAttribute('aria-label',desc);b.title=desc
    return b
  }
  popup('Move','Move selected',()=>{ghost=current;hideTools();message('Choose a new spot.')})
  popup('R','Rotate selected',rotatePiece)
  const copy=popup('+','Place another',()=>choose(current))
  const bond=popup('Bind','Bind to house',()=>{
    if(current?.index==null||loading||failed)return
    const index=current.index,next=words.slice()
    next[index]=toggleBond(next[index])
    change(next,index)
  })
  bond.className='home-bond'
  popup('Box','Store selected',putAway)
  const status=el(main,'div','home-note')
  status.setAttribute('aria-live','polite')
  const bar=el(main,'div','home-controls')
  const undo=button(bar,'Undo',()=>restore(history,future))
  const redo=button(bar,'Redo',()=>restore(future,history))
  const toggle=button(bar,'Grid',()=>{
    grid=!grid
    toggle.setAttribute('aria-pressed',String(grid))
    sync()
  })
  toggle.setAttribute('aria-pressed','true')
  const clear=button(bar,'Clear room',()=>change(words.filter(n=>unpack(n).room!==room)))
  const basicsButton=room===bedroom(house)&&button(bar,'Restore basics',()=>{
    const next=resetRoom(house,room,words)
    if(!enough(next))return message('You need a free original bed and curtain wardrobe to restore this room.',true)
    change(next)
    message('Bed and wardrobe bound to the house. Other room items returned to your bag.')
  })
  el(main,'small','home-foot',studio?'Editor samples · Session only':mode==='practice'?'Practice · Session only':'Placed NFTs are reserved in your wallet')
  const selections=()=>roomItems(house,room,words)
  const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i])
  const changed=()=>!same(words,decor)
  const peers=()=>selections().filter(p=>p.index!==current?.index)
  const available=p=>Number(inventory[p.id]||0)-words.filter(w=>(w&255)===p.id).length
  function enough(next){
    const counts={}
    return next.every(word=>{
      const id=word&255
      counts[id]=(counts[id]??0)+1
      return counts[id]<=Number(inventory[id]||0)
    })
  }
  function message(text,error=false){
    status.textContent=text;status.classList.toggle('bad',error)
  }
  function hideTools(){pop.hidden=true}
  function showTools(){
    if(!current||current.index==null||ghost){hideTools();return}
    pop.hidden=false
    copy.disabled=available(current)<=0
    bond.disabled=loading||failed
    bond.textContent=current.bound?'Unbind':'Bind'
    bond.title=current.bound?'Unbind · Keep this NFT if you sell the house':'Bind · Transfer this NFT with the house'
    bond.setAttribute('aria-label',current.bound?'Unbind from house':'Bind to house')
    bond.setAttribute('aria-pressed',String(current.bound))
    const inset=Math.min(50,(pop.offsetWidth/2+2)*100/Math.max(1,art.clientWidth))
    pop.style.left=Math.max(inset,Math.min(100-inset,current.x/768*100))+'%'
    pop.style.top=Math.max((pop.offsetHeight+2)*100/Math.max(1,art.clientHeight),16,(current.y-current.height-8)/512*100)+'%'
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
    if(!changed()||saving||loading||failed||closing)return
    if(!enough(words)){message('Insufficient furniture. Refresh the inventory.',true);return}
    if(!valid()){message('This house changed. Cancel and reopen Decorate.',true);return}
    saving=true;root.inert=true
    message(mode==='wallet'?'Confirm the layout in your wallet.':'Saving layout…')
    try{
      if(await save([...words])){
        if(!closing)finish()
      }else message('Layout not saved. Review your inventory.',true)
    }
    catch{message('Layout not saved. Check your inventory and retry.',true)}
    finally{saving=false;if(!closing){root.inert=false;art.focus({preventScroll:true})}}
  }
  function choose(spec){
    if(available(spec)<=0)return
    current=oriented({...stock(spec.id),id:spec.id,room,turn:0,bound:false})
    ghost=null
    refresh()
    if(lastSpot)preview(lastSpot)
  }
  function renderList(){
    const offset=list.scrollTop
    const query=search.value.trim().toLowerCase()
    const choices=[]
    function add(id){
      const p={...stock(id),id,bound:false},group=family(p)
      if(!inventory[id]||p.kind==='bed'&&room!==bedroom(house))return
      if(filter!=='All'&&filter!==group)return
      const name=p.name.toLowerCase()
      if(query&&!(name+' '+group.toLowerCase()+' '+(1000+p.sku)).includes(query))return
      choices.push({p,group,n:available(p)})
    }
    for(const p of FURNITURE)add(p.id)
    if(loading||failed){
      list.replaceChildren()
      el(list,'div','home-empty',loading?'Reading your furniture…':'Could not read your furniture. Close and retry.')
      return
    }
    list.replaceChildren()
    count.textContent=selections().length+' in room'
    folded.setAttribute('aria-pressed',String(grouped))
    for(const g of grouped?groups:['All pieces']){
      const rows=choices.filter(r=>!grouped||r.group===g)
      if(!rows.length)continue
      const heading=el(list,'div','home-label',g)
      el(heading,'span',null,String(rows.length))
      const section=el(list,'div','home-tray')
      for(const {p,n} of rows){
        const b=button(section,'',()=>choose(p),'home-tile')
        b.dataset.sku=p.sku
        b.disabled=n<=0
        const text=p.name+' · '+caption(p)+' · '+(n?'×'+n:'Placed')
        b.setAttribute('aria-label',text);b.title=text
        b.setAttribute('aria-pressed',String(current?.id===p.id))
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
  function heldSet(){
    if(current?.index==null)return []
    const all=selections(),base=all.find(p=>p.index===current.index)
    return base?[base,...all.filter(q=>supports(base,q))]:[]
  }
  function draw(){
    stage.replaceChildren()
    const sorted=sortObjects(selections())
    sync()
    for(const p of sorted){
      const b=el(stage,'button','home-piece')
      b.setAttribute('aria-label',p.name);b.type='button'
      b.dataset.index=p.index
      b.dataset.bound=String(p.bound)
      b.title=p.name+(p.bound?' · Bound to house':' · Stays in wallet')
      b.setAttribute('aria-pressed',String(p.index===current?.index))
      position(b,p)
      b.onpointerenter=()=>{if(!current&&!drag)paintZone(shade,p)}
      b.onpointerleave=()=>{if(!current&&!drag)paintZone(shade,null)}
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
    carried.replaceChildren()
    paintZone(shade,current?.index!=null?current:null)
    showTools()
  }
  function controls(){
    rotate.disabled=!current;store.disabled=current?.index==null
    undo.disabled=!history.length;redo.disabled=!future.length
    saveButton.disabled=!changed()||loading||failed
    discard.hidden=!changed()
    done.disabled=changed()&&(loading||failed)
    if(basicsButton)basicsButton.disabled=loading||failed
    clear.disabled=failed||loading||!selections().length
    done.textContent=changed()?(mode==='wallet'?'Save on chain':'Save & exit'):'Done'
    selected.textContent=current?.name??title
    label.textContent=current?caption(current)+'  ·  '+facing[current.turn]+'  ·  '+'#'+(1000+current.id)+(current.bound?' · Bound':' · Unbound'):words.length+' / 64 placed · '+words.filter(isBound).length+' bound'
    message(!current?'Choose furniture or drag a placed piece.':current.index==null?'Point to place · R to rotate · Esc to cancel.':current.bound?'Bound · Transfers with this house.':'Unbound · Stays in your wallet when the house sells.')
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
    const [from,...extras]=heldSet()
    const carriedIds=new Set(extras.map(item=>item.index))
    const issue=allowed(sheet,p,peers().filter(q=>!carriedIds.has(q.index)),who,true)
    for(const [i,q] of extras.entries()){
      let b=carried.children[i]
      if(!b){b=el(carried,'div','home-ghost');el(b,'i')}
      position(b,carry(from,p,q))
    }
    while(carried.childElementCount>extras.length)carried.lastElementChild.remove()
    ghost=p
    brush.hidden=false
    position(brush,p)
    brush.classList.toggle('bad',!!issue)
    paintZone(shade,p,!!issue)
    hideTools()
    if(current.index!=null&&!stage.querySelector('.held')){
      stage.querySelector('[data-index="'+current.index+'"]')?.classList.add('held')
      sync()
    }
    message(issue||p.name+' · '+caption(p)+' · '+facing[p.turn],!!issue)
  }
  function commit(p){
    const others=peers(),before=selections().find(q=>q.index===current.index)
    const attachments=before?others.filter(q=>supports(before,q)):[]
    let issue=allowed(sheet,p,others.filter(q=>!attachments.includes(q)),who)
    const next=words.slice()
    if(!issue){
      for(const q of attachments){
        const nextProp=carry(before,p,q)
        if(!nextProp||nextProp.x<0||nextProp.x>764||nextProp.y<=0||nextProp.y>510){issue='Leave enough space for the objects on top.';break}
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
    }else commit(rotateAt(sheet,current,peers().filter(q=>!supports(current,q))))
  }
  art.onpointerdown=e=>{
    if(loading||failed||saving||drag||e.button!==0||e.target.closest('.home-pop'))return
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
  function sync(){
    if(closing||!root.isConnected)return
    const {left:x,top:y,width,height}=art.getBoundingClientRect()
    if(!width||!height)return
    if(!pop.hidden)showTools()
    const held=stage.querySelector('.held')
    const removed=held?new Set(heldSet().map(q=>q.index)):null
    const draft=held?words.filter((_,i)=>!removed.has(i)):words
    if(!world.arrange({rect:{x,y,width,height},words:draft,grid}))finish(true)
  }
  const observer=new ResizeObserver(sync)
  let timer
  function release(){
    clearTimeout(timer)
    root.remove()
    host.classList.remove('arranging')
    active=null
    world.focus()
  }
  function finish(immediate=false){
    if(closing){if(immediate)release();return}
    closing=true
    observer.disconnect()
    window.removeEventListener('resize',sync)
    window.removeEventListener('keydown',keys)
    root.inert=true
    root.classList.add('leaving')
    world.arrange(null)
    if(immediate||reduced)release()
    else timer=setTimeout(release,510)
  }
  const keys=e=>{
    if(!root.isConnected||e.target===search||saving||e.metaKey||e.ctrlKey||e.altKey)return
    if(e.key==='Escape'){e.preventDefault();if(current)cancel();else finish()}
    if(loading||failed)return
    if(e.key==='r'||e.key==='R'){e.preventDefault();rotatePiece()}
    if((e.key==='b'||e.key==='B')&&current?.index!=null&&!ghost){e.preventDefault();bond.click()}
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();putAway()}
  }
  active={finish}
  observer.observe(view)
  observer.observe(art)
  window.addEventListener('resize',sync)
  window.addEventListener('keydown',keys)
  refresh()
  art.focus({preventScroll:true})
  if(loading)bag.then(items=>{
    if(closing)return
    if(!valid())return finish()
    inventory=items
    loading=false
    refresh()
  }).catch(()=>{
    if(closing)return
    loading=false;failed=true;refresh()
  })
}
