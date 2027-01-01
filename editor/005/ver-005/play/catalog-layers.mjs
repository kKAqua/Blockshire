import {onDesigns,registered,getDesign,baseSlot,paintDesign} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'

// Menus hold these arrays by reference. Replace the contents atomically when
// the round changes instead of deriving a token ID from an array index.
export function choices(kind,original){
  const items=[]
  onDesigns(()=>{
    const additions=registered(kind).map(({id,name,base,recipe})=>{
      if(kind!==4)return {id,name}
      const hex=original[base-1].hex
      return {id,name,hex:recipe.pairs.get(hex.toLowerCase())??recipe.edits.find(([,c])=>c)?.[1]??hex}
    })
    items.splice(0,items.length,...original,...additions)
  })
  return items
}

export function catalogLayers(look,race,robot){
  return {outfit:getDesign(1,look.outfit),hat:getDesign(2,look.headwear),
    hair:robot?undefined:getDesign(3,look.hair),iris:robot?undefined:getDesign(4,look.iris),
    race:getDesign(13,race)}
}

function stack(masks){
  const result=Array(32*42)
  for(const mask of masks)mask?.forEach((color,i)=>{if(color)result[i]=color})
  return result
}

// Studio has already resolved each layer's original fit, tint and contacts.
// Position edits use the idle frame as their origin and follow the rig's bob.
export function customFrame(t,dir,phase,moving,layers,robot){
  const rig=layers(t,dir,phase,moving),d=t.extensions
  const edit={mirror:dir==='left'}
  if(moving||phase){
    const current=rig.face.findIndex(Boolean),idle=layers(t,dir).face.findIndex(Boolean)
    if(current>=0&&idle>=0){
      edit.dx=current%32-idle%32
      edit.dy=Math.floor(current/32)-Math.floor(idle/32)
    }
  }
  if(robot){
    const light=robot.findIndex(Boolean),stem=light%32+1,dy=Math.floor(light/32)-2
    const outfit=rig.outfit.map((c,i)=>Math.floor(i/32)>=24+dy&&!rig.face[i]?c:null)
    const hat=rig.hat.map((c,i)=>{
      const y=Math.floor(i/32)-dy
      return y<16&&!(robot[i]&&(y<6||y<10&&i%32===stem))?c:null
    })
    return stack([paintDesign(robot,d.race,edit),paintDesign(outfit,d.outfit,edit),paintDesign(hat,d.hat,edit)])
  }
  rig.body=paintDesign(rig.body,d.race,edit)
  rig.face=paintDesign(rig.face,d.race,{edit:false,keep:true})
  rig.outfit=paintDesign(rig.outfit,d.outfit,edit)
  rig.hat=paintDesign(rig.hat,d.hat,edit)
  rig.eyes=paintDesign(rig.eyes,d.iris,edit)
  rig.hair=paintDesign(rig.hair,d.hair,edit)
  if(rig.hairBack)rig.hairBack=paintDesign(rig.hairBack,d.hair,{edit:false})
  return stack(Object.values(rig))
}

// Return uncropped pixels for the Studio grid. The same masks are centered
// in boutique and dressing room tiles below. IDs are local to the slot.
export function itemFrame(slot,id,dye,{layers,genesis,normalize,colorOf,fixedPixels}){
  const kind={outfit:1,headwear:2,hat:2,hair:3,iris:4,race:13}[slot]
  const base=baseSlot(kind,id),design=getDesign(kind,id)
  if(kind===13){
    const pixels=base===10?fixedPixels(10,'front',0,false):layers(normalize(genesis.get(base).components)).body
    return paintDesign(pixels,design)
  }
  const part=kind===2?'hat':slot
  const rig=layers({[part]:base-(kind===3||kind===4?1:0),...colorOf(Number(dye)&0xffffff)})
  if(kind===3)return stack([rig.hairBack&&paintDesign(rig.hairBack,design,{edit:false}),paintDesign(rig.hair,design)])
  return paintDesign(rig[kind===4?'eyes':part],design)
}
export function tile(canvas,mask){
  canvas.width=canvas.height=32
  const ctx=canvas.getContext('2d')
  let left=32,right=0,top=42,bottom=0
  mask.forEach((c,i)=>{
    if(!c)return
    const x=i%32,y=Math.floor(i/32)
    left=Math.min(left,x);top=Math.min(top,y)
    right=Math.max(right,x+1);bottom=Math.max(bottom,y+1)
  })
  const scale=Math.min(3,28/Math.max(right-left,bottom-top))
  const X=x=>Math.round(16+(x-(left+right)/2)*scale)
  const Y=y=>Math.round(16+(y-(top+bottom)/2)*scale)
  mask.forEach((c,i)=>{
    if(!c)return
    const x=i%32,y=Math.floor(i/32)
    ctx.fillStyle=c
    ctx.fillRect(X(x),Y(y),X(x+1)-X(x),Y(y+1)-Y(y))
  })
}
