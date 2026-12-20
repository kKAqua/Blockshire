// Workshop extension. Draw the two roofs, dressed masonry and steps once on
// the market's two-pixel grid. The village atlas supplies the original ironwork.
;(()=>{
  const {round,abs,max,cos,sin,PI}=Math
  const snap=n=>2*round(n/2)
  const ink='#231928',joint='#392738',wood='#774138',honey='#bb7150'
  const flues=[[1812,25],[1854,51],[1716,116]]
  globalThis.paintForge=function(c,original){
    let seed=3065
    const rand=n=>((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>8)*n/16777216|0
    const pick=p=>p[rand(p.length)]
    const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(snap(x),snap(y),snap(w),snap(h))}
    function line(x,y,u,v,col,size=2){
      const n=max(1,round(max(abs(x-u),abs(y-v))/2))
      for(let i=0;i<=n;i++)box(x+(u-x)*i/n,y+(v-y)*i/n,size,size,col)
    }
    function slab(col,p,border){
      const ys=p.map(v=>v[1])
      for(let y=snap(Math.min(...ys));y<=Math.max(...ys);y+=2){
        const cuts=[]
        p.forEach(([x1,y1],i)=>{
          const [x2,y2]=p[(i+1)%p.length]
          if((y1>y)!==(y2>y))cuts.push(snap(x1+(y-y1)*(x2-x1)/(y2-y1)))
        })
        cuts.sort((a,b)=>a-b)
        for(let j=0;j+1<cuts.length;j+=2)box(cuts[j],y,cuts[j+1]-cuts[j],2,col)
      }
      if(border)p.forEach(([x,y],i)=>line(x,y,...p[(i+1)%p.length],border))
    }
    function ellipse(x,y,w,h,col){
      for(let j=-h;j<=h;j+=2){
        const r=snap(w*Math.sqrt(1-(j/(h+.5))**2))
        box(x-r,y+j,2*r,2,col)
      }
    }
    function timber(x,y,u,v,h){
      slab('#633438',[[x,y],[u,v],[u,v+h],[x,y+h]],ink)
      line(x+2,y+2,u-2,v+2,wood,4)
      line(x+2,y+2,u-2,v+2,'#a56044')
      for(let j=0;j<abs(x-u)/8;j++){
        const f=rand(90)/100,d=rand(h-5)+3
        line(x+(u-x)*f,y+(v-y)*f+d,x+(u-x)*(f+.08),y+(v-y)*(f+.08)+d,pick(['#4a2633','#854037','#9b5240']))
      }
    }
    function cut(p,dx=0,dy=0){
      c.save()
      c.beginPath()
      for(const [x,y] of p)c.lineTo(x+dx,y+dy)
      c.closePath();c.clip()
      c.drawImage(original,640+dx,dy,1672,941)
      c.restore()
    }
    c.save()
    c.imageSmoothingEnabled=false
    // Fill the old stack and the two gull silhouettes with nearby tree shade.
    cut([[1907,24],[1963,12],[1970,53],[1951,75],[1907,72]],-138,-4)
    cut([[1881,8],[1890,10],[1898,8],[1902,20],[1884,21]],-34,27)
    cut([[1833,11],[1856,1],[1884,3],[1892,8],[1897,5],[1902,11],[1911,9],[1916,17],[1924,18],[1934,28],[1931,33],[1939,32],[1942,43],[1941,55],[1930,60],[1909,54],[1827,45]],81,81)

    // Timber loft and ribbed roof. Keep the original shield gable in front.
    slab('#623639',[[1738,115],[1846,137],[1932,83],[1972,122],[1972,160],[1844,217],[1738,172]],ink)
    for(let x=1740;x<1842;x+=14){
      const y=164+(x-1740)*.42
      box(x,y-38,12,40,pick(['#643539','#723d36','#82473b']))
      line(x+2,y-35,x+2,y,'#874939')
      box(x+5,y-rand(20),2,6,'#532836')
    }
    for(let x=1848;x<1972;x+=12){
      const y=207-(x-1848)*.42
      const h=Math.min(66,Math.max(8,round((1981-x)*1.2)))
      box(x,y-h,10,h,pick(['#824539','#8a4c3f','#734038']))
      box(x+3,y-rand(h-6),2,6,'#572833')
    }
    timber(1738,161,1844,204,13);timber(1844,204,1964,153,13)
    timber(1836,124,1845,122,91)
    slab('#4e3943',[[1718,122],[1790,34],[1926,84],[1998,148],[1988,157],[1916,111],[1840,188],[1718,137]],ink)
    timber(1718,120,1840,171,14)
    // Overlapping slate courses, including chipped edges and slate flecks.
    const roof=['#4c425f','#544862','#584b66','#4a4059','#50445e']
    for(let j=0;j<6;j++){
      const x0=1795-13*j,y0=35+14*j
      for(let x=0;x<124;){
        const w=Math.min(124-x,j%2&&x===0?13:26)
        const u=x0+x,y=y0+x*.41,v=y+w*.41
        slab(pick(roof),[[u,y],[u+w,v],[u+w-14,v+16],[u+w-18,v+17],[u-12,y+18],[u-16,y+15]],'#30253b')
        line(u-12,y+16,u-8+w*.23,y+18+w*.08,pick(['#77657a','#675873','#675676']))
        if(w>16)box(u+rand(10),y+8,rand(3)*2+2,2,'#493b59')
        x+=w
      }
    }
    timber(1792,28,1926,82,12)
    slab('#703836',[[1924,82],[1930,80],[1999,142],[1998,154],[1990,156],[1926,100],[1841,190],[1835,182]],ink)
    line(1840,178,1925,86,'#a76142',4)
    line(1929,85,1996,144,honey)
    line(1844,183,1925,97,'#542837')
    slab('#653435',[[1870,160],[1924,101],[1974,145],[1962,151],[1884,175]])
    for(let j=0;j<8;j++){
      const x=1881+j*11,y=110+abs(x-1924)*1.02
      const h=round(170-(x-1880)*.39-y)
      if(h>0)box(x,y,8,h,pick(['#7c4236','#894a38','#743a32']))
    }
    timber(1873,165,1962,132,7)
    ellipse(1925,132,13,13,ink)
    ellipse(1925,132,11,11,'#a96442')
    ellipse(1925,132,8,9,'#311e2a')
    box(1919,128,12,7,'#f79e45')
    box(1924,124,2,18,ink);box(1916,131,18,2,ink)
    for(const [x,y,col] of [[1853,176,'#167e77'],[1872,170,'#af483c'],[1891,163,'#cba34e'],[1910,155,'#277f78']]){
      slab(col,[[x,y],[x+16,y-6],[x+9,y+12]],joint)
      line(x,y,x+18,y-7,'#ddaa60')
    }
    cut([[1909,190],[1910,181],[1919,172],[1931,167],[1941,168],[1951,177],[1954,195],[1945,213],[1932,222],[1918,222],[1909,211]])
    // Two unequal brick vents with alternating joints and recessed caps.
    for(const [x,y] of flues.slice(0,2)){
      const face=(w,v,d,left,right)=>{
        slab(left,[[x-w,v],[x-4,v+7],[x-4,v+7+d],[x-w,v+d]],joint)
        slab(right,[[x-4,v+7],[x+w,v-3],[x+w,v-3+d],[x-4,v+7+d]],joint)
      }
      ellipse(x,y+60,28,12,'#1c102759')
      for(let j=5;j>0;j--){
        const v=y+j*10
        face(16,v,10,j%2?'#635768':'#6f5e6a',pick(['#554a63','#534861','#4b425e']))
        const l=x+(j%2?5:10)
        box(l,v,2,10,'#41384f');box(x-14,v+3,2,5,'#8e7982')
      }
      face(20,y,13,'#887787','#5d566e')
      slab('#a99897',[[x-20,y],[x-2,y-9],[x+20,y-4],[x-4,y+7]],joint)
      slab('#302636',[[x-12,y],[x-2,y-5],[x+11,y-3],[x-3,y+3]])
      line(x-17,y,x-6,y+4,'#c8b69d')
    }
    // Narrow highlights on the slate lips and corner flashing.
    for(let i=0;i<39;i++){
      const n=rand(6),x=1795-13*n+rand(104),y=35+14*n+(x-1795+13*n)*.41
      line(x-7,y+10,x-3,y+11,pick(['#d8af963d','#a69da738','#d9ba992d']))
    }
    // The original pair of seagulls now perches on the higher ridge.
    cut([[1916,112],[1926,111],[1930,107],[1941,101],[1941,91],[1946,86],[1955,86],[1967,98],[1967,101],[1958,102],[1960,111],[1956,118],[1951,122],[1955,126],[1952,129],[1946,128],[1945,132],[1938,127],[1937,124],[1929,121],[1917,121],[1922,117]],-43,-51)
    cut([[1972,111],[1980,107],[1987,100],[1994,98],[2000,100],[2004,106],[1999,114],[2007,116],[2013,124],[2023,125],[2017,131],[2024,134],[2023,137],[2012,134],[2000,139],[2001,143],[1992,145],[1983,141],[1988,137],[1980,130],[1979,120],[1982,113],[1972,113]],-40,-32)
    // Wider lintel, inset boards, hinges and a brass pull. Keep the barrel
    // and coal bucket at the front of the porch.
    slab('#37202d',[[1926,270],[1934,257],[1976,238],[1996,249],[1996,342],[1933,364]],ink)
    for(let i=0;i<7;i++){
      const x=1936+i*8,y=273-3*i
      box(x,y,6,86,pick(['#643734','#734233','#553032','#613133']))
      box(x+2,y+rand(27),2,49,'#482532')
      box(x+4,y+2,2,30,'#94543d')
      box(x+4,y+rand(44)+18,2,23,'#7e4736')
    }
    timber(1928,260,1994,235,12)
    for(const y of [277,329]){
      line(1970,y,1990,y-7,ink,8);line(1972,y+2,1992,y-5,'#514258',4)
      box(1973,y+2,2,2,'#d79953');box(1988,y-3,2,2,'#d79953')
    }
    ellipse(1946,310,6,8,ink);ellipse(1946,310,4,6,'#d09b58')
    line(1935,357,1989,337,'#352338',4)
    line(1935,356,1990,336,'#a06b50')
    box(1944,308,4,6,joint);box(1944,305,4,2,'#fff09d')
    cut([[1914,322],[1929,316],[1936,321],[1936,342],[1956,345],[1967,351],[1968,365],[1965,383],[1952,395],[1936,397],[1917,394],[1913,384],[1914,361],[1900,343]])
    // Deep steps start below the timber porch, edged like the tavern stairs.
    for(let i=1;i>=0;i--){
      const x=2000+i*16,y=394+i*14
      for(let j=0;j<3;j++){
        const u=x+20*j,v=y-7*j
        slab(j===1?'#5f5264':'#655967',[[u+12,v+11],[u+32,v+4],[u+32,v+18],[u+12,v+25]],'#36273b')
        if(!j)slab('#4e455c',[[u,v],[u+12,v+11],[u+12,v+25],[u,v+14]],joint)
        slab(j===2?'#877880':'#948380',[[u,v],[u+20,v-7],[u+32,v+4],[u+12,v+11]],'#493949')
        line(u+12,v+9,u+25,v+4,'#c2a791')
        box(u+16,v+13,6,2,'#7f717a')
        line(u+18,v+8,u+28,v+4,'#bca397')
        box(u+14,v+2,6,2,'#756475')
        box(u+8,v,2,2,'#dfc5a0')
      }
    }

    // Bell-shaped furnace. Successive bands have independent stone joints.
    const slates=['#645967','#605666','#695c64','#594d61','#756464','#71646b']
    function band(cx,y,w,h,curve,offset=0){
      const rows=[]
      const steps=Math.max(4,round(w/14))
      for(let n=0;n<=steps;n++){
        const a=n===0?0:n===steps?PI:(n+offset)*PI/steps
        rows.push([cx-w*cos(a),y+curve*sin(a)])
      }
      for(let n=0;n<steps;n++){
        const [x,v]=rows[n],[u,z]=rows[n+1]
        const base=n===0||n===steps-1?'#43394e':pick(slates)
        slab(base,[[x,v],[u,z],[u,z+h-1],[x,v+h-1]],'#392f42')
        if(u-x>11){
          line(x+2,v+2,u-4,z+2,pick(['#7e6f72','#867377','#928080']))
          line(x+3,v+h-3,u-4,z+h-3,'#524357')
          if(rand(2))box(x+6,v+5,6,2,'#8d797a')
          if(rand(2))box(u-8,z+8,4,2,'#57475a')
        }
      }
    }
    ellipse(1720,348,89,30,'#261b2e73')
    ellipse(1724,301,79,67,ink)
    for(let j=3;j>=0;j--)band(1724,262+j*20,77-j*j,23,22,j%2?.31:-.08)
    ellipse(1724,263,78,25,'#7b6b67')
    ellipse(1724,264,70,24,'#443646')
    // Oak collar between the crucible and the stack.
    ellipse(1716,250,78,27,ink);ellipse(1716,246,77,26,'#58323a')
    ellipse(1716,238,78,26,ink);ellipse(1716,238,76,24,'#a56343')
    for(let i=0;i<12;i++){
      const a=i*PI/11
      line(1716+40*cos(a),237+13*sin(a),1716+75*cos(a),238+24*sin(a),'#543037')
      line(1716+75*cos(a),238+24*sin(a),1716+75*cos(a),247+24*sin(a),joint)
      if(i%2)line(1716+54*cos(a),240+13*sin(a),1716+69*cos(a),239+20*sin(a),'#cc8554')
    }
    line(1647,234,1663,233,'#e4a05d')
    line(1655,222,1661,233,'#683435')
    line(1642,244,1656,241,'#613733')
    line(1642,242,1656,239,'#ca8758')
    line(1787,234,1760,233,'#743737')
    line(1777,224,1765,233,'#733938')
    line(1782,239,1767,236,'#c27e53')
    for(let j=7;j>=0;j--)band(1716,118+j*15,32+round(j*j*.28),16,11+(j>>1),j%2*.4)
    for(const y of [158,214]){
      const r=y===158?35:41
      for(let i=-r;i<=r;i+=2){
        const w=y+round(11*Math.sqrt(1-(i/r)**2))
        box(1716+i,w,2,8,ink);box(1716+i,w+2,2,4,'#443649')
        if(i%14===0)box(1716+i,w+2,2,2,'#d29b5a')
      }
    }
    band(1716,116,47,22,17,.1)
    ellipse(1716,116,48,18,ink);ellipse(1716,116,46,16,'#8f807f')
    for(let i=0;i<10;i++){
      const a=2*PI*i/10
      line(1716+27*cos(a),116+8*sin(a),1716+45*cos(a),116+16*sin(a),'#51404e')
    }
    ellipse(1716,115,29,10,'#514051');ellipse(1716,112,28,8,'#281f31')
    ellipse(1716,118,19,3,'#713b32')
    for(let j=0;j<175;j++){
      const x=1716+rand(58)-29,y=140+rand(108)
      box(x,y,2+2*rand(2),2,pick(['#352a4144','#96837870','#ccb18b37','#2f233a6d']))
    }
    // Oak fastening pins on a brass-edged anvil banner.
    const pennant=(w,y,col)=>slab(col,[[1716-w,127],[1716+w,127],[1716+w,y],[1716,y+23],[1716-w,y]],ink)
    pennant(29,180,'#e1a94f')
    slab('#41294a',[[1691,127],[1741,127],[1741,178],[1716,198],[1691,178]])
    slab('#593855',[[1692,130],[1700,130],[1700,178],[1716,194],[1692,177]])
    box(1692,131,46,2,'#966046')
    for(const x of [1692,1738]){
      box(x-2,122,6,14,'#a46631');box(x,124,4,10,'#ffdf88')
    }
    const mark=['###############','###############','.###.#########.','......#######..','.......####....','.......###.....','......#####....','....#########..','...###########.']
    mark.forEach((row,j)=>[...row].forEach((v,i)=>{
      if(v==='#')box(1694+i*3,144+j*3,4,4,j<2?'#ffe292':'#dba24e')
    }))
    for(let j=0;j<40;j++){
      const x=1716+rand(138)-69,y=238+snap(Math.sqrt(1-((x-1716)/76)**2)*24)
      box(x,y-rand(6),4,2,pick(['#d9a06b87','#65353561','#c48747b0']))
    }
    // Dark arch stones, bright lining and a curved iron lip.
    ellipse(1724,318,65,44,'#34273b')
    for(let j=0;j<8;j++){
      const q=(i,w,h)=>[1724-w*cos(PI*i/8),334-h*sin(PI*i/8)]
      slab(pick(slates),[q(j,45,35),q(j,66,52),q(j+1,66,52),q(j+1,45,35)],'#312337')
      line(...q(j,62,49),...q(j+.78,62,49),'#8e7470')
    }
    ellipse(1724,327,46,32,'#2c1825')
    ellipse(1724,332,43,28,'#732526')
    ellipse(1724,338,41,21,'#ae3d20')
    band(1724,330,65,18,24,.2)
    for(let j=0;j<6;j++){
      const a=PI*(j+.5)/6,x=1724+cos(a)*54,y=333-sin(a)*43
      box(x,y,6,2,'#826d67');box(x-4,y+4,4,2,'#453549')
    }
    for(let j=0;j<58;j++){
      const x=1724+rand(108)-54,y=330+snap(Math.sqrt(1-((x-1724)/65)**2)*24)
      box(x,y+rand(10),2+2*rand(2),2,pick(['#ac7c6e80','#54365166','#df977478']))
    }
    // Earth-blackened apron and polished iron from the original forge.
    cut([[1784,353],[1813,341],[1829,348],[1841,382],[1819,401],[1782,391],[1777,367]])
    box(1729,374,16,4,'#874937')
    line(1693,365,1746,382,'#522d32')
    line(1721,368,1739,374,'#754136')
    ellipse(1786,396,45,12,'#26162875')
    cut([[1708,344],[1727,341],[1749,331],[1777,329],[1782,337],[1769,349],[1756,351],[1758,359],[1771,365],[1772,374],[1744,385],[1718,381],[1718,369],[1729,360],[1710,357]],42,19)
    // Light catches on the steel tools and the rim of the chimney.
    line(1757,365,1771,363,'#f4d599')
    line(1680,122,1690,126,'#af8e73')
    c.restore()
  }

  globalThis.forgeEmbers=function(c,t,reduced){
    c.save()
    const f=reduced?3:Math.floor(t*9)
    const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(snap(x),snap(y),w,h)}
    for(let x=-36;x<=36;x+=4){
      const wave=.6+.25*sin(f*.8+x)+.15*sin(f*.6-x*.5)
      const h=snap((38-wave*20)*(1-abs(x/44)))
      const y=354-snap(11*(x/36)**2)
      box(1724+x,y-h-6,4,h+6,'#da411d')
      box(1724+x,y-h,4,h,'#ff861d')
      box(1724+x,y-h*.56,4,h*.56,'#ffd049')
      if(x%12===0)box(1726+x,y-8,4,4,'#fff4a6')
    }
    for(let k=0;k<35;k++){
      const x=(k*47)%70-35,y=350-snap(10*(x/36)**2)-k%4*2
      box(1724+x,y,4,2,sin(k*13+f*.4)<.1?'#b3361f':'#ffaf1e')
    }
    c.globalCompositeOperation='screen'
    const r=76+5*sin(.8*f)
    const fire=c.createRadialGradient(1724,338,0,1724,338,r)
    fire.addColorStop(0,'#ffae2980');fire.addColorStop(.48,'#ff4b1a55');fire.addColorStop(1,'#f7431200')
    c.fillStyle=fire;c.fillRect(1636,250,176,176)
    if(!reduced)for(let i=0;i<12;i++){
      const p=(f*.057+i*.313)%1
      c.globalAlpha=(1-p*p)*.9
      box(1724+sin(31*i)*28+8*sin(7*p+i),340-55*p,2,4,p<.45?'#fffec4':'#ff9a38')
    }
    c.globalCompositeOperation='source-over'
    if(!reduced)for(const [x,y] of flues)for(let i=0;i<6;i++){
      const p=(f*.035+i/6+x*.77)%1
      const u=x-22*p*p+sin(5*p+f*.38+i)*3,v=y-56*p,w=4+snap(7*p)
      c.globalAlpha=.29*(1-p)
      box(u-w,v-w*.5,2*w,w,'#ffedd1')
      box(u-w*.55,v-w,1.15*w,.5*w,'#d3c8be')
    }
    c.restore()
  }
})()
