// Catalog identifiers are stable Editor keys. They do not mint, award or own NFTs.
import {nature} from './models-nature.mjs'
import {buildings} from './models-buildings.mjs'
export const homesteadTerrain={n:['积雪','#d3dfec'],i:['冰面','#92c7db'],c:['耕地','#9b5a3a']}
export const crops=['wheat','carrot','potato','tomato','corn','pumpkin','strawberry','sugarcane','banana','pineapple','coconut','coffee','blueberry','cranberry','iceflower','clover']
const cropLabels='小麦 胡萝卜 马铃薯 番茄 玉米 南瓜 草莓 甘蔗 香蕉 菠萝 椰子 咖啡 蓝莓 蔓越莓 冰晶花 三叶草'.split(' ')
export const herds=['chicken','cow','sheep','pig','duck','bee','peacock','buffalo','alpaca','yak','reindeer']
const herdLabels='鸡 奶牛 绵羊 猪 鸭 蜜蜂 孔雀 水牛 羊驼 牦牛 驯鹿'.split(' ')
export const fauna=['sprout-slime','clover-rabbit','honey-bear','emerald-stag','earth-dragon','coconut-crab','mango-parrot','bubble-turtle','coral-phoenix','leviathan','snow-puff','frost-fox','aurora-owl','crystal-wolf','ice-dragon']
const faunaLabels='嫩芽史莱姆 苜蓿兔 蜜熊 翡翠鹿 大地龙 椰子蟹 芒果鹦鹉 泡泡龟 珊瑚凤凰 幼年海兽 雪团 霜狐 极光猫头鹰 水晶狼 冰川龙'.split(' ')
export const homesteadFiles=Object.fromEntries([
 ['shore','../art/estate/2001.webp'],['frost','../art/estate/2002.webp'],
 ...herds.map((k,i)=>[k,'../../nft/Farm/images/'+(5000+i)+'.png']),
 ...fauna.flatMap(k=>['front','side','back'].map(face=>[k+face,'../art/pets/'+k+'/'+face+'.png']))
])
const single=(name,make)=>({name,w:1,d:1,make})
const timber='#714235',cedar='#a2633e',straw='#efb955',frost='#dfedfc',iron='#44516c'
const accents=['#aa493e','#46817a','#455aa7']
const fruits=['#f0c456','#f48527','#ba834a','#df4632','#f4d43d','#f08332','#ed4850','#9dc33d','#f2dc58','#dba03a','#87453c','#af4536','#3c62a1','#c33856','#55cde5','#61bc46']
function stem(i){
 return (b,v,seed)=>{
  const h=(v===0?11:v===1?7:3)+(seed+i)%3
  b(7,7,0,2,2,h,['#618335','#81a64a','#97bf3b'][v])
  for(let j=0;j<(v===2?2:4);j++){
   b(j%2?9:3,j<2?6:8,h-3+Math.floor(j/2),4,3,2,j%2?'#599336':'#8fb944')
  }
  if(v===0)b(5,6,h,6,5,4+i%5,fruits[i])
 }
}
function critter(colour,i){
 return (b,v)=>{
  const fur=[colour,'#b58058','#d3c2ac'][v]
  const h=4+i%4
  for(const x of [4,10])for(const y of [4,10])b(x,y,0,2,2,h,iron)
  b(3,3,h,10,10,7,fur)
  b(9,7,h+3,7,8,7,fur)
  for(const x of [9,14]){
   b(x,10,h+10,2,2,2+i%3,fur)
   b(x,15,h+7,1,1,2,'#241735')
  }
  b(11,14,h+3,4,3,3,'#daa68d')
  b(1,3,h+5,2,3,5,fur)
 }
}
function post(b,v){
 b(6,6,0,4,4,23,timber)
 b(2,2,16,12,12,7,accents[v])
 b(1,1,23,14,14,2,straw)
}
function trough(water){
 return (b,v)=>{
  const wood=[cedar,'#6e4534','#86614b'][v]
  for(const x of [2,26])for(const y of [2,11])b(x,y,0,4,3,7,timber)
  b(1,1,3,30,14,3,wood)
  for(const y of [1,13])b(1,y,5,30,2,5,wood)
  for(const x of [1,29])b(x,2,5,2,12,5,wood)
  b(3,3,6,26,10,2,water?'#58c1d7':straw)
 }
}
function waystone(b,v){
 const hue=['#5bd7ab','#d877f5','#58cbe5'][v]
 b(1,1,0,14,14,3,iron)
 b(2,2,3,12,12,3,'#738398')
 b(4,4,6,8,8,25,iron)
 b(5,5,31,6,6,3,'#738398')
 b(7,7,34,2,2,2,frost)
 for(let i=0;i<7;i++){
  const d=Math.abs(i-3)
  b(4+d,12,17+i,8-2*d,1,1,hue)
  b(12,4+d,17+i,1,8-2*d,1,hue)
 }
 b(7,12,9,2,1,9,hue)
}
function palm(b,v){
 const leaf=['#77aa42','#4a9964','#a2bb35'][v]
 for(let i=0;i<14;i++)b(8+Math.floor(i/2),12,i*4,7,7,4,i%2?timber:cedar)
 for(let x=-17;x<=17;x+=2){
  const z=60-Math.floor(x*x/20)
  b(16+x,11,z,3,8,4,leaf)
  b(13,16+x,z+1,8,3,4,leaf)
  b(16+x,16+x,z,4,4,3,'#367342')
 }
 for(const x of [12,18])b(x,18,51,5,5,6,cedar)
}
function skiff(b,v){
 for(let j=0;j<6;j++)b(8-j,6-Math.floor(j/2),j*2,32+j*2,20+j,2,j%2?timber:cedar)
 b(8,8,12,33,16,1,'#462938')
 for(let i=0;i<3;i++)b(11+i*10,6,13,4,21,2,straw)
 b(23,14,13,3,3,42,timber)
 for(let i=0;i<20;i++)b(26,14,18+Math.floor(i/2),20-i,2,1,accents[v])
 for(let i=0;i<19;i++)b(26,14,28+i,20-i,2,1,i%5===0?accents[v]:frost)
}
function barn(b,v){
 const roof=['#40728a','#ce8239','#a1c4da'][v]
 b(0,0,0,80,64,5,iron)
 b(2,2,5,76,60,40,timber)
 for(let z=7;z<45;z+=5){
  b(2,62,z,76,1,4,cedar)
  b(78,2,z,1,60,4,cedar)
 }
 for(const x of [3,22,56,74])b(x,62,5,4,3,40,timber)
 b(26,63,5,30,2,31,'#6a3032')
 for(let i=0;i<15;i++){
  b(26+i*2,65,7+i*2,2,1,2,straw)
  b(26+i*2,65,35-i*2,2,1,2,straw)
 }
 for(let i=0;i<22;i++){
  b(2*i-4,-3,45+i*2,88-i*4,70,2,i%3===0?iron:roof)
 }
 b(53,8,55,9,10,37,iron)
 b(52,7,92,11,12,3,timber)
}
function spire(b,v,seed){
 const crystal=['#59aecc','#985dcc','#677acc'][v]
 for(let i=0;i<5;i++){
  const n=(seed+5*i)%7
  const x=4+(i*12+n)%17,y=3+(i*7+n)%15,h=29+n*6
  b(x,y,0,11,9,h,crystal)
  for(let j=0;j<4;j++)b(x+j,y+j,h+3*j,11-j*2,9-j*2,3,j<2?'#c493ec':frost)
  b(x+1,y+9,6,2,1,h-8,'#e5d2fa')
 }
}
function reef(b,v){
 const colour=['#72d5ca','#af73da','#80cef0'][v]
 for(const [x,y,h] of [[1,5,10],[5,3,21],[9,8,16]]){
  b(x,y,0,6,6,h,colour)
  b(x+1,y+1,h,4,4,3,frost)
  b(x+2,y+2,h+3,2,2,3,frost)
 }
}
export const homesteadModels={
 cabana:{...buildings.cottage,name:'海风草顶小屋'},lodge:{...buildings.cottage,name:'覆雪木屋'},snowpine:{...nature.pine,name:'积雪云杉'},
 villa:{...buildings.inn,name:'山墙别墅'},treehouse:{...buildings.shop,name:'树屋'},
 barn:{name:'牧场谷仓',w:5,d:4,make:barn,variants:['风车','椰风','雪松']},
 palm:{name:'椰树',w:2,d:2,make:palm},
 skiff:{name:'渡海帆船',w:3,d:2,make:skiff},
 feeder:{name:'自动喂食槽',w:2,d:1,make:trough(false)},
 waterer:{name:'饮水槽',w:2,d:1,make:trough(true)},
 spire:{name:'洞窟晶柱',w:2,d:2,make:spire},
 waystone:single('引路碑',waystone),reef:single('晶簇',reef),
 mailbox:single('农场信箱',post),snowman:single('雪人',post),scarecrow:single('稻草人',post),
 ...Object.fromEntries(crops.map((k,i)=>[k,{...single(cropLabels[i],stem(i)),variants:['成熟','生长','幼苗']}])),
 ...Object.fromEntries([...herds,...fauna].map((k,i)=>[k,single([...herdLabels,...faunaLabels][i],critter(['#eee0ca','#765148','#729e83','#669bc0'][i%4],i))]))
}
