// HAT-04 · Halo. The white arc splits into lavender forks on one side
// and mint rays on the other. A golden spur meets the upper edge.
const light={
 V:'#ccc3ff',L:'#f1eaff',W:'#ffffff',
 Y:'#fff2a7',G:'#a1ffdf',T:'#5accd5'
}
const crest=[
 'W..L.......Y',
 '.WLWV.....YW',
 '..VWWWLL.WY',
 '...LWWWWWY',
 '....VW...WG',
 '....LV....WG',
 '.....L....GW',
 '.....VL...GWG',
 '......LWWWWT.G',
 '........GGTWG.G',
 '............G..G'
]
// Keep a smaller version at the temple on Lunari, and between the
// horns on Drakari when both are in view.
const narrow=[
 'W.L',
 '.WLV....Y',
 '..VWWWLY',
 '..VW..WG',
 '..L....G',
 '...L..WG',
 '....WWWG',
 '......G.G',
 '.......G.G'
]
// Keep the two prongs visible in the gap between the wolf ears.
const wildkin=['W.L......Y','.VLWWWWWY','..VW..WG','...LWWG','....GT']
export function halo(view,dx,dy,phase,moving,race){
 const layer=Array(32*42)
 const back=view==='back',between=race===3&&view!=='right'
 const offset=race===3||race===4
 const wolf=race===9
 const x0=(wolf?(view==='right'?10:11):between?11:offset?1:view==='right'?13:14)+dx
 const y0=Math.max(1,(offset&&!between?4:1)+dy)
 const glint=moving?phase===2||phase===6:phase===1||phase===5
 const rows=wolf?wildkin:offset?narrow:crest
 rows.forEach((row,j)=>{
   for(let i=0;i<row.length;i++){
     const color=light[row[i]]
     if(!color)continue
     const x=back?31-x0-i:x0+i
     layer[32*(y0+j)+x]=glint&&'VY'.includes(row[i])?light.W:color
   }
 })
 return layer
}
