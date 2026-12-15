import {formatUnits} from '../public/ethers.min.js'
import {explorer} from './chain.mjs'
import {labels} from './progress.mjs'
import {selectDraw,packState,collectionsComplete} from './draw-state.mjs'

export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export const short=s=>s.slice(0,6)+'…'+s.slice(-4)
export const money=(v,d=18)=>formatUnits(v,d).replace(/\.0$/,'')
export const link=(kind,id,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+explorer+'/'+kind+'/'+encodeURIComponent(id)+'">'+esc(text??short(id))+' ↗</a>'
export const icon=(id,cls='icon')=>'<img class="'+cls+'" src="./art/items/'+(id.includes('/')?id:'icons/'+id)+'.png" alt="">'
export const line=(label,value)=>'<div class="line"><span>'+label+'</span><strong>'+value+'</strong></div>'
export const go=(label,tab,cls='')=>'<button class="'+cls+'" data-tab="'+tab+'">'+label+'</button>'
export const gasGuide='<a href="https://docs.base.org/get-started/get-funds" target="_blank" rel="noopener noreferrer">领取 Base Sepolia 测试 ETH ↗</a>'
export const navs={join:['激活席位','cottage-key'],draw:['创世抽卡','chest'],gear:['我的装配','backpack'],farm:['农场','crops/wheat'],ranch:['牧场','produce/egg'],scout:['秘境','dragon-egg'],market:['集市','market']}
const kinds=['character','house','farm']
const backIcons=['chest','cottage','map']
const stateNames={requestDraw:'等待抽取',pending:'等待回调',queue:'等待前序角色',settleCharacters:'等待结算',deliver:'可重送结果',claim:'可领取',owned:'已持有',moved:'已领取 · 已转出'}
const races='人类 森灵 龙裔 月兔 星翼 夜魅 岩灵 海妖 兽人 花精 机巧 雪灵 虚空'.split(' ')
export const regionNames={farm:['翠绿平原','阳光海岸','霜雪高地'],ranch:['风车牧场','椰风牧场','雪松牧场'],scout:['萤火古林','落潮秘窟','极光遗迹']}
export const crew=art=>'<div class="crew">'+[4,1,0,7,11].map(i=>'<img src="'+art.get('character.'+i+'.front').url+'" alt="">').join('')+'</div>'
const asset=(art,i,id)=>art.nft(kinds[i],id)
const pict=a=>'<img src="'+a.image.url+'" alt="'+esc(a.nameZh)+'">'
export function admissionView(ctx,d,ui){
  const {token,seats,price,version,balance,allowance,grant,next}=d
  const {addresses:a}=ctx
  const step=['faucet','approve','activate'].indexOf(next)
  const arr=['领取 '+token,'授权 1 '+token,'激活创世席位']
  let act=''
  if(next==='faucet')act=ui.action(arr[0],token,'faucet',[],{detail:'从本轮水龙头领取测试币，每个账户每种币只能领取一次。只需支付测试网 Gas。'})
  if(next==='approve')act=ui.action(arr[1],token,'approve',[a.Genesis,price],{detail:'仅允许 Genesis 使用 1 '+token+'。授权后还需单独确认激活。'})
  if(next==='activate')act=ui.action(arr[2],'Genesis','activate',[a[token],price,version],{detail:'支付 1 '+token+'，永久占用本轮 13 个席位中的 1 个，获得 '+money(grant)+' SEED 和三次抽卡资格。'})
  const error={full:'本轮席位已满。请使用已激活的钱包。',closed:'当前币种未开放或价格有变，请切换测试币。',short:'本账户已领过该币，余额不足。请换另一种测试币。'}[next]
  return '<div class="stack">'+line('剩余创世席位',seats+' / 13')+
    '<p>选择一种测试币入场。成功激活后获得 <b>'+money(grant)+' SEED</b>，再抽取角色、小屋和农场。</p>'+
    '<div class="pair">'+['MockUSDC','MockUSDT'].map(t=>ui.choose(t,'token',t,t===token)).join('')+'</div>'+
    '<div class="box stack">'+line('入场报价 · v'+version,money(price,6)+' '+token)+line('钱包余额 / 已授权',money(balance,6)+' / '+money(allowance,6))+
    line('测试币合约',link('address',a[token]))+'</div>'+
    (error?'<div class="note">'+error+'</div>':'<div class="steps">'+arr.map((label,i)=>'<div class="step '+(i===step?'current':i<step?'done':'')+'"><i>'+(i<step?'✓':i+1)+'</i>'+label+'</div>').join('')+'</div>'+act)+
    '<small>仅使用本轮测试币。激活会占用一个席位，每一步都需要你在钱包确认。</small>'+
    (allowance?ui.action('清除 '+token+' 授权',token,'approve',[a.Genesis,0n],{className:'secondary',detail:'撤销入场授权。'}):'')+'</div>'
}
// In QA-002 only the pack viewer resolves artwork, after a confirmed mint.
function mintDrawView(ctx,{draws,budget},ui){
  const {chosen}=selectDraw(draws,ui.get('draw'),ctx)
  const {i,key,local}=chosen
  const names=['Characters','Cottages','Farms']
  const labels={requestDraw:'Available',pending:'Pending',queue:'In queue',settleCharacters:'Ready to settle',
    deliver:'Ready to deliver',claim:'Ready to mint',owned:'Minted',moved:'Transferred'}
  const state=packState(ctx,chosen)
  const opened=draws.filter(v=>packState(ctx,v).visible).length
  const complete=collectionsComplete(ctx,draws)
  const caption=v=>packState(ctx,v).visible?'Opened':labels[v.next]
  let description='',act=''
  if(chosen.next==='requestDraw'){
    if(!budget)description='The round needs more VRF funding before you can draw.'
    else{
      description='Pick any collection. Each pack contains one NFT.'
      act=ui.action('Request Draw','Genesis','requestDraw',[i],{detail:'Use your '+names[i]+' draw. The round covers VRF costs. You pay testnet gas.'})
    }
  }else if(chosen.next==='pending')description='Waiting for Chainlink VRF. You can leave and return to the same draw.'
  else if(chosen.next==='queue')description='Earlier character draws must settle first.'
  else if(chosen.next==='deliver'){
    description='Your original random result is ready for delivery.'
    act=ui.action('Retry Delivery','RoundRandomness','deliver',[key],{detail:'Deliver the existing result without drawing again.'})
  }else if(chosen.next==='settleCharacters'){
    description='Settle the character queue before minting.'
    act=ui.action('Settle Characters','Genesis','settleCharacters',[],{detail:'Settle character draws in order. You will confirm the mint separately.'})
  }else if(chosen.status===3&&chosen.next==='claim'){
    description='Your draw is settled. Confirm the mint to open your pack.'
    act=ui.action('Claim and Mint','Genesis','claim',[i],{detail:'Mint the assigned NFT to your connected wallet.'})
  }else if(state.key){
    description=chosen.owned?'Mint confirmed in your wallet.':'This NFT was transferred out of your wallet.'
    act='<button data-do="openPack">'+(state.visible?'View Card':'Open Pack')+'</button>'
    if(complete)act+=go('View Gear','gear')
  }
  const cards=draws.map(v=>{
    const selected=i===v.i
    const opened=packState(ctx,v).visible
    const target=selected&&state.key?'data-do="openPack"':'data-key="draw" data-value="'+v.i+'"'
    return '<button class="collectible '+(selected?'selected ':'')+(opened?'revealed':v.status===4?'sealed':'')+'" '+target+'>'+
      icon(backIcons[v.i])+'<span>'+names[v.i]+'</span><small>'+caption(v)+'</small></button>'
  }).join('')
  return {stage:'<h2>Genesis Collection</h2><div class="deal draws">'+cards+'</div>',
    panel:'<div class="stack">'+line('Packs opened',opened+' / 3')+
      (complete?'':'<p>Open all three packs in any order to unlock the game.</p>')+
      '<div class="box stack">'+line(names[i],caption(chosen))+'<p>'+description+'</p>'+act+'</div>'+
      (local?'<details><summary>Request #'+local+' · '+['','Pending','Cached','Delivered'][chosen.relay]+'</summary>VRF ID<div class="code">'+key+'</div></details>':'')+
      '<small>Shared VRF balance · '+money(budget)+' test ETH</small></div>'}
}
export function drawView(ctx,d,ui,art){
  if(ctx.registry.tag==='qa-002')return mintDrawView(ctx,d,ui)
  const {draws,budget}=d
  const {chosen,next}=selectDraw(draws,ui.get('draw'))
  const {i,id,key,local}=chosen
  const faces=draws.map(v=>packState(ctx,v).visible?asset(art,v.i,v.id):null)
  const label=labels[i],focus=faces[i]
  const caption=v=>v.status===3&&!faces[v.i]?'待拆包':stateNames[v.next]
  let act=''
  const earlier=draws.slice(0,i).find(v=>v.status!==4)
  let description=['从未分配的创世角色中抽取一位，每个编号只有一份。','随机获得小木屋、洋房或神秘树屋。','抽取农场，决定可种作物、牧场和秘境。'][i]
  if(chosen.next==='requestDraw'){
    if(earlier){description='请先完成'+labels[earlier.i]+'的抽取和领取。';act=ui.choose('返回'+labels[earlier.i],'draw',earlier.i)}
    else if(!budget)description='本轮随机数预算已耗尽，等待补充。'
    else act=ui.action('抽取'+label,'Genesis','requestDraw',[i],{detail:'使用本钱包唯一一次'+label+'抽取资格。本次请求由本轮共享的 VRF 预算付费，你只支付测试网 Gas。'})
  }else if(chosen.next==='pending')description='请求已上链，等待 Chainlink VRF 回调。可以离开页面，回来后会继续读取同一个请求。'
  else if(chosen.next==='queue')description='随机结果已经送达。前面还有玩家的角色未收到结果，暂时不能结算。'
  else if(chosen.next==='deliver'){
    description='随机结果已存入合约，等待送达。重送会使用原结果。'
    act=ui.action('重送随机结果','RoundRandomness','deliver',[key],{detail:'重新投递已缓存的随机结果，不会新增抽卡或重新随机。'})
  }else if(chosen.next==='settleCharacters'){
    description='结果已送达，结算后可以翻开角色卡。'
    act=ui.action('结算创世角色','Genesis','settleCharacters',[],{detail:'按请求顺序结算已经收到结果的角色，结算后还需领取。'})
  }else if(chosen.next==='claim'&&!focus){
    description='链上结果已确定。拆包无需签名，查看后再领取。'
    act='<button data-do="openPack">拆开'+label+'卡包</button><button class="secondary" data-do="skipPack">跳过动画，查看结果</button>'
  }else if(chosen.next==='claim'){
    description='抽取完成。领取后会把这份资产铸造到当前钱包。'
    act=ui.action('领取'+focus.nameZh,'Genesis','claim',[i],{detail:'领取 '+focus.nameZh+' #'+id+' 到已连接的钱包。'})
  }else{
    description=chosen.owned?'已在当前钱包核对到这份资产。':'此资产领取过，当前钱包未持有。'
    act=draws.some(v=>v.status!==4)?ui.choose('继续 · '+labels[next],'draw',next):go('前往装配','gear')
  }
  if(focus)act+='<button class="secondary" data-do="openPack">重播拆包</button>'
  const cards=draws.map(v=>{
    const a=faces[v.i],sealed=v.status===3&&!a,selected=i===v.i
    const target=selected&&sealed?'data-do="openPack"':'data-key="draw" data-value="'+v.i+'"'
    return '<button class="collectible '+(selected?'selected ':'')+(a?'revealed':sealed?'sealed':'')+'" '+target+'>'+
      (a?pict(a):icon(backIcons[v.i]))+'<span>'+(a?esc(a.nameZh):labels[v.i])+'</span><small>'+caption(v)+'</small></button>'
  }).join('')
  return {stage:'<h2>创世之礼</h2><div class="deal draws">'+cards+'</div>',
    panel:'<div class="stack">'+line('已领取',draws.filter(v=>v.status===4).length+' / 3')+
      '<div class="box stack">'+line(label,focus?esc(focus.nameZh)+' #'+id:caption(chosen))+'<p>'+description+'</p>'+act+'</div>'+
      (local?'<details><summary>抽卡请求 #'+local+' · '+['','等待回调','结果缓存','已送达'][chosen.relay]+'</summary>VRF 编号<div class="code">'+key+'</div></details>':'')+
      '<small>共享随机数余额 '+money(budget)+' 测试 ETH。请求会消耗本轮预算，等待期间无需再次签名。</small></div>'}
}
export function gearView(ctx,d,ui,art){
  const ids=kinds.map(k=>ctx.equipment[k])
  const empty=(i,id)=>i===0?id===null:!id
  const cards=ids.map((id,i)=>{
    const a=empty(i,id)?null:asset(art,i,id)
    return '<div class="collectible">'+(a?pict(a):icon(backIcons[i]))+'<span>'+(a?esc(a.nameZh):labels[i])+'</span><small>'+(a?'已装配 #'+id:'未装配')+'</small></div>'
  }).join('')
  const list=d.inventory.map((group,i)=>{
    const locked=i===2&&d.locked
    const entries=group.map(id=>{
      const a=asset(art,i,id),used=id===ids[i]
      return '<div class="slot">'+pict(a)+'<div class="grow"><strong>'+esc(a.nameZh)+'</strong><br><small>#'+id+' · '+(used?'已装配':'已持有')+'</small></div>'+
      (used?ui.action('卸下','Homestead','unequip',[i],{className:'secondary',disabled:locked,detail:'卸下'+a.nameZh+'，资产保留在钱包中。'}):
        ui.action('装配','Homestead','equip',[i,id],{disabled:locked,detail:'将'+a.nameZh+' #'+id+' 装入'+labels[i]+'槽。'}))+'</div>'
    }).join('')
    return '<div class="box">'+(entries||'<div class="line">'+labels[i]+' · 未持有'+go('前往抽卡','draw','text')+'</div>')+'</div>'
  }).join('')
  return {stage:'<h2>我的装配</h2><div class="deal">'+cards+'</div>',panel:'<div class="stack">'+list+
    (d.locked?'<small>田里有作物、栏中有动物或正在奇遇时，无法换地。</small>':'')+
    (ids[2]?go('进入'+regionNames.farm[ids[2]-2000],'farm'):'<small>装配农场后即可进入对应领地。</small>')+'</div>'}
}
export function atlas(art,kind){
  const groups={character:'角色',house:'房屋',farm:'领地',pet:'宠物',item:'物品'}
  const ids={character:Array.from({length:13},(_,i)=>i),house:[1000,1001,1002],farm:[2000,2001,2002],pet:Array.from({length:15},(_,i)=>i+1),
    item:[3000,4000,5000,6000,7000].flatMap((n,j)=>Array.from({length:[16,16,11,11,1][j]},(_,i)=>n+i))}
  return '<div class="stack"><div class="pair">'+Object.entries(groups).map(([k,v])=>'<button data-atlas="'+k+'" class="'+(kind===k?'':'secondary')+'">'+v+'</button>').join('')+
    '</div><div class="album '+(kind==='farm'?'land':'')+'">'+ids[kind].map(id=>{
      const a=art.nft(kind,id)
      const desc=kind==='character'?races[id]+' · #'+id:kind==='pet'?'物种 '+id:kind==='farm'?regionNames.ranch[id-2000]+' · '+regionNames.scout[id-2000]:'#'+id
      return '<figure>'+pict(a)+'<figcaption>'+esc(a.nameZh)+'<span>'+desc+'</span></figcaption></figure>'
    }).join('')+'</div><small>图鉴展示本轮可用的美术素材。持有情况在连接钱包后读取。</small></div>'
}
export const help='<div class="stack"><h3>01　创建或连接测试账户</h3><p>在浏览器里创建测试账户并保存加密备份，或连接已有钱包。点击账户复制地址，领取少量 Base Sepolia（84532）测试 ETH 支付 Gas。切勿使用真实资金或输入私钥、助记词。</p>'+gasGuide+
'<h3>02　领取入场币并激活</h3><p>选 MockUSDC 或 MockUSDT，领币、授权 1 枚并激活。钱包获得 1,000 SEED，永久使用本轮的一个席位。只需选择一种币。</p>'+
'<h3>03　抽取三件创世资产</h3><p>先抽取角色并在结果送达后结算，再拆包查看并领取。随后分别抽取和领取小屋、农场。拆包、跳过和重播都不会重新抽取。等待回调时可随时离开，用同一个钱包继续。</p>'+
'<h3>04　种下第一粒小麦</h3><p>前往「我的装配」，依次装上角色、小屋和农场。选一块空地，授权 5 SEED 后购买小麦种子，再点播种。区块推进时作物会生长，采摘后可在背包查看收获。</p>'+
'<h3>05　走进牧场和秘境</h3><p>点地图行走、进屋或选地。点过地图后也能用 WASD 移动，E 互动，Esc 出屋。牧场可用作物喂养动物，秘境可驯服宠物，集市支持玩家之间交易。</p>'+
'<small>本轮使用测试资产，回收取决于池内余额。操作记录保存在当前浏览器，游戏进度以合约为准。</small></div>'
