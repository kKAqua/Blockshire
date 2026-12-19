// RACE-06 · Vampire. Small bat wings on the shared Human silhouette.
const ink={
 K:'#110916',D:'#281731',S:'#4b2757',M:'#803669',P:'#a8457c',
 R:'#873353',V:'#b271aa'
}
const wing=[
 '...KKK',
 '..KVPSKK',
 '.KPSDSMPK',
 '.KMDMRSDKK',
 'KSDPMSRRSDK',
 'KDKMDSKKDSK',
 'KK.KSK..KKK',
 '....K'
]
const folded=[
 '....KKK',
 '...KVPMK',
 '..KPSDSKK',
 '.KMSRMDSK',
 'KSDDMPMSDK',
 'KSKKMSKDSK',
 'KK..KS.KDK',
 '.....K..KK'
]
const glide=[0,-1,-2,-1,0,1,1,0]
const breathe=[0,0,0,-1,-1,-1,0,1,0]
function draw(layer,rows,x,y,step=1,lift=0){
 for(let j=0;j<rows.length;j++){
   for(let i=0;i<rows[j].length;i++){
     const color=ink[rows[j][i]]
     if(!color)continue
     // The outer tips travel further than the fixed shoulder joints.
     const r=y+j+Math.round(lift*Math.max(0,1-i/8))
     layer[r*32+x+i*step]=color
   }
 }
}
export function batWings(view,body,phase,moving){
 const wings=Array(32*42)
 const side=view==='right',rear=view==='back'
 const lift=moving?glide[phase]:rear?-phase:breathe[phase]
 const shoulders=(body.findIndex(Boolean)>>5)+(rear?1:0)
 if(side)draw(wings,folded,1,shoulders-2,1,lift)
 else{
   const start=rear?4:1
   draw(wings,wing,start,shoulders-2,1,lift)
   draw(wings,wing,31-start,shoulders-2,-1,lift)
 }
 return wings
}
