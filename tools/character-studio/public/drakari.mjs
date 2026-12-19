// RACE-03 · Kael's red horns, short swept ears and flame-tipped tail.
// The head follows the existing face landmark. The tail has a separate
// anchor at the pelvis, so a turn of the head never drags it sideways.
const scale={
 K:'#110916',D:'#472239',S:'#751e3b',R:'#b93544',M:'#e0524a',
 H:'#ff9466',Y:'#ffce69',O:'#e28b47'
}
const horn=[
 '..KK...', '.KMK...', 'KRMHK..', 'KSRMK..', 'KSRSRK.',
 '.KRMHMK', '.KSRMMK', '..KSRRK', '...KKK.'
]
const far=[
 '..KK..', '.KMK..', 'KRHMK.', 'KSRMK.',
 'KSRRK.', '.KRSMK', '.KSRRK', '..KKK.'
]
const ear=['KK.....','KLKK...','.KSLSKK','..KTSSK','...KGTT','.....KK']

function stamp(layer,x,y,rows,palette=scale,step=1){
 for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
   const mark=rows[j][i]
   if(mark!=='.')layer[(y+j)*32+x+step*i]=palette[mark]
 }
}
function crown(view,dx,dy,skin){
 const layer=Array(32*42)
 if(view==='right'){
   stamp(layer,22+dx,3+dy,far,scale,-1)
   stamp(layer,15+dx,3+dy,horn,scale,-1)
   stamp(layer,4+dx,14+dy,ear,skin)
 }else{
   stamp(layer,6+dx,2+dy,horn)
   stamp(layer,25+dx,2+dy,horn,scale,-1)
   stamp(layer,2+dx,14+dy,ear,skin)
   stamp(layer,29+dx,14+dy,ear,skin,-1)
 }
 return layer
}

// Hand-keyed bends. The tip lags behind the hips by a beat. The collar
// stays attached to the point while the inner curve opens on a long stride.
const tip=['KK....','KHK...','KMYKK.','KRMYRK','KSRRK.', '.KOK..']
const arcs=[
 ['..KRK.........','..KMSK........','..KRSKK.......','..KSRMKK.....K',
  '...KRRSKKK..KM','...KSRMRHKKKRM','....KDSRRMMRRS','.....KKSSSSSDK','.......KKKKKK.'],
 ['..KRK.........','..KMSKK.......','..KSRMKK.....K','...KRRSKKK..KM',
  '...KSRMRHKKKRM','....KDSRRMMRRS','.....KKSSSSSDK','.......KKKKKK.'],
 ['..KRK........','..KMSKK.....K','..KSRMKKK..KM',
  '...KRRSHKKKRM','...KDSRRMMRRS','....KKSSSSSDK','......KKKKKK.']
]
const stepBend=[1,0,0,1,2,2,2,1]
const idleBend=[1,1,0,0,0,1,2,2,1]
function flameTail(view,body,phase,walk){
 const layer=Array(32*42),rear=view==='back'
 const bend=walk?stepBend[phase]:rear?1-phase:idleBend[phase]
 const hip=(body.findIndex(Boolean)>>5)+(rear?1:0)+8
 const x=rear?30:1,step=rear?-1:1
 const y=hip-3+bend
 const shift=bend===2?1:0
 stamp(layer,x+shift*step,y-6,tip,scale,step)
 stamp(layer,x+shift*step,y,arcs[bend],scale,step)
 if(rear){
   stamp(layer,14,hip-1,['.KKKK..','KMMRRK.','KSHMMRK','KSRRRSR','.KDSDSR','..KKKKK'])
 }
 return layer
}
export function dragonParts(view,dx,dy,skin,body,phase,walk){
 return {horns:crown(view,dx,dy,skin),tail:flameTail(view,body,phase,walk)}
}
