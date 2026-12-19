import {plans} from './layout.mjs'

// Place each threshold on the painted floor and its arrival point several
// steps inside the same room, clear of the trigger in either direction.
function opening(style,to,x,y,rect,landingX,landingY,face='front'){
  return {style,to,at:{x,y},rect,landing:{x:landingX,y:landingY,face}}
}
const outside=(x,y)=>opening('front',-1,x,y,[x-54,405,x+54,470],x,367,'back')
function room(name,floor,sheet,x,y,...paths){
  return {name,floor,sheet,spawn:{x,y},...plans[sheet],paths,stairs:paths.find(p=>p.style==='stair')||null}
}
export const homes=[
  [room('Hearth Room',1,'hearth-room',416,327,
    outside(412,445))],
  [room('Grand Hall',1,'great-room',421,325,
    outside(411,441),
    opening('arch',1,700,213,[640,80,760,237],612,255,'left'),
    opening('stair',2,302,211,[268,18,424,228],341,263)),
   room('Harvest Kitchen',1,'harvest-kitchen',422,323,
    opening('arch',0,190,235,[135,80,230,261],256,276,'right')),
   room('Canopy Suite',2,'canopy-suite',457,300,
    opening('down',0,248,373,[138,347,333,470],256,319,'back'))],
  [room('Root Hall',1,'root-hall',410,316,
    outside(413,433),
    opening('stair',1,154,257,[18,26,200,275],218,292,'right')),
   room('Alchemy Study',2,'alchemy-study',413,313,
    opening('down',0,140,345,[3,306,195,428],188,296,'back'),
    outside(418,438),
    opening('arch',2,656,187,[600,45,712,206],586,231,'left')),
   room('Garden Loft',2,'garden-loft',418,318,
    opening('arch',1,144,232,[94,95,196,256],214,273,'right'),
    opening('stair',3,661,236,[628,28,771,250],597,280,'left')),
   room('Bough Bedroom',3,'bough-bedroom',417,308,
    opening('down',2,618,363,[573,340,710,452],577,313,'back'),
    opening('arch',4,205,198,[149,83,260,217],272,243,'right')),
   room('Observatory',3,'observatory',419,310,
    opening('arch',3,667,158,[613,47,731,180],597,208,'left'))]
]
export function roomFor(s){return homes[s.house]?.[s.room??0]||homes[s.house]?.[0]}
export function address(r){return r.floor+'F · '+r.name}
for(const list of homes)for(const r of list)for(const p of r.paths){
  p.destination=p.to<0?'Farm':address(list[p.to])
  p.kind=p.to<0?'exit':p.style==='stair'?'stairs':'passage'
}
export function downstairs(s){
  const room=roomFor(s)
  if(!room||room.floor===1)return -1
  // A shared landing also serves the other rooms on this floor.
  const landing=homes[s.house].find(r=>r.floor===room.floor&&r.paths.some(p=>p.style==='down'))
  return landing.paths.find(p=>p.style==='down').to
}
export function insideStairs(s,x,y){
  const stair=roomFor(s)?.stairs
  if(!stair)return false
  const [l,t,r,b]=stair.rect
  return x>=l&&x<=r&&y>=t&&y<=b
}
