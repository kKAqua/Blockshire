import {kinds} from './estate/geometry.mjs'
import {issue} from './requests.mjs'
import {invalidateListings} from './orders.mjs'
import {isEquippedPet} from './settle.mjs'

export const products = ['egg','milk','wool','truffle','duck-egg','honey','plume','buffalo-milk','alpaca-fleece','yak-milk','antlers']
export const animals = ['chicken','cow','sheep','pig','duck','bee','peacock','buffalo','alpaca','yak','reindeer']
export const tools = ['fertilizer','feed','watering-can','bucket']
export const seeds = kinds.map(k=>'seed-'+k)
export const recipes = [['wheat',2,'feed'],['corn',1,'feed'],['egg',2,'fertilizer'],['milk',1,'fertilizer']]
const groups = [
  [4000,kinds,'小麦 胡萝卜 土豆 番茄 玉米 南瓜 草莓 甘蔗 香蕉 菠萝 椰子 咖啡豆 蓝莓 蔓越莓 冰晶花 四叶草'],
  [6000,products,'鸡蛋 牛奶 羊毛 松露 鸭蛋 蜂蜜 彩羽 水牛奶 羊驼毛 牦牛奶 鹿角'],
  [7000,tools,'肥料 饲料 水壶 水桶'],
  [3000,seeds,''],
  [5000,animals,'鸡 奶牛 绵羊 猪 鸭 蜜蜂 孔雀 水牛 羊驼 牦牛 驯鹿']
]
export const catalog = {}, keyOf = {}
for(const [start,keys,names] of groups) {
  const labels=names.split(' ')
  keys.forEach((k,i)=>{
    const en=({'iceflower':'Ice Flower',sugarcane:'Sugar Cane',coffee:'Coffee Beans',plume:'Peacock Feather'})[k] ||
      k.split('-').map(t=>t[0].toUpperCase()+t.slice(1)).join(' ')
    catalog[k]={id:start+i,en,zh:labels[i]}
    keyOf[start+i]=k
  })
}
export const allItems=Object.keys(catalog)
export const blockAt=(s,now=Date.now())=>900+Math.max(0,Math.floor((now-s.started)/2000))+(s.skip||0)
export function normalizePlayer(s,now=Date.now()){
  if(!Number.isSafeInteger(s.started))s.started=now
  if(!Array.isArray(s.equipped))s.equipped=[4,0,11]
  const slots=s.equipped.filter(i=>Number.isInteger(i)&&i>=0&&i<15&&isEquippedPet(s.equipped,i))
  s.equipped=slots
  if(!isEquippedPet(slots,s.pet))s.pet=slots[0]??-1
  s.claimed??=Object.fromEntries(tools.slice(2).filter(k=>s.bag[k]>0).map(k=>[k,true]))
  if(!s.tavern){
    // A local round already in progress. These are fixture IssuedBy totals across
    // all producers, not this player's possessions or live wallet balances.
    const history=[[260,175,83,72,59,35,24,109,84,37,8,16,36,28,19,23],
      [143,77,92,38,80,15,33,14,18,9,6],[47,89,9,10],
      [133,109,71,58,42,31,19,37,32,25,6,10,23,21,16,19],
      [39,23,21,16,11,7,6,12,6,4,2]]
    groups.forEach(([start],g)=>history[g].forEach((n,i)=>issue(s,start+i,n,0)))
  }
  s.shop??={stock:{},reserve:40000}
  for(const k of [...kinds,...products]){
    s.shop.stock[k]??=([10,14,15].includes(kinds.indexOf(k))||products.indexOf(k)>7)?4:10
  }
}
export function spend(s,k,n){
  if(!catalog[k]||!Number.isSafeInteger(n)||n<1||!(s.bag[k]>=n))throw Error('inventory')
  s.bag[k]-=n
  invalidateListings(s,k)
}
export function produce(s,k,n,block){
  issue(s,catalog[k].id,n,block)
  s.bag[k]=(s.bag[k]||0)+n
}
export function craft(s,i,block){
  const recipe=recipes[i]
  if(!recipe)return false
  const [k,n,out]=recipe
  if(!(s.bag[k]>=n))return false
  spend(s,k,n)
  produce(s,out,1,block)
  return true
}
export function claim(s,k,block){
  if(!tools.slice(2).includes(k)||s.claimed[k])return false
  s.claimed[k]=true
  produce(s,k,1,block)
  return true
}
// Configuration of the local shop example. The real client reads OfficialStore.quote.
const rates={
  3:[[5,10,20,40,100,200,400,8,12,24,40,60,12,24,40,40]],
  4:[[7,7,25,25,141,141,141,7,7,25,141,141,25,25,25,25],[2,5,8,14,35,120,100,3,5,9,14,20,5,9,14,14]],
  6:[[7,25,7,25,7,141,25,25,25,141,141],[3,18,5,14,4,105,18,16,13,45,60]]
}
export function quote(s,k,sell,now=Date.now()){
  const id=catalog[k]?.id, group=Math.floor(id/1000)
  const rate=rates[group]?.[sell?1:0]?.[id%1000]
  if(!rate)throw Error('unsupported item')
  const store=s.shop, utc=Math.floor(now/86400000)
  if(store.utc!==utc)Object.assign(store,{utc,usage:{},category:{}})
  const used=store.usage[k]||0
  const max=sell?Math.min(s.bag[k]||0,100-used,Math.floor(5000/rate)-used,
    Math.floor((20000-(store.category[group]||0))/rate),Math.floor(store.reserve/rate)):
    Math.min(Math.floor(Math.round(s.coins*100)/(100*rate)),group===3?Infinity:store.stock[k])
  return {rate,max:Math.max(0,max),group}
}
export function exchange(s,k,sell,n,block,now=Date.now()){
  const {rate,max,group}=quote(s,k,sell,now)
  if(!Number.isSafeInteger(n)||n<1||n>max)return false
  const change=rate*n*(sell?1:-1),store=s.shop
  if(sell){
    spend(s,k,n)
    store.usage[k]=(store.usage[k]||0)+n
    store.category[group]=(store.category[group]||0)+change
  }else if(group===3)produce(s,k,n,block)
  else {
    store.stock[k]-=n
    s.bag[k]=(s.bag[k]||0)+n
  }
  if(group!==3)store.reserve-=change
  s.coins=(Math.round(s.coins*100)+change*100)/100
  return change
}
