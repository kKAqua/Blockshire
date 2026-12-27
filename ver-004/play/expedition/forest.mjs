import {foliage} from '../world/foliage.mjs?v=59168fbcf837e261'

// Individual crowns traced on the original Firefly Forest PNG. Leave the
// low shrubs, ivy, berry bushes and riverbank outside the seasonal layer.
const crowns=[
  // North bank. Leave the branch and both hanging lanterns uncovered.
  [0,0,556,0,541,35,500,48,476,16,431,34,373,30,365,62,344,63,
   349,103,324,112,280,92,245,100,231,83,195,92,161,122,134,106,
   111,110,97,122,60,90,13,112,0,96],
  [545,0,708,0,683,27,643,31,608,28,563,47,544,28],
  [688,0,1202,0,1196,33,1154,34,1136,99,1077,94,1043,115,1005,94,
   952,128,914,97,932,50,907,29,881,28,872,64,898,105,874,120,
   869,158,820,145,798,159,746,141,721,119,692,127,684,95,731,80,
   716,60,730,45,707,26],
  [1184,0,1426,0,1419,57,1423,94,1387,103,1362,135,1346,138,1326,114,
   1283,125,1273,102,1241,97,1235,60,1208,60],
  // Western edge, separated by stretches of trunk and understory.
  [0,106,49,90,89,118,147,158,154,197,179,224,136,254,99,284,55,272,0,301],
  [0,385,27,377,55,399,71,424,89,427,106,465,140,486,137,535,117,550,
   71,548,49,535,0,549],
  [0,625,61,639,94,665,130,673,143,706,168,713,172,748,184,772,171,795,
   144,795,136,815,111,801,69,810,37,791,0,806],
  // Southern trees, with gaps around both red-berry bushes and the trail.
  [0,884,35,851,78,863,85,875,106,875,118,899,153,902,174,927,177,950,
   199,962,187,1007,145,1024,0,1024],
  [267,964,285,945,279,931,308,889,334,893,359,866,390,856,406,874,
   423,868,454,888,454,900,485,904,495,933,487,945,509,969,498,996,
   469,994,454,981,416,961,384,978,360,966,322,983,291,1000,270,995],
  [1090,914,1090,904,1095,899,1093,893,1105,887,1117,890,1119,881,
   1108,879,1107,871,1112,867,1107,863,1110,859,1117,857,1111,852,
   1116,847,1112,843,1119,841,1126,837,1139,841,1142,836,1135,832,
   1139,826,1143,825,1143,820,1150,816,1178,805,1211,801,1245,832,
   1272,836,1308,865,1319,897,1303,912,1267,941,1237,957,1193,947,
   1157,958,1134,946,1108,950,1101,924,1106,918],
  [1406,861,1430,824,1467,806,1493,786,1536,782,1536,1024,1266,1024,
   1268,971,1307,924,1338,906,1370,908,1392,924,1406,911]
]

export function encounterMap(source,region,season){
  if(region!==0||![0,2,3].includes(season))return source
  const leaves=foliage(source,'firefly',season)
  if(leaves===source)return source
  const map=document.createElement('canvas')
  map.width=source.naturalWidth||source.width
  map.height=source.naturalHeight||source.height
  const ctx=map.getContext('2d')
  ctx.drawImage(source,0,0)
  ctx.scale(map.width/1536,map.height/1024)
  ctx.beginPath()
  for(const points of crowns){
    ctx.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    ctx.closePath()
  }
  ctx.clip()
  ctx.drawImage(leaves,0,0,1536,1024)
  return map
}
