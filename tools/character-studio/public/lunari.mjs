// RACE-04 · Lunari. The ear on the character's right stands upright,
// the left bends at the upper third. Both profiles reuse the front pixels.
const fur={
 K:'#110916',W:'#ffe6df',H:'#fff6eb',P:'#fe9494',B:'#ffc1b2',
 S:'#c78394',V:'#b3aed6',L:'#e0daee'
}
const rear={...fur,B:fur.H,P:fur.W,S:fur.L,W:fur.L}
const straight=[
 [0,'KKK'],[-1,'KHHWK'],[-1,'KHBWK'],[-1,'KWBPPK'],[-1,'KWPPWK'],
 [0,'KWPPWK'],[0,'KWPPWK'],[0,'KWPSWK'],[1,'KWPSK'],[1,'KLWWK'],[2,'KKK']
]
const folded=[
 [4,'KKKKK'],[3,'KHHHHHKK'],[2,'KWBKKHHHWK'],[1,'KWPPWKWHWWK'],
 [1,'KWPPWKKWWLK'],[0,'KWPSWK.KVLK'],[0,'KLSWK...KK'],[0,'KLWWK'],[1,'KKK']
]
const puffBack=[
 [2,'KKKK'],[1,'KHHHHK'],[0,'KHWHWLK'],[0,'KWWWWLVK'],
 [1,'KWLLVK'],[2,'KVVK'],[3,'KK']
]
const puffSide=[
 [2,'KKK'],[1,'KHHWK'],[0,'KHWWWLLKK'],[0,'KWWLLVVKK'],[1,'KLVVK'],[2,'KKK']
]
function mark(layer,rows,x,y,step,palette){
 rows.forEach(([offset,run],j)=>{
   for(let i=0;i<run.length;i++)if(run[i]!=='.')layer[(y+j)*32+x+step*(offset+i)]=palette[run[i]]
 })
}
const stride=[0,0,1,1,0,-1,-1,0]
const twitch=[0,0,-1,0,0,1,1,0,0]
const bob=[0,1,1,0,-1,0,1,0]
const swing=[0,1,1,0,0,-1,-1,0]
const tuck=[5,5,5,5,5,6,7,7]
export function moonRabbit(dir,dx,dy,body,phase,walk){
 const rabbitEars=Array(32*42),puff=Array(32*42)
 const side=dir==='right'||dir==='left',back=dir==='back'
 const flex=walk?stride[phase]:back?phase:twitch[phase]
 const lag=walk?stride[(phase+7)%8]:back?phase:twitch[(phase+8)%9]
 function ear(rows,x,colors,bent){
   // Match the front bounce even at the highest side stride.
   const heel=11+Math.max(-1,dy)
   // The folded ear is always farther away in the two side views.
   const far=side&&bent
   // Build the right profile once. The compositor mirrors the entire
   // frame, including both ears, for the left-facing pose.
   const flip=back?-1:1
   const start=(flip<0?31-x:x)+dx
   // Animate only the upper part. Both roots remain attached to the
   // skull on the highest walk phases and on the lowest breathing pose.
   const pose=[]
   rows.forEach(([offset,line],i)=>{
     if(i===5&&!bent&&heel<rows.length)return
     if(i===3&&bent&&lag===1)return
     const shift=bent?(lag<0&&i<3?1:0):i<4?-flex:0
     pose.push([offset+shift,line])
   })
   mark(rabbitEars,pose,start,heel+1-pose.length-(far?1:0),flip,colors)
 }
 ear(straight,9,back?rear:fur,false)
 ear(folded,17,back?rear:fur,true)
 const hip=(body.findIndex(Boolean)>>5)+(back?1:0)+9
 if(back)mark(puff,puffBack,12+(walk?swing[phase]:0),hip-3+(walk?bob[phase]:phase),1,fur)
 if(side)mark(puff,puffSide,walk?tuck[phase]:5,hip-3+(walk?bob[phase]:0),1,fur)
 return {rabbitEars,puff}
}
