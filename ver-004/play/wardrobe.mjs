// Keep local choices apart from both the owned inventory and the hero used in
// the world. Only one validated look is passed to the game's save callback.
import {applyLook,initialLook,paintLook,paintItem,outfits,headwear,hairStyles,hairColors,eyeColors,raceNames} from './wardrobe-art.mjs?v=2a29bcac484d7862'

const gear={outfit:{label:'Outfit',bind:'bindOutfit',items:outfits},
  headwear:{label:'Headwear',bind:'bindHeadwear',items:headwear}}
const fields=['outfit','headwear','bindOutfit','bindHeadwear','hair','dye','iris']
const fixed=c=>Number(c.hero)===10
const hex=value=>'#'+value.toString(16).padStart(6,'0').toUpperCase()
const has=(items,id)=>items.some(i=>i.id===id)
const nameOf=(items,id)=>items.find(i=>i.id===id)?.name??'NULL'
const key=(slot,id)=>slot==='headwear'?100+id:id

export function wardrobeDraft(character){
  const defaults=initialLook(Number(character.hero))
  const draft={}
  for(const field of fields){
    const value=character[field]??defaults[field]
    draft[field]=field.startsWith('bind')?!!value:Number(value)
  }
  if(fixed(character))draft.hair=draft.dye=draft.iris=0
  if(!draft.outfit)draft.bindOutfit=false
  if(!draft.headwear)draft.bindHeadwear=false
  return draft
}

// Inventory includes copies worn by every character, even when bound. A
// different draft cannot free anything until its own change has been saved.
export function wardrobeStock(inventory,characters,character,slot,id){
  if(!Object.hasOwn(gear,slot)||!has(gear[slot].items,id)||!id)return {owned:0n,available:0n}
  let owned=0n
  try{owned=BigInt(inventory?.[key(slot,id)]??0)}catch{}
  if(owned<0n)owned=0n
  const occupied=BigInt(characters.filter(c=>String(c.id)!==String(character.id)&&Number(c[slot])===id).length)
  return {owned,available:owned>occupied?owned-occupied:0n}
}

export function canWear(inventory,characters,character,look){
  if(!characters.some(c=>String(c.id)===String(character.id)))return false
  for(const [slot,{bind}] of Object.entries(gear)){
    if(typeof look[bind]!=='boolean')return false
    if(look[slot]===0){if(look[bind])return false}
    else if(!wardrobeStock(inventory,characters,character,slot,look[slot]).available)return false
  }
  return fixed(character)?look.hair===0&&look.dye===0&&look.iris===0:
    has(hairStyles,look.hair)&&has(eyeColors,look.iris)&&
      Number.isInteger(look.dye)&&look.dye>=0&&look.dye<=0xffffff
}

// One disposable set of samples in addition to each character's starter
// equipment. Nothing is written to the Editor, local storage or the wallet.
export function practiceWardrobe(source){
  const saved=new Map(),inventory={}
  const characters=(name=()=>null)=>source.rows.flatMap(row=>{
    const id=Number(row.id)
    if(row.collection!=='GenesisCharacters'||!Number.isInteger(id)||!raceNames[id])return []
    return [{id,hero:id,name:name(id)||row.name,...(saved.get(id)??initialLook(id))}]
  })
  for(const {id} of outfits)inventory[id]=1
  for(const {id} of headwear)inventory[100+id]=1
  for(const c of characters()){
    if(c.outfit)inventory[c.outfit]++
    if(c.headwear)inventory[100+c.headwear]++
  }
  function render(looks){
    let result=source
    for(const [id,look] of looks)result=applyLook(result,id,look)
    return result
  }
  return {get inventory(){return Object.freeze({...inventory})},characters,
    acquire(id){
      if(!Object.hasOwn(inventory,id))throw Error('Not a wardrobe item.')
      inventory[id]++
    },
    look(hero){
      const look=saved.get(Number(hero))
      if(!look)return
      const {outfit,headwear,hair,dye,iris}=look
      return {outfit,headwear,hair,dye,iris}
    },
    save(id,look){
      const all=characters(),character=all.find(c=>c.id===id)
      if(!character||!canWear(inventory,all,character,look))throw new Error('Unavailable demo look.')
      const draft=wardrobeDraft({...look,hero:id})
      const result=render(new Map(saved).set(id,draft))
      saved.set(id,draft)
      return result
    },
    art(next){source=next;return render(saved)}
  }
}

function add(host,tag,cls,text){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!=null)el.textContent=text
  host.append(el)
  return el
}
function button(host,cls,text,run){
  const b=add(host,'button',cls,text)
  b.type='button'
  b.onclick=run
  return b
}
function named(el,label){
  el.setAttribute('aria-label',label)
  el.title=label
  return el
}
const pressed=(btn,yes)=>btn.setAttribute('aria-pressed',String(yes))
function group(host,cls,label){
  const el=add(host,'div',cls)
  el.setAttribute('role','group')
  el.setAttribute('aria-label',label)
  return el
}

export function renderWardrobe(host,{characters=[],selected,inventory,onSave,onBack,practice=false}){
  host.replaceChildren()
  if(!characters.length){
    add(host,'p','wd-nohero','Choose a character you own to open the dressing room.')
    button(host,'secondary','Back',onBack)
    return
  }
  let character=characters.find(c=>String(c.id)===String(selected))??characters[0]
  let original=wardrobeDraft(character),draft={...original}
  const drafts=new Map(),refresh=[]
  let tab='items',facing=0,phase=0,busy=false,timer
  let motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'Still':'Idle'
  const faces=['front','right','back','left']
  const room=add(host,'div','wd-room')
  const viewer=add(room,'div','wd-view')
  const bar=add(viewer,'div','wd-identity')
  const caption=c=>(c.name||'Character')+' · #'+String(c.id)
  if(characters.length>1){
    const picker=named(add(bar,'select','wd-selector'),'Character')
    for(const c of characters)add(picker,'option','',caption(c)).value=String(c.id)
    picker.value=String(character.id)
    picker.onchange=()=>{
      drafts.set(String(character.id),draft)
      character=characters.find(c=>String(c.id)===picker.value)
      draft=drafts.get(picker.value)??wardrobeDraft(character)
      original=wardrobeDraft(character)
      if(fixed(character))tab='items'
      phase=0
      rebuild()
    }
  }else add(bar,'strong','wd-name',caption(character))
  const species=add(bar,'span','wd-species')
  const stage=add(viewer,'div','wd-stage')
  for(const cls of ['wd-glints','wd-platform'])add(stage,'i',cls).setAttribute('aria-hidden','true')
  const sprite=add(stage,'canvas','wd-sprite')
  sprite.setAttribute('role','img')
  const rotate=group(stage,'wd-turn','Direction')
  const turn=n=>{facing=(facing+n+4)%4;phase=0;preview()}
  named(button(rotate,'wd-left','',()=>turn(-1)),'Turn left')
  const label=add(rotate,'span')
  named(button(rotate,'wd-right','',()=>turn(1)),'Turn right')
  const poses=group(viewer,'wd-poses','Animation')
  for(const action of ['Still','Idle','Walk'])button(poses,'',action,()=>{
    motion=action
    phase=0
    preview()
  })
  function paint(){
    paintLook(sprite,Number(character.hero),draft,faces[facing],phase,motion==='Walk')
    if(motion!=='Still')timer=setTimeout(()=>{
      if(!room.isConnected)return
      if(!document.hidden)phase=(phase+1)%(motion==='Idle'?(facing===2?2:9):8)
      paint()
    },motion==='Walk'?120:250)
  }
  function preview(){
    clearTimeout(timer)
    for(const btn of poses.children)pressed(btn,btn.textContent===motion)
    const face=faces[facing]
    label.textContent=face[0].toUpperCase()+face.slice(1)
    sprite.setAttribute('aria-label',caption(character)+' · '+face+' · '+motion)
    paint()
  }

  const side=add(room,'div','wd-side')
  const tabs=group(side,'wd-tabs','Customize')
  const items=button(tabs,'','My NFTs',()=>{tab='items';rebuild()})
  const styles=button(tabs,'','Appearance',()=>{tab='style';rebuild()})
  const choices=add(side,'div','wd-choices')
  const footer=add(room,'div','wd-footer')
  const status=add(footer,'div','wd-status')
  status.setAttribute('role','status')
  const actions=add(footer,'div','wd-actions')
  const reset=button(actions,'','Reset',()=>{draft={...original};update()})
  button(actions,'','Cancel',onBack)
  const save=button(actions,'wd-save',practice?'Save in practice':'Save on chain',submit)

  function changed(){return fields.some(key=>original[key]!==draft[key])}
  function valid(){return canWear(inventory,characters,character,draft)}
  async function submit(){
    if(busy||!room.isConnected||!changed()||!valid())return
    busy=true
    room.inert=true
    save.disabled=true
    status.textContent=practice?'Saving…':'Waiting for confirmation…'
    let failure=''
    try{
      if(await onSave(character,{...draft})===false)failure='Not saved. Your preview is still here.'
    }catch{failure='Could not save this look. Try again.'}
    finally{
      busy=false
      room.inert=false
      if(room.isConnected){
        if(!failure)original={...draft}
        update()
        status.textContent=failure||(practice?'Saved in practice.':'Saved on chain.')
      }
    }
  }
  function update(){
    for(const fn of refresh)fn()
    const dirty=changed(),available=valid()
    reset.disabled=!dirty
    save.disabled=busy||!dirty||!available
    status.textContent=!available?'An item is unavailable. Remove it before saving.':
      dirty?'Unsaved changes · '+(character.name||'#'+character.id):'Cosmetic only · No stat changes'
    preview()
  }
  function section(slot,title,list){
    const box=add(choices,'section','wd-section wd-'+slot)
    const head=add(box,'div','wd-heading')
    add(head,'span','wd-label',title)
    const selected=add(head,'strong')
    refresh.push(()=>{selected.textContent=slot==='dye'?hex(draft.dye):nameOf(list,draft[slot])})
    return {box,head}
  }
  function item(group,slot,id,label,select){
    const b=named(button(group,'wd-item','',select),label)
    refresh.push(()=>pressed(b,draft[slot]===id))
    if(id===0){
      add(b,'i','wd-empty').setAttribute('aria-hidden','true')
      add(b,'span','wd-none','None')
    }else{
      const canvas=add(b,'canvas')
      if(slot==='hair'){
        let color
        refresh.push(()=>{
          if(color===draft.dye)return
          color=draft.dye
          paintItem(canvas,slot,id,color)
        })
      }else paintItem(canvas,slot,id)
    }
    return b
  }
  function equipment(slot,{label,bind,items}){
    const {box,head}=section(slot,label,items)
    const link=button(head,'wd-link','',()=>{
      if(!draft[slot])return
      draft[bind]=!draft[bind]
      update()
    })
    const list=group(box,'wd-rack',label)
    const hint=add(box,'div','wd-caption')
    let count=0
    const pick=id=>{
      if(draft[slot]===id)return
      draft[slot]=id
      draft[bind]=id!==0&&id===original[slot]&&original[bind]
      update()
    }
    item(list,slot,0,'Remove '+label.toLowerCase(),()=>pick(0))
    for(const {id,name} of items){
      if(!id)continue
      const {owned,available}=wardrobeStock(inventory,characters,character,slot,id)
      if(!owned)continue
      count++
      const info=available?available+' available of '+owned+' owned':'All copies in use'
      const b=item(list,slot,id,name+' · '+info,()=>{if(available)pick(id)})
      b.disabled=!available
      const worn=add(b,'span','wd-worn','Worn')
      refresh.push(()=>{worn.hidden=id!==original[slot]})
      const mark=available?(owned>99n?'99+':'×'+owned):'In use'
      add(b,'span','wd-count',mark)
    }
    refresh.push(()=>{
      const bound=draft[bind]
      link.disabled=!draft[slot]
      link.textContent=bound?'Unbind':'Bind'
      link.dataset.bound=String(bound)
      named(link,link.textContent+' '+label.toLowerCase())
      hint.textContent=!draft[slot]?(count?'Nothing equipped.':'No '+label.toLowerCase()+' NFTs owned.'):
        bound?'Bound · Transfers with the character.':'Unbound · Stays in your wallet on transfer.'
    })
  }
  function hair(){
    const {box}=section('hair','Hairstyle',hairStyles)
    const rack=group(box,'wd-rack','Hairstyle')
    for(const {id,name} of hairStyles)item(rack,'hair',id,name,()=>{draft.hair=id;update()})
  }
  function palette(slot,title,colors){
    const {box,head}=section(slot,title,colors)
    if(slot==='dye'){
      const custom=add(head,'label','wd-custom','Custom')
      const picker=named(add(custom,'input'),'Custom hair color')
      picker.type='color'
      picker.oninput=()=>{draft.dye=Number.parseInt(picker.value.slice(1),16);update()}
      refresh.push(()=>{picker.value=hex(draft.dye).toLowerCase()})
    }
    const groupEl=group(box,'wd-tones',title)
    for(const {id,name,hex:shade} of colors){
      const btn=named(button(groupEl,'wd-swatch','',()=>{draft[slot]=id;update()}),name)
      btn.style.setProperty('--tone',shade)
      refresh.push(()=>pressed(btn,draft[slot]===id))
    }
  }
  function rebuild(){
    refresh.length=0
    choices.replaceChildren()
    species.textContent=raceNames[Number(character.hero)]+' · Fixed'
    styles.disabled=fixed(character)
    pressed(items,tab==='items')
    pressed(styles,tab==='style')
    if(tab==='items'){
      for(const [slot,info] of Object.entries(gear))equipment(slot,info)
      if(fixed(character))add(choices,'div','wd-caption','Automata have fixed hair and eye traits.')
    }else{
      hair()
      palette('dye','Hair color',hairColors)
      palette('iris','Eye color',eyeColors)
      add(choices,'div','wd-caption','No NFT required. Race traits stay fixed.')
    }
    update()
  }
  rebuild()
}
