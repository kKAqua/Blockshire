
const specs=[["Hearth bed",4,2,"bed"],["Curtain wardrobe",2,1,"wardrobe"],["Candle nightstand",2,1,"floor"],["Sprout medallion",5,5,"rug"],["Harvest sink",6,2,"floor"],["Kettle stove",2,1,"floor"],["Joiner’s bench",4,2,"floor"],["Tea table",3,2,"floor"],["Oak stool",1,1,"floor"],["Crimson rug",6,4,"rug"],["Oak barrel",1,1,"floor"],["Carrot basket",1,1,"floor"],["Knitting basket",1,1,"floor"],["Market boots",1,1,"floor"],["Drying herbs",2,1,"wall"],["Fiddle leaf",1,1,"floor"],["Royal canopy",4,3,"bed"],["Golden bud wardrobe",2,2,"wardrobe"],["Writing desk",4,1,"floor"],["Ivy bookcase",3,1,"floor"],["Rose armchair",2,2,"floor"],["Velvet footstool",1,1,"floor"],["Dining chair",1,1,"floor"],["Dining table",3,2,"floor"],["Emerald carpet",7,4,"rug"],["Dining bench",3,1,"floor"],["Brassbound chest",2,1,"floor"],["Lute",1,1,"floor"],["House standard",2,1,"wall"],["Pendulum clock",1,1,"wall"],["Valley painting",2,1,"wall"],["Hydrangea box",3,1,"floor"],["Forest bed",4,3,"bed"],["Window seat",4,2,"floor"],["Alchemist’s bench",5,2,"floor"],["Apothecary",3,1,"floor"],["Brass telescope",2,2,"floor"],["Stargazer’s desk",4,2,"floor"],["Bread oven",2,2,"floor"],["Potting bench",4,2,"floor"],["Moss circle",5,5,"rug"],["Constellation rug",7,6,"rug"],["Violet runner",6,4,"rug"],["Amber lantern",1,1,"wall"],["Hanging blooms",2,1,"wall"],["Lavender vase",1,1,"floor"],["Potion crate",2,1,"floor"],["Sky cabinet",3,1,"floor"],["End table",1,1,"table"],["Low sideboard",3,1,"table"],["Oak worktable",4,2,"table"],["Wall shelf",3,1,"shelf"],["Porcelain set",1,1,"accent"],["Candle",1,1,"accent"],["Meadow jug",1,1,"accent"],["Stack of books",1,1,"accent"],["Armillary sphere",1,1,"accent"],["Amethyst",1,1,"accent"],["Orchard basket",1,1,"accent"],["Candelabrum",1,1,"accent"],["Moon garland",4,1,"wall"],["Festival flags",5,1,"wall"],["Watering can",1,1,"accent"],["Seedling",1,1,"accent"]];
// Axes are the room's two floor axes. Work in local coordinates, before rotation.
// The front of a cabinet is +y. The foot of a bed is +x.
function hearth(id, {box, ball, cyl, line, A, B}) {
  const X=A/2, Y=B/2
  const ink='#472034', bark='#652837', shade='#803139', oak='#a84a34',
    cedar='#c86c3e', edge='#f39b51', honey='#e68b27', gold='#ffc446', sun='#ffea8d',
    wine='#781c36', red='#af213d', rose='#dc3845', blush='#ff6853',
    rust='#b25342', toast='#e69760', cream='#ffce91', milk='#fff0bf',
    moss='#586226', leaf='#8b9325', lime='#c4c643', teal='#1c4945', sea='#287265'
  const dot=(x,y,z,r,c)=>ball(x,y,z,r,r,r,c)
  function knob(x,y,z,r=1.6){
    dot(x,y,z,r+.55,bark)
    dot(x,y+.5,z,r,honey)
    dot(x,y+.85,z+.5,r*.77,gold)
    dot(x,y+1,z+1,.65,sun)
  }
  function ledge(x,y,z,w,d,h=3,c=oak){
    box(x,y,z,w,d,h,shade)
    box(x,y,z+1,w,d,h-1,c)
    box(x,y+d-1,z+h-1,w,1,1,edge)
    box(x+w-1,y,z+h-1,1,d,1,cedar)
  }
  function frame(x,y,z,w,h,c=oak){
    box(x,y,z,w,1,h,bark)
    box(x+1,y,z+1,w-2,1,h-2,c)
    box(x+1,y,z+1,w-2,1,1,cedar)
    box(x+1,y,z+1,1,1,h-2,cedar)
  }
  function corners(x,y,w,d,fn){
    for(const i of [x,x+w])for(const j of [y,y+d])fn(i,j)
  }
  function sprout(x,y,z,s,c){
    box(x-1,y-1,z,2,2,4*s,c)
    for(const i of [-1,1]) {
      line(x,y,z+s*3,x+4*s*i,y,z+6*s,s,c)
      ball(x+i*3*s,y,z+5*s,1.7*s,1,1.45*s,c)
    }
  }
  // Separate continuous folds that flare on both sides of the brass tie.
  function curtain(x,y,sx,sy,h,tie,upper,lower,palette){
    for(let z=3;z<h;z++){
      const t=(z-tie)/(z<tie ? tie-3 : h-tie)
      const width=4+Math.round((t>0?upper-4:lower-4)*Math.abs(t)**1.25)
      const band=z>=tie-2 && z<=tie+1
      for(let u=0;u<width;u++){
        const fold=u/width*3, a=fold%1, drape=Math.floor(fold)
        if(z<3+Math.abs(drape-1))continue
        const l=a<.28?0:a<.61?1:2
        const color=band ? (z===tie-2?bark:z===tie+1?sun:[honey,gold,honey][l]) :
          palette[(z===3+Math.abs(drape-1)||u===width-1)?0:l]
        const d=2+(l===1?1:0)+(band?1:0)
        box(x+(sx<0?-u-1:u),sy===1?y:y-d,z,1,d,1,color)
      }
    }
  }
  function bed(royal){
    const h=royal?62:53, end=A-4
    const velvet=royal?['#651c39','#b62a48','#d4455b']:[wine,red,rose]
    corners(4,4,A-8,B-8,(x,y)=>{
      box(x-2,y-2,0,4,4,h,bark)
      box(x-1,y-1,1,3,3,h-1,oak)
      box(x+1,y+1,1,1,1,h-1,cedar)
      if(royal)box(x-2,y-2,2,4,4,3,honey)
    })
    ledge(4,4,4,A-8,B-8,6)
    // Panelled headboard and the inset slats at the foot.
    box(3,5,8,4,B-10,17,shade)
    for(let y=6;y<B-6;y+=4)box(3,y,11,4,3,14,oak)
    ledge(2,4,24,6,B-8,3)
    box(end-3,5,6,3,B-10,6,oak)
    box(end-3,5,10,4,B-10,2,cedar)
    for(const y of [8,B-8]){
      box(end-3,y-2,0,4,4,15,shade)
      box(end-1,y-1,1,2,3,14,oak)
      box(end,y,2,1,1,12,cedar)
      box(end-3,y-2,14,4,4,2,royal?gold:cedar)
      if(royal)dot(end-1,y,17,2.4,honey)
    }
    box(7,4,10,A-14,B-8,7,toast)
    box(7,5,12,A-14,B-10,6,cream)
    for(const s of [-1,1]){
      const y=Y+s*(B-10)/4
      ball(14,y,18,6.5,(B-11)/4,3.5,toast)
      ball(13,y,19,5.6,(B-13)/4,3.5,cream)
      ball(12,y,20,4,(B-16)/4,2.8,milk)
    }
    // A continuous woven pattern folds down the two sides.
    const pattern=(u,v)=>{
      if(u<2 || u===34)return wine
      if(royal && u<19)return u===18?gold:red
      const light=(Math.floor(u/8)+Math.floor(v/8))%2
      const k=Math.abs(u%8-3.5)+Math.abs(v%8-3.5)
      if(k<=1 || (k<=2 && light))return light ? rose:gold
      if(royal && (u%8===0||v%8===0))return rust
      return light ? (u%8===0?toast:cream) : (u%8===0?red:rose)
    }
    for(let u=0;u<35;u++){
      for(let v=0;v<B-8;v++)box(22+u,4+v,16,1,1,3,pattern(u,v))
      for(const s of [-1,1])for(let z=9;z<18;z++){
        const y=s<0?3:B-4
        box(22+u,y,z,1,1,1,z===9?wine:pattern(u,z+(s<0?0:4)))
      }
    }
    box(21,4,18,3,B-8,2,royal?cream:blush)
    if(royal)for(const i of [-1,1]){
      line(32,Y,19,32+i*4,Y-4,19,1.4,gold)
      line(32,Y,19,32,Y+4,19,1,gold)
    }
    for(const x of [4,end])for(const y of [4,B-4])
      curtain(x<end?1:A-1,y,x<end?1:-1,y===4?-1:1,h,21,royal?14:12,7,velvet)
    // Cornice, narrow inset lip and wood slats. Royal bed gets a velvet roof.
    ledge(1,1,h-1,A-2,B-2,4,royal?wine:oak)
    box(2,2,h+3,A-4,B-4,1,royal?gold:cedar)
    box(3,3,h+3,A-6,B-6,1,royal?red:oak)
    for(let x=6;x<A-5;x+=7){
      box(x,4,h+3,1,B-8,1,royal?'#98263d':'#963d32')
      if(!royal){
        const v=4+x%13
        box(x+1,v,h+3,1,6,1,'#b85739')
        box(x+4,v+5,h+3,1,5,1,'#973f34')
      }
    }
    if(royal){
      // Embroidered medallion on the upper face, readable even from the rear.
      for(let x=5;x<A-5;x++)for(let y=5;y<B-5;y++){
        const dx=Math.abs(x+.5-X),dy=Math.abs(y+.5-Y)
        const d=dx*.75+dy
        if(d<14)box(x,y,h+3,1,1,1,d>=13?gold:d>=11?wine:d>=10?honey:rose)
      }
      for(const i of [-1,1]) {
        line(X,Y,h+3.5,X+i*6,Y-4,h+3.5,.5,gold)
        cyl(X+i*4,Y-3,h+3,3,2,1,gold)
      }
      box(X-1,Y,h+3,2,6,1,gold)
      for(let i=6;i<A-4;i+=2)for(const y of [1,B-2])box(i,y,h-3,1,1,3,honey)
      for(let i=6;i<B-4;i+=2)for(const x of [1,A-2])box(x,i,h-3,1,1,3,honey)
      corners(4,4,A-8,B-8,(x,y)=>{
        box(x-2,y-2,h-2,4,4,6,honey)
        dot(x,y,h+6,2.7,honey)
        dot(x,y,h+7,2.1,gold)
        dot(x,y,h+8,1.2,sun)
      })
    }
  }
  function wardrobe(){
    corners(4,3,A-8,B-6,(x,y)=>box(x-2,y-2,0,4,4,8,oak))
    box(2,1,4,A-4,12,12,bark)
    ledge(1,1,4,A-2,14)
    frame(2,13,7,28,8)
    knob(16,13.6,11)
    ledge(1,1,15,A-2,14)
    // Frame open at the front, complete planking at the back.
    box(2,1,18,28,2,37,ink)
    for(let x=3;x<30;x+=4)box(x,1,18,3,1,37,shade)
    for(const x of [1,28]){
      box(x,1,17,3,13,39,shade)
      box(x,2,18,3,10,37,oak)
      box(x,3,18,3,1,37,cedar)
      box(x,13,18,3,1,37,cedar)
    }
    box(3,7,49,26,2,2,honey)
    box(3,8,50,26,1,1,gold)
    const shirt=(x,y,c,light,dark)=>{
      box(x-1,y-1,46,2,2,5,gold)
      line(x-5,y,43,x,y,46,.9,honey)
      line(x+5,y,43,x,y,46,.9,honey)
      for(const s of [-1,1]){
        line(x+s*4,y,41,x+s*6,y,31,2,dark)
        line(x+s*4,y+.8,41,x+s*6,y+.8,32,1.65,c)
        line(x+s*6,y,31,x+s*6,y,32,2,light)
      }
      box(x-4,y-2,26,8,5,16,dark)
      box(x-4,y-2,27,8,5,16,c)
      box(x-3,y-2,27,2,5,15,light)
      box(x-2,y+2,42,4,1,2,dark)
      for(const s of [-1,1])line(x+3*s,y+3,43,x,y+3,40,1,light)
      for(let z=29;z<=39;z+=3)box(x,y+2,z,1,1,1,dark)
    }
    shirt(22,8,'#cd4528','#ff8740','#882439')
    shirt(10.5,8,'#ffc28a','#ffedb9','#c26440')
    for(const x of [0,32])curtain(x,12,x===0?1:-1,1,55,29,8,6,['#655127','#aa9836','#e4d355'])
    ledge(0,0,54,32,16,4)
    box(1,1,58,30,14,1,cedar)
    box(2,2,58,28,12,1,oak)
  }
  const charcoal='#302033', iron='#51415a', steel='#967e8e',
    plum='#552850', berry='#823356', aqua='#87c5af', blue='#2e4c76'
  function legs(x,y,w,d,h,a=4){
    corners(x,y,w,d,(i,j)=>{
      box(i-a/2,j-a/2,0,a,a,h,bark)
      box(i-a/2+1,j-a/2+1,1,a-1,a-1,h-1,oak)
      box(i+a/2-1,j+a/2-1,2,1,1,h-3,cedar)
      box(i-a/2,j-a/2,h-4,a,a,2,cedar)
    })
  }
  function table(h){
    legs(4,4,A-8,B-8,h)
    box(3,3,h-5,A-6,B-6,5,shade)
    box(3,3,h-4,A-6,B-6,2,oak)
    ledge(1,1,h-3,A-2,B-2,3,cedar)
    for(let i=6;i<B-2;i+=6)box(2,i,h-1,A-4,1,1,oak)
  }
  function candle(x,y,z,h=6){
    cyl(x,y,z,4,4,1,bark)
    cyl(x,y,z+1,4,4,1,honey)
    cyl(x,y,z+2,2.6,2.6,h,cream)
    cyl(x,y,z+h+1,2.7,2.7,1,milk)
    box(x-1,y+2,z+h,1,1,2,milk)
    ball(x,y,z+h+4,1.9,1.9,2.5,'#ff8b23')
    line(x,y,z+h+4,x+1,y,z+h+7,1,gold)
    ball(x,y,z+h+4,1,1,1.6,milk)
  }
  function notebook(x,y,z){
    box(x-8,y-5,z,16,11,2,wine)
    for(const i of [x-7,x]){
      box(i,y-5,z+1,7,10,1,toast)
      box(i,y-5,z+2,7,10,1,cream)
      box(i+1,y-5,z+3,5,10,1,milk)
      for(let j=0;j<3;j++)box(i+1,y-3+j*2,z+3,4-j%2,1,1,toast)
    }
    box(x-1,y+2,z+2,1,5,1,rose)
  }
  function vessel(x,y,z,r,h,c,light,dark){
    cyl(x,y,z,r*.8,r*.8,h,dark)
    cyl(x,y,z+1,r*.83,r*.83,h-1,c)
    cyl(x,y,z+h*.45,r*.93,r*.93,h*.55,c)
    cyl(x,y,z+h-2,r,r,1,dark)
    cyl(x,y,z+h-1,r,r,1,light)
    cyl(x,y,z+h-1,r*.7,r*.7,1,ink)
  }
  function sprig(x,y,z,i,j,h,c,d){
    line(x,y,z,i,j,z+h,1,moss)
    const u=(x+2*i)/3,v=(y+2*j)/3
    ball(u,v,z+h*.8,2.6,2.4,1.9,c)
    ball(u,v,z+h*.8+1,1.7,1.6,1.4,d)
  }
  function plant(x,y,z,r=5,blooms=false){
    vessel(x,y,z,r,7,cedar,edge,shade)
    for(let i=0;i<7;i++){
      const u=x+Math.cos(i*2.7)*r,v=y+Math.sin(i*2.7)*r,h=7+i%3*2
      sprig(x,y,z+6,u,v,h,moss,i%2?leaf:lime)
      if(!blooms)continue
      line(u,v,z+6+h,u,v,z+h+9,1,leaf)
      blossom(u,v,z+h+10,blush,rose)
    }
  }
  function blossom(x,y,z,c,d){
    for(let i=0;i<5;i++){
      const u=x+Math.cos(i*1.257)*1.7,v=y+Math.sin(i*1.257)*1.7
      dot(u,v,z,1.7,d)
      dot(u,v,z+1,1.4,c)
    }
    dot(x,y,z+1,1.5,gold)
  }
  function books(x,y,z){
    for(let i=0;i<3;i++){
      const a=x-(i===1?4:5),b=y-(i===1?5:4),c=[teal,red,blue][i],h=z+i*3
      box(a,b,h,2*(x-a),2*(y-b),3,c)
      box(a+1,b+1,h+1,2*(x-a)-1,2*(y-b)-1,1,cream)
      box(a+1,b,h+1,1,1,1,honey)
    }
  }
  function teaSet(x,y,z){
    ball(x,y,z+5,6,6,5,cream)
    cyl(x,y,z+8,4,4,1,oak)
    cyl(x,y,z+9,4,4,1,milk)
    dot(x,y,z+11,1.5,honey)
    line(x-4,y,z+5,x-9,y,z+9,1.7,cream)
    line(x+4,y,z+7,x+8,y,z+8,1.3,oak)
    line(x+8,y,z+8,x+8,y,z+4,1.3,oak)
    line(x+8,y,z+4,x+4,y,z+3,1.3,oak)
    sprout(x,y+5,z+3,.63,teal)
  }
  function teacup(x,y,z){
    cyl(x,y,z,4,4,1,toast)
    vessel(x,y,z+1,3,4,cream,milk,oak)
    box(x+2,y-1,z+3,2,2,1,cream)
  }
  // Loom designs are sampled directly in the same coordinates as the floor.
  function rug(){
    const round=id===4, green=id===25, base=round?plum:green?teal:wine
    const shine=round?berry:green?sea:red
    for(let x=1;x<A-1;x++)for(let y=1;y<B-1;y++){
      const dx=Math.abs(x+.5-X),dy=Math.abs(y+.5-Y)
      const d=round?X-Math.hypot(dx,dy):Math.min(X-dx,Y-dy)
      if(d<1)continue
      const u=Math.abs((x+.5)%8-4),v=Math.abs((y+.5)%8-4)
      const rim=round?Math.cos(16*Math.atan2(dy,dx))>.15:u+v<4
      let c=d<2?ink:d<3?honey:d<4?gold:d<5?shade:d<8?(rim?honey:base):d<9?gold:d<10?shade:base
      if(d>10 && u+v<1.4)c=shine
      const rhombus=dx*.74+dy
      if(!round && (Math.abs(rhombus-17)<.65||Math.abs(rhombus-14)<.65))c=honey
      if(!round && Math.abs(dx-24)+dy<2.6)c=gold
      if(id===10 && (Math.abs(dx-6)+dy<3 || dx+Math.abs(dy-5)<3 || dx+dy<2))c=gold
      box(x,y,0,1,1,1,c)
    }
    if(id!==10){
      const s=round?1.6:.9
      box(X-1,Y-2*s,0,2,9*s,1,honey)
      for(const i of [-1,1])for(let q=1;q<=8;q++){
        const r=1+Math.sin(q*.36)*2.1
        cyl(X+i*q*s,Y-(q-2)*s,0,r*s,r*s,1,q<3?honey:gold)
      }
    }
  }
  function sink(){
    legs(4,4,88,24,18,5)
    box(2,2,5,92,27,15,bark)
    ledge(1,1,4,94,29)
    for(const x of [3,19,61,77]){
      frame(x,29,7,16,12)
      knob(x+(x===3||x===61?12:4),30,14,1.35)
    }
    ledge(0,0,19,96,32,4,cedar)
    for(const x of [0,62])box(x,2,22,34,1,1,edge)
    box(32,4,22,30,23,2,steel)
    box(34,6,23,26,19,1,charcoal)
    box(35,7,23,24,17,1,blue)
    box(36,8,23,22,13,1,sea)
    box(38,17,23,8,1,1,aqua)
    box(49,11,23,5,1,1,aqua)
    for(const i of [39,55]){
      cyl(i,4,24,2.4,2.4,4,iron)
      box(i-3,3,28,6,2,2,honey)
    }
    line(47,4,24,47,4,34,2,honey)
    line(47,4,34,47,8,37,2,gold)
    line(47,8,37,47,13,35,2,gold)
    line(47,13,35,47,13,32,2,honey)
    for(let i=0;i<16;i++){
      const c=[aqua,sea,blue,aqua][i%4]
      box(i+38,27,23,1,5,1,c)
      box(i+38,31,8+i%3,1,1,16-i%3,c)
      box(i+38,31,12,1,1,1,cream)
    }
    vessel(14,14,23,10,6,shade,cedar,bark)
    for(let i=0;i<6;i++){
      const x=14+Math.sin(i*2.5)*6, y=14+Math.cos(i*2.5)*6,z=30+(i%2)*3
      dot(x,y,z,4.2,red)
      dot(x,y,z+1,3.9,rose)
      dot(x-1,y,z+3,1.7,blush)
      dot(x,y,z+5,1.7,leaf)
    }
    vessel(78,14,23,11,8,oak,edge,bark)
    for(let i=-1;i<=1;i++){
      ball(78+i*5,14,32,4,8,5,honey)
      ball(78+i*5,14,34,3,7,4,gold)
      for(const y of [11,15,19])box(77+i*5,y,37,2,1,1,cream)
    }
  }
  function stove(){
    corners(4,3,24,10,(x,y)=>cyl(x,y,0,2,2,6,charcoal))
    box(2,1,4,28,13,19,charcoal)
    box(1,1,4,30,14,2,iron)
    box(3,2,6,26,12,16,iron)
    for(const x of [3,28])box(x,3,7,1,9,14,charcoal)
    box(7,13,8,18,2,13,honey)
    box(8,14,9,16,1,11,charcoal)
    box(9,14,10,14,1,8,red)
    for(let i=10;i<=22;i+=2){
      const h=2+Math.round(Math.sin(i*3.9)*1.8+2)
      box(i,14,10,2,1,h,edge)
      box(i,14,10,2,1,h-1,gold)
    }
    for(const x of [11,15,19])box(x,15,9,1,1,10,charcoal)
    knob(26,14,14,1.25)
    box(0,0,22,32,16,3,charcoal)
    box(0,0,24,32,16,1,iron)
    cyl(16,8,25,8,8,2,charcoal)
    ball(16,8,31,9,7,6,charcoal)
    ball(16,8,33,8,6.3,4,iron)
    cyl(16,8,36,5,5,2,charcoal)
    cyl(16,8,37,5,5,1,steel)
    dot(16,8,39,1.6,honey)
    line(9,8,31,4,8,36,1.9,iron)
    line(4,8,36,3,8,38,1.7,iron)
    cyl(3,8,38,2,2,1,steel)
    cyl(3,8,38,1,1,1,charcoal)
    for(const s of [-1,1]){
      line(16+s*8,8,34,16+s*6,8,43,1.35,charcoal)
      line(16+s*6,8,43,16,8,45,1.55,oak)
    }
  }
  function workbench(){
    table(21)
    ledge(3,3,4,58,26,2)
    for(const x of [8,22,36]){
      box(x,10,6,12,16,9,bark)
      frame(x,25,7,12,8,oak)
      box(x+4,26,11,4,1,1,honey)
    }
    for(const x of [5,29,53]){
      box(x,3,21,4,4,15,shade)
      box(x,4,22,4,3,14,oak)
    }
    for(const z of [26,32])ledge(3,2,z,57,4,5,oak)
    for(let i=0;i<4;i++){
      const x=8+i*7,z=32+i%3*2
      line(x,9,23,x+3,8,z+3,1.6,cedar)
      box(x,7,z,7,3,4,i%2?iron:steel)
    }
    ledge(4,11,21,31,6,6)
    box(6,20,21,22,7,2,toast)
    line(20,23,24,31,27,24,1.5,iron)
    box(18,21,23,4,6,3,steel)
    box(43,13,21,12,10,2,ink)
    box(44,14,23,10,8,11,honey)
    box(45,15,24,8,7,9,sun)
    box(48,15,25,3,7,7,milk)
    corners(44,14,10,8,(x,y)=>cyl(x,y,22,1,1,13,bark))
    box(43,13,34,12,10,2,ink)
    box(45,15,36,8,6,2,iron)
    dot(49,18,39,2,honey)
    for(const x of [39,44])line(x,27,22,x+9,27,22,1.25,steel)
    box(42,29,15,12,3,8,iron)
    box(46,30,17,4,2,4,steel)
  }
  function roundSeat(x,y,z){
    for(let i=0;i<3;i++){
      const a=Math.cos(i*2.094),b=Math.sin(i*2.094)
      line(x+a*6,y+b*6,1.5,x+a*4,y+b*4,z-2,1.5,oak)
    }
    cyl(x,y,z-3,7.8,7.8,3,shade)
    cyl(x,y,z-2,8,8,2,cedar)
    cyl(x,y,z-1,6.7,6.7,1,oak)
    for(const i of [-3,2])box(x-6,y+i,z-1,12,1,1,shade)
  }
  function barrel(){
    for(let i=0;i<22;i++){
      const r=6.3+1.7*Math.sin(i/21*Math.PI)
      cyl(8,8,i,r,r,1,oak)
      for(let j=0;j<12;j++){
        const x=8+Math.cos(j*Math.PI/6)*(r-.6),y=8+Math.sin(j*Math.PI/6)*(r-.6)
        cyl(x,y,i,.6,.6,1,j%2?shade:bark)
      }
    }
    for(const z of [2,9,17]){
      cyl(8,8,z,8,8,3,charcoal)
      cyl(8,8,z+1,8,8,2,iron)
      cyl(8,8,z+2,8,8,1,steel)
    }
    cyl(8,8,21,6.7,6.7,1,edge)
    cyl(8,8,21,5.6,5.6,1,oak)
    for(const x of [6,10])box(x,3,21,1,10,1,shade)
  }
  function basket(carrot){
    vessel(8,8,0,8,8,oak,edge,bark)
    for(let z=1;z<6;z+=2){
      for(let k=0;k<16;k++){
        const a=k*.393+z*.09,r=z>3?6.4:5.6
        ball(8+Math.cos(a)*r,8+Math.sin(a)*r,z+1,1.6,1.6,1,k%2?cedar:oak)
      }
    }
    if(carrot)for(let i=0;i<5;i++){
      const x=8+Math.cos(i*2.5)*3.7,y=8+Math.sin(i*2.5)*3.7,z=13+i%3*2
      line(8,8,8,x,y,z,2.7,'#ec641d')
      dot(x,y,z,2.9,i%2?honey:'#ff831c')
      line(x,y,z+2,x,y,z+6,1.15,moss)
      ball(x,y,z+6,1.8,1.8,3,leaf)
      ball(x+1.5,y,z+6,1,1,2,lime)
    }
    else {
      for(const [x,y,c,d] of [[5,5,gold,honey],[11,8,'#db7ec4',berry],[6,11,blush,red]]){
        dot(x,y,10,4.6,d)
        for(const j of [-2,0,2])line(x-2,y+j-1,13,x+2,y+j+1,13,1,c)
      }
      for(const s of [-1,1]){
        line(8-s*2,8,11,8+s*5,8,21,1,edge)
        dot(8+s*5,8,21,1.45,gold)
      }
    }
  }
  function boots(){
    for(const x of [4,12]){
      box(x-3,1,0,6,14,2,ink)
      ball(x,10,3,3.6,5.8,2.4,shade)
      ball(x,11,4,3.4,4.8,2.1,oak)
      cyl(x,5,1,3.4,4,11,oak)
      cyl(x,5,6,3.7,4,2,bark)
      box(x-1,8,6,2,2,2,gold)
      cyl(x,5,11,3.9,4.5,2,cedar)
      cyl(x,5,12,2.6,3,1,ink)
    }
  }
  function herbs(){
    ledge(0,0,17,32,11)
    for(let i=0;i<3;i++){
      const x=6+i*10
      vessel(x,5,20,4,6,[sea,blue,cedar][i],[aqua,steel,edge][i],bark)
      if(i===0){
        for(const s of [-1,1])sprig(6,5,25,6+s*3,6,6,leaf,lime)
      }else cyl(x,5,26,3,3,2,honey)
      line(x,7,17,x,7,12,1,gold)
      for(let j=-1;j<=1;j++){
        const u=x+j*3
        line(x,7,13,u,7,5,1,moss)
        ball(u,7,5+j%2,1.9,2.3,3.6,[moss,red,plum][i])
        ball(u,8,6,1.8,2,2,[lime,rose,'#c785db'][i])
      }
      box(x-2,6,11,4,3,2,honey)
    }
  }
  function ivy(x,y,z,l){
    for(let i=0;i<l;i+=3){
      const u=x+Math.round(Math.sin(i*.4)*1.6),v=y+(i%2)
      line(u,v,z-i,u,v,z-i-3,1,moss)
      ball(u+(i%2?1.6:-1.6),v,z-i,2.5,2,2.8,i%2?leaf:moss)
      ball(u+(i%2?1.6:-1.6),v+.5,z-i+1,1.7,1.6,1.5,i%2?lime:leaf)
    }
  }
  function armoire(){
    legs(4,4,24,24,9,5)
    ledge(0,1,5,32,29,4)
    box(2,2,9,28,26,49,bark)
    for(const x of [2,16]){
      frame(x,28,10,14,46)
      frame(x+2,29,14,10,36,shade)
      box(x+4,29,16,6,1,32,oak)
      for(const z of [13,52])box(x+(x===2?0:11),29,z,3,1,3,honey)
      knob(x===2?12:20,29.5,30)
    }
    for(const x of [1,29]){
      box(x,3,10,2,24,46,shade)
      box(x,5,12,2,20,42,oak)
      box(x,7,14,2,16,38,shade)
      box(x,8,15,2,14,36,oak)
    }
    for(let x=4;x<29;x+=5)box(x,2,10,4,1,46,shade)
    ledge(1,1,56,30,29)
    ledge(0,0,59,32,31,4,cedar)
    box(1,1,62,30,29,1,oak)
    box(5,28,56,22,2,5,shade)
    sprout(16,30,54,1.55,gold)
    chest(8,5,63,20,12,8)
    plant(7,23,63,4)
    ivy(7,28,65,29)
    ivy(10,28,64,14)
  }
  function desk(){
    legs(4,3,56,6,22)
    ledge(0,0,19,64,11,4,cedar)
    for(const x of [3,45]){
      box(x,1,3,16,9,16,bark)
      for(const z of [3,11]){
        frame(x,9,z,16,8)
        knob(x+8,10,z+4,1.25)
      }
    }
    books(9,6,23)
    notebook(30,6,23)
    vessel(45,6,23,4,6,blue,steel,iron)
    line(45,6,28,41,5,36,.85,ink)
    line(42,5,34,39,4,39,1.6,cream)
    candle(56,6,23,7)
    // A small padded seat tucked under the writing surface.
    legs(26,9,11,5,10,3)
    box(23,6,9,17,10,2,shade)
    box(24,7,11,15,9,2,red)
    box(25,8,13,13,7,1,rose)
  }
  function bookcase(){
    legs(4,3,40,10,9,4)
    ledge(1,1,4,46,13,4)
    box(2,1,8,44,2,56,ink)
    for(let i=3;i<45;i+=5)box(i,1,9,4,1,54,shade)
    for(const x of [1,44]){
      box(x,2,8,3,11,56,shade)
      box(x,3,8,3,9,56,oak)
      box(x,11,8,3,1,56,cedar)
    }
    for(let i=0;i<4;i++){
      const z=8+i*14
      let x=5
      while(x<40){
        const w=2+(x+i*2)%4,h=7+(i+x*31)%5
        const c=[red,sea,blue,oak,berry,leaf,shade][(x+i*2)%7]
        box(x,4,z,w,7,h,c)
        box(x,10,z+1,w,1,1,honey)
        box(x,10,z+h-2,w,1,1,cream)
        box(x,5,z+h-1,w-1,4,1,cream)
        if(w>3)box(x+1,10,z+4,2,1,2,toast)
        x+=w+(x%2)
      }
      ledge(2,2,z+11,44,12)
    }
    ledge(0,0,64,48,14,4)
    plant(9,7,68,4)
    books(32,7,68)
    ivy(7,12,70,25)
    ivy(12,12,70,13)
  }
  function roseChair(){
    legs(5,5,22,22,12)
    ledge(3,3,7,26,26,4)
    box(4,2,10,24,7,23,shade)
    ball(16,6,32,13,5,10,oak)
    ball(16,7,32,12,5,9,edge)
    box(5,4,12,22,6,21,red)
    ball(16,8,31,11,5,9,red)
    ball(16,9,30,10,5,9,rose)
    for(const x of [4,28]){
      box(x-3,6,10,6,21,9,wine)
      line(x,6,20,x,26,20,3.65,red)
      line(x,6,21,x,26,21,2.8,rose)
      ball(x,27,20,3.5,2.5,3.7,cedar)
      knob(x,29,20,1.35)
    }
    box(7,11,11,18,17,5,red)
    ball(16,19,15,10,10,3,rose)
    ball(16,15,22,7.6,3.4,7.5,toast)
    ball(16,16,23,7.1,3.3,7.2,cream)
    sprout(16,19,20,.87,red)
  }
  function seat(){
    if(id===26){
      legs(6,4,A-12,B-8,12,4)
      box(6,6,4,36,3,3,oak)
      ledge(0,1,10,A,14,4,cedar)
      box(1,7,13,A-2,1,1,oak)
      for(const x of [5,42])for(const y of [4,10])box(x,y,13,1,1,1,shade)
      return
    }
    const chair=id===23,z=chair?12:8
    legs(3,3,10,10,z,3)
    ledge(1,1,z-2,14,14)
    box(1,2,z+1,14,13,2,chair?moss:teal)
    box(2,3,z+3,12,11,1,chair?leaf:sea)
    for(const i of [3,7,11]){
      box(i,14,z+1,1,1,1,gold)
      box(14,i,z+1,1,1,1,honey)
    }
    if(!chair)return
    for(const x of [2,13]){
      box(x-1,1,10,3,3,25,shade)
      box(x,1,12,2,3,24,cedar)
      dot(x+.5,2.5,36,1.85,honey)
    }
    box(3,1,19,10,3,14,oak)
    box(4,3,20,8,2,12,moss)
    box(5,4,21,6,1,10,leaf)
    ledge(1,0,32,14,5)
  }
  function chest(x,y,z,w,d,h){
    const r=d/2,cy=y+r
    box(x,y,z,w,d,h,bark)
    for(let j=1;j<h;j+=4)box(x,y,z+j,w,d,Math.min(h-j,3),oak)
    for(let j=0;j<d;j++){
      const n=Math.ceil(Math.sqrt(r*r-(j+.5-r)**2))
      box(x,y+j,z+h,w,1,n,j%4?oak:shade)
      for(const i of [x+2,x+w-5])box(i,y+j,z+h,3,1,n,honey)
    }
    for(const i of [x+2,x+w-5])box(i,y,z,3,d,h,honey)
    box(x,y,z+h-1,w,d,1,bark)
    // Only the edge of the hinge and lock stand proud of the rounded lid.
    box(x+w/2-3,y+d,z+h-4,6,1,6,honey)
    box(x+w/2-2,y+d,z+h-3,4,1,4,gold)
    box(x+w/2-1,y+d,z+h-3,2,1,3,bark)
    for(const i of [x,x+w-1])box(i,cy-3,z+3,1,6,2,honey)
  }
  function lute(){
    ball(8,7,9,7.6,4.2,9,shade)
    ball(8,8,9,7,4,8.8,cedar)
    ball(8,7,17,5,3.8,5.8,shade)
    ball(8,8,17,4.8,3.7,5.4,cedar)
    ball(8,10,10,6.5,2.4,8.8,edge)
    box(6,7,18,4,4,21,shade)
    box(6,10,18,4,2,21,bark)
    for(let z=20;z<37;z+=3)box(6,11,z,4,1,1,honey)
    ball(8,12,13,3.6,1.5,3.6,oak)
    ball(8,12.5,13,2.7,1.5,2.7,charcoal)
    box(5,12,5,6,2,2,bark)
    box(5,7,37,6,4,7,oak)
    for(const x of [7,9])line(x,13.5,6,x,11.5,39,.48,cream)
    for(const x of [4,12])for(const z of [38,41])dot(x,9,z,1.3,honey)
    sprout(8,12,38,.65,gold)
  }
  function standard(){
    for(let x=4;x<28;x++){
      const u=Math.abs(x+.5-16)
      const h=Math.round(u*.6)
      const c=u>10?honey:u>8?sea:teal
      box(x,2,h,1,2,45-h,c)
      box(x,2,h,1,2,2,gold)
      box(x,2,h+3,1,2,1,honey)
    }
    sprout(16,4,17,2,gold)
    box(5,4,39,22,1,1,honey)
    box(5,4,41,22,1,2,gold)
    line(2,3,46,30,3,46,1.4,cedar)
    for(const x of [2,30]){
      dot(x,3,46,2,gold)
      line(x,3,46,16,2,54,.8,honey)
    }
    dot(16,2,54,1.7,gold)
  }
  function clock(){
    box(3,1,2,10,5,32,shade)
    box(4,5,3,8,2,19,ink)
    ledge(1,0,0,14,9)
    box(7,7,8,2,1,16,honey)
    ball(8,8,9,3.2,1.8,3.8,honey)
    ball(8,9,10,2,1.5,2.3,gold)
    ledge(1,0,20,14,10)
    ball(8,5,30,8,5,9,oak)
    ball(8,7,30,7,4,7.5,honey)
    ball(8,8,30,6,3.6,6.3,cream)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      dot(8+Math.cos(a)*5,10,30+Math.sin(a)*5,.7,bark)
    }
    line(8,12,30,5,12,32,.7,bark)
    line(8,12,30,10,12,34,.7,bark)
    dot(8,12.5,30,1.1,honey)
    dot(8,5,40,2,honey)
    dot(8,5,41,1.5,gold)
  }
  function painting(){
    box(0,0,0,32,4,23,bark)
    box(1,1,1,30,4,21,honey)
    box(2,2,2,28,3,19,gold)
    box(3,2,3,26,3,17,shade)
    // Sunset through two ridges with a river reflecting the last light.
    for(let x=4;x<28;x++)for(let z=4;z<19;z++){
      let c=z>16?blue:z>14?berry:z>12?blush:gold
      if(Math.hypot(x-17,z-13)<2.9)c=sun
      if(z<12+Math.sin(x*.62)*2)c=plum
      if(z<8+Math.abs(x-16)*.6)c=teal
      if(z<6+Math.abs(x-16)*.5)c=moss
      if(z<9 && Math.abs(x-16-Math.sin(z)*1.7)<(10-z)*.7)c=z%2?gold:aqua
      box(x,4,z,1,1,1,c)
    }
    for(const x of [2,30])for(const z of [2,21])dot(x,4,z,1.7,gold)
  }
  function hydrangea(){
    legs(5,4,38,8,8)
    ledge(1,2,3,46,12,4)
    box(3,3,7,42,10,5,bark)
    for(let i=3;i<45;i+=6)box(i,3,7,5,10,5,oak)
    ledge(2,2,11,44,12)
    box(4,4,13,40,8,1,bark)
    for(let i=0;i<10;i++){
      const x=6+i*4,y=i%2?11:5,z=17+i%4*2
      line(x,8,13,x,y,z,1,moss)
      ball(x,y,16,4,4,2,leaf)
      ball(x-1,y,17,2.7,3,2,lime)
      const c=['#bd96ea','#ff90ae','#e9b2e5'][i%3],d=['#8652ae',rose,'#b662ac'][i%3]
      dot(x,y,z,4.6,d)
      blossom(x,y,z+2,c,d)
      blossom(x-1,y+1,z,c,d)
    }
  }
  switch(id){
    case 1: case 17: return bed(id===17)
    case 2: return wardrobe()
    case 3:
      table(17)
      frame(4,13,6,24,8)
      knob(16,13.5,10)
      notebook(11,8,17)
      candle(25,7,17)
      break
    case 4: case 10: case 25: return rug()
    case 5: return sink()
    case 6: return stove()
    case 7: return workbench()
    case 8: case 24: {
      const h=id===8?17:21
      table(h)
      if(id===8){
        teaSet(20,11,h)
        plant(38,9,h,4,true)
        candle(31,23,h,4)
      }else {
        box(18,0,h,12,32,1,red)
        for(const y of [0,31]){
          box(18,y,9,12,1,h-9,red)
          box(18,y,10,12,1,2,cream)
          for(let x=18;x<30;x+=2)box(x,y,7,1,1,2,honey)
        }
        for(const x of [19,28])box(x,0,h,1,32,1,cream)
        plant(24,14,h+1,5,true)
      }
      teacup(9,21,h)
      teacup(40,22,h)
      break
    }
    case 9: return roundSeat(X,Y,13)
    case 11: return barrel()
    case 12: case 13: return basket(id===12)
    case 14: return boots()
    case 15: return herbs()
    case 16:
      plant(X,Y,0,7)
      for(let i=0;i<10;i++){
        const a=2.4*i,z=16+i*1.45,x=8+4*Math.cos(a),y=8+4*Math.sin(a)
        line(8,8,7,8,8,z,1.3,bark)
        line(8,8,z,x,y,z+2,1,moss)
        ball(x,y,z,3.8,3.8,2.5,i%2?moss:leaf)
        ball(x,y,z+1,3,3,2,i%2?leaf:lime)
      }
      break
    case 18: return armoire()
    case 19: return desk()
    case 20: return bookcase()
    case 21: return roseChair()
    case 22: case 23: case 26: return seat()
    case 27: return chest(1,1,0,30,14,12)
    case 28: return lute()
    case 29: return standard()
    case 30: return clock()
    case 31: return painting()
    case 32: return hydrangea()
  }
}

// Units are local to a furniture footprint. Front faces are at +Y.
function forest(id,{box,ball,cyl,line,A,B}){
  const bark='#512339',nut='#783139',oak='#a54b36',rose='#bd6241',grain='#d8824c'
  const brass='#ae5224',gold='#f0a53c',glint='#ffe292',ivory='#ffe6bc',cream='#fff4d7'
  const pine='#12403f',fern='#236357',leaf='#50954f',lime='#a7c949'
  const plum='#3c2354',navy='#383469',blue='#53539c',red='#b72d41',coral='#ee5550'
  const tau=2*Math.PI, {sin,cos}=Math
  function star(x,y,z,r,c=gold){
    for(let d=0;d<4;d++){
      const a=d*tau/8, m=d%2?r*.52:r
      line(x-m*cos(a),y-m*sin(a),z,x+m*cos(a),y+m*sin(a),z,d%2?.6:.85,c)
    }
    ball(x,y,z,1.5,1.5,.8,glint)
  }
  function pillar(x,y,h,r){
    cyl(x,y,0,r,r,h,nut)
    cyl(x,y,2,r+.45,r+.45,h-4,oak)
    for(const z of [2,h-5]){
      cyl(x,y,z,r+1,r+1,3,brass)
      cyl(x,y,z+1,r+1,r+1,1.4,gold)
    }
  }
  if(id===33){
    // Spindle bed. The embossed arch and marquetry run across Y at the head.
    box(2,2,7,60,44,9,nut)
    box(2,2,10,60,44,3,oak)
    box(2,2,14,60,44,2,grain)
    for(const y of [2,46]){
      line(5,y,8,59,y,8,1,gold)
      for(const x of [12,22,32,42,52])ball(x,y,11,1,1,1.5,gold)
    }
    for(let y=4;y<44;y++){
      const h=Math.round(36+11*sin(tau*(y-3.5)/80))
      box(1,y,15,5,1,h-15,nut)
      box(0,y,h-3,7,1,3,oak)
      box(0,y,h-1,7,1,1,grain)
      box(0,y,h-4,7,1,1,gold)
      box(.5,y,24,6,1,h-29,bark)
    }
    for(const x of [.5,6.5]){
      line(x,24,30,x,24,38,.5,gold)
      for(const s of [-1,1]){
        line(x,24,32,x,24+6*s,36,.5,gold)
        ball(x,24+6*s,36,.5,2.7,1.55,gold)
        ball(x,24+11*s,33,.5,1,1.3,glint)
      }
      ball(x,24,38,.5,1.75,3,gold)
    }
    // Rolled duvet, warm edging and a pair of piped pillows.
    box(6,4,16,53,40,5,'#d69566')
    box(6,4,18,53,40,4,ivory)
    for(const y of [15,33]){
      ball(13,y,23,7,9,4,'#e4ab82')
      ball(13,y,24,6.5,8.7,4,cream)
    }
    box(22,3,16,38,42,8,pine)
    box(22,4,22,37,40,3,fern)
    for(const y of [3,45]){
      line(22,y,23,58,y,23,1.7,fern)
      line(22,y,17,58,y,17,1,gold)
      line(24,y,24,57,y,24,.8,gold)
    }
    line(59,5,23,59,43,23,1.7,fern)
    line(57,5,25,57,43,25,.8,gold)
    line(23,4,23,23,44,23,3,'#e4b889')
    line(22,4,24,22,44,24,2.6,ivory)
    line(26,4,25,26,44,25,1,gold)
    star(42,24,25,8)
    for(const x of [32,52])for(const y of [11,37])star(x,y,25,3)
    for(const x of [36,48])for(const y of [17,31])ball(x,y,25,.8,.8,.8,glint)
    box(59,4,8,4,40,10,oak)
    box(59,4,15,4,40,2,gold)
    box(59,5,17,4,38,2,rose)
    for(const x of [4,60])for(const y of [4,44]){
      const h=x===4?46:24
      pillar(x,y,h,2.8)
      cyl(x,y,12,3.7,3.7,4,nut)
      cyl(x,y,15,3.8,3.8,1.6,gold)
      ball(x,y,h+2.5,3.9,3.9,4,brass)
      ball(x,y,h+3.3,3.5,3.5,3.6,gold)
      ball(x-1,y+.5,h+5.5,1.6,1.6,1.2,glint)
    }
    return
  }

  function slab(x,y,z,w,d){
    box(x,y,z-5,w,d,3,nut)
    box(x,y,z-3,w,d,3,grain)
    for(let i=0;i<d;i+=6)box(x,y+i,z-2,w,Math.min(d-i,5.4),2,i%12?rose:oak)
  }
  function table(h){
    for(const x of [4,A-4])for(const y of [4,B-4])pillar(x,y,h-4,A===16?1.65:2.8)
    box(2,2,h-9,A-4,B-4,5,nut)
    box(2,2,h-7,A-4,B-4,2,oak)
    slab(0,0,h,A,B)
  }
  function drawer(x,y,z,w,h,wood=oak){
    box(x,y-2,z,w,2,h,bark)
    box(x+1,y-1,z+1,w-2,1.5,h-2,wood)
    box(x+1,y,z+h-2,w-2,.65,1,grain)
    ball(x+w/2,y+.7,z+h/2,1.6,1.25,1.5,brass)
    ball(x+w/2,y+.8,z+h/2+.45,1,1,1,glint)
  }
  function casework(h){
    for(const x of [4,A-4])for(const y of [4,B-4])pillar(x,y,8,2.25)
    box(2,2,5,A-4,B-4,h-9,nut)
    for(let x=5;x<A-5;x+=6)box(x,1.5,6,5.5,1,h-10,oak)
    for(const x of [1,A-3])box(x,1.5,6,2,B-3,h-10,oak)
    box(1,1,4,A-2,B-2,3,oak)
    for(const x of [2,A-5])box(x,2,7,3,B-4,h-10,rose)
    slab(0,0,h,A,B)
  }
  function vessel(x,y,z,r,c,trim=gold){
    cyl(x,y,z,.75*r,.75*r,r*.45,trim)
    ball(x,y,z+r,r,r,r,c)
    cyl(x,y,z+r*1.5,r*.65,r*.65,r*.5,c)
    cyl(x,y,z+r*1.96,.8*r,.8*r,r*.27,trim)
    cyl(x,y,z+r*2.2,.52*r,.52*r,.35,bark)
  }
  function potion(x,y,z,r,c){
    vessel(x,y,z,r,c)
    cyl(x,y,z+r*2.2,.48*r,.48*r,r*.42,oak)
    ball(x-.4*r,y+.72*r,z+1.48*r,.28*r,.24*r,.28*r,cream)
  }
  function flowers(x,y,z,r,petals=ivory){
    for(let i=0;i<9;i++){
      const a=tau*i/9
      line(x,y,z,x+r*.82*cos(a),y+r*.82*sin(a),z+1+(i%2)*3,r*.175,i%2?leaf:lime)
    }
    for(let i=0;i<5;i++){
      const a=tau*i/5,bx=x+r*.55*cos(a),by=y+r*.55*sin(a),bz=z+5+i%3
      line(x,y,z,bx,by,bz,.7,leaf)
      for(let j=0;j<5;j++)ball(bx+1.5*cos(tau*j/5),by+1.5*sin(tau*j/5),bz,1.35,1.35,1.5,petals)
      ball(bx,by,bz+1,1.25,1.25,1,gold)
    }
  }
  function ivy(x,y,z,n){
    for(let i=0;i<n;i++){
      const a=x+sin(i)*2
      ball(a,y,z-2.2*i,2.4,1.4,2.6,pine)
      ball(a,y+.6,z-2.2*i+.3,1.9,1.4,2.1,i%3?leaf:lime)
    }
  }
  function book(x,y,z,w,d,c){
    box(x,y,z,w,d,4,c)
    box(x-.15,y-.15,z+1,w+.3,d+.3,2,ivory)
    box(x,y+d-1,z,1,1.35,4,c)
    box(x+w-1,y+d-1,z,1,1.35,4,c)
    for(const a of [x+1,x+w-2])box(a,y+d-2,z,1,2.25,4,gold)
  }
  function arc(x,y,z,r,c,axis='x',start=0,end=tau,g=.85){
    const at=a=>axis==='x'?[x+r*cos(a),y,z+r*sin(a)]:axis==='y'?[x,y+r*cos(a),z+r*sin(a)]:[x+r*cos(a),y+r*sin(a),z]
    for(let i=0;i<24;i++)line(...at(start+i*(end-start)/24),...at(start+(i+1)*(end-start)/24),g,c)
  }
  function globe(x,y,z){
    cyl(x,y,z,5,5,2,brass)
    cyl(x,y,z+1.4,4.5,4.5,1.5,gold)
    cyl(x,y,z+2,1.6,1.6,6,brass)
    ball(x,y,z+13,3,3,3,gold)
    line(x,y,z+6,x,y,z+21,.7,brass)
    for(const axis of ['x','y','z'])arc(x,y,z+13,6.9,axis==='x'?brass:gold,axis)
    ball(x,y,z+21,1.35,1.35,1.4,glint)
  }
  function candle(x,y,z,h=8){
    cyl(x,y,z,2.7,2.7,1.5,brass)
    cyl(x,y,z+1.5,2,2,h,ivory)
    ball(x,y,z+h+5,1,1,3.1,'#ff8a27')
    ball(x,y,z+h+4,1.95,1.95,2.4,'#ffcf38')
    ball(x,y,z+h+3.5,2,2,1.65,'#fff9a6')
  }
  if(id===34){
    casework(20)
    for(const x of [5,32])drawer(x,B-2,7,27,9)
    box(1,2,20,A-2,27,6,'#e2a16f')
    box(1,2,22,A-2,27,5,ivory)
    box(42,1,21,14,29,7,red)
    box(42,29,14,14,3,13,red)
    for(let i=43;i<=55;i+=2)line(i,31.25,11,i,31.25,15,.7,coral)
    for(const [x,c] of [[49,fern],[30,red],[13,cream]]){
      box(x-8,5,26,16,8,15,c)
      line(x-6,9,39,x+6,9,39,4,c)
      ball(x,9,33,10,6,9,c)
      ball(x,14,33,1.5,1.2,1.5,gold)
    }
  }
  if(id===35){
    table(27)
    slab(2,2,8,A-4,B-4)
    for(let x=10;x<52;x+=5){
      const h=10+x%4
      box(x,13,8,4,16,h,[red,navy,fern,nut][x%4])
      box(x,28,10,4,1.4,1,gold)
    }
    for(const z of [7,14])drawer(56,28,z,16,7)
    // Distiller, condensing coil and receiving flask.
    const x=38,y=13
    cyl(x,y,27,11,11,8,bark)
    for(const z of [28,34])cyl(x,y,z,11.7,11.7,1.4,gold)
    ball(x,y+10,31,4,1.6,2.7,coral)
    ball(x,y+11,31,2.4,1.1,2,glint)
    ball(x,y,38,10,10,9,brass)
    cyl(x,y,38,10.4,10.4,1.7,gold)
    cyl(x,y,45,3,3,6,gold)
    arc(50,y,51,12,gold,'x',0,tau/2,1.55)
    line(62,y,51,62,y,42,1.5,gold)
    for(const z of [43,46,49])cyl(62,y,z,3,3,1.5,brass)
    potion(62,y,27,6,'#4cdf96')
    for(let i=0;i<3;i++)potion(7+i*8,6,27,3.7,[blue,red,gold][i])
    ball(16,19,30,6,6,4,navy)
    cyl(16,19,32,6.5,6.5,1.5,'#bba6b3')
    line(15,19,34,22,18,42,1.65,ivory)
    box(10,25,27,14,7,1.25,ivory)
    box(10,31,14,14,1,14,ivory)
    for(const i of [11,21])box(i,31,14,2,1,14,red)
    ivy(5,29,30,9)
  }
  if(id===36){
    casework(52)
    for(let i=0;i<3;i++)for(let j=0;j<5;j++)drawer(4+i*13,14,7+j*8,13,8,i===1?nut:oak)
    for(let i=0;i<3;i++)potion(7+i*10,7,52,[5,3.5,4][i],[blue,red,'#af4bdd'][i])
    flowers(40,8,52,7.8)
    ivy(43,14,54,12)
  }
  if(id===37){
    for(let i=0;i<3;i++){
      const a=tau*i/3,at=t=>[16+(2+12*t)*cos(a),16+(2+12*t)*sin(a),33-31*t]
      line(...at(0),...at(1),1.8,oak)
      for(const t of [.15,.55,.95])ball(...at(t),2.2,2.2,1.7,gold)
    }
    cyl(16,16,30,2,2,12,oak)
    ball(16,16,37,5,5,5,brass)
    cyl(16,16,36,5.25,5.25,1.5,gold)
    const at=x=>[x,16,42+.47*x]
    for(const [a,b,r,c] of [[3,13,2.4,brass],[7,18,3.7,oak],[13,23,5,brass],[18,23,6.6,oak]]){
      line(...at(a),...at(b),r,c)
      ball(...at(a),1.5,r+.5,r+.5,gold)
    }
    ball(...at(27),3.5,7,7,gold)
    arc(29,16,55.2,6.15,brass,'y',0,tau,1.05)
    ball(...at(30),1.5,5.6,5.6,navy)
    arc(30,16,55.63,6.15,gold,'y')
    ball(31,15,58,1,1.4,1.4,ivory)
  }
  if(id===38){
    table(27)
    for(const x of [4,32])drawer(x,30,13,28,10)
    globe(53,9,27)
    for(const i of [0,1]){
      cyl(6+i*7,6,27,3.1,3.1,4,brass)
      candle(6+i*7,6,31,8+i*5)
      box(20+13*i,5,27,13,17,1,ivory)
      star(26+13*i,13,28,5,brass)
    }
    book(5,15,27,12,11,nut)
    book(4,15,31,12,11,navy)
    star(10,20,35,4)
    vessel(53,24,27,3.5,navy)
    line(53,24,34,59,22,45,.75,gold)
    ball(58,22,43,2.5,1.6,4.6,ivory)
    line(25,25,28,41,25,28,1.5,grain)
  }

  if(id===39){
    const clay='#bb6a4d',stone='#9d6864'
    box(1,2,0,29,25,17,bark)
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){
      const x=1+i*7.25
      box(x,1,5*j,7,27,4.5,(i+j)%2?nut:stone)
    }
    box(6,25,0,19,4,11,'#381931')
    for(const x of [9,15,21]){
      line(x,25,3,x,30,3,2,nut)
      ball(x,31,3,2,.9,2,grain)
    }
    box(0,1,13,31,29,3,clay)
    box(.5,1,15,30,28,2,'#da9271')
    ball(15,14,18,14,13,18,clay)
    for(let i=0;i<4;i++){
      const z=19+i*4,r=14*Math.sqrt(1-((z-18)/18)**2)+.1
      cyl(15,14,z,r,r*.93,.9,nut)
    }
    cyl(15,13,35,6,6,8,oak)
    cyl(15,13,41,7.5,7.5,3,rose)
    cyl(15,13,44,5,5,.5,bark)
    box(5,24,17,20,4,6,bark)
    ball(15,25,21,10,3,10,bark)
    for(let j=0;j<13;j++){
      const a=tau*j/24
      ball(15+11.5*cos(a),26,21+11.5*sin(a),2.25,2.3,2.25,j%2?stone:'#cb8670')
    }
    for(const x of [9,21])box(x===9?2:24,24,16,4,4,5,stone)
    for(const i of [0,1,2]){
      const x=10+5*i
      ball(x,27,19,3.4,1.8,2.8,brass)
      ball(x,28,20,2.8,1.5,2.15,gold)
      line(x-1,29,21,x+1,29,22,.65,glint)
    }
  }
  if(id===40){
    table(25)
    slab(2,3,8,60,26)
    vessel(18,23,8,5.8,'#837396',ivory)
    line(15,23,13,9,23,18,1.5,'#a49cb2')
    arc(23,23,14,3.5,ivory,'x',-tau/4,tau/4)
    for(let i=0;i<2;i++)vessel(34+12*i,24,8,4+i,oak,grain)
    for(const x of [10,24,43,55]){
      vessel(x,8,25,x===43?6.5:5,oak,grain)
      flowers(x,8,x===43?39:35,7.6,x>30?'#fa80ac':cream)
    }
    ivy(5,12,34,14)
    box(13,15,25,25,14,4,rose)
    box(15,17,29,21,10,1,bark)
    for(let x=17;x<=34;x+=5)for(const y of [19,24])ball(x,y,30,2,1.5,1.6,x%2?lime:leaf)
    line(44,26,26,57,19,26,1.5,nut)
    ball(44,26,26,4,3,1.45,'#c5acb4')
  }
  // Inlaid wool. The motifs are drawn in floor coordinates and rotate with the weave.
  if(id===41||id===42){
    const w=A/2,h=B/2,green=id===41
    for(const [inset,c] of [[0,green?pine:plum],[2,green?leaf:blue],[4,gold],[5.7,green?'#416737':'#382275']])
      cyl(w,h,0,w-inset,h-inset,1,c)
    for(let i=0;i<4;i++){
      const a=i*tau/4
      star(w+(w-7)*cos(a),h+(h-7)*sin(a),1,4)
    }
    if(green){
      line(40,54,1,40,37,1,1,glint)
      for(const s of [-1,1]){
        line(40,48,1,40+12*s,39,1,1,glint)
        for(let j=0;j<11;j++){
          const r=1+3*sin(j*tau/20)
          ball(40+(6+j)*s,43-j*.75,1,r,r,.6,'#d4dc58')
        }
      }
      ball(40,31,1,4,8,.7,'#e5df78')
    }else{
      star(w,h,1,14)
      for(const dx of [-1,1])for(const dy of [-1,1]){
        const dots=[[19,16],[25,25],[36,15],[28,10]]
        dots.forEach(([x,y],i)=>{
          const [u,v]=dots[(i+1)%4]
          line(w+x*dx,h+y*dy,1,w+u*dx,h+v*dy,1,.55,brass)
          ball(w+x*dx,h+y*dy,1,1.65,1.65,.75,glint)
        })
      }
      for(let i=0;i<20;i++){
        const a=tau*(i+.5)/20
        ball(w+40*cos(a),h+34*sin(a),1,.9,.9,.7,gold)
      }
    }
  }
  if(id===43){
    for(let y=5;y<=59;y+=3){
      line(1,y,1,6,y,1,.92,ivory)
      line(A-6,y,1,A-1,y,1,.92,ivory)
    }
    for(const [i,c] of [[0,plum],[2,gold],[3.5,'#632b71'],[6,grain],[7,'#532862']])
      box(6+i,2+i,0,A-12-2*i,B-4-2*i,1.5,c)
    for(const x of [18,78])for(const y of [14,50]){
      box(x-4,y-4,1,8,8,1,gold)
      box(x-2.5,y-2.5,1,5,5,1,plum)
    }
    star(A/2,B/2,1.5,10)
  }
  if(id===44){
    box(5,0,12,6,3,20,nut)
    arc(8,7,30,5,gold,'y',0,tau/2,1.2)
    line(8,12,30,8,11,26,1,gold)
    arc(8,10,24,2.5,brass)
    cyl(8,10,5,5.8,5.8,14,'#ff9c29')
    cyl(8,10,8,5.9,5.9,9,'#ffe85e')
    for(const x of [4,12])for(const y of [6,14])line(x,y,5,x,y,19,.95,brass)
    for(const z of [4,18]){
      cyl(8,10,z,6,6,2,brass)
      cyl(8,10,z+1,6,6,1,gold)
    }
    cyl(8,10,20,4.1,4.1,2,brass)
    ball(8,10,3,2,2,3,gold)
  }
  if(id===45){
    arc(16,3,39,3,gold,'x')
    for(const s of [-1,1])line(16,3,36,16+s*10,9,16,.8,gold)
    line(16,3,36,16,14,16,.75,gold)
    ball(16,8,11,10,7,7,oak)
    for(let i=0;i<3;i++)cyl(16,8,8+3*i,8.5+i,6.7,1.4,grain)
    for(const x of [8,16,24])flowers(x,8,15,7.6)
    for(const x of [6,26])ivy(x,14,16,x===6?7:5)
  }
  if(id===46){
    vessel(8,8,0,7,navy)
    for(let i=0;i<8;i++){
      const a=tau*i/8
      ball(8+6.8*cos(a),8+6.8*sin(a),8,.8,.8,1.8,gold)
      const u=cos(a),v=sin(a),h=27+i%3*3
      line(8,8,13,8+6*u,8+6*v,h,.7,leaf)
      for(let k=0;k<5;k++)ball(8+(4+k*.5)*u,8+(4+k*.5)*v,h-8+2*k,1.5,1.5,1.7,['#8545b8','#b566e4','#d497ff'][k%3])
    }
  }
  if(id===47){
    box(0,0,0,A,B,5,nut)
    for(let i=0;i<3;i++)potion(6+10*i,8,5,i===1?5.8:4.9,[red,'#ad4de0',fern][i])
    for(const x of [0,30])box(x,0,0,2,B,11,oak)
    for(const y of [0,14]){
      box(0,y,0,A,2,9,nut)
      for(let x=0;x<A;x+=4)box(x,y,2,3.5,2,5,rose)
      for(const x of [2,27]){
        box(x,y,0,3,2,11,brass)
        for(const z of [2,9])box(x+1,y,z,1,2,1,glint)
      }
    }
  }
  if(id===48){
    casework(30)
    for(const x of [5,24]){
      box(x,12,8,18,2,16,gold)
      box(x+1,13,9,16,1.2,14,navy)
      for(const t of [-1,1]){
        line(x+9-5,14.6,16-5*t,x+9+5,14.6,16+5*t,.55,gold)
        line(x+9,14.6,16,x+9+6*t,14.6,16,.75,gold)
        line(x+9,14.6,16,x+9,14.6,16+6*t,.75,gold)
      }
      ball(x+9,14.8,16,1.15,1.15,1.15,glint)
    }
    globe(24,8,30)
    for(let i=0;i<3;i++)book(3,4,30+4*i,11,8,[navy,red,pine][i])
    vessel(39,8,30,4,plum)
    for(const s of [-1,0,1])line(39,8,37,39+4*s,8,45-3*Math.abs(s),2,s?'#ac64eb':'#d497ff')
  }
  if(id===49||id===51)table(id===49?22:26)
  if(id===50){
    casework(24)
    for(const x of [5,24])drawer(x,14,7,19,12)
  }
  if(id===52){
    slab(0,0,14,A,B)
    for(const x of [6,42]){
      box(x-2,0,0,4,4,10,oak)
      line(x,2,2,x,12,10,1.95,rose)
      ball(x,4,3,1,1,1,gold)
    }
  }

  if(id===53){
    box(0,1,0,A,14,2,oak)
    for(const y of [1,14])box(0,y,2,A,1,1,grain)
    vessel(7,6,2,4.6,ivory,blue)
    ball(7,6,12,3.7,3.7,1.5,ivory)
    ball(7,6,13.5,1.2,1.2,1.2,gold)
    line(5,6,7,1,6,12,1,ivory)
    arc(11,6,8,3,ivory,'x',-tau/4,tau/4,1)
    for(const x of [4,12]){
      vessel(x,12,2,2.6,cream,blue)
      ball(x,14.5,4,.8,.8,.8,blue)
    }
    for(let i=0;i<8;i++)ball(7+4.5*cos(tau*i/8),6+4.5*sin(tau*i/8),7,.8,.8,.9,blue)
  }
  if(id===54){
    cyl(7,8,0,6,6,1.6,brass)
    arc(7,8,1.5,5.8,gold,'z')
    arc(12.5,8,4,2.5,gold)
    candle(7,8,1.5,9)
  }
  if(id===55){
    vessel(7,8,0,6,blue,ivory)
    arc(12,8,8,3.1,ivory,'x',-tau/4,tau/4)
    for(let i=0;i<7;i++)ball(7+5.8*cos(tau*i/7),8+5.8*sin(tau*i/7),6,.8,.8,1.55,ivory)
    flowers(8,8,13,7.3)
  }
  if(id===56){
    book(1,2,0,14,11,pine)
    book(1,3,4,13,11,red)
    book(3,3,8,12,10,navy)
    star(9,8,12,3.4)
  }
  if(id===57)globe(8,8,0)
  if(id===58){
    for(let i=0;i<12;i++)ball(8+5.6*cos(tau*i/12),8+5.6*sin(tau*i/12),2,2.25,2.25,2,['#a47978','#715069','#c99c7c'][i%3])
    for(const [x,y,h] of [[4,6,10],[9,6,17],[11,11,9],[6,11,7]]){
      const s=x>8?1:-1
      // Discrete quartz facets, tapered tips and a bright leading seam.
      for(let k=0;k<h;k++){
        const r=Math.min(2.45,(h-k)*.73),u=x+s*k*.12
        box(u-r,y-r,2+k,2*r,2*r,1,k>=h-3?'#dea2ff':'#863bc2')
        box(u-r,y,2+k,2*r,r,1,k>=h-3?'#fcceff':'#b95dec')
        box(u-r,y+r-.65,2+k,Math.min(.7,r),.65,1,'#ffd3fb')
      }
    }
  }
  if(id===59){
    for(let j=0;j<4;j++){
      const r=4+j*.8
      cyl(8,8,2*j,r,r,2,oak)
      arc(8,8,2*j+1.4,r,grain,'z',0,tau,.65)
    }
    arc(8,8,7,6.8,brass,'x',0,tau/2,1.1)
    for(let i=0;i<5;i++){
      const x=8+3.9*cos(tau*i/5),y=8+3.9*sin(tau*i/5),z=8+i%2
      ball(x,y,z,3,3,3,i%2?coral:red)
      ball(x-1,y+.85,z+2,1.1,1,1,'#ffae79')
      ball(x+1,y,z+3,1.7,.85,.7,lime)
    }
  }
  if(id===60){
    cyl(8,8,0,5,5,1.8,brass)
    cyl(8,8,1.6,4.1,4.1,1.2,gold)
    cyl(8,8,2,1.15,1.15,13,gold)
    for(const z of [4,8,13])ball(8,8,z,2,2,2,brass)
    for(const s of [-1,1]){
      arc(8+s*2.6,8,10,2.6,gold,'x',tau/2,tau)
      candle(8+s*5.2,8,10,6)
    }
    candle(8,8,14,6)
  }
  if(id===61||id===62){
    const top=x=>29-9*sin((x-2)*tau/(2*(A-4)))
    for(const x of [2,A-2]){
      line(x,2,29,x,7,29,1.3,brass)
      ball(x,7,29,2,2,2,gold)
    }
    for(let x=2;x<A-2;x+=2)line(x,6,top(x),x+2,6,top(x+2),.9,gold)
    for(let i=0;i<5;i++){
      const x=2+(i+.5)*(A-4)/5,h=top(x)
      if(id===61){
        line(x,6,h,x,6,h-5,.8,brass)
        if(i===2)ball(x,6,h-10,5,1.25,5,glint)
        else{
          const a=i<2?tau/4:-tau/4
          arc(x,6,h-9,4,gold,'x',a,a+tau/2,1.25)
          arc(x,6,h-9,3,glint,'x',a,a+tau/2,1)
        }
      }else{
        for(let j=-6;j<=6;j++){
          const height=14-2*Math.abs(j)
          box(x+j,5,top(x+j)-height,1,1.8,height,[ivory,red,gold,fern,'#9044ac'][i])
        }
      }
    }
  }
  if(id===63){
    const tin='#807490',rim='#d5ac89'
    cyl(8,8,0,5,5,10,tin)
    for(const z of [1,7,10])cyl(8,8,z,5.4,5.4,1,rim)
    cyl(8,8,11,4.1,4.1,.5,plum)
    arc(8,8,10,5,rim,'x',0,tau/2)
    arc(12,8,6,3,rim,'x',-tau/4,tau/4)
    line(6,9,3,2,9,11,1.65,tin)
    ball(2,9,12,1.55,3.1,1.8,rim)
    for(const y of [7.5,9,10.5])ball(2,y,13.5,.44,.44,.48,plum)
  }
  if(id===64){
    cyl(8,8,0,4,4,3,oak)
    cyl(8,8,2,5,5,5,rose)
    cyl(8,8,6,6,6,2,grain)
    cyl(8,8,8,4.7,4.7,.5,bark)
    for(let i=0;i<7;i++){
      const a=tau*i/7,h=i%2?16:12,x=8+4.5*cos(a),y=8+4.5*sin(a)
      line(8,8,8,x,y,h,.7,fern)
      ball(x,y,h,3.3,2.2,2.25,i%2?lime:leaf)
      line(x,y,h+1,x+1.8*cos(a),y+1.8*sin(a),h+1.5,.6,'#e7dd65')
    }
  }
}

// BlockShire isolated preview. x,z are ground axes; Y points up.
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],dot=(v,w)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2]
const add=(a,b,k=1)=>a.map((n,i)=>n+k*b[i]),unit=v=>v.map(n=>n/(Math.hypot(...v)||1))
const tau=Math.PI*2
function modelKit(overrides={}){
  const faces=[],parts=[],lights=[]
  let kind="base",active=null,offset=null
  function group(k){kind=k}
  function part(name,x,z,w,d,turn,type,cb){
    const previous=active,v=overrides[name]||{},q=(turn+(v.turn||0))&3
    const p={name,x:v.x??x,z:v.z??z,w:q%2?d:w,d:q%2?w:d,turn:q,type,cx:x,cz:z,k:kind,hidden:!!v.hide}
    parts.push(p)
    if(!p.hidden){active=p;cb();active=previous}
  }
  function move([x,y,z]){
    if(!active)return [x,y,z]
    const p=active; x-=p.cx;z-=p.cz
    return [p.x+[x,-z,-x,z][p.turn],y,p.z+[z,x,-z,-x][p.turn]]
  }
  function light(x,y,z,r,s=1){lights.push([...move([x,y,z]),r,s,kind])}
  function poly(v,col){
    if(!/^#[\da-f]{6}$/i.test(col))throw Error('pigment '+col)
    let p=active?v.map(move):v
    const n=unit(cross(add(p[1],p[0],-1),add(p[2],p[0],-1)))
    faces.push([p,parseInt(col.slice(1),16),n,kind,active?.name])
  }
  function join(a,b,c){
    const n=a.length
    poly(a,c);poly(b,c)
    for(let i=0;i<n;i++){const j=(i+1)%n;poly([a[i],a[j],b[j],b[i]],c)}
  }
  function box(x,y,z,w,h,d,c){
    const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*w/2,y-h/2,z+b*d/2])
    join(pts,pts.map(([a,b,c])=>[a,b+h,c]),c)
  }
  function beam(a,b,t,c){
    const r=unit(add(b,a,-1)),u=unit(cross(r,Math.abs(r[1])>.99?[0,0,1]:[0,1,0])),v=cross(r,u)
    const P=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(add(p,u,i*t/2),v,j*t/2))
    join(P(a),P(b),c)
  }
  function ring(x,y,z,r,d,n){
    return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n),y,z+d*Math.sin(i*tau/n)])
  }
  function cyl(x,y,z,r,h,c,n=10,d=r){join(ring(x,y-h/2,z,r,d,n),ring(x,y+h/2,z,r,d,n),c)}
  function ball(x,y,z,w,h,d,c){
    const n=Math.max(w,d)>4?10:6
    const a=[-.95,-.55,.12,.68,.98].map(l=>ring(x,y+h*l,z,w*Math.sqrt(1-l*l),d*Math.sqrt(1-l*l),n))
    for(let i=1;i<a.length;i++){
      const A=a[i-1],B=a[i]
      for(let j=0;j<n;j++){const k=(j+1)%n;poly([A[j],A[k],B[k],B[j]],c)}
    }
    poly(a[0],c);poly(a.at(-1),c)
  }
  const g={group,poly,box,join,beam,ball,cyl,light,part,lights,faces,parts}
  g.item=(id,x,z,turn=0)=>{
    const [name,span,deep,type]=specs[id-1],A=span*16,B=deep*16
    const pt=(a,b,c)=>[x+(a-A/2)/2,c/2+(type==='wall'?21:0),z+(b-B/2)/2]
    part(name+' '+x+' '+z,x,z,span*8,deep*8,turn,type,()=>(id<=32?hearth:forest)(id,{A,B,
      box:(a,b,c,w,d,h,col)=>box(...pt(a+w/2,b+d/2,c+h/2),w/2,h/2,d/2,col),
      ball:(a,b,c,r,s,t,col)=>ball(...pt(a,b,c),r/2,t/2,s/2,col),
      cyl:(a,b,c,r,s,t,col)=>cyl(...pt(a,b,c+t/2),r/2,t/2,col,10,s/2),
      line:(a,b,c,u,v,w,r,col)=>beam(pt(a,b,c),pt(u,v,w),r,col)
    }))
  }
  return g
}

// True 2:1 orthographic pixel raster. Per-pixel depth acts as the visibility mask.
function projectModel(g,opt={}){
  const {w=520,h=460,ox=w/2,oy=h*.734,s=2,turn=0,flip=false,lights=1,explode=0,isRoom=false,grey=false,dim=false,only='',angle=45+90*turn}=opt
  const az=angle*tau/360,C=Math.cos(az),S=Math.sin(az),B=Math.sqrt(.75),mx=flip?-1:1
  const camera=[B*S,.5,B*C],toward=[C*mx,0,-S*mx],up=[S*.5,-B,C*.5],sun=unit([flip?.64:-.36,1,flip?-.36:.64])
  const V=(v,r=0)=>[ox+s*dot(v,toward),oy+s*(dot(v,up)-r*B),dot(v,camera)+r*.5]
  const depth=new Float32Array(w*h).fill(-1e3),img=new Uint8ClampedArray(w*h*4),pix=new Uint32Array(img.buffer)
  // Rooms use floor-space picking. Spare the full-size component ID buffer.
  const idmap=isRoom?null:new Uint16Array(w*h)
  const ids=[''],off=k=>explode*lift(k,opt.small)
  // Inverse barycentric frame, sampled at texel centres. Edge pixels shared.
  function tri(a,b,c,rgb,id){
    const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),x1=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])-.5))
    const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),y1=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])-.5))
    const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-cx*by
    if(Math.abs(det)<1e-7)return
    const t=1/det,p=cy*t,q=-cx*t,l=-by*t,m=bx*t,dz=b[2]-a[2],ez=c[2]-a[2]
    for(let y=y0;y<=y1;y++){
      let u=(x0+.5-a[0])*p+(y+.5-a[1])*q,v=(x0+.5-a[0])*l+(y+.5-a[1])*m
      let start=x0,end=x1
      if(isRoom&&x1-x0>32){
        // A diagonal rail can span two thousand pixels but cover just a few
        // on any single scanline. Bound the span by its three half-planes,
        // leaving a guard pixel for the exact barycentric edge test below.
        if(p>0)start=Math.max(start,x0+Math.floor((-.00001-u)/p))
        else if(p<0)end=Math.min(end,x0+Math.ceil((-.00001-u)/p))
        if(l>0)start=Math.max(start,x0+Math.floor((-.00001-v)/l))
        else if(l<0)end=Math.min(end,x0+Math.ceil((-.00001-v)/l))
        if(p+l<0)start=Math.max(start,x0+Math.floor((1.00001-u-v)/(p+l)))
        else if(p+l>0)end=Math.min(end,x0+Math.ceil((1.00001-u-v)/(p+l)))
        u+=(start-x0)*p;v+=(start-x0)*l
      }
      for(let x=start,i=y*w+start;x<=end;x++,u+=p,v+=l,i++){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue
        const z=a[2]+u*dz+v*ez
        if(z+.00001<depth[i])continue
        depth[i]=z;pix[i]=rgb;if(idmap)idmap[i]=id
      }
    }
  }
  const clip=c=>Math.min(255,Math.max(0,Math.round(c)))
  const argb=(r,g,b)=>0xff000000|clip(b)<<16|clip(g)<<8|clip(r)
  for(const [verts,color,normal,k,key] of g.faces){
    if(only&&only!==key)continue
    const n=dot(normal,camera)<0?normal.map(x=>-x):normal
    const world=verts.map(v=>V(v,off(k)))
    const col=grey?0xc0b6a5:color,r=col>>16,gc=col>>8&255,b=col&255
    const lit=r>=240&&gc>=159&&b<159&&!grey
    let lum=lit?1.08:.775+.355*Math.max(-.34,dot(n,sun))+.028*n[1]
    lum*=dim&&!lit?.85:1
    const tint=Math.max(0,1-lum)
    const rgb=argb(r*lum+9*tint,gc*lum+5*tint,b*lum+31*tint)
    let id=0
    if(key&&idmap){id=ids.indexOf(key);if(id<0)id=ids.push(key)-1}
    for(let j=2;j<world.length;j++)tri(world[0],world[j-1],world[j],rgb,id)
  }
  const side=Math.max(2,Math.round(s*1.5)),mul=1/s
  for(let y=1;y<h-1;y++)for(let x=1,i=y*w+1;x<w-1;x++,i++){
    const z=depth[i];if(z<-900)continue
    let edge=0,ao=0
    for(const j of [-1,-w,1,w]){
      const d=depth[i+j]-z
      if(d< -2.8)edge++
      if(d>1.4&&d<19)ao+=.094
      const d2=depth[i+j*side]-z
      if(d2>1.2&&d2<18)ao+=.045
    }
    const tone=(edge?.77:1)-Math.min(.31,ao)
    const rim=edge===0&&depth[i-w]-z<-.74&&depth[i+w]-z>-.88?11:0
    const a=i*4
    img[a]=img[a]*tone+rim;img[a+1]=img[a+1]*tone+rim*.72;img[a+2]=img[a+2]*tone+rim*.32+ao*24
    if(!opt.noInk&&edge)for(const j of [-1,-w,1,w])if(depth[i+j]<-900)pix[i+j]=0xff312037
  }
  if(!grey&&lights)for(const [x,y,z,r,str,k] of g.lights){
    const [a,b,d]=V([x,y,z],off(k)),R=r*s
    for(let j=Math.max(0,Math.floor(b-R));j<Math.min(h,b+R);j++) for(let i=Math.max(0,Math.floor(a-R));i<Math.min(w,a+R);i++){
      const p=i+j*w
      if(depth[p]<-900||depth[p]-d>r*.45)continue
      const f=Math.max(0,1-Math.hypot(i-a,j-b,(depth[p]-d)*s*.35)/R)**2*str*lights
      if(f>0){img[p*4]+=90*f;img[p*4+1]+=41*f;img[p*4+2]+=4*f}
    }
  }
  return {w,h,img,idmap,ids,depth,V}
}

// At azimuth 45° + n × 90°, the camera's ground direction is (sin, cos).
// Cut only the walls between the viewer and the room; their fittings share
// this visibility rule. Do not rotate any furniture as the camera moves.
function shopWalls(g){
  const turn=(g.rotateRoom?.turn??0)&3
  return {left:turn===0||turn===1,back:turn===0||turn===3}
}

// All pivots are at the centre of a piece's footprint. Details belong to
// that piece, so a turn also moves the handles, hems and surface inlays.
function shopInside(g,tailor){
  const {box,beam,cyl,poly,ball}=g
  const ink='#381e2a',bark='#602b2d',dark='#79382d',oak='#a64f32',cedar='#c36a3a',
    pine='#da904e',honey='#d18a29',gold='#fbb73f',sun='#ffe693',
    wine='#671b35',red='#ab2341',rose='#e24854',pink='#ff7a6b',
    fir='#123839',teal='#1d5953',sea='#317b68',mint='#65b584',
    cream='#ffd695',linen='#ffefc5',rust='#b35e42',leaf='#60812f',lime='#93af38'
  const velvet=tailor?red:teal,shade=tailor?wine:fir
  const side=[-1,1],pi=Math.PI
  const walls=shopWalls(g)
  function part(id,x,z,w,d,kind,draw){
    if((kind==='wall'||kind==='shelf')&&!(x===-60?walls.left:walls.back))return
    g.part(id,x,z,w,d,0,kind,()=>draw(x,z))
  }
  const dot=(x,y,z,r,c)=>ball(x,y,z,r,r,r,c)
  function corners(x,z,w,d,f){
    for(const i of side)for(const j of side)f(x+i*w/2,z+j*d/2,i,j)
  }
  function top(x,y,z,w,d,c=cedar){
    box(x,y-.55,z,w,1.7,d,bark)
    box(x,y+.23,z,w+.55,.84,d+.55,c)
    box(x,y+.48,z+d/2+.26,w+.32,.28,.21,pine)
    box(x+w/2+.26,y+.48,z,.21,.28,d+.32,pine)
    for(let i=1;i<d/4;i++)box(x,y+.67,z-d/2+4*i,w,.07,.19,oak)
  }
  function feet(x,z,w,d,h){
    corners(x,z,w-3,d-3,(u,v)=>{
      box(u,h/2,v,1.8,h,1.8,dark)
      for(const y of [1.3,h-2])box(u,y,v,2.1,1,2.1,cedar)
      box(u,h-1,v,2.5,1.3,2.5,oak)
    })
  }
  function drawer(x,y,z,w,h){
    box(x,y,z,w,h,1.1,bark)
    box(x,y,z+.57,w-.65,h-.65,.58,oak)
    box(x,y+h/2-.48,z+.92,w-.8,.36,.24,pine)
    box(x,y,z+1,2.6,1.5,.3,dark)
    dot(x,y,z+1.26,.74,gold)
  }
  function books(x,y,z,colors=[red,teal]){
    colors.forEach((c,i)=>{
      const u=x+(i%2?.45:0),a=y+1.38*i
      box(u,a+.66,z,5.2,1.08,3.7,cream)
      for(const k of [.15,1.26])box(u,a+k,z,5.7,.3,4,c)
      box(u+2.6,a+.7,z,.5,1.1,4,c)
      for(const j of side)box(u+2.88,a+.7,z+j*1.15,.12,.9,.23,gold)
    })
  }
  function plant(x,y,z,r,flowers=false){
    cyl(x,y+r*.75,z,r*.9,1.5*r,rust)
    cyl(x,y+r*1.35,z,r+.3,r*.44,cedar)
    cyl(x,y+r*1.56,z,r*.87,.3,bark)
    cyl(x,y+r*.37,z,r*.95,.54,honey)
    for(let i=0;i<11;i++){
      const a=i*2.4,v=r*(1+.2*(i%3)),u=x+v*Math.cos(a),w=z+v*Math.sin(a)
      const h=y+r*(2.9-.25*(i%4))
      beam([x,y+r*1.6,z],[u,h,w],r*.22,leaf)
      ball(u,h,w,r*.65,r*.38,r*.55,[leaf,lime,'#40662f'][i%3])
      if(flowers&&i%2){
        for(let p=0;p<5;p++)dot(u+.82*Math.cos(p*1.257),h+r*.45,w+.82*Math.sin(p*1.257),.83,i%3?pink:rose)
        dot(u,h+r*.6,w,.62,sun)
      }
    }
  }
  function spool(x,y,z,c){
    cyl(x,y+1.3,z,1.15,2.5,c)
    for(const i of [.21,2.65])cyl(x,y+i,z,1.4,.4,pine)
    cyl(x,y+2.96,z,.5,.52,cream)
  }
  function candle(x,y,z){
    cyl(x,y+.4,z,1.85,.8,honey)
    cyl(x,y+2.3,z,1.06,3.85,cream)
    ball(x,y+5.2,z,.79,1.73,.77,'#ffb527')
    ball(x+.32,y+5,z+.33,.56,1.07,.56,'#fff9ac')
  }
  function folded(x,y,z,colors){
    colors.forEach((c,i)=>{
      const h=y+1.5*i+.74
      box(x+i*.22,h,z,7.4,1.48,5.4,c)
      for(const s of side)box(x+s*2.25+i*.22,h,z+2.7,.42,1.3,.2,cream)
      box(x+i*.22,h+.69,z,7.2,.16,5.2,c)
    })
  }

  // Two-layer cut velvet carpet with a hand-inlaid brass border.
  part(tailor?'Rose garden carpet':'Sprout carpet',0,16,48,40,'rug',(x,z)=>{
    function border(w,d,y,colour,t){
      for(const s of side){
        box(x,y,z+s*d/2,w+t,.1,t,colour)
        box(x+s*w/2,y,z,t,.1,d,colour)
      }
    }
    box(x,.24,z,48,.48,39,shade)
    box(x,.5,z,45,.13,36,velvet)
    border(46,38,.58,honey,1.02)
    border(43,35,.61,gold,.42)
    border(41.6,33.6,.64,shade,.58)
    for(let i=-20;i<=20;i+=2)for(const s of side)box(x+i,.26,z+s*19.35,.83,.27,1.15,i%4?gold:honey)
    for(let i=0;i<4;i++){
      const a=i*pi/2
      const pos=(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),.73,z+u*Math.sin(a)+v*Math.cos(a)]
      for(let k=0;k<=6;k++)for(const s of side){
        const [u,h,v]=pos(10+k,13+s*(3-Math.abs(3-k)))
        box(u,h,v,1,.16,1,k%3?gold:sun)
      }
      for(const s of side)for(let j=0;j<4;j++){
        const [u,h,v]=pos(14-j*.5,s*(1+j))
        box(u,h,v,.95,.2,.95,honey)
      }
      if(tailor)for(let j=0;j<6;j++){
        const [u,h,v]=pos(9+2*Math.cos(j*pi/3),10+2*Math.sin(j*pi/3))
        ball(u,h,v,1.4,.25,1.3,j%2?pink:rose)
      }
      if(tailor)dot(...pos(9,10),.77,sun)
    }
    // Embroidered sprout, woven in two colours.
    for(const s of side){
      const p=(u,v)=>[x+s*u,.74,z+v]
      poly([p(.5,0),p(2,-4),p(8,-6),p(6,-2)],gold)
      poly([p(.5,0),p(6,-2),p(8,-6),p(7,-1),p(3,1)],honey)
    }
    box(x,.74,z+2,.95,.16,7,gold)
    for(const s of side)box(x+1.7*s,.75,z+5.1,3,.17,.9,honey)
  })

  part('Oak counter',-28,-12,40,16,'table',(x,z)=>{
    box(x,7.3,z,37,13.7,11,bark)
    top(x,2,z,38,12,oak)
    for(let i=-1;i<=1;i++){
      const u=x+12*i
      box(u,8,z+5.6,11,9,.65,cedar)
      box(u,8,z+6,9.8,7.9,.38,dark)
      box(u,8,z+6.25,8.7,6.7,.3,oak)
      for(const s of side){
        beam([u,7,z+6.45],[u+2.4*s,9,z+6.45],.56,honey)
        dot(u+2.5*s,9.3,z+6.55,.56,gold)
      }
      dot(u,7,z+6.55,.76,gold)
    }
    for(const i of [-18,-6,6,18]){
      box(x+i,8,z+6,1.55,11,1.1,dark)
      for(const y of [3.5,12.5])box(x+i,y,z+6,2.1,1,1.38,cedar)
    }
    for(const s of side)for(const j of [-3,0,3])box(x+s*18.6,7.4,z+j,.6,9.8,2.66,oak)
    top(x,14,z,39,13)
    box(x,14.86,z,13,.34,13.38,velvet)
    box(x,11.6,z+6.77,13,6.75,.45,velvet)
    for(const s of side){
      box(x+s*6.1,15.07,z,.53,.24,13.34,gold)
      box(x+s*6.1,11.6,z+7,.5,6.8,.36,gold)
    }
    poly([[x-6.5,8.3,z+7],[x+6.5,8.3,z+7],[x,5.25,z+7]],velvet)
    for(const s of side)beam([x+6.5*s,8.4,z+7.12],[x,5.25,z+7.12],.42,honey)
    dot(x,5.17,z+7.1,.75,gold)
    if(tailor){
      folded(x-12,14.71,z,[teal,cream,red])
      ;[red,sea,gold].forEach((c,i)=>spool(x+10+i*3,14.71,z+.5-i%2*2,c))
      ball(x+10,15.7,z+4,2.1,1.25,1.8,red)
      for(let i=-1;i<=1;i++){
        beam([x+10,16,z+4],[x+10+i*1.22,18,z+4],.16,cream)
        dot(x+10+i*1.22,18,z+4,.39,gold)
      }
    }else{
      books(x+12,14.75,z,[wine,sea,fir])
      candle(x+16,14.75,z-3.6)
      cyl(x-12,15.17,z,2.83,.85,dark)
      cyl(x-12,15.8,z,2.51,.57,gold)
      ball(x-12,16,z,2.22,1.8,2.22,honey)
      dot(x-12,18.06,z,.67,sun)
      box(x,15.2,z-1,9,.56,6,bark)
      for(const s of side){
        box(x+s*2.2,15.61,z-1,4.18,.34,5.43,linen)
        for(let i=-1;i<=1;i++)box(x+s*2.2,15.82,z-1+i,2.88,.08,.31,rust)
      }
    }
  })

  // Shop insignia, stitched onto a swallow-point pennant.
  part(tailor?'Shears banner':'Joiner’s banner',-28,-42,32,4,'wall',(x,z)=>{
    beam([x-14,55,z],[x+14,55,z],1.2,honey)
    for(const s of side){
      dot(x+14*s,55,z,1.45,gold)
      box(x+s*11,42,z+.51,.63,24,.28,gold)
      box(x+s*10,44,z+.51,.3,21,.27,honey)
      for(const u of [4,9])box(x+s*u,54.5,z+.53,1.7,3,.58,velvet)
    }
    box(x,42,z,23,23.5,.84,velvet)
    poly([[x-11.5,30.3,z+.45],[x,24.2,z+.45],[x+11.5,30.3,z+.45]],velvet)
    for(const s of side){
      beam([x+s*11.4,30.5,z+.65],[x,24.4,z+.65],.68,gold)
      beam([x+s*10,33,z+.65],[x,27.5,z+.65],.4,honey)
      dot(x+s*8.3,50,z+.68,.7,gold)
      if(tailor){
        const loop=t=>[x+s*(4.1+2.37*Math.cos(t)),47.4+2.65*Math.sin(t),z+.78]
        for(let i=0;i<12;i++)beam(loop(i*pi/6),loop((i+1)*pi/6),.89,gold)
        beam([x+s*3,45.1,z+.69],[x-s*5.7,34.2,z+.69],1.28,gold)
      }else{
        beam([x+4*s,34,z+.76],[x+3.58*s,49,z+.76],1.04,gold)
        beam([x+2*s,40,z+.75],[x+2*s,47,z+.75],.58,honey)
      }
    }
    if(tailor)dot(x,41.5,z+.96,1.03,sun)
    else for(const h of [39,47.8])box(x,h,z+.86,10,1.35,.85,gold)
  })
  function lantern(x,z,n){
    part('Brass lamp '+n,x,z,8,8,'wall',(x,z)=>{
      // A wrought bracket reaches into the top rail on the supporting wall.
      const from=n==='south'?[x-3.6,56.6,z]:[x,56.6,z-3.6]
      beam(from,[x,56.6,z],1.16,dark)
      beam([from[0],54,from[2]],[x,56.6,z],.69,honey)
      cyl(x,53,z,.4,7.1,bark,6)
      for(const y of [51.2,53,55])cyl(x,y,z,.75,.62,gold,6)
      for(const y of [47,37])cyl(x,y,z,3.65,1,honey,8)
      cyl(x,42,z,2.98,9,'#ffcf56',8)
      cyl(x,42,z,3.03,4,'#fff497',8)
      for(let i=0;i<5;i++)cyl(x,47.6+i*.67,z,3.91-.77*i,.74,i===0?gold:dark,8)
      for(const i of side)for(const j of side)box(x+i*2.16,42,z+j*2.16,.51,9,.51,dark)
      for(const s of side){
        box(x+3*s,42,z,.4,9,.45,bark)
        box(x,42,z+3*s,.45,9,.4,bark)
      }
      for(const h of [39,45])cyl(x,h,z,3.12,.56,honey,8)
      dot(x,36,z,.89,gold)
      g.light?.(x,42,z,15,.93)
    })
  }
  lantern(-52,-40,'west')
  lantern(-4,-40,'east')
  lantern(-60,32,'south')

  part('Trailing ivy',-60,-32,8,8,'wall',(x,z)=>{
    top(x,44,z,7,7)
    box(x-3,43,z,1.5,6,6,oak)
    plant(x,44.8,z,1.94)
    for(let j=-1;j<=1;j++){
      const v=z+j*2.33
      let u=x
      for(let i=0;i<7-j*2;i++){
        const y=48-i*2.19,w=x+1.86+Math.sin(i*1.2+j)*.7
        beam([u,y,v],[w,y-2.19,v],.42,leaf)
        ball(w+.18,y-2.19,v+(i%2?.48:-.48),.95,1.3,.97,[leaf,lime,'#36652e'][i%3])
        u=w
      }
    }
  })

  // A low bank of drawers below the west window, with either a bolt rack
  // or a line of ceramics. Its back runs parallel to the left wall.
  part(tailor?'Fabric dresser':'Maple dresser',-56,-20,16,32,'floor',(x,z)=>{
    feet(x,z,12,31,4)
    box(x,8.2,z,11,11.5,30,bark)
    top(x,14,z,13,31)
    for(const i of [-1,0,1])for(const y of [5.5,10.6]){
      box(x+5.5,y,z+i*9.65,1.2,4.4,9.15,oak)
      box(x+6.15,y+1.68,z+i*9.65,.3,.53,8.4,pine)
      dot(x+6.73,y,z+i*9.65,.8,gold)
    }
    if(tailor){
      for(let i=0;i<6;i++){
        const u=z-12+4.47*i,c=[fir,sea,gold,rose,red,wine][i]
        beam([x-4,17,u],[x+4,17,u],3.94,c)
        box(x+4.1,17,u,.45,2.2,2.2,cream)
        box(x+4.4,17,u,.52,1,1,c)
        box(x+1,19,u,1,.27,3.83,gold)
      }
    }else{
      books(x,14.78,z-10,[dark,sea,red])
      plant(x,14.78,z+7,3.1,true)
      for(const j of [-3,0])candle(x+j,14.7,z-3+j)
    }
  })

  function garment(x,z,col,belt){
    const [shadow,base,lit]=col
    // Each ring at the hem has a scalloped radius. Alternating face
    // colours accent the flutes even when the dress is turned away.
    function ring(y,r,a){
      return Array.from({length:16},(_,i)=>{
        const k=i*pi/8,s=r+(i%2?a:0)
        return [x+s*Math.cos(k),y,z+s*Math.sin(k)]
      })
    }
    const rows=[[6,8,.86],[7,8,.78],[16,4.7,.43],[20,2.78,.2],[21.4,2.74,.2],[26,4.39,0],[28,3.15,0],[28.8,2.1,0]]
    const sections=rows.map(row=>ring(...row))
    for(let j=1;j<sections.length;j++)for(let i=0;i<16;i++){
      const k=(i+1)%16,a=sections[j-1],b=sections[j]
      const c=j===1||j===4||j===7?(i%2?gold:honey):[base,lit,base,shadow][i%4]
      poly([a[i],a[k],b[k]],c);poly([a[i],b[k],b[i]],c)
    }
    cyl(x,1,z,5.5,2,dark)
    cyl(x,2.3,z,4,.7,honey)
    cyl(x,4,z,1.12,5,oak)
    cyl(x,28,z,1.85,4,cream)
    cyl(x,30.3,z,2.03,1,honey)
    dot(x,31.5,z,1.15,gold)
    for(const s of side){
      ball(x+s*4.5,25.7,z,2.3,2.78,2.3,base)
      cyl(x+s*4.85,24,z,2,.68,gold)
      beam([x+s*3,26.8,z+2.79],[x,23,z+3.7],.55,gold)
      beam([x+s*1.01,20.7,z+3.15],[x+s*4.76,7.1,z+7.5],.65,gold)
      ball(x+s*1.7,20.8,z+3.2,1.63,1.08,.92,belt)
      beam([x+s*.52,20,z+3.5],[x+s*2.28,16.88,z+4.8],1.04,belt)
    }
    dot(x,20.8,z+3.96,.88,sun)
  }
  if(tailor){
    part('Silk and thread shelf',8,-40,16,8,'shelf',(x,z)=>{
      top(x,28,z,15,7)
      top(x,39,z,15,7)
      for(const u of side){
        box(x+6.8*u,32.7,z-2.7,1.36,22,1.87,dark)
        beam([x+6.8*u,23,z-3.2],[x+6.8*u,27,z+2.7],1.35,cedar)
      }
      folded(x,28.74,z,[sea,red,cream,gold])
      for(let i=-2;i<=2;i++)spool(x+i*2.88,39.8,z,[rose,sea,gold,wine,mint][i+2])
    })
    part('Garnet dress',3,-14,24,24,'floor',(x,z)=>garment(x,z,[wine,red,rose],teal))
    part('Peacock dress',1,16,24,24,'floor',(x,z)=>garment(x,z,[fir,teal,sea],rose))
    part('Brass clothes rail',-56,12,16,32,'floor',(x,z)=>{
      top(x,1.7,z,14,31)
      for(const j of side){
        cyl(x,17,z+j*14.3,1.12,32,oak)
        for(const h of [5,30])cyl(x,h,z+j*14.3,1.51,.98,gold)
        dot(x,34,z+j*14.3,1.72,honey)
      }
      beam([x,32,z-14.3],[x,32,z+14.3],1.36,honey)
      ;[sea,red,cream,'#655086',rose,teal].forEach((c,i)=>{
        const v=z-11.12+i*4.46,l=i%2?6:10
        beam([x,32.5,v],[x,28,v],.65,gold)
        for(const s of side)beam([x,29,v],[x+5.52*s,26,v],1,pine)
        box(x,20+l/3,v,10.6,9,2.92,c)
        box(x,14+l/2,v,8,20-l,3.3,c)
        box(x,4.5+l,v,8.1,.64,3.5,gold)
        for(const s of side){
          beam([x+s*4,25.3,v],[x+s*6.36,19,v],2.34,c)
          box(x+s*6.3,18.9,v,2.5,.7,2.65,gold)
        }
        for(const y of [15,17])box(x+4.12,y,v,.42,.49,3.47,honey)
      })
    })
    part('Seamstress table',-36,28,24,16,'table',(x,z)=>{
      feet(x,z,22,14,12);top(x,12,z,23,14)
      drawer(x,8.8,z+5.65,15,3.2)
      // Black enamel machine with a flywheel, bobbin and presser foot.
      box(x,13.32,z,14,1.22,7,ink)
      box(x,13.98,z,13,.17,6,honey)
      box(x,14.22,z,12,.55,5.4,ink)
      box(x+4,17.72,z,3.2,7,3.52,ink)
      box(x+.2,20.58,z,10,2.8,3.26,ink)
      box(x+.21,20.64,z+1.71,9,.4,.26,gold)
      cyl(x-4,19.29,z,1.52,4.87,bark)
      cyl(x-4,15.75,z,.24,3,cream)
      box(x-4,14.6,z,1,.29,2,cream)
      const point=i=>[x+6.3,19.2+2.6*Math.cos(i*pi/6),z+2.6*Math.sin(i*pi/6)]
      for(let i=0;i<12;i++)beam(point(i),point(i+1),.54,honey)
      for(let i=0;i<6;i++)beam([x+5.5,19.2,z],point(i*2),.29,gold)
      spool(x+4,22,z,red)
      spool(x+9,12.74,z+2,sea)
      folded(x-7.35,12.71,z+4,[red,cream])
    })
    part('Gold fitting mirror',29,-10,16,16,'floor',(x,z)=>{
      top(x,2,z,13,9,oak)
      for(const s of side){
        box(x+s*6,18,z,1.3,32,1.4,cedar)
        dot(x+s*6,34,z,1.24,gold)
        beam([x+s*6,14,z],[x+s*6,1,z-6],1.1,oak)
      }
      box(x,20,z,11.5,28,1.5,honey)
      box(x,20,z+.6,10,26,.65,'#5098a3')
      const gleam=(a,b)=>poly([[x-4.7,a,z+1],[x+4.7,a+8,z+1],[x+4.7,b+8,z+1],[x-4.7,b,z+1]],'#a8e1dc')
      gleam(13,14);gleam(15,17.5)
      for(const s of side)beam([x,38,z],[x+6*s,33,z],1.4,gold)
      dot(x,37.8,z,1.21,sun)
    })
    part('Velvet fitting booth',28,-32,24,24,'floor',(x,z)=>{
      const ring=(i,y,r)=>[x+r*Math.cos(i*pi/9),y,z+r*Math.sin(i*pi/9)]
      cyl(x,.85,z,11,1.66,oak,18)
      cyl(x,1.72,z,10.5,.2,rose,18)
      for(const s of side)box(x+s*7.23,21,z-7,1.18,41,1.18,bark)
      for(let i=0;i<18;i++){
        const at=(u,y)=>ring(u,y,10.47+u%2*.97)
        const a=ring(i,39,11),b=ring(i+1,39,11)
        poly([a,b,[x,45,z]],i%2?red:wine)
        beam(a,b,1,honey)
        if(i%3===0)beam(a,[x,45,z],.57,gold)
        if(i>=3&&i<=6)continue
        for(const [u,v] of [[1.8,19],[19,39]]){
          const t=i<3?1:i>=7&&i<9?-1:0
          const p=(k,y)=>at(k+(y===19?-t*.96:0),y)
          poly([p(i,u),p(i+1,u),p(i+1,v)],i%2?red:wine)
          poly([p(i,u),p(i+1,v),p(i,v)],i%2?red:wine)
        }
      }
      dot(x,45.5,z,1.5,gold)
    })
    g.item(13,-52,40)
    
    g.item(9,-36,16)
    g.item(14,52,24)
    g.item(16,60,16)
  }else{
    g.item(18,31,-21)
    g.item(20,-60,8,3)
    g.item(21,-56,28,3)
    g.item(24,-40,24,3)
    g.item(7,8,-36)
    g.item(11,28,-40)
    g.item(27,54,32)
    g.item(16,60,23)
    g.item(30,36,-40)
    part('Joiner’s tools',8,-42,16,4,'wall',(x,z)=>{
      box(x,32,z,16,17,1.4,bark)
      for(let i=-1;i<=1;i++){
        const u=x+i*4.86
        box(u,32,z+.84,4.3,16,.54,oak)
        box(u,32,z+1.44,.92,11,.92,pine)
        box(u,36,z+1.45,3.27,2.24,1.04,i?'#acafa0':ink)
      }
      for(const y of [23,41])box(x,y,z,16,1.4,3.3,cedar)
    })
  }
}

// Walk-through interiors have a separate floor plan from the compact
// exploded models. Actors, planks, furniture and steps keep their own scale.
const roomPlan={
  halfX:156,halfZ:110,limitX:151,limitZ:105,stairX:90,stairZ:-64,
  entry:[28,101],bottom:[139,-53],top:[123,-88],maid:[-104,-13]
}
// The structural model remains intact when every piece of furniture is removed.
function shopRoom(g,tailor){
  const {box,beam,ball}=g
  const dark='#522634',bark='#6c3330',oak='#904430',cedar='#ae5735',
    peach='#d97742',brass='#ce8338'
  let seed=7163
  const roll=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)*n
  const pick=a=>a[Math.floor(roll(a.length))]
  const {halfX:X,halfZ:Z,stairX,stairZ}=roomPlan
  const edge=stairX+43,lip=stairZ+10
  g.group('deck')
  if(g.upper){
    box((edge-X)/2,-3,0,X+edge,4.9,2*Z,dark)
    box((X+edge)/2,-3,(Z+lip)/2,X-edge,4.9,Z-lip,dark)
    box(stairX+53,-6.2,stairZ-16.5,20,1.2,53,'#321f29')
  }else box(0,-3,0,2*X,4.9,2*Z,dark)
  // Staggered planks share the same pitch on both interiors. Keep the
  // seams recessed and use short, irregular grain marks rather than noise.
  // Eleven courses end exactly at the stair opening. Continue the remaining
  // planks across the full room without a solid floor over the shaft.
  for(let row=0;row<44;row++){
    const dz=row<11?5:(Z-1-lip)/33,z=row<11?1-Z+5*(row+.5):lip+dz*(row-10.5)
    for(let left=1-X,end=g.upper&&z<lip?edge:X-1;left<end;){
      const n=Math.min(end-left,left===1-X?16+row%3*8:28+Math.floor(roll(9)))
      const x=left+n/2
      box(x,-.44,z,n-.15,.88,dz-.17,pick(['#9c4a34','#a25139','#974533','#a9553c','#a65439']))
      box(x,.025,z+dz/2-.24,n-.44,.06,.17,'#bb6840')
      for(let j=0;j<3;j++){
        const w=n*(.06+roll(.29)),lx=left+w/2+roll(n-w)
        box(lx,.018,z+roll(3.89)-1.96,w,.047,.18,pick(['#893d32','#974333','#bc6044']))
      }
      if(n>4)for(const i of [-1,1])box(left+.95,.04,z+i*1.58,.35,.08,.38,bark)
      left+=n
    }
  }
  for(const i of [-1,1]){
    box(X*i,-2,0,2,5.8,2*Z+2,oak)
    box(0,-2,Z*i,2*X-2,5.8,2,oak)
    box(X*i,.98,0,2.13,.55,2*Z+2,peach)
    box(0,.98,Z*i,2*X-2,.55,2.13,peach)
    box((X+1)*i,-3.7,0,.36,.72,2*Z+2,bark)
    box(0,-3.7,(Z+1)*i,2*X+2,.72,.36,bark)
  }
  // The brass sill marks the front aisle at x=28. Leave both the sill
  // and the path to the counter unobstructed in the default layouts.
  if(!g.upper){
    box(28,.71,Z-2,24,1.24,6.45,bark)
    for(const x of [20,28,36]){
      box(x,1.41,Z-2,7.84,.31,6.5,cedar)
      for(const z of [Z-4.6,Z+.7])box(x,1.64,z,7.84,.19,.41,brass)
    }
    for(const x of [16,40]){
      box(x,.39,Z-1,1.27,3.72,4.68,bark)
      box(x,2.3,Z-1,1.36,.41,4.78,brass)
    }
  }
  for(const x of [-X,-117,-78,-39,0,16,40,78,117,X]){
    box(x,-1.94,Z,1.7,6.4,2.46,bark)
    box(x,-1.94,Z+1.3,.65,5.4,.36,brass)
  }
  for(const z of [-Z,-72,-36,0,36,72])box(X,-2,z,2.45,6.32,1.68,bark)
  const walls=shopWalls(g)
  g.group('wall')
  // Both walls are built in local coordinates. Positive v points into
  // the room. The mullions and diamond leading sit in front of real openings.
  function wall(left){
    // A camera turn must not change the grain of the surviving wall.
    seed=left?9345:1190
    const limit=left?Z:X
    const pt=(u,h,v)=>left?[-X+v,h,u]:[u,h,-Z+v]
    const block=(u,h,v,w,t,d,c)=>box(...pt(u,h,v),left?d:w,t,left?w:d,c)
    const strut=(a,b,t,c)=>beam(pt(...a),pt(...b),t,c)
    const panel=tailor?['#6e3038','#702e36','#773536','#722e32','#833a37']:
      ['#784035','#773934','#844031','#86442f','#71312b']
    const span=left?19:23
    function boards(u,v,a,b){
      const n=Math.ceil((v-u)/5.4),w=(v-u)/n
      block((u+v)/2,(a+b)/2,-.33,v-u,b-a,1.87,dark)
      for(let j=0;j<n;j++){
        const x=u+w*(j+.5)
        block(x,(a+b)/2,.66,w-.24,b-a,.96,pick(panel))
        block(x+w/2-.36,(a+b)/2,1.15,.24,b-a,.13,oak)
        for(let k=0;k<(b-a)/10;k++){
          const h=Math.min(b-a-1,2+roll(11))
          block(x+roll(w-1.5)-w/2+.7,a+h/2+roll(b-a-h),1.16,.23,h,.08,pick([bark,oak]))
        }
      }
    }
    let start=-limit
    for(const mid of left?[-55,55]:[-78,0,78]){
      const lo=mid-span/2,hi=mid+span/2
      boards(start,lo,0,58)
      start=hi
      windowPane(lo,hi,mid)
    }
    boards(start,limit,0,58)
    function windowPane(lo,hi,mid){
    boards(lo,hi,0,26);boards(lo,hi,50,58)
    // A thin glazed panel with a gold lancet lattice and a deep sill.
    block(mid,38,0,span,24,.55,'#f3bd73')
    for(let i=0;i<4;i++)block(mid,29+i*6,.42,span,6,.21,
      ['#d27c46','#efab5b','#f8d67e','#ffe6ac'][i])
    for(const dir of [-1,1]){
      for(let k=-2;k<=2;k++){
        const a=Math.max(-span/2,-12-8*k),b=Math.min(span/2,12-8*k)
        if(a<b)strut([mid+a,38+dir*(a+8*k),.94],[mid+b,38+dir*(b+8*k),.94],.48,bark)
      }
      block(mid+dir*(span/2+.66),38,1,2.38,26,3.85,dark)
      block(mid+dir*(span/2+.62),38,3.06,1.17,24,.54,cedar)
    }
    block(mid,38,1.6,1.19,24,1.09,bark)
    block(mid,38,1.6,span,1.17,1.1,bark)
    for(const y of [25,51]){
      block(mid,y,1.5,span+6,2.72,4.3,dark)
      block(mid,y,3.3,span+7,1.49,1.36,cedar)
      block(mid,y+.84,3.71,span+7,.24,.64,peach)
    }
    block(mid,24.8,3,span+6,1.1,5.6,cedar)
    g.light?.(...pt(mid,39,2),25,.43)
    }
    // Rails, framing and iron pegs.
    for(const y of [2.5,20,56.7]){
      const h=y===20?2.08:4.85
      block(0,y,1,2*limit,h,3.6,bark)
      block(0,y,2.8,2*limit,h*.51,.65,oak)
      block(0,y+h*.38,2.94,2*limit,.44,.4,cedar)
    }
    block(0,59,0,2*limit,1,5,cedar)
    const posts=left?[-Z,-91,-19,19,91,Z]:[-117,-39,39,117,X]
    if(!left&&!walls.left)posts.unshift(-X)
    for(const u of posts){
      block(u,29.3,0,4.4,58.6,5,bark)
      block(u+.35,30,2.55,2.86,56,.37,oak)
      block(u+1.94,30,2.71,.52,58,.37,cedar)
      for(const y of [2.45,21,55.7]){
        block(u,y,.28,5.37,3.96,5.9,dark)
        block(u,y+1.83,.28,5.62,.73,6.2,cedar)
        ball(...pt(u,y,3.3),.61,.61,.61,brass)
      }
      block(u,59.5,0,5.85,2.04,6.1,oak)
      block(u,60.6,0,5.81,.38,6.1,peach)
      block(u,60.85,0,4.41,.2,4.67,cedar)
    }
  }
  if(walls.left)wall(true)
  if(walls.back)wall(false)
  g.group('inside')
}

function shopDetails(g,tailor){
  const {box,beam,cyl,poly,ball}=g
  const iron='#473343',bronze='#855035',brass='#d79039',gold='#ffbf45',glint='#ffe698'
  const dark='#4e3036',oak='#985132',honey='#c37843',cedar='#713c30',cream='#ffebc1'
  const tau=Math.PI*2
  // A turned profile with flat faces. The same sections give the pot,
  // flared skirt and basket different silhouettes without smooth shading.
  function turn(x,z,y0,y1,r0,r1,ink,n=12,aspect=1){
    const p=(i,y,r)=>[x+r*Math.cos((i+.5)*tau/n),y,z+r*aspect*Math.sin((i+.5)*tau/n)]
    for(let i=0;i<n;i++)poly([p(i,y0,r0),p(i,y1,r1),p(i+1,y1,r1),p(i+1,y0,r0)],
      typeof ink==='string'?ink:ink[i%ink.length])
  }
  function sign(){
    const x=-64,y=40,z=85
    box(x,56,53,5,14,3,cedar)
    box(x,58,76,3,3,50,dark)
    box(x,59.3,76,3.4,.9,50,honey)
    beam([x,51,54],[x,57,64],2.1,cedar)
    for(const u of [56,96,100]){
      box(x,58,u,3.6,3.9,1.4,brass)
      box(x+1.88,58,u,.5,1,1,glint)
    }
    ball(x,58,102,1.9,1.9,1.9,gold)
    for(const u of [77,93]){
      box(x,54,u,1.05,6,1.05,iron)
      for(const v of [56,53,50.5])cyl(x,v,u,1.16,1.35,brass,6)
    }
    // Chamfered walnut shield, raised brass fillet and a recessed enamel field.
    const shield=[[-13,7],[-9,10],[0,12.4],[9,10],[13,7],[13,-7],[8,-10],[0,-12.4],[-8,-10],[-13,-7]]
    const face=(a,h=1)=>shield.map(([u,v])=>[a,y+h*v,z+h*u])
    const front=face(x+1.6),back=face(x-1.6)
    for(let i=0;i<front.length;i++){
      const j=(i+1)%front.length
      poly([front[i],front[j],back[j],back[i]],i<4?honey:dark)
    }
    for(const side of [1,-1]){
      const at=d=>x+side*d
      const rim=(d,k,col)=>poly(face(at(d),k),col)
      rim(1.6,1,dark);rim(1.8,.94,honey);rim(2,.87,gold)
      rim(2.15,.81,tailor?'#762d40':'#264643')
      for(const u of [-11.6,11.6])ball(at(2.2),y,z+u,.5,.85,.85,glint)
      const mark=(d,pts,col)=>poly(pts.map(([u,v])=>[at(d),y+v,z+u]),col)
      if(tailor){
        // Two open finger rings below the rivet, crossing blades above it.
        for(const s of [-1,1]){
          mark(2.43,[[s*1.7,-3.45],[s*4.12,-2.5],[-s*4.8,5.42],[-s*7.6,6.35]],gold)
          mark(2.55,[[-s*7.6,6.35],[-s*4.8,5.42],[0,0]],glint)
          const pin=(i,r)=>[s*4.3+r*Math.cos(tau*i/12),-3.95+r*Math.sin(tau*i/12)]
          for(let i=0;i<12;i++)mark(2.62,[pin(i,3.8),pin(i+1,3.8),pin(i+1,1.88),pin(i,1.88)],i<5?glint:gold)
        }
        ball(at(2.83),y+.3,z,.54,1.6,1.6,bronze)
        ball(at(3.35),y+.4,z,.35,.83,.83,glint)
      }else{
        // Carved crest, incurved arms, cushion and splayed feet.
        mark(2.4,[[-5.8,.1],[-5.8,5.7],[-3.3,7.9],[0,8.7],[3.3,7.9],[5.8,5.7],[5.8,.1]],gold)
        for(const s of [-1,1]){
          mark(2.58,[[s*3.6,-4],[s*6,-4],[s*6.8,-7.4],[s*4.4,-7.4]],gold)
          mark(2.64,[[s*5,-4.2],[s*7.8,-4.2],[s*8.5,2.6],[s*6.5,2.6]],gold)
          ball(at(2.86),y+2.1,z+s*7.4,.44,1.5,1.5,glint)
        }
        mark(2.74,[[-7.5,-4.7],[7.5,-4.7],[7.5,-.9],[-7.5,-.9]],gold)
        mark(2.86,[[-5.7,-2],[5.7,-2],[5.4,-1.2],[-5.4,-1.2]],glint)
        for(let j of [-3,0,3])mark(2.78,[[j-.56,1.8],[j+.56,1.8],[j+.56,5.5],[j-.56,5.5]],dark)
        mark(2.98,[[0,2.1],[1.4,3.6],[0,5],[-1.4,3.6]],bronze)
      }
    }
  }
  function lantern(x){
    const z=56
    box(x,42,52.1,2.4,10,1.7,iron)
    box(x,48,54.3,1.3,1.1,5.9,iron)
    cyl(x,47.1,z,.8,2,brass,6)
    turn(x,z,44.8,46.7,4,.84,iron,8)
    cyl(x,44.7,z,4.1,1,bronze,8)
    cyl(x,44.1,z,3.7,.6,brass,8)
    cyl(x,41.2,z,2.9,5.4,'#ffba3c',8)
    cyl(x,41.1,z,2.94,3.5,'#fff29c',8)
    for(let i=0;i<4;i++){
      const a=tau*(i+.5)/4
      cyl(x+3*Math.cos(a),41.2,z+3*Math.sin(a),.5,5.8,iron,5)
    }
    cyl(x,38.35,z,3.6,1.1,iron,8)
    cyl(x,37.6,z,2.9,.6,brass,8)
    ball(x,36.9,z,1.2,1,1.2,bronze)
    g.light(x,41.2,z+.75,11,.85)
  }
  function planter(x,z,r){
    cyl(x,.55,z,r*.71,1.1,dark,10)
    turn(x,z,1,6.4,r*.65,r*.94,['#ab503d','#b96442','#bf6c49','#9e4938'],10)
    cyl(x,6.6,z,r,1.5,'#7a3933',10)
    cyl(x,7.6,z,r*1.03,1,'#d27a4b',10)
    cyl(x,8.1,z,r*.88,.52,dark,10)
    for(let i=0;i<8;i++){
      const a=i*tau/8,dx=Math.cos(a),dz=Math.sin(a)
      const u=x+r*.69*dx,v=z+r*.69*dz
      ball(u,9+(i%3)*.47,v,2.6,1.75,2.3,['#54984b','#749c36','#315e42'][i%3])
      beam([u,9,v],[u+2.7*dx,11+i%2,v+2.7*dz],1.35,'#97b43e')
    }
    const roses=tailor?['#fd8393','#ed485d','#ffbbc1']:['#f99439','#fff1b2','#ffc74c']
    for(let i=0;i<5;i++){
      const a=i*tau/5
      const u=x+r*.61*Math.cos(a),v=z+r*.61*Math.sin(a),h=11.6+(i%3)*.65
      for(const [du,dv] of [[0,-1.1],[1.1,0],[0,1.1],[-1.1,0]])
        ball(u+du,h,v+dv,1.16,1.05,1.05,roses[i%3])
      ball(u,h+.92,v,.95,.78,.95,gold)
    }
  }
  function drapery(){
    // Turned dressmaker's form, pleated sea-green skirt and embroidered hem.
    const x=-29,z=59.6
    cyl(x,6.7,z,5.2,1.4,dark)
    cyl(x,7.5,z,4.1,.55,brass)
    cyl(x,12,z,1.2,9,oak)
    const sea=['#227773','#49b6a2','#256d74','#56ad99']
    turn(x,z,10.8,11.7,8.2,8.2,'#23485a',16,.76)
    turn(x,z,11.7,12.65,8.2,7.95,gold,16,.76)
    turn(x,z,12.65,22.7,7.95,4,sea,16,.76)
    turn(x,z,22.7,24.3,4.4,4.3,'#a75a2b',16,.76)
    turn(x,z,24.3,30.3,4,6.1,sea,16,.76)
    turn(x,z,30.3,32.4,6.1,2.6,'#388c81',16,.76)
    for(const s of [-1,1]){
      ball(x+s*6.1,29.5,z,2.75,2.75,3.3,'#55ac99')
      cyl(x+s*6.6,27.55,z,2.1,1.1,cream)
      beam([x+s*3.1,32.2,z+1.75],[x,28.7,z+4.56],1.42,cream)
      beam([x+s*.48,22.9,z+3.55],[x+s*2.8,12.8,z+5.7],.82,brass)
    }
    ball(x,23.55,z+3.24,1.2,1.2,.83,glint)
    cyl(x,33.3,z,2.35,2.5,honey)
    cyl(x,34.75,z,2.7,.8,brass)
    ball(x,36,z,1.6,1.6,1.6,gold)
    // Five cloth bolts in an open stave tub. Exposed cores stay visible above.
    const u=-49
    turn(u,z,6,16,6.3,7.2,[oak,honey,cedar],12)
    for(const h of [7.2,14.6])cyl(u,h,z,h<10?6.75:7.4,1.15,dark,12)
    cyl(u,15.8,z,7.25,.74,honey,12)
    const bolts=[[-3,-2,28,'#287a8e'],[1.9,-2,25,'#bf4f46'],[-2.8,2.6,22,'#efaf46'],[2.3,2.5,23.5,'#985082'],[.1,0,31,cream]]
    for(const [dx,dz,h,color] of bolts){
      const a=u+dx,b=z+dz
      cyl(a,(h+16)/2,b,2.02,h-16,color)
      cyl(a,h+.1,b,1.22,.36,honey)
      cyl(a,h+.31,b,.72,.27,dark)
    }
    // Folded calico tied with a woven ribbon on a low bench.
    for(const a of [-14,-6])for(const b of [56,63])box(a,9.1,b,1.55,6.2,1.5,cedar)
    box(-10,12.5,z,12,1.65,10,oak)
    for(const [i,tint] of ['#93445f',cream,'#e9884a','#449491'].entries())
      box(-10+(i%2)*.6,14.4+i*2,z,10.5-i*.55,1.95,8.3,tint)
    box(-10,17.4,z,1.45,8.24,8.58,brass)
  }
  function joinery(){
    // A wingback chair on the display deck. Both back rails, all four legs,
    // the underslung frame and the crest remain visible when the shop turns.
    const x=-32,z=59
    for(const s of [-1,1]){
      const a=x+s*8
      for(const b of [53.6,64.5]){
        box(a,10,b,2.2,8,2.3,cedar)
        cyl(a,7.2,b,1.8,1.25,honey,8)
        cyl(a,12,b,1.48,1,brass,8)
      }
      box(a,24.1,53.6,2.6,21.1,2.8,oak)
      ball(a,35.3,53.6,1.95,2,1.95,honey)
      box(a,17.6,64,2.25,8.2,2.5,oak)
      box(a,21.4,z,3.3,2.2,14.5,honey)
      box(a,22.55,z,2.7,.55,14.6,brass)
      ball(a,21.3,66.2,1.75,1.55,1.23,oak)
      ball(a,21.4,67.4,.89,.87,.35,gold)
      beam([a,32.8,53.7],[x,36.3,53.7],2.43,honey)
    }
    box(x,23.8,53.5,15,18.9,2.25,cedar)
    box(x,25,55.12,13,14.8,2.4,'#933249')
    ball(x,31.9,55,6.5,2.9,1.5,'#b74148')
    for(const dx of [-3.85,0,3.85])for(const y of [23,28.5])
      ball(x+dx,y,56.43,.68,.68,.4,'#ffbf63')
    box(x,13.9,z,18,2.7,13.8,oak)
    box(x,14.9,z,18.5,.7,14.2,brass)
    box(x,16.2,z+.85,14.2,2.6,12.54,'#882f45')
    ball(x,17.2,z+.85,7.3,1.27,6.17,'#ce4c4b')
    // A small companion table with a book, clasp and oil lamp.
    const u=-10
    cyl(u,6.8,z,4.8,1.6,cedar)
    cyl(u,10.8,z,1.7,7.4,oak)
    cyl(u,13.5,z,2.5,1.3,honey)
    cyl(u,14.9,z,6.65,1.86,cedar,12)
    cyl(u,15.9,z,6.65,.8,honey,12)
    box(u+1.5,17,z+1,6.1,1.2,6.9,cream)
    box(u+1.5,17.8,z+1,6.4,.6,7.2,'#3a6864')
    box(u+1.55,17.08,z+4.5,1.45,1.3,.6,brass)
    cyl(u-3,16.75,z-2.8,2,.95,bronze)
    cyl(u-3,19.7,z-2.8,.57,5.7,brass)
    turn(u-3,z-2.8,21,25,3.45,1.77,'#ffb54d',8)
    cyl(u-3,25,z-2.8,1.83,.55,gold,8)
    g.light(u-3,22.4,z-2.8,8,.48)
    // Sample oak, pine and walnut planks leaning back against the storefront.
    for(const [i,col] of [oak,honey,cedar].entries()){
      const a=-57+i*4.1,top=[36,30,32][i]
      beam([a,7.6,61+i],[a+1,top,54],3.95,col)
      beam([a-1,8,63.2+i],[a,top-1,56.1],.44,dark)
    }
    box(-52.8,11.7,63,14,2,3,dark)
    for(const u of [-57,-49])ball(u,11.8,64.7,.66,.66,.37,brass)
  }
  const start=g.faces.length
  sign()
  for(const face of g.faces.slice(start)){
    face[0]=face[0].map(([x,y,z])=>[z+18,y+1,x+21]);const [x,y,z]=face[2];face[2]=[z,y,x]
  }
  for(const x of [10,49])lantern(x)
  planter(59,61,6.8)
  planter(-64,71,5.5)
  if(tailor)drapery()
  else joinery()
}

// An addressable timber frame on a masonry plinth. No image used by any part.
function shopStructure(g,t,mode){
 const {box:B,beam:L,ball,cyl,poly,join,light,part,group}=g
 let seed=t?313:713
 function R(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
 const pick=a=>a[Math.floor(R()*a.length)]
 const ink='#432737',deep='#59303a',teak='#753938',brown='#8f493b',oak='#a95d3f',cedar='#bf7447',edge='#e59b5e',gilt='#dfa54c',bright='#ffcb61',gold='#ffeb9a'
 const stone=['#8c7380','#96808a','#866e78','#a08c8a','#826e7c'],wall=t?['#e4b389','#deb38a','#e9c499','#dca67e']:['#ab674a','#ae6b49','#b8744f','#a66046'],wood=[teak,brown,'#98523b','#8b4436','#924833']
 const accent=t?'#9b3453':'#265556',paint=t?'#c45167':'#447767',cloth=t?'#ec7a83':'#92ab6b',cream='#f9d99e'
 const face=(side,x,y,z,w,h,d,c)=>side%2?B((side===1?1:-1)*z,y,x,d,h,w,c):B(x,y,(side===0?1:-1)*z,w,h,d,c)
 const P=(s,x,y,z)=>s%2?[(s===1?1:-1)*z,y,x]:[x,y,(s? -1:1)*z]
 const rail=(s,a,b,z,d,col)=>L(P(s,...a,z),P(s,...b,z),d,col)
 function plank(s,x,y,z,w,h,d,c){
   face(s,x,y,z,w,h,d,c)
   if(w>h) face(s,x,y+h*.37,z+d*.505,w,.62,.2,cedar)
   else face(s,x-w*.31,y,z+d*.505,.74,h,.22,oak)
 }
 group('deck')
 B(0,2.7,0,137,6.3,101,ink)
 for(let i=0;i<4;i++){
   const w=i%2?50:69,r=i%2?69:51
   for(let j=0;j<2;j++){
     for(let k=-w;k<w;){let d=Math.min(w-k,8+Math.floor(R()*10))
       face(i,k+d*.5,1.65+3*j,r,d-.4,2.8,3,pick(stone))
       face(i,k+d*.5,2.8+3*j,r+1.55,d-.8,.45,.25,'#c5a282');k+=d
     }
   }
 }
 B(0,6,0,137,2,101,teak)
 for(let i=0;i<16;i++)B(-64+i*8.5,6.87,0,8.22,1.2,99,pick(wood))
 for(let i=0;i<3;i++){
   const z=55.4+i*5.1
   B(29,3.15-i,z,39+i*2.4,6.2-2*i,5.45,deep)
   for(let j=-1;j<=1;j++){
     let d=13+i*.8
     B(29+d*j,5.7-i*2,z,d-.3,1.86,5.35,pick(stone))
     B(29+d*j,6.44-i*2,z+2.67,d-.3,.6,.38,'#d7b594')
   }
 }
 for(let i=0;i<9;i++)B(-58+i*7.1,4.65,59,6.88,2.7,18,pick(wood))
 B(-30,2.1,67,65,4.3,2.5,teak);B(-30,4.44,67.6,65,1,2.6,cedar)
 for(const x of [-60,-32,0]){B(x,2.85,67,5,5.7,4.8,brown);B(x,5.8,67,5.2,1,5.2,edge)}
 group('frame')
 for(let i=0;i<4;i++){
   const back=i===2||i===3,w=i%2?50:68,r=i%2?66:48
   if(mode==='open'&&!back)continue
   // Framing and narrow boarding, with a real door opening at the front
   for(let a=-w;a<w;a+=4){
     let min=i===0&&a>=12&&a<44?48:7
     face(i,a+2,(64+min)/2,r,4,64-min,3.5,brown)
     face(i,a+2,(64+min)/2,r+1.3,3.73,64-min,1.85,pick(wall))
     if(R()>.3)face(i,a+1.1,min+R()*(58-min)+3,r+2.25,.4,3+R()*5,.25,t?'#c79274':'#864735')
   }
   for(const h of [9,51,63]){
     const lo=i===0&&h===9
     if(lo){plank(i,-28,h,r+2,79,4.2,4.4,teak);plank(i,56,h,r+2,22,4.2,4.4,teak)}
     else plank(i,0,h,r+2,w*2+5,h===51?3.2:5,5.2,teak)
   }
   const pts=i%2?[-47,-16,16,47]:i===0?[-66,-32,8,49,66]:[-66,-33,0,33,66]
   for(let j=0;j<pts.length;j++){
     const a=pts[j]
     plank(i,a,35,r+2.5,4,58,4.5,deep)
     for(let y of [12,47,59])face(i,a,y,r+3,5.4,2.5,5,oak)
     for(let y of [13,48,60])face(i,a,y,r+3,5.55,.65,5.3,edge)
     if(j>0){
       let mid=(a+pts[j-1])/2
       for(let s of [-1,1])rail(i,[mid,51],[mid+s*Math.min(9,a-mid-1),62],r+2.3,2.3,brown)
     }
   }
   for(const x of [-w+3,w-3])for(let h of [9,14]){
    face(i,x,h,r+3.2,7,4.4,6,pick(stone));face(i,x,h+1.8,r+6.2,7,.6,.5,'#c5a486')
   }
 }
 function window(s,x,y,r,w,h,lit=true,shut=false){
   const b=(i,j,z,u,v,d,c)=>face(s,x+i,y+j,r+z,u,v,d,c)
   b(0,0,1.4,w+5,h+5,4,ink);b(0,0,2.9,w+3,h+3,3,oak);b(0,0,4,w,h,2,deep)
   const fill=lit?['#f49439','#ffcc5c','#f8b452','#ffdb78']:['#4a8083','#63a0a1','#b0d0c6','#589497']
   for(let u of [-1,1])for(let j of [-1,1]){
     const i=u*w/4,k=j*h/4
     b(i,k,5.04,w/2-1.52,h/2-1.6,.55,pick(fill))
     b(i,k+h/5-1,5.37,w/2-1.8,.8,.2,lit?gold:'#a8d3d3')
   }
   b(0,-h/2-2.55,3.4,w+8,2.8,7,brown);b(0,-h/2-1.14,4,w+8,.79,6.4,edge)
   b(0,h/2+2.4,3,w+6,2.3,6,brown);b(0,h/2+3.65,3,w+6,.61,6,cedar)
   for(let j of [-1,1]){
     b(j*(w/2+1),0,4.45,1.68,h+3,1.6,brown)
     if(shut){b(j*(w/2+4.6),0,3,4,h,2.4,accent);for(const v of [-1,1])b(j*(w/2+4.6),v*h*.34,4.1,4,1.8,2,paint)}
   }
   if(lit)light(...P(s,x,y,r+7),17,.54)
 }
 for(let s=1;s<=3;s++){
   if(mode==='open'&&s===1)continue
   for(const x of s%2?[-32,0,32]:[-49,-16,16,49]){
     if(!t&&s===1&&x===32)continue
     window(s,x,32,s%2?68:50,s%2?14:16,19,s!==3||x>0,true)
   }
 }
 if(mode==='open')return
 group('front')
 for(const x of [-49,-13])window(0,x,30,50,22,23,true)
 // A framed, inset door with glazing, treads and strap hinges
 part('Door',29,49,31,4,0,'entry',()=>{
  B(29,27.5,49,32,42,4,ink)
  for(let j=0;j<8;j++)B(16.75+3.5*j,27,51.1,3.15,39,1.8,t?(j%2?'#276361':'#285454'):pick(wood))
  for(const x of [13,45]){
    plank(0,x,28,51,4,43,5,teak)
    for(const h of [9,44])B(x,h,52,5.7,3.5,6,cedar)
    for(const y of [15,30])B(x<29?18:40,y,52,6.9,1.64,1.5,deep)
  }
  B(29,47.5,51.4,35,3.6,5.2,oak)
  for(const x of [22.2,35.8]){
    B(x,38,52,11.4,10.8,1.75,deep)
    for(const k of [-1,1]){
      B(x+k*2.31,38,52.9,3.76,8.73,1,'#ffc752')
      B(x+k*2.31,40,53.51,3.2,1,.39,gold)
    }
    B(x,37.7,53.8,10,.74,.62,teak)
    B(x,19.5,52,11.2,20,1.2,deep)
    B(x,19.6,52.7,9.28,18,.8,t?'#27706a':brown)
  }
  for(const i of [-1,1]){B(29+i*2.75,23,53.34,2.2,5.8,1.4,deep);ball(29+i*2.75,24,54.3,1.23,1.36,1.23,bright)}
 })
 // Striped fabric canopy, with dimensional scalloped trim
 part('Canopy',-30,60,72,20,0,'shade',()=>{
   if(t)for(let i=0;i<11;i++){
     const x=-66+i*6.48,c=i%2?cream:paint
     const f=[[x,52.5,50],[x+6.5,52.5,50],[x+6.5,45,70],[x,45,70]]
     join(f,f.map(([a,b,c])=>[a,b-1.5,c]),c)
     B(x+3.24,43.5,70,6.52,3.6,1.2,c)
     B(x+3.24,41.6,70,5.28,1.89,1.3,c)
     B(x+3.24,40.7,70,3.6,.8,1.2,edge)
     L([x,52.79,50],[x,45.2,70],.48,i%2?'#ffe5a8':cloth)
   }
   if(!t){
     for(let j=0;j<12;j++){
       const x=-65+6*j
       L([x,55,50],[x,49,72],5.9,pick([brown,oak,'#955339']))
       B(x,48,72,5.77,4,1.6,teak)
     }
     B(-32,48,73.4,75,4.5,2.3,deep);B(-32,49,74.5,76,.93,1.4,edge)
     for(let x of [-64,0]){
       B(x,26.7,68,3.5,43,3.5,brown);B(x,7,68,5.7,4.6,5.7,deep)
       for(let y of [10,44])B(x,y,68,5,2.4,5,cedar)
       L([x,37,68],[x+(x<0?10:-10),47,68],2.6,teak)
     }
     for(let j=0;j<6;j++)B(-61+j*11.4,46,74.74,1.4,1.6,.84,gilt)
   }
   B(-30.5,52,51,74,1.8,4,brown)
   for(let x of [-64,3])L([x,34,51],[x,44,69],1.9,teak)
 })
 // Upper floor joists and decking stop at the stairwell. The rear landing is
 // open on the west side so the player can leave the final stair at z = -36.
 group('upper')
 const sill=67,eaves=t?116:114
 part('Bedroom floor',0,0,136,100,0,'floor',()=>{
   function planks(x0,x1,z0,z1){
     const w=x1-x0,d=z1-z0,count=Math.ceil(w/8),step=w/count
     B((x1+x0)*.5,sill-2.2,(z1+z0)*.5,w,1.6,d,deep)
     for(let i=0;i<count;i++){
       const x=x0+(i+.5)*step
       B(x,sill-.7,(z0+z1)*.5,step-.18,1.4,d,pick(wood))
       for(let z=z0+8+(i%3)*14;z<z1;z+=45){
         B(x,sill-.25,z,step-.18,.55,.34,teak)
       }
     }
   }
   planks(-68,43,-50,50)
   planks(43,63,-50,-43)
   planks(43,63,10,50)
   planks(63,68,-50,50)
   for(let z of [-25,-8,9])B(41.5,74,z,2.4,14,2.4,teak)
   for(let y of [71,79.5])B(41.5,y,-8,2.25,1.8,36,brown)
 })
 // Upper wall faces share the lower timber grid, with vertical plaster bays
 // for the dressmaker and horizontal oak cladding on the joiner's loft.
 for(let s=0;s<4;s++){
   const r=s%2?66:48,w=s%2?50:68
   const posts=s%2?[-48,-18,18,48]:[-66,-29,29,66]
   const mid=(sill+eaves)*.5,h=eaves-sill
   face(s,0,mid,r,w*2,h,4,teak)
   if(t){
     for(let i=-w;i<w;i+=4)face(s,i+2,mid,r+2.2,3.92,h,1,pick(['#d9a17d','#efc599','#edc192','#e6b588']))
   }else{
     for(let y=sill+2.5;y<eaves;y+=5){
       face(s,0,y,r+2.2,w*2,4.78,1,pick(['#984e38','#aa6241','#9e5639','#a45b3d']))
       face(s,0,y+2.13,r+2.71,w*2,.5,.2,'#bd7145')
     }
   }
   for(let y of [sill+1,eaves-1.5]){
     plank(s,0,y,r+3,w*2+5,4.8,5.5,deep)
     face(s,0,y+1,r+6,w*2+5,1.6,1.3,oak)
   }
   face(s,0,64,r+4,w*2+6,2,6,brown)
   face(s,0,65,r+6.6,w*2+6,1,1.4,cedar)
   for(let x of posts){
     plank(s,x,mid,r+3,4.4,h,5.5,deep)
     for(let y of [sill+4,eaves-4]){
       face(s,x,y,r+3,6,3,7,brown)
       face(s,x,y+1.26,r+3,6.6,.55,7.6,cedar)
     }
     for(let dx of [-1,1]){
       if(Math.abs(x+dx*10)>w)continue
       rail(s,[x,eaves-11],[x+dx*10,eaves-2],r+3,2.6,teak)
       rail(s,[x,sill+12],[x+dx*9,sill+3],r+2.9,2.6,teak)
     }
   }
   for(let x of posts.slice(0,-1)){
     const i=posts.indexOf(x),u=(x+posts[i+1])*.5
     if(i===1&&(s===0||(!t&&s===1)))continue
     const lit=(s===0||s===1||s===2&&i===1)
     window(s,u,91,r+2.4,i===1&&s%2===0?22:14.5,t?21:18,lit,i!==1)
   }
 }
 // Tall paired glazed doors open to a projecting loggia. Handrail plinths
 // land on the projecting joists, independent from the downstairs awning.
 part('Loft gallery',0,60,54,16,0,'balcony',()=>{
   const x1=t?25:24,z1=t?69:64,depth=z1-50,zm=(50+z1)*.5
   B(0,86,52,41,40,3,ink)
   for(let x of [-20,0,20]){
     B(x,86,54.5,2.5,41,3.7,teak)
     B(x-.7,86,56.4,.52,40,.2,cedar)
   }
   B(0,106,54,46,3.8,6,teak)
   B(0,107.5,54,48,.8,7,cedar)
   for(let x of [-10,10]){
     B(x,86,54,17.5,37,2,accent)
     const colors=t?['#ffbe58','#ffe08d','#ffc960']:['#74a2a0','#87adaa','#adccba']
     for(let j of [-1,1])for(let y of [85,92,99]){
       const a=x+j*3.84
       B(a,y,55.29,6.83,6.16,1,pick(colors))
       B(a,y+2.2,55.87,6.83,.64,.24,t?gold:'#deede1')
     }
     for(let j of [-1,1])B(x+7*j,92,56.34,1.53,22,.7,t?paint:cedar)
     B(x,76,55.8,13,8,1,paint)
     B(x,76,56.36,11,6,.42,accent)
     ball(x*.32,83,56.37,.9,1.45,.86,gilt)
   }
   if(t)light(0,91,57,19,.57)
   B(0,66.35,zm,2*x1+4,2.6,depth,deep)
   for(let x=-x1;x<x1;x+=4)B(x+1.75,67.86,zm,3.8,.79,depth,oak)
   for(let x of [-x1,0,x1]){
     B(x,64.75,zm,3.1,3,depth+3,brown)
     L([x,57,52],[x,64,z1-1],2.7,teak)
     B(x,74.25,z1,3.4,16,3.4,deep)
     B(x,82.25,z1,4,1.7,4,cedar)
     ball(x,83.7,z1,1.5,1.55,1.5,gilt)
   }
   for(let y of [69.65,80.6]){
     B(0,y,z1,2*x1+4,2.2,2.5,teak)
     B(0,y+.97,z1,2*x1+4,.68,2.7,cedar)
     for(let x of [-x1,x1]){
       B(x,y,zm,2.5,2.22,depth,teak)
       B(x,y+.97,zm,2.7,.68,depth,cedar)
       L([x,70,52],[x,80,z1],1.5,brown)
       L([x,80,52],[x,70,z1],1.5,brown)
     }
   }
   for(let s of [-1,1])for(let j=0;j<4;j++){
     const x=s*(j+.5)*x1/4
     B(x,75,z1,1.5,10,1.6,brown)
     B(x,75,z1,2.3,2.7,2.3,t?gilt:paint)
   }
   if(t){
     for(let i of [-1,1]){
       const x=13*i,z=z1+1
       B(x,78.75,z,17,4,5.5,teak)
       B(x,80.42,z,17.7,1.35,6.3,cedar)
       for(let j=-7;j<=7;j+=1.8)leaf(x+j,81+R()*2,z+1.1)
       for(let j of [-5.3,-.5,4.8])flower(x+j,82+R()*2,z+2,R()>.65)
     }
   }else{
     const z=z1+1.2
     B(0,75.6,z,14,13,1,deep)
     B(0,75.6,z+.6,12,11.7,.8,accent)
     for(let s of [-1,1]){
       L([0,80.55,z+1],[4.77*s,75.6,z+1],1.13,gilt)
       L([0,70.65,z+1],[4.77*s,75.6,z+1],1.13,gilt)
     }
     B(0,75.6,z+1.3,2,2,1,bright)
   }
 })
 if(!t){
   // Chamfered bay with tall glazing, slatted shutters and a copper cap.
   part('Joiner bay',74,0,15,32,0,'bay',()=>{
     for(let z of [-11,11])L([69,68,z],[81,79,z],3.2,teak)
     B(76,78,0,16,4,37,deep)
     B(76,79.68,0,17,1.2,38,cedar)
     B(75,91,0,13,24,33,brown)
     window(1,0,91,80,21,16,true,true)
     for(let s of [-1,1]){
       B(75.7,91,16.71*s,9,15,1,ink)
       for(let y of [87.5,94.5])B(75.7,y,17.42*s,7,6.2,.61,'#eca242')
       B(75.7,91,17.74*s,1.12,14,.53,brown)
     }
     for(let j=0;j<4;j++){
       const x=84-j*4.4,y=103+j*1.73
       B(x,y,0,4.81,2.71,41-j*1.7,accent)
       B(x+.3,y+.68,0,4.69,1.28,41-j*1.7,paint)
     }
     B(86,102,0,2.5,1.83,41,teak)
     B(86,102.94,0,2.5,.75,41,cedar)
   })
 }
 // Curved, lapped rows of shingles. Each strip has a fascia and two bevels.
 const colours=t?['#a33a54','#a4394a','#95344b','#b0455b','#a93a52','#913249','#ac4153']:['#306069','#376770','#3a6d72','#376b68','#38616e','#2c5766','#375965']
 const ridge=t?'#80314a':'#294953',reflection=t?'#d5686a':'#5c9190'
 group('roof')
 function roof(x0,z0,H,A,D,fall,swap=false,small=false){
  const U=(x,y,z)=>swap?[x0+z,y,z0+x]:[x0+x,y,z0+z]
  const q=(x,y,z,w,h,d,c)=>swap?B(x0+z,y,z0+x,d,h,w,c):B(x0+x,y,z0+z,w,h,d,c)
  const f=(a,b,t,c)=>L(U(...a),U(...b),t,c)
  const span=A*.5,depth=D*.5
  const under=(x,z)=>H-fall*Math.abs(x)/span+2.1*(x/span)**4
  const V=(x,y,z)=>U(x,under(x,z)+y,z)
  // Pitched timber wall on the gable. Infill between the rafters.
  for(const j of [-1,1]){
   let z=j*(depth-8.5)
   const e=H-fall-2
   poly([U(-span+3,e-2,z),U(span-3,e-2,z),U(0,H-1,z)],brown)
   for(let x=-span+9;x<span-6;x+=4){
    const h=Math.max(.2,under(x,z)-e-2)
    q(x,e+h/2,z,3.77,h,3,pick(wall))
   }
   q(0,e+1,z,2*span-10,4,4.5,teak)
   for(let x of [-.63,-.32,0,.32,.63]){
     const h=under(x*span,z)-e
     q(x*span,e+h/2,z,3.5,h,4.2,deep)
     q(x*span-1,e+h/2,z+2.25*j,.6,h,.5,oak)
   }
   for(let k of [1,-1])f([k*(span-7),e+2,z+2*j],[0,H-4,z+2*j],2.9,teak)
  }
  for(const i of [-1,1]){
   const N=Math.ceil(span/(small?5:6.6)),step=span/N
   for(let a=0;a<N;a++){
     const start=i*a*step,end=i*(a+1)*step
     const panel=[V(start,-.88,-depth),V(start,-.88,depth),V(end,-.88,depth),V(end,-.88,-depth)]
     join(panel,panel.map(([x,y,z])=>[x,y-3.15,z]),ink)
     let z=-depth
     while(z<depth-.04){
       let wz=Math.min(depth-z,z===-depth&&a%2?4:small?6:8)
       const z2=z+wz-.28
       let c=pick(colours)
       if(!t&&a<=2&&R()>.68)c=pick(['#626e48','#637344','#70804b'])
       let v1=V(start,.18,z),v2=V(start,.18,z2),v3=V(end,1.43,z2),v4=V(end,1.43,z)
       const Q=[v1,v2,v3,v4]
       join(Q,Q.map(([x,y,z])=>[x,y-1.5,z]),ridge)
       poly(Q.map(([x,y,z])=>[x,y+.03,z]),c)
       poly([V(end-i*.75,1.45,z+.28),V(end-i*.75,1.45,z2-.24),V(end,1.5,z2-.36),V(end,1.5,z+.27)],R()>.57?reflection:c)
       z+=wz
     }
   }
   q(i*span,H-fall-1,0,4.4,4.5,D+2,teak)
   q(i*(span+2),H-fall-.66,0,1.15,1.1,D+2,cedar)
   for(let j of [-1,1]){
    const z=j*depth
    for(let m=0;m<3;m++){
     const a=m*span*i/3,b=(m+1)*span*i/3
     L(V(a,-.9,z),V(b,-.9,z),4.5,brown)
     L(V(a,1.43,z+1.2*j),V(b,1.43,z+1.2*j),1.16,cedar)
     L(V(a,-2.42,z+2.31*j),V(b,-2.42,z+2.31*j),.8,ink)
    }
    q(i*span,H-fall+.33,z,5.6,5.6,4.8,brown)
    q(i*span,H-fall+3.13,z,5.65,.88,5,cedar)
   }
  }
  q(0,H,0,5,5,D+5,deep)
  for(let a=-depth-2;a<depth+1;a+=8){
    const d=Math.min(7.5,depth+2-a)
    q(0,H+2,a+d/2,6.4,3.8,d,brown);q(0,H+3.94,a+d/2,4.6,.84,d,cedar)
  }
  for(const j of [-1,1]){
   q(0,H,j*(depth+1),7,7,4,brown);q(0,H+3.3,j*(depth+1),7.2,1.8,4.6,edge)
   q(0,H,j*(depth+3),3.5,3.5,.6,gilt)
  }
 }
 function oculus(s,x,y,z,r){
    function ring(R,col,bias){
      const pts=Array.from({length:16},(_,i)=>P(s,x+R*Math.cos(i*tau/16),y+R*Math.sin(i*tau/16),z+bias))
      poly(pts,col)
    }
    ring(r+2,ink,0);ring(r+1,brown,1);ring(r,cedar,1.25);ring(r-1,deep,1.6);ring(r-1.89,bright,2)
    for(let j=0;j<4;j++){
     const u=(r-1.31)*Math.cos(j*tau/8),v=(r-1.31)*Math.sin(j*tau/8)
     rail(s,[x-u,y-v],[x+u,y+v],z+2.4,.91,teak)
    }
    ring(r*.28,gold,3.2)
    light(...P(s,x,y,z+3),18,.62)
 }
 function chimney(x,z,y){
  B(x,y-14,z,14,30,12,deep)
  for(let k=0;k<6;k++){
    B(x,y-k*4,z,15,3.63,13,pick(stone))
    B(x+(k%2?2:-2),y-k*4,z+6.51,.72,3.64,.25,ink)
    B(x+7.52,y-k*4,z+(k%2?2:-2),.23,3.64,.8,deep)
  }
  B(x,y+2,z,18,2.5,15,deep);B(x,y+4,z,18,3,16,'#af9492');B(x,y+5.7,z,12,.75,10,ink)
  for(const i of [-1,1]){
    B(x+i*8,y+6,z,3,1.6,16,'#c8a9a2')
    B(x,y+6,z+i*7,13,1.6,3,'#bfa09b')
  }
 }
 if(t){
   // High front gable crossed by a glazed side dormer
   roof(0,0,157,152,116,41)
   oculus(0,0,132,52,10)
   roof(55,-8,145,44,52,21,true,true)
   window(1,-8,129,73,13,11)
   chimney(-41,-24,160)
 }else{
   // Long workshop ridge, with a projecting pediment over the entry
   roof(0,0,146,116,153,32,true)
   roof(28,37,139,61,53,24,false,true)
   oculus(0,28,124,57,6.5)
   window(1,0,125,70,19,11,true,true)
   chimney(32,-24,158)
 }
 // Sill gardens and climbing vines are independent from the wall planks.
 group('details')
 function flower(x,y,z,light){
   for(let i=0;i<5;i++){
     const a=i*tau/5
     ball(x+1.16*Math.cos(a),y+1.0*Math.sin(a),z,.91,.83,.89,light?'#ffe7b5':i%2?'#db4962':'#f27377')
   }
   ball(x+.53,y+.38,z+.42,.96,.93,.84,'#ffb936')
 }
 function leaf(x,y,z){
   ball(x,y,z,1.8+R(),1.4+R(),1.68,pick(['#3b5731','#415d34','#596d31','#587030','#8e9a37']))
   if(R()>.3)ball(x+.8,y+1.2,z+.42,1,.94,.76,'#9fa935')
 }
 for(const Z of (t?[0,32]:[-32])){
   const x=76
   B(x,15,Z,8.6,6.4,22,teak);B(x,16,Z,9,3.2,23,oak)
   for(let k of [-9,-3,3,9])B(x,15,Z+k,9.6,7,1.4,deep)
   B(x,18.5,Z,10.6,1,24,cedar)
   for(let j=0;j<18;j++)leaf(x-1+4*R(),19+2*R(),Z-10+20*R())
   for(let j of [-7,-3,2,6])flower(x+1,21+R()*2,Z+j,R()>.6)
 }
 if(t){
   group('roof')
   for(const s of [-1,1])for(let j=0;j<25;j++){
     let x=s*(14+j*.98),y=140-j*.85+(R()-.5)*5
     if(j>18)y-=2.1*(j-18)
     leaf(x,y,54);leaf(x,y+2,55);if(j%7===1)flower(x,y,56,true)
   }
 }else{
   // Workshop expansion: a sheltered stack of oak logs, not a window texture.
   for(let n=0;n<3;n++)for(let j=0;j<4-n;j++){
     const x=74+n*4+j*7,y=3.55+6.2*n
     L([x,y,14],[x,y,43],6.6,teak)
     for(const [r,col] of [[3.36,deep],[2.69,cedar],[1.48,oak],[.73,edge]]){
       poly(Array.from({length:10},(_,i)=>[x+Math.cos(tau*i/10)*r,y+Math.sin(tau*i/10)*r,44-.07*r]),col)
     }
   }
   for(const z of [12,44]){
     B(90,15,z,3,30,3,teak)
     L([70,37,z],[91,29,z],3,oak)
   }
   for(let j=0;j<5;j++)L([70,38,13+j*7],[93,29,13+j*7],6.7,pick(wood))
 }
}


// A room has a much larger usable footprint than the cutaway in the plaza
// archive. Build its stock at the original scale, using the model kit's part
// pivots so lamps, nested details and walk blockers move together.
function fittedHall(g,anchors,draw){
  const fit=modelKit(Object.fromEntries(Object.entries(anchors).map(
    ([name,[x,z,turn=0,hide=false]])=>[name,{x,z,turn,hide}])))
  fit.rotateRoom=g.rotateRoom
  fit.hall=true
  fit.group('inside')
  draw(fit)
  for(const face of fit.faces)g.faces.push(face)
  g.parts.push(...fit.parts)
  g.lights.push(...fit.lights)
}

// A flat woven border leaves even the narrow side aisles walkable.
function hallMat(g,name,x,z,w,d,base,trim,edge='#522136'){
  g.part(name,x,z,w,d,0,'rug',()=>{
    const {box,beam}=g
    box(x,.2,z,w,.39,d,edge)
    box(x,.41,z,w-1.24,.11,d-1.24,trim)
    box(x,.48,z,w-2.43,.1,d-2.43,base)
    for(const a of [-1,1]){
      box(x+a*(w/2-2.23),.55,z,.36,.08,d-3.96,trim)
      box(x,.55,z+a*(d/2-2.23),w-3.96,.08,.36,trim)
      for(const b of [-1,1]){
        const u=x+a*(w/2-5),v=z+b*(d/2-5)
        for(const s of [-1,1])for(const t of [-1,1])
          beam([u+s*2.8,.62,v],[u,.62,v+2.8*t],.42,trim)
      }
    }
  })
}

function shopInsideSpacious(g,tailor){
  const walls=shopWalls(g)
  const anchors={
    'Rose garden carpet':[28,42],'Sprout carpet':[28,44],
    'Shears banner':[-39,-106],'Joiner’s banner':[-39,-106],
    'Brass lamp west':[-109,-104],'Brass lamp east':[53,-104],
    'Brass lamp south':[-150,82],'Trailing ivy':[-150,-83],
    'Fabric dresser':[-145,-54],'Maple dresser':[-145,-54],
    'Silk and thread shelf':[27,-105],'Garnet dress':[0,45],
    'Peacock dress':[56,45],'Brass clothes rail':[-143,-9],
    'Seamstress table':[-92,45],'Gold fitting mirror':[69,-62],
    'Velvet fitting booth':[96,-81],'Joiner’s tools':[28,-105]
  }
  // Named catalogue pieces share the same pivot convention as custom props.
  const stock=tailor?[
    [13,-52,40,-111,47],[9,-36,16,-92,32],[14,52,24,81,-48],[16,60,16,115,-82]
  ]:[
    [18,31,-21,98,-95],[20,-60,8,-146,60],[21,-56,28,-120,47],
    [24,-40,24,81,30],[7,8,-36,29,-95],[11,28,-40,53,-97],
    [27,54,32,125,81],[16,60,23,137,82],[30,36,-40,-60,-105]
  ]
  for(const [id,u,v,x,z] of stock)anchors[specs[id-1][0]+' '+u+' '+v]=[x,z,0,specs[id-1][3]==='wall'&&!walls.back]
  fittedHall(g,anchors,fit=>shopInside(fit,tailor))
  const {box:B,beam:L,ball:O,cyl:C}=g
  const oak='#965039',pine='#d2884d',brass='#d79142',gold='#ffd685',ink='#442134'
  const teal='#24625f',wine='#882e46',red='#bd3d50',cream='#ffe0a2'
  const silk=[teal,red,cream,'#725494','#68ab79',wine]
  const part=(key,x,z,w,d,fn)=>g.part(key,x,z,w,d,0,'floor',()=>fn(x,z))
  function collection(items){for(const item of items)g.item(...item)}
  function sampleTable(name,x,z,paint){
    part(name,x,z,36,14,(x,z)=>{
      for(const a of [-1,1])for(const b of [-1,1]){
        B(x+15*a,5,z+5*b,2.2,10,2.2,oak)
        B(x+15*a,1,z+5*b,2.6,1.5,2.65,brass)
      }
      B(x,10,z,36,2,14,ink);B(x,11,z,36.4,1.3,14.3,pine)
      B(x,11.82,z,32,.47,12.5,tailor?wine:teal)
      for(const s of [-1,1])B(x+15*s,12.09,z,.42,.18,12.48,gold)
      paint(x,12.11,z)
    })
  }
  hallMat(g,'Entry weave',28,88,22,31,tailor?wine:teal,brass)
  if(walls.back)collection([[44,-137,-104],[44,-18,-104],[44,112,-104]])
  if(walls.left)collection([[44,-150,24,3],[44,-150,-27,3]])
  for(const [x,z] of [[-137,-104],[-18,-104],[112,-104],[-150,24],[-150,-27]]){
    if(x===-150?walls.left:walls.back)g.light(x,37,z,26,.76)
  }
  if(tailor){
    // Weaver's bay. Threads turn over the upper roll to become a patterned
    // length of cloth below the heddle. The shuttle rests in the open shed.
    hallMat(g,'Loom carpet',-80,-63,64,42,'#5f3756','#e7a45c')
    part('Rosewood loom',-80,-69,36,19,(x,z)=>{
      for(const a of [-1,1]){
        const u=x+16*a
        B(u,1.9,z,3,3,19,oak);B(u,17,z-4,2.8,34,2.8,oak)
        B(u,17,z-2.6,1.6,32,.32,pine)
        L([u,1,z+8],[u,19,z-4],2.1,oak)
        O(u,34,z-4,1.8,1.7,1.8,brass)
      }
      for(const [y,v] of [[31,-4],[14,2],[7,7]]){
        B(x,y,z+v,36,2.1,2.4,pine)
        for(const a of [-1,1])B(x+17.4*a,y,z+v,1.25,2.8,2.92,brass)
      }
      for(let i=0;i<21;i++){
        const u=x+(i-10)*1.3
        L([u,31,z-3],[u,14,z+2],.43,i%4?cream:gold)
        L([u,14,z+2],[u,7,z+8],1.34,(i%5===0?cream:i%2?red:wine))
        B(u,5,z+8,1.28,4,.5,i%5===0?gold:wine)
      }
      L([x-8,15,z+4],[x+1,16,z+4],1.3,teal)
    })
    part('Dyers’ bolts',-42,-96,42,13,(x,z)=>{
      B(x,1,z,42,2,13,oak)
      for(const a of [-1,1])B(x+a*20,5,z,2,10,13,pine)
      for(let i=0;i<7;i++){
        const u=x+5.29*(i-3),h=12+3*(i%3)
        C(u,2+h/2,z,2.56,h,silk[i%6],10)
        for(const y of [4,h])C(u,y,z,2.61,.77,gold,10)
        C(u,h+2.4,z,1.37,1.06,pine,8);C(u,h+3,z,.68,.3,ink,8)
      }
      B(x,5.2,z+5,42,1.4,1.3,brass)
    })
    // Front showpieces frame the aisle. Hats have their own stands so the
    // view from the entrance stays open below the eye line of the dresses.
    sampleTable('Hat salon',100,36,(x,y,z)=>{
      for(let i=-1;i<=1;i++){
        const u=x+10*i,v=z+Math.abs(i),h=y+(i===0?10:6)
        C(u,y+.6,v,2.78,1.17,oak,10);C(u,(y+h)/2,v,.69,h-y,brass,8)
        C(u,h,v,4.81,.82,silk[i+2],14);C(u,h+1.97,v,3.12,3.15,silk[i+2],12)
        C(u,h+1,v,3.21,.73,gold,12)
        L([u+2,h+.8,v+1],[u+4.1,h+6,v+2],1.22,i?cream:teal)
      }
    })
    sampleTable('Ribbon showcase',-49,51,(x,y,z)=>{
      for(let i=0;i<6;i++){
        const u=x+(i-2.5)*4.6,v=z+i%2*4-2
        C(u,y+2,v,1.94,4,silk[i],9)
        for(const h of [.1,4.1])C(u,y+h,v,2.24,.57,pine,10)
        B(u,y+.15,v+3,.92,.14,3.6,silk[i])
      }
    })
    hallMat(g,'Fitting carpet',85,-66,60,62,wine,'#eca069')
    collection([[34,60,-97],[22,101,-53],[27,100,-38],[48,26,-98],
      [19,-115,-96],[9,-115,-86],[16,-143,-93],[51,-106,77],
      [23,-104,92,2],[50,-143,25,3],[27,-146,47,3],[34,-142,72,3],
      [46,-143,97],[21,91,80,2],[21,116,80,2],
      [49,103,80],[46,135,75],[50,141,34,1],[16,141,17]])
    g.part('Sewing patterns',-106,77,32,16,0,'accent',()=>{
      for(const [u,v,h,c] of [[-8,1,13.26,wine],[-6,0,13.73,cream],[6,-2,13.3,teal]]){
        B(-106+u,h,77+v,10.61,.44,8.12,c)
        for(const s of [-1,1])B(-106+u+4.32*s,h+.26,77+v,.43,.14,8.13,brass)
      }
      for(let i=0;i<6;i++)B(-116+i*1.36,14,77,.74,.12,.33,wine)
      for(let i=0;i<3;i++)C(-104+i*3,14.77,81,1.26,3.48,silk[i],9)
    })
    if(walls.left)g.item(62,-151,0,3)
    if(walls.back)g.item(52,-130,-105)
    hallMat(g,'Hat salon mat',103,77,55,31,'#6c3853',brass)
  }else{
    // Three furnished samples: a dining suite, a reading group and a
    // working kitchen. The workshop behind the till keeps a clear aisle.
    hallMat(g,'Dining weave',81,30,52,60,'#204b48',brass)
    hallMat(g,'Library weave',-104,48,67,47,'#722f41',brass)
    hallMat(g,'Craft weave',-67,-64,65,49,'#734336','#f2be72')
    collection([[23,66,23,3],[23,66,37,3],[23,96,23,1],[23,96,37,1],
      [50,136,33,1],[46,136,12],[34,81,82,2],[49,57,83],[16,105,83],
      [49,-106,47],[21,-92,47,1],[22,-116,60],[46,-140,81],[27,-118,86],
      [19,-71,-68],[23,-71,-55,2],[48,-39,-96],[20,-94,-99],[16,-113,-94],
      [39,-141,-11,3],[5,-145,21,3],[6,-142,-29,3],[7,-92,-10],
      [9,-90,3],[50,95,-42],[23,111,-41,1],[23,79,-41,3],[51,30,-51],[9,30,-65]])
    if(walls.left)collection([[15,-151,-13,3],[52,-151,10,3]])
    if(walls.back)g.item(31,-96,-104)
    sampleTable('Cabinetmakers’ samples',-48,49,(x,y,z)=>{
      for(let i=0;i<5;i++){
        const u=x+(i-2)*5.4,h=i%2?5.1:7.27
        B(u,y+h/2,z,4.97,h,7.5,['#874830','#d0a166','#733f30','#c37149','#f0c894'][i])
        B(u,y+h+.15,z,4.97,.3,7.51,'#efc179')
        B(u,y+1.62,z+3.9,4.91,.82,.33,ink)
        O(u,y+h*.65,z+4,.62,.62,.51,gold)
      }
    })
  }
}

// Small market structures. All parts are built in world coordinates, with the
// counter facing +Z. The cart, camp and shed face the other bank in the plaza.
function marketStructure(g,id){
  const {group,part,box:B,beam:L,join,ball,cyl,light,poly}=g
  const side=[-1,1],tau=Math.PI*2
  const deep='#4b2b35',dark='#663438',walnut='#824235',oak='#9c5439',cedar='#bd7042',
    honey='#db9052',cream='#f4d5a3',maroon='#792838',red='#b1394a',green='#15817a',
    iron='#4d4250',steel='#918795',brass='#cf8f39',gold='#ffbf42',hot='#fff198'
  const wood=[walnut,'#924a35',oak,'#9a5037','#a55e3c']
  let seed=439
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const pick=a=>a[Math.floor(a.length*rand())]
  function disk(x,y,z,r,w,alongX,c,n=12){
    const end=d=>Array.from({length:n},(_,i)=>{
      const p=r*Math.cos(tau*i/n),h=y+r*Math.sin(tau*i/n)
      return alongX?[x+d,h,z+p]:[x+p,h,z+d]
    })
    join(end(-w/2),end(w/2),c)
  }
  function wheel(x,y,z,r,alongX){
    const at=(a,d,k=0)=>{
      const p=d*Math.cos(a),h=y+d*Math.sin(a)
      return alongX?[x+k,h,z+p]:[x+p,h,z+k]
    }
    for(let i=0;i<16;i++){
      const a=i*tau/16,b=(i+1)*tau/16
      L(at(a,r-.6),at(b,r-.6),2,deep)
      L(at(a,r-1.6),at(b,r-1.6),3.2,oak)
      for(const s of side)L(at(a,r-1,s*1.58),at(b,r-1,s*1.58),.88,cedar)
      if(!(i%2))L(at(a,1.2),at(a,r-2),1.8,walnut)
    }
    disk(x,y,z,4,4.1,alongX,dark)
    disk(x,y,z,3.1,5.6,alongX,cedar)
    disk(x,y,z,1.9,6.4,alongX,iron)
    disk(x,y,z,.84,6.99,alongX,brass)
  }
  function barrel(x,y,z,r,h){
    cyl(x,y+h*.48,z,r*.97,h*.95,deep,12)
    for(let j=0;j<12;j++){
      const pt=(i,u,b)=>[x+r*b*Math.cos(tau*i/12),y+u*h,z+r*b*Math.sin(tau*i/12)]
      const c=pick(wood)
      for(const [a,b,ra,rb] of [[0,.48,1,1.12],[.48,1,1.12,1]])
        poly([pt(j,a,ra),pt(j,b,rb),pt(j+.935,b,rb),pt(j+.935,a,ra)],c)
    }
    for(const a of [.14,.83]){
      cyl(x,y+h*a,z,r*1.068,1.9,iron,12)
      cyl(x,y+h*a+.78,z,r*1.084,.51,steel,12)
    }
    cyl(x,y+h-.48,z,r*1.014,1.01,cedar,12)
    cyl(x,y+h,z,r*.88,.54,walnut,12)
    for(const i of [-2,-1,0,1,2])B(x,y+h+.28,z+i*r*.33,2*r*Math.sqrt(.72-(i*.33)**2),.5,r*.285,pick(wood))
  }
  function crate(x,y,z,w,d,h,lid=false){
    B(x,y+h*.5,z,w-.7,h-.3,d-.7,deep)
    for(const s of side){
      for(let a=0;a<5;a++)B(x+w*((a+.5)/5-.5),y+h*.5,z+s*d*.5,w/5-.33,h-.4,.85,pick(wood))
      for(let a=0;a<4;a++)B(x+s*w*.5,y+h*.5,z+d*((a+.5)/4-.5),.85,h-.4,d/4-.3,pick(wood))
      for(const v of [1,h-1]){
        B(x,y+v,z+s*(d*.5+.19),w+1.3,2.14,1.23,v>1?cedar:walnut)
        B(x+s*(w*.5+.19),y+v,z,1.25,2.14,d+.6,v>1?cedar:walnut)
      }
      for(const q of side){
        const u=x+s*w*.44,v=z+q*d*.48
        B(u,y+h*.5+.3,v,2.2,h+.6,2.7,dark)
        for(const a of [1,h-1])B(u,y+a,v+1.43*q,.84,.84,.48,brass)
      }
      if(lid)L([x-w*.37,y+1,z+s*(d*.5+.7)],[x+w*.37,y+h-1,z+s*(d*.5+.7)],2.2,oak)
    }
    if(lid)for(let i=0;i<5;i++)B(x+w*((i+.5)/5-.5),y+h,z,w/5-.17,1.25,d-.22,pick(wood))
  }
  function lantern(x,y,z,drop){
    cyl(x,y+5+drop*.5,z,.6,drop,iron,6)
    cyl(x,y,z,3.78,8,gold,8)
    cyl(x,y,z,3.85,5.3,hot,8)
    for(const i of side)for(const j of side)B(x+i*2.74,y,z+j*2.74,.95,8,.95,deep)
    for(const a of [-4.2,4.25,5.8])cyl(x,y+a,z,a>5?3.12:4.8,1.55,iron,8)
    cyl(x,y-4.83,z,3.7,.68,brass,8)
    ball(x,y-5.8,z,1.4,1.35,1.4,brass)
    light(x,y,z,13,.88)
  }
  function flag(x,z,h){
    B(x,h*.5,z,3,h,3,dark)
    B(x+.5,h*.5,z+1.53,1.25,h,.36,cedar)
    B(x-6,h-5,z,23,2.5,2.5,walnut)
    for(const a of [x-18,x+6])B(a,h-5,z,1.84,3.51,3.51,honey)
    ball(x,h,z,2.35,2.32,2.35,brass)
    for(let i=0;i<6;i++){
      const u=x-15.5+i*2.18,a=h-25-Math.min(i,5-i)*1.75
      const v=z+1.6+Math.sin(i*1.12)*.91
      B(u,(a+h-5)*.5,v,2.26,h-5-a,1.4,['#963041',red,'#bd414c','#a8354a','#992d41',maroon][i])
      B(u,a,v,2.26,1.02,1.53,brass)
    }
  }
  function apples(x,y,z,n,fruit){
    const c=fruit?['#db3a3b','#ca1835','#e62c30']:['#803382','#ac4d98','#68216f']
    for(let k=0;k<2;k++)for(let i=0;i<n-k;i++)for(let j=0;j<3-k;j++){
      const a=x+(i-(n-k-1)*.5)*4.43,h=y+1.5+k*3.81+rand()*.59,b=z+(j-1+k*.5)*4.27
      ball(a,h,b,2.65,2.55,2.65,pick(c))
      ball(a+.63,h+1.76,b+1.5,.62,.5,.54,fruit?'#ffa852':'#ed97eb')
      if(fruit){
        L([a,h+1.49,b],[a-.3,h+3.37,b-.35],.72,dark)
        ball(a+.89,h+2.68,b,1.52,.67,.67,'#7c9e39')
      }
    }
  }
  function sack(x,y,z,r){
    ball(x,y+r,z,r,1.08*r,r,'#d9b277')
    cyl(x,y+.68,z,r*.78,1.24,walnut,10)
    cyl(x,y+1.82*r,z,r*.49,r*.52,cream,8)
    cyl(x,y+1.82*r,z,r*.53,1.27,maroon,8)
    for(const i of side)L([x,y+1.84*r,z+r*.45],[x+2.3*i,y+1.48*r,z+r*.75],.93,maroon)
    cyl(x,y+r*2.17,z,r*.69,1.56,cream,8)
    cyl(x,y+r*2.28,z,r*.43,.57,walnut,8)
  }

  // Stitched awning with a ridge pole, a sag between bearers and a scalloped
  // hem. Build two pitches so the stand reads from the back as well.
  function canopy(produce){
    const W=86,n=produce?9:7,step=W/n,hang=produce?6.35:6.04
    const dye=produce?red:green,under=produce?maroon:'#155551'
    for(const s of side){
      const curve=t=>(produce?68:72)-10*t-2.54*Math.sin(Math.PI*t)
      const at=(x,t)=>[x,curve(t),s*25*t]
      for(let i=0;i<n;i++){
        const x=-W/2+i*step,cloth=i%2?dye:cream
        for(let j=0;j<6;j++){
          const t=j/6,b=(j+1)/6
          const v=[at(x,t),at(x+step,t),at(x+step,b),at(x,b)]
          join(v,v.map(([a,h,z])=>[a,h-1.2,z]),cloth)
        }
        const edge=d=>[[-.5,0],[-.5,.58],[-.33,.89],[0,1],[.33,.89],[.5,.58],[.5,0]]
          .map(([a,b])=>[x+step*(.5+a),(produce?58:62)-b*hang,s*d])
        join(edge(24.5),edge(25.54),i%2?dye:'#ebc598')
        B(x+step*.5,produce?57.71:61.71,s*25.56,step,.69,.42,i%2?under:'#ca9b6e')
      }
      for(const q of side){
        for(let j=0;j<6;j++)L([q*42,curve(j/6)-1.73,s*25*j/6],[q*42,curve((j+1)/6)-1.73,s*25*(j+1)/6],2.5,walnut)
      }
    }
    disk(0,produce?66.48:70.48,0,2.4,89,true,oak)
    disk(0,produce?66.48:70.48,0,1.73,90,true,brass)
  }
  function produceDisplay(){
    // Open vegetable bins behind the pumpkins and apple trays.
    for(let x of [-22,0,22])crate(x,18,7,20,17,5)
    crate(-22,23,1,20,13,6)
    apples(-22,29,1,4,true)
    for(let j=0;j<6;j++){
      const x=-8+j*3.09
      L([x,28,0],[x+.84,24,13],2.54,'#ed7529')
      L([x,27.5,1],[x-.75,33.5,-4],1.91,j%2?'#498038':'#659235')
      L([x,27.5,1],[x+1.2,32.7,-3.27],1.15,'#9da929')
      L([x,28.6,3],[x+.42,26.6,8],.8,'#ffbd49')
    }
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)
      ball(15.4+i*4.4,24+rand()*2,1+j*5,2.5,2.74,2.83,pick(['#e3a144','#c9803e','#f8b74f']))
    crate(17,0,26,25,14,12)
    for(const x of [11,23]){
      for(let i=0;i<8;i++){
        const a=tau*i/8
        ball(x+2.76*Math.cos(a),15.64,26+2.76*Math.sin(a),2.78,4.57,2.78,i%2?'#de6023':'#fa8a27')
      }
      L([x,19,26],[x+.85,21.46,26],1.9,'#706332')
    }
    crate(-8,0,26,21,14,13)
    apples(-8,13,26,4,true)
    barrel(-27,0,24,6.5,14)
    for(let i=0;i<12;i++){
      const a=tau*i/12,r=4+rand()*5,v=24+rand()*8,x=-27+Math.cos(a)*r,z=24+Math.sin(a)*r
      L([-27,11,24],[x,v,z],.94,brass)
      for(let j=0;j<5;j++)ball(x-(x+27)*j*.046,v-j*1.17,z-(z-24)*j*.045,1,1.37,1.1,j%2?'#ffc952':'#ed9f29')
    }
    sack(-41,0,24,6)
    sack(42,0,20,6.4)
    B(35,3.9,27,10,7.2,10,'#e6b878')
    B(35,7.43,27,10.72,.74,1.1,walnut)
    barrel(44,0,5,5.8,11)
    barrel(21,18,-9,6.87,10.6)
    apples(21,28.6,-9,2,false)
  }
  function tradeDisplay(){
    // Gilt scales, the ledger, lockbox and bolts of cloth are all separate
    // solid volumes. The green table runner folds over the near counter.
    const x=8,z=10
    cyl(x,21,z,4,1.7,brass,8)
    cyl(x,28,z,1,15,brass,8)
    ball(x,37,z,1.77,1.8,1.77,gold)
    for(const s of side){
      L([x,35,z],[x+9*s,34,z],1.31,brass)
      ball(x+9*s,34,z,1.36,1.36,1.36,gold)
      for(const j of side)L([x+9*s,34,z],[x+9*s+3.65*j,26,z],.57,gold)
      cyl(x+9*s,25.7,z,4.21,.98,brass,9)
      cyl(x+9*s,26.24,z,4.14,.46,gold,9)
    }
    const page=(a,u,y,d)=>[a*u+5,y+.18*u,16+d]
    for(const a of side){
      const v=(u,h=0)=>[page(a,.1,20.8+h,-6),page(a,u,20.8+h,-6),page(a,u,20.8+h,6),page(a,.1,20.8+h,6)]
      join(v(11),v(11,.74),maroon)
      join(v(10,.74),v(10,1.55),cream)
      for(let j=0;j<5;j++)L(page(a,1.44,22.45,-4+j*2),page(a,8+rand(),22.45,-4+j*2),.58,oak)
    }
    B(-16,20.57,16.5,14,.75,12,green)
    B(-16,13.17,22.45,14,15.3,.74,green)
    for(const a of side){
      L([-16+a*6.67,6.1,22.91],[-16,2.7,22.91],1.01,gold)
      L([-16+a*6.67,6.1,22.91],[-16+a*6.67,20.67,22.91],.65,brass)
    }
    for(const y of [10.44,15.74])for(const s of side)L([-16,y,22.98],[-16+s*2.74,13.1,22.98],.91,brass)
    B(-16,23.86,14,16,6.22,11,iron)
    B(-16,26.37,14,16.25,1.66,11.4,'#79697a')
    for(const a of side)B(-16+5.4*a,24.38,14,1.64,6.54,11.62,deep)
    B(-16,24.2,19.91,2.62,2.95,.7,brass)
    B(-16,24.17,20.46,.83,1.19,.61,deep)
    crate(44,0,1,15,18,16)
    apples(44,16,1,3,false)
    crate(39,0,24,13,8,7)
    for(let i=0;i<3;i++){
      B(35+4*i,8.8+i,24,3.67,4+i*2,5.2,cream)
      B(35+4*i,10.79+i*2,24,1,.55,5.47,maroon)
    }
    barrel(-42,0,-4,6.66,16)
    // Folded travel cloth and sealed parcels on the rear shelf.
    for(const [x,z] of [[-22,-11],[5,-12]]){
      for(let i=0;i<3;i++){
        const h=22+i*2.73
        B(x-i*.47,h,z,15-i,2.55,9.3,[maroon,green,'#826399'][i])
        for(const s of side)B(x+4.71*s-i*.47,h,z,1.1,2.65,9.5,brass)
      }
    }
    for(const x of [22,28]){
      cyl(x,24,-10,2.67,7.54,cream,8)
      cyl(x,24,-10,2.77,1.89,maroon,8)
      cyl(x,27.64,-10,1.45,.53,oak,8)
    }
  }
  function stall(produce){
    group('deck')
    part('Counter',0,0,76,40,0,'stand',()=>{
      const h=produce?18:20
      B(0,h*.5,0,72,h-1,37,deep)
      for(const a of side){
        for(let j=0;j<11;j++)B(-32+j*6.4,h*.5,a*18.5,6.18,h-2,1.85,pick(wood))
        for(let x of [-28,0,28]){
          B(x,h*.5,a*19.74,2.15,h-1,2,walnut)
          for(let y of [2,h-2])B(x,y,a*20.75,.93,.93,.5,brass)
        }
        for(let j=0;j<6;j++)B(a*35.36,h*.5,-15+j*6,2,h-3,5.83,pick(wood))
        for(const y of [2,h-2]){
          B(0,y,a*19.4,74,2.68,2.77,dark)
          B(a*36,y,0,2.1,2.68,40,dark)
        }
      }
      for(let j=0;j<12;j++)B(-34.375+j*6.25,h-1,0,6.1,2.68,44,pick([oak,cedar,'#b46d42']))
      if(produce){
        B(0,12,-8,84,3.2,3.2,iron)
        for(const a of side)wheel(41*a,12.4,-8,12,true)
      }
    })
    group('frame')
    for(const a of side){
      for(const b of side){
        B(36*a,28,19*b,4,56,4.36,dark)
        B(36*a,28,21.22*b,2.84,56,.52,oak)
        for(const y of [2.6,54]){
          B(36*a,y,19*b,5.16,5,5.16,walnut)
          B(36*a,y+2.04,19*b,5.3,.86,5.3,cedar)
        }
        L([36*a,47,19*b],[36*a,60,0],2.32,walnut)
      }
      B(36*a,55,0,4,3,40,walnut)
      B(36*a,60,0,4,10,3.94,oak)
      B(0,55,19*a,76,2.83,4,walnut)
    }
    if(produce){
      flag(35,-29,78)
      lantern(30,39.5,22,10.5)
      part('Orchard crates',1,11,98,42,0,'supplies',produceDisplay)
    }else{
      lantern(-34,40,22,10)
      part('Merchant goods',0,9,98,40,0,'supplies',tradeDisplay)
    }
    group('roof')
    if(!produce)for(const s of side){
      B(36*s,66,0,4,5.2,3.94,oak)
      for(const a of side)B(36*s,56.5,19*a,4,6.5,4.36,dark)
    }
    part('Striped canopy',0,0,86,50,0,'awning',()=>canopy(produce))
  }

  function candle(x,y,z,h){
    cyl(x,y+h*.5,z,h*.26,h,cream,8)
    for(const a of [-1,0,1])ball(x+a*h*.21,y+.56,z+1.4,h*.17,1.11,h*.27,'#ffe5b6')
    ball(x,y+h+1.44,z,.85,2,1,gold)
    ball(x,y+h+1.53,z+.36,.5,1.4,.68,hot)
    light(x,y+h,z,9,.48)
  }
  function fire(x,z){
    for(let i=0;i<13;i++){
      const a=i*tau/13
      ball(x+12*Math.cos(a),2.19,z+12*Math.sin(a),3.58,2.74,3.65,pick(['#77717c','#6b646f','#a3948a']))
    }
    cyl(x,1.31,z,10,1.64,deep,12)
    for(let j=0;j<6;j++){
      const a=j*tau/6,u=x+9.5*Math.cos(a),v=z+9.5*Math.sin(a)
      L([u,2.97,v],[x,6.5,z],3.12,dark)
      L([u,4.36,v],[x,7.9,z],1.82,oak)
      const peak=[x+Math.cos(a)*6,9+rand()*9,z+Math.sin(a)*4]
      const flame=[u*.65+x*.35,5.4,v*.65+z*.35]
      for(let i=0;i<5;i++){
        const p=k=>[flame[0]+Math.cos(tau*k/5)*3,flame[1],flame[2]+Math.sin(tau*k/5)*3]
        poly([p(i),p(i+1),peak],i%2?'#ff9b16':'#ea531a')
      }
      ball(flame[0],6,flame[2],2,3,2,'#ffd83e')
      ball(u-2,13+rand()*13,v,.53,.97,.53,gold)
    }
    ball(x,8,z,4.5,5.66,4.5,hot)
    light(x,8,z,28,1.37)
  }
  function camp(){
    const x=-33,z=11
    group('deck')
    part('Wagon chassis',x,z,59,44,0,'wagon',()=>{
      for(const s of side){
        B(x+s*16,13.5,z,4,4,44,deep)
        B(x,15,z+s*11,59,4,4,dark)
        for(const a of side)wheel(x+s*16,13.4,z+a*20,13.1,false)
      }
      B(x,18,z,55,3.11,36,walnut)
      for(let i=0;i<11;i++)B(x-25+i*5,19.6,z,4.8,1.7,36.4,pick(wood))
      for(const s of side){
        L([x+26,15,z+s*11],[x+34,5,z+s*11],2.75,oak)
        B(x+34,4,z+s*11,3.2,5.9,3.2,dark)
      }
    })
    part('Fire ring',47,20,30,30,0,'campfire',()=>fire(47,20))
    part('Camp supplies',1,-2,148,71,0,'supplies',()=>{
      for(const [u,v,h] of [[-54,-28,30],[0,-28,35],[22,-28,30],[60,-28,25],[12,-5,22]])barrel(u,0,v,9.6,h)
      for(const [u,v,h] of [[-35,-28,31],[-19,-28,29],[41,-28,27],[32,-6,19],[68,4,12],[23,15,11]]){
        crate(u,0,v,14,14,h,true)
      }
      for(const [u,v,h] of [[-39,-26,31],[-32,-29,31],[41,-28,27],[32,-6,19],[68,4,12]])candle(u,h+1,v,7+rand()*3)
      for(const [u,v,h] of [[0,-28,35],[60,-28,25],[22,-28,30]]){
        for(let j=0;j<9;j++)ball(u+5*Math.sin(tau*j/9),h+1.2,v+5*Math.cos(tau*j/9),2.46,1.48,2.6,j%2?honey:'#edbd5a')
      }
      for(let j=0;j<8;j++){
        const u=12+5*Math.sin(tau*j/8),v=-5+5*Math.cos(tau*j/8)
        const stem=[u+(u-12)*.5,26+rand()*6,v+(v+5)*.5]
        for(let i=0;i<4;i++){
          const a=k=>[u+Math.cos(tau*k/4)*2.75,23,v+Math.sin(tau*k/4)*2.75]
          poly([a(i),a(i+1),stem],['#72a9f6','#3876d6','#acf0ff','#5fdafa'][i])
        }
      }
      crate(23,11.6,15,9,10,6,true)
      crate(49,0,-4,15,14,12)
      apples(49,12,-4,3,false)
      barrel(7,0,22,6,12)
      sack(15,0,31,4.1)
      B(62,22,-10,3.53,44,3.51,dark)
      B(68,40,-10,22,3.5,3.5,oak)
      L([62,34,-10],[68,40,-10],2.5,walnut)
      B(79,40,-10,2,4.16,4.16,brass)
      lantern(74,30,-10,5)
      flag(-51,-14,82)
    })
    group('frame')
    part('Caravan body',x,z,57,35,0,'wagon',()=>{
      for(const s of side){
        B(x,25,z+s*16,55,11,3,deep)
        for(let j=0;j<9;j++)B(x-24+j*6,25,z+s*17.44,5.74,9.4,2.22,pick(wood))
        for(const h of [20.74,30])B(x,h,z+s*17.84,57,2.74,2.25,oak)
        B(x+s*27,25,z,2.22,10,34,deep)
        for(let j=0;j<7;j++)B(x+s*28.2,25,z-14.4+j*4.8,2.37,8.7,4.64,pick(wood))
        for(const h of [20.74,30])B(x+s*28.4,h,z,2.95,2.8,37.5,h===30?cedar:walnut)
        for(const q of side){
          B(x+q*27.34,25,z+s*17.3,4.6,11,3.84,dark)
          B(x+q*28.7,30,z+s*17.6,3.33,3.4,3.87,iron)
          B(x+q*30.34,30,z+s*17.6,.81,1.74,1.74,brass)
        }
      }
      // A rounded end door follows the hoops of the removable canvas.
      for(let j=0;j<11;j++){
        const u=j-5,h=14+Math.sqrt(1-(u/5.5)**2)*15
        B(x,31+h*.5,z+2.93*u,52.5,h,2.91,pick(wood))
      }
      for(const s of side){
        B(x+s*26.75,41,z,1,21,14,deep)
        for(let k=-2;k<3;k++)B(x+s*27.2,41,z+2.6*k,1,19,2.4,walnut)
        for(const h of [34,48])B(x+s*27.7,h,z,1.16,1.38,14,dark)
        ball(x+s*28,40,z+4,1.25,1.07,1.07,brass)
      }
    })
    group('roof')
    part('Canvas hoops',x,z,56,39,0,'awning',()=>{
      const profile=(u,i,dr=0)=>{
        const a=Math.max(0,Math.min(12,i))*Math.PI/12
        return [x+u,44+(18+dr)*Math.sin(a)+(i===-1||i===13?-13:0),z+(18+dr)*Math.cos(a)]
      }
      for(let i=-1;i<13;i++){
        const sail=i===-1||i===12?'#c89e77':pick(['#ebcb9e','#e6c393','#eac79a','#e6c89f'])
        for(let j=-1;j<=1;j++){
          const u=j*18,bulge=1.28
          for(const s of side){
            const a=u+s*9
            const v=d=>[profile(u,i,bulge+d),profile(a,i,d),profile(a,i+1,d),profile(u,i+1,bulge+d)]
            join(v(0),v(-1.23),sail)
          }
        }
        for(const u of [-27,-9,9,27]){
          L(profile(u,i,.3),profile(u,i+1,.3),1.86,walnut)
          L(profile(u,i,1.17),profile(u,i+1,1.17),.86,cedar)
        }
        for(const s of side){
          const d=i===-1||i===12?7:5.8+rand()
          const flap=u=>[profile(u,i),profile(u,i+1),profile(u,i+1,-d),profile(u,i,-d)]
          join(flap(27.41*s),flap(29.12*s),sail)
        }
      }
      // Rolled tarpaulin and red saddle blanket are lashed to the hoops.
      disk(x+10,35,z+20,5.2,25,true,'#247f7b')
      for(const a of [-1,1])disk(x+10+a*9,35,z+20,5.6,1.4,true,brass)
      disk(x+10,35,z+20,3.47,25.38,true,'#17454c')
      disk(x+10,35,z+20,2.2,25.64,true,'#299991')
      disk(x+10,35,z+20,1.18,25.83,true,deep)
      disk(x-11,44,z+20,2.14,19,true,walnut)
      for(let j=-3;j<=3;j++){
        const u=x-11+j*2.24,h=27+Math.abs(j)*1.41
        L([u,44,z+20],[u,h,z+25],2.66,j%2?'#a1344a':red)
        B(u,h,z+25,2.37,1.36,2.84,brass)
      }
      for(const s of side)L([x-11,31,z+25.12],[x-11+s*4.1,35,z+24.28],.95,gold)
    })
  }

  function shed(){
    group('deck')
    part('Store footing',0,0,87,53,0,'foundation',()=>{
      B(0,3,0,87,6,53,iron)
      for(const s of side){
        for(let i=0;i<9;i++)B(-39+9.75*i,3,26.15*s,9.41,5,2.5,pick(['#79606a','#876f72','#766773']))
        for(let i=0;i<5;i++)B(43.26*s,3,-20+10*i,2.49,5,9.61,pick(['#79606a','#876f72','#766773']))
      }
      B(0,6,0,90,2.6,56,dark)
      for(let j=0;j<3;j++)B(12,4.8-j*1.7,29+3.57*j,25+j*2,2+j*.14,4.6,pick(wood))
    })
    group('frame')
    for(const s of side){
      B(0,29,25*s,82,44,3,deep)
      B(s*41,29,0,3,44,50,deep)
      for(let i=-8;i<=8;i++)B(4.82*i,29,26.6*s,4.57,44,1.57,pick(wood))
      for(let i=-5;i<=5;i++)B(42.5*s,29,i*4.54,1.54,44,4.33,pick(wood))
      for(let y of [10,47]){
        B(0,y,27.4*s,88,3,3.2,dark)
        B(0,y+1.25,29*s,88,.87,.83,cedar)
        B(43.24*s,y,0,3.2,3,56,dark)
        B(44.8*s,y+1.25,0,.83,.87,56,cedar)
      }
      for(const u of [-41,-7,30,41]){
        B(u,29,27.31*s,4.14,44,3.8,dark)
        B(u+.8,29,29.35*s,.99,44,.33,cedar)
        for(const y of [11,45])B(u,y,27.31*s,5.7,4.6,5,walnut)
      }
      for(const q of side){
        L([37*s,37,27*q],[26*s,47,27*q],2.65,dark)
        L([43*s,36,25*q],[43*s,47,14*q],2.65,dark)
      }
      // Shuttered side windows, flush enough to clear the eaves.
      B(44*s,29,0,2.34,21,18,deep)
      B(45.21*s,29,0,1.1,17,14,'#fea144')
      for(const q of side){
        B(46*s,29,4.2*q,1.5,17,6.3,'#ffd466')
        B(46*s,29,q*11,2.56,18,4.4,'#375474')
        for(let k=0;k<3;k++)B(47.3*s,24+k*5,q*11,.78,1.6,4.71,'#4d6f8d')
      }
      B(46.83*s,29,0,.95,17,1.41,walnut)
      for(const y of [20,29,38])B(46.4*s,y,0,2.2,1.42,18,dark)
      B(46*s,19,0,4,2,20,cedar)
      light(47*s,29,0,15,.47)
    }
    part('Store door',12,29,29,5,0,'door',()=>{
      B(12,23,28.61,25,34,2.47,deep)
      for(let j=-2;j<=2;j++)B(12+4*j,22,30.15,3.81,31,1.28,walnut)
      for(const y of [10,33])B(12,y,31.16,20,2.37,1.2,dark)
      L([3,11,31.32],[21,32,31.32],2.12,oak)
      for(const y of [13,30])B(20,y,32,8,1.68,.91,iron)
      B(12,40,30,28,3.9,5.02,dark)
      B(12,41.64,30.36,29,1.06,5.32,cedar)
      ball(5,22,32.1,1.63,1.63,1.63,brass)
      B(-5,39,32,1.62,1.82,10,iron)
      lantern(-5,30,36,4)
    })
    crate(-21,0,35,15,11,14,true)
    barrel(-36,0,35,5,14)
    B(-24,31,28.4,16,14,2,deep)
    B(-24,31,29.45,13,11,1,gold)
    B(-24,31,30.25,1.27,11,1,dark)
    B(-24,31,30.25,13,1.27,1,dark)
    B(-24,23.4,30,19,2.14,4.11,cedar)
    L([-38,14,-27.74],[-13,43,-27.74],2.71,dark)
    L([23,14,-27.74],[-1,43,-27.74],2.71,dark)
    group('roof')
    part('Slate roof',0,0,100,65,0,'roof',()=>{
      const colors=['#486188','#4e6390','#506e9c','#46567f','#526c9b','#5b79a6']
      for(const s of side){
        const v=r=>[[41*s+r,49,-26],[41*s+r,49,26],[41*s+r,74,0]]
        join(v(0),v(2*s),walnut)
        for(const q of side)L([44*s,49,q*26],[44*s,74,0],3.23,dark)
        B(44*s,61,0,2.82,23,3.41,dark)
        const h=z=>77-Math.abs(z)*.858
        const backing=d=>[[-50,77+d,0],[50,77+d,0],[50,h(32*s)+d,32*s],[-50,h(32*s)+d,32*s]]
        join(backing(-2.7),backing(-1.3),deep)
        for(let i=0;i<7;i++){
          const z0=i*4.6*s,z1=(i+1)*4.6*s
          for(let x=-50-(i%2)*4.55;x<49;x+=9.1){
            const a=Math.max(x,-50),b=Math.min(x+9,50)
            const tiles=d=>[[a,h(z0)+d,z0],[b,h(z0)+d,z0],[b,h(z1)+d+.67,z1],[a,h(z1)+d+.67,z1]]
            join(tiles(-2.44),tiles(.15),pick(colors))
            L([a,h(z1)+.77,z1],[b,h(z1)+.77,z1],.57,'#7793b9')
          }
        }
        for(const q of side)L([50*q,77.4,0],[50*q,49.5,33*s],3.52,dark)
        B(0,48,32*s,103,2.2,3.2,walnut)
        B(0,48.92,32*s,103,.74,3.54,cedar)
      }
      B(0,77,0,105,3.87,4.55,walnut)
      B(0,78.58,0,105,.94,4.75,cedar)
      B(-20,78,12,11,30,10,iron)
      for(const s of side)L([-20+5.91*s,72.62,6.61],[-20+5.91*s,63.65,17.5],1.14,iron)
      B(-20,63.88,17.86,13.41,1.49,1.63,iron)
      for(let i=0;i<7;i++)for(let j=0;j<2;j++){
        const a=i%2?3:4
        B(-26+(j?6+a:a),68+i*4,12,(j?6-a: a)*2-.21,3.69,11.03,pick(['#747183','#79727d','#896f75']))
      }
      B(-20,94,12,14,2.87,13,steel)
      B(-20,95.54,12,9,.42,8,'#38323a')
    })
  }
  if(id==='shed')shed()
  else if(id==='camp')camp()
  else if(id==='produce'||id==='trade')stall(id==='produce')
  else throw Error('Unknown market structure '+id)
}

// Forge forecourt. The canvas and trophy rack lift free of the sales table.
// The space behind the table remains open for a live shopkeeper.
function smithyard(g){
  const {box,beam,cyl,join,ball,poly,group,part}=g
  const sides=[-1,1],tau=Math.PI*2
  const ink='#342436',deep='#542d35',wood='#763d35',oak='#98513b',
    cedar='#b16b49',pine='#d6955e',iron='#413a4a',pewter='#676479',
    steel='#888999',silver='#b9c3d3',shine='#e5e8e0',brass='#cd893d',
    trim='#ffd277',wine='#823346',red='#ac4451',linen='#dfbd8b'
  const planks=[oak,'#9f5940','#8c4b36',wood,'#884536']
  const ring=(x,y,z,r,n)=>Array.from({length:n},(_,i)=>[x,y+r*Math.sin(i*tau/n),z+r*Math.cos(i*tau/n)])
  const disk=(x,y,z,r,t,c,n=12)=>join(ring(x-t/2,y,z,r,n),ring(x+t/2,y,z,r,n),c)
  const cut=(x,y,z,t,q,c)=>{
    const edge=a=>q.map(([u,v])=>[x+a,y+v,z+u])
    join(edge(-t/2),edge(t/2),c)
  }
  function hammer(x,y,z,w=1){
    beam([x-2,y,z],[x+1,y+9*w,z],1.31*w,cedar)
    box(x+1,y+9*w,z,2.46*w,3.48*w,7.6*w,iron)
    for(let k of sides)box(x+1,y+9*w,z+3.24*k*w,2.87*w,3.7*w,1.42*w,steel)
    box(x+1.43,y+10.82*w,z,1.3*w,.59*w,1.52*w,pine)
  }
  function staves(x,z,r,h){
    cyl(x,h*.5,z,r,h,wood,12)
    for(let j=0;j<12;j++){
      const p=(i,v,t)=>[x+t*Math.cos(i*tau/12),v,z+t*Math.sin(i*tau/12)]
      for(let [a,b,t,u] of [[.2,h/2,r,r*1.13],[h/2,h,r*1.13,r]])
        poly([p(j,a,t),p(j+.94,a,t),p(j+.94,b,u),p(j,b,u)],planks[j%5])
    }
    for(let v of [.16,.84]){
      cyl(x,v*h,z,r*1.087,1.74,iron,12)
      cyl(x,v*h+.58,z,r*1.093,.43,steel,12)
    }
    cyl(x,h,z,r-.1,.73,pine,12);cyl(x,h+.36,z,r-1,.55,ink,12)
    for(let i=-1;i<=1;i++)hammer(x+.6*i,h-2.7,z+3.12*i,1+i*.19)
  }
  function chest(x,z,u,d,h){
    box(x,h*.5,z,u,h,d,deep)
    for(let k of sides){
      for(let j=-2;j<=2;j++){
        box(x+k*u*.5,h*.5,z+j*d/5,1,h,d/5-.18,planks[j+2])
        box(x+j*u/5,h*.5,z+k*d*.5,u/5-.25,h,1,planks[2-j])
      }
      for(let y of [1,h-1]){
        box(x+u*.5*k,y,z,2.1,1.98,d+2,wood)
        box(x,y,z+d*.5*k,u+2,1.98,2.1,oak)
      }
      beam([x+.47*u,2,z+k*(d*.5+1)],[x-u*.47,h-2,z+k*(d*.5+1)],1.72,cedar)
      for(let i of sides)box(x+k*u*.5,h*.5,z+i*d*.5,2.15,h+1,2.14,wood)
    }
    for(let j=-2;j<=2;j++)box(x+j*u/5,h,z,u/5-.26,1.1,d-1,planks[2-j])
  }
  function shield(z){
    const crest=[[-10,8],[10,8],[9,-3],[6,-7],[0,-11],[-6,-7],[-9,-3]]
    for(let [x,t,c,d] of [[14,2.63,ink,1],[15.4,1.44,silver,.94],[16.3,1.11,pewter,.83]])
      cut(x,64,z,t,crest.map(([u,v])=>[u*d,v*d]),c)
    for(let k of sides){
      beam([16.92,68,z+6*k],[16.92,62,z+5.4*k],.75,steel)
      for(let j of sides)ball(17.4,65+j*4,z+k*6.73,.63,.69,.69,brass)
    }
    disk(17,64,z,3.1,1.2,iron,8)
    disk(17.9,64,z,1.9,1.38,'#58a4b0',8)
    ball(18.65,65,z-.29,.64,.64,.64,shine)
  }
  group('deck')
  part('Forecourt boards',0,0,43,84,0,'floor',()=>{
    box(0,-1.15,0,43,1.6,84,deep)
    for(let i=-6;i<=6;i++)box(0,-.16,6.41*i,43,1.2,6.23,planks[(i+6)%5])
  })
  part('Tool chest',-5,47,19,15,0,'floor',()=>chest(-5,47,18,15,14))
  part('Hammer barrel',14,47,15,15,0,'floor',()=>staves(14,47,7.1,15))
  part('Parts bin',18,-46,12,11,0,'floor',()=>chest(18,-46,12,11,11))
  part('Spare round shield',-17,35,10,4,0,'floor',()=>{
    disk(-17,8,35,8,2.35,iron)
    disk(-15.7,8,35,7.3,1.2,steel)
    disk(-14.8,8,35,5.7,1,pewter)
    disk(-14.25,8,35,2.15,1.7,brass)
  })
  group('frame')
  part('Stall joinery',0,0,40,78,0,'frame',()=>{
    for(let k of sides){
      for(let j of sides){
        box(17*j,22,k*37,3.28,44,3.34,deep)
        box(17*j+.78,22,k*37+.78,2.14,44,2.13,oak)
        for(let y of [3,38,43])box(17*j,y,37*k,4.3,1.8,4.3,y===38?brass:wood)
        beam([17*j,32,k*37],[17*j,43,k*26],2.18,wood)
      }
      beam([-17,44,k*37],[0,53,k*37],2.94,oak)
      beam([0,53,k*37],[17,44,k*37],2.94,oak)
      box(0,43,37*k,38,3.05,3.38,wood)
      box(k*17,43,0,3.12,3.58,78,wood)
      for(let y of [4,21,34])box(-17,y,0,2.81,2.3,76,y===21?cedar:wood)
    }
    for(let j=-6;j<=6;j++)box(-17,12.5,j*5.45,2,23,5.17,planks[(j+6)%5])
    box(0,53,0,3.2,3.5,84,deep)
    for(let j of sides)box(j*17,45.3,0,3.1,3.5,76,oak)
  })
  part('Crimson trade counter',14,0,16,71,0,'counter',()=>{
    box(14,9.88,0,15,19,70,deep)
    for(let i=-6;i<=6;i++)box(21.6,9.88,i*5.31,1.15,19,5.11,planks[(i+6)%5])
    box(14,20.22,0,18,3.6,72,oak)
    box(16,22.26,0,15.3,1.01,66,wine)
    box(23,12.43,0,1.26,19.31,66,red)
    box(23.55,3.21,0,1.36,1.29,65,wine)
    for(let k of sides){
      box(16,22.79,k*25,15.71,.81,9.16,linen)
      box(23.64,12.47,k*25,1.24,20.22,9.18,linen)
      for(let j of sides){
        box(24.1,12.42,k*25+j*3.12,.68,20.65,.79,iron)
        box(16,23.23,k*25+j*3.12,16,.61,.83,wood)
      }
      for(let j=-2;j<=2;j++)box(23.98,1.74,k*25+j*1.88,.99,2.83,1.39,linen)
    }
  })
  part('Sample blades',15,0,12,66,0,'display',()=>{
    for(let z of [-18,15]){
      box(15,23.44,z-2,1.09,1.12,10.2,silver)
      box(15,23.98,z-2,.42,.71,10.3,shine)
      box(15,23.7,z+3.1,4.41,.87,1.24,brass)
      box(15,23.52,z+5.31,1.27,1.1,3.56,deep)
      ball(15,23.74,z+7,.92,.92,.92,brass)
    }
    for(let z of [-5,3]){
      box(15,23.8,z,4.91,1.4,6.12,iron)
      box(15,24.75,z,4.1,1.3,5.38,steel)
      box(15,25.38,z,2.53,.76,5.44,silver)
      box(16.49,25.14,z,1.1,.78,5.81,shine)
    }
    for(let z of [27,-29])for(let u of [14,18]){
      cyl(u,23.84,z,1.41,1.5,iron,8)
      cyl(u,24.42,z,1.18,.95,steel,8)
    }
  })
  part('Rack of long tools',-14,-3,7,64,0,'rack',()=>{
    for(let j=-3;j<=3;j++){
      const z=j*8.4-3
      if(j%2){
        beam([-14,20,z],[-14,38,z],1.41,oak)
        cut(-14,38,z,1.4,[[0,6],[2.1,1],[0,-3],[-2.1,1]],silver)
        box(-14,35,z,1.92,2.12,2,brass)
      }else hammer(-14,24,z,1.38)
    }
    box(-10.64,29.44,-3,1.5,2.4,63.5,wood)
    box(-10.18,30.61,-3,1.58,.62,63.51,pine)
    for(let k of sides)box(-13.55,29.44,-3+31*k,7,2.5,2.58,deep)
  })
  group('roof')
  part('Ochre canvas',0,0,46,88,0,'roof',()=>{
    const section=[[-23,46],[-15,49],[0,56],[11,51],[18,47.8],[23,46]]
    const stripes=['#e2ae58','#90604d','#cd8951','#90604d','#d6a660','#916151','#c48953','#935d4d','#dfab58']
    for(let i=0;i<9;i++){
      const z=(i-4)*9.75,col=stripes[i]
      for(let n=1;n<section.length;n++){
        const [x,y]=section[n-1],[u,v]=section[n]
        const f=[[x,y,z-4.88],[u,v,z-4.88],[u,v,z+4.88],[x,y,z+4.88]]
        join(f,f.map(([x,y,z])=>[x,y-1.05,z]),col)
      }
      for(let k of sides){
        box(k*22.6,43.85,z,1.17,4.52,9.77,col)
        box(k*22.6,41.85,z,1.23,.82,9.77,linen)
      }
    }
    for(let k of sides)for(let n=1;n<section.length;n++){
      const [x,y]=section[n-1],[u,v]=section[n]
      beam([x,y,43.88*k],[u,v,43.88*k],1.3,linen)
    }
  })
  part('Twin shield crest',11,0,11,48,0,'sign',()=>{
    box(11,56,0,6.14,3.41,49.5,deep)
    box(11,57.85,0,6.43,.98,49.1,cedar)
    for(let k of sides){
      box(11,64,k*10.48,3.18,17.43,3.38,deep)
      shield(k*10.48)
    }
  })
}

// Established plaza façades. Work in outward-facing wall coordinates so each
// sign, mullion, rafter and tile keeps its depth from every camera angle.
function heritage(g,id){
  const {box,beam,cyl,ball,join,poly,group,light}=g
  const inn=id==='tavern',forge=id==='forge',fish=id==='fishery'
  const W=inn?80:72,D=inn?58:52
  const [x1,x2,z1,z2]=inn?[-W,W,-D,D]:[-42,70,-49,31]
  const sides=[-1,1],circle=Math.PI*2
  let seed=inn?771:forge?921:519
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const pick=palette=>palette[Math.floor(rand()*palette.length)]
  const ink='#382336',deep='#532b34',chestnut='#713836',walnut='#894532',oak='#a55d40',
    cedar='#c7794b',pine='#e39758',brass='#d29a42',gold='#ffbf51',cream='#ffe69b',
    iron='#474050',steel='#8b8995',silver='#d5cad0',sail='#f7c587',indigo='#38517e',
    crimson='#af3644',ochre='#d8933e',teal='#197269'
  const wood=[chestnut,'#803e38','#8a493a',walnut,'#914633','#8a4130']
  const boards=inn?['#dfae79','#d8a374','#e2b47a','#dba76c']:forge?
    ['#92503b','#9d5442','#965041','#884336']:['#94553c','#a66144','#9c5337','#8e493b']
  const stone=['#80717c','#877b85','#908089','#968997','#877781']
  const tiles=inn?['#4c73a7','#597fb7','#587bb0','#5f8bc3','#648abc','#5282bb']:
    forge?['#504754','#5d525e','#564c56','#64545a','#5f505b','#4b414e']:
    ['#514e6b','#585875','#5a5575','#525270','#64627d','#4a4b67']
  const trim=inn?'#97b8df':forge?'#847078':'#817c9c'
  const plane=(s,u,y,r)=>s%2?[(s===1?1:-1)*r,y,u]:[u,y,(s===0?1:-1)*r]
  function wall(s,u,y,r,w,h,t,c){
    const p=plane(s,u,y,r)
    if(s%2)box(...p,t,h,w,c)
    else box(...p,w,h,t,c)
  }
  function bar(s,a,b,t,c){beam(plane(s,...a),plane(s,...b),t,c)}
  function plate(s,u,y,r,verts,depth,c){
    const f=d=>verts.map(([i,j])=>plane(s,u+i,y+j,r+d))
    join(f(0),f(depth),c)
  }
  function disk(s,u,y,r,R,c,d=.8,n=16){
    plate(s,u,y,r,Array.from({length:n},(_,i)=>[R*Math.cos(i*circle/n),R*Math.sin(i*circle/n)]),d,c)
  }
  function lantern(s,x,y,z){
    const p=(a,b,c)=>plane(s,x+a,y+b,z+c)
    wall(s,x,y+9,z+3,2,2,9,deep)
    wall(s,x,y+10,z+3,2,.7,9,oak)
    bar(s,[x,y+9,z+6],[x,y+5,z+6],.9,iron)
    cyl(...p(0,0,6),3.1,8,iron,6)
    cyl(...p(0,0,6),3.2,5.7,gold,6)
    cyl(...p(0,3.9,6),3.8,1.2,brass,6)
    for(let a of sides)for(let b of sides)box(...p(2.14*a,0,6+2.14*b),.73,7,.73,ink)
    for(let k of [-1,1])cyl(...p(0,k*4.9,6),1.75,1.8,deep,6)
    light(...p(0,0,7),16,1.2)
  }
  function opening(s,u,y,r,w,h,lit=true,shutters=false){
    const b=(x,v,d,a,l,t,c)=>wall(s,x+u,v+y,d+r,a,l,t,c)
    b(0,0,1.3,w+6,h+5,4,ink)
    b(0,0,3.2,w+4.5,h+4,3,walnut)
    b(0,0,4.1,w+1,h+1,2,deep)
    const glow=lit?['#dd6927','#f49837','#ffbc50','#ffcc62']:['#344361','#3e6073','#597e92','#64939a']
    for(let j=0;j<4;j++)b(0,(1.5-j)*h/4,5.13,w-.45,h/4+.2,.4,glow[j])
    if(inn){
      // Diamond leading is clipped at the four edges of the glass.
      for(let dir of sides)for(let k=-2;k<=2;k++){
        const off=.4*k,a=Math.max(-.5,-.5-off),t=Math.min(.5,.5-off)
        bar(s,[u+a*w,y+dir*(a+off)*h,r+5.6],[u+t*w,y+dir*(t+off)*h,r+5.6],.97,ink)
      }
    }else{
      b(0,0,5.6,1.3,h,.9,chestnut);b(0,1,5.6,w,1.5,.9,chestnut)
    }
    for(let k of sides){
      b(0,k*(h/2+2.2),3.3,w+8,3.4,6.9,chestnut)
      b(0,k*(h/2+2.2)+1.5,4.4,w+8.1,.79,5.1,cedar)
      b(k*(w/2+1.3),0,4.7,2.1,h+.9,1.5,oak)
      if(shutters){
        b(k*(w/2+5.7),0,3,5,h+1,2.4,walnut)
        for(let j of sides)b(k*(w/2+5.7),j*h*.33,4.4,5.2,1.7,1.26,deep)
      }
    }
    if(lit)light(...plane(s,u,y,r+7),15,.69)
  }
  function oculus(s,u,y,r,radius,lit){
    for(const [i,t,c] of [[0,0,ink],[.7,1,oak],[1.9,2,chestnut],[2.9,2.8,ink],[3.8,3.3,lit?gold:'#514355']])
      disk(s,u,y,r+t,radius-i,c,1)
    for(let a of sides)wall(s,u,y,r+4.47,a<0?1.3:radius*2-6,a>0?1.3:radius*2-6,1,deep)
    if(lit)light(...plane(s,u,y,r+5),radius*1.6,.55)
  }
  function door(s,u,r){
    const w=inn?34:38
    const b=(x,y,z,t,h,d,c)=>wall(s,x+u,y,z+r,t,h,d,c)
    b(0,22,1,w+7,45,4.5,deep)
    b(0,21,3,w+2,43,2.7,ink)
    if(inn){
      b(0,14,4.5,w,27,.9,'#4d2430')
      b(0,6,5,w,11,.8,'#8f3a2a')
      b(0,2,5.3,w,4,.9,'#bc4e28')
      light(...plane(s,u,7,r+8),24,.95)
    }else{
      for(let i=0;i<10;i++)b((i-4.5)*w/10,20,4.3,w/10-.27,39,1.6,pick(wood))
      for(let k of sides){
        b(k*.98,20,5.1,1.75,40,2.4,chestnut)
        for(let y of [8,33]){
          b(k*(w/2-4.5),y,5.7,10,2,1.4,ink)
          for(let x of [2,6])ball(...plane(s,u+k*(w/2-x),y,r+6.6),.65,.69,.62,steel)
        }
      }
      if(fish){
        disk(s,-4+u,18,r+6,2.9,iron,1)
        disk(s,-4+u,18,r+7,1.9,deep,.55)
      }else b(-4,18,6,1.8,4.6,2,brass)
    }
    for(let k of sides){
      b(k*(w/2+2.5),22,4,4.3,44,6,chestnut)
      b(k*(w/2+2.5),22,7.2,2.7,44,.9,oak)
      for(let y of [3,41])b(k*(w/2+2.5),y,4,6.1,4,7.3,walnut)
    }
    b(0,44.5,4,w+12,4.4,7.3,deep);b(0,46.6,4.7,w+13,1,7.3,oak)
  }
  function shell(cx,cz,width,depth,bottom,top){
    for(let s=0;s<4;s++){
      const mid=s%2?cz:cx,half=(s%2?depth:width)/2
      const r=(s%2?width:depth)/2+(s<2?1:-1)*(s%2?cx:cz)
      const h=top-bottom,Y=bottom+h/2,entry=!bottom&&s===(inn?0:1)
      const n=Math.ceil(half*2/5),w=half*2/n
      for(let j=0;j<n;j++){
        const x=mid-half+w*(j+.5),low=entry&&Math.abs(x-(inn?4:0))<18?42:bottom
        wall(s,x,(top+low)/2,r-1,w+.04,top-low,3.5,inn?'#bf8458':deep)
        wall(s,x,(top+low)/2,r+.5,w-(inn?.07:.3),top-low,1.75,pick(boards))
        if(rand()>.38)wall(s,x-w*.27,low+4+rand()*(top-low-8),r+1.48,.39,3+rand()*4,.29,inn?'#c28e61':chestnut)
      }
      const m=entry?2:Math.round(half*2/42)
      for(let j=0;j<=m;j++){
        const u=mid+(half-1.65)*(2*j/m-1)
        if(entry&&j===1)continue
        wall(s,u,Y,r+1,4.1,h,5,deep);wall(s,u,Y,r+3.23,2.8,h,1.6,chestnut)
        for(let y of [bottom+4,top-5]){
          wall(s,u,y,r+1.2,5.7,3,6.5,walnut)
          wall(s,u,y+1.5,r+1.5,5.8,.81,6.5,cedar)
        }
        for(let k of sides)if(Math.abs(u+k*14-mid)<half)
          bar(s,[u,top-16,r+1.98],[u+k*14,top-2,r+1.98],2.87,chestnut)
      }
      for(let y of entry?[top-2]:[bottom+2,top-2]){
        wall(s,mid,y,r+1,half*2+4,4.7,6,deep)
        wall(s,mid,y+1.31,r+1.68,half*2+4.4,1.25,6.3,oak)
      }
      if(s>=2){
        for(let j=0;j<m;j++)opening(s,mid+half*(2*(j+.5)/m-1),Y-2,r,inn?20:16,18,j%2===0,true)
      }
    }
  }
  // A continuous pitched shell, with separate stepped shingle courses.
  // Both gables, ridge caps and the eave returns remain visible on disassembly.
  function roof(s,cx,cz,half,length,eave,rise,small=false){
    const P=(x,y,z)=>plane(s,cx+x,y,cz+z)
    const B=(x,y,z,w,h,d,c)=>wall(s,cx+x,y,cz+z,w,h,d,c)
    const ridge=eave+rise
    const gable=(u,t)=>[-half,0,half].map((x,i)=>P(x,i===1?ridge-1:eave-1,u+t))
    for(let side of sides){
      const a=side*(length-(small?3:8))
      join(gable(a,0),gable(a,-2*side),chestnut)
      for(let x=-half+2.5;x<half;x+=5){
        const h=rise*(1-(Math.abs(x)+1.4)/half)-2
        if(h>.9)B(x,eave-1+h/2,a+side*.45,4.77,h,1.4,inn?'#cb8652':pick(boards))
      }
      B(0,eave-1,a,half*2,3.3,5,deep)
      B(0,eave-1+rise/2,a,3.2,rise,4.4,walnut)
    }
    const rows=Math.ceil(half/(small?6.5:8)),span=half/rows,run=small?10:12
    for(let sign of sides){
      const V=(x,z,d=0)=>P(x*sign,ridge-x*rise/half+d,z)
      const field=h=>[V(0,-length,h),V(half,-length,h),V(half,length,h),V(0,length,h)]
      join(field(-2.8),field(.1),ink)
      for(let j=0;j<rows;j++){
        for(let k=-length-run*(j%2)/2;k<length;k+=run){
          const a=Math.max(-length,k)+.21,b=Math.min(length,k+run)-.21
          if(b-a<1)continue
          const x=span*j,z=x+span+(rand()-.5)*.66
          const t=1.4+rand()*.63
          const tile=[V(x,a,.3),V(x,b,.3),V(z-.86,b,t-.17),V(z,b-.92,t),V(z,a+.92,t),V(z-.86,a,t-.17)]
          poly(tile,pick(tiles))
          for(let i=1;i<6;i++){
            const U=tile[i],T=tile[(i+1)%6]
            poly([U,T,[T[0],T[1]-1.85,T[2]],[U[0],U[1]-1.85,U[2]]],inn?'#30385c':ink)
          }
          if(b-a>4&&rand()>.23)poly([V(z-.56,a+.9,t),V(z-.56,b-1,t),V(z,b-1,t+.12),V(z,a+1,t+.12)],trim)
        }
      }
      B(sign*(half-.35),eave-1.55,0,3.7,4.8,length*2+1.1,deep)
      B(sign*half,eave-1,0,3.6,1.3,length*2+1.2,chestnut)
      for(let end of sides){
        const z=end*length
        beam(V(-.28,z,-.18),V(half+1.12,z,-.18),4.4,chestnut)
        beam(V(-.45,z,1.76),V(half+.74,z,1.76),1.48,cedar)
        B(sign*half,eave-.76,z,4.9,5.06,4.97,walnut)
        B(sign*half,eave+1.81,z,4.95,.75,5,pine)
      }
    }
    B(0,ridge+.72,0,6.3,5.75,2*length+5.8,deep)
    for(let j=-length-2;j<length+1;j+=15){
      const l=Math.min(15,length+2-j)
      B(0,ridge+2.65,j+l/2,6.34,3.3,l-.37,walnut)
      B(0,ridge+4.26,j+l/2,6.35,.66,l-.37,cedar)
    }
    for(let end of sides)B(0,ridge+1,end*(length+2),7.65,7.24,3.84,oak)
  }
  function chimney(x,z,lower,top,w=14){
    const h=top-lower,rows=Math.ceil(h/4.85),rise=h/rows
    box(x,lower+h/2,z,w-1,h,w-1,iron)
    for(let j=0;j<rows;j++){
      const y=lower+rise*(j+.5),v=(j%2?1:-1)*w*.15
      box(x,y,z,w,rise-.39,w,pick(stone))
      for(let side of sides){
        box(x+v,y,z+side*w/2,.52,rise,.3,iron)
        box(x+side*w/2,y,z-v,.31,rise,.55,iron)
      }
    }
    box(x,top,z,w+4,2.7,w+4,iron)
    box(x,top+2,z,w+3,2.4,w+3,ink)
    for(let side of sides){
      box(x+side*w/2,top+3,z,4,4,w+4,'#ad9e9e')
      box(x,top+3,z+side*w/2,w-4.4,4,4,'#b8aaa5')
    }
  }
  function flag(s,x,y,z,w,h,color){
    const shape=[[-w/2,0],[w/2,0],[w/2,-h*.78],[0,-h],[-w/2,-h*.78]]
    plate(s,x,y,z,shape,.9,brass)
    plate(s,x,y,z+1,shape.map(([i,j])=>[i*.9,j*.93]),.7,color)
    wall(s,x,y+.37,z+1,w+2,1.7,2.1,oak)
    for(let k of sides)ball(...plane(s,x+k*(w/2+.7),y+.4,z+1),1.36,1.33,1.34,brass)
  }
  function swag(s,x,y,z,w,h,count){
    const hue=[indigo,crimson,ochre,teal,crimson,indigo,ochre]
    const pt=t=>[x+w*(t-.5),y-h*4*t*(1-t),z]
    for(let i=0;i<count;i++){
      const a=pt(i/count),b=pt((i+1)/count)
      bar(s,a,b,.88,sail)
      const v=(b[0]-a[0])*.84
      plate(s,(a[0]+b[0])/2,(a[1]+b[1])/2,z,[[-v*.5,(a[1]-b[1])*.4],[v*.5,(b[1]-a[1])*.4],[0,-Math.min(v*1.4,10)]],.71,hue[i%hue.length])
    }
  }
  function barrel(x,y,z,r=8,h=18){
    cyl(x,y+h*.5,z,r,h,walnut,12)
    cyl(x,y+h*.5,z,r*1.05,h*.65,oak,12)
    for(let j=0;j<12;j++){
      const a=circle*j/12
      box(x+Math.cos(a)*r,y+h*.5,z+Math.sin(a)*r,.9,h-.7,.9,chestnut)
    }
    for(let i of [.1,.29,.72,.91])cyl(x,y+h*i,z,r*(i<.2||i>.8?1.04:1.09),1.55,iron,12)
    cyl(x,y+h,z,r-.4,.74,deep,12)
    cyl(x,y+h+.46,z,r-1.6,.67,cedar,12)
  }
  function tankard(x,y,z,r,h){
    cyl(x,y+h*.5,z,r,h,oak,12)
    for(let j=0;j<12;j++){
      const a=circle*j/12
      box(x+Math.cos(a)*r,y+h*.5,z+Math.sin(a)*r,r*.078,h,r*.078,walnut)
    }
    for(let j of [.14,.75]){
      cyl(x,y+h*j,z,r*1.079,h*.115,iron,12)
      cyl(x,y+h*(j+.041),z,r*1.087,h*.082,steel,12)
      for(let i=0;i<6;i++){
        const a=i*circle/6
        ball(x+r*1.069*Math.cos(a),y+h*(j+.04),z+r*1.069*Math.sin(a),.061*r,.061*r,.061*r,silver)
      }
    }
    for(let k of [0,1,2,3,4]){
      const v=j=>[x+r*(.87+.76*Math.sin(j*Math.PI/5)),y+h*(.52+.31*Math.cos(j*Math.PI/5)),z]
      beam(v(k),v(k+1),r*.25,cedar)
    }
    const foam=['#fff0c6','#ffdfa3','#ffedc4']
    cyl(x,y+h,z,r,.21*h,foam[1])
    for(let i=0;i<13;i++){
      const a=circle*i/13
      ball(x+r*.89*Math.cos(a),y+h*(1.02+rand()*.13),z+r*.89*Math.sin(a),r*.34,r*(.29+rand()*.21),r*.32,pick(foam))
    }
    ball(x,y+h*1.22,z,r*.78,r*.53,r*.78,foam[0])
    ball(x-r*.27,y+h*.93,z+r,r*.2,r*.5,r*.19,foam[0])
  }
  // Faceted corner light. Keep the diagonal glazing in local coordinates
  // so the sills and handrail all meet the same pair of timber posts.
  function bay(){
    const P=(u,y,v)=>[W+(u+v)*.707,y,D+(v-u)*.707]
    const Q=(y,t)=>[P(-14,y,t),P(14,y,t),P(14,y,-16),P(-14,y,-16)]
    join(Q(0,17),Q(54,17),deep)
    for(let i=0;i<4;i++){
      const y=13+i*6
      poly([P(-11,y,17.8),P(11,y,17.8),P(11,y+6,17.8),P(-11,y+6,17.8)],['#ffa943','#d86936','#a44d38','#794135'][i])
    }
    for(let k of sides){
      for(let j=-2;j<=2;j++){
        const a=j*9,t=Math.max(-11,-12-a),b=Math.min(11,12-a)
        beam(P(t,25+k*(a+t),18.1),P(b,25+k*(a+b),18.1),1.19,ink)
      }
      beam(P(k*13,0,18),P(k*13,54,18),3.1,chestnut)
      beam(P(k*13,0,19.1),P(k*13,54,19.1),1,oak)
    }
    for(let y of [5,11,39,51]){
      beam(P(-16,y,18),P(16,y,18),3.1,walnut)
      beam(P(-16,y+1.3,19),P(16,y+1.3,19),1.16,cedar)
    }
    // The diagonal bay ends below the upper wall plate. Glazed returns
    // follow the corner instead of suggesting a second-floor doorway.
    for(const k of sides){
      const R=(v,h,d=0)=>P(k*(14+d),h,v)
      for(let i=0;i<4;i++){
        const y=13+i*6
        poly([R(-10,y,.3),R(15,y,.3),R(15,y+6,.3),R(-10,y+6,.3)],['#ffad47','#e5763d','#b35338','#7b4238'][i])
      }
      for(const v of [-10,2,14])beam(R(v,12,.8),R(v,38,.8),1.65,chestnut)
      for(const y of [6,11,25,39,51]){
        beam(R(-14,y,.7),R(18,y,.7),y===25?1.3:2.5,y===25?ink:walnut)
        if(y!==25)beam(R(-14,y+1,1.7),R(18,y+1,1.7),.74,cedar)
      }
    }
    // Three slopes meet the timber corner. The ridge ends at the upper
    // sill and the drip edges project past all three window frames.
    join(Q(52,19),Q(54,19),walnut)
    const rim=[[-17,-16],[-17,21],[17,21],[17,-16]]
    const pt=(i,t)=>P(rim[i][0]*t,65-11*t,rim[i][1]*t)
    for(let i=0;i<3;i++){
      for(let j=0;j<4;j++){
        const a=j/4,b=a+.25,strip=[pt(i,a),pt(i+1,a),pt(i+1,b),pt(i,b)]
        join(strip,strip.map(([x,y,z])=>[x,y-1.6,z]),tiles[(j+2*i)%tiles.length])
        beam(pt(i,b),pt(i+1,b),1.1,'#2b4062')
        for(let n=1;n<=j;n++){
          const at=t=>pt(i,t).map((q,k)=>q+(pt(i+1,t)[k]-q)*n/(j+1))
          beam(at(a),at(b),.55,'#344e75')
        }
      }
      beam(pt(i,1),pt(i+1,1),2.5,deep)
      beam(pt(i,.98),pt(i+1,.98),1.45,cedar)
    }
    for(let i=1;i<3;i++)beam(pt(i,.06),pt(i,1),2.25,oak)
    light(...P(0,19,22),13,.48)
  }
  function tapCask(x,r){
    const y=r+.5,z=D+3
    for(let [d,t,c] of [[0,19,walnut],[3,11,oak],[1,2.7,iron],[15,2.7,iron],[18,1.87,deep],[19,1.23,cedar]])
      disk(0,x,y,z+d,d===19?r-.72:t<4?r+.43:r,c,t,14)
    disk(0,x,y,z+20,r-1.69,walnut,1,14)
    for(let i=-3;i<=3;i++){
      const u=i*r*.21,h=Math.sqrt((r-2.3)**2-u*u)
      box(x+u,y,z+21,r*.185,h*2,.65,i%2?oak:walnut)
    }
    for(let j=0;j<14;j++){
      const a=circle*j/14
      beam([x+r*Math.cos(a),y+r*Math.sin(a),z+4],[x+r*Math.cos(a),y+r*Math.sin(a),z+15],.55,chestnut)
    }
    for(let i of sides)box(x+i*(r-2),1.12,z+10,5,3.1,21,deep)
  }
  function terrace(){
    // A lantern standard, brewery blade sign and a small flower box.
    const x=W+26,z=-50
    box(x,34,z,4.4,68,4.6,chestnut)
    box(x,68,z,5.5,1.5,5.5,oak)
    box(x,70,z,3.2,3.25,3.4,brass)
    box(x,63,z+8,4,3.4,23,walnut)
    beam([x,51,z],[x,62,z+13],2.4,walnut)
    lantern(0,x,54,z+12)
    box(x,42,z,4,3.1,25,chestnut)
    for(let i of sides)box(x,39,z+i*7,.9,7,.85,iron)
    plate(1,z,36,x-1.8,[[-10,0],[10,0],[10,-13],[0,-17],[-10,-13]],3.6,deep)
    plate(1,z,35,x+2,[[-9,0],[9,0],[9,-11],[0,-15],[-9,-11]],.84,oak)
    for(let k of sides)wall(1,z+4*k,29,x+3,1.1,7,1.15,deep)
    for(let i of [26,31])wall(1,z,i,x+3,8.3,1.4,1.1,brass)
    box(W+29,4,D-1,8,8,17,chestnut)
    box(W+29,8,D-1,9,1.6,18,oak)
    for(let j=0;j<14;j++){
      const a=W+26.4+rand()*6,b=D-8+rand()*15
      ball(a,9+rand()*2,b,2.4,2.34,2.25,pick(['#325c37','#4c7738','#7b9839']))
      if(j%3===0){
        ball(a+.5,12.43,b,1.55,1.33,1.58,j%2?'#ee655a':'#fff1ce')
        ball(a+.72,13.6,b+.26,.72,.61,.7,gold)
      }
    }
  }
  function coiledLine(s,u,y,z){
    for(let j=0;j<3;j++){
      const p=a=>[u+(4.1-.56*j)*Math.cos(a),y+(6.4-.75*j)*Math.sin(a),z+j*.9]
      for(let i=0;i<12;i++)bar(s,p(i*circle/12),p((i+1)*circle/12),1.12,j===1?cedar:pine)
    }
    wall(s,u,y+6.5,z,2.34,1.98,6,deep)
    bar(s,[u+2,y-4,z+2],[u+3,y-10,z+2],1.04,pine)
  }
  function innFront(){
    bay()
    for(let x of [-57,48]){
      opening(0,x,25,D,x>0?21:26,23,true)
      for(let k of sides)wall(0,x+18*k,30,D+1,3.3,58,4.6,chestnut)
    }
    door(0,4,D)
    // The blue split valance hangs below the guild bunting at the lintel.
    for(let i=0;i<7;i++){
      const u=4+(i-3)*5.2,h=12+Math.abs(i-3)*1.85
      const v=[[-2.7,0],[2.7,0],[2.7,-h+3],[0,-h],[-2.7,-h+3]]
      plate(0,u,40,D+7,v,1.3,i%2?'#2a5998':'#3769ad')
      plate(0,u,41,D+8.4,v.map(([x,y])=>[x,y*.64]),.53,indigo)
      plate(0,u,40-h,D+8.4,[[-2.7,6],[2.7,6],[2.7,3],[0,0],[-2.7,3]],.67,'#5a9ad3')
      disk(0,u,40-h+4.3,D+9.12,.92,'#adcde0',.44,6)
    }
    for(let k of sides){
      const x=4+k*26
      lantern(0,x,28,D+3)
      beam([x,39,D+3],[x,50,D+19],2.9,walnut)
    }
    for(let j=0;j<4;j++){
      const z=D+5.45+5.4*j,y=57.5-1.74*j
      const v=[[ -27,y+1,z-2.7],[35,y+1,z-2.7],[35,y-.85,z+2.7],[-27,y-.85,z+2.7]]
      join(v,v.map(([x,y,z])=>[x,y-1.6,z]),j%2?oak:walnut)
    }
    box(4,50.5,D+24.4,63,3.4,2,deep)
    swag(0,4,50.41,D+25.6,59,1.5,9)
    // The beer garden is carried by separate pegs and planks on the east wall.
    for(let z of [-34,34]){
      opening(1,z>0?27:z,28,W,z>0?17:24,22,true)
      group('deck')
      const x=W+17
      cyl(x,7,z,2.78,14,walnut)
      cyl(x,1.2,z,6.2,2.4,chestnut)
      cyl(x,14,z,11.89,2.6,chestnut,12)
      cyl(x,14.3,z,12.1,2,gold,12)
      cyl(x,15.24,z,12.4,1.47,z<0?ochre:teal,12)
      tankard(x,16.02,z,2.3,3.9)
      for(let k of sides){
        const a=z+k*15.8
        for(let i of sides)box(x+i*2.6,4,a,1.96,8,3,walnut)
        cyl(x,8,a,4.5,2.4,oak,10)
      }
      group('frame')
    }
    opening(1,0,27,W,17,26,false)
    group('deck')
    tapCask(-61,12.7);tapCask(-36,11.4)
    terrace()
    group('frame')
    lantern(1,15,34,W+4)
    lantern(1,-51,34,W+4)
  }
  function innUpper(){
    for(let k of sides){
      const x=4+k*53
      opening(0,x,88,D,21,22,false,true)
      // Juliette balustrades return to the timber sill on either side.
      box(x,73,D+7,32,2.6,11,chestnut)
      for(let j=-3;j<=3;j++)box(x+4.74*j,78.5,D+11,1.65,11,1.9,walnut)
      box(x,84,D+11,33,2.4,3.7,oak)
      for(let a of sides)box(x+15*a,84,D+6,2.4,2.5,11,oak)
    }
    for(let x of [-21,29])box(x,90,D+2,5,52,5,chestnut)
    swag(0,4,112,D+6,148,7,15)
    flag(0,-70,102,D+6,15,30,indigo)
    box(4,87,D+5,41,43,4,chestnut)
    for(let i=-2;i<=2;i++)box(4+7.76*i,87,D+7,7.43,40,2.3,pick(wood))
    tankard(2,65,D+18,14.8,25.5)
    lantern(0,5,116,D+5)
    for(let z of [-37,0,37])opening(1,z,88,W,19,20,z!==0)
    for(let [z,c] of [[-18,teal],[17,crimson],[51,ochre]])flag(1,z,111,W+6,16,37,c)
  }
  function innRoof(){
    roof(0,0,0,89,66,116,36)
    oculus(0,0,131,59,9,false)
    // The dormer opens onto the eastern pitch. The bull's-eye is recessed
    // behind a segmented, projecting oak rim rather than a crossbar window.
    const z=5
    roof(1,z,51,26,17,142,16,true)
    box(63,134,z,3.6,18,45,walnut)
    for(let a=-4;a<=4;a++)box(65,134,z+4.64*a,1.86,19,4.5,'#cc8654')
    for(let k of sides){
      box(52,135,z+k*21,25,15,4,walnut)
      box(65,134,z+k*21,5.1,20,4.3,deep)
      box(67.5,134,z+k*21,1,20,2.5,chestnut)
      beam([67,143,z+k*23],[67,157,z],3.6,oak)
    }
    box(64,125,z,7,3.5,46,chestnut)
    box(67,126.45,z,3.2,.92,46,cedar)
    for(let [r,x,c] of [[13.4,66,deep],[12.4,67,oak],[11,68,chestnut],[8.8,69,ink],[7.7,69.3,'#53333a']])
      disk(1,z,138.5,x,r,c,1.4,20)
    for(let i=0;i<20;i++){
      const at=(j,r)=>[70,138.5+Math.sin(j*circle/20)*r,z+Math.cos(j*circle/20)*r]
      const f=[at(i,8.6),at(i,11.7),at(i+.96,11.7),at(i+.96,8.6)]
      join(f,f.map(([x,y,z])=>[x+2.1,y,z]),i%4?walnut:oak)
    }
    for(let i of [-1,0,1])box(70.9,138.5,z+i*3.57,.58,13,.74,ink)
    chimney(53,-46,118,159,18)
  }
  // A free-standing round kiln. Each course is a ring of wedge-shaped blocks,
  // leaving an arched mouth open towards the square.
  function kiln(){
    const cx=-19,cz=81
    const R=(a,r,y)=>[cx+Math.sin(a+Math.PI/4)*r,y,cz+Math.cos(a+Math.PI/4)*r]
    const rock=['#797175','#746a6a','#847979','#8d8280','#877d79','#8c8180']
    const heights=[-6,1,7,13,19,25,31,36,41,46,53,60,67,74,81,88,95,102]
    const radii=  [31,32,32,32,31,29,27,24,22,20,19,18,17,16,15,15,15,15]
    for(let j=0;j<heights.length-1;j++){
      const y=heights[j],yt=heights[j+1],r=radii[j],rt=radii[j+1]
      const n=r>20?22:14,step=circle/n
      const inner=(t,u,w,lo,hi)=>[R(lo,u,t),R(hi,u,t),R(hi,u-w,t),R(lo,u-w,t)]
      for(let i=0;i<n;i++){
        const a=step*(i+(j%2)*.5),mid=Math.cos(a+step*.5)
        if(j>0&&mid>(j<=3?.81:j===4?.88:j===5?.96:1))continue
        const lo=a+.006,hi=a+step-.006
        join(inner(y,r,6,lo,hi),inner(yt-.28,rt,6,lo,hi),pick(rock))
      }
    }
    cyl(cx,26,cz,15,50,ink,16)
    for(let i=0;i<47;i++){
      const v=rand()-.5,x=v*28,z=rand()*5+23,h=4+rand()*11*(1-Math.abs(v))
      const X=cx+(z+x)*.707,Z=cz+(z-x)*.707
      ball(X,h*.49+1,Z,2.75,h*.51,2.6,pick(['#f67326','#ee441c','#ffa630','#ffcc45','#ff7426']))
      if(i%3===0)ball(X,h+4*rand(),Z,.68,1.07,.68,cream)
    }
    light(...R(0,27,10),34,2.33)
    // A fan of lighter voussoirs identifies the mouth at a distance.
    const point=(a,t)=>[cx+(t*Math.cos(a)+27)*.707,6+t*Math.sin(a),cz+(27-t*Math.cos(a))*.707]
    for(let i=0;i<11;i++){
      const a=i*Math.PI/11,b=a+Math.PI/11-.018
      const f=[point(a,16),point(b,16),point(b,22),point(a,22)]
      join(f,f.map(([x,y,z])=>[x+3.4,y,z+3.4]),pick(stone))
    }
    for(let j=0;j<8;j++){
      const a=(j-4)*.165,b=a+.16
      const q=[R(a,24,1),R(b,24,1),R(b,34,1),R(a,34,1)]
      join(q,q.map(([x,y,z])=>[x,y-6,z]),pick(rock))
    }
    for(let j=0;j<15;j++){
      const a=j*circle/15,b=a+circle/15-.009
      const q=[R(a,18,49),R(b,18,49),R(b,29,49),R(a,29,49)]
      join(q,q.map(([x,y,z])=>[x,y-2,z]),pick(wood))
      if(j%3===0)beam(R(a,20,38),R(a,27,47),2.8,chestnut)
    }
    for(let j=0;j<12;j++){
      const a=j*circle/12,b=a+circle/12-.017
      const q=[R(a,10,102),R(b,10,102),R(b,19,102),R(a,19,102)]
      join(q,q.map(([x,y,z])=>[x,y+6,z]),pick(stone))
    }
    cyl(cx,99,cz,12,2,ink,12)
    flag(0,cx+5,102,cz+18,25,37,'#524355')
    const a=(u,v,w,h)=>box(cx+5+u,v,cz+20,w,h,1.1,gold)
    a(0,92,11,4);a(0,86,2.1,9);a(0,80,15,2);a(0,77.8,8,2.8);a(0,75,10,2)
  }
  function shield(z,y,x,k){
    const colors=[iron,indigo,'#7c2735']
    for(let [r,c,d] of [[7.8,ink,0],[7.2,steel,1],[5.6,colors[k],2],[1.68,silver,3]])disk(1,z,y,x+d,r,c,1.6,10)
    for(let i=0;i<4;i++){
      const a=circle*i/4
      ball(x+3.82,y+5*Math.cos(a),z+5*Math.sin(a),.72,.78,.78,brass)
    }
    if(k===1)for(let j of sides)
      bar(1,[z+3*j,y-3,x+4],[z-3*j,y+3,x+4],1.1,gold)
  }
  function smithyard(){
    group('deck')
    kiln()
    for(let x of [33,40,48]){
      const h=31+(x%6)*2
      beam([x+2,0,D+12],[x-2,h,D+6],1.4,deep)
      const y=h-1
      plate(0,x-2,y,D+6,[[-2,-2],[0,7],[2,-2],[0,-5]],1.45,silver)
      box(x-2,y-4,D+6,1.94,3.4,2.15,brass)
    }
    group('frame')
    for(let i=0;i<3;i++){
      const z=-19+i*19
      shield(z,i===1?60:51,W+16,i)
    }
    group('deck')
    barrel(25,0,D+20,6.6,13)
    box(56,4,D+11,12,8,11,oak)
    box(56,9,D+11,15,2,13,iron)
    box(56,12,D+11,9,5,8,steel)
    box(56,16,D+11,19,4,8,iron)
    box(56,18,D+11,19,1.2,8.5,steel)
    plate(0,46,18,D+8,[[0,.5],[0,-4],[-7,.5]],6,iron)
    beam([49,20,D+9],[59,20,D+15],1.78,cedar)
    box(59,20,D+15,3.2,3.41,6.6,iron)
    box(59,20,D+18,3.27,3.43,1.53,steel)
    group('frame')
  }
  function fishSign(){
    const x=W+16
    for(let k of sides)wall(1,k*11,53,x,1,11,1,brass)
    const fishShape=[[-17,0],[-14,4],[-6,6.9],[3,5],[11,0],[3,-5],[-6,-5]]
    plate(1,0,47,x,fishShape,2.8,iron)
    plate(1,0,47,x+2.6,fishShape.map(([i,j])=>[i*.91,j*.85]),1,'#78a2b9')
    plate(1,0,47,x,[[7,0],[16,-6],[15,0],[16,6]],2.9,'#83abc1')
    plate(1,0,47,x+3.62,[[-14,-1],[7,-1],[-5,-4.2]],.71,silver)
    disk(1,-10,48,x+3.82,1.45,ink,.8,8)
    disk(1,-10,48.59,x+4.69,.53,cream,.49,6)
    bar(1,[-6,50,x+4],[-6,44,x+4],1.1,iron)
    bar(1,[-3,46,x+4],[3,46,x+4],1.15,silver)
  }
  function creel(x,z,h){
    cyl(x,h/2,z,7,h,walnut,10)
    for(let j=0;j<8;j++)cyl(x,h*(j+.5)/8,z,7.44,h/11,cedar,10)
    for(let k=0;k<10;k++){
      const a=circle*k/10
      box(x+7.33*Math.cos(a),h/2,z+7.33*Math.sin(a),.93,h,1.1,chestnut)
    }
    cyl(x,h,z,6,.82,deep,10)
    for(let i=0;i<5;i++){
      const u=x-4+rand()*8,v=z-3+rand()*6
      ball(u,h+1+rand()*3,v,1.62,4.7,1.5,pick([silver,'#91a9b8','#a3b6cb']))
      for(let k of sides)beam([u,h+4,v],[u+2*k,h+8,v],1.5,steel)
    }
  }
  function fishingYard(){
    // Actual hanging rope lattice, draped between a pair of mooring posts.
    const z=D+18
    for(let x of [-69,-26]){
      box(x,22,z,3.4,44,4,walnut)
      box(x,44,z,4,1.1,4,cedar)
      for(let k=0;k<3;k++)cyl(x,36+k*1.5,z,3,1.2,pine,8)
    }
    const rope=(i,j)=>[-69+43*i,39-4*i*(1-i)*(11+15*j),z+2+5*j]
    for(let j=0;j<=6;j++)for(let i=0;i<10;i++){
      beam(rope(i/10,j/6),rope((i+1)/10,j/6),j===0?1.4:.62,pine)
      if(j>0)beam(rope(i/10,j/6),rope(i/10,(j-1)/6),.66,sail)
    }
    for(let i=1;i<=4;i++)ball(...rope(i/5,1),2.4,3.4,2.23,i%2?crimson:sail)
    for(let x of [-22,-17]){
      box(x,33,z,1,15,1,oak)
      ball(x,26,z,1.9,5.5,1.8,'#b4bacf')
      for(let k of sides)beam([x,30,z],[x+2.1*k,34,z],1.57,'#8ba3b8')
    }
    const X=14
    for(let k of sides){
      box(X+26*k,18,D+30,2.1,36,2.3,chestnut)
      box(X+26*k,30,D+30,3,2.6,3.1,cedar)
      beam([X+k*26,43,D+3],[X+k*26,32,D+31],2.6,deep)
    }
    box(X,32,D+30,55,2.6,2.4,deep)
    for(let i=0;i<7;i++){
      const x=X-26.95+i*7.7,col=i%2?'#d59b4d':'#ac4840'
      const vertices=(y,z)=>[[x,y,z],[x+7.75,y,z]]
      const a=vertices(44,D+3),b=vertices(36,D+16),c=vertices(33.2,D+32)
      for(let q of [[a[0],a[1],b[1],b[0]],[b[0],b[1],c[1],c[0]]])
        join(q,q.map(([u,v,w])=>[u,v-1.21,w]),col)
      plate(0,x+3.85,33.2,D+32,[[-3.85,0],[3.85,0],[3.85,-4],[0,-6],[-3.85,-4]],.73,col)
    }
    for(let x of [2,26]){
      box(x,6,D+22,23,10,17,chestnut)
      for(let j=0;j<3;j++)box(x,3+j*3.4,D+30,23.3,2.98,1.85,oak)
      box(x,11,D+22,21,.72,15,iron)
      for(let a=-2;a<=2;a++){
        const u=x+a*4.14
        ball(u,12,D+22,1.7,1.54,5,silver)
        for(let k of sides)beam([u,11.82,D+18],[u+1.25*k,12,D+15],1.36,'#86a6bb')
        ball(u+.8,13.21,D+24,.42,.58,.48,ink)
      }
    }
    group('deck')
    creel(52,D+12,16);creel(-37,D+7,14)
    barrel(71,0,D+10,8,19);barrel(-60,0,D+8,7,13)
    group('frame')
    for(let i=0;i<2;i++){
      const x=60+i*5,h=i?32:39
      box(x,41,D+7,.88,2*(41-h),.86,sail)
      ball(x,h,D+7,2.3,3.86,2.5,crimson)
      cyl(x,h-.7,D+7,2.62,2.4,sail)
    }
  }
  // The set-back upper storey leaves room for individual return roofs instead
  // of a full intersecting roof across the bedroom and its stair landing.
  // Hip returns use the actual top and bottom rectangles. Each course ends
  // at the same hip as its neighbour, even when the upper room is offset.
  function lean(s,center,start,end,width,y,fall,lowerCenter=center,lowerWidth=width){
    const rows=Math.ceil((end-start)/7)
    const p=(u,t,d)=>plane(s,center+(lowerCenter-center)*t+u*(width+(lowerWidth-width)*t),y-t*fall+d,start+(end-start)*t)
    const field=d=>[p(-.5,0,d),p(.5,0,d),p(.5,1,d),p(-.5,1,d)]
    join(field(-3),field(0),ink)
    for(let j=0;j<rows;j++){
      const t=j/rows,v=(j+1)/rows,cols=Math.ceil((width+(lowerWidth-width)*v)/11.5)
      for(let i=0;i<cols+j%2;i++){
        const a=Math.max(-.5,(i-.5*(j%2))/cols-.5)+.016/cols
        const b=Math.min(.5,(i+1-.5*(j%2))/cols-.5)-.016/cols
        const f=[p(a,t,.34),p(b,t,.34),p(b,v,1.8),p(a,v,1.8)]
        join(f,f.map(([x,y,z])=>[x,y-1.8,z]),pick(tiles))
        const dw=.077/cols
        if(rand()>.35)poly([p(a+dw,v-.07/rows,1.77),p(b-dw,v-.07/rows,1.77),p(b-dw,v,1.92),p(a+dw,v,1.92)],trim)
      }
    }
    for(let k of sides)beam(p(k/2,0,.91),p(k/2,1,.91),3.14,chestnut)
    wall(s,lowerCenter,y-fall-1.55,end,lowerWidth+3,3.34,3,deep)
    wall(s,lowerCenter,y-fall,end,lowerWidth+3,1.04,3,walnut)
  }
  function workshopFront(){
    door(1,0,W)
    for(let k of sides){
      lantern(1,k*28,31,W+3)
      wall(1,k*38,31,W+1.7,3.3,59,4.5,chestnut)
    }
    if(forge){
      opening(0,1,32,D,20,18,true)
      lantern(0,21,32,D+4)
      smithyard()
    }else{
      opening(0,-47,31,D,21,17,false)
      fishSign()
      coiledLine(1,36,25,W+6)
      coiledLine(0,46,27,D+4)
      fishingYard()
    }
    // Low independent pediment over the street door.
    roof(1,0,79,36,10,51,22,true)
    const y=fish?81:75
    for(let s of [0,2])lean(s,(x1+x2)/2,s?-z1:z2,62,x2-x1,y,y-58,0,164)
    for(let s of [1,3])lean(s,(z1+z2)/2,s===1?x2:-x1,82,z2-z1,y,y-58,0,124)
    if(fish){
      // Net-drying shed projects beyond the market awning.
      lean(0,-45,61,D+27,72,59,11,-45,76)
      for(let x of [-69,-26]){
        box(x,46.5,D+18,3.3,8,3.32,walnut)
        beam([x,38,D+18],[x,52,D+5],2.2,chestnut)
      }
    }
  }
  function workshopUpper(){
    const w=x2-x1,n=3
    for(let i=0;i<n;i++)opening(0,x1+w*(i+.5)/n,fish?93:91,z2,15,fish?13:16,i%2===0,true)
    for(let z of [z1+(z2-z1)/4,z2-(z2-z1)/4])opening(1,z,91,70,15,fish?14:18,z>0)
    swag(1,(z1+z2)/2,fish?108:111,78,z2-z1-2,8,7)
  }
  function workshopRoof(){
    const z=(z1+z2)/2,x=(x1+x2)/2
    roof(1,z,x,(z2-z1)/2+9,(x2-x1)/2+9,fish?111:116,forge?39:36)
    oculus(1,z,forge?129:123,72,9,!forge)
    chimney(fish?x-13:-15,z+19,116,fish?153:162,16)
    if(forge)chimney(21,15,120,155,13)
  }
  function floor(x1,x2,z1,z2,y){
    const n=Math.ceil((x2-x1)/8),w=(x2-x1)/n
    box((x1+x2)/2,y-3,(z1+z2)/2,x2-x1,4,z2-z1,deep)
    for(let i=0;i<n;i++)
      box(x1+w*(i+.5),y-1,(z1+z2)/2,w-.19,2,z2-z1,pick(wood))
  }
  function foundation(){
    floor(-W,W,-D,D,0)
    for(let s=0;s<4;s++){
      const w=s%2?D:W,r=s%2?W:D
      for(let j=0;j<2;j++){
        for(let a=-w;a<w;){
          let d=Math.min(w-a,9+Math.floor(rand()*9))
          wall(s,a+d/2,-1.65-3.34*j,r,d-.41,3.14,4.6,pick(stone))
          a+=d
        }
      }
    }
    for(let i=0;i<3;i++){
      const r=(inn?D:W)+4+i*5,y=-i*2.25
      wall(inn?0:1,inn?4:0,y-1.31,r,50+i*4,2.6,6.1,inn?iron:deep)
      for(let j=-2;j<=2;j++){
        const w=10+i*.8
        wall(inn?0:1,(inn?4:0)+j*w,y-.55,r,w-.26,1.89,6,inn?pick(stone):oak)
      }
    }
    if(inn){
      floor(W,W+34,-D,D+8,0)
      floor(W-13,W,D,D+19,0)
      floor(W,W+21,D+8,D+19,0)
      floor(-W,-22,D,D+26,0)
      for(let z of [-D,0,D])box(W+32,-1.7,z,5.4,10.4,5.4,walnut)
      for(let x of [-W,-23])box(x,-1.7,D+24,5.4,10.4,5.4,walnut)
    }else{
      floor(-W,45,D,D+31,0)
      floor(45,W+7,D,D+19,0)
      for(let x of [-W,-32,10,43])box(x,-3,D+30,4.6,7,5,walnut)
      box(W+6,-3,D+17,4.6,7,5,walnut)
      if(forge)floor(60,W+10,-D,-30,-2)
    }
  }
  group('deck')
  foundation()
  group('frame')
  shell(0,0,W*2,D*2,0,61)
  if(inn)innFront()
  else workshopFront()
  group('upper')
  // Omit the stairwell from the floor geometry itself.
  floor(x1,43,z1,z2,64);floor(63,x2,z1,z2,64)
  floor(43,63,z1,-43,64);floor(43,63,10,z2,64)
  shell((x1+x2)/2,(z1+z2)/2,x2-x1,z2-z1,64,fish?111:116)
  if(inn)innUpper()
  else workshopUpper()
  group('roof')
  if(inn)innRoof()
  else workshopRoof()
}

// First floor of the Blue Lantern. Positive x and z face the default camera.
// The counter, music corner, dragon trophy, brick hearth, benches, two tables
// and three carpets share the old room's plan. The stair run on the right
// and the door-to-counter aisle remain clear.
function tavernRoom(g){
 if(g.spacious){
   const fit={
     'Minstrel stage':[-115,-93],'Minstrel pennants':[-118,-106],
     'Blue Lantern bar':[-131,13],'Cask pyramid':[-146,31],
     'Bottle shelves':[-150,10],'Bar runner':[-111,16],
     'Taproom garland':[-151,-6],'Azure dragon':[-148,30],
     'Lantern west':[-149,-31],'Lantern north':[-53,-103],
     'Lantern medallion':[-45,-16],'Hearth':[38,-98],'Oak casks':[12,-99]
   }
   for(let i=0;i<4;i++)fit['Taproom stool '+(i+1)]=[-119,1+i*10]
   return fittedHall(g,fit,tavernRoom)
 }
 const {box:B,beam:L,ball:O,cyl:C,poly:P,light}=g
 const walls=shopWalls(g)
 const ink='#3c2231',shadow='#492535',dark='#572932',wood='#793833',oak='#9e4c35',cedar='#b26944',honey='#dc884c',gold='#f5b33e',brass='#bf762e',shine='#ffe8a4'
 const wine='#751f37',red='#a53343',rose='#c94553',cream='#efc797',ivory='#fbe3c4',moss='#42603b',leaf='#779448'
 const blu='#2b3d67',indigo='#3a3253',plum='#51355d',teal='#226263',sea='#32817b',iron='#55404c',steel='#8c7b86',rim='#caa89a'
 const TAU=Math.PI*2
 const part=(id,x,z,w,d,type,fn)=>g.part(id,x,z,w,d,0,type,()=>fn(x,z))
 function beer(x,y,z){
  C(x,y+1.6,z,1.43,3.2,wood,8)
  for(const h of [.45,2.72])C(x,y+h,z,1.59,.52,iron,8)
  C(x,y+3.27,z,1.4,.58,shine,8)
  O(x+.65,y+3.65,z-.25,.63,.62,.68,ivory)
  for(const h of [1,2.49])B(x+1.7,y+h,z,1.58,.54,.57,honey)
  B(x+2.4,y+1.76,z,.46,1.93,.58,cedar)
 }
 function bottle(x,y,z,tint=teal){
  C(x,y+1.9,z,1,3.8,tint,8)
  C(x,y+2,z,1.08,1.67,cream,8)
  C(x,y+4.64,z,.57,1.95,tint,8)
  C(x,y+5.76,z,.68,.52,brass,8)
  B(x+.46,y+3.15,z+.72,.33,.9,.33,shine)
 }
 function candle(x,y,z){
  C(x,y+.27,z,1.74,.54,brass)
  C(x,y+1.85,z,.91,3.1,ivory)
  O(x,y+4.24,z,.69,1.18,.69,'#ff9e28')
  O(x+.27,y+4.03,z+.24,.39,.89,.43,'#fffcca')
  light(x,y+4.1,z,10,.85)
 }
 function barrel(x,z,y=0){
  C(x,y+5.79,z,5.3,11.58,wood,12)
  for(let a=0;a<12;a++){
   const q=a*TAU/12,dx=Math.cos(q),dz=Math.sin(q)
   const start=[x+dx*4.67,y+.7,z+dz*4.67],mid=[x+dx*5.26,y+5.76,z+dz*5.26]
   L(start,mid,1.72,a%2?oak:cedar);L(mid,[start[0],y+10.8,start[2]],1.72,a%2?oak:cedar)
  }
  for(const h of [1,4,8.4,10.8])C(x,y+h,z,h>3&&h<9?6.31:5.93,1.24,iron,12)
  C(x,y+11.4,z,5.43,.86,honey,12)
  C(x,y+11.86,z,4.61,.41,oak,12)
 }
 function cloth(x,z,w,d,col,border=gold,y=.11){
  B(x,y,z,w,.13,d,col)
  for(const inset of [.52,1.2]){
   for(const s of [-1,1]){
    B(x,y+.1,z+s*(d/2-inset),w-2*inset,.13,.24,border)
    B(x+s*(w/2-inset),y+.1,z,.24,.13,d-2*inset,border)
   }
  }
  for(const a of [-1,1])for(const b of [-1,1]){
    for(let n=0;n<4;n++)B(x+a*(w/2-2.2-(n%3)),y+.15,z+b*(d/2-2.2-Math.floor(n/3)),.64,.12,.64,border)
  }
 }
 function stool(x,z){
  for(const a of [-1,1])for(const b of [-1,1])L([x+1.9*a,6,z+1.9*b],[x+2.45*a,0,z+2.45*b],1.16,wood)
  C(x,5.6,z,3.8,1.66,dark,12);C(x,6.6,z,3.8,1.03,cedar,12)
  C(x,7.13,z,3.06,.22,oak,12)
 }
 function table(x,z,w,d){
  for(const a of [-1,1])for(const b of [-1,1]){
   const u=x+(w/2-2)*a,v=z+(d/2-2)*b
   B(u,5.9,v,2.3,11.8,2.3,dark)
   B(u,1.22,v,2.64,1.74,2.64,cedar);B(u,9.14,v,2.8,2.51,2.8,oak)
  }
  B(x,10,z,w,2,d,dark)
  for(let j=0;j<4;j++)B(x,11.47,z+(j-1.5)*d/4,w+.4,1.63,d/4-.16,j%2?oak:'#a45338')
  B(x,12.32,z+d/2-.4,w,.18,.71,cedar)
  B(x+w/2-.32,12.31,z,.64,.21,d,honey)
 }
 function bench(x,z,w){
  for(const a of [-1,1]){
   B(x+(w/2-2)*a,3,z,1.7,6,4.53,wood)
   B(x+(w/2-2)*a,1,z,2.4,1.63,5.23,oak)
  }
  B(x,5.92,z,w,2.3,5.68,dark)
  B(x,7.1,z,w,.96,5.78,oak)
  B(x,7.63,z+2.29,w,.18,.52,cedar)
 }
 // Concert alcove at the back corner, reached by a single shallow step.
 part('Minstrel stage',-36,-30,48,28,'floor',(x,z)=>{
   B(x,1.42,z,48,2.84,28,dark)
   for(let k=0;k<7;k++)B(x,3.31,z-12+4*k,47.8,1.4,3.78,k%2?oak:wood)
   B(x,2.9,z+14,48,1.5,1.24,cedar)
   B(x+24,3,z,1.35,1.81,28,cedar)
   B(x+6,1.1,z+15.68,19,2.2,3.3,oak);B(x+6,2.14,z+17.13,19,.37,.64,honey)
   cloth(x+5,z+3,27,18,teal,brass,4.14)
   barrel(-53,-36,4)
   barrel(-20,-37,4)
   C(-53,18.1,-36,2.4,4,oak)
   for(let k=0;k<6;k++){
    const a=k*TAU/6
    O(-53+Math.cos(a)*1.9,21,-36+Math.sin(a)*1.9,1.63,2.6,1.36,k%2?leaf:moss)
   }
   // Standing harp
   const hx=-31,hz=-38
   B(hx,5.8,hz,11,2.84,5.17,brass)
   L([hx-5,6,hz],[hx+3,24,hz],1.95,oak)
   L([hx+5,6,hz],[hx+5,24,hz],1.47,gold)
   L([hx-5,7,hz],[hx-6,23,hz],1.85,honey)
   for(let i=0;i<7;i++){
    const v=hx-4.22+i*1.43
    L([v,7,hz+.96],[v,22+Math.sin(i*1.17),hz+.96],.31,shine)
    if(i<6)L([v,22+Math.sin(i*1.17),hz],[v+1.52,22+Math.sin((i+1)*1.17),hz],1.81,gold)
   }
   // Lute with carved sound hole
   O(-44,8.4,-36,3.5,4.4,1.67,cedar);O(-44,8.4,-34.95,3.19,4,.81,honey)
   L([-44,9,-36],[-47,21,-36],1.31,dark);O(-47,21,-36,1.6,1.42,.99,oak)
   O(-44,9,-34.24,1.19,1.28,.29,ink)
   B(-44,6.91,-34.13,2.81,.42,.42,dark)
 })
 // Bronze-rimmed plum carpet. Leave routes on all sides of it.
 part('Lantern medallion',-7,-2,37,37,'rug',(x,z)=>{
  for(const [i,r,c] of [[0,18.45,ink],[1,18,brass],[2,17.49,gold],[3,16.89,indigo],[4,16.07,plum]])C(x,.097+i*.05,z,r,.083,c,40)
  for(let i=0;i<32;i++){
   const a=i*TAU/32
   B(x+Math.cos(a)*17.06,.32,z+Math.sin(a)*17.06,.51,.13,.51,shine)
  }
 })
 // Bar parallel to left wall, maid stands at (-52,-6) in the aisle.
 part('Blue Lantern bar',-41,13,12,50,'floor',(x,z)=>{
  B(x,6.35,z,9,12.7,49,dark)
  for(let k=0;k<12;k++)B(x+4.72,6.88,z+(k-5.5)*4,1.05,9.4,3.69,k%2?wood:oak)
  for(const h of [1.9,11.6])B(x+4.95,h,z,1.23,1.42,49.2,cedar)
  for(const v of [-23,-9,8,23]){B(x+5.18,6.55,z+v,1.17,12.87,1.8,wood);B(x+5.8,10.38,z+v,.65,.74,.74,brass)}
  B(x,13.05,z,11.55,2.67,50.48,shadow)
  for(let j=0;j<3;j++)B(x+(j-1)*3.84,14.61,z,3.71,1.68,50.74,j===1?oak:cedar)
  B(x+5.61,15.53,z,.45,.27,50.81,honey)
  B(x+7.05,3.71,z,.8,.84,48.39,brass)
  for(const q of [-21,0,21])B(x+6.21,3.71,z+q,2.03,.86,.86,iron)
  candle(x-1,15.49,31)
  beer(x+1,15.49,18);beer(x-2,15.49,14)
  bottle(x+2,15.49,24,teal)
  bottle(x,15.49,8,wine)
 })
 part('Cask pyramid',-56,31,12,24,'floor',(x,z)=>{
  barrel(x,z-6);barrel(x,z+6)
  barrel(x,z,12)
 })
 if(walls.left)part('Bottle shelves',-60,10,5,23,'wall',(x,z)=>{
  for(const y of [10,19,28]){
   B(x,y,z,5.8,1.71,21,wood)
   B(x+2.89,y+.34,z,.55,1.12,21,cedar)
   for(let k=0;k<5;k++)bottle(x+.25,y+.9,z-8+k*4,[teal,indigo,wine,moss][(k+Math.floor(y))%4])
  }
 })
 for(let k=0;k<4;k++)part('Taproom stool '+(k+1),-29,1+k*10,8,8,'floor',stool)
 part('Bar runner',-21,16,9,37,'rug',(x,z)=>cloth(x,z,9,37,red,brass))
 // Two separate dining sets along the right, flanking the entry path.
 for(const [n,x,z] of (g.hall?[[1,-80,25],[2,77,63],[3,-32,-64],[4,77,12],[5,-124,-45]]:[[1,0,30],[2,46,28]])){
  part('Dining carpet '+n,x,z,29,28,'rug',(x,z)=>cloth(x,z,29,31,wine,n===1?brass:sea))
  part('Taproom table '+n,x,z,22,12,'table',(x,z)=>{
    table(x,z,22,12);candle(x+.4,12.41,z-1);beer(x-6,12.41,z+2.2)
    if(n===1){beer(x-3.5,12.41,z-2.4);C(x+7,12.61,z+.2,1.8,.74,honey);O(x+7,13.67,z+.2,1.15,.83,1.16,cream)}
    else{beer(x+5,12.41,z-1.94);bottle(x+6.2,12.41,z+1.82)}
  })
  for(const k of [1,-1])part('Long bench '+n+(k===1?'a':'b'),x,z+10.38*k,20,6,'floor',(x,z)=>bench(x,z,20))
 }
 // Chunky masonry, glowing coals, irregular flames and a curved arch.
 part('Hearth',21,-34,37,20,'floor',(x,z)=>{
   const bricks=['#9c7d76','#b3907f','#957578','#a08079','#896f73']
   const stone=(j)=>bricks[(j*7+50)%bricks.length]
   B(x,14.5,z-4,31,29,8,iron)
   if(!walls.back)for(let r=0;r<6;r++)for(let i=0;i<3;i++){
     B(x+(i-1)*10.32,2.32+r*4.81,z-8.51,10.13,4.62,1.33,stone(i+r))
     B(x+(i-1)*10.32,4.35+r*4.81,z-9.23,10.02,.39,.26,rim)
   }
   B(x,11.5,z+1,18,20,.6,ink)
   B(x,28,z+1.18,28,5,10,iron)
   for(let r=0;r<5;r++){
    for(const k of [-1,1]){
      B(x+k*12.19,3+r*5,z+1,6.74,4.93,13.64,stone(r+k))
      B(x+k*12.19,4.91+r*5,z+7.93,6.73,.68,.45,rim)
      B(x+k*15.35,3+r*5,z+5.12,.55,4.8,4.64,stone(2*r+1-k))
    }
   }
   for(let a=0;a<9;a++){
    const arch=(i,r,k)=>[x+Math.cos(Math.PI*i/9)*r,14+Math.sin(Math.PI*i/9)*r,z+k]
    const u=a+.04,v=a+.96
    const sliver=(k)=>[arch(u,8,k),arch(u,13,k),arch(v,13,k),arch(v,8,k)]
    g.join(sliver(3),sliver(8.95),a===4?rim:stone(a))
   }
   for(let i=0;i<5;i++)B(x+(i-2)*6.62,1.59,z+7,6.5,3.2,8.13,stone(i))
   B(x,29,z+2,36,3.14,17,wood)
   B(x,30.5,z+2,36.65,.92,17.07,cedar)
   B(x,31,z+10.21,36.78,.45,.87,honey)
   if(walls.back){
    for(let i=0;i<6;i++)B(x,33+i*4,z-3.68-i*.42,30-i*2,3.9,8,stone(i))
    for(const k of [-1,1]){
     L([x+3*k,43,z+2],[x+6*k,51,z+2],1.33,oak);L([x+5*k,50,z+2],[x+8*k,52,z+2],.88,cream)
    }
    C(x,41,z+1,3.66,4.1,steel)
    O(x,47,z+1,4.83,3.08,4.26,steel)
    for(const s of [-1,1])O(x+s*2,47,z+4.2,.84,.92,.77,ink)
   }
   candle(x+10,31,z+6);candle(x-10,31,z+6)
   for(let i=0;i<7;i++){
    const u=x+(i-3)*2.1,h=[5,9,15,12,18,8,6][i]
    O(u,4.2,z+5,2,1.72,1.89,i%2?wood:dark)
    for(const [scale,w,c,a] of [[1,2.53,'#dd3715',0],[.76,1.9,'#ff7619',1],[.45,1.6,'#ffcb2c',2],[.24,1.1,'#fff3a2',3]])
     O(u,6+h*scale*.5,z+4+a,w,h*scale*.6,1.71,c)
   }
   light(x,11,z+8,32,1.8)
 })
 part('Oak casks',-1,-36,12,12,'floor',(x,z)=>{barrel(x,z);bottle(x,12,z)})
 // The Blue Lantern's horned dragon trophy, sculpted from faceted solids.
 if(walls.left)part('Azure dragon',-56,30,16,29,'wall',(x,z)=>{
   O(-62,39,z,1.76,12,13,ink);O(-61,39,z,2.39,11.2,12.24,cedar);O(-60,39,z,2.48,10.3,11.21,wood)
   const scale='#558497',crest='#66a0b3',blue='#385469'
   O(-54,40,z,8.5,7.8,8.4,blue);O(-51,42,z,8.1,6.6,7.6,scale)
   O(-48,37,z,7.82,4.63,5.4,indigo);O(-46,36,z,7.64,3.35,5.4,blue)
   O(-44,35,z,5.97,3.47,5.1,scale);O(-40,35,z,3.16,3,4.9,blue)
   for(const k of [-1,1]){
    L([-57,43,z+k*6],[-57,48,z+k*11],3.97,cream)
    L([-57,48,z+k*11],[-60,54,z+k*13],2.61,ivory)
    L([-60,54,z+k*13],[-62,55,z+k*14],1.36,shine)
    O(-48,41,z+k*6.94,2.43,1.81,1.65,ink)
    O(-47,41,z+k*8.02,1.15,1.01,1.08,gold)
    O(-46.61,41,z+k*8.67,.43,.85,.42,ink)
    L([-53,45,z+k*7],[-45,41.86,z+k*6.91],2.17,crest)
    L([-50,44,z+k*6],[-56,46,z+k*11],2.11,blue)
    O(-38,36,z+k*2.61,1.13,1.1,1.23,ink)
    L([-43,34,z+k*4.54],[-46,32,z+k*4.43],1.17,ivory)
   }
   for(let i=0;i<6;i++)O(-58+i*2.83,47.28-i*.81,z,2.16,3.1,1.9,crest)
 })
 const ribbon=(k,x,y,z,w,h,c)=>{ // wall-oriented pennant
   const H=(u,v,d=0)=>k?[x+d,y+v,z+u]:[x+u,y+v,z+d]
   P([H(-w/2,0),H(w/2,0),H(w/2,-h*.77),H(0,-h),H(-w/2,-h*.77)],c)
   L(H(-w/2,-h*.77,.3),H(0,-h,.3),.48,gold);L(H(0,-h,.3),H(w/2,-h*.77,.3),.48,gold)
   L(H(-w/2,0,.3),H(-w/2,-h*.77,.3),.47,gold);L(H(w/2,0,.3),H(w/2,-h*.77,.3),.47,gold)
   for(const sign of [-1,1])L(H(0,-h*.49,.6),H(sign*2.1,-h*.29,.6),.94,shine)
   L(H(0,-h*.27,.6),H(0,-h*.58,.6),.9,shine)
 }
 if(walls.back)part('Minstrel pennants',-36,-41,42,4,'wall',(x,z)=>{
   for(const [u,c] of [[-52,blu],[-35,teal],[-20,wine]])ribbon(false,u,54,-42,10,18,c)
   for(const i of [0,1])for(let j=0;j<5;j++){
    const q=i*30-51+j*5,y=52-Math.sin(j*Math.PI/4)*3
    L([q,y,z],[q+5,52-Math.sin((j+1)*Math.PI/4)*3,z],.5,brass)
    P([[q,y-.3,z],[q+4,y-.5,z],[q+2,y-5,z]],[teal,red,plum][(j+i)%3])
   }
 })
 if(walls.left)part('Taproom garland',-60,-6,3,60,'wall',(x,z)=>{
   for(let i=0;i<12;i++){
     const a=-37+4.84*i,b=a+4.84,h=52-4*Math.sin(i*Math.PI/12),k=52-4*Math.sin((i+1)*Math.PI/12)
     L([x,h,a],[x,k,b],.5,brass)
     P([[x,h,a+.2],[x,k,b-.2],[x,(k+h)/2-5,(b+a)/2]],[red,plum,teal,'#da8f36'][i%4])
   }
 })
 const lantern=(name,x,z)=>part(name,x,z,6,6,'wall',()=>{
   L([x,43,z],[x,58,z],.75,iron)
   for(const h of [47,50,53])C(x,h,z,1.2,1,gold,6)
   C(x,39,z,3,9,'#ffe084',8)
   C(x,38,z,3.06,6,'#fff5c3',8)
   for(const y of [34,44]){
    C(x,y,z,3.54,1.41,wood,8);C(x,y+.52,z,3.62,.61,brass,8)
   }
   for(const u of [-1,1])for(const v of [-1,1])B(x+u*2.29,39,z+v*2.29,.61,10,.61,wood)
   C(x,45.5,z,2.52,1.5,brass,8);O(x,32.88,z,.87,.98,.87,gold)
   light(x,39,z,24,1.1)
 })
 if(walls.left)lantern('Lantern west',-58,-29)
 if(walls.back)lantern('Lantern north',-7,-39)
 if(!g.hall)return
 // A festival table opposite the musicians, with one place set per guest.
 // The service passage from the maid to the stair remains clear.
 hallMat(g,'Banquet weave',-43,69,88,48,'#213f52',brass)
 part('Harvest feast',-43,69,69,19,'table',(x,z)=>{
   table(x,z,68,18)
   B(x,12.48,z,59,.29,6,teal)
   for(const s of [-1,1]){
     B(x,12.7,z+2.57*s,59,.13,.42,gold)
     candle(x+28*s,12.65,z)
     bottle(x+10*s,12.65,z,s>0?teal:wine)
     for(let n=0;n<5;n++){
       const u=x-23+11.5*n,v=z+5.85*s
       C(u,12.64,v,2.53,.53,cream,9)
       C(u,12.99,v,1.89,.25,ivory,9)
       if((n+s)%3===0)beer(u+4.53,12.5,v)
       else L([u+3,12.74,v+1.7],[u+3,12.74,v-1.7],.52,rim)
     }
   }
   for(const k of [-1,0,1]){
     const u=x+k*18
     C(u,13,z,4,.55,brass,10,2.78)
     for(const s of [-1,1])O(u+s*1.51,14,z,1.9,1.24,1.92,k===1?honey:oak)
     O(u,15,z,2.22,1.23,1.51,k===1?cream:cedar)
   }
 })
 for(const s of [-1,1])for(const i of [-1,1])
   part('Feast bench '+s+' '+i,-43+i*16,69+s*14,30,6,'floor',(x,z)=>bench(x,z,30))
 // A low, upholstered reading nook by the fireplace. The low seats keep
 // the fire and the original brass-and-blue trophy visible from the door.
 hallMat(g,'Hearth weave',38,-64,68,40,red,brass)
 for(const [id,x,z,q] of [
   [21,15,-66,3],[21,61,-66,1],[8,38,-66],[22,38,-52],
   [34,-43,-97],[50,-8,-99],[16,-69,-97],[48,93,-99],[27,115,-99],
   [39,-143,57,3],[5,-122,97],[27,-104,82],[28,-146,-88],
   [28,-85,-95],[26,-92,-57],[26,-92,-43],[46,117,74],[50,140,76,1],
   [20,144,31,1],[21,122,31,1],[49,110,31],[16,143,10]
 ])g.item(id,x,z,q)
 if(walls.left){
   lantern('Kitchen lantern',-149,86)
   lantern('Stage lantern',-149,-85)
   g.item(15,-150,73,3)
 }
 if(walls.back){
   lantern('Firelight west',17,-104)
   lantern('Firelight east',60,-104)
   lantern('Gallery light',114,-104)
   g.item(62,-39,-105)
 }
 // Geometric inlay for the dance floor. Slivers sit above the existing rug.
 const star=(x,z,r,y,c)=>{
   for(let j=0;j<8;j++){
     const a=j*TAU/8,p=(t,k)=>[x+Math.cos(t)*k,y,z+Math.sin(t)*k]
     P([p(a,r),p(a+.393,r*.38),[x,y,z],p(a-.393,r*.38)],c)
   }
 }
 part('Compass rose',-45,-16,30,30,'rug',(x,z)=>{
   star(x,z,13,.4,gold);star(x,z,9,.48,blu)
   C(x,.53,z,2,.1,brass)
 })
 hallMat(g,'Blue Lantern threshold',28,75,25,58,blu,gold)
 for(const i of [0,1,2])star(28,58+17*i,5.9,.64,i===1?shine:gold)
}

// Blue Lantern, Ver. 004. Source tools/editor/art/tavern/maid.png
// Git blob cd3233878dd309e2def94ae92df25c7d60ec431d. All nine 27 × 47
// cells are preserved exactly, including transparency and the tray.
// Runs use bit 7 for opaque RGB; the low seven bits are the run length.
// This keeps Studio's preview synchronous in the browser and offline.
let tavernPixels
function tavernAtlas(){
 if(tavernPixels)return tavernPixels
 const src=atob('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')
 const out=new Uint8ClampedArray(243*47*4)
 for(let i=0,p=0;i<src.length;){
   const run=src.charCodeAt(i++),end=p+4*(run&127)
   if(!(run&128)){p=end;continue}
   while(p<end){
     out[p++]=src.charCodeAt(i++);out[p++]=src.charCodeAt(i++);out[p++]=src.charCodeAt(i++);out[p++]=255
   }
 }
 return tavernPixels=out
}

// Same pose holds as frontend/ver-004/game/world/runtime.js (attendant.mjs).
const tavernTrack=[[0,0],[47,1],[51,2],[56,3],[60,4],[65,5],[69,6],[74,7],[78,8],[83,0],[101,1],[105,2],[110,3],[114,4],[119,5],[123,6],[128,7],[132,8],[137,0]]
function maidPose(t){
 const tick=Math.floor(t*60)%246
 let frame=0
 for(const [start,index] of tavernTrack){if(start>tick)break;frame=index}
 return frame
}

// Generated using the Character Studio rig in scripts/building-staff.mjs.
// Decode the nine idle poses once for each visible role.
const clerkSheets={
  forge:'HREJFlMkKIU4LbVMMst+Zn9NO2Y8Nx0SILfg5CY0TlBheGYwN6xZMPSiPqNASu93VSYbL0kqMJNQGeTp1uutNP/ywaijjEAnL3FgVPq4U+WPTF1BO//ggv8ADgYBAQEBAQEYCgEBAgMEBAQFAQEVDAEGAwMGBgMEBAUHARMOAQYGBgYGBgMEBAYGBwESDgEGBgYGCAgICAgGBgcBEg4BBgYGBggJCgsIBgYHARIOCAgICAgICwoLCAgICAgREAgMDA0ODggODg4IDg4NDAgQEAgPDg4MDAgICAgIDA4OEAgQEAgICAgICAgICAgICAgICAgQEAEGBxEREQYGBgYREREHBgEQEAEGBwYSExEREhIRERMSBwERDgEDFBUVEgYGEhUVFAMBEg4BAwMEBgYGBgYGBAMDARIOAQMDBAQEBAQEBAQDAwESDgEDAwQEBBISBAQEAwQBEhQBAwMEBAMDAwMEBAQDCAgICAgICA0TAQMDBAMEBAQEAwQBCAkWCQkLCA0TAQMDAwQEBAQEAwMBCAsJCwsLCAwUARcBAgIDBAQEAwMBFwgKCwoKCggMFAEXGAEBAwMEBAEBGBcICA0OCAgIDA4BFxgZGAEBAQEZGRgXAQEDDQ0IDRMBAQEYGhsYGBgYGBgcAQEBDQ4IDBQBBgYGARwcGRkZGRwcAQYGBg0OCAwUAQYGBwEYGBgcHBwcHAEHBgYNDggMFAEGBgcOGAwMDAwNDRwOBwYGDQ4IDRMBAQEMGA0ODg4ODRwMAQEBDAwIDwwBHBkNDB0ODA0ZHAECAwgICA8MARwcHBwBARwcHBwBFAUBBwcHAQIFAQcHBwEUBQEHBwcBAgUBBwcHARQEAQcHAQQEAQcHAQAA/wANAQEFAQAXAQEBAwIDBAICBQEBAQAUAwEGAwEBBgECAwQBBAUHAQASAgEGBQIDBAEBBgEDBwEAEQIBBgoDBwEAEQIBBgoDBwEAEQEBfgQBBgcRAgEGAwERAgQHBgEADwcBBgcGEhMRAQESAQERAQUTEgcBABAEAQMUFQECEgYBAhIVAQQUAwEAEQIBAwECBAYFAgQDAQIBABECAQMBAQQHAQMBAgEAEQIBAwEBBAIBEgEBBAIEAwQBABECAQMBAQQBAQMDAQQCAgMBEwIBAwEDBAMEAwQDBAEAEwIBAwIBBAQBAwEBARUCAQIBAgMEAgEDAQIBGBYBAQEBAwEBBAEBAQEBGRkBAQMBGQAAAAD/AA0BAAUBARcBAAEDAQIDAgIEBQEBARQDAAEGAQEDAQIGAwEEBAUHARICAAEFAgYDAQEEAQMGBwERAgABCgMGBwERAgABCgMGBwERAQB+BAABBgcCAREDAQYCBBEHBgEPBwABBgcGEhMBAREBARIBBRETEgcBEAQAAQMUAQIVEgECBhIBBBUUAwERAgABAQIDBAUCBgQBAgMBEQIAAQEBAwcBBAECAwERAgABAQEDAgEEAQESAgQEAwQBEQIAAQEBAwEBBAMBAwICBAMTAgABAQMDBAMDBAQDBAETAgABAgEDBAEEAQEDFQIXAQECAgMCAQQBAgMBFgEYAQEBAQEDAQEEAQEBGQEYAwEBAAD/AA4BAAUBARcBAAEDAQIDAgIEBQEBARQDAAEGAQEDAQIGAwEEBAUHARICAAEFAgYDAQEEAQMGBwERAgABCgMGBwERAgABCgMGBwEfAQFgAQEPBAABBgcCAREDAQYCBBEHBgEPBwABBgcGEhMBAREBARIBBRETEgcBEAQAAQMUAQIVEgECBhIBBBUUAwERAgABAQIDBAUCBgQBAgMBEQIAAQEBAwcBBAECAwERAgABAQEDAgEEAQESAgQEAwQBEQIAAQEBAwEBBAMBAwIBBBQCAAEBAwMEAwMDBAMEFQEBAgEDBAEEAQEDFQIYAQECAgMCAQQBAgMBFgEZAQEBAQEDAQEEAQEBGQEYAwEBAAD/AA8GAAAAAAAAGAoAAAEBAQEBAQAAFQcAAQECAwQEAQQFAQEAEwIAAQECAwMFBAUHAQAWBgYGBgMEBBsDCAgIFwUAAQYGBgEBCQMEBgYGBxEGAAgICAgIAQMLCgsBBQgICAgBEQUMDA0ODgEDDg4OAQEOAQINDBIFDw4ODAwFBAwODhABAQAPEAgICAgICAgICAgICAgICAgUBxEREQYGBgYCAxEHBhEJAQYHBhITERESAQYRERMSBwETBBQVFRICBBIVFRQYBgYGBgYGBhwCBAQEAQMYBAQSEgQCAQMUAgEDAQEEAgMDAwMBAQQZAgQDBQEEFQUBAwMDBAMBBAEBAxYDAQICAQEEAgMDAwEXCAEBAwMEBAEBGgQBAQEBAAD/AC8GAAAAAAAAGAoAAAEBAQEBAQAAFQcAAQECAwQEAQQFAQEAEwIAAQECAwMFBAUHAQAWBgYGBgMEBBsDCAgIFwUAAQYGBgEBCQMEBgYGBxEGAAgICAgIAQMLCgsBBQgICAgBEQUMDA0ODgEDDg4OAQEOAQINDBIFDw4ODAwFBAwODhABAQAPEAgICAgICAgICAgICAgICAgUBxEREQYGBgYCAxEHBhEJAQYHBhITERESAQYRERMSBwETBBQVFRICBBIVFRQYBgYGBgYGBhwCBAQdBAQSEgQCAQMVAQMBAQQCAwMDAwEBBBUBBgMCBAMFAQQVBQEDAwMEAwEEAQEDFgMBAgIBAQQCAwMDARcIAQEDAwQEAQEaBAEBAQEAAP8ALgYBAQEBAQEYCAEBAgMEBAQFAQEBFQcBBgMDBgYDAwEHFAMBBgYBAgYGAQIDBAECBgYUAgEGAwYICAgICAYBAwcBABECAQYEAwkKCwMDBwEAEQUICAgICAEBCwMFCAgICAAQBggMDA0ODgEDDg4OAQUODg0MCBEFDw4ODAwBAwgICAEBDAECDhASBQgICAgIBQQICAgIEREBBgcREREGBgYGERERBwYBAA8GAQYHBhITAQQREhIRAQITEgECAQARBwMUFRUSBgYBBxUVFAMBAAAQAgEDAQQEBgYGAgYGBAMDAQARAgEDAQEEAQcEBAQEBAQDAQIBABECAQMBAQQCAhISAwIDBBMCAQMBAQQBBAMDAwMcBgMEBAQEAwEBARQCAQMDAQQDAQMBAQEWAgICBAQDAwEXFwIBAwMEAQEYFxcBGwEGAQEBGBgcGgQZGRkcAAD/AA4GAQEBAQEBGAoBAQIDBAQEBQEBFQcBBgMDBgYDAQQEBQcBEwIBBgECBgYFBAYGBwEXBQgICAgIHAMJCgsXBQgICAgIAQELAwQICAgIEQYIDAwNDg4BAw4ODgEFDg4NDAgRBQ8ODgwMAQMICAgBAQwBAg4QEgUICAgICAUECAgICBEQAQYHERERBgYGBhEREQcGARMHBhITERESEgIDExIHEQkAAQMUFRUSBgYBBhUVFAMBABMEAwQGBgIEBgYEAxgGBAQEBAQEHAISEgQBBBgEAwMDAwICBAMTAgABAQEDAgMEBAQBAQMBAQEXAgMEBQEDFQUXAQICAwMBAwECARcVAxgBAQEBAwIDAQEYFwgZGAEBAQEZGRoEGBgYGAAA',
  smithyard:'HxEKF242KbGOfl8vKB0SIGYwN6xZMPSiPrfg5FBheDsdJuSaoMV5gzAjLODo3OutNPTPi+J0kZlRXaRBWBEJFqijjP/ywUAnL3FgVM3JyF1BOyY0Tv/ggvq4U+WPTIwFAQEBAQECAwEBARQOAQECAwMDAgEBAgICAQEPEQEBAQICAgMDAgIEAwMCAgIBDhMBBQUFBQUFBQUFBQUFBQUFBQUFDBUBBQYGBgcHBwcHBwcHBwcHBwYGBgULFgEFBgcGBgUFBQUGBgUFBQUGBgcGBQELFQUFBgYFCAkJCAUFCAkJCAUGBgUFAQoWAQIEBQUFCAkKCAUFCAkKCAUFBQMCAQkYAQIDAwICAgUFBQUEBAUFBQUCBAICAgIBCBgBAwICBAICBAICAwICBAQCAgICAwMCAgEIGAECAgQCAgIEBAMDAgICBAQEAgICAwQCAQkWAQQCAgIECwwEAgICBAsMDAQEAgICAQoWAQIEAgQMDQwMDAQEDAwMDQ0EAgQCAQkYAQICAgQLDQ4ODg4MDA4ODg4NCwQCAgIBCBgBAwIEBAsODxAQDQ0NDRAQDw4LBAQCAwEIGAECAwICCw0PERENDAwNEREPDQsCAgMCAQkWAQICBAsEEhISDAwMDBISEgQLBAICAQoWAQQEAgICDAwMDAwMDAwMDAICAgQEAQoWAQIDAgILDAwTDAwMDBMMDAsCAwICAQsUAQQCBAEMDAwUFBQUDAwMAQQCBAENFgECBAsBDAwMDAwMDAwBCwUFBQUFBQULAwEBAQEIFRYWFhYWFhUBCAEFCRcJCQoFDRMVGBkWGg0NGhYZGBUFCgkKCgoFDBQVFhgbGhoaGhoaGxgWBRwKHBwcBQsVBwgdCBkYGxsbGxsZGBYFBQcIBQUFCw8GCAgGGRgYGRkZGRkYFhUBAwcHBQ0TBQYGBR4fGBgYGBgYGxUVFQcIBQwUFQwMDBUbGxkZGRkbGxUMDAwHCAUMFBUMDA0VGBgYGxsbGxsVDQwMBwgFDBQVDAwNCBgGBgYGBwcbCA0MDAcIBQ0TFRUVBhgHCAgICAcbBhUVFQYGBQ8MFRsZBwYdCAYHGRsVAgMFBQUPDBUbGxsbFRUbGxsbFRQFFQ0NDRUCBRUNDQ0VFAUVDQ0NFQIFFQ0NDRUUBBUNDRUEBBUNDRUAAIsBAQQBAAEBAQIBABMBAQECAgMCAgIBAQECAgEBAQEADgEBAgECAgEDAQECAQIEAwEBAgICAQANAgECHQIBAh4CAQIUAQAKAQEUAQAJAwECBBEDAgEACAMBAgMBAQIIAQIEAgQCAwIBAAcDAQMCAQIEAgECBAIBAgMCAQEEAQECAwEDAQECAQIBAAcCAQIBAgQCAgEEAQEDAQECAgEEAgECAgUDBAIBAAgDAQQCAgUECwwEAgIDBAsMAQEEAQECAgIBAAkIAQIEAgQMDQwCAQQBAQwCAQ0BBgQCBAIBAAgCAQICBAQLDQ4DAQwBAQ4DBA0LBAICAgEABwQBAwIEAQQLDg8QAQENAwEQAQQPDgsEAQQCAwEABwQBAgMCAQQLDQ8RAQINDAECDREBBA8NCwIBBAMCAQAIAgECAQQECwQSAgEMAwESAgQECwQCAQIBAAkCAQQBAQICAQwJAQICAQQBAgEACQQBAgMCAQILDAECEwwDAhMMAQQLAgMCAQIBAAoGAQQCBAEMAgEUAwEMAgYBBAIEAQAMBgECBAsBDAcDAQsEEQEBAgEACQEBAAAAAIsBAAQBAQEBAAIBARMBAAECAQICAgMCAQEBAgECAQEBDgEAAgEBAgECAQEDAQICBAEBAwICAgENAgABHQIAAR4CAAEUAQEKAQAUAQEJAwABAhEDAwIBCAMAAQIBAQMIAQQEAgIEAwICAQcDAAEDAQICBAECAgQBAgIDAQECAQEEAwECAQEDAQICAQcCAAEBAgIEAgECAQEEAQEDAgECAgEEAgUCAwQCAQgDAAEEAgUCBAsMBAIDAgQLAQEMAQEEAgICAQkIAAECBAIEDA0CAQwBAQQCAQwBBg0EAgQCAQgCAAECBAIECw0DAQ4BAQwDBA4NCwQCAgIBBwQAAQMCAQQECw4PAQEQAwENAQQQDw4LAQQEAgMBBwQAAQIDAQQCCw0PAQIRDQECDA0BBBEPDQsBBAIDAgEIAgABAQQCBAsEAgESAwEMAgQSBAsEAQICAQkCAAEBAQQCAQIJAQwCAQIBAgQBCQQAAQIDAQICCwECDBMDAgwTAQQMCwIDAQICAQoGAAEEAgQBAgEMAwEUAgYMAQQCBAEMBgABAgQLAQcDDAELEQEAAgEBCQEAAACMAQAEAQEBAQACAQETAQABAgECAgIDAgEBAQIBAgEBAQ4BAAIBAQIBAgEBAwECAgQBAQMCAgIBDQEAHgEAFAEBCgEAFAIDAR4CAgEJAwABAhEDAwIBCAMAAQIBAQMGAQIFAwQCBAMCAgEHAwABAwECAgQBAgIEAQICAwEBAgEBBAMBAgEBAwECAgEHAgABAQICBAIBAgEBBAEBAwIBAgIBBAIFAgMEAgEIAwABBAIFAgQLDAQCAwIECwEBDAEBBAICAgEJCAABAgQCBAwNAgEMAQEEAgEMAQYNBAIEAgEIAgABAgQCBAsNAwEOAQEMAwQODQsEAgICAQcEAAEDAgEEBAsODwEBEAMBDQEEEA8OCwEEBAIDAQcEAAECAwEEAgsNDwECEQ0BAgwNAQQRDw0LAQQCAwIBCAIAAQEEAgQLBAIBEgMBDAIEEgQLBAECAgEJAgABAQEEAgECCQEMAgECAQIEAQkEAAECAwECAgsBAgwTAwIMEwEEDAsCAwECAgEKBgABBAIEAQIBDAMBFAIGDAEEAgQBDAYAAQIECwEHAgwBEgEAAgEBCQEAAACNBQAAAAAAAgMAAAAUDgAAAQEBAQEAAAEBAQAADwUAAAABAQMBAwEDAQECAgEBDxIAAQEBAgICAwMCAgQDAwICAgENFQAFBQUFBQUFBQUFBQUFBQUFBQUAAA0BBgEMBwcHBwcHBwcHBwcHAQEGAgIBAAsCBgcBDAYFBQUFBgYFBQUFBgECBwYBAQMLBAUFBgYDAQkFAQkCBAYGBQULFQABAgUFBQgJCggFBQgJCggFBQUDAwECAQAJBAIDAwIBCwUFBQUCBAUFBQUEAQMEAgIMAQMBAgIEAwICAgMBBAECAgICAQMBAQIKBAECAgQCBQIEBAMDAgYCBAQEAgIBBAMEAgEKAgQCAQMCBAsBBgQCAgIECwECDAQCAQILAgABAQ4EAgQMDQwMDAQEDAwMDQEDBAIEAQIBAAkBAgEBAgIMDQ4ODg4MDA4ODg4NAgECAQECCgQDAgQEAQEOAQIQEAECDQ0BAhAQAQEOAQQEBAIDCQMBAgMBAQIBBQ0PERENAgUNEREPDQEBAgEDAwIBCggCAgQLBBISEgQIEhISBAsEAgIMAgQEAgECAgEMBAEMAgECAQMCBAQLAwECAwECAgsCBhMMDAwMEwIGCwIDAgIBCwIBBAICAQwCBBQUFBQCAQwSDgECBAsBDAwMDAwMDAwBEwQBAQEMAACtBQAAAAAAAgMAAAAUDgAAAQEBAQEAAAEBAQAADwUAAAABAQMBAwEDAQECAgEBDxIAAQEBAgICAwMCAgQDAwICAgENFQAFBQUFBQUFBQUFBQUFBQUFBQUAAA0BBgEMBwcHBwcHBwcHBwcHAQEGAgIBAAsCBgcBDAYFBQUFBgYFBQUFBgECBwYBAQMLBAUFBgYDAQkFAQkCBAYGBQULFQABAgUFBQgJCggFBQgJCggFBQUDAwECAQAJBAIDAwIBCwUFBQUCBAUFBQUEAQMEAgIMAQMBAgIEAwICAgMBBAECAgICAQMBAQIKBAECAgQCBQIEBAMDAgYCBAQEAgIBBAMEAgEKAgQCAQMCBAsBBgQCAgIECwECDAQCAQILAgABAQ4EAgQMDQwMDAQEDAwMDQEDBAIEAQIBAAkBAgEBAgIMDQ4ODg4MDA4ODg4NAgECAQECCgQDAgQEAQEOAQIQEAECDQ0BAhAQAQEOAQQEBAIDCQMBAgMBAQIBBQ0PERENAgUNEREPDQEBAgEDAwIBCggCAgQLBBISEgQIEhISBAsEAgIMAgQEAgECAgEMBAEMAgECAQMCBAQLAwECAwECAgsCBhMMDAwMExMCAQQCAgEMAgQUFBQUAgEMEg4BAgQYAQwMDAwMDAwMARMEAQEBDAAArAUBAQEBAQIDAQEBFAcBAQIDAwMCAQQBAgICAQEBDwcBAQECAgIDAQUCAgQDAwQBAA0TAQUFBQUFBQUFBQUFBQUFBQUFBQwVAQUGBgYHBwcHBwcHBwcHBwcGBgYFCwEBAgEHAQwGBQUFBQYGBQUFBQYBAQcPAgUGAQwFCAkJCAUFCAkJCAUBAgYFAQIBAAkFAQIEBQUDAQoFAQoCBgUFAwIBAAgWAQIDAwICAgUFBQUEBAUFBQUCBAICAgoCAQMBAgIEAgQEAgIDAQYCBAQCAgIBAgMDAgIBAAcEAQICBAEBAgEBBAEDAwMCBAEEBAEEAQIBAAkBBAEBAgEDBAsMAQICAgEEBAsMDAEBBAIEAgEAAAgCAQICBAQMDQwBCAwEBAwMDA0NAQICBAECAQAIAwECAgIGCw0ODg4OAQUMDg4ODgEBCwIBAgoCAQMBDgQECw4PEBANDQ0NEBAPAQILBAIDAwEABwIBAgIJAgsNDxERDQwMAQgREQ8NCwICAwECAQAKCQIECwQSEhIMDAIGEhISBAsEAgMBAAAIAwEEBAEGAgIMDAwMBAUMDAICAgEDBAEACQQBAgMCAQILDAEBEwQBEwIBCwEBAwEDAgEACwUEAgQBDAIEFBQUFAEBDAEBARIDAgQLBAQMDAwMAQIBCxMNAQENGRYaDQ0aFhkYFRMEFRYYGwAAjAUBAQEBAQIDAQEBFA4BAQIDAwMCAQECAgIBAQ8FAQEBAgIDAQIBAwQDAwIBAg8TAQUFBQUFBQUFBQUFBQUFBQUFBQwVAQUGBgYHBwcHBwcHBwcHBwcGBgYFDgEHAQwGBQUFBQYGBQUFBQYBAQcCAQEKAQABAgUGAQwFCAkJCAUFCAkJCAUBAgYFDAUBAgQFBQMBCgUBCgIEBQUDAgoVAQIDAwICAgUFBQUEBAUFBQUCBAICAQICAQkEAwICBAIKBAICAwICBAQCAgEDAgMDDAECAQIEAgMCBAMDAQIBAgQEAgECAQEECgQAAQQCAgUECwwEAgIGBAsMDAQEAQQCAgEACgICBAEDBAwNAQYMDAQEDAwBAg0NAgEECwIBAgEOAgQLDQ4ODg4MDA4ODg4BAwsEAgECAgEJAQMBAQQCDA4PEBANDQ0NEBAPDgIBBAEBAwoEAgMCAgEBDQECEREBAgwMAQIREQEBDQEEAgIDAgkDAAECAQEEAQUEEhISDAIFDBISEgQBAQQBAwIBAAoIBAQCAgIMDAwECAwMDAICAgQEDAICAwIBCwIBEwQBEwIBCwEDAwICCwMAAQQBAgQBAgYMFBQUFAwCBgEEAgQBAAsCAAECAgsBAgQMDAwMAgIBCxEPAAEBAQAVFhYWFhYWFQABEgQAABUYAAA=',
  fishery:'IBEKFx0SIFNDRBRxc0jDtyY0TqKVjUw3OzEiMOSaoMV5gyYiNuDo3ENvyZit3eJ0kZlRXaRBWKxZMP/ywe93VfSiPhEJFqijjKNASs3JyF1BO9/az0AnL3FgVGYwNzAdKIwFAQEBAQECAwEBARQOAQICAgICAgICAgIDAQEPEQEBAgIEBAUFBQUFBAQEAgIBDhIBAwIEBAUFBQUFBAQEBAQGBgINFQEDAgQFBQUEBAQEBAQEBAYGBgYCAQsWAQMCBAQEBAQEBAQEBAQGBgYGBgIHAQsVAgYGBgYGBgYGBgYGBgYGBgYGBgIBChYBAgQFBAUEBQQFBAUEBQQFBAUEBgIBCRgBAwIEBAQEBAQEBAQEBAQEBAQEBAYCAwEIGAEHAgICAgICAgICAgICAgICAgICAgIDAQgYAQMDCAMDAwgIBwcDAwMICAgDAwMHCAMBCRYBCAMDAwgJCggDAwMICQoKCAgDAwMBChYBAwgDCAoLCgoKCAgKCgoLCwgDCAMBCRgBAwMDCAkLDAwMDAoKDAwMDAsJCAMDAwEIGAEHAwgICQwNDg4LCwsLDg4NDAkICAMHAQgYAQMHAwMJCw0PDwsKCgsPDw0LCQMDBwMBCRYBAwMICQgQEBAKCgoKEBAQCAkIAwMBChYBCAgDAwMKCgoKCgoKCgoKAwMDCAgBChYBAwcDAwkKChEKCgoKEQoKCQMHAgMBCxQBCAMIAQoKChISEhIKCgoCAgITAg0UAQMICQEKCgoKCgoKCgECFBUTFgINAwEBAQEIFxgRERERGBcBBgIUGRMWAg8RFxgaGBsLCxsYGhgCBgITFgIODgQFBBoaBgYGBhoaBAIEAQMTFgIODgQEBBoaBBQUBBoaBAQEAQMTFgIODgYEBBoaGgQEGhoaBAQGAQMTFgINExcXFwQaHBoaGhocGgQXFxcTFgIMFBcKCgoWBgYGBgYGBgYWCgoKExYCDBQXCgoLBgQFBQUFBAQEBgsKChMWAgwUFwoKCwYEBAYGBgYEBAYLCgoTFgINExcXFwYEBAQEBAQEBAYXFxcTFgIPDBcbGxsbGxsbGxsbFwIDExYCDwwXHR0dHRcXHR0dHRcCAxMWAg8FFx4eHhcCBRceHh4XAgMfHwIPBRcbGxsXAgUXGxsbFwICAgIQBBcgIBcEBBcgIBcAAIsBAQQBAAEBAQIBABMBAQsBAQEBAA4BARABAA0CAQMdAgEDEwEACgIBAxMCAQAKAQEUAQAJAgEDFAEACAMBAwcUAgEABwMBBwMUAgEABwIBAwECCAMCAQgBAQcBAQMCAQgCAQMCBQcIAwEACAMBCAMCBQgJCggDAgMICQoBAQgBAQMCAgEACQgBAwgDCAoLCgIBCAEBCgIBCwEGCAMIAwEACAIBAwIECAkLDAMBCgEBDAMECwkIAwICAQAHBAEHAwgBBAkMDQ4BAQsDAQ4BBA0MCQgBBAMHAQAHBAEDBwMBBAkLDQ8BAgsKAQILDwEEDQsJAwEEBwMBAAgCAQMBBAgJCBACAQoDARACBAgJCAMBAgEACQIBCAEBAwIBCgkBAwIBCAECAQAJBAEDBwMBAgkKAQIRCgMCEQoBBAkDBwMBAgEACgYBCAMIAQoCARIDAQoCAQERBgEDCAkBCgcCAQkSAQECAQAJAQEAAAAAiwEABAEBAQEAAgEBEwEACwEDAQEBDgEAEAEBDQIAAR0CAAETAQEKAgABEwIHAQoBABQBAQkCAAEUAQEIAwABAxQCAwEHAwABBxQCAwEHAgABAQIDCAIBAwEBCAEBBwIBAwIBCAIFAwcIAwEIAwABCAIFAwgJCggCAwMICQEBCgEBCAICAwEJCAABAwgDCAoLAgEKAQEIAgEKAQYLCAMIAwEIAgABAgQDCAkLAwEMAQEKAwQMCwkIAgIDAQcEAAEHAwEECAkMDQEBDgMBCwEEDg0MCQEECAMHAQcEAAEDBwEEAwkLDQECDwsBAgoLAQQPDQsJAQQDBwMBCAIAAQEEAwgJCAIBEAMBCgIEEAgJCAECAwEJAgABAQEIAgEDCQEKAgEDAQIIAQkEAAEDBwECAwkBAgoRAwIKEQEECgkDBwECAwEKBgABCAMIAQIBCgMBEgIBChEGAAEDCAkBBwIKARIBAAIBAQkBAAAAjAEABAEBAQEAAgEBEwEACwEDAQEBDgEADwIDAQ0CAAEQAQEMAgABEwEBCgIAARIDAwcBHgIDAQkBABQCAwEIAgABFQIDAQcCAAEVAgMBBwIAAQECAwgCAQMBAQgBAQcCAQMCAQgCBQMHCAMBCAMAAQgCBQMICQoIAgMDCAkBAQoBAQgCAgMBCQgAAQMIAwgKCwIBCgEBCAIBCgEGCwgDCAMBCAIAAQIEAwgJCwMBDAEBCgMEDAsJCAICAwEHBAABBwMBBAgJDA0BAQ4DAQsBBA4NDAkBBAgDBwEHBAABAwcBBAMJCw0BAg8LAQIKCwEEDw0LCQEEAwcDAQgCAAEBBAMICQgCARADAQoCBBAICQgBAgMBCQIAAQEBCAIBAwkBCgIBAwECCAEJBAABAwcBAgMJAQIKEQMCChEBAwoJAwICAwEKBgABCAMIAQIBCgMBEgcBAQwGAAEDCAkBBwEKEwEAAgEBAACNBQAAAAAAAgMAAAAUDgAAAQEBAQEAAAEBAQAADxAAAAACAgICAgICAgICAwMBDwYAAQICBAQDAgUFAwMCAgMOBQABAgQEAQQFBQUFBAEEAgQCAQAADgMFBQUHAQQFAwEBAAoNAQIEBAQEBAQEBAQEBAUDAgMHDBEGBgYGBgYGBgYGBgYGBgYGBg0BAAIBBQEBBQEBBQEBBQEBBQEBBQEBBQEBBQQCAQAKEgQEBAQEBAQEBAQEBAQEBAQEBg0VAgICAgICAgICAgICAgICAgICAgIDCgQBAwMIAgUDCAgHBwIGAwgICAMDAQQHCAMBCgIIAwEDAwgJAQYIAwMDCAkBAgoIAgEDCwIAAQEOCAMICgsKCgoICAoKCgsBAwgDCAECAQAJAQMBAQMCDAsMDAwMCgoMDAwMCwIBAwEBAwoEBwMICAEBDAECDg4BAgsLAQIODgEBDAEECAgDBwkDAQMHAQEDAQULDQ8PCwIFCw8PDQsBAQMBAwcDAQoIAwMICQgQEBAECBAQEAgJCAMDDAIICAIBAwIBCgQBCgIBAwICCAgLAwEDBwECAwkCBhEKCgoKEQYCAwELAgEIAgIBCgIEEhISEhUNAQMICQEKCgoKCgoKChQEAQEBCgAArQUAAAAAAAIDAAAAFA4AAAEBAQEBAAABAQEAAA8QAAAAAgICAgICAgICAgMDAQ8GAAECAgQEAwIFBQMDAgIDDgUAAQIEBAEEBQUFBQQBBAIEAgEAAA4DBQUFBwEEBQMBAQAKDQECBAQEBAQEBAQEBAQFAwIDBwwRBgYGBgYGBgYGBgYGBgYGBgYNAQACAQUBAQUBAQUBAQUBAQUBAQUBAQUBAQUEAgEAChIEBAQEBAQEBAQEBAQEBAQEBAYNFQICAgICAgICAgICAgICAgICAgICAwoEAQMDCAIFAwgIBwcCBgMICAgDAwEEBwgDAQoCCAMBAwMICQEGCAMDAwgJAQIKCAIBAwsCAAEBDggDCAoLCgoKCAgKCgoLAQMIAwgBAgEACQEDAQEDAgwLDAwMDAoKDAwMDAsCAQMBAQMKBAcDCAgBAQwBAg4OAQILCwECDg4BAQwBBAgIAwcJAwEDBwEBAwEFCw0PDwsCBQsPDw0LAQEDAQMHAwEKCAMDCAkIEBAQBAUQEBAICQECAwMMAggIAgEDAgEKBAEKBgEICwMBAwcBAgMJAgYRCgoKChEHAQELAgEIAgIBCgIEEhISEhUNAQMIGAEKCgoKCgoKChcBCgoBAQAArAUBAQEBAQIDAQEBFAwBAgICAgICAgICAgMBAQEPEAEBAgIEBAUFBQUFBAQEAgIBAQANBwEDAgQEBQUDAgQEAwQGBgIADAYBAwIEBQUBBAQEBAQEAQYCAwYCAQsCAQMCAwQEBAcBBgUBBwwNAgYGBgYGBgYGBgYGBgUEBgIBAAkBAQERBAUEBQQFBAUEBQQFBAUEBQQCAgEACAIBAwIBBAEBBAEBBAEBBAEBBAEBBAEBBAEBBA0CAQcBEgICAgICAgICAgICAgICAgICAgICAQAHFgEDAwgDAwMICAcHAwMDCAgIAwMDBwgBAgEACQEIAQEDAQMICQoBAgMDAQQICQoKAQEIAgQDAQAACAIBAwIECAoLCgEICggICgoKCwsBAgMIAQIBAAgDAQMDAgYJCwwMDAwBBQoMDAwMAQEJAgEDCgIBBwEOCAgJDA0ODgsLCwsODg0BAgkIAgMHAQAHAgEDAgkDCQsNDw8LCgoBCA8PDQsJAwMHAQIBAAoJAwgJCBAQEAoKAgYQEBAICQgCAwEAAAgDAQgIAQYDAwoKCgoEBQoKAwMDAQMIAQAJBAEDBwMBAgkKAQERBAERBwIBAAsFCAMIAQoCBBISEhIBAQoHAQAMAwMICQQECgoKCgEBARQMAQELGhgbCwsbGBoYFwEaCgEAAACMBQEBAQEBAgMBAQEUDgECAgICAgICAgICAwEBDxABAQICBAQFBQUFBQQEBAICDwcBAwIEBAUFAwIEBAMDBgYCDQYBAwIEBQUBBAQEBAQEAQYCAwYCAQ8DBAQEBwEGBQIHAQoOAAIGBgYGBgYGBgYGBgYFAgYCCwEBAREEBQQFBAUEBQQFBAUEBQQFBAwCAQMCAQQBAQQBAQQBAQQBAQQBAQQBAQQBAQQDAgMBCQEHARICAgICAgICAgICAgICAgICAgIMFQMDCAMDAwgIBwcDAwMICAgDAwMHCAoEAAEIAwIFCAkKCAMCBggJCgoICAEEAwMBAAoCAwgBAwgKCwEGCgoICAoKAQILCwIBCAsCAQMBDgMICQsMDAwMCgoMDAwMAQMJCAMBAgMBCQEHAQEIAgwMDQ4OCwsLCw4ODQwCAQgBAQcKBAMHAwMBAQsBAg8PAQIKCgECDw8BAQsBBAMDBwMJAwABAwEBCAEFCBAQEAoCBQoQEBAIAQEIAQMDAQAKCAgIAwMDCgoKBAgKCgoDAwMICAwCAwcCAQkCAREEARECAQkBAQcBAQMLAwABCAECCAECBgoSEhISCgcBAAsCAAECAgkBAgQKCgoKAgEBEg4AAQEBABcYERERERgXABMEAAAXGAAA',
  tailor:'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EAIAAQYCAgMFAgIBDgIAAQQBAgEBBAECAgMBAQIBAQQCAQEMAgABAQMCAwIBAQQCAgIDCAEBCwUAAQIDAgEBBAMEAgMCAxEEAAECAwYCAgMBAgIDBgEBCgIAAQcCAgMBAQIBAQMQAgABAQECAQEEAgICAwIEAgMJAwICAgMCAQEJAwABAgEBBAICAgMBAQIBAQMCAgkDAgICAwECAgEIAgABBAMCAwIBAQMFAQkBAQMDAgIBCQIAAQIBAgECAwoIBAkLCgMBAgIBCQIAAQEFAgMKCQsHAQkBBgsMCgMCAQkHAAEDAgMKCwMBDQEBCQMGDQsKAgMBCwcAAQMCCg0OAQEPAwELAQgPDg0KAgMCAQoHAAEDAgoLDgECEAsBAgkLAQMQDgsBBAIDCgEJBAABCgMBAgIJAgERAwEJAgURCQIEAwEBAQkEAAEKAgECBAMJAgkBAQICAwEBAQgDAAEDAgICAwICCRIDAgkSAQMJCgMBAwIDAQgDAAEDAQQCAwoMAgEJAwETAggJDAoCBAIDAQcBAAEEAQMCAwECCgwHBAkMCgECAwIDAQcBAAEDAQoDAQECCgMKAQMCAQoKAQABAgEDAQICAwIKQEEZMkJDFgEDAg0BAAEFAQMCBAECB0RFIEZHSBYBAwIDAQsIAAEDAgECAwEIARYBAwIBAwMBAQYGAAEDAgQCAQEBCwMkAQMEAQEFAgABAgICAxABAwIBAwcEAAECAxMBAwkBAAEBAQAAiwEABAIBAAMBARMBAAEBAQQCAgEDAQIBAQEQAgABBgICAwUCAgEOAgABBAECAQEEAQICAwMBBAECAgEMAgABAQMCAwIBAQQCAgIDBwICAQsFAAECAwIBAQQDBAIDAgMGAQEKBAABAgMGAgIDAQECBgICAQoCAAEHAgIDAQECAQEDBgEBCQIAAQEBAgEBBAICAgMCBAIDCQMCAQICAgIBCQMAAQIBAQQCAgIDAQECAQEDAgIJAwICAgMBAgIBCAIAAQQDAgMCAQEDBQEJAQEDAwICAQkCAAECAQIBAgMKCAQJCwoDAQICAQkCAAEBBQIDCgkLBwEJAQYLDAoDAgEJBwABAwIDCgsDAQ0BAQkDBg0LCgIDAQsHAAEDAgoNDgEBDwMBCwEIDw4NCgIDAgEKBwABAwIKCw4BAhALAQIJCwEDEA4LAQQCAwoBCQQAAQoDAQIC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AQIBAgICAQEDAgQDCQkJBAEDAgECAQIBAA0GAwMKCQkJBgMLCgMCAgEACQIBAgEFAwoJCwkHAwsLDAMCAQAJAgEDAQcDCgsNDQ0NAgQNDQ0NAQYKAgMBAAANDAoNDg8PCwsLCw8PDgEECgIDAgwLAQMCCgsOEBALCQkBChAQDgsCAgMKAQAJBAEKAwIBBgkREREJCQIKERERCQIEAwEBAAkGAQoCBAQDAQMJCQkEBAkJAQIBAgMBAQEACAQBAwICAQMDCQkBARIEARICAgoDBAEACAMBAwIBAwMKDAMEExMTEwEBCQEBDAIBBAsBAQMCAwoFBAkJCQkBAwwKAQICAgMJAQEBAQoCDgIMCxZXWFlaW1wWFQEDEAIDAgEBAwEHFl1eX2BhYgICAwIFAQAIAQEBBAMCBAECBmNkZWZnaAIBAgECAQQCAQAIAwEDAgEDAgMBAgEJAgELAQEJAgICAQwEAQMCBAICAQwCAyUJCQECCSUCAgwBAQECAgEDBwMBAgIDAgkJAQgWFiYLEiYWFgMBCQUBAAgBAwgCKSkIBQIDAQAACAEBEgQAAAAACQIAABACAAAAAIsFAQEBAQEBBAEBAQEUDgEBAgICAgIBAgICAgEBEQMBAgIFAQMEAwICAQ8CAQIEAgQEAQICAwICBQQBAgUBDQIBAgEBAwEEBAQCAgECAwIBBwUGBgUGBQEOAwMCBAEBAgUDAwIFAQEHAgEFCwQBAgMCAQICAgMCAwICAwUIBwMBAQ0BAgYCAwIBAQMBBAIFBgUBAgYFCgIBAgECBAQDAQMBAQIBAgMJAwUCAwUFAQwBBAEBAgICAwIBAwMDCQEDCQMCAQUCAwICAQsCAgICBgMCAwMJCQMDCQMDAQECDAIAAQMBAwEDCgkJBgQJCwoDEAQDCgkLCAELAQMMCgMNAQMDBQsNDQ0NAgQNDQ0NAQIKAgECAQAKBAABAwIBDA0ODw8LCwsLDw8ODQMCAgEPAQsBAhAQAQIJCQECEBABAgsCAgEKCwIBCgIGAgkREREJAgUJERERCQEBBAEBAQ0HAgQEAwkJCQQECQkJAQEBAgwDAQMCAQMCAwkCARIEARICAgoDAQICAw4DAwoMAgYJExMTEwkCAgwKAQQEAgMBCQIBAwMCCgwCBAkJCQkCAwwKAQEBAg0ECgMCAgEMCgwSEhISEhIMCgEDAgIKAQkBAAEBAQMCAxUBBmlqa2xtbgEDAQMCEgIEAQIGb3BxcnN0AgMCAwEMBAEDAgEBAQMDBXV2cXd4BAMBAwICAQEHCAEDAgQCAQEkCgEkBgEBBwECAQQCAwwMDAEMAQEDCgIAAQEBAxMBAwkDAAEBEgMAAAAJAgAAAAA=',
  furnisher:'GxEJFqytpnRscEhDTf/ggvSiPqxZMNGRnmYwNyolMuDo3IWJebJxgZyhdtFwjR0SIDsbHJZUZKijjEAnL3FgVM3JyF1BO/q4U+WPTBRxc0jDt68BAR0IAQECAQEBAQEWCgEBAgICAgICAgEVDQECAwIDAgICAgIBAQEREQEBAgMDAgICAgICAgICAwEBDhMBAwMCAgMCAgICAgMCAgICAwIBDRIBAwICAgMDAgICAgIDAgICAgEOEwEDAgIDBAMCAgICAgICAwMDAwENFAEDAwICAwQCBAMCAgIDAgICBAMBDBQFBgMCAgIDAwQDAwICAwMCAgIEAQoVAQEHBgIDAgQICAgEAwICAgMDAgIBDRMJBwMDAgQICAgIBAMCAgIDAgIBDRQJBwQDCgoKCggICgQEAgICAwMEAQwTCQcEAwsMDA0NDQ0MDAsEBAQBAQ0RCQcEBAsODg0ICA0ODgsNDQEPEAkHAQEPDw8ICAgIDw8PCAEQEAkQAQgICAgICAgICAgICAESEQEICAgIEREREQgICAgBEAkQEAwBCAgRCBISCBEICAEBAxAGEBEKAQgICAgICAgIAQIDEAUQEggBExMTExMTAQMDEAcQEAwBFBUTFg0NFhMVFAEBAxAFEA8RARMUFxYWFhYWFhcUEwEQBhAPEQETFBUUFxcXFxcVFBMBEAcQDxEBExQVFBQVFRUVFRQTARAGEA4SAQEBFBgZFBQUFBQUFwEBEAUQDRMBCAgIARcXFRUVFRcXAQgIEAcQDRMBCAgNBhQUBxcXCRcXBg0IEAUQDRMBCAgNCQcHBxoaGxsaCQ0IEAYQDhIBAQEHBgYGGhoaGhoJAQEQBxAQDAEJCQcJGhoaGgkJAQEFEAYQEBAODAEXFxcXAQEXFxcXAQEFEAUFBRAOBQENDQ0BAgUBDQ0NAQEFEBAQEBAOBQENDQ0BAgUBDQ0NARQEAQ0NAQQEAQ0NAQAArgIBABwBAQECAgEEAQAVAQEBAQIGAgEAFAYBAgMCAwIEAQECAQAQAQEBAgIDAQECCAIDAQEBAA0CAQMBAQIBAgMCBAIDAgMEAwIBAAwDAQMCAgEDAQECBAIDAgMCAQANAwEDAgEEAwQDAgYBAwMCAQAMAgEDAQECAQYDBAIEAwICAgMCAgQEAwEACwEBAgECAgEDAQIEAwEBAgEBAwEBAgIDBAEACQEBAQEEAgQDAgQIAgMEAwICAQMBAQIBAgEADAEBAwMCBAgDAwQDAgICAwIBAgEADAEBAgIDCgMBCAECCgQBAQICAQMBAwQBAA4DAwsMAQENAwEMAQILBAIBAQEBABACCw4BAg0IAQINDgECCw0BAgEAEgEPAgEIAwEPAgMIAQASAQgLAgEAEQIBCAMBEQMBCAMCAQASAgEIAQMRCBIBAwgRCAECAQAUAgEIBwIBAAAAAACuAgABHAEAAQIBAgQBARUBAAEBAQYCAgEUBgABAgMCAwQBAgIBARABAAECAQIBAQMIAgIDAQEBDQIAAQEBAwECAgMEAgIDAwQCAwIBDAMAAQMCAQIBAQMEAgIDAwICAQ0DAAEDAQQCAwQDBgECAwIDAQwCAAEBAQMBBgIDBAIEAwICAgMCBAIEAwELAQACAQMCAQIBAgMEAQEDAQECAQEDAgMCBAEJAQABAQECBAIDAgQCAwgEAwIBAgEBAwECAgEMAQADAwMCBAMDCAQDAgICAwECAgEMAQACAgQDAwEKAQIICgEBBAIBAgEDAwQBDgMEAwsBAQwDAQ0BAgwLAgEEAQEBEAIECwECDg0BAggNAQIOCwECDQESAQECAQ8DAQgCAw8IARIBAQsCCAERAgABAwEIAwERAwIIARICAAEBAwgRCAEDEggRAQIIARQCAAEHAggBAACvAgABHAEAAQIBAgQBARUBAAEBAQYCAgEUBgABAgMCAwQBAgIBARABAAECAQIBAQMIAgIDAQEBDQIAAQEBAwECAgMEAgIDAwQCAwIBDAMAAQMCAQIBAQMEAgIDAwICAQ0DAAEDAQQCAwQDBgECAwIDAQwCAAEBAQMBBgIDBAIEAwICAgMCBAIEAwEOAQMCAQIBAgMEAQEDAQECAQEDAgMCBAEJAQADBQMCAwIEAgMIBAMCAQIBAQMBAgIBDgECAQMDAgQDAwgEAwICAgMBAgIBDgMDBAMDAQoBAggKAQEEAgECAQMDBAENBAEEAwsBAQwDAQ0BAgwLAgEEAQEBDgEBAQIECwECDg0BAggNAQIOCwECDQEQAQABAQECAQ8DAQgCAw8IARECAAELAggBEQIAAQMBCAMBEQMBCBMCAAEBAwgRCAEDEggRAQIIARQCAAEHAggBAACwAQAdCAAAAQAAAAAAFgQAAAEBAQQBAQEBFgMAAQEBAQIGAgAAEQQAAAECAgEDBQUBAQEAAA4DAAEBAQEDBgECAwQDAQEADwEDAwECBAIDAgMDAwIBEQICAwYBAwEFAgICAQAPAQIBAwMEAwECAgIDBwIDAwMDAQALAgABBAMDBAICAQIDAQICAgQDCwIABQICAwIBBQIDAwQDAwEDAQECAgIEAQoFAQcGAwIGAwQDAgIBAxICAgMBBAIECAgCAwQDAgIFAwICAQANAQMCEAoKCgoICAoEBAICAgMDBAEPAQMBAgwMAQINDQECDAwBBQQEBAEBDgcBBAQLDg4NAgcNDg4LDQ0BDwEHAgQBDw8PBAMPDw8RAgkQBgQICAgIFwIBCAIGCBEREREIAgEIFAIBCAEBEQECEhIBAREBAggBFgkICAgICAgICAEVAg0IAADQAQAdCAAAAQAAAAAAFgQAAAEBAQQBAQEBFgMAAQEBAQIGAgAAEQQAAAECAgEDBQUBAQEAAA4DAAEBAQEDBgECAwQDAQEADwEDAwECBAIDAgMDAwIBEQICAwYBAwEFAgICAQAPAQIBAwMEAwECAgIDBwIDAwMDAQALAgABBAMDBAICAQIDAQICAgQDCwIABQICAwIBBQIDAwQDAwEDAQECAgIEAQoFAQcGAwIGAwQDAgIBAxICAgMBBAIECAgCAwQDAgIFAwICAQANAQMCEAoKCgoICAoEBAICAgMDBAEPAQMBAgwMAQINDQECDAwBBQQEBAEBDgcBBAQLDg4NAgcNDg4LDQ0BDwEHAgQBDw8PBAMPDw8RAgkQBgQICAgIFwIBCAIGCBEREREIAgEIFAIBCAEBEQECEhIBAREBAggBFAoUAQgICAgICAgIFQMICAgAAM8BAR0DAQECAQQBAQEBFgUBAQICAgEDAgICAQEAFAUBAgMCAwUBAQEBAREGAQECAwMCAQECBQICAwEBAQ4EAQMDAgIBAgQBAwUBAg4EAQMCAgEBAwsDAQAADAMBAwIBAgMEAQECBQUCAwMDAw4CAQMFAwIEAwMBAwEDAgIEDgIFBgEBAgMDAwQDAwEDBQIBAAkDAQEHAQECAgQECAgIAgECBgMBAAAKAwAJBwEEAwIECAkBAgECAQAOAQQBBAoKCgoCAQoBAQQEAgMEDxMEAwsMDA0NDQ0MDAsEBAQBAQAADQEEAQYLDg4NCAgBCQ4OCw0NAQAAAA8GAQ8PDwgIAgcPDw8IAQAADwcQAQgICAgIBAQICAgBEAQAAAEIAwQRERERBAEBFgERAQMSEggDAgEAFwEIAQIICAEECAEAABQKDRUTFg0NFhMVFBUDExQXAACvAQEdCAEBAgEBAQEBFgQBAQICAQQCAgICFgMBAgMBAQMGAgEBEQQBAQIDAgECBQUCAgMBAQ4DAQMDAQECBgEDAwQCAwIBDwECAwEDBAICAwMDAgEAEQIDBAYBAgEFAwMDAwEPAQMBAwIDBAECBAMDBwMCAgIEAwEMAgUGAwMCAwMCAQMDAQMCAgIECwMBAQcBAgIDAQUECAgIBAMBAgEBAwICAQAKBQAACQcDBgMIBAMCAQITAQQBBAoKCgoCAwoEBAIFAgMDBAEQEAsMDA0NDQ0MDAsEBAQBAQAPAQQBAg4OAQIICAECDg4BBQ0NAQAADwYBAQ8PDwgCBwgPDw8IAQAQARABBAgICAgEAwgICBICAAAFBBEREREXAgABAgYRCBISCBECAgEAEwIAAQEBCAECCAgBAQgBAgEAFQoAARMTExMTEwEAFgEUAAA='
}
const decodedClerks=new Map()
function clerkPixels(id){
 if(decodedClerks.has(id))return decodedClerks.get(id)
 const src=atob(clerkSheets[id])
 let j=0
 const read=()=>src.charCodeAt(j++)
 const n=read(),palette=[[0,0,0,0]]
 for(let i=0;i<n;i++)palette.push([read(),read(),read(),255])
 const poses=[]
 let rgba=new Uint8ClampedArray(32*42*4)
 for(let f=0;f<9;f++){
   rgba=rgba.slice()
   let k=0
   for(;;){
     const skip=read(),count=read()
     if(!skip&&!count)break
     k+=skip
     for(let i=0;i<count;i++)rgba.set(palette[read()],4*k++)
   }
   poses.push(rgba)
 }
 decodedClerks.set(id,poses)
 return poses
}

// Keep the original maid's 27 × 47 cells, tray, (12,38) anchor and frame
// timing. New shopkeepers use the same 32 × 42 cells as the walking hero.
function hostPatch(v){
 const [a,b]=v.host.pos
 const [x,y,d]=v.V([a,.4,b])
 const {maid}=v,w=maid?27:32,h=maid?47:42,ax=maid?12:16,ay=maid?38:40
 const pitch=maid?(y-v.V([a,33.4,b])[1])/38:v.s*.77
 const l=Math.max(0,Math.floor(x-ax*pitch)),t=Math.max(0,Math.floor(y-ay*pitch))
 const rw=Math.min(v.w,Math.ceil(x+(w-ax)*pitch))-l,rh=Math.min(v.h,Math.ceil(y+(h-ay)*pitch))-t
 const under=new Uint8ClampedArray(rw*rh*4)
 for(let j=0;j<rh;j++){
   const start=((j+t)*v.w+l)*4
   under.set(v.img.subarray(start,start+4*rw),4*j*rw)
 }
 return {x,y,d,w,h,ax,ay,pitch,l,t,rw,rh,under,mask:new Uint8Array(rw*rh)}
}

// Refresh just the native character rectangle on a pose change. Furniture
// and actors use the same depth units even after rotating the room.
function paintHost(v,time,still=false){
 if(!v.host)return
 const frame=still?0:maidPose(time)
 if(v.pose===frame)return
 v.pose=frame
 const {x,y,d,w,h,ax,ay,pitch,l,t,rw,rh,under,mask}=v.staffPixels??=hostPatch(v)
 const ctx=v.canvas.getContext('2d'),buf=ctx.createImageData(rw,rh),out=buf.data
 const atlas=v.maid?tavernAtlas():clerkPixels(v.host.id)[frame]
 out.set(under);mask.fill(0)
 for(let j=0;j<rh;j++){
   const b=(t+j+.5-y)/pitch,row=Math.floor(ay+b)
   const z=d-(t+j+.5-y)/(Math.sqrt(3)*v.s)
   for(let i=0,k=j*rw;i<rw;i++,k++){
     if(v.depth[(j+t)*v.w+l+i]>z+.18)continue
     const a=(l+i+.5-x)/pitch,col=Math.floor(a+ax)
     if(col<0||row<0||col>=w||row>=h)continue
     const idx=(v.maid?243*row+frame*27+col:32*row+col)*4,p=4*k
     if(atlas[idx+3]){
       mask[k]=1
       out[p]=atlas[idx];out[p+1]=atlas[idx+1];out[p+2]=atlas[idx+2];out[p+3]=255
     }else if(a*a/100+b*b/9<1){
       out[p]=out[p]*.612+14;out[p+1]=out[p+1]*.612+8;out[p+2]=out[p+2]*.612+16
     }
   }
 }
 ctx.putImageData(buf,l,t)
}
function hostHit(v,[u,r]){
 const box=v.staffPixels
 if(!box)return false
 const {x,y,pitch,ay}=box
 return Math.abs(u-x)<=pitch*13&&r>=y-ay*pitch&&r<=y+pitch*3
}
function hostCovers(v,x,y,z){
 const box=v.staffPixels
 if(!box)return false
 const {l,t,rw,rh,d,mask}=box
 const i=Math.floor(x)-l,j=Math.floor(y)-t
 return i>=0&&j>=0&&i<rw&&j<rh&&mask[i+j*rw]===1&&d-(y-box.y)/(v.s*Math.sqrt(3))>z
}

const smithFrames=[]
function paintSmithClerk(ctx,x,y,t,size=76){
 const frame=maidPose(t)
 if(!smithFrames[frame]){
   const sprite=makeCanvas(32,42)
   sprite.getContext('2d').putImageData(new ImageData(clerkPixels('smithyard')[frame],32,42),0,0)
   smithFrames[frame]=sprite
 }
 const k=size/40
 ctx.save()
 ctx.imageSmoothingEnabled=false
 ctx.fillStyle='#311c3259';ctx.beginPath();ctx.ellipse(x,y,k*9,k*3,0,0,Math.PI*2);ctx.fill()
 ctx.drawImage(smithFrames[frame],Math.round(x-k*16),Math.round(y-size),32*k,42*k)
 ctx.restore()
}

// Ver. 004. An open customer aisle connects the front sill at (28,44),
// the stair landing and the counter stop (-4,5). Coordinates below are
// room-local. A part's footprint travels with its surfaces and fittings.
function workshopRoom(g,id){
  const forge=id==='forge',walls=shopWalls(g)
  if(g.spacious){
    const fit=forge?{
      'Guild runner':[28,88],'Sconce':[-149,-26],
      'Charcoal furnace':[-115,-96],'Hardy anvil':[-109,-61],
      'Quench tub':[-85,-59],'Star ore':[-138,-49],
      'Crystal stock':[-84,-94],'Ingot chest':[-67,-95],
      'Smithing bench':[-37,-97],'Shield and hammer rack':[-38,-105],
      'Spear stand':[-145,11],'Timber pile':[125,92],
      'Smiths guild colours':[-150,1]
    }:{
      'Tidal runner':[28,88],'Sconce':[-149,-28],
      'King salmon trophy':[-117,-104],'Hemp net':[-42,-105],
      'Rescue buoy':[-150,15],'Skiff display':[-117,-89],
      'Bamboo rod rack':[41,-98],'Ice display':[-70,-6],
      'Live bait':[-95,-9],'Salt barrel':[-136,78],
      'Wicker trap':[-118,79],'Eel basket':[-102,77],
      'Chart table':[104,55],'Mooring rope':[-81,-85],'Cork floats':[-102,-70]
    }
    return fittedHall(g,fit,room=>workshopRoom(room,id))
  }
  const {box:B,beam:L,poly:P,ball:O,cyl:C,join:J,light}=g
  const part=(name,x,z,w,d,type,fn)=>g.part(name,x,z,w,d,0,type,()=>fn(x,z))
  const ink='#352335',dark='#502831',bark='#712e2c',wood='#844334',oak='#a65539',cedar='#bc693b',peach='#df8a4a'
  const iron='#43374a',lead='#635969',steel='#858294',silver='#bdb9b0',white='#fff0c7',cream='#ffdaa1',rope='#d2a164',bronze='#bd7c34',gold='#ffbc46',sun='#fff192'
  const garnet='#742039',claret='#92243a',red='#c6403a',rose='#ec6246',plum='#703245',deep='#1a3942',sea='#1f6569',teal='#2b8880',foam='#7ed4bc',sky='#8adbec',blue='#397ea1'
  const tau=2*Math.PI,signs=[-1,1]
  function hoop(x,y,z,r,t,c,p='xy',n=16){
    const pt=a=>[x+r*Math.cos(a),y+(p==='xy'?r*Math.sin(a):0),z+(p==='xz'?r*Math.sin(a):0)]
    for(let i=0;i<n;i++)L(pt(i*tau/n),pt((i+1)*tau/n),t,c)
  }
  function lamp(x,y,z){
    C(x,y+.56,z,2.15,1.11,iron,8)
    C(x,y+3.68,z,1.84,5.2,'#ffca44',8)
    C(x,y+3.41,z,1.91,3.12,sun,8)
    for(const a of signs)for(const b of signs)B(x+1.42*a,y+3.6,z+1.42*b,.43,5.91,.43,iron)
    for(const h of [1.13,6.22])C(x,y+h,z,2.22,.72,bronze,8)
    C(x,y+6.8,z,2.12,.81,iron,8);C(x,y+7.59,z,1.36,.87,lead,8)
    hoop(x,y+8.4,z,1,.42,bronze)
    light(x,y+3.6,z,17,.93)
  }
  function cask(name,x,z,water=false){
    part(name,x,z,12,12,'floor',()=>{
      C(x,5.42,z,5.44,10.81,dark,12)
      for(let i=0;i<12;i++){
        const a=tau*i/12
        L([x+Math.cos(a)*4.68,0,z+Math.sin(a)*4.68],[x+Math.cos(a)*5.16,11.1,z+Math.sin(a)*5.16],1.28,i%2?oak:cedar)
      }
      for(const h of [1.22,8.02,10.4])C(x,h,z,h<2?5.75:5.96,1.28,iron,12)
      C(x,11.04,z,5.78,.53,bronze,12);C(x,11.21,z,5.32,.27,bark,12)
      C(x,11.36,z,4.84,.24,water?sea:oak,12)
      if(water){
        B(x+1,11.51,z-2,3,.08,.43,foam);B(x-1.6,11.51,z+.78,1.86,.09,.36,foam)
      }else{
        for(let i=-1;i<=1;i++)B(x+2.31*i,11.5,z,.31,.12,i===0?9.51:8.21,bark)
        C(x+3,11.7,z,1,.46,bronze)
      }
    })
  }
  function crate(x,y,z,w=11,d=10,h=9){
    B(x,y+h/2,z,w-.4,h-.41,d-.4,dark)
    for(let i=0;i<4;i++)B(x,y+h/2,z+(i-1.5)*d/4,w-.19,h-.13,d/4-.22,i%2?wood:oak)
    for(const k of signs){
      for(const a of signs){
        B(x+a*(w/2-.53),y+h/2,z+k*(d/2-.49),1.55,h+.46,1.55,cedar)
        for(const b of signs)B(x+a*(w/2-.48),y+h/2+b*(h/2-.8),z+k*d/2,1.94,1.56,1.05,iron)
      }
      L([x-w/2+.9,y+.68,z+k*d/2],[x+w/2-.9,y+h-.68,z+k*d/2],1.16,cedar)
    }
    for(const a of signs)B(x+a*(w/2-1),y+h,z,1.36,.73,d,peach)
  }
  function bench(x,z,w,d,h=11){
    for(const a of signs)for(const b of signs){
      const u=x+a*(w/2-1.89),v=z+b*(d/2-1.65)
      B(u,h/2,v,2.44,h,2.42,wood)
      for(const y of [1,h-2.95])B(u,y,v,2.86,1.83,2.85,iron)
    }
    B(x,h-2,z,w,2.3,d,dark)
    for(let i=0;i<4;i++)B(x,h-.59,z+(i-1.5)*d/4,w+.26,1.18,d/4-.22,i%2?oak:cedar)
    B(x,h,z+d/2-.42,w,.18,.54,peach)
  }
  function hammer(x,y,z){
    L([x-3.5,y+.55,z+2],[x+1.7,y+1.41,z-1],1.25,peach)
    L([x+.61,y+1.23,z-2.97],[x+2.94,y+1.23,z+.99],2.55,steel)
    L([x+2.51,y+1.23,z+.22],[x+2.98,y+1.23,z+1],2.6,silver)
    L([x+1.41,y+1.23,z-1.45],[x+1.93,y+1.23,z-.56],2.74,lead)
  }
  function anvilMark(x,y,z){
    B(x,y+1.8,z,6.2,1.32,.42,gold);B(x+.32,y,z,2.56,3.38,.45,gold)
    B(x+.32,y-1.92,z,5,1,.51,gold)
    P([[x-3.08,y+2.43,z],[x-4.73,y+2.43,z],[x-3.08,y+1.1,z]],gold)
  }
  // The stone paving sits flush with the timber apron and follows the deck.
  if(forge){
    g.group('deck')
    const stone=['#755555','#805c55','#755451','#70545a','#825e59','#7a5958']
    const span=g.hall?roomPlan.halfX:64,depth=g.hall?roomPlan.halfZ:45
    const rows=Math.round(depth/3.75),step=depth*2/rows
    B(0,.11,0,span*2,.07,depth*2,iron)
    for(let i=0;i<rows;i++)for(let j=0;-span+j*16-(i%2)*8<span;j++){
      const left=-span+j*16-(i%2)*8
      const a=Math.max(-span,left),b=Math.min(span,left+16)
      const z=step*(i+.5)-depth
      B((a+b)/2,.21,z,b-a-.26,.13,step-.29,stone[(i+7*j+j*j+i*j*3)%6])
      B((a+b)/2,.286,z+3.39,b-a-.61,.058,.24,'#92695b')
      if(!g.hall||(i*3+j)%5===0)for(const s of signs)B((a+b)/2+s*(b-a)*.27,.29,z+s*1.37,.47,.08,.33,'#65474c')
    }
    g.group('inside')
  }
  part(forge?'Guild runner':'Tidal runner',28,26,17,30,'rug',(x,z)=>{
    const base=forge?claret:sea,trim=forge?gold:foam
    B(x,.42,z,17,.13,30,base)
    for(const a of signs){
      for(const edge of [7.02,8.04])B(x+a*edge,.51,z,.32,.11,29.98,trim)
      for(const edge of [13.64,14.43])B(x,.54,z+a*edge,15.64,.11,.24,trim)
      for(let j=0;j<14;j++)B(x+j*1.16-7.56,.41,z+15.28*a,.61,.17,.96,rope)
    }
    for(const q of [-8,0,8])for(const a of signs)for(const b of signs)
      L([x+a*4,.58,z+q],[x,.58,z+q+b*3.24],.26,trim)
  })
  part(forge?'Guild counter':'Tackle counter',-4,-10,39,13,'floor',(x,z)=>{
    const trim=forge?iron:deep
    B(x,6.11,z,37,11.98,11,bark)
    for(let i=0;i<10;i++)B(x+(i-4.5)*3.56,6.42,z,3.39,10.95,11.47,i%2?oak:wood)
    for(const y of [1.42,10.34])B(x,y,z,37.32,1.57,11.91,dark)
    for(const sign of signs)for(const k of [7.61,17.91]){
      B(x+sign*k,6.17,z,1.9,11.73,12.38,trim)
      for(const y of [2.4,9.6])O(x+sign*k,y,z+6.21,.56,.56,.42,gold)
    }
    B(x,12.21,z,38.94,2.1,12.82,dark)
    for(let i=0;i<4;i++)B(x,13.58,z+(i-1.5)*3.27,39.18,1.47,3.08,i%2?cedar:oak)
    const textile=forge?sea:claret
    B(x,14.43,z+.08,13,.24,13.01,textile);B(x,9.33,z+6.56,13,10.59,.54,textile)
    for(const sign of signs){
      B(x+sign*5.79,14.62,z,.43,.21,13.15,gold)
      B(x+sign*5.79,9.33,z+6.92,.43,10.64,.19,gold)
    }
    B(x,4.48,z+6.9,13,.68,.28,gold)
    for(let j=-6;j<=6;j++)B(x+j,3.54,z+6.74,.61,1.62,.68,gold)
    if(forge)anvilMark(x,9.34,z+6.92)
    else{
      O(x-.7,9.31,z+6.84,3.54,1.88,.31,cream)
      P([[x+1.52,9.31,z+7],[x+4.38,11.56,z+7],[x+4.38,7.05,z+7]],gold)
      O(x-2.75,9.64,z+7.19,.48,.48,.26,deep)
    }
    lamp(x+15,14.32,z-1.94)
    if(forge)hammer(x-12,14.32,z-.83)
    else{
      B(x-11.67,14.42,z+.37,7.67,.28,6.6,cream)
      for(let i=0;i<4;i++)B(x-11.84,14.62,z-1.38+i,3.85+i%2,.18,.38,wood)
      L([x-10,14.96,z+3.29],[x-7.02,14.96,z-2.18],.62,bronze)
    }
  })
  if(walls.left)part('Sconce',-58,forge?-9:-28,7,5,'wall',(x,z)=>{
    L([x-5,40,z],[x,40,z],1.21,iron);L([x,40,z],[x,35,z],.59,iron)
    lamp(x,26,z)
  })
  if(g.hall){
    hallMat(g,forge?'Guild seal':'Dock seal',-4,16,44,24,forge?garnet:deep,forge?gold:foam)
    if(walls.back)for(const x of [-145,-61,19,112])g.item(44,x,-104)
    if(walls.left)for(const z of [-84,84])g.item(44,-150,z,3)
    for(const x of [-145,-61,19,112])if(walls.back)light(x,37,-104,27,.7)
    for(const z of [-84,84])if(walls.left)light(-150,37,z,27,.7)
  }
  if(forge){
    part('Charcoal furnace',-43,-32,36,22,'floor',(x,z)=>{
      const stones=['#796872','#806a6b','#8a7172','#745f63','#95756d']
      const stone=n=>stones[(50+n)%5]
      B(x,15.1,z-4.88,32,29.62,10.08,iron)
      // The rear courses are visible through the cutaway on reverse views.
      for(let row=0;row<6;row++)for(let col=0;col<3+(row%2);col++){
        const a=Math.max(-16,-16+(col-(row%2)*.5)*10.67)
        const b=Math.min(16,-16+(col+1-(row%2)*.5)*10.67)
        B(x+(a+b)/2,2.71+4.92*row,z-10.29,b-a-.2,4.71,1.31,stone(row+col))
        B(x+(a+b)/2,4.8+4.92*row,z-11,b-a-.27,.42,.26,steel)
      }
      B(x,14.7,z+.71,22,21.9,.52,ink)
      B(x,29.1,z,33,6.96,16,lead)
      for(let i=0;i<4;i++)for(const k of signs){
        B(x+13.67*k,3.07+i*5,z,6.28,4.8,16.82,stone(i+k))
        B(x+13.67*k,5.01+i*5,z+8.51,6.23,.62,.44,steel)
      }
      for(let i=0;i<11;i++){
        const pt=(j,r,v)=>[x+Math.cos(j*tau/22)*r,13+Math.sin(j*tau/22)*r,z+v]
        const arc=v=>[pt(i+.04,10.71,v),pt(i+.04,16.97,v),pt(i+.97,16.97,v),pt(i+.97,10.71,v)]
        J(arc(1),arc(9.21),i===5?silver:stone(i+2))
      }
      for(let j=0;j<5;j++)B(x+(j-2)*6.93,1.99,z+5.78,6.8,3.88,10.51,stone(j))
      B(x,31.1,z+.28,35.18,2.1,18.25,iron)
      B(x,32.17,z+.24,35.76,.65,18.5,steel)
      if(walls.back){
        for(let i=0;i<5;i++)for(let j=-1;j<=1;j++){
          const w=10.45-i*.73
          B(x+w*j,34.89+i*4.91,z-3.21-i*.27,w-.21,4.79,14.45-i*.57,stone(i+j))
        }
        B(x,57.48,z-4.41,24,2.3,13.47,iron)
        B(x,47.2,z+4.47,11.25,15.2,.66,garnet)
        P([[x-5.64,39.6,z+4.74],[x+5.64,39.6,z+4.74],[x,35.71,z+4.74]],garnet)
        for(const s of signs){
          B(x+s*5.63,47.17,z+4.91,.59,15.48,.59,gold)
          L([x,35.71,z+4.89],[x+s*5.63,39.62,z+4.89],.65,gold)
        }
        anvilMark(x,45.41,z+4.94)
      }
      for(let i=0;i<11;i++){
        const u=x+(i-5)*1.76,h=[4,7,10,15,8,12,17,13,9,11,6][i]
        O(u,4.58,z+6,2,1.66,1.9,i%2?red:iron)
        for(const [k,c] of [[0,'#e53808'],[1,'#ff7a12'],[2,'#ffca1b'],[3,'#fffab3']]){
          const height=h*(1-k*.22),v=z+4.28+k*1.04
          O(u,5.74+height*.47,v,1.78,height*.59,1.67,c)
        }
        B(u+.3,h*.5+13.1,z+8.3,.43,.74,.43,gold)
      }
      B(x,6.65,z+10.27,22,.97,1,iron)
      for(let i=-4;i<=4;i++)B(x+i*2.31,6,z+10.22,.76,5.07,.87,lead)
      light(x,13,z+8,35,2.12)
    })
    part('Hardy anvil',-36,3,21,16,'floor',(x,z)=>{
      C(x,4.2,z,7.71,8,wood,14)
      for(let i=0;i<14;i++){
        const a=i*tau/14
        B(x+7.26*Math.cos(a),4.2,z+7.26*Math.sin(a),1.05,8.13,1.19,i%2?cedar:oak)
      }
      for(const y of [1.21,6.17])C(x,y,z,8.09,1.33,iron,14)
      C(x,8.13,z,7.97,.86,peach,14)
      C(x,8.63,z,6.64,.26,oak,14)
      B(x,9.44,z,12.06,1.89,7.67,iron)
      B(x,10.74,z,10.63,1.51,6.52,lead)
      B(x,12.86,z,6.57,4.4,5.5,iron)
      B(x,15.19,z,11.62,2.4,6.38,lead)
      B(x+1.43,17.02,z,13.77,2.58,6.59,steel)
      B(x+1.43,18.4,z,13.93,.57,6.7,silver)
      const section=(u,y,w,h)=>signs.flatMap(k=>[k,-k].map(s=>[x+u,y+s*h,z+k*w]))
      J(section(-5,16.65,3.28,1.87),section(-11.17,18.05,.72,.52),steel)
      L([x-.4,19.2,z+1.1],[x+6.87,19.2,z+1.05],1.15,'#ff6a15')
      L([x+.25,19.92,z+1.1],[x+3.66,19.92,z+1.1],.53,sun)
      for(const s of signs)L([x+5.6,19.41,z+1.08+s*.81],[x+10,19.41,z+1.08-s*1.5],.55,iron)
      light(x+1,20,z,8,.88)
    })
    cask('Quench tub',-34,22,true)
    function crystal(x,y,z,k=0){
      for(const s of [-1,0,1]){
        const u=x+s*2.3,v=z+Math.abs(s)*1.24,h=10.3-Math.abs(s)*2.02+k
        const ring=(a,r)=>[[1,0],[0,1],[-1,0],[0,-1]].map(([i,j])=>[u+i*r+a*.31*s,y+a,v+j*r])
        const base=ring(0,1.28),mid=ring(h*.73,1.84),tip=ring(h,.09)
        for(let i=0;i<4;i++){
          const j=(i+1)%4
          P([base[i],base[j],mid[j],mid[i]],[blue,sky,teal,sea][i])
          P([mid[i],mid[j],tip[j],tip[i]],[sky,'#c0fffb',teal,blue][i])
        }
      }
      L([x+.36,y+1.28,z+1.39],[x+.13,y+6.97+k*.66,z+1.94],.57,'#c0f6fc')
    }
    part('Star ore',-54,27,13,12,'floor',(x,z)=>{crate(x,.18,z,12,11);crystal(x,9.48,z,2)})
    part('Crystal stock',-17,-36,12,11,'floor',(x,z)=>{crate(x,.18,z);crystal(x,9.48,z)})
    part('Ingot chest',-17,33,12,11,'floor',(x,z)=>{
      crate(x,.18,z)
      for(let i=0;i<3;i++)for(let j=0;j<3-i;j++)B(x,10.46+1.84*i,z+(j-(2-i)/2)*2.61,6.29,1.82,2.49,i===2?silver:steel)
    })
    part('Smithing bench',27,-35,26,13,'table',(x,z)=>{
      bench(x,z,26,13);crystal(x-7.43,11,z-1.57,-1);hammer(x+4,11,z+.64)
      for(let j=0;j<3;j++)O(x+9.41,11.65,z-2.7+j*1.74,1.74,1.15,1.32,j%2?lead:iron)
    })
    if(walls.back)part('Shield and hammer rack',2,-40,27,5,'wall',(x,z)=>{
      for(const y of [15,29,41])B(x,y,z-1.83,28,1.77,2.57,dark)
      for(const j of [-1,0,1]){
        const u=x+j*9.22
        O(u,41,z,4.48,4.48,1.53,iron);O(u,41,z+.93,4.12,4.09,1.36,steel)
        O(u,41,z+1.36,3.28,3.22,1.26,j===0?claret:deep);O(u,41,z+2.06,2.23,2.24,1.46,silver)
        for(let i=0;i<4;i++)O(u+Math.cos(i*tau/4)*3.6,41+Math.sin(i*tau/4)*3.62,z+1.87,.58,.57,.41,gold)
        B(u,23,z,1.41,16.44,1.5,peach);B(u,17.81,z,1.65,6.14,1.71,wood)
        B(u,29,z,6.11,3.66,3.89,steel)
        for(const s of signs)B(u+2.59*s,29,z,1,4.22,4.07,silver)
      }
    })
    part('Spear stand',-57,4,10,20,'floor',(x,z)=>{
      B(x,1.44,z,9.2,2.51,20,wood)
      for(const s of signs)B(x-2.31,10.93,z+s*8.91,2.34,21.13,1.74,oak)
      for(const y of [4,17])B(x, y,z,3.9,1.88,20,cedar)
      for(let i=-2;i<=2;i++){
        const v=z+i*3.87,h=33.45-Math.abs(i)*2.53
        C(x,1+h/2,v,.63,h,peach,8);C(x,h,v,1.13,2.58,iron,8)
        for(const s of signs)P([[x,h+.72,v-s*1.86],[x,h+7,v],[x+s*1.6,h+.72,v]],steel)
        O(x,h+2.11,v,1.69,3.17,1.63,silver)
      }
    })
    part('Timber pile',52,35,20,13,'floor',(x,z)=>{
      for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
        const u=x+5.69*(j-(2-i)*.5),h=3+i*4.67
        for(const [depth,r,c] of [[6,2.88,wood],[6.09,2.35,peach],[6.16,1.46,oak],[6.24,.82,rope]]){
          const pt=v=>Array.from({length:9},(_,a)=>[u+r*Math.cos(a*tau/9),h+r*Math.sin(a*tau/9),z+v])
          J(pt(depth),pt(-depth),c)
        }
      }
    })
    if(walls.left)part('Smiths guild colours',-60,27,3,19,'wall',(x,z)=>{
      B(x,53.11,z,1.9,1.9,18.44,bronze)
      B(x,41.13,z,.87,23.1,14.51,deep)
      P([[x,29.63,z-7.3],[x,29.63,z+7.3],[x,24,z]],deep)
      for(const s of signs){
        B(x+.52,41.05,z+7.25*s,.49,23.06,.68,gold)
        L([x+.52,29.56,z+s*7.25],[x+.52,24,z],.64,gold)
      }
      B(x+.77,43.11,z,.57,2,9.23,gold)
      B(x+.77,40.13,z,.57,4.93,4.3,gold)
      B(x+.77,37.78,z,.57,1.47,7.51,gold)
      P([[x+.99,44.11,z+4.56],[x+.99,44.11,z+6.18],[x+.99,42.11,z+4.56]],gold)
    })
    if(g.hall){
      // A foot-powered sharpening station. The rim turns on a real axle
      // between two cheek boards; a shallow tray below catches the grit.
      part('Grinding wheel',-79,-9,33,21,'floor',(x,z)=>{
        B(x,1.95,z,30,3.1,17,dark);B(x,3.67,z,28,1.11,15,lead)
        B(x,4.27,z,26,.31,13,sea)
        for(const s of signs){
          for(const d of signs)L([x+9*d,0,z+s*7],[x+4*d,14,z+s*7],2.7,oak)
          B(x,13.8,z+s*7,18,3.16,3,wood)
          B(x,14,z+s*8.62,3.9,4.13,.8,bronze)
        }
        const disc=(r,z0,z1,c)=>{
          const face=v=>Array.from({length:22},(_,i)=>[x+Math.cos(i*tau/22)*r,14+Math.sin(i*tau/22)*r,v])
          J(face(z0),face(z1),c)
        }
        disc(10.3,z-4,z+4,steel)
        for(const s of signs){
          disc(8.57,z+4*s,z+4.2*s,lead);disc(3,z+4*s,z+4.6*s,bronze)
        }
        L([x,14,z-10],[x,14,z+10],2,iron)
        L([x,14,z+10],[x+5,11,z+10],1.4,bronze)
        L([x+5,11,z+10],[x+5,11,z+14],1.46,oak)
      })
      // The racks on the east wall hold the finished wares. Leave the
      // landing and the cross-passage between these islands completely free.
      hallMat(g,'Forged colours',83,-49,60,39,deep,bronze)
      part('Helm display',83,-51,49,15,'floor',(x,z)=>{
        bench(x,z,49,15)
        for(const n of [-1,0,1]){
          const u=x+n*14,h=n===0?21:18
          C(u,11.62,z,4.27,1.24,bronze)
          C(u,(12+h)*.5,z,.84,h-12,oak)
          O(u,h,z,5,5,5,n===0?bronze:steel)
          B(u,h-1,z+4.67,8.16,2.08,1.03,ink)
          B(u,h-.62,z+5.36,.82,6.18,.77,n?steel:gold)
          for(const a of signs)B(u+3.74*a,h-2,z+2.56,1.65,6.64,2.7,lead)
          L([u,h+4,z-3],[u,h+5.08,z+2],1.16,n?iron:red)
        }
      })
      // Sorting bench with cut turquoise, ore boxes and a warming lamp.
      part('Assayer’s bench',-71,60,39,17,'table',(x,z)=>{
        bench(x,z,39,17);lamp(x-15,11,z-4)
        for(let j=-1;j<=1;j++){
          const u=x+10*j+3
          B(u,11.67,z,9,1.31,11,dark)
          if(j===1)hammer(u,12.36,z)
          else crystal(u,12.31,z,j?0:3)
        }
      })
      part('Stock bins',-124,67,27,23,'floor',(x,z)=>{
        for(let j=0;j<2;j++)for(const s of signs)crate(x+s*6.5,.17,z-5+j*11)
        crate(x-6.5,9.7,z-5);crystal(x+6.5,9.71,z+5)
      })
      part('Joinery vice',91,43,40,19,'table',(x,z)=>{
        bench(x,z,40,19,13);hammer(x+6,13,z+1)
        for(let i=0;i<4;i++)B(x-11,13.74,z-5+i*3.44,13.78,1.47,2.85,i%2?peach:cedar)
        B(x+15,14.9,z,4,3.79,11,lead)
        for(const s of signs)B(x+15,17.28,z+4*s,5.9,2.72,2.23,steel)
        L([x+15,14.62,z+4],[x+15,14.62,z+10],1.46,iron)
        L([x+15,18.62,z+10],[x+15,10.62,z+10],.73,silver)
      })
      cask('Rain barrel',-118,-31,true)
      cask('Iron filings',-135,-28)
      cask('Wood stain',130,55)
      for(const item of [[9,-72,75],[9,90,59],[27,-37,80],[27,-18,80],
        [7,31,-92],[48,96,-98],[50,70,-99],[51,-12,-63],[9,-8,-77],
        [9,-12,-49],[27,120,-96],[26,115,-9],[9,139,45],[51,72,89]])g.item(...item)
      part('Horseshoes',-12,-63,32,16,'accent',(x,z)=>{
        hammer(x+9,13.1,z+2)
        for(const u of [-10,0]){
          for(let i=0;i<8;i++){
            const pt=n=>[x+u+3.7*Math.cos(n*.52-.25),13.68,z-3.7*Math.sin(n*.52-.25)]
            L(pt(i),pt(i+1),1.27,i%2?lead:steel)
          }
        }
        lamp(x+11,13,z-4)
      })
      part('Brass fastenings',72,89,32,16,'accent',(x,z)=>{
        B(x-6,13.84,z,15,1.64,10,wood)
        for(const d of signs)for(let i=-1;i<2;i++){
          C(x-6+4.4*i,15.01,z+2.16*d,1.89,.9,bronze,8)
          C(x-6+4.4*i,15.62,z+2.16*d,.98,.49,gold,6)
        }
        hammer(x+8,13.1,z)
      })
      if(walls.back)g.item(52,31,-105)
    }
  }else{
    function floats(x,y,z,c){
      O(x,y,z,1.77,2.54,1.76,c)
      C(x,y-.41,z,1.84,1.22,cream,9)
      C(x,y+2.36,z,.54,1.02,bronze,7)
    }
    function ropes(x,y,z,r){
      for(let j=0;j<4;j++)hoop(x,y+.53+j*.9,z,r+Math.sin(j)*.27,1.18,j%2?rope:peach,'xz',16)
      L([x-r,y+4.13,z-.68],[x+r,y+4.13,z-.68],.87,cream)
      L([x-r,y+4.13,z+.79],[x+r,y+4.13,z+.79],.87,cream)
    }
    function creel(name,x,z){
      part(name,x,z,12,12,'floor',()=>{
        C(x,3.91,z,5.79,7.65,wood,12)
        for(let i=0;i<9;i++)C(x,.67+i*.89,z,6-i*i*.018,.54,i%2?rope:cedar,12)
        for(let i=0;i<12;i++){
          const a=i*tau/12
          L([x+5.98*Math.cos(a),0,z+5.98*Math.sin(a)],[x+5.44*Math.cos(a),7.53,z+5.44*Math.sin(a)],.68,peach)
        }
        C(x,8.06,z,4.86,.94,rope,12);C(x,8.57,z,3.96,.17,ink,12)
        for(let i=0;i<2;i++)C(x,9.08+i*1.22,z,4.41-i*.41,.59,cedar,12)
        L([x-4.86,8.14,z],[x-3,12,z],.91,rope)
        L([x+4.86,8.14,z],[x+3,12,z],.91,rope)
        L([x-3,12,z],[x+3,12,z],.91,rope)
      })
    }
    if(walls.back){
      part('King salmon trophy',-36,-39,45,9,'wall',(x,z)=>{
        O(x,39,z-2,22.06,11.64,1.89,bark)
        O(x,39,z-1.38,21.67,10.82,1.72,bronze)
        O(x,39,z-.53,20.82,9.81,1.65,deep)
        for(const s of signs){
          P([[x-8,39,z+2],[x+1,39+s*9,z+2],[x+4,39,z+2]],blue)
          P([[x+8,39,z+2],[x+17.11,39+s*6,z+2],[x+15,39,z+2]],foam)
          L([x+9,39,z+2.19],[x+17.11,39+s*6,z+2.19],.77,sky)
        }
        O(x-2.46,39,z+2.33,14.11,6.12,3.87,blue)
        O(x-3.16,38.17,z+2.66,13.44,4.94,3.99,foam)
        O(x-4.12,36.63,z+3,11.17,2.78,3.27,white)
        O(x-11.71,39.38,z+4.48,1.71,1.75,1.04,cream)
        O(x-11.88,39.51,z+5.13,1.13,1.17,.98,ink)
        O(x-12.18,39.99,z+5.87,.44,.44,.38,white)
        L([x-8,41.8,z+5.47],[x-7,39,z+6.53],.79,sea)
        L([x-7,39,z+6.53],[x-8,36.22,z+6.15],.73,sea)
        P([[x-6.1,38,z+6.87],[x-.66,38,z+6.87],[x,34,z+6.87]],blue)
        for(let j=-1;j<=1;j++)for(let i=0;i<4;i++)O(x-2+i*2.57+j,40+j,z+6.07-i*.21,.54,.43,.77,i%2?blue:sea)
      })
      part('Hemp net',1,-40,30,6,'wall',(x,z)=>{
        const knot=(i,j)=>[x-14+2.8*i,52-4*Math.sin(i*Math.PI/10)-j*(2.4+Math.sin(i*Math.PI/10)),z+j*.27]
        for(let j=0;j<8;j++)for(let i=0;i<10;i++){
          L(knot(i,j),knot(i+1,j),j===0?1:.4,j===0?rope:cream)
          L(knot(i,j),knot(i,j+1),.39,rope)
          if(j===7)L(knot(i,j+1),knot(i+1,j+1),.68,rope)
        }
        for(let j=0;j<8;j++)L(knot(10,j),knot(10,j+1),.71,rope)
        for(let i=1;i<10;i+=2)floats(...knot(i,8),i%4===1?red:teal)
      })
    }
    if(walls.left)part('Rescue buoy',-59,19,6,26,'wall',(x,z)=>{
      for(let i=0;i<28;i++){
        const pt=(i,r)=>[x,39+Math.sin(tau*i/28)*r,z+Math.cos(tau*i/28)*r]
        L(pt(i,8.51),pt(i+1.05,8.51),4.46,Math.floor(i/4)%2?cream:red)
        L(pt(i,11.76),pt(i+1.02,11.76),.94,rope)
        if(i%7===0)L(pt(i,10.5),pt(i,11.76),.91,rope)
      }
    })
    part('Skiff display',-38,-33,44,18,'floor',(x,z)=>{
      for(const s of signs){
        B(x+s*12,2,z,2,4,15,bark)
        B(x+s*12,1,z,3,2,16,cedar)
      }
      const profile=(j,k)=>[
        [x-21-j*.43,6+j*1.84,z],
        [x-14-j*.36,4.26+j*1.84,z+k*(4.53+j*.49)],
        [x-8,4+j*1.84,z+k*(6+j*.41)],
        [x+11,4+j*1.84,z+k*(6+j*.41)],
        [x+19+j*.34,5+j*1.84,z+k*(4+j*.54)]
      ]
      for(let j=0;j<5;j++){
        for(const s of signs){
          const a=profile(j,s),b=profile(j+1,s)
          for(let i=0;i<4;i++){
            const outer=[a[i],a[i+1],b[i+1],b[i]]
            J(outer,outer.map(([u,h,v])=>[u,h,v-.82*s]),[deep,sea,teal,sea,cream][j])
            if(j===4)L(b[i],b[i+1],1.37,cedar)
          }
        }
        const end=[profile(j,1)[4],profile(j,-1)[4],profile(j+1,-1)[4],profile(j+1,1)[4]]
        J(end,end.map(([u,h,v])=>[u-.81,h,v]),[deep,sea,teal,sea,cream][j])
      }
      B(x,4,z,30,1.57,11.62,wood)
      for(const i of [-11,0,11])B(x+i,10.44,z,3.74,1.09,13.66,cedar)
      ropes(x+11,11.06,z,3.26)
      for(const s of signs){
        L([x-11,13.81,z-4.8*s],[x+9,13.81,z+4.8*s],1.08,peach)
        L([x-16,13.82,z-7.2*s],[x-11,13.82,z-4.8*s],2.21,rope)
      }
    })
    part('Bamboo rod rack',29,-36,23,9,'floor',(x,z)=>{
      B(x,1.23,z,23,2.46,9,wood)
      B(x,2.54,z,23,.82,9,cedar)
      for(const k of signs)B(x+10*k,11,z-1.17,1.99,22,2.12,wood)
      for(const h of [6,18])B(x,h,z-1.17,22,1.92,2.6,cedar)
      for(let i=-2;i<=2;i++){
        const u=x+i*4,h=35-Math.abs(i)*3.11
        L([u,2.8,z+1.22],[u+i,h,z+.2],.73,rope)
        L([u,3.41,z+1.22],[u,10,z+1.16],1.27,dark)
        O(u,9,z+2.12,1.42,1.45,.76,bronze);O(u,9,z+2.81,.79,.81,.43,iron)
        L([u+i,h,z+.2],[u+.56,h-6.31,z+1.31],.28,cream)
        O(u+.56,h-6.31,z+1.32,.76,1.14,.86,i%2?red:sea)
      }
    })
    part('Ice display',-52,4,16,32,'table',(x,z)=>{
      bench(x,z,16,32,8.8)
      B(x,9,z,15.7,.76,29.97,sky)
      for(const s of signs){
        B(x,10.19,z+15.1*s,16.13,3.67,1.48,cedar)
        B(x+7.24*s,10.19,z,1.54,3.67,30.39,oak)
        B(x+7.24*s,12.06,z,1.56,.41,30.37,peach)
      }
      for(let j=-3;j<=3;j++){
        const v=z+j*4
        O(x+1.06,10.73,v,4.92,1.73,1.76,j%2?silver:foam)
        O(x+1.06,11.51,v,4.2,.98,1.26,j%2?blue:sea)
        for(const s of signs)L([x-3,10.73,v],[x-5.58,10.74,v+1.26*s],1.01,j%2?blue:teal)
        O(x+4.37,11.74,v+.48,.6,.62,.6,ink)
      }
    })
    cask('Live bait',-30,6,true)
    cask('Salt barrel',-54,34)
    creel('Wicker trap',-41,32);creel('Eel basket',-29,34)
    part('Chart table',51,35,19,14,'table',(x,z)=>{
      bench(x,z,19,14);lamp(x+5.18,11,z-3)
      B(x-2.86,11.16,z,9.61,.31,7.35,cream)
      for(const a of signs)L([x-2.86+a*4.9,11.65,z+3.78],[x-2.86+a*4.9,11.65,z-3.78],1.12,rope)
      O(x-2.75,11.39,z,.87,.11,2.27,teal)
      C(x+2,11.62,z+2.27,1.95,.83,bronze,12);C(x+2,12.09,z+2.27,1.57,.29,white,12)
      L([x+1.16,12.35,z+1.49],[x+2.77,12.35,z+3.01],.53,red)
    })
    part('Mooring rope',-16,31,11,11,'floor',(x,z)=>ropes(x,0,z,4.43))
    part('Cork floats',4,-35,13,11,'floor',(x,z)=>{
      crate(x,0,z,13,11,8)
      for(let i=-1;i<=1;i++)floats(x+i*3.72,10.55,z,i===0?teal:red)
    })
    if(g.hall){
      // Make the water visible from all four cutaway angles. Each shallow
      // trough contains its own school and glints, framed by a brass lip.
      function tidePool(name,x,z,colors){
        part(name,x,z,54,25,'floor',(x,z)=>{
          B(x,5,z,52,10,23,dark)
          for(const s of signs){
            B(x,6,z+s*11.35,52,11,1.3,sea)
            B(x,11.82,z+s*11.71,54,1.49,2.04,rope)
            B(x+s*25.96,6,z,2,12,24,wood)
            B(x+s*25.96,11.82,z,2,1.49,24,rope)
            for(let i=-2;i<=2;i++)B(x+12*i,5.52,z+s*11.96,1.71,11.31,1.21,bronze)
          }
          B(x,10.2,z,50,.83,21,teal)
          for(let i=0;i<5;i++){
            const u=x+9*(i-2),v=z+5*(i%2?1:-1),d=i%2?-1:1
            O(u,10.42,v,5.23,.85,1.94,colors[i%3])
            for(const s of signs)L([u-4*d,10.81,v],[u-6.28*d,10.86,v+s*1.8],1.05,colors[i%3])
            O(u+3.5*d,11.2,v+.63,.5,.33,.49,ink)
            B(u+.37,11.28,v+1,3.62,.31,.39,white)
            B(u-1,10.73,z+Math.sin(i),3.08,.3,.44,foam)
          }
          for(const s of signs)B(x+18*s,10.84,z+8*s,6.43,.22,.63,sky)
        })
      }
      tidePool('Copper carp',-82,41,[rose,cream,peach])
      tidePool('River char',79,-43,[sky,silver,blue])
      // The compass marks the navigator's corner beside the chart desk.
      hallMat(g,'Navigation chart',90,53,77,54,deep,foam)
      part('Compass',74,52,32,32,'rug',(x,z)=>{
        C(x,.68,z,15,.11,bronze,32)
        C(x,.77,z,14,.12,blue,32)
        for(let i=0;i<8;i++){
          const pt=(k,r)=>[x+Math.sin(k*tau/8)*r,.88,z-Math.cos(k*tau/8)*r]
          const color=i===0?rose:cream
          P([[x,.88,z],pt(i-.56,4),pt(i,i%2?8:13)],color)
          P([[x,.88,z],pt(i+.56,4),pt(i,i%2?8:13)],rope)
        }
        C(x,.94,z,2,.11,gold,10)
      })
      part('Rigging station',-38,-75,36,15,'table',(x,z)=>{
        bench(x,z,36,15)
        ropes(x-10,11,z,4.44);lamp(x+13,11,z-4)
        for(let i=-1;i<=1;i++)floats(x+i*4.31+2,13.66,z+2.47,i?red:teal)
      })
      part('Reed rod rest',-142,-34,13,41,'floor',(x,z)=>{
        for(const s of signs){
          B(x,11,z+18*s,3,22,2.4,oak)
          B(x,1,z+18*s,12,2,4,cedar)
        }
        for(let i=0;i<4;i++){
          const h=5+4.8*i
          L([x+2,h,z-20],[x+2,h+.53,z+20],1.67,rope)
          L([x+2,h,z+4],[x+2,h+.22,z+13],2.17,wood)
        }
      })
      part('Line and bobbins',100,1,32,16,'accent',(x,z)=>{
        ropes(x-9,13,z,4.5)
        for(let i=0;i<3;i++)floats(x+4.3*i+2,15.64,z+2.2,i===1?teal:red)
        B(x+6,13.42,z-3.25,13,.82,3,peach)
        for(let i=0;i<6;i++)B(x+.9+2*i,14,z-3.25,.41,.47,1.7,cream)
      })
      cask('Brine tub',-136,30,true)
      creel('Oyster basket',-139,46)
      creel('Reed trap',-120,59)
      for(const item of [[37,128,53],[9,104,69],[38,72,-98],[48,105,-99],
        [9,-37,-61],[50,5,-99],[16,-20,-97],[16,118,88],[34,77,90,2],
        [27,109,-88],[27,-49,79],[26,-75,79],[51,100,1],[9,102,15]])g.item(...item)
    }
  }
}

// Plaza survey. Positions are world pixels at the centre of each base.
// Width, depth and door/step are in the model's own x,z frame.
const sites=[
 ['tavern','蓝灯酒馆','Blue Lantern',429,288,2.7,80,58,4,85,0,'蓝瓦主楼保留侧露台与空桌。原版女仆在吧台内，楼上是乐师的房间。'],
 ['forge','锻造工坊','Forge',1714,362,2.56,72,52,100,0,0,'保留侧炉、石烟囱和铁砧。穿过锻造间，沿楼梯进入工匠阁楼。'],
 ['fishery','河岸鱼铺','River Fishery',2752,580,2.5,72,52,99,0,0,'深色屋顶与临水渔网棚面向石桥。鱼柜后是楼梯，阁楼设有观星角。'],
 ['tailor','服装店','Atelier',816,1242,2.32,68,50,29,85,1,'花窗与酒红色挑檐朝向南街。布卷、样衣与试衣帘留在一层，床铺移至楼上。'],
 ['furnisher','家具店','Woodwright',1335,1254,2.32,68,50,29,85,0,'绿瓦下设木工展厅，工具墙与成品分区。二层是带书架和阅读椅的卧室。'],
 ['produce','果蔬摊','Harvest',465,1056,2.36,50,30,0,48,1,'红白布篷下分层陈列鲜果和蔬菜，推车与木箱沿街排开。'],
 ['trade','交易摊','Exchange',1711,817,2.28,50,30,0,48,0,'蓝绿条纹布篷面向市集。交易柜、立柱与篷架分别建模。'],
 ['shed','河市仓棚','Storehouse',279,910,2.22,51,33,0,46,1,'保留蓝灰瓦顶和外置货箱。木桶、储物箱与梁架分层。'],
 ['camp','旅商营地','Caravan',1775,1157,2.34,77,42,0,58,1,'保留大篷车的弧顶和轮毂，营火、行囊与车架仍是可分离的构件。'],
 ['smithyard','工坊货摊','Tool Merchant',1745,592,2.04,27,45,46,0,0,'工坊门前保留独立货摊。遮雨棚下摆放盾牌、铁器与成套工具。']
].map(([id,name,title,x,y,scale,a,b,dx,dz,flip,note],i)=>({
 id,name,title,x,y,scale,a,b,dx,dz,turn:0,flip:!!flip,note,small:i>=5,index:i+1
}))
const business=s=>s.id==='tailor'||s.id==='furnisher'
const bedPlans={
 tavern:[[17,-43,-30],[3,-17,-37],[2,7,-38],[28,-54,-6],[8,-43,17],[23,-24,17,1],[10,-10,3],[27,12,35],[16,56,31],[30,34,-37],[32,-47,37]],
 forge:[[1,-43,-32],[3,-16,-37],[18,7,-33],[27,28,-36],[11,-55,-8],[19,-56,19,3],[9,-43,18],[10,-8,4],[14,18,36],[30,56,30],[16,-30,36]],
 fishery:[[33,-43,-28],[49,-18,-37],[48,6,-38],[16,28,-37],[38,-52,15,3],[9,-38,14],[37,5,25],[42,-7,-6],[47,-24,35],[46,54,32],[11,-56,-6]],
 tailor:[[17,-43,-29],[3,-17,-37],[18,5,-33],[13,-23,31],[50,-55,17,3],[22,-40,17],[43,-3,3],[16,-54,-6],[46,21,-38],[27,52,31],[32,4,36]],
 furnisher:[[33,-43,-28],[49,-18,-37],[2,3,-37],[20,26,-37],[19,-56,15,3],[23,-41,16,3],[25,-5,4],[21,11,27,2],[16,56,31],[27,-31,36],[28,-56,-7]]
}
function bedroom(g,id){
 if(g.spacious)return spaciousBedroom(g,id)
 for(const item of bedPlans[id])g.item(...item)
 if(shopWalls(g).back){
   g.item(id==='fishery'?45:31,-36,-42)
   g.item(44,-13,-42)
 }
 if(shopWalls(g).left)g.item(id==='tavern'?29:45,-61,18,3)
 g.light(-14,23,-37,42,1.35)
 g.light(17,18,3,49,.36)
}
// Keep a human-scale bed and fittings. Give each resident a separate craft
// corner, a window seat, a reading area and a clear aisle from the stairs.
function spaciousBedroom(g,id){
 const rooms={
   tavern:    {bed:17,closet:2,rug:43,desk:19,study:[[28,42,28],[51,66,28],[23,66,43],[28,91,24],[26,73,6]]},
   forge:     {bed:1,closet:18,rug:41,desk:7,study:[[27,43,22],[7,80,19],[9,76,36],[14,53,36],[6,109,15]]},
   fishery:   {bed:33,closet:48,rug:42,desk:38,study:[[37,68,21],[38,104,16,1],[9,89,15],[47,50,44],[46,87,44]]},
   tailor:    {bed:17,closet:18,rug:43,desk:19,study:[[50,62,19],[13,86,17],[21,67,48,2],[22,65,33],[46,43,17]]},
   furnisher: {bed:33,closet:2,rug:41,desk:19,study:[[51,69,18],[23,64,33],[27,102,18],[9,86,33],[16,43,19]]}
 }
 const theme=rooms[id],item=g.item
 item(theme.bed,-126,-73)
 item(3,-132,-97)
 item(theme.closet,-104,-96)
 item(27,-78,-99)
 item(theme.rug,-108,-44)
 item(20,-54,-100)
 item(30,-35,-98)
 item(16,-145,-32)
 item(14,-82,-58)
 item(34,0,-95)
 item(theme.desk,53,-95)
 item(23,53,-77,2)
 item(16,84,-97)
 item(50,-145,-2,3)
 item(8,-89,45)
 item(21,-113,45,3)
 item(21,-65,45,1)
 item(49,-134,38)
 item(26,-89,71,2)
 item(16,-136,74)
 item(id==='fishery'?42:43,68,28)
 for(const prop of theme.study)item(...prop)
 item(27,127,74,1)
 item(16,135,54)
 // The long woven runner stays unobstructed through the middle of the loft.
 const wool={tavern:'#783940',forge:'#794331',fishery:'#315473',tailor:'#87374b',furnisher:'#315949'}[id]
 g.part('Woven runner',0,42,40,98,0,'rug',()=>{
   g.box(0,.17,42,40,.22,98,'#452338')
   g.box(0,.3,42,38,.15,96,wool)
   for(const k of [-1,1]){
     g.box(k*17,.42,42,.8,.12,91,'#cf9151')
     g.box(0,.42,42+45*k,34,.12,.86,'#cf9151')
     for(let i=-7;i<=7;i++)g.box(i*2.53,.23,42+49.7*k,.85,.24,2.6,'#dcab6d')
   }
   for(const z of [10,42,74])for(const k of [-1,1])for(const m of [-1,1]){
     g.beam([0,.51,z+10*k],[9*m,.51,z],.55,'#e5ac65')
     g.beam([0,.51,z+6*k],[5*m,.51,z],.62,'#c88d56')
   }
 })
 const walls=shopWalls(g)
 if(walls.back){
   item(id==='fishery'?45:31,-135,-105)
   item(44,-59,-105)
   item(44,59,-105)
   item(id==='tavern'?62:61,-35,-105)
 }
 if(walls.left){
   item(id==='tavern'?29:45,-151,-30,3)
   item(44,-151,0,3)
   item(44,-151,79,3)
 }
 g.light(-130,22,-90,47,1.1)
 g.light(-133,25,44,59,.69)
 g.light(55,27,-90,50,.82)
 g.light(76,22,27,55,.72)
}
function stair(g,up,rise){
 if(g.spacious){
   const shift=([x,y,z])=>[x+roomPlan.stairX,y,z+roomPlan.stairZ]
   return stair({
     box:(x,y,z,...q)=>g.box(...shift([x,y,z]),...q),
     ball:(x,y,z,...q)=>g.ball(...shift([x,y,z]),...q),
     beam:(a,b,...q)=>g.beam(shift(a),shift(b),...q)
   },up,rise)
 }
 const {box,beam,ball}=g,oak='#80402e',copper='#c5793b',shade='#492437'
 const n=16,r=rise/n,step=53/n,base=up?-rise:0
 for(let i=up?14:0;i<n;i++){
   const z=10-step*(i+.5),y=base+(i+1)*r
   box(53,y-r/2,z,19.8,r,step+.02,oak)
   box(53,y-.38,z+.28,20,.76,step+.55,i%2?'#bb6437':'#ae593a')
   box(53,y-.34,z+step*.5+.38,20,.58,.41,copper)
   for(const x of [44,62])box(x,y-1,z,1.65,2.4,step+.16,shade)
 }
 if(!up){
   for(const x of [44,62]){
     beam([x,1,8],[x,rise-4,-41],2.6,shade)
     beam([x,15,8],[x,rise+7,-39],1.9,oak)
     for(let i=0;i<16;i+=3){
       const z=8-i*step,y=r*i
       box(x,y+8,z,1.74,14,1.74,oak)
       ball(x,y+15,z,1.56,1.36,1.56,copper)
     }
   }
 }else{
   // Dark shaft walls catch the stair treads below the cut line.
   box(53,-4,9,20,7,2,shade)
   box(63,-4,-17,2,7,54,shade)
   for(const z of [-24,-13,-2,10]){
     box(42,7,z,2.3,15,2.3,shade)
     ball(42,15,z,1.8,1.8,1.8,copper)
   }
   for(const y of [5,14]){
     box(42,y,-7,2,1.72,35,oak)
     box(53,y,10,22,1.72,2,oak)
   }
   box(63,7,10,2,15,2,shade)
 }
}
// Staff stand on the guest side of the counter. The visitor's landing is
// beside the host, so interacting never covers the host with the player's head.
const floorStaff={
 tavern:{name:'酒馆女仆',get pos(){return roomPlan.maid},target:[-82,-13]},
 forge:{name:'锻造师',pos:[-20,18],target:[3,18]},
 fishery:{name:'鱼铺店员',pos:[-23,17],target:[0,17]},
 tailor:{name:'裁缝',pos:[2,19],target:[19,6]},
 furnisher:{name:'家具师',pos:[-34,17],target:[-11,17]}
}
function siteModel(site,mode,turn,empty=false){
 const g=modelKit(),{id,small}=site,t=id==='tailor'
 g.rotateRoom={turn}
 const rise=business(site)?61:64
 if(mode==='ground'||mode==='upper'){
   const up=g.upper=mode==='upper'
   g.spacious=true
   if(!up&&!empty&&floorStaff[id])g.host={id,...floorStaff[id]}
   g.maid=g.host?.id==='tavern'
   shopRoom(g,t)
   if(!empty){
     if(up)bedroom(g,id)
     else if(business(site))shopInsideSpacious(g,t)
     else if(id==='tavern')tavernRoom(g)
     else workshopRoom(g,id)
   }
   g.group('frame')
   stair(g,up,rise)
 }else if(id==='smithyard')smithyard(g)
 else if(small)marketStructure(g,id)
 else{
   if(business(site)){shopStructure(g,t,'outside');g.group('details');shopDetails(g,t)}
   else heritage(g,id)
   // Stair treads meet the opening cut in the actual second-floor slab.
   if(mode==='exploded'){
     // Include the actual fittings in the take-apart model. Reuse the
     // room inventory, hiding walls to avoid drawing the shell twice.
     for(const up of [false,true]){
       const fit=modelKit()
       fit.rotateRoom={turn}
       if(up)bedroom(fit,id)
       else if(business(site))shopInside(fit,t)
       else if(id==='tavern')tavernRoom(fit)
       else workshopRoom(fit,id)
       const inset=up&&(id==='forge'||id==='fishery')
       const y0=(business(site)?6:0)+(up?rise:0)
       const inside=new Set(fit.parts.filter(p=>!['wall','shelf'].includes(p.type)).map(p=>p.name))
       for(const [pts,c,n,,key] of fit.faces){
         if(key&&!inside.has(key))continue
         const local=pts.map(([x,y,z])=>[inset?14+x*.79:x,y0+y,inset?z*.81-9:z])
         g.faces.push([local,c,n,up?'upper':'deck',key])
       }
     }
   }
   const flight=modelKit()
   stair(flight,false,rise)
   for(const [pts,c,n] of flight.faces)g.faces.push([pts.map(([x,y,z])=>[x,y+(business(site)?6:0),z]),c,n,'frame','Stairs'])
 }
 return g
}
function makeCanvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c
}
function lift(group,small){
 return ({roof:small?94:166,upper:108,frame:51,front:51,details:51,inside:11,wall:51,deck:0})[group]||0
}
// The intact exterior has no camera-dependent cutaway. Reuse a single mesh
// while scrubbing the angle instead of rebuilding tens of thousands of
// polygons per input, without retaining meshes for the entire village.
let lastExterior
function renderMesh(site,mode,turn,empty,world){
 if(!world||mode!=='outside')return siteModel(site,mode,turn,empty)
 if(lastExterior?.site!==site)lastExterior={site,mesh:siteModel(site,'outside',0)}
 return lastExterior.mesh
}
// Fit all corners of every part, including eaves, signs and projecting treads.
function renderSite(site,mode,turn=0,opt={}){
 const {w=920,h=760,grey=false,empty=false,world=false}=opt
 const inside=mode==='ground'||mode==='upper',small=site.small
 const g=renderMesh(site,mode,turn,empty,world),flip=!inside&&site.flip,explode=mode==='exploded'?1:0
 const theta=(45+90*turn)*Math.PI/180,C=Math.cos(theta),S=Math.sin(theta),mx=flip?-1:1
 let l=Infinity,r=-Infinity,b=-Infinity,t=Infinity
 for(const [pts,,,group] of g.faces){
   const dy=explode*lift(group,small)
   for(const [x,y,z] of pts){
     const u=(x*C-z*S)*mx,v=(x*S+z*C)*.5-(y+dy)*Math.sqrt(.75)
     l=Math.min(l,u);r=Math.max(r,u);b=Math.max(b,v);t=Math.min(t,v)
   }
 }
 // Preserve the actor and model resolution in the live camera. A static
 // archive board requests a fitted single-cell rendering with fit:true.
 const live=inside&&!opt.fit
 if(live)t=Math.min(t,-(roomPlan.limitX*Math.abs(S)+roomPlan.limitZ*Math.abs(C))*.5-32)
 const s=world?site.scale:live?6.2:Math.min(w/(r-l),h/(b-t))*.935
 const W=world||live?Math.ceil(s*(r-l))+6:w,H=world||live?Math.ceil(s*(b-t))+6:h
 const ox=Math.round((W-s*(r+l))/2),oy=Math.round((H-s*(b+t))/2)
 const view=projectModel(g,{w:W,h:H,ox,oy,s,flip,turn,explode,grey,small,isRoom:inside})
 if(world)for(let i=0;i<view.img.length;i+=4){
   if(!view.img[i+3])continue
   view.img[i]=view.img[i]*.88+9;view.img[i+1]=view.img[i+1]*.89+7;view.img[i+2]=view.img[i+2]*.88+11
 }
 const canvas=makeCanvas(W,H),ctx=canvas.getContext('2d')
 ctx.putImageData(new ImageData(view.img,W,H),0,0)
 Object.assign(view,{canvas,ox,oy,s,turn,parts:g.parts,maid:!!g.maid,lights:g.lights,
   spacious:inside,upper:mode==='upper',host:g.host})
 if(view.host)paintHost(view,0,true)
 if(inside&&!view.maid)delete view.img
 return view
}

// Studio navigation shares projectModel's isometric floor transform. World
// coordinates exclude the extra tree border baked around the ground texture.
// Undo vertical foreshortening (Y × 2) and each lot's planar basis becomes
// orthonormal. Its transpose serves both point and segment collision tests.
// Keep this tiny basis between draws and the thousands of walk-grid samples.
const lotFrames=new WeakMap()
function lotFrame(s){
  const turn=s.turn??0,sign=s.flip?-1:1
  const current=lotFrames.get(s)
  if(current&&current.turn===turn&&current.sign===sign)return current
  const angle=(45+90*sign*turn)*Math.PI/180,c=Math.cos(angle),d=Math.sin(angle)
  const frame={turn,sign,xx:sign*c,xy:d,zx:-sign*d,zy:c}
  lotFrames.set(s,frame)
  return frame
}
function street(s,x,z){
  const f=lotFrame(s)
  return [s.x+(x*f.xx+z*f.zx)*s.scale,s.y+(x*f.xy+z*f.zy)*s.scale*.5]
}

// The two walkable banks meet only at the bridge. Points are in world pixels.
const townBank=[
  [2010,501],[2010,815],[1934,942],[2024,1115],[1943,1221],[1892,1305],
  [1665,1373],[1426,1410],[1254,1438],[1178,1557],[1088,1563],
  [960,1422],[771,1359],[579,1276],[463,1173],[287,1141],[255,1013],
  [283,917],[393,802],[342,658],[258,604],[139,549],[186,260],
  [626,255],[831,331],[1261,343],[1549,289],[1884,247],[1976,420]
]
const riverBank=[
  [2495,663],[2554,559],[2637,493],[2797,465],[2942,506],[3030,646],
  [3090,739],[3201,827],[3107,834],[2959,762],[2758,795],[2646,807],[2495,771]
]
const townObstacles=[
  [1156,680,239,131], // fountain rim, lamps and curb
  [1512,849,47,28],[1553,834,25,24], // bin and lamppost
  [466,578,86,40],[1035,312,228,38], // notice board and benches
  [1589,1091,37,21],[1486,1312,22,11] // mossy rock and the bush's root
]
function inBank(x,y,bank){
  let inside=false
  for(let i=0,j=bank.length-1;i<bank.length;j=i++){
    const from=bank[i],to=bank[j]
    if((from[1]>y)!==(to[1]>y)&&
      x<(to[0]-from[0])*(y-from[1])/(to[1]-from[1])+from[0])inside=!inside
  }
  return inside
}

// All indoor movement, line tests and the raster mask share these open
// rectangles. The stair landing remains walkable up to its topmost edge.
const indoorSolids=new WeakMap()
function roomSolids(room){
  if(indoorSolids.has(room))return indoorSolids.get(room)
  const {stairX,stairZ}=roomPlan
  const list=[[stairX+53,stairZ-17.5,13,28.5]]
  if(room.host)list.push([...room.host.pos,6,6])
  for(const p of room.parts){
    if(p.hidden||p.type==='wall'||p.type==='rug'||p.type==='shelf'||p.type==='accent')continue
    list.push([p.x,p.z,p.w/2+3,p.d/2+3])
  }
  indoorSolids.set(room,list)
  return list
}
function walkable(x,y,room=null){
  if(!Number.isFinite(x)||!Number.isFinite(y))return false
  if(room){
    if(Math.abs(x)>roomPlan.limitX||Math.abs(y)>roomPlan.limitZ)return false
    for(const [u,v,w,h] of roomSolids(room))if(Math.abs(x-u)<w&&Math.abs(y-v)<h)return false
    return true
  }
  if(x>=2010&&x<=2495){
    const top=725-29*Math.sin(Math.PI*(x-2010)/485)
    return Math.abs(y-top)<=24
  }
  if(!inBank(x,y,x<2010?townBank:riverBank))return false
  for(const o of townObstacles){
    const dx=x-o[0],dy=y-o[1]
    if(Math.abs(dx)<=o[2]&&Math.abs(dy)<=o[3]&&(dx/o[2])**2+(dy/o[3])**2<=1)return false
  }
  for(const s of sites){
    const dx=x-s.x,dy=(y-s.y)*2
    if(Math.abs(dx)+Math.abs(dy)>(s.a+s.b+10)*s.scale*Math.SQRT2)continue
    const f=lotFrame(s)
    if(Math.abs(dx*f.xx+dy*f.xy)<(s.a+5)*s.scale&&
       Math.abs(dx*f.zx+dy*f.zy)<(s.b+5)*s.scale)return false
  }
  return true
}

function door(site){
  const at=street(site,site.dx,site.dz)
  if(typeof reachableDoor==='function'){
    const p=reachableDoor(site,at)
    if(p)return p
  }
  if(walkable(...at))return at
  // Object dimensions may change. Prefer a new landing on the same frontage.
  for(let r=2;r<=144;r+=2)for(let i=0;i<32;i++){
    const angle=i*Math.PI/16,point=[at[0]+Math.sin(angle)*r,at[1]+Math.cos(angle)*r]
    if(walkable(...point))return point
  }
  return at
}

// The mask belongs to this room instance, including its particular layout.
// Keep the street cache separate from the short-lived render results.
const navigationMasks=new WeakMap()
function navigationMask(room){
  const key=room||sites
  if(navigationMasks.has(key))return navigationMasks.get(key)
  const pitch=room?1:10,cols=room?2*roomPlan.limitX+3:325,rows=room?2*roomPlan.limitZ+3:162
  const ax=room?-roomPlan.limitX-1:0,ay=room?-roomPlan.limitZ-1:0,n=cols*rows
  const point=i=>[ax+(i%cols)*pitch,ay+Math.floor(i/cols)*pitch]
  const mask=new Uint8Array(n)
  if(room){
    // Rasterize one rectangle at a time instead of checking every piece of
    // furniture against every cell on the large room's navigation grid.
    for(let j=1;j<rows-1;j++)mask.fill(1,j*cols+1,(j+1)*cols-1)
    for(const [x,z,w,h] of roomSolids(room)){
      const first=Math.max(1,Math.floor(x-w)-ax+1),last=Math.min(cols-1,Math.ceil(x+w)-ax)
      if(first>=last)continue
      const low=Math.max(1,Math.floor(z-h)-ay+1),high=Math.min(rows-1,Math.ceil(z+h)-ay)
      for(let j=low;j<high;j++)mask.fill(0,j*cols+first,j*cols+last)
    }
  }else for(let j=24;j<rows;j++)for(let i=0;i<cols;i++){
    if(i>201&&(j<46||j>84))continue
    mask[i+j*cols]=+walkable(ax+i*pitch,ay+j*pitch)
  }
  // The unwalkable outer ring prevents edges from wrapping into another row.
  const edges=new Uint8Array(n)
  for(let k=cols+1;k<n-cols-1;k++)if(mask[k]&&
    !(mask[k-1]&&mask[k+1]&&mask[k-cols]&&mask[k+cols]&&mask[k-cols-1]&&
      mask[k-cols+1]&&mask[k+cols-1]&&mask[k+cols+1]))edges[k]=1
  const grid={cols,pitch,edges,mask,point,ax,ay,from:new Int32Array(n),queue:new Int32Array(n),
    checked:new Uint8Array(n),blocked:new Uint8Array(n)}
  navigationMasks.set(key,grid)
  return grid
}

// Exact segment tests keep a diagonal from slipping across a corner between
// samples. Open intervals let a route run parallel to an obstacle boundary.
function cutsBox(x,y,dx,dy,w,h){
  if((!dx&&Math.abs(x)>=w)||(!dy&&Math.abs(y)>=h))return false
  let lo=0,hi=1
  if(dx){
    const a=(-w-x)/dx,b=(w-x)/dx
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
  }
  if(dy){
    const a=(-h-y)/dy,b=(h-y)/dy
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
  }
  return lo<hi
}
function visibleStep(a,b,room){
  const x=a[0],y=a[1],dx=b[0]-x,dy=b[1]-y
  if(room){
    for(const [u,v,w,h] of roomSolids(room))if(cutsBox(x-u,y-v,dx,dy,w,h))return false
    return true
  }
  for(const s of sites){
    const u=x-s.x,v=(y-s.y)*2,f=lotFrame(s)
    if(cutsBox(u*f.xx+v*f.xy,u*f.zx+v*f.zy,
      dx*f.xx+2*dy*f.xy,dx*f.zx+2*dy*f.zy,(s.a+5)*s.scale,(s.b+5)*s.scale))return false
  }
  const minX=Math.min(x,b[0]),maxX=Math.max(x,b[0]),minY=Math.min(y,b[1]),maxY=Math.max(y,b[1])
  for(const o of townObstacles){
    const u=o[0],v=o[1],w=o[2],h=o[3]
    if(u+w<minX||u-w>maxX||v+h<minY||v-h>maxY)continue
    const i=(x-u)/w,j=(y-v)/h,l=dx/w,m=dy/h
    const t=Math.min(1,Math.max(0,-(i*l+j*m)/(l*l+m*m||1)))
    if((i+l*t)**2+(j+m*t)**2<=1)return false
  }
  // Restrict the crossing to the crest between the two handrails.
  if(Math.max(x,b[0])>=2010&&Math.min(x,b[0])<=2495){
    const left=Math.max(2010,Math.min(x,b[0])),right=Math.min(2495,Math.max(x,b[0]))
    const onBridge=u=>Math.abs(y+dy*(u-x)/(dx||1)-725+29*Math.sin(Math.PI*(u-2010)/485))<=24
    if(!onBridge(left)||!onBridge(right))return false
    const slope=-dy*485/(dx*29*Math.PI)
    if(Math.abs(slope)<1){
      const u=2010+485*Math.acos(slope)/Math.PI
      if(u>left&&u<right&&!onBridge(u))return false
    }
  }
  // Each coastline is a piecewise linear polygon. Its final vertical edge
  // joins the bridge and is governed by the check above.
  for(const bank of [townBank,riverBank]){
    if(bank===townBank&&Math.min(x,b[0])>=2010||bank===riverBank&&Math.max(x,b[0])<=2495)continue
    for(let j=0;j<bank.length;j++){
      const [u,v]=bank[j],[r,s]=bank[(j+1)%bank.length]
      if(u===r&&(u===2010||u===2495))continue
      const det=dx*(s-v)-dy*(r-u)
      if(!det)continue
      const t=((u-x)*(s-v)-(v-y)*(r-u))/det,q=((u-x)*dy-(v-y)*dx)/det
      if(t>0&&t<1&&q>=0&&q<=1)return false
    }
  }
  return true
}
function route(start,end,room=null){
  if(!start||!end||!walkable(...start,room)||!Number.isFinite(end[0])||!Number.isFinite(end[1]))return []
  if(start[0]===end[0]&&start[1]===end[1])return []
  const clear=(a,b)=>visibleStep(a,b,room)
  const exact=walkable(...end,room)
  if(exact&&clear(start,end))return [end]
  const {cols,pitch,edges,mask,point,ax,ay,from,queue,checked,blocked}=navigationMask(room)
  const ox=Math.round((start[0]-ax)/pitch),oy=Math.round((start[1]-ay)/pitch)
  let origin=-1,bestDistance=Infinity
  for(let y=oy-2;y<=oy+2;y++)for(let x=ox-2;x<=ox+2;x++){
    const k=x+y*cols
    if(!mask[k])continue
    const p=point(k),score=(p[0]-start[0])**2+(p[1]-start[1])**2
    if(score<bestDistance&&clear(start,p)){origin=k;bestDistance=score}
  }
  if(origin<0)return []
  from.fill(-1)
  queue[0]=origin
  from[origin]=origin
  let nearest=origin,last=1
  bestDistance=Infinity
  const steps=[-1,1,-cols,cols,-cols-1,-cols+1,cols-1,cols+1]
  for(let i=0;i<last;i++){
    const k=queue[i],p=point(k)
    const score=(p[0]-end[0])**2+(p[1]-end[1])**2
    if(score<bestDistance){
      bestDistance=score
      nearest=k
      if(exact&&score<=pitch*pitch*.5&&clear(p,end))break
    }
    for(let index=0;index<8;index++){
      const step=steps[index]
      const j=k+step
      if(!mask[j]||from[j]!==-1)continue
      if(step!==1&&step!==-1&&step!==cols&&step!==-cols){
        const dy=step>0?cols:-cols
        if(!mask[k+dy]||!mask[j-dy])continue
      }
      if(edges[k]||edges[j]){
        const bit=1<<index
        if(!(checked[k]&bit)){
          const reverse=1<<(index<4?(index^1):11-index)
          checked[k]|=bit;checked[j]|=reverse
          if(!clear(p,point(j))){blocked[k]|=bit;blocked[j]|=reverse}
        }
        if(blocked[k]&bit)continue
      }
      from[j]=k
      queue[last++]=j
    }
  }
  // Prefer the exact click. A click on water or a solid fixture ends at the
  // closest reachable grid point. Skip intermediate points with clear sight.
  const back=[]
  if(exact&&clear(point(nearest),end))back.push(end)
  for(let k=nearest;;k=from[k]){
    back.push(point(k))
    if(k===origin)break
  }
  const path=[]
  let here=start
  for(let i=back.length-1;i>=0;){
    while(i>0&&clear(here,back[i-1]))i--
    const next=back[i--]
    if(next[0]===here[0]&&next[1]===here[1])continue
    if(!clear(here,next))return path
    path.push(next);here=next
  }
  return path
}

// All statues share the centre of the top step (0,-51). New art can be
// registered here, or imported as a transparent PNG in Editor practice.
globalThis.plazaStatues={
  sprout(g,{box,line,face,oval}){
    const leaf=(side,dy)=>{
      g.save();g.translate(0,dy);g.scale(side,1)
      if(side<0){g.translate(0,-87);g.scale(.93,.86);g.translate(0,87)}
      const outline=[[0,-86],[6,-95],[16,-100],[30,-101],[36,-100],[36,-88],[33,-80],[26,-75],[13,-75],[4,-79]]
      face(outline.map(([x,y])=>[x+1,y+4]),'#302737')
      face(outline.map(([x,y])=>[x,y+2]),'#926331')
      face(outline,'#463135')
      face([[2,-86],[8,-94],[18,-98],[34,-99],[33,-88],[29,-80],[24,-77],[12,-77],[5,-81]],'#789735')
      face([[3,-86],[8,-94],[18,-98],[34,-99],[26,-92],[16,-90],[9,-83]],'#c2dd49')
      face([[5,-84],[17,-91],[30,-95],[26,-86],[12,-80]],'#a4c534')
      face([[11,-94],[19,-97],[31,-98],[21,-95],[16,-93]],'#f2f57b')
      face([[12,-77],[23,-78],[32,-84],[28,-78],[24,-76]],'#485733')
      line(4,-83,20,-90,'#618631',2)
      line(4,-84,19,-91,'#f3e577')
      line(19,-91,26,-92,'#d9e872')
      line(13,-88,14,-92,'#eced73')
      box(19,-97,6,1,'#fffcaa');box(33,-98,1,6,'#ffe897')
      g.restore()
    }
    oval(0,-52,24,8,'#493231')
    oval(-1,-55,23,7,'#cb7838')
    face([[-22,-55],[-15,-62],[-5,-65],[7,-65],[18,-61],[22,-55],[10,-51],[-8,-51]],'#f2ac45')
    face([[-7,-63],[8,-65],[21,-56],[13,-53],[2,-58]],'#a45834')
    line(-16,-59,-7,-62,'#ffe67d',2)
    leaf(-1,-8);leaf(1,-13)
    face([[-5,-89],[0,-95],[5,-92],[4,-69],[9,-63],[1,-60],[-6,-63],[-3,-73]],'#442c31')
    box(-2,-89,5,27,'#7e9d31');box(-2,-86,2,22,'#d1e155');box(2,-89,1,24,'#59692a')
    line(-3,-66,-10,-62,'#e4d757',2);line(2,-66,9,-62,'#8f7d2d',2)
    box(-1,-91,3,4,'#ffed88')
  },
  crystal(g,{face,box}){
    for(const [x,y,w] of [[-15,-85,10],[14,-90,10],[0,-116,15]]){
      const h=y+2*w
      face([[x,y],[x+w,h],[x+w,-57],[x,-49],[x-w,-57],[x-w,h]],'#382c4b')
      face([[x,y+3],[x+w-2,h],[x,-51],[x-w+2,h]],'#8de5f5')
      face([[x,y+3],[x,h+4],[x-w+2,h]],'#edffff')
      face([[x,h+4],[x+w-2,h],[x+w-2,-58],[x,-51]],'#5462ae')
      face([[x,h+4],[x-w+2,h],[x-w+2,-58],[x,-51]],'#529bcc')
      box(x-3,h+6,2,10,'#b7ffff')
    }
  }
}
// Hand-pixelled in a 2:1 footprint. The cap, water, sculpture and light have
// separate origins so changing the sculpture can't affect navigation or odds.
globalThis.makeWishingPool=function(){
  const {PI,cos,sin,round,floor,sqrt}=Math, tau=PI*2
  const surface=()=>{const a=document.createElement('canvas');a.width=280;a.height=216;return a}
  const base=surface(),water=surface(),top=surface()
  let g,seed=12548
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const use=c=>{g=c.getContext('2d');g.setTransform(1,0,0,1,140,133);g.imageSmoothingEnabled=false}
  function box(x,y,w,h,ink){g.fillStyle=ink;g.fillRect(round(x),round(y),round(w),round(h))}
  function oval(x,y,w,h,ink){
    for(let i=-h;i<=h;i++){
      const dx=round(w*sqrt(1-(i/(h+.32))**2))
      box(x-dx,y+i,2*dx+1,1,ink)
    }
  }
  function line(x,y,u,v,ink,width=1){
    const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)))||1
    for(let i=0;i<=n;i++)box(x+(u-x)*i/n,y+(v-y)*i/n,width,width,ink)
  }
  // Rasterise slanted brick faces and facets on the same grid as the sprites.
  function face(pts,ink){
    const ys=pts.map(p=>p[1])
    for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
      const cuts=[]
      for(let i=0;i<pts.length;i++){
        const [x1,y1]=pts[i],[x2,y2]=pts[(i+1)%pts.length]
        if((y1>y)!==(y2>y))cuts.push(x1+(x2-x1)*(y-y1)/(y2-y1))
      }
      if(cuts.length)box(Math.min(...cuts),y,Math.max(...cuts)-Math.min(...cuts)+1,1,ink)
    }
  }
  function flag(x,y,u,v){
    const dark='#47283c',cloth=['#388e80','#ad3c52','#ed9d37','#3b86a5','#c64a48']
    for(const [a,b] of [[x,y],[u,v]]){
      oval(a,b,6,2,'#41402d66')
      box(a-2,b-29,5,30,dark);box(a-1,b-28,3,27,'#865143');box(a-1,b-26,1,24,'#c18756')
      box(a-3,b-28,7,4,dark);box(a-2,b-27,5,2,'#c78d43')
      box(a-1,b-30,3,2,'#fece73')
    }
    const pos=t=>[x+(u-x)*t,y+(v-y)*t-25+sin(PI*t)*6].map(round)
    for(let i=0;i<5;i++){
      const [a,b]=pos(i/5),[m,n]=pos((i+1)/5)
      line(a,b,m,n,dark,2)
      const p=round((a+m)/2),q=round((b+n)/2)+10
      face([[a,b+1],[m,n+1],[p,q]],dark)
      face([[a+1,b+2],[m-1,n+2],[p,q-1]],cloth[i])
      line(a+1,b+1,m-1,n+1,'#ffd78b')
    }
  }
  use(base)
  oval(2,4,121,65,'#693d3d4d');oval(0,0,119,64,'#936146');oval(0,0,116,62,'#777339')
  oval(0,0,115,61,'#9ca646');oval(-2,-2,111,60,'#afb543')
  for(let i=0;i<780;i++){
    const a=rand()*tau,r=96+rand()*23,x=cos(a)*r,y=sin(a)*r*.54
    box(x,y,rand()*4+1,rand()*2+1,['#b5bc4d','#dfc46a','#84953c','#768339','#c6ba57'][i%5])
    if(i%7===0)line(x,y,x+2,y-3,'#738237')
    if(i%34===0){box(x-1,y,4,2,'#fff8ca');box(x,y-1,2,4,'#fff9d4');box(x,y,2,1,'#ef942f')}
  }
  for(const sign of [-1,1])flag(103*sign,-26,53*sign,-55)
  const ink='#362736',trim='#66494b'
  // A projecting lower lip, a course of blocks, coping and a recessed teal lining.
  for(const [y,w,h,c] of [[2,101,54,ink],[0,101,53,'#64515a'],[-3,101,53,'#aa8772'],[-4,99,52,'#bc977c'],[-5,97,51,trim],[-13,97,51,ink],[-16,100,52,ink],[-18,100,52,'#ad8d80'],[-19,99,52,'#ead2ac'],[-20,97,51,'#c19b82']])oval(0,y,w,h,c)
  const ring=(t,r,dy)=>[round(cos(t)*r),round(sin(t)*r*.52+dy)]
  for(let i=0;i<24;i++){
    const a=tau*i/24,b=a+tau/24
    if(i<12){
      const p=ring(a,96,-13),q=ring(b,96,-13)
      face([p,q,[q[0],q[1]+9],[p[0],p[1]+9]],['#806067','#9c7670','#8e6869'][i%3])
      line(...p,p[0],p[1]+9,'#4e3546')
      line(p[0]-2,p[1]+2,p[0]-2,p[1]+8,'#b28d7d')
      line(...ring(a,99,-18),...ring(b,99,-18),'#deba91',2)
      line(...ring(a,99,-17),...ring(a,99,-14),'#6a4b52')
    }
    const p=ring(a,99,-19),q=ring(a,87,-19),r=ring(b,87,-19),s=ring(b,99,-19)
    face([p,q,r,s],['#c9a787','#b89986','#d1b19a','#b59a86'][i%4])
    line(...p,...q,'#83605a');line(p[0]+1,p[1],q[0]+1,q[1],'#ddbc9e')
    for(let k=0;k<4;k++)box(...ring(a+.04+rand()*.18,90+rand()*6,-19),1+rand()*2,1,k<2?'#ffdfaf':'#bc9783')
  }
  oval(0,-19,87,45,ink);oval(0,-18,86,44,'#73606b')
  oval(0,-16,85,43,'#305065');oval(0,-15,84,41,'#34586e')
  oval(0,-13,82,39,'#316d82');oval(-1,-10,78,35,'#4b8fa0')
  oval(0,-8,68,29,'#65a5aa');oval(4,-10,46,19,'#42778d')
  for(let i=0;i<130;i++){
    const a=rand()*tau,r=sqrt(rand())*78
    box(cos(a)*r,-14+sin(a)*r*.46,1+rand()*5,1,['#298ea3','#73e4bd','#6ecdb0','#388da7'][i%4])
  }
  function pedestal(y,w,h){
    oval(0,y,w,h,ink);oval(0,y-2,w-1,h,'#4b4556')
    oval(0,y-5,w-1,h,'#a4856e');oval(0,y-6,w-1,h,'#d9a463')
    oval(0,y-8,w,h,ink);oval(0,y-10,w,h,'#c09566');oval(0,y-11,w-2,h-1,'#ecc079')
    oval(0,y-11,w-5,h-3,'#96765f')
  }
  use(top)
  pedestal(-14,36,17)
  oval(0,-26,25,11,ink);box(-25,-47,51,21,ink)
  oval(0,-28,23,11,'#38525b')
  for(const [x,w,c] of [[-23,12,'#497e7a'],[-11,17,'#4a6467'],[6,13,'#384755'],[19,5,'#303749']]){
    box(x,-47,w,20,c);box(x,-46,2,20,'#9fa57c')
  }
  pedestal(-44,32,14)
  function gem(x,y){
    for(const [w,h,color] of [[8,10,ink],[7,9,'#c78644'],[6,8,'#ffdf83'],[4,6,'#1c5660'],[3,5,'#46ceaf']])
      face([[x-w,y],[x,y-h],[x+w,y],[x,y+h]],color)
    box(x-1,y-2,2,3,'#f9ffd7')
  }
  gem(0,-29)
  // A gilt relief on the front of the basin repeats the plinth's inlay.
  gem(0,42)
  for(const s of [-1,1]){
    flag(s*102,25,s*57,52)
    for(const [x,y,h] of [[43,53,9],[50,56,7],[34,57,6],[108,7,10],[114,1,6],[103,11,5]]){
      oval(s*x,y,4,1,'#735040')
      box(s*x-2,y-h,5,h,'#914e39');box(s*x-2,y-h,4,h-1,'#ffcf7f');box(s*x-2,y-h,2,h-2,'#fff3bb')
    }
  }
  let step='',current
  function animate(t,statue,custom){
    use(water);g.clearRect(-140,-133,280,216);g.drawImage(base,-140,-133)
    const ripple=floor(t*7),drop=floor(t*9)
    for(let i=0;i<33;i++){
      const a=i*2.4,r=60+13*sin(i*5.1)
      const x=r*cos(a),y=r*.47*sin(a)-14,k=(ripple+3*i)%13
      box(x+k*.54,y,k<6?k:12-k,1,k===4?'#fbffff':'#a1fae0')
      if(k===4)box(x+3,y-2,1,5,'#fffce6')
    }
    for(const side of [-1,1]){
      for(const j of [-1,1]){
        const tx=side*(j<0?66:55),ty=j<0?-27:7,px=side*(j<0?29:21),py=j<0?-54:-43
        for(let k=0;k<32;k++){
          const r=k/31,x=px+(tx-px)*r,y=py+(ty-py)*r*r-31*r*(1-r)
          box(x-2,y,5,4,'#14728d');box(x-2,y-1,4,4,'#65d9dc')
          if((k-drop*3+128)%8<5)box(x-1,y-2,2,4,'#e2ffed')
        }
        for(let k=0;k<13;k++){
          const v=(drop+5*k)%12/12,dx=sin(k*55)*12
          box(tx+dx*v,ty-4*v*(1-v)*(k%5+3),2,2,k%3?'#c2ffff':'#f8ffff')
        }
        box(tx-7,ty+1,15,2,'#dbfff1');box(tx-4,ty+3,10,1,'#90fbec')
      }
    }
    g.drawImage(top,-140,-133)
    if(custom?.naturalWidth){
      const s=Math.min(83/custom.naturalWidth,73/custom.naturalHeight),w=round(custom.naturalWidth*s),h=round(custom.naturalHeight*s)
      g.drawImage(custom,-round(w/2),-51-h,w,h)
    }else statue(g,{box,line,face,oval})
    for(const s of [-1,1])for(const [x,y,h] of [[43,53,9],[50,56,7],[34,57,6],[108,7,10],[114,1,6],[103,11,5]]){
      const k=sin(drop+x)
      box(s*x-1,y-h-3,3,4,'#fda524');box(s*x+round(k),y-h-5,1,4,'#ffda4d');box(s*x,y-h-3,1,3,'#ffffdd')
    }
    for(let j=0;j<8;j++){
      const f=(ripple+j*5)%30/30,x=round(46*sin(j*1.7+f*.5)),y=round(-48-75*f)
      if(f>.2&&f<.86){box(x-1,y,3,1,'#ffe774');box(x,y-1,1,3,'#ffffbd')}
    }
  }
  function glow(c,x,y,r,color){
    const l=c.createRadialGradient(x,y,0,x,y,r)
    l.addColorStop(0,color);l.addColorStop(1,'#ff941600');c.fillStyle=l;c.fillRect(x-r,y-r,2*r,2*r)
  }
  return {
    paint(c,t,id,img){
      const frame=floor(t*7)+'/'+floor(t*9)+'/'+id+'/'+(img?.naturalWidth||0)
      if(frame!==step||img!==current){
        animate(t,plazaStatues[id]||plazaStatues.sprout,img)
        step=frame;current=img
      }
      c.drawImage(water,876,414,560,432)
    },
    lights(c,t,night){
      c.save();c.globalCompositeOperation='screen'
      const f=floor(t*9)
      c.globalAlpha=night
      if(night){
        glow(c,1156,500,94,'#aaff7268');glow(c,1156,654,182,'#62cbe168')
      }
      for(const s of [-1,1])for(const [x,y] of [[86,764],[216,676]]){
        const radius=18+34*night+sin(x*s+f)*3
        c.globalAlpha=1-night
        if(night<1)glow(c,1156+s*x,y,radius,'#ffe47283')
        c.globalAlpha=night
        if(night)glow(c,1156+s*x,y,radius,'#ffb748ed')
      }
      c.restore()
    }
  }
}
// Pixelated surface glints and broken wakes in the lee of the boulders.
globalThis.plazaRipples=function(c,t,night){
  // Skip off-camera stretches, in particular for portrait viewports.
  const view=c.getTransform?.()
  if(view&&view.a>0&&view.a*2080+view.e>c.canvas.width+12)return
  const outside=(x,y,w,h)=>view&&view.a>0&&view.d>0&&(
    (x-w-24)*view.a+view.e>c.canvas.width||(x+w+24)*view.a+view.e<0||
    (y-h-24)*view.d+view.f>c.canvas.height||(y+h+24)*view.d+view.f<0)
  t=Math.floor(t*9)/9
  c.save()
  c.fillStyle='#cafdf8'
  for(const [x,y,w,h] of [[2360,-74,62,88],[2371,123,71,117],[2258,316,61,91],
    [2321,492,89,88],[2259,846,39,16],[2212,974,72,82],[2406,1158,48,121],
    [2418,1338,118,115],[2530,1552,46,73]]){
    if(outside(x,y,w,h))continue
    for(let i=0;i<19;i++){
      const p=(t*(.16+.045*(i%4))+i*.617+x*.002)%1
      const a=Math.sin(p*Math.PI),u=Math.round(x+w*Math.cos(i*9.9+y)+6*Math.sin(5*p+i)),v=Math.round(y+h*Math.sin(i*7.76+x)+34*p-17)
      c.globalAlpha=(.42-.33*night)*a*a
      c.fillRect(u,v,Math.ceil(a*(3+i%10)),2)
      if(i%6===0&&a>.81)c.fillRect(u+3,v-2,2,6)
    }
  }
  for(const [x,y,w] of [[2221,83,42],[2260,166,46],[2228,224,24],[2367,294,44],[2250,578,12],
    [2318,584,15],[2177,896,30],[2202,924,27],[2309,940,29],[2284,1050,26],[2260,1218,32],[2326,1262,41]]){
    if(outside(x,y,w,24))continue
    for(let i=0;i<14;i++){
      const p=(t*.89+i*.53+x*.011)%1
      const u=x+(i%2?1:-1)*(w*(.66+.33*Math.cos(i*8))+8*Math.sin(5*p+i))
      const v=y-4+p*22+Math.sin(i*4)*5
      c.globalAlpha=Math.sin(Math.PI*p)*(.76-.51*night)
      c.fillRect(Math.round(u),Math.round(v),i%4?4:2,2)
    }
  }
  c.restore()
}

// One printable plate per site. Every drawing is rendered at its final pixel
// size from the studio model so the export follows the live geometry.
function designBoard(site){
  const out=document.createElement('canvas')
  out.width=2000
  out.height=1400
  const ctx=out.getContext('2d'),small=site.small
  ctx.imageSmoothingEnabled=false
  ctx.textBaseline='middle'
  const ink='#0b151d',jade='#75d9ba',wheat='#fbdb94',paper='#d7eade',
    ruled='#355358',faint='#96b9b6',edge='#628781'
  function stroke(x,y,u,v,color=ruled,width=2){
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(u,v)
    ctx.stroke()
  }
  function text(value,x,y,size,color,px=false,align='left',max=1870){
    ctx.font=px?size+'px Block, monospace':'600 '+size+'px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
    ctx.textAlign=align
    ctx.fillStyle=color
    ctx.fillText(value,x,y,max)
    return Math.min(max,ctx.measureText(value).width)
  }
  function pin(x,y,color){
    ctx.fillStyle=color
    ctx.fillRect(x-3,y-3,6,6)
  }
  // A single continuous isometric grid keeps the sections on the same sheet.
  const wash=ctx.createLinearGradient(0,0,0,1400)
  wash.addColorStop(0,ink)
  wash.addColorStop(.47,'#13252d')
  wash.addColorStop(1,ink)
  ctx.fillStyle=wash
  ctx.fillRect(0,0,2000,1400)
  ctx.save()
  ctx.beginPath()
  ctx.rect(47,179,1906,1092)
  ctx.clip()
  for(const slope of [-1,1])for(let y=-960;y<2360;y+=32)
    stroke(0,y,2000,y+slope*1000,'#95d6c814',1)
  for(let x=104;x<2000;x+=256)for(let y=308;y<1260;y+=256){
    stroke(x-5,y,x+5,y,'#86b3aa44',1)
    stroke(x,y-5,x,y+5,'#86b3aa44',1)
  }
  ctx.restore()
  ctx.lineWidth=2
  ctx.strokeStyle=ruled
  ctx.strokeRect(30,30,1940,1340)
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=1000+i*970,y=700+j*670
    stroke(x,y,x-i*28,y,edge,3)
    stroke(x,y,x,y-j*28,edge,3)
    pin(x,y,wheat)
  }
  // Stacked axonometric layers are the building archive's drawing symbol.
  for(let k=2;k>=0;k--){
    const y=88+18*k
    ctx.beginPath()
    ctx.moveTo(66,y)
    ctx.lineTo(106,y-19)
    ctx.lineTo(146,y)
    ctx.lineTo(106,y+19)
    ctx.closePath()
    ctx.fillStyle=ink
    ctx.fill()
    ctx.strokeStyle=[wheat,jade,edge][k]
    ctx.lineWidth=4
    ctx.stroke()
  }
  const titleEnd=183+text(site.name,183,101,52,paper,false,'left',488)
  text(site.title.toUpperCase(),titleEnd+34,108,28,wheat,true,'left',1330-titleEnd)
  text('BLOCKSHIRE',1920,83,29,jade,true,'right')
  text('广场建筑档案',1742,133,23,faint,false,'right')
  stroke(1768,121,1768,145,edge)
  text('VER 004',1920,134,19,paper,true,'right')
  const x0=48,x1=small?758:732,x2=small?1432:1300,x3=1952,top=180,bottom=1270
  stroke(x0,top,x3,top,edge)
  stroke(x0,bottom,x3,bottom,edge)
  for(const x of [x1,x2]){
    stroke(x,top,x,bottom)
    pin(x,top,jade)
    pin(x,bottom,jade)
  }
  function section(x,y,w,num,cn,en){
    text(num,x+27,y+42,20,jade,true)
    const end=x+82+text(cn,x+82,y+41,26,paper)
    text(en,w+x-27,y+42,16,faint,true,'right',w+x-45-end)
  }
  function draw(mode,turn,x,y,w,h,grey=false){
    const view=renderSite(site,mode,turn,{w,h,grey,fit:true})
    ctx.drawImage(view.canvas,x,y,w,h)
  }
  section(x0,top,x1-x0,'01','外观','EXTERIOR')
  section(x1,top,x2-x1,'02','结构拆分','EXPLODED VIEW')
  draw('outside',0,x0+19,top+78,x1-x0-38,665)
  // The alternate views share a low register beneath the main drawing.
  const split=944,mid=(x0+x1)/2
  stroke(x0,split,x1,split)
  stroke(mid,split,mid,bottom)
  pin(x1,split,edge)
  if(small){
    draw('outside',0,x0+14,split+8,mid-x0-28,257,true)
    draw('outside',2,mid+14,split+8,x1-mid-28,257,true)
  }else{
    draw('outside',1,x0+14,split+8,mid-x0-28,257)
    draw('outside',2,mid+14,split+8,x1-mid-28,257)
  }
  for(let i=0;i<2;i++){
    const x=i?(mid+x1)/2:(x0+mid)/2
    const label=small?['正向白模','反向白模']:['侧后视角','背面视角']
    text(label[i],x,bottom-33,20,faint,false,'center')
  }
  draw('exploded',0,x1+12,top+79,x2-x1-24,921)
  const parts=small?['顶棚','主体','底座']:['屋顶','二层','一层','基座']
  for(let i=0;i<parts.length;i++){
    const width=small?121:111,x=(x1+x2)/2+(i-(parts.length-1)/2)*width
    text(parts[i],x,bottom-43,21,paper,false,'center')
    if(i<parts.length-1)text('↓',x+width/2,bottom-44,18,wheat,true,'center')
  }
  if(small){
    // Integer cell sizes are important for the software rasterizer's buffers.
    for(let i=0;i<3;i++){
      const y=top+363*i
      if(i){stroke(x2,y,x3,y);pin(x2,y,edge)}
      section(x2,y,x3-x2,'0'+(i+3),'转向 '+90*(i+1)+'°','ROTATION')
      draw('outside',i+1,x2+17,y+70,x3-x2-34,279)
    }
  }else{
    const cut=(top+bottom)/2
    stroke(x2,cut,x3,cut)
    pin(x2,cut,edge)
    section(x2,top,x3-x2,'03','一层剖视','GROUND FLOOR')
    section(x2,cut,x3-x2,'04','二层剖视','UPPER FLOOR')
    draw('ground',0,x2+14,top+74,x3-x2-28,454)
    draw('upper',0,x2+14,cut+74,x3-x2-28,454)
  }
  text('设计说明',75,1318,23,wheat)
  stroke(189,1306,189,1330,edge)
  text(site.note,218,1318,22,paper,false,'left',1420)
  text(site.id.toUpperCase(),1921,1318,18,jade,true,'right',235)
  return out
}

// The scene uses a fixed 2:1 projection. The woodland and river are original
// painted layers. The ground mesh controls admission and picking, while each
// building has its own transform, depth buffer and light sources.
const bounds=[-100,-213,3570,1920]
const lots=new Map(),facades=[...sites].sort((a,b)=>a.y-b.y)
const textures={},pool=makeWishingPool()
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const norm=([a,b],[x,y])=>Math.hypot(x-a,y-b)
const waitFrame=()=>new Promise(ok=>requestAnimationFrame(ok))
const optState={night:false,grid:false,labels:false,follow:false,grey:false,empty:false}
const hero={pos:[1110,925],dir:0,step:0,moving:false}
const propAt=(lot,x,y)=>{
 const a=Math.round(x-lot.left),b=Math.round(y-lot.top)
 if(a<0||b<0||a>=lot.w||b>=lot.h)return -1000
 return lot.depth[a+b*lot.w]
}
function orderedPlaza(selected){
 const items=[...facades,...scenery].sort((a,b)=>a.y-b.y)
 if(selected&&items.includes(selected))items.push(...items.splice(items.indexOf(selected),1))
 return items
}
function pickObject(x,y){
 for(const s of orderedPlaza(edit.active&&edit.selected).reverse()){
   if(s.kind?onFeature(s,x,y):propAt(lots.get(s),x,y)>-900)return s
 }
}
function buildingAt(x,y){
 if(!edit.active){
   const smith=sites.find(s=>s.id==='smithyard')
   if(smith){
     const [u,v]=smithClerkPoint(smith)
     if(Math.abs(x-u)<25&&y>v-71&&y<=v+3)return smith
   }
 }
 const s=pickObject(x,y)
 if(s&&!s.kind)return s
}
function patch(c,pts,color){
 c.beginPath()
 for(const point of pts)c.lineTo(...point)
 c.closePath();c.fillStyle=color;c.fill()
}
// Native surfaces are in 2:1 world units. The editor and the preview share
// the same colour ramps, shadow anchors and texel size, including on rotation.
function marketPigment(source,leaves=false){
 const w=source.width,h=source.height
 const sample=makeCanvas(Math.ceil(w/2),Math.ceil(h/2))
 const g=sample.getContext('2d')
 g.drawImage(source,0,0,sample.width,sample.height)
 let frame
 try{frame=g.getImageData(0,0,sample.width,sample.height)}catch{return source}
 const p=frame.data,step=leaves?9:6
 const round=n=>Math.round(n/step)*step
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue
  const r=p[i],v=p[i+1],b=p[i+2],y=(r+v*2+b)/4
  if(v>r*.91&&v>b*.92){
   // Cool, deep leaf shadows and lighter yellow-green edges.
   p[i]=round(.83*r+.08*y+8)
   p[i+1]=round(.85*v+.07*y+8)
   p[i+2]=round(.83*b+.09*y+14)
  }else if(r>v&&v>b){
   p[i]=round(.86*r+.08*y+5)
   p[i+1]=round(.83*v+.1*y+6)
   p[i+2]=round(.82*b+.1*y+11)
  }else{
   p[i]=round(.82*r+.12*y+9)
   p[i+1]=round(.86*v+.1*y+5)
   p[i+2]=round(.85*b+.09*y+12)
  }
 }
 g.putImageData(frame,0,0)
 const target=makeCanvas(w,h),c=target.getContext('2d')
 c.imageSmoothingEnabled=false
 c.drawImage(sample,0,0,w,h)
 return target
}
function marketShade(c,o){
 if(!['tree','oak','shrub','berry','lamp','board','bench','sign','fence'].includes(o.kind))return
 const {canvas,ox,oy}=featureArt(o)
 const shadows=marketShade.images??=new WeakMap()
 if(!shadows.has(canvas)){
  const im=makeCanvas(canvas.width,canvas.height),g=im.getContext('2d')
  g.drawImage(canvas,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#281c3c';g.fillRect(0,0,im.width,im.height)
  shadows.set(canvas,im)
 }
 c.save()
 c.globalAlpha=.23;c.translate(o.x,o.y);c.transform(1,0,-.36,-.22,0,0)
 c.drawImage(shadows.get(canvas),-ox,-oy)
 c.restore()
}
function lanternPool(c,x,y,scale=1){
 c.save()
 c.translate(x,y);c.scale(scale,scale*.49)
 const light=c.createRadialGradient(0,0,0,0,0,126)
 light.addColorStop(0,'#ffba5268');light.addColorStop(.56,'#f4874529');light.addColorStop(1,'#ff804600')
 c.fillStyle=light;c.fillRect(-126,-126,252,252)
 c.restore()
}

// These irregular grass borders are anchored to their objects. They are
// cached in local coordinates so moving or removing the object leaves no
// baked greenery behind. The terrain and occluder masks stay independent.
function marketVerge(c,s){
 const kind=s.kind
 const scale={pool:1.27,oak:.42,tree:.36,bench:.37,board:.31,shrub:.22,berry:.18}[kind]
 if(!scale)return
 const cache=marketVerge.cache??=new Map()
 if(!cache.has(kind)){
  const rx=Math.round(158*scale),ry=Math.round(83*scale),w=rx*2+24,h=ry*2+18
  const patch=makeCanvas(w,h),g=patch.getContext('2d')
  let seed=93+kind.length*154
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const field=new Float32Array(w*h),phase=kind.length+.38
  const shade=['#919d49','#9da94e','#a1ae51','#a6af54','#9fa954']
  const body=g.createImageData(w,h),px=new Uint32Array(body.data.buffer)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=(i-w/2)/rx,y=(j-h/2)/ry,k=j*w+i
   const d=Math.hypot(x,y),a=Math.atan2(y,x)
   const shore=.928+.039*Math.sin(7*a+phase)+.023*Math.cos(14*a)+.016*Math.sin(i*.44+j*.22)+.013*Math.sin(j*.76)+random()*.029
   field[k]=shore-d
   if(d>shore+.014)continue
   const tone=Math.round(Math.cos(i*.079+j*.12)*2+Math.sin(j*.08)*3+random()*4)
   px[k]=d>shore?0xb5447292:d>shore-.018?0xff47888f+tone*0x010101:0xff51a99d+tone*0x010101
  }
  g.putImageData(body,0,0)
  for(let j=2;j<h-2;j++)for(let i=2;i<w-2;i++){
   const t=field[j*w+i]
   if(t<-.022||random()>.043)continue
   g.fillStyle=shade[Math.floor(random()*5)]
   g.fillRect(i,j,1+Math.floor(random()*4),1)
   if(t<.16&&random()>.64){
    g.fillStyle='#738445';g.fillRect(i,j,3,1);g.fillRect(i+1,j-2,1,2)
    g.fillStyle='#ced06a';g.fillRect(i+2,j-1,1,1)
   }
  }
  cache.set(kind,patch)
 }
 const patch=cache.get(kind)
 c.drawImage(patch,s.x-patch.width,s.y-patch.height,patch.width*2,patch.height*2)
}

// Shared by the native plaza editor and its wallet-free preview. Keep paving
// IDs as the sole input. One texture pixel is two world pixels.
function paintMarketLanes(c,stones){
  let layer=paintMarketLanes.cache
  if(!layer){
    const canvas=document.createElement('canvas')
    canvas.width=1620;canvas.height=760
    const kernel=[]
    for(let y=-9;y<=9;y++)for(let x=-16;x<=16;x++){
      const f=1-x*x/256-y*y/81
      if(f>0)kernel.push([x,y,Math.round(255*f*f)])
    }
    layer=paintMarketLanes.cache={canvas,ctx:canvas.getContext('2d'),kernel,previous:new Set()}
  }
  const {canvas,ctx,kernel,previous}=layer
  const center=id=>{
    const row=Math.floor(id/100)
    return [Math.round((id%100*37+row%2*18)/2),Math.round(row*9.5)-100]
  }
  let left=canvas.width,right=0,top=canvas.height,bottom=0
  function dirty(id){
    const [x,y]=center(id)
    // One extra ring accounts for the change from a lone slab to a path.
    left=Math.min(left,x-32);right=Math.max(right,x+33)
    top=Math.min(top,y-18);bottom=Math.max(bottom,y+19)
  }
  for(const id of previous)if(!stones.has(id))dirty(id)
  for(const id of stones)if(!previous.has(id))dirty(id)
  if(right>left){
    layer.previous=new Set(stones)
    redraw(Math.max(0,left),Math.max(0,top),Math.min(canvas.width,right),Math.min(canvas.height,bottom))
  }
  if(!stones.size)return
  c.save()
  c.imageSmoothingEnabled=false
  c.drawImage(canvas,0,200,3240,1520)
  c.restore()

  function hash(x,y){
    let a=Math.imul(x+617,1597334677)^Math.imul(y+41,3812015801)
    a=Math.imul(a^a>>>15,2246822519)
    return (a^a>>>13)>>>0
  }
  function redraw(x0,y0,x1,y1){
    const w=x1-x0,h=y1-y0
    const pixels=ctx.createImageData(w,h),data=new Uint32Array(pixels.data.buffer)
    const coverage=new Uint16Array(data.length)
    const cells=[]
    // Integer addition is order independent, including after a saved plan is
    // reconstructed from a delta or from a sorted list of individual IDs.
    for(const id of stones){
      const [x,y]=center(id)
      if(x<x0-16||x>=x1+16||y<y0-9||y>=y1+9)continue
      cells.push(id)
      for(const [dx,dy,value] of kernel){
        const u=x+dx-x0,v=y+dy-y0
        if(u>=0&&u<w&&v>=0&&v<h)coverage[u+v*w]+=value
      }
    }
    for(let i=0;i<data.length;i++){
      if(coverage[i]<36)continue
      const x=x0+i%w,y=y0+Math.floor(i/w),grain=hash(x,y)
      const patch=hash(x>>2,y>>1),clump=hash(x>>1,y>>1)
      const density=coverage[i]+(patch&63)+(clump&31)+(grain&31)-64
      if(density<56)continue
      // Packed ABGR. The broken, translucent edge lets the original earth
      // and grass show through, including beside the fountain and bridge.
      if(density<96){
        data[i]=patch%7===0?0x9065959c:0x69426b97
      }else{
        const shade=((patch>>>8)&7)+(grain&3)+((hash(x>>4,y>>3)>>>5)&7)-10
        const base=density<140?0x695886bd:density<195?0x985d8dc0:0xc16495c7
        data[i]=base+shade*0x010101
      }
    }
    ctx.putImageData(pixels,x0,y0)
    ctx.save()
    ctx.beginPath();ctx.rect(x0,y0,w,h);ctx.clip()
    const dot=(x,y,a,b,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,a,b)}
    function chip(x,y,width,height,seed){
      const face=['#d3ae84','#c7a482','#cdab88','#d8b88c'][seed&3]
      for(let j=0;j<height;j++){
        const d=Math.abs((j+.5)/height-.5)*2
        const a=Math.floor(width*.26*d*d)+(seed>>j&1)
        const b=Math.floor(width*.35*d*d)+(seed>>(j+5)&1)
        const len=width-a-b
        if(len<1)continue
        dot(x+a+1,y+j+2,len,1,'#6d413844')
        dot(x+a,y+j+1,len,1,'#956344')
        dot(x+a,y+j,len,1,j?face:'#edc692')
        if(j>0&&j<height-1)dot(x+a,y+j,1,1,'#efce98')
      }
      dot(x+(width>>1),y+(height>>1),2,1,'#a5715157')
    }
    for(const id of cells.sort((a,b)=>a-b)){
      const [x,y]=center(id),side=Math.floor(id/100)%2?1:-1
      const neighbours=[-1,1,-100,100,-100+side,100+side].filter(d=>stones.has(id+d)).length
      const seed=hash(id,11),roll=seed%100
      if(!neighbours){
        chip(x-7,y-4,15,7,seed)
      }else if(roll<23||neighbours<3&&roll<49){
        const width=5+(seed>>>10)%7,height=3+(seed>>>16)%3
        chip(x-7+(seed>>>7)%5,y-3+(seed>>>13)%3,width,height,seed)
        if(roll<11)chip(x+4,y+1,4,2,seed>>>1)
      }else if(roll<60){
        const dx=x-6+seed%10
        dot(dx,y,3,2,'#a56b4596');dot(dx,y,2,1,'#eaca8f')
        dot(dx+4,y+2,2,1,'#e5b282')
      }
      if(neighbours<5&&neighbours>0&&seed%3===1){
        const dx=stones.has(id-1)?1:-1
        const u=x+dx*10,v=y+seed%5-2
        dot(u-2,v,5,1,'#805f3b88')
        dot(u-1,v-1,3,1,'#83843d')
        dot(u-2,v-2,1,2,'#a4aa43')
        dot(u+1,v-3,1,2,'#b8bd52')
      }
    }
    ctx.restore()
  }
}

// 005 exterior finish. Run once on a freshly projected lot, before caching
// it in the market. Never paint outside its original alpha or edit depth.
function finishMarketLot(lot,site){
 const {canvas,w,h,depth}=lot
 const ctx=canvas.getContext('2d'),frame=ctx.getImageData(0,0,w,h),rgba=frame.data
 const id=site.id,pitch=2,scale=site.scale||2.4
 const plaque=(id==='tailor'||id==='furnisher')&&lot.V?.([-64,40,85])
 const cols=Math.ceil(w/pitch),rows=Math.ceil(h/pitch)
 const samples=cols*rows,colors=new Float32Array(samples*3)
 const layers=new Float32Array(samples).fill(-1000),fire=new Float32Array(samples)
 const ink=[48,34,53],clamp=n=>Math.max(0,Math.min(1,n))
 // One sample per painted pixel. Integrate all visible fragments, retaining
 // gilding and warm glass even where the source mesh has subpixel mullions.
 for(let y=0,j=0;y<h;y+=pitch)for(let x=0;x<w;x+=pitch,j++){
  let n=0,r=0,g=0,b=0,z=-1000,light=0
  for(let v=y;v<y+pitch&&v<h;v++)for(let u=x;u<x+pitch&&u<w;u++){
   const k=u+v*w,p=4*k
   if(!rgba[p+3])continue
   n++
   r+=rgba[p];g+=rgba[p+1];b+=rgba[p+2]
   if(rgba[p]>214&&rgba[p+1]>139&&rgba[p]-rgba[p+1]>24&&rgba[p+1]-rgba[p+2]>42)light++
   if(depth[k]>z)z=depth[k]
  }
  if(!n)continue
  layers[j]=z
  const spark=light/n
  fire[j]=spark
  colors[3*j]=r/n+spark*(1-spark)*72
  colors[3*j+1]=g/n+spark*(1-spark)*46
  colors[3*j+2]=b/n+spark*(1-spark)*8
 }
 // Keep the red and green shop roofs distinct. The main slate ramps have
 // cool shadows and shallow highlight steps so the small shingles cohere.
 const slate=id==='tavern'||id==='shed',forge=id==='forge',fish=id==='fishery'
 for(let y=0,j=0;y<h;y+=pitch)for(let x=0;x<w;x+=pitch,j++){
  const z=layers[j]
  if(z<-900)continue
  const c=j*3
  const R=colors[c],G=colors[c+1],B=colors[c+2]
  const up=layers[j-cols],down=layers[j+cols],left=layers[j-1],right=layers[j+1]
  const edge=Math.min(up,down,left,right)<-900
  const alt=((lot.oy??h*.72)-y)/scale*.866+z*.5
  const cool=slate&&B-R>17&&B-G>7
  const tile=cool||fish&&B-G>18&&R-G<10||forge&&R-G<20&&B-G>4&&Math.abs(B-R)<10&&G<96
  const roof=tile&&alt>(id==='shed'?29:46)
  const wine=id==='tailor'&&alt>94&&R>G*1.6&&B-G>6
  const sea=id==='furnisher'&&alt>94&&G-R>13&&B-R>8
  const lit=fire[j]
  // Screen-space cast shadow from the fascia. The depth difference must
  // clear the slope of the wall, avoiding dark stripes on flush planks.
  let shade=0,glow=0
  for(let d=1;d<=6;d++){
   const above=layers[j-d*cols-Math.floor(d*.34)]
   if(above>z+1.1&&above<z+29)shade+=.056*(7-d)/6
  }
  for(const offset of [-1,1,-cols,cols]){
   const q=layers[j+offset]
   if(q>z+2.4&&q<z+25)shade+=.044
   glow+=(fire[j+offset]||0)*.16+(fire[j+offset*3]||0)*.075+(fire[j+offset*6]||0)*.035
  }
  let r,g,b
  if(roof){
   const value=(R+G*2+B)/4
   const t=Math.round(clamp((value-48)/(cool?110:82))*8)
   r=47+t*9;g=45+t*12;b=67+t*14
   if(forge){r+=5;g-=4;b-=8}
   if(fish){g+=4;b+=2}
  }else if(wine||sea){
   const t=Math.round((R+G+B)/36)*12
   r=wine?t+36:t-19;g=wine?t-25:t+14;b=wine?t-7:t+23
  }else if(R>G+14&&R>B+6&&R<207&&!lit){
   // A shared warm timber ramp. Retain richer reds on cloth and produce.
   const timber=Math.abs(B-G)<32&&R-G>20
   if(timber){
    const l=Math.round((R*.34+G*.5+B*.16)/9)*9
    r=l+(R-G)*.49;g=l-(R-G)*.24+2;b=l-(R-G)*.24+7+(B-G)*.48
   }else{r=R*.93+5;g=G*.94+5;b=B*.95+7}
  }else{
   r=R*.95+4;g=G*.94+5;b=B*.93+8
  }
  const recess=Math.min(.38,shade)*(1-.95*lit)
  const k=(roof?.74:1)*recess
  r+=(ink[0]-r)*k;g+=(ink[1]-g)*k;b+=(ink[2]-b)*k
  // A low horizon of reflected light, and a cool contact band below.
  const foot=alt<7?.1*clamp(1-alt/7):0
  r+=glow*32+lit*6-foot*32
  g+=glow*15+lit*4-foot*38
  b+=glow*4+lit*2-foot*12
  // Place a single cool ink line on the forward lip of a depth break.
  // Do not ink the far side as well, or every shingle gets a double rim.
  const rim=z-Math.min(down,right)
  const cut=edge?.78:rim>5?.54:rim>2.4?.24:0
  if(cut){r+=(ink[0]-r)*cut;g+=(ink[1]-g)*cut;b+=(ink[2]-b)*cut}
  const badge=plaque&&Math.abs(plaque[0]-x)<35&&Math.abs(plaque[1]-y)<39&&Math.abs(plaque[2]-z)<21
  for(let v=y;v<y+pitch&&v<h;v++)for(let u=x;u<x+pitch&&u<w;u++){
   const i=v*w+u,p=i*4
   if(!rgba[p+3]||badge)continue
   const boundary=depth[i]<-900
   rgba[p]=boundary?ink[0]:r;rgba[p+1]=boundary?ink[1]:g;rgba[p+2]=boundary?ink[2]:b
  }
 }
 // Inlaid emblems in local wall coordinates. The mesh depth test keeps
 // them behind ropes, projecting beams and the far side of a turned lot.
 function stitch(x,y,z,side,rows,step=1.2){
  if(!lot.V)return
  const px=Math.max(1,Math.round(step*scale*.48))
  for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
   const mark=rows[j][i]
   if(mark==='.')continue
   const du=(i-(rows[j].length-1)/2)*step,dv=(j-(rows.length-1)/2)*step
   const [u,v,d]=lot.V([x+(side?0:du),y-dv,z+(side?du:0)])
   const col=mark==='*'?[255,232,155]:mark==='+'?[206,139,62]:[74,44,50]
   for(let a=Math.round(u)-px;a<=u+px;a++)for(let b=Math.round(v)-px;b<=v+px;b++){
    if(a<0||b<0||a>=w||b>=h)continue
    const index=a+w*b,p=4*index
    if(!rgba[p+3]||Math.abs(depth[index]-d)>2.25)continue
    rgba[p]=col[0];rgba[p+1]=col[1];rgba[p+2]=col[2]
   }
  }
 }
 const barley=['...*...','..***..','*..+..*','**.*.**','.**+**.','*..*..*','**.+.**','.*****.','...+...','...+...']
 const gem=['...*...','..*.*..','.*.+.*.','*.+*+.*','.*.+.*.','..*.*..','...*...']
 if(id==='tavern'){
  for(const z of [-18,17,51])stitch(87.5,96,z,true,z===17?barley:gem,1.52)
  stitch(-70,89,65.5,false,barley,1.3)
  stitch(109,29,-50,true,['.****..','+****+.','+*.*+.*','+*.*+.*','+*.*++.','+*.*+..','.+++...'],1.45)
 }
 if(id==='camp')stitch(-61,67,-12,false,gem,1.26)
 if(id==='produce')stitch(25,63,-27,false,barley,1.24)
 ctx.putImageData(frame,0,0)
 return lot
}

function shadeLot(c,site){
 const {a,b}=site
 for(let i=6;i>=0;i--){
   const r=a+2+i*1.7,d=b+3+i*1.7
   const vertices=[[-r,-d],[r,-d],[r,d],[-r,d]].map(([x,z])=>street(site,x,z))
   patch(c,vertices.map(([x,y])=>[x+i+6,y+i]),'rgba(56,26,44,.084)')
 }
 // Threshold cobbles are aligned to the local door, even on mirrored lots.
 const {dx,dz}=site,side=dx>dz
 let seed=site.index
 for(let row=0;row<(site.small?2:5);row++)for(let i=-2;i<=2;i++){
   seed=seed*48271%2147483647
   if(i*i+row>4&&(seed&3))continue
   const u=6.8*i+(row%2?3:0),v=2+4.9*row
   const slab=[[-3,-2],[2,-2],[3,-1],[3,1.6],[2,2],[-3,2]].map(([m,n])=>
     street(site,dx+(side?v+n:u+m),dz+(side?u+m:v+n)))
   patch(c,slab.map(([x,y])=>[x,y+2]),'#643a3688')
   patch(c,slab,['#c59369','#bc885f','#c7916b','#cc996e'][seed%4])
 }
}
let surface,walkLayer
function pave(){
 surface=makeCanvas(bounds[2],bounds[3])
 const c=surface.getContext('2d')
 c.drawImage(textures.ground,0,0)
 c.translate(-bounds[0],-bounds[1])
 for(const s of scenery)marketVerge(c,s)
 paintPaving(c)
 for(const s of facades)shadeLot(c,s)
 for(const s of scenery)marketShade(c,s)
}
function mapGrid(c){
 if(!walkLayer){
   walkLayer=makeCanvas(bounds[2],bounds[3])
   const k=walkLayer.getContext('2d')
   k.translate(-bounds[0],-bounds[1])
   const mask=navigationMask(null)
   for(let i=0;i<mask.mask.length;i++)if(mask.mask[i]){
     const [x,y]=mask.point(i)
     k.fillStyle=mask.edges[i]?'#b2ffcfaa':'#39ceb92e'
     k.fillRect(x-5,y-5,10,10)
   }
   for(const site of sites){
     const {a,b}=site
     patch(k,[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>street(site,x,z)),'#ffa164a6')
     const [x,y]=door(site)
     k.fillStyle='#ffda74';k.fillRect(x-10,y-6,20,12)
   }
 }
 c.drawImage(walkLayer,bounds[0],bounds[1])
}
function glowSpot(c,x,y,r,color){
 r*=.74
 const gradient=c.createRadialGradient(x,y,0,x,y,r)
 gradient.addColorStop(0,color);gradient.addColorStop(.46,'rgba(255,134,38,.14)');gradient.addColorStop(1,'rgba(255,142,57,0)')
 c.fillStyle=gradient;c.fillRect(x-r,y-r,r*2,r*2)
}
function lampPass(c){
 c.save()
 c.fillStyle='rgba(18,18,66,.61)';c.fillRect(...bounds)
 c.globalCompositeOperation='screen'
 for(const s of sites){
   const l=lots.get(s)
   for(const [x,y,z,r,p] of l.lights){
     const [a,b,d]=l.V([x,y,z])
     if(propAt(l,a+l.left,b+l.top)>d+r*.55)continue
     glowSpot(c,a+l.left,b+l.top,Math.min(125,r*s.scale*1.64),'rgba(255,156,66,'+Math.min(.65,p*.5)+')')
   }
   const [x,y]=edit.active?street(s,s.dx,s.dz):door(s);glowSpot(c,x,y-21,98,'#ffbd5f67')
 }
 for(const s of scenery)if(s.kind==='lamp')lanternPool(c,s.x,s.y)
 for(const s of scenery)if(s.kind==='lamp')glowSpot(c,s.x+(s.face?-30:30),s.y-74,116,'#ffb942b0')
 for(const [x,y] of [[2078,610],[2429,615]])glowSpot(c,x,y,92,'#ffb94294')
 c.restore()
}
function chevron(c,x,y,k){
 c.save();c.translate(x,y);c.scale(k,k)
 patch(c,[[-9,-8],[0,-4],[9,-8],[9,-4],[0,4],[-9,-4]],'#402035')
 patch(c,[[-8,-8],[0,-5],[8,-8],[8,-5],[0,1],[-8,-5]],'#ffe181')
 c.restore()
}
function sign(c,txt,x,y,active=false){
 const k=Math.max(1,c.getTransform().a)
 c.save()
 c.translate(x,y);c.scale(1/k,1/k)
 c.font='bold 14px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle'
 const w=c.measureText(txt).width/2+10
 c.fillStyle=active?'#235948':'#0c1e26ef';c.strokeStyle=active?'#c6ffe2':'#d9ae6d'
 c.fillRect(-w,-13,2*w,26);c.lineWidth=1.4;c.strokeRect(-w,-13,2*w,26)
 c.fillStyle='#fff0c7';c.fillText(txt,0,-.5)
 c.restore()
}
function drawPath(c,way,project,scale){
 if(!way.length)return
 c.save();c.lineJoin='round';c.lineCap='round'
 c.setLineDash([.1,scale*7])
 c.lineWidth=scale*2.8;c.strokeStyle='#fff1aabb'
 c.beginPath()
 for(const p of [hero.pos,...way]){const [x,y]=project(p);c.lineTo(x,y)}
 c.stroke()
 c.restore()
 const [x,y]=project(way.at(-1))
 chevron(c,x,y,scale*.8)
}
const actorBuffer=makeCanvas(32,42)
function player(c,x,y,px,mask){
 const frame=hero.moving&&!reduced?2+Math.floor(hero.step)%8:0
 const k=actorBuffer.getContext('2d',{willReadFrequently:true})
 k.clearRect(0,0,32,42)
 k.drawImage(textures.walker,32*frame,42*hero.dir,32,42,0,0,32,42)
 if(mask&&!(location.protocol==='file:'&&!textures.walker.src.startsWith('data:'))){
   const img=k.getImageData(0,0,32,42)
   for(let i=0;i<32*42;i++)if(img.data[i*4+3]){
     const height=(39.5-Math.floor(i/32))*px
     if(mask(x+(i%32-15.5)*px,y-height,height))img.data[i*4+3]=64
   }
   k.putImageData(img,0,0)
 }
 c.fillStyle='#26172857';c.beginPath();c.ellipse(x,y,10*px,4*px,0,0,Math.PI*2);c.fill()
 c.drawImage(actorBuffer,Math.round(x-16*px),Math.round(y-40*px),32*px,42*px)
}
function drawPlaza(c,time,way=[],hover=null,printing=false){
 const {night,grid,labels}=optState
 c.imageSmoothingEnabled=false
 const arranging=edit.active&&!printing
 c.drawImage(arranging?textures.ground:surface,...bounds)
 if(arranging){
   for(const s of scenery)marketVerge(c,s)
   paintPaving(c)
   for(const s of facades)shadeLot(c,s)
   for(const s of scenery)marketShade(c,s)
   drawLots(c)
 }
 plazaRipples(c,time,night?.9:0)
 const fountain=scenery.find(s=>s.kind==='pool')
 const [x,y]=hero.pos
 const hidden=[]
 const selected=arranging&&edit.selected
 const covers=[]
 for(const s of orderedPlaza(selected)){
   if(s.kind){
     const behind=!arranging&&y<s.y&&onFeature(s,x,y-35)
     c.globalAlpha=s===selected?(edit.problem?.6:1):behind?.55:selected?.8:1
     featurePaint(c,s,time)
     if(behind)covers.push(s)
     continue
   }
   const l=lots.get(s)
   const z=(y-s.y)*2*Math.sqrt(.75)/s.scale
   const inLot=x>l.left-25&&x<l.left+l.w+25&&y>l.top&&y<l.top+l.h+85
   const behind=inLot&&propAt(l,x,y-31)>z+12
   const tint=s===selected?(edit.problem ? .66 : .96):(selected ? .77 : 1)
   c.globalAlpha=arranging?tint:(grid&&!printing ? .41 : behind ? .49 : 1)
   c.drawImage(l.canvas,l.left,l.top)
   if(hover===s&&!printing){
     c.save();c.globalAlpha=.19;c.globalCompositeOperation='screen'
     c.drawImage(l.canvas,l.left,l.top);c.restore()
   }
   if(inLot)hidden.push([l,z,s.scale])
 }
 c.globalAlpha=1
 if(grid&&!printing&&!arranging)mapGrid(c)
 if(!printing&&!arranging)drawPath(c,way,p=>p,2)
 const smith=!arranging&&sites.find(s=>s.id==='smithyard')
 const clerk=smith&&smithClerkPoint(smith)
 if(clerk&&clerk[1]<=y)paintSmithClerk(c,...clerk,reduced?0:time)
 if(!printing)counterPeople(c,time)
 if((!arranging||previewCast&&!edit.drag&&!edit.brush&&!edit.stamp)&&!printing)player(c,x,y,2,(u,v,h)=>covers.some(s=>onFeature(s,u,v))||hidden.some(([lot,z,s])=>propAt(lot,u,v)>z+h/(2*s*Math.sqrt(.75))+4))
 if(clerk&&clerk[1]>y)paintSmithClerk(c,...clerk,reduced?0:time)
 c.drawImage(textures.rail,2010,575)
 if(night)lampPass(c)
 c.save();c.translate(fountain.x-1156,fountain.y-680);pool.lights(c,time,night?1:0);c.restore()
 if(arranging){highlightLot(c);paintCursor(c,time);return}
 if(!printing){
   if(!way.length)chevron(c,x,y-79+Math.sin(time*3)*3,1.75)
   for(const s of sites)if(labels||hover===s){
     const [u,v]=door(s)
     sign(c,s.name,u,v+19,hover===s)
   }
 }
}
// Re-evaluate the apprentice when a lot, obstacle or rotation changes.
// The goods table's interaction tile stays clear for the customer.
const clerkPoints=new WeakMap()
function smithClerkPoint(site){
 const grid=navigationMask(null)
 if(clerkPoints.has(grid))return clerkPoints.get(grid)
 const entry=door(site)
 const choices=[[49,27],[-49,29],[54,14],[-51,14],[37,42],[-37,42],[0,50],[55,-9],[-55,-9]]
 const points=choices.map(([dx,dy])=>[entry[0]+dx,entry[1]+dy])
   .filter(p=>walkable(...p)&&visibleStep(entry,p))
 const visible=([x,y])=>{
   for(const [u,v] of [[0,0],[0,-22],[0,-44],[-14,-54],[14,-54],[0,-68]]){
     for(const lot of lots.values())if(propAt(lot,x+u,y+v)>-900)return false
     if(scenery.some(s=>s.y>y&&onFeature(s,x+u,y+v)))return false
   }
   return true
 }
 const point=points.find(visible)||points[0]||entry
 clerkPoints.set(grid,point)
 return point
}
function roomPoint(v,[x,z]){return v.V([x,0,z])}
function floorAt(v,x,y){
 const u=(x-v.ox)/v.s,b=2*(y-v.oy)/v.s,theta=(v.turn+.5)*Math.PI/2
 return [u*Math.cos(theta)+b*Math.sin(theta),-u*Math.sin(theta)+b*Math.cos(theta)]
}
function roomStops(v){
 const up=v.upper
 const stops=[{target:up?roomPlan.top:roomPlan.bottom,anchor:up?[136,10,-96]:[144,21,-65],kind:'stair',label:up?'下楼':'上楼'}]
 if(!up)stops.push({target:roomPlan.entry,anchor:[28,0,108],kind:'exit',label:'出门'})
 if(v.host){
   const {pos:[x,z],target,name}=v.host
   stops.push({target,anchor:[x,34,z],kind:v.maid?'maid':'merchant',label:name})
 }
 return stops
}
function drawRoom(c,v,t,way,flight){
 paintHost(v,t,reduced)
 c.drawImage(v.canvas,0,0)
 drawPath(c,way,p=>roomPoint(v,p),v.s*.43)
 const q=flight?(flight.up?flight.progress:1-flight.progress):0
 const [x,y,z]=flight?v.V([139+4*Math.min(1,q*5),Math.floor(q*16)*4,-53-52*q]):roomPoint(v,hero.pos)
 player(c,x,y,v.s*.77,(a,b,h)=>{
   const depth=z+h/(v.s*Math.sqrt(3))
   return v.depth[Math.floor(b)*v.w+Math.floor(a)]>depth+3.5||hostCovers(v,a,b,depth)
 })
 if(flight)return
 for(const stop of roomStops(v)){
   const [a,b]=v.V(stop.anchor)
   if(stop.kind==='maid'||stop.kind==='merchant')continue
   chevron(c,a,b+Math.sin(t*3)*3,1.45)
 }
}

// Model turns stay in quarter-turn units. Version 2 stores integer bearings,
// not floating point fractions, so saving never accumulates angle drift.
const degrees=s=>Math.round((s.turn||0)*90)%360
function cameraTurn(s){
  const a=degrees(s)
  return (s.flip?(360-a)%360:a)/90
}
function planHeading(s){
  const [x,y]=street(s,s.dx,s.dz)
  return ['东','东南','南','西南','西','西北','北','东北'][(Math.round(Math.atan2(2*(y-s.y),x-s.x)*4/Math.PI)+8)%8]
}
function packPlan(list=sites){
  const buildings=list.map(({id,x,y,turn=0})=>({id,x,y,turn}))
  if(typeof scenery==='undefined'&&buildings.every(p=>Number.isInteger(p.turn)))return {version:1,buildings}
  return {version:2,buildings:buildings.map(p=>({id:p.id,x:p.x,y:p.y,angle:degrees(p)})),
    scenery:typeof scenery==='undefined'?[]:scenery.map(({kind,x,y,face})=>({kind,x,y,face})),
    paving:typeof packPaving==='function'?packPaving():[]}
}
function invalidPlan(){throw Error('布局格式错误，请使用此广场导出的文件或链接')}
function parsePlan(doc){
  if(![1,2].includes(doc?.version)||!Array.isArray(doc.buildings)||doc.buildings.length!==sites.length)invalidPlan()
  const index=new Map()
  for(const item of doc.buildings){
    if(!item||typeof item.id!=='string'||index.has(item.id))invalidPlan()
    const {id,x,y}=item,a=doc.version===1?item.turn:item.angle
    if(![x,y,a].every(Number.isSafeInteger)||x<0||x>3470||y<0||y>1707||a<0||a>(doc.version===1?3:359))invalidPlan()
    index.set(id,{id,x,y,turn:doc.version===1?a:a/90})
  }
  return sites.map(s=>index.get(s.id)||invalidPlan())
}
// Only validated catalogue items and road edits travel with a link. The
// stable ordering of the type codes must not depend on catalogue sorting.
function shareURL(){
  const base=location.origin+location.pathname+'#layout/'
  const plan=packPlan()
  if(plan.version===1)return base+plan.buildings.map(p=>[p.id,p.x,p.y,p.turn].join('.')).join('~')
  const num=n=>n.toString(36)
  return base+'v2!'+plan.buildings.map(p=>[p.id,num(p.x),num(p.y),num(p.angle)].join('.')).join('~')+'!'+
    plan.scenery.map(p=>[num(sceneryCodes.indexOf(p.kind)),num(p.x),num(p.y),num(p.face)].join('.')).join('~')+'!'+
    plan.paving.map(num).join('.')
}
function parseShare(fragment){
  if(typeof fragment!=='string'||fragment.length>48000)invalidPlan()
  if(!fragment.startsWith('v2!')){
    if(fragment.length>650)invalidPlan()
    return {version:1,buildings:fragment.split('~').map(entry=>{
      if(!/^[a-z]+\.\d{1,4}\.\d{1,4}\.[0-3]$/.test(entry))invalidPlan()
      const [id,x,y,t]=entry.split('.')
      return {id,x:Number(x),y:Number(y),turn:Number(t)}
    })}
  }
  const parts=fragment.split('!')
  if(parts.length!==4)invalidPlan()
  const read=v=>{if(!/^[a-z0-9]{1,7}$/.test(v))invalidPlan();return parseInt(v,36)}
  const rows=v=>v?v.split('~').map(entry=>{
    const a=entry.split('.')
    if(a.length!==4)invalidPlan()
    return [a[0],...a.slice(1).map(read)]
  }):[]
  return {version:2,buildings:rows(parts[1]).map(([id,x,y,angle])=>({id,x,y,angle})),
    scenery:rows(parts[2]).map(([id,x,y,face])=>({kind:sceneryCodes[read(id)],x,y,face})),
    paving:parts[3]?parts[3].split('.').map(read):[]}
}

// The wooded verges can hold foundations even where they are too narrow to
// walk. The eastern bank is separate, so no lot can straddle the bridge.
const plazaLots=[
  [[125,139],[657,139],[818,248],[1324,248],[1626,170],[1915,200],[1994,400],
   [1994,827],[1922,948],[2002,1084],[1988,1196],[1903,1320],[1665,1373],
   [1254,1438],[960,1422],[740,1375],[460,1200],[235,1141],[118,984],
   [118,823],[281,740],[228,615],[119,542]],
  [[2512,536],[2625,426],[2853,413],[2984,493],[3120,697],[3088,792],
   [2853,810],[2512,770]]
]
const plazaEntry=[1110,925]

function lotFootprint(s){
  const a=s.a,b=s.b
  const corners=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>street(s,x,z))
  return {corners}
}
// Separating axes in actual ground space, including the same five-unit
// walking clearance on each side as the route planner. With two independent
// bearings the four normals can all differ.
function lotsOverlap(a,b){
  const f=lotFrame(a),g=lotFrame(b)
  const x=b.x-a.x,y=(b.y-a.y)*2
  const aw=(a.a+5)*a.scale,ah=(a.b+5)*a.scale,bw=(b.a+5)*b.scale,bh=(b.b+5)*b.scale
  const c=Math.abs(f.xx*g.xx+f.xy*g.xy),d=Math.abs(f.xx*g.zx+f.xy*g.zy)
  return Math.abs(x*f.xx+y*f.xy)<aw+c*bw+d*bh-1e-8&&
    Math.abs(x*f.zx+y*f.zy)<ah+d*bw+c*bh-1e-8&&
    Math.abs(x*g.xx+y*g.xy)<bw+c*aw+d*ah-1e-8&&
    Math.abs(x*g.zx+y*g.zy)<bh+d*aw+c*ah-1e-8
}
function onBank(s,corners,bank){
  if(!corners.every(([x,y])=>inBank(x,y,bank)))return false
  // The tree line and riverbank are concave. Four corners on land still
  // permit a long edge of the foundation to cut across an inlet.
  const f=lotFrame(s)
  for(let i=0,j=bank.length-1;i<bank.length;j=i++){
    const u=bank[j][0]-s.x,v=2*(bank[j][1]-s.y)
    const dx=bank[i][0]-bank[j][0],dy=2*(bank[i][1]-bank[j][1])
    if(cutsBox(u*f.xx+v*f.xy,u*f.zx+v*f.zy,dx*f.xx+dy*f.xy,dx*f.zx+dy*f.zy,
      s.a*s.scale,s.b*s.scale))return false
  }
  return true
}
function lotTouches(corners,[x,y,w,h]){
  if(inBank(x,y,corners))return true
  // In normalized obstacle space the fixture is a circle of radius 1.
  return corners.some(([a,b],i)=>{
    const [c,d]=corners[(i+1)%4]
    const u=(a-x)/w,v=(b-y)/h,du=(c-a)/w,dv=(d-b)/h
    const t=Math.max(0,Math.min(1,-(u*du+v*dv)/(du*du+dv*dv)))
    return (u+t*du)**2+(v+t*dv)**2<=1
  })
}
function placementIssue(s,all=sites){
  const turn=s.turn??0
  if(!Number.isFinite(s.x)||!Number.isFinite(s.y)||!Number.isFinite(turn)||turn<0||turn>=4)return '位置或朝向无效'
  const p=lotFootprint(s),bank=plazaLots[s.x>2250?1:0]
  if(!onBank(s,p.corners,bank))return '请将整栋建筑放在岸上，避开森林和石桥'
  const names=['许愿池','回收箱','路灯','公告牌','长椅','苔石','灌木']
  for(let i=0;i<townObstacles.length;i++){
    const o=townObstacles[i]
    if(lotTouches(p.corners,o))return '请避开'+(o[4]||names[i]||'景物')
  }
  if(lotTouches(p.corners,[...plazaEntry,25,14]))return '请留出广场落脚点'
  for(const other of all){
    if(s.id===other.id)continue
    if(lotsOverlap(s,other))return '离'+other.name+'太近，请留出间距'
  }
  return ''
}

// The first tile beside a door may be in a pocket between the wall
// and the woods. Use the nearest *reachable* landing on this version of
// the path grid. Dropping the grid also drops its cached door positions.
const lotLandings=new WeakMap()
function reachableDoor(site,at){
  const grid=navigationMask(null)
  if(!lotLandings.has(grid))lotLandings.set(grid,new Map())
  const cache=lotLandings.get(grid)
  if(cache.has(site))return cache.get(site)
  const end=route(plazaEntry,at).at(-1)||plazaEntry
  // Match the original landing search radius, never snap across the river.
  const close=Math.hypot(end[0]-at[0],end[1]-at[1])<=144
  const sameBank=site.x<2010?end[0]<2010:end[0]>2495
  const result=close&&sameBank?end:null
  cache.set(site,result)
  return result
}

// Do the more expensive connectivity pass only after accepting the draft
// into the live site list. route() can snap inaccessible targets to a bank,
// so a nonempty path alone does not mean a player reached the entrance.
function layoutIssue(all=sites){
  for(const s of all){
    const error=placementIssue(s,all)
    if(error)return s.name+' · '+error
  }
  // A woodland edge can move the stopping point; a second storefront
  // covering the actual doorstep cannot be fixed by moving that point.
  for(const s of all){
    const [x,y]=street(s,s.dx,s.dz)
    const blocked=all.some(o=>o.id!==s.id&&lotTouches(lotFootprint(o).corners,[x,y,10,6]))
    if(blocked||townObstacles.some(([u,v,w,h])=>((x-u)/w)**2+((y-v)/h)**2<=1))
      return s.name+'的入口被挡住了，请留出门前空地'
  }
  if(all!==sites)return ''
  navigationMasks.delete(sites)
  function reaches(point){
    if(!walkable(...point))return false
    const last=route(plazaEntry,point).at(-1)||plazaEntry
    return Math.hypot(last[0]-point[0],last[1]-point[1])<1
  }
  if(!reaches([1120,1500]))return '请留出通往农场的南侧道路'
  if(!reaches([2500,725]))return '石桥两端需要留出通道'
  for(const s of all){
    const at=street(s,s.dx,s.dz)
    const landing=reachableDoor(s,at)
    if(!landing||!reaches(landing))return s.name+'的入口无法抵达，请调整位置或朝向'
  }
  return ''
}

const sceneryAtlas={
  oak:[3,3,245,299,115,253],
  tree:[251,3,212,259,106,214],
  lamp:[466,3,68,139,24,127],
  board:[3,305,125,118,62,107],
  bin:[131,305,98,86,46,70],
  shrub:[232,305,121,77,62,42],
  bench:[356,305,144,68,72,62],
  sign:[3,426,80,66,39,64],
  berry:[86,426,70,58,35,49],
  rock:[159,426,61,45,35,36],
  fence:[223,426,96,41,48,35],
  flowers:[322,426,27,16,14,10]
}

// The original Ver. 004 flagstones are now their own removable layer. The
// centre of a slab is (37 * column + 18 * (row % 2), 19 * row). Each row
// below lists the visible columns on the old ground, starting at row 21.
// Keeping that survey separate from the brush preserves hand-placed paths
// at the edge of the woods without permitting new roads across the river.
const plazaPaving=(()=>{
  const oldRows=[
    [35,36,37],[9,35,36,37],[8,11,35,36],[8,9,10,11,12,13,14,15,24,35,36],
    [10,11,12,13,15,22,24,29,30,31,32,34,35,36],[14,15,17,18,24,27,28,30,31,32,33,34,35,36],
    [18,21,22,26,27,28,29,30,31,32,33,34,35,36,56],[18,23,24,25,26,27,28,29,34,35,36,38,53,56],
    [2,3,4,5,20,23,24,26,36,37,38,39,52,53],[5,6,7,22,24,25,26,36,37,38,40,41,42,52,53,55],
    [6,7,8,19,23,24,37,38,39,40,41,43,51,52,53],[7,8,9,10,18,20,21,22,23,38,39,40,41,42,43,44,51,52],
    [7,8,9,11,12,18,19,22,23,38,39,42,44,45,46,47,50,51,52,54],[8,9,10,12,13,14,15,16,17,18,19,20,21,22,23,39,40,41,45,46,47,49,50],
    [9,10,11,12,13,14,15,16,17,18,19,20,22,23,24,39,40,45,46,47,48,49,52],
    [13,14,15,16,18,19,20,22,23,39,40,41,47,48,50,51,52,53,54,78,79,80],
    [13,14,19,21,22,23,38,39,40,48,52,53,54,67,77,78,79],[13,14,22,24,38,39,40,54,68,74,75,77,78,79,80],
    [12,13,22,23,38,39,40,52,53,54,67,68,69,70,71,72,73,74,75,76,77,78,80],[23,24,25,38,39,40,53,54,68,69,71,72,73,74,75,76,77,81],
    [22,23,24,25,38,39,52,68,69,70,71,72,73,74,75,76,82],[13,20,22,24,25,26,36,37,38,39,52],
    [12,13,14,20,21,22,25,26,35,36,37,39,53],[13,14,15,19,20,22,24,25,26,28,33,34,35,36,38,39],
    [13,18,19,20,21,24,25,26,28,29,30,31,32,33,34,36,37,52],[15,17,18,19,20,28,29,30,31,32,34,35,36,39,52,53],
    [14,15,17,23,25,29,31,32,34,36,41,42,51,52],[15,16,17,18,19,25,30,32,35,37,41,42,43,51,52],
    [15,16,17,18,23,24,37,42,44,50,51],[15,17,24,30,31,36,37,44,45,46,48,51,52],
    [15,16,22,23,31,35,37,45,48,50,51],[30,31,32,37,38,46,47,49,50],[21,23,29,30,31,36],
    [21,22,31,32,37,38,39],[19,20,21,22,31,38],[19,20,21,22,30,32,39],
    [17,18,19,20,29,30,31,40],[30,31],[29,30,31,41],[31,41,42],
    [30,31],[19,20,31,42],[20,28,29,30,42],[19,21,22,30],[22,29,30],
    [20,22,28,29],[21,22,23],[21,23,24,27,30,31],[21,22,23,24,26,27,28,29,30,37],
    [22,23,24,26,27,28,29,30,31,32,35,36,37,38,39],[23,24,29,33,34,35,36,37],
    [24,25,28,29,30,31,34,36],[24,27,29,31,32,33,34],[27,29],[28],[29,30],
    [28,29,30],[29,30,31],[29,30],[29,30,31],[29,30],[30],[29],[30,31],
    [29,30,31],[30,32],[31],[30,31]
  ]
  const original=new Set(oldRows.flatMap((cols,index)=>cols.map(col=>(index+21)*100+col)))
  const legal=new Set(original)
  const xy=id=>[id%100*37+(Math.floor(id/100)%2)*18,Math.floor(id/100)*19]
  for(let row=13;row<89;row++)for(let col=1;col<87;col++){
    const id=row*100+col,[x,y]=xy(id)
    const bank=x<2010?townBank:riverBank
    const south=y>=1490&&y<=1660&&x>=1080&&x<=1180
    if(south||[-17,17].every(dx=>[-8,8].every(dy=>inBank(x+dx,y+dy,bank))))legal.add(id)
  }

  // Reuse the market's stepped upper face, chipped edges and warm stone
  // palette. Seeding per cell means stroke direction never changes the art.
  let layer,ctx,stones=new Set(original)
  const top=220
  function draw(id){
    if(!ctx)return
    const [x,y]=xy(id)
    ctx.clearRect(x-18,y-8,37,19)
    if(!stones.has(id))return
    let seed=Math.imul(id,2654435761)>>>0
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const pick=list=>list[Math.floor(random()*list.length)]
    const w=pick([22,26,30,32,34,34]),h=pick([12,14,14,16])
    const face=pick(['#bf9b78','#cba87f','#bea07e','#c4a17d','#d0ae86','#b99777'])
    const left=x+pick([-1,0,1])-w/2,edge=y-h/2
    const corner=pick([2,4,6]),end=pick([2,4,6])
    const dot=(u,v,a,b,ink)=>{ctx.fillStyle=ink;ctx.fillRect(Math.round(u),Math.round(v),a,b)}
    for(let j=0;j<h;j+=2){
      const a=Math.max(0,corner-j,j-h+6),b=Math.max(0,end-j,j-h+corner)
      dot(left+a,edge+j+2,w-a-b,3,'#a07153')
      dot(left+a,edge+j,w-a-b,2,face)
      if(!j)dot(left+a,edge+j,w-a-b,2,'#f6d69774')
      else if(a>0||j<h/2)dot(left+a,edge+j,2,2,'#e9c99399')
      if(j>=h-2)dot(left+a,edge+j,w-a-b,2,'#a87d5d8a')
    }
    for(let i=0;i<4;i++){
      dot(left+5+random()*(w-11),edge+3+random()*(h-7),pick([2,4,6]),2,pick(['#99795a5e','#fff4b330']))
    }
    if(random()<.14){
      dot(x+3,edge,4,3,'#9b7458')
      dot(x+1,edge+3,3,2,'#ac8463')
      dot(x-1,edge+5,2,2,'#ac8463')
    }
    const shadow=Math.max(0,(y-1447)/720,(280-x)/550,(x-2925)/945)
    if(shadow){
      ctx.globalCompositeOperation='source-atop'
      dot(x-18,y-8,37,19,'rgba(18,36,61,'+shadow+')')
      ctx.globalCompositeOperation='source-over'
    }
  }
  function prepare(){
    if(layer)return
    layer=makeCanvas(3240,1490)
    ctx=layer.getContext('2d')
    ctx.translate(0,-top)
    stones.forEach(draw)
  }
  function paint(c){
    if(!layer)prepare()
    c.drawImage(layer,0,top)
  }
  function stroke(from,to,radius,tool){
    if(!Array.isArray(from)||!Array.isArray(to)||from.length!==2||to.length!==2||
       !['pave','erase'].includes(tool)||!Number.isFinite(radius)||radius<=0||
       ![...from,...to].every(Number.isFinite))return false
    const dx=to[0]-from[0],dy=(to[1]-from[1])/.6,dist2=dx*dx+dy*dy
    const set=tool==='pave'
    let changed=false
    const update=id=>{
      if(stones.has(id)===set)return
      if(set)stones.add(id)
      else stones.delete(id)
      draw(id)
      changed=true
    }
    // The fine brush picks the closest slab, even between staggered rows.
    // Sample each crossed cell during fast mouse and touch movements.
    if(radius<=18){
      const n=Math.max(1,Math.min(1024,Math.ceil(Math.sqrt(dist2)/7)))
      for(let i=0;i<=n;i++){
        const a=from[0]+dx*i/n,b=from[1]+dy*.6*i/n
        let nearest=0,best=Infinity
        for(let row=Math.floor(b/19);row<=Math.floor(b/19)+1;row++){
          const col=Math.round((a-(row%2)*18)/37)
          if(row<0||row>89||col<0||col>86)continue
          const id=row*100+col,[x,y]=xy(id),d=(a-x)**2+((b-y)/.6)**2
          if(d<best){best=d;nearest=id}
        }
        if(best<=23**2&&legal.has(nearest))update(nearest)
      }
    }else{
      for(const id of legal){
        const [x,y]=xy(id),u=x-from[0],v=(y-from[1])/.6
        const t=Math.max(0,Math.min(1,(u*dx+v*dy)/(dist2||1)))
        if((u-t*dx)**2+(v-t*dy)**2<=radius*radius)update(id)
      }
    }
    return changed
  }
  // Save only the symmetric difference from the original lanes, or a
  // zero marker and a sparse list if starting from bare earth was cheaper.
  function pack(){
    const changes=[]
    for(const id of original)if(!stones.has(id))changes.push(id)
    for(const id of stones)if(!original.has(id))changes.push(id)
    const ids=changes.length>stones.size+1?[0,...stones]:changes
    return ids.sort((a,b)=>a-b)
  }
  function parse(data){
    if(!Array.isArray(data)||data.length>legal.size+1||
       new Set(data).size!==data.length||[...data].some((v,i)=>!(legal.has(v)||(v===0&&i===0))))
      throw Error('石板路数据无效，请使用广场导出的布局')
    return [...data]
  }
  function apply(data){
    const ids=parse(data),prev=stones
    stones=new Set(ids[0]===0?[]:original)
    for(const id of ids)if(id){
      if(stones.has(id))stones.delete(id)
      else stones.add(id)
    }
    for(const id of prev)if(!stones.has(id))draw(id)
    for(const id of stones)if(!prev.has(id))draw(id)
  }
  return {prepare:()=>{},paint:c=>paintMarketLanes(c,stones),stroke,pack,parse,apply,count:()=>stones.size}
})()
function preparePaving(){plazaPaving.prepare()}
function paintPaving(c){plazaPaving.paint(c)}
function strokePaving(from,to,radius,tool){return plazaPaving.stroke(from,to,radius,tool)}
function resetPaving(clear=false){plazaPaving.apply(clear?[0]:[])}
function packPaving(){return plazaPaving.pack()}
function parsePaving(data){return plazaPaving.parse(data)}
function applyPaving(data){plazaPaving.apply(data)}

// Independent world-space objects. The forest beyond the editable bank and
// the river remain part of the landscape. Anchors are at each object's feet.
const props={
  pool:['许愿池',237,128],lamp:['路灯',16,9],bench:['长椅',66,15],
  fence:['栅栏',33,7],tree:['青榉',27,15],oak:['大橡树',31,17],
  shrub:['灌木丛',33,15],berry:['浆果丛',23,12],flowers:['小雏菊',0,0],
  rock:['苔石',22,12],board:['公告栏',60,17],bin:['回收箱',34,18],sign:['路标',13,8]
}
const sceneryCodes=Object.keys(props),singletons=['pool','board','bin','sign']
const maxProps=180
function feature(kind,x,y,face=0){return {kind,x,y,face,name:props[kind][0]}}
const scenery=[
  ['pool',1156,680],['board',467,603],['bin',1510,854],['sign',198,529],
  ['bench',943,324],['bench',1147,324],['lamp',840,310,1],['lamp',1250,310],
  ['lamp',1554,834,1],...Array.from({length:6},(_,i)=>['fence',875+68*i,266]),
  ['fence',308,720,1],['fence',360,746,1],
  ['tree',722,248],['oak',174,400],['tree',1852,1288,1],
  ['shrub',305,543],['shrub',568,592,1],['shrub',556,1200],
  ['berry',1610,751],['berry',434,890],['berry',515,1180],
  ['berry',1520,1340],['berry',1610,1268],['berry',1287,298],
  ['rock',795,301],['rock',1045,300],['rock',1304,327],['rock',1380,469],
  ['rock',1589,1091],['rock',1898,526],['rock',1910,600],['rock',615,426],
  ['rock',375,1138],['flowers',398,591],['flowers',516,608]
].map(row=>feature(...row))
function readScenery(rows){
  if(!Array.isArray(rows)||rows.length>maxProps)invalidPlan()
  const list=rows.map(p=>{
    if(!p||!sceneryCodes.includes(p.kind)||![p.x,p.y,p.face].every(Number.isSafeInteger)||
      p.x<0||p.x>3470||p.y<0||p.y>1707||p.face<0||p.face>(p.kind==='fence'?2:p.kind==='pool'?0:1))invalidPlan()
    return feature(p.kind,p.x,p.y,p.face)
  })
  if(singletons.some(k=>list.filter(s=>s.kind===k).length!==1))invalidPlan()
  return list
}
// Sloping rails retain upright posts and a narrow row of overlapping
// footprints. Neighbouring sections share their endpoint, not a wide box.
const fenceStep=s=>[[68,0],[52,26],[52,-26]][s.face]
function obstaclesFor(s){
  const [name,w,h]=props[s.kind]
  if(!w)return []
  if(s.kind!=='fence')return [[s.x,s.y,w,h,name]]
  const [dx,dy]=fenceStep(s)
  return [-2,-1,0,1,2].map(k=>[s.x+dx*k/5,s.y+dy*k/5,9,6,name])
}
function syncObstacles(){
  townObstacles.length=0
  for(const s of scenery)townObstacles.push(...obstaclesFor(s))
  navigationMasks.delete(sites)
}
function featureIssue(s,others=scenery){
  const bank=plazaLots[s.x>2250?1:0]
  const tests=obstaclesFor(s)
  if(!tests.length)tests.push([s.x,s.y,3,2,s.name])
  for(const [x,y,w,h] of tests){
    for(let i=0;i<12;i++){
      const a=Math.PI*i/6
      if(!inBank(x+w*Math.cos(a),y+h*Math.sin(a),bank))return '请将'+s.name+'放在虚线内的陆地上'
    }
    if(Math.hypot((x-plazaEntry[0])/(w+22),(y-plazaEntry[1])/(h+12))<1)return '请留出广场落脚点'
    if(s.kind==='flowers')continue
    for(const site of sites){
      if(lotTouches(lotFootprint(site).corners,[x,y,w,h]))return '请避开'+site.name
      const [u,v]=street(site,site.dx,site.dz)
      if(Math.hypot((x-u)/(w+4),(y-v)/(h+2))<1)return '请留出'+site.name+'的入口'
    }
    for(const p of others)if(p!==s){
      if(p.kind==='fence'&&s.kind==='fence'){
        if(Math.hypot(p.x-s.x,(p.y-s.y)*2)<34)return '请避开另一段栅栏'
        continue
      }
      for(const [a,b,r,t] of obstaclesFor(p)){
        if(Math.hypot((x-a)/(w+r),(y-b)/(h+t))<.94)return '请避开'+p.name
      }
    }
  }
  return ''
}
function sceneryIssue(){
  for(const s of scenery){
    const msg=featureIssue(s)
    if(msg)return s.name+' · '+msg
  }
  return ''
}
function snapFeature(s,x,y){
  if(s.kind==='fence'){
    const [u,v]=fenceStep(s)
    for(const p of scenery)if(p!==s&&p.kind==='fence'){
      const [a,b]=fenceStep(p)
      for(const i of [-.5,.5])for(const j of [-.5,.5]){
        const cx=p.x+a*i+u*j,cy=p.y+b*i+v*j
        if(Math.abs(cx-p.x)>12&&Math.hypot(cx-x,(cy-y)*2)<26)return [cx,cy]
      }
    }
  }
  return [x,y]
}
const artCache=new Map()
function featureArt(s){
  const key=s.kind+s.face
  if(artCache.has(key))return artCache.get(key)
  let canvas,ox,oy
  if(s.kind==='pool'){
    canvas=makeCanvas(560,432);ox=280;oy=266
    const c=canvas.getContext('2d')
    c.translate(-876,-414);pool.paint(c,0,'sprout')
  }else{
    const [sx,sy,w,h,u,v]=sceneryAtlas[s.kind]
    const slope=s.kind==='fence'&&s.face
    canvas=makeCanvas(w,h+(slope?32:0))
    const c=canvas.getContext('2d');c.imageSmoothingEnabled=false
    ox=u;oy=v
    if(slope){
      oy+=16
      const [dx,dy]=fenceStep(s)
      for(let x=0;x<w;x++){
        const col=x-u,n=Math.max(-34,Math.min(34,col))
        c.drawImage(textures.scenery,sx+x,sy,1,h,u+Math.round(n*dx/68)+col-n,16+Math.round(n*dy/68),1,h)
      }
    }else{
      if(s.face){ox=w-u;c.translate(w,0);c.scale(-1,1)}
      c.drawImage(textures.scenery,sx,sy,w,h,0,0,w,h)
    }
  }
  const {width:w,height:h}=canvas
  if(['tree','oak','shrub','berry','flowers'].includes(s.kind))canvas=marketPigment(canvas,true)
  const result={canvas,ox,oy,w,h,alpha:canvas.getContext('2d').getImageData(0,0,w,h).data}
  artCache.set(key,result)
  return result
}
function onFeature(s,x,y){
  const {ox,oy,w,h,alpha}=featureArt(s)
  const i=Math.floor(x-s.x+ox),j=Math.floor(y-s.y+oy)
  return i>=0&&i<w&&j>=0&&j<h&&alpha[(j*w+i)*4+3]>68
}
function featurePaint(c,s,time){
  if(s.kind==='pool'){
    c.save();c.translate(s.x-1156,s.y-680);pool.paint(c,time,'sprout');c.restore()
  }else{
    const {canvas,ox,oy}=featureArt(s)
    c.drawImage(canvas,s.x-ox,s.y-oy)
  }
}
function markFeature(c,s,invalid){
  c.save()
  const k=c.getTransform().a
  const {ox,oy,w,h}=featureArt(s)
  c.lineWidth=2/k;c.strokeStyle=invalid?'#ff876d':'#ffe49b'
  for(const x of [-1,1])for(const y of [-1,1]){
    const a=s.x-ox+(x>0?w:0)+x*3/k,b=s.y-oy+(y>0?h:0)+y*3/k
    c.beginPath();c.moveTo(a-x*9/k,b);c.lineTo(a,b);c.lineTo(a,b-y*9/k);c.stroke()
  }
  c.restore()
}
syncObstacles()

// The pointer manipulates the rendered scene. Only a completed gesture is
// recorded in history, regardless of how many frames the slider or pen drew.
function tab(name){
  edit.tab=name
  el('catalog').hidden=name!=='lot'
  el('propList').hidden=name!=='prop'
  el('roadTools').hidden=name!=='road'
  for(const b of el('paletteTabs').children)b.classList.toggle('on',b.dataset.tab===name)
  el('drawer').querySelector('b').textContent={lot:'选取建筑',prop:'布置景物',road:'石板路'}[name]
  el('drawer').querySelector('small').textContent=name==='lot'?sites.length:name==='prop'?scenery.length:''
}
function endTool(){
  edit.stamp=null;edit.brush='';edit.cursor=null
  display.style.cursor=''
}
function selectMode(){
  endTool()
  if(edit.tab==='road')tab('lot')
  chooseLot(null)
}
function selectBrush(tool,close=true){
  endTool();edit.selected=null;edit.brush=tool;tab('road')
  display.style.cursor='crosshair'
  if(close)document.body.classList.remove('open')
  updatePlanPanel()
}
function stamp(s){
  endTool();edit.selected=null;edit.stamp=feature(s.kind,s.x,s.y,s.face)
  tab('prop');document.body.classList.remove('open')
  display.style.cursor='crosshair'
  display.focus({preventScroll:true});updatePlanPanel()
}
function dropFeature(x,y){
  if(scenery.length>=maxProps)return notify('场景已满，请先移除一些景物')
  const p=feature(edit.stamp.kind,0,0,edit.stamp.face)
  positionFeature(p,x,y,edit.snap)
  const msg=featureIssue(p)
  if(msg)return notify(msg)
  const prev=packPlan()
  scenery.push(p);syncObstacles();invalidatePlaza()
  if(p.kind!=='fence'&&p.kind!=='flowers')chooseLot(p)
  stageChange(prev)
}
function positionFeature(s,x,y,snap){
  const a=snap?20:1,b=snap?10:1
  ;[s.x,s.y]=snapFeature(s,Math.round(x/a)*a,Math.round(y/b)*b)
}
function eraseFeature(){
  const s=edit.selected
  if(!s?.kind||singletons.includes(s.kind)||edit.drag)return
  const old=packPlan()
  scenery.splice(scenery.indexOf(s),1);syncObstacles();invalidatePlaza()
  chooseLot(null);stageChange(old)
}
function flipFeature(){
  const s=edit.stamp||edit.selected
  if(!s?.kind||s.kind==='pool'||edit.drag)return
  const old=packPlan()
  s.face=(s.face+1)%(s.kind==='fence'?3:2)
  if(!edit.stamp){syncObstacles();invalidatePlaza()}
  stageChange(old)
}
function paintCursor(c,t){
  if(!edit.cursor)return
  const [x,y]=edit.cursor
  if(edit.brush){
    c.save();c.lineWidth=1.6/c.getTransform().a
    c.beginPath();c.ellipse(x,y,edit.radius,edit.radius*.6,0,0,Math.PI*2)
    c.strokeStyle=edit.brush==='erase'?'#ff9078':'#ffe5a2'
    c.fillStyle=c.strokeStyle+'42';c.fill();c.stroke();c.restore()
  }else if(edit.stamp){
    const p=edit.stamp
    positionFeature(p,x,y,edit.snap)
    const blocked=featureIssue(p)
    c.save();c.globalAlpha=blocked?.45:.86;featurePaint(c,p,t);c.restore()
    markFeature(c,p,blocked)
  }
}
function renderTools(){
  const s=edit.stamp||edit.selected,isProp=!!s?.kind
  const lot=s&&!isProp
  el('turnControl').hidden=isProp||!!edit.brush
  el('brushControl').hidden=!edit.brush
  el('propControl').hidden=!isProp
  el('selectMode').classList.toggle('on',!edit.stamp&&!edit.brush)
  el('snap').hidden=!!edit.brush
  el('copyProp').hidden=el('removeProp').hidden=!!edit.stamp||singletons.includes(s?.kind)
  el('mirrorProp').hidden=s?.kind==='pool'
  el('mirrorProp').textContent=s?.kind==='fence'?'转向':'翻转'
  for(const b of el('propList').children){
    const kind=b.dataset.kind
    b.classList.toggle('on',kind===s?.kind)
    const n=scenery.filter(p=>p.kind===kind).length
    b.querySelector('small').textContent=singletons.includes(kind)?'定位':'＋ '+n
  }
  if(edit.tab==='prop')el('drawer').querySelector('small').textContent=scenery.length
  for(const b of document.querySelectorAll('[data-tool]'))b.classList.toggle('on',edit.brush===b.dataset.tool)
  for(const b of document.querySelectorAll('[data-size]'))b.classList.toggle('on',edit.radius===+b.dataset.size)
  el('brushSize').textContent=({18:'单块',45:'中笔',78:'宽笔'})[edit.radius]
  el('angleRange').disabled=el('bearing').disabled=el('rotateLeft').disabled=el('rotateRight').disabled=!lot
  const value=lot?degrees(s):0
  el('heading').textContent=lot?planHeading(s):''
  if(!edit.sliding)el('angleRange').value=value
  if(document.activeElement!==el('bearing'))el('bearing').value=lot?value:''
}
function bindPalette(){
  for(const b of el('paletteTabs').children)b.onclick=()=>{
    endTool();edit.selected=null;tab(b.dataset.tab)
    if(edit.tab==='road')selectBrush('pave',false)
    updatePlanPanel()
  }
  for(const kind of sceneryCodes){
    const single=singletons.includes(kind)
    const p=feature(kind,0,0),art=featureArt(p)
    const b=document.createElement('button'),thumb=makeCanvas(136,120)
    const k=Math.min(2,129/art.w,115/art.h)
    thumb.getContext('2d').drawImage(art.canvas,68-art.w*k/2,60-art.h*k/2,art.w*k,art.h*k)
    b.dataset.kind=kind;b.append(thumb,p.name,document.createElement('small'))
    b.title=single?'选中并移动'+p.name:'新增'+p.name
    b.setAttribute('aria-label',b.title)
    b.onclick=()=>single?chooseLot(scenery.find(q=>q.kind===kind),true):stamp(p)
    el('propList').append(b)
  }
  el('selectMode').onclick=selectMode
  el('removeProp').onclick=eraseFeature
  el('mirrorProp').onclick=flipFeature
  el('copyProp').onclick=()=>stamp(edit.selected)
  const demo=makeCanvas(156,70),dc=demo.getContext('2d')
  dc.fillStyle='#b48157';dc.fillRect(0,0,156,70);dc.translate(-1074,-456);paintPaving(dc)
  document.querySelector('.slabDemo').append(demo)
  for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>selectBrush(b.dataset.tool)
  for(const b of document.querySelectorAll('[data-size]'))b.onclick=()=>{
    edit.radius=+b.dataset.size;selectBrush(edit.brush||'pave')
  }
  el('brushSize').onclick=()=>{edit.radius=({18:45,45:78,78:18})[edit.radius];renderTools()}
  for(const id of ['bare','original'])el(id).onclick=()=>{
    const old=packPlan()
    resetPaving(id==='bare');stageChange(old)
    document.body.classList.remove('open')
    notify(id==='bare'?'石板路已清空，可撤销':'已还原原路，可撤销')
  }
  const slider=el('angleRange'),input=el('bearing')
  slider.oninput=()=>{
    if(!edit.sliding)edit.sliding=packPlan()
    edit.pending=+slider.value
    if(!edit.raf)edit.raf=requestAnimationFrame(flushAngle)
  }
  slider.onchange=slider.onblur=slider.onpointercancel=finishAngle
  input.onchange=()=>{
    if(!edit.selected||edit.selected.kind)return
    if(input.value!==''&&Number.isFinite(+input.value)){
      const prev=packPlan()
      applyAngle(Math.round(+input.value));stageChange(prev)
    }
    input.value=degrees(edit.selected)
  }
  input.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();input.blur();display.focus()}
    if(e.key==='Escape'){input.value=degrees(edit.selected);input.blur();display.focus()}
    e.stopPropagation()
  }
}
function applyAngle(value){
  const s=edit.selected
  if(!s||s.kind||edit.drag)return
  s.turn=((value%360+360)%360)/90
  invalidatePlaza();ensureLot(s);updatePlanPanel()
}
function flushAngle(){
  if(edit.raf)cancelAnimationFrame(edit.raf)
  edit.raf=0
  if(edit.pending!=null){const a=edit.pending;edit.pending=null;applyAngle(a)}
}
function finishAngle(){
  if(!edit.sliding)return
  flushAngle()
  const prev=edit.sliding;edit.sliding=null
  stageChange(prev)
}

// Studio layouts contain only model positions, bearings, scenery and paving.
const planKey='blockshire.studio.plaza.005.1'
const planFileName='BlockShire-Plaza-Layout.json'
// Keep the original baseline for pre-publication drafts and v1 migrations.
// The published roads are themselves differences from that baseline.
const initialPlan=packPlan()
let publishedPlan=initialPlan
const edit={active:false,selected:null,tab:"lot",stamp:null,brush:"",radius:45,space:false,cursor:null,base:null,past:[],future:[],drag:null,snap:false,problem:'',warning:'',camera:null}
function samePlan(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function invalidatePlaza(){
  facades.sort((a,b)=>a.y-b.y||a.index-b.index)
  navigationMasks.delete(sites)
  walkLayer=null
}
// A v1 draft saved just the ten buildings. Keep its coordinates and rotate
// in the same direction, adding only props that fit around the old lots.
function installPlan(doc){
  const rows=parsePlan(doc)
  const objects=readScenery(doc.version===1?initialPlan.scenery:doc.scenery)
  const roads=parsePaving(doc.version===1?[]:doc.paving)
  rows.forEach((p,i)=>Object.assign(sites[i],p))
  if(doc.version===1){
    // Previously solid landmarks were part of the old placement checks.
    // Do not let newly solid trees invalidate the user's old street.
    for(let i=objects.length-1;i>=0;i--){
      const s=objects[i]
      if(!featureIssue(s,objects))continue
      if(!singletons.includes(s.kind))objects.splice(i,1)
      else{
        const x=s.x,y=s.y
        search:for(let r=12;r<=300;r+=12)for(let j=0;j<16;j++){
          s.x=x+Math.round(r*Math.cos(j*Math.PI/8));s.y=y+Math.round(r*.5*Math.sin(j*Math.PI/8))
          if(!featureIssue(s,objects))break search
        }
      }
    }
  }
  const idx=scenery.indexOf(edit.selected)
  const kind=edit.selected?.kind
  scenery.splice(0,scenery.length,...objects)
  if(kind)edit.selected=scenery[idx]?.kind===kind?scenery[idx]:null
  applyPaving(roads);syncObstacles();invalidatePlaza()
}
function checkPlan(){return sceneryIssue()||layoutIssue()}
async function loadPublishedPlan(){
  try{
    const response=await fetch(planFileName+'?v=published2')
    if(!response.ok)throw Error()
    const doc=await response.json()
    if(doc.version!==2)invalidPlan()
    installPlan(doc)
    if(checkPlan())throw Error()
    publishedPlan=packPlan()
  }catch{
    publishedPlan=initialPlan
    installPlan(initialPlan)
    edit.warning='未能载入广场定稿，请刷新重试'
  }
}
function loadPlan(preview=false){
  if(preview)return installPlan(publishedPlan)
  try{
    const saved=localStorage.getItem(planKey)
    if(!saved)return installPlan(publishedPlan)
    installPlan(JSON.parse(saved))
    // Compare normalized rows so an untouched v1 or v2 save follows the
    // new default, while even a single changed tile remains a local draft.
    if(samePlan(packPlan(),initialPlan))return installPlan(publishedPlan)
    if(checkPlan())throw Error()
  }catch{
    installPlan(publishedPlan)
    edit.warning='未能读取本机布局，暂用默认位置'
  }
}
function ensureLot(s){
  let v=lots.get(s)
  if(!v||v.turn!==cameraTurn(s)){
    v=renderSite(s,'outside',cameraTurn(s),{world:true})
    // Only the raster and its depth map are needed for picking in the plaza.
    delete v.img;delete v.idmap
    finishMarketLot(v,s)
    lots.set(s,v)
    const thumb=el('catalog').querySelector('[data-id="'+s.id+'"] canvas')
    if(thumb){
      const k=Math.min(118/v.w,114/v.h),c=thumb.getContext('2d')
      c.clearRect(0,0,124,120)
      c.drawImage(v.canvas,62-v.w*k/2,60-v.h*k/2,v.w*k,v.h*k)
    }
  }
  v.left=s.x-v.ox;v.top=s.y-v.oy
  return v
}
function applyPlan(doc){
  installPlan(doc)
  sites.forEach(ensureLot)
}
function stageChange(previous){
  if(!samePlan(packPlan(),previous)){
    edit.past.push(previous);edit.future=[]
    if(edit.past.length>120)edit.past.shift()
  }
  updatePlanPanel()
}
function planUndo(redo=false){
  if(edit.drag)return
  const source=redo?edit.future:edit.past
  if(!source.length)return
  ;(redo?edit.past:edit.future).push(packPlan())
  applyPlan(source.pop())
  updatePlanPanel()
}
function updatePlanPanel(){
  const s=edit.selected
  for(const b of el('catalog').children)b.classList.toggle('on',b.dataset.id===s?.id)
  el('undoPlan').disabled=!edit.past.length;el('redoPlan').disabled=!edit.future.length
  el('snap').setAttribute('aria-pressed',String(edit.snap))
  renderTools()
  el('lotName').textContent=s?s.name:edit.stamp?'新增'+edit.stamp.name:edit.brush==='pave'?'铺石板':edit.brush?'擦除石板':'布置广场'
  el('position').textContent=s?'X '+s.x+'　Y '+s.y:edit.brush?'拖动绘制':'本机草稿'
  edit.problem=s?(s.kind?featureIssue(s):placementIssue(s)):''
  const msg=el('guidance')
  msg.classList.toggle('warn',!!edit.problem)
  msg.textContent=edit.problem||(edit.stamp?'点地面放置，点「选取」结束。':edit.brush?'按住拖动，点「选取」结束。按住空格可平移。':
    s?.kind?'拖动或点空地移动。按 Esc 取消选中。':s?'拖动摆放，滑杆或输入角度旋转。箭头指向入口。':
    '拖动建筑或景物，左侧切换铺路。布局仅在本浏览器保存。')
}
function chooseLot(s,focus=false){
  endTool()
  edit.selected=s
  if(s)tab(s.kind?'prop':'lot')
  document.body.classList.remove('open')
  if(s&&focus&&cam.zoom>1){
    const v=lots.get(s)
    cam.anchor=[s.x,v?v.top+v.h*.57:s.y];cam.panX=cam.panY=0
    reposition()
  }
  updatePlanPanel()
  display.focus({preventScroll:true})
}
function startPlan(shared=null){
  if(!ui.ready||edit.active)return
  const selected=ui.site
  if(!mapMode())returnStreet()
  cancelWalk();drag=null;ui.hover=null
  edit.base=packPlan()
  edit.past=[];edit.future=[];edit.active=true
  edit.camera={...cam,follow:optState.follow}
  if(optState.follow)overview()
  document.body.classList.add('arranging')
  for(const id of ['placebar','placefoot','cancelPlan','storePlan'])el(id).hidden=false
  el('status').hidden=true
  el('paletteTabs').hidden=false;el('gallery').textContent='布置工具'
  tab('lot');edit.space=false
  el('bar').scrollLeft=0
  display.setAttribute('aria-label','布置广场，拖动建筑与景物、铺石板路，R 旋转，方向键移动')
  if(shared){
    importPlan(shared)
    notify('已打开分享布局，保存后才会替换本机布局')
  }else{
    if(ui.published)notify('正在布置定稿，点「保存布局」才会替换本机布局',4000)
    saveHash('arrange')
  }
  chooseLot(selected)
  resize()
  if(overhead()){
    cam.zoom=2.45;cam.anchor=[1110,810];reposition()
  }
}
function previewSavedLayout(){
  if(!ui.ready||edit.drag)return false
  finishAngle()
  try{
    const saved=localStorage.getItem(planKey)
    if(saved&&samePlan(JSON.parse(saved),packPlan()))return true
  }catch{}
  if(!edit.active)startPlan()
  notify('请先点右上角「保存布局」，再试玩当前布局。',4100)
  return false
}
function finishPlan(keep){
  if(!edit.active||edit.drag)return
  finishAngle()
  if(keep){
    const issue=checkPlan()
    if(issue){notify(issue,4000);return}
    try{localStorage.setItem(planKey,JSON.stringify(packPlan()))}
    catch{notify('浏览器无法保存，请先导出布局文件',4200);return}
    ui.published=false
  }else applyPlan(edit.base)
  if(!walkable(...hero.pos)||norm(route(plazaEntry,hero.pos).at(-1)||plazaEntry,hero.pos)>1)hero.pos=[...plazaEntry]
  edit.active=false;edit.selected=null;endTool();tab('lot')
  el('paletteTabs').hidden=true;el('gallery').textContent='建筑目录'
  document.body.classList.remove('arranging','open')
  for(const id of ['placebar','placefoot','cancelPlan','storePlan'])el(id).hidden=true
  el('drawer').querySelector('b').textContent='建筑档案'
  display.setAttribute('aria-label','点击广场行走，点击建筑前往。方向键移动，E 互动，Esc 回到广场。')
  const {follow,...previous}=edit.camera
  optState.follow=follow;Object.assign(cam,previous)
  display.style.cursor=''
  pave();returnStreet()
  if(keep)notify('布局已保存到本机，可在广场走动检查')
}
function shiftLot(s,x,y,snap){
  if(s.kind){
    positionFeature(s,x,y,snap);syncObstacles()
  }else{
    const dx=snap?20:1,dy=snap?10:1
    s.x=clamp(Math.round(x/dx)*dx,0,3470)
    s.y=clamp(Math.round(y/dy)*dy,0,1707)
    ensureLot(s)
  }
  invalidatePlaza();updatePlanPanel()
}
function turnLot(amount){
  if(edit.stamp||edit.selected?.kind)return flipFeature()
  if(!edit.selected||edit.drag)return
  const old=packPlan()
  applyAngle(degrees(edit.selected)+amount*15);stageChange(old)
}
function planDown(e){
  if(edit.drag||e.button>1)return
  finishAngle()
  el('status').hidden=true
  const [x,y]=coords(e),pan=edit.space||e.button===1
  const s=pan||edit.brush||edit.stamp?null:pickObject(x,y)
  display.setPointerCapture(e.pointerId)
  if(s)chooseLot(s)
  display.focus({preventScroll:true})
  edit.drag={pointer:e.pointerId,s,x,y,pan,startX:e.clientX,startY:e.clientY,
    ox:s?.x,oy:s?.y,panX:cam.panX,panY:cam.panY,moving:false,before:packPlan()}
  if(!pan&&edit.brush){
    edit.drag.last=[x,y];edit.cursor=[x,y]
    strokePaving([x,y],[x,y],edit.radius,edit.brush)
  }
}
function planMove(e){
  const d=edit.drag
  edit.cursor=coords(e)
  if(!d){
    if(e.pointerType!=='touch')display.style.cursor=edit.space?'grab':edit.stamp||edit.brush?'crosshair':pickObject(...edit.cursor)?'grab':edit.selected?'crosshair':'grab'
    return
  }
  if(d.pointer!==e.pointerId)return
  if(d.last){
    strokePaving(d.last,edit.cursor,edit.radius,edit.brush);d.last=edit.cursor;return
  }
  const dx=e.clientX-d.startX,dy=e.clientY-d.startY
  if(!d.moving&&Math.hypot(dx,dy)<4)return
  d.moving=true
  if(!d.pan&&edit.stamp)return
  display.style.cursor='grabbing'
  if(d.s)shiftLot(d.s,d.ox+dx/cam.k,d.oy+dy/cam.k,edit.snap&&!e.shiftKey)
  else{
    cam.panX=d.panX-dx/cam.k;cam.panY=d.panY-dy/cam.k
    reposition()
    cam.panX=cam.x-(cam.anchor?.[0]??1685);cam.panY=cam.y-(cam.anchor?.[1]??747)
  }
}
function planUp(e,abort=false){
  const d=edit.drag
  if(!d||d.pointer!==e.pointerId)return
  if(!abort)planMove(e)
  edit.drag=null;display.style.cursor=''
  if(abort){
    applyPlan(d.before);cam.panX=d.panX;cam.panY=d.panY;updatePlanPanel()
    return
  }
  if(d.pan)return
  if(edit.stamp){dropFeature(...edit.cursor);edit.cursor=null;return}
  if(!edit.brush&&!d.s&&!d.moving&&edit.selected&&d.x>=0&&d.y>=0&&d.x<=3470&&d.y<=1707)
    shiftLot(edit.selected,d.x,d.y,edit.snap&&!e.shiftKey)
  stageChange(d.before)
}
function planKeyDown(e){
  const k=e.key.toLowerCase()
  if(edit.drag)return
  if(e.target?.type==='range'&&k.startsWith('arrow'))return
  if(k===' '&&e.target===display){e.preventDefault();edit.space=true;return}
  if(k==='escape'){if(edit.stamp||edit.brush||edit.selected)selectMode();else finishPlan(false);return}
  if(k==='delete'||k==='backspace'){e.preventDefault();eraseFeature();return}
  if(e.ctrlKey||e.metaKey){
    if(['z','y','s'].includes(k)){
      e.preventDefault()
      if(k==='s')finishPlan(true)
      else planUndo(k==='y'||e.shiftKey)
    }
    return
  }
  if(k==='r'&&!e.repeat){e.preventDefault();turnLot(e.shiftKey?-1:1);return}
  const dirs={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}
  const dir=dirs[k],s=edit.selected
  if(dir&&s){
    e.preventDefault()
    const old=packPlan(),amount=e.shiftKey?1:edit.snap?20:6
    shiftLot(s,s.x+dir[0]*amount,s.y+dir[1]*(amount===1?1:amount/2),false)
    stageChange(old)
  }
}
function importPlan(doc){
  const previous=packPlan()
  try{
    installPlan(doc)
    const issue=checkPlan()
    if(issue)throw Error(issue)
  }catch(err){installPlan(previous);throw err}
  sites.forEach(ensureLot)
  endTool();tab(edit.selected?.kind?'prop':'lot');stageChange(previous)
}
function bindPlan(){
  bindPalette()
  el('original').onclick=()=>{
    const old=packPlan()
    applyPaving(parsePaving(publishedPlan.paving));stageChange(old)
    document.body.classList.remove('open')
    notify('已还原默认石板路，可撤销')
  }
  addEventListener('keyup',e=>{if(e.key===' ')edit.space=false})
  addEventListener('blur',()=>edit.space=false)
  display.addEventListener('contextmenu',e=>{if(edit.active){e.preventDefault();selectMode()}})
  el('arrange').disabled=false
  el('arrange').onclick=()=>{
    if(inEditor)return startPlan()
    location.assign(editorLayout(ui.published?new URL(shareURL()).hash:'#arrange'))
  }
  el('cancelPlan').onclick=()=>finishPlan(false)
  el('storePlan').onclick=()=>finishPlan(true)
  el('rotateLeft').onclick=()=>turnLot(-1)
  el('rotateRight').onclick=()=>turnLot(1)
  el('snap').onclick=()=>{edit.snap=!edit.snap;updatePlanPanel()}
  el('undoPlan').onclick=()=>planUndo()
  el('redoPlan').onclick=()=>planUndo(true)
  el('fitPlan').onclick=()=>overview()
  el('resetPlan').onclick=()=>{
    const old=packPlan();applyPlan(publishedPlan);selectMode();stageChange(old)
    notify('已恢复默认布局，可撤销')
  }
  el('readPlan').onclick=()=>el('planFile').click()
  el('planFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    try{
      if(file.size>120000)throw Error('请选择广场导出的 JSON 文件')
      const data=await file.text()
      if(!edit.active)return
      importPlan(JSON.parse(data))
      notify('布局已导入，保存后在本机生效')
    }catch(err){notify(err instanceof SyntaxError?'无法读取这个 JSON 文件':err.message,4000)}
  }
  el('exportPlan').onclick=el('writePlan').onclick=()=>{
    finishAngle()
    const issue=checkPlan()
    if(issue)return notify(issue,4000)
    download(new Blob([JSON.stringify(packPlan(),null,2)],{type:'application/json'}),planFileName)
    notify('已请求下载 '+planFileName)
  }
  el('sharePlan').onclick=async()=>{
    const issue=checkPlan()
    if(issue)return notify(issue,4000)
    const url=inEditor?editorLayout(new URL(shareURL()).hash):shareURL()
    try{await navigator.clipboard.writeText(url);notify('已复制布局链接，打开链接即可查看')}
    catch{window.prompt('复制布局链接',url)}
  }
  display.addEventListener('lostpointercapture',e=>{if(edit.drag)planUp(e,true)})
  addEventListener('beforeunload',e=>{
    if(edit.active&&!samePlan(packPlan(),edit.base)){e.preventDefault();e.returnValue=''}
  })
}

// Use the same local x,z frame for the selection outline and the door; the
// frame stays in front of the roof even when the door is on the far side.
function drawLots(c){
  const k=c.getTransform().a
  c.save()
  c.lineWidth=1.5/k
  c.setLineDash([5/k,6/k])
  for(const bank of plazaLots){
    patch(c,bank,'#8aeaca0b')
    c.strokeStyle='#edffbd85';c.stroke()
  }
  c.setLineDash([])
  for(const s of facades){
    const on=edit.selected===s
    patch(c,lotFootprint(s).corners,on?(edit.problem?'#e658435b':'#fee79550'):'#153e4621')
    c.strokeStyle=on?'#ffe49d':'#dbf4c49a';c.stroke()
  }
  c.restore()
}
function highlightLot(c){
  const s=edit.selected
  if(!s)return
  if(s.kind)return markFeature(c,s,edit.problem)
  const k=c.getTransform().a,ink=edit.problem?'#ff917b':'#ffe09a'
  c.save()
  const corners=lotFootprint(s).corners
  c.lineWidth=3/k
  c.strokeStyle=ink
  for(let i=0;i<4;i++){
    const [x,y]=corners[i]
    c.beginPath()
    for(let j of [1,-1]){
      const [a,b]=corners[(i+j+4)%4]
      c.moveTo(x,y);c.lineTo(x+(a-x)*.22,y+(b-y)*.22)
    }
    c.stroke()
  }
  const [u,v]=street(s,s.dx,s.dz)
  const angle=Math.atan2(v-s.y,u-s.x)
  c.translate(u,v);c.rotate(angle);c.scale(1/k,1/k)
  c.lineWidth=2;c.strokeStyle='#292430'
  patch(c,[[14,0],[-9,-8],[-5,0],[-9,8]],ink);c.stroke()
  c.restore()
}

// Review mode is intentionally independent of wallet and transaction state.
const el=id=>document.getElementById(id)
const display=el('scene'),paint=display.getContext('2d',{alpha:false})
const ui={mode:'plaza',site:null,turn:0,v:null,hover:null,way:[],arrival:null,ready:false,published:false}
const cam={x:1685,y:747,k:1,zoom:1,panX:0,panY:0,anchor:null}
const indoorCam={wide:true,zoom:1,arrival:false,transition:null}
function setIndoorView(wide){
 indoorCam.arrival=false
 indoorCam.wide=wide
 indoorCam.transition=reduced?null:{start:performance.now(),k:cam.k,x:cam.x,y:cam.y}
 reposition();updateControls()
}
const keys=new Set()
const mapMode=()=>ui.mode==='plaza'
const isInside=()=>ui.mode==='ground'||ui.mode==='upper'
const roomView=()=>isInside()?ui.v:null
let noticeTimeout
function notify(t,delay=2400){
 clearTimeout(noticeTimeout);el('status').textContent=t;el('status').hidden=false
 noticeTimeout=setTimeout(()=>el('status').hidden=true,delay)
}
function cancelWalk(){
 ui.way=[];ui.arrival=null;hero.moving=false;keys.clear();ui.flight=null
}
function walkTo(point,arrive=null){
 cancelWalk()
 const room=roomView()
 ui.way=route(hero.pos,point,room)
 ui.arrival=arrive
 const last=ui.way.at(-1)||hero.pos
 if(arrive&&norm(last,point)>(room?9:32)){
   ui.arrival=null;notify('这里暂时走不到')
 }
 if(!ui.way.length)finishWalk()
}
function finishWalk(){
 const cb=ui.arrival
 ui.arrival=null;hero.moving=false
 if(cb)cb()
}
function step(dt){
 if(edit.active)return
 if(!mapMode()&&!isInside())return
 if(ui.flight){
   const f=ui.flight
   f.progress=Math.min(1,f.progress+dt*1.05)
   hero.step+=dt*12
   if(f.progress===1){
     ui.flight=null
     if(f.up)showSite(ui.site,'upper',ui.turn,true)
     else{hero.pos=roomPlan.bottom;hero.moving=false}
   }
   return
 }
 const v=roomView()
 const has=(a,b)=>+(keys.has(a)||keys.has(b))
 const dx=has('d','arrowright')-has('a','arrowleft'),dy=has('s','arrowdown')-has('w','arrowup')
 const speed=v?39:320,remain=speed*dt,prev=hero.pos
 if(dx||dy){
   ui.way=[];ui.arrival=null
   let [u,b]=v?floorAt(v,v.ox+dx*v.s,v.oy+dy*v.s):[dx,dy]
   const f=remain/Math.hypot(u,b)
   for(const [a,z] of [[u*f,b*f],[u*f,0],[0,b*f]]){
     if(!a&&!z)continue
     const p=[prev[0]+a,prev[1]+z]
     if(walkable(...p,v)&&visibleStep(prev,p,v)){hero.pos=p;break}
   }
 }else if(ui.way.length){
   let dist=remain
   while(ui.way.length&&dist>0){
     const d=norm(hero.pos,ui.way[0])
     if(d>dist){hero.pos=hero.pos.map((x,i)=>x+(ui.way[0][i]-x)*dist/d);break}
     dist-=d;hero.pos=ui.way.shift()
   }
   if(!ui.way.length){finishWalk();return}
 }
 if(v&&indoorCam.arrival&&prev!==hero.pos)setIndoorView(false)
 const d=norm(prev,hero.pos)
 hero.moving=d>.001
 if(hero.moving){
   hero.step+=d/(v?4:20)
   const [a,b]=v?roomPoint(v,prev):prev,[x,y]=v?roomPoint(v,hero.pos):hero.pos
   hero.dir=Math.abs(x-a)>Math.abs(y-b)*1.25?(x<a?1:3):(y<b?2:0)
 }
}
function handleStop(stop){
 if(stop.kind==='stair'){
   const up=ui.mode==='ground'
   if(!up||reduced)showSite(ui.site,up?'upper':'ground',ui.turn,true)
   if(!reduced){
     ui.flight={progress:0,up};hero.moving=true
     hero.dir=(up?[3,0,1,2]:[1,2,3,0])[ui.turn]
   }
 }
 else if(stop.kind==='exit')returnStreet()
 else if(stop.kind==='maid'||stop.kind==='merchant')notify(ui.site.name+' · '+stop.label+'在一楼接待客人。预览内不发起交易。',3400)
}
function goBuilding(s){
 const d=door(s)
 walkTo(d,()=>showSite(s,s.small?'outside':'ground',s.small?cameraTurn(s):0))
}
function updateControls(){
 if(edit.active){updatePlanPanel();return}
 const map=mapMode(),inside=isInside(),site=ui.site
 for(const id of ['maptools','controls','exportPlan'])el(id).hidden=!map
 for(const id of ['views','options','back','notes'])el(id).hidden=map
 el('frame').className=map?'':inside?'indoor':'model'
 el('controls').hidden=!(map||inside)
 el('roomZoom').hidden=el('shell').hidden=!inside
 el('roomZoom').textContent=indoorCam.wide?'跟随人物':'室内全景'
 el('roomZoom').classList.toggle('on',indoorCam.wide)
 for(const id of ['labels','night','grid','follow','shell','clay','wide']){
   const active=id==='wide'?!optState.follow&&cam.zoom===1:id==='shell'?optState.empty:id==='clay'?optState.grey:optState[id]
   el(id).classList.toggle('on',active);el(id).setAttribute('aria-pressed',String(active))
 }
 for(const b of el('catalog').children)b.classList.toggle('on',b.dataset.id===site?.id)
 for(const b of el('views').children){
   b.classList.toggle('on',b.dataset.mode===ui.mode)
   b.hidden=!!(site?.small&&['ground','upper'].includes(b.dataset.mode))
 }
 el('angle').textContent=Math.round(ui.turn*90)+'°'
 el('modelAngle').hidden=map||inside
 el('modelAngle').value=Math.round(ui.turn*90)
 el('area').textContent=map?(ui.published&&publishedPlan!==initialPlan?'广场定稿':'河畔广场'):site.name
 el('sub').textContent=map?'RIVER MARKET':site.title.toUpperCase()
 el('hint').textContent=map?(optState.grid?'绿色为可行走区域，金色为入口，橙色为建筑占地。':'点击地面行走，点击建筑前往。方向键移动，E 互动，滚轮缩放。'):inside?
   '点击地面行走，滚轮缩放。点楼梯换层，E 互动。':site.note
 el('save').textContent=map?'导出全景图':'导出拆分图'
 el('act').hidden=map||site?.small
 el('act').textContent=inside?(ui.mode==='upper'?'走下楼梯':'走上楼梯'):'进入一楼'
 el('act').onclick=()=>{
   if(ui.flight)return
   if(!inside)return showSite(site,'ground',ui.turn)
   const stop=roomStops(ui.v)[0]
   walkTo(stop.target,()=>handleStop(stop))
 }
}
function reposition(){
 const w=display.width,h=display.height
 if(!ui.ready)return
 if(mapMode()){
   const [a,b,W,H]=bounds
   const fit=Math.min(w/W,h/H)
   const k=optState.follow?Math.max(fit*1.6,Math.min(w/820,h/650),Math.min(h/H*1.6,w/580))*cam.zoom:fit*cam.zoom
   const centre=optState.follow?hero.pos:cam.anchor||[a+W/2,b+H/2]
   const limit=(p,lo,range,width)=>range<=width?lo+range/2:clamp(p,lo+width/2,lo+range-width/2)
   cam.x=limit(centre[0]+cam.panX,a,W,w/k)
   cam.y=limit(centre[1]+cam.panY,b,H,h/k)
   cam.k=k
 }else if(isInside()){
   const v=ui.v,wide=.96*Math.min(w/v.w,h/v.h)
   const follow=clamp(Math.min(w/1030,h/780),.48,1.65)*indoorCam.zoom
   cam.k=indoorCam.wide?wide:Math.max(wide,follow)
   const [x,y]=roomPoint(v,hero.pos)
   // Follow the player's torso, staying within the room at its far edges.
   const constrain=(at,n,p)=>p>=n?n/2:clamp(at,p/2,n-p/2)
   cam.x=constrain(x,v.w,w/cam.k)
   cam.y=constrain(y-13*v.s,v.h,h/cam.k)
   if(indoorCam.transition){
     const from=indoorCam.transition,p=clamp((performance.now()-from.start)/520,0,1)
     const k=p*p*(3-2*p)
     for(const key of ['k','x','y'])cam[key]=from[key]+k*(cam[key]-from[key])
     if(p===1)indoorCam.transition=null
   }
 }else{
   cam.x=ui.v.w/2;cam.y=ui.v.h/2
   cam.k=Math.min(w/ui.v.w,h/ui.v.h)
 }
}
function resize(){
 const {width,height}=display.getBoundingClientRect()
 display.width=Math.max(1,Math.round(width));display.height=Math.max(1,Math.round(height))
 reposition()
}
function refresh(){
 const map=mapMode()
 if(!map){
   ui.v=renderSite(ui.site,ui.mode,ui.turn,{w:1056,h:790,grey:optState.grey,empty:optState.empty})
   ui.v.upper=ui.mode==='upper'
   if(isInside()&&!walkable(...hero.pos,ui.v))hero.pos=ui.v.upper?roomPlan.top:roomPlan.entry
 }
 updateControls()
 resize()
}
function openView(s,mode,turn,fromStair=false){
 const map=mode==='plaza',same=ui.site===s&&ui.mode===mode
 const previous=ui.site
 cancelWalk()
 el('status').hidden=true
 document.body.classList.remove('open')
 Object.assign(ui,{mode,site:s,turn,hover:null})
 indoorCam.transition=null
 if(map){
   if(previous)hero.pos=door(previous)
   hero.dir=0
 }else if(!same){
   optState.empty=optState.grey=false
   hero.pos=mode==='upper'?roomPlan.top:fromStair?roomPlan.bottom:roomPlan.entry
   hero.dir=mode==='upper'?1:2
 }
 refresh()
 display.focus({preventScroll:true})
}
function showSite(s,mode='outside',turn=0,fromStair=false,remember=true){
 if(!ui.ready||!s)return
 if(s.small&&['ground','upper'].includes(mode))mode='outside'
 if(mode==='ground'||mode==='upper'){
   if(!isInside()||s!==ui.site||!fromStair&&mode!==ui.mode){indoorCam.wide=true;indoorCam.arrival=true;indoorCam.zoom=1}
   turn=Math.round(turn)&3
 }
 openView(s,mode,turn,fromStair)
 if(remember)saveHash(s.id+'/'+mode+'/'+turn)
}
function returnStreet(wide=false){
 if(!ui.ready)return
 if(wide)overview()
 openView(null,'plaza',0)
 saveHash(ui.published?'published':'plaza')
}
function saveHash(route){
 try{history.replaceState(null,'','#'+route)}catch{}
}
const inEditor=true
if(inEditor){
 document.body.classList.add('in-editor')
 document.title='BlockShire Editor · 广场布置'
 document.querySelector('h1').textContent='广场布置'
 el('storePlan').title='保存到本机，再点上方的「试玩本机布局」'
}else{
 el('arrange').textContent='去 Editor 布置 ↗'
 el('arrange').title='在场景制作中布置建筑、景物和石板路'
}
function editorLayout(hash){
 const target=new URL(location.pathname,location.origin)
 target.hash=hash
 return target.href
}
function resumeLayout(){
 if(inEditor&&!edit.active&&ui.ready)startPlan()
}
function restore(){
 const [id,mode,turn]=location.hash.slice(1).split('/')
 if(!inEditor&&(id==='arrange'||id==='layout'))return location.replace(editorLayout(location.hash))
 if(edit.active){saveHash('arrange');return}
 // A hash-only navigation need not reload the page. Rebuild picking, shadows
 // and the player location together when switching to or from the preview.
 if(ui.published!==(id==='published')){
   ui.published=id==='published'
   loadPlan(ui.published)
   sites.forEach(ensureLot)
   pave()
   hero.pos=[...plazaEntry]
 }
 if(id==='arrange'||id==='layout'){
   try{startPlan(id==='layout'?parseShare(mode):null);return}
   catch(err){
     if(edit.active)finishPlan(false)
     else returnStreet(true)
     notify(err.message||'此布局链接无效',4200);return
   }
 }
 const s=sites.find(site=>site.id===id)
 if(s)showSite(s,['outside','exploded','ground','upper'].includes(mode)?mode:'outside',Number.isFinite(+turn)&&+turn>=0&&+turn<4?+turn:0,false,false)
 else returnStreet(true)
}
function overhead(){
 return display.width/3570<.16
}
function overview(follow=false){
 optState.follow=follow
 Object.assign(cam,{zoom:1,panX:0,panY:0,anchor:null})
 updateControls();reposition()
}
function zoom(q,p){
 if(isInside()){
   const base=clamp(Math.min(display.width/1030,display.height/780),.48,1.65)
   const level=Math.min(display.width/ui.v.w,display.height/ui.v.h)/base
   indoorCam.zoom=clamp((indoorCam.wide?level:indoorCam.zoom)*q,level,1.85)
   indoorCam.wide=indoorCam.zoom<=level
   indoorCam.arrival=false;indoorCam.transition=null
   reposition();updateControls();return
 }
 if(!mapMode())return
 const old=cam.zoom
 if(optState.follow){
   cam.zoom=clamp(old*q,.50,2.4)
 }else{
   cam.zoom=clamp(old*q,1,overhead()?11:5)
   if(cam.zoom===1){overview();return}
   if(p){
     cam.anchor=[p[0]-(p[0]-cam.x)*old/cam.zoom,p[1]-(p[1]-cam.y)*old/cam.zoom]
     cam.panX=cam.panY=0
   }
 }
 reposition();updateControls()
}
function coords(e){
 const r=display.getBoundingClientRect()
 return [cam.x+(e.clientX-r.left-r.width/2)/cam.k,cam.y+(e.clientY-r.top-r.height/2)/cam.k]
}
function pickStop(p){
 const v=ui.v
 for(const stop of roomStops(v)){
   const [x,y]=v.V(stop.anchor)
   if(Math.hypot(p[0]-x,p[1]-y)<v.s*(stop.kind==='stair'?20:11))return stop
   if(stop.kind==='stair'&&!v.upper){
     for(let i=0;i<16;i++)if(norm(p,v.V([143,4*i,-56-3.3*i]))<v.s*10)return stop
   }
   if((stop.kind==='maid'||stop.kind==='merchant')&&hostHit(v,p))return stop
 }
}
function atPointer(e){
 const p=coords(e)
 if(mapMode()){
   const s=optState.labels&&sites.find(a=>norm(p,[door(a)[0],door(a)[1]+19])<24/cam.k)||buildingAt(...p)
   if(s)goBuilding(s)
   else walkTo(p)
 }else if(isInside()){
   const stop=pickStop(p)
   if(stop)walkTo(stop.target,()=>handleStop(stop))
   else walkTo(floorAt(ui.v,...p))
 }
}
let drag=null
display.onpointerdown=e=>{
 if(edit.active)return planDown(e)
 if(!ui.ready||e.button!==0||ui.flight)return
 display.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,a:cam.panX,b:cam.panY,turn:ui.turn,moved:false}
}
display.onpointermove=e=>{
 if(edit.active)return planMove(e)
 if(!ui.ready)return
 if(drag){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)>6)drag.moved=true
   if(drag.moved&&mapMode()&&!optState.follow){
     cam.panX=drag.a-dx/cam.k;cam.panY=drag.b-dy/cam.k
   }
   return
 }
 if(mapMode()){
   ui.hover=buildingAt(...coords(e))
   display.style.cursor=ui.hover?'pointer':cam.zoom>1?'grab':'crosshair'
 }else display.style.cursor=isInside()?(pickStop(coords(e))?'pointer':'crosshair'):'grab'
}
display.onpointerup=e=>{
 if(edit.active)return planUp(e)
 if(!drag)return
 if(!drag.moved)atPointer(e)
 else if(!mapMode()&&Math.abs(e.clientX-drag.x)>35)rotate(e.clientX>drag.x?1:-1)
 drag=null
}
display.onpointercancel=e=>{if(edit.active)planUp(e,true);else drag=null}
display.onpointerleave=()=>{ui.hover=null;edit.cursor=null}
display.onwheel=e=>{
 if(!ui.ready||(!mapMode()&&!isInside())||edit.drag)return
 e.preventDefault();zoom(Math.exp(-e.deltaY*.0016),coords(e))
}
function rotate(n){
 if(ui.site)showSite(ui.site,ui.mode,isInside()?(ui.turn+n)&3:(Math.round(ui.turn*90)+n*15+360)%360/90)
}
el('roomZoom').onclick=()=>{indoorCam.zoom=1;setIndoorView(!indoorCam.wide)}
let modelRequest=0
el('modelAngle').oninput=()=>{
 if(!modelRequest)modelRequest=requestAnimationFrame(()=>{
   modelRequest=0
   if(ui.site&&!isInside())showSite(ui.site,ui.mode,(+el('modelAngle').value%360)/90)
 })
}
function interact(){
 if(ui.flight)return
 const v=roomView()
 if(v){
   const stop=roomStops(v).sort((a,b)=>norm(hero.pos,a.target)-norm(hero.pos,b.target))[0]
   walkTo(stop.target,()=>handleStop(stop))
 }else if(mapMode()){
   const s=[...sites].sort((a,b)=>norm(door(a),hero.pos)-norm(door(b),hero.pos))[0]
   if(norm(door(s),hero.pos)<180)goBuilding(s)
   else notify('走到门前按 E，或直接点击建筑')
 }else if(!ui.site.small)showSite(ui.site,'ground',ui.turn)
}
addEventListener('keydown',e=>{
 if(edit.active)return planKeyDown(e)
 if(e.target===el('modelAngle')&&e.key.startsWith('Arrow'))return
 if(!ui.ready||el('record').open||e.altKey||e.ctrlKey||e.metaKey)return
 const k=e.key.toLowerCase()
 if(k==='escape'){returnStreet();return}
 if('wasd'.includes(k)||k.startsWith('arrow')){e.preventDefault();keys.add(k)}
 if(k==='e'&&!e.repeat)interact()
})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',()=>keys.clear())
el('wide').onclick=()=>overview()
el('follow').onclick=()=>overview(!optState.follow)
el('showMap').onclick=()=>returnStreet(true)
el('gallery').onclick=()=>{
 if(innerWidth<=810)document.body.classList.toggle('open')
 else document.body.classList.remove('collapsed')
}
el('full').onclick=()=>document.body.classList.toggle('collapsed')
el('plus').onclick=()=>zoom(1.33)
el('minus').onclick=()=>zoom(.75)
el('back').onclick=()=>returnStreet()
el('next').onclick=()=>rotate(1)
el('prev').onclick=()=>rotate(-1)
for(const b of el('views').children)b.onclick=()=>showSite(ui.site,b.dataset.mode,ui.turn)
for(const id of ['labels','night','grid','shell','clay'])el(id).onclick=()=>{
 const key=id==='shell'?'empty':id==='clay'?'grey':id
 optState[key]=!optState[key];cancelWalk();refresh()
}
function download(blob,name){
 const a=document.createElement('a')
 a.download=name;a.href=URL.createObjectURL(blob);a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function plazaPrint(){
 const surface=makeCanvas(bounds[2],bounds[3]),c=surface.getContext('2d')
 c.translate(-bounds[0],-bounds[1])
 drawPlaza(c,1.34,[],null,true)
 return surface
}
el('save').onclick=async()=>{
 if(!ui.ready)return
 el('save').disabled=true
 try{
   const site=ui.site
   const canvas=site?designBoard(site):plazaPrint()
   const blob=await new Promise(ok=>canvas.toBlob(ok))
   download(blob,'BlockShire-'+(site?.id||'Plaza')+'.png')
 }finally{el('save').disabled=false}
}
const logKey=s=>'blockshire.plaza.005.log.'+s.id
function records(s){
 try{
   const items=JSON.parse(localStorage.getItem(logKey(s))||'[]')
   return Array.isArray(items)?items.filter(item=>typeof item?.note==='string'):[]
 }catch{return []}
}
el('notes').onclick=()=>{
 cancelWalk()
 const s=ui.site,notes=records(s)
 el('ref').textContent='BS-005 / '+String(s.index).padStart(2,'0')
 el('record').querySelector('h2').textContent=s.name+' · '+s.title
 el('desc').textContent=s.note
 el('meta').textContent=(s.small?'开放式场地':'两层 · 一楼营业 · 二楼卧室')+'　坐标 '+s.x+' / '+s.y+'　朝向 '+planHeading(s)+'　比例 '+s.scale
 el('memo').value=''
 el('history').replaceChildren()
 for(const n of notes){
   const p=document.createElement('p'),t=document.createElement('time')
   t.textContent=new Date(n.date).toLocaleString()+' · '+n.view
   p.append(t,n.note);el('history').append(p)
 }
 el('record').showModal()
}
el('remember').onclick=()=>{
 const s=ui.site,note=el('memo').value.trim()
 if(!note){el('memo').focus();return}
 const items=[{date:new Date().toISOString(),view:ui.mode+' '+ui.turn*90+'°',note},...records(s)]
 try{
   localStorage.setItem(logKey(s),JSON.stringify(items))
   el('record').close();notify('已保存在本机的建筑档案')
 }catch{el('remember').textContent='存储不可用，请导出档案'}
}
el('json').onclick=()=>{
 const s=ui.site
 const data={version:'005',site:s,landing:door(s),assembly:s.small?['roof','frame','deck']:['roof','upper','frame','deck'],notes:records(s),draft:el('memo').value}
 download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'BlockShire-'+s.id+'.json')
}
let last=0
function animate(now){
 if(!ui.ready)return
 if(!el('practice').hidden||!el('worldFrame').hidden){requestAnimationFrame(animate);return}
 const dt=Math.min((now-last)/1000,.06),time=reduced?0:now/1000
 requestAnimationFrame(animate)
 if(now-last<(hero.moving||keys.size||ui.way.length?14:40))return
 last=now
 step(dt);reposition()
 const w=display.width,h=display.height
 paint.setTransform(1,0,0,1,0,0);paint.imageSmoothingEnabled=false
 paint.fillStyle=isInside()?'#000':mapMode()?'#081919':'#0d1a22';paint.fillRect(0,0,w,h)
 paint.setTransform(cam.k,0,0,cam.k,w/2-cam.x*cam.k,h/2-cam.y*cam.k)
 if(mapMode())drawPlaza(paint,time,ui.way,ui.hover)
 else if(isInside())drawRoom(paint,ui.v,time,ui.way,ui.flight)
 else paint.drawImage(ui.v.canvas,0,0)
}
const files={scenery:'scenery.webp?v=square2',ground:'ground.webp?v=square2',rail:'rail.png',walker:'walker.png'}
async function start(){
 await Promise.all(Object.entries(files).map(async([k,file])=>{
   const im=new Image();im.src=file;await im.decode();textures[k]=im
 }))
 textures.ground=marketPigment(textures.ground)
 preparePaving()
 await loadPublishedPlan()
 ui.published=location.hash==='#published'
 loadPlan(ui.published)
 pave()
 for(const s of sites){
   const v=ensureLot(s)
   const b=document.createElement('button'),art=makeCanvas(124,120),d=document.createElement('div'),caption=document.createElement('small')
   const k=Math.min(118/v.w,114/v.h)
   art.getContext('2d').drawImage(v.canvas,62-v.w*k/2,60-v.h*k/2,v.w*k,v.h*k)
   b.dataset.id=s.id;d.textContent=s.name;caption.textContent=s.title;d.append(caption)
   b.append(art,d);b.onclick=()=>edit.active?chooseLot(s,true):showSite(s,'outside',cameraTurn(s))
   el('catalog').append(b)
   el('loading').querySelector('progress').value=s.index
   await waitFrame()
 }
 ui.ready=true
 bindPlan()
 new ResizeObserver(resize).observe(display)
 el('loading').hidden=true
 restore()
 if(!edit.active&&!ui.published&&mapMode()&&overhead())overview(true)
 if(edit.warning)notify(edit.warning)
 addEventListener('hashchange',restore)
 requestAnimationFrame(animate)
}

import {installSceneAtlas} from './plaza-atlas.mjs?v=09d0adecc172'
// Entry point bundled in the same module as the Studio geometry. Keep the
// native 2:1 projection, degree bearings, thresholds and road encoding intact.
import {installWorkspace} from './plaza-workspace.mjs?v=9d671a9a8a1c'
import {createPlazaStorage} from './plaza-storage.mjs?v=fc05d4a7673a'
const plazaStore=createPlazaStorage({
  getItem:key=>localStorage.getItem(key),
  setItem:(key,value)=>localStorage.setItem(key,value),
  removeItem:key=>localStorage.removeItem(key)
})
const bindings={
  tavern:'蓝灯酒馆 · 入店与对话',forge:'锻造工坊 · 入店与制作',fishery:'河岸鱼铺 · 入店与交易',
  tailor:'服装店 · 试衣与交易',furnisher:'家具店 · 入店与交易',smithyard:'铁匠铺 · 柜台',
  produce:'果蔬摊 · 种子商人',trade:'交易摊 · 市场',camp:'旅商营地 · 宠物',shed:'河岸仓棚 · 景观',
  board:'公告栏 · 查看公告',pool:'许愿池 · 许愿与捐赠',sign:'路标 · 返回农场',bin:'回收箱 · 丢弃物品'
}
let workspace
let storedPlan=null,gridVisible=false,savingPlan=false,invalidSave=false,modelState=null
const runtime=new URL(document.body.dataset.runtime,location.href)
el('gridEditor').href=new URL('editor/world/',runtime)
document.body.classList.remove('in-editor')
document.title='河畔广场 · BlockShire Editor 005'
document.querySelector('h1').textContent='河畔广场'
el('storePlan').title='保存至本机 · Ctrl / ⌘ S'
el('testGame').title='在 005 练习环境试玩已保存的布局'
const nativeLoad=loadPublishedPlan
loadPublishedPlan=async function(){
  await nativeLoad()
  if(publishedPlan===initialPlan)throw Error('未取得河畔广场定稿，请刷新重试')
}
loadPlan=function(preview=false){
  try{
    storedPlan=plazaStore.read()
    installPlan(!preview&&storedPlan||publishedPlan)
    const issue=checkPlan()
    if(issue)throw Error(issue)
  }catch(err){
    installPlan(publishedPlan)
    invalidSave=true
    edit.warning='未载入本机布局，原数据已保留。'+err.message
  }
}
// Each grid intersection is a possible snapped anchor. Compose under models.
let snapGrid=null
const nativeLots=drawLots
drawLots=function(c){
  if(gridVisible){
    c.save()
    const k=c.getTransform().a
    if(!snapGrid){
      snapGrid=new Path2D()
      for(let x=0;x<=3470;x+=20){snapGrid.moveTo(x,0);snapGrid.lineTo(x,1707)}
      for(let y=0;y<=1700;y+=10){snapGrid.moveTo(0,y);snapGrid.lineTo(3470,y)}
    }
    c.lineWidth=.7/k;c.strokeStyle='#fffbd64f';c.stroke(snapGrid)
    c.restore()
  }
  nativeLots(c)
}
const nativeUpdate=updatePlanPanel
let objectKey='',outlineItems=[]
function objectList(){
  const all=[...sites,...scenery],query=el('query').value.trim().toLowerCase()
  const key=query+'|'+all.map(p=>[p.id||p.kind,p.x,p.y].join(',')).join('|')
  if(key!==objectKey){
    objectKey=key
    const list=document.createDocumentFragment()
    outlineItems=[]
    for(const s of all){
      if(query&&![s.name,s.id||s.kind,s.x,s.y].join(' ').toLowerCase().includes(query))continue
      const b=document.createElement('button'),type=document.createElement('span'),at=document.createElement('small')
      b.type='button'
      type.textContent=s.kind?'◇':'▣'
      at.textContent=s.x+' · '+s.y
      b.append(type,s.name,at)
      b.onclick=()=>{chooseLot(s);focusItem(s)}
      list.append(b);outlineItems.push([s,b])
    }
    el('outline').replaceChildren(list)
    el('total').textContent=outlineItems.length+' / '+all.length
    if(!outlineItems.length)el('outline').textContent='没有匹配的对象'
  }
  for(const [s,b] of outlineItems)b.classList.toggle('on',s===edit.selected)
}
function focusItem(s){
  if(!s)return
  const v=lots.get(s)
  cam.zoom=Math.max(cam.zoom,2.25)
  cam.panX=cam.panY=0
  cam.anchor=[s.x,v?v.top+v.h*.55:s.y-30]
  el('zoomRead').textContent=Math.round(cam.zoom*100)+'%'
  document.body.classList.remove('propsOpen','open')
  reposition();display.focus({preventScroll:true})
}
function inspector(){
  const s=edit.selected
  const changed=!samePlan(packPlan(),edit.base)
  el('savedState').textContent=invalidSave?'存档需检查':changed?'有未保存的修改':storedPlan&&samePlan(storedPlan,edit.base)?'已保存到本机':'广场定稿'
  el('savedState').classList.toggle('changed',changed||invalidSave)
  el('nSites').textContent=sites.length
  el('nObjects').textContent=scenery.length
  el('nTiles').textContent=plazaPaving.count().toLocaleString('en-US')
  el('itemLabel').textContent=s?.name||'河畔广场'
  el('itemType').textContent=!s?'场景':s.kind?'景物':'建筑'
  el('binding').textContent=s?(bindings[s.kind||s.id]||'独立景物 · '+(obstaclesFor(s).length?'参与碰撞':'可以通行')):'点选场景中的对象，或在下方列表中定位。'
  el('coordinates').hidden=!s
  if(s){
    for(const axis of ['x','y']){
      const field=el('coord'+axis.toUpperCase())
      if(document.activeElement!==field)field.value=s[axis]
    }
    el('modelInfo').hidden=!!s.kind
    el('entryPoint').textContent=s.kind?(singletons.includes(s.kind)?'交互地标 · 保留唯一实例':'可复制或移除'):
      '入口 '+street(s,s.dx,s.dz).map(Math.round).join(' · ')+'　'+degrees(s)+'°'
  }
  el('zoomRead').textContent=Math.round(cam.zoom*100)+'%'
  el('gallery').textContent='组件'
  el('cancelPlan').disabled=!changed
  el('viewNight').setAttribute('aria-pressed',String(optState.night))
  el('turnControl').hidden=!s||!!s.kind
  if(!edit.drag)objectList()
}
updatePlanPanel=function(){
  nativeUpdate()
  if(edit.active)inspector()
}
function stageCopy(plan,message){
  selectMode()
  importPlan(plan)
  overview()
  notify(message+'，确认后点保存。可撤销。',4600)
}
async function persist(){
  if(!edit.active||edit.drag||savingPlan)return false
  if(invalidSave){notify('原存档无法验证，请先导出文件并检查本机存储。',4800);return false}
  finishAngle()
  const issue=checkPlan()
  if(issue){notify(issue,5200);return false}
  const plan=packPlan()
  savingPlan=true
  el('storePlan').disabled=el('testGame').disabled=true
  try{
    const entry=await plazaStore.saveLocked(plan)
    storedPlan=entry.plan
    edit.base=entry.plan
    ui.published=false
    saveHash('arrange')
    inspector()
    notify('已保存到本机 · 005')
    return samePlan(packPlan(),entry.plan)
  }catch(err){notify(err.message,5500);return false}
  finally{savingPlan=false;el('storePlan').disabled=el('testGame').disabled=false}
}
const nativeFinish=finishPlan
finishPlan=function(keep){
  if(!edit.active||edit.drag)return
  if(keep)return persist()
  if(!samePlan(packPlan(),edit.base))stageCopy(edit.base,'已还原本次编辑前的布局')
  else selectMode()
}
function showModel(s){
  if(!edit.active||edit.drag)return
  finishAngle()
  const issue=checkPlan()
  if(issue)return notify(issue,4200)
  // The temporary walk/model view must neither save nor lose the undo stack.
  const draft=packPlan()
  modelState={past:edit.past,future:edit.future,base:edit.base,camera:{...cam},selection:s?.id}
  edit.base=draft
  nativeFinish(false)
  if(s&&!s.kind)showSite(s,'exploded',cameraTurn(s))
  else overview()
}
function backToEdit(){
  document.body.classList.remove('roaming')
  const before=modelState
  startPlan()
  if(before){
    Object.assign(edit,{base:before.base,past:before.past,future:before.future})
    Object.assign(cam,before.camera)
    chooseLot(sites.find(s=>s.id===before.selection)||null)
    resize();inspector()
    modelState=null
  }
}
addEventListener('beforeunload',e=>{
  if(modelState&&!samePlan(packPlan(),modelState.base)){e.preventDefault();e.returnValue=''}
})
function openFiles(){
  try{
    const exists=localStorage.getItem('blockshire.studio.plaza.004.1')!==null
    el('migrate').disabled=!exists
    el('legacyState').textContent=exists?'检测到本机 004 草稿，复制不会修改原件。':'此浏览器没有 004 草稿。可从原设备导出 JSON 后导入。'
  }catch{el('migrate').disabled=true;el('legacyState').textContent='浏览器不允许读取本机存储。'}
  el('project').showModal()
}
function revisions(){
  const list=el('versions')
  list.replaceChildren()
  try{
    const entries=plazaStore.history()
    for(const {time,plan} of entries){
      const b=document.createElement('button')
      b.textContent=new Date(time).toLocaleString('zh-CN',{hour12:false})+'　'+plan.scenery.length+' 件景物　查看'
      b.onclick=()=>{
        el('revisions').close()
        try{stageCopy(plan,'已载入历史布局')}catch(err){notify(err.message)}
      }
      list.append(b)
    }
    if(!entries.length)list.textContent='还没有保存记录。'
    for(const version of ['004','005']){
      const original=plazaStore.backup(version)
      if(!original)continue
      const b=document.createElement('button')
      b.textContent='导出 '+version+' 原始备份'
      b.onclick=()=>download(new Blob([original],{type:'application/json'}),'BlockShire-Plaza-'+version+'.json')
      list.append(b)
    }
  }catch(err){list.textContent=err.message}
  el('revisions').showModal()
}
async function testGame(){
  if(edit.drag||!edit.active)return
  finishAngle()
  const plan=packPlan()
  if(samePlan(storedPlan,plan)){
    if(!previewSavedLayout())return
  }else if(samePlan(publishedPlan,plan)&&!storedPlan){
    if(invalidSave)return notify('请检查本机布局或导出文件。')
  }else{
    if(!confirm('保存当前布局到本机并进入 005 试玩？'))return
    if(!await persist())return
  }
  const url=new URL('ver-005/play/editor.html?plaza=1',runtime)
  if(storedPlan)url.searchParams.set('previewLayout','1')
  if(workspace&&!workspace.prepareGame(url))return
  el('game').src=url.href
  el('practice').hidden=false
  el('game').focus()
}
function closeGame(){
  workspace?.stopGame()
  el('game').src='about:blank'
  el('practice').hidden=true
  display.focus()
}
// These are scale and sight-line guides, never saved actors or new colliders.
// Use the same merchant sprites and accessible counter positions as practice.
let previewCast=true
const hostSheet=new Image(),castOffsets=new Map()
function counterPeople(c,t){
  if(!previewCast||!hostSheet.naturalWidth||edit.drag||edit.brush||edit.stamp||edit.problem)return
  const rowFor={produce:0,trade:1,camp:2}
  const signature=sites.map(s=>[s.x,s.y,s.angle]).join('/')+scenery.map(s=>[s.kind,s.x,s.y,s.face]).join('/')
  if(signature!==counterPeople.signature){
    castOffsets.clear()
    for(const s of sites){
      if(rowFor[s.id]==null)continue
      const [x,y]=door(s),sign=x<s.x?-1:1
      const options=[[-sign*50,19],[sign*50,12],[-sign*40,-20],[sign*40,-18],[0,42]]
      const free=options.map(([a,b])=>[x+a,y+b]).filter(p=>walkable(...p)&&visibleStep([x,y],p))
      const pos=free.find(p=>!pickObject(...p))||free[0]
      if(pos)castOffsets.set(s,pos)
    }
    counterPeople.signature=signature
  }
  for(const [s,[x,y]] of castOffsets){
    if(edit.active&&edit.selected===s)continue
    const row=rowFor[s.id],steps=[[0,0,0,0,1,2,3,3,2,1],[0,1],[0,1,2,3]][row]
    const frame=steps[reduced?0:Math.floor(t*1000/[125,360,120][row])%steps.length]
    const scale=[68,67,66][row]/64
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(scale,scale)
    c.fillStyle='#36233266';c.beginPath();c.ellipse(0,-2,19,5,0,0,Math.PI*2);c.fill()
    c.drawImage(hostSheet,frame*80,row*72,80,72,-40,-70,80,72)
    c.restore()
  }
}
function marketCamera(){
  const w=display.width,h=display.height
  const fit=Math.min(w/bounds[2],h/bounds[3])
  const scale=Math.max(w/1660,Math.min(w/940,h/1050))
  Object.assign(cam,{zoom:clamp(scale/fit,1,9),anchor:[1090,667],panX:0,panY:0})
  optState.follow=false
  reposition()
  el('zoomRead').textContent=Math.round(cam.zoom*100)+'%'
}
function followMarket(){
  overview(true)
  cam.zoom=display.width<600?.78:.62
  cam.panY=-Math.min(109,display.height/7)
  reposition()
  el('zoomRead').textContent=Math.round(cam.zoom*100)+'%'
}
function walkMarket(){
  if(edit.drag||!edit.active)return
  showModel(null)
  if(edit.active)return
  document.body.classList.add('roaming')
  resize()
  followMarket()
  display.focus({preventScroll:true})
}
function mountPanel(){
  workspace=installWorkspace({el,runtime,notify,display,coords,packPlan,walkable,route,plazaEntry,
    canEdit:()=>edit.active&&!edit.drag,finishAngle,selectMode,closeGame,backToEdit,testGame})
  hostSheet.src=new URL('ver-005/play/world/vendors.png',runtime).href
  installSceneAtlas({runtime,notify})
  el('viewCast').onclick=()=>{
    previewCast=!previewCast;el('viewCast').setAttribute('aria-pressed',String(previewCast))
  }
  el('leaveWalk').onclick=backToEdit
  el('skyWalk').onclick=()=>{optState.night=!optState.night;updateControls()}
  el('resetWalk').onclick=followMarket
  el('squareView').onclick=marketCamera
  el('marketWalk').onclick=walkMarket
  const view=new URLSearchParams(location.search)
  if(edit.active){
    resize()
    if(view.get('view')!=='wide')marketCamera()
    if(view.get('light')==='night')optState.night=true
    if(view.get('view')==='walk')walkMarket()
  }
  const nativeDraw=drawPlaza
  drawPlaza=function(c,t,way,hover,printing){
    nativeDraw(c,t,way,hover,printing)
    if(edit.active&&!printing)workspace.paintGates(c)
  }
  el('arrange').onclick=backToEdit
  el('historyList').title='查看和恢复本机保存的版本'
  el('historyList').onclick=revisions
  el('files').onclick=openFiles
  el('mobileHistory').onclick=()=>{el('project').close();revisions()}
  el('details').onclick=()=>{document.body.classList.remove('open');document.body.classList.toggle('propsOpen')}
  el('hideDetails').onclick=()=>document.body.classList.remove('propsOpen')
  el('gallery').addEventListener('click',()=>document.body.classList.remove('propsOpen'))
  el('locate').onclick=()=>focusItem(edit.selected)
  el('modelInfo').onclick=()=>showModel(edit.selected)
  el('inspectModel').onclick=()=>showModel(edit.selected)
  el('query').oninput=objectList
  el('verify').onclick=()=>{
    finishAngle()
    notify(checkPlan()||'通行检查通过 · 10 个建筑入口、石桥及南侧道路可达',4600)
  }
  el('testGame').disabled=false
  el('testGame').onclick=testGame
  el('stopGame').onclick=closeGame
  el('toggleGrid').onclick=()=>{gridVisible=!gridVisible;el('toggleGrid').setAttribute('aria-pressed',String(gridVisible))}
  el('viewNight').onclick=()=>{optState.night=!optState.night;inspector()}
  el('fullView').onclick=()=>{overview();el('zoomRead').textContent='100%'}
  for(const field of [el('coordX'),el('coordY')]){
    field.onchange=()=>{
      const s=edit.selected
      if(!s||edit.drag)return
      const axis=field===el('coordX')?'x':'y'
      if(!field.value||!field.validity.valid){field.value=s[axis];return}
      const prev=packPlan()
      shiftLot(s,axis==='x'?+field.value:s.x,axis==='y'?+field.value:s.y,false)
      stageChange(prev)
      field.value=s[axis]
    }
    field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
  }
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
  for(const b of document.querySelectorAll('.filebar button'))b.addEventListener('click',()=>el('project').close(),true)
  el('migrate').onclick=()=>{
    el('project').close()
    try{
      const plan=plazaStore.legacy()
      if(!plan)throw Error('未找到 004 草稿')
      stageCopy(plan,'已复制 004 布局，原件保留')
    }catch(err){notify(err.message,5000)}
  }
  // In text fields and dialogs keep native editing shortcuts.
  addEventListener('keydown',e=>{
    if(!el('practice').hidden||!el('worldFrame').hidden||!el('placeGate').hidden||document.querySelector('dialog[open]')||e.target.matches?.('input:not([type=range]),textarea'))e.stopImmediatePropagation()
    else if(edit.active&&e.key==='Escape'&&!edit.stamp&&!edit.brush&&!edit.selected){
      document.body.classList.remove('open','propsOpen')
      e.stopImmediatePropagation()
    }
  },true)
  if(edit.active)inspector()
}
if(!location.hash||location.hash==='#plaza')saveHash('arrange')
start().then(mountPanel).catch(err=>{
  console.error(err)
  el('loadText').textContent='载入失败 · '+err.message
})
