// Only the native Dashboard review can open the wallet. This panel selects
// one owned NFT and one supported upgrade. Totals are absolute.
export function farmUnlockPanel({live,show,dialog,btn,esc,formOp,review,getAddress,canGrant,current,readFarmUnlocks,grantChoices,kind=0}) {
  const title=['玩家农场解锁','农田解锁','牧栏解锁','自动喂食槽解锁','路线修复'][kind]
  const at=selector=>dialog.querySelector(selector)
  const button=name=>at('[data-act="'+name+'"]')
  const active=node=>node.isConnected && dialog.open && current()
  const warning='解锁后无法撤销，进度随农场转让，已有挂单将失效。玩家无需支付 SEED，不消耗工具耐久、耐力或饱腹度。管理员只付网络费。'
  if(!live)return show(title,'<p>请连接链上轮次后查询玩家农场。沙盒无法为玩家解锁。</p>')

  function lookup(previous='') {
    show(title,'<label>玩家钱包地址<input name="plotPlayer" placeholder="0x…" autocomplete="off" spellcheck="false" value="'+
      esc(previous)+'"></label><p class="sub">按持有人查询，包括未装配的农场。查询无需签名。</p>'+
      '<div role="status" id="plotStatus"></div>', 'lookupGrant','查询农场')
    const input=at('[name="plotPlayer"]'),search=button('lookupGrant'),status=at('#plotStatus')
    input.focus()
    input.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();search.click()}
    }
    search.onclick=async e=>{
      e.stopPropagation()
      if(search.disabled||!active(input))return
      at('.err').textContent=''
      status.textContent=''
      let player
      try {
        const raw=input.value.trim()
        if(!/^0x[a-fA-F0-9]{40}$/.test(raw)||/^0x0{40}$/.test(raw))throw Error()
        player=getAddress(raw)
      } catch {
        at('.err').textContent='请输入有效的钱包地址，不能使用零地址。'
        return
      }
      search.disabled=input.disabled=true
      status.textContent='正在核对农场持有人和解锁进度…'
      try {
        const farms=await readFarmUnlocks(live.contracts,player)
        if(!active(input))return
        if(!farms.length)status.textContent='该钱包当前没有农场 NFT。'
        else choose(player,farms)
      } catch(error) {
        if(!active(input))return
        status.textContent=''
        at('.err').textContent=error.message||'查询失败，请重试。'
      } finally {
        search.disabled=input.disabled=false
      }
    }
  }

  function choose(player,farms) {
    const regions=['','平原','海岸','雪山']
    const options=farms.map(f=>'<option value="'+esc(f.id)+'">'+regions[f.region]+'农场 #'+esc(f.id)+'</option>').join('')
    show(title,'<div class="sub">玩家钱包地址</div><p class="mono">'+esc(player)+'</p><hr>'+
      '<div class="stack"><label>农场 NFT<select name="grantFarm">'+(farms.length>1?'<option value="">请选择一座农场</option>':'')+
      options+'</select></label><p role="status" class="sub" id="plotStatus"></p>'+
      '<div class="grid" id="grantControls"><label>解锁项目<select name="grantItem"></select></label>'+
      '<label id="grantTotal">解锁后总数<select name="grantTarget"></select></label></div>'+
      (canGrant?'<div class="notice warn">'+warning+'</div>':'<div class="notice">当前钱包只可查询，解锁需要家园管理员签名。</div>')+
      '</div>','previewGrant','预览更改',btn('changeGrantPlayer','重新查询')+btn('grantAll','一键开满'))
    const picker=at('[name="grantFarm"]'),item=at('[name="grantItem"]'),target=at('[name="grantTarget"]')
    const again=button('changeGrantPlayer'),all=button('grantAll'),preview=button('previewGrant')
    const selected=()=>farms.find(f=>String(f.id)===picker.value)
    const key=choice=>choice.kind+'-'+choice.slot
    const unit=choice=>choice.kind===1?' 块':choice.kind===2?' 栏':''
    const status=(choice,n)=>choice.max>1?n+unit(choice):choice.kind===4?(n?'已修复':'未修复'):(n?'已解锁':'未解锁')
    const progress=choice=>choice.label+' '+(choice.max>1?choice.current+'/'+choice.max:status(choice,choice.current))
    const available=choice=>choice.current<choice.max
    let choices=[]
    const picked=()=>choices.find(c=>key(c)===item.value&&available(c))
    again.onclick=e=>{e.stopPropagation();if(active(picker))lookup(player)}
    item.onchange=()=>{
      const choice=picked()
      at('.err').textContent=''
      const multiple=canGrant&&choice&&choice.max>1
      preview.disabled=!canGrant||!choice
      all.hidden=all.disabled=target.disabled=at('#grantTotal').hidden=!multiple
      if(multiple)all.textContent='一键开满 '+status(choice,choice.max)
      target.innerHTML=!multiple?'':Array.from({length:choice.max-choice.current},(_,index)=>{
        const total=choice.current+index+1
        return '<option value="'+total+'">'+status(choice,total)+'（增加 '+(index+1)+unit(choice)+'）</option>'
      }).join('')
    }
    picker.onchange=()=>{
      const farm=selected()
      choices=farm?grantChoices(farm).filter(x=>(!kind||x.kind===kind)&&(!live.contracts.UnlockCatalog||x.kind!==4)):[]
      const first=choices.find(available)
      at('#plotStatus').textContent=!farm?'':!choices.length?'请先解锁牧栏。':choices.map(progress).join(' · ')+
        (!first?' · 已全部解锁':!farm.pens?' · 开通牧栏后可解锁自动喂食槽':'')
      at('#grantControls').hidden=item.disabled=!canGrant||!first
      item.innerHTML=choices.map(c=>'<option value="'+esc(key(c))+'"'+(available(c)?'':' disabled')+'>'+
        esc(progress(c))+'</option>').join('')
      item.value=first?key(first):''
      item.onchange()
    }
    picker.onchange()
    if(!canGrant)return
    async function quote(e,toLimit) {
      e.stopPropagation()
      const farm=selected(),choice=picked()
      if(!active(picker)||preview.disabled||!farm||!choice||toLimit&&all.disabled)return
      const {kind,slot,current:expected,max,label}=choice
      const total=toLimit||max===1?max:Number(target.value)
      if(!Number.isInteger(total)||total<=expected||total>max)return
      const nodes=Array.from(dialog.childNodes),pos=dialog.scrollTop
      const controls=[picker,item,target,again,all,preview],disabled=controls.map(node=>node.disabled)
      controls.forEach(node=>node.disabled=true)
      try {
        await review(formOp('Homestead','grantUnlock',[player,farm.id,kind,slot,expected,total],
          regions[farm.region]+'农场 #'+farm.id+' · '+label,
          [[label,status(choice,expected),status(choice,total)]],
          {impact:'持有人 '+player+'。'+warning,warning:true}),()=>{
          dialog.replaceChildren(...nodes)
          dialog.scrollTop=pos
        })
      } catch(error) {
        if(active(picker))at('.err').textContent=error.message||'预览失败，请重新查询。'
      } finally {
        controls.forEach((node,i)=>node.disabled=disabled[i])
      }
    }
    preview.onclick=e=>quote(e,false)
    all.onclick=e=>quote(e,true)
  }
  lookup()
}
