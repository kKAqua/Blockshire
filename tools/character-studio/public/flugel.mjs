// RACE-05 · Flugel. Pair the wings at the lower back. The leading
// edge bends above the joint, then opens into three long primaries.
const feather={
 K:'#19112b',D:'#5c5693',S:'#928ada',B:'#b4bdf8',
 L:'#d9e4ff',W:'#fffaff',H:'#ffffff'
}
const spread=[
 '.....KKKK',
 '....KHHHWK',
 '...KHHLBWWK',
 '..KHHLBWHLLK',
 '.KHWBLWHLLBBK',
 '.KHLBWHBLHWBBK',
 '.KWLWHBWHBLBBBK',
 '.KHLWHBWHBBSLBBK',
 'KHLWHBWHBBDSSSBK',
 'KLWHBWHBSDKSBDK',
 'KWHLWHBSDKKSK',
 'KWHKWBSDK.KK',
 'KWKKLBSK',
 'KLK.KSK',
 'KBK.KK',
 'KK'
]
const profile=[
 '...KKKK',
 '..KWHWWK',
 '..KHLBLWK',
 '.KHWBBLHWK',
 '.KHLBLWHLLK',
 'KHWBLWHLLWHKK',
 'KHLBWHLWHBLBSK',
 'KLHWHBWHBBSBBK',
 'KWHBLWHBBSDSK',
 'KWBLWHBSDKDK',
 'KLHLWBSDK.K',
 'KWHKBSK',
 'KWKKSK',
 'KLK.K',
 'KK'
]
// A wave travels from the joint out along the flight feathers. Keep
// the roots locked to the body through head turns and shoulder motion.
const walkBeat=[0,-1,-2,-1,0,1,1,0]
const idleBeat=[0,0,-1,-1,0,0,1,1,0]
export function flightWings(view,body,phase,moving){
 const side=view==='right',back=view==='back'
 const rows=side?profile:spread
 const beat=moving?walkBeat[phase]:back?-phase:idleBeat[phase]
 const hip=(body.findIndex(Boolean)>>5)+(back?1:0)+7
 const pixels=Array(32*42)
 rows.forEach((row,y)=>{
   for(let x=0;x<row.length;x++){
     const color=feather[row[x]]
     if(!color)continue
     const lift=Math.round(beat*Math.max(0,1-x/11))
     const top=Math.min(40-rows.length,hip-(side?7:9)+lift)
     const pos=(top+y)*32
     pixels[pos+x]=color
     if(!side)pixels[pos+31-x]=color
   }
 })
 return pixels
}
