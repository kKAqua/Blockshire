import published from '../../../../frontend/ver-005/game/design/published.mjs'

// Screen-facing directions and clip names follow the published Genesis cast.
// Each cell is anchored at the soles, including Zero's taller transparent cap.
const faces=['front','left','back','right']
const preference=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')

export function genesisPose(id,face,moving,time=0,stride=0,reduced=preference?.matches){
 const {cell:[w,h],anchor:[ax,ay],clips}=published.cast[id]
 const clip=clips[faces[face]+(moving&&!reduced?'-walk':'-idle')]
 // The world renderer has a 1:1 pitch. Zoom is applied only after sampling
 // the cell. Zero advances by world distance, the other rigs by milliseconds.
 const phase=reduced?0:(clip.distance?stride:time)%clip.length
 const [sx,sy]=clip.stops.find(stop=>phase<stop[2])??clip.stops[0]
 return {w,h,ax,ay,sx,sy}
}

// Market coordinates in the original trail were twice the sprite pitch.
// Keep the particles on the ground plane so foreground props can hide them.
export function drawTracks(g,m,tracks,pos,z,time){
 const market=m.style==='town',region=m.id.match(/^(?:farm|ranch|wild)-(\d)/)?.[1]
 const lifetime=market?400:region==='2'?4000:660
 g.save()
 for(const f of tracks){
  const age=(time-f.time)/lifetime
  if(age<0||age>=1)continue
  const [x,y]=pos(f.x+.5,f.y+.5)
  const dot=(u,v,w,h,color)=>{
   g.fillStyle=color
   g.fillRect(Math.round(x+u*z),Math.round(y+v*z),Math.max(1,Math.round(w*z)),Math.max(1,Math.round(h*z)))
  }
  g.globalAlpha=(market?.56:.5)*(1-age)
  if(market){
   dot(-2.5-2*age,-6*age,2.5,2,'#f9cd86')
   dot(3+1.5*age,-4*age,1.5,1.5,'#f9cd86')
  }else if(region==='2'){
   dot(f.side*3-1,0,3,2,'#859bb9')
   dot(f.side*3-1,2,3,1,'#d0e4f3')
  }else dot(f.side*3,-6*age,2,2,region==='1'?'#fef6bf':'#f7e7a2')
 }
 g.restore()
}
