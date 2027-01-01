import {pools} from './pools.mjs?v=d04b8ba9a86d74f4'
// All menu icons share the same integer grid. Keep the established sprout
// wordmark separate from the controls and the collectible seals.
const paths={
  pause:'M3 2H7V14H3Z M9 2H13V14H9Z',
  play:'M4 1H6V2H8V4H10V5H12V7H14V9H12V11H10V12H8V14H6V15H4Z',
  return:'M6 2H8V5H12V6H14V8H15V13H13V9H12V7H8V10H6V9H4V8H3V7H1V5H3V4H4V3H6Z',
  swipe:'M3 4H5V7H11V4H13V5H14V6H15V7H16V9H15V10H14V11H13V12H11V9H5V12H3V11H2V10H1V9H0V7H1V6H2V5H3Z',
  sound:'M0 5H3V4H5V2H7V14H5V12H3V11H0Z M9 5H11V11H9Z M12 2H14V4H12Z M14 4H16V12H14Z M12 12H14V14H12Z',
  mute:'M0 5H3V4H5V2H7V14H5V12H3V11H0Z M9 5H11V7H9Z M13 5H15V7H13Z M11 7H13V9H11Z M9 9H11V11H9Z M13 9H15V11H13Z',
  sun:'M7 0H9V3H7Z M7 13H9V16H7Z M0 7H3V9H0Z M13 7H16V9H13Z M2 2H4V4H2Z M12 2H14V4H12Z M2 12H4V14H2Z M12 12H14V14H12Z M6 4H10V5H11V6H12V10H11V11H10V12H6V11H5V10H4V6H5V5H6Z',
  moon:'M5 1H9V3H7V8H9V10H13V9H15V11H14V13H12V14H10V15H6V14H4V13H3V11H2V9H1V6H2V4H3V3H5Z M12 1H13V3H15V4H13V6H12V4H10V3H12Z',
  close:'M2 2H5V4H7V6H9V4H11V2H14V5H12V7H10V9H12V11H14V14H11V12H9V10H7V12H5V14H2V11H4V9H6V7H4V5H2Z',
  cut:'M1 1H5V2H6V5H7V6H9V5H11V4H13V3H16V5H14V6H12V7H10V9H12V10H14V11H16V13H13V12H11V11H9V10H7V11H6V14H5V15H1V14H0V10H1V9H5V7H1V6H0V2H1Z M2 3V5H4V3Z M2 11V13H4V11Z',
  hand:'M4 0H7V5H10V6H13V7H15V12H14V14H13V16H6V14H5V13H4V12H3V11H2V10H1V8H3V9H4Z',
  zoom:'M3 0H9V1H11V3H12V9H11V11H9V12H3V11H1V9H0V3H1V1H3Z M3 2V3H2V9H3V10H9V9H10V3H9V2Z M5 3H7V5H9V7H7V9H5V7H3V5H5Z M11 10H13V12H15V13H16V16H13V15H12V13H10V11H11Z',
  book:'M2 1H7V2H9V1H14V2H16V14H10V15H6V14H0V2H2Z M2 3V12H6V13H7V4H6V3Z M14 3H10V4H9V13H10V12H14Z'
}
export const icon=name=>'<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" fill-rule="evenodd" shape-rendering="crispEdges"><path d="'+paths[name]+'"/></svg>'
const glimmer='<i class="spark"></i>'
const corners='<i class="ornament"></i>'.repeat(4)
const sprout=new URL('../sprout.svg?v=3',import.meta.url).href
export const escapeText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
const logo='<img class="sprout-logo" src="'+sprout+'" width="32" height="32" alt="">'
export function shell() {
  return '<section class="scene">'+
    '<div class="land"></div>'+
    '<header><button class="brand-area" data-op="menu" aria-haspopup="dialog" aria-label="BlockShire menu" title="Account, refresh and market">'+logo+'<strong>BlockShire</strong><i></i></button>'+
    '<nav><button class="album-btn control" data-op="album" aria-label="Genesis album">'+icon('book')+'<span>Album</span><b></b></button>'+
    '<button class="control" data-op="light"></button><button class="control" data-op="audio"></button>'+
    '</nav></header><div class="return"></div><div class="heading"></div>'+
    '<main></main><div class="bottom"><div class="hint"></div><div class="actions"></div></div>'+
    '<canvas class="fx" aria-hidden="true"></canvas>'+
    '<span class="spoken" role="status"></span>'+
    '<dialog class="album" aria-label="Genesis album"></dialog><dialog class="zoom" aria-label="Card details"></dialog></section>'
}
export function heading(text,opened){
  const progress=opened==null?'':' · '+opened+' / '+pools.length
  return '<div class="overline"><i></i>GENESIS COLLECTION'+progress+'<i></i></div><h1>'+text+'</h1>'
}
// A pool has exactly one foil design, from selection through tearing.
export function sleeve(kind){
  return '<span class="wrap" aria-hidden="true"><canvas data-foil="'+kind+
    '"></canvas><img class="pack-logo" src="'+sprout+'" alt=""><span class="shine"></span></span>'
}
export function booster(kind) {
  const wrap=sleeve(kind)
  return '<div class="lightpool"></div><div class="float"><button class="booster" aria-label="Open pack from '+pools[kind].name+'" data-op="open">'+
    '<span class="skin" aria-hidden="true">'+wrap+'</span><span class="strip" aria-hidden="true">'+wrap+'</span>'+
    '<span class="seam"><i></i><b></b><span class="knob">'+icon('cut')+'</span></span></button></div>'
}
// Each card is printed on a 128 × 181 grid. Mirror one hand-inlaid
// corner rather than stretching its stepped highlights along the rails.
const plate=(name,box,art)=>'<svg aria-hidden="true" class="'+name+'" viewBox="'+box+
  '" preserveAspectRatio="none" shape-rendering="crispEdges">'+art+'</svg>'
const enamel=(color,d)=>'<path fill="'+color+'" d="'+d+'"/>'
const gold='#ebad55',shine='#fff2b0',shade='#9e502a',umber='#341920',ink='#180f1a'
const cornerCap=
  enamel(ink,'M2 22V6H4V4H6V2H22V5H18V7H13V9H10V12H8V15H6V19H5V22Z')+
  enamel(shade,'M2 20V6H4V4H6V2H21V4H17V6H12V8H9V11H7V14H5V19H4V20Z')+
  enamel(gold,'M2 16V6H4V4H6V2H19V3H16V5H11V7H7V10H6V13H4V16Z')+
  enamel(shine,'M2 13V6H4V4H6V2H17V3H7V4H5V6H4V7H3V13Z M9 4H12V5H9Z M4 9H5V12H4Z')+
  enamel(umber,'M5 5H8V8H5Z M4 6H9V7H4Z M6 4H7V9H6Z')+
  enamel('var(--gem)','M5 6H8V7H5Z M6 5H7V8H6Z')+
  enamel(shine,'M6 5H7V6H6Z M20 3H21V4H20Z M3 20H4V21H3Z')+
  enamel(gold,'M8 14H9V11H11V9H14V8H16V9H15V10H12V12H10V15H9V16H8Z M12 12H14V14H12Z')
const frame=plate('frame','0 0 128 181',
  enamel(umber,'M0 0H128V181H0Z M5 5V176H123V5Z')+
  enamel('#804028','M1 1H127V180H1Z M3 3V178H125V3Z')+
  enamel('#ba6a38','M2 1H126V2H2Z M1 4H2V176H1Z M126 32H127V73H126Z M126 126H127V146H126Z')+
  enamel(gold,'M3 3H125V178H3Z M4 4V177H124V4Z')+
  enamel(shine,'M21 3H56V4H21Z M67 3H73V4H67Z M3 31H4V68H3Z M124 18H125V45H124Z M88 177H108V178H88Z')+
  [0,1,2,3].map(i=>'<g transform="translate('+(i%2?128:0)+' '+(i>=2?181:0)+') scale('+
    (i%2?-1:1)+' '+(i>=2?-1:1)+')">'+cornerCap+'</g>').join(''))
const badge=plate('badge','0 0 28 28',
  enamel(ink,'M8 0H20V2H23V5H26V8H28V20H26V23H23V26H20V28H8V26H5V23H2V20H0V8H2V5H5V2H8Z')+
  enamel(shade,'M9 1H19V3H22V6H25V9H27V19H25V22H22V25H19V27H9V25H6V22H3V19H1V9H3V6H6V3H9Z')+
  enamel(gold,'M9 1H19V3H22V6H25V9H26V18H24V21H21V24H18V26H10V24H7V21H4V18H1V9H3V6H6V3H9Z')+
  enamel(shine,'M9 1H19V2H9Z M6 3H9V5H6Z M3 6H6V8H3Z M1 9H3V16H1Z M22 19H24V21H22Z M19 22H21V24H19Z')+
  enamel('var(--deep)','M9 4H19V6H22V9H24V19H22V22H19V24H9V22H6V19H4V9H6V6H9Z')+
  enamel('var(--field)','M10 6H18V8H21V11H22V18H20V20H18V22H10V20H8V18H6V11H7V8H10Z'))
// Crown, gabled cottage and twin leaves. Low lights are offset one row.
const seals=[
  'M1 3H3V5H5V4H6V1H8V4H9V5H11V3H13V7H12V10H2V7H1Z M2 11H12V12H2Z',
  'M0 6H2V4H4V2H6V1H8V2H10V4H12V6H14V7H12V12H8V8H6V12H2V7H0Z M10 2H12V4H10Z',
  'M0 3H4V4H6V6H7V4H8V2H10V1H14V5H13V7H10V8H8V12H6V9H4V8H2V7H1V6H0Z'
].map((d,i)=>plate('seal','0 0 14 14',
  '<g transform="translate(0 1)">'+enamel(shade,d)+'</g>'+enamel(gold,d)+
  enamel(shine,['M1 3H3V5H1Z M6 1H8V4H6Z M11 3H13V5H11Z M2 8H7V9H2Z',
    'M2 4H4V6H2Z M4 2H6V4H4Z M6 1H8V2H6Z M3 7H5V9H3Z',
    'M0 3H4V4H0Z M8 2H10V4H8Z M10 1H14V2H10Z'][i])+
  enamel('var(--gem)',['M6 6H8V8H6Z','M6 4H8V6H6Z','M10 4H12V6H10Z'][i])))
const imprint='<span class="mint">'+glimmer+'BlockShire'+glimmer+'</span>'
import {suffix} from '../token-display.mjs?v=d04b8ba9a86d74f4'
export function front(card) {
  const farm=card.kind===2
  const tint=card.traits?.find(([label])=>label==='Background Color')?.[1]??card.portraitColor
  const backdrop=card.kind===0&&typeof tint==='string'&&/^#[0-9a-f]{6}$/i.test(tint)
    ?' style="--portrait-bg:'+tint+'"':''
  return '<span class="face front k'+escapeText(card.kind)+'"><span class="print">'+
    '<span class="vista"'+backdrop+'>'+(farm?'<img class="atmosphere" alt="" src="'+escapeText(card.url)+'">':'')+
    '<img class="art" src="'+escapeText(card.url)+'" alt="'+escapeText(card.name)+'"></span>'+imprint+
    '<span class="divider"><i></i><span class="coin">'+badge+seals[card.kind===3?2:card.kind]+'</span><i></i></span>'+
    '<span class="edition">'+escapeText((card.edition??('Genesis '+card.category)).toUpperCase())+'</span>'+
    '<b class="card-name">'+escapeText(card.name)+'</b>'+
    '<span class="id"><span>'+escapeText(suffix(card.tokenId).trim())+'</span>'+glimmer+'<span>'+escapeText(card.standard)+'</span></span>'+
    '</span>'+frame+'<span class="foil"></span></span>'
}
export function back(card) {
  return '<span class="face back"><span class="filigree">'+corners+'</span>'+
    '<span class="emblem"><img src="'+sprout+'" alt=""></span>'+
    '<span class="type-label">'+glimmer+escapeText(card.category)+glimmer+'</span><span class="foil"></span></span>'
}
export function deal(card){
  return '<div class="spread"><button data-op="flip" class="slot k'+escapeText(card.kind)+'" aria-label="Reveal '+escapeText(card.category)+'">'+
    '<span class="tiltable"><span class="turn">'+back(card)+'<span class="result"></span></span></span>'+
    '</button><section class="tags" aria-live="polite" aria-label="Card attributes" tabindex="0"></section></div>'
}
export const action=(op,label)=>'<button class="primary" data-op="'+op+'"><span>'+glimmer+label+glimmer+'</span></button>'
