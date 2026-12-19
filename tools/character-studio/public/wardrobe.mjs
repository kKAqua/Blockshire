// The two work outfits are independent opaque-color runs over the base rig.
// r=0 is the neck. A dot leaves the body visible. Upper runs are registered
// at x=9 from the front / rear, x=10 in profile. The rig supplies the ink
// silhouette, so spreading a leg or raising an arm also moves its garment.
const colors={
 K:'#110916', d:'#40272f', r:'#5d413b', b:'#716054',
 W:'#cdc9c8', i:'#a8a38c', G:'#fab853', g:'#e58f4c',
 a:'#8e7e70', h:'#dfdacf', s:'#301d28', v:'#853f38', p:'#654535'
}
const overalls={
 front:[
  '....iiiiii....',
  '..dbiW..Wibd..',
  '.idrWWWWWWrdi.',
  '.idbdrrrrrbdi.',
  '.idbddbbbbbdi.',
  '.idGgddddddri.',
  '.rrrrbbbbrrrr.',
  '.rddddrrrrrrr.',
  '.rddddbrrrrrr.',
  '.rbddbbbbbrrr.'
 ],
 right:[
  '...rr.......',
  '..ddbiW..i..',
  '.irddriWWWb.',
  '.i.bdbrdrbb.',
  '.i.bbdbdbbb.',
  '.i.rrdGgddd.',
  '.i.rrbbbbbr.',
  '...rbddddbr.',
  '...rbddddrr.',
  '...rrbddbbb.'
 ],
 back:[
  '....iiiiii....',
  '..dbiWWWWibd..',
  '.irdrWWWWrdri.',
  '.iWrdriirdrWi.',
  '.iWWrddddrWWi.',
  '.iddrrddrrddi.',
  '.rrbrrrrrrbrr.',
  '.rrddrbbrddrr.',
  '.rrrrrbbrrrrr.',
  '.rrbrbbbbrbrr.'
 ]
}
const farmer={
 front:[
  '....i....i....',
  '..iWir..riWi..',
  '.iWWWi..iWWWi.',
  '.iWWWvWWvWWWi.',
  '.iiWWWWWWWWii.',
  '.iaWhWWWWhWai.',
  '.aiiWWWWWWiia.',
  '.rrprrrrrrprr.',
  '.iWWWWWWWWWWi.',
  '.aiiiWWWWiiia.'
 ],
 right:[
  '...i........',
  '..iWWir.rW..',
  '.iiiWWi.WWW.',
  '.iWWWWrWrWW.',
  '.iiWWWWWWWW.',
  '.iiiiiWWWWW.',
  '...riiWWWWi.',
  '...irrrrrrr.',
  '...iWWWWWWW.',
  '...iiiWWiWW.'
 ],
 back:[
  '....iiiiii....',
  '..iWWiiiiWWi..',
  '.iWWWWWWWWWWi.',
  '.iWWhWWWWhWWi.',
  '.iiWWWWWWWWii.',
  '.iaWWWWWWWWai.',
  '.aiWiiWWiiWia.',
  '.rrprrrrrrprr.',
  '.iWWWWWWWWWWi.',
  '.aiiiWWWWiiia.'
 ]
}

// Wrist contacts in the shared walk cycle. The rear exchanges the two
// arm placements, while the side hand can swing across the belt.
const wrists=[[5,6],[3,5],[3,4],[6,5],[6,5],[5,3],[4,3],[5,6]]
const swing=[[10,7],[10,6],[9,5],[8,4],[10,6],[12,6],[14,5],[15,4]]
export function palm(x,row,center,top,extra){
 const y=row-top
 return y>=0&&y<=4+extra&&Math.abs(x-center)<=(y===0||y===4+extra?1:2)
}
// Preserve the longest temple on every hairstyle so that an outfit sheet
// is identical whichever hair layer the player chooses.
export function fringe(side,phase,x,r){
 if(side)return (r===0&&x<=(phase===4||phase===5?14:13))||(phase===6&&r===1&&x<=14)
 if(r===0)return x===12&&phase===4
 if(r===1)return (phase===5&&x<=12)||(phase===6&&x<=10)||(phase===7&&x<=11)
 return phase===6&&r===2&&x<=12
}

export function wardrobe(t,dir,phase,moving,layers){
 const outfit=Array(32*42)
 if(t.outfit!==2&&t.outfit!==3)return outfit
 const {body,face}=layers
 const side=dir==='right',back=dir==='back',work=t.outfit===2
 const rows=(work?overalls:farmer)[dir]
 const neck=(body.findIndex(Boolean)>>5)+(back?1:0)
 const extra=Number(back&&!moving&&phase===1)
 const hip=side&&!moving?35:neck+10+extra
 const [a,b]=moving?wrists[phase]:[5,5]
 const [near,wrist]=moving?swing[phase]:[10,5]
 const far=moving&&phase!==3?5:4
 const ink=colors.K
 body.forEach((v,k)=>{
   const x=k%32,y=k>>5,r=y-neck
   if(r<0||face[k])return
   if(!back&&fringe(side,moving?0:phase,x,r))return
   if(side){
     if(palm(x,r,near,wrist,0))return
     // The visible sliver of the distant palm starts after the torso
     // contour. A fitted profile can use one more column at the shoulder.
     if(r>=far&&y<hip&&x>(body[y*32+21]===ink?21:22))return
   }else if(palm(x,r,9,back?b:a,extra)||palm(x,r,22,back?a:b,extra))return
   let cloth
   if(y>=hip){
     const leg=y-hip
     if(work){
       // Cuffed work shorts with the exposed calves from the front study.
       if(leg>1)return
       cloth=leg?'r':x<12||x>19?'r':'b'
     }else{
       // Brown breeches and a contrasting leather boot cuff. The shaft
       // shortens on a lifted foot without changing any contact pixels.
       cloth=leg===0?'r':leg===1?'d':leg===2?'b':leg===3?'r':'s'
     }
   }else{
     const row=r-extra*(r>8)
     cloth=rows[row]?.[x-(side?10:9)]
     if(side){
       if(x>21&&body[y*32+21]===ink)cloth='i'
       else if(x>20&&v!==ink)cloth=work?'r':'i'
       if(r>=3&&r<wrist){
         const arm=Math.round(11+(near-10)*(r-2)/(wrist-2))
         if(x===arm||(r===3&&x<arm-1))cloth='i'
         // A folded linen sleeve continues into the shirt at the shoulder.
         if(!work&&x===arm+1&&arm===11&&r<=4){
           outfit[k]=r===3?colors.W:colors.i
           return
         }
       }
     }
     if(!cloth||cloth==='.'){
       if(row<3&&x>=13&&x<=19)return
       cloth=work?(row<6?'i':'r'):'i'
     }
   }
   outfit[k]=v===ink?ink:colors[cloth]
 })
 return outfit
}
