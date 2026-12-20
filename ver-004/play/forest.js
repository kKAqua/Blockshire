// Scout trail for Emerald Plains and Frostpeak Highlands.
// The original 1536×1024 seasonal painting is also our texture atlas.
// Keep masks in its pixel coordinates and place every prop by its roots.
;(()=>{
  const start=701,width=1480-start
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n))
  const path=x=>{
    const u=clamp((x-803)/350,0,1)
    return 317+10*Math.sin(3*Math.PI*u)*Math.sin(Math.PI*u)+3*Math.sin(4*Math.PI*u)
  }
  function surface(w,h){
    const b=document.createElement('canvas')
    b.width=w;b.height=h
    const c=b.getContext('2d');c.imageSmoothingEnabled=false
    return c
  }
  function light(c,x,y,rx,ry,tint,alpha=1){
    c.save();c.translate(x,y);c.scale(rx,ry)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,tint);g.addColorStop(1,tint.slice(0,7)+'00')
    c.globalAlpha*=alpha;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  // Both the stone crossing and the square use the original forest sprites.
  function woodland(img,snow,random){
    const pick=a=>a[Math.floor(random()*a.length)]
    function sprite(x,y,w,h,ax,ay,outline){
      const c=surface(w,h)
      c.translate(-x,-y)
      c.clip(new Path2D(outline+' Z'))
      c.drawImage(img,0,0,1536,1024)
      return {image:c.canvas,dx:(x-ax)/2,dy:(y-ay)/2,w:w/2,h:h/2}
    }
    function place(c,s,x,y,size=1,mirror=false,stretch=1){
      c.save();c.translate(Math.round(x*2)/2,Math.round(y*2)/2)
      c.scale(mirror?-size:size,size*stretch)
      c.drawImage(s.image,s.dx,s.dy,s.w,s.h);c.restore()
    }
    const crown=sprite(942,792,312,196,1097,910,
      'M947 923L953 904 945 898 951 889 945 886 952 877 968 871 979 874 973 862 981 853 975 852 982 840 990 834 1008 835 1017 829 1028 834 1025 818 1038 808 1051 810 1057 800 1067 807 1074 798 1091 795 1099 804 1115 805 1127 817 1136 813 1149 824 1167 823 1177 833 1172 851 1188 849 1195 860 1207 858 1226 869 1235 884 1228 893 1241 898 1238 913 1249 923 1235 941 1220 944 1209 958 1189 952 1174 966 1163 965 1153 959 1141 976 1126 977 1105 981 1084 974 1072 965 1054 966 1040 955 1023 960 1012 949 998 955 976 951 976 942 955 937')
    const young=sprite(315,850,225,150,431,932,
      'M322 927L326 917 340 909 354 893 370 898 377 883 398 882 402 867 417 867 425 857 439 857 452 865 464 878 474 877 487 887 505 887 511 900 524 904 527 916 523 924 535 930 535 945 519 952 505 966 496 965 484 975 463 963 450 972 439 985 420 983 408 980 397 994 384 985 370 987 352 973 347 961 327 951')
    const bough=sprite(5,520,210,214,53,646,
      'M8 562L20 562 33 552 39 536 54 540 65 528 78 535 89 528 101 533 106 548 128 548 141 559 140 571 159 574 166 583 184 582 195 594 196 606 207 614 199 625 207 637 209 658 194 665 184 678 170 679 151 685 138 681 127 698 108 691 89 703 86 710 73 707 61 716 36 711 21 718 8 710')
    const oak=sprite(72,131,170,232,154,350,
      'M88 149L196 137 210 191 197 208 184 222 188 280 196 291 195 305 210 307 222 318 228 320 242 333 214 331 202 327 216 347 217 357 190 350 168 341 150 341 120 356 107 357 120 333 104 334 120 316 129 304 130 255 109 222 84 201')
    const pine=sprite(267,15,168,190,350,197,
      'M275 24L427 20 425 74 395 96 382 104 375 145 386 152 393 172 421 189 396 193 371 182 360 194 347 193 334 200 336 189 324 193 320 185 299 188 315 164 321 146 317 99 292 75')
    const root=sprite(778,0,146,157,847,151,
      'M784 0H906L887 43 882 81 895 109 913 130 886 125 872 118 866 139 852 152 836 138 836 121 815 127 811 121 819 103 824 58 793 25')
    const berry=sprite(173,686,128,99,237,769,
      'M178 739L188 714 200 707 203 698 219 696 232 688 248 694 265 693 279 707 294 721 296 748 288 760 271 762 259 773 249 770 238 780 218 773 206 775 192 766 184 759')
    const rock=sprite(117,786,131,90,179,856,
      'M124 842L140 814 151 799 168 798 178 792 194 794 220 806 234 831 232 855 217 863 185 860 159 853 143 854')
    const mushrooms=sprite(286,172,59,48,318,215,
      'M291 199L298 181 313 180 322 187 332 186 343 197 339 207 327 205 324 217 315 213 308 216 307 201')
    const moss=sprite(534,919,119,86,600,986,
      'M536 982L555 956 564 933 577 921 603 920 625 926 638 941 647 964 640 977 624 979 604 991 584 987 571 1002')
    const flowers=sprite(1176,532,123,78,1234,580,
      'M1178 586L1195 576 1229 560 1266 537 1291 557 1253 590 1198 599')
    const shade=snow?'#1c2967':'#071e32'
    function bush(c,x,y,k,shape=pick([moss,rock,berry,mushrooms])){
      light(c,x,y,32*k,9*k,shade,.72)
      place(c,shape,x,y,k,random()>.5)
    }
    function tree(c,x,y,k,kind=0,mirror=random()>.5){
      const trunk=[oak,pine,root][kind],h=[90,76,66][kind]
      light(c,x-7,y,61*k,13*k,shade,.85)
      light(c,x,y-12*k,63*k,42*k,shade,.43)
      place(c,trunk,x,y,k,mirror)
      const a=y-k*h
      if(kind===0){
        place(c,bough,x+15*k,a,k*.88,mirror)
        place(c,young,x-22*k,a+3*k,k,!mirror)
        place(c,crown,x,a-20*k,k*.93,mirror)
      }else if(kind===1){
        place(c,crown,x,a,k*.92,mirror)
        place(c,young,x+(mirror?-1:1)*10*k,a-30*k,k*.93,!mirror)
      }else place(c,young,x,a,k*1.16,mirror)
    }

    return {place,tree,bush,rock,moss,berry,mushrooms,flowers,crown,young,shade}
  }
  function build(img,snow){
    // Work only with drawImage and alpha mattes, also in the opaque-origin player.
    const back=surface(width*2,1024),front=surface(width*2,1024)
    for(const c of [back,front])c.setTransform(2,0,0,2,-start*2,0)
    let seed=28152
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const pick=a=>a[Math.floor(random()*a.length)]
    const {place,tree,bush,rock,moss,berry,mushrooms,flowers,crown,young,shade}=woodland(img,snow,random)
    // Unbuilt floor, then a separate cut of the north bank for the bridge landing.
    // Its shoreline lies at x≈784; the old fishing deck is outside the samples.
    back.save();back.beginPath();back.rect(768,0,width,512);back.clip()
    back.translate(1536,0);back.scale(-1,1);back.drawImage(img,0,0,768,512);back.restore()
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      back.drawImage(img,744,248,486,400,846+226*i,24+172*j,243,200)
    }
    const bank=surface(240,290)
    bank.save();bank.translate(1496,-212);bank.scale(-1,1)
    bank.drawImage(img,0,0,1536,1024);bank.restore()
    bank.globalCompositeOperation='destination-in'
    const fade=(g,stops)=>{
      for(const [u,a] of stops)g.addColorStop(u,'rgba(0,0,0,'+a+')')
      bank.fillStyle=g;bank.fillRect(0,0,240,290)
    }
    fade(bank.createLinearGradient(0,0,240,0),[[0,0],[.04,1],[.86,1],[1,0]])
    fade(bank.createLinearGradient(0,0,0,290),[[0,0],[.13,1],[.69,1],[.91,0],[1,0]])
    back.drawImage(bank.canvas,742,258,120,145)

    // A ribbon of the farm's own worn track follows the same centreline as collision.
    // Mirror the continuous stretches so individual paving stones keep their edges.
    const trail=surface(776,126)
    for(let i=0;i<776;i++){
      const p=i%402,j=489+(p<201?p:401-p)
      const sy=Math.round(639+.273*(j-489)+4*Math.sin((j-528)*.03))
      const y=Math.round((path(792+i*.5)-317)*2)
      trail.drawImage(img,j,sy-38,1,76,i,25+y,1,76)
    }
    trail.globalCompositeOperation='destination-in'
    for(const [g,stops] of [
      [trail.createLinearGradient(0,0,776,0),[[0,0],[.03,1],[.93,1],[1,0]]],
      [trail.createLinearGradient(0,0,0,126),[[0,0],[.08,.03],[.26,1],[.73,1],[.92,.03],[1,0]]]
    ]){
      for(const [u,a] of stops)g.addColorStop(u,'rgba(0,0,0,'+a+')')
      trail.fillStyle=g;trail.fillRect(0,0,776,126)
    }
    back.drawImage(trail.canvas,792,285.5,388,63)

    // Several depth planes. Canopy and cast shadows are composited only once.
    function row(y,x0,k,step,depth,target=back){
      for(let x=x0;x<=1570;x+=step*(.84+.32*random())){
        const s=k*(.88+.23*random())
        tree(target,x,y+(random()-.5)*depth,s,pick([0,1,2]))
      }
    }
    row(97,817,1.13,82,49)
    row(161,786,.95,68,37)
    row(222,817,1.14,78,26)
    row(269,874,.88,67,23)
    for(let x=821;x<1525;x+=17+random()*37){
      bush(back,x,277+random()*17,.5+random()*.55)
    }
    tree(back,801,263,1.03,0,false)
    bush(back,787,273,.8,moss)
    bush(back,821,281,.8,berry)
    place(back,flowers,816,299,.74,true)
    tree(back,866,298,1.18,1)
    bush(back,851,305,.66,mushrooms)
    tree(back,954,282,1.26,0,true)
    tree(back,1046,295,1.37,1)
    tree(back,1102,284,.8,0)
    tree(back,1236,313,1.29,0,true)
    for(let x=1285;x<1540;x+=63)tree(back,x,311+random()*35,1+random()*.21,1)
    for(let x=850;x<1505;x+=26+random()*38){
      bush(back,x,path(x)+37+random()*15,.68+random()*.67)
    }
    bush(back,806,368,1.06,rock)
    bush(back,844,363,.91,berry)
    bush(back,898,344,.65,mushrooms)
    bush(back,1111,331,.75,berry)
    bush(back,1201,332,.72,moss)
    bush(back,1216,340,.94,berry)
    bush(back,1140,301,.82,rock)
    bush(back,1197,298,.76,rock)
    place(back,flowers,1131,328,.95,true)
    // Quiet shaded floor and a pool of light around the standing stone.
    const shadeEdge=back.createLinearGradient(774,0,1392,0)
    for(const [pos,alpha] of [[0,'00'],[.17,'1e'],[.36,'71'],[.54,'62'],[.65,'19'],[.85,'6c'],[1,'8a']]){
      shadeEdge.addColorStop(pos,shade+alpha)
    }
    back.fillStyle=shadeEdge;back.fillRect(774,0,width,512)
    const beam=snow?'#89fcff':'#fff3a2'
    light(back,1169,303,86,58,beam,.32)
    light(back,1170,295,30,8,shade,.82)

    // A paired standing-stone motif, lit in the palette of the two destinations.
    // Draw facets on the native pixel grid instead of filtering a vector glyph.
    function stone(x,y,k,mark){
      const c=back
      c.save();c.translate(x,y);c.scale(k*.5,k*.5)
      function slab(p,color){c.fillStyle=color;c.fill(new Path2D(p+' Z'))}
      slab('M-21 2L-19 -11 -16 -12 -16 -53 -12 -55 -12 -60 3 -69 15 -59 16 -15 19 -12 21 2 5 7 -14 6','#1c263b')
      slab('M-18 1L-13 -9 -12 -50 -8 -56 3 -65 12 -56 13 -6 17 -1 8 3 -12 3','#53607b')
      slab('M-12 -50L-8 -56 3 -65 12 -56 13 -9 7 -16 5 -28 1 -41','#767c91')
      slab('M-10 -13L-10 -51 0 -58 9 -52 10 -16 5 -10 -4 -8','#353f5e')
      slab('M-8 -52L-1 -57 8 -52 8 -48 0 -53 -8 -47','#1d2947')
      slab('M-16 -51L-12 -60 3 -68 13 -59 14 -54 8 -53 1 -61 -9 -53 -10 -48',snow?'#fcfaff':'#a2ad5a')
      slab('M-16 -51L-11 -54 -9 -53 -10 -45 -13 -47 -15 -42',snow?'#a0bde0':'#547546')
      slab('M-18 -2L-15 -12 -5 -15 1 -10 8 -11 12 -16 18 -13 19 -5 8 -3 -3 -5',snow?'#dfeaff':'#718a4a')
      if(mark){
        const rune=snow?['0001000','1001001','0101010','0011100','1111111','0011100','0101010','1001001','0001000']:
          ['0001000','0011100','0101010','1001001','1001001','0101010','0011100','0001000','0001000']
        light(c,0,-33,18,24,beam,.66)
        c.fillStyle=snow?'#cbffff':'#fffbd0'
        rune.forEach((line,i)=>[...line].forEach((p,j)=>{if(+p)c.fillRect(-7+j*2,-44+i*2,2,2)}))
      }
      c.restore()
    }
    stone(1150,294,.56,false);stone(1187,293,.68,false);stone(1170,298,1.24,true)
    bush(back,1154,303,.6,mushrooms)
    bush(back,1192,305,.55,berry)

    // Broken intervals between crowns allow brief glimpses of the path.
    row(393,903,.96,71,28,front)
    row(450,879,1.06,81,38,front)
    row(521,809,.98,75,41,front)
    for(let x=860;x<1540;x+=47+random()*41){
      bush(front,x,419+random()*44,.64+random()*.61)
    }
    for(const [x,y,k,i] of [
      [899,270,.78,1],[976,303,.92,0],[1062,277,.88,1],[1218,248,.75,0],
      [1323,279,1.13,0],[1393,241,.94,1],[1491,280,1.14,0],
      [868,380,.86,0],[1007,374,.9,0],[1107,364,.89,1],[1236,385,1.1,0],
      [804,476,1.06,1],[893,481,.96,0],[1028,499,1.16,0],[1155,502,1.04,1],
      [1237,472,.99,1],[1372,482,1.18,0],[1461,499,.97,1]
    ])place(front,i?young:crown,x,y,k,random()>.5)
    // The lookout itself remains hidden behind a final pair of overhanging branches.
    place(front,crown,1152,292,.95,true)
    place(front,young,1210,303,.72)
    front.globalCompositeOperation='source-atop'
    front.fillStyle=snow?'#1b316a28':'#03133338'
    front.fillRect(start,0,width,512)

    // Feather the crowns nearest the west bank without trimming the river.
    for(const plane of [back,front]){
      plane.save()
      plane.globalCompositeOperation='destination-in'
      const g=plane.createLinearGradient(705,0,761,0)
      g.addColorStop(0,'#0000');g.addColorStop(.5,'#0000');g.addColorStop(1,'#000')
      plane.fillStyle=g;plane.fillRect(start,0,width,512)
      plane.restore()
    }
    return {img,snow,ground:back.canvas,leaves:front.canvas,hole:surface(352,352)}
  }
  let cache
  const atlas=(img,snow)=>{
    if(cache?.img!==img||cache?.snow!==snow)cache=build(img,snow)
    return cache
  }
  function back(c,img,t,fixed,snow){
    c.drawImage(atlas(img,snow).ground,start,0,width,512)
    light(c,1170,277,22,28,snow?'#67f3ff':'#fed971',.22+.09*Math.sin(t*2.6))
    // Fireflies in summer, cold glints under the winter canopy.
    for(let i=0;i<30;i++){
      const x=Math.round(811+i*14+6*Math.sin(i*9+t*.66))
      const y=Math.round(path(x)-14+18*Math.sin(i*3.8+t*.83))
      const a=.43+.41*Math.cos(i*5+t*2.6)
      light(c,x,y,6,6,snow?'#58eeff':'#fff65e',a)
      c.fillStyle=snow?'#ecffff':'#ffffae'
      if(a>.4)c.fillRect(x-.5,y-.5,1.5,1.5)
    }
  }
  function front(c,img,t,fixed,x,y,snow){
    const {leaves,hole}=atlas(img,snow)
    if(x<760||!Number.isFinite(x+y)){
      c.drawImage(leaves,start,0,width,512);return
    }
    // The light well follows the player; the surrounding forest never moves.
    // Only re-composite a small square instead of masking the entire level per tick.
    const u=clamp((x-1094)/68,0,1),open=u*u*(3-2*u)
    const cx=Math.round(x),cy=Math.round(y-14-10*open),r=48+38*open
    const l=cx-88,b=cy-88
    c.save();c.beginPath()
    c.rect(start,0,width,512);c.rect(l,b,176,176);c.clip('evenodd')
    c.drawImage(leaves,start,0,width,512);c.restore()
    hole.globalCompositeOperation='source-over';hole.clearRect(0,0,352,352)
    hole.drawImage(leaves,(start-l)*2,-b*2)
    hole.globalCompositeOperation='destination-out'
    const fade=hole.createRadialGradient(176,176,0,176,176,r*2)
    fade.addColorStop(0,'#000')
    fade.addColorStop(.46+open*.14,'#000')
    fade.addColorStop(.78,'#0007')
    fade.addColorStop(1,'#0000')
    hole.fillStyle=fade;hole.fillRect(0,0,352,352)
    c.drawImage(hole.canvas,l,b,176,176)
  }
  window.forestTrail={back,front,path,woodland}
})()
