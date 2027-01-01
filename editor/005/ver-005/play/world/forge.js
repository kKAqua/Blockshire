// Keep the approved smithy art, but separate the pitched roof, raised
// entrance and street stall so the shopkeeper never obscures the door.
globalThis.paintForge=function(c,atlas){
  c.save()
  c.translate(1368,-22)
  c.scale(798/998,678/847)
  function outline(points){
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath()
  }
  function layer(points,dx=0,dy=0){
    c.save()
    c.translate(dx,dy)
    outline(points)
    c.clip()
    c.drawImage(atlas,0,0)
    c.restore()
  }
  // Yard, furnace, back wall and steps, without the foreground stand.
  layer([[0,0],[409,0],[408,299],[326,368],[321,418],[370,420],
    [388,425],[417,425],[424,441],[457,454],[539,442],[659,497],
    [661,530],[692,531],[686,585],[596,604],[553,611],[515,629],[476,691],
    [383,695],[337,770],[290,847],[0,847]])
  layer([[800,506],[841,491],[842,448],[845,394],[851,317],[998,305],
    [998,847],[908,817],[824,737],[804,659],[761,621],[772,573],[798,552]])
  // The upper-storey lift exposes another length of wall over the side window.
  c.drawImage(atlas,286,344,41,76,307,360,62,75)
  c.drawImage(atlas,379,450,10,8,365,369,10,8)
  c.drawImage(atlas,373,447,65,66,365,374,73,106)
  c.drawImage(atlas,300,424,67,49,300,424,67,49)
  c.drawImage(atlas,487,453,31,48,430,391,86,70)
  c.drawImage(atlas,432,440,88,68,432,440,88,68)
  layer([[365,448],[392,441],[425,478],[441,510],[438,552],[369,545]])
  c.drawImage(atlas,806,494,40,64,806,443,40,90)
  c.drawImage(atlas,840,439,26,68,840,434,26,78)
  // Keep tower stone behind the stepped tile edge after the roof lift.
  c.drawImage(atlas,306,384,20,22,328,344,20,22)
  // Carry the original slate edge up behind the rear stack. This strip
  // follows the pitch of the intact verge, with the stonework in front.
  layer([[411,247],[412,180],[478,180],[478,229],[444,247]],58,-112)
  // Raise both roof planes as a unit. Preserve the gable, dormer,
  // forge stack and the maker's shields at their original resolution.
  layer([[406,268],[412,175],[492,49],[583,42],[764,148],[756,291],[717,303],[712,317],[792,352],
    [836,375],[839,379],[839,405],[834,409],[833,424],[851,437],[853,447],[844,497],[805,500],[798,477],[713,517],[696,522],
    [675,508],[521,450],[437,445],[410,446],[378,442],[367,417],[344,418],[333,395],
    [325,395],[325,357],[342,357],[348,336],[360,318],[370,316],[370,278],[407,278]],0,-49)
  // The ridge runs behind the original stone collar and hanging banner.
  layer([[276,205],[403,205],[403,262],[373,264],[370,295],[328,318],[309,312],[278,282]])
  // Rasterise the cladding on a whole-pixel grid before scaling.
  const wall=document.createElement('canvas')
  wall.width=538
  wall.height=370
  const ink=wall.getContext('2d')
  ink.translate(-420,-350)
  // Timber returns under the eaves. Draw the boards in two-pixel runs,
  // in the same perspective as the door sill and the existing porch.
  function board(x,y,w,h,slope,color){
    ink.fillStyle=color
    for(let u=0;u<w;u+=2)ink.fillRect(x+u,y+2*Math.round(slope*u/2),2,h)
  }
  const timber=['#754943','#7d5046','#714442','#6b4040','#774844']
  const line='#321f2a',shade='#442935'
  board(432,439,87,5,0,'#492c32')
  board(439,438,78,2,0,'#76483f')
  board(450,398,6,40,0,'#553339')
  board(450,404,3,27,0,'#734336')
  board(495,397,3,42,0,'#472735')
  board(534,401,146,6,.39,'#3d222d')
  board(514,405,178,63,.39,shade)
  board(514,406,12,95,0,'#58363b')
  board(518,408,4,71,0,'#71433b')
  board(618,484,84,86,.4,'#58363a')
  board(630,526,58,46,.37,'#754b40')
  board(642,536,12,40,0,shade)
  board(624,501,44,9,.38,'#442934')
  board(624,504,42,4,.38,'#7d5140')
  for(let j=0;j<9;j++){
    const x=534+18*j,y=404+7*j
    board(x,y,18,49,.39,shade)
    board(x+2,y+4,16,43,.39,timber[j%5])
    board(x+2,y+7,2,25,0,'#8a574a')
    board(x+6,y+31,2,6,0,'#58353a')
  }
  board(514,396,180,12,.39,shade)
  board(516,397,176,6,.39,'#57353a')
  board(668,461,36,129,.34,shade)
  board(674,463,16,104,.34,'#65403b')
  board(688,468,6,136,.34,'#482c35')
  board(674,565,16,44,.4,'#653933')
  board(668,587,32,10,.38,'#452633')
  board(674,582,15,5,.42,'#895244')
  board(660,590,44,31,.4,'#5e3936')
  board(648,575,24,32,.46,'#542e31')
  board(534,408,128,9,.39,'#38233159')
  board(532,454,134,12,.39,'#583435')
  board(532,454,134,3,.39,'#72433c')
  // A deep reveal with iron straps and a brass pull.
  const beam=(x,y,w,h,color)=>board(x,y,w,h,-.46,color)
  beam(694,460,124,145,shade)
  beam(692,463,14,7,'#4b2a34')
  beam(706,470,108,13,'#663e3b')
  beam(694,481,124,126,shade)
  beam(698,484,116,120,'#6c4140')
  beam(702,487,4,106,'#8a5547')
  beam(710,484,98,119,line)
  beam(714,486,90,113,'#512f34')
  beam(716,487,86,6,'#855044')
  beam(718,492,82,100,'#281c27')
  for(let j=0;j<6;j++){
    const x=724+12*j,y=492-2*Math.round(2.76*j)
    beam(x,y,10,99,['#533233','#603836','#6a4039','#5d3938','#613934','#573536'][j])
    beam(x,y+12,2,75,'#825040')
    beam(x+6,y+15+6*j,2,16,'#482932')
  }
  beam(724,491,72,10,'#301b27a8')
  for(const y of [516,566]){
    beam(720,y,36,9,line)
    beam(722,y,30,4,'#55404a')
    beam(726,y-2,3,3,'#9c7760')
    beam(746,y-11,3,3,'#a47a5c')
  }
  board(778,512,10,20,0,line)
  board(780,514,6,7,0,'#ae7247')
  board(780,514,4,3,0,'#efbb66')
  beam(798,448,12,113,'#492b32')
  beam(800,451,6,110,'#875247')
  beam(714,594,96,10,'#3f2530')
  beam(716,593,92,5,'#ad7151')
  // Lay the porch planks parallel to the sill, then run two shallow
  // treads out to the flagstones. The left end meets the flower bed.
  beam(670,606,110,57,'#553436')
  beam(698,648,128,30,'#36232c')
  beam(699,651,116,15,'#583437')
  beam(704,654,110,4,'#714338')
  for(let j=0;j<4;j++){
    const x=682+j*9,y=610+j*10
    beam(x,y,106,14,'#5d393a')
    beam(x,y,106,12,['#805046','#865447','#905c4c','#805045'][j])
    beam(x+12,y-4,54,2,'#a66a50')
  }
  beam(744,637,118,42,'#442734')
  beam(750,665,112,19,'#432831')
  beam(750,669,112,5,'#714238')
  for(let j=1;j>=0;j--){
    const x=747+13*j,y=637+21*j
    beam(x,y,114,27,line)
    beam(x+2,y,110,24,'#503033')
    beam(x+2,y+12,108,7,'#663c36')
    beam(x+2,y,110,13,j?'#895547':'#805047')
    beam(x+5,y+9,104,3,'#a36950')
    beam(x+32,y-12,34,3,'#764238')
    beam(x+6,y+13,3,4,'#39222c')
    beam(x+98,y-31,3,4,'#39222c')
    board(x-4,y,6,19,0,'#452932')
  }
  c.drawImage(wall,420,350)
  // Restore the badges over the lintel and the shadow below the eaves.
  layer([[713,491],[718,481],[744,454],[780,422],[807,410],[833,440],
    [849,452],[849,490],[818,495],[812,468],[784,473],[780,455],[755,466],
    [754,495],[741,505],[724,502],[712,500]],0,-49)
  layer([[352,847],[358,689],[481,682],[517,681],[521,643],[523,632],[645,578],
    [647,529],[707,506],[714,506],[714,536],[725,536],[743,570],[777,587],
    [777,613],[764,618],[782,639],[818,655],[820,704],[869,729],[880,847]],-98,12)
  c.restore()
}
globalThis.forgeEmbers=function(c,t,reduced,sheet){
  if(reduced)t=0
  c.save()
  c.imageSmoothingEnabled=false
  function shade(x,y,r,h){
    c.fillStyle='#3f27395e'
    c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()
  }
  c.save();c.translate(-62,12)
  shade(1666,521,28,7)
  shade(1724,524,11,4)
  const strike=[15,18,20,23,25,28,30,33,35].findIndex(end=>Math.floor(t*30)%35<end)
  c.drawImage(sheet,690,0,24,30,1712,497,24,30)
  c.drawImage(sheet,210+strike*48,112,48,44,1634,441,96,88)
  c.drawImage(sheet,Math.floor(t*11)%10*84,182,84,80,1811,501,67,64)
  c.restore()
  function gull(x,y,row,ends){
    shade(x,y-2,17,4)
    const frame=ends.findIndex(end=>t*1000%ends.at(-1)<end)
    c.drawImage(sheet,434+32*frame,28*row,32,28,x-24,y-40,48,42)
  }
  gull(852,543,0,[2400,2535,2725,2835,2945,3095,3205,3325])
  gull(898,515,1,[950,2300,2420,2520,2685,2825,2945,3625])
  const pack=t*1000%3265
  const tail=pack<1550?0:pack<1795?1:pack<3045?0:2
  c.translate(-92,-2)
  shade(1835,1418,39,9);shade(1886,1390,33,8)
  c.drawImage(sheet,337+128*tail,268,128,120,1782,1305,174,148)
  c.restore()
  c.save()
  c.globalCompositeOperation='lighter'
  c.translate(1568,426)
  c.scale(1.23,.8)
  const fire=c.createRadialGradient(0,0,3,0,0,54)
  fire.addColorStop(0,'#ff8b2977')
  fire.addColorStop(.65,'#ff532216')
  fire.addColorStop(1,'#ff512100')
  c.globalAlpha=.83+.12*Math.sin(9*t)+.05*Math.sin(17*t)
  c.fillStyle=fire
  c.fillRect(-54,-54,108,108)
  if(!reduced)for(let i=0;i<9;i++){
    const a=(t*(.56+i*.05)+i*.35)%1
    c.globalAlpha=.91*(1-a*a)
    c.fillStyle=i%2?'#ffbc34':'#ffec85'
    c.fillRect(Math.round(24*Math.sin(21*i)+5*Math.cos(5*a+i)),Math.round(9-64*a),2,4)
  }
  c.restore()
}
// Rows are keyed by service, independent of the player's equipped NFT.
const vendorLoops=[
  [0,0,0,0,1,2,3,3,2,1],[0,1],[0,1,2,3]
]
const vendorEdges=[
  [[396,1094],[407,1092],[411,1079],[418,1083],[422,1073],[427,1083],[431,1077],[436,1090],[444,1083],[447,1093],[451,1091],[461,1079],[475,1094]],
  [[1794,835],[1807,827],[1823,831],[1830,839],[1840,839],[1850,838],[1863,844]],
  [[1745,1280],[1765,1274],[1772,1261],[1785,1259],[1800,1263],[1804,1274]]
]
const vendorTimes=[125,360,120]
globalThis.drawMerchants=function(c,t,reduced,local,sheet,restore){
  for(const {x,y,size,hidden,row,custom} of Object.values(local)){
    if(hidden)continue
    const loop=vendorLoops[row],i=reduced?0:Math.floor(t*1000/vendorTimes[row])%loop.length
    const k=size/64
    c.save()
    c.translate(Math.round(x),Math.round(y))
    c.scale(k,k)
    c.fillStyle='#36233266'
    c.beginPath();c.ellipse(0,-2,19,5,0,0,Math.PI*2);c.fill()
    c.drawImage(sheet,loop[i]*80,row*72,80,72,-40,-70,80,72)
    c.restore()
    if(custom)continue
    // The sheaves, open ledger and stump sit in front of the hosts.
    c.save()
    c.beginPath()
    const [dx,dy]=[[166,-86],[-145,-2],[-92,-2]][row]
    for(const [u,v] of vendorEdges[row])c.lineTo(u+dx,v+dy)
    c.lineTo(x+46,y+12);c.lineTo(x-46,y+12)
    c.closePath();c.clip()
    restore(x-46,y-40,92,52)
    c.restore()
  }
}
