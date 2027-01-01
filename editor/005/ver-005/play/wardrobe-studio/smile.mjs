// MOUTH-07 · Smile. The cheek and eyes stay on their own layers.
export function smile(side,p,dx,dy){
 const mouth=Array(32*42)
 const left=(side?17:13)+dx+32*((side?21:22)+dy)
 const right=left+(side?3:5)
 mouth[left]=mouth[right]=p.G
 for(let i=left+1;i<right;i++)mouth[i+32]=p.accent
 return mouth
}
