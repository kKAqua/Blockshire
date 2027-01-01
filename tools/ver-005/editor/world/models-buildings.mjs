// BlockShire • structural kits. Measurements use sixteenths of a plot.
// Every wall has a local frame (u along its length, v outward, z upwards).
const ink='#352639',beam='#57343c',oak='#935037',cedar='#bd7442',honey='#ecab59',
  gilt='#ffd576',cream='#fff0bb',peach='#e9b577',milk='#ffe4aa',glass='#ffab39',
  light='#fff398',moss='#49764b',leaf='#7fad4d',lime='#b5d862',pine='#245653',
  iron='#444055',slate='#665870',rock='#92818a',chalk='#c3a49a',coal='#242338'
const roofs=[
  ['#702f3d','#a63b37','#bf4731','#d65c39','#ee7441','#ff9954'],
  ['#1c3c52','#215564','#246d73','#21887f','#37a294','#6ec7a2'],
  ['#352f5c','#47427b','#5354a2','#6169aa','#7887c8','#99acde'],
  ['#88422b','#b46431','#ca8337','#e5a53f','#f4bd54','#ffe383']
]
const gems=['#cc3954','#02969e','#7860c9']
function kit(b,variant=0,seed=0){
  let rand=(Number(seed)||571)>>>0
  const roll=n=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0;return (rand>>>9)%n}
  const V=(Math.abs(variant|0))%3
  const roof=k=>roofs[V?(k+V)%4:k]
  const frame=(x,y,w,d,side=0)=>{
    const L=side%2?d:w
    const f=(u,v,z,a,c,h,col)=>{
      if(side===0)b(x+u,y+d+v,z,a,c,h,col)
      if(side===1)b(x+w+v,y+u,z,c,a,h,col)
      if(side===2)b(x+u,y-v-c,z,a,c,h,col)
      if(side===3)b(x-v-c,y+u,z,c,a,h,col)
    }
    f.L=L
    return f
  }
  function sides(x,y,w,d,fn){
    for(let j=0;j<4;j++)fn(frame(x,y,w,d,j),j)
  }
  function span(f,u,z,a,col=oak){
    f(u,0,z,a,1,2,beam)
    f(u,1,z+1,a,1,1,col)
  }
  function stone(x,y,w,d,z,h){
    b(x,y,z,w,d,h,slate)
    sides(x,y,w,d,(f,j)=>{
      for(let k=0;k<h;k+=4){
        let i=0
        while(i<f.L){
          const a=Math.min(i===0&&k%8?3:6+roll(4),f.L-i)
          if(a>1){
            f(i,0,z+k,a-1,1,Math.min(3,h-k),[rock,rock,chalk,slate][roll(4)])
            if(roll(4)===0)f(i,1,z+k+Math.min(2,h-1-k),a-1,1,1,chalk)
          }
          i+=a
        }
      }
    })
  }
  function house(x,y,w,d,z,h,plaster=milk){
    b(x,y,z,w,d,h,plaster)
    sides(x,y,w,d,(f,j)=>{
      const panels=Math.round(f.L/17)
      for(let k=0;k<=panels;k++){
        const u=Math.round((f.L-2)*k/panels)
        f(u,0,z,2,2,h,beam)
        f(u,2,z+1,1,1,h-2,oak)
        for(let i=0;i<4;i++){
          const a=2+i*2,zz=z+h-4-i*2
          if(k<panels)f(u+a,0,zz,2,1,3,oak)
          if(k>0)f(u-a,0,zz,2,1,3,oak)
        }
      }
      for(let i=0;i<f.L/5;i++)f(1+roll(f.L-4),0,z+roll(h-1),2,1,1,peach)
      span(f,0,z,f.L)
      f(0,0,z+h-3,f.L,1,1,peach)
      span(f,0,z+h-2,f.L)
    })
  }
  function win(f,u,z,flowers=false,h=9){
    f(u-5,1,z-1,10,1,h+2,beam)
    f(u-4,2,z,8,1,h,ink)
    for(let i=-3;i<=1;i+=4){
      f(u+i,3,z+1,2,1,h-2,glass)
      f(u+i,3,z+2,2,1,Math.max(1,h-4),light)
    }
    f(u-3,3,z+Math.floor(h*.55),6,1,1,oak)
    f(u-5,2,z+h,10,2,1,cedar)
    f(u-5,2,z-1,10,3,1,cedar)
    if(flowers){
      f(u-5,3,z-3,10,3,3,beam)
      f(u-5,4,z-2,10,2,1,cedar)
      for(let i=0;i<5;i++){
        const k=z-1+roll(2)
        f(u-5+i*2,3,k,2,3,2,i%2?leaf:moss)
        f(u-5+i*2,5,k+2,2,1,1,i%3?gems[V]:gilt)
      }
    }
  }
  function door(f,u,z=1){
    for(let i=0;i<3;i++){
      const t=7-i
      f(u-t,0,z,t*2,2,14+i*2,beam)
    }
    f(u-5,2,z,10,1,14,ink)
    f(u-4,2,z+14,8,1,2,ink)
    f(u-3,2,z+16,6,1,1,ink)
    for(let j=0;j<2;j++)f(u-3+4*j,3,z+13,2,1,3,glass)
    for(let j=0;j<4;j++)f(u-4+2*j,3,z,2,1,12,j%2?cedar:oak)
    for(const a of [2,9])f(u-4,4,z+a,8,1,1,beam)
    f(u+2,4,z+6,2,1,2,gilt)
    f(u-8,0,0,16,6,z,rock)
    f(u-7,1,z,14,4,1,chalk)
  }
  function lantern(f,u,z){
    f(u-1,1,z+5,2,5,1,iron)
    f(u-2,3,z-1,4,4,1,ink)
    f(u-1,3,z,3,3,4,glass)
    f(u-1,4,z+1,2,3,3,light)
    f(u-2,3,z+4,4,4,1,ink)
    f(u-1,4,z+5,2,2,1,honey)
  }
  function vine(f,u,z,n){
    for(let i=0;i<n;i++){
      u=Math.min(f.L-3,Math.max(1,u+roll(3)-1))
      const k=z-i*2
      f(u,2,k,3,2,3,pine)
      f(u-1+roll(3),3,k,3,2,2,i%3===1?leaf:moss)
      if(roll(3)===1)f(u+1,4,k+1,2,2,1,lime)
    }
  }
  // Shingles are stepped courses with a darker return lip, staggered joints
  // and individual cap stones. End walls enclose a loft under the rafters.
  function gable(x,y,w,d,z,rise,p,turn=false){
    const W=turn?d:w,D=turn?w:d
    const q=(u,v,h,a,c,t,col)=>turn?b(x+v,y+u,h,c,a,t,col):b(x+u,y+v,h,a,c,t,col)
    const half=D/2
    q(0,0,z-2,W,D,2,beam)
    q(0,0,z-1,W,D,1,cedar)
    const loft=W>=32
    const trusses=[Math.floor(W/3),Math.floor(W*2/3)]
    if(loft){
      planks(q,6,6,z,W-12,D-12,seed)
      for(const u of trusses){
        q(u,6,z+1,2,D-12,2,beam)
        q(u,half-1,z+1,2,2,rise-2,oak)
        q(u,half-8,z+Math.floor(rise*.55),2,16,2,cedar)
      }
      for(const [u,t] of [[7,half-5],[W-15,half-3]]){
        q(u,t,z+1,7,7,6,oak)
        for(const k of [0,5])q(u,t,z+1+k,7,7,1,cedar)
        for(const k of [1,5])q(u+k,t,z+1,1,7,6,beam)
      }
    }
    let last=0
    for(let k=0;k<half;k++){
      const top=Math.round((k/half)*rise)
      const h=top-last+1
      if(k>=4&&top>0){
        for(const u of [4,W-6])q(u,k,z+last-1,2,D-k*2,h,peach)
        if(loft)for(const u of trusses)for(const v of [k,D-k-2])
          q(u,v,z+last-2,2,2,h+1,beam)
        if(k===half-1){
          for(const u of [3,W-6])q(u,k,z,3,2,top,beam)
          q(3,k,z+top-2,W-6,2,2,beam)
        }
      }
      for(const rev of [false,true]){
        const v=rev?D-1-k:k
        const row=k%4,main=[0,2,3,3][row]
        q(0,v,z+last,W,1,h,p[main])
        q(0,v,z+top+1,W,1,1,p[[1,2,3,3][row]])
        for(let i=(k>>2)%2?1:4;i<W-3;i+=6){
          if(i<2)continue
          if(row!==0)q(i,v,z+top+1,1,1,1,p[row-1])
          if(row===1||roll(4)===1)q(i+1,v,z+top+1,Math.min(4,W-i-2),1,1,p[row===1?4:2+roll(3)])
        }
        for(const edge of [0,W-2]){
          q(edge,v,z+last-1,2,1,h+2,beam)
          q(edge,v,z+top+1,2,1,1,row===1?honey:cedar)
        }
      }
      last=top
    }
    q(-1,half-2,z+last,W+2,4,3,p[0])
    for(let i=-1;i<W;i+=6)q(i,half-1,z+last+3,Math.min(5,W+1-i),2,1,p[4])
    for(const end of [-1,W-2]){
      q(end,half-2,z+last+1,3,4,4,oak)
      q(end,half-1,z+last+5,3,2,1,honey)
    }
  }
  function chimney(x,y,z,h){
    stone(x,y,6,6,z,h)
    b(x-2,y-2,z+h,10,10,2,beam)
    b(x-1,y-1,z+h+2,8,8,2,cedar)
    b(x,y,z+h+4,6,6,1,ink)
  }
  function dormer(x,y,z,p){
    for(const u of [0,12])b(x+u,y,z,2,11,11,peach)
    b(x+2,y+9,z,10,2,11,peach)
    b(x+2,y,z,10,9,1,cedar)
    b(x+3,y+8,z+1,8,1,8,beam)
    for(const u of [4,8])b(x+u,y+8,z+2,2,1,6,glass)
    const f=frame(x,y,14,11)
    win(f,7,z+1,false,8)
    for(let i of [0,12])f(i,1,z,2,2,11,beam)
    gable(x-2,y-3,18,18,z+12,8,p,true)
  }
  function sign(f,u,z,book=false){
    f(u-1,1,z+11,2,6,2,iron)
    f(u-8,5,z+11,15,2,2,oak)
    for(const k of [-4,3])f(u+k,5,z+9,1,1,2,iron)
    f(u-6,4,z,12,2,10,ink)
    f(u-5,6,z+1,10,1,8,book?pine:oak)
    if(book){
      f(u-4,7,z+2,8,1,5,honey)
      for(const k of [-4,1])f(u+k,7,z+3,3,1,5,cream)
    }else{
      f(u+1,7,z+3,3,1,4,gilt)
      f(u+1,7,z+4,2,1,2,oak)
      f(u-3,7,z+2,5,1,5,honey)
      f(u-3,7,z+2,1,1,5,gilt)
      f(u-3,7,z+7,6,1,2,cream)
    }
  }
  function awning(f,u,z,n,p,length=10){
    for(let i=0;i<n;i+=4){
      const a=Math.min(n-i,4),white=i%8
      for(let k=0;k<length;k+=2){
        const h=z-Math.floor(k*.45)
        f(u+i,k,h,a,2,2,white?cream:p[k%4===0?4:3])
      }
      f(u+i,length-1,z-Math.floor(length*.45)-2,a,1,3,white?peach:p[2])
    }
    for(const j of [u,u+n-2])f(j,length-3,0,2,2,z-Math.floor(length*.45),oak)
  }
  function houseBase(x,y,w,d,z){
    stone(x,y,w,d,0,6)
    house(x,y,w,d,6,z-6)
    sides(x,y,w,d,(f,j)=>{
      if(j===0)door(f,w/2,2)
      for(const k of [.24,.76])win(f,Math.round(f.L*k),8,true)
    })
  }
  return {V,roll,roof,frame,sides,span,stone,house,win,door,lantern,vine,gable,chimney,dormer,sign,awning,houseBase}
}

function inn(b,variant,seed){
  const {roof,frame,sides,stone,house,win,door,lantern,vine,gable,chimney,dormer,sign}=kit(b,variant,seed)
  const p=roof(0)
  stone(7,7,66,47,0,7)
  house(7,7,66,47,7,16,peach)
  sides(7,7,66,47,(f,j)=>{
    if(j%2===0){
      door(f,33,2)
      for(const k of [13,53])win(f,k,9,true)
      lantern(f,23,13)
      lantern(f,43,13)
    }else{
      for(const k of [9,24,38])win(f,k,9,k!==24)
    }
    for(let i=1;i<f.L-1;i+=12){
      f(i,2,19,2,3,2,oak)
      f(i,2,21,2,5,2,beam)
    }
  })
  // Cantilevered upper storey and paired dormers.
  house(4,4,72,52,23,21,cream)
  sides(4,4,72,52,(f,j)=>{
    if(j%2===0){
      for(const u of [10,26,46,62])win(f,u,30,u===26||u===46,10)
    }else{
      for(const u of [9,26,43])win(f,u,30,u!==26,10)
    }
    f(-1,0,23,f.L+2,3,1,ink)
    f(-1,0,25,f.L+2,3,1,cedar)
    vine(f,1,40,j%2===0?9:6)
  })
  gable(1,1,78,58,44,25,p)
  for(const s of [1,3]){
    const f=frame(4,4,72,52,s)
    win(f,26,49,false,10)
    for(let i=0;i<8;i++){
      const z=45+i*2
      for(const e of [-1,1])f((e===1?25:24)+e*(21-i*2),0,z,3,1,2,beam)
    }
  }
  for(const x of [15,50])dormer(x,40,49,p)
  chimney(58,13,50,22)
  chimney(12,16,54,13)
  // Covered entrance, turned columns, a suspended carved tankard.
  const front=frame(7,7,66,47)
  for(const x of [29,49]){
    b(x,59,0,3,3,18,beam)
    b(x,59,0,3,3,3,chalk)
    b(x,59,15,3,3,1,honey)
  }
  for(let i=0;i<5;i++){
    b(27,54+2*i,22-i,26,2,2,p[i%2?2:3])
    for(const x of [27,51])b(x,54+2*i,22-i,2,2,2,cedar)
  }
  b(27,63,17,26,1,2,beam)
  sign(front,55,11)
  vine(front,4,20,8)
  vine(front,61,21,4)
}
function cottage(b,variant,seed){
  const {roof,frame,win,lantern,vine,gable,chimney,houseBase,roll}=kit(b,variant,seed)
  const p=roof(3)
  houseBase(6,6,52,34,24)
  gable(1,1,62,44,24,27,p,true)
  for(const side of [0,2]){
    const f=frame(6,6,52,34,side)
    win(f,26,30,true,9)
    for(const offset of [-11,10])f(26+offset,0,25,2,1,11,beam)
    f(7,0,26,38,1,1,oak)
    lantern(f,17,14)
    vine(f,48,22,7)
  }
  const side=frame(6,6,52,34,1)
  vine(side,5,23,9)
  vine(side,29,21,4)
  chimney(14,9,32,15)
  for(let i=0;i<16;i++){
    const x=4+roll(8),y=2+roll(4)
    b(x,y,0,3,3,2+roll(4),leaf)
  }
}
function forge(b,variant,seed){
  const {roof,stone,house,win,frame,door,lantern,vine,gable,chimney}=kit(b,variant,seed)
  const p=roof(1)
  stone(5,6,54,35,0,13)
  house(5,6,54,35,13,14,peach)
  gable(0,2,64,42,27,20,p)
  for(const side of [1,3]){
    const f=frame(5,6,54,35,side)
    win(f,10,11,false,10)
    win(f,25,11,false,10)
    win(f,18,29,false,7)
    vine(f,3,24,7)
  }
  const rear=frame(5,6,54,35,2)
  for(const k of [9,45])win(rear,k,9,false)
  const front=frame(5,6,54,35)
  door(front,26,1)
  lantern(front,18,13)
  stone(40,38,14,9,0,18)
  chimney(44,31,18,33)
  for(let j=0;j<3;j++){
    b(41+j,47,2,12-2*j,1,8+j*2,coal)
    b(42+j,48,2,10-2*j,1,5+j*2,'#c63527')
  }
  b(43,49,3,8,1,4,'#ff7728')
  b(45,49,7,2,1,3,'#ffae20')
  b(45,50,3,5,1,3,light)
  b(40,48,0,14,11,2,slate)
  b(41,48,2,12,9,2,coal)
  for(let i=0;i<10;i++){
    const a=i*3%11
    b(41+a,50+i%6,4,2,2,2+i%3,'#f84922')
    b(41+a,51+i%6,6,1,1,2+i%4,i%2?'#ffb416':light)
  }
  // Lean-to and crossed bracing leave the fire and anvil visible.
  for(const x of [5,56]){
    b(x,53,0,3,3,22,beam)
    b(x+1,56,3,1,1,16,cedar)
    b(x-1,52,0,5,5,4,rock)
    for(let i=0;i<4;i++)b(x===5?x+2*i:x-2*i,53,17+i,3,2,2,oak)
  }
  for(let j=0;j<8;j++){
    b(3,41+j*2,26-Math.floor(j*0.7),58,2,2,p[j%2?3:2])
    for(let i=0;i<5;i++)b(3+i*14,41+j*2,26-Math.floor(j*0.7),2,2,3,oak)
  }
  b(3,56,21,58,2,2,ink)
  b(3,57,23,58,1,1,cedar)
  // Wood billets and iron-banded block.
  for(let i=0;i<3;i++){
    for(let j=0;j<4-i;j++){
      const x=7+j*3+i
      b(x,43,i*3,3,8,3,beam)
      b(x,51,i*3,2,1,2,honey)
    }
  }
  b(23,54,0,11,8,6,oak)
  b(22,53,4,13,10,1,ink)
  b(22,54,6,13,8,2,iron)
  b(25,55,8,8,6,3,coal)
  b(21,54,11,14,8,2,iron)
  b(19,54,13,17,8,1,'#8699ad')
  b(23,56,14,10,2,1,'#ff7f28')
  b(24,57,15,5,1,1,honey)
  for(let i=0;i<4;i++)b(36+i,55,10+i,1,6,4-i,iron)
  // Bucket of tempered steel.
  b(54,57,0,7,6,6,oak)
  b(54,57,4,7,6,1,iron)
  b(55,58,6,5,4,1,'#61c7d1')
  for(let i=0;i<3;i++){
    b(55+2*i,58+i,6,1,1,7+i,'#c5d9e8')
    b(54+2*i,58+i,12+i,3,1,1,honey)
  }
}
function tower(b,variant,seed){
  const {roof,stone,house,frame,win,door,sides,lantern,vine}=kit(b,variant,seed)
  const p=roof(2)
  stone(7,7,34,34,0,26)
  sides(7,7,34,34,(f,j)=>{
    if(j===0||j===2)door(f,17,2)
    else win(f,17,10,false,12)
    for(const u of [0,30]){
      f(u,0,0,4,3,26,rock)
      for(const z of [0,7,16,23])f(u-1,0,z,6,4,2,chalk)
    }
    if(j%2===0)lantern(f,7,14)
    vine(f,27,24,8)
  })
  function spire(z,r,h){
    for(let i=0;i<h;i++){
      const a=Math.max(1,Math.round(r*Math.pow(1-i/h,1.45)))
      const col=p[[1,3,4,3,2][i%5]]
      if(z===61&&a>3){
        for(const side of [-a,a-2]){
          b(24+side,24-a,z+i,2,2*a,1,col)
          b(26-a,24+side,z+i,2*a-4,2,1,col)
        }
      }else b(24-a,24-a,z+i,2*a,2*a,1,col)
      for(const x of [-a,a-1])for(const y of [-a,a-1])
        b(24+x-1,24+y-1,z+i,2,2,1,i%4===2?gilt:cedar)
    }
  }
  spire(26,23,21)
  house(9,9,30,30,32,26,cream)
  sides(9,9,30,30,(f,j)=>{
    // Inset numeral markers and asymmetric brass hands.
    for(let i=-9;i<=9;i++){
      const len=Math.floor(Math.sqrt(90-i*i))
      f(15-len,2,46+i,2*len+1,2,1,beam)
      if(len>1&&Math.abs(i)<9)f(16-len,4,46+i,2*len-1,1,1,gilt)
      if(len>2&&Math.abs(i)<8)f(17-len,5,46+i,2*len-3,1,1,cream)
    }
    for(const [x,y] of [[0,6],[0,-6],[-6,0],[6,0]])f(15+x,6,46+y,1,1,1,cedar)
    f(15,6,46,1,1,6,ink)
    for(let i=0;i<4;i++)f(15+i,6,46-i,2,1,1,ink)
    f(14,7,45,3,1,3,honey)
  })
  b(3,3,58,42,42,2,beam)
  b(2,2,60,44,44,1,honey)
  planks(b,8,8,61,32,32,seed)
  for(const x of [16,29]){
    b(x,15,62,2,18,2,beam)
    b(x,23,62,2,2,12,oak)
  }
  b(16,23,74,15,2,2,beam)
  for(let i=0;i<5;i++){
    const r=5-Math.floor(i/2)
    b(24-r,24-r,64+i*2,r*2,r*2,2,i===0?gilt:i%2?cedar:honey)
  }
  b(23,23,62,2,2,2,iron)
  spire(61,23,32)
  b(23,23,91,2,2,12,honey)
  b(22,22,94,4,4,4,gilt)
  b(24,23,99,8,1,4,gems[Math.abs(variant|0)%3])
  b(32,23,98,3,1,3,gems[Math.abs(variant|0)%3])
}
function shop(b,variant,seed){
  const {roof,roll,frame,houseBase,win,awning,lantern,vine,gable,dormer,sign}=kit(b,variant,seed)
  const p=roof(2)
  houseBase(6,6,52,32,27)
  const f=frame(6,6,52,32)
  lantern(f,20,14)
  awning(f,1,21,19,p,10)
  for(let j=0;j<2;j++){
    f(2,5,1+6*j,16,3,6,beam)
    for(let k=0;k<7;k++)f(3+2*k,8,2+6*j,2,1,3+roll(2),[gems[0],honey,gems[1],leaf,cream,gems[2]][roll(6)])
  }
  f(2,5,13,16,4,1,cedar)
  sign(f,40,12,true)
  gable(2,2,60,40,27,21,p)
  dormer(25,27,29,p)
  for(const s of [1,3]){
    const side=frame(6,6,52,32,s)
    win(side,16,30,false,7)
    vine(side,3,25,8)
  }
}
function booth(b,variant,seed,produce=false){
  const {roof,roll,V}=kit(b,variant,seed)
  const p=roof(produce?1:0)
  b(4,4,0,40,24,2,beam)
  for(let x=4;x<43;x+=4)b(x,4,2,3,24,1,cedar)
  for(const x of [4,42])for(const y of [4,22]){
    b(x,y,0,2,2,26,beam)
    b(x,y+2,3,1,1,20,cedar)
    b(x-1,y-1,0,4,4,4,oak)
    b(x-1,y-1,20,4,4,2,oak)
    b(x-1,y-1,22,4,4,1,honey)
  }
  // Ridged striped canopy with scalloped valance on both eaves.
  for(let x=0;x<48;x+=6){
    const white=x%12===6
    for(let y=0;y<28;y+=2){
      const jet=Math.abs(y-13)
      const z=31-Math.floor(jet*.60)
      b(x,y,z,6,2,3,white?cream:p[3])
      b(x,y,z+2,1,2,1,white?peach:p[2])
      if(y===12||y===14)b(x,y,z+3,6,2,1,white?cream:p[5])
    }
    for(const y of [0,27]){
      b(x,y,21,6,1,4,white?milk:p[2])
      b(x+1,y,20,4,1,1,white?milk:p[2])
    }
  }
  for(const y of [4,22])b(2,y,22,44,2,2,oak)
  b(4,21,2,40,9,6,beam)
  for(let x=5;x<43;x+=4)b(x,30,2,3,1,6,x%8===1?cedar:oak)
  b(3,20,8,42,11,1,honey)
  b(4,2,2,40,3,7,cedar)
  for(let i=0;i<3;i++){
    const x=5+13*i
    b(x,21,9,12,9,2,oak)
    b(x,22,10,12,7,1,ink)
    if(produce){
      const color=['#e84046','#ff942e','#97bf4d'][(i+V)%3]
      for(let row=0;row<2;row++)for(let j=0;j<3;j++){
        const u=x+j*4+roll(2),v=22+row*3
        b(u,v,11,3,3,2,color)
        b(u+1,v+1,13,2,1,1,i===2?lime:leaf)
      }
    }else{
      for(let j=0;j<3;j++){
        const u=x+4*j,hh=2+roll(3)
        b(u,24,11,3,4,hh,gems[(i+V)%3])
        b(u+1,25,11+hh,1,2,2,cream)
        b(u,25,13+hh,3,2,1,gilt)
      }
    }
  }
  for(let i=0;i<5;i++){
    const x=8+i*7,h=3+roll(5)
    b(x,4,9,4,3,h,[honey,roofs[V][3],leaf,rock,gems[1]][i])
    b(x,4,9+h,4,3,1,cream)
  }
}


// Remove the volume of each room before the renderer clips the model.
// Splitting a solid into disjoint boxes preserves the material of its outside
// faces, including existing masonry, projecting floors and the door recesses.
function excavate(draw,holes){
  return (x,y,z,w,d,h,color)=>{
    const split=(x,y,z,X,Y,Z,i)=>{
      while(i<holes.length){
        const [u,v,t,U,V,T]=holes[i++]
        if(X<=u||Y<=v||Z<=t||x>=U||y>=V||z>=T)continue
        if(x<u){split(x,y,z,u,Y,Z,i);x=u}
        if(X>U){split(U,y,z,X,Y,Z,i);X=U}
        if(y<v){split(x,y,z,X,v,Z,i);y=v}
        if(Y>V){split(x,V,z,X,Y,Z,i);Y=V}
        if(z<t)split(x,y,z,X,Y,t,i)
        if(Z>T)split(x,y,T,X,Y,Z,i)
        return
      }
      draw(x,y,z,X-x,Y-y,Z-z,color)
    }
    split(x,y,z,x+w,y+d,z+h,0)
  }
}

// Planks sit on a dark subfloor. Staggered ends, scarf joints and nail
// heads are geometry so the grain rotates together with the building.
function planks(b,x,y,z,w,d,seed){
  const wood=['#ae623f','#bb7245','#c6814c','#ba6d43','#a6593a']
  b(x,y,z,w,d,1,'#824634')
  for(let j=0;j<d;j+=4){
    const width=Math.min(4,d-j)
    let i=0
    while(i<w){
      const k=(j*37+i*11+seed)>>>0
      const length=Math.min(w-i,i===0?7+k%12:15+k%8)
      if(length>1){
        b(x+i,y+j,z,length-1,Math.max(1,width-1),1,wood[k%wood.length])
        if(length>5)b(x+i+2,y+j,z,length-5,1,1,k%3?'#d48c54':'#e09b5a')
        if(length>7&&width>2)b(x+i+1,y+j+1,z,1,1,1,oak)
      }
      i+=length
    }
  }
}

function furnished(build,rooms){
  return (b,v=0,seed=0)=>{
    const holes=[]
    for(const [x,y,X,Y,z,Z,use,doors=[]] of rooms){
      holes.push([x,y,z,X,Y,Z])
      for(const [u,back] of doors){
        holes.push([u-5,back?y-2:Y,z,u+5,back?y:Y+2,z+14])
      }
    }
    build(excavate(b,holes),v,seed)
    const {frame,roll,V}=kit(b,v,seed)
    const cloth=['#b83f47','#217e78','#5c508e'][V]
    for(const [x,y,X,Y,z,Z,use,doors=[]] of rooms){
      const w=X-x,d=Y-y,h=Z-z,F=z+1
      const a=(u,t,k,l,m,n,c)=>b(x+u,y+t,F+k,l,m,n,c)
      const center=Math.floor(w/2),mid=Math.floor(d/2)
      // The landing opens onto the stair from the lower room.
      const landing=use==='guest'
      const surface=landing?excavate(b,[[x+3,y+4,z,x+13,y+21,z+1]]):b
      planks(surface,x,y,z,w,d,seed)
      for(const [u,back] of doors){
        const t=back?y-2:Y
        b(u-5,t,z,10,2,1,cedar)
        for(const i of [-6,5])b(u+i,t,F,1,2,13,oak)
        b(u-6,t,z+14,12,2,1,beam)
        b(u-4,back?t-1:t+2,F,8,1,11,oak)
        for(const m of [2,8])b(u-4,back?t-1:t+2,F+m,8,1,1,beam)
      }
      // Half-timbered inner walls. A pair of lit panes and a deep sill
      // read from inside the cut without changing the exterior shutters.
      for(let side=0;side<4;side++){
        const wall=frame(x,y,w,d,side)
        const L=wall.L,n=Math.max(1,Math.round(L/17))
        const inset=(u,k,l,m,t,c)=>wall(u,-m,F+k,l,m,t,c)
        const blocked=u=>doors.some(([q,back])=>side===(back?2:0)&&Math.abs(x+u-q)<7)
        for(let i=0;i<=n;i++){
          const u=Math.round((L-2)*i/n)
          if(blocked(u+1))continue
          inset(u,0,2,2,h-1,beam)
          inset(u,1,1,3,h-3,oak)
          inset(u,h-4,2,3,2,cedar)
        }
        for(let i=0;i<n;i++){
          const u=Math.round(L*(i+.5)/n)
          if(blocked(u)||use==='clock')continue
          inset(u-4,5,8,1,10,beam)
          for(const col of [-3,1])inset(u+col,6,2,1,8,glass)
          inset(u-3,9,6,1,1,oak)
          inset(u-5,4,10,2,1,cedar)
        }
        inset(0,h-3,L,2,2,beam)
        inset(0,h-2,L,2,1,cedar)
      }
      function rug(u,t,l,m){
        a(u,t,0,l,m,1,ink)
        a(u+1,t+1,0,l-2,m-2,1,honey)
        a(u+2,t+2,0,l-4,m-4,1,cloth)
        for(let i=2;i<l-1;i+=3)for(const k of [-1,m])a(u+i,t+k,0,1,1,1,cream)
        for(let i=-2;i<=2;i++){
          const q=3-Math.abs(i)
          a(u+Math.floor(l/2)-q,t+Math.floor(m/2)+i,0,2*q,1,1,gilt)
        }
      }
      function desk(u,t,l,m,k=6){
        for(const j of [u,u+l-2])for(const r of [t,t+m-2])a(j,r,0,2,2,k-1,beam)
        a(u-1,t-1,k-2,l+2,m+2,1,oak)
        a(u-1,t-1,k-1,l+2,m+2,1,cedar)
        a(u,t,k-1,l,1,1,honey)
      }
      function shelves(u,t,n,books){
        a(u,t,0,n,3,14,beam)
        for(const k of [1,6,11]){
          a(u,t,k,n,5,1,cedar)
          for(let j=1;j<n-2;j+=3){
            const c=[pine,gems[0],honey,gems[2],leaf,cream][roll(6)]
            a(u+j,t+3,k+1,2,2,2+roll(3),c)
            if(!books)a(u+j,t+3,k+4,1,1,1,glass)
            else a(u+j,t+4,k+2,2,1,1,gilt)
          }
        }
      }
      function partition(u,t,n){
        const gap=Math.floor(n/2)-5
        for(const [offset,len] of [[0,gap],[gap+10,n-gap-10]]){
          a(u+offset,t,0,len,2,h-2,peach)
          for(const i of [offset,offset+len-2])a(u+i,t-1,0,2,4,h-2,beam)
          a(u+offset,t,h-3,len,2,1,cedar)
        }
        a(u+gap,t,h-6,10,2,4,beam)
        a(u+gap-1,t-1,h-6,12,4,1,oak)
      }
      function bed(u,t){
        a(u,t,0,11,16,3,beam)
        a(u,t,3,11,15,2,cream)
        a(u,t+5,4,11,11,2,cloth)
        a(u,t+6,6,11,1,1,honey)
        a(u+2,t+1,5,7,3,1,'#fff4d2')
        a(u-1,t-1,0,13,2,8,oak)
      }
      if(use==='hall'){
        shelves(42,1,17,false)
        desk(39,10,19,4,8)
        for(let j=0;j<3;j++){
          const u=41+j*6
          a(u,17,0,2,2,4,beam)
          a(u-1,16,4,4,4,1,cloth)
          a(u,11,8,2,2,2,cream)
        }
        // Cantilevered joists carry the wider upper rooms.
        for(const u of [-2,w])a(u,-2,h-3,2,d+4,2,beam)
        for(const t of [-2,d])a(-2,t,h-3,w+4,2,2,oak)
        for(const u of [3,w-7])for(const t of [-2,d])a(u,t,h-3,4,2,2,cedar)
        // Open staircase and a landing supported on exposed joists.
        for(let j=0;j<11;j++){
          a(1,22-j*2,0,9,2,2+j*2,oak)
          a(1,22-j*2,1+j*2,9,2,1,cedar)
        }
        rug(19,14,19,22)
        // A long trestle with paired benches, tankards and warm bread.
        desk(22,17,11,6,7)
        for(const t of [14,25])desk(23,t,9,2,4)
        for(const u of [23,30]){
          a(u,18,7,2,2,3,honey)
          a(u,18,10,2,2,1,cream)
          a(u+1,21,7,2,2,1,chalk)
        }
        a(26,19,7,3,3,1,peach)
        a(26,20,8,3,1,1,honey)
        desk(9,29,11,5)
        for(const t of [26,36])desk(10,t,9,2,4)
        for(const u of [15,46]){
          for(const t of [8,29])a(u,t,0,3,3,h-1,beam)
          a(u,0,h-3,3,d,2,oak)
          a(u,0,h-2,2,d,1,cedar)
        }
        partition(19,7,24)
      }
      if(use==='guest'){
        for(const u of [35,51])bed(u,5)
        partition(29,24,w-29)
        rug(15,14,13,23)
        desk(40,31,13,6)
        for(const u of [2,13])a(u,4,0,1,17,4,oak)
        a(3,3,0,10,1,4,cedar)
        a(3,3,-1,10,2,1,cedar)
      }
      if(use==='home'||use==='books'||use==='smith'){
        if(use==='home'){
          bed(3,3)
          partition(0,20,19)
          rug(18,6,13,15)
          desk(34,8,9,6)
        }else if(use==='books'){
          for(const u of [3,24])shelves(u,1,20,true)
          desk(5,13,13,5)
          a(8,14,6,6,4,1,cream)
          a(11,14,7,1,4,1,honey)
          rug(20,10,12,16)
          shelves(34,12,12,true)
        }else{
          partition(23,12,27)
          desk(6,7,14,6)
          a(6,6,6,13,3,1,iron)
          for(let i=0;i<5;i++)a(7+i*2,7,7,1,5,1,chalk)
          a(34,20,0,11,10,5,slate)
          a(35,21,5,9,8,1,coal)
          for(let i=0;i<12;i++)a(36+roll(7),22+roll(6),6,2,2,1+roll(3),i%2?glass:gilt)
        }
        for(const u of [13,w-15]){
          a(u,0,h-3,2,d,2,oak)
          a(u,0,h-2,2,d,1,cedar)
        }
      }
      if(use==='clock'||use==='bell'){
        for(const u of [4,w-7])a(u,mid,0,3,3,h-1,beam)
        a(4,mid,h-4,w-8,3,3,oak)
        a(center-1,mid,4,2,2,h-7,iron)
        for(let k=-4;k<=4;k++){
          const span=5-Math.floor(Math.abs(k)*.7)
          a(center-span,mid-1,7+k,span*2,4,1,k===-4?cedar:honey)
        }
        for(let i=0;i<8;i++)a(2,3+2*i,0,7,2,1+i*2,i%2?oak:cedar)
        if(use==='clock'){
          // Wood escapement with a brass crown driving both clock faces.
          a(0,mid,13,w,2,2,iron)
          a(center,0,13,2,d,2,iron)
          for(let i=0;i<16;i++){
            const angle=i*Math.PI/8
            const dx=Math.round(Math.cos(angle)*7),dy=Math.round(Math.sin(angle)*7)
            a(center+dx-1,mid+dy-1,13,3,3,i%2?2:3,i%2?honey:cedar)
          }
          a(center-1,mid-1,15,4,4,2,gilt)
        }
      }
    }
  }
}

export const buildings={
  inn:{name:'烛火酒馆',w:5,d:4,make:furnished(inn,[
    [9,9,71,52,2,25,'hall',[[40,false],[40,true]]],
    [7,7,73,53,25,44,'guest']
  ])},
  forge:{name:'潮汐锻坊',w:4,d:4,make:furnished(forge,[[7,8,57,39,1,27,'smith',[[31,false]]]])},
  cottage:{name:'晴麦小屋',w:4,d:3,make:furnished(cottage,[[8,8,56,38,2,24,'home',[[32,false]]]])},
  tower:{name:'星晷钟楼',w:3,d:3,make:furnished(tower,[
    [9,9,39,39,2,31,'bell',[[24,false],[24,true]]],
    [11,11,37,37,31,58,'clock']
  ])},
  shop:{name:'鸢尾书铺',w:4,d:3,make:furnished(shop,[[8,8,56,36,2,27,'books',[[32,false]]]])},
  stall:{name:'药剂摊',w:3,d:2,make:booth},
  market:{name:'鲜果摊',w:3,d:2,make:(b,v,s)=>booth(b,v,s,true)}
}
