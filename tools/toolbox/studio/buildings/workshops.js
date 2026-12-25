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
