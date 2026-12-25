// This view is shared by the Studio, the asset browser and the toolbox.
import {outfits,headwear} from './wardrobe-catalog.mjs'
import {shopItems} from '../../ver-004/play/boutique-catalog.mjs?v=collections1'

export const goods=shopItems(outfits,headwear)
export const collections=['Apparel','Furniture']
export const collectionItems=name=>goods.filter(item=>item.collection===name)
export const byId=id=>goods.find(item=>item.id===Number(id))
export const starterBeds=[1001,1017,1033]
export const starterCloset=1002
export const starterHome=id=>id===starterCloset?'all three house designs':
  ['Cabin','Villa','Treehouse'][starterBeds.indexOf(id)]
export const designKey=item=>item.collection+'/1/'+item.id
export function imageOf(item){
  if(item.art)return item.art
  return new URL('../../ver-004/play/wardrobe-items/'+item.id+'.svg',import.meta.url).href
}
