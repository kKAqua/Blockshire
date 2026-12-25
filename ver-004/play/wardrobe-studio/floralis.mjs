// RACE-10 · Floralis. A pair of long forewings and smaller violet
// hindwings meet at the shoulder blades. The two sides share one mask.
const membrane={
 K:'#161229', D:'#315273', T:'#429b9f', B:'#69ccd0',
 M:'#a0ebdc', L:'#d9ffdd', W:'#fffde9', Y:'#ffe483',
 S:'#6c6cb1', V:'#aa9de0', P:'#efd4ff'
}
const opened=[
 '..KKK',
 '.KWWLKK',
 '.KLYMLLKK',
 '.KLWBMMLLK',
 '.KLMWBBMMMK',
 '.KLMMLBTBBMK',
 '..KMMMLBTTBMK',
 '..KLBMMLBBTTK',
 '...KLTBMMLBTDK',
 '....KMBTTMBBDK',
 '.....KDTBBBBTTK',
 '......KKDDTTBTDK',
 '.....KKPVBSVSDBL',
 '....KWPPSBVSSDMY',
 '...KPLLVSVDKKKDT',
 '...KLWVSVK.....K',
 '...KMPVSK',
 '...KPVSK',
 '...KVSK',
 '...KSK',
 '....K'
]
// The far upper tip peeks over the near wing in profile. The trailing
// edge sweeps back more sharply than in the frontal drawing.
const folded=[
 '.....KK',
 '....KLLK',
 '..KKKBBMK',
 '.KWWLKKMK',
 '.KLYMLLKK',
 '.KLWBMMLLK',
 '.KLMWBTBMMK',
 '.KLMMLBBTBK',
 '..KMMMLBTBMK',
 '..KLBMMLBTBK',
 '...KLTBMMLTDK',
 '....KMBTTMBTK',
 '.....KDTBBBTDK',
 '......KKDTTTDK',
 '....KKPPVSSDDK',
 '...KWPPLVSVKK',
 '..KPLLVSVSK',
 '..KLWPSVK',
 '..KMPVSK',
 '..KPVSK',
 '..KSKK',
 '...K'
]
const steps=[0,-1,-2,-1,0,1,2,1]
const drift=[0,0,-1,-1,-1,0,1,1,0]

export function fairyWings(view,body,phase,walk){
 const side=view==='right',rear=view==='back'
 const grid=side?folded:opened,wing=Array(32*42)
 const beat=walk?steps[phase]:rear?-phase:drift[phase]
 const shoulder=(body.findIndex(Boolean)>>5)+(rear?1:0)+3
 const root=side?13:15,top=shoulder-(side?14:12)
 for(let j=0;j<grid.length;j++){
   for(let i=0;i<grid[j].length;i++){
     const color=membrane[grid[j][i]]
     if(!color)continue
     // The tips travel further than the roots on the
     // upstroke. Keep each column continuous at pixel resolution.
     const lift=Math.round(beat*(root-i)/root)
     const k=(top+j+lift)*32
     wing[k+i]=color
     if(!side)wing[k+31-i]=color
   }
 }
 return wing
}
