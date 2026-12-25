import {lettering} from './stone.mjs?v=3631afc03772e338'
import {mountGrove} from './grove.mjs?v=3631afc03772e338'
export {lettering}

export function menuKey(key,index,count){
  if(!count)return -1
  if(key==='Home')return 0
  if(key==='End')return count-1
  if(key==='ArrowUp'||key==='ArrowLeft')return index<0?count-1:(index+count-1)%count
  if(key==='ArrowDown'||key==='ArrowRight')return (index+1)%count
  return -1
}

function mountTheme(splash) {
  const button = document.getElementById('theme');
  const key = document.createElement('span');
  key.className = 'glass-key';
  key.setAttribute('aria-hidden', 'true');

  // Both icons use the same 15 x 15 LED grid.
  const ns = 'http://www.w3.org/2000/svg';
  function icon(name, light) {
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'led-' + name);
    svg.setAttribute('viewBox', '-7.5 -7.5 15 15');
    for (let y = -7; y <= 7; y++) {
      for (let x = -7; x <= 7; x++) {
        const intensity = light(x, y);
        if (!intensity) continue;
        const led = document.createElementNS(ns, 'circle');
        led.setAttribute('cx', x);
        led.setAttribute('cy', y);
        led.setAttribute('r', .43);
        led.setAttribute('opacity', intensity);
        svg.append(led);
      }
    }
    key.append(svg);
  }
  icon('sun', (x, y) => {
    const d = Math.hypot(x, y);
    if (d < 3.8) return 1;
    if (d >= 5 && d <= 7.1 && (!x || !y || Math.abs(x) === Math.abs(y))) return 1;
    return 0;
  });
  icon('moon', (x, y) => {
    const star = Math.abs(x - 5) + Math.abs(y + 5);
    if (star <= 1 || (x === 5 && y === -7) || (x === 2 && y === -2)) return 1;
    if (Math.hypot(x + .8, y - .8) > 6.3) return 0;
    return Math.hypot(x - 2.5, y + 2.5) < 5.7 ? .18 : 1;
  });
  button.replaceChildren(key);

  function setNight(enabled) {
    splash.dataset.theme = enabled ? 'night' : 'day';
    button.setAttribute('aria-checked', String(enabled));
  }
  setNight(splash.dataset.theme === 'night');
  button.addEventListener('click', () => setNight(button.getAttribute('aria-checked') !== 'true'));
}

export function title({practiceOnly,editorMode}){
  const splash=document.getElementById('splash')
  const find=selector=>splash.querySelector(selector)
  const all=selector=>[...splash.querySelectorAll(selector)]
  const play=find('#play'), mobile=find('.hamburger'), nav=find('#nav')
  const modal=find('#grove-info'), start=find('#grove-start')
  const menu=find('.buttons')
  const chapters={
    start:['How to play',editorMode
      ?'Choose Try activation to open your three Genesis packs, or select Play scene in The world to test your saved scene. No wallet is needed.'
      :practiceOnly
        ?'Choose Practice Farm to try activation and open three Genesis packs. Plant, raise animals and visit the plaza without a wallet.'
        :'Connect a wallet on Base Sepolia and activate your account. Draw a character, a house, and a farm, then equip all three to enter BlockShire.'],
    farm:['On the farm','Plant a seed in an open plot. Water the soil as your crop grows, or let the rain do it for you. Harvest ripe crops to make feed or sell at the plaza.'],
    ranch:['At the ranch','Redeem an adoption voucher at the ranch to bring an animal straight into a pen. Keep food and water stocked. Animals still need care while you are away.'],
    plaza:['In the plaza','Meet your neighbors, trade at the market, or visit a friend’s farm. After one in-game month, offer SEED at the fountain to draw an item from the treasury.']
  }
  mountTheme(splash)
  // A missing graphics context must not prevent sign-in.
  const canvas=find('#garden')
  const grove=canvas.getContext('2d')?mountGrove(canvas):null
  if(!grove){
    find('#explore').hidden=true
    find('#seasons').parentElement.hidden=true
  }
  function closeMenus(keepNav=false){
    for(const button of all('.menu>button')){
      button.setAttribute('aria-expanded','false')
      button.nextElementSibling.hidden=true
    }
    if(!keepNav){
      nav.classList.remove('open')
      mobile.setAttribute('aria-expanded','false')
    }
  }
  mobile.onclick=()=>{
    mobile.setAttribute('aria-expanded',String(nav.classList.toggle('open')))
    closeMenus(true)
  }
  for(const button of all('.menu>button'))button.onclick=()=>{
    const closed=button.nextElementSibling.hidden
    closeMenus(true)
    button.nextElementSibling.hidden=!closed
    button.setAttribute('aria-expanded',String(closed))
  }
  splash.addEventListener('click',e=>{
    if(!e.target.closest('nav,.hamburger')||e.target.closest('[data-open],.local-offer'))closeMenus()
  })
  for(const button of all('[data-season]'))button.onclick=()=>{
    for(const item of all('[data-season]'))item.setAttribute('aria-pressed',String(item===button))
    grove.season(Number(button.dataset.season))
    closeMenus()
    focusNav('[aria-controls="seasons"]')
  }
  function focusNav(selector){
    const target=mobile.offsetWidth?mobile:find(selector)
    target.focus({preventScroll:true})
  }

  // Keep both entry points on the same wallet, practice, or Editor action.
  function syncStart(){
    start.textContent=play.querySelector('span').textContent
    start.disabled=play.disabled
  }
  new MutationObserver(syncStart).observe(play,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']})
  function chapter(id){
    const [name,copy]=chapters[id]
    find('#dialog-title').textContent=name
    find('#grove-content p').textContent=copy
    for(const button of all('[data-page]'))button.setAttribute('aria-pressed',String(button.dataset.page===id))
  }
  for(const button of all('[data-guide]'))button.onclick=()=>{
    chapter(button.dataset.guide)
    closeMenus()
    focusNav(button.dataset.guide==='start'?'[data-guide=start]':'[aria-controls="grove-world"]')
    syncStart()
    modal.showModal()
  }
  for(const button of all('[data-page]'))button.onclick=()=>chapter(button.dataset.page)
  find('#grove-close').onclick=()=>modal.close()
  modal.onclick=e=>{
    const r=modal.getBoundingClientRect()
    if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close()
  }
  start.onclick=()=>{
    if(play.disabled)return
    modal.close()
    if(!find('#immersive').hidden)mode(false)
    play.click()
  }

  function mode(exploring){
    closeMenus()
    if(!grove)return
    splash.classList.toggle('grove-mode',exploring)
    find('#intro').hidden=exploring
    find('#immersive').hidden=!exploring
    grove.explore(exploring)
    if(exploring)find('#leave').focus({preventScroll:true})
    else focusNav('[aria-controls="seasons"]')
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      canvas.animate?.([{opacity:.1},{opacity:1}],{duration:520})
      find(exploring?'#immersive':'#intro').animate?.([{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],{duration:420})
    }
  }
  find('#explore').onclick=()=>mode(true)
  find('#leave').onclick=find('[data-home]').onclick=()=>mode(false)
  find('#wind').onclick=()=>grove.gust()
  find('#regrow').onclick=()=>grove.regrow()
  new MutationObserver(()=>{
    if(!splash.hidden)return
    closeMenus()
    if(modal.open)modal.close()
    if(!find('#immersive').hidden)mode(false)
  }).observe(splash,{attributes:true,attributeFilter:['hidden']})

  window.addEventListener('keydown',event=>{
    if(splash.hidden||splash.inert||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||
       document.querySelector('dialog[open]'))return
    const expanded=find('.menu>button[aria-expanded=true]')
    if(event.key==='Escape'){
      if(expanded){closeMenus(true);expanded.focus()}
      else if(nav.classList.contains('open')){closeMenus();mobile.focus()}
      else if(!find('#immersive').hidden)mode(false)
      return
    }
    const group=expanded?.nextElementSibling||
      (event.target===document.body?null:event.target.closest?.('.buttons,.grove-tools'))
    if(!group&&(event.target!==document.body||play.disabled||nav.classList.contains('open')))return
    const choices=Array.from((group||find('#immersive:not([hidden]) .grove-tools')||menu)
      .querySelectorAll('button:enabled')).filter(b=>b.offsetWidth)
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
