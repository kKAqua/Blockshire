export const size=768
export const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
export const layer=(id,name,fit='contain')=>({id,name,fit,x:0,y:0,zoom:100,opacity:100,flip:false,visible:true})
export function openDesign(item,store){
  const current=store.get(item.key)
  const traits=store.designTraits(item)
  const pet=item.collection==='Wildlife'
  const attrs=traits.filter(t=>t.trait_type!=='Background Color'&&(pet||!['Rooms','Floors'].includes(t.trait_type)))
  const get=k=>traits.find(t=>t.trait_type===k)?.value??store.designTraits(current).find(t=>t.trait_type===k)?.value
  const composition=item.composition||{version:1,size,background:get('Background Color')||'#24304a',layers:[layer('source','Original art','contain')]}
  // Legacy drafts held a replacement .image. Only a layered record has a distinct source.
  const art={source:item.composition?item.assets?.source||item.image:item.image}
  if(pet){
    for(const view of ['front','side','back'])art[view]=item.assets?.[view]||current.assets[view]
    for(const face of ['front','side','back'])for(const action of ['idle','walk']){
      const k=face+'-'+action
      if(item.assets?.[k])art[k]=item.assets[k]
    }
    if(!item.composition){
      composition.layers[0].zoom=68
      composition.background=get('Background Color')||['#254842','#23435d','#3d3f68'][Math.floor((item.id-1)/5)]
    }
  }
  for(const l of composition.layers)if(l.id!=='source')art[l.id]=item.assets[l.id]
  return structuredClone({...(pet?{pet:true}:{}),name:item.name,nameZh:item.nameZh||item.name,description:item.metadata.description||'',
    rooms:get('Rooms'),floors:get('Floors'),attrs,composition,art})
}
function text(s,max,what){
  const v=String(s??'').trim()
  if(!v||v.length>max||/[\0-\x1f]/.test(v))throw Error('Check '+what+'.')
  return v
}
function whole(v,what){
  if(!/^[1-9]\d*$/.test(String(v))||!Number.isSafeInteger(Number(v)))throw Error('Enter a positive integer for '+what+'.')
  return Number(v)
}
export function validate(d,store){
  const name=text(d.name,48,'name'),nameZh=text(d.nameZh,48,'local name')
  if(d.pet&&/\p{Script=Han}/u.test(d.description))throw Error('Use an English pet description.')
  if(d.pet&&!['front','side','back'].every(k=>d.art[k]))throw Error('All three pet views are required.')
  const {layers,background}=d.composition
  if(!/^#[\da-f]{6}$/i.test(background))throw Error('Choose a valid background color.')
  if(!layers.some(l=>l.visible&&l.opacity>0))throw Error('Show a layer before finalizing.')
  if(!d.art.source||!layers.every(l=>d.art[l.id]))throw Error('A layer is missing.')
  const attrs=d.pet?[]:[{trait_type:'Rooms',value:whole(d.rooms,'Rooms')},{trait_type:'Floors',value:whole(d.floors,'Floors')}]
  attrs.push({trait_type:'Background Color',value:background})
  const names=new Set(attrs.map(t=>store.traitId(t.trait_type)))
  for(const row of d.attrs){
    const trait_type=text(row.trait_type,48,'attribute name'),key=store.traitId(trait_type)
    if(d.pet&&['gender','color','mutation','serialnumber','birthtick','talentvalue','potential'].includes(key.replace(/[^a-z]/g,'')))throw Error('This trait is assigned per pet at capture.')
    if(store.reserved(trait_type))throw Error('Identity and Dashboard fields are read only.')
    if(!key||names.has(key)||['constructor','prototype','proto'].includes(key))throw Error('Use a unique attribute name.')
    names.add(key)
    let value=text(row.value,160,trait_type)
    if(row.numeric||typeof row.value==='number'){
      if(!/^-?(?:\d+\.?\d*|\.\d+)$/.test(value)||!Number.isFinite(+value))throw Error('Enter a number for '+trait_type+'.')
      value=Number(value)
    }
    attrs.push({trait_type,value})
  }
  return {name,nameZh,attrs}
}
export function packageDesign(current,d,photo,store){
  const {name,nameZh,attrs}=validate(d,store)
  const attributes=[...store.seed(current.key).metadata.attributes.filter(t=>store.reserved(t.trait_type)&&!store.isTalent(t.trait_type)),...attrs]
  if(d.pet){
    const species=store.seed(current.key).name
    const trait=attributes.find(t=>t.trait_type==='Species')
    if(trait)trait.value=species
    else attributes.push({trait_type:'Species',value:species})
  }
  const metadata={...current.metadata,name,description:d.description.trim()||(d.pet?name+' is a BlockShire companion.':''),image:photo,attributes,
    background_color:d.composition.background.slice(1),studio:{version:1,revision:current.revision+1,width:size,height:size}}
  return {...current,name,nameZh,metadata,image:photo,assets:{...d.art},composition:structuredClone(d.composition)}
}
export function bounds(l,img){
  const w=img.naturalWidth,h=img.naturalHeight
  const scale=(l.fit==='cover'?Math.max:Math.min)(size/w,size/h)*l.zoom/100
  return {x:size/2+l.x,y:size/2+l.y,w:Math.max(1,Math.round(w*scale)),h:Math.max(1,Math.round(h*scale))}
}
export function render(canvas,composition,images){
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  c.fillStyle=composition.background
  c.fillRect(0,0,size,size)
  let visible=false
  for(const l of composition.layers){
    if(!l.visible||l.opacity<=0)continue
    const img=images.get(l.id)
    if(!img)continue
    const {x,y,w,h}=bounds(l,img)
    if(x+w/2<=0||x-w/2>=size||y+h/2<=0||y-h/2>=size)continue
    visible=true
    c.save()
    c.translate(x,y)
    if(l.flip)c.scale(-1,1)
    c.globalAlpha=l.opacity/100
    c.drawImage(img,-Math.round(w/2),-Math.round(h/2),w,h)
    c.restore()
  }
  return visible
}
