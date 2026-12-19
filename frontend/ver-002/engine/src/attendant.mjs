// The Blue Lantern host.png, 27 × 47 cells, soles at (12, 38).
// The original Blue Lantern host.json defines 9 key poses held for 246 ticks.
const track=[[0,0],[47,1],[51,2],[56,3],[60,4],[65,5],[69,6],[74,7],[78,8],[83,0],[101,1],[105,2],[110,3],[114,4],[119,5],[123,6],[128,7],[132,8],[137,0]]
export function maidPose(t){
  const tick=Math.floor(t*60)%246
  let frame=0
  for(const [start,index] of track){if(start>tick)break;frame=index}
  return frame
}
export function drawMaid(c,atlas,maid,clock,reduced){
  const pose=reduced?0:maidPose(clock)
  c.save()
  c.translate(maid.x,maid.y)
  c.scale(maid.scale,maid.scale)
  c.imageSmoothingEnabled=false
  c.fillStyle='#24142963';c.beginPath();c.ellipse(0,0,10,3,0,0,Math.PI*2);c.fill()
  c.drawImage(atlas,pose*27,0,27,47,-12,-38,27,47)
  c.restore()
}
