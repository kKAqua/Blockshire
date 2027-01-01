// Adult Human 01. Hand-keyed native grid from the attendant's stationary
// front pose. The profile and reverse are new views on the player's rig.
// Contact is (16,40), head row zero at y=6 for the relaxed posture.
export const inks={
 K:'#110916',M:'#1b1125',D:'#271c34',J:'#372944',U:'#493a56',H:'#60516e',
 G:'#99515d',T:'#c57983',S:'#e49aa0',L:'#f5b2ac',F:'#d57389',
 W:'#fff0ef',B:'#53615a',X:'#858979',E:'#eed9e7',P:'#b55770',
 a:'#674046',b:'#b8764d',c:'#f7cc84',d:'#ead4b5'
}
// The two buns are hair. The two fine gold sticks sit on an optional layer.
// The asymmetric fringe keeps a one-pixel opening for each eye.
const style={
 front:[
 [7,'KKKK'],
 [6,'KJUJK',16,'KKKK'],
 [5,'KJJDJK',15,'KUHJJ'+'K'],
 [5,'KDDJKKKKKKKDJDJJK'],
 [5,'KDKKJJDDDDJKKDDDK'],
 [5,'KKDDDDDDDDDDKKDDK'],
 [6,'KDDDJJUDJJJDDKKK'],
 [5,'KJJJJJJDDDJJJDDK'],
 [5,'KJJHHJJJJJJJDDDDDK'],
 [4,'KJJHHHJJJJJJJJJJDK'],
 [4,'KDJHHJJJJJDJJJJDK'],
 [4,'KDJJJJJJHHJJJDJDDK'],
 [4,'KDJJJJDJHJDJDDDDDK'],
 [4,'KDDJJJDDJJDDDDDDDK'],
 [4,'KDDJDDDDJJ.DDDDDDK'],
 [5,'KDDDDDDDD..DDDDDK'],
 [5,'KDDD..K.DK..DDDDK'],
 [5,'KDDD..K..K..DDDDK'],
 [5,'KDDD..K.....DDDK'],
 [5,'KDDK',18,'KK'],
 [5,'KDDK'],
 [6,'KKK']
 ],
 left:[
 [9,'KKK'],
 [8,'KJUJK',17,'KKKK'],
 [7,'KJJDDK',16,'KUHJJ'+'K'],
 [7,'KDDKKKKKKKJJDJJK'],
 [7,'KKKJUUJJJJKKDDDK'],
 [6,'KJUUJJJDJJJJKKDDK'],
 [5,'KJJJJDDDJJJJJDKK'],
 [4,'KDJJJJJJJJHHJJJDDK'],
 [4,'KDJDJJJJJJHHHJJJDK'],
 [3,'KDJDJJJJJJJHHJJJJDK'],
 [3,'KDDDJJDJJJJJJJJJJDK'],
 [4,'KDDDDDDJJJJJJJJJJDK'],
 [4,'KDDDJJJDJJJDJJJJDDK'],
 [4,'KDDDDJJDDDDDDDDDDDK'],
 [4,'KDD.DDJ..DDJJDDDDDK'],
 [5,'DD..DDD..DDJJDDDDK'],
 [5,'....KD...DDJDDDDDK'],
 [5,'.....K...DDJDDDDK'],
 [14,'DDDDDDDK'],
 [14,'DDDKDDK'],
 [15,'DDKKK'],
 [15,'KK']
 ],
 back:[
 [7,'KKKK'],
 [6,'KJUJK',16,'KKKK'],
 [5,'KJJDJK',15,'KUHJJ'+'K'],
 [5,'KDDJKKKKKKKDJDJJK'],
 [5,'KDKKJJDDDDJKKDDDK'],
 [5,'KKDDDDDDDDDDKKDDK'],
 [6,'KDDJJJJJJJJJDDKK'],
 [5,'KJJJDJJJJJJDJDDK'],
 [5,'KJUJJJJJJJJJDDDDK'],
 [4,'KJJHHJJJJJJJJJJJDK'],
 [4,'KDJHHHJJJJJJJJJJDK'],
 [4,'KDJJJJUUJDJJJJJDDK'],
 [4,'KDJJJJJUJJJJJJJDDK'],
 [4,'KDJJJJJJJJJJJDDDDK'],
 [4,'KDDJJJDDJJJDDDDDDK'],
 [5,'KDDJJDDDDJDDDDDDK'],
 [5,'KDDDDDDDDDDDDDDDK'],
 [5,'KDDDDDDDDDDDDDDDK'],
 [5,'KDDDKDDDDDDDKDDDK'],
 [5,'KDDKKKDDDDKKKDDK'],
 [5,'KDDKKKKKKKKKKDDK'],
 [6,'KKK..........KK']
 ]
}
const ornament=[[0,11,'b',17,'b'],[1,10,'c',17,'c'],[2,9,'b',17,'a'],[5,2,'bcb',7,'ca',15,'c'],[6,6,'b',16,'b',22,'bc'],[7,17,'a',24,'bb']]
const profilePins=[[0,11,'b',19,'b'],[1,10,'c',19,'c'],[2,9,'b',19,'a'],[5,6,'bc',16,'c'],[6,17,'b',23,'bc'],[7,18,'a',25,'b']]
export function buns(facing,top){
 const side=facing==='left',rear=facing==='back',origin=3
 const result={face:[],expression:[],hair:[],hat:[]}
 const put=(layer,x,y,c)=>{if(c&&c!=='.')result[layer][(top-6+y+2)*32+origin+x]=inks[c]}
 const stamp=(layer,y,line)=>{
   for(let k=0;k<line.length;k+=2)for(let i=0;i<line[k+1].length;i++)put(layer,line[k]+i,y,line[k+1][i])
 }
 if(!rear){
   // Fill the cheek below the fringe. Keep physical outlines out of the eye layer.
   const left=side?[7,6,5,5,5,4,4,4,4,5,6]:[8,7,7,7,7,7,7,7,7,8,9]
   const right=side?[18,18,18,18,18,17,17,16,16,15,14]:[18,19,19,19,19,19,19,19,18,17,16]
   for(let j=0;j<11;j++){
     const l=left[j],r=right[j]
     for(let x=l;x<=r;x++)put('face',x,12+j,x===l||x===r?'K':x===r-1||j<5||j===10&&x===l+1?'T':'S')
   }
   if(side){
     stamp('expression',17,[6,'E',11,'E'])
     stamp('expression',18,[5,'WX',11,'BXW'])
     stamp('expression',19,[5,'WB',11,'BXW'])
     stamp('expression',20,[5,'F',11,'FFF'])
     stamp('expression',22,[9,'G'])
   }else{
     stamp('expression',17,[15,'E'])
     stamp('expression',18,[9,'WX',15,'BW'])
     stamp('expression',19,[9,'WB',15,'BW'])
     stamp('expression',20,[9,'FF',15,'FF'])
     stamp('expression',22,[12,'G'])
   }
 }
 style[facing].forEach((row,j)=>stamp('hair',j+2,row))
 for(const [y,...row] of side?profilePins:ornament)stamp('hat',y,row)
 return result
}
