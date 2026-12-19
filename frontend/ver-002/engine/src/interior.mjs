// The Blue Lantern and every home share the same 768 × 512 room grid.
// "unit" converts one grid interval to the scene's saved board coordinates.
const clamp=(x,lo,hi)=>lo>hi?(lo+hi)/2:Math.max(lo,Math.min(x,hi))
export const spritePitch=unit=>3*unit/2.045
export const interiorSpeed=(unit,run)=>unit*(run?144:84)*512/376

export function interiorFrame(actor,cssWidth,cssHeight,unit,previous,dt,reduced=false,zoom=1){
  const scale=clamp(Math.min(cssHeight/720,cssWidth/660),.54,2)*zoom
  const w=cssWidth*unit/(2.045*scale),h=cssHeight*unit/(2.045*scale)
  // Use the native editor board's centre. Its 16:9 gutter is not playable.
  const boardWidth=unit===376/512?669:836
  const origin=(boardWidth-768*unit)/2
  const targetX=clamp(actor.x-w*.465,origin-w*.15,origin+768*unit-w*.85)
  const targetY=clamp(actor.y-h*.47,-h*.13,512*unit-h*.85)
  const snap=reduced||!previous||previous.w!==w||previous.h!==h
  const ease=snap?1:1-Math.exp(-9*dt)
  return {
    x:snap?targetX:previous.x+(targetX-previous.x)*ease,
    y:snap?targetY:previous.y+(targetY-previous.y)*ease,
    w,h,actorScale:spritePitch(unit)
  }
}

export function destinationMarker(c,x,y,unit){
  c.save()
  c.translate(x,y);c.scale(unit,unit)
  c.strokeStyle='#ffe49e';c.lineWidth=.95
  c.beginPath();c.moveTo(-11,0);c.lineTo(0,-4.5);c.lineTo(11,0);c.lineTo(0,4.5)
  c.closePath();c.stroke();c.fillStyle='#ffe49e';c.fillRect(-1,-.67,2,1.34)
  c.restore()
}
export function passageArrow(c,x,y,direction,t,highlight=false){
  c.save();c.translate(x,y)
  if(direction==='left')c.rotate(-Math.PI/2)
  if(direction==='right')c.rotate(Math.PI/2)
  if(direction==='down')c.scale(1,-1)
  c.translate(0,Math.sin(t*3)*1.9)
  for(let i=-3;i<=3;i++){
    c.fillStyle='#291828';c.fillRect(i*2-2,Math.abs(i)*1.5-4,4,5)
  }
  for(let i=-3;i<=3;i++){
    c.fillStyle=highlight?'#fff8c0':'#ffda78';c.fillRect(i*2-1,Math.abs(i)*1.5-3,2,2.5)
  }
  c.restore()
}
