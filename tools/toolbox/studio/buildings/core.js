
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
