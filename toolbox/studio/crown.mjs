// HAT-05 · Flower Crown. Open flowers at the brow give way to buds
// along the woven stems at the nape. All flowers ride the head anchor.
const colors={
 D:'#18202a',T:'#216048',G:'#58a748',L:'#badf64',
 F:'#ffeaba',W:'#fffdf1',I:'#ebbbab',P:'#ffbec5',C:'#fa7885',R:'#a63360',
 Y:'#ffce42',O:'#dd7838'
}
const band=[
 '...DD..............DD...',
 '...DLG.DDD...D.DD.DGLD..',
 '.DDDTGGDLGDDDGLGDGGTDDD.',
 'DDLGTTTTGTGLGLGTTTTTGLDD',
 'DDGGGTTGGTGGTGTGTTTGGGDD',
 '.DDTTTTDLTTTGLTTTGTTTDD.',
 '.DGLDDDTGGTGTTTGLDDGLGD.',
 '.DD..DDDDTTGTGLDDDD..DD.',
 '.........DDDDDD.........'
]
const rose=[
 '..PP.',
 'PFWPC',
 'FPYOC',
 'CPCPR',
 '.RCR.'
]
const ivory=[
 '.WW.',
 'FWWF',
 'WYOF',
 '.IF.'
]
const bud=['.P.','CYF','.R.']
const daisy=['.W.','WYW','.F.']
// Drop below horn and ear roots on Drakari, Lunari and Wildkin.
export const crownDrop=[0,0,0,2,2,0,0,0,0,2,0,0]
export function flowerCrown(view,dx=0,dy=0,race=0){
 const layer=Array(32*42)
 dy+=crownDrop[race]||0
 function mark(x,y,pattern){
   pattern.forEach((s,j)=>{
     for(let i=0;i<s.length;i++)if(s[i]!=='.')layer[(y+dy+j)*32+x+dx+i]=colors[s[i]]
   })
 }
 mark(4,5,band)
 if(view==='front'){
   mark(8,7,rose)
   mark(14,8,ivory)
   mark(19,7,rose)
   mark(5,8,daisy)
   mark(24,8,daisy)
 }else if(view==='right'){
   mark(8,8,daisy)
   mark(11,10,bud)
   mark(15,8,rose)
   mark(21,7,ivory)
   mark(5,8,bud)
 }else{
   mark(6,8,ivory)
   mark(22,8,ivory)
   mark(12,9,bud)
   mark(17,9,daisy)
 }
 return layer
}
