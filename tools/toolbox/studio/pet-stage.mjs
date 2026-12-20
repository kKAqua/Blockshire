import {paletteFor,colorName,designKey,effective,tinted,sparkle,previewRules,previewKey} from '../../ver-004/play/pet-profile.mjs?v=tv1'
import {icon} from './icons.mjs'
import {createBackground} from './background.mjs'
import {cadence,flying,generatedFlight,frameAt,flightAtlas,restOrigin,viewport} from '../pet-flight.mjs?v=5'
import {drawPose,decodeMotion} from '../pet-motion.mjs?v=flight1'

const $=id=>document.getElementById(id)
const directions=['front','left','back','right']
const title=s=>s[0].toUpperCase()+s.slice(1)
const pressed=(b,v)=>b.setAttribute('aria-pressed',String(v))
export function petStage({editColor,choose,library,designs,get}){
  const query=new URL(location.href).searchParams
  const world=$('world'),actor=$('actor'),partner=$('partner'),token=$('tokenId')
  const backdrop=createBackground(()=>editColor(backdrop.value))
  const base={background:'#3c5776'}
  const thumbs=[]
  let live,revision,previous=null,epoch=0,atlas,t=0,paused=false,compare=false
  let face=Math.max(0,directions.indexOf(query.get('view')==='side'?'right':query.get('view'))),action=['walk','fly'].includes(query.get('motion'))?'walk':'idle'
  const frame=()=>Math.floor(t/cadence(live?.id,action))%8
  for(const node of [actor,partner,$('miniArt')])node.width=node.height=64
  // Preview filters never alter the source atlas, composition or exported NFT.
  const variant=document.createElement('select')
  variant.id='petVariant';variant.className='metal'
  variant.setAttribute('aria-label','Variant preview only')
  variant.style.cssText='width:100%;min-height:32px;color:inherit;padding:4px 10px'
  const shine=document.createElement('input'),label=document.createElement('label'),info=document.createElement('div')
  shine.type='checkbox';shine.id='petShimmer';label.append(shine,' Gold Shimmer')
  info.style.cssText='font-size:13px;line-height:1.55;padding:8px 0;white-space:pre-line'
  label.style.cssText='display:flex;gap:8px;align-items:center;padding-top:8px'
  shine.style.cssText='width:18px;height:18px;appearance:auto;accent-color:#ffc338'
  $('hBase').nextElementSibling.after(variant,label,info)
  const tv=document.createElement('input')
  Object.assign(tv,{type:'range',min:0,max:999,value:123,id:'talentPreview'})
  tv.setAttribute('aria-label','Talent Value preview')
  tv.style.width='100%'
  info.before(tv)
  let rows=[]
  function odds(){
    const v=previewRules(),i=Math.max(0,variant.selectedIndex),n=+tv.value
    rows=paletteFor(live?.id||1)
    variant.replaceChildren(...rows.map(([c,w])=>new Option('Color · '+colorName(c)+' · '+w/100+'%',colorName(c))))
    variant.selectedIndex=Math.min(i,rows.length-1)
    const list=live?window.BS.talent(live.key).list:[]
    info.textContent=['Talent Value '+(n/1000).toFixed(3)+' · Potential '+(n<v[13]?'B':n<v[14]?'A':'S'),
      ...list.map(x=>x.name+' '+x.bps/100+'% → '+effective(x.bps,n)/100+'%'),
      'Gender   Male '+v[3]/100+'% · Female '+v[4]/100+'%',
      'Mutation   Gold Shimmer '+v[12]/100+'%','Serial Number   Assigned per species','Birth Tick   Successful capture'].join('\n')
  }
  tv.oninput=odds
  odds()
  addEventListener('storage',e=>{if(!e.key||[previewKey,designKey].includes(e.key)){odds();draw()}})
  variant.onchange=shine.onchange=()=>draw()
  actor.setAttribute('aria-label','Pet sprite')
  partner.setAttribute('aria-label','Saved pet')
  $('firstForm').textContent='Preview';$('firstForm').nextElementSibling.textContent='Saved'
  $('world').closest('.preview').setAttribute('aria-label','Pet preview')
  $('generation').add(new Option('Genesis','1'))
  $('generation').value='1'
  $('characterName').placeholder='Enter pet name'
  $('compare').title='Compare with saved artwork'
  $('compare').setAttribute('aria-label',$('compare').title)
  $('portraitCard').onclick=library
  $('portraitCard').title='Open saved NFT and traits'
  token.onchange=async()=>{
    const k=token.value
    token.value=live.key
    if(k!==live.key)await choose(k)
  }
  const selection=()=>{
    token.replaceChildren(...designs.map(k=>{
      const a=get(k)
      const option=new Option('#'+a.id+(a.revision>1?' ✓':''),k)
      option.title=a.name
      return option
    }))
    token.value=live.key
  }
  function clear(canvas){canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height)}
  const keyOf=idx=>idx===1||idx===3?'side':directions[idx]
  let generated=new Set(),savedFlight=new Set()
  function render(canvas,data,idx){
    const id=live?.id,dir=keyOf(idx),saved=canvas===partner
    const native=(saved?savedFlight:generated).has(dir)&&(lift>0||canvas===actor||saved)
    const size=native?viewport:64
    if(canvas.width!==size)canvas.width=canvas.height=size
    canvas.classList.toggle('wideFlight',native)
    clear(canvas)
    if(!data)return
    const ctx=canvas.getContext('2d')
    ctx.save()
    if(idx===1){ctx.translate(size,0);ctx.scale(-1,1)}
    const color=saved?0:rows[variant.selectedIndex]?.[0]||0
    if(!saved&&shine.checked)ctx.filter='drop-shadow(0 0 2px #ffbe16)'
    if(native&&lift>0){
      const view=flightAtlas(id,dir,frameAt(id,t),lift)
      ctx.drawImage(tinted(view,color).frame.img,0,0)
    }else{
      const strip=tinted(data,color)
      if(native){
        const [x,y]=restOrigin(id,dir)
        drawPose(ctx,strip,dir,'idle',frame(),x,y,64)
      }else drawPose(ctx,strip,dir,action,frame(),0,0,64)
    }
    ctx.restore()
  }
  const shadow=document.createElement('div')
  shadow.className='flightShadow'
  actor.before(shadow)
  let lift=0,lastTime=0
  function draw(){
    const dt=Math.min(100,Math.max(0,t-lastTime))
    lastTime=t
    const moving=action==='walk'
    if(!flying(live?.id))lift=0
    else if(!paused)lift=Math.min(1,Math.max(0,lift+dt/(moving?540:-590)))
    const h=lift*lift*(3-2*lift)
    // Ease back from the portrait scale before the wings spread.
    const u=Math.min(1,lift/.4)
    world.style.setProperty('--wing-zoom',String(1+.55*(1-u*u*(3-2*u))))
    actor.dataset.lift=String(h)
    shadow.hidden=!lift||compare
    shadow.style.opacity=String(.8*h)
    shadow.style.transform='scaleX('+(1-.24*h)+')'
    render(actor,atlas,face)
    if(compare)render(partner,previous,face)
    thumbs.forEach((n,i)=>render(n,atlas,i))
    for(const el of [actor,partner,...thumbs]){
      el.style.translate=h&&el.width===64?'0 -'+(h*14)+'%':''
    }
    if(shine.checked&&atlas){
      const wide=actor.width===viewport
      sparkle(actor.getContext('2d'),t/1000,wide?80:32,wide?98-28*h:32,wide?78:64)
    }
    const label=title(directions[face])+(paused?' · '+(frame()+1)+' / 8':'')
    if($('frameName').textContent!==label)$('frameName').textContent=label
  }
  function turn(i){
    face=(i+4)%4
    thumbs.forEach((n,i)=>pressed(n.parentNode,face===i))
    draw()
  }
  for(const [i,name] of directions.entries()){
    const button=document.createElement('button'),c=document.createElement('canvas')
    c.width=c.height=64
    button.className='metal mini';button.type='button'
    button.title=title(name);button.setAttribute('aria-label',button.title)
    button.onclick=()=>turn(i)
    thumbs.push(c);button.append(c);$('facings').append(button)
  }
  $('turnLeft').onclick=()=>turn(face+1)
  $('turnRight').onclick=()=>turn(face-1)
  let origin
  world.addEventListener('pointerdown',e=>{
    origin=e.target.closest('button')?null:[e.clientX,e.clientY]
  })
  world.addEventListener('pointerup',e=>{
    if(!origin)return
    const dx=e.clientX-origin[0],dy=e.clientY-origin[1]
    if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy))turn(face+(dx<0?1:-1))
    origin=null
  })
  function comparing(on){
    compare=on
    world.classList.toggle('comparing',on)
    partner.hidden=!on
    pressed($('compare'),on)
    draw()
  }
  $('compare').onclick=()=>comparing(!compare)
  $('compare').disabled=true
  function sync(){
    world.classList.toggle('paused',paused)
    $('play').title=(paused?'Play':'Pause')+' animation'
    $('play').setAttribute('aria-label',$('play').title)
    $('play').innerHTML=icon(paused?'play':'pause')
    for(const k of ['idle','walk'])pressed($(k),action===k)
    draw()
  }
  turn(face);sync()
  return {
    bind({pause,step,reset}){
      $('play').onclick=()=>pause(!paused)
      $('previousPose').onclick=()=>step(-cadence(live?.id,action)/110)
      $('nextPose').onclick=()=>step(cadence(live?.id,action)/110)
      for(const k of ['idle','walk'])$(k).onclick=()=>{
        action=k
        if(!flying(live.id))reset()
        pause(false)
      }
      addEventListener('keydown',e=>{
        if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||
            e.target.closest('input,select,textarea,[contenteditable],#hCanvas'))return
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
          e.preventDefault();turn(face+(e.key==='ArrowLeft'?1:-1))
        }else if(e.code==='Space'&&!e.repeat&&!e.target.closest('button')){
          e.preventDefault();pause(!paused)
        }
      })
    },
    update(data,time,faces){
      generated=faces
      if(data&&!atlas&&paused)lift=Number(flying(live?.id)&&action==='walk')
      atlas=data;t=time;draw()
    },
    playback(value){paused=value;sync()},
    color(hex){backdrop.set(base,hex.toLowerCase())},
    status(label){$('badge').textContent=label;$('badge').classList.toggle('final',label==='Saved')},
    portrait(canvas){
      const c=$('miniArt').getContext('2d')
      c.imageSmoothingEnabled=false
      c.drawImage(canvas,0,0,64,64)
    },
    select(item){
      live=item;odds()
      $('walk').lastChild.textContent=flying(item.id)?'Fly':'Walk'
      selection()
      const name=item.name
      $('speciesName').textContent=name
      $('speciesName').parentNode.title='M'+String(live.id).padStart(3,'0')+' · '+name
      const k=item.key+'@'+item.revision
      if(revision===k)return
      world.classList.toggle('winged',flying(item.id))
      lift=0;lastTime=0
      generated=new Set()
      savedFlight=new Set(['front','side','back'].filter(dir=>generatedFlight(item.id,item.assets,dir)))
      revision=k
      const n=++epoch
      atlas=previous=null
      comparing(false)
      $('compare').disabled=true
      decodeMotion(item.assets).then(a=>{
        if(epoch!==n)return
        previous=a;$('compare').disabled=false;draw()
      }).catch(()=>{if(n===epoch)$('compare').title='Saved artwork is unavailable'})
    }
  }
}
