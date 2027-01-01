import {onDesigns,registered,baseSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {frames} from './furniture-sprites.mjs?v=d04b8ba9a86d74f4'
// Immutable art numbers. wallet token = 1000 + id. A draft price is never an on-chain quote.
const items=[
  ['Hearth bed',96,'bed'],['Curtain wardrobe',72,'wardrobe'],
  ['Candle nightstand',24],['Sprout medallion',36,'rug'],
  ['Harvest sink',72],['Kettle stove',48],
  ['Joiner’s bench',60],['Tea table',36],
  ['Oak stool',12],['Crimson rug',24,'rug'],
  ['Oak barrel',12],['Carrot basket',8],
  ['Knitting basket',8],['Market boots',4],
  ['Drying herbs',16,'wall'],['Fiddle leaf',12],
  ['Royal canopy',120,'bed'],['Golden bud wardrobe',96,'wardrobe'],
  ['Writing desk',60],['Ivy bookcase',60],
  ['Rose armchair',36],['Velvet footstool',12],
  ['Dining chair',16],['Dining table',48],
  ['Emerald carpet',48,'rug'],['Dining bench',20],
  ['Brassbound chest',24],['Lute',24],
  ['House standard',16,'wall'],['Pendulum clock',24,'wall'],
  ['Valley painting',12,'wall'],['Hydrangea box',16],
  ['Forest bed',96,'bed'],['Window seat',36],
  ['Alchemist’s bench',96],['Apothecary',60],
  ['Brass telescope',72],['Stargazer’s desk',96],
  ['Bread oven',72],['Potting bench',48],
  ['Moss circle',36,'rug'],['Constellation rug',60,'rug'],
  ['Violet runner',24,'rug'],['Amber lantern',16,'wall'],
  ['Hanging blooms',12,'wall'],['Lavender vase',12],
  ['Potion crate',24],['Sky cabinet',72],
  ['End table',12,'table'],['Low sideboard',24,'table'],
  ['Oak worktable',36,'table'],['Wall shelf',12,'shelf'],
  ['Porcelain set',12,'accent'],['Candle',4,'accent'],
  ['Meadow jug',12,'accent'],['Stack of books',8,'accent'],
  ['Armillary sphere',24,'accent'],['Amethyst',16,'accent'],
  ['Orchard basket',8,'accent'],['Candelabrum',16,'accent'],
  ['Moon garland',16,'wall'],['Festival flags',8,'wall'],
  ['Watering can',8,'accent'],['Seedling',4,'accent']
]
// Each cell projects to a 32 × 16 diamond. Dimensions describe the support
// on the floor, independent of how tall the sprite rises above it.
const spans=[
  4,2,2,5,6,2,4,3,1,6,1,1,1,1,2,1,
  4,2,4,3,2,1,1,3,7,3,2,1,2,1,2,3,
  4,4,5,3,2,4,2,4,5,7,6,1,2,1,2,3,
  1,3,4,3,1,1,1,1,1,1,1,1,4,5,1,1
]
const depths=[
  2,1,1,5,2,1,2,2,1,4,1,1,1,1,1,1,
  3,2,1,1,2,1,1,2,4,1,1,1,1,1,1,1,
  3,2,2,1,2,2,2,2,5,6,4,1,1,1,1,1,
  1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1
]
function asset(name){
  if(typeof name==='number'&&!import.meta.url.startsWith('file:'))return new URL('../../nft/Furniture/images/'+name+'.png',import.meta.url).href
  const url=new URL('./furniture-items/'+name+'.png',import.meta.url)
  if(url.protocol!=='file:')url.searchParams.set('v','iso5')
  return url.href
}
export const FURNITURE=items.map(([name,price,kind='floor'],i)=>({
  id:i+1,name,price,width:frames[i][0]/2,height:frames[i][1]/2,kind,
  span:spans[i],deep:depths[i],sku:i+1,art:asset(1001+i)
}))
export const HOMES=[['hearth-room'],['great-room','harvest-kitchen','canopy-suite'],
  ['root-hall','alchemy-study','garden-loft','bough-bedroom','observatory']]
export const bedroom=house=>[0,2,3][house]
export const background=sheet=>new URL('./interiors/'+sheet+'.webp',import.meta.url).href
onDesigns(()=>{
  FURNITURE.splice(64,FURNITURE.length,...registered(5).map(({id,base,name,angles})=>{
    const template=FURNITURE[base-1]
    // sku indexes the original atlas and physical sockets. id is always
    // the new inventory slot and is the only number written into a layout.
    return {...template,id,name,angles,art:angles?.[0]??template.art}
  }))
})
export const stock=id=>FURNITURE.find(row=>row.id===Number(id))
export const elementary=({kind})=>kind==='wall'||kind==='shelf'
// Every placement reserves one NFT. Bit 31 binds this copy to the house.
// Keep the original 32-bit layout words readable. In the new format X
// 800..991 is a 4 px column, Y is an even scanline plus a rear-view bit.
// The 30th bit still selects the facing within a front or rear pair.
export function pack({id,x,y,room,flip,turn}){
  if(turn!=null){
    if(!Number.isInteger(turn)||turn<0||turn>3||!Number.isFinite(x)||x<0||x>764||!Number.isFinite(y)||y<0||y>510)throw RangeError('Invalid room anchor')
    x=800+Math.round(x/4)
    y=Math.round(y/2)|((turn&2)<<7)
    flip=turn&1
  }
  return (id|(x<<8)|(y<<18)|(room<<27)|(+!!flip<<30)|0x80000000)>>>0
}
export function unpack(value){
  const n=Number(value),x=n>>>8&1023,y=n>>>18&511,flip=!!(n&0x40000000)
  const slot={id:n&255,x,y,room:n>>>27&7,flip,bound:n>=2**31}
  return x>=800&&x<992?{...slot,x:(x-800)*4,y:(y&255)*2,turn:(y>>8)*2+Number(flip)}:slot
}
export function basics(house){
  const coords=[[[240,320],[344,256]],[[216,320],[312,280]],[[568,336],[664,328]]][house]
  return coords.map(([x,y],i)=>pack({id:i?2:1+house*16,x,y,room:bedroom(house),bound:true,turn:house>0&&i===1?3:0}))
}
export const isBound=word=>(Number(word)>>>31)===1
export function placementWord(word){
  if((typeof word!=='number'&&typeof word!=='bigint')||!Number.isInteger(Number(word))||word<0||word>0xffffffff)
    throw RangeError('Invalid furniture placement.')
  return (Number(word)|0x80000000)>>>0
}
export const hasCloset=words=>words?.some(word=>stock(Number(word)&255)?.kind==='wardrobe')??false
export const hasBed=(words,design)=>words?.some(word=>{
  const p=unpack(word)
  return stock(p.id)?.kind==='bed'&&p.room===bedroom(baseSlot(7,design))
})??false
export function bundleSummary(words){
  const pieces=words.filter(isBound)
  if(!pieces.length)return 'Unfurnished sale · No furniture transfers.'
  const groups=new Map()
  for(const word of pieces){
    const {id,room}=unpack(word)
    const name=(stock(id)?.name??'Furniture')+' #'+(1000+id)+' · room '+(room+1)
    groups.set(name,(groups.get(name)??0)+1)
  }
  return 'Included · '+pieces.length+' placed · '+[...groups].map(([name,n])=>name+(n>1?' ×'+n:'')).join(' / ')+'.'
}
export function direction(p){return p.turn??Number(!!p.flip)}
export function size(p){
  const a=p.span??1,b=p.deep??1
  return direction(p)%2?[b,a]:[a,b]
}
export function oriented(p){
  const turn=direction(p),i=p.sku-1
  if(p.angles)return {...p,turn,flip:!!(turn&1),art:p.angles[turn],crop:null}
  if(!turn)return {...p,turn,flip:false,art:FURNITURE[i].art,crop:null}
  const [w,h,row]=frames[i]
  return {...p,turn,flip:!!(turn&1),art:asset('iso-'+(i>>3)),crop:[(turn-1)*w,row,w,h]}
}
export function objects(words,house){
  return (words??basics(house)).slice(0,64).map((word,index)=>{
    const p=unpack(word),spec=stock(p.id)
    if(!spec||!HOMES[house]?.[p.room]||p.x>=768)return null
    return oriented({...p,...spec,id:p.id,index})
  }).filter(Boolean)
}
export function tileBox(p,inset=0){
  const [a,b]=size(p),x=p.x,y=p.y-4*(a+b)
  const u=a*8-inset,v=b*8-inset
  return [[x-u-v,y+(v-u)/2],[x-u+v,y-(u+v)/2],[x+u+v,y+(u-v)/2],[x+u-v,y+(u+v)/2]]
}
export function footprint(p){
  if(elementary(p)||p.kind==='rug'||p.kind==='accent')return null
  return tileBox(p,1)
}
export function surface(q){return q.kind==='table'||q.kind==='shelf'}
// Surface sockets are centres of the same floor cells, raised by model height.
// Keep local row/column indices so a quarter-turn carries the contents with it.
export function sockets(q){
  if(!surface(q))return []
  const z=({49:22,50:24,51:26,52:14})[q.sku]
  const slots=[]
  for(let a=0;a<q.span;a++)for(let b=0;b<q.deep;b++){
    const i=(a+.5-q.span/2)*16,j=(b+.5-q.deep/2)*16
    const [u,v]=[[i,j],[-j,i],[-i,-j],[j,-i]][direction(q)]
    slots.push({x:q.x+u-v,y:q.y-4*(q.span+q.deep)-z+(u+v)/2+8})
  }
  return slots
}
export function socketIndex(q,p){
  return p.kind==='accent'?sockets(q).findIndex(s=>s.x===p.x&&s.y===p.y):-1
}
export function supports(q,p){return socketIndex(q,p)!==-1}
export function carry(from,to,p){
  const slot=sockets(to)[socketIndex(from,p)]
  if(!slot)return null
  return oriented({...p,...slot,turn:(direction(p)+direction(to)-direction(from)+4)%4})
}
export function order(p){
  if(p.kind==='rug')return -4096+p.y
  if(elementary(p))return -2048+p.y
  return p.y
}
export function sortObjects(items){
  return items.map(p=>{
    if(p.kind!=='accent')return p
    const support=items.find(q=>supports(q,p))
    return {...p,depth:support?order(support)+.5:p.y}
  }).sort((a,b)=>(a.depth??order(a))-(b.depth??order(b)))
}
