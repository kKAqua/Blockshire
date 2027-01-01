// RACE-12 · Nivara. Original Genesis ear silhouette and recessed fold.
// The anchor follows the Human face, including its sideways idle drift.
const ear=[
 '.KKKKK..',
 'KSSSSSK.',
 '.KSSTTSK',
 '..KSGGSK',
 '...KTSSK',
 '....KTK.',
 '.....K..'
]
export function nivaraEars(view,dx,dy,skin){
 const ink={K:'#140d1b',S:skin.S,T:skin.T,G:skin.G}
 const layer=Array(32*42),side=view==='right'
 const left=side?5:2
 for(const [j,row] of ear.entries()){
   const y=32*(14+dy+j)
   for(let i=0;i<row.length;i++){
     const color=ink[row[i]]
     if(!color)continue
     const x=left+i
     layer[y+dx+x]=color
     if(!side)layer[y+dx+31-x]=color
   }
 }
 return layer
}
