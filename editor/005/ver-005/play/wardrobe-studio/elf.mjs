// RACE-02 · Slim, upswept Elf ears. Anchor to the moving face.
// The caller reflects the whole right-facing sprite for left.
const ear=[
 'KKK....',
 'KLKKKK.',
 '.KSLSSK',
 '..KKTGK',
 '....KSK',
 '.....K.'
]
export function elfEars(view,dx,dy,skin){
 const layer=Array(32*42),side=view==='right'
 function stamp(x,step){
   ear.forEach((row,j)=>{
     const start=(j+dy+(side?14:15))*32+x+dx
     for(let i=0;i<row.length;i++){
       if(row[i]!=='.')layer[start+i*step]=skin[row[i]]
     }
   })
 }
 stamp(side?6:3,1)
 if(!side)stamp(28,-1)
 return layer
}
