// Both workers use separate cutouts so the canopy and counter stay fixed.
globalThis.paintForge=function(c,atlas){
  c.drawImage(atlas,1368,-22,798,678)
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
  c.drawImage(sheet,Math.floor(t*11)%10*84,182,84,80,1889,491,67,64)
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
  c.translate(-92,-70)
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
    const [dx,dy]=[[166,-86],[-65,-2],[-92,-70]][row]
    for(const [u,v] of vendorEdges[row])c.lineTo(u+dx,v+dy)
    c.lineTo(x+46,y+12);c.lineTo(x-46,y+12)
    c.closePath();c.clip()
    restore(x-46,y-40,92,52)
    c.restore()
  }
}
