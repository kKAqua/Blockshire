import {publishUnlocks} from './unlock-preview.mjs'
import {formatPrice,readUnlockPage} from './unlock-catalog.mjs'
import {createArgs,inspectPlayer,kinds,scopes,status,termsArgs} from './unlock-admin.mjs'

// The same dialog and signed review as other Dashboard operations. No
// address, recipient or calldata ever comes from a scene definition.
export function unlockPanel({live,current,canGrant,show,dialog,btn,esc,formOp,review,getAddress,worldRules,world,paused={}}){
  const c=live?.contracts,catalog=c?.UnlockCatalog
  const query=selector=>dialog.querySelector(selector)
  const input=name=>query('[name="'+name+'"]')
  const button=name=>query('[data-act="'+name+'"]')
  const value=name=>input(name).value.trim()
  const mark=()=>query('.err')
  const active=marker=>marker===mark()&&dialog.open&&current()
  const block=async()=>({blockTag:await catalog.runner.getBlockNumber()})
  const money=price=>formatPrice(price)+' SEED'
  const name=item=>'#'+item.id+' · '+(['','平原石桥','海岸小船','雪山石桥'][item.id]||item.title)
  const blocked=item=>paused[item.id<=3n?6:4]
  const state=item=>item.open&&blocked(item)?'模块已暂停':status(item.open)
  const details=item=>kinds[item.kind]+' · '+scopes[item.scope]+(item.prerequisite?' · 需先解锁 #'+item.prerequisite:'')
  const back=()=>btn('catalogBack','返回目录')
  let page=0
  function bind(act,fn){
    const node=button(act)
    if(!node)return
    node.onclick=async e=>{
      e.stopPropagation()
      const marker=mark()
      if(node.disabled||!active(marker))return
      marker.textContent=''
      node.disabled=true
      try{await fn(marker)}
      catch(error){if(active(marker))marker.textContent=error.message||'请刷新后重试。'}
      finally{node.disabled=false}
    }
  }
  function preview(method,args,heading,diff,impact){
    const nodes=Array.from(dialog.childNodes),pos=dialog.scrollTop
    return review(formOp('UnlockCatalog',method,args,heading,diff,{impact,warning:true}),()=>{
      dialog.replaceChildren(...nodes)
      dialog.scrollTop=pos
    })
  }
  function home(){
    const controls=[
      ['农田','逐块开垦至 9 块',x=>x.getter==='expansion'&&!x.params[0]],
      ['牧栏','逐栏解锁至 3 栏',x=>x.getter==='expansion'&&x.params[0]],
      ['自动喂食槽','按牧栏解锁',x=>x.id==='feederPrice'],
    ]
    if(!catalog)controls.push(['修桥和修船','按农场解锁',x=>x.id==='repairPrice'])
    const native=controls.map(([label,note,match],i)=>{
      const rules=worldRules.filter(x=>world[x.id]&&match(x))
      if(!rules.length)return ''
      const prices=rules.map(x=>world[x.id][0]),min=Math.min(...prices),max=Math.max(...prices)
      const stop=paused[i===3?6:4]
      const adjust=rules.length===1?btn('worldEdit',canGrant||!live?'调整':'查看','mini',rules[0].id):
        btn('nativePrices'+i,'阶梯价格','mini')
      return '<div class="setting"><div><b>'+label+'</b><small>'+note+' · 农场 NFT</small><small>'+
        (stop?'模块已暂停':'开放')+' · '+min+(max>min?'–'+max:'')+' SEED</small></div>'+
        '<div class="tools">'+adjust+(live?btn('farmUnlock',canGrant&&!stop?'查询与授予':'查询','mini',i+1):'')+'</div></div>'
    }).join('')
    show('解锁管理',native+'<hr><div class="row"><b>区域、设施与功能</b>'+
      (catalog&&canGrant?btn('catalogCreate','新增项目','primary'):'')+'</div>'+
      (!live?'<p>连接链上轮次后可查看目录和玩家权限。沙盒不能登记或授予项目。</p>':
       !catalog?'<p>本轮未接入解锁目录。</p>':
       (canGrant?'':'<p class="sub">只读模式，新增、调价和授予需要家园管理员签名。</p>')+
       '<div role="status" id="unlockList">正在读取目录…</div>'),null,undefined,
       catalog?'<span role="status" id="syncResult"></span>'+btn('syncUnlocks','同步至工具箱'):'')
    controls.forEach(([label,,match],i)=>bind('nativePrices'+i,()=>{
      const prices=worldRules.filter(x=>world[x.id]&&match(x))
      show(label+' · 阶梯价格',prices.map(x=>'<div class="setting"><div><b>'+esc(x.title)+
        '</b><small>'+esc(world[x.id][0])+' SEED · 工具耐久 '+esc(world[x.id][1])+' 点</small></div>'+
        btn('worldEdit',canGrant||!live?'调整':'查看','mini',x.id)+'</div>').join(''),null,undefined,back())
      bind('catalogBack',home)
    }))
    if(!catalog)return
    bind('syncUnlocks',async marker=>{
      const result=query('#syncResult')
      result.textContent='正在同步…'
      try{
        const at=await block()
        if(!active(marker))return
        const count=await publishUnlocks(catalog,at,()=>active(marker))
        if(active(marker))result.textContent='已同步 '+count+' 项'
      }catch(error){result.textContent='';throw error}
    })
    bind('catalogCreate',()=>edit())
    const marker=mark(),list=query('#unlockList')
    return block().then(at=>readUnlockPage(catalog,page,at)).then(({items,total,pages})=>{
      if(!active(marker))return
      list.innerHTML=(items.length?items.map((x,i)=>'<div class="setting"><div><b>'+esc(name(x))+'</b>'+
        '<small>'+esc(x.key)+' · '+esc(details(x))+'</small><small>'+state(x)+' · '+esc(money(x.price))+'</small></div>'+
        '<div class="tools">'+(canGrant?btn('editEntry'+i,'调整','mini'):'')+
          btn('lookupEntry'+i,canGrant&&x.open&&!blocked(x)?'查询与授予':'查询','mini')+'</div></div>').join(''):
        '<p class="sub">暂无项目。新增后可按标识接入游戏入口。</p>')+
        '<div class="tools">'+(page?btn('prevPage','上一页','mini'):'')+
        '<small>共 '+esc(total)+' 项'+(pages>1?' · 第 '+(page+1)+' / '+esc(pages)+' 页':'')+'</small>'+
        (page+1<pages?btn('nextPage','下一页','mini'):'')+'</div>'
      items.forEach((x,i)=>{
        bind('editEntry'+i,()=>edit(x))
        bind('lookupEntry'+i,()=>lookup(x))
      })
      bind('prevPage',()=>{page--;return home()})
      bind('nextPage',()=>{page++;return home()})
    }).catch(error=>{
      if(!active(marker))return
      list.innerHTML=btn('retryCatalog','重新读取')
      marker.textContent=error.message||'目录读取失败。'
      bind('retryCatalog',home)
    })
  }
  const options=labels=>labels.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')
  function edit(item){
    if(!canGrant)return
    const heading=item?name(item):'新增解锁项目'
    show(heading,'<div class="stack">'+(item?
      '<p class="sub">'+esc(item.key)+' · '+esc(details(item))+' · 版本 '+esc(item.revision)+'</p>':
      '<label>显示名称<input name="unlockTitle" maxlength="64" placeholder="例如 雾松岛"></label>'+
      '<label>入口标识<input name="unlockKey" maxlength="32" spellcheck="false" placeholder="mist-island">'+
      '<small>需与游戏入口标识一致。使用小写英文字母、数字或连字符，最多 32 位。</small></label>'+
      '<div class="grid"><label>分类<select name="unlockKind">'+options(kinds)+'</select></label>'+
      '<label>归属<select name="unlockScope">'+options(scopes)+'</select></label></div>'+
      '<label>前置项目编号（选填）<input name="unlockPrior" inputmode="numeric" placeholder="同一归属下的已有项目编号"></label>')+
      '<div class="grid"><label>价格 · SEED<input name="unlockPrice" inputmode="decimal" value="'+
      (item?esc(formatPrice(item.price)):'')+'" placeholder="0 为免费"></label>'+
      '<label>状态<select name="unlockOpen"><option value="0">停售</option><option value="1"'+
      (item?.open?' selected':'')+'>开放</option></select></label></div>'+
      '<p class="sub">'+(item?'已解锁的玩家保留权限。停售会同时暂停购买和免费授予。':
       '确认后只能修改价格和状态。上线前请先核对游戏入口。登记权限不会生成地图或玩法。')+'</p></div>',
      'previewEntry','预览更改',back())
    bind('catalogBack',home)
    bind('previewEntry',async marker=>{
      const open=value('unlockOpen')==='1',price=value('unlockPrice')
      if(item){
        const args=termsArgs(item,price,open)
        return preview('setTerms',args,heading,[
          ['价格',money(item.price),money(BigInt(args[1]))],['状态',status(item.open),status(open)]],
          '已解锁的权限保留。停售同时暂停购买和免费授予。')
      }
      const args=createArgs({key:value('unlockKey'),title:value('unlockTitle'),kind:value('unlockKind'),scope:value('unlockScope'),
        prerequisite:value('unlockPrior')||'0',price,open})
      const [key,title,kind,scope,prior,amount]=args
      const prerequisite=prior?await catalog.get(prior,await block()):null
      if(!active(marker))return
      if(prerequisite&&prerequisite.scope!==BigInt(scope))throw Error('请选择相同归属的前置项目。')
      return preview('create',args,heading,[['项目',title],['入口标识',key],['分类',kinds[kind]],['归属',scopes[scope]],
        ['前置项目',prerequisite?name(prerequisite):'无'],['价格',money(BigInt(amount))],['状态',status(open)]].map(([k,v])=>[k,'—',v]),
        '标识和归属等创建后不可修改。'+(scope?'权限随农场 NFT 转移。':'权限跟随玩家钱包。')+
          (amount==='0'?'开放时玩家可免费解锁。':'')+'请确认已接入游戏入口。')
    })
  }
  function lookup(item){
    const farmBound=item.scope===1n
    show(name(item),'<p class="sub">'+esc(item.key)+' · '+esc(details(item))+' · '+state(item)+'</p>'+
      '<div class="stack"><label>玩家钱包地址<input name="unlockWallet" autocomplete="off" spellcheck="false" placeholder="0x…"></label>'+
      (farmBound?'<label>农场 NFT · Token ID<input name="unlockFarm" inputmode="numeric" placeholder="包括未装配的农场"></label>':'')+
      '<div role="status" id="accessResult"></div></div>','accessLookup','查询进度',back())
    bind('catalogBack',home)
    bind('accessLookup',async marker=>{
      const result=query('#accessResult')
      result.textContent=''
      let player
      try{player=getAddress(value('unlockWallet'))}catch{throw Error('请核对玩家钱包地址。')}
      const farm=farmBound?value('unlockFarm'):'0'
      const read=await inspectPlayer(c,item,player,farm,await block())
      if(!active(marker)||value('unlockWallet').toLowerCase()!==player.toLowerCase()||(farmBound&&farm!==value('unlockFarm')))return
      result.textContent=read.reason||(blocked(item)?'模块已暂停':'尚未解锁')
      if(!canGrant||read.reason||blocked(item))return
      const impact='授予后无法撤销。玩家不付 SEED，管理员支付网络费。'+(farmBound?'权限随农场转移，当前游戏内挂单将失效。':'')
      show('免费授予','<p>'+esc(name(item))+' · '+esc(item.key)+'</p><p class="mono">'+esc(read.subject)+
        '</p><div class="notice warn">'+impact+'</div>','previewAccess','预览授予',btn('accessAgain','重新查询')+back())
      bind('catalogBack',home)
      bind('accessAgain',()=>lookup(item))
      bind('previewAccess',()=>preview('grant',read.args,name(item),[[read.subject,'未解锁','已解锁'],['玩家支付',money(item.price),'0 SEED']],impact))
    })
    for(const field of ['unlockWallet','unlockFarm'])if(input(field))input(field).oninput=()=>{query('#accessResult').textContent=''}
  }
  return home()
}
