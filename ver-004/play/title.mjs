import {lettering} from './stone.mjs?v=61d66a40fb41c068'
import {marketAir} from './market-air.mjs?v=61d66a40fb41c068'
export {lettering}

export function menuKey(key,index,count){
  if(!count)return -1
  if(key==='Home')return 0
  if(key==='End')return count-1
  if(key==='ArrowUp'||key==='ArrowLeft')return index<0?count-1:(index+count-1)%count
  if(key==='ArrowDown'||key==='ArrowRight')return (index+1)%count
  return -1
}
export function title(){
  document.querySelectorAll('.brand').forEach(lettering)
  const splash=document.getElementById('splash')
  const menu=splash.querySelector('.menu')
  const pointer=event=>{
    const over=event.target.closest?.('button')
    if(!over||over.disabled)return
    if(splash.dataset.input!=='pointer')splash.dataset.input='pointer'
    // When switching from keys to a pointer keep Enter on the visible choice.
    if(menu.contains(document.activeElement)&&menu.contains(over)&&document.activeElement!==over)
      over.focus({preventScroll:true})
  }
  splash.addEventListener('pointermove',pointer)
  splash.addEventListener('pointerdown',pointer)
  window.addEventListener('keydown',event=>{
    if(!splash.hidden)splash.dataset.input='keys'
    if(splash.hidden||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||
       document.querySelector('dialog[open]')||document.getElementById('play').disabled)return
    const choices=[...menu.querySelectorAll('button:enabled')]
    const next=menuKey(event.key,choices.indexOf(document.activeElement),choices.length)
    if(next>=0){
      event.preventDefault()
      choices[next].focus({preventScroll:true})
    }else if(event.key==='Enter'&&document.activeElement===document.body&&!event.repeat){
      event.preventDefault()
      choices[0]?.click()
    }
  })
  // Select with arrow keys and activate via the native button, keeping the
  // ordinary pointer, touch and accessibility paths identical.
  for(const btn of menu.querySelectorAll('button')){
    btn.addEventListener('click',()=>{
      if(timer&&ac?.state==='running'){
        ring(64,.045,.09,'square')
        ring(52,.045,.11,'triangle')
      }
    })
  }
  if(typeof MutationObserver==='function')marketAir(document.querySelector('.splash-air'))
  const audio=document.getElementById('audio')
  let ac, timer,n=0
  const notes=[62,66,69,73,71,69,66,0,64,66,69,71,69,66,64,0,59,62,66,69,66,62,61,0,57,61,64,66,64,61,57,0]
  function ring(note,amp,span,type='triangle'){
    if(!note)return
    const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
    o.type=type;o.frequency.value=440*2**((note-69)/12)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.028)
    g.gain.exponentialRampToValueAtTime(.0001,t+span)
    o.connect(g).connect(ac.destination);o.start();o.stop(t+span+.01)
  }
  const draw=()=>{
    audio.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 9h4l6-5v16l-6-5H2Z"/><path stroke="currentColor" stroke-width="2.4" fill="none" d="'+(timer?'M15 8q4 4 0 8M18 4q8 8 0 16':'M15 9l7 7m0-7-7 7')+'"/></svg>'
    audio.setAttribute('aria-label',timer?'Mute music':'Play music')
    audio.setAttribute('aria-pressed',String(!!timer))
  }
  audio.onclick=()=>{
    if(timer){clearInterval(timer);timer=null;ac.suspend()}
    else {
      ac??=new AudioContext();ac.resume()
      const beat=()=>{if(document.hidden)return;ring(notes[n],.065,.76);if(n%4===0)ring([38,45,40,45,35,42,33,40][n/4],.055,1.5,'sine');n=(n+1)%32}
      beat();timer=setInterval(beat,355)
    }
    draw()
  }
  draw()
}
