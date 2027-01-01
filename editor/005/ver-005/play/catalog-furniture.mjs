import {stock,oriented} from './furniture.mjs?v=d04b8ba9a86d74f4'
export {texture} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {parsePixels,texture} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'

export async function prepareFurniture(rows){
  if(typeof Image==='undefined')return rows
  const cache=new Map(),out=[]
  async function render(row,turn,recipe){
    const {art,crop}=oriented({...stock(row.base),turn})
    if(!cache.has(art)){
      const image=new Image()
      image.src=art
      cache.set(art,image.decode().then(()=>image))
    }
    const source=await cache.get(art)
    const rect=crop??[0,0,source.naturalWidth,source.naturalHeight]
    const canvas=document.createElement('canvas')
    const width=canvas.width=rect[2],height=canvas.height=rect[3]
    const ctx=canvas.getContext('2d')
    ctx.drawImage(source,...rect,0,0,width,height)
    const image=ctx.getImageData(0,0,width,height)
    texture(image.data,width,height,recipe)
    ctx.putImageData(image,0,0)
    return canvas.toDataURL('image/png')
  }
  for(const row of rows){
    if(row.kind!==5||!row.pixels||row.pixels==='0x'||row.angles){out.push(row);continue}
    const recipe=parsePixels(row.pixels)
    const angles=await Promise.all([0,1,2,3].map(turn=>render(row,turn,recipe)))
    out.push({...row,angles})
  }
  return out
}
