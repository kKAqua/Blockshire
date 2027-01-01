// Read-only bridge. Editor layouts and Studio artwork cannot supply game actions,
// collection IDs, loadouts, prices, conditions for rewards or transaction data.
import published from './design/published.mjs?v=d04b8ba9a86d74f4'
import wildlife from './design/wildlife.mjs?v=d04b8ba9a86d74f4'

const DB='blockshire:qa002:toolbox:v1'
const PROJECT='BlockShire.Editor.1'
const palette=new Set(['Background Color','Race','Gender','Skin Tone','Hairstyle','Hair Color','Hair Color Hex','Eyes','Mouth','Eye Color','Outfit','Headwear','Species','Origin','Climate','Rarity'])
const slots=['race','gender','skin','hair','dye','eyes','mouth','iris','outfit','hat']
const faces=['front','back','left','right']
const validKey=k=>typeof k==='string'&&/^[\w-]{1,80}$/.test(k)&&!Object.hasOwn(Object.prototype,k)&&k!=='prototype'
const list=a=>Array.isArray(a)?a:[]
const map=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{}
const cap=(v,base='',max=80)=>typeof v==='string'&&v.length<=max&&v.trim()&&!/[<>\x00-\x1f\u202A-\u202E\u2066-\u2069]|(?:javascript|data|https?):/i.test(v)?v.trim():base
const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:''
const limit=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(v,max)):fallback
const choice=(v,allowed,fallback)=>allowed.includes(v)?v:fallback
const visualTraits=a=>list(a?.metadata?.attributes).filter(t=>palette.has(t?.trait_type)&&cap(t.value)).map(t=>[t.trait_type,cap(t.value)])
const components=a=>{
  const out={},source=a?.metadata?.components||a?.recipe?.components
  for(const k of slots){
    const c=source?.[k]
    if(validKey(c?.code)&&cap(c.name))out[k]={code:c.code,name:cap(c.name),...(hex(c.hex)?{hex:c.hex}:{})}
  }
  return out
}
const byKey=new Map(published.catalog.map(a=>[a.key,a]))
// Crafted items are outside the historical draw catalog.
const beerKey='Farm/1/6100'
byKey.set(beerKey,{key:beerKey,id:6100,collection:'Farm',revision:1,assets:{},traits:[]})
const files=new Map(published.paths.map(p=>[published.files[p]||p,p]))
const absolute=p=>new URL('../../editor/art/'+p,import.meta.url).href
const defaults=Object.fromEntries(Array.from(files,([file,path])=>[path,absolute(file)]))
const raster=s=>typeof s==='string'&&s.length<=16*1024*1024&&/^data:image\/(?:png|webp|jpeg);base64,[a-zA-Z0-9+/]+={0,2}$/.test(s)
const studio=(a,v)=>'studio/'+a.key+'/'+v

function motion(m){
  if(!Array.isArray(m?.cell)||!Array.isArray(m?.anchor))return
  const [cw,ch]=m.cell,[x,y]=m.anchor,w=m.width,h=m.height
  if(![cw,ch,x,y,w,h].every(Number.isInteger)||cw<1||ch<1||cw>w||ch>h||w>4096||h>4096||x<0||x>cw||y<0||y>ch)return
  const clips={}
  for(const face of faces)for(const action of ['idle','walk']){
    const key=face+'-'+action,clip=m.clips?.[key],stops=[]
    if(!clip||!list(clip.stops).length||clip.stops.length>512)return
    let end=0
    for(const frame of clip.stops){
      const [u,v,t]=list(frame)
      if(![u,v].every(Number.isInteger)||u<0||v<0||u+cw>w||v+ch>h||!Number.isFinite(t)||t<=end)return
      stops.push([u,v,t])
      end=t
    }
    if(end!==clip.length)return
    clips[key]={distance:!!clip.distance,length:end,stops}
  }
  return {width:w,height:h,cell:[cw,ch],anchor:[x,y],clips}
}

function finalized(record){
  const base=byKey.get(record?.key),a=list(record?.value).at(-1)
  if(base&&record.topic==='final'&&record.id==='final:'+base.key&&a?.key===base.key&&a.id===base.id&&a.collection===base.collection&&
    a.generation===1&&Number.isSafeInteger(a.revision)&&a.revision>base.revision)return a
}

function install(art,cast,base,a){
  const hero=base.collection==='GenesisCharacters'?cast[base.id]:null
  const animation=hero&&a?.motion?motion(a.motion):null
  if(hero&&a?.motion&&(!animation||(!raster(a.sheet)&&(animation.width!==hero.width||animation.height!==hero.height))))a=null
  const path=files.get(base.image)
  if(path){
    if(raster(a?.image))art[path]=a.image
    // Keep the Editor's native keys, but show the current crossing and pier
    // on unmodified Genesis cards. Never rewrite the shared catalog or token URI.
    else if(/^Farms\/1\/[012]$/.test(base.key)&&base.image==='estate/200'+base.id+'.webp')
      art[path]=absolute('estate/farm-004-'+base.id+'.webp')
    art[studio(base,'image')]=art[path]
    if(a&&base.key==='Items/1/7000')art['items/tools/fertilizer.png']=art[path]
  }else if(base.collection==='Items'&&[7004,7005,7006].includes(base.id)){
    // Only these three bundled SVGs may be installed. Local overrides stay raster-only.
    const path='ver-003/nft/icons/'+base.id+'.svg'
    art[studio(base,'image')]=art[path]=raster(a?.image)?a.image:absolute(path)
  }else if(wildlife[base.key])art[studio(base,'image')]=raster(a?.image)?a.image:wildlife[base.key]
  if(base.collection==='Houses')art[studio(base,'source')]=art[path]
  for(const [variant,file] of Object.entries(base.assets)){
    const p=files.get(file)
    if(!p)continue
    if(raster(a?.assets?.[variant]))art[p]=a.assets[variant]
    art[studio(base,variant)]=art[p]
  }
  for(const [variant,url] of Object.entries(map(a?.assets)).slice(0,80)){
    if(/^[a-zA-Z][\w-]{0,47}$/.test(variant)&&!['image','sheet'].includes(variant)&&raster(url))art[studio(base,variant)]=url
  }
  const traits=visualTraits(a),parts=components(a)
  if(hero){
    if(a){
      const values=new Map(traits)
      if(raster(a.sheet))art[hero.sheet]=a.sheet
      Object.assign(hero,animation,{
        name:cap(a.name,hero.name),race:cap(values.get('Race'),hero.race),
        color:hex(values.get('Background Color'))||hex('#'+a.metadata?.background_color)||hero.color,
        portrait:art[studio(base,'portrait')]||hero.portrait
      })
    }
    art[studio(base,'portrait')]=hero.portrait
    art[studio(base,'sheet')]=art[hero.sheet]
  }
  return {
    revision:a?.revision??base.revision,
    visualTraits:traits.length?traits:structuredClone(base.traits),
    components:Object.keys(parts).length?parts:structuredClone(base.components||{}),
    ...(cap(a?.name)?{name:cap(a.name)}:{}),
    ...(cap(a?.nameZh)?{zh:cap(a.nameZh)}:{}),
    ...(art[studio(base,'image')]?{image:art[studio(base,'image')]}:{})
  }
}

const isFlag=k=>typeof k==='string'&&/^[\p{L}\p{N}_ -]{1,64}$/u.test(k)&&!Object.hasOwn(Object.prototype,k)&&k!=='prototype'
const when=k=>typeof k==='string'&&/^(?:day|night|(?:hero|seen|flag|not):[\p{L}\p{N}_ -]{1,80})$/u.test(k)?k:''
function visual(v){
  const out={}
  for(const [k,min,max] of [['x',-8192,8192],['y',-8192,8192],['w',1,8192],['h',1,8192],['scale',0.01,20],['opacity',0,1],['rotation',-360,360],['size',1,320],['radius',0,2048],['speed',0.05,100]]){
    if(Number.isFinite(v?.[k]))out[k]=limit(v[k],min,max)
  }
  for(const k of ['fixed','hidden','deleted'])if(typeof v?.[k]==='boolean')out[k]=v[k]
  for(const k of ['name','text'])if(typeof v?.[k]==='string')out[k]=cap(v[k],'',300)
  for(const k of ['fill','outline','color'])if(hex(v?.[k]))out[k]=v[k]
  if(Number.isInteger(v?.actor)&&published.cast[v.actor])out.actor=v.actor
  if(v?.when)out.when=when(v.when)
  for(const [k,allowed] of Object.entries({facing:faces,motion:['idle','walk'],anim:['','float','pulse','pop','fade'],fit:['contain','cover','fill']})){
    if(allowed.includes(v?.[k]))out[k]=v[k]
  }
  return out
}
const overrides=v=>Object.fromEntries(Object.entries(map(v)).filter(([k])=>validKey(k)).slice(0,800).map(([k,n])=>[k,visual(n)]))

function link(l,ids){
  if(!validKey(l?.id)||!validKey(l.key)||!ids.has(l.to)||!['native','click','interact','enter','after'].includes(l.trigger))return
  const out={id:l.id,key:l.key,label:cap(l.label,l.key),to:l.to,trigger:l.trigger,effect:choice(l.effect,['fade','cut','zoom','slide'],'fade'),ms:limit(l.ms,0,5000,300)}
  if(validKey(l.source))out.source=l.source
  if(Number.isFinite(l.delay))out.delay=limit(l.delay,100,120000)
  if(l.when)out.when=when(l.when)
  if(l.disabled===true)out.disabled=true
  if(isFlag(l.write))out.write=l.write
  if(['true','false','toggle'].includes(l.value))out.value=l.value
  for(const k of ['blocked','message'])if(cap(l[k],'',300))out[k]=cap(l[k],'',300)
  return out
}

function scene(s,base,ids,art){
  const cfg=map(s.settings),prev=base?.settings||{}
  const asset=p=>typeof p==='string'&&Object.hasOwn(art,p)?p:null
  const w=base?.w??limit(s.w,64,4096,768),h=base?.h??limit(s.h,64,4096,512)
  const settings={
    night:cfg.night===true,weather:choice(cfg.weather,['default','clear','rain','snow'],'default'),spawn:null,
    heroScale:limit(cfg.heroScale,.25,4,1),props:overrides(cfg.props),ui:overrides(cfg.ui),background:asset(cfg.background)
  }
  if(Number.isFinite(cfg.spawn?.x)&&Number.isFinite(cfg.spawn?.y))settings.spawn={
    x:limit(cfg.spawn.x,0,w),y:limit(cfg.spawn.y,0,h),face:choice(cfg.spawn.face,faces,'front')
  }
  if(hex(cfg.color))settings.color=cfg.color
  if(base?.kind==='draw'){
    settings.spin=limit(cfg.spin,.1,20,prev.spin)
    settings.reveal=limit(cfg.reveal,.1,20,prev.reveal)
  }
  if(base?.kind==='farm'&&validKey(cfg.houseLayer)&&cfg.houseLayer!=='image'&&asset('studio/Houses/1/'+base.house+'/'+cfg.houseLayer)){
    settings.houseLayer=cfg.houseLayer
    for(const [k,min,max] of [['houseWidth',8,768],['houseX',0,768],['houseY',0,512]])if(Number.isFinite(cfg[k]))settings[k]=limit(cfg[k],min,max)
  }
  const layers=[]
  for(const n of list(s.layers).slice(0,512)){
    if(!validKey(n?.id)||!['image','npc','text','button','rect','hot','wall'].includes(n.type))continue
    if(n.type==='image'&&!asset(n.path))continue
    const v=visual(n)
    if(n.type==='npc'&&v.actor==null)continue
    layers.push({id:n.id,type:n.type,path:asset(n.path)||'',x:0,y:0,w:32,h:32,opacity:1,rotation:0,...v})
  }
  const links=Array.isArray(s.links)?s.links.slice(0,512).map(l=>link(l,ids)).filter(Boolean):base?.links||[]
  return {...(base||{kind:'custom',art:asset(s.art),w,h}),id:s.id,name:cap(s.name,base?.name||s.id),settings,layers,links}
}

export function cleanProject(p,art={...defaults}){
  const seed=structuredClone(published.project)
  for(const a of seed.assets)art[a.path]=a.data
  if(p?.format!=='blockshire-editor'||p.version!==1||!list(p.scenes).length)return seed
  const assets=[]
  for(const a of list(p.assets).slice(0,512)){
    if(typeof a?.path!=='string'||!/^user\/[\w-]+\.(?:png|jpe?g|webp)$/i.test(a.path)||!raster(a.data))continue
    art[a.path]=a.data
    assets.push({path:a.path,data:a.data,name:cap(a.name,a.path),w:limit(a.w,1,8192,1),h:limit(a.h,1,8192,1)})
  }
  const models=new Map(seed.scenes.map(s=>[s.id,s]))
  const input=new Map(list(p.scenes).slice(0,200).filter(s=>validKey(s?.id)&&
    (models.has(s.id)?models.get(s.id).kind===s.kind:s.kind==='custom')).map(s=>[s.id,s]))
  const ids=new Set([...models.keys(),...input.keys(),'$stay','$farm','$ranch','$room'])
  const scenes=Array.from(models.values(),s=>input.has(s.id)?scene(input.get(s.id),s,ids,art):s)
  for(const [id,s] of input)if(!models.has(id))scenes.push(scene(s,null,ids,art))
  const flags=Object.fromEntries(Object.entries(map(p.flags)).filter(([k,v])=>isFlag(k)&&typeof v==='boolean'))
  return {...seed,scenes,flags,assets}
}

export function composeDesign(rows=[],project,records=[]){
  const art={...defaults},cast=structuredClone(published.cast)
  const revisions=new Map(records.map(finalized).filter(Boolean).map(a=>[a.key,a]))
  const updates=new Map(published.catalog.map(base=>[base.key,install(art,cast,base,revisions.get(base.key))]))
  const resolved=rows.map(row=>{
    const key=row.collection+'/1/'+row.id
    if(key===beerKey){
      const base=byKey.get(key),override=revisions.get(key)
      art[studio(base,'image')]=raster(override?.image)?override.image:row.image
      return {...row,...install(art,cast,base,override)}
    }
    const update=updates.get(key)
    if(row.image===new URL('../../nft/'+row.collection+'/images/'+row.id+'.png',import.meta.url).href&&
       !(raster(revisions.get(key)?.image)&&update?.image===revisions.get(key).image)){
      art['studio/'+key+'/image']=row.image
      return {...row,...update,image:row.image}
    }
    // Same art as the Editor, also bundled with the game for standalone builds.
    if(['Items/1/7004','Items/1/7005','Items/1/7006'].includes(key)&&update?.revision===1&&row.image){
      return {...row,...update,image:row.image}
    }
    return {...row,...update}
  })
  return {rows:resolved,cast,art,project:cleanProject(project,art)}
}
export const publishedDesign=rows=>composeDesign(rows)

// Opening without a version keeps older/newer tools compatible. Never create
// stores on the player's device, or retain an open DB after a read.
async function fromStore(env,database,storeName,query){
  let db
  try{
    if(!env.indexedDB)return
    db=await new Promise((resolve,reject)=>{
      const r=env.indexedDB.open(database)
      let blocked=false
      r.onupgradeneeded=()=>r.transaction.abort()
      r.onblocked=()=>{blocked=true;reject()}
      r.onerror=()=>reject(r.error)
      r.onsuccess=()=>blocked?r.result.close():resolve(r.result)
    })
    return await query(key=>new Promise((resolve,reject)=>{
      const r=db.transaction(storeName,'readonly').objectStore(storeName).get(key)
      r.onsuccess=()=>resolve(r.result)
      r.onerror=()=>reject(r.error)
    }))
  }catch{return}
  finally{db?.close()}
}

async function saved(env){
  const [project,finals]=await Promise.all([
    fromStore(env,PROJECT,'projects',async get=>{
      const current=await get(published.project.id)
      if(current?.format==='blockshire-editor')return current
      const key=await get(published.latest)
      for(const id of new Set([key,...published.previous])){
        if(typeof id!=='string'||!/^ver003-[\w-]+$/.test(id)||id===published.project.id)continue
        const p=await get(id)
        if(p?.format==='blockshire-editor')return p
      }
    }),
    fromStore(env,DB,'records',async get=>(await Promise.all(Array.from(byKey.keys(),key=>get('final:'+key)))).filter(r=>finalized(r)))
  ])
  return {project,records:finals||[],sync:{editor:!!project,studio:!!finals}}
}

async function verify(records,env){
  if(!env.Image)return records
  const valid=[]
  for(const record of records){
    const a=finalized(record)
    if(!a)continue
    if(a.collection==='GenesisCharacters'&&raster(a.sheet)){
      const m=a.motion?motion(a.motion):published.cast[a.id]
      if(!m)continue
      try{
        const img=new env.Image()
        img.src=a.sheet
        await img.decode()
        if(img.naturalWidth!==m.width||img.naturalHeight!==m.height)continue
        if(!raster(a.assets?.portrait)){
          const canvas=env.document.createElement('canvas')
          ;[canvas.width,canvas.height]=m.cell
          const [x,y]=m.clips['front-idle'].stops[0]
          canvas.getContext('2d').drawImage(img,x,y,...m.cell,0,0,...m.cell)
          a.assets={...a.assets,portrait:canvas.toDataURL('image/png')}
        }
      }catch{continue}
    }
    valid.push(record)
  }
  return valid
}

export async function readDesign(rows,env=globalThis){
  const {project,records,sync}=await saved(env)
  const design=composeDesign(rows,project,await verify(records,env))
  const s=design.project.scenes.filter(s=>s.settings.houseLayer)
  for(const {settings,house} of s){
    if(!env.Image)continue
    try{
      const img=new env.Image()
      img.src=design.art['studio/Houses/1/'+house+'/'+settings.houseLayer]
      await img.decode()
      const canvas=env.document.createElement('canvas')
      canvas.width=canvas.height=48
      const ctx=canvas.getContext('2d')
      ctx.drawImage(img,0,0,48,48)
      const pixels=ctx.getImageData(0,0,48,48).data
      let empty=0,solid=0
      for(let i=3;i<pixels.length;i+=4){if(pixels[i]<32)empty++;if(pixels[i]>120)solid++}
      if(empty>24&&solid>0)continue
    }catch{}
    delete settings.houseLayer
  }
  // Selection belongs only to the isolated lesson. It never equips an NFT.
  const gear=map(project?.loadout),pick=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0
  const current=design.project.scenes.find(s=>s.id===project?.current)
  const selection={hero:pick(gear.hero,12),house:pick(gear.house,2),region:pick(gear.region,2),scene:current?.id||'farm'}
  if(current?.kind==='farm'||current?.kind==='ranch')selection.region=pick(current.region,2)
  if(current?.kind==='farm'||current?.kind==='room')selection.house=pick(current.house,2)
  return {...design,sync,selection}
}

export function watchDesign(rows,onChange,env=globalThis,initial){
  const signatureOf=d=>JSON.stringify([d.selection,d.project.scenes,d.project.flags,d.rows.map(r=>r.revision),d.project.assets])
  let alive=true,seq=0,channel,timer,previous=initial&&signatureOf(initial)
  async function load(){
    const id=++seq
    const design=await readDesign(rows,env)
    if(!alive||id!==seq)return
    const signature=signatureOf(design)
    if(signature===previous)return
    previous=signature
    onChange(design)
  }
  const refresh=()=>{
    clearTimeout(timer)
    if(alive)timer=setTimeout(load,100)
  }
  const fromEditor=e=>{
    if(env.parent&&env.parent!==env&&e.source===env.parent&&e.origin===env.location.origin&&
      e.data?.type==='blockshire:editor:refresh')refresh()
  }
  env.addEventListener?.('message',fromEditor)
  const changed=e=>{if(e.key===DB)refresh()}
  const visible=()=>{if(!env.document?.hidden)refresh()}
  const restored=e=>{if(e.persisted)refresh()}
  try{
    channel=new env.BroadcastChannel(DB)
    channel.onmessage=({data})=>{
      if(list(data).some(id=>id==='editor'||typeof id==='string'&&id.startsWith('final:')))refresh()
    }
  }catch{env.addEventListener?.('storage',changed)}
  env.document?.addEventListener('visibilitychange',visible)
  env.addEventListener?.('pageshow',restored)
  void load()
  return ()=>{
    alive=false
    clearTimeout(timer)
    channel?.close()
    env.removeEventListener?.('message',fromEditor)
    env.removeEventListener?.('storage',changed)
    env.removeEventListener?.('pageshow',restored)
    env.document?.removeEventListener('visibilitychange',visible)
  }
}
