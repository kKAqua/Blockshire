// BlockShire · Wildlife study 01. Logical grid, no bitmap filtering.
export const faces=['front','side','back'], actions=['idle','walk']
export const timing={idle:220,walk:110}, cell=40
// Ink, shadow, mids, light, markings, highlight, accent shadow / mids / light.
const colors=[
'263439 217365 36ae75 76df83 d1f9a3 fffbdc 286439 71be39 c9ef64',
'432b40 b98993 f1cebf fff1d8 fff8e8 fffff0 237451 57bc68 bdea78',
'452634 814137 c87436 f1ab4b ffe2a1 fff6cd b74220 f99421 ffee6a',
'382739 743e3e ab6241 dd8e4f ffdf9c fff6d6 126053 32b879 99f2a4',
'302840 31625b 5c9b54 90c957 fce492 fff9ba 865128 db9035 ffdf70',
'47253b 982d33 e45837 ff9160 ffdb93 fff5bd 613334 9c5a36 df9b4c',
'462337 c54721 fe832b ffce37 ffee83 fffbdc 156267 12b4a1 82e07d',
'22293d 207275 47b6a5 8bdeaa ffedb7 ffffe3 243e70 417cc3 8be8ef',
'462343 b13055 f65565 ff9871 ffe696 fffcdf 833765 e9497b ffbb6b',
'2e2147 34377c 4868ba 74ade0 b6f3ef fffcee 1f607d 2eb3c0 8efbde',
'30294f 7c89bf bdd5f0 f3fbff e4f9ff ffffff 55579e 8b9fe1 b4ffff',
'382844 828abe c1d5eb f8faff fff7df ffffff 426198 5c9bdb 9fe7ff',
'302742 373369 525393 998dd3 fff1dc fffff5 16677c 34b9bc 98ffdd',
'272339 3a416d 5778a9 84aada e3f2fa ffffff 433679 8d72df d6bfff',
'242445 3c5396 5790cc 96d9f1 e4ffff ffffff 563590 8b73e8 d3c9ff'
].map(s=>s.split(' ').map(c=>'#'+c).concat('#fc9482','#fff18b','#614155'))
const wave=[0,1,1,1,0,-1,-1,0],breath=[0,0,-1,-1,-1,0,0,0]
export function pixels(id,face,action,frame){
  const pal=colors[id-1],side=face==='side',back=face==='back',walk=action==='walk',f=frame&7
  const g=Array(cell*cell).fill(null)
  const P=(x,y,c=0)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<cell&&y>=0&&y<cell)g[x+cell*y]=pal[c]||c}
  function row(x,y,n,c){for(let i=0;i<n;i++)P(x+i,y,c)}
  function path(c,...a){
    let [x,y]=a
    for(let k=2;k<a.length;k+=2){
      const X=a[k],Y=a[k+1],n=Math.max(Math.abs(x-X),Math.abs(y-Y),1)
      for(let i=0;i<=n;i++)P(x+(X-x)*i/n,y+(Y-y)*i/n,c)
      x=X;y=Y
    }
  }
  // Rounded pixel clusters. Optional contour and two lower-right shadow bands.
  function oval(x,y,w,h,c,e,m,s){
    for(let j=-h;j<=h;j++)for(let i=-w;i<=w;i++){
      const t=(i/(w+.28))**2+(j/(h+.28))**2
      if(t>1)continue
      const k=i*.34/w+j*.84/h
      P(x+i,y+j,k>.68&&s!=null?s:k>.32&&m!=null?m:c)
    }
    if(e!=null){
      for(let j=-h;j<=h;j++){
        const i=Math.floor((w+.28)*Math.sqrt(1-(j/(h+.28))**2))
        P(x+i,y+j,e);P(x-i,y+j,e)
      }
      for(let i=-w;i<=w;i++){
        const j=Math.floor((h+.28)*Math.sqrt(1-(i/(w+.28))**2))
        P(x+i,y+j,e);P(x+i,y-j,e)
      }
    }
  }
  const fur=(x,y,w,h,c=3)=>oval(x,y,w,h,c,0,c-1,c-2)
  const gem=(x,y,c=7)=>{path(0,x,y-3,x+2,y,x,y+3,x-2,y,x,y-3);row(x-1,y,3,c);P(x,y-1,c+1);P(x,y+1,c-1);P(x,y,c+1)}
  function leaf(x,y,d){
    path(0,x,y,x+d,y-3,x+5*d,y-4,x+4*d,y-1,x,y)
    for(let j=0;j<3;j++)for(let i=1;i<4;i++)P(x+d*(i+(j===0)),y-3+j, j?7:8)
    path(6,x,y,x+3*d,y-2)
  }
  const blink=!walk&&f===6
  function eye(x,y,d=1){
    if(blink)row(x-1,y,3,0)
    else{row(x-1,y-1,2,0);row(x-1,y,2,0);row(x-1,y+1,2,0);P(x-1,y-1,5)}
    row(x+(d>0?1:-3),y+2,2,9)
  }
  const sway=wave[f],lag=wave[(f+6)&7],lift=walk?[0,-1,-1,0,0,-1,-1,0][f]:breath[f]
  const dirs=[-1,1],x=19,near=side?[1]:dirs
  if(id===1||id===11){
    const snow=id===11,hop=walk?[0,0,2,5,6,4,2,0][f]:0
    const y=26-hop+(walk?0:lift),h=walk?[7,6,8,9,9,8,8,7][f]:8-lift
    const w=(snow?17:18)-h,top=y+8-2*h,b=y+8-h
    if(snow)for(const d of dirs)oval(x+d*5,y+7,3,2,7,0,6)
    fur(x,b,w,h)
    if(snow)for(let i=0;i<5;i++){
      const dx=[-8,-5,0,5,8][i],dy=[1,-4,-6,-4,1][i]
      fur(x+dx,b+dy,3,3)
      oval(x+dx-(i-2),b+dy+2,3,2,3)
    }
    else{
      oval(x-4,b-3,2,1,4);P(x-7,b,5);P(x-3,b-4,5)
      row(x-4,y+6,7,2);row(x-5,y+5,4,3)
    }
    if(!back){
      const cx=x+(side?4:0)
      for(const d of dirs)eye(cx+d*(side?3:4),b+1,d)
      path(0,cx-1,b+3,cx,b+4,cx+1,b+3)
    }else{row(x-4,b+2,3,4);row(x+1,b+3,2,4)}
    if(snow){
      path(6,x-4,top,x-6+sway,top-5,x,top-1,x+5+sway,top-5,x+4,top)
      gem(x,top-2+lag)
      for(const d of dirs){P(x+12*d,b+sway,8);P(x+13*d,b+sway-1,5)}
    }else{
      path(6,x,top+1,x+lag,top-4);path(7,x+1,top+1,x+lag+1,top-3)
      for(const d of dirs)leaf(x+lag,top-3+d*sway,d)
    }
    return g
  }
  if(id===6){
    const y=24+lift,z=x+(walk?sway:0)
    for(const d of dirs)for(let i=0;i<3;i++){
      const dy=walk?wave[(f+i*2+(d===1?4:0))&7]:0
      const a=x+d*(14-i*2)+dy
      path(0,z+d*5,y+1+i,a,27+i*2+dy,a+d,30+i*2+dy,a,30+i*2+dy,a-d,28+i*2+dy,z+d*4,y+4+i)
      path(2,z+d*6,y+2+i,a-d,27+i*2+dy,a,29+i*2+dy)
    }
    fur(z-Number(side)*2,y-3,9,9,8)
    for(const d of dirs)path(6,z+d*3,y-10,z+d*5,y-7,z+d*6,y-4)
    oval(z-2,y-10,4,2,4,6);row(z-3,y-11,3,5)
    leaf(z,y-10,lag>0?1:-1)
    if(!back){
      const a=z+(side?4:0)
      fur(a,y+3,8,5);oval(a,y+5,5,2,4)
      for(const d of dirs){fur(a+4*d,y-1,2,3);eye(a+4*d,y-1,d)}
      path(0,a-1,y+3,a,y+4,a+1,y+3)
    }else for(const d of dirs)oval(z+2*d,y-2,1,2,6)
    for(const d of near){
      const a=z+d*13,b=y+1+sway*d
      fur(a,b,4,4);path(0,a-2*d,b-4,a,b-1,a+2*d,b-4)
      row(a-2,b-2,2,4)
    }
    return g
  }
  if([7,9,13].includes(id)){
    const owl=id===13,fire=id===9,by=(fire?20:23)+(walk?[0,-1,-2,-2,-1,0,1,1][f]:lift)
    const cx=x+(side?2:0),cy=by-6,beat=walk?[-2,1,3,4,3,0,-3,-4][f]:lag
    function tail(){
      for(const d of [-1,1,0]){
        const end=by+(fire?13:10)-Math.abs(d)*2
        const tx=x+d*4-(side?8:0)+lag+(!walk&&f===3?1:0)
        for(let j=0;j<4;j++){
          const dx=Math.round((tx-x)*j/3),dy=Math.round((end-by-1)*j/3)
          fur(x+dx,by+dy,2,j===3?2:3,d?7:3)
        }
        P(tx, end,d?8:4)
      }
    }
    function wing(d){
      const a=x+d*4,b=by-2
      const reach=walk?10:4,rise=walk?beat*3:6+beat
      for(let i=0;i<3;i++){
        const u=a+d*(reach-2*i),v=b+rise+2*i
        for(let j=-2;j<=2;j++)for(let k=-1;k<=1;k++)path(Math.abs(j)===2?0:j<0?8:7,a+k,b+2*i+j,u+k,v+j)
        P(u+d,v,0);P(u,v,4)
      }
      fur(a+d*2,b+2,3,4);row(a+d*2-1,b+2,2,4)
    }
    if(fire)for(let j=-1;j<=1;j++){const tx=x+lag*2+j*5-(side?7:0);path(7,x,by,tx,by+15);gem(tx,by+14,7)}
    if(!back)tail()
    for(const d of dirs)oval(x+d*3,by+6+(walk?d*sway:0),2,1,10,0)
    if(walk)for(const d of dirs)wing(d)
    fur(x,by,7,7)
    if(!back){
      oval(cx,by,5,5,4,null,3)
      for(const d of dirs){row(cx-1+2*d,by+1,2,2);P(cx+2*d,by+2,2)}
    }
    if(!walk)for(const d of near)wing(side?-1:d)
    if(back)tail()
    const a=owl?9:7
    fur(cx,cy,a,7)
    if(owl){
      for(const d of dirs){
        path(0,cx+d*8,cy-2,cx+d*9,cy-8,cx+d*4,cy-6)
        path(8,cx+d*7,cy-3,cx+d*8,cy-6,cx+d*5,cy-5)
      }
    }else for(const d of [-1,1]){
      const u=cx+d*2+lag
      fur(u,cy-7,2,d===1?4:3,fire?8:3)
      P(u,cy-9,4)
    }
    if(!back){
      for(const d of near){
        const q=cx+(side?2:4)*d
        oval(q,cy+1,owl?4:3,owl?4:3,4)
        if(owl&&!blink){oval(q,cy+1,2,2,0);row(q-1,cy+2,3,8);P(q-1,cy,5)}
        else eye(q,cy+1,d)
      }
      const beak=cx+(side?a:0)
      oval(beak,cy+2,side?2:1,2,10,0,2);P(beak,cy+4,0)
      if(fire){path(7,cx,cy-9,cx-3,cy-9,cx-3+lag,cy-11);P(cx-3+lag,cy-11,4);for(const d of near)path(8,cx+5*d,cy+2,cx+9*d,cy,cx+7*d,cy+3)}
      if(fire||owl)gem(cx+(side?4:0),cy-4)
    }else for(const d of dirs){path(2,cx+d*5,cy,cx+3*d,cy+2,cx+d,cy);P(cx+4*d,cy-2,4)}
    return g
  }
  const rabbit=id===2,bear=id===3,stag=id===4,dragon=id===5||id===15,turtle=id===8,sea=id===10,fox=id===12,wolf=id===14
  const h=stag?6:turtle?4:sea?5:7
  const jump=rabbit&&walk?[0,1,2,3,3,2,0,0][f]:0
  const by=(stag?23:turtle?26:rabbit?24:sea?24:bear?23:22)+lift-jump, bx=x-(side?1:0)
  const hx=x+(side?(turtle?10:7):0)+(walk&&!side?sway:0)
  const hy=by-(stag?7:turtle?1:6)+(walk?0:lag>0?1:0)
  const stride=[3,2,1,-1,-3,-3,-1,2],step=[0,0,0,0,0,1,3,2]
  function paw(d,front){
    const far=side&&d<0
    const p=(f+(d>0?4:0)+(front?0:4))&7
    let u=bx+(side?(front?6:-6):d*(front?4:6))
    let v=(far?33:front===!back?35:33)-jump
    const reach=!walk?0:rabbit?(front?1:-1)*Math.sign(jump):stride[p]
    const toe=u+(side?reach:0),bottom=v-(walk&&!rabbit?step[p]:0)+(!side?Math.round(reach*.55)*(back?-1:1):0)
    const knee=u+Math.round((toe-u)*.5)+(front?-1:1)*Number(side)
    const a=by+1,b=Math.round((a+bottom)/2),w=stag?1:2
    for(let i=-w;i<=w;i++)path(Math.abs(i)===w?0:far?1:i>0?2:3,u+i,a,knee+i,b,toe+i,bottom-1)
    const sock=stag?1:far?2:4
    oval(toe+(side?1:0),bottom-1,rabbit&&!front?3:2,1,sock,0)
    if(!stag)row(toe-1+Number(side),bottom-1,3,sock)
    P(toe+Number(side),bottom-2,sock)
  }
  function tail(){
    const tx=bx-(side?8:0),ty=by+(back?3:-1),sign=side?-1:1
    if(turtle)return
    if(rabbit||bear||stag){
      const c=stag?3:bear?3:4
      oval(tx+(side?-1:lag),ty-1+lag,rabbit?4:3,rabbit?4:3,c,0,rabbit?2:1)
      row(tx-1+(side?-1:lag),ty-3+lag,2,5)
      return
    }
    const wide=fox||wolf
    const n=side?8:11
    for(let j=0;j<=n;j++){
      const t=j/n,dx=Math.round(sign*t*(side?4:10)+t*sway),dy=Math.round((wide?12:8)*t*t-2*Math.sin(t*3)+t*lag)
      const w=wide?(j===n?2:Math.round(3+Math.sin(t*3))):j<3?3:2
      const a=tx+dx,b=ty-dy
      oval(a,b,w,w,j>n-3?(wide?4:8):3,0,j>n-3?(wide?2:7):2)
      if(j>0)oval(a-Math.sign(sign),b+1,w-1,w-1,j>n-3?(wide?4:8):3,null,j>n-3?(wide?2:7):2)
      if(wide&&j===n-1)path(2,a-1,b,a,b+2,a+1,b+1,a+2,b+3)
      if(wide&&j===n)row(a-1,b-1,2,5)
      if(j===n&&(dragon||sea))gem(a,b-2)
    }
  }
  if(!back)tail()
  if(side){paw(-1,false);paw(-1,true)}
  else for(const d of dirs)paw(d,back)
  if(side){paw(1,false);paw(1,true)}
  else for(const d of dirs)paw(d,!back)
  function ears(){
    for(const d of dirs){
      const a=hx+d*(side?4:6),b=hy-4
      if(sea){
        const u=a+4*d
        for(let j=0;j<=5;j++)path(j===0||j===5?0:j===2?8:7,a,b+j+2,u,b+j-2)
        path(8,u,b,u+d,b-1,u+d,b-3)
      }else if(rabbit){
        const ex=a+d*2+(side?-2:0)+lag,ey=b-8+sway*d
        for(let j=-2;j<=2;j++)path(Math.abs(j)===2?0:j===0&&!back?9:j>0?2:3,a+j,b+2,ex+j,ey)
        row(ex-1,ey-1,3,0);row(ex-1,ey,3,3)
      }else if(bear){
        fur(a,b-1+d*sway,4,4);if(!back)oval(a,b-1+d*sway,2,2,1)
      }else if(!turtle){
        const fin=sea||dragon,q=a+d*(fin?5:stag?4:2),r=b-(fin?1:stag?2:5)+d*lag
        for(let j=0;j<5;j++)path(j===0||j===4?0:j===2?(fin?8:back?2:9):fin?7:3,a+d*(j-2),b+j,q,r+j/2)
        path(0,q,r,q,r+2)
        if(stag||dragon){
          const k=hx+d*(side?3:4),l=hy-6
          for(let j=-1;j<=1;j++)path(j===0?8:0,k+j,l,k+j+d*2,l-3,k+j+d*2,l-(stag?7:4))
          if(stag){
            path(0,k+d*2,l-3,k+d*5,l-5,k+d*5,l-7)
            path(7,k+d*2,l-2,k+d*5,l-4,k+d*5,l-6)
            P(k+d*2,l-7,8)
          }
        }
      }
    }
  }
  function head(){
    ears()
    const w=turtle?5:stag?7:8,r=turtle?5:7
    fur(hx,hy,w,r)
    if(!back&&side)oval(hx+1,hy+1,5,4,3,null,2)
    if(back){
      for(const d of dirs){row(hx+d*3-1,hy+1,2,2);P(hx+d*5,hy,4)}
      return
    }
    const m=hx+(side?w-1:0),z=hy+(turtle?2:3)
    if(fox||wolf||stag)for(const d of near){
      const a=hx+d*(side?2:5)
      path(4,a-2,hy+2,a,hy+3,a+3,hy+1)
      row(a-2,hy+3,5,4)
    }
    if(!turtle)oval(m,z,side?3:4,2,4,side?0:null)
    if(side&&!turtle){path(4,hx-2,hy+2,hx+3,hy+3,hx+5,hy+1);row(hx+1,hy+4,5,4);row(hx,hy+3,6,4);path(2,hx-5,hy-1,hx-4,hy,hx-3,hy-1)}
    if(!turtle){row(m-1+Number(side),z-1,side?3:2,0);P(m+Number(side),z,0);P(m-1,z+1,11)}
    else path(0,m-1,z,m,z+1,m+1,z)
    for(const d of near){
      const a=hx+(side?(turtle?1:3):turtle?3:4)*d
      eye(a,hy,d)
      if(!rabbit&&!turtle)row(a-1,hy-3,2,4)
    }
    if(sea){for(const d of near){row(hx+d*6-1,hy+3,2,8);P(hx+d*7,hy+2,8)};path(8,hx,hy-6,hx+1,hy-10,hx+3,hy-11);oval(hx+4,hy-11,2,2,8,0,7);P(hx+3,hy-12,5)}
    if(wolf||stag||dragon)gem(hx+(side?4:0),hy-5)
    if(id===15||wolf)for(const d of near){path(8,hx+6*d,hy+1,hx+10*d,hy-1,hx+8*d,hy+3,hx+6*d,hy+4);P(hx+8*d,hy+1,7)}
    if(id===5)leaf(hx-2,hy-7,-1)
    if(bear){
      path(8,hx-4,hy-5,hx+1,hy-5,hx+1,hy-3);row(hx-3,hy-6,3,10);P(hx-2,hy-4,8)
      row(hx-5,hy+2,2,2)
    }
    if(fox||wolf){
      for(const d of dirs){
        const a=hx+6*d,b=hy-5
        const ot=b-5+(d*lag<0?1:0)
        for(let j=0;j<=6;j++)for(let i=0;i<=j;i++)P(a+d*(1-i),ot+j, j===0||i===0||i===j?0:3)
        path(wolf?1:9,a,ot+2,a,ot+4,a-d,ot+4)
        path(3,a-4*d,ot+6,a,ot+6)
        P(a-5*d,ot+6,3);P(a-6*d,ot+6,3)
      }
      for(const d of near){
        const q=hx+(side?3:4)*d
        path(2,q-2,hy-3,q-1,hy-4,q+1,hy-4)
        P(q+2*d,hy+2,9)
      }
    }
    if(rabbit){
      const a=hx-5,b=hy-8+sway
      for(const d of dirs)for(const k of dirs)oval(a+2*d,b+2*k,2,2,8,6,7)
      row(a-1,b,3,10);P(a,b-1,4)
    }
  }
  if(back)head()
  fur(bx,by,side?10:8,h)
  if(!back&&!turtle)oval(bx+(side?4:0),by+2,5,4,4,null,2)
  if(turtle){
    const q=bx-(side?1:0)
    fur(q,by-3,10,7,8)
    for(const d of dirs)oval(q+d*6,by-3,3,4,7,6,6)
    oval(q,by-4,4,4,7,6);row(q-2,by-6,3,8);row(q-2,by-7,2,5)
    row(q-7,by+1,15,4)
    for(const d of dirs)oval(q+6*d,by-13+d*lag,2,2,7,8,6),P(q+6*d-1,by-14+d*lag,5)
  }else if(dragon||sea){
    for(const d of (side?[-1]:dirs)){
      const a=bx+d*(side?0:5),b=by-1
      const v=b-(sea?-1:id===5?6:9)+sway*(walk?2:1)
      for(let j=0;j<8;j++)path(j===0||j===7?0:j%3===0?6:7,a,b+j/2,a+d*5,v+j,a+d*8,v+j+1)
      path(8,a,b,a+d*5,v+1,a+d*7,v+2)
      P(a+d*5,v,5)
    }
  }else if(!back){
    const a=bx+(side?5:0)
    oval(a,by-1,6,2,7,6,6)
    path(7,a-3,by,a,by+4,a+3,by)
    gem(a,by+2,bear?7:3)
    if(wolf){for(let i=0;i<3;i++)gem(bx-5+3*i,by-5-(i%2)*2)}
    if(stag||fox||wolf)for(let i=0;i<3;i++)row(bx-6+2*i,by-2+i%2*2,2,4)
  }
  if(back)tail()
  else head()
  return g
}

// The NFT portrait and each of the six strips are separate, flat assets.
// Editor uses the very same atlas as the motion inspector.
export function study(id){
  const art={}
  for(const face of faces)for(const name of actions){
    const c=document.createElement('canvas');c.width=cell*8;c.height=cell
    const ctx=c.getContext('2d')
    for(let f=0;f<8;f++){
      pixels(id,face,name,f).forEach((color,i)=>{
        if(!color)return
        ctx.fillStyle=color
        ctx.fillRect(f*cell+i%cell,Math.floor(i/cell),1,1)
      })
      if(f===0&&name==='idle'){
        const view=document.createElement('canvas')
        view.width=view.height=cell
        view.getContext('2d').drawImage(c,0,0)
        art[face]=view.toDataURL()
      }
    }
    art[face+'-'+name]=c.toDataURL()
  }
  return art
}
export async function decodeMotion(art){
  const result={}
  await Promise.all(faces.flatMap(face=>actions.map(async name=>{
    const k=face+'-'+name,img=new Image()
    img.src=art[k]||art[face]
    await img.decode()
    const n=art[k]?8:1
    if(n>1&&img.naturalWidth!==n*img.naturalHeight)throw Error('Use eight square frames for '+k+'.')
    result[k]={img,n,w:img.naturalWidth/n,h:img.naturalHeight}
  })))
  return result
}
export function drawPose(ctx,atlas,face,action,f,x,y,size){
  const a=atlas[face+'-'+action]
  const w=Math.round(size*a.w/Math.max(a.w,a.h)),h=Math.round(size*a.h/Math.max(a.w,a.h))
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(a.img,(f%a.n)*a.w,0,a.w,a.h,Math.round(x+(size-w)/2),Math.round(y+(size-h)/2),w,h)
}
