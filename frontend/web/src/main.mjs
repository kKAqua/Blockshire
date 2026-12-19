import {newPlayer,unlock,backup,keep,saved,gameWallet,transport,nodes} from './player-account.mjs'
import {getAddress} from '../public/ethers.min.js'
import {bindAssets} from '../art/assets.mjs'
import {discover,authorize,timeout} from './connect.mjs'
import {unpack,readers,publicReader,verify,sendAction,identity,switchNetwork,chainId,readable,check,roundId} from './chain.mjs'
import {title} from './title.mjs'
import {snapshot,publicStatus,admission,drawRoom,wardrobe} from './progress.mjs'
import {link,esc,short,money,icon,line,go,gasGuide,atlas,navs,help,crew,regionNames,admissionView,drawView,gearView} from './views.mjs'
import {record,entries,reconcile,entryText,history,dismiss,download} from './journal.mjs'
import {loadFarm,renderFarm} from './farm.mjs'
import {loadWildlife,renderWildlife} from './wildlife.mjs'
import {loadMarket,renderMarket} from './market.mjs'
import {createWorld} from './world.mjs'
import {selectDraw,packState,collectionsComplete,gameView} from './draw-state.mjs'

const $=id=>document.getElementById(id)
const dialog=$('dialog'),panel=$('panel'),stage=$('stage'),map=$('world')
let registry,abi,manifest,art,world,publicCtx,stats,statsError,proof='',wallets=[],scan
let session=null,ctx=null,tab='',data=null,seq=0,login=0,reading=false,sending=false,dirty=false
let actions=[],choices=new Map(),modal='',review=null,indoor=false,toastTimer,unlisten=()=>{},lastRead=0
const ui={
  get:(key,fallback='')=>choices.get(key)??String(fallback),
  choose(label,key,value,active=false){
    return '<button data-key="'+esc(key)+'" data-value="'+esc(value)+'" aria-pressed="'+!!active+'">'+esc(label)+'</button>'
  },
  action(label,name,method,args,opt={}){
    const id=actions.push({label,name,method,args,detail:opt.detail})-1
    return '<button data-action="'+id+'" class="'+esc(opt.className||'')+'" '+(opt.disabled||blocked()?'disabled':'')+'>'+esc(label)+'</button>'
  }
}
function locked(){return ctx?.registry.tag==='qa-002'&&ctx.active&&!collectionsComplete(ctx,ctx.genesisDraws)}
function blocked(){return !ctx?.verified||!ctx.eth||dirty||sending||(tab!=='draw'&&locked())||entries(ctx.account).some(e=>e.state==='pending')}
function notify(t){
  clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,5200)
}
function show(key,label,body,large=false){
  modal=key;$('title').textContent=label;$('body').innerHTML=body;dialog.classList.toggle('large',large)
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
function close(){
  if(localApproval){const fn=localApproval;localApproval=null;fn(false)}
  if(modal==='playerForm'||modal==='backup'){accountOp++;pendingSave=null}
  if(modal==='playerForm')$('body').replaceChildren()
  if(modal==='connecting')login++
  dialog.close();modal='';review=null
}
dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
function fail(e,heading='暂时无法完成'){
  show('error',heading,'<div class="stack"><p>'+esc(readable(e,abi))+'</p><button data-do="'+(session?'recover':'connect')+'">'+(session?'刷新链上进度':'重新选择钱包')+'</button></div>')
}
const file=async path=>{const r=await fetch(path,{cache:'no-store'});check(r.ok,'无法加载客户端资源 '+path);return r.text()}
async function boot(){
  title()
  const files=await Promise.all(['./public/current.json','./public/abi.json','./art/manifest.json'].map(file))
  ;({registry,abi,manifest}=unpack(...files))
  art=bindAssets(manifest,new URL('../art/manifest.json',import.meta.url))
  world=createWorld(map,art,(k,v)=>{
    if(k==='indoor'){indoor=v;zone();return}
    if(!ctx||sending||modal)return
    select(k,v)
  })
  scan=discover(window,list=>{wallets=list;if(modal==='wallets')walletList()})
  $('play').disabled=false
  $('play').querySelector('span').textContent='开始游戏'
  publicCtx=readers(publicReader(),registry,abi)
  updateStatus()
}
async function updateStatus(){
  try{
    stats=await publicStatus(session||publicCtx);statsError=''
    $('dot').classList.add('on')
    $('seats').textContent='创世席位　剩余 '+stats.seats+' / 13'
  }catch(e){
    stats=null;statsError=readable(e,abi);$('dot').classList.remove('on')
    $('seats').textContent='查看测试网状态'
  }
  if(modal==='status')showStatus()
}
function showStatus(){
  show('status','创世测试 · QA-001','<div class="stack">'+line('网络','Base Sepolia · 84532')+
    (stats?'<div class="box stack">'+line('已读取区块',link('block',String(stats.block),'#'+stats.block))+line('创世席位余量',stats.seats+' / 13')+
      line('已激活玩家',stats.admitted)+line('集市订单总数',stats.orders)+line('入场报价',money(stats.price,6)+' MockUSDC')+
      line('随机数余额',money(stats.budget)+' 测试 ETH')+'</div>':'<p class="note">'+esc(statsError||'正在读取本轮数据…')+'</p><p>公共节点可能限流。连接钱包后会通过钱包节点单独校验。</p>')+
    '<div class="pair"><button data-do="statRefresh" class="secondary">刷新数据</button><button data-do="verify">校验合约</button></div>'+
    '<small>'+esc(session?'已用钱包节点核对 13 处合约代码与绑定。':proof||'只读查询，无需连接钱包。')+'</small>'+
    '<details><summary>部署清单和合约地址</summary><div class="stack"><span class="code">'+roundId+'</span>'+
    Object.entries(registry.addresses).map(([k,a])=>line(k,link('address',a))).join('')+'</div></details></div>')
}
let pendingSave=null,localApproval=null,accountOp=0,idleAt=Date.now(),localNode=0
function walletList(){
  const info=saved()
  const items=wallets.map((w,i)=>'<button class="secondary" data-wallet="'+i+'">'+esc(w.name)+'</button>').join('')
  show('wallets','进入方块郡','<div class="stack"><h3>浏览器测试账户</h3>'+
   (info?'<p class="code">'+info.address+'</p><button data-do="unlock">继续游戏</button>':
    '<p>无需安装扩展。新账户在当前浏览器中创建，使用密码解锁，随时可以备份。</p><button data-do="newPlayer">创建测试账户</button>')+
   '<button class="secondary" data-do="restore">从加密备份恢复</button>'+
   '<div class="box stack"><h3>已有钱包</h3>'+
   (items||'<small>未检测到浏览器钱包。已装扩展的玩家可在允许访问本站的浏览器中重新检测。</small>')+
   '<button class="text" data-do="rescan">重新检测扩展</button></div>'+
   '<small>本轮仅限 Base Sepolia 测试资产。游戏不接受私钥、助记词或真实资金。</small></div>')
}
function playerForm(mode){
  const create=mode==='newPlayer',restore=mode==='restore'
  const hint=create?'设置一个只用于游戏的密码。浏览器只保存加密账户，游戏方无法找回密码或备份。':
    restore?'只选择本游戏导出的账户 JSON。恢复后，本机将使用该账户。':'请使用你的游戏密码解锁下方测试账户。'
  const info=saved()
  show('playerForm',create?'创建测试账户':restore?'恢复游戏账户':'解锁游戏账户',
    '<div class="stack"><p>'+hint+'</p>'+
    (restore?'<label>游戏账户备份<input type="file" id="restoreFile" accept="application/json,.json"></label>':!create&&info?'<span class="code">'+info.address+'</span>':'')+
    '<label>游戏密码<input id="secret" type="password" autocomplete="'+(create?'new-password':'current-password')+'" maxlength="180" placeholder="'+(create?'至少 10 位，请勿复用其他密码':'输入本地游戏密码')+'"></label>'+
    (create?'<label>确认密码<input id="again" type="password" autocomplete="new-password" maxlength="180"></label>':'')+
    (restore&&info?'<div class="note">请先备份本机账户 '+short(info.address)+'，恢复成功后将替换本机记录。</div><button data-do="backup" class="secondary">下载原账户的加密备份</button>':'')+
    '<label>Base Sepolia 节点<select id="rpcPick">'+nodes.map((n,i)=>'<option value="'+i+'" '+(localNode===i?'selected':'')+'>'+new URL(n).hostname+'</option>').join('')+'</select></label>'+
    '<small>节点会收到公开地址和链上请求。密码只在此页面使用。仅在自己的设备上操作，切勿向账户转入真实资产。</small>'+
    '<div id="formError" class="gold" role="status"></div><button data-player="'+mode+'">'+(create?'创建并加密':'解锁并进入')+'</button></div>')
}
async function playerSubmit(b){
  const mode=b.dataset.player,pass=$('secret').value
  const seqAccount=++accountOp
  const error=$('formError')
  try{
    check(pass,'请输入游戏密码。')
    if(mode==='newPlayer')check(pass===$('again').value,'两次输入的密码不一致。')
    const f=$('restoreFile')?.files?.[0]
    if(mode==='restore')check(f&&f.size<5000,'请选择游戏生成的加密备份文件。')
    b.disabled=true
    localNode=Number($('rpcPick').value)
    error.textContent='正在本机处理加密账户…'
    $('secret').value=''
    if($('again'))$('again').value=''
    if(mode==='newPlayer'){
      const {raw,address}=await newPlayer(pass)
      if(seqAccount!==accountOp||modal!=='playerForm')return
      pendingSave=raw
      show('backup','先备份，再入场','<div class="stack"><p>你的专用测试地址</p><span class="code">'+address+'</span><p>请保存账户文件并记住密码。更换浏览器、移动网页或清除数据后，可用两者恢复同一个玩家。</p><p class="note">首次入场前需为此地址领取少量 Base Sepolia 测试 ETH，用于链上操作。请勿转入真实资产。</p><button data-do="backupNew">下载加密账户备份</button><button class="secondary" data-do="continueNew" id="continueNew" disabled>我已保存，继续游戏</button></div>')
      return
    }
    const raw=f?await f.text():(pendingSave||saved()?.raw)
    const w=await unlock(raw,pass)
    if(seqAccount!==accountOp||modal!=='playerForm')return
    keep(raw)
    pendingSave=null
    const signer=gameWallet(w,registry,abi,publicCtx.contracts,transport(nodes[localNode]),approveLocal)
    await connect(-1,false,{name:'浏览器测试账户',provider:signer,save:raw})
  }catch(e){
    b.disabled=false
    error.textContent=readable(e,abi)
  }
}
function approveLocal({name,method,account,fee,to,args}){
  if(!session?.wallet.localGame||account!==session.account||!sending)return false
  return new Promise(resolve=>{
    localApproval=resolve
    show('sign','确认测试网交易','<div class="stack">'+line('玩家',short(account))+line('目标合约',link('address',to,name))+
      '<div class="box stack"><strong>'+esc(currentLabel)+'</strong><span class="code">'+esc(method+'('+args.map(String).join(', ')+')')+'</span>'+
      line('执行费上限',money(fee)+' 测试 ETH')+'</div>'+
      '<small>另有网络数据费。确认后，浏览器将本地签名并发送至 Base Sepolia。交易上链后无法撤回。</small>'+
      '<div class="pair"><button class="secondary" data-do="close">取消</button><button data-do="localSign">确认发送</button></div></div>')
  })
}
async function copyAccount(){
  try{await navigator.clipboard.writeText(session.account);$('copy').textContent='已复制'}
  catch{$('copy').textContent='请选中上方完整地址复制'}
}
let currentLabel=''
for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>{idleAt=Date.now()})
setInterval(()=>{
  if(session?.wallet.localGame&&(!sending||modal==='sign')&&Date.now()-idleAt>15*60*1000){
    reset();notify('闲置 15 分钟，测试账户已锁定。')
  }
},15000)
window.addEventListener('pagehide',()=>{if(session?.wallet.localGame)reset()})

function reset(){
  stopPack()
  unlisten();unlisten=()=>{}
  if(session?.wallet.localGame)session.wallet.lock()
  seq++;login++;session?.provider.destroy();ctx=session=data=null;tab='';actions=[];choices.clear();review=null
  reading=sending=dirty=indoor=false;world?.pause()
  close();$('game').hidden=true;$('splash').hidden=false
  panel.dataset.last='';stage.dataset.last='';panel.replaceChildren();$('latest').replaceChildren();$('account').replaceChildren();$('coins').replaceChildren();$('banner').hidden=true
  $('play').querySelector('span').textContent='开始游戏'
}
async function connect(index,switching=false,local=null){
  const entry=local||wallets[index]
  if(!entry)return walletList()
  const wallet=entry.provider
  const ticket=++login
  show('connecting','连接测试钱包',local?'<p>正在连接 Base Sepolia…</p>':'<p>请在 '+esc(entry.name)+' 中选择测试账户并确认连接。</p>')
  try{
    if(switching)await switchNetwork(wallet)
    if(ticket!==login)return
    const [addr]=await authorize(wallet,switching)
    const chain=Number(await wallet.request({method:'eth_chainId'}))
    if(ticket!==login)return
    if(chain!==chainId){
      if(local)throw Error('节点未返回正确的网络。请在解锁页面选择另一个 Base Sepolia 节点。')
      show('network','切换测试网络','<div class="stack"><p>当前钱包的网络为 '+esc(chain)+'。方块郡本轮只支持 Base Sepolia（84532）。</p><button data-switch="'+index+'">切换到 Base Sepolia</button></div>')
      return
    }
    const account=getAddress(addr)
    const next={...readers(wallet,registry,abi),wallet,account,save:local?.save}
    $('body').innerHTML='<div class="stack"><strong>'+esc(short(account))+'</strong><p>正在核对本轮的 13 个合约地址、代码和绑定关系…</p><small>无需签名。钱包节点繁忙时可能需要稍等。</small></div>'
    await timeout(verify(next),48000,'合约校验超时。请更换钱包的 Base Sepolia 节点后重试。')
    await identity(wallet,account)
    if(ticket!==login)return
    next.verified=true;session=next;idleAt=Date.now()
    const changed=()=>{if(session!==next)return;reset();notify('钱包账户或网络已变化，请重新连接。')}
    const events=['accountsChanged','chainChanged','disconnect']
    events.forEach(name=>wallet.on?.(name,changed))
    unlisten=()=>events.forEach(name=>wallet.removeListener?.(name,changed))
    modal='';close()
    $('splash').hidden=true;$('game').hidden=false
    $('account').textContent=short(account)
    $('heading').textContent='读取玩家进度'
    $('coins').textContent='SEED';$('tabs').replaceChildren();$('height').textContent='读取中…'
    $('hint').textContent='正在恢复这个钱包的游戏进度'
    world.pause();map.hidden=true;stage.hidden=false;stage.innerHTML=crew(art);$('zone').hidden=true
    panel.textContent='正在读取测试网…'
    await refresh()
  }catch(e){if(local)wallet.lock();if(ticket===login)fail(e,'钱包连接未完成')}
}
function showAccount(){
  show('account','测试账户','<div class="stack"><span class="code">'+esc(session.account)+'</span><div class="pair"><button id="copy" class="secondary" data-do="copy">复制地址</button>'+link('address',session.account,'区块浏览器')+'</div>'+
    (ctx?line('测试 ETH',money(ctx.eth))+line('SEED',money(ctx.seed))+line('游戏资格',ctx.active?'已激活':'未激活'):'')+
    gasGuide+(session.save?'<button class="secondary" data-do="backup">下载账户备份</button><small>闲置 15 分钟自动锁定。请妥善保管备份和游戏密码。</small>':'')+'<button class="secondary" data-do="journal">查看交易记录</button><button data-do="disconnect">断开游戏连接</button><small>断开后游戏不再读取此钱包，已发送的链上交易仍会继续。</small></div>')
}
function zone(){
  if(!ctx||map.hidden){$('zone').hidden=true;return}
  const f=ctx.equipment.farm
  $('zone').hidden=false
  $('zone').innerHTML=(indoor?art.nft('house',ctx.equipment.house).nameZh:regionNames[tab][f-2000])+
    (tab==='farm'&&ctx.equipment.house?'<button data-do="door" class="text">'+(indoor?'返回农场':'进入小屋')+'</button>':'')
}
// The pack only presents a verified draw. Wallet actions still go through preview/submit.
let pack=null
function stopPack(){
  const active=pack
  pack=null
  active?.stop?.()
}
async function presentPack(mode='auto'){
  const draw=tab==='draw'&&ctx?.verified&&!dirty&&selectDraw(data.draws,ui.get('draw'),ctx).chosen
  const state=draw&&packState(ctx,draw)
  if(pack&&pack.key!==state?.key)stopPack()
  if(!state?.key||modal||sending||document.hidden)return
  if(mode==='skipPack'){
    if(ctx.registry.tag==='qa-002')return
    stopPack()
    state.reveal()
    render()
    return
  }
  if(pack||(mode==='auto'&&!state.auto))return
  const active=pack={key:state.key}
  try{
    const verifiedRound=ctx
    const legacy=verifiedRound.registry.tag==='qa-001'
    const [{openPack},reader]=await Promise.all([
      import('./pack/show.mjs'),legacy?import('./pack/preview.mjs'):import('./pack/metadata.mjs')
    ])
    if(pack!==active)return
    if(modal||sending||document.hidden){stopPack();return}
    active.stop=openPack({
      ids:[draw.id],
      review:!legacy&&state.visible,
      loadMetadata:legacy?reader.archiveMetadata:(id,options)=>reader.readTokenMetadata(verifiedRound,id,options),
      onReveal(){if(pack===active)state.reveal()},
      onExit(){
        if(pack!==active)return
        pack=null
        render()
      }
    })
    state.shown()
  }catch{
    if(pack!==active)return
    pack=null
    state.shown()
    if(ctx?.registry.tag==='qa-002')return notify('Could not open this pack. Try again.')
    notify(state.visible?'拆包动画暂时无法加载。':'拆包动画暂时无法加载。可跳过动画查看结果。')
  }
}
function render(){
  if(!ctx||!data)return
  actions=[]
  const {equipment:e,account,block,active}=ctx
  $('game').classList.toggle('genesis-draw',ctx.registry.tag==='qa-002'&&tab==='draw')
  const tabs=!active?['join']:locked()?['draw']:['draw','gear','farm','ranch','scout','market']
  const title=k=>ctx.registry.tag==='qa-002'&&k==='draw'?'Genesis Packs':navs[k][0]
  $('tabs').innerHTML=tabs.map(k=>'<button class="'+(tab===k?'':'secondary')+'" aria-pressed="'+(tab===k)+'" data-tab="'+k+'">'+icon(navs[k][1])+title(k)+'</button>').join('')
  $('coins').innerHTML=icon('seed-coin')+money(ctx.seed)+' SEED'
  $('account').textContent=short(account)
  $('height').textContent='已同步区块 #'+block.toLocaleString('en-US')
  $('heading').textContent=title(tab)
  const records=entries(account),pending=records.find(r=>r.state==='pending')
  $('latest').innerHTML=records.slice(0,2).map(r=>'<div>'+entryText(r)+'</div>').join('')
  const banner=sending?(session.save?'正在处理本次测试网操作…':'请在钱包中核对交易详情…'):pending?'交易已提交，正在等待链上确认。 '+link('tx',pending.hash)+' <button class="text" data-do="journal">查看记录</button>':
    ctx.eth===0n?'先为 '+short(ctx.account)+' 领取测试 ETH 支付 Gas。 <button class="text" data-do="account">查看并复制地址</button> '+gasGuide:''
  $('banner').hidden=!banner;$('banner').innerHTML=banner
  let main='',side='',hint='本轮进度与当前钱包绑定。'
  if(tab==='join'){main=crew(art)+'<h2>欢迎来到方块郡</h2>';side=admissionView(ctx,data,ui)}
  if(tab==='draw'||tab==='gear'){
    const v=tab==='draw'?drawView(ctx,data,ui,art):gearView(ctx,data,ui,art)
    main=v.stage;side=v.panel
    if(tab==='draw')hint=ctx.registry.tag==='qa-002'?'Choose a collection to view its draw and mint status.':'点击卡片查看抽取和领取进度。'
  }
  if(tab==='market'){
    main=crew(art)+'<h2>方块郡集市</h2>';side=renderMarket(ctx,data,ui)
    hint='用 SEED 交易。每笔成交由合约结算。'
  }
  if(tab==='farm'||tab==='ranch'||tab==='scout'){
    if(e.farm){
      stage.hidden=true;map.hidden=false
      world.update({account,block,tab,equipment:e,data,plot:Number(ui.get('plot',0)),pen:Number(ui.get('pen',0))})
      zone();hint='点击移动 · WASD 行走 · E 互动 · Esc 出屋'
    }else{
      main=crew(art)+'<h2>尚未装配农场</h2>'
      side='<div class="stack"><p>装配农场即可进入对应领地。</p>'+go('前往装配','gear')+'</div>'
    }
    if(e.farm&&tab==='farm')side=renderFarm(ctx,data,ui)
    if(tab==='scout'||(e.farm&&tab==='ranch'))side+=renderWildlife(ctx,data,ui,tab)
  }
  if(main){
    if(!map.hidden)world.pause()
    map.hidden=true;indoor=false;$('zone').hidden=true
    stage.hidden=false;stage.className=['draw','gear'].includes(tab)?'cards':''
    if(stage.dataset.last!==main){stage.innerHTML=main;stage.dataset.last=main}
  }
  $('hint').textContent=hint
  if(side!==panel.dataset.last){panel.innerHTML=side;panel.dataset.last=side}
  panel.setAttribute('aria-busy','false')
  if(tab==='draw'||pack)presentPack()
}
async function refresh(want=tab,quiet=false){
  if(!session||sending)return
  const n=++seq,s=session
  reading=true
  if(!quiet)panel.setAttribute('aria-busy','true')
  $('refresh').textContent='同步中…'
  try{
    await identity(s.wallet,s.account)
    const next=await snapshot(s)
    if(n!==seq)return
    await timeout(reconcile(next),18000,'读取交易回执超时，请重试。')
    if(n!==seq)return
    // All routes, including reload and a previously equipped farm, use this
    // snapshot's verified mint records before any gameplay data is loaded.
    const room=next.active&&next.registry.tag==='qa-002'?await drawRoom(next):null
    if(n!==seq)return
    if(room)next.genesisDraws=room.draws
    const view=gameView(next,want,next.genesisDraws)
    const loads={join:()=>admission(next,ui.get('token','MockUSDC')),draw:()=>room??drawRoom(next),gear:()=>wardrobe(next),
      farm:()=>loadFarm(next),ranch:()=>loadWildlife(next,view),scout:()=>loadWildlife(next,view),market:()=>loadMarket(next,ui)}
    const result=await loads[view]()
    if(modal==='review')return
    if(n!==seq||quiet&&document.activeElement.matches('[data-choice-key]'))return
    const change=view!==tab
    if(change)panel.parentElement.scrollTop=0
    dirty=false;ctx=next;tab=view;data=result;lastRead=Date.now();render()
    if(change){
      const current=$('tabs').querySelector('[aria-pressed=true]')
      if(current)$('tabs').scrollLeft=Math.max(0,current.offsetLeft-$('tabs').offsetLeft-18)
    }
    if(modal==='journal')show('journal','交易记录',history(ctx))
  }catch(e){
    if(n!==seq)return
    stopPack()
    dirty=true;actions=[]
    if(!map.hidden)world.pause()
    map.hidden=true;$('zone').hidden=true;stage.hidden=false;stage.dataset.last='';stage.innerHTML='<h2>等待读取领地</h2>'
    $('height').textContent='未同步';$('banner').hidden=false;$('banner').textContent='连接中断，暂停提交。'+readable(e,abi)
    panel.dataset.last='';panel.innerHTML='<div class="stack"><p>未能读取当前进度。请检查网络和账户。</p><button data-do="refresh">重试读取</button><button data-do="disconnect" class="secondary">重新连接钱包</button></div>'
    if(!ctx)$('coins').textContent='SEED'
  }finally{
    if(n===seq){reading=false;panel.setAttribute('aria-busy','false');$('refresh').textContent='刷新'}
  }
}
function select(k,v){
  if(!session||sending||!ctx||!data||dirty||panel.getAttribute('aria-busy')==='true')return
  choices.set(k,String(v))
  if(k==='plot')choices.set('farmView','field')
  if(k==='token'||k.startsWith('mk')){dirty=true;refresh();return}
  render()
}
function preview(a){
  if(!a||blocked()||panel.getAttribute('aria-busy')==='true')return
  review={a,ctx,session}
  const addr=ctx.addresses[a.name]
  show('review',a.label,'<div class="stack"><p>'+esc(a.detail||a.label)+'</p><div class="box stack">'+line('账户',short(ctx.account))+
    line('网络','Base Sepolia · 84532')+line('接收合约',link('address',addr,a.name))+
    '<div class="code">'+esc(addr)+'<br>'+esc(a.method+'('+a.args.map(String).join(', ')+')')+'</div></div>'+
    '<small>只发送这一笔交易。转账金额为 0 ETH，另需支付测试网 Gas。请核对目标合约和操作。</small>'+
    '<div class="pair"><button class="secondary" data-do="close">取消</button><button data-do="approveTx">'+(session.save?'估算 Gas':'到钱包确认')+'</button></div></div>')
}
async function submit(){
  if(!review||blocked())return
  const {a,ctx:c,session:s}=review
  if(c!==ctx||s!==session){close();return notify('进度已变化，请重新核对。')}
  currentLabel=a.label;sending=true;seq++;reading=false;close();render()
  try{
    const hash=await sendAction(c,a,()=>s===session)
    record(c,a,hash)
    if(s!==session)return
    if(a.method==='claim'){
      if(a.name==='Genesis'&&c.registry.tag==='qa-002')choices.set('draw',String(a.args[0]))
      else choices.delete('draw')
    }
    if(a.method==='buy'&&a.name==='Homestead'&&Number(a.args[0])!==7000){
      choices.set('sow',String(Number(a.args[0])-3000));choices.set('farmView','field')
    }
    if(a.method==='harvest')choices.set('farmView','bag')
    if(a.method==='list'){choices.set('mkMode','browse');choices.set('mkPage','1')}
    notify('已提交，等待测试网确认。')
  }catch(e){if(s===session)fail(e,'交易未完成')}
  finally{
    if(s===session){
      sending=false;render();await refresh()
    }
  }
}
async function click(e){
  if(pack?.stop)return
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  const d=b.dataset
  if(d.do==='audio')return
  if(d.do==='full'){
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
    else notify('当前浏览器不支持全屏。')
    return
  }
  if(!registry)return
  if(d.do==='openPack'||d.do==='skipPack')return presentPack(d.do)
  if(d.player)return playerSubmit(b)
  if('wallet'in d)return connect(Number(d.wallet))
  if('switch'in d)return connect(Number(d.switch),true)
  if('atlas'in d)return show('atlas','创世图鉴',atlas(art,d.atlas),true)
  if('action'in d)return preview(actions[Number(d.action)])
  if('key'in d)return select(d.key,d.value)
  if('tab'in d&&session&&!sending){choices.delete('draw');return refresh(d.tab)}
  if('clear'in d){
    if(confirm('请先在钱包或浏览器核对原交易。将本地状态改为待核对不会撤销链上交易，原交易仍可能成功。继续吗？')){
      dismiss(session.account,d.clear);close();await refresh()
    }
    return
  }
  switch(d.do){
    case 'newPlayer':case 'unlock':case 'restore':playerForm(d.do);break
    case 'backupNew':backup(pendingSave);$('continueNew').disabled=false;break
    case 'continueNew':keep(pendingSave);playerForm('unlock');break
    case 'backup':backup(session?.save||saved()?.raw);break
    case 'copy':await copyAccount();break
    case 'localSign':{
      if(modal!=='sign'||!localApproval)break
      const fn=localApproval;localApproval=null;close();fn(true);break
    }
    case 'home':case 'disconnect':if(!sending){reset();updateStatus()}else notify('请先完成钱包中的操作。');break
    case 'close':close();break
    case 'atlas':show('atlas','创世图鉴',atlas(art,'character'),true);break
    case 'help':show('help','玩家指南',help);break
    case 'account':showAccount();break
    case 'status':showStatus();updateStatus();break
    case 'statRefresh':b.disabled=true;await updateStatus();break
    case 'verify':
      b.disabled=true;b.textContent='正在校验…'
      try{const block=await timeout(verify(session||publicCtx),55000,'本轮校验超时。');proof='区块 #'+block+' · 已核对 13 处代码、轮次和合约绑定。'}
      catch(err){proof='校验未完成。'+readable(err,abi)}
      if(modal==='status')showStatus()
      break
    case 'connect':case 'rescan':scan();walletList();break
    case 'recover':close();await refresh();break
    case 'refresh':await refresh();break
    case 'door':if(!locked()){indoor?world.exitHouse():world.enterHouse()}break
    case 'approveTx':await submit();break
    case 'journal':if(ctx)show('journal','交易记录',history(ctx));break
    case 'export':if(ctx)download(ctx);break
  }
}
document.addEventListener('click',e=>click(e).catch(e=>fail(e)))
document.addEventListener('change',e=>{if(e.target.dataset.choiceKey)select(e.target.dataset.choiceKey,e.target.value)})
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input[data-choice-key]'))e.target.blur();if(e.key==='Enter'&&e.target.matches('input[type=password]'))$('body').querySelector('[data-player]')?.click()})
function poll(){
  if(document.hidden||!session||reading||sending||dirty||pack?.stop||modal&&modal!=='journal'||document.activeElement.matches('[data-choice-key]'))return
  const delay=entries(session.account).some(r=>r.state==='pending')?2200:tab==='draw'?6500:15000
  if(Date.now()-lastRead>delay)refresh(tab,true)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastRead=0;poll()}})
setInterval(poll,1200)
setInterval(()=>{if(!document.hidden&&!session&&registry&&!modal)updateStatus()},60000)
boot().catch(e=>{console.error(e);$('play').querySelector('span').textContent='加载失败';show('boot','无法加载客户端','<p>'+esc(readable(e,abi))+' 请使用启动脚本，通过本机网址进入。</p>')})
