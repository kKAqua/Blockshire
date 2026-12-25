// A self-contained practice entrance. The published farm, assets, camera,
// day clock and gameplay handlers all come from the regular player.
import {title} from '../play/title.mjs'
import {resources,practiceOnly,editorMode} from '../play/session.mjs'
import {publishedDesign} from '../play/design.mjs'
import {rehearseOffer} from '../play/admission.mjs'
import {renderDraw} from '../play/draw/index.mjs'
import {pools} from '../play/draw/pools.mjs'
import {startPractice} from '../play/training.mjs'
import {node} from '../play/panels.mjs'

const $=id=>document.getElementById(id)
const body=document.body, splash=$('splash'), play=$('play'), game=$('game')
const world=$('world'), draw=$('draw'), offer=$('admission'), panel=$('panel')
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
let lesson,design,onBack,timer,dispose,opening=false
const phase=next=>{body.dataset.arrival=next}
function toast(message){
  if(body.dataset.arrival!=='playing'&&body.dataset.arrival!=='welcome')return
  clearTimeout(timer)
  $('toast').textContent=message
  $('toast').hidden=false
  timer=setTimeout(()=>{$('toast').hidden=true},4600)
}
function sheet(name,section=''){
  panel.dataset.section=section
  $('heading').textContent=name
  $('body').replaceChildren()
  const host=node($('body'),'div',null,'stack')
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  return host
}
function close(){
  onBack=null
  if(panel.open)panel.close()
  $('body').replaceChildren()
  if(body.dataset.arrival==='playing')lesson?.focus()
}
function journalBadge(s){
  const link=document.querySelector('[data-open="journal"]')
  const count=s.harvested+s.produce+s.lost+s.feeding
  if(count)link.dataset.work=count
  else delete link.dataset.work
  link.title='Farm journal · '+s.open+' plots · '+s.built+' pens'
}
$('dismiss').onclick=close
panel.oncancel=e=>{e.preventDefault();if(onBack)onBack();else close()}
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{toast('Full screen is unavailable in this browser.')}
}
for(const el of document.querySelectorAll('[data-open]'))el.onclick=()=>lesson?.open(el.dataset.open)
title({practiceOnly:true,editorMode:false})

function home(){
  dispose?.()
  dispose=null
  opening=false
  draw.hidden=offer.hidden=true
  offer.replaceChildren()
  offer.inert=draw.inert=false
  play.disabled=splash.inert=false
  phase('welcome')
  play.focus({preventScroll:true})
}
async function enter(){
  if(opening||body.dataset.arrival!=='draw')return
  opening=draw.inert=true
  if(!reduced()&&draw.animate){
    const fade=draw.animate([{opacity:1},{opacity:0}],{duration:340,easing:'ease',fill:'forwards'})
    await fade.finished.catch(()=>{})
  }
  phase('leaving')
  dispose?.()
  dispose=null
  draw.hidden=true
  for(const animation of draw.getAnimations())animation.cancel()
  // The very same farm stays in place. Unlock it only after the welcome
  // foliage, sky and text have faded, including when motion is reduced.
  if(!reduced())await Promise.all(splash.getAnimations().map(a=>a.finished.catch(()=>{})))
  splash.hidden=true
  phase('playing')
  game.inert=false
  lesson.visible(true)
  opening=false
}
function packs(){
  if(opening||body.dataset.arrival!=='activation')return
  opening=offer.inert=true
  const draws=pools.map(({kind})=>({pool:kind,state:1,request:0n,held:[]}))
  const state={journey:{draws},playing:false}
  let seen=0
  function issue(ops){
    if(state.playing||ops.length!==1||ops[0].action!=='bundle'||ops[0].mask!==7)return
    // Rehearse the exact starter trio already present on the practice farm.
    draws.forEach((item,i)=>Object.assign(item,{state:4,request:BigInt(i+1),bundled:true,
      tokenId:0n,held:[0n],equipped:0n}))
    state.playing=true
  }
  const ready=()=>{
    if(!dispose||body.dataset.arrival!=='activation')return
    opening=false
    offer.hidden=true
    offer.replaceChildren()
    phase('draw')
    draw.hidden=false
    root.querySelector('[data-op=batch]')?.focus({preventScroll:true})
  }
  const retry=()=>{
    if(!dispose)return
    home()
    toast('Packs did not load. Please try again.')
  }
  dispose=renderDraw(draw,{editor:true,bundle:true,account:'Local practice',state,
    rows:design.rows,project:design.project,art:design.art,
    wasRevealed:pool=>!!(seen&(1<<pool)),onReveal:pool=>{seen|=1<<pool},
    perform:op=>issue([op]),performMany:issue,
    onEnter:()=>{if(state.playing&&seen===7)void enter()},
    onExit:()=>{if(!opening)home()},isVisible:()=>body.dataset.arrival==='draw'&&!opening})
  const host=draw.firstElementChild,root=host.shadowRoot
  host.setAttribute('data-arrival','')
  const skin=document.createElement('link')
  skin.rel='stylesheet'
  skin.href=new URL('./packs.css?v=1',import.meta.url)
  root.append(skin)
  Promise.all([...root.querySelectorAll('link[rel=stylesheet]')].map(link=>link.sheet||new Promise((resolve,reject)=>{
    link.addEventListener('load',resolve,{once:true})
    link.addEventListener('error',reject,{once:true})
  }))).then(ready,retry)
}
function activate(){
  if(body.dataset.arrival!=='welcome'||opening)return
  play.disabled=splash.inert=true
  rehearseOffer(offer,packs,home)
  offer.querySelector('.offer-label span').textContent='Local practice'
  const note=offer.querySelector('.offer-plan p')
  if(note)note.textContent='No wallet, fees or transactions. The three packs match this practice farm.'
  phase('activation')
  offer.hidden=false
  offer.scrollTop=0
  offer.querySelector('.offer-primary')?.focus({preventScroll:true})
}
const caption=play.querySelector('span')
function failed(){
  caption.textContent='Reload farm'
  play.onclick=()=>location.reload()
  play.disabled=false
}
async function boot(){
  if(!practiceOnly||editorMode)throw Error('Practice build required')
  const {data}=await resources()
  design=publishedDesign(data.rows)
  for(const image of document.querySelectorAll('img[data-art]')){
    const row=design.rows.find(r=>Number(r.id)===Number(image.dataset.art))
    if(row?.image)image.src=row.image
  }
  // Lock input and the practice clock, not the drawing surface. Wait for
  // mountWorld's verified scene notification before exposing the entrance.
  game.inert=true
  const ready=new MutationObserver(()=>{
    if(world.querySelector('button')){ready.disconnect();failed();return}
    if(!world.hasAttribute('aria-label')||!world.querySelector('iframe'))return
    ready.disconnect()
    clearTimeout(timeout)
    phase('welcome')
    for(const link of splash.querySelectorAll('[data-open]'))link.disabled=false
    caption.textContent='Practice Farm'
    play.onclick=activate
    play.disabled=false
  })
  const timeout=setTimeout(()=>{ready.disconnect();failed()},41000)
  ready.observe(world,{childList:true,attributes:true,attributeFilter:['aria-label']})
  lesson=startPractice({design,plan:data.plan,editorVisible:false,editorMode:false,
    sheet,close,toast,journalBadge,back:handler=>{onBack=handler},leave:()=>location.reload()})
  splash.hidden=false
}
boot().catch(error=>{console.error(error);splash.hidden=false;failed()})
