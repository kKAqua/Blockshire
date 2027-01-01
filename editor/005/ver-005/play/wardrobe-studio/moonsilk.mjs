// OUTFIT-07 · Moon Silk. The blue bra and mini skirt share a single
// transparent atlas. No wrist, foot, hair or race pixels belong to it.
const fabric={
 K:'#110916',D:'#303563',S:'#465caa',B:'#7195e3',
 L:'#a6c6ff',H:'#dee9ff',W:'#fff9f1',V:'#9c9ec7',Y:'#e7be78'
}
// A narrow white flounce, shaded pleats and a fine warm hem.
const frontSkirt=[
 [11,'KVWHWWHWVK'],
 [10,'KHLVBLBLVLHK'],
 [9,'KLBSLBSSBLSBLK'],
 [8,'KKYSDYBDDBYDSYKK']
]
const sideSkirt=[
 [12,'KVWHWWHHVK'],
 [11,'KHLVLBHLVBK'],
 [10,'KSLBSBLBSBLBK'],
 [9,'KKYSDYBSDYBDSKK']
]
const cups=['.W......W.','.YL....LY.','BLHL..LHLB','SBLBSSBLBS','DSVVHHVVSD']
const profile=['..W.....W','..YL...YL','SBLHL.LLB','SBLBBSSBB','DSVVHHVVS']
const swayFront=[0,1,1,0,0,-1,-1,0],swaySide=[0,0,-1,-1,0,0,0,0]

export function moonSilk(outfit,view,{neck,edge,base,guard,phase,walk,rise=0,near,nrow,stop}){
 const side=view==='right',back=view==='back'
 const hip=(side&&!walk?25:neck)+8+rise
 const palm=(x,y)=>guard[y*32+x]
 const put=(x,y,pigment)=>{
   if(fabric[pigment]&&!palm(x,y))outfit[32*y+x]=fabric[pigment]
 }
 // The strap length adjusts to the existing breathing and stride keys.
 const band=back?neck+5:Math.min(hip-2,Math.max(neck+5,edge+(side?2:1)))
 function bodice(x,y,c){
   const k=y*32+x
   if(!base[k]||base[k]===fabric.K)return
   if(side){
     if(x>=stop(y))return
     const r=y-neck
     if(r>=2&&r<nrow){
       const arm=Math.round(11+(near-10)*(r-2)/Math.max(1,nrow-2))
       if(x<=arm+1)return
     }
   }
   put(x,y,c)
 }
 for(let y=neck+1;y<=band;y++){
   const r=y-band
   if(side){
     const row=profile[r+4]
     for(let x=13;x<=21;x++)bodice(x,y,row?.[x-13]??(x===15?'W':'.'))
   }else if(back){
     for(let x=12;x<=19;x++)bodice(x,y,r===0?'S':r===-1?'B':x===12||x===19?'W':'.')
   }else{
     const row=cups[r+4]
     for(let x=11;x<=20;x++)bodice(x,y,row?.[x-11]??(x===12||x===19?'W':'.'))
   }
 }
 const rows=side?sideSkirt:frontSkirt
 const sway=walk?(side?swaySide:swayFront)[phase]:0
 for(let j=0;j<4;j++){
   const [x0,line]=rows[j]
   const shift=j>=2?sway:0
   for(let i=0;i<line.length;i++)put(x0+shift+i,hip+j,line[i])
 }
}
