// OUTFIT-09 · Shell Bikini. Moon Silk supplies the fit, hand masks, pleat
// motion and strap lengths. All pigments below are local to the new garment.
const sea={
 '#303563':'#154452','#465caa':'#16736e','#7195e3':'#2ba88c',
 '#a6c6ff':'#6edac2','#dee9ff':'#ccf8e9','#9c9ec7':'#80b7b7'
}
const nacre={
 W:'#ffffef',P:'#f4ccfa',R:'#b39aef',C:'#855bc2',D:'#573466',
 G:'#f8cd79',T:'#238378',A:'#6edac2'
}
// Pearl ribs taper to a lavender hinge. The foreshortened shell in
// profile ends at the original outer edge, inside the far arm.
const front=['.AW....WA.','WRWR..RWRW','RWPW..WPWR','CRWRDDRWRC','TDCRGGRCDT']
const side=['..AW....A','.WRWR..WR','TRWPW.WPW','TCRWRDDWR','TTDCRGGRC']
const back=['ATAGGATA','TTTTTTTT']

export function shellBikini(outfit,view){
 const skirt=(outfit.findLastIndex(Boolean)>>5)-3
 const band=outfit.findLastIndex((color,i)=>color&&(i>>5)<skirt)>>5
 const [rows,left]=view==='right'?[side,13]:view==='back'?[back,12]:[front,11]
 const shell=outfit.map((color,i)=>{
   const y=i>>5
   if(y>=skirt)return sea[color]||color
   const motif=rows[y-band+rows.length-1]
   return nacre[motif?.[(i&31)-left]]||nacre.A
 })
 // Extend only the peaks above the original shell. If a swinging hand
 // masks the pixel beneath, skip the matching ridge.
 if(view!=='back')for(let row=1;row>=0;row--){
   const start=(band-4+row)*32+left
   for(let x=0;x<rows[row].length;x++){
     const i=start+x,key=rows[row][x]
     if(shell[i+32]&&(view!=='right'||x<7)&&nacre[key]&&key!=='A')shell[i]=nacre[key]
   }
 }
 return shell
}
