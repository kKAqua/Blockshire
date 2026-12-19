import {plans} from './layout.mjs'

function room(name,floor,sheet){
  const geometry=plans[sheet]
  return {name,floor,sheet,...geometry,stairs:geometry.paths.find(p=>p.style==='stair')||null}
}
export const homes=[
  [room('Hearth Room',1,'hearth-room')],
  [room('Grand Hall',1,'great-room'),
   room('Harvest Kitchen',1,'harvest-kitchen'),
   room('Canopy Suite',2,'canopy-suite')],
  [room('Root Hall',1,'root-hall'),
   room('Alchemy Study',2,'alchemy-study'),
   room('Garden Loft',2,'garden-loft'),
   room('Bough Bedroom',3,'bough-bedroom'),
   room('Observatory',3,'observatory')]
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
