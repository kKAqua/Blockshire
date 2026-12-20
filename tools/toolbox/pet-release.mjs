// Approved Genesis artwork for the toolbox only. No changes to historical token URIs.
// Keep the three directions and six strips in the same format as a Studio final.
import {study} from './pet-motion.mjs?v=flight1'
import {layer,render,size,petBackground} from './studio/house-model.mjs?v=studio7'

export async function portrait(item,generate=study){
  const motion=generate(item.id)
  const composition={version:1,size,background:petBackground,motion:'genesis-01',
    layers:[{...layer('source','Pet portrait'),zoom:82}]}
  const source=new Image()
  source.src=motion.front
  await source.decode()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  render(canvas,composition,new Map([['source',source]]))
  const image=canvas.toDataURL()
  return {...item,artworkRelease:'genesis-01',image,composition,assets:{...motion,source:motion.front},
    metadata:{...item.metadata,image,background_color:petBackground.slice(1),
      studio:{version:1,revision:item.revision,width:size,height:size}}}
}

export async function install(assets,selected,tool){
  // A Studio study must not silently replace the live game's movement clips.
  const preview=tool==='studio'&&(selected?.startsWith('Wildlife/')||new URLSearchParams(location.search).get('studio')==='pet')
  const generate=preview?(await import('./pet-flight.mjs?v=6')).study:study
  const pending=[...assets.values()].filter(a=>a.collection==='Wildlife'&&a.generation===1&&
    a.id>=1&&a.id<=15&&a.revision===1&&!a.composition)
  pending.sort((a,b)=>Number(b.key===selected)-Number(a.key===selected))
  // Yield to the browser between species. Swap the baseline as a unit, leaving
  // each user's IndexedDB overrides, personal revisions and saved scenes intact.
  const finals=[]
  for(const item of pending)finals.push(await portrait(item,generate))
  for(const item of finals)assets.set(item.key,item)
}
