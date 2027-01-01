import {decorate} from './icons.mjs'
import {effects,tools} from './linked.mjs?v=house-01'
import {view,dialogBody} from './house-view.mjs?v=house-01'
import {openDesign,packageDesign,validate,render,layer,clamp,size,petBackground} from './house-model.mjs?v=studio7'

const bs=window.BS,$=id=>document.getElementById(id)
const collection=$('studioType').value,pet=collection==='Wildlife'
const label=pet?'Pet':'House',slug=label.toLowerCase()
const code=id=>'M'+String(id).padStart(3,'0')
const main=document.querySelector('main'),library=$('assets')
const node=(type,text)=>{const el=document.createElement(type);if(text!=null)el.textContent=text;return el}
const press=(el,on)=>el.setAttribute('aria-pressed',String(!!on))
const href=new URL(location.href)
const art=$('collectionLink')
document.body.classList.add('houseMode')
main.id='houseMain'
const characterStage=pet?main.querySelector('.preview'):null
main.innerHTML=view
if(pet){
  document.body.classList.add('petMode')
  document.body.style.setProperty('--pet-bg',petBackground)
  $('hLayout').querySelector('.hBg').remove()
  const composition=main.querySelector('.hPreview')
  main.prepend(characterStage)
  $('hLayout').prepend(composition)
  const identity=$('hName').closest('.hInputs')
  $('hName').parentElement.remove()
  $('hFacts').prepend(identity)
  main.querySelector('.hTabs').before($('hHouses'))
  composition.classList.remove('frame')
  for(const el of main.querySelectorAll('[aria-label]'))el.ariaLabel=el.getAttribute('aria-label').replace(/house/ig,'Pet')
  main.querySelector('.hCounts').remove()
  $('hBase').nextElementSibling.textContent='Individual traits are assigned at capture. Preview changes never replace the saved artwork.'
  const picker=node('select')
  picker.id='habitat'
  picker.className='metal'
  picker.setAttribute('aria-label','Habitat')
  for(const name of ['Emerald Plains','Sunshore Coast','Frostpeak Highlands'])picker.add(new Option(name,picker.length))
  picker.onchange=async()=>{
    const k=designs[5*Number(picker.value)+(live.id-1)%5]
    if(dirty&&!await save()){picker.value=Math.floor((live.id-1)/5);return}
    choose(k)
  }
  $('hHouses').before(picker)
  const looks=node('div')
  looks.id='petViews'
  const tip=$('hLayout').querySelector('.hTip')
  tip.textContent='Replacing a view clears both of its animation strips. The NFT portrait is independent.'
  tip.after(looks)
}
for(const id of ['revision','palette','original','files'])$(id).remove()
const confirmBox=node('dialog')
confirmBox.id='hConfirm'
confirmBox.innerHTML=dialogBody
confirmBox.setAttribute('aria-labelledby','hConfirmTitle')
document.body.append(confirmBox)
const sceneLink=node('a','Editor ↗')
sceneLink.id='reference'
sceneLink.className='metal'
sceneLink.target='_blank'
sceneLink.rel='noopener'
$('reference').replaceWith(sceneLink)
$('assetsTitle').textContent=label+' library'
$('draftArt').remove()
$('getSheet').remove()
$('getBundle').remove()
library.querySelector('.shelfFoot a').remove()
$('getPortrait').textContent='NFT artwork'
$('getMetadata').textContent='Metadata JSON'
$('loadAsset').textContent='Load in Studio'
$('libraryArt').alt='Saved '+slug+' artwork'
$('getMetadata').removeAttribute('href')
for(const box of [library,confirmBox])box.querySelector('.close').onclick=()=>box.close()
decorate()
await bs.ready
const starter=!pet?await import('./shop-catalog.mjs?v=collections1'):null
const fittings=pet?null:node('section')
if(fittings){
  fittings.className='hEffects'
  fittings.id='houseFurniture'
  $('hFacts').after(fittings)
}
function showFurniture(){
  if(!fittings)return
  const bed=starter.starterBeds[Number(live.id)]
  fittings.hidden=!bed
  if(!bed)return
  const label=node('h2','Furniture at mint'),row=node('div')
  row.className='shop-tabs'
  for(const id of [bed,starter.starterCloset]){
    const link=node('a',starter.byId(id).name+' #'+id)
    link.href='?studio=shops&item='+id
    link.target='_blank'
    link.rel='noopener'
    row.append(link)
  }
  const tip=node('p','Two pieces start in the room. All saved placements transfer with the house.')
  tip.className='hTip'
  fittings.replaceChildren(label,row,tip)
}
const motion=pet?await import('./motion-panel.mjs?v=studio8'):null
const guide=pet?await import('../pet-rules.mjs?v=estate4'):null
// Scout settings follow the selected species across archived art revisions.
// Never serialize a local rule draft as a signed or finalized Studio record.
function scoutSection(parent){
  if(!pet)return
  const box=node('section'),head=node('div'),title=node('h3','Encounter rules'),link=node('a','Dashboard ↗')
  link.target='_blank'
  link.rel='noopener'
  box.className='petRuleBook'
  head.append(title,link)
  const dl=node('dl')
  dl.setAttribute('aria-label','Encounter rules · read only')
  box.append(head,dl)
  parent.append(box)
  return item=>{
    link.href='../admin/pet-rules.html?asset='+encodeURIComponent(item.key)
    const pairs=guide.ruleTraits(Number(item.id),bs,'en')
    dl.replaceChildren(...pairs.flatMap(([label,value])=>[node('dt',label),node('dd',value)]))
  }
}
const editorRules=scoutSection($('hFacts'))
const libraryRules=scoutSection($('libraryNotice').parentElement)
if(pet)$('libraryNotice').before(library.querySelector('.petRuleBook'))
const ruleKeys=pet?new Set([
  ...['en','zh'].flatMap(lang=>guide.ruleTraits(1,bs,lang).map(([key])=>key)),
  'Scout enabled','Required harvests','Scout hours','After-rain bonus hours',
  'Encounter weight','Max feed attempts','Visit (ticks)','Visit window (ticks)',
  'Base scout rate','Visitor meal','Base taming chance'
].map(bs.traitId)):null
const governed=label=>pet&&ruleKeys.has(bs.traitId(label))
const designs=bs.list().filter(a=>a.collection===collection&&a.generation===1).map(a=>a.key)
const canvas=$('hCanvas')
let key,live,d,base,seq,active,dirty=false,hasDraft=false,busy=false,broken=false,compare=false
let staged=null,shown,conflict=false,loading=false,visibleArt=false,loadEpoch=0
let studying=false,motionRefresh,stage
let past=[],future=[],images=new Map(),drag
const status=(msg='',error=false)=>{
  const p=$('hMessage')
  p.textContent=msg
  p.setAttribute('role',error?'alert':'status')
}
const state=()=>{
  const badge=$('hState')
  badge.textContent=studying&&!dirty&&!conflict?'Updated preview':conflict?'Review changes':dirty?'Unsaved':hasDraft?'Draft saved':'Final · v'+live.revision
  stage?.status(conflict?'Review':dirty||hasDraft?'Draft':studying?'Preview':'Saved')
  badge.toggleAttribute('data-draft',dirty||hasDraft||conflict)
  $('hUndo').disabled=!past.length
  $('hRedo').disabled=!future.length
  $('hSave').disabled=!bs.writable||busy||conflict||(!dirty&&!studying)
  $('hFinalize').disabled=!bs.writable||busy||conflict||loading||broken||(!hasDraft&&!dirty&&!studying)
  $('hPng').disabled=broken||loading
}
function lock(value){
  busy=value
  main.inert=value
  $('studioType').disabled=value
  $('library').disabled=value
  if(d)state()
}
function preview(value){
  compare=value
  press($('hCompare'),value)
  $('hOriginal').hidden=!value
  $('hCompare').lastChild.textContent=value?'Final v'+live.revision:'Compare'
}
function change(){
  if(compare)preview(false)
  dirty=true
  if(!conflict&&bs.writable)status()
  state()
}
function snap(){return {draft:structuredClone(d),active}}
function checkpoint(){
  past.push(snap())
  if(past.length>32)past.shift()
  future=[]
}
function undo(from,to){
  if(!from.length||busy)return
  to.push(snap())
  const next=from.pop()
  d=next.draft
  active=next.active
  change()
  fill()
}
$('hUndo').onclick=()=>undo(past,future)
$('hRedo').onclick=()=>undo(future,past)
const layers=()=>d.composition.layers
const selected=()=>layers().find(l=>l.id===active)
function draw(){
  visibleArt=render(canvas,d.composition,images)
  stage?.portrait(canvas)
}
function decode(source){
  const im=new Image()
  im.src=source
  return im.decode().then(()=>{
    if(!im.naturalWidth||!im.naturalHeight)throw Error('Image could not be decoded.')
    return im
  })
}
async function loadImages(){
  const epoch=++loadEpoch
  loading=true
  broken=false
  state()
  $('hLoading').textContent='Loading artwork…'
  $('hLoading').hidden=false
  try{
    const pairs=await Promise.all(layers().map(async l=>[l.id,await decode(d.art[l.id])]))
    if(loadEpoch!==epoch)return
    images=new Map(pairs)
    draw()
    $('hLoading').hidden=true
  }catch(e){
    if(loadEpoch!==epoch)return
    broken=true
    $('hLoading').textContent='Could not load the artwork. Replace the missing layer or reload.'
  }finally{if(loadEpoch===epoch){loading=false;state()}}
}
function editTab(layout){
  const motionOn=layout==='motion'
  if(pet){
    press($('hMotion'),motionOn)
    $('motionPane').hidden=!motionOn
  }
  press($('hCompose'),layout===true)
  press($('hAttributes'),!layout)
  $('hLayout').hidden=layout!==true
  $('hFacts').hidden=!!layout
}
$('hCompose').onclick=()=>editTab(true)
$('hAttributes').onclick=()=>editTab(false)
function refreshLinks(){
  effects(key,$('hBonuses'),$('hAdmin'),$('hSource'))
  editorRules?.(live)
  tools(key,sceneLink)
  art.href=bs.link('assets',key)
  if(library.open&&shown){
    effects(shown.key,$('attributes'),$('linkedAdmin'),$('talentInfo'))
    tools(shown.key,$('linkedEditor'))
  }
}
function switcher(){
  const region=Math.floor((live.id-1)/5)
  if(pet)$('habitat').value=String(region)
  const visible=pet?designs.slice(region*5,region*5+5):designs
  $('hHouses').replaceChildren(...visible.map(k=>{
    const a=bs.get(k),b=node('button'),pic=new Image()
    pic.alt=''
    pic.src=pet?(a.assets?.front||motion.proposal(a.id).front):a.image
    b.append(pic,node('span',pet?code(a.id):a.name))
    b.setAttribute('aria-label',a.name)
    b.title=a.name+' · #'+a.id
    press(b,k===key)
    b.onclick=async()=>{
      if(k===key||busy)return
      if(dirty&&!await save())return
      choose(k)
    }
    return b
  }))
}
function applyStudy(){
  const poses=motion.proposal(live.id)
  Object.assign(d.art,poses,{source:poses.front})
  const baseLayer=layers().find(l=>l.id==='source')
  Object.assign(baseLayer,{name:'Motion study',visible:true,zoom:82,x:0,y:0})
  d.composition.motion='study-02'
}
function choose(k){
  key=k
  bs.select(k)
  live=bs.get(k)
  const saved=bs.read('draft',key)
  hasDraft=!!saved
  base=saved?.baseRevision??live.revision
  seq=bs.version('draft',key)
  conflict=base!==live.revision
  d=saved?.design?structuredClone(saved.design):openDesign(saved?.item||live,bs)
  studying=pet&&!saved&&live.revision===1&&!live.composition
  if(studying)applyStudy()
  if(pet){
    const prior=saved?.design?.composition||saved?.item?.composition||live.composition
    if(prior&&prior.background!==petBackground)studying=true
    d.composition.background=petBackground
  }
  stage?.select(live)
  active=layers().at(-1).id
  dirty=false
  past=[];future=[]
  $('hToken').textContent=pet?code(live.id):'House #'+live.id
  $('hOriginal').src=live.image
  showFurniture()
  preview(false)
  status(!bs.writable?'Read only. Enable site storage to save.':'')
  if(conflict)warnConflict()
  switcher()
  fill()
  refreshLinks()
  const u=new URL(location.href)
  for(const k of ['generation','token','library','revision','studio'])u.searchParams.delete(k)
  u.searchParams.set('asset',key)
  history.replaceState(null,'',u)
}
function spriteButtons(){
  if(!pet)return
  motionRefresh(d.art,code(live.id))
  $('petViews').replaceChildren(...['front','side','back'].map(view=>{
    const b=node('button'),im=new Image()
    b.className='metal';im.alt='';im.src=d.art[view]
    b.append(im,view[0].toUpperCase()+view.slice(1))
    b.title='Replace '+view+' sprite'
    b.onclick=()=>{mode=view;$('hFile').value='';$('hFile').click()}
    return b
  }))
}
function fill(){
  spriteButtons()
  for(const [id,field] of Object.entries(bindings))$(id).value=d[field]
  rows()
  palette()
  controls()
  traitFields()
  state()
  loadImages()
}
function rows(){
  const container=$('hLayers')
  container.replaceChildren(...layers().slice().reverse().map(l=>{
    const row=node('div'),b=node('button'),im=new Image(),check=node('input'),label=node('label')
    im.src=d.art[l.id];im.alt=''
    b.append(im,node('span',l.name))
    b.title=l.name
    row.className='hLayer'+(l.id===active?' chosen':'')
    press(b,l.id===active)
    b.onclick=()=>{active=l.id;preview(false);rows();controls()}
    check.type='checkbox'
    check.checked=l.visible
    check.setAttribute('aria-label','Show '+l.name)
    check.onchange=()=>{
      checkpoint()
      l.visible=check.checked
      change();draw()
    }
    label.append(check,'Show')
    row.append(b,label)
    return row
  }))
}
function controls(){
  const l=selected(),i=layers().indexOf(l)
  $('hUp').disabled=i===layers().length-1
  $('hDown').disabled=i===0
  $('hRemove').disabled=l.id==='source'
  $('hFit').value=l.fit
  press($('hFlip'),l.flip)
  for(const k of ['Zoom','Opacity']){
    const v=l[k.toLowerCase()]
    $('h'+k).value=v
    $('h'+k+'N').textContent=v+'%'
  }
  $('hX').value=l.x
  $('hY').value=l.y
}
const bindings={[pet?'characterName':'hName']:'name',hZh:'nameZh',hDesc:'description',...(pet?{}:{hRooms:'rooms',hFloors:'floors'})}
function editField(input,set){
  let started=false
  input.oninput=()=>{
    if(!started)checkpoint()
    started=true
    set(input.value)
    change()
  }
  input.onchange=input.onblur=()=>{started=false}
}
for(const [id,k] of Object.entries(bindings))editField($(id),value=>{d[k]=value})
function traitFields(){
  $('hTraits').replaceChildren(...d.attrs.map((t,i)=>{
    const row=node('div'),name=node('input'),value=node('input'),kind=node('select'),remove=node('button','×')
    row.className='hTrait'
    name.maxLength=48;name.placeholder='Trait'
    value.maxLength=160;value.placeholder='Value'
    name.value=t.trait_type
    value.value=t.value
    kind.add(new Option('Text','text'))
    kind.add(new Option('Number','number'))
    kind.value=t.numeric||typeof t.value==='number'?'number':'text'
    kind.onchange=()=>{checkpoint();t.numeric=kind.value==='number';t.value=value.value;change()}
    editField(name,v=>{t.trait_type=v})
    editField(value,v=>{t.value=v;t.numeric=kind.value==='number'})
    remove.onclick=()=>{checkpoint();d.attrs.splice(i,1);change();traitFields()}
    for(const [el,label] of [[name,'Trait'],[value,'Value'],[kind,'Type'],[remove,'Remove trait']])el.setAttribute('aria-label',label+' '+(i+1))
    if(pet&&t.trait_type==='Species')for(const field of [name,value,kind,remove])field.disabled=true
    row.append(name,value,kind,remove)
    return row
  }))
}
$('hTrait').onclick=()=>{
  checkpoint()
  d.attrs.push({trait_type:'',value:''})
  change();traitFields()
  $('hTraits').lastElementChild.firstElementChild.focus()
}
for(const field of ['Zoom','Opacity']){
  const input=$('h'+field)
  editField(input,value=>{
    selected()[field.toLowerCase()]=Number(value)
    $('h'+field+'N').textContent=value+'%'
    draw()
  })
}
for(const axis of ['X','Y']){
  const input=$('h'+axis)
  input.onchange=()=>{
    checkpoint()
    selected()[axis.toLowerCase()]=Math.round(clamp(Number(input.value)||0,-size,size))
    change();controls();draw()
  }
}
function modify(edit,reload=false){
  checkpoint();edit(selected());change();rows();controls()
  if(reload)loadImages()
  else draw()
}
$('hFit').onchange=e=>modify(l=>l.fit=e.target.value)
$('hFlip').onclick=()=>modify(l=>l.flip=!l.flip)
$('hReset').onclick=()=>modify(l=>Object.assign(l,layer(l.id,l.name)))
$('hRemove').onclick=()=>modify(l=>{
  if(l.id==='source')return
  layers().splice(layers().indexOf(l),1)
  delete d.art[l.id]
  active=layers().at(-1).id
},true)
for(const [id,delta] of [['hUp',1],['hDown',-1]])$(id).onclick=()=>modify(l=>{
  const a=layers(),i=a.indexOf(l)
  if(a[i+delta])[a[i],a[i+delta]]=[a[i+delta],a[i]]
})
function palette(){
  const color=d.composition.background
  if(pet){
    $('hBase').textContent=live.standard+' · Genesis #'+live.id+' · Punk Blue '+petBackground.toUpperCase()
    return
  }
  $('hColor').value=color
  $('hHex').textContent=color.toUpperCase()
  const fixed=live.standard==='ERC-721'&&live.id>=0&&live.id<3
  $('hBase').textContent=live.standard+' · Genesis #'+live.id+
    (fixed?' · Max supply '+[24,12,3][live.id]:'')+' · Background '+color.toUpperCase()
  if(fixed)$('hBase').nextElementSibling.textContent='Each house fits one equipped farm. Room and floor counts are fixed by design. Players can swap houses.'
  for(const b of $('hColors').children)press(b,b.title===color)
}
if(!pet){
  for(const color of ['#24304a','#293f42','#586a51','#8f5447','#a87c50','#d9be8f']){
    const b=node('button')
    b.title=color;b.style.background=color
    b.setAttribute('aria-label','Set backdrop '+color)
    b.onclick=()=>{checkpoint();d.composition.background=color;change();palette();draw()}
    $('hColors').append(b)
  }
  editField($('hColor'),color=>{d.composition.background=color;palette();draw()})
}
$('hGuide').onclick=()=>{const grid=$('hGrid');grid.hidden=!grid.hidden;press($('hGuide'),!grid.hidden)}
$('hCompare').onclick=()=>preview(!compare)
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||compare||loading||broken||drag)return
  const l=selected()
  if(!l.visible){status('Show the selected layer to move it.');return}
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:l.x,dy:l.y,scale:size/canvas.getBoundingClientRect().width,l}
}
canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const {x,y,dx,dy,scale,l}=drag
  if(!drag.started){
    if(Math.hypot(e.clientX-x,e.clientY-y)<2)return
    checkpoint();drag.started=true;change()
  }
  l.x=clamp(Math.round(dx+(e.clientX-x)*scale),-size,size)
  l.y=clamp(Math.round(dy+(e.clientY-y)*scale),-size,size)
  controls();draw()
}
canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(e.pointerId===drag?.id)drag=null}
canvas.onkeydown=e=>{
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(!dir||compare)return
  e.preventDefault()
  if(!e.repeat)checkpoint()
  const l=selected(),inc=e.shiftKey?10:1
  l.x=clamp(l.x+inc*dir[0],-size,size)
  l.y=clamp(l.y+inc*dir[1],-size,size)
  change();controls();draw()
}
let mode
for(const [id,op] of [['hSwap','replace'],['hAdd','insert']])$(id).onclick=()=>{
  mode=op
  $('hFile').value=''
  $('hFile').click()
}
$('hFile').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  lock(true)
  try{
    if(!['image/png','image/webp'].includes(file.type))throw Error('Choose a PNG or WebP image.')
    if(file.size>10*1024*1024)throw Error('Choose an image under 10 MB.')
    const src=await new Promise((resolve,reject)=>{
      const r=new FileReader()
      r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error)
      r.readAsDataURL(file)
    })
    const image=await decode(src)
    if(pet&&/^(front|side|back)-(idle|walk)$/.test(mode)){
      if(image.naturalWidth!==8*image.naturalHeight)throw Error('Use a horizontal strip of eight square frames.')
      checkpoint();d.art[mode]=src;change();spriteButtons()
      return
    }
    if(pet&&['front','side','back'].includes(mode)){
      checkpoint();d.art[mode]=src
      for(const a of ['idle','walk'])delete d.art[mode+'-'+a]
      change();spriteButtons()
      status('Still view replaced. Add Idle and Walk strips under Motion or undo to restore both.')
      return
    }
    modify(l=>{
      const name=file.name.slice(0,64)
      if(mode==='replace'){
        d.art[l.id]=src;l.name=name;l.visible=true
      }else{
        active='part_'+crypto.getRandomValues(new Uint32Array(2)).join('_')
        d.art[active]=src
        layers().push(layer(active,name))
      }
    },true)
    $('hLayers').scrollTop=0
  }catch(err){status(err.message,true)}
  finally{lock(false)}
}
const png=()=>canvas.toDataURL('image/png')
function download(url,filename){
  const a=node('a')
  a.download=filename
  a.href=url
  a.click()
}
$('hPng').onclick=()=>download(png(),'BlockShire-'+slug+'-'+live.id+'.png')
function warnConflict(){
  conflict=true
  state()
  status('A newer draft or final exists. Save a copy before reloading. ',true)
  const keep=node('button','Export copy'),reset=node('button','Reload latest')
  keep.onclick=()=>download('data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({key,base,design:d})),slug+'-'+ live.id+'-draft.json')
  reset.onclick=()=>{
    if(!confirm('Replace this working copy with the newest version?'))return
    if(bs.read('draft',key)?.baseRevision!==undefined&&bs.read('draft',key).baseRevision!==bs.get(key).revision){
      choose(key)
      base=live.revision;conflict=false;dirty=true;state()
      status('Older draft loaded over the latest revision. Compare before finalizing.')
    }else choose(key)
  }
  $('hMessage').append(keep,' · ',reset)
}
async function save(){
  if(busy||conflict)return false
  if(!dirty&&!studying)return true
  if(bs.get(key).revision!==base||bs.version('draft',key)!==seq){warnConflict();return false}
  lock(true)
  try{
    const saved={name:d.name,baseRevision:base,design:d,updatedAt:Date.now()}
    await bs.save('draft',saved,key,seq)
    seq++
    dirty=false;hasDraft=true;studying=false
    status(pet?'Draft saved. Finalize to sync your changes to Editor.':'Draft saved. Editor still uses v'+live.revision+'.')
    return true
  }catch(e){
    if(e.status===409)warnConflict()
    else status(e.message||'Unable to save this draft.',true)
    return false
  }finally{lock(false)}
}
$('hSave').onclick=save
// Keep the explicit draft when changing tools without finalizing it.
$('studioType').addEventListener('change',async event=>{
  if(!dirty||busy||event.target.value===collection)return
  event.stopImmediatePropagation()
  const to=event.target.value
  event.target.value=collection
  if(await save()){
    event.target.value=to
    event.target.onchange()
  }
},true)
$('hFinalize').onclick=()=>{
  if(busy||loading||broken||conflict)return
  if(!visibleArt){status('Move a visible layer onto the canvas.',true);return}
  if(bs.get(key).revision!==base||bs.version('draft',key)!==seq)return warnConflict()
  try{
    if(pet&&d.attrs.some(t=>governed(t.trait_type)))throw Error('Encounter rules are read only. Change them in Dashboard.')
    validate(d,bs)
    const photo=png()
    staged=packageDesign(live,d,photo,bs)
    $('hBefore').src=live.image
    $('hAfter').src=photo
    $('hNext').textContent=staged.name
    $('hConfirmTitle').textContent='Finalize '+slug+' #'+live.id+' · v'+(base+1)+'?'
    confirmBox.showModal()
  }catch(e){editTab(false);status(e.message,true)}
}
$('hCancel').onclick=()=>confirmBox.close()
$('hCommit').onclick=async()=>{
  if(busy||!staged||!confirmBox.open||conflict)return
  confirmBox.close()
  lock(true)
  try{
    const final=await bs.finalize(staged,base,seq)
    choose(key)
    status('Saved v'+final.revision+' to Library. Dashboard and Editor updated.')
  }catch(e){
    if(e.status===409)warnConflict()
    else status(e.message||'Could not save to this browser.',true)
  }finally{staged=null;lock(false)}
}
function showLibrary(id,rev){
  const history=bs.history(id)
  shown=history.find(a=>a.revision===rev)||history[0]
  $('shelfTitle').textContent='Genesis · '+(pet?'Pets':'Houses')
  $('shelfCount').textContent=designs.length+' designs'
  $('shelf').replaceChildren(...designs.map(k=>{
    const a=bs.get(k),b=node('button','#'+a.id+' '+a.name)
    b.className='metal hasArt'
    press(b,k===id)
    b.onclick=()=>showLibrary(k)
    return b
  }))
  $('libraryArt').src=shown.image
  $('artKey').textContent='Genesis #'+shown.id+' · '+shown.standard
  $('artName').textContent=shown.name
  const picker=$('revisionNo')
  picker.replaceChildren(...history.map((a,i)=>new Option('Revision '+a.revision+(i===0?' · current':''),a.revision)))
  picker.value=String(shown.revision)
  picker.onchange=()=>showLibrary(id,Number(picker.value))
  const dl=$('attributes')
  dl.replaceChildren()
  libraryRules?.(shown)
  for(const {trait_type,value} of bs.designTraits(shown)){
    if(governed(trait_type))continue
    const dd=node('dd',String(value))
    if(trait_type==='Background Color'&&/^#[0-9a-f]{6}$/i.test(value)){
      dd.className='bgValue';dd.style.setProperty('--tint',value)
    }
    dl.append(node('dt',trait_type),dd)
  }
  effects(id,dl,$('linkedAdmin'),$('talentInfo'))
  tools(id,$('linkedEditor'))
  const stem=slug+'-'+ shown.id+'-v'+shown.revision
  $('getPortrait').href=shown.image
  $('getPortrait').download=stem+(/webp/i.test(shown.image.slice(0,96))?'.webp':'.png')
  $('getMetadata').href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(shown.metadata,null,2))
  $('getMetadata').download=stem+'.json'
  $('libraryNotice').hidden=false
  $('libraryNotice').textContent=pet?'Scout settings follow the current Dashboard preview. Metadata JSON keeps the selected artwork revision.':'Scene layouts stay in Editor. Talent values always reflect the current Dashboard plan.'
  if(!library.open)library.showModal()
}
$('library').onclick=()=>showLibrary(key)
$('loadAsset').onclick=async()=>{
  const a=shown
  const current=bs.get(a.key)
  if(!studying&&current.revision===a.revision&&a.key===key&&!dirty&&!hasDraft){library.close();return}
  if((dirty&&key!==a.key)&&!await save()){library.close();return}
  if(((key===a.key&&dirty)||bs.read('draft',a.key))&&!confirm('Load this revision as your working copy? The saved draft will be kept until you save or finalize.'))return
  library.close()
  choose(a.key)
  if(!studying&&!dirty&&!hasDraft&&current.revision===a.revision)return
  checkpoint()
  base=current.revision
  conflict=false
  studying=false;d=openDesign(a,bs);active=layers().at(-1).id
  change();fill()
  status('Loaded revision '+a.revision+'. Save a draft or finalize to keep it.')
}
guide?.subscribeRules(topic=>{
  if(topic!=='rules')return
  if(live)editorRules(live)
  if(shown&&library.open)libraryRules(shown)
})
bs.on(event=>{
  if(event.topic==='admin'||event.topic==='editor'){refreshLinks();return}
  if(!event.remote||!designs.includes(event.key))return
  if(event.topic==='final'){
    switcher()
    if(library.open&&shown.key===event.key)showLibrary(shown.key)
  }
  if(event.key!==key||busy)return
  if(dirty||confirmBox.open||conflict){
    if(confirmBox.open)confirmBox.close()
    warnConflict()
  }else choose(key)
})
addEventListener('beforeunload',e=>{
  if(dirty||busy){e.preventDefault();e.returnValue=''}
})
if(pet){
  const {petStage}=await import('./pet-stage.mjs?v=studio8')
  stage=petStage({designs,get:k=>bs.get(k),library:()=>showLibrary(key),
    choose:async k=>{if(!busy&&(!dirty||await save()))choose(k)}
  })
  motionRefresh=motion.motionPanel({stage,edit:editTab,swap:clip=>{mode=clip;$('hFile').value='';$('hFile').click()},
    upgrade:(source,updated)=>{
      if(d.art!==source)return
      d.art=updated
      studying=true
      state()
    },
    restore:()=>{checkpoint();applyStudy();change();fill()},download,report:status})
  editTab('motion')
}
choose(designs.includes(bs.selected)?bs.selected:designs[0])
main.hidden=false
if(href.searchParams.get('library')==='1')showLibrary(key,Number(href.searchParams.get('revision')))
