// Axes are the room's two floor axes. Work in local coordinates, before rotation.
// The front of a cabinet is +y. The foot of a bed is +x.
export function hearth(id, {box, ball, cyl, line, A, B}) {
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
