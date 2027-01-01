// BlockShire Grove. Coordinates are in the original 560-wide composition.
// One instance owns its frame loop, artwork and input inside the splash.
export function mountGrove(canvas) {
  const splash=canvas.closest('#splash');
  const doc=canvas.ownerDocument, view=doc.defaultView;
  const ctx=canvas.getContext('2d');
  const make=(w,h)=>Object.assign(doc.createElement('canvas'),{width:w,height:h});
  const wood=make(1,1), base=wood.getContext('2d'), ink=make(1,1), painter=ink.getContext('2d');
  const tau=2*Math.PI,{round,sin,cos,min,max,sqrt,floor}=Math;
  const limit=(k,a,b)=>max(a,min(k,b));
  const media=view.matchMedia('(prefers-reduced-motion: reduce)');
  let seed=617, rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  let range=(a,b)=>a+rand()*(b-a), int=(a,b)=>floor(range(a,b+1));
  let W,H,unit,dx,dy,explore=false,night=+(splash.dataset.theme==='night'),t=0,gust=0;
  let groups=[],stars=[],fall=[],branches=[],turf=[],plots=[],ptr=null,breeze=0;
  let foliage;
  let stopped=false,request=null,prev=0,restoreTimer=null;
  const palettes=[
   '48233f 713356 9c4164 c55675 e67588 f9969b ffb8b3 ffd8c6 ffebd9', // sakura
   '0d2935 123d40 23564b 3c7145 62933f 86ae45 a8ca50 cfe968 e5f598', // summer
   '512433 7e3035 a94634 cb5631 e97632 f79b3d ffb957 ffd578 ffedac', // amber
   '10243d 13324c 164751 226056 348064 60a269 86bb64 b4d96a d8e990',
   '222547 303367 495391 657db1 809fcb a4c3dd cde0eb e3f5f5 fffffd',
   '342040 5e2b46 892e4a b53b4a dc4847 f4664e ff8a69 ffb783 ffdb9d'
  ].map(s=>s.split(' ').map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))));
  const looks=[[0,1,2,3],[0,0,0,1],[1,3,1,3],[5,2,2,5],[4,4,4,4]];
  foliage=looks[0];
  const grid=[
   ['  aa',' aaaa c','aaabaac',' abbbccc','  bbcc','   bc'],
   [' a  a',' aaaaa c','aaabbccc',' abbbcc',' abbc cc',' a bc','    c'],
   ['  a',' aaa','aaab',' abbcc','  bbccc','   bcc','    c'],
   ['   a','a aaac c','aaabaccc',' aabbcc','abbbccc','   bc','    c'],
   ['  aa',' aaba','aabbbb',' abbbc','   bccc','    cc'],
   [' a','aaa aa','abbbaa',' bbbcc','  bcc','   c'],
   ['  a',' aab',' abb','  bc','   c'],
   ['aa ','abc',' bc']
  ];
  // Stamps are independent of the light level. A stamp stores only the shade
  // of each pixel, keeping the 11 twilight steps to 11 tiny palette tables.
  const stamps=new Uint8Array(128*100);
  for(let n=0;n<grid.length;n++)for(let j=0;j<16;j++){
    const sx=(j*8+n)*10;
    grid[n].forEach((line,y)=>[...line].forEach((c,x)=>{
      if(c===' ')return;
      let u=x-3,v=y-2,angle=j%4;
      if(j&4)u=-u;
      while(angle--)[u,v]=[-v,u];
      stamps[(5+v)*1280+sx+5+u]=c==='a'&&j>=8?3:c==='c'?1:2;
    }));
  }
  const light=Array.from({length:11},(_,i)=>{
    const level=i/10,rgba=new Uint8ClampedArray(6*9*4*4);
    for(let p=0;p<6;p++)for(let k=0;k<9;k++)for(let shade=1;shade<=3;shade++){
      const [r,g,b]=palettes[p][limit(k+shade-2,0,8)],v=(r+g+b)/3;
      const start=((p*9+k)*4+shade)*4;
      rgba[start]=round(r*(1-level)+level*(r*.38+v*.13));
      rgba[start+1]=round(g*(1-level)+level*(g*.34+v*.17));
      rgba[start+2]=round(b*(1-level)+level*(b*.42+v*.26+24));
      rgba[start+3]=255;
    }
    return new Uint32Array(rgba.buffer);
  });
  let frame,pixels,bough;
  const bark=['#201729','#382032','#59303a','#794239','#a25843','#d67c51'];
  function drawStem(list,w,shade=0){
   const pts=list.map(([x,y])=>[x*dx,y*dy]);
   let total=0;
   const segs=pts.slice(1).map(([x,y],i)=>{const n=Math.hypot(x-pts[i][0],y-pts[i][1]);total+=n;return n});
   for(let layer=0;layer<4;layer++){
     let run=0;
     for(let i=0;i<segs.length;i++){
       let [x,y]=pts[i],[ex,ey]=pts[i+1],length=segs[i];
       for(let j=0;j<=length*1.65;j++){
         let f=j/(length*1.65||1),q=(run+f*length)/(total||1);
         let r=(w*(1-q)**.78+.7)*unit,th=round(r*[1.05,.78,.39,.13][layer]);
         if(th<1&&layer)continue;
         if(layer===3&&sin(q*43+pts[0][0])<.05)continue;
         let offset=[0,.055,.17,.34][layer]*r;
         let X=round(x+(ex-x)*f-th/2+(ey-y)*offset/(length||1));
         let Y=round(y+(ey-y)*f-th/2-(ex-x)*offset/(length||1));
         base.fillStyle=bark[[0,1,2,3][layer]+shade];
         base.fillRect(X,Y,max(1,th),max(1,th));
       }
       run+=length;
     }
   }
  }
  function stem(w,...path){branches.push([path,w]);}
  function tuft(type,x,y,rx,ry,value=4,density=1,depth=1) {
   // Break the outer contour into sunlit shoots rather than a circular silhouette.
   let leaves=[],lobes=max(4,round((rx+ry)/5.4));
   for(let n=0;n<lobes;n++){
     const angle=n*2.4,dist=sqrt(n/lobes)*range(.64,1.08);
     const cx=cos(angle)*dist,cy=sin(angle)*dist;
     let v=value+range(-1.2,1.3)-cy*1.35+cx*.48;
     let count=round(rx*ry*density*(explore?1:limit(dx*dy*1.48,.40,1))/(lobes*(explore?4.1:depth?4.55:9.5)));
     for(let b=0;b<count;b++){
       const a=range(0,tau),rr=sqrt(rand())*(rand()<.13?.65:.48);
       const px=cx+cos(a)*rr,py=cy+sin(a)*rr;
       let l=limit(round(v+range(-1.04,.9)-sin(a)*rr*2.8),0,8);
       let shape=type===2? (rand()<.6?3:1):type===0? (rand()<.42?0:5):rand()<.57?2:4;
       if(rand()<.2||rr>.51)shape=int(6,7);
       const j=int(0,15);
       leaves.push({x:round((x+px*rx)*dx),y:round((y+py*ry)*dy),l,shape,j,back:0,
         order:py*-1+range(-.28,.26)+l*.06});
     }
   }
   leaves.sort((a,b)=>a.order-b.order);
   groups.push({type,x:x*dx,y:y*dy,r:max(rx*dx,ry*dy)*1.6,leaves,
     phase:range(0,tau),vx:0,vy:0,ox:0,oy:0,depth,dir:x>280?-1:1});
  }
  function sprays(type,defs){
   for(const [x,y,rad,v,bx,by,aspect=.72,den=1] of defs){
      const k=rad*range(.6,1);
      // The small twigs stay behind when the foliage is swept away.
      if(bx!==undefined){
        let mx=(bx+x)/2+range(-.23,.23)*k,my=(by+y)/2+range(-.34,.34)*k;
        stem(max(1.3,rad*.2),[bx,by],[mx,my],[x,y],[x+range(-.6,.6)*rad,y-.42*rad]);
        for(let i of [-1,1])stem(max(1,rad*.092),[(x+mx)/2,(y+my)/2],[x+i*k*.36,y+k*.06],[x+i*k*.87,y-range(-.5,.6)*k]);
      }
      tuft(type,x,y,rad*1.15,rad*aspect*1.18,v,den);
   }
  }
  function canopy(){
   // The two overarching boughs, their low side branches and the greenery above.
   stem(29,[-15,0],[19,13],[53,16],[88,27],[124,24],[150,30],[168,47],[193,55],[218,58],[235,66]);
   stem(15,[-8,29],[9,44],[19,68],[35,87],[60,97],[75,111],[86,130]);
   stem(7,[22,72],[22,89],[36,116],[53,128],[75,133],[88,142]);
   stem(5,[40,91],[56,85],[74,87],[91,81]);
   stem(8,[91,26],[101,39],[119,54],[130,65],[153,69],[172,82],[177,103]);
   stem(6,[149,29],[168,25],[194,31],[225,22],[255,26],[268,37]);
   stem(5,[2,70],[6,110],[18,124],[17,151],[31,165]);
   stem(28,[581,-6],[549,9],[531,22],[508,31],[474,36],[455,51],[424,64],[392,65],[364,60],[340,64],[325,74]);
   stem(11,[567,23],[545,48],[541,73],[527,87],[504,95],[488,109],[467,114]);
   stem(12,[578,96],[551,119],[533,137],[506,147],[485,145],[466,155]);
   stem(6,[551,118],[541,150],[527,165],[514,168]);
   stem(5,[459,49],[451,68],[439,83],[405,94],[393,108]);
   stem(7,[506,33],[470,24],[443,29],[415,22],[383,22],[365,35],[345,35]);
   stem(12,[325,-14],[310,11],[274,20],[249,38],[222,41]);
   stem(6,[310,11],[326,22],[336,40],[353,52]);
   // Deep canopy.
   [[-5,14,48,0],[50,3,47,0],[111,-3,48,0],[162,1,42,0],[226,-1,47,3],[266,8,43,3],[322,-7,54,3],[387,-8,50,1],[435,1,43,2],[485,12,38,2],[541,16,48,2],[562,65,28,3],[4,50,33,0]]
   .forEach(([x,y,r,type])=>tuft(type,x,y,r,r*.7,1.48,1,0));
   sprays(3,[[5,93,16,2,17,67],[8,125,10,3,14,119],[25,156,9,3,17,135],[68,65,10,4,52,18],[100,52,14,2,93,30],[148,47,14,4,152,30],[225,31,24,3,233,17],[276,27,19,4,282,13],[300,38,15,3,302,15],[355,53,13,3,333,30],[379,35,17,2,357,24],[449,37,18,3,453,26],[490,68,18,3,488,35],[532,88,13,3,541,72],[550,118,16,2,552,103],[556,165,11,3,540,145]]);
   sprays(1,[[155,3,28,3],[204,21,18,3,175,27],[222,50,12,5,244,40],[247,27,23,4,267,21],[262,52,12,5,260,32],[288,4,26,3],[303,24,17,4,319,15],[333,20,25,4,325,12],[346,42,13,5,331,29],[390,6,25,3],[369,48,9,5,385,22]]);
   sprays(0,[
   [9,61,19,3,11,50],[25,75,12,4,21,72],[46,92,14,4,38,91],[70,88,10,5,55,88],[88,80,8,5,72,87],
   [76,107,13,5,62,100],[95,118,9,6,79,113],[88,137,12,5,79,132],[65,132,11,5,53,127],[53,144,11,4,44,119],
   [34,127,12,4,33,112],[19,143,14,4,18,128],[7,158,9,4,17,146],[35,165,7,5,20,155],
   [38,42,19,3,39,22],[55,64,11,4,42,38],[83,36,21,4,79,24],[120,49,14,3,102,35],
   [131,63,17,5,116,51],[109,65,9,5,116,49],[151,81,10,4,151,70],[170,87,14,5,163,76],
   [179,102,8,5,175,90],[195,73,8,6,190,56],[181,55,14,4,165,44],[212,53,12,5,195,53],
   [226,69,9,5,210,58],[150,21,21,3,140,26],[184,18,18,4,158,28],[11,15,30,3],[64,1,26,2],[115,3,28,4]
   ]);
   sprays(2,[
   [551,69,17,3,543,53],[515,63,19,4,508,37],[522,91,14,4,530,85],[495,93,10,5,511,92],
   [472,116,12,5,488,109],[454,121,8,5,478,111],[464,91,14,4,451,67],[445,85,10,4,448,72],
   [427,93,12,5,441,82],[404,105,10,5,413,93],[395,73,14,5,403,63],[368,57,15,4,377,63],
   [336,62,14,5,351,59],[318,74,10,6,331,69],[325,45,10,5,346,34],[402,33,21,4,401,22],
   [428,46,13,3,445,32],[461,26,23,4,479,28],[491,28,15,3,500,27],[541,35,25,4,534,22],
   [560,121,15,3,555,113],[526,125,14,4,539,132],[509,144,17,4,526,140],[487,142,10,5,494,143],
   [468,158,12,5,479,149],[516,169,11,4,531,160],[538,158,10,4,545,145],[549,175,8,4,541,151],
   [435,-2,26,4],[494,-3,28,3],[558,0,34,4]
   ]);
  }
  function orchard(){
   const portrait=H>W*1.17;
   let s=min(W/(portrait?395:572),H/(portrait?555:333));
   const bottom=round(H*(portrait?.545:.662));
   function plant(type,center,z,paths,masses,span){
     const cy=bottom+z*s, cx=W*center;
     let sx=s/dx, sy=s/dy;
     function pt([x,y]){return [cx/dx+x*sx,cy/dy-y*sy]}
     plots.push({cx:round(cx),cy:round(cy),type,span:round(span*s)});
     for(let k=0;k<116;k++){
       let x=round(cx+range(-1,1)*span*s),y=round(cy+range(0,5)*s);
       turf.push({x,y,w:int(2,9),type});
     }
     for(let [width,...points] of paths)stem(width*s/unit,...points.map(pt));
     for(let [x,y,r,v,x0,y0] of masses){
       const [u,w]=pt([x,y]);
       let [a,b]=pt([x0,y0]);
       stem(2*s/unit,[a,b],[(a+u)/2,(b+w)/2-r*.12*sy],[u,w]);
       for(let j of [-1,1])stem(s/unit,[u,w],[u+j*.42*r*sx,w-r*.25*sy],[u+j*r*.65*sx,w-r*.6*sy]);
       tuft(type,u,w,r*sx,r*.77*sy,v,1.07/s**.12);
     }
   }
   plant(0,portrait?.254:.19,0,[
     [15,[0,-1],[1,13],[0,31],[-4,48],[-3,75],[-17,98],[-20,124]],
     [8,[-1,28],[11,41],[26,50],[34,65],[54,78]],
     [7,[-2,54],[-18,70],[-41,86],[-60,90]],
     [4,[-17,68],[-23,92],[-42,113]],
     [6,[-4,61],[12,82],[20,107],[36,118]],
     [4,[11,79],[45,95],[51,113]],
     [3,[-1,10],[-10,1],[-16,-1]],[3,[2,9],[10,1],[15,0]]
   ],[
     [-34,95,29,1,-24,88],[12,88,34,2,5,79],[30,78,25,2,20,60],
     [-49,80,20,3,-30,81],[-29,74,18,3,-31,81],[42,54,17,3,32,60],
     [35,64,23,3,26,50],[-22,109,30,3,-20,97],[14,113,30,4,17,97],
     [-47,100,19,4,-31,87],[49,85,21,4,41,93],[35,101,24,5,30,89],
     [50,64,14,5,38,61],[-35,122,21,5,-20,107],[5,130,24,5,-2,118],
     [34,119,18,6,23,105],[-17,136,20,6,-18,114],[-6,102,17,5,-5,79]
   ],51);
   plant(2,portrait?.74:.81,0,[
     [21,[0,-1],[7,15],[5,28],[-3,41],[-8,65],[-28,84],[-32,105]],
     [10,[5,15],[22,31],[45,41],[56,60],[70,65]],
     [8,[4,24],[-15,40],[-42,49],[-52,65],[-77,71]],
     [5,[-12,40],[-29,71],[-42,90]],
     [7,[-2,40],[16,64],[28,85],[27,106],[38,121]],
     [4,[-6,55],[0,97],[-9,115]],
     [4,[28,84],[55,97],[65,111]],
     [3,[2,8],[-12,0],[-18,0]]
   ],[
     [-45,57,26,1,-40,49],[-12,88,28,2,-12,71],[23,97,26,2,23,84],
     [-63,63,20,3,-56,63],[-37,75,22,3,-31,55],[-18,56,24,3,-16,40],
     [51,48,24,3,43,40],[68,63,17,4,56,48],[28,65,22,4,14,58],
     [-38,93,21,4,-30,83],[-54,81,18,5,-43,66],[-21,108,22,4,-14,94],
     [6,83,20,4,-1,72],[41,105,25,5,29,96],[9,113,29,5,20,97],
     [48,69,17,5,37,57],[29,132,17,6,27,113],[-12,130,19,6,-5,110]
   ],65);
   plant(1,.5,portrait?87:1,[
     [5,[0,0],[-7,21],[-20,35],[-13,56]],
     [4,[-3,8],[12,19],[29,49],[40,53]],
     [3,[-2,4],[-23,19],[-40,18],[-49,26]],
     [3,[-7,22],[2,51],[-7,73]],[3,[8,17],[27,23],[48,36]]
   ],[
     [-27,21,26,1,-16,18],[13,26,34,1,0,13],[39,14,19,2,27,12],
     [-45,9,15,2,-24,15],[-18,11,22,1,-9,15],[-9,40,28,3,-1,20],
     [-32,36,18,3,-18,27],[29,34,24,4,7,25],[8,51,24,5,4,37],
     [-12,66,16,5,-6,48],[22,59,16,6,14,40],[45,23,16,5,26,17]
   ],58);
  }
  function build(width,height){
   seed=7798;groups=[];branches=[];stars=[];turf=[];plots=[];fall=[];ptr=null;
   W=width;H=height;
   canvas.width=ink.width=wood.width=W;canvas.height=ink.height=wood.height=H;
   ctx.imageSmoothingEnabled=painter.imageSmoothingEnabled=false;
   dx=W/560;dy=min(dx*1.85,H/332);unit=min(dx,dy);
   if(explore)orchard();else canopy();
   for(const p of branches)drawStem(...p);
   for(const {cx,cy,span} of plots)base.clearRect(cx-span,cy+3,span*2,16);
   frame=painter.createImageData(W,H);
   pixels=new Uint32Array(frame.data.buffer);
   bough=new Uint32Array(base.getImageData(0,0,W,H).data.buffer);
   for(let i=0;i<W*H/1240;i++)stars.push([int(0,W),int(0,H),range(0,tau),int(0,8)]);
   if(!explore&&!media.matches){
     for(let n=0;n<round(W/27);n++){
       let g=groups[int(0,groups.length-1)];
       if(!g.leaves.length)continue;
       let u=g.leaves[int(0,g.leaves.length-1)];
       emit(g,u,range(-8,7),2);
       let a=fall.at(-1);a.x=range(0,W);a.y=range(H*.19,H);a.vy=range(5,15);
     }
   }
   draw(0);
  }
  function emit(g,l,x,y){
   if(media.matches||fall.length>480)return;
   fall.push({x:l.x+g.ox,y:l.y+g.oy,vx:x+range(-7,7),vy:y+range(-5,5),type:g.type,
     l:max(l.l,4),spin:range(.66,2.3),a:range(0,tau),shape:int(4,7),size:rand()<.75?1:1.4,life:0});
  }
  function brush(x,y,vx,vy,press){
   let radius=limit(W*.076,24,38),s=limit(Math.hypot(vx,vy)*.058,.24,1);
   if(press){radius*=1.32;s=1}
   let hits=0;
   for(let g of groups){
     let dist=Math.hypot(g.x+g.ox-x,g.y+g.oy-y);
     if(dist>g.r+radius)continue;
     let k=(1-dist/(g.r+radius))*s;
     if(!media.matches){
       g.vx+=limit(vx,-10,10)*k*1.18;
       g.vy+=(limit(vy,-10,10)+2)*k;
     }
     let count=0;
     for(let l of g.leaves){
       if(l.back>t)continue;
       let u=l.x+g.ox-x, v=l.y+g.oy-y,r=Math.hypot(u,v);
       if(r>radius)continue;
       hits++;
       if(rand()>(press?.69:s*.32)*(1-r/radius)**.78)continue;
       l.back=t+(explore?48:4.2)+range(0,5);
       if(count++<(press?10:4)&&fall.length<360)emit(g,l,vx*2+u*1.14,vy*1.8+v*.84);
     }
   }
   for(let p of fall){
     let d=Math.hypot(p.x-x,p.y-y);
     if(d<radius){p.vx+=(1-d/radius)*vx*1.12;p.vy+=(1-d/radius)*vy}
   }
   canvas.style.cursor=hits?'pointer':'default';
  }
  function move(e){
   if(!active()||!frame)return;
   const rect=canvas.getBoundingClientRect();
   if(rect.width<1||rect.height<1)return;
   const x=W*(e.clientX-rect.left)/rect.width,y=H*(e.clientY-rect.top)/rect.height;
   const press=e.type==='pointerdown';
   let vx=ptr?x-ptr.x:1,vy=ptr?y-ptr.y:1;
   let n=ptr?min(6,1+floor(Math.hypot(vx,vy)/20)):1;
   for(let j=1;j<=n;j++)brush(x-vx*(1-j/n),y-vy*(1-j/n),limit(vx,-15,15),limit(vy,-15,15),press);
   ptr={x,y};
   if(media.matches)showStill();
  }
  function leave(){ptr=null;canvas.style.cursor='';}
  function leaf(sheet,kind,k,s,angle,x,y,d=1){
   const w=max(1,round(10*d)),x0=round(x-w/2),y0=round(y-w/2);
   const src=((angle&15)*8+s)*10, tone=(kind*9+k)*4;
   for(let j=max(0,-y0);j<min(w,H-y0);j++){
     let pos=src+(w===10?j:floor((j+.5)*10/w))*1280;
     let out=(j+y0)*W+x0;
     for(let i=max(0,-x0);i<min(w,W-x0);i++){
       const c=stamps[pos+(w===10?i:floor((i+.5)*10/w))];
       if(c)pixels[out+i]=sheet[tone+c];
     }
   }
  }
  function draw(dt){
   t+=dt;
   const dim=splash.dataset.theme==='night'?1:0;
   night=media.matches?dim:night+limit(dim-night,-dt*1.1,dt*1.1);
   ctx.clearRect(0,0,W,H);
   if(night>0){
     ctx.fillStyle='#e6ebff';
     for(let [x,y,phase,q] of stars){
       ctx.globalAlpha=night*(.52+.33*sin((media.matches?0:t)*1.25+phase));
       ctx.fillRect(x,y,1,1);
       if(!q){ctx.fillRect(x-1,y,3,1);ctx.fillRect(x,y-1,1,3);}
     }
     ctx.globalAlpha=1;
   }
   const sh=light[round(night*10)];
   pixels.fill(0);
   let over=false;
   let f=media.matches?0:t;
   const wave=sin(t*1.48)*.7+sin(t*.6)*.6;
   for(let g of groups){
     if(!over&&g.depth===1){for(let j=0;j<bough.length;j++)if(bough[j])pixels[j]=bough[j];over=true}
     const spring=dt*40;
     g.vx=(g.vx-g.ox*.079*spring)*Math.pow(.81,spring);
     g.vy=(g.vy-g.oy*.09*spring)*Math.pow(.8,spring);
     g.ox=limit(g.ox+g.vx*spring,-11,11);
     g.oy=limit(g.oy+g.vy*spring,-9,9);
     const sway=media.matches?0:sin(f*1.68+g.x*.035+g.phase*.46)*.85+wave;
     let ax=round(g.ox+unit*(sway+gust*4)*(.64+.46*g.depth));
     let ay=round(g.oy+unit*sway*.59);
     for(let l of g.leaves){
       if(l.back>t)continue;
       let v=l.back?limit((t-l.back)*2.5,.2,1):1;
       if(v===1)l.back=0;
       if(gust>0&&rand()<dt*gust*.52){
         l.back=t+range(6,13);if(fall.length<320)emit(g,l,range(35,108),range(-22,6));continue;
       }
       leaf(sh,foliage[g.type],l.l,l.shape,l.j,l.x+ax,l.y+ay,v);
     }
   }
   for(const e of turf){
     leaf(sh,foliage[e.type],2+(e.x+e.y)%6,7,e.x%4,e.x,e.y,.65);
   }
   gust=max(0,gust-dt*.56);
   if(!media.matches){
     breeze+=dt;
     if(breeze>(explore?.47:.67)){
       breeze=0;let g=groups[int(0,groups.length-1)];
       if(g.leaves.length){let l=g.leaves[int(0,g.leaves.length-1)];if(!l.back)emit(g,l,range(-5,8),4)}
     }
   }
   fall=fall.filter(p=>{
     p.life+=dt;p.a+=dt*p.spin;
     p.vx+=(5+gust*65-p.vx)*dt*1.05;p.vy+=(12*p.size+1-p.vy)*dt*1.5;
     p.x+=dt*(p.vx+cos(p.a*1.44)*13+wave*1.6);
     p.y+=dt*(p.vy+sin(p.a*2.6)*5);
     let d=p.size*(.81+.25*sin(p.a*2.91));
     leaf(sh,foliage[p.type],p.l,p.shape,round(p.a*1.65),p.x,p.y,d);
     return p.x<W+20&&p.x>-22&&p.y<H+6&&p.life<50;
   });
   painter.putImageData(frame,0,0);ctx.drawImage(ink,0,0);
  }

  function active(){
    return !stopped&&!doc.hidden&&!splash.hidden&&canvas.isConnected;
  }
  function pause(){
    if(request!==null)view.cancelAnimationFrame(request);
    request=null;prev=0;
    leave();
  }
  function loop(now){
    request=null;
    if(!active()||media.matches)return;
    if(now-prev>=32){
      draw(min(.066,(now-prev)/1000));prev=now;
    }
    request=view.requestAnimationFrame(loop);
  }
  function refresh(force=false){
    if(force)frame=null; // Defer the rebuild while a hidden pane has no size.
    if(!active()){pause();return;}
    const rect=canvas.getBoundingClientRect();
    if(rect.width<1||rect.height<1){pause();return;}
    const w=round(limit(rect.width/2.72,224,590));
    // Skip enormous backing buffers during a collapsed editor pane resize.
    const h=limit(round(w*rect.height/rect.width),1,1800);
    if(!frame||w!==W||h!==H)build(w,h);
    else if(media.matches)draw(0);
    if(!media.matches&&request===null)request=view.requestAnimationFrame(loop);
  }
  function resume(){refresh();}
  function motion(){
    pause();
    view.clearTimeout(restoreTimer);
    gust=0;
    refresh(true);
  }
  // With reduced motion, brushing and gusts change the silhouette in one
  // step. The artwork rests between inputs and regrows without animating.
  function showStill(){
    view.clearTimeout(restoreTimer);
    restoreTimer=view.setTimeout(regrow,explore?48000:5200);
    refresh();
  }
  function regrow(){
    if(stopped)return;
    view.clearTimeout(restoreTimer);
    gust=0;
    for(const g of groups)for(const l of g.leaves)if(l.back>0)l.back=media.matches?0:t+rand()*.55;
    if(media.matches)refresh();
  }
  const listeners=[
    [canvas,'pointermove',move],[canvas,'pointerdown',move],
    [canvas,'pointerleave',leave],[canvas,'pointercancel',leave],
    [view,'resize',resume],[doc,'visibilitychange',resume],[media,'change',motion]
  ];
  const bounds=view.ResizeObserver&&new view.ResizeObserver(resume);
  const state=view.MutationObserver&&new view.MutationObserver(resume);
  bounds?.observe(canvas);
  state?.observe(splash,{attributes:true,attributeFilter:['data-theme','hidden']});
  for(const [target,event,handler] of listeners)target.addEventListener(event,handler);
  refresh();
  return {
    explore(value){
      if(stopped)return;
      explore=Boolean(value);gust=0;
      view.clearTimeout(restoreTimer);
      refresh(true);
    },
    season(index){
      if(stopped||!Number.isInteger(index)||!looks[index])return;
      foliage=looks[index];regrow();
    },
    gust(){
      if(stopped)return;
      if(!media.matches){gust=1;return;}
      for(const g of groups)for(const l of g.leaves)if(rand()<.38)l.back=t+6;
      showStill();
    },
    regrow,
    destroy(){
      if(stopped)return;
      stopped=true;pause();
      view.clearTimeout(restoreTimer);
      bounds?.disconnect();state?.disconnect();
      for(const [target,event,handler] of listeners)target.removeEventListener(event,handler);
      groups=[];stars=[];fall=[];branches=[];turf=[];plots=[];
      frame=pixels=bough=null;
      wood.width=ink.width=canvas.width=1;
    }
  };
}
