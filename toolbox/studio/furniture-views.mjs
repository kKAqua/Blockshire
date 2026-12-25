// Use the game projection, including the transparent foot anchor. A furniture
// NFT has one default sprite plus three different crops from a shared sheet.
import {FURNITURE,oriented,size} from '../../ver-004/play/furniture.mjs?v=iso5'

const models=new Map(FURNITURE.map(p=>[1000+p.id,p]))
const assets=new Map()
function load(url){
  if(!assets.has(url)){
    const image=new Image()
    image.src=url
    assets.set(url,image.decode().then(()=>image).catch(error=>{
      assets.delete(url)
      throw error
    }))
  }
  return assets.get(url)
}
async function draw(canvas,view){
  const image=await load(view.art)
  const [x,y,w,h]=view.crop??[0,0,image.naturalWidth,image.naturalHeight]
  if(w!==view.width*2||h!==view.height*2||x+w>image.naturalWidth||y+h>image.naturalHeight)
    throw Error('Mismatched furniture sprite')
  canvas.width=w
  canvas.height=h
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  c.drawImage(image,x,y,w,h,0,0,w,h)
  canvas.dataset.ready='true'
}

export function furnitureViews({el,host,item,turn,change,download}){
  const spec=models.get(item.id)
  const views=[0,1,2,3].map(turn=>oriented({...spec,turn}))
  const tile=el(host,'button',null,'shop-sprite')
  tile.title='Rotate 90° (R)'
  tile.onclick=()=>change((turn+1)%4)
  const picture=el(tile,'span',null,'shop-picture')
  const angle=el(tile,'span',null,'shop-angle')
  const footprint=el(tile,'span',null,'shop-footprint')
  const strip=el(host,'div',null,'shop-views')
  strip.setAttribute('role','group')
  strip.setAttribute('aria-label','Furniture angles')
  const error=el(host,'small','Unable to load a view. Select the item again to retry.','shop-error')
  error.hidden=true
  const previews=views.map(view=>{
    const button=el(strip,'button')
    button.dataset.turn=view.turn
    button.setAttribute('aria-label','Show '+view.turn*90+'°')
    const canvas=el(button,'canvas')
    canvas.setAttribute('aria-hidden','true')
    el(button,'span',view.turn*90+'°')
    button.onclick=()=>change(view.turn)
    draw(canvas,view).catch(()=>{error.hidden=false})
    return button
  })

  function display(next){
    turn=next
    const view=views[turn],degrees=turn*90
    tile.dataset.turn=turn
    tile.setAttribute('aria-label',item.name+' at '+degrees+'°. Rotate 90°')
    angle.textContent=degrees+'°'
    footprint.textContent=size(view).join(' × ')+' tiles'
    previews.forEach((b,i)=>b.setAttribute('aria-pressed',String(turn===i)))
    picture.replaceChildren()
    download.removeAttribute('href')
    download.download='BlockShire-'+item.id+(turn?'-'+degrees:'')+'.png'
    if(!turn){
      const image=el(picture,'img')
      image.alt=item.name
      image.src=item.art
      download.href=item.art
    }else{
      const canvas=el(picture,'canvas')
      canvas.setAttribute('aria-hidden','true')
      draw(canvas,view).then(()=>{
        // A rapid angle or item change may have superseded this decode.
        if(canvas.isConnected)download.href=canvas.toDataURL('image/png')
      }).catch(()=>{error.hidden=false})
    }
  }
  display(turn)
  return display
}
