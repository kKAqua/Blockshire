// The actor is anchored at the feet. Aim from the middle of the sprite,
// ignoring the small vertical bob of the walk animation.
const roomScale=[1.83,1.53,1.39]

export function bindFacing(canvas,signal){
  let pointer=null,face=null,box=null
  const reset=()=>{pointer=null;face=null;box=null}
  const invalidate=()=>{box=null}
  const win=canvas.ownerDocument?.defaultView
  function track(e){
    if(e.pointerType!=='mouse')return reset()
    if(e.type==='pointerenter'||e.type==='pointerdown')invalidate()
    pointer={x:e.clientX,y:e.clientY}
  }
  for(const event of ['pointerenter','pointermove','pointerdown','pointerup']){
    canvas.addEventListener(event,track,{signal})
  }
  canvas.addEventListener('pointerleave',reset,{signal})
  canvas.addEventListener('pointercancel',reset,{signal})
  win?.addEventListener('resize',invalidate,{signal})
  win?.addEventListener('scroll',invalidate,{signal,capture:true,passive:true})
  win?.addEventListener('blur',reset,{signal})
  signal?.addEventListener('abort',reset,{once:true})

  function update(state,view){
    const a=state.actor
    if(!pointer||!a||a.walk||!view||signal?.aborted)return
    // Project screen coordinates each frame, even with a stationary mouse.
    // CSS size and render density are independent of the camera's world units.
    box??=canvas.getBoundingClientRect()
    const u=(pointer.x-box.left)/box.width,v=(pointer.y-box.top)/box.height
    // Pointer capture can deliver drag events past the edge of the canvas.
    if(!(u>=0&&u<1&&v>=0&&v<1))return reset()
    const scale=state.actorScale??view.actorScale??(state.indoor?roomScale[state.house]??1:1)
    const dx=view.x+u*view.w-a.x,dy=view.y+v*view.h-a.y+20*scale
    const x=Math.abs(dx),y=Math.abs(dy)
    if(x*x+y*y>16*scale*scale){
      // Keep the previous axis near a diagonal to avoid alternating sprites
      // as the camera advances one pixel at a time.
      const wasSide=face==='left'||face==='right'
      const side=face===null?x>y:wasSide?x*1.18>y:x>y*1.18
      face=side?(dx<0?'left':'right'):(dy<0?'back':'front')
    }
    if(face)a.face=face
  }
  return {update,reset}
}
