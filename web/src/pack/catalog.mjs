// Each image URL points at an unmodified NFT image from the QA-001 manifest.
// The visual palette only identifies the collection, never odds or rarity.
const root = new URL('../../art/', import.meta.url)
export const item = path => new URL('items/'+path+'.png', root).href
const races = '人类 森灵 龙裔 月兔 星翼 夜魅 岩灵 海妖 兽人 花精 机巧 雪灵 虚空'.split(' ')
const regions = ['风车牧场 · 萤火古林','椰风牧场 · 落潮秘窟','雪松牧场 · 极光遗迹']
const types = ['创世角色', '小屋', '农场']
const symbols = ['icons/backpack', 'icons/cottage', 'crops/wheat']
const records =
[
  [0,"Aster","Aster","characters/genesis/00-aster.png"],
  [1,"Elowen","Elowen","characters/genesis/01-elowen.png"],
  [2,"Kael","Kael","characters/genesis/02-kael.png"],
  [3,"Luna","Luna","characters/genesis/03-luna.png"],
  [4,"Orion","Orion","characters/genesis/04-orion.png"],
  [5,"Nyx","Nyx","characters/genesis/05-nyx.png"],
  [6,"Flint","Flint","characters/genesis/06-flint.png"],
  [7,"Marina","Marina","characters/genesis/07-marina.png"],
  [8,"Fenrir","Fenrir","characters/genesis/08-fenrir.png"],
  [9,"Flora","Flora","characters/genesis/09-flora.png"],
  [10,"Zero","Zero","characters/genesis/10-zero.png"],
  [11,"Yuki","Yuki","characters/genesis/11-yuki.png"],
  [12,"Void","Void","characters/genesis/12-void.png"],
  [1000,"小木屋","Wooden Cottage","nft/houses/wooden-cottage.png"],
  [1001,"洋房","Country Manor","nft/houses/country-manor.png"],
  [1002,"神秘树屋","Mystic Treehouse","nft/houses/mystic-treehouse.png"],
  [2000,"翠绿平原","Emerald Plains","scenes/farms/green-plains.webp"],
  [2001,"阳光海岸","Sunshore Coast","scenes/farms/sunny-coast.webp"],
  [2002,"霜雪高地","Frostpeak Highlands","scenes/farms/frost-highlands.webp"]
]
export const catalog = new Map(records.map(([id,name,en,path])=>{
  const kind = Math.floor(id/1000)
  const traits = kind===0 ? [['种族',races[id]]] : kind===1 ? [['房型',en]] :
    [['地形',en], ...regions[id-2000].split(' · ').map((name,i)=>[i?'秘境':'牧场',name])]
  return [id,{id,name,traits,kind,category:types[kind],standard:kind?'ERC-1155':'ERC-721',
    icon:item(symbols[kind]),url:new URL(path, root).href}]
}))
