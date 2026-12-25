import {parts,fresh,voidPreset,drakariPreset,lunariPreset,flugelPreset,vampirePreset,dwarfPreset,maridianPreset,wildkinPreset,floralisPreset,nivaraPreset,redBeardPreset,update,normalize,describe,dyeHex} from './model.mjs'
import {layers,pixels,paint,dirs,palettes} from './human.mjs'
import {resting,walkFrameMs} from './idle.mjs'
import {poseAt} from './attendant.mjs'
import {icon,decorate} from './icons.mjs'
import {connectFinal} from './finalize.mjs?v=names1'
import {buildExport,frameFor} from './export.mjs'
import {renderWardrobeCatalog} from './wardrobe-catalog.mjs'

const $=id=>document.getElementById(id)
const wardrobeCatalog=$('wardrobeCatalog')
wardrobeCatalog.hidden=false
wardrobeCatalog.addEventListener('toggle',()=>{
 if(wardrobeCatalog.open&&!$('wardrobeItems').childElementCount)renderWardrobeCatalog($('wardrobeItems'))
})
const title=s=>s[0].toUpperCase()+s.slice(1)
const query=new URLSearchParams(location.search)
const storageKey='blockshire:human:studio:3'
function restore(key){
 try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
// Earlier numeric outfit 2 referred to the retired dress. Migrate it
// once, before the new catalog interprets that slot as Overalls.
const record=restore(storageKey),previous=record?null:restore('blockshire:human:studio:2')
const old=record||previous?null:restore('blockshire:human:studio:1')
const draft=previous?.selection??old?.drafts?.[old.active]
const first=record?.selection??(draft?.outfit===2?{...draft,outfit:1}:draft)
const maidPreset=()=>({...fresh(1),skin:2})
let selection=first?normalize(first):maidPreset()
if(query.get('study')==='maid')selection=maidPreset()
if(query.get('study')==='bangs')selection={...fresh(0),skin:2,hair:2,eyes:2,mouth:2,color:'#138568'}
if(query.get('study')==='profile')selection={...fresh(0),skin:2,iris:1}
// Reference combinations are links. Opening one does not write a draft.
const examples={
 nivara:nivaraPreset(),
 floralis:floralisPreset(),
 wildkin:wildkinPreset(),
 maridian:maridianPreset(),
 dwarf:dwarfPreset(),
 redbeard:redBeardPreset(),
 vampire:vampirePreset(),
 flugel:flugelPreset(),
 lunari:lunariPreset(),
 drakari:drakariPreset(),
 void:voidPreset(),
 fairy:{...fresh(1),race:1,skin:2,hair:3,dye:8,eyes:2,iris:3,mouth:6,outfit:4,hat:0},
 elf:{...fresh(1),race:1,skin:2,hair:6,dye:8,eyes:2,iris:3,mouth:6,outfit:4,hat:0},
 blank:{...fresh(0),skin:2,eyes:0,iris:3,outfit:3,color:'#978f8c'},
 snowflake:{...fresh(1),skin:2,hair:5,dye:10,eyes:2,iris:2,mouth:1,outfit:1,hat:2},
 bob:{...fresh(1),skin:2,hair:5,dye:10,eyes:2,iris:2,mouth:1,outfit:1,hat:0},
 ponytail:{...fresh(1),skin:2,hair:3,dye:8,eyes:2,iris:4,mouth:1,outfit:2},
 farmer:{...fresh(0),skin:1,hair:3,dye:6,eyes:3,iris:4,mouth:3,outfit:3},
 overalls:{...fresh(0),skin:3,hair:2,dye:9,eyes:2,iris:3,mouth:4,outfit:2},
 eggshell:{...fresh(1),skin:2,hair:2,eyes:2,iris:2,mouth:1,outfit:0,hat:1,color:'#138568'},
 bear:{...fresh(0),skin:3,hair:4,eyes:3,iris:3,mouth:5,outfit:3,color:'#724546'}
}
if(Object.hasOwn(examples,query.get('study')))selection=examples[query.get('study')]
let compare=query.get('compare')==='1'
const form=['male','female','neutral'].indexOf(query.get('gender'))
if(form>=0)selection.gender=form
if(query.get('mode')==='core')selection.outfit=0
if(query.get('mode')==='dress')selection.outfit=1
const current=()=>selection
let fixed=null
function changeSlot(t,token){
 selection=t
 fixed=token.fixed?token:null
 const locked=!!fixed
 if(locked)compare=false
 $('settings').classList.toggle('fixed',locked)
 $('sealedCard').hidden=!locked
 $('world').classList.toggle('fixed',locked)
 $('reference').disabled=locked
 $('compare').hidden=locked
 if(locked)$('sealedRace').textContent=token.race
 refresh(false)
}
function drawModel(target,t,dir,index=0,walk=false){
 draw(target,frameFor(t,dir,index,walk,fixed))
}
const swatches={skin:palettes.skin.map(p=>p[0]),iris:palettes.iris.map(p=>p[1]),dye:dyeHex}
let facing=Math.max(0,dirs.indexOf(query.get('view'))),moving=false
let paused=query.get('pause')==='1'||matchMedia('(prefers-reduced-motion:reduce)').matches
let clock=0,last=0,prev=-1
const dir=()=>dirs[facing]
const timing=await fetch('host.json').then(r=>r.json())
const phase=()=>resting(current(),dir(),moving)?poseAt(timing,clock):Math.floor(clock*(moving?1000/walkFrameMs(dir()):1/.39))%(moving?8:2)
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
function draw(target,data,x=0,y=0){
 const ctx=target.getContext('2d')
 ctx.clearRect(0,0,target.width,target.height)
 paint(ctx,data,x,y)
}
let notification
function notify(message){
 $('notice').textContent=message
 $('notice').classList.add('shown')
 clearTimeout(notification)
 notification=setTimeout(()=>$('notice').classList.remove('shown'),1850)
}
decorate()
function scatter(target,count,seed){
 const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
 for(let i=0;i<count;i++){
   const el=document.createElement('i')
   el.style.cssText='left:'+rand()*98+'%;top:'+rand()*99+'%;animation-delay:-'+rand()*8+'s;--size:'+(i%11===0?'3px':'2px')
   $(target).append(el)
 }
}
scatter('sky',98,47)
function btn(parent,label,hint,fn,cls='metal'){
 const button=document.createElement('button')
 button.type='button'
 button.className=cls
 button.title=hint
 button.setAttribute('aria-label',label)
 button.addEventListener('click',fn)
 $(parent).append(button)
 return button
}
const selected=(el,is)=>el.setAttribute('aria-pressed',String(is))
function change(key,value){
 selection=update(selection,key,value)
 refresh()
}
$('race').replaceChildren(...parts.race.map(([code,name])=>new Option(name,code)))
$('race').onchange=()=>change('race',$('race').value)
const captions={}
for(const field of ['hair','dye','eyes','mouth','iris','outfit','hat']){
 const note=document.createElement('small')
 note.setAttribute('aria-hidden','true')
 $(field+'Lbl').append(note)
 captions[field]=note
}
for(const field of ['gender','hair','eyes','mouth']){
 parts[field].forEach(([id,name],i)=>{
   const b=btn(field,name,id+' · '+name,()=>change(field,i))
   if(field==='gender')b.innerHTML=icon(name.toLowerCase())+name
   else b.append(field==='hair'?canvas(28,25):canvas(16,13))
 })
}
for(const field of ['outfit','hat']){
 for(const i of [...parts[field].keys()].slice(1).concat(0)){
   const [id,name]=parts[field][i]
   const remove=field==='hat'?'Remove headwear':'Remove outfit'
   const b=btn(field,i?name:remove,i?id+' · '+name:remove,()=>change(field,i))
   if(i){
     if(field==='hat')b.append(i===5?canvas(26,14):i===4?canvas(19,14):i>=2?canvas(13,13):canvas(26,18))
     else b.append(i===8?canvas(28,24):i===5?canvas(24,36):canvas(24,18))
   }else b.innerHTML=icon('close')+'<span>Unequip</span>'
   b.dataset.id=i
 }
}
for(const [field,values] of Object.entries(swatches)){
 values.forEach((hex,i)=>{
   const [id,name]=parts[field][i]
   const b=btn(field,name,id+' · '+name+' · '+hex.toUpperCase(),()=>change(field,i),'chip')
   b.style.setProperty('--tint',hex)
   b.innerHTML=icon('check')
 })
}
const custom=btn('dye','Custom hair color','Custom hair color',openColor,'chip spectrum')
custom.innerHTML=icon('plus')
custom.setAttribute('aria-haspopup','dialog')
const views=dirs.map((f,i)=>{
 const b=btn('facings',title(f),title(f),()=>rotateTo(i),'metal mini')
 b.append(canvas(32,42))
 return b
})
function turn(delta){rotateTo((facing+delta+4)%4)}
function rotateTo(i){
 // Keep the same stride index when switching between different walk rates.
 if(moving)clock*=walkFrameMs(dirs[i])/walkFrameMs(dir())
 facing=i
 views.forEach((v,k)=>selected(v,k===i))
 prev=-1
 renderActor()
}
const frameCount=()=>moving?8:resting(current(),dir(),false)?timing.cols:2
function label(){
 $('frameName').textContent=title(dir())+(paused?' · '+(phase()+1)+' / '+frameCount():'')
}
function advance(delta){
 const count=frameCount(),index=(phase()+count+delta)%count
 clock=resting(current(),dir(),moving)?(timing.frames.indexOf(index)+.1)/timing.fps
   :(index+.001)*(moving?walkFrameMs(dir())/1000:.39)
 renderActor()
}
$('previousPose').onclick=()=>advance(-1)
$('nextPose').onclick=()=>advance(1)
function renderActor(){
 const n=phase()
 if(n===prev)return
 if(paused||prev===-1)label()
 const t=current()
 for(const [canvas,gender] of [[$('actor'),t.gender],...compare?[[$('partner'),t.gender===1?0:1]]:[]]){
   drawModel(canvas,{...t,gender},dir(),n,moving)
   canvas.classList.toggle('female',gender===1)
   canvas.setAttribute('aria-label',(fixed?.race||parts.gender[gender][1]+' '+parts.race[t.race][1])+' · '+title(dir())+' · '+(moving?'Walk':'Idle'))
 }
 prev=n
}
function setMotion(walk){
 moving=walk
 paused=false
 clock=0
 prev=-1
 selected($('idle'),!walk)
 selected($('walk'),walk)
 setPlayback()
 renderActor()
}
function setPlayback(){
 label()
 $('play').title=(paused?'Play':'Pause')+' animation'
 $('play').setAttribute('aria-label',$('play').title)
 $('play').innerHTML=icon(paused?'play':'pause')
 $('world').classList.toggle('paused',paused)
}
function refresh(save=true){
 const t=current()
 const [code,race]=fixed?[fixed.code,fixed.race]:parts.race[t.race]
 $('speciesName').textContent=race
 $('speciesName').parentElement.title=code+' · '+race
 $('race').value=code
 for(const k of ['gender','skin','hair','eyes','mouth','iris']){
   Array.from($(k).children).forEach((b,i)=>selected(b,t[k]===i))
 }
 const swatch=t.dye
 const isCustom=!!t.color
 Array.from($('dye').children).forEach((b,i)=>selected(b,isCustom?b===custom:i===swatch))
 custom.style.setProperty('--custom',isCustom?t.color:'')
 custom.title='DYE-09 · '+(isCustom?'Custom · '+t.color.toUpperCase():'Custom hair color')
 custom.innerHTML=icon(isCustom?'check':'plus')
 for(const i of parts.hair.keys()){
   // The hairstyle picker always shows the untrimmed silhouette.
   const h=layers({...t,hair:i,hat:0,outfit:0})
   const icon=$('hair').children[i].firstChild
   if(i===8){
     // Show the whole beard, including its chin below the regular hair crop.
     draw(icon,h.face,-2,-6)
     paint(icon.getContext('2d'),h.hair,-2,-6)
   }else if(i===7)draw(icon,h.face,-2,-4)
   else if(h.hairBack){
     icon.height=32
     draw(icon,h.hairBack,-2,-3)
     paint(icon.getContext('2d'),h.hair,-2,-3)
   }else draw(icon,h.hair,-2,-2)
 }
 // Each thumbnail carries a single swappable feature on the same face.
 for(const k of ['eyes','mouth']){
   for(const i of parts[k].keys()){
     const face=layers({...t,[k]:i,hair:0,outfit:0})
     const thumbnail=$(k).children[i].firstChild
     const brush=thumbnail.getContext('2d')
     brush.clearRect(0,0,16,13)
     const edge=[4,2,1,1,0,0,0,1,1,1,2,3,5]
     for(const [y,x] of edge.entries()){
       brush.fillStyle='#130e24'
       brush.fillRect(x,y,16-2*x,1)
       if(y===0||y===12)continue
       const inset=Math.max(x+1,edge[y-1],edge[y+1])
       brush.fillStyle=palettes.skin[t.skin][y===1||y===11?1:0]
       brush.fillRect(inset,y,16-2*inset,1)
     }
     // Improve small glyph contrast on black without changing the sprite.
     const glyph=t.skin===4&&k==='mouth'?face[k].map(c=>
       parseInt(c.slice(1,3),16)<64?'#a990c5':c):face[k]
     paint(brush,glyph,-8,k==='eyes'?-13:-14)
   }
 }
 for(const [key,label] of Object.entries(captions)){
   label.textContent=key==='dye'&&isCustom?t.color.toUpperCase():parts[key][t[key]][1]
 }
 for(const field of ['outfit','hat']){
   const noun=field==='hat'?'headwear':'outfit'
   for(const b of $(field).children){
     const id=Number(b.dataset.id)
     if(id){
       selected(b,t[field]===id)
       // Use the Human anchor for catalog icons, independent of fitting
       // offsets that move a pin around horns or ears on the character.
       const preview=layers({...t,race:0,[field]:id})[field]
       if(field==='hat'&&id===5)draw(b.firstChild,preview,-3,-2)
       else if(field==='hat'&&id===4)draw(b.firstChild,preview,-13,0)
       else if(field==='hat'&&id===3)draw(b.firstChild,preview,-5,-5)
       else if(field==='hat'&&id===2)draw(b.firstChild,preview,-16,-4)
       else if(field==='hat')draw(b.firstChild,preview,-3,-3)
       else if(field==='outfit'&&id===8)draw(b.firstChild,preview,-2,-17)
       else if(field==='outfit'&&id===5)draw(b.firstChild,preview,-4,-5)
       else draw(b.firstChild,preview,-4,-23)
     }else{
       b.disabled=!t[field]
       b.lastChild.textContent=b.disabled?'Empty':'Unequip'
       const action=(b.disabled?'Empty ':'Remove ')+noun
       b.setAttribute('aria-label',action)
       b.title=action
     }
   }
 }
 $('world').classList.toggle('comparing',compare)
 $('partner').hidden=!compare
 $('firstForm').textContent=t.gender===2?'Neutral':'Male'
 $('world').classList.toggle('femaleActive',t.gender===1)
 selected($('compare'),compare)
 $('compare').title=compare?'Show selected character':'Compare forms'
 views.forEach((b,i)=>drawModel(b.firstChild,t,dirs[i]))
 rotateTo(facing)
 syncFinal(save)
}
$('turnLeft').onclick=()=>turn(1)
$('turnRight').onclick=()=>turn(-1)
$('idle').onclick=()=>setMotion(false)
$('walk').onclick=()=>setMotion(true)
$('play').onclick=()=>{paused=!paused;setPlayback()}
$('compare').onclick=()=>{compare=!compare;refresh(false)}
$('randomize').onclick=()=>{
 const pick=n=>Math.floor(Math.random()*n)
 const old=current()
 let t
 do{
   t=update(old,'dye',pick(parts.dye.length))
   for(const k of ['skin','hair','iris','eyes','mouth'])t=update(t,k,pick(parts[k].length))
 }while(['skin','hair','iris','eyes','mouth','color','dye'].every(k=>t[k]===old[k]))
 selection=t
 refresh()
}
$('reset').onclick=()=>{
 selection=selection.race===11?{...nivaraPreset(),gender:selection.gender}:
   selection.race===10?{...floralisPreset(),gender:selection.gender}:
   selection.race===9?{...wildkinPreset(),gender:selection.gender}:
   selection.race===8?{...maridianPreset(),gender:selection.gender}:
   selection.race===7?{...dwarfPreset(),gender:selection.gender}:
   selection.race===6?{...vampirePreset(),gender:selection.gender}:
   selection.race===5?{...flugelPreset(),gender:selection.gender}:
   selection.race===4?{...lunariPreset(),gender:selection.gender}:
   selection.race===3?{...drakariPreset(),gender:selection.gender}:
   selection.race===2?voidPreset():{...(selection.gender===1?maidPreset():fresh(selection.gender)),race:selection.race}
 refresh()
 notify(parts.gender[selection.gender][1]+' defaults restored')
}
document.addEventListener('keydown',e=>{
 if(e.target.closest?.('input,select,textarea')||document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   turn(e.key==='ArrowLeft'?1:-1)
 }
})
let swipe
$('world').addEventListener('pointerdown',e=>{
 if(!e.target.closest('button'))swipe=[e.clientX,e.clientY]
})
$('world').addEventListener('pointerup',e=>{
 if(!swipe)return
 const dx=e.clientX-swipe[0],dy=e.clientY-swipe[1]
 if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy))turn(dx<0?1:-1)
 swipe=null
})
$('world').onpointercancel=()=>swipe=null

// Hue and lightness are edited in HSL, but the saved color always uses the
// exact RGB value entered in the hex field. Dismissing the modal edits no slot.
const sliders=['hue','sat','light'].map($)
function setSliders(hex){
 const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),diff=hi-lo,L=(hi+lo)/2
 const H=!diff?0:hi===r?(g-b)/diff:hi===g?2+(b-r)/diff:4+(r-g)/diff
 const S=diff?diff/(1-Math.abs(2*L-1)):0
 const vals=[(Math.round(H*60)+360)%360,Math.round(S*100),Math.round(L*100)]
 sliders.forEach((s,i)=>s.value=vals[i])
}
function readChannels(){
 const [h,S,L]=sliders.map(s=>s.valueAsNumber)
 const s=S/100,l=L/100,a=s*Math.min(l,1-l)
 return '#'+[0,8,4].map(n=>{
   const k=(n+h/30)%12
   return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')
 }).join('')
}
let draftColor
function previewColor(hex){
 draftColor=hex
 const [h,s]=sliders.map(el=>el.valueAsNumber)
 $('sat').style.background='linear-gradient(90deg,#888,hsl('+h+' 100% 50%))'
 $('light').style.background='linear-gradient(90deg,#000,hsl('+h+' '+s+'% 50%),#fff)'
 $('paintChip').style.background=hex
 draw($('dyed'),pixels(update(current(),'color',hex),dir()))
 $('apply').disabled=false
}
function openColor(){
 const hex=describe(current()).dye.hex
 setSliders(hex)
 previewColor(hex)
 $('hex').value=hex.toUpperCase()
 $('palette').showModal()
}
$('hex').oninput=()=>{
 if(!$('hex').validity.valid){$('apply').disabled=true;return}
 const hex='#'+$('hex').value.replace('#','').toLowerCase()
 setSliders(hex)
 previewColor(hex)
}
$('hex').onkeydown=e=>{if(e.key==='Enter')$('apply').click()}
sliders.forEach(el=>el.oninput=()=>{
 const hex=readChannels()
 $('hex').value=hex.toUpperCase()
 previewColor(hex)
})
$('cancel').onclick=()=>$('palette').close()
$('apply').onclick=()=>{change('color',draftColor);$('palette').close()}
for(const d of document.querySelectorAll('dialog')){
 d.querySelector('.close').onclick=()=>d.close()
 d.addEventListener('click',e=>{
   const r=d.getBoundingClientRect()
   if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()
 })
}
$('export').onclick=()=>{
 const t=current(),recipe=fixed?null:describe(t),frame=phase()
 drawModel($('sample'),t,dir(),frame,moving)
 const info=syncFinal.exportIdentity()
 $('fileName').textContent=info.generationLabel+' #'+info.tokenId+' · '+(fixed?fixed.race:recipe.gender.name+' '+recipe.race.name)
 $('summary').textContent=fixed?fixed.code+' · Fixed artwork':[recipe.hair.name,t.eyes===4?recipe.eyes.name:recipe.eyes.name+' eyes',recipe.mouth.name,
   recipe.outfit?.name,recipe.hat?.name,!recipe.hat&&!recipe.outfit?'Core only':null].filter(Boolean).join(' · ')
 for(const kind of ['png','sheet','json']){
   const {href,filename}=buildExport(t,kind,dir(),frame,moving,timing,info,fixed)
   const data=href.slice(href.indexOf(',')+1)
   const isJSON=kind==='json'
   const payload=isJSON?decodeURIComponent(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0))
   if(isJSON)$('config').value=payload
   else $(kind==='png'?'savedPose':'savedSheet').src=href
   const blob=new Blob([payload],{type:isJSON?'application/json':'image/png'})
   if($(kind).href.startsWith('blob:'))URL.revokeObjectURL($(kind).href)
   $(kind).download=filename
   $(kind).href=URL.createObjectURL(blob)
 }
 $('inspect').open=false
 $('copy').textContent='Copy'
 $('files').showModal()
 $('files').scrollTop=0
}
$('copy').onclick=async()=>{
 const output=$('config')
 try{
   await navigator.clipboard.writeText(output.value)
   $('copy').textContent='Copied'
 }catch{
   output.focus()
   output.select()
   $('copy').textContent='Selected'
 }
}
function showChart(name){
 const portraits=name==='Portraits'
 selected($('portraitsRef'),portraits)
 selected($('viewsRef'),!portraits)
 $('chart').src='Genesis-'+name+'.png'
 $('chart').alt=portraits?'13 Genesis NFT portraits':'All Genesis characters facing front, right, back and left'
 $('original').scrollTop=0
}
$('portraitsRef').onclick=()=>showChart('Portraits')
$('viewsRef').onclick=()=>showChart('Views')
$('reference').onclick=()=>{
 showChart('Portraits')
 $('original').showModal()
}
$('done').onclick=()=>$('original').close()
function tick(now){
 const dt=Math.min(.08,(now-last)/1000)
 last=now
 if(!$('original').open&&!paused&&!$('files').open&&!$('palette').open){
   clock+=dt
   renderActor()
 }
 requestAnimationFrame(tick)
}
if(query.get('motion')==='walk'){moving=true;selected($('walk'),true);selected($('idle'),false)}
await window.BS.ready
const syncFinal=connectFinal({current,notify,load:changeSlot,legacy:first,timing,
 study:['study','mode','gender'].some(k=>query.has(k))})
setPlayback()
refresh(false)
if(query.get('mode')==='ref')$('reference').click()
requestAnimationFrame(tick)
