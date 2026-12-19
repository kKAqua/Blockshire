// Sprite coordinates are whole world pixels. The anchor is at the feet.
const ink='#291e32', deep='#3b2939', bark='#57343b', umber='#78423b',
  wood='#9f5c42', warm='#c58150', sand='#edb76b', gold='#ffda80',
  pine='#174344', fern='#28724b', leaf='#71ab47', lime='#bdd85a',
  ruby='#72263c', red='#bb3540', coral='#f86349', cream='#ffebba',
  frost='#b6d7ea', ice='#e7f6f7', white='#fffef4'
const mix=(a,b,t)=>a+(b-a)*t
const snap=Math.round
function pencil(c,region) {
  const cold=region===2, coast=region===1
  const box=(x,y,w,h,color)=>{
    c.fillStyle=color
    c.fillRect(snap(x),snap(y),w,h)
  }
  const dot=(x,y,color)=>box(x,y,1,1,color)
  function line(x,y,u,v,color) {
    const n=Math.max(Math.abs(snap(u)-snap(x)),Math.abs(snap(v)-snap(y)),1)
    for(let i=0;i<=n;i++)dot(mix(x,u,i/n),mix(y,v,i/n),color)
  }
  function oval(x,y,rx,ry,color) {
    for(let j=-ry;j<=ry;j++){
      const r=Math.floor((rx+.35)*Math.sqrt(1-(j/(ry+.4))**2))
      box(x-r,y+j,1+2*r,1,color)
    }
  }
  function poly(color,...pts) {
    const xy=pts.filter((v,i)=>i%2)
    for(let y=Math.min(...xy);y<=Math.max(...xy);y++){
      const cuts=[]
      for(let i=0;i<pts.length;i+=2){
        const k=(i+2)%pts.length, [a,b]=[pts[i+1],pts[k+1]]
        if((a>y)!==(b>y))cuts.push(snap(mix(pts[i],pts[k],(y-a)/(b-a))))
      }
      cuts.sort((a,b)=>a-b)
      for(let i=0;i<cuts.length;i+=2)box(cuts[i],y,cuts[i+1]-cuts[i]+1,1,color)
    }
    for(let i=0;i<pts.length;i+=2)line(pts[i],pts[i+1],pts[(i+2)%pts.length],pts[(i+3)%pts.length],color)
  }
  function shadow(x,y,w,depth=3) {
    oval(x-1,y,w,depth,cold?'#56759a36':'#23303944')
    oval(x,y-1,Math.ceil(w*.75),Math.ceil(depth*.65),'#20193056')
  }
  function snow(x,y,w) {
    box(x,y,w,2,frost)
    box(x,y,w,1,ice)
    box(x+1,y-1,w-2,1,white)
    box(x+2,y-2,Math.max(1,w>>2),1,white)
    if(w>7)box(x+w-4,y+1,2,2,ice)
  }
  function pole(x,y,b,w=6) {
    box(x,y,w,b-y+1,ink)
    box(x+1,y+1,w-2,b-y-1,bark)
    box(x+2,y+1,w-4,b-y-1,wood)
    box(x+w-2,y+2,1,b-y-2,warm)
    for(let k=y+4;k<b-4;k+=9)box(x+2,k,1,3,umber)
    line(x+2,y+1,x+w-2,y+1,sand)
    if(cold)snow(x,y,w)
  }
  function tuft(x,y) {
    poly(pine,x-6,y-4,x-4,y-4,x-1,y-2,x+1,y-5,x+4,y-6,x+3,y-2,x+6,y-4,x+4,y,x-3,y)
    line(x-4,y-3,x-1,y,fern);line(x,y,x+3,y-5,leaf)
    line(x+3,y-1,x+5,y-3,leaf);dot(x+2,y-4,lime)
    if(cold)snow(x-4,y-2,6)
  }
  return {dot,box,line,poly,oval,shadow,pole,tuft,snow,cold,coast}
}
function mailbox({box,line,poly,oval,dot,shadow,pole,cold,snow}) {
  shadow(8,29,7,2)
  pole(6,11,29,5)
  line(10,17,14,13,ink);line(10,16,13,13,wood)
  poly(ink,0,4,4,1,8,1,16,5,17,7,17,13,10,16,0,12)
  poly(ruby,1,5,5,2,8,2,14,5,10,8,10,14,1,11)
  poly(red,1,4,4,2,7,2,14,5,10,7,9,10,1,7)
  line(3,3,11,6,coral);line(2,4,7,6,'#ec4741')
  line(1,10,8,13,'#4f293e')
  oval(13,8,4,4,ink);box(9,8,8,6,ink)
  oval(13,8,3,3,ruby);box(11,8,5,5,red)
  line(11,13,16,11,coral);line(12,7,14,6,coral)
  line(11,10,16,8,deep);line(12,11,14,10,cream)
  box(4,4,2,7,ink);box(4,3,5,3,ruby);box(5,3,3,2,coral)
  dot(4,10,sand)
  if(cold)snow(5,3,9)
}
function stump({shadow,box,line,oval,poly,dot,tuft,cold,snow}) {
  shadow(12,24,13)
  poly(ink,4,14,7,12,19,12,21,14,21,20,24,23,21,24,17,23,16,25,11,25,9,23,4,25,1,24,4,19)
  poly(bark,5,14,19,14,20,20,22,22,18,21,16,23,13,24,12,19,8,22,4,23,6,20)
  line(16,17,15,22,wood);line(8,17,6,21,umber)
  box(10,18,2,4,deep);box(18,17,1,4,deep)
  oval(12,14,9,4,ink);oval(12,14,8,3,wood)
  oval(12,14,7,2,sand);oval(12,14,5,2,warm)
  oval(12,14,4,1,sand);line(11,14,13,14,wood)
  line(17,12,15,14,wood)
  tuft(5,23)
  if(cold){snow(3,13,7);snow(15,16,6)}
  else {
    line(20,17,20,12,fern)
    poly(pine,20,15,21,12,25,11,24,14)
    line(21,14,24,12,leaf);line(23,12,24,12,lime)
    line(18,11,20,13,leaf)
  }
}
function bird({box,dot,oval,line,poly,coast},hop,look) {
  const y=13-hop, blue=coast?'#279c8c':'#426696'
  // A single foot on the log during takeoff.
  line(11,y-2,10,y,ink);line(15,y-2,15,y,ink)
  poly(ink,15,y-6,23,y-9,21,y-5,17,y-3)
  line(17,y-6,21,y-7,blue)
  oval(13,y-5,6,4,ink);oval(13,y-5,5,3,blue)
  oval(10,y-8,4,4,ink);oval(10,y-8,3,3,blue)
  line(9,y-11,11,y-11,'#98d2d8')
  oval(11,y-5,3,2,cream);line(9,y-6,11,y-7,warm)
  line(14,y-6,17,y-6,'#84b4c5');line(14,y-4,17,y-5,'#293951')
  box(4,y-8,4,2,ink);box(4,y-8,3,1,gold)
  box(8,y-9,2,look?1:2,ink);if(!look)dot(9,y-9,cream)
}
function snowman({shadow,oval,box,poly,line,dot}) {
  shadow(16,46,17,4)
  for(const [x,y,u,v] of [[15,35,13,12],[6,43,5,4],[24,43,6,4],[15,18,11,10]]){
    oval(x,y,u,v,ink);oval(x,y,u-1,v-1,'#8e9fba')
    oval(x+1,y-1,u-2,v-2,frost);oval(x+1,y-2,u-3,v-3,white)
  }
  oval(15,41,9,4,ice);oval(15,40,9,3,white)
  line(4,43,6,41,frost);line(23,42,27,42,ice)
  for(const y of [32,38]){oval(19,y,1,1,bark);dot(19,y-1,warm)}
  oval(3,31,3,4,deep);oval(3,31,2,3,frost);oval(4,30,1,2,white)
  oval(28,30,3,4,deep);oval(28,30,2,3,frost);oval(29,29,1,2,white)
  for(const x of [14,22]){box(x,16,2,4,ink);dot(x+1,16,frost)}
  line(16,22,18,23,bark);dot(20,22,bark);box(11,20,3,1,'#efb7af')
  poly(umber,20,19,22,17,31,19,21,21)
  poly('#f7853b',21,19,23,18,29,19,22,20);line(22,18,24,18,gold)
  // Ribbed hat and pompom.
  oval(6,5,4,4,ink);oval(6,5,3,3,ice);oval(7,4,2,2,white)
  poly(ink,6,11,7,5,13,1,19,1,24,6,25,10,8,16)
  poly(ruby,7,12,9,5,15,2,19,2,23,7,12,13)
  poly(red,10,10,12,5,16,2,19,2,22,6)
  line(13,6,16,3,coral);line(17,3,19,3,coral)
  line(8,12,23,6,deep);line(8,13,23,7,fern);line(8,14,24,8,leaf)
  line(13,12,16,11,lime)
  // A curled striped scarf.
  poly(ink,5,22,13,25,22,24,25,22,26,26,22,29,16,30,16,39,10,39,10,29,6,27)
  poly(red,6,23,14,26,22,25,24,24,24,26,20,28,14,29,7,26)
  line(8,24,10,25,coral);box(17,26,3,3,pine);box(17,26,2,2,leaf)
  box(11,26,4,12,red)
  for(const y of [29,35]){box(11,y,4,2,pine);box(12,y,2,1,leaf)}
  box(12,31,1,3,coral);dot(12,39,ruby)
}
function well({box,line,dot,poly,oval,pole,shadow,tuft,cold,coast,snow}) {
  shadow(28,61,27,6)
  const stone=['#68667a','#898691','#a49289','#756e7c','#958989']
  // Stone drum with curved courses and staggered joints.
  oval(28,56,24,9,ink);box(4,45,49,12,ink)
  for(let x=-23;x<=23;x++){
    const curve=Math.round(Math.sqrt(1-(x/24)**2)*8)
    for(let i=0;i<2;i++){
      const j=Math.floor((x+27+i*5)/9)
      if((x+27+i*5)%9===0)continue
      const y=45+curve+5*i
      box(28+x,y,1,4,x< -12? '#524959':stone[(j+3*i)%5])
      if(x> -16)dot(28+x,y,'#b7a69b')
      if(x%5===0)dot(28+x,y+3,'#645e6c')
    }
  }
  oval(28,46,25,9,ink);oval(28,45,24,8,'#5a5264')
  oval(28,44,24,8,'#c1b5a3');oval(28,44,18,5,deep)
  oval(28,45,17,4,'#24344c');oval(28,46,14,2,'#396074')
  line(20,46,25,46,'#6fa7ad');line(30,47,33,47,'#81c9bf')
  for(let i=0;i<13;i++){
    const a=i*2*Math.PI/13,dx=Math.cos(a),dy=Math.sin(a)
    line(28+18*dx,44+5*dy,28+24*dx,44+8*dy,'#584d5a')
    if(i%2===0)line(28+19*dx,44+6*dy,28+22*dx,44+7*dy,'#f5d9b1')
  }
  pole(42,18,44,6);pole(9,21,49,6)
  for(let j=0;j<6;j++)line(8,34+j,49,23+j,[ink,warm,wood,umber,bark,ink][j])
  for(let i=0;i<7;i++){
    const y=29-Math.floor(i/3)
    box(24+i,y,1,7,i%2?wood:sand)
    dot(24+i,y,deep);dot(24+i,y+6,bark)
  }
  line(28,33,28,41,deep);line(29,33,29,41,sand)
  line(28,37,22,42,ink);line(28,37,34,42,ink)
  poly(ink,21,41,35,41,33,51,23,51)
  poly(wood,22,42,34,42,32,50,24,50)
  for(let i=0;i<3;i++)box(25+3*i,42,1,8,umber)
  line(23,44,33,44,'#514553');line(24,48,32,48,deep)
  oval(28,41,7,2,ink);oval(28,41,6,1,warm);line(24,41,32,41,bark)
  oval(11,36,3,3,deep);oval(11,36,2,2,warm);line(11,36,6,40,ink)
  box(4,39,4,3,deep);box(5,39,2,1,sand)
  // Slanted slate roof and shaded gable.
  poly(ink,1,22,13,10,36,0,55,17,55,21,30,32,1,26)
  poly(bark,3,23,14,12,29,29,4,25)
  poly(umber,5,23,14,14,25,28)
  for(let k=0;k<5;k++)box(10+3*k,20+k,1,4,bark)
  line(6,23,26,27,warm);line(5,24,27,28,deep)
  pole(13,16,26,5)
  poly(deep,0,22,13,8,37,0,55,17,54,20,31,31,14,15,3,26)
  line(1,22,13,10,wood);line(2,22,13,11,warm);line(14,13,30,29,wood)
  const tiles=coast?['#ac5c32','#bf7442','#de9852','#ecb666','#ffd783']:['#3f3d60','#475579','#50789a','#6f99b2','#96bed0']
  for(let j=3;j>=0;j--)for(let k=0;k<4;k++){
    const x=14+j*4.5+k*5.8,y=10+j*4.4-k*2.5
    poly(tiles[0],x,y,x+6,y-2,x+11,y+2,x+5,y+5)
    poly(tiles[2+(k+j)%2],x,y,x+5,y-2,x+10,y+2,x+5,y+4)
    line(x+5,y+4,x+8,y+3,tiles[4])
  }
  line(14,10,36,1,tiles[4]);line(15,10,37,1,tiles[3])
  if(cold){
    for(let i=0;i<5;i++)snow(14+i*4,10-2*i,8)
    snow(27,23,9);snow(43,16,10);snow(33,50,9);snow(6,44,8)
  }else{
    for(const [x,y] of [[37,5],[33,6],[35,8],[31,9],[29,8],[32,11],[30,13],[28,16],[39,9]]){
      oval(x,y,2,2,fern);oval(x,y-1,2,1,leaf);dot(x,y-2,lime)
    }
    line(28,8,31,7,lime);line(33,5,35,4,lime);line(30,12,32,10,lime)
  }
  tuft(9,61);tuft(46,62)
}
function cart({box,line,poly,oval,dot,shadow,cold,coast,snow}) {
  shadow(27,43,26,5)
  function wheel(x,y,r) {
    oval(x,y,r,r,ink);oval(x,y,r-1,r-1,wood);oval(x,y,r-2,r-2,deep)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      line(x,y,x+(r-2)*Math.cos(a),y+(r-2)*Math.sin(a),wood)
    }
    oval(x,y,2,2,ink);oval(x,y,1,1,sand)
    line(x-2,y-r+1,x+1,y-r+1,warm)
  }
  wheel(10,39,6)
  poly(ink,2,25,31,15,53,24,52,34,22,44,2,35)
  const post=(x,y,len)=>{box(x,y,4,len,deep);box(x+1,y,2,len,wood);box(x+2,y,1,len,warm)}
  post(3,12,19);post(29,5,21);post(48,10,23)
  // Baskets and fruit in layers.
  poly(bark,4,26,31,17,50,23,21,34)
  for(let j=0;j<3;j++){
    for(let i=0;i<6;i++){
      const x=9+i*5+j*5,y=25+j*3-i*1.5
      const col=i<2?red:i<4?'#ec8834':coast?'#e7b93e':'#89b946'
      oval(x,y,3,3,i<4?ruby:pine);oval(x,y-1,2,2,col)
      box(x-1,y-2,2,1,i<2?'#ff9c6c':cream)
      if((i+j)%2)line(x,y-3,x+2,y-4,fern)
    }
  }
  poly(deep,2,26,22,33,52,23,52,34,22,44,2,35)
  for(let j=0;j<2;j++){
    const y=28+j*4
    poly(umber,3,y,21,y+6,21,y+8,3,y+2)
    poly(wood,23,y+6,51,y-3,51,y-1,23,y+8)
    line(23,y+6,51,y-3,warm)
  }
  for(let i=0;i<2;i++){
    line(2,26+i,22,33+i,i?wood:sand)
    line(22,33+i,52,23+i,i?warm:gold)
  }
  post(20,16,27);post(48,16,18)
  wheel(35,39,8)
  // Stripes continue from the ridge to each rounded scallop.
  poly(ink,0,14,11,7,41,0,54,10,54,15,21,25,0,19)
  poly(ruby,1,15,11,9,21,23,1,18)
  const dark=coast?pine:ruby,light=coast?'#35918d':red,bright=coast?'#67c6a8':coral
  for(let i=0;i<6;i++){
    const x=11+5*i,y=8-i*1.2
    const a=21+i*5.4,b=19-1.5*i
    poly(i%2?cream:light,x,y,x+5,y-1,a+5,b-2,a,b)
    line(x,y+1,x+5,y,i%2?white:bright)
    poly(i%2?warm:dark,a,b,a+5,b-2,a+5,b+2,a+2,b+4,a,b+3)
    poly(i%2?'#f6d6a2':light,a,b,a+4,b-1,a+4,b+1,a+2,b+3,a,b+2)
  }
  line(1,15,11,8,cream);line(1,16,11,9,warm)
  if(cold)for(let i=0;i<4;i++) snow(10+i*7,9-i*2,9)
}
function scarecrow({box,line,oval,poly,dot,shadow,pole,snow,cold}) {
  shadow(13,40,8,2);pole(11,17,41,5)
  line(0,24,26,16,ink);line(0,25,26,17,wood)
  for(let i=0;i<5;i++){
    const x=i*2+9,y=36+(i%3)
    line(x,29,x+(i-2)*2,y,umber);line(x,29,x+(i-2)*2,y-1,sand)
  }
  for(let i=0;i<3;i++){
    line(5,23+i,0,23+2*i,sand);line(21,18+i,26,16+2*i,sand)
  }
  poly(ink,2,21,12,17,23,14,25,21,18,24,20,32,7,34,8,26,3,28)
  poly('#3f5069',3,22,12,18,22,15,24,20,17,22,18,31,8,33,9,24,4,26)
  poly('#588295',8,21,21,16,23,19,16,22,17,29,12,30)
  line(5,22,6,25,warm);line(20,17,21,20,warm)
  box(13,24,1,6,bark);box(9,28,3,3,warm);dot(14,26,gold)
  oval(13,13,8,8,ink);oval(13,13,7,7,warm);oval(14,13,6,6,sand)
  for(const x of [10,17])box(x,12,2,3,deep)
  dot(11,15,coral);dot(18,15,coral);line(13,17,16,17,bark)
  line(12,16,16,16,bark);dot(14,15,coral);dot(17,15,bark)
  poly(ruby,7,18,15,20,20,17,18,22,10,23,6,29,7,23)
  line(9,20,15,21,coral);line(9,22,7,26,red)
  // Wide, tipped straw brim.
  poly(ink,1,10,6,7,8,2,16,0,20,3,21,6,25,7,25,10,9,13,2,12)
  poly(warm,2,10,8,8,10,3,16,1,19,4,20,7,24,8,22,10,8,12,3,11)
  poly(sand,9,6,10,3,15,2,18,4,18,6)
  line(8,7,19,5,ruby);line(8,8,19,6,red);line(3,10,22,7,gold)
  if(cold){snow(9,3,10);snow(2,10,7)}
}
function lantern({shadow,box,poly,oval,line,dot,pole,tuft,cold,snow}) {
  shadow(15,44,7,2);pole(13,2,44,6)
  poly(deep,5,7,13,13,13,17,3,7);line(6,8,12,14,wood)
  poly(ink,0,5,18,0,19,5,1,10)
  for(let j=0;j<3;j++)line(1,6+j,18,1+j,[warm,wood,bark][j])
  box(14,3,3,2,deep);dot(15,3,gold)
  box(5,8,2,7,ink);box(6,8,1,4,warm)
  oval(6,15,3,3,ink);oval(6,15,2,2,warm);oval(6,15,1,1,bark)
  poly(ink,0,19,4,15,8,15,12,19,11,20,10,30,7,32,4,32,2,30,1,20)
  poly(wood,2,19,5,16,7,16,10,19);line(4,18,7,17,sand)
  box(2,21,9,8,'#c96430');box(3,21,7,7,'#ffac45')
  box(4,22,5,5,gold);box(5,23,3,4,white)
  line(3,27,2,21,umber);line(9,27,10,21,umber);line(4,30,8,30,warm)
  line(14,36,17,36,deep);line(14,37,17,37,'#917379')
  if(cold){snow(2,5,7);snow(11,3,8);snow(2,18,8)}
  tuft(14,44)
}
function sign({box,line,poly,dot,shadow,pole,tuft,cold,snow}) {
  shadow(17,30,11,3);pole(15,0,31,7)
  poly(ink,3,7,28,1,35,4,30,11,3,17)
  poly(wood,4,8,28,2,33,5,29,10,4,15)
  line(4,8,28,2,sand);line(4,9,28,3,warm)
  line(7,13,13,11,umber);line(19,11,27,9,bark)
  line(22,7,29,5,cream);poly(cream,27,4,30,5,28,8)
  poly(ink,0,18,6,14,30,18,30,27,6,23)
  poly(umber,2,18,7,15,29,19,29,25,7,22)
  line(7,15,29,19,sand);line(6,16,29,20,warm)
  line(5,18,13,20,gold);poly(gold,4,18,8,17,7,21)
  for(const y of [7,20]){box(17,y,2,2,deep);dot(17,y,sand)}
  if(cold){snow(5,7,9);snow(19,4,10);snow(13,17,8)}
  tuft(11,30)
}

const designs={
  mailbox:[18,31,mailbox], stump:[26,26,stump], snowman:[35,49,snowman],
  well:[56,66,well], cart:[55,48,cart], scarecrow:[27,42,scarecrow],
  lantern:[20,46,lantern], sign:[36,32,sign]
}
export const propSize=kind=>designs[kind].slice(0,2)
const sprites=new Map()
function paint(ctx,kind,region,phase) {
  const pen=pencil(ctx,region)
  designs[kind][2](pen)
  if(kind==='stump')bird(pen,[0,2,4,3,1,0][phase]||0,phase===6)
}
// Rasterize once per climate and animation frame to avoid repeating the
// scanline work on each camera tick. Native canvas contexts work as well.
export function drawProp(ctx,kind,x,y,region=0,t=0) {
  if(!Object.hasOwn(designs,kind))return
  const [w,h]=designs[kind],left=snap(x)-Math.floor(w/2),top=snap(y)-h+1
  const tick=Math.floor((t%4)*15)
  const phase=kind==='stump'?(tick===36?6:tick>=17&&tick<=21?tick-16:0):0
  ctx.save()
  if(typeof OffscreenCanvas==='function') {
    const key=kind+':'+region+':'+phase
    let sprite=sprites.get(key)
    if(!sprite){
      sprite=new OffscreenCanvas(w+12,h+12)
      const c=sprite.getContext('2d')
      c.translate(6,6)
      paint(c,kind,region,phase)
      sprites.set(key,sprite)
    }
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(sprite,left-6,top-6)
  }else{
    ctx.translate(left,top)
    paint(ctx,kind,region,phase)
  }
  ctx.restore()
}
