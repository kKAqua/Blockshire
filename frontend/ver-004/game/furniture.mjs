// Immutable art numbers. wallet token = 1000 + id. A draft price is never an on-chain quote.
const items=[
  ['Hearth bed',96,108,99,'bed'],['Curtain wardrobe',72,57,83,'wardrobe'],
  ['Candle nightstand',24,48,46],['Sprout medallion',36,162,93,'rug'],
  ['Harvest sink',72,151,88],['Kettle stove',48,60,73],
  ['Joiner’s bench',60,109,93],['Tea table',36,87,76],
  ['Oak stool',12,31,29],['Crimson rug',24,164,95,'rug'],
  ['Oak barrel',12,45,52],['Carrot basket',8,38,44],
  ['Knitting basket',8,31,37],['Market boots',4,32,25],
  ['Drying herbs',16,65,60,'wall'],['Fiddle leaf',12,41,47],
  ['Royal canopy',120,133,145,'bed'],['Golden bud wardrobe',96,74,114,'wardrobe'],
  ['Writing desk',60,94,80],['Ivy bookcase',60,84,117],
  ['Rose armchair',36,61,78],['Velvet footstool',12,36,28],
  ['Dining chair',16,39,56],['Dining table',48,87,73],
  ['Emerald carpet',48,179,107,'rug'],['Dining bench',20,66,35],
  ['Brassbound chest',24,59,49],['Lute',24,26,59],
  ['House standard',16,45,76,'wall'],['Pendulum clock',24,32,64,'wall'],
  ['Valley painting',12,36,36,'wall'],['Hydrangea box',16,62,46],
  ['Forest bed',96,120,110,'bed'],['Window seat',36,109,70],
  ['Alchemist’s bench',96,136,100],['Apothecary',60,85,94],
  ['Brass telescope',72,67,90],['Stargazer’s desk',96,121,103],
  ['Bread oven',72,69,78],['Potting bench',48,106,92],
  ['Moss circle',36,170,95,'rug'],['Constellation rug',60,222,130,'rug'],
  ['Violet runner',24,163,97,'rug'],['Amber lantern',16,29,49,'wall'],
  ['Hanging blooms',12,46,66,'wall'],['Lavender vase',12,32,54],
  ['Potion crate',24,56,46],['Sky cabinet',72,75,86],
  ['End table',12,41,42,'table'],['Low sideboard',24,81,59,'table'],
  ['Oak worktable',36,103,70,'table'],['Wall shelf',12,72,37,'shelf'],
  ['Porcelain set',12,35,26,'accent'],['Candle',4,19,25,'accent'],
  ['Meadow jug',12,26,33,'accent'],['Stack of books',8,25,22,'accent'],
  ['Armillary sphere',24,33,42,'accent'],['Amethyst',16,27,29,'accent'],
  ['Orchard basket',8,30,29,'accent'],['Candelabrum',16,32,40,'accent'],
  ['Moon garland',16,107,55,'wall'],['Festival flags',8,122,55,'wall'],
  ['Watering can',8,31,25,'accent'],['Seedling',4,19,22,'accent']
]
export const FURNITURE=items.map(([name,price,width,height,kind='floor'],i)=>({
  id:i+1,name,price,width,height,kind,art:new URL('./furniture-items/'+(1001+i)+'.png',import.meta.url).href
}))
export const HOMES=[['hearth-room'],['great-room','harvest-kitchen','canopy-suite'],
  ['root-hall','alchemy-study','garden-loft','bough-bedroom','observatory']]
export const bedroom=house=>[0,2,3][house]
export const background=sheet=>new URL('./interiors/'+sheet+'.webp',import.meta.url).href
export const stock=(id,house=0,starter=false)=>FURNITURE[starter&&id===1?house*16:id-1]
export const elementary=({kind})=>kind==='wall'||kind==='shelf'
export function pack({id,x,y,room,flip,starter}){
  return (id|(x<<8)|(y<<18)|(room<<27)|(+!!flip<<30)|(+!!starter<<31))>>>0
}
export function unpack(value){
  const n=Number(value)
  return {id:n&255,x:n>>>8&1023,y:n>>>18&511,room:n>>>27&7,flip:!!(n&0x40000000),starter:n>=2**31}
}
export function basics(house){
  const coords=[[[248,300],[341,248]],[[199,316],[311,279]],[[568,306],[672,321]]][house]
  return coords.map(([x,y],i)=>pack({id:i+1,x,y,room:bedroom(house),starter:true,flip:house>0&&i===1}))
}
export function objects(words,house){
  return (words??basics(house)).slice(0,64).map((word,index)=>{
    const p=unpack(word),spec=stock(p.id,house,p.starter)
    if(!spec||!HOMES[house]?.[p.room]||p.x>=768||p.starter&&(p.id>2||p.room!==bedroom(house)))return null
    return {...p,...spec,id:p.id,index}
  }).filter(Boolean)
}
// The anchor is the centre of the bottom edge. Only the base blocks movement.
export function footprint(p){
  if(elementary(p)||p.kind==='rug'||p.kind==='accent')return null
  const x=p.x,y=p.y-3,w=Math.round(p.width*.42),h=Math.max(6,Math.round(p.width*(p.kind==='bed'?.20:.21)))
  return [[x-w,y-h],[x,y-2*h],[x+w,y-h],[x,y]]
}
export function order(p){
  if(p.kind==='rug')return -4096+p.y
  if(elementary(p))return -2048+p.y
  return p.y
}
export function sortObjects(items){
  return items.map(p=>{
    if(p.kind!=='accent')return p
    // A prop on a tabletop renders after its support, even behind its lower edge.
    const support=items.find(q=>q.kind==='table'&&Math.abs(p.x-q.x)<=q.width*.45&&
      Math.abs(p.y-(q.y-q.height*.72))<q.height*.28)
    return {...p,depth:support?support.y+.5:p.y}
  }).sort((a,b)=>(a.depth??order(a))-(b.depth??order(b)))
}
