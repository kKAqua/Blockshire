import {baseSlot,getDesign,originals} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
// Use the published Genesis recipes and Studio's own contact masks in every view.
// Equipment IDs are local to each slot. Hair and iris are 1-based, dye is RGB24.
import published from './design/published.mjs?v=d04b8ba9a86d74f4'
import {markLook} from './world/look.mjs?v=d04b8ba9a86d74f4'
import {dyeHex,normalize,describe} from './wardrobe-studio/model.mjs?v=d04b8ba9a86d74f4'
import {W,H,dirs,layers,pixels,paint} from './wardrobe-studio/human.mjs?v=d04b8ba9a86d74f4'
import {fixedPixels} from './wardrobe-studio/fixed-races.mjs?v=d04b8ba9a86d74f4'

import {choices,catalogLayers,customFrame,itemFrame,tile} from './catalog-layers.mjs?v=d04b8ba9a86d74f4'
import {outfits as firstOutfits,headwear as firstHats,hairStyles as firstHair,hairColors,eyeColors as firstEyes,paintItem as originalItem,colorOf} from './wardrobe-studio/wardrobe-catalog.mjs?v=d04b8ba9a86d74f4'
export {installDesigns} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
export {prepareFurniture} from './catalog-furniture.mjs?v=d04b8ba9a86d74f4'
export {stock} from './furniture.mjs?v=d04b8ba9a86d74f4'
export {hairColors}
export const outfits=choices(1,firstOutfits),headwear=choices(2,firstHats),
  hairStyles=choices(3,firstHair),eyeColors=choices(4,firstEyes)
export function designFrame(slot,id,dye=hairColors[2].id){
  return itemFrame(slot,id,dye,{layers,genesis,normalize,colorOf,fixedPixels})
}
export function paintItem(canvas,slot,id,dye){
  const kind={outfit:1,headwear:2,hair:3,iris:4,race:13}[slot]
  if(slot!=='iris'&&slot!=='race'&&!getDesign(kind,id))return originalItem(canvas,slot,id,dye)
  tile(canvas,designFrame(slot,id,dye))
}

const genesis=new Map(published.catalog.filter(r=>r.collection==='GenesisCharacters').map(r=>[r.id,r]))
export const raceNames=Object.freeze(published.cast.map(({id})=>genesis.get(id).components.race.name))
const automata=10
export function initialLook(hero){
  const id=baseSlot(13,hero),base=genesis.get(id)
  if(!base)throw new RangeError('Unknown Genesis character')
  const t=normalize(base.components),fixed=id===automata
  return {outfit:t.outfit,headwear:t.hat,hair:fixed?0:t.hair+1,
    dye:fixed?0:parseInt((t.color||dyeHex[t.dye]).slice(1),16),iris:fixed?0:t.iris+1,
    bindOutfit:!!t.outfit,bindHeadwear:!!t.hat}
}

function fitted(value,max,fallback=0,min=0){
  const n=Number(value)
  return Number.isInteger(n)&&n>=min&&n<=max?n:fallback
}
function recipe(id,look,race){
  const base=genesis.get(id)
  if(!base)throw new RangeError('Unknown Genesis character')
  const t=normalize(base.components)
  // Player equipment only comes from Apparel.look at the wallet snapshot.
  // Empty and unissued slots are empty, even when the artwork has a default.
  if(!look||look.issued===false)look={...look,outfit:0,headwear:0}
  // Never merge race, skin, gender or facial geometry from a look.
  t.extensions=catalogLayers(look,race,id===automata)
  t.outfit=fitted(baseSlot(1,look.outfit),originals[1])
  t.hat=fitted(baseSlot(2,look.headwear),originals[2])
  if(id!==automata){
    t.hair=fitted(baseSlot(3,look.hair),originals[3],t.hair+1,1)-1
    t.iris=fitted(baseSlot(4,look.iris),originals[4],t.iris+1,1)-1
    if(look.dye!=null)Object.assign(t,colorOf(fitted(look.dye,0xffffff,initialLook(id).dye)))
  }
  return t
}

function frame(id,t,dir,phase,moving){
  // Studio already draws the original body for outfit 0 in every pose.
  if(Object.values(t.extensions).some(Boolean))
    return customFrame(t,dir,phase,moving,layers,id===automata?fixedPixels(id,dir,phase,moving):null)
  if(id!==automata)return pixels(t,dir,phase,moving)
  const robot=fixedPixels(id,dir,phase,moving)
  if(!t.outfit&&!t.hat)return robot
  // The fixed Automata rig shares the body and head contacts of the male rig.
  // Leave its visor, side drums, antenna and status light in front of clothing.
  const {outfit,hat,face}=layers(t,dir,phase,moving)
  const light=robot.findIndex(Boolean),stem=light%W+1,dy=Math.floor(light/W)-2
  outfit.forEach((c,i)=>{if(c&&Math.floor(i/W)>=24+dy&&!face[i])robot[i]=c})
  hat.forEach((c,i)=>{
    const y=Math.floor(i/W)-dy
    if(c&&y<16&&!(robot[i]&&(y<6||y<10&&i%W===stem)))robot[i]=c
  })
  return robot
}

function context(canvas,width,height){
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingEnabled=false
  return ctx
}
export function paintLook(canvas,hero,look,dir='front',phase=0,moving=false){
  const id=baseSlot(13,hero),t=recipe(id,look,hero)
  paint(context(canvas,W,H),frame(id,t,dir,phase,moving))
}

function raster(width,height,draw){
  const canvas=document.createElement('canvas')
  draw(context(canvas,width,height))
  return canvas.toDataURL('image/png')
}
function cardImage(id,t,color){
  // Match the NFT Studio's right-facing bust crop with a two-pixel top margin.
  const side=frame(id,t,'right',0,false),hip=35
  const size=Math.max(W,hip+2-Math.floor(side.findIndex(Boolean)/W))
  return raster(size,size,ctx=>{
    ctx.fillStyle=color
    ctx.fillRect(0,0,size,size)
    paint(ctx,side.slice(0,hip*W),Math.floor((size-W)/2),size-hip)
  })
}

// Later generations can share a rig but always have distinct saved looks.
export function characterCard(row,token){
  const id=token?.hero
  if(!row||!token||!genesis.has(id))return row
  const t=recipe(id,token,token.race)
  return dressedRow(row,id,t,cardImage(id,t,published.cast[id].color))
}

// Only held tokens with a matching on-chain identity supply equipment.
export function withGenesisCards(design,wardrobe){
  if(!wardrobe?.characters?.length)return design
  const art={...design.art}
  const rows=design.rows.map(row=>{
    const id=Number(row.id),base=genesis.get(id)
    if(row.collection!=='GenesisCharacters'||!base)return row
    const token=wardrobe.characters.find(c=>String(c.id)===String(row.id)&&c.hero===id)
    if(!token)return row
    const t=recipe(id,token),image=cardImage(id,t,design.cast[id].color)
    art[base.image]=art['studio/'+base.key+'/image']=image
    return dressedRow(row,id,t,image)
  })
  return {...design,art,rows}
}

function artwork(id,t,color){
  // Use the published timings and sheet positions, including the extended idle
  // strips. Zero's legacy 40x58 sheet is replaced by the Studio 32x42 rig.
  const {cell,anchor,width,height,clips}=published.cast[0]
  const sheet=raster(width,height,ctx=>{
    dirs.forEach((dir,row)=>{
      for(const walk of [false,true]){
        const {stops}=clips[dir+(walk?'-walk':'-idle')]
        const seen=new Set()
        for(const [x,y] of stops){
          if(seen.has(x))continue
          seen.add(x)
          const phase=x/W-(walk?2:0),pixels=frame(id,t,dir,phase,walk)
          paint(ctx,pixels,x,y)
          if(!walk&&phase<2&&y!==row*H)paint(ctx,pixels,x,row*H)
        }
      }
    })
  })
  const portrait=raster(W,H,ctx=>paint(ctx,frame(id,t,'front',0,false)))
  const image=cardImage(id,t,color)
  return {sheet,image,motion:{cell,anchor,width,height,clips,portrait}}
}

function dressedRow(row,id,t,image){
  const identity=genesis.get(id),components={...identity.components},selected=describe(t)
  for(const [part,entry] of Object.entries(t.extensions)){
    if(entry)selected[part]={code:part.toUpperCase()+'-'+entry.id,name:entry.name}
  }
  const names={outfit:'Outfit',hat:'Headwear'}
  if(t.extensions.race)names.race='Race'
  if(id!==automata)Object.assign(names,{hair:'Hairstyle',dye:'Hair Color',iris:'Eye Color'})
  const traits=new Map(row.visualTraits||identity.traits)
  for(const [key,value] of identity.traits){
    if(['Race','Gender','Skin Tone','Eyes','Mouth'].includes(key))traits.set(key,value)
  }
  for(const [slot,label] of Object.entries(names)){
    if(selected[slot])components[slot]=selected[slot]
    else delete components[slot]
    traits.set(label,selected[slot]?.name??'NULL')
  }
  if(id!==automata)traits.set('Hair Color Hex',selected.dye.hex)
  return {...row,image,components,visualTraits:[...traits]}
}

// Keep renders stable through account polling and binding-only changes.
// Only the latest look per hero is retained for this design.
const rendered=new WeakMap()
export function applyLook(design,hero,look){
  const id=baseSlot(13,hero),base=genesis.get(id)
  if(!look||!base||!design?.cast?.[id])return design
  const race=baseSlot(13,look.race)===id?look.race:hero
  const t=recipe(id,look,race),signature=JSON.stringify(t)
  if(!rendered.has(design))rendered.set(design,new Map())
  const cache=rendered.get(design),previous=cache.get(id)
  if(previous?.signature===signature)return previous.result
  const cast=design.cast.slice(),actor=cast[id],key='studio/'+base.key+'/'
  const {sheet,image,motion}=artwork(id,t,actor.color)
  cast[id]={...actor,...motion,race:t.extensions.race?.name??raceNames[id]}
  const art={...design.art,[actor.sheet]:sheet,[base.image]:image,
    [key+'sheet']:sheet,[key+'image']:image,[key+'portrait']:motion.portrait}
  const rows=design.rows.map(row=>row.collection===base.collection&&Number(row.id)===id?
    dressedRow(row,id,t,image):row)
  const result=markLook(design,{...design,rows,cast,art},id)
  cache.set(id,{signature,result})
  return result
}
