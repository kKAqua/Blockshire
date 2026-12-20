// The four shop districts retain their original pixel pitch. Only the lanes
// between them are new. This underpainting is baked once per backdrop and
// never reads pixels, so the cross-origin sandbox can draw a Studio sheet.
globalThis.plazaGround = function plazaGround(original) {
  const map=document.createElement('canvas')
  map.width=2312
  map.height=1325
  const c=map.getContext('2d')
  c.imageSmoothingEnabled=false
  let seed=731
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const pick=a=>a[Math.floor(random()*a.length)]
  const dot=(x,y,w,h,color)=>{
    c.fillStyle=color
    c.fillRect(Math.round(x),Math.round(y),w,h)
  }
  const clip=points=>{
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath()
    c.clip()
  }
  // All masks use authored source coordinates. Keep the fence, signage,
  // river bank and cast shadows attached to their respective shops.
  function cut(dx,dy,points,mirror=false) {
    c.save()
    c.translate(dx,dy)
    if(mirror)c.scale(-1,1)
    clip(points)
    c.drawImage(original,0,0,1672,941)
    c.restore()
  }
  function patch(x,y,w,h,u,v,flip=false) {
    c.save()
    c.translate(Math.round(u),Math.round(v))
    if(flip)c.scale(-1,1)
    c.drawImage(original,x,y,w,h,flip?-w:0,0,w,h)
    c.restore()
  }
  function oval(x,y,w,h,tint) {
    c.fillStyle=tint
    for(let a=-h+1;a<h;a+=2){
      const b=Math.ceil(Math.sqrt(1-(a/h)**2)*w*.5)*2
      c.fillRect(Math.round(x)-b,Math.round(y+a),b*2,2)
    }
  }
  function daisy(x,y){
    for(const [u,v] of [[-6,0],[5,1],[0,3],[0,-4]]){
      dot(x+u-2,y+v-1,6,6,'#738545')
      dot(x+u-2,y+v-2,6,4,'#fffee9')
    }
    dot(x-2,y-1,6,5,'#d18a2d')
    dot(x-2,y-2,5,3,'#ffde5d')
  }
  // Paint all contour undercuts first, then the sward and broken grass edge.
  function bank(s,e,fn,draw,depth=114) {
    const knots=[]
    for(let i=s;i<e;i+=3)knots.push([i,Math.round(fn(i)+random()*5)])
    for(const [offset,tint] of [[10,'#aa7550'],[6,'#a87049'],[3,'#a5843e'],[0,'#8b9836'],[-3,'#adb144']]){
      for(const [i,j] of knots)draw(i,j+offset,3,depth,tint)
    }
    for(const [i,j] of knots){
      for(let k=0;k<3;k++){
        const u=i-Math.floor(random()*6),v=j-Math.round(random()**2*depth*.83)+3
        const dark=pick(['#859339','#79903c','#a0a63f','#a3a641'])
        draw(u-2,v+2,7,5,dark)
        draw(u-5,v-1,4,3,dark)
        draw(u+3,v-1,3,4,dark)
        draw(u,v-2,4,5,pick(['#b6bb45','#c4c355','#d0cc59']))
      }
    }
  }
  function bush(x,y,flip=false){
    cut(x+(flip?66:-66),y-737,[[18,727],[25,708],[36,703],[43,681],[61,666],
      [72,659],[86,649],[104,646],[104,668],[97,684],[85,710],[67,718],[53,729],[36,745]],flip)
  }
  function leaves(x,y,flip=false){
    cut(x+(flip?959:-959),y-777,[[917,768],[919,750],[930,746],[935,732],[946,725],
      [952,720],[954,712],[966,714],[975,713],[970,707],[978,701],[976,697],[991,699],[999,693],[1005,697],[1010,706],[1000,716],
      [987,727],[988,743],[985,745],[959,755],[953,768],[931,777]],flip)
  }
  function canopy(x,y,flip=false) {
    cut(x+(flip?129:-129),y-924,[[83,897],[90,880],[106,871],[105,848],[116,840],
      [130,844],[142,837],[148,831],[157,839],[170,856],[189,865],[195,878],[206,888],
      [221,897],[215,911],[193,917],[177,916],[161,931],[144,925],[125,933],[113,926],[84,924]],flip)
  }
  function flowers(x,y) {
    daisy(x-15,y+5)
    daisy(x-3,y-10)
    daisy(x+10,y)
  }
  // Packed earth samples, then scattered flakes and faint paving trails.
  dot(0,0,map.width,map.height,'#b68356')
  const earth=[[619,576],[683,696],[798,499],[655,678]]
  for(let y=300;y<map.height;y+=31)for(let x=0;x<map.width;x+=40)
    patch(...pick(earth),40,31,x,y,random()<.5)
  function stone(u,v,small=false){
    const light=pick(['#c18d4e','#ca9652','#c59150','#be8d56'])
    if(small){
      const tilt=random()<.5?1:-1
      for(const [x,y,r] of [[0,0,10],[16,8,6],[20,-7,3],[-12,4,4]]){
        const w=Math.round(r*(random()*.38+.86)),h=Math.round(w/2)
        oval(u+tilt*x,v+y+3,w,h,'#a9734e')
        oval(u+tilt*x,v+y,w,h,random()<.3?'#bd8850':light)
      }
      return
    }
    const w=Math.floor(random()*10+15),h=Math.floor(w*.49)
    const shade=pick(['#bb986e','#bd9d74','#c5a379','#c7a478','#c19965'])
    const lopsided=pick([-1,1])
    for(const [y,tint] of [[4,'#ae764e'],[2,'#aa7951'],[0,shade]]){
      for(let i=-h;i<=h;i+=2){
        const a=i/h
        const width=Math.round((1-Math.abs(a)*.60)*w+(Math.abs(i)%3===1?2:0))
        dot(u-width+Math.round(i*.42)*lopsided,v+i+y,width*2,2,tint)
      }
    }
    dot(u-w+5,v+h+1,5,3,'#c8955b')
  }
  for(let i=0;i<255;i++){
    const x=24+random()*2250,y=350+random()*960
    if(random()<.5)stone(x,y,true)
    else {
      const size=pick([4,5,6,7,9])
      oval(x,y+2,size,Math.ceil(size*.5),'#a9714c')
      oval(x,y,size,Math.ceil(size*.5),pick(['#cd9751','#b37850','#c3894f','#c18b51']))
    }
  }
  seed=93421
  // Crown of the forest at the head of the new lane.
  for(let x=663;x<1480;x+=241)patch(685,0,246,207,x,0)
  for(const [x,y,flip] of [[883,-22,true],[1020,-51,false],[1236,-43,true],[1349,-51,false]]){
    cut(x+(flip?766:-766),y,[[652,0],[652,38],[692,45],[697,64],[733,70],[753,94],
      [791,89],[813,67],[837,45],[877,27],[882,0]],flip)
  }
  // Break the vertical tile joins with overhanging branches.
  for(const [x,y,flip] of [[737,-32,false],[925,-6,true],[1145,-7,false],[1390,-21,false],[1188,-39,true]]){
    cut(x+(flip?772:-772),y,[[705,0],[703,23],[711,38],[733,54],[728,71],[762,91],[784,88],
      [799,78],[813,84],[825,65],[819,44],[832,37],[819,18],[840,0]],flip)
  }
  bank(697,1548,x=>313+10*Math.sin(x/60)+11*Math.cos(x/37)+22*Math.cos(x/71),(a,b,w,h,t)=>dot(a,b-Math.min(h,b-184),w,Math.min(h,b-184),t),128)
  for(let x=740;x<1465;x+=30){
    const y=231+random()*31+Math.sin(x/46)*11
    leaves(x-17,y-18,x%4!==0)
    if(random()<.28)bush(x,y,x%4===0)
    else leaves(x,y,x%4===0)
  }
  for(const [x,y] of [[838,283],[978,246],[1145,279],[1206,289],[1353,262]])flowers(x,y)
  const lamp=[[546,723],[559,722],[564,731],[587,737],[594,755],[600,775],[597,793],[577,799],[566,794],
    [565,849],[539,856],[536,766],[522,753],[526,728]]
  for(const x of [899,1294]){
    oval(x,321,27,8,"#6c7134")
    cut(x-550,322-849,lamp)
    daisy(x-22,315)
  }
  // Tavern and the northern gateway.
  cut(0,0,[[0,0],[728,0],[715,82],[753,135],[762,177],[792,209],[788,260],[801,307],[770,340],
    [793,370],[837,393],[801,450],[737,494],[692,533],[647,569],[571,575],[551,602],
    [480,604],[475,641],[419,631],[407,616],[355,573],[302,583],[265,590],[201,561],
    [156,527],[99,520],[64,513],[16,515],[0,517]])
  cut(640,0,[[785,0],[1672,0],[1672,622],[1551,637],[1446,586],[1371,559],[1325,581],[1250,611],
    [1158,646],[1077,653],[1059,655],[1030,666],[976,678],[903,630],[843,560],[825,483],
    [789,458],[822,415],[784,359],[751,333],[731,275],[740,235],[765,207],[740,118]])
  // The west lane stays clear from the tavern steps to the produce stall.
  bank(535,978,y=>116+16*Math.sin(y/23)+8*Math.sin(y/11),(a,b,w,h,t)=>dot(b-h,a,h,w,t),157)
  for(let y=534;y<930;y+=47){
    canopy(13,y+66,y%4===0)
    if(random()>.5)leaves(69,y+69)
    else bush(55,y+73)
  }
  for(const [x,y] of [[96,608],[81,718],[99,833],[79,889]])flowers(x,y)
  // Continue the stream without moving the bridge.
  bank(577,1048,y=>-1988+32*Math.sin(y/61)+17*Math.cos(y/21),
    (a,b,w,h,t)=>dot(-b,a,h,w,t),243)
  cut(640,359,[[1440,264],[1553,241],[1608,246],[1636,271],[1672,265],[1672,429],[1640,430],[1584,426],[1517,425],[1440,409]])
  cut(640,610,[[1465,137],[1537,143],[1550,149],[1577,150],[1586,164],[1608,165],[1616,160],[1625,163],[1641,162],[1664,178],[1672,174],[1672,328],[1612,359],[1490,352]])
  cut(640,664,[[1453,242],[1511,232],[1575,245],[1620,264],[1659,259],[1672,249],[1672,384],[1453,386]])
  for(let y=615;y<1031;y+=40){
    canopy(2084,y+62,y%3===1)
    leaves(2050+17*Math.sin(y/43),y+52)
    if(y%3===1)canopy(2124,y+72,true)
    if(random()>.53)bush(2039,y+63)
  }
  for(const [x,y] of [[2016,667],[2027,735],[2010,853],[1998,894],[1981,965]])flowers(x,y)
  cut(640,0,[[1398,542],[1436,469],[1498,471],[1672,537],[1672,689],[1646,679],[1634,671],[1611,671],[1572,649],[1541,618],[1492,608],[1463,579],[1412,593]])
  leaves(2050,628)
  canopy(2090,661)
  cut(0,384,[[0,539],[41,533],[81,542],[96,549],[110,535],[161,534],[187,558],[256,569],[340,571],[380,580],[399,597],[435,629],
    [514,619],[564,667],[592,711],[757,722],[783,762],[813,835],[774,877],[773,941],[0,941]])
  cut(640,384,[[794,941],[806,864],[777,816],[797,774],[906,707],[995,664],[1059,657],
    [1111,654],[1154,651],[1228,624],[1284,596],[1341,592],[1438,552],[1541,536],[1576,553],[1600,569],[1615,578],[1642,594],[1654,611],
    [1672,621],[1672,941]])
  // Edge foam, where the lower river passes the bank.
  cut(640,384,[[1555,547],[1577,558],[1600,569],[1615,578],[1642,594],[1654,611],[1672,621],
    [1672,670],[1570,642],[1507,598]])
  leaves(2028,614)
  canopy(2118,966,true)
  canopy(2124,944,false)
  leaves(2151,979,true)
  for(const [x,y] of [[2169,751],[2205,772],[2214,902],[2284,911],[2238,951]]){
    for(let i=0;i<12;i++){
      const u=Math.round(16*Math.sin(i*3.7))
      dot(x+u,y+Math.round(5*Math.cos(i))+Math.round(u*.22),i%3===0?4:6,2,i%4===2?'#ceffff':'#53d4ce')
    }
  }
  // Processional route. Deliberately keep the middle clear for the basin.
  seed=99
  for(let n=0;n<44;n++){
    const a=2*Math.PI*n/44
    if(random()<.12)continue
    const x=1156+Math.cos(a)*342+random()*9,y=680+Math.sin(a)*213+random()*6
    stone(x,y,n%3===1)
    if(random()<.6)stone(x+35,y+24,true)
  }
  for(const [u,v,x,y,count] of [[1367,516,1490,379,6],[928,513,600,585,9],[826,695,300,601,11],
      [1486,708,1664,667,7],[1445,802,1573,1046,8],[930,837,634,1078,7],[1156,896,1089,1311,13]]){
    for(let i=1;i<=count;i++) {
      const t=i/count
      const a=u+t*(x-u)+random()*23-9,b=v+t*(y-v)+random()*17-8
      stone(a,b,random()<.3)
      if(random()<.5)stone(a-34,b+12,true)
    }
  }
  return map
}
