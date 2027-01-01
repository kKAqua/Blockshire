// RACE-09 · Fenrir. Original Genesis I masks and fixed fur colors.
// Only the anchors change for the 32 x 42 Human grid.
const dark='#110916'
const wolf={K:dark,H:'#bfafbf',L:'#e4d6dc',A:'#ce8493',J:'#93839d'}
const fur={K:dark,H:'#e4d6dc',V:'#ae9db3',M:'#665673'}
const wolfTail=['........KKK...','.......KHHVK..','......KHHHVMK.','.......KVHVVMK','......KKVVVVMK','....KKVVVVVMK.','..KKVVVVVVMK..','.KVVVVVVMMK...','KMVVVVMMKK....','KMMVMMKK......','.KKKKK........']
const swing=[0,0,1,1,0,0,1,1]
const ear=['..KK.....','.KLHK....','.KHJHK...','KLHAJHK..','KHJAAJHK.','KHJAAAHHK','KJHJJHJH.','.KJHHH...']
const rearEar=['..KK.....','.KLHK....','.KHLLK...','KLHHHHK..','KHHHHHHK.','KJHHHHHHK','KJHJJHHH.','.KJHHH...']

function stamp(layer,rows,x,y,step,palette){
 for(const [j,row] of rows.entries()){
   for(let i=0;i<row.length;i++)if(row[i]!=='.'){
     layer[(y+j)*32+x+step*i]=palette[row[i]]
   }
 }
}

const idle=[0,0,0,1,1,1,1,0,0]
export function wolfParts(view,dx,dy,body,phase,walk){
 const wolfEars=Array(32*42),tail=Array(32*42)
 const rear=view==='back',side=view==='right'
 // Look right once and let the renderer reflect the assembled pose.
 // The far ear starts one row lower, as on the Genesis profile.
 const shape=rear?rearEar:ear
 stamp(wolfEars,shape,(side?6:7)+dx,(side?3:2)+dy,1,wolf)
 stamp(wolfEars,shape,(side?23:24)+dx,(side?4:2)+dy,-1,wolf)
 // Follow the hips even while the head tilts. The pale tip points
 // away from the body and swings one row on alternate footfalls.
 const hip=(body.findIndex(Boolean)>>5)+(rear?1:0)+8
 // Let the tail follow one beat behind the legs instead of
 // canceling the rise of the pelvis at the top of the stride.
 const lift=walk?swing[(phase+7)&7]:rear?0:idle[phase]
 stamp(tail,wolfTail,rear?16:14,hip-(rear?9:side?8:7)+lift,rear?1:-1,fur)
 return {wolfEars,tail}
}
