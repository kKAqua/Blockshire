// User-supplied forge cutout. The roof, smith, anvil and counter share a
// single transform so that the apprentice stays underneath the striped awning.
globalThis.paintForge=function(c,atlas){
  c.drawImage(atlas,1538,-20,639,542)
}
globalThis.forgeEmbers=function(c,t,reduced){
  if(reduced)t=0
  c.save()
  c.globalCompositeOperation='lighter'
  c.translate(1747,329)
  c.scale(1,.65)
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
  [[1774,770],[1787,762],[1803,766],[1810,774],[1820,774],[1830,773],[1843,779]],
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
    for(const [u,v] of vendorEdges[row])c.lineTo(u,v)
    c.lineTo(x+46,y+12);c.lineTo(x-46,y+12)
    c.closePath();c.clip()
    restore(x-46,y-40,92,52)
    c.restore()
  }
}
