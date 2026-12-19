// RACE-08 · A pair of fan fins replaces the exposed Human ears.
// The three rays converge at the ear root. The far fin is hidden in profile.
const lagoon={
 K:'#110916',D:'#23516c',S:'#238a99',M:'#50cdc2',L:'#aaf4db',H:'#e0fff0'
}
const fan=[
 'KKK....',
 'KHLKK..',
 '.KSMHK.',
 'KLLSDKK',
 '.KMSLMK',
 '.KLMDK.',
 '..KKK..'
]
const profile=[
 'KKK....',
 'KHLKK..',
 '.KMLLK.',
 'KHHSMDK',
 '.KMSLMK',
 '.KLMDK.',
 '..KKK..'
]
export function finEars(view,dx,dy){
 const fins=Array(32*42),side=view==='right'
 const shape=side?profile:fan
 for(const [j,row] of shape.entries())for(let i=0;i<row.length;i++){
   const c=lagoon[row[i]]
   if(!c)continue
   const base=(dy+15+j)*32+dx
   fins[base+(side?5:3)+i]=c
   if(!side)fins[base+28-i]=c
 }
 return fins
}
