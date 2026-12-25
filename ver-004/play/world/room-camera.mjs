// The Editor stores an interior in a 836 × 470 board. Only the middle
// 768 × 512 logical pixels are art. The Blue Lantern uses a different board.
// Inject this same pure function into both isolated home renderers.
export function homeFrame(actor,cssWidth,cssHeight,unit,previous,dt,reduced=false,zoom=1,props=[]){
  const clamp=(n,lo,hi)=>Math.min(Math.max(n,lo),hi)
  const scale=clamp(Math.min(cssHeight/720,cssWidth/660),.54,2)*zoom
  // Preserve the walking camera's normal pitch. Only if a tall or ultrawide
  // viewport exceeds the artwork, fit the limiting axis. Inset half a pixel
  // to avoid sampling beyond the board at fractional device pixel ratios.
  const pitch=Math.max(2.045*scale,cssWidth/767,cssHeight/511)
  const w=cssWidth*unit/pitch,h=cssHeight*unit/pitch
  const origin=(836-768*unit)/2
  let targetX=actor.x-w*.465,targetY=actor.y-h*.47
  // A small composition allowance keeps the starter wardrobe fully framed
  // at the treehouse landing without moving the player or zooming out.
  const wardrobe=props?.find(p=>(p.sku===2&&p.kind==='wardrobe')||p.path==='furniture-items/1002.png')
  if(wardrobe){
    const centre=origin+wardrobe.x*unit,pad=wardrobe.width*unit/2+w*.055
    if(2*pad<w)targetX+=clamp(clamp(targetX,centre+pad-w,centre-pad)-targetX,-w*.09,w*.09)
    // On a short landscape display leave space for the cabinet above
    // the player's head. Fade out the bias as they leave its side of the room.
    const near=clamp((w*.55-Math.abs(centre-targetX-w/2))/(w*.2),0,1)
    const top=(wardrobe.y-wardrobe.height)*unit
    targetY+=near*clamp(top-h*.065-targetY,-h*.24,0)
  }
  const snap=reduced||!previous||previous.w!==w||previous.h!==h
  const ease=snap?1:1-Math.exp(-9*dt)
  function follow(next,lo,hi,old){
    const goal=clamp(next,lo,hi)
    return snap?goal:clamp(old+(goal-old)*ease,lo,hi)
  }
  return {
    x:follow(targetX,origin+.5*unit,origin+767.5*unit-w,previous?.x),
    y:follow(targetY,.5*unit,511.5*unit-h,previous?.y),
    w,h,actorScale:3*unit/2.045
  }
}

// Blend screen projections, not world widths. Each point (including the
// actor's feet) follows a straight eased path. Never feed the wider frame
// back into homeFrame: the original follow camera keeps its own state.
export function roomMotion(reduced,onReturn){
  let rect,goal=0,start=0,from=0
  function amount(now){
    if(reduced||from===goal)return goal
    const t=Math.min(1,Math.max(0,(now-start)/(500*Math.abs(goal-from))))
    return from+(goal-from)*t*t*(3-2*t)
  }
  function target(box,now){
    if(box)rect=box
    const next=Number(!!box)
    if(goal===next)return
    from=amount(now)
    goal=next
    start=now
  }
  function view(frame,width,height,unit,now){
    if(!rect)return frame
    const k=amount(now)
    if(!k&&!goal){rect=null;onReturn();return frame}
    if(!k)return frame
    const left=(836-768*unit)/2
    const xScale=(1-k)*width/frame.w,yScale=(1-k)*height/frame.h
    const sx=xScale+k*rect.width/(768*unit),sy=yScale+k*rect.height/(512*unit)
    return {...frame,w:width/sx,h:height/sy,
      x:left-((left-frame.x)*xScale+k*rect.x)/sx,
      y:(frame.y*yScale-k*rect.y)/sy}
  }
  return {target,view,amount}
}

// Keep authoring's full-board fit and the shared farm, ranch and tavern
// engines unchanged. A missing or duplicated anchor means the engine changed.
export function installHomeFrame(source,props){
  const anchor=source.includes('export function createEstate(')?'export function createEstate(':'function createEstate('
  const call='interiorFrame(s.actor||roomFor(s).spawn,w,h,roomUnit,frame,dt,s.reduced,s.zoom)'
  if(source.split(anchor).length!==2||source.split(call).length!==2)throw Error('Room camera entry changed')
  return source.replace(anchor,homeFrame.toString()+'\n'+anchor)
    .replace(call,'homeFrame(s.actor||roomFor(s).spawn,w,h,roomUnit,frame,dt,s.reduced,s.zoom,'+props+')')
}

// The exterior is unlit black at every hour. Apply the cutout once, after
// the actor, fireflies, lamps, foreground rails and sky, before HUD arrows.
// This path also works on a canvas tainted by display-only room sprites.
export function homeVoid(c,v,left,unit,outline){
  if(!outline||outline.length<3)return
  c.save()
  c.globalCompositeOperation='source-over'
  c.globalAlpha=1
  c.fillStyle='#000'
  c.beginPath()
  c.rect(v.x-1,v.y-1,v.w+2,v.h+2)
  c.moveTo(left+outline[0][0]*unit,outline[0][1]*unit)
  for(let i=1;i<outline.length;i++)c.lineTo(left+outline[i][0]*unit,outline[i][1]*unit)
  c.closePath()
  c.fill('evenodd')
  c.beginPath()
  c.restore()
}

export function installHomeVoid(source,outlines){
  const start='function indoor(c,s,v,t){',pins='  drawPassages(c,s,v,t)'
  const finish="    c.fillStyle='#2f214714'\n    c.fillRect(v.x,v.y,v.w,v.h)"
  for(const block of [start,pins,finish]){
    if(source.split(block).length!==2)throw Error('Room mask entry changed')
  }
  const definitions=outlines?'const homeOutlines='+JSON.stringify(outlines)+'\n':''
  const mask=outlines?'homeOutlines[room.sheet]':'BS.scene.interior?.outline'
  return source.replace(start,definitions+homeVoid.toString()+'\n'+start)
    .replace(pins,'  if(s.customBG)drawPassages(c,s,v,t)')
    .replace(finish,finish+'\n    homeVoid(c,v,roomLeft,roomUnit,'+mask+')\n    drawPassages(c,s,v,t)')
}
