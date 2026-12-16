import {actors,kinds} from './estate/geometry.mjs'
import {drawProduce} from './estate/field.mjs'
import {paintLocals} from './crowd.mjs'
import {npc} from './npc.mjs'
import {marketView,marketAction} from './orders.mjs'
import {isEquippedPet} from './settle.mjs'
import {board,deliver} from './requests.mjs'
import {catalog,allItems,products,seeds,recipes,normalizePlayer,blockAt,keyOf,quote,exchange,spend,claim,craft} from './goods.mjs'
import {createWalk} from './walk.mjs'

const $=s=>document.querySelector(s), ui=$('#hud'), panel=$('dialog'), scene=$('#world')
const key='bs.plaza1'
const def=()=>({
  lang:navigator.language.startsWith('zh')?'zh':'en',hero:9,pet:4,equipped:[4,0,11],
  region:0,house:1,night:false,coins:320,
  bag:{wheat:4,corn:1,egg:2,milk:1,carrot:2,strawberry:1,fertilizer:1},
  started:Date.now(),skip:0,tavern:null,market:null,shop:null,claimed:null
})
let state=def()
function restore(){
  try{
    let data=JSON.parse(sessionStorage.getItem(key))
    Object.assign(state,def(),data?.bag?data:{})
  }catch{}
  for(const [prop,limit] of [['region',3],['house',3],['hero',13]]){
    if(!Number.isInteger(state[prop])||state[prop]<0||state[prop]>=limit)state[prop]=def()[prop]
  }
  normalizePlayer(state)
}
restore()
const save=()=>{try{sessionStorage.setItem(key,JSON.stringify(state))}catch{}}
const L=(en,zh)=>state.lang==='zh'?zh:en
const pets='clover-rabbit sprout-slime honey-bear emerald-stag earth-dragon mango-parrot coconut-crab bubble-turtle coral-phoenix leviathan snow-puff frost-fox crystal-wolf aurora-owl ice-dragon'.split(' ')
const petZH='四叶兔 萌芽史莱姆 蜂蜜熊 翠林鹿 大地幼龙 芒果鹦鹉 椰子蟹 泡泡龟 珊瑚凰 海兽幼崽 小雪球 霜狐 水晶狼 极光鸮 冰川幼龙'.split(' ')
const lower=actors.map(a=>a.toLowerCase())
const props={inn:['The Blue Lantern','蓝灯酒馆','icons/cottage-key'],seeds:['Harvest Stall','果蔬摊','crops/wheat'],trade:['Player Market','玩家市场','icons/market'],forge:['Workshop','加工铺','tools/bucket'],camp:['Caravan Camp','商队营地','icons/chest'],home:['Homestead','返回家园','icons/cottage']}
const places=Object.keys(props)
const label=id=>L(...props[id])
const image=(path,cls='')=>'<img class="'+cls+'" alt="" src="./art/'+path+'.png">'
const icon=k=>image('items/'+k)
const face=i=>image('characters/'+lower[i]+'/front')
const petFace=i=>pets[i]?image('pets/'+pets[i]+'/front'):icon('icons/dragon-egg')
const money=val=>'<span class="money">'+icon('icons/seed-coin')+val+' <small>SEED</small></span>'
const cap=s=>s.split('-').map(a=>a[0].toUpperCase()+a.slice(1)).join(' ')
const qty=k=>Number.isSafeInteger(state.bag[k])&&state.bag[k]>0?state.bag[k]:0
function itemName(k){
  if(k.startsWith('seed-'))return itemName(k.slice(5))+L(' Seeds','种子')
  const g=catalog[k]
  return g?L(g.en,g.zh):L('Item','道具')
}
function item(k){
  const id=catalog[k]?.id
  if(kinds.includes(k))return '<canvas width="16" height="16" data-crop="'+k+'"></canvas>'
  if(id>=7000)return icon('tools/'+k)
  return image('nft/items/'+id)
}
const svg=paths=>'<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">'+paths.map(([d,fill='#ffdf99'])=>'<path d="'+d+'" fill="'+fill+'"/>').join('')+'</svg>'
const glyph={
 day:svg([['M7 0h2v3H7zM7 13h2v3H7zM0 7h3v2H0zM13 7h3v2h-3zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM6 4h4v1h1v1h1v4h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1z','#ffbd41'],['M6 5h4v1h1v2H9v2H6V9H5V6h1z','#fff48a']]),
 night:svg([['M6 1h4v1H8v1H7v2H6v3h1v2h2v1h4v-1h2v1h-1v2h-2v1h-2v1H6v-1H4v-1H3v-1H2v-2H1V6h1V4h1V3h1V2h2z','#ffda82'],['M12 1h1v2h2v1h-2v2h-1V4h-2V3h2z','#fffad9']]),
 eye:svg([['M4 3h8v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1v1H4v-1H3v-1H2v-1H1V9H0V7h1V6h1V5h1V4h1z'],['M6 5h4v1h1v4h-1v1H6v-1H5V6h1z','#4c2c36'],['M7 6h2v2H7z']]),
 help:svg([['M4 1h7v1h2v2h1v3h-1v1h-2v1H9v2H6V8h1V7h2V6h1V4H5v2H2V3h2zM6 13h3v3H6z']]),
 close:svg([['M2 2h3v2h2v2h2V4h2V2h3v3h-2v2h-2v2h2v2h2v3h-3v-2H9v-2H7v2H5v2H2v-3h2V9h2V7H4V5H2z','#fff5ca']]),
 audio:svg([['M5 3h3V2h4V1h3v11h-1v1h-3v-1h-1v-2h1V9h2V5H9v1H7v8H6v1H2v-1H1v-3h1v-1h3z']]),
 mute:svg([['M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1z'],['M10 6h2v1h1V6h2v2h-1v1h1v2h-2v-1h-1v1h-2V9h1V8h-1z','#f29479']])
}
let sound=false,audio,loop=0,step=0
function note(pitch,len=.14,loud=.04,delay=0){
  if(!sound||!audio)return
  const t=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain()
  osc.type='triangle';osc.frequency.value=440*Math.pow(2,(pitch-69)/12)
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(loud,t+.018)
  gain.gain.exponentialRampToValueAtTime(.0001,t+len)
  osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+len+.02)
}
function toggleMusic(){
  if(sound){sound=false;clearInterval(loop);audio.suspend();hud();return}
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)()
    audio.resume();sound=true
    const arp=[62,69,74,76,78,76,74,69,59,66,71,74,78,0,76,74,55,62,67,71,74,71,69,67,57,64,69,73,76,0,69,0]
    function tick(){
      if(document.hidden)return
      const j=step++%arp.length
      if(j%8===0)note(arp[j]-12,2.6,.053)
      if(arp[j])note(arp[j],j%4===0?1.63:.93,.035+.008*Math.sin(j*4))
    }
    tick();loop=setInterval(tick,330);hud()
  }catch{sound=false;notice(L('Audio is unavailable.','当前设备不支持音频。'))}
}
function control(cmd,txt,img,hot=''){
  return '<button class="slot tip" data-do="'+cmd+'" aria-label="'+txt+'">'+img+(hot?'<small>'+hot+'</small>':'')+'</button>'
}
const title=()=>L('River Market','河畔集市')
const tip=(id)=>id==='river'?L('Sunshore crossing','海岸渡口'):label(id)
let current='',timer,flash,game,tool='',home,selected='',amount=1,confirmRequest=null
function hud(){
  document.documentElement.lang=state.lang
  scene.ariaLabel=L("River Market. Click a shop or tap the road to walk. Press M for the map.","河畔集市。点击商店或地面行走，按 M 查看地图。")
  $('#profile').innerHTML='<span class="face">'+face(state.hero)+'</span><span><strong>'+actors[state.hero]+'</strong>'+money(state.coins)+'</span>'
  $('#profile').title=L('Choose character','切换角色')
  $('#place').innerHTML=image('plaza/brand')+title()
  $('#place').title=L('Market map','集市地图')
  $('#options').innerHTML=control('night',state.night?L('Sunrise','切到白天'):L('Nightfall','切到夜晚'),state.night?glyph.night:glyph.day)+control('sound',sound?L('Mute','静音'):L('Music','音乐'),sound?glyph.audio:glyph.mute)+control('help',L('Guide · 中文','操作指南 · EN'),glyph.help)
  $('#dock').innerHTML=control('map',L('Market map','集市地图'),icon('icons/map'),'M')+control('bag',L('Backpack','背包'),icon('icons/backpack'),'B')+control('pets',L('Companions','随行宠物'),petFace(state.pet),'P')+control('home',L('Visit farm','回到农场'),icon('icons/cottage'),'F')
  for(const id of ['hide','reveal','close']){
    const b=$('#'+id);b.innerHTML=id==='close'?glyph.close:glyph.eye
    b.ariaLabel=id==='hide'?L('Hide controls (H)','隐藏界面 (H)'):id==='close'?L('Close','关闭'):L('Show controls (H)','恢复界面 (H)')
    b.title=b.ariaLabel
  }
  save()
}
function notice(text){
  if(panel.open){const node=$('#status');node.textContent=text;node.hidden=false;clearTimeout(flash);flash=setTimeout(()=>node.hidden=true,2300);return}
  const el=$('#toast');el.textContent=text;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,2100)
}
const button=(cmd,txt,gold=false,disabled=false)=>'<button data-do="'+cmd+'" class="link'+(gold?' gold':'')+'"'+(disabled?' disabled':'')+'>'+txt+'</button>'
const tile=(cmd,art,txt,sel=false)=>'<button class="tile" data-do="'+cmd+'" aria-pressed="'+sel+'">'+art+'<strong>'+txt+'</strong></button>'
const row=(art,txt,detail,action)=>'<div class="merchant">'+art+'<div class="entry"><b>'+txt+'</b><small>'+detail+'</small></div>'+action+'</div>'
const purse=()=>'<div class="line">'+money(state.coins)+'<span class="sub">'+L('Preview balance','试玩余额')+'</span></div>'
const back=()=>'<div class="buttons">'+button('map',L('Market map','集市地图'))+'</div>'
const empty=()=>'<p class="sub">'+L('Visit your farm to gather produce.','先回农场收获一些作物。')+'</p>'
const block=()=>blockAt(state)
const ctx=()=>({state,L,item,itemName,qty,items:allItems,button,row,block:block(),wanted:new Set(board(state,block()).requests.filter(r=>r&&!r.done).map(r=>keyOf[r.id])),spend:(k,n)=>spend(state,k,n)})
function greet(id){
  const n=npc[id]
  return '<div class="resident">'+face(n.actor)+'<div><b>'+n.name+'</b><p>'+L(n.en,n.zh)+'</p></div></div>'
}
function counter(id){
  const inn=id==='inn'
  const tabs=inn?[['requests',L('Requests','每日委托')],['buy',L('Buy produce','买畜产品')],['sell',L('Sell produce','卖畜产品')]]:
    [['buy',L('Buy crops','买作物')],['sell',L('Sell crops','卖作物')],['seed',L('Buy seeds','买种子')]]
  if(!tabs.some(([k])=>k===tool))tool=tabs[0][0]
  let out=purse()+'<div class="choices shop-tabs">'+tabs.map(([k,t])=>button('tab:'+k,t,tool===k)).join('')+'</div>'
  if(tool==='requests')return out+requestsView()
  const selling=tool==='sell', planting=tool==='seed'
  const list=inn?products:planting?seeds:kinds
  out+='<div class="line desk-label"><h2>'+(planting?L('Seed shop','种子商店'):selling?L('Official buyback','官方回收'):L('Official store','官方商城'))+'</h2><small class="sub">'+
    (selling?L('In bag · sell price','持有量 · 回收单价'):planting?L('In bag · seed price','持有量 · 种子单价'):L('Stock · buy price','库存 · 购买单价'))+'</small></div>'
  if(!list.includes(selected))selected=''
  if(selected){
    const k=selected,{rate,max}=quote(state,k,selling)
    amount=Math.min(Math.max(1,amount),Math.max(1,max))
    out+='<div class="receipt">'+row(item(k),itemName(k),L('In bag ','持有 ')+qty(k)+' · '+rate+' SEED '+L('each','/ 件'),button('clear',L('Back','返回')))+
      '<div class="stepper">'+button('less','−',false,amount<=1)+'<b>× '+amount+'</b>'+button('more','+',false,amount>=max)+button('max',L('Max','最大'),false,!max)+
      button('exchange',(selling?L('Sell +','卖出 +'):L('Buy −','买入 −'))+(rate*amount)+' SEED',true,!max)+'</div>'+
      (max?'':'<p class="sub">'+(selling?L('Nothing to sell or buyback limit reached.','没有可回收物品或今日额度已用完。'):L('Insufficient SEED or stock.','余额或库存不足。'))+'</p>')+'</div>'
  }
  out+='<div class="grid goods">'+list.map(k=>{
    const {rate,max}=quote(state,k,selling),n=selling||planting?qty(k):state.shop.stock[k]
    return '<button class="tile" aria-pressed="'+(selected===k)+'" data-do="select:'+k+'" '+(!max?'disabled':'')+'>'+item(k)+'<strong>'+itemName(k)+'</strong><small>'+
     (selling?'+':'')+rate+' SEED</small><span class="count">×'+n+'</span></button>'
  }).join('')+'</div>'
  if(planting)out+='<p class="sub note-gap">'+L('Your farm climate determines which seeds you can plant.','可种植的品种取决于农场气候。')+'</p>'
  if(selling)out+='<p class="sub note-gap">'+L('Sold goods are destroyed. The store pays from its reserve.','官方回收会销毁物品，款项从回收池支付。')+'</p>'
  return out
}
function requestsView(){
  const height=block(),{day,refreshBlock,requests}=board(state,height)
  const remaining=refreshBlock-height
  let out='<div class="line desk-label"><h2>'+L('Day ','第 ')+(day+1)+L(' · ',' 天 · ')+requests.filter(r=>r?.done).length+' / 3</h2>'+
    '<small class="sub" id="remaining" data-refresh="'+refreshBlock+'">'+refreshText(remaining)+'</small></div>'
  if(confirmRequest&&confirmRequest.day!==day)confirmRequest=null
  if(confirmRequest){
    const {slot}=confirmRequest,req=requests[slot],k=keyOf[req.id]
    const warning=(req.id===7002||req.id===7003)?L(' This tool can only be claimed free once.',' 这件工具只能免费领一次。'):''
    return out+'<div class="receipt">'+row(item(k),itemName(k)+' ×'+req.units,'+'+req.reward.toFixed(2)+' SEED','')+
      '<p>'+L('These items will be burned. Any open listing for the same item will close.','提交后会销毁这些物品，同款挂单随即失效。')+warning+'</p>'+
      '<div class="buttons end">'+button('clear',L('Cancel','取消'))+button('deliver:'+day+':'+slot,L('Confirm delivery','确认交付'),true)+'</div></div>'
  }
  out+='<div class="tickets">'+requests.map((r,slot)=>{
    if(!r)return '<p class="sub">'+L('Waiting for a first mint.','等待新的物品首次铸造。')+'</p>'
    const k=keyOf[r.id],own=qty(k)
    const source=r.id>=7000?L('Workshop','加工铺'):r.id>=6000?L('Tavern counter','酒馆柜台'):r.id>=5000?L('Player Market','玩家市场'):L('Harvest Stall','果蔬摊')
    const desc=(r.id>=7000?'Items':'Farm')+' #'+r.id+' · '+L('Have ','持有 ')+own+'/'+r.units+(!r.done&&own<r.units?'<br>'+L('Try ','可前往 ')+source:'')
    return '<div class="merchant request'+(r.done?' complete':'')+'">'+item(k)+'<div class="entry"><b>'+itemName(k)+' ×'+r.units+'</b><small>'+desc+'</small>'+
      '<small class="mint">+'+r.reward.toFixed(2)+' SEED</small></div>'+
      button('review:'+day+':'+slot,r.done?L('Done','已交付'):own<r.units?L('Need ','还缺 ')+(r.units-own):L('Deliver','交付'),!r.done&&own>=r.units,r.done||own<r.units)+'</div>'
  }).join('')+'</div>'
  out+='<details class="prices"><summary>'+L('Where do rewards come from?','如何定价和发放？')+'</summary><p>'+
    L('One reward per full delivery, minted directly in SEED. At dawn, three distinct designs are picked from the Farm and Items mint history.','每单完整交付一次，直接铸造对应的 SEED。每天从 Farm 和 Items 的已铸造记录中抽取三个不同的编号。')+'</p>'+
    requests.filter(Boolean).map(r=>'<p>#'+r.id+' · '+L('issued ','累计铸造 ')+r.issued+' · '+r.base+' × '+r.rarity+' + '+(r.reward-r.base*r.rarity).toFixed(2)+' = '+r.reward.toFixed(2)+'</p>').join('')+
    '<p>'+L('Difficulty × rarity + a block-based bonus. This tab uses a simulated block every 2 seconds. Next refresh at ','难度基数 × 稀有倍数 + 区块浮动值。试玩每 2 秒模拟一个区块，下次刷新在 ')+ '#'+refreshBlock+'</p></details>'
  return out
}
function refreshText(n){
  const seconds=Math.max(0,n*2)
  return L('Refresh in ','刷新倒计时 ')+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
function open(id,keep=false){
  const host=$('#body'),y=keep?panel.scrollTop:0
  if(!keep)game?.stop()
  let h='',content=''
  if(id==='river'){id='home';home={house:state.house,region:1}}
  if(current!==id){tool='';selected='';amount=1;confirmRequest=null}
  current=id
  if(id==='map'){
    h=title()
    content='<div id="mini"><img src="./art/plaza/plaza.png" alt="">'+places.map((p,j)=>{
      const [x,y]=[[21,34],[17,76],[66,54],[74,24],[80,82],[52,26]][j]
      return '<button data-do="go:'+p+'" aria-label="'+label(p)+'" style="left:'+x+'%;top:'+y+'%">'+(j+1)+'</button>'
    }).join('')+'<i style="left:'+game.player.x/16.72+'%;top:'+game.player.y/9.41+'%"></i></div><div class="places">'+places.map((p,i)=>'<button data-do="go:'+p+'">'+icon(props[p][2])+(i+1)+' · '+label(p)+'</button>').join('')+'</div>'
  }else if(id==='hero'){
    h=L('Genesis characters','创世角色')
    content='<div class="grid choiceset">'+actors.map((v,i)=>tile('pick:'+i,face(i),v,state.hero===i)).join('')+'</div>'+
      '<div class="buttons"><a class="link" href="./draw.html">'+L('Genesis packs','体验创世抽卡')+'</a></div>'
  }else if(id==='camp'){
    h=label(id)
    content='<h2>'+L('Equipped pets','已装配的宠物')+' · '+state.equipped.length+' / 3</h2>'
    content+=state.equipped.length?'<div class="grid trio companions">'+state.equipped.map(i=>tile('pet:'+i,petFace(i),L(cap(pets[i]),petZH[i])+'<small>'+
      (state.pet===i?L('Following','跟随中'):L('Follow me','切换跟随'))+'</small>',state.pet===i)).join('')+'</div>':
      '<p>'+L('Equip a pet before choosing a companion.','请先装配宠物，再来选择随行伙伴。')+'</p>'
    content+='<p class="sub note-gap">'+L('Only equipped pets can follow. Switching keeps all bonuses.','仅已装配的宠物可跟随。切换随行伙伴不会改变加成。')+'</p>'
  }else if(id==='bag'){
    h=L('Backpack','背包')
    const stuff=allItems.filter(qty)
    content=purse()+'<h2>'+L('Inventory','持有物品')+'</h2>'+(stuff.length?'<div class="grid">'+stuff.map(k=>'<div class="tile">'+item(k)+'<span class="count">×'+qty(k)+'</span><strong>'+itemName(k)+'</strong></div>').join('')+'</div>':empty())+back()
  }else if(id==='seeds'||id==='inn'){
    h=label(id);content=counter(id)
  }else if(id==='trade'){
    h=label(id);content=purse()+marketView(ctx())
  }else if(id==='forge'){
    h=label(id);content='<h2>'+L('Craft supplies','合成物资')+'</h2>'
    content+=recipes.map(([mat,n,out],i)=>row(item(out),itemName(out),itemName(mat)+' ×'+n+' · '+L('Have ','持有 ')+qty(mat),button('make:'+i,L('Craft','合成'),true,qty(mat)<n))).join('')
    content+='<h2>'+L('Reusable tools','可重复使用的工具')+'</h2>'
    content+=['watering-can','bucket'].map(k=>row(item(k),itemName(k),k==='bucket'?L('One trough · 20% well water','补满 1 个水槽 · 20% 井水'):L('Three plots · 10% well water','浇 3 格地 · 10% 井水'),button('take:'+k,state.claimed[k]?L('Claimed','已领取'):L('Claim','免费领'),false,!!state.claimed[k]))).join('')
  }else if(id==='home'){
    h=L('Visit your homestead','前往家园')
    home??={region:state.region,house:state.house}
    for(const [type,base,set,name] of [['region',2000,regionNames(),L('Farm','农场')],['house',1000,L(['Cottage','Manor','Treehouse'],['小木屋','洋房','神秘树屋']),L('House','房屋')]]){
      content+='<h2>'+name+'</h2><div class="grid home">'+set.map((v,i)=>tile(type+':'+i,'<img src="./art/estate/'+(base+i)+'.webp" alt="">',v,home[type]===i)).join('')+'</div>'
    }
    content+='<div class="buttons end">'+button('visit:ranch',L('Visit ranch','去牧场'))+button('visit:farm',L('Visit farm','去农场'),true)+'</div>'
  }else if(id==='help'){
    h='BlockShire'
    content='<p>'+L('Walk through River Market. Tap any stall or building to visit it.','点击地面行走，点摊位或建筑，角色会走过去与店主互动。')+'</p><dl>'+[
      [L('Walk','移动'),L('WASD, arrows or drag','WASD、方向键或拖动')],['E / Shift',L('Interact / run','互动 / 加速跑')],['M / B',L('Map / backpack','地图 / 背包')],['P / F',L('Camp / homestead','前往营地 / 家园')],['H / Esc',L('Hide controls / back','隐藏界面 / 返回')],['N',L('Light only','只切换光照')],[L('Scroll / 0','滚轮 / 0'),L('Zoom / reset view','缩放 / 还原视野')]
    ].map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')+'</dl><p class="sub">'+L('QA-002 art preview. Purchases and rewards are simulated in this tab. Use the market cart on your farm to return.','QA-002 美术试玩。买卖和奖励均为本标签页内的模拟数据。在农场点击条纹小摊即可回来。')+'</p><div class="buttons">'+button('lang',L('中文','English'))+button('advance',L('Next demo day','试玩快进一天'))+button('reset',L('Reset preview','重置试玩'))+button('close',L('Resume','继续'),true)+'</div>'
  }else if(id==='reset'){
    h=L('Reset preview?','重置本轮试玩？');content='<p>'+L('Reset the bag, plots, coins and selections in this tab.','这会重置当前标签页内的背包、田地、余额和角色选择。')+'</p><div class="buttons end">'+button('help',L('Cancel','取消'))+button('confirm',L('Reset','重置'),true)+'</div>'
  }else return
  $('#label').textContent=h
  host.innerHTML=(npc[id]?greet(id):'')+content
  for(const c of host.querySelectorAll('[data-crop]'))drawProduce(c.getContext('2d'),8,8,c.dataset.crop)
  if(!panel.open)panel.showModal()
  panel.scrollTop=y
  $('#status').hidden=true
  $('#hint').hidden=true
}
const regionNames=()=>L(['Emerald Plains','Sunshore Coast','Frostpeak Highlands'],['翠绿平原','阳光海岸','霜雪高地'])
function close(){
  if(panel.open)panel.close()
  current='';home=null;tool='buy';scene.focus({preventScroll:true})
}
function refresh(message,top=false,sound=true){
  hud();open(current,!top);save()
  if(message)notice(message)
  if(sound){note(79,.23,.05);note(83,.33,.04,.08)}
}
function act(str){
  const [op,arg]=str.split(':'),i=Number(arg)
  if(op==='close')return close()
  if(op==='hide'){ui.hidden=!ui.hidden;$('#reveal').hidden=!ui.hidden;$('#hint').hidden=true;return}
  if(op==='night'){state.night=!state.night;hud();if(panel.open)close();return}
  if(op==='sound'){toggleMusic();if(panel.open)open(current,true);return}
  if(op==='lang'){state.lang=state.lang==='en'?'zh':'en';hud();open('help');return}
  if(op==='confirm'){
    const lang=state.lang
    Object.assign(state,def(),{lang})
    try{sessionStorage.removeItem('bs.beds1')}catch{}save();location.reload();return
  }
  if(op==='advance'){
    state.skip+=900
    close();hud();open('inn');notice(L('Advanced 900 simulated blocks.','试玩已推进 900 个区块。'));return
  }
  if(op==='go'){close();game.go(arg);return}
  if(op==='pets'){close();game.go('camp');return}
  if(op==='pick'||op==='pet'){
    if(op==='pet'&&(current!=='camp'||!isEquippedPet(state.equipped,i)))return
    if(op==='pick'&&!actors[i])return
    state[op==='pick'?'hero':'pet']=i;hud();close();game.swap();note(76)
    if(op==='pet')notice(L(cap(pets[i])+' is following you.',petZH[i]+' 开始跟随你了。'))
    return
  }
  if(op==='region'||op==='house'){home[op]=i;open('home',true);return}
  if(op==='visit'){
    Object.assign(state,home);save()
    const q=new URLSearchParams({farm:2000+state.region,house:1000+state.house,character:state.hero})
    if(arg==='ranch')q.set('view','ranch')
    location.assign('./farm.html?'+q);return
  }
  if(op==='market'&&current==='trade'){
    const r=marketAction(ctx(),str.slice(7))
    return refresh(r.message,r.top,!!r.message)
  }
  if(op==='tab'){tool=arg;selected='';confirmRequest=null;return open(current)}
  if(op==='clear'){selected='';confirmRequest=null;return open(current)}
  if(op==='select'){selected=arg;amount=1;return open(current)}
  if(selected&&['less','more','max','exchange'].includes(op)){
    const selling=tool==='sell'
    if(op!=='exchange'){
      amount=op==='max'?quote(state,selected,selling).max:amount+(op==='less'?-1:1)
      return open(current,true)
    }
    const delta=exchange(state,selected,selling,amount,block())
    if(delta===false)return refresh(L('Check the stock and balance.','请检查库存、余额与回收限额。'),false,false)
    const text=itemName(selected)+' ×'+amount+' · '+(delta>0?'+':'')+delta+' SEED'
    selected='';return refresh(text,true)
  }
  if((op==='deliver'||op==='review')&&current==='inn'){
    const slot=Number(str.split(':')[2]), height=block(), b=board(state,height)
    if(i!==b.day||!b.requests[slot]||b.requests[slot].done)return refresh(L('Board updated.','委托已刷新。'),true,false)
    if(op==='review'){confirmRequest={day:i,slot};return open(current)}
    if(confirmRequest?.slot!==slot||confirmRequest.day!==i)return
    confirmRequest=null
    try{
      const r=deliver(state,height,i,slot,id=>qty(keyOf[id]),(id,n)=>spend(state,keyOf[id],n))
      return refresh(L('Delivered · Minted +','交付成功 · 铸造 +')+r.reward.toFixed(2)+' SEED',true)
    }catch{return refresh(L('Check the day and inventory.','请检查日期和持有数量。'),true,false)}
  }
  if(op==='make'&&craft(state,i,block()))return refresh('+1 '+itemName(recipes[i][2]))
  if(op==='take'&&claim(state,arg,block()))return refresh('+1 '+itemName(arg))
  note(72)
  open(op)
}
setInterval(()=>{
  const el=$('#remaining')
  if(!panel.open||!el)return
  const n=Number(el.dataset.refresh)-block()
  if(n<=0){confirmRequest=null;return refresh(L('New daily requests.','今日委托已刷新。'),true,false)}
  el.textContent=refreshText(n)
},1000)
document.addEventListener('click',e=>{
  let b=e.target.closest('[data-do]')
  if(b&&!b.disabled)act(b.dataset.do)
  else if(e.target===panel){
    const r=panel.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
  }
})
panel.addEventListener('cancel',e=>{e.preventDefault();close()})
addEventListener('keydown',e=>{
  if(!game||panel.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  const op={KeyH:'hide',KeyF:'home',KeyM:'map',KeyP:'pets',KeyB:'bag',Slash:'help',KeyN:'night'}[e.code]
  if(op){e.preventDefault();act(op)}
  if(e.code==='Escape'){game.stop();if(ui.hidden)act('hide')}
})
addEventListener('pageshow',e=>{if(e.persisted){restore();close();hud();game?.swap()}})
try{
  game=await createWalk({scene,state,actors:lower,pets,paintLocals,tip,open,note,ui,panel,L})
  hud();$('#loader').hidden=true;ui.hidden=false
}catch(e){console.error(e);$('#loader').innerHTML=button('reload',L('Try again','重试'));$('#loader button').onclick=()=>location.reload()}
