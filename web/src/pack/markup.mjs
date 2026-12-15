import {item,catalog} from './catalog.mjs'
import {pools} from './pools.mjs'
import {marks} from './foil.mjs'

// Small, pixel-aligned interface icons.
const paths={
  pause:'M8 5v14M16 5v14',
  play:'M6 4l13 8L6 20z',
  return:'M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6v2',
  swipe:'M1 12h22M5 8l-4 4 4 4m14-8 4 4-4 4',
  sound:'M2 9h4l5-5v16l-5-5H2z M15 9q3 3 0 6 M18 5q7 7 0 14',
  mute:'M2 9h4l5-5v16l-5-5H2z M16 9l6 6m0-6-6 6',
  sun:'M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.4 2.4M18 18l2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  moon:'M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z',
  close:'M5 5l14 14M19 5 5 19',
  cut:'M10 7a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0M10 17a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0M9 9l12 10M9 15 21 5',
  hand:'M8 12V5a2 2 0 0 1 4 0v6-3h3v3-2h3v3-2h3v7l-3 5h-8L3 14l2-2 3 3z',
  zoom:'M16 16l6 6M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 10h8m-4-4v8',
  book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14'
}
export const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>'
const glimmer='<i class="spark"></i>'
const corners='<i class="ornament"></i>'.repeat(4)
const sprout=item('crops/sprout')
const seal='<svg class="seal" aria-hidden="true" viewBox="0 0 42 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2 40 15V32L21 46 2 32V15Z M21 42V24Q20 11 34 13Q34 25 21 24M21 32Q20 18 8 20Q8 32 21 32 M21 7V13M18 10H24"/></svg>'
export function shell(demo) {
  return '<section class="scene">'+
    '<div class="land"></div><div class="vignette"></div><div class="sky" aria-hidden="true"></div>'+
    '<header><div class="brand-area">'+seal+'<strong>BlockShire</strong>'+
    (demo?'<span>QA-002 Demo</span>':'')+'</div><nav>'+
    (demo?'<button class="album-btn control" data-op="album">'+icon('book')+'<span>Album</span><b></b></button>':'')+
    '<button class="control" data-op="light"></button><button class="control" data-op="audio"></button>'+
    (!demo?'<button class="control" data-op="exit" aria-label="Back to game">'+icon('close')+'</button>':'')+
    '</nav></header><div class="return"></div><div class="heading"></div>'+
    '<main></main><div class="bottom"><div class="hint"></div><div class="actions"></div></div>'+
    '<canvas class="fx" aria-hidden="true"></canvas>'+
    '<span class="spoken" role="status"></span>'+
    '<dialog class="album" aria-label="Demo album"></dialog><dialog class="zoom" aria-label="Card details"></dialog></section>'
}
export function heading(text,opened){
  const progress=opened==null?'':' · '+opened+' / '+pools.length
  return '<div class="overline"><i></i>GENESIS COLLECTION'+progress+'<i></i></div><h1>'+text+'</h1>'
}
// A pool has exactly one foil design, from selection through tearing.
export function sleeve(kind){
  return '<span class="wrap" aria-hidden="true"><canvas data-foil="'+kind+
    '"></canvas><span class="shine"></span></span>'
}
export function lobby(progress){
  return '<div class="pools">'+[1,0,2].map(kind=>{
    const {name,ids}=pools[kind]
    const pick=progress?.get(kind)
    const opened=pick?.revealed
    const card=opened?catalog.get(pick.id):null
    const status=opened?'Opened':pick?'Resume Pack':ids.length+' designs'
    const label=opened?name+' opened, inspect '+card.name:name+' collection, '+status
    const art=opened?'<span class="collected k'+kind+'">'+front(card)+'</span>':sleeve(kind)
    return '<button class="pool'+(opened?' opened':pick?' saved':'')+'" data-op="'+(opened?'inspect':'pool')+
      '" data-kind="'+kind+'" aria-label="'+label+'">'+
      '<span class="display">'+art+'</span>'+
      '<span class="pool-label">'+name+'</span><span class="varieties">'+
      (opened?'<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m2.5 8 3.5 3.5 7.5-7.5"/></svg>':'')+status+'</span></button>'
  }).join('')+'</div>'
}
export function booster(kind) {
  const wrap=sleeve(kind)
  return '<div class="lightpool"></div><div class="float"><button class="booster" aria-label="Open pack from '+pools[kind].name+'" data-op="open">'+
    '<span class="skin" aria-hidden="true">'+wrap+'</span><span class="strip" aria-hidden="true">'+wrap+'</span>'+
    '<span class="seam"><i></i><b></b><span class="knob">'+icon('cut')+'</span></span></button></div>'
}
// The whole, uncropped NFT sits between the foil border and the stamped seal.
// The out-of-focus backdrop extends the landscape palette to the top edge.
const guilloche='<svg aria-hidden="true" class="engraving" viewBox="0 0 400 170" preserveAspectRatio="none" fill="none" stroke="currentColor">'+
  Array.from({length:19},(_,i)=>'<path d="M-12 '+(6+i*6)+' Q98 '+(3+i*4)+' 183 '+(94+i*5)+' T423 '+(46+i*7)+' M412 '+(7+i*5)+' Q315 '+(9+i*5)+' 220 '+(85+i*6)+' T-20 '+(34+i*6)+'"/>').join('')+'</svg>'
const frame='<svg class="frame" viewBox="0 0 300 425" preserveAspectRatio="none" fill="none" stroke="currentColor" aria-hidden="true">'+
  '<path stroke-width=".8" d="M8 27L27 8H273L292 27V398L273 417H27L8 398Z"/>'+
  [0,1,2,3].map(i=>'<g transform="translate('+(i%2?300:0)+' '+(i>=2?425:0)+') scale('+(i%2?-1:1)+' '+(i>=2?-1:1)+')">'+
    '<path stroke-width="1.3" d="M6 55V17L17 6H64 M12 39V29L29 12H39M15 18L18 15"/>'+
    '<path fill="currentColor" stroke="none" d="M21 15L23 21 29 23 23 25 21 31 19 25 13 23 19 21Z M8 50L10 54 8 58 6 54Z M50 8L54 6 58 8 54 10Z"/></g>').join('')+'</svg>'
export function front(card) {
  const farm=card.kind===2
  return '<span class="face front k'+card.kind+'"><span class="print">'+
    '<span class="vista">'+(farm?'<img class="atmosphere" alt="" src="'+card.url+'">':'')+
    '<img class="art" src="'+card.url+'" alt="'+card.name+'"></span>'+
    '<span class="mint">'+glimmer+'BlockShire'+glimmer+'</span>'+
    guilloche+frame+
    '<span class="divider"><i></i><span class="coin"><svg viewBox="-117 -117 234 234" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="12" aria-hidden="true"><path d="'+marks[card.kind]+'"/></svg></span><i></i></span>'+
    '<span class="edition">GENESIS '+card.category.toUpperCase()+'</span>'+
    '<b class="card-name">'+card.name+'</b>'+
    '<span class="id"><span>No. '+String(card.id).padStart(3,'0')+'</span>'+glimmer+'<span>'+card.standard+'</span></span>'+
    '</span><span class="foil"></span></span>'
}
export function back(card) {
  return '<span class="face back"><span class="filigree">'+corners+'</span>'+
    '<span class="emblem"><img src="'+sprout+'" alt=""></span>'+
    '<span class="type-label">'+glimmer+card.category+glimmer+'</span><span class="foil"></span></span>'
}
export function deal(card){
  return '<div class="spread"><button data-op="flip" class="slot k'+card.kind+'" aria-label="Reveal '+card.category+'">'+
    '<span class="tiltable"><span class="turn">'+back(card)+'<span class="result"></span></span></span>'+
    '<span class="tags" aria-live="polite"></span></button></div>'
}
export const action=(op,label)=>'<button class="primary" data-op="'+op+'"><span>'+glimmer+label+glimmer+'</span></button>'
