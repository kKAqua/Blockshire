// Shared by the in-game dressing room, Dashboard and the Studio reference.
// The slot-local codes are stable even when a garment's label changes.
import {parts,dyeHex} from './model.mjs?v=417a669abef55449'
import {layers,palettes,W,H} from './human.mjs?v=417a669abef55449'

const choices=slot=>parts[slot].map(([code,name])=>({id:Number(code.split('-')[1]),name}))
export const outfits=choices('outfit').slice(1)
export const headwear=choices('hat').slice(1)
export const hairStyles=choices('hair')
export const hairColors=parts.dye.map(([,name],i)=>({name,hex:dyeHex[i],id:parseInt(dyeHex[i].slice(1),16)}))
export const eyeColors=choices('iris').map((item,i)=>({...item,hex:palettes.iris[i][1]}))

export function colorOf(rgb){
  const hex='#'+rgb.toString(16).padStart(6,'0'),dye=dyeHex.indexOf(hex)
  return dye<0?{color:hex,dye:0}:{color:null,dye}
}

// Centre the actual component mask in the item tile. Round shared edges only
// once so that the tall Grand Robe and the tiny crescent each fit in the tile.
export function paintItem(canvas,slot,id,dye=hairColors[2].id){
  canvas.width=canvas.height=32
  const ctx=canvas.getContext('2d')
  const part=slot==='headwear'?'hat':slot
  if(!['outfit','hat','hair'].includes(part))return
  const hair=part==='hair',index=Number(id)
  if(!Number.isInteger(index)||index<1||index>parts[part].length-(hair?0:1))return
  const rig=layers({[part]:index-(hair?1:0),...colorOf(Number(dye)&0xffffff)})
  const masks=hair?(index===8?[rig.face,rig.eyes,rig.mouth]:[rig.hairBack,rig.hair]):[rig[part]]
  const mask=Array(W*H)
  for(const layer of masks)layer?.forEach((c,i)=>{if(c)mask[i]=c})
  let left=W,top=H,right=0,bottom=0
  mask.forEach((c,i)=>{
    if(!c)return
    const x=i%W,y=Math.floor(i/W)
    left=Math.min(left,x);top=Math.min(top,y)
    right=Math.max(right,x+1);bottom=Math.max(bottom,y+1)
  })
  const scale=Math.min(3,28/Math.max(right-left,bottom-top))
  const edge=(x,center)=>Math.round(16+(x-center)*scale)
  const X=x=>edge(x,(left+right)/2),Y=y=>edge(y,(top+bottom)/2)
  mask.forEach((c,i)=>{
    if(!c)return
    const x=i%W,y=Math.floor(i/W)
    ctx.fillStyle=c
    ctx.fillRect(X(x),Y(y),X(x+1)-X(x),Y(y+1)-Y(y))
  })
}

// Read-only. These are collection token IDs, independent of the active design,
// wallet balances, saved revisions and the outfit controls in the art editor.
export function renderWardrobeCatalog(host){
  const add=(parent,tag,text)=>{
    const node=host.ownerDocument.createElement(tag)
    if(text!=null)node.textContent=text
    parent.append(node)
    return node
  }
  host.replaceChildren()
  for(const [slot,title,items,offset] of [['outfit','Outfits',outfits,0],['headwear','Headwear',headwear,100]]){
    add(host,'h3',title+' · '+items.length)
    const list=add(host,'ul')
    for(const {id,name} of items){
      const card=add(list,'li'),tile=add(card,'canvas')
      tile.setAttribute('aria-hidden','true')
      paintItem(tile,slot,id)
      const label=add(card,'span')
      add(label,'small','#'+(offset+id))
      add(label,'span',name)
    }
  }
}
