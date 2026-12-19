// OUTFIT-10 · Leaf Dress. The Maid Dress is the sewing pattern. Rework
// only existing stitches, including the original wrist and hem cutouts.
const inks={
 K:'#110916',D:'#202232',T:'#0d5449',M:'#17895d',G:'#69c556',L:'#d4ef79',
 Y:'#ffe580',P:'#ff867a',R:'#e14860'
}
// The flower sits on a belt of braided vines. The outside leaves
// point away from the centre vein, which dips below the hem.
const leaves=[
 'DDDTMYTPMYMTDD',
 'DDTMTGPYPGTMTD',
 'DTMGLGMRMGLGMT',
 'DTGLMTGLGTMGGT',
 'DMGMTMGLMTMGLD',
 'DDTDDDTGTTDTDD'
]
const profile=[
 'DDDDTMYTTPTYDD',
 'DDDTMGGTPYPTDD',
 'DDTMGLGMTRLMTD',
 'DTGLMTGLGTMGLD',
 'DMGMTMGMGTGMMD',
 'DDTDDDTGTDDTDD'
]
const back=[
 'DMTLGMTTMGLTMD',
 'DGLGLTTTTGLGLD',
 'DMGTGLTTLGTGMD',
 'DMTTTGLLGTTTMD',
 'DDTMTMYYMTMTDD',
 'DDDTMGTTGMTDDD',
 'DDDTGTTTTGTDDD'
]
export function leafDress(layer,view,{neck,edge,waist,hem,bridge,near,nrow}){
 const side=view==='right',rear=view==='back'
 function thread(x,y){
   const r=y-neck,u=Math.min(x,31-x)
   if(y>hem)return y===hem+1?'T':'D'
   if(y>=waist){
     const fold=y===hem?5:Math.min(y-waist,4)
     return (side?profile:leaves)[fold][x-(side?10:9)]||'D'
   }
   if(rear)return back[Math.min(6,r)][x-9]||'T'
   if(side){
     const arm=10+Math.round((near-10)*(r-2)/Math.max(1,nrow-2))
     if(r>=2&&r<nrow&&x>arm&&x<=arm+2)return r===2?(x===11?'L':'G'):r===3?'M':'T'
     if(x<14)return x===13?(r<4?'G':'M'):r===1?'M':'T'
     if(y<edge)return x===19||x===21?'G':'T'
     if(y===edge)return x===bridge-2||x===bridge+1?'L':x>=16?'G':'M'
     return x===bridge-1||x===14?'T':x===bridge-2?'G':'M'
   }
   if(u<12)return r===1?'M':r===2?(u===10?'L':'G'):r===3?'M':'T'
   if(y<edge)return r===1?'L':r===2?'G':'M'
   if(y===edge)return u===14?'L':'G'
   return u===15||u===12?'T':u===14?'G':'M'
 }
 layer.forEach((color,i)=>{
   if(color!==inks.K)layer[i]=inks[thread(i%32,i>>5)]
 })
}
