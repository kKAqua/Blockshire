// EYES-05 · luminous irises. Both highlights and the shade at the foot
// of each eye follow the iris swatch, independent of skin or hood.
const mix=(hex,rgb,a)=>'#'+hex.slice(1).match(/../g).map((v,i)=>
 Math.round((1-a)*parseInt(v,16)+a*rgb[i]).toString(16).padStart(2,'0')).join('')
export function glowingEyes(side,[low,high],dx,dy){
 const out=Array(32*42)
 const swatch={S:low,M:high,L:mix(high,[254,251,255],.41),W:mix(high,[255,255,255],.8)}
 const stamp=(x,rows)=>rows.forEach((s,j)=>{
   for(let i=0;i<s.length;i++)out[((side?17:18)+dy+j)*32+x+dx+i]=swatch[s[i]]
 })
 stamp(side?15:11,['MLL','LWL','SMM'])
 if(side)stamp(20,['LL','WL','MS'])
 else stamp(18,['LLM','LWL','MMS'])
 return out
}
