import {checkedVitality, displayRule, formGroups, parseVitality, ruleName, vitalitySummary} from './vitality-rules.mjs?v=f1938b596d85'
import {endpoints, publicRPC} from './token-rc7.mjs?v=f1938b596d85'
import {readVitalityRound, snapshotVitality, prepareVitality} from './vitality-chain-rc7.mjs?v=f1938b596d85'

// Three game days at 1×. Start from verified RC7 values, never from sandbox defaults.
export function balancedVitality(values){
  return checkedVitality(Object.assign([...checkedVitality(values)],{
    2:900, 3:6, 8:65, 10:70, 12:1000,
    15:250, 16:100, 17:200, 18:200, 19:200, 21:1000,
    30:36, 40:2000, 41:40,
  }))
}
export function vitalityChanges(before,after){
  return after.flatMap((n,i)=>n===before[i]?[]:[[ruleName(i),displayRule(before[i],i),displayRule(n,i)]])
}
export function mountVitality(root,{wallets,prefill=false}){
  const controller=new AbortController(),{signal}=controller
  const el=id=>root.querySelector('[data-v="'+id+'"]')
  const field=i=>root.querySelector('[data-rule="'+i+'"]')
  const inputs=formGroups(
    (i,name,opts)=>'<label>'+name.replaceAll('<','&lt;')+'<input data-rule="'+i+'" '+opts+'></label>',
    (name,hint,body)=>'<details><summary>'+name+'</summary><p class="sub" style="margin-bottom:12px">'+hint+
      '</p><div class="grid tri">'+body+'</div></details>')
  root.innerHTML=`
    <div class="row head"><h2>耐力与饱腹度</h2><button data-v="refresh" class="mini">刷新链上参数</button></div>
    <div class="pad stack" style="overflow-wrap:anywhere">
      <div data-v="info"></div>
      <p data-v="status" role="status" class="notice"></p>
      <fieldset data-v="edit" disabled style="min-width:0;border:0;padding:0;margin:0" class="stack">
        <div class="row">
          <div><b>调整全服参数</b><small>三日方案按 1× 约 90 分钟估算。普通农场约一餐一觉，离线饱腹自然降至 40 后停止。</small></div>
          <div class="tools"><button data-v="preset">预填三日方案</button><button data-v="reset" class="mini">还原链上值</button></div>
        </div>
        <div>${inputs}</div>
        <div class="tools"><label>管理员钱包<select data-v="provider"></select></label>
          <button data-v="review" class="primary">核对并模拟</button></div>
      </fieldset>
      <div data-v="preview" hidden>
        <h2 data-v="count"></h2>
        <div style="overflow-x:auto"><table><thead><tr><th>参数</th><th>链上值</th><th>拟调整为</th></tr></thead>
          <tbody data-v="diff"></tbody></table></div>
        <p class="sub" data-v="forecast"></p>
      </div>
      <p class="sub">当前计时段按原速率结算到下次劳动、进食或睡眠状态变更。劳动按执行时参数扣费。修改餐点恢复量会使该餐点旧报价失效。只影响本轮，保留存档。清醒时不会自动扣耐力，吃饭与睡觉均不强制。</p>
      <div data-v="confirm" hidden>
        <p class="notice warn" data-v="target"></p>
        <div class="tools"><button data-v="send" class="primary">在钱包确认调整</button><button data-v="cancel">返回修改</button></div>
      </div>
    </div>`
  const providers=Array.from(wallets)
  if(!providers.length&&window.ethereum)providers.push([window.ethereum,'浏览器钱包'])
  for(const [i,[,name]] of providers.entries())el('provider').add(new Option(name,String(i)))
  if(!providers.length)el('provider').add(new Option('未检测到钱包',''))
  let m,prior,plan,busy=false,changed=false
  const say=msg=>{el('status').textContent=msg}
  const provider=()=>providers[Number(el('provider').value)]?.[0]
  const controls=()=>{
    el('edit').disabled=busy||!prior||!!plan
    el('refresh').disabled=busy||!!plan
    el('review').disabled=!providers.length||!changed
    el('confirm').hidden=!plan
    for(const key of ['send','cancel'])el(key).disabled=busy
  }
  function preview(){
    const next=parseVitality(i=>field(i).value)
    const diff=vitalityChanges(prior.values,next)
    changed=diff.length>0
    el('preview').hidden=!changed
    el('count').textContent='待调整 · '+diff.length+' 项'
    el('diff').replaceChildren()
    for(const row of diff){
      const tr=el('diff').insertRow()
      for(const value of row)tr.insertCell().textContent=value
    }
    el('forecast').textContent=vitalitySummary(next)
    return next
  }
  function update(){
    try{
      preview()
      say((changed?'已预填，请核对下方差异。尚未提交。':'当前显示链上值。')+
        (providers.length?'':'未检测到钱包，请用管理员钱包浏览器打开此页。'))
    }catch(err){changed=false;el('preview').hidden=true;say(err.message)}
    controls()
  }
  function fill(values){
    values.forEach((n,i)=>{field(i).value=displayRule(n,i)})
    update()
  }
  function display(snapshot,usePreset){
    prior=snapshot
    el('info').textContent='RC7 · 区块 #'+Number(prior.block)+' · 规则 v'+prior.revision+
      ' · 管理员 '+prior.owner+'。'+vitalitySummary(prior.values)
    if(usePreset)applyPreset()
    else fill(prior.values)
  }
  function applyPreset(){
    try{fill(balancedVitality(prior.values))}
    catch(e){fill(prior.values);say('预设与当前参数冲突，已还原链上值。'+e.message)}
  }
  const run=fn=>async()=>{
    if(busy||signal.aborted)return
    busy=true
    controls()
    try{await fn()}catch(e){
      plan=null
      say(e.message||'操作失败，请刷新核对。')
      if(!signal.aborted)el('status').scrollIntoView?.({block:'center'})
    }
    finally{busy=false;controls()}
  }
  function clear(){
    prior=null
    changed=false
    el('info').textContent=''
    el('preview').hidden=true
    for(const input of root.querySelectorAll('[data-rule]'))input.value=''
  }
  const load=run(async()=>{
    clear()
    say('正在核对玩家端部署清单和链上规则…')
    m=await readVitalityRound(signal)
    let err
    const sources=endpoints.map(url=>publicRPC(url,signal))
    if(provider())sources.push((method,params=[])=>provider().request({method,params}))
    for(const send of sources){
      signal.throwIfAborted()
      try{
        const view=await snapshotVitality(m,send)
        display(view,prefill)
        prefill=false
        return
      }catch(e){err=e}
    }
    throw Error('未读到 RC7 规则，已禁止提交。请检查 Base Sepolia 网络后刷新。'+(err?.message||''))
  })
  el('refresh').onclick=load
  el('edit').oninput=event=>{if(event.target.matches('[data-rule]'))update()}
  el('reset').onclick=()=>fill(prior.values)
  el('preset').onclick=applyPreset
  el('review').onclick=run(async()=>{
    const next=preview()
    say('正在核对管理员、合约和最新版本，并模拟交易…')
    plan=await prepareVitality(m,provider(),prior,next,signal)
    el('target').textContent='Base Sepolia · VillageEconomy '+prior.village+
      ' · setVitalityRules · 版本 '+prior.revision+' → '+(prior.revision+1n)+
      '。适用本轮所有钱包。金额 0 ETH，仅支付测试网 Gas。'
    say('模拟通过，请核对变更后在管理员钱包确认。')
    el('confirm').hidden=false
    el('confirm').scrollIntoView({block:'center'})
  })
  el('cancel').onclick=()=>{plan=null;controls();say('已取消，尚未发送。')}
  el('send').onclick=run(async()=>{
    const wallet=provider()
    const {results:[result]}=await plan.send(r=>say(r.hash?'正在核验交易 · '+r.hash:'等待管理员钱包确认…'))
    plan=null
    if(result.status==='failed')throw Error(result.error)
    clear()
    if(result.status!=='confirmed')throw Error((result.error||'回执待核验')+' · 请先核对钱包记录并刷新，避免重复提交。'+(result.hash||''))
    const msg='调整已生效 · 区块 #'+result.block+' · '+result.hash
    try{
      display(await snapshotVitality(m,(method,params=[])=>wallet.request({method,params}),'0x'+result.block.toString(16)),false)
    }catch{say(msg+' · 请刷新查看参数。');return}
    say(msg)
    el('status').scrollIntoView?.({block:'center'})
  })
  load()
  return ()=>controller.abort()
}
