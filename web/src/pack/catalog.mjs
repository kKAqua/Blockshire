// Each image URL points at an unmodified NFT image from the QA-001 manifest.
// The visual palette only identifies the collection, never odds or rarity.
const root = new URL('../../art/', import.meta.url)
export const item = path => new URL('items/'+path+'.png', root).href
// English display labels. Original names and IDs come from art/manifest.json.
const races = ['Human','Forest Spirit','Dragonkin','Moon Rabbit','Starwing','Night Spirit','Stone Spirit','Siren','Orc','Flower Sprite','Automaton','Snow Spirit','Void']
const regions = [
  ['Plains','Windmill Ranch','Firefly Forest'],
  ['Coast','Palm Breeze Ranch','Tidal Cavern'],
  ['Highlands','Cedar Ranch','Aurora Ruins']
]
const types = ['Character', 'Cottage', 'Farm']
const symbols = ['icons/backpack', 'icons/cottage', 'crops/wheat']
const records =
[
  [0,"Aster","characters/genesis/00-aster.png"],
  [1,"Elowen","characters/genesis/01-elowen.png"],
  [2,"Kael","characters/genesis/02-kael.png"],
  [3,"Luna","characters/genesis/03-luna.png"],
  [4,"Orion","characters/genesis/04-orion.png"],
  [5,"Nyx","characters/genesis/05-nyx.png"],
  [6,"Flint","characters/genesis/06-flint.png"],
  [7,"Marina","characters/genesis/07-marina.png"],
  [8,"Fenrir","characters/genesis/08-fenrir.png"],
  [9,"Flora","characters/genesis/09-flora.png"],
  [10,"Zero","characters/genesis/10-zero.png"],
  [11,"Yuki","characters/genesis/11-yuki.png"],
  [12,"Void","characters/genesis/12-void.png"],
  [1000,"Wooden Cottage","nft/houses/wooden-cottage.png"],
  [1001,"Country Manor","nft/houses/country-manor.png"],
  [1002,"Mystic Treehouse","nft/houses/mystic-treehouse.png"],
  [2000,"Emerald Plains","scenes/farms/green-plains.webp"],
  [2001,"Sunshore Coast","scenes/farms/sunny-coast.webp"],
  [2002,"Frostpeak Highlands","scenes/farms/frost-highlands.webp"]
]
export const catalog = new Map(records.map(([id,name,path])=>{
  const kind = Math.floor(id/1000)
  const traits = kind===0 ? [['Race',races[id]]] : kind===1 ?
    [['Home type',['Cottage','Manor','Treehouse'][id-1000]]] :
    ['Terrain','Ranch','Realm'].map((label,i)=>[label,regions[id-2000][i]])
  return [id,{id,name,traits,kind,category:types[kind],standard:kind?'ERC-1155':'ERC-721',
    icon:item(symbols[kind]),url:new URL(path, root).href}]
}))
