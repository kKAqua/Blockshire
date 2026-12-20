import {faces,actions,drawPose,decodeMotion,timing} from '../pet-motion.mjs?v=flight1'
import {study,cadence,flying,generatedFlight,frameAt,flightAtlas} from '../pet-flight.mjs?v=6'
import {resolveFlight,previewFlight} from './flight-upgrade.mjs?v=1'
const $=id=>document.getElementById(id)
const title=t=>t[0].toUpperCase()+t.slice(1)
const cache=new Map()
export function proposal(id){
  if(!cache.has(id))cache.set(id,study(id))
  return cache.get(id)
}
export function motionPanel({stage,edit,swap,restore,download,report,upgrade}){
  const tab=document.createElement('button'),box=document.createElement('section')
  tab.id='hMotion';tab.className='metal';tab.textContent='Motion'
  tab.onclick=()=>edit('motion')
  $('hCompose').before(tab)
  box.id='motionPane'
  box.innerHTML=`<div class="motionRow">
    <button class="metal" id="playPose"></button>
    <button class="metal" id="prevPose" aria-label="Previous frame">◀</button>
    <button class="metal" id="stepPose" aria-label="Next frame">▶</button>
    <select id="playSpeed" aria-label="Playback speed"><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option></select>
    <button class="metal" id="flipPose" aria-pressed="false">Mirror side</button>
  </div><div id="poseGrid"></div>
  <div class="motionRow">
    <select id="clipName" aria-label="Animation clip"></select>
    <button id="exportStrip" class="metal">PNG strip</button>
    <button id="swapStrip" class="metal">Replace</button>
    <button id="studyReset" class="metal" title="Load the new portrait and all six clips into this draft">Use new art</button>
    <button id="flightPreview" class="metal" hidden>Preview latest flight</button>
  </div><div class="motionHelp">8 square frames per strip · Select a pose to enlarge.</div>
  <dialog id="poseDialog"><div class="motionRow"><strong></strong><button class="metal">Close</button></div><canvas width="320" height="320"></canvas>
      <div class="motionRow"><button class="metal" id="zoomPrev" aria-label="Previous pose">◀</button><button class="metal" id="zoomPlay">Pause</button><button class="metal" id="zoomNext" aria-label="Next pose">▶</button><output id="zoomStep"></output></div></dialog>`
  $('hLayout').before(box)
  const cells=[],grid=$('poseGrid'),dialog=$('poseDialog'),clip=$('clipName')
  const close=()=>dialog.close()
  dialog.querySelector('button').onclick=close
  let atlas,art,code,epoch=0,t=0,last=0,paused=false,mirror=false,zoom=null,generated=new Set()
  const preview=$('flightPreview'),params=new URLSearchParams(location.search)
  let latest=params.get('flight')==='latest',initial=true,working
  const species=()=>Number(code?.slice(1))
  const duration=a=>cadence(species(),a)
  for(const action of actions){
    const line=document.createElement('div')
    line.className='poseLabel'
    line.innerHTML='<strong>'+title(action)+'</strong><span>'+timing[action]+' ms</span><output></output>'
    grid.append(line)
    for(const face of faces){
      const name=face+'-'+action,label=title(action)+' · '+title(face)
      const b=document.createElement('button')
      b.className='pose';b.setAttribute('aria-label',label)
      b.innerHTML='<canvas width="160" height="160"></canvas><span>'+title(face)+'</span>'
      const data={face,action,name,canvas:b.firstChild,out:line.lastChild}
      cells.push(data);grid.append(b)
      b.onclick=()=>{clip.value=name;zoom=data;dialog.querySelector('strong').textContent=code+' · '+b.getAttribute('aria-label');dialog.showModal();paint()}
      clip.add(new Option(label,name))
    }
  }
  clip.value='side-walk'
  function draw(canvas,c,f){
    const ctx=canvas.getContext('2d'),w=canvas.width
    ctx.clearRect(0,0,w,w)
    ctx.save()
    if(mirror&&c.face==='side'){ctx.translate(w,0);ctx.scale(-1,1)}
    if(c.action==='walk'&&generated.has(c.face)){
      const id=species(),image=flightAtlas(id,c.face,frameAt(id,t)).frame.img
      ctx.imageSmoothingEnabled=false
      ctx.drawImage(image,0,0,w,w)
    }else drawPose(ctx,atlas,c.face,c.action,f,0,0,w)
    ctx.restore()
  }
  function paint(){
    stage.update(atlas,t,generated)
    if(!atlas)return
    for(const c of cells){
      const f=Math.floor(t/duration(c.action))%8
      draw(c.canvas,c,f)
      const counter=(f+1)+' / 8'
      if(c.face==='front'&&c.out.textContent!==counter)c.out.textContent=counter
      if(dialog.open&&zoom===c){
        draw(dialog.querySelector('canvas'),c,f)
        if($('zoomStep').textContent!==counter)$('zoomStep').textContent=counter
      }
    }
  }
  function tick(now){
    requestAnimationFrame(tick)
    if(atlas&&!paused&&!document.hidden){
      const before=t
      t+=Math.min(now-last,100)*Number($('playSpeed').value)
      // Four subframes per exported flight pose. All views share this clock.
      const interval=duration('walk')/(generated.size?4:2)
      if(Math.floor(before/interval)!==Math.floor(t/interval)||
          Math.floor(before/duration('idle'))!==Math.floor(t/duration('idle')))paint()
    }
    last=now
  }
  function pause(v){paused=v;stage.playback(v);$('zoomPlay').textContent=$('playPose').textContent=paused?'Play':'Pause'}
  // Stage deltas are in walk-frame units. Remove floating point error before
  // seeking so a 60 ms step cannot land just before the intended frame.
  stage.bind({pause,step:amount=>step(Math.round(amount*timing.walk*1000)/1000),reset:()=>{t=0;paint()}})
  pause(matchMedia('(prefers-reduced-motion:reduce)').matches)
  $('playPose').onclick=()=>pause(!paused)
  function step(delta){
    pause(true)
    const ms=Math.abs(delta)
    const next=Math.floor(t/ms+1e-8)+Math.sign(delta)
    t=(next<0?7:next)*ms
    paint()
  }
  const clipStep=(action,sign)=>step(sign*duration(action))
  $('zoomPlay').onclick=()=>pause(!paused)
  $('zoomPrev').onclick=()=>clipStep(zoom.action,-1)
  $('zoomNext').onclick=()=>clipStep(zoom.action,1)
  $('stepPose').onclick=()=>clipStep(clip.value.split('-')[1],1)
  $('prevPose').onclick=()=>clipStep(clip.value.split('-')[1],-1)
  $('flipPose').onclick=e=>{mirror=!mirror;e.currentTarget.setAttribute('aria-pressed',String(mirror));paint()}
  $('swapStrip').onclick=()=>swap(clip.value)
  $('studyReset').onclick=restore
  $('exportStrip').onclick=()=>{
    const k=clip.value
    if(!art[k])return report('This direction uses a single still. Choose Use new art or replace the strip.',true)
    const name=flying(species())?k.replace(/-walk$/,'-fly'):k
    download(art[k],code+'-'+name+'.png')
  }
  requestAnimationFrame(tick)
  preview.onclick=()=>{
    latest=!latest
    refresh(working,code,true)
  }
  async function refresh(a,id,toggle=false){
    const n=++epoch
    if(!initial&&!toggle)latest=false
    initial=false
    art=null;code=id
    preview.hidden=true
    $('exportStrip').disabled=true
    const row=grid.querySelectorAll('.poseLabel')[1],label=flying(species())?'Fly':'Walk'
    row.firstChild.textContent=label
    row.children[1].textContent=duration('walk')+' ms'
    for(const [i,c] of cells.entries())if(c.action==='walk'){
      const text=label+' · '+title(c.face)
      clip.options[i].textContent=text
      c.canvas.parentElement.setAttribute('aria-label',text)
    }
    t=0;atlas=null;generated=new Set();stage.update(null,t,generated)
    if(dialog.open)close()
    for(const c of cells)c.canvas.getContext('2d').clearRect(0,0,160,160)
    try{
      const pet=species(),resolved=await resolveFlight(pet,a)
      if(n!==epoch)return
      working=resolved
      const custom=flying(pet)&&faces.some(face=>!generatedFlight(pet,resolved,face))
      const showing=custom&&latest
      const display=showing?previewFlight(pet,resolved):resolved
      const result=await decodeMotion(display)
      if(n!==epoch)return
      if(resolved!==a)upgrade(a,resolved)
      art=display
      preview.hidden=!custom
      preview.textContent=showing?'Show my clips':'Preview latest flight'
      preview.setAttribute('aria-pressed',String(showing))
      $('exportStrip').disabled=false
      if(flying(pet))generated=new Set(faces.filter(face=>generatedFlight(pet,art,face)))
      atlas=result;paint()
      box.querySelector('.motionHelp').textContent=showing?'Preview only · Your saved clips are unchanged.':
        (cells.every(c=>art[c.name])?'8 square frames per strip':'Missing strips use the still view')+' · Select a pose to enlarge.'
    }catch(e){if(n===epoch)report('Motion could not load. Check your six strips.',true)}
  }
  return refresh
}
