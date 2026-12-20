import {faces,actions,drawPose,decodeMotion,timing,study,cadence,flying} from '../pet-motion.mjs?v=flight1'
const $=id=>document.getElementById(id)
const title=t=>t[0].toUpperCase()+t.slice(1)
const cache=new Map()
export function proposal(id){
  if(!cache.has(id))cache.set(id,study(id))
  return cache.get(id)
}
export function motionPanel({stage,edit,swap,restore,download,report}){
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
  </div><div class="motionHelp">8 square frames per strip · Select a pose to enlarge.</div>
  <dialog id="poseDialog"><div class="motionRow"><strong></strong><button class="metal">Close</button></div><canvas width="320" height="320"></canvas>
      <div class="motionRow"><button class="metal" id="zoomPrev" aria-label="Previous pose">◀</button><button class="metal" id="zoomPlay">Pause</button><button class="metal" id="zoomNext" aria-label="Next pose">▶</button><output id="zoomStep"></output></div></dialog>`
  $('hLayout').before(box)
  const cells=[],grid=$('poseGrid'),dialog=$('poseDialog'),clip=$('clipName')
  const close=()=>dialog.close()
  dialog.querySelector('button').onclick=close
  let atlas,art,code,epoch=0,t=0,last=0,paused=false,mirror=false,zoom=null,prev=-1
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
      b.onclick=()=>{clip.value=name;zoom=data;dialog.querySelector('strong').textContent=code+' · '+label;dialog.showModal();paint()}
      clip.add(new Option(label,name))
    }
  }
  clip.value='side-walk'
  function draw(canvas,c,f){
    const ctx=canvas.getContext('2d'),w=canvas.width
    ctx.clearRect(0,0,w,w)
    ctx.save()
    if(mirror&&c.face==='side'){ctx.translate(w,0);ctx.scale(-1,1)}
    drawPose(ctx,atlas,c.face,c.action,f,0,0,w)
    ctx.restore()
  }
  function paint(){
    stage.update(atlas,t)
    if(!atlas)return
    for(const c of cells){
      const f=Math.floor(t/duration(c.action))%8
      draw(c.canvas,c,f)
      if(c.face==='front')c.out.textContent=(f+1)+' / 8'
      if(dialog.open&&zoom===c){
        draw(dialog.querySelector('canvas'),c,f)
        $('zoomStep').textContent=(f+1)+' / 8'
      }
    }
  }
  function tick(now){
    requestAnimationFrame(tick)
    if(!paused&&!document.hidden){
      t=(t+Math.min(now-last,100)*Number($('playSpeed').value))
      if(prev!==Math.floor(t/Math.min(55,duration("walk")))){paint();prev=Math.floor(t/Math.min(55,duration("walk")))}
    }
    last=now
  }
  function pause(v){paused=v;stage.playback(v);$('zoomPlay').textContent=$('playPose').textContent=paused?'Play':'Pause'}
  stage.bind({pause,step,reset:()=>{t=0;paint()}})
  pause(matchMedia('(prefers-reduced-motion:reduce)').matches)
  $('playPose').onclick=()=>pause(!paused)
  function step(amount){pause(true);t=t+amount*110;if(t<0)t+=8*Math.abs(amount*110);paint()}
  $('zoomPlay').onclick=()=>pause(!paused)
  $('zoomPrev').onclick=()=>step(-duration(zoom.action)/110)
  $('zoomNext').onclick=()=>step(duration(zoom.action)/110)
  $('stepPose').onclick=()=>step(1)
  $('prevPose').onclick=()=>step(-1)
  $('flipPose').onclick=e=>{mirror=!mirror;e.currentTarget.setAttribute('aria-pressed',String(mirror));paint()}
  $('swapStrip').onclick=()=>swap(clip.value)
  $('studyReset').onclick=restore
  $('exportStrip').onclick=()=>{
    const k=clip.value
    if(!art[k])return report('This direction uses a single still. Choose Use new art or replace the strip.',true)
    download(art[k],code+'-'+k+'.png')
  }
  requestAnimationFrame(tick)
  return async function refresh(a,id){
    const n=++epoch
    art=a;code=id
    const row=grid.querySelectorAll('.poseLabel')[1],label=flying(species())?'Fly':'Walk'
    row.firstChild.textContent=label
    row.children[1].textContent=duration('walk')+' ms'
    for(const opt of clip.options)if(opt.value.endsWith('-walk'))opt.textContent=label+' · '+title(opt.value.split('-')[0])
    t=0;atlas=null;stage.update(null,t)
    if(dialog.open)close()
    for(const c of cells)c.canvas.getContext('2d').clearRect(0,0,160,160)
    try{
      const result=await decodeMotion(a)
      if(n!==epoch)return
      atlas=result;paint()
      box.querySelector('.motionHelp').textContent=(cells.every(c=>a[c.name])?'8 square frames per strip':'Missing strips use the still view')+' · Select a pose to enlarge.'
    }catch(e){if(n===epoch)report('Motion could not load. Check your six strips.',true)}
  }
}
