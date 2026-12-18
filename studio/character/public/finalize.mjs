import {describe,normalize,fresh,voidPreset,drakariPreset,lunariPreset,flugelPreset,vampirePreset,dwarfPreset,maridianPreset,wildkinPreset,floralisPreset,nivaraPreset} from './model.mjs'
import {portrait} from './snapshot.mjs'
import {generations,editionFor,tokenFor,draftKey,cleanName,backgroundOf} from './generations.mjs'
import {drawFixed} from './fixed-background.mjs'
import {createBackground} from './background.mjs'
import {designTraits,metadataFor} from './traits.mjs'
const $=id=>document.getElementById(id)
const endpoint='/api/genesis'
const urlFor=(r,file,download=false)=>endpoint+'?'+new URLSearchParams({
 generation:r.generation,id:r.id,revision:r.revision,file,...(download?{download:1}:{})
})
async function request(generation,body){
 const response=await fetch(endpoint+'?generation='+generation,{
   cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(20000),
   ...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Studio-Action':'finalize'},
     body:JSON.stringify(body)}:{})
 })
 const data=await response.json()
 if(!response.ok||!(body?data.look:Array.isArray(data.looks))){
   throw Object.assign(new Error(data.error||'Could not sync the library.'),{status:response.status})
 }
 return data
}
function showPortrait(target,token,t,backgroundColor){
 const canvas=$(target)
 if(token.fixed)return drawFixed(canvas,token.id,backgroundColor)
 const art=portrait(t,backgroundColor)
 canvas.width=canvas.height=art.size
 const c=canvas.getContext('2d')
 art.pixels.forEach((col,i)=>{
   c.fillStyle=col
   c.fillRect(i%art.size,Math.floor(i/art.size),1,1)
 })
}
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
// An unchanged race code can have a new drawing. Legacy portraits stay
// available in the revision list until and after the author saves a new look.
const oldVoid=r=>r?.components?.race?.code==='RACE-13'&&!r.components.gender
const oldFixed=r=>oldVoid(r)||(r?.fixed&&!(r.catalogVersion>=12))
const earlierArt=r=>oldFixed(r)||(r.components.race?.code==='RACE-02'&&r.catalogVersion<11)||
 (r.components.race?.code==='RACE-04'&&r.catalogVersion<19)||
 (r.components.race?.code==='RACE-07'&&r.catalogVersion<25)
const mismatch=(slot,look)=>slot.code!==look.components.race.code
const reminder=(slot,look)=>slot.race+' is assigned to this ID. This Studio design uses '+look.components.race.name+' for its art and traits.'
const titleOf=(e,t)=>e.label+' #'+t.id
// Only use an edition preset for a blank slot. Saved designs and drafts win.
const newLook=token=>token?.code==='RACE-12'?nivaraPreset():
 token?.code==='RACE-10'?floralisPreset():
 token?.code==='RACE-09'?wildkinPreset():
 token?.code==='RACE-08'?maridianPreset():
 token?.code==='RACE-07'?dwarfPreset():
 token?.code==='RACE-06'?vampirePreset():
 token?.code==='RACE-05'?flugelPreset():
 token?.code==='RACE-04'?lunariPreset():
 token?.code==='RACE-03'?drakariPreset():
 token?.code==='RACE-13'?voidPreset():token?.code==='RACE-02'
 ?{...fresh(1),race:1,hair:2,dye:5,iris:3,outfit:4}
 :{...fresh(0),outfit:3}

export function connectFinal({current,notify,load,legacy,study}){
 const generation=$('generation'),tokenId=$('tokenId'),name=$('characterName')
 const button=$('finalize'),dialog=$('revision'),library=$('assets')
 const params=new URLSearchParams(location.search)
 const initial=normalize(current()),drafts=new Map()
 let edition=editionFor(Number(params.get('generation')))||generations[0]
 let token=tokenFor(edition.id,Number(params.get('token')))||edition.tokens[0]
 let all=[],pending=false,opened=false,dirty=false,epoch=0,synced=false
 let candidate,shown,inspected,linkedSlot
 const background=createBackground(()=>sync(true))
 for(const e of generations)generation.add(new Option(e.label,e.id))
 generation.value=edition.id
 const records=id=>all.filter(x=>x.id===id)
 const latest=()=>records(token.id)[0]
 const idString=()=>draftKey(edition.id,token.id)
 const recipe=()=>token.fixed?{race:{code:token.code,name:token.race}}:describe(current())
 const draft=()=>({id:token.id,generation:edition.id,name:name.value,backgroundColor:background.value,components:recipe()})
 const matches=r=>!!r&&!earlierArt(r)&&cleanName(name.value)===(r.name||'')&&background.value===backgroundOf(token,r)&&equal(recipe(),r.components)
 function remember(){
   linkedSlot=null
   dirty=true
   const d=draft(),k=idString()
   drafts.set(k,d)
   try{localStorage.setItem(k,JSON.stringify(d))}
   catch{notify('Draft available in this tab only')}
 }
 function sync(save=false){
   if(!opened)return
   if(save)remember()
   const r=latest(),done=matches(r)
   button.disabled=pending||done&&!!r?.name
   button.classList.toggle('saved',button.disabled&&!pending)
   button.title=done&&r.name?'Saved in the library':'Finalize '+titleOf(edition,token)
   $('finalLabel').textContent=pending?'Saving…':done&&r.name?'Finalized':'Finalize'
   $('badge').textContent=done?(token.fixed&&!r.name?'Fixed':'Saved'):token.fixed&&!r?'Fixed':'Draft'
   $('badge').classList.toggle('final',done)
   $('planned').hidden=token.fixed||token.code===recipe().race.code
   $('planned').textContent=token.race+' slot'
   showPortrait('miniArt',token,current(),background.value)
   if(token.fixed)drawFixed($('sealedArt'),token.id,background.value)
 }
 function fillTokens(){
   tokenId.replaceChildren(...edition.tokens.map(t=>new Option('#'+t.id+(records(t.id)[0]?.name?' ✓':''),t.id)))
   tokenId.value=token.id
 }
 function apply(d,save=false){
   name.value=d.name||''
   name.removeAttribute('aria-invalid')
   background.set(token,backgroundOf(token,d))
   load(token.fixed?newLook():oldVoid(d)?voidPreset():normalize(d.components),token)
   if(save){remember();sync()}
 }
 function activate(first=false){
   tokenId.value=token.id
   const key=idString()
   const local=drafts.get(key)||read(key)
   dirty=false
   opened=true
   const linked=first&&study&&!token.fixed
   const saved=latest()
   // A preset URL only supplies appearance. If the stored identity arrives
   // asynchronously, keep its name and background until the user edits.
   linkedSlot=linked&&!local&&!saved?key:null
   const oldDraft=token.id===0&&edition.id===1&&legacy
   const selection=linked?initial:oldDraft?legacy:first&&!token.id?initial:newLook(token)
   const d=linked?{name:local?.name||saved?.name,backgroundColor:backgroundOf(token,local||saved),components:selection}:
      local||saved||{components:selection}
   if(local||linked)dirty=true
   apply(d)
 }
 function reflect(){
   const u=new URL(location.href)
   for(const k of ['study','mode','gender','library'])u.searchParams.delete(k)
   u.searchParams.set('generation',edition.id)
   u.searchParams.set('token',token.id)
   history.replaceState(null,'',u)
 }
 async function refreshLibrary(){
   const n=++epoch,g=edition.id
   try{
     const result=await request(g)
     if(n!==epoch||g!==edition.id)return
     all=result.looks
     synced=true
     fillTokens()
     if(linkedSlot===idString()&&latest()){
       linkedSlot=null
       apply({...latest(),components:current()})
     }else if(!dirty&&latest())apply(latest())
     sync()
     if(library.open)display(inspected.id,shown?.revision||'draft')
   }catch(e){
     if(n===epoch)synced=false
     throw e
   }
 }
 function choose(t){
   if(pending)return
   token=t
   activate()
   reflect()
 }
 generation.onchange=()=>{
   if(pending)return
   edition=editionFor(Number(generation.value))
   all=[];synced=false;token=edition.tokens[0]
   fillTokens();choose(token)
   refreshLibrary().catch(()=>notify('Library unavailable. Drafts stay on this device.'))
 }
 tokenId.onchange=()=>choose(tokenFor(edition.id,Number(tokenId.value)))
 name.addEventListener('input',()=>{name.removeAttribute('aria-invalid');sync(true)})
 name.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)button.click()})
 function busy(value){
   pending=value
   $('bgControls').disabled=value
   for(const el of [generation,tokenId,name,$('library'),$('portraitCard')])el.disabled=value
   sync()
 }
 function review(r){
   $('revTitle').textContent='Finalize '+titleOf(edition,token)+'?'
   $('oldFigure').hidden=!r
   $('useSaved').hidden=!r||oldFixed(r)
   if(r){
     $('finalSprite').src=urlFor(r,'portrait')
     $('pastName').textContent=r.name||'Saved artwork'
   }
   showPortrait('draftSprite',token,candidate.components,candidate.backgroundColor)
   $('draftName').textContent=candidate.name
   $('confirmText').textContent=[
     mismatch(token,candidate)?reminder(token,candidate):'',
     r?'The previous revision will stay in your library.':'This saves the portrait, traits and motion files in your library.'
   ].filter(Boolean).join(' ')
   dialog.showModal()
 }
 async function save(){
   if(pending)return
   if(!cleanName(name.value)){
     name.setAttribute('aria-invalid','true')
     name.focus();notify('Enter a character name first.');return
   }
   candidate={...draft(),name:cleanName(name.value)}
   dirty=true
   busy(true)
   try{
     if(!synced)await refreshLibrary()
     const r=latest()
     if(matches(r)){notify('Already finalized');return}
     candidate.baseRevision=r?.revision??0
     review(r)
   }catch(e){
     notify(e.status?e.message:'Could not sync. Please try again.')
   }finally{busy(false)}
 }
 button.onclick=save
 $('useSaved').onclick=()=>{dialog.close();apply(latest(),true);notify('Saved design loaded')}
 $('updateFinal').onclick=async()=>{
   if(pending||!dialog.open)return
   dialog.close()
   busy(true)
   try{
     const {look}=await request(edition.id,{...candidate,acceptedBase:mismatch(token,candidate)})
     all.unshift(look)
     if(equal(recipe(),candidate.components))name.value=look.name
     remember();fillTokens()
     notify(titleOf(edition,token)+' saved to Library')
   }catch(e){
     synced=false
     if(e.status===409)await refreshLibrary().catch(()=>{})
     notify(e.status?e.message:'Could not confirm the save. Please retry.')
   }finally{busy(false)}
 }
 function display(id,version){
   inspected=tokenFor(edition.id,id)
   const list=records(id),live=id===token.id
   const stored=drafts.get(draftKey(edition.id,id))||read(draftKey(edition.id,id))
   let local=live?draft():stored||(oldFixed(list[0])?{
     id,name:list[0].name,components:list[0].components,backgroundColor:backgroundOf(inspected,list[0])
   }:null)
   if(inspected.code==='RACE-13'&&oldVoid(local))local={...local,components:describe(voidPreset())}
   const canDraft=local&&(!list.length||earlierArt(list[0])||!equal(local.components,list[0].components)||local.name!==list[0].name||backgroundOf(inspected,local)!==backgroundOf(inspected,list[0]))
   const preferDraft=version==='draft'||(version===undefined&&oldFixed(list[0]))
   shown=preferDraft&&canDraft?local:list.find(x=>x.revision===version)||list[0]||local
   if(!shown&&inspected.fixed)shown={id,name:'',components:{race:{name:inspected.race,code:inspected.code}}}
   if(!shown&&inspected.code==='RACE-13')shown={id,name:'',components:describe(voidPreset())}
   const saved=!!shown?.revision
   $('shelfTitle').textContent=edition.label
   $('shelfCount').textContent=synced?new Set(all.filter(x=>!x.fixed||x.name).map(r=>r.id)).size+' finalized · '+edition.tokens.length+' tokens':'Local preview'
   $('shelf').replaceChildren(...edition.tokens.map(t=>{
     const b=document.createElement('button')
     const prior=records(t.id)[0]
     b.type='button';b.textContent='#'+t.id
     b.title=prior?.name||t.race
     b.setAttribute('aria-pressed',String(t.id===id))
     b.className='metal'+(prior?' hasArt':'')
     b.onclick=()=>display(t.id)
     return b
   }))
   $('artKey').textContent=titleOf(edition,inspected)
   $('artName').textContent=shown?.name||(inspected.fixed?inspected.race:saved?'Unnamed':shown?'Draft':'Empty slot')
   $('libraryArt').hidden=!saved
   $('draftArt').hidden=saved||!shown
   if(saved)$('libraryArt').src=urlFor(shown,'portrait')
   else if(shown)showPortrait('draftArt',inspected,shown.components,backgroundOf(inspected,shown))
   else $('libraryArt').removeAttribute('src')
   const select=$('revisionNo')
   const choices=list.map(x=>new Option((x.fixed&&!x.name?'Original artwork':'Revision '+x.revision)+(x.savedAt?' · '+new Date(x.savedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):''),x.revision))
   if(canDraft)choices.unshift(new Option('Current draft','draft'))
   select.replaceChildren(...choices)
   select.value=saved?shown.revision:'draft'
   $('revisionPicker').hidden=!choices.length
   $('attributes').replaceChildren()
   const traits=shown?[...(shown.traits||designTraits(shown.components))]:[]
   if(shown&&!traits.some(t=>t.trait_type==='Background Color')){
     traits.unshift({trait_type:'Background Color',value:backgroundOf(inspected,shown)})
   }
   for(const item of traits){
     if(['Generation','Generation ID','Design ID','Category','Variant'].includes(item.trait_type))continue
     const k=document.createElement('dt'),v=document.createElement('dd')
     k.textContent=item.trait_type;v.textContent=item.value
     if(item.trait_type==='Background Color'){
       v.className='bgValue'
       v.style.setProperty('--tint',backgroundOf(inspected,shown))
     }
     $('attributes').append(k,v)
   }
   const status=$('libraryNotice')
   status.textContent=!synced?'Library offline. Close and reopen to retry.':!shown?'No finalized design for this token yet.':
     oldFixed(shown)?'This archived design is preserved. Open it to use its name and background with the current artwork.':
     mismatch(inspected,shown)?reminder(inspected,shown):inspected.fixed?'You can edit the name and background.':''
   status.hidden=!status.textContent
   $('assetDownloads').hidden=!saved
   for(const [link,file] of [['getPortrait','portrait'],['getMetadata','metadata'],['getSheet','sheet'],['getBundle','bundle']]){
     if(saved)$(link).href=urlFor(shown,file,true)
     else $(link).removeAttribute('href')
   }
   $('loadAsset').textContent=oldFixed(shown)?'Use name and background':saved?'Load in Studio':'Open in Studio'
 }
 $('revisionNo').onchange=e=>display(inspected.id,Number(e.target.value)||'draft')
 $('loadAsset').onclick=()=>{
   library.close()
   choose(inspected)
   if(shown)apply(shown,true)
 }
 function openLibrary(preview=false){
   if(pending)return
   display(token.id,preview?'draft':undefined)
   library.showModal()
   library.scrollTop=0
   refreshLibrary().catch(()=>display(inspected.id,shown?.revision))
 }
 $('portraitCard').onclick=()=>openLibrary(true)
 $('library').onclick=()=>openLibrary()
 fillTokens()
 queueMicrotask(()=>{
   activate(true)
   refreshLibrary().catch(()=>{}).finally(()=>{
     if(params.get('library')==='1'&&!document.querySelector('dialog[open]'))openLibrary()
   })
 })
 sync.exportIdentity=()=>{
   const d=draft(),meta=metadataFor(edition,token,{...d,name:cleanName(d.name)})
   return {name:meta.name,tokenId:token.id,generation:edition.id,generationLabel:edition.label,
     backgroundColor:meta.backgroundColor,background_color:meta.background_color,
     attributes:meta.attributes,revision:matches(latest())?latest().revision:null}
 }
 return sync
}
