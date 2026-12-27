import {foliage} from './world/foliage.mjs?v=20a45d0130faede1'

// Farm NFT covers predate the eastern crossing. A displayed property is a
// snapshot of its owner, house, plots, season and repair state. Never mutate
// the collectible's original metadata or read an inspecting guest's farm.
const artRoot=new URL('../../editor/art/',import.meta.url)
const regions=['plains','coast','highlands']
const houses=['cabin','hall','tree']
const slot=id=>Number.isInteger(id)&&id>=0&&id<3

async function load(src){
  try{
    const img=new Image()
    img.crossOrigin='anonymous'
    img.src=src
    await img.decode()
    return img
  }catch{return null}
}

// The drawable portion extends past the old 768-unit edge. Include the
// second bank and both parapets, without adding markers, actors or controls.
export function paintFarm(c,p,terrain,home,{farm,house,season,repaired,plots,beds}){
  const fixed=repaired===true,snow=farm===2,coast=farm===1
  const board=p.landscape(home,house,farm,terrain)
  const leaves=farm===0?foliage(board,'farm0',season,house):board
  const forest=farm===0?foliage(terrain,'farm0',season):terrain
  c.imageSmoothingEnabled=false
  c.drawImage(leaves,0,0,768,512)
  c.save()
  if(coast)p.coastTrail.back(c,terrain,0,fixed,0,0)
  else{
    p.forestTrail.back(c,forest,0,fixed,snow)
    p.stoneBridge(c,terrain,0,fixed,snow,false)
  }
  c.restore()
  const depth=[]
  const fields=plots??beds??[]
  const next=fields.findIndex(b=>b?.locked)
  for(const [i,{x,y}] of p.fields.entries()){
    const b=fields[i]
    if(!b)continue
    p.drawBed(c,x,y,farm,!!b.watered)
    const phase=plots?(!b.used?0:b.mature?3:b.percent>=35?2:1):b.phase
    const kind=p.kinds[Number(plots?b.crop:b.kind)]
    if(b.locked)depth.push([y,()=>p.drawLock(c,x,y,i===next)])
    else if(kind&&b.dead)depth.push([y,()=>{
      c.save();c.filter='grayscale(1) brightness(.7)'
      p.drawCrop(c,x,y,kind,2)
      c.restore()
    }])
    else if(kind&&phase)depth.push([y,()=>p.drawCrop(c,x,y,kind,phase)])
  }
  for(const [kind,x,y] of p.furniture(farm,house))depth.push([y,()=>p.drawProp(c,kind,x,y,farm,0)])
  for(const [,paint] of depth.sort(([a],[b])=>a-b))paint()
  c.save()
  if(coast)p.coastTrail.front(c,terrain,0,fixed,0,0)
  else{
    p.stoneBridge(c,terrain,0,fixed,snow,true)
    p.forestTrail.front(c,forest,0,fixed,0,0,snow)
  }
  c.restore()
}

// Scope decoding, composition and cache lifetime to one opened panel.
export function createFarmPreviews(art){
  const sources=new Map(),frames=new Map()
  function estateArt(path){
    if(!sources.has(path)){
      const fallback=new URL(path,artRoot).href,src=art?.[path]
      const custom=typeof src==='string'&&(src.startsWith(artRoot.href)||/^data:image\/(png|webp|jpeg);base64,/.test(src))
      sources.set(path,custom&&src!==fallback?load(src).then(a=>a||load(fallback)):load(fallback))
    }
    return sources.get(path)
  }
  function farm(options){
    const {farm,house,season=1,repaired,key,plots,beds}=options
    if(!slot(farm)||!slot(house))return Promise.resolve(null)
    const fields=(plots??beds??[]).map(b=>[b?.locked,b?.used,b?.watered,b?.dead,b?.crop,b?.mature,b?.percent,b?.kind,b?.phase].join(','))
    const id=[farm,house,season,repaired===true,key,...fields].join('/')
    if(!frames.has(id)){
      const path=regions[farm]+'.webp'
      const picture=Promise.all([
        estateArt('estate/'+path),
        estateArt('estate/'+houses[house]+'-'+path),
        import('./world/farm-paint.mjs?v=20a45d0130faede1')
      ]).then(([terrain,home,p])=>{
        if(!terrain||!home)return null
        const canvas=document.createElement('canvas')
        canvas.width=832;canvas.height=512
        paintFarm(canvas.getContext('2d'),p,terrain,home,{...options,season})
        return canvas
      }).catch(()=>null)
      frames.set(id,picture)
    }
    return frames.get(id)
  }
  return {estateArt,farm}
}

// Reuse one URL for the rack and full-size view. If rasterization fails,
// leave an explicit unavailable label rather than showing the old monument.
export function farmPicture(previews,options){
  const picture=previews.farm(options).then(frame=>frame?.toDataURL('image/png')).catch(()=>null)
  return image=>{
    image.style.objectFit='contain'
    image.alt='Loading farm…'
    picture.then(src=>{
      if(!image.isConnected)return
      if(src){image.src=src;image.alt='Farm'}
      else image.alt='Farm preview unavailable'
    })
  }
}
