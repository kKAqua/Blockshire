import {catalog, item} from './catalog.mjs'

// Small, pixel-aligned interface icons.
const paths={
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
export const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>'
const glimmer='<i class="spark"></i>'
const corners='<i class="ornament"></i>'.repeat(4)
const sprout=item('crops/sprout')
const wheat=item('crops/wheat')
export function shell(demo) {
  return '<section class="scene">'+
    '<div class="land"></div><div class="vignette"></div><div class="sky" aria-hidden="true"></div>'+
    '<header><div class="brand-area"><canvas aria-label="BlockShire"></canvas>'+
    (demo?'<span>QA-002 试玩</span>':'')+'</div><nav>'+
    (demo?'<button class="album-btn control" data-op="album">'+icon('book')+'<span>图鉴</span><b></b></button>':'')+
    '<button class="control" data-op="light"></button><button class="control" data-op="audio"></button>'+
    (!demo?'<button class="control" data-op="exit" aria-label="返回游戏">'+icon('close')+'</button>':'')+
    '</nav></header><main></main><div class="bottom"><div class="hint"></div><div class="actions"></div></div>'+
    '<canvas class="fx" aria-hidden="true"></canvas>'+
    '<span class="spoken" role="status"></span>'+
    '<dialog class="album" aria-label="试玩图鉴"></dialog><dialog class="zoom" aria-label="卡牌详情"></dialog></section>'
}

export function booster(count) {
  const wrap='<div class="wrap"><div class="stamp top"></div><div class="print">'+
    '<div class="filigree">'+corners+'</div>'+
    '<canvas class="print-logo"></canvas><div class="edition">GENESIS</div>'+
    '<div class="crest"><div class="medallion"><img alt="" src="'+catalog.get(0).url+'"></div>'+
    '<img class="wheat" src="'+wheat+'" alt=""><img class="wheat right" src="'+wheat+'" alt="">'+
    glimmer.repeat(6)+'</div>'+
    '<div class="ribbon">创世卡包</div><div class="count">'+glimmer+count+(count===1?' CARD':' CARDS')+glimmer+'</div>'+
    '</div><div class="stamp base"></div><div class="fold"></div><div class="shine"></div></div>'
  return '<div class="lightpool"></div><div class="float"><button class="booster" aria-label="撕开创世卡包" data-op="open">'+
    '<span class="skin" aria-hidden="true">'+wrap+'</span><span class="strip" aria-hidden="true">'+wrap+'</span>'+
    '<span class="seam"><i></i><b></b><span class="knob">'+icon('cut')+'</span></span></button></div>'
}
export function front(card) {
  return '<span class="face front k'+card.kind+'"><span class="paper">'+
    '<span class="name"><b>'+card.name+'</b><span>'+card.category+'</span><img src="'+card.icon+'" alt=""></span>'+
    '<span class="picture"><img src="'+card.url+'" alt="'+card.name+'"></span>'+
    card.traits.map(([label,value])=>'<span class="details"><span class="type">'+label+'</span><b>'+value+'</b></span>').join('')+
    '<span class="id"><span>NO. '+String(card.id).padStart(3,'0')+'</span>'+glimmer+'<span>'+card.standard+'</span></span>'+
    '</span><span class="foil"></span></span>'
}
export function back(card) {
  return '<span class="face back"><span class="filigree">'+corners+'</span>'+
    '<span class="emblem"><img src="'+sprout+'" alt=""></span>'+
    '<span class="type-label">'+glimmer+card.category+glimmer+'</span><span class="foil"></span></span>'
}
export function deal(cards){
  return '<div class="spread'+(cards.length===1?' single':'')+'">'+cards.map((card,i)=>
    '<button data-op="flip" data-index="'+i+'" class="slot k'+card.kind+'" aria-label="翻开'+card.category+'">'+
      '<span class="tiltable"><span class="turn">'+back(card)+'<span class="result"></span></span></span>'+
    '</button>').join('')+'</div>'
}
export const action=(op,label)=>'<button class="primary" data-op="'+op+'"><span>'+glimmer+label+glimmer+'</span></button>'
