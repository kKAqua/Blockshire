// A working forge. Origin is the public corner of the raised shop. The
// ridge follows X, the entrance opens to +X and the furnace faces the apron.
import {makeKit} from './joints.mjs'
import {shingle} from './roofs.mjs'

const O=[0,0,0],TAU=Math.PI*2,rt=Math.SQRT1_2
const {sin,cos,abs}=Math
const palette=s=>s.split(' ').map(v=>'#'+v)
const oak=palette('271d2d 382233 4c2d39 5f3841 72454a 88534d a16a55 b98263')
const rock=palette('282536 383246 4b465a 575467 646177 777589 898798 aaa6aa')
const iron=palette('211e2d 352936 42384b 565066 67687b 8491a2 b1b5bb d5d3c3')
const gold=palette('3a2530 5c3535 864e3d a56c4a c38a57 d99f55 f7ca7b fce8ad')
const red=palette('341d2c 561f31 722f3a 8f3543 a6434a c36153 d97651')
const flame=palette('622339 8b3539 a64135 b34e33 ce642f e28138 ec9544 f6b858')
const slate=palette('333046 433e56 514c66 545a79 6483a1 6c8ead 7597b7 8eb3c8')
const seedStream=seed=>()=>{seed=(Math.imul(seed+19,1664525)+1013904223)>>>0;return seed/4294967296}
const equal=n=>[n,n,n]
const bay=20.5,len=4*bay,depth=48,stud=34.65,rise=20.23
const roofEnd=len/2+5,run=depth/2+6,wing=38
const roofZ=t=>rise*(1-abs(t)/run)
// The return is a single plane. Lay parallel courses into the corner,
// then trim the free end of each course on the slant of the outer fascia.
const returnRun=27.8,returnTip=2.28,returnPitch=.166
const wingRun=u=>returnRun+(returnTip-returnRun)*u/wing
const cap=(u,v,z)=>[u,v,z-returnPitch*v]
const mainDeck={p:slate,alongY:false,surface:(x,y,z)=>[x,y,z]}
const archPoint=(u,v,z)=>[(v+u)*rt,(v-u)*rt,z]
const hearthHeight=7.14,bedFoot=2.76

function prism(g,a,b,top,wall,bottom=wall){
  g.face([...a].reverse(),bottom)
  g.face(b,top)
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length
    g.face([a[i],a[j],b[j],b[i]],Array.isArray(wall)?wall[i%wall.length]:wall)
  }
}
function loop(x,y,z,r,n=12,phase=0){
  return Array.from({length:n},(_,i)=>[x+cos(phase+i*TAU/n)*r,y+sin(phase+i*TAU/n)*r,z])
}
function disk(g,x,z,y,r,thickness,c,n=12){
  const face=v=>loop(x,z,v,r,n,Math.PI/n).map(([a,b,t])=>[a,t,b]).reverse()
  prism(g,face(y),face(y+thickness),c,iron[2],iron[1])
}
function hotBox(g,u,v,z,w,d,h,c){
  const f=t=>[[u,v],[u+w,v],[u+w,v+d],[u,v+d]].map(([x,y])=>archPoint(x,y,t))
  prism(g,f(z),f(z+h),c,c)
}
function wedge(g,a,b,lower,upper,top,face,side=rock[2]){
  const ring=([z,out,inside])=>[[inside,a],[out,a],[out,b],[inside,b]]
    .map(([r,t])=>archPoint(r*sin(t),r*cos(t),z)).reverse()
  prism(g,ring(lower),ring(upper),top,[side,face,side,side],side)
}

function tiles(g,m,s,seed,thickness,extent,from,to,n,rows,height){
  const rnd=seedStream(seed+(s===1?132:354)),step=extent/rows,pitch=(to-from)/n
  for(let j=rows-1;j>=0;j--){
    const start=j*step-(j?2.95:.22),tip=(j+1)*step
    let prev=from
    for(let i=0;i<n+(j%2);i++){
      const end=i===n-1+(j%2)?to:from+pitch*(i+1-(j%2)*.5+(rnd()-.5)*.105)
      const lap=tip+(rnd()-.5)*.56+(j===rows-1&&s>0?1.61:0)
      const h=thickness/100*3.12
      const tone=rnd()<.14?4:rnd()<.38?6:5
      g.section?.((s>0?'阳坡':'背坡')+' · 第'+(rows-j)+'排 · 瓦')
      shingle(g,m,s,prev+.036,end-prev-.072,start,lap,height(start)+.52,
        height(lap)+h+(j===rows-1?.65:1.35),h,tone,j===rows-1,rnd()-.5)
      prev=end
    }
  }
}
function mainRoof(g,seed=0,_,thickness=100){
  for(const s of [-1,1]){
    g.section?.('坡屋承瓦板')
    const deck=z=>[[-roofEnd,0],[roofEnd,0],[roofEnd,s*run],[-roofEnd,s*run]].map(([x,y])=>[x,y,roofZ(y)+z])
    const ring=z=>s>0?deck(z):deck(z).reverse()
    prism(g,ring(-2.15),ring(0),slate[2],oak[1])
    tiles(g,mainDeck,s,seed,thickness,run,-roofEnd,roofEnd,12,6,roofZ)
  }
}
function apron(g,seed=0,_,thickness=100){
  const random=seedStream(seed+578),thick=2.84*thickness/100
  const fascia=(u,z)=>cap(u,wingRun(u),z)
  g.section?.('斜裁低檐承瓦板')
  const f=z=>[cap(0,-2,z),cap(wing,-2,z),fascia(wing,z),fascia(0,z)]
  prism(g,f(-2.4),f(0),slate[2],oak[1])
  g.section?.('炉缘封檐木')
  for(const z of [-2.66,-1.03])g.beam(fascia(0,z),fascia(wing,z),2.54,z< -2?oak[2]:oak[4])
  g.beam(cap(wing,0,-1.6),fascia(wing,-1.6),3.1,oak[2])
  g.beam(cap(0,-1,-1.6),fascia(0,-1.6),3.1,oak[2])
  for(let i=0;i<=4;i++){
    const u=1+(wing-2)*i/4
    g.beam(cap(u,-2,-3.12),fascia(u,-3.12),2.26,oak[3])
  }
  // One closed, bevelled piece per tile. The left and right edges are
  // parallel to the principal pitch, except for the final diagonal cut.
  const run=returnRun/3
  for(let j=2;j>=0;j--){
    const count=5+j%2,reveal=j*run,start=j?reveal-2.6:-1.7
    const span=j===0?wing:wing*(returnRun-reveal)/(returnRun-returnTip)
    for(let i=0;i<count;i++){
      const l=span*i/count+.032,r=span*(i+1)/count-.032
      const tip=x=>Math.min((j+1)*run+.48,wingRun(x)+.71)
      const d=Math.min(1.12,(r-l)*.24)
      const outline=[[l,start],[r,start],[r,tip(r)-d],[r-d*.37,tip(r-d*.37)-d*.26],[r-d,tip(r-d)],
       [(l+r)/2,tip((l+r)/2)+.1],[l+d,tip(l+d)],[l+d*.25,tip(l+d*.25)-d*.34],[l,tip(l)-d]]
      const shade=random(),tone=shade<.22?4:shade>.82?6:5
      const ring=(a,b,bevel)=>outline.map(([x,y],k)=>cap(x,y-(k>2&&k<8?bevel:0),k<2?a:b))
      const base=ring(.08,.18,0),edge=ring(.34,thick-.48,0),surface=ring(.58,thick+.18,.42)
      g.section?.('炉口低檐 · 第'+(3-j)+'排 · 瓦')
      g.face([...base].reverse(),slate[1]);g.face(surface,slate[tone])
      for(let k=0;k<outline.length;k++){
        const n=(k+1)%outline.length
        g.face([base[k],base[n],edge[n],edge[k]],slate[k===4||k===5?3:2])
        g.face([edge[k],edge[n],surface[n],surface[k]],slate[k===5&&shade<.55?7:tone])
      }
    }
  }
}
// The stone flue and the shop have separate supports. Two short courses
// bridge the last bay. The roof ends before the copper curb of the hood.
const throatX=5, throatY=34, cheek=17.75, toe=3.82, lean=.36
const edgeAt=x=>cheek+(toe-cheek)*x/wing
const fold=(x,y,z=0)=>[x,y,z-lean*y]
function skirt(g,seed=0,_,thickness=100){
  const rng=seedStream(seed+578)
  const board=z=>[fold(0,-1.2,z),fold(wing,-1.2,z),fold(wing,toe,z),fold(0,cheek,z)]
  g.section?.('收檐 · 搭接承板')
  prism(g,board(-1.73),board(0),slate[2],oak[2])
  // Equal-width exposed tiles. The last course ends at a clipped corner,
  // without squeezing five narrow strips into the remaining space.
  const step=cheek/2,pitch=wing/5
  for(const j of [1,0]){
    const start=j?step-2.37:-1.13
    const cuts=j?[0,.5,1.5,2.5,3.5]:[0,1,2,3,4,5]
    for(let k=1;k<cuts.length;k++){
      const a=pitch*cuts[k-1]+.043,b=pitch*cuts[k]-.043
      const h=2.84*thickness/100
      const tip=x=>Math.min(edgeAt(x)+.49,(1+j)*step+.52)
      const bevel=Math.min(1.38,(b-a)*.22)
      const outline=[[a,start],[b,start],[b,tip(b)-bevel],[b-.28*bevel,tip(b-.28*bevel)-bevel*.45],
        [b-bevel,tip(b-bevel)],[(a+b)/2,tip((a+b)/2)+.14],[a+bevel,tip(a+bevel)],
        [a+.25*bevel,tip(a+.25*bevel)-bevel*.36],[a,tip(a)-bevel]]
      const ring=(top,tail,tuck)=>outline.map(([u,v],i)=>fold(u,v-(i>2&&i<8?tuck:0),i<2?tail:top))
      const z=j?.14:.86,r=rng(),tone=r<.23?4:r>.73?6:5
      const bottom=ring(z,.07,0),rim=ring(z+h-.55,.24,0),crown=ring(z+h,.48,.44)
      g.section?.('炉口低檐 · 第'+(2-j)+'排 · 瓦')
      g.face([...bottom].reverse(),slate[1]);g.face(crown,slate[tone])
      for(let i=0;i<bottom.length;i++){
        const n=(i+1)%bottom.length
        g.face([bottom[i],bottom[n],rim[n],rim[i]],slate[i===4||i===5?3:2])
        g.face([rim[i],rim[n],crown[n],crown[i]],slate[i===4&&tone>4?7:tone])
      }
    }
  }
}
function cheekFrame(g){
  // The mitre shares the actual outer corner of the main fascia.
  const tip=(x,z)=>fold(x,edgeAt(x),z)
  g.section?.('折檐 · 斜封边')
  for(const [z,w,c] of [[-2.5,2.66,2],[-1.1,1.88,4],[-3.68,1.21,1]]){
    g.beam(tip(0,z),tip(wing,z),w,oak[c])
    for(const x of [0,wing])g.beam(fold(x,0,z),tip(x,z),w,oak[c])
  }
  g.section?.('折檐 · 嵌槽枋')
  g.beam([0,0,-3.15],[wing,0,-3.15],2.74,oak[2])
  for(const x of [2,10,18,26,34]){
    g.section?.('折檐 · 挑椽')
    g.beam(fold(x,-3.5,-2.77),tip(x,-2.77),2.14,oak[3])
    g.beam(fold(x,-4,-11),fold(x,edgeAt(x)-1.7,-3.43),1.78,oak[3])
    g.cyl(...fold(x,edgeAt(x)-1,-3.98),.72,.46,iron[3],6)
  }
}
function cowl(g){
  // Fold the rear of the hood into a straight metal upstand. Each joint
  // shares the same outer radius on both sheets, including the two corners.
  const cuts=16,step=TAU/cuts
  const R=t=>Math.min(21.4+5.28*sin(t)**2,14.39/Math.max(.1,(sin(t)-cos(t))*rt))
  const p=(r,t,z)=>archPoint(r*sin(t),r*cos(t),z)
  const run=(v,t)=>Math.min(v,R(t))
  g.section?.('锻铜下箍')
  for(let i=0;i<cuts;i++){
    const a=(i-.5)*step,b=a+step
    const hoop=(r,z)=>[p(10.5,a,z),p(run(r,a),a,z),p(run(r,b),b,z),p(10.5,b,z)].reverse()
    prism(g,hoop(18.5,0),hoop(19.14,3.2),iron[2],iron[2])
    prism(g,hoop(19.2,2.7),hoop(19.43,3.6),oak[3],oak[3])
  }
  for(let i=0;i<cuts;i++){
    const a=(i-.5)*step,b=a+step
    const ring=(z,e)=>[p(11.6,a,z),p(R(a)-e,a,z),p(R(b)-e,b,z),p(11.6,b,z)].reverse()
    g.section?.('炉罩 · 放射铜片')
    const t=i%3===1?'#a26954':i%3===2?'#a06850':'#ae7458'
    prism(g,ring(3.38,.22),ring(5.69,0),t,oak[3])
    prism(g,ring(5.69,0),ring(6.18,.28),t,oak[4])
    g.beam(p(12.47,a,6.19),p(R(a)-.22,a,6.19),.39,oak[3])
    g.beam(p(R(a)-.32,a,6.08),p(R(b)-.32,b,6.08),.39,oak[5])
    if(R(a)>20&&R(b)>20){
      g.beam(p(17,a,1.13),p(R(a)-1.22,a,3.62),1.08,iron[3])
      g.cyl(...p(R(a)-1.45,a,6.3),.52,.48,gold[3],6)
    }
    g.section?.('喉口 · 折边泛水')
    wedge(g,a,b,[5.57,14.1,10.58],[6.26,11.47,10.57],iron[3],iron[2])
  }
  g.section?.('罩檐 · 铜搭扣')
  const y=23.18
  g.box(-2.08,y-1.22,2.66,4.16,2.44,3.82,gold[3])
  g.box(-1.02,y-1.4,-.87,2.04,2.8,7.49,gold[4])
  g.box(-.53,y-1.57,-.71,1.06,3.14,4.3,gold[6])
  for(const t of [-1,1])g.beam([0,y,7.71],[t*2.55,y,5.24],.94,gold[6])
}

function roofCarpentry(g){
  g.section?.('脊梁与弧脊')
  g.beam([-roofEnd-1,0,rise-1],[roofEnd+1,0,rise-1],4.6,oak[2])
  for(let x=-roofEnd;x<roofEnd;x+=9)g.box(x,-2.8,rise,Math.min(roofEnd-x,9)-.19,5.6,2.64,oak[4])
  for(const s of [-1,1]){
    g.section?.('封檐与椽头')
    const first=s>0?-roofEnd+wing:-roofEnd
    for(const [z,w,c] of [[-2.1,4,2],[-1.21,3.38,3],[-3.56,2.3,1]]){
      g.beam([first,s*run,z],[roofEnd,s*run,z],w,oak[c])
    }
    for(const x of [-roofEnd,roofEnd]){
      for(const z of [-1.3,-3.15])g.beam([x,0,rise+z],[x,s*run,z],3.4,oak[z<-2?2:4])
    }
    for(let x=-roofEnd+5;x<roofEnd;x+=10){
      g.beam([x,0,rise-3.7],[x,s*(run-.8),-3.23],2.6,oak[2])
    }
  }
}
// Off-centre ridge and high rear vent wall. Run is measured from the
// common ridge line, never from a projected screen edge.
const offset=8,crest=29.7,backLift=17.5,frontSpan=run+offset,rearSpan=20
const pitched=y=>crest-(y<0?-y*(crest-backLift)/rearSpan:y*crest/frontSpan)
function ventRoof(g,seed=0,_,thickness=100){
  const deck={...mainDeck,surface:(x,y,z)=>[x,y-offset,z]}
  for(const s of [-1,1]){
    g.section?.('坡屋承瓦板')
    const extent=s>0?frontSpan:rearSpan
    const ring=z=>{
      const b=[[-roofEnd,0],[roofEnd,0],[roofEnd,s*extent],[-roofEnd,s*extent]]
        .map(([x,y])=>deck.surface(x,y,pitched(y)+z))
      return s>0?b:b.reverse()
    }
    prism(g,ring(-2.15),ring(0),slate[2],oak[1])
    tiles(g,deck,s,seed,thickness,extent,-roofEnd,roofEnd,12,s>0?8:4,v=>pitched(s*v))
  }
}
function ventFrame(g){
  g.section?.('偏心脊木')
  const ridge=z=>[0,-offset,crest+z]
  g.beam([-roofEnd-1,...ridge(-1).slice(1)],[roofEnd+1,...ridge(-1).slice(1)],4.6,oak[2])
  for(let x=-roofEnd;x<roofEnd;x+=9)g.box(x,-offset-2.8,crest,Math.min(roofEnd-x,9)-.19,5.6,3.46,oak[4])
  for(const v of [-rearSpan,frontSpan]){
    const x0=v>0?-roofEnd+wing:-roofEnd,y=v-offset,h=pitched(v)
    g.section?.('封檐与椽头')
    for(const [z,w,c] of [[-2.1,4,2],[-1.21,3.38,3],[-3.56,2.3,1]])
      g.beam([x0,y,h+z],[roofEnd,y,h+z],w,oak[c])
    for(const x of [-roofEnd,roofEnd]){
      for(const z of [-1.3,-3.15])g.beam([x,-offset,crest+z],[x,y,h+z],3.4,oak[z<-2?2:4])
    }
    for(let x=-roofEnd+5;x<roofEnd;x+=10)
      g.beam([x,-offset,crest-3.7],[x,y,h-3.23],2.6,oak[2])
  }
}
function clerestory(g){
  const h=pitched(-depth/2+offset)-1
  g.section?.('高窗上下枋')
  for(const z of [0,h-2])g.box(-len/2,-1.7,z,len,3.4,2.1,oak[2])
  for(let i=0;i<=4;i++){
    const x=bay*i-len/2
    g.section?.('排烟窗柱')
    g.box(x-1.62,-1.62,0,3.24,3.24,h,oak[3])
    if(i===4)break
    g.section?.('倾斜排烟百叶')
    for(let z=2.1;z<h-3;z+=3.26){
      const louver=t=>[[t,-2.5,z],[t,1.6,z+1.44],[t,1.6,z+2.54],[t,-2.5,z+1.1]]
      prism(g,louver(x+1.55),louver(x+bay-1.55),oak[3],[oak[1],oak[3],oak[5],oak[3]])
    }
  }
}
function highGable(g){
  const h=y=>pitched(y+offset)-1.35
  g.section?.('偏脊山墙与穿枋')
  const ring=x=>[[x,-24,-1],[x,24,-1],[x,24,h(24)],[x,-offset,h(-offset)],[x,-24,h(-24)]]
  prism(g,ring(-1.75),ring(1.75),oak[3],oak[2])
  for(let j=0;j<12;j++){
    const y=-24+4*j,a=y+.09,b=y+3.93
    const board=x=>[[x,a,0],[x,b,0],[x,b,h(b)],[x,a,h(a)]]
    prism(g,board(-1.96),board(1.96),oak[3+(j%3?1:0)],oak[2],oak[3])
  }
  for(const y of [-23,-offset,9,23])g.box(-2.16,y-1,0,4.32,2,h(y),oak[2])
  for(const y of [-24,24])g.beam([0,-offset,crest-3],[0,y,h(y)-1.65],4.28,oak[2])
  g.box(-2.33,-24,-1.37,4.66,48,2.74,oak[2])
}
function turnBay(g){
  // One continuous chamfer, a masonry plinth and a brace below the return.
  const end=11.45
  const at=(t,z)=>[-bay*t,end*t,z]
  g.section?.('落地护壁与承托')
  for(let j=0;j<5;j++){
    const a=j/5,b=(j+1)/5
    g.beam(at(a,1.58),at(b,1.58),3.16,rock[j%2+2])
    const panel=d=>[at(a+.002,3),at(b-.002,3),at(b-.002,30-4*b),at(a+.002,30-4*a)]
      .map(([x,y,z])=>[x+d*end/bay,y+d,z])
    prism(g,panel(-1.08),panel(1.08),oak[4+j%2],oak[2])
  }
  g.beam(at(0,4.03),at(1,4.03),2.44,oak[2])
  g.beam(at(0,30),at(1,26),2.68,oak[3])
  g.section?.('石背墙与角柱')
  for(let j=0;j<6;j++)g.box(-bay-1.38,0,j*4.4,2.76,end,4.34,rock[j%2+2])
  g.box(-bay-1.56,end-1.56,0,3.12,3.12,27.6,oak[2])
  g.beam([-1.3,1.3,10],[-13.8,11,28],2.71,oak[2])
  g.beam([-1.3,1.3,23],[0,10.5,28.2],2.14,oak[2])
}
function landing(g){
  for(let i=0;i<6;i++){
    const x=i*26/6
    g.section?.('平台面板')
    g.box(x,-11,4.01,26/6-.09,38,1.94,['#754844','#714440','#774a46'][i%3])
    if(i%2===1)g.box(x+.3,-11+i,5.95,.21,12+i,.08,'#684044')
    for(const y of [-9,25])g.box(x+2,y,5.94,.57,.61,.11,oak[2])
  }
  g.section?.('平台底梁')
  for(const y of [-11,4,23.7])g.box(0,y,.04,26,3.23,4.1,oak[2])
  g.box(23,-11,.36,3,38,3.73,oak[2])
  g.box(0,25,.51,26,2,3.68,oak[3])
}
function shortStep(g){
  g.section?.('外挑短踏步')
  for(const y of [-6,10.36])g.box(0,y,0,8.35,2.64,1.76,oak[2])
  g.box(0,-6,1.58,8.76,19,1.6,'#784943')
  g.box(7.31,-6,.26,1.52,19,1.49,oak[2])
  g.box(3.7,-6,3.18,.24,19,.09,oak[3])
}
function insetDoor(g){
  g.section?.('内凹单扇门')
  g.box(-11.8,-2.08,0,23.6,3,26.5,oak[0])
  for(let i=0;i<6;i++){
    const x=-8.7+i*2.9
    g.box(x,.82,.28,2.68,.68,20.3,['#554337','#514034','#493932'][i%3])
    if(i%2)g.box(x+.24,1.51,1.93,.29,.12,12.6,oak[2])
  }
  for(const x of [-11.7,8.7])g.box(x,-1.66,0,3.2,5.1,24.2,oak[2])
  g.box(-12.8,-1.86,20.57,25.6,5.72,4.44,oak[1])
  g.box(-12.42,3.84,23.98,24.84,.63,1.22,oak[3])
  g.box(-6.9,1.54,9,.92,.68,3,iron[2])
  g.box(-6.62,2.16,10.3,1.18,.72,1.28,gold[4])
}


const lapSide=-7.6,bend=9.55, return_cheek=17.75, return_toe=3.82, return_lean=.388
const return_edgeAt=x=>return_cheek+(return_toe-return_cheek)*Math.max(0,x-bend)/(wing-bend)
const return_fold=(x,y,z=0)=>[x,y,z-return_lean*y]
function return_skirt(g,seed=0,_,thickness=100){
  const rng=seedStream(seed+578)
  const board=z=>[return_fold(lapSide,-1.2,z),return_fold(wing,-1.2,z),return_fold(wing,return_toe,z),return_fold(bend,return_cheek,z),return_fold(lapSide,return_cheek,z)]
  g.section?.('收檐 · 搭接承板')
  prism(g,board(-1.73),board(0),slate[2],oak[2])
  // The two additional end slates run into the masonry reveal. They
  // are supported by a projecting trimmer at the last bay.
  const step=return_cheek/2,pitch=wing/5
  for(const j of [1,0]){
    const start=j?step-2.37:-1.13
    const cuts=j?[-1,-.21,.5,1.5,2.5,3.5]:[-1,0,1,2,3,4,5]
    for(let k=1;k<cuts.length;k++){
      const a=pitch*cuts[k-1]+.043,b=pitch*cuts[k]-.043
      const h=2.84*thickness/100
      const tip=x=>Math.min(return_edgeAt(x)+.49,(1+j)*step+.52)
      const bevel=Math.min(1.38,(b-a)*.22)
      const outline=[[a,start],[b,start],[b,tip(b)-bevel],[b-.28*bevel,tip(b-.28*bevel)-bevel*.45],
        [b-bevel,tip(b-bevel)],[(a+b)/2,tip((a+b)/2)+.14],[a+bevel,tip(a+bevel)],
        [a+.25*bevel,tip(a+.25*bevel)-bevel*.36],[a,tip(a)-bevel]]
      const ring=(top,tail,tuck)=>outline.map(([u,v],i)=>return_fold(u,v-(i>2&&i<8?tuck:0),i<2?tail:top))
      const z=j?.14:.86,r=rng(),tone=r<.23?4:r>.73?6:5
      const bottom=ring(z,.07,0),rim=ring(z+h-.55,.24,0),crown=ring(z+h,.48,.44)
      g.section?.('炉口低檐 · 第'+(2-j)+'排 · 瓦')
      g.face([...bottom].reverse(),slate[1]);g.face(crown,slate[tone])
      for(let i=0;i<bottom.length;i++){
        const n=(i+1)%bottom.length
        g.face([bottom[i],bottom[n],rim[n],rim[i]],slate[i===4||i===5?3:2])
        g.face([rim[i],rim[n],crown[n],crown[i]],slate[i===4&&tone>4?7:tone])
      }
    }
  }
}
function return_cheekFrame(g){
  g.section?.('挑头端撑')
  g.beam([5,-6,-12],[lapSide+.8,0,-3],2.62,oak[2])
  // The mitre shares the actual outer corner of the main fascia.
  const tip=(x,z)=>return_fold(x,return_edgeAt(x),z)
  g.section?.('折檐 · 斜封边')
  for(const [z,w,c] of [[-2.5,2.66,2],[-1.1,1.88,4],[-3.68,1.21,1]]){
    g.beam(tip(lapSide,z),tip(bend,z),w,oak[c])
    g.beam(tip(bend,z),tip(wing,z),w,oak[c])
    for(const x of [lapSide,wing])g.beam(return_fold(x,0,z),tip(x,z),w,oak[c])
  }
  g.section?.('折檐 · 嵌槽枋')
  g.beam([lapSide,0,-3.15],[wing,0,-3.15],2.74,oak[2])
  for(const x of [-5,2,10,18,26,34]){
    g.section?.('折檐 · 挑椽')
    g.beam(return_fold(x,-3.5,-2.77),tip(x,-2.77),2.14,oak[3])
    g.beam(return_fold(x,-4,-11),return_fold(x,return_edgeAt(x)-1.7,-3.43),1.78,oak[3])
    g.cyl(...return_fold(x,return_edgeAt(x)-1,-3.98),.72,.46,iron[3],6)
  }
}

// Throat and ash pit have different axes. A tapered refractory transition
// carries the throat. The visor occupies only the working arc of the kiln.
const duct=[-7.75,-1.07,8.08]
function visor(g){
  const cuts=16,step=TAU/cuts
  const polar=(t,r,z,shift=1)=>{
    const [x,y]=archPoint(r*sin(t),r*cos(t),z)
    return [x+duct[0]*shift,Math.max(-14.39,y+duct[1]*shift),z]
  }
  for(let i=0;i<cuts;i++){
    const a=i*step,b=a+step
    const block=(r,w,z,s)=>[polar(a,r-w,z,s),polar(a,r,z,s),polar(b,r,z,s),polar(b,r-w,z,s)].reverse()
    g.section?.('偏心收烟砖')
    prism(g,block(17.43,10.17,.03,0),block(10.72,4.51,7.81,1),rock[3],[rock[2],rock[3+i%2],rock[2],rock[2]])
    g.section?.('喉口 · 折边泛水')
    prism(g,block(12.53,4.2,6.6,1),block(10.1,2,8.28,1),iron[4],iron[3])
  }
  const begin=-2.63,end=.72,count=10
  for(let i=0;i<count;i++){
    const a=begin+i*(end-begin)/count,b=begin+(i+1)*(end-begin)/count
    const ring=(z,r,lip=0)=>[polar(a,10.54,z+1.2),polar(a,r,z),polar(b,r,z),polar(b,10.54,z+1.2)]
      .map(([x,y,h])=>[x,y,h+lip]).reverse()
    g.section?.('半环挑罩 · 铜片')
    const face=['#996150','#ae775b','#a66e54'][i%3]
    prism(g,ring(4.62,21.14),ring(6.7,21.56),face,oak[3])
    prism(g,ring(6.7,21.56),ring(6.7,21.1,.44),face,oak[4])
    g.beam(polar(a,10.7,8.33),polar(a,21.12,7.14),.56,oak[3])
    g.beam(polar(a,21.1,7.08),polar(b,21.1,7.08),.44,oak[5])
    if(i%2===0||i===count-1){
      const t=i===count-1?b-.06:a+.06
      g.section?.('挑罩 · 铸铁托脚')
      g.beam(polar(t,18.6,-3.46),polar(t,18.6,4.74),1.83,iron[2])
      g.beam(polar(t,18.6,-2),polar(t,14,1.7,.22),1.72,iron[2])
      g.beam(polar(t,17.2,4.8),polar(t,21,4.8),1.84,oak[2])
      g.cyl(...polar(t,18.6,7.34),.58,.51,gold[4],6)
    }
  }
  g.section?.('罩檐 · 铜搭扣')
  const p=(u,z)=>polar(-.32+u,21.75,z)
  g.beam(p(0,-.64),p(0,7.72),1.96,gold[4])
  for(const t of [-1,1]){
    g.beam(p(0,8.68),p(t*.13,6.44),1.28,gold[5])
    g.beam(p(t*.13,6.44),p(0,4.18),1.13,gold[4])
  }
  g.cyl(...p(0,5.1),.86,1.6,gold[6],6)
}


function shopParts(part){
  part('forgeVentRoof','高窗偏脊瓦顶','街屋屋顶',ventRoof)
  part('forgeVentFrame','锻坊 · 偏脊托椽','工坊 · 木构',ventFrame)
  part('forgeTallGable','锻坊 · 高山墙','工坊 · 木构',highGable)
  part('forgeHighVent','锻坊 · 高窗百叶','工坊 · 木构',clerestory)
  part('forgeCorner','锻坊 · 斜向转角墙','工坊 · 木构',turnBay)
  part('forgeLanding','东门宽木台','工坊 · 木构',landing)
  part('forgeHalfStep','短踏板','工坊 · 木构',shortStep)
  part('forgeInsetDoor','内凹竖板门','工坊 · 木构',insetDoor)
  part('forgeVisor','偏心收烟肩与半环挑罩','工坊 · 圆炉',visor)
  part('forgeEave','锻坊 · 转折腰檐','街屋屋顶',return_skirt)
  part('forgeEaveTimber','锻坊 · 转折封檐木','工坊 · 木构',return_cheekFrame)
  part('forgeFooting','四开间条石墙脚','工坊 · 木构',g=>{
    for(let j=0;j<7;j++){
      g.section?.('木地板')
      g.box(-len,-depth+depth*j/7,2.4,len,depth/7-.22,1.58,oak[3+j%2])
    }
    for(let s=0;s<2;s++){
      g.section?.('纵横墙脚')
      for(let i=0;i<10;i++){
        const x=-len+i*len/10,y=-depth*s
        g.box(x,y-1.95,0,len/10-.17,3.9,4.75,rock[3+i%2])
      }
      for(let i=0;i<6;i++)g.box(-s*len-1.85,-depth+i*8,0,3.7,7.79,4.78,rock[3+i%2])
    }
  })
  part('forgePost','工坊榫接立柱','工坊 · 木构',g=>{
    g.box(-1.84,-1.84,0,3.68,3.68,stud,oak[2])
    for(const z of [0,stud-5])g.box(-2.15,-2.15,z,4.3,4.3,4.78,oak[3])
    for(const t of [-1,1]){
      g.box(-1.15,1.9*t-.11,7,.63,.22,19,oak[4])
      g.box(1.9*t-.11,-1.14,8,.22,.63,18,oak[4])
    }
    g.box(-2.34,-2.34,4.55,4.68,4.68,1.39,iron[2])
  })
  part('forgeBay','榫槽木墙板','工坊 · 木构',(g,s)=>{
    g.box(-bay/2,-.87,4.25,bay,1.74,stud-5.25,oak[2])
    for(let j=0;j<5;j++){
      const x=-bay/2+j*bay/5
      g.box(x,-1.18,6,bay/5-.15,2.36,stud-9,oak[(j+s)%3===1?4:5])
      if(j%2===1)g.box(x+1,1.16,10+j,.37,.25,8-j,oak[3])
    }
    for(const z of [5,stud-5])g.box(-bay/2,-1.74,z,bay,3.48,3.5,oak[2])
  })
  part('forgeHeader','开间连梁','工坊 · 木构',g=>{
    g.box(0,-1.92,0,bay,3.84,3.8,oak[2])
    g.box(0,1.84,2.4,bay,.3,.64,oak[4])
    for(const x of [2,bay-2])g.box(x-.44,1.94,1,.88,.37,.88,iron[4])
  })
  part('forgeHatch','开敞售货窗','工坊 · 木构',g=>{
    for(const x of [-9.2,7.4])g.box(x,-1.65,4.4,1.8,3.3,27,oak[2])
    g.box(-9.75,-1,4.4,19.5,2.45,6.5,oak[3])
    g.box(-9.75,-1.25,24.9,19.5,2.5,stud-27,oak[3])
    g.box(-10.1,-3.2,9.25,20.2,7.2,2.3,oak[4])
    g.box(-10.1,-1,23.5,20.2,4,2.5,oak[2])
    for(const x of [-6.3,5.8])g.box(x-.9,-1.48,11.5,1.8,2.96,12,oak[1])
    g.box(-8,-6.2,11.4,16,1.46,13.4,oak[1])
    for(const x of [-2,1.33]){g.cyl(x,.6,11.55,1.44,3.1,oak[5],8);g.cyl(x,.6,14.65,1.44,.48,iron[4],8)}
  })
  part('forgeOriel','锻坊凸窗与搁板','工坊 · 木构',out=>{
    const g={box:(x,y,...a)=>out.box(x,y+7.1,...a),cyl:(x,y,...a)=>out.cyl(x,y+7.1,...a)}
    for(const x of [-10.1,8.28])out.box(x,-.2,4.2,1.82,7.15,26.98,oak[2])
    for(const z of [4.04,25.21])out.box(-9.8,0,z,19.6,7.2,5.62,oak[3])
    for(const x of [-8.4,8.4])out.beam([x,1,3.2],[x,9.6,9.6],1.53,oak[2])
    for(const x of [-9.2,7.4])g.box(x,-1.65,4.4,1.8,3.3,27,oak[2])
    g.box(-9.75,-1,4.4,19.5,2.45,6.5,oak[3])
    g.box(-9.75,-1.25,24.9,19.5,2.5,stud-27,oak[3])
    g.box(-10.1,-3.2,9.25,20.2,7.2,2.3,oak[4])
    g.box(-10.1,-1,23.5,20.2,4,2.5,oak[2])
    for(const x of [-6.3,5.8])g.box(x-.9,-1.48,11.5,1.8,2.96,12,oak[1])
    g.box(-8,-6.2,11.4,16,1.46,13.4,oak[1])
    for(const x of [-2,1.33]){g.cyl(x,.6,11.55,1.44,3.1,oak[5],8);g.cyl(x,.6,14.65,1.44,.48,iron[4],8)}
  })
  part('forgeReturn','折檐下转角木墙','工坊 · 木构',g=>{
    // The kiln wall returns out of the last structural bay and supports
    // the new purlin. The right jamb is also the eave's knee-brace seat.
    const end=11.5
    g.section?.('纵向短墙')
    for(let i=0;i<5;i++){
      const y=end*i/5
      g.box(-1,y,0,2,end/5-.09,stud-4.68-y*returnPitch,oak[3+i%2])
    }
    g.section?.('落地护壁与承托')
    for(let j=0;j<5;j++){
      const a=-bay+bay*j/5
      const z=stud-5.83+(j>2?.36:0)
      g.box(a,end-1.02,2.49,bay/5-.08,2.04,z-2.49,oak[j%3===0?5:4])
      g.box(a,end-1.66,0,bay/5-.17,3.32,3.04,rock[j%2+2])
    }
    g.box(-bay,end-1.4,3.04,bay,2.8,2.32,oak[3])
    g.box(-bay,end-1.23,stud-6.45,bay,2.46,2,oak[3])
    g.box(-1.7,end-1.7,.11,3.4,3.4,stud-5.12,oak[2])
    g.beam([-bay+1,0,stud-8.63],[-bay+1,end,stud-5.82],2.31,oak[3])
    g.section?.('炉侧转角墙')
    for(let i=0;i<6;i++){
      const t=i/6,x=-bay*t,y=end*t
      g.beam([x,y,1],[x-bay/6,y+end/6,1],2.8,rock[3+i%2])
      for(let j=0;j<2;j++){
        const a=(i+j*.5)/6
        g.beam([-bay*a,end*a,2],[-bay*a,end*a,stud-5.5-1.5*a],2.51,oak[(i+j)%3?4:5])
      }
    }
    for(const k of [0,1])g.box(-bay*k-1.83,end*k-1.83,.24,3.66,3.66,stud-4.97-k*1.5,oak[2])
    g.beam([0,0,stud-5.3],[-bay,end,stud-6.82],3.84,oak[3])
    g.beam([0,0,stud-13],[0,12,stud-6.7],2.48,oak[2])
    g.beam([0,0,stud-5.9],[0,14,stud-7.2],2.91,oak[2])
    // A pair of mortised feet and a low timber sill support the angled wall.
    for(const x of [0,-bay]){
      const y=x===0?0:end
      g.box(x-2.25,y-2.25,0,4.5,4.5,3.41,rock[3])
      g.box(x-2,y-2,3.4,4,4,1.48,oak[3])
    }
    g.beam([.73,1.38,4.3],[-bay+.73,end+1.38,4.3],2.13,oak[3])
  })
  part('forgeGable','锻坊嵌木山墙','工坊 · 木构',g=>{
    const half=depth/2
    const wall=x=>[[x,-half,0],[x,half,0],[x,half,roofZ(half)-.8],[x,0,rise-1.4],[x,-half,roofZ(half)-.8]]
    prism(g,wall(-2.6),wall(0),oak[4],oak[2])
    for(let y=-20;y<=20;y+=5)g.box(0,y-.25,.2,.66,.5,roofZ(y)-2,oak[3])
    g.box(0,-1.28,0,2,2.56,rise-1.45,oak[2])
    for(const s of [-1,1])g.beam([1,s*half,.7],[1,0,rise-2],2.63,oak[2])
  })
  part('forgeRoof','锻坊双坡青瓦','街屋屋顶',mainRoof)
  part('forgeSkirt','工坊 · 斜收二排瓦','街屋屋顶',skirt)
  part('forgeCheek','工坊 · 挑椽与回檐','工坊 · 木构',cheekFrame)
  part('forgeCowl','工坊 · 放射铜罩','工坊 · 圆炉',cowl)
  part('forgeApron','炉筒折腰低檐','街屋屋顶',apron)
  part('forgeRidge','工坊脊梁与托檐椽','工坊 · 木构',roofCarpentry)
  part('forgePorch','东山墙木平台','工坊 · 木构',g=>{
    for(let i=0;i<5;i++){
      g.section?.('平台面板')
      g.box(i*4,-23,3.6,3.93,46,2.35,oak[i===2?4:5])
      for(const y of [-21,21])g.cyl(2+i*4,y,5.95,.32,.16,iron[2],5)
    }
    g.section?.('下承木枋')
    for(let y of [-22,0,22])g.box(0,y-1,0,20,2,4,oak[2])
    g.box(18,-23,0,2,46,4,oak[3])
    g.box(19.82,-23,2.77,.18,46,.73,oak[1])
  })
  part('forgeTread','踏板与垫木','工坊 · 木构',g=>{
    g.box(0,-17,0,8,38,2.25,oak[2])
    g.box(0,-17.14,2.25,8.21,38.28,1.18,oak[4])
    g.box(0,-17,0,8.31,38,1.42,oak[3])
    g.box(8.12,-12,0,4.56,30,1.47,oak[3])
    g.box(8.12,-12,1.47,4.75,30,.52,oak[4])
  })
  part('forgeRail','门廊扶栏','工坊 · 木构',g=>{
    g.box(0,-.96,9,19.7,1.92,2.35,oak[3])
    g.box(16,-1.55,0,3.1,3.1,12,oak[2])
    g.box(15.6,-1.95,10.44,3.9,3.9,1.64,oak[4])
    g.cyl(17.5,0,12,1.42,1.6,gold[4],8)
    g.box(16.33,-1.6,9.08,3.91,3.12,.45,iron[2])
  })
  part('forgeShield','凸脐圆盾','工坊 · 兵器',(g,s)=>{
    const tint=[red[3],slate[5],gold[4],iron[4]][s%4]
    disk(g,0,0,0,7.2,1.36,iron[4])
    disk(g,0,0,1.36,6.45,.62,iron[6])
    disk(g,0,0,1.98,5.76,.64,tint)
    disk(g,0,0,2.62,2.52,.8,iron[3])
    disk(g,0,0,3.42,1.47,.74,gold[5],8)
    for(let i=0;i<8;i++)disk(g,5.3*cos(i*TAU/8),5.3*sin(i*TAU/8),2.62,.44,.47,iron[6],5)
  })
  part('forgeShieldRail','山墙出挑挂盾架','工坊 · 兵器',g=>{
    for(const y of [-11,0,18]){
      g.beam([.6,y,0],[7.44,y,0],1.75,oak[2])
      g.beam([1.2,y,-4],[6.12,y,0],1.2,oak[3])
    }
    for(const [a,b] of [[[-13,-5],[1,8]],[[1,8],[11,15]],[[11,15],[20,2]]])
      g.beam([6.33,...a],[6.33,...b],2.12,oak[2])
    g.beam([6.3,-12,0],[6.3,20,0],2.08,oak[3])
  })
}

// The furnace is hollow. All blocks end at the reveal of the actual portal.
// Their azimuth changes per course as the wall steps in towards the throat.
function furnaceParts(part){
  const group='工坊 · 圆炉'
  part('forgeBody','错缝石砌炉身',group,(g,seed)=>{
    const random=seedStream(seed+481)
    g.section?.('灰膛底盘')
    g.cyl(0,0,0,24.62,2.7,rock[1],24)
    const levels=[[0,26.5],[7,26.25],[14,24.8],[21.25,22.6],[26,20.25],[29.5,17.25]]
    for(let j=0;j<levels.length-1;j++){
      const [z0,r0]=levels[j],[z1,r1]=levels[j+1]
      const n=j===0?13:j===1?12:11,angle=Math.asin(15.7/((r0+r1)*.5))
      const span=(TAU-2*angle)/n
      for(let i=0;i<n;i++){
        const a=angle+i*span,b=angle+(i+1)*span
        const offset=(j%2===0?-.32:0)*span
        const u=i?a+offset:angle,v=i+1===n?TAU-angle:b+offset
        const c=3+Math.floor(1.97*random())
        g.section?.('石墙 · 第'+(j+1)+'层')
        wedge(g,u,v,[z0,r0-.62,r0-6],[z1,r1-.62,r1-6],rock[3],rock[2],rock[1])
        wedge(g,u+.004,v-.004,[z0+.09,r0,r0-2],[z1-.39,r1,r1-2],rock[c],rock[c],rock[2])
        wedge(g,u+.006,v-.006,[z1-.39,r1,r1-2],[z1-.09,r1-.42,r1-2],rock[c],rock[c],rock[3])
        const p=(t,r,z)=>archPoint(r*sin(t),r*cos(t),z)
        g.beam(p(u,r0,z0+.35),p(u,r1,z1-.39),.46,rock[2])
        if(i%3!==2)g.beam(p(u+.035,r1-.09,z1-.57),p(u+.185,r1-.09,z1-.57),.48,rock[5])
      }
    }
    // Shoulders above the arch rise to meet the flue. Full rear opening
    // below the neck remains visible when removing the grate and fire.
    g.section?.('拱背过渡石')
    for(let k=0;k<8;k++){
      const step=(u,z)=>archPoint(u,Math.sqrt(Math.max(1,20.7**2-u*u)),z)
      const x=-16+4*k,y=x+4,base=t=>11.56+13.9*Math.sqrt(Math.max(0,1-(t/16.1)**2))
      const side=t=>[step(t,base(t)),step(t,25.9),archPoint(t,8,25.9),archPoint(t,7,base(t))].reverse()
      prism(g,side(x),side(y),rock[3],[rock[2],rock[3],rock[3],rock[4]],rock[3])
    }
    for(let i=-3;i<=3;i++)wedge(g,i*.281-.14,i*.281+.14,[25.7,20.3,11],[29.6,17.3,10],rock[4],rock[3])
  })
  part('forgeArch','楔石炉口与灰台',group,g=>{
    g.section?.('耐火砖衬')
    hotBox(g,-12.8,12.2,2.2,25.6,2.7,19.12,rock[0])
    for(const s of [-1,1]){
      hotBox(g,s<0?-15.85:11.15,13.4,.3,4.7,10.7,11.97,rock[3])
      hotBox(g,s<0?-15.76:11.08,23.72,.28,4.68,1.38,11.84,rock[4])
    }
    // Masonry voussoirs, with a separately keyed centre stone. Radial
    // joints switch from upright to horizontal as they follow the opening.
    for(let i=0;i<9;i++){
      g.section?.(i===4?'拱顶锁石':'门洞楔石')
      const a=i*Math.PI/9+.012,b=(i+1)*Math.PI/9-.012
      const front=(r,t,v)=>archPoint((11.2+r*5.25)*cos(t),v,12.22+(9.44+r*4.13)*sin(t))
      const stones=v=>[front(0,a,v),front(0,b,v),front(1,b,v),front(1,a,v)]
      const reveal=24.1+(i===4?.32:0)
      prism(g,stones(12.2),stones(reveal),rock[i%3===1?5:4],[rock[1],rock[2],rock[4],rock[2]],rock[1])
      g.beam(front(.91,a,reveal),front(.91,b,reveal),.62,rock[i%2?6:5])
      g.beam(front(.06,b,reveal),front(.96,b,reveal),.54,rock[2])
    }
    g.section?.('外挑灰台')
    hotBox(g,-11.26,14.8,.32,22.52,10.22,hearthHeight-.32,rock[2])
    // The stone lip curves around the opening. Its inner edge meets the
    // firebrick floor and both ends turn back into the thick side walls.
    const edge=(x,z,b=0)=>archPoint(x,Math.sqrt(30.29**2-x*x)-b,z)
    for(let i=-2;i<=2;i++){
      const a=(i-.5)*7.15,b=(i+.5)*7.15
      const brick=(z,gap,bevel)=>[archPoint(a+gap,20.1,z),archPoint(b-gap,20.1,z),edge(b-gap,z,bevel),edge(a+gap,z,bevel)]
      prism(g,brick(.03,0,.36),brick(6.53,0,.36),rock[2],rock[2])
      prism(g,brick(.03,.11,.17),brick(6.36,.13,0),rock[4],i%2===0?rock[3]:rock[2],rock[1])
      prism(g,brick(6.36,.13,0),brick(hearthHeight,.17,.9),rock[3],rock[3],rock[1])
    }
  })
  part('forgeFire','炭床与错层炉火',group,(g,seed)=>{
    const rnd=seedStream(seed+601)
    g.section?.('炽热炭床')
    hotBox(g,-11.1,15.2,bedFoot,22.2,9.7,1.26,flame[2])
    for(let j=0;j<3;j++){
      g.section?.('第'+(j+1)+'列炭块')
      for(let i=-5;i<=5;i++){
        const u=i*1.91+(rnd()-.5)*.71,v=17.1+3.08*j,z=4.62-.17*j
        const h=1.34+rnd()*2.78
        const base=archPoint(u,v,z),p=archPoint(u+.25,v,z+h)
        prism(g,loop(...base,1.89,7),loop(...p,1.27,7),flame[5-j],flame[3-j],flame[1])
      }
    }
    for(let i=-6;i<=6;i++){
      const x=i*1.6,d=1-(x/11.24)**2
      const high=2.47+4.33*Math.sqrt(d)+rnd()*2.24
      g.section?.('炉火')
      for(let j=0;j<2;j++){
        const y=17+j*2.65,h=high*(j?.73:1)
        const low=archPoint(x,y,5.16),mid=archPoint(x-.34,y+.3,5.16+h*.62)
        const peak=archPoint(x+.57,y+.61,5.16+h)
        prism(g,loop(...low,1.63,6),loop(...mid,1.15,6),flame[5],[flame[4],flame[3],flame[4]],flame[3])
        prism(g,loop(...mid,1.15,6),loop(...peak,.28,6),flame[7],[flame[6],flame[5],flame[5]],flame[4])
      }
    }
    g.section?.('火床碎炭')
    for(let j=0;j<27;j++){
      const x=(rnd()-.5)*20,y=20+rnd()*3.18
      const z=5.9+rnd()*4.85
      const c=j%6===0?7:j%3===0?6:4
      const a=archPoint(x,y,z),b=archPoint(x+.39,y+.44,z+1+rnd()*.74)
      prism(g,loop(...a,1.26,5),loop(...b,.85,5),flame[c],flame[c-2],flame[2])
    }
    for(let j=-5;j<=5;j++){
      const x=1.91*j,v=25.17-.084*j*j
      const a=archPoint(x,v,2.77),b=archPoint(x-.26,v-.54,3.58+rnd()*1.37)
      prism(g,loop(...a,1.57,6),loop(...b,1.17,6),flame[2+j%2],flame[1],flame[1])
    }
    g.glow(...archPoint(0,23.3,9),8.85,'#ff591c',.12)
    g.glow(...archPoint(-4,22.8,10),4.73,'#ffad2a',.11)
  })
  part('forgeHoop','铜箍与扇形围板',group,g=>{
    g.section?.('锻铜束带')
    g.cyl(0,0,0,18.45,3.2,oak[1],20)
    g.cyl(0,0,2.54,19.13,1.48,gold[2],20)
    for(let i=0;i<16;i++){
      const a=(i-.49)*TAU/16,b=(i+.49)*TAU/16
      g.section?.('辐向围木')
      wedge(g,a,b,[3.45,22.15,9.31],[5.57,22.4,9.68],oak[i%3===0?6:5],oak[3],oak[2])
      wedge(g,a,b,[5.57,22.4,9.68],[6.13,21.91,9.87],oak[i%3===0?6:5],oak[4],oak[3])
      g.beam(archPoint(10*sin(a),10*cos(a),6.05),archPoint(21.85*sin(a),21.85*cos(a),6.05),.56,oak[3])
      if(i%2===0){
        const p=archPoint(18*sin(i*TAU/16),18*cos(i*TAU/16),6.08)
        g.cyl(...p,.58,.36,iron[3],6)
      }
    }
    for(let i of [-1,1]){
      const a=i*.65
      g.beam(archPoint(17*sin(a),17*cos(a),.28),archPoint(20*sin(a),20*cos(a),3.76),1.76,oak[3])
    }
    g.section?.('前扣与销钉')
    hotBox(g,-2.39,19.43,2.9,4.78,3.12,4.1,gold[3])
    hotBox(g,-.77,22.32,.2,1.54,1.15,5.32,gold[5])
    hotBox(g,-.46,23.48,4.16,.92,.27,1.01,iron[1])
    for(const t of [-1,1])g.beam(archPoint(t*1.8,22.64,5.85),archPoint(0,22.64,7.78),.88,gold[6])
  })
  part('forgeFlashing','分段铜箍与烟道泛水',group,g=>{
    g.section?.('锻铜束带')
    g.cyl(0,0,0,18.45,3.2,oak[1],20)
    g.cyl(0,0,2.54,19.13,1.48,rock[3],20)
    for(let i=0;i<16;i++){
      if(i>=2&&i<=6){
        g.section?.('烟道泛水')
        // The iron flashing fits between the wood collar, stone flue and
        // apron without crossing the crown of the receiving slate.
        const a=(i-.503)*TAU/16,b=(i+.503)*TAU/16
        wedge(g,a,b,[3.77,18.61,10.21],[4.11,18.56,10.13],iron[3],iron[2])
        wedge(g,a,b,[4.13,15.18,10.12],[6.26,11.47,10.57],iron[3],iron[3])
        continue
      }
      const a=(i-.49)*TAU/16,b=(i+.49)*TAU/16
      g.section?.('辐向围木')
      wedge(g,a,b,[3.45,22.15,9.31],[5.57,22.4,9.68],oak[i%3===0?6:5],oak[3],oak[2])
      wedge(g,a,b,[5.57,22.4,9.68],[6.13,21.91,9.87],oak[i%3===0?6:5],oak[4],oak[3])
      g.beam(archPoint(10*sin(a),10*cos(a),6.05),archPoint(21.85*sin(a),21.85*cos(a),6.05),.56,oak[3])
      if(i%2===0){
        const p=archPoint(18*sin(i*TAU/16),18*cos(i*TAU/16),6.08)
        g.cyl(...p,.58,.36,iron[3],6)
      }
    }
    for(let i of [-1,1]){
      const a=i*.65
      g.beam(archPoint(17*sin(a),17*cos(a),.28),archPoint(20*sin(a),20*cos(a),3.76),1.76,oak[3])
    }
    g.section?.('前扣与销钉')
    const point=(x,y,z)=>archPoint(rt*(x-y),rt*(x+y),z)
    const strap=(w,d,z)=>[point(-w,19,z),point(w,19,z),point(w,d,z),point(-w,d,z)]
    prism(g,strap(2.35,22.61,2.54),strap(2.35,22.61,6.96),gold[4],gold[3])
    prism(g,strap(.74,23.41,.57),strap(.74,23.41,5.92),gold[6],gold[5])
    for(const t of [-1,1])g.beam(point(t*1.8,22.59,5.15),point(0,22.59,7.76),.82,gold[6])
    g.cyl(...point(.1,23.43,3.2),.53,.88,iron[2],6)
  })
  part('forgeFlue','收分石烟筒',group,g=>{
    const levels=[[0,15.2],[7.8,12.33],[15,9.55],[23.3,8.11],[30,8.2]]
    g.section?.('烟道陶衬')
    for(let i=0;i<8;i++)wedge(g,i*TAU/8,(i+1)*TAU/8,[0,8.51,5.72],[32.21,6.17,4.72],rock[3],rock[1],rock[1])
    for(let j=0;j<levels.length-1;j++){
      const [z,r]=levels[j],[t,q]=levels[j+1]
      g.section?.('砌石烟道')
      for(let i=0;i<8;i++){
        const a=(i+j*.5)*TAU/8
        wedge(g,a,a+TAU/8-.018,[z,r,r-3],[t-.12,q,q-3],rock[5],rock[3+(i+j)%2])
      }
    }
    for(let i=0;i<8;i++)wedge(g,i*TAU/8,(i+1)*TAU/8-.02,[29.8,9.62,4.85],[32.5,9.62,4.85],rock[5],rock[4])
    g.cyl(0,0,25,6.05,.3,rock[0],12)
  })
  part('forgeDuct','窄喉八角烟筒',group,g=>{
    const levels=[[0,8.92],[7.8,8.43],[15,8.24],[23.3,8.11],[30,8.2]]
    g.section?.('烟道陶衬')
    for(let i=0;i<8;i++)wedge(g,i*TAU/8,(i+1)*TAU/8,[0,7.84,5.72],[32.21,6.17,4.72],rock[3],rock[1],rock[1])
    for(let j=0;j<levels.length-1;j++){
      const [z,r]=levels[j],[t,q]=levels[j+1]
      g.section?.('砌石烟道')
      for(let i=0;i<8;i++){
        const a=(i+j*.5)*TAU/8
        wedge(g,a,a+TAU/8-.018,[z,r,r-3],[t-.12,q,q-3],rock[5],rock[3+(i+j)%2])
      }
    }
    for(let i=0;i<8;i++)wedge(g,i*TAU/8,(i+1)*TAU/8-.02,[29.8,9.62,4.85],[32.5,9.62,4.85],rock[5],rock[4])
    g.cyl(0,0,25,6.05,.3,rock[0],12)
  })
  part('forgeHearthBody','收肩错缝石炉',group,(out,seed)=>{
    // The rear of the stone shell tapers beneath the return eave. Carry
    // the same change through the inset bed joints and chamfered courses.
    const dress=([x,y,z])=>{
      const t=Math.max(0,Math.min(1,(z-10)/11.25))
      const f=.90-.728*t+.023*Math.max(0,z-21.25)
      return [x,y< -12?-12+(y+12)*f:y,z]
    }
    const g={
      section:s=>out.section?.(s),cyl:(...a)=>out.cyl(...a),
      face:(points,c)=>out.face(points.map(dress),c),
      beam:(a,b,r,c)=>out.beam(dress(a),dress(b),r,c)
    }
    const random=seedStream(seed+481)
    g.section?.('灰膛底盘')
    g.cyl(0,0,0,24.62,2.7,rock[1],24)
    const levels=[[0,26.76],[7,26.25],[14,24.8],[21.25,22.6],[26,20.25],[29.5,17.25]]
    for(let j=0;j<levels.length-1;j++){
      const [z0,r0]=levels[j],[z1,r1]=levels[j+1]
      const n=j===0?13:j===1?12:11,angle=Math.asin(15.7/((r0+r1)*.5))
      const span=(TAU-2*angle)/n
      for(let i=0;i<n;i++){
        const a=angle+i*span,b=angle+(i+1)*span
        const offset=(j%2===0?-.32:0)*span
        const u=i?a+offset:angle,v=i+1===n?TAU-angle:b+offset
        const c=3+Math.floor(1.97*random()),lit=c+(j>1&&i<3?1:0)
        g.section?.('石墙 · 第'+(j+1)+'层')
        wedge(g,u,v,[z0,r0-.62,r0-6],[z1,r1-.62,r1-6],rock[3],rock[2],rock[1])
        wedge(g,u+.004,v-.004,[z0+.09,r0,r0-2],[z1-.39,r1,r1-2],rock[lit],rock[lit],rock[3])
        wedge(g,u+.006,v-.006,[z1-.39,r1,r1-2],[z1-.09,r1-.42,r1-2],rock[c],rock[c],rock[3])
        const p=(t,r,z)=>archPoint(r*sin(t),r*cos(t),z)
        g.beam(p(u,r0,z0+.35),p(u,r1,z1-.39),.46,rock[3])
        if(i%3!==2)g.beam(p(u+.035,r1+.05,z1-.57),p(u+.185,r1+.05,z1-.57),.51,rock[c+1])
      }
    }
    // Shoulders above the arch rise to meet the flue. Full rear opening
    // below the neck remains visible when removing the grate and fire.
    g.section?.('拱背过渡石')
    for(let k=0;k<8;k++){
      const step=(u,z)=>archPoint(u,Math.sqrt(Math.max(1,20.7**2-u*u)),z)
      const x=-16+4*k,y=x+4,base=t=>11.56+13.9*Math.sqrt(Math.max(0,1-(t/16.1)**2))
      const side=t=>[step(t,base(t)),step(t,25.9),archPoint(t,8,25.9),archPoint(t,7,base(t))].reverse()
      prism(g,side(x),side(y),rock[3],[rock[2],rock[3],rock[3],rock[4]],rock[3])
    }
    for(let i=-3;i<=3;i++)wedge(g,i*.281-.14,i*.281+.14,[25.7,20.3,11],[29.6,17.3,10],rock[4],rock[3])
  })
  part('forgeHearthArch','圆券炉口与五块挑台石',group,g=>{
    const mortar='#51495f', ash='#534d60',stone='#666375',light='#777686'
    g.section?.('耐火砖衬')
    hotBox(g,-12.7,10.5,1,25.4,4.4,20.7,rock[0])
    // Each voussoir is an annular sector. The back of the arch is buried
    // in the lining, the outer ring rolls into the stone shoulders.
    const pt=(a,t,off=0)=>{
      const u=(11.46+a*5.89)*cos(t),v=23.81-1.48*a-.0127*u*u
      return archPoint(u,v+off,10.48+(10.9+a*6.1)*sin(t))
    }
    for(let i=0;i<9;i++){
      const t=i*Math.PI/9,end=(i+1)*Math.PI/9
      g.section?.(i===4?'拱顶锁石':'炉券楔石')
      const face=(d,k,b)=>[pt(k,t+b,d),pt(k,end-b,d),pt(1-k,end-b,d),pt(1-k,t+b,d)]
      const c=i===4?'#6d6a78':i%2?stone:'#59586c'
      const relief=i===4?.67:i%2?.32:.2
      prism(g,face(-9,0,0),face(-.64,0,0),mortar,[ash,rock[2],stone,rock[2]])
      prism(g,face(-.65,0,.008),face(relief-.29,.012,.009),c,[mortar,ash,light,ash])
      prism(g,face(relief-.29,.012,.009),face(relief,.07,.021),c,[ash,ash,light,ash])
      g.beam(pt(.94,t+.023,relief),pt(.94,end-.02,relief),.57,i===4?rock[6]:light)
      g.beam(pt(.13,t+.005,relief),pt(.92,t+.005,relief),.41,mortar)
    }
    for(const side of [-1,1]){
      g.section?.('圆券柱脚')
      const leg=(z,p)=>[[11.46,13],[17.35,13],[17.35,18.88+p],[11.46,22.31+p]].map(([u,v])=>archPoint(u*side,v,z))
      prism(g,leg(.1,3.61),leg(10.48,.18),stone,[mortar,ash,side>0?stone:'#514b61',ash])
      g.beam(leg(10.43,.21)[2],leg(10.43,.21)[3],.55,light)
      g.beam(leg(.3,3.6)[2],leg(10.43,.21)[2],.56,mortar)
    }
    g.section?.('外挑灰台')
    hotBox(g,-11.5,14.4,.34,23,8.41,hearthHeight-.34,rock[2])
    // Fan the stones around the fire. A rounded top arris catches light
    // on the exposed surfaces; the inner edge sits flush with the coals.
    for(let j=-2;j<=2;j++){
      g.section?.('前挑台沿石')
      const ring=(z,d,m)=>{
        const a=(j-.5)*.251+m,b=(j+.5)*.251-m
        const corner=(r,t)=>archPoint(r*sin(t),r*cos(t)-.38,z)
        return [corner(25.6+d,a),corner(25.6+d,b),corner(30.18-d,b),corner(30.18-d,a)]
      }
      prism(g,ring(.05,.24,0),ring(6.29,.24,0),mortar,mortar)
      prism(g,ring(.28,.13,.005),ring(6.38,0,.005),stone,[ash,mortar,j%2?rock[2]:rock[3],mortar])
      prism(g,ring(6.38,0,.005),ring(hearthHeight,.58,.01),j%2?rock[3]:stone,[ash,rock[3],stone,rock[3]])
      const p=ring(hearthHeight,.6,.014)
      g.beam(p[2],p[3],.46,j%2?stone:light)
    }
  })
  part('forgeHearthFire','弧形炭床与炉焰',group,(g,seed)=>{
    const rnd=seedStream(seed+601)
    const coal=palette('783639 903b38 993a36 a34036 b84b38 c96238 e08a3d f7b450')
    g.section?.('弧形炉床')
    const rim=(u,z)=>archPoint(u,Math.sqrt(26.51**2-u*u),z)
    for(let i=-5;i<=5;i++){
      const l=(i-.5)*2,r=l+2
      const strip=z=>[archPoint(l,13.8,z),archPoint(r,13.8,z),rim(r,z),rim(l,z)]
      prism(g,strip(bedFoot),strip(3.19),coal[i%2?2:3],coal[1])
    }
    // Combustion is brightest at the back, with dark clinker near the lip.
    for(let j=0;j<4;j++){
      g.section?.('炉床 · 第'+(j+1)+'排炽炭')
      for(let i=-5;i<=5;i++){
        const u=i*1.96+(rnd()-.5)*.72, v=17.2+j*2.76-.031*u*u
        const z=bedFoot+.3, height=3.74-j*.64+rnd()*1.67
        const p=archPoint(u,v,z),q=archPoint(u+.24,v-.3,z+height)
        const c=(j<2?5:2)+(rnd()<.26?1:0)
        prism(g,loop(...p,1.76,7),loop(...q,1.16,7),coal[c],[coal[c-1],coal[c-1],coal[c-1]],coal[1])
        if(rnd()<.47)prism(g,loop(...q,.87,5),loop(q[0],q[1],q[2]+.61,.48,5),coal[c+1],coal[c])
      }
    }
    for(let i=-6;i<=6;i++){
      const u=i*1.62,h=2.96+4.64*Math.sqrt(1-(u/11.24)**2)+rnd()*2.16
      g.section?.('炉炎')
      for(let j=0;j<2;j++){
        const v=17+j*3.16,ht=h*(j?.77:1)
        const p=archPoint(u,v,5.13),q=archPoint(u-.34,v+.3,5.13+ht*.62),r=archPoint(u+.57,v+.61,5.13+ht)
        prism(g,loop(...p,1.63,6),loop(...q,1.15,6),coal[5],[coal[5],coal[4],coal[5]],coal[3])
        prism(g,loop(...q,1.15,6),loop(...r,.28,6),coal[7],[coal[6],coal[6],coal[6]],coal[5])
      }
    }
    g.section?.('碎炭与炉星')
    for(let j=0;j<27;j++){
      const x=(rnd()-.5)*19.87,y=20+rnd()*3.8,z=5.92+rnd()*4.9,c=j%6===0?7:j%3===0?6:5
      const a=archPoint(x,y,z),b=archPoint(x+.39,y+.44,z+.64+rnd()*.92)
      prism(g,loop(...a,1.11,5),loop(...b,.69,5),coal[c],coal[c-1],coal[4])
    }
    g.section?.('炉口 · 赤焰带')
    for(let j=-6;j<=6;j++){
      const u=j*1.57,v=21.62-.018*u*u,w=11.76-.029*u*u
      const p=archPoint(u,v,w),q=archPoint(u+.24,v,w+1.72+rnd()*1.23)
      prism(g,loop(...p,1.46,6),loop(...q,.91,6),coal[7],[coal[6],coal[5],coal[6]],coal[5])
    }
    g.glow(...archPoint(0,23.3,9),14.75,'#ff653a',.08)
    g.glow(...archPoint(-4,22.8,10),6.1,'#ffbc63',.09)
  })

  part('forgeBellows','双层皮风箱与吹管',group,g=>{
    const plank=(z,k)=>[[-9,-6],[-6,-8],[3,-6],[10,-2],[10,2],[3,6],[-6,8],[-9,6]].map(([x,y])=>[x,y*k,z])
    for(let j=0;j<2;j++){
      const h=j*4.7
      g.section?.('折叠皮囊')
      prism(g,plank(h,1),plank(h+1.27,1),oak[5],oak[2])
      prism(g,plank(h+1.27,.92),plank(h+2.94,1.05),oak[3],red[1])
      prism(g,plank(h+2.94,1.05),plank(h+4.7,.95),oak[4],red[2])
    }
    prism(g,plank(9.4,1),plank(10.65,1),oak[5],oak[3])
    g.beam([-14,0,11],[3,0,10],1.72,oak[4])
    g.beam([8,0,5.2],[17,0,5.2],2.77,iron[3])
    for(let i of [-1,1])g.box(-7.2,i*4-.45,10.64,9,.9,.52,iron[2])
  })
  part('forgeCoal','铁箍炭筐',group,(g,s)=>{
    const rand=seedStream(s+57)
    const wicker=palette('392c30 554039 664b40 805d46 92684d a77c56')
    prism(g,loop(0,0,0,4.65),loop(0,0,10,6.68),iron[1],[wicker[2],wicker[3],wicker[2],wicker[4]])
    for(const z of [1,7.7])g.cyl(0,0,z,5.32+.19*z,.94,iron[2],12)
    for(let i=0;i<12;i++){
      const t=i*TAU/12
      g.beam([4.66*cos(t),4.66*sin(t),.47],[6.59*cos(t),6.59*sin(t),9.95],.61,wicker[1])
      wedge(g,t,t+TAU/12-.025,[9.84,6.81,5.86],[11.37,6.82,5.86],wicker[5],wicker[2],wicker[1])
    }
    for(let j=0;j<14;j++){
      const t=rand()*TAU,r=rand()*4.6
      g.cyl(r*cos(t),r*sin(t),10,.92+rand()*.96,.6+rand()*1.42,['#262535','#363441','#555665'][j%3],5)
    }
  })
  part('forgePail','箍木淬火水桶',group,g=>{
    prism(g,loop(0,0,0,2.63),loop(0,0,6,3.65),'#43404c',[oak[3],oak[4],oak[3],oak[5]])
    for(const z of [1,4.9])g.cyl(0,0,z,2.94+.17*z,.64,iron[2],12)
    for(let i=0;i<12;i++)wedge(g,i*TAU/12,(i+1)*TAU/12-.03,[5.82,3.7,3],[6.85,3.87,3.15],oak[5],oak[3])
    g.cyl(0,0,6,2.98,.1,'#6b6676',12)
    g.beam([-1.77,-.85,6.15],[.05,-.87,6.15],.42,iron[6])
    for(const side of [-1,1])g.beam([3.89*side,0,5.85],[3*side,-1.3,8.66],.58,iron[2])
    g.beam([-3,-1.3,8.66],[3,-1.3,8.66],.62,iron[2])
  })
}

function toolParts(part){
  const group='工坊 · 兵器'
  part('forgeBuck','盔甲木人架',group,g=>{
    g.cyl(0,0,0,4.5,1.17,iron[3],10)
    g.cyl(0,0,1,3.43,1,iron[5],10)
    g.cyl(0,0,1.77,1.29,22,oak[3],8)
    g.beam([-5.46,0,15],[5.46,0,15],1.69,oak[2])
    for(const [z,r,h,q] of [[7,4.52,4,3.47],[11,3.52,4.8,5.2],[15.8,5.2,1.6,2.8]]){
      prism(g,loop(0,0,z,r,9),loop(0,0,z+h,q,9),iron[5],[iron[4],iron[5],iron[5],iron[4],iron[3]],iron[2])
    }
    g.cyl(0,0,10.47,4.1,.91,iron[2],9)
    g.box(-1,3.9,10.5,2,.45,1.23,gold[5])
    for(const d of [-1,1]){
      g.cyl(4.6*d,0,13.11,1.78,2.85,iron[3],8)
      g.cyl(4.6*d,0,15.82,1.92,.97,iron[5],8)
    }
    g.beam([2.84,3.28,12.55],[2.55,4.34,15.44],.78,iron[6])
    g.section?.('盔壳与护面')
    g.cyl(0,0,17.8,3.89,4.5,iron[4],10)
    g.cyl(0,0,19.5,4.07,.96,iron[1],10)
    prism(g,loop(0,0,22.17,4.04,10),loop(0,0,25.58,1.25,10),iron[6],[iron[4],iron[5],iron[6],iron[5],iron[4]],iron[3])
    g.box(-.43,3.75,17.8,.86,.72,4.6,iron[6])
    g.beam([-.41,3.89,20.92],[2.77,2.98,20.92],.58,iron[6])
  })
  part('forgePike','木柄钢矛',group,g=>{
    g.beam([0,0,0],[2,0,23],1.26,oak[3])
    g.beam([1.8,0,21],[2.38,0,26],1.71,iron[3])
    prism(g,loop(2.15,0,24,2.2,4),loop(2.8,0,31,.23,4),iron[6],[iron[6],iron[4],iron[3],iron[5]],iron[3])
    g.box(.6,-1.35,20.9,2.9,2.7,.73,gold[3])
  })
  part('forgeSword','锻打短剑',group,g=>{
    g.box(-.49,-.61,0,.98,1.22,4.8,oak[3])
    g.box(-.77,-.77,0,1.54,1.54,1.4,gold[4])
    g.box(-3.73,-.63,4.65,7.46,1.26,1.19,gold[4])
    prism(g,loop(0,0,5.8,1.46,4),loop(0,0,16.65,1.2,4),iron[5],[iron[6],iron[3],iron[4],iron[5]],iron[3])
    prism(g,loop(0,0,16.65,1.2,4),loop(0,0,19,.16,4),iron[6],iron[5],iron[3])
  })
  part('forgeBlock','矮砧座与砧角',group,g=>{
    g.box(-6.15,-4.72,0,12.3,9.44,2.35,iron[1])
    g.box(-6,-4.18,2,12,8.36,2.14,iron[2])
    g.box(-3.65,-2.68,4,7.3,5.36,3,iron[2])
    g.box(-7,-3.93,6.64,13.88,7.86,2,iron[2])
    g.box(-7.21,-3.97,8.57,14.23,7.94,.55,iron[3])
    const at=(x,w,z)=>[[x,-w,z],[x,w,z],[x,w,9],[x,-w,9]]
    prism(g,at(-11.63,.48,8.76),at(-7,2.82,6.82),iron[3],iron[3],iron[2])
  })
  part('forgeSwage','锥台铁砧与喙口',group,g=>{
    const foot=(x,y,z)=>[[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]]
    g.box(-4.6,-3.55,0,9.2,7.1,1.42,'#39263d')
    prism(g,foot(4.6,3.55,1.42),foot(2.48,1.9,2.7),iron[2],'#402a46')
    prism(g,foot(2.48,1.9,2.7),foot(4.84,2.87,4.68),iron[2],'#2d2138')
    g.box(-5.14,-3,4.68,10.28,6,1.66,'#38233e')
    g.box(-5.14,-3,6.34,10.28,6,.54,'#503a52')
    const at=(x,w,z)=>[[x,-w,z],[x,w,z],[x,w,6.88],[x,-w,6.88]]
    prism(g,at(-8.53,.45,6.6),at(-5.14,2.26,4.7),iron[2],iron[2],iron[1])
  })
  part('forgeHammer','方头锻锤',group,g=>{
    g.beam([-6.12,.53,.56],[.81,0,1.14],1.13,gold[5])
    g.box(-.14,-1.96,0,1.83,3.92,2.21,iron[2])
    for(const d of [-1,1])g.box(-.4,d*1.96-.33,0,2.26,.66,2.36,iron[3])
  })
  part('forgeGate','工场斜角双栏','工坊 · 院落',g=>{
    for(const d of [-1,1]){
      const [x,y]=archPoint(11*d,0,0)
      g.box(x-1.97,y-1.97,0,3.94,3.94,12.6,oak[3])
      g.cyl(x,y,11.4,2.72,1.58,oak[5],7)
    }
    for(const z of [3.8,8.53]){
      g.beam(archPoint(-11,0,z),archPoint(11,0,z),2.25,oak[3])
      g.beam(archPoint(-9.18,.77,z+.93),archPoint(9.18,.77,z+.93),.6,oak[5])
    }
  })
  part('forgeTarget','压弯皮面练习盾','工坊 · 兵器',g=>{
    g.section?.('包铁边框')
    g.cyl(0,0,0,7.05,1.44,iron[2],12)
    g.cyl(0,0,1.44,6.59,.58,'#978c77',12)
    g.cyl(0,0,2.02,3.15,.5,iron[2],10)
    prism(g,loop(0,0,2.51,2.84,10),loop(0,0,3.91,1.49,10),iron[6],iron[4],iron[3])
    for(let i=0;i<6;i++)g.cyl(5.42*cos(i*TAU/6),5.42*sin(i*TAU/6),2.01,.43,.31,iron[3],5)
    g.section?.('加固护边')
    g.beam([4.7,-4.7,1.68],[4.7,4.7,1.68],1.69,iron[5])
    g.beam([4.72,-4.66,2.61],[4.72,4.66,2.61],.78,iron[6])
  })
  part('forgeBlank','淬火短刃',group,g=>{
    g.beam([-6,0,.69],[-2.33,0,.69],1.38,oak[4])
    g.cyl(-5.98,0,0,1.07,1.42,gold[4],6)
    g.box(-2.39,-2.39,0,.91,4.78,1.13,gold[4])
    const edge=z=>[[-1.52,-1,z],[4.18,-1,z],[6,0,z],[4.18,1,z],[-1.52,1,z]]
    prism(g,edge(.24),edge(1.15),iron[5],iron[2])
    g.beam([-1.55,.83,1.21],[4.1,.83,1.21],.61,iron[7])
  })
  part('forgeBow','两梢反曲弓与弦','工坊 · 兵器',g=>{
    const curve=[[-7,0],[-4.5,5],[.5,9.8],[3.5,16],[5.52,22],[5.77,31],[8,36]]
    const tip=([x,z],y=0)=>[x,y,z]
    for(let i=1;i<curve.length;i++){
      const a=curve[i-1],b=curve[i]
      g.beam(tip(a),tip(b),1.2,oak[3])
      g.beam(tip(a,.58),tip(b,.58),.44,oak[6])
    }
    g.beam(tip(curve[0]),tip(curve.at(-1)),.32,iron[5])
    for(const i of [1,3,5])g.box(curve[i][0]-1,-.8,curve[i][1]-.83,2,1.6,1.67,gold[5])
  })
}

const shadeProfile=[[-14,38],[-11,39.23],[-6.5,41.8],[-3,44.6],[0,47.2],[3,44.6],[6.5,41.8],[11,39.23],[14,38]]
function standParts(part){
  const group='工坊 · 刀剑摊'
  part('forgeBin','锻铁双箍木筒',group,g=>{
    g.section?.('筒壁')
    const courses=[[0,5.44],[6.21,6.84],[12,5.68]]
    for(let i=0;i<2;i++){
      const [z,r]=courses[i],[u,s]=courses[i+1]
      prism(g,loop(0,0,z,r),loop(0,0,u,s),oak[5],[oak[3],oak[4],oak[3],oak[2]],oak[2])
    }
    g.cyl(0,0,12,4.95,.13,oak[1])
    g.section?.('扎铁带')
    for(const [z,r] of [[1,5.97],[4.45,6.94],[9.12,6.66],[12,5.82]]){
      g.cyl(0,0,z,r,1.32,iron[2],12)
      g.cyl(0,0,z+1.18,r,.37,iron[4],12)
      if(z>11)g.cyl(0,0,z+1.52,r-.96,.18,oak[4],12)
    }
  })
  part('forgeCutlery','刀篮中的斧头和矛尖',group,g=>{
    for(let i=0;i<2;i++){
      const x=-1.45+2.9*i,v=i?0:1.45
      const a=[x,v,0],b=[1.63*x,.2*v,4.47-i]
      prism(g,loop(...a,1.21,4),loop(...b,.24,4),iron[6],[iron[7-i],iron[4],iron[5],iron[3]],iron[3])
      g.beam([a[0]*.7,-1.28,0],[a[0]*1.3,-1.28,3.67],.96,oak[5])
    }
    g.beam([-1.2,-1.35,3.5],[2.77,-1.35,4.5],1.21,iron[4])
  })
  part('forgeCover','木箱拼板盖',group,g=>{
    for(let i=0;i<4;i++)g.box(-5.26,-4.25+i*2.14,0,10.52,2.01,.54,oak[4+i%2])
    g.beam([-4.79,4,.57],[4.43,-4,.57],.68,oak[4])
  })
  part('forgeLantern','小铜灯与吊环',group,g=>{
    g.beam([0,0,8.63],[0,2.75,8.63],.74,iron[2])
    g.beam([0,2.75,8.63],[0,2.75,5.76],.74,iron[2])
    for(const z of [0,3.82])g.cyl(0,2.75,z,1.99,1.05,iron[2],8)
    g.cyl(0,2.75,1.05,1.46,2.77,gold[4],8)
    for(const x of [-1.12,1.12])g.box(x-.27,3.63,1.05,.54,.54,2.8,iron[2])
    prism(g,loop(0,2.75,4.86,2.13,8),loop(0,2.75,6.14,.52,8),iron[4],iron[3],iron[2])
  })
  part('forgeBooth','棕木摊架与横枋',group,g=>{
    for(const d of [-1,1]){
      g.section?.('立柱与侧枋')
      for(const y of [-11,11]){
        g.box(23*d-1.28,y-1.28,0,2.56,2.56,38.72,oak[4])
        g.box(23*d-1.19,y+1.27,5.32,.57,.18,21,oak[4])
        g.box(23*d-1.46,y-1.46,0,2.92,2.92,4.86,oak[3])
        g.box(23*d-1.27,y-1.27,33.5,2.54,2.54,2.61,gold[2])
      }
      g.box(23*d-1,-13,35.2,2,26,2.94,oak[3])
      g.box(23*d-1.2,-12.5,9.33,2.4,24.7,2.14,oak[4])
      g.box(23*d-1.12,-1.23,36,2.24,2.46,10.41,oak[3])
      for(const y of [-1,1]){
        g.beam([23*d,0,45.12],[23*d,11*y,37.4],1.86,oak[3])
        g.beam([23*d,11*y,31.6],[23*d,5*y,36.52],1.45,oak[4])
        g.box(d*23-1.54,y*11-1.54,27.46,3.08,3.08,1.45,iron[2])
      }
      g.beam([-24,11*d,36.7],[24,11*d,36.7],2.8,oak[3])
    }
    g.section?.('脊杆与背板')
    g.box(-24,-1.33,44.39,48,2.66,2.02,oak[2])
    // A transverse rail carries the two shield supports beneath the front slope.
    g.beam([-23,9.99,37.44],[23,9.99,37.44],1.58,oak[3])
    for(const side of [-1,1]){
      const post=23*side
      g.beam([post,10.8,30.65],[16.3*side,10.8,36.7],1.34,oak[4])
      g.box(post-1.62,9.38,.44,3.24,3.24,1.33,iron[2])
    }
    g.box(-23,-12,3,46,1.3,24,oak[2])
    for(let j=0;j<8;j++)g.box(-23+j*5.75,-12.46,3,5.58,2.31,23.9,oak[3+j%2])
    g.section?.('地台与座板')
    for(let j=0;j<4;j++)g.box(-22,-10.55+4.92*j,0,44,4.81,2.96,oak[3+j%2])
    for(const d of [-1,1])g.box(d*21.94-1.34,-10.55,2.94,2.68,20.95,9.41,oak[3])
    g.box(-21,-10.6,8.81,42,5.69,1.89,oak[4])
    for(const s of [-1,1])g.beam([s*22.8,-11,18],[s*22.8,8.4,10],1.54,oak[4])
    for(const x of [-19,19])g.box(x-1.03,-10.6,2.94,2.06,5.2,5.88,oak[2])
  })
  part('forgeCanopy','金棕弧面布棚',group,g=>{
    const fabric=palette('47313d 6b4e54 8c6b68 93746c b78362 c69767 c89863 f6d185')
    const stripe=[[-27,-23,6],[-23,-17,2],[-17,-11,5],[-11,-5,2],[-5,1,5],[1,7,2],[7,13,5],[13,19,2],[19,27,6]]
    for(const [a,b,c] of stripe){
      g.section?.('双弧斜纹篷布')
      for(let j=1;j<shadeProfile.length;j++){
        const [u,z]=shadeProfile[j-1],[v,h]=shadeProfile[j]
        const side=d=>[[a,u,z+d],[b,u,z+d],[b,v,h+d],[a,v,h+d]]
        prism(g,side(-.83),side(0),fabric[c],fabric[Math.max(1,c-2)],fabric[0])
        if(c===6){
          const hem=a<0?a+.3:b-.3
          g.beam([hem,u,z],[hem,v,h],1.03,fabric[7])
        }
        const piping=c===2?fabric[3]:fabric[c-1]
        g.beam([a+.24,u,z+.013],[a+.24,v,h+.013],.43,piping)
      }
      for(const t of [-1,1]){
        const shade=[fabric[c-1],fabric[c===2?1:3],c===2?'#655365':'#986252']
        g.box(a,14*t-.52,32.76,b-a,1.04,5.32,shade)
        g.box(a,14*t-.58,37.47,b-a,1.16,.64,fabric[c===6?6:3])
        g.beam([a,t*14.1,38.27],[b,t*14.1,38.27],.69,fabric[c===2?2:5])
        g.box(a,14*t-.58,32.76,b-a,1.16,.64,fabric[c===2?1:3])
      }
    }
  })
  part('forgeEmblem','双翼铆钉盾与砧锤牌',group,g=>{
    g.section?.('斜顶木座')
    for(const x of [-12,12])g.box(x-.76,-2.03,-1.19,1.52,4.23,2.4,oak[4])
    // The twin cleats bear on the canopy crossbar rather than the cloth.
    for(const x of [-12,12]){
      g.beam([x,1.46,-2.45],[x,0,.11],1.11,oak[3])
      g.box(x-.83,1.34,-1.18,1.66,.67,1.56,iron[2])
    }
    g.box(-15,-2.1,0,30,4.2,1.35,oak[4])
    g.box(-14,-1.8,1.34,28,3.6,1.09,oak[5])
    for(const s of [-1,1]){
      g.section?.('铁翼')
      const shield=(y,k)=>[[.7,11],[10,11.5],[12,10],[9.5,7],[11.3,5.5],[8.2,2.3],[.88,2.3]].map(([x,z])=>[x*s*k,y,z])
      const oriented=(y,k)=>s===1?shield(y,k):shield(y,k).reverse()
      prism(g,oriented(-.72,1),oriented(1.12,1),iron[2],iron[1])
      prism(g,oriented(1.12,.92),oriented(1.55,.92),'#696677',iron[5])
      g.beam([s*.7,1.28,10.88],[s*10,1.28,11.43],.58,iron[6])
      for(const [x,z] of [[4,8.74],[6.73,5.23]]){
        disk(g,s*x,z,1.55,1.16,.22,iron[2],7)
        disk(g,s*x,z,1.77,.61,.51,'#85a5ae',6)
      }
    }
    g.section?.('长柄双头锤')
    g.box(-.83,-1.8,0,1.66,3.82,17,oak[3])
    for(const z of [12.28,13.06,13.84])g.box(-1.08,-1.22,z,2.16,3.43,.5,iron[4])
    g.box(-6.47,-1.42,15,12.94,2.84,5.68,[iron[6],iron[5],iron[5]])
    for(let s of [-1,1]){
      g.box(s*6-1.15,-1.77,14.3,2.3,3.54,6.67,iron[4])
      g.box(s*6-1.15,-1.77,20.56,2.3,3.54,.48,iron[6])
    }
  })
  part('forgeBench','兵器陈列柜台',group,g=>{
    g.box(-21.55,-6.1,.33,43.1,12.2,13.83,oak[2])
    for(const d of [-1,1]){
      g.section?.('护角和搭手')
      const x=d*23.61
      g.box(x-2.48,-14.62,0,4.96,23.34,15.5,oak[2])
      g.box(x-2.53,-14.62,15.45,5.06,23.62,1.54,oak[4])
      g.box(x-1.97,8.61,0,3.94,.51,16.48,iron[2])
      for(const s of [-1,1]){
        const t=x+s*2.26
        g.box(t-.24,8.68,0,.48,.4,16.84,gold[4])
        g.box(t-.24,-14.52,16.83,.48,23.51,.26,gold[4])
      }
    }
    g.section?.('承货板')
    for(let j=0;j<4;j++)g.box(-21.78,-7+j*3.5,13.7,43.56,3.42,1.79,oak[j%2?4:5])
  })
  part('forgeCloth','赤红厚帛与象牙滚边',group,g=>{
    const linen=palette('625053 85726c a48c79 c9b896 e2cd9e')
    const flax=[linen[3],linen[2],'#ad9b87'],dye=[red[3],red[2],'#85434c']
    for(const [a,b,p,q] of [[-21.19,-14.2,linen[3],flax],[-14.2,-13.5,red[1],red[1]],[-13.5,13.5,'#9f454e',dye],[13.5,14.2,red[1],red[1]],[14.2,21.19,linen[3],flax]]){
      g.section?.('过台织物')
      g.box(a,-7,0,b-a,13.99,.62,p)
      // Continue each stripe over the bevel and down the front of the bench.
      const turn=x=>[[x,6.99,0],[x,7.11,-.31],[x,7.81,-.31],[x,7.43,.5],[x,6.99,.62]]
      prism(g,turn(a),turn(b),p,[p,p,Array.isArray(q)?q[2]:q,p,p],p)
      g.box(a,7.11,-13.68,b-a,.7,13.37,q)
      g.box(a,7.04,-14.9,b-a,.78,1.28,q===dye?red[3]:linen[2])
      if(a<-15||b>15)for(let i=0;i<3;i++){
        const x=Math.sign(a)*(15.55+i*.83)
        g.box(x,7.77,-12+i,.57,.31,8.74-i,linen[1+i%2])
        g.box(x,7.88,-2.55+i*.73,.46,.18,.84,linen[3])
      }
    }
    g.section?.('织带与折边')
    for(let d of [-1,1]){
      g.box(d*13.89-.47,7.73,-13.36,.82,.26,13.2,red[2])
      g.box(d*12.8-.18,7.9,-13.2,.42,.21,13.13,red[5])
      g.box(d*12.8-.18,-6.81,.54,.42,14.26,.17,red[5])
      g.box(d*15.65-.44,7.9,-13.38,.7,.19,13.54,linen[0])
    }
    for(let i=-2;i<=2;i++){
      const x=i*5.57
      g.beam([x-2.68,7.99,-12.41],[x,7.99,-13.13],.47,red[5])
      g.beam([x,7.99,-13.13],[x+2.68,7.99,-12.41],.47,red[5])
    }
  })
  part('forgeBlade','短刃与包铜护手',group,g=>{
    g.beam([-4.9,-2.42,.7],[-1.2,-.67,.7],1.14,oak[4])
    g.beam([-2.19,1.24,.71],[-.46,-2.34,.71],1.05,gold[3])
    const edge=z=>[[-1.2,-1.45],[4.28,1.15],[5.47,2.81],[3.94,2.61],[-1.56,-.08]].map(([x,y])=>[x,y,z])
    prism(g,edge(.24),edge(1.01),iron[6],iron[4],iron[1])
    g.beam([-.4,-.21,1],[4.19,1.94,1],.48,iron[4])
  })
}
export function smithParts(reg){
  shopParts(reg);furnaceParts(reg);toolParts(reg);standParts(reg)
}

// Independent placement tree. A quarter turn here rotates every socket and
// all attached equipment, including the diagonal axis of the fire chamber.
export function buildSmithy(put,origin,seed=0,{turn=0,size=1}={}){
  return assembleForge(makeKit(put,origin,{turn,size}),seed)
}
export function assembleForge(kit,seed=0){
  const random=seedStream(seed+209),grain=()=>Math.floor(random()*10000)
  const vary=n=>seed?Math.floor(random()*(2*n+1))-n:0
  let group='锻坊 · 基座和框架'
  const join=(id,kind,parent,socket,foot=O,options={})=>{
    kit.pin(parent,id,socket)
    return kit.attach(id,'m_'+kind,parent,id,foot,{seed:grain(),group,...options})
  }
  const seat=(id,kind,at,opts)=>join(id,kind,'sill',at,O,opts)
  kit.part('sill','m_forgeFooting',O,{group,seed:grain()})
  for(let side=0;side<2;side++){
    const y=-depth*side
    for(let i=0;i<=4;i++){
      const name=(side?'rear':'front')+i
      seat(name,'forgePost',[-bay*i,y,0])
      if(i<4){
        join('cap'+name,'forgeHeader',name,[0,0,stud-3.8],[bay,0,0])
        if(i!==3||side)join('board'+name,!side&&i===1?'forgeOriel':'forgeBay',name,[-bay*.5,0,0],O,{turn:side?2:0})
      }
    }
    const x=-len*side
    for(const y of [-12,-36])seat('jamb'+side+'.'+y,'forgePost',[x,y,0])
    for(const [i,v] of [-6,-18,-30,-42].entries()){
      if(side||i===0||i===3)seat('end'+side+'.'+i,'forgeBay',[x,v,0],{turn:side?1:3,scale:[12/bay,1,1]})
    }
    seat('capSide'+side,'forgeHeader',[x,0,stud-3.8],{turn:3,scale:[depth/bay,1,1]})
    join('gable'+side,'forgeTallGable','capSide'+side,[bay/2,0,3.8],O)
  }
  kit.attach('vent','m_forgeHighVent','rear0',[0,0,stud],[len/2,0,0],{group})
  kit.pin('front3','corner',O)
  kit.attach('turnWall','m_forgeCorner','front3','corner',O,{group})
  group='锻坊 · 屋脊和腰檐'
  join('roof','forgeVentRoof','front0',[0,0,stud],[len/2,depth/2,0])
  join('ridge','forgeVentFrame','roof',[0,-offset,crest],[0,-offset,crest])
  join('apron','forgeEave','roof',[-roofEnd,run,0])
  kit.attach('fascia','m_forgeEaveTimber','apron',O,O,{group})
  group='锻坊 · 盾牌门廊'
  join('porch','forgeLanding','sill',[0,-depth/2,0],O,{scale:[31.7/26,1,.77]})
  join('tread','forgeHalfStep','porch',[26,6.1,0],O,{scale:[1.17,1.16,.86]})
  join('door','forgeInsetDoor','porch',[0,0,5.95],O,{turn:3,scale:[.91,1,.96]})
  join('baluster','forgeRail','porch',[3.35,-9,5.95],O,{scale:[1.18,1,1]})
  join('light','brassLamp','front0',[1.77,0,15],O,{turn:3,scale:equal(.79)})
  join('shieldRail','forgeShieldRail','gable0',O)
  for(const [i,[y,z,scale]] of [[-10.08,-2.59,.91],[-2.08,8.41,.93],[10.92,14.41,1.02],[17.92,.41,.81]].entries()){
    join('escutcheon'+i,'forgeShield','shieldRail',[7.4,y,z],O,{turn:3,scale:equal(scale),seed:[0,2,1,2][i]+4*seed%24})
  }
  group='锻坊 · 圆炉与烟喉'
  seat('kiln','forgeHearthBody',[-len,40,0])
  join('throat','forgeHearthArch','kiln',O,O,{scale:[1.035,1.035,1]})
  join('fire','forgeHearthFire','throat',[0,0,hearthHeight],[0,0,bedFoot])
  join('collar','forgeVisor','kiln',[0,0,28.5])
  join('flue','forgeDuct','collar',duct)
  join('bellows','forgeBellows','kiln',[-22,-3,5.2],[17,0,5.2])
  for(const [i,[x,y]] of [[-26,18.2],[-16.5,29.5]].entries())join('coal'+i,'forgeCoal','kiln',[x,y,0],O,{scale:equal(i?.91:1.08)})
  join('spareShield','forgeShield','kiln',[1.9,38,5.7],O,{turn:3,scale:equal(.81),seed:1})
  join('pail','forgePail','kiln',[17,34,0])
  group='锻坊 · 工具院'
  join('lantern','forgeLantern','boardfront2',[-7,5,17])
  for(let i of [1,3])join('pike'+i,'forgePike','front'+i,[1.11,i===1?5.48:18.22,0],O,{scale:equal(i===1?.72:.92)})
  kit.attach('pikeStub','m_forgePike','front3',[-3.86,19,0],O,{group,scale:equal(.75)})
  join('short','forgeSword','boardfront0',[-3,2.45,13.5],O,{scale:equal(.85)})
  seat('dummy','forgeBuck',[-38.8,17.8,0],{scale:equal(.86)})
  seat('spares','herbTuft',[-23,6,.2],{scale:equal(.88),paint:'#5e7a50'})
  seat('quench','forgeTarget',[-47,26,0],{scale:equal(.9)})
  seat('iron','forgeBlank',[-23,22,0])
  seat('anvil','forgeSwage',[-28.5+vary(4),75.7+vary(5),0],{scale:[1.10,1.13,1]})
  join('hammer','forgeHammer','anvil',[2.66,0,6.88])
  for(const side of [-1,1])seat('fence'+side,'mineFence',[-70.6+10.25*side,104.4,0],{scale:[20.5/32,1.34,.86]})
  seat('gardenGate','forgeGate',[6,88.5,0],{scale:equal(.86)})
  for(let i=0;i<3;i++)seat('backFence'+i,'mineFence',[-118,93+20*i,0],{turn:1,scale:[.625,1.32,.83]})
  seat('storage','barrel',[-140.5,87.5,0])
  seat('timber','crate',[-145.5,100.8,0],{scale:equal(.83)})
  // The extra store-yard pieces use fixed slots so all following seeds are stable.
  for(const [i,[x,y,s]] of [[-161,96,1],[-128.5,93.5,1.02],[-129.5,81.5,.78]].entries())
    kit.attach('reserve'+i,'m_barrel','sill',[x,y,0],O,{group,scale:equal(s),seed:(seed+i)%10000})

  group='刀剑摊 · 柱架与篷布'
  // The stall runs perpendicular to the shop wall and shares its footing
  // datum. Stock, sign, posts and cloth are all in stall-local coordinates.
  const stand=(id,kind,at,options={},foot=O)=>join(id,kind,'booth',at,foot,{turn:3,...options})
  seat('booth','forgeBooth',[36.37+vary(2),51.35+vary(2),0],{turn:3})
  stand('canvas','forgeCanopy',[0,0,46.41],{},[0,0,46.41])
  join('hammerBoard','forgeEmblem','canvas',[.69,8.55,40.6],O,{turn:3,scale:[1.3,1,1.31]})
  stand('bench','forgeBench',[0,17.25,0])
  join('cloth','forgeCloth','bench',[0,0,15.49],O,{turn:3})
  for(let j of [-1,1])stand('lamp'+j,'forgeLantern',[j*23,12.12,25.33])
  group='刀剑摊 · 陈列与储货'
  for(const [i,[x,y]] of [[-17.63,-1.04],[-13.53,-.84],[-9.23,-.64],[13.67,-4.54],[16.67,-1.34]].entries()){
    join('blade'+i,'forgeBlade','cloth',[x,y,.62],[0,0,.12],{turn:i<3?0:1,scale:i<3?[1.05,.95,1]:[1.21,1.39,1.21]})
  }
  join('buckler','forgeShield','bench',[21.5,9.12,7.66],O,{turn:3,scale:equal(.77),seed:2})
  stand('stock','crate',[-29.55,-7.3,0],{scale:equal(1.06)})
  join('stock2','crate','stock',[0,0,8.9],O,{turn:0,scale:equal(1.06)})
  join('top','forgeCover','stock2',[0,0,8.3],O,{scale:equal(1.06)})
  stand('case','crate',[-33.3,5.9,0],{scale:equal(.87)})
  join('cover','forgeCover','case',[0,0,8.3],O,{turn:3,scale:equal(.87)})
  stand('bow','forgeBow',[-30,10,0],{scale:equal(1.09)})
  stand('blades','forgeBin',[-33.9,17.31,0])
  join('axes','forgeCutlery','blades',[0,0,13.36],O,{turn:3,scale:equal(1.16)})
  stand('knives','crate',[-27.35,26.69,0],{scale:equal(.66)})
  join('knife','forgeCutlery','knives',[0,0,8.3],O,{turn:3,scale:equal(.97)})
  stand('fern','bush',[-44,-13,.13],{scale:[1.31,1.31,1.08],paint:'#66a063'})
  stand('herbs','bush',[34,8,.18],{scale:[1.25,1.65,1.52],paint:'#5f8956'})
  stand('lance','forgePike',[-30,12.27,0],{scale:[1.46,1,.97]})
  return kit
}
