// The 005 grid is the authority for footprints, turns, placement and paths.
// The compact volume sketches also work without the detailed mesh compiler.
const fronts={
 tavern:['蓝灯酒馆',8,6,1.05],forge:['锻造工坊',7,5,1.06],
 fishery:['河岸鱼铺',7,5,1.03],tailor:['服装店',7,5,1.03],
 furnisher:['家具店',7,5,1.02],produce:['果蔬车',5,3,1.16],
 trade:['交易摊',5,3,1.14],shed:['河市仓棚',5,3,1.04],
 camp:['旅商营地',7,4,1.11],smithyard:['工坊货摊',3,5,1.11]
}
const ornaments={
 spring:['春芽许愿池',6,6,1],
 grove:['河岸榆树',2,2,1],
 parapet:['石桥护栏',2,1,1],
 brazier:['河岸提灯',1,1,1],
 board:['市集公告栏',2,1,1],
 waste:['回收箱',1,1,1],
 pennants:['风铃彩旗',4,1,1],
 votive:['祈愿蜡烛',1,1,1]
}
const key=id=>'riv-'+id
export const riverKinds=Object.keys(fronts).map(key)
export const riverLights=[...riverKinds,...['spring','brazier','votive'].map(key)]

const groups={
 tavern:'roof chimney upper windows crests table kegs terrace entry lanterns',
 forge:'roof chimney upper windows entry kiln tools garlands lanterns',
 fishery:'roof chimney upper windows entry fishing garlands lanterns',
 tailor:'roof upper details Door Canopy gallery',
 furnisher:'roof upper details Door Canopy gallery bay',
 produce:'roof goods counter',trade:'roof goods counter',
 camp:'roof supplies fire body',smithyard:'roof lanterns counter chest barrel bin shield blades rack crest',
 shed:'roof door',
 spring:'sprout spouts',grove:'foliage',board:'papers',
 parapet:'coping',brazier:'lamp',pennants:'flags',votive:'flames',waste:'lid'
}
const labels={
 roof:'屋顶与瓦片',chimney:'烟囱',upper:'楼上结构',windows:'窗框与玻璃',crests:'酒杯与彩饰',
 table:'露天桌椅',kegs:'酒桶',terrace:'露台与吊牌',entry:'门廊',lanterns:'壁灯',garlands:'装饰彩带',
 kiln:'冶炼炉',tools:'铁器陈列',fishing:'渔具与鱼招牌',details:'店铺装饰',Door:'店门',Canopy:'门帘雨棚',
 gallery:'二楼露台',bay:'木工作品窗',goods:'摊位商品',counter:'柜台',supplies:'旅商货箱',fire:'营火',
 body:'车厢',chest:'工具箱',barrel:'铁锤桶',bin:'零件盒',shield:'备用圆盾',blades:'刀剑样品',
 rack:'长柄工具架',crest:'盾牌挂饰',door:'仓门',sprout:'新芽雕像',spouts:'水柱',foliage:'树冠',
 papers:'张贴告示',coping:'石顶',lamp:'灯罩',flags:'彩旗',flames:'火焰',lid:'箱盖'
}
const parts=Object.fromEntries(Object.entries(groups).map(([name,ids])=>[key(name),ids.split(' ').map(id=>[id,labels[id]])]))
// The same saved part keys drive model and pixel-brush inspectors.
export const fieldParts={
 barn:[['roof','瓦顶与檐口'],['windows','侧窗'],['loft','阁楼窗'],['door','双开仓门'],['step','门阶'],['lanterns','门灯'],['hook','吊钩'],['vane','风车或风向标']],
 skiff:[['seats','座板'],['mast','桅杆'],['rig','缆绳'],['sail','船帆'],['flag','船旗']],
 feeder:[['feed','干草'],['braces','铁箍']],
 waterer:[['water','水面'],['braces','铁箍']],
 spire:[['left','左后晶柱'],['right','右后晶柱'],['core','主晶柱'],['east','右前晶柱'],['west','左前晶柱']],
 reef:[['left','左侧晶簇'],['center','主晶簇'],['right','右侧晶簇'],['front','前侧晶簇']],
 waystone:[['gem','主晶石'],['rune','符文'],['band','饰带']]
}
export const riverParts=o=>parts[o.kind]||fieldParts[o.kind]||[]

function blockout(id,w,d){
 return (box,v=0)=>{
  const W=w*16,D=d*16,tone=['#677eab','#508785','#ab545c'][v]
  box(1,1,0,W-2,D-2,3,'#524051')
  if(Object.hasOwn(fronts,id)){
   const h=w<6?38:74
   box(2,2,3,W-4,D-4,h-3,'#814a39')
   for(let i=0;i<W-5;i+=10)box(i+2,D-2,2,2,2,h,'#552f37')
   box(Math.floor(W/2)-5,D,3,10,1,23,'#53364a')
   for(let i=0;i<W/2;i+=3)box(i-2,-3,h+i,W+4-i*2,D+6,3,tone)
  }else{
   const h={spring:12,grove:42,parapet:12,brazier:27,board:29,waste:17,pennants:35,votive:7}[id]
   box(4,4,3,W-8,D-8,h,'#945f4e')
   box(1,1,h,W-2,D-2,4,tone)
  }
 }
}

export const riverModels=Object.fromEntries(Object.entries({...fronts,...ornaments}).map(([id,[name,w,d,scale]])=>
 [key(id),{id,name,w,d,scale,make:blockout(id,w,d)}]))
