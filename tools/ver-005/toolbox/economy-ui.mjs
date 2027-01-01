import {mealItems, dishRole, dishEffect, defaultBeer, beerLabels, checkedBeer, beerSummary, defaultVitality, formGroups, displayRule, parseVitality, foodIds, nutrition, vitalitySummary, fullMinutes, satietyPreview, staminaPreview, routinePreview} from './vitality-rules.mjs'
import {checkedDemand,demandForecast,treasuryForecast, economy, issuance, quote, kitchenForecast, tavernGoods,mealTitles,menuQuote,villageForecast,villageDefaults} from './economy.mjs'

const wheat = 'Farm/1/4000'
const kitchenFields=['每日上限 · 餐','每餐小麦','每餐鸡蛋','每餐牛奶 · 0 可选']
const cycleFields=['春','夏','秋','冬','日腐损']
const recipeFields=['小麦','鸡蛋','牛奶','草莓','水壶与水桶减损','取水节省','首次浇水进度','驯服率相对加成','持续秒数','加价']
const categories=['NPC 委托','活体回收','活动']
const ingredients=[4000,6000,6001]
const stock = [1600,400,800,240,500,80,300,824,260,135,60,90,300,110,65,80,441,80,85,80,160,60,45,55,50,50,50]
const initialPrices = [4,6,7,9,8,25,11,5,9,18,42,26,8,20,37,34,10,37,21,26,11,27,33,33,30,39,46]
const demand = [600,250,400,200,300,100,200,500,200,100,50,75,250,100,50,50,400,75,100,80,100,60,50,50,50,50,50]
const goodsIds = stock.map((_,i)=>i<16?4000+i:5984+i)
function sample(){
  return {...villageDefaults(goodsIds),vitality:[...defaultVitality],beer:[...defaultBeer],schema:1,cap:240000,supply:77000,rateBps:75,activityBps:10000,target:13,
    cpiBps:10000,dayLimit:1000,taxBps:100,p2pBps:200,income:10000,
    shares:[7500,1000,500,500,500],pools:Object.fromEntries(goodsIds.map((id,i)=>
      ['Farm/1/'+id,{stock:stock[i],reserve:stock[i]*initialPrices[i]}]))}
}
const coins = n => {
  const c=BigInt(n)
  return String(c/100n)+(c%100n?'.'+String(c%100n).padStart(2,'0').replace(/0$/,''):'')
}
const cents = n => BigInt(n)*100n
const labels = ['商品池','公共预算','战略储备','运营','销毁']
const fields = {
  taxBps:'官方交易税 · bp', p2pBps:'玩家市场税 · bp', income:'待分配净收入',
  cap:'最大存量', supply:'已发行存量', dayLimit:'每日发行上限',
  rateBps:'基础日率 · bp', target:'目标活跃农场', activityBps:'活跃度 · bp', cpiBps:'物价指数 × 100'
}
const numeric = (id, label) => `<label>${label}<input id="${id}" inputmode="numeric" autocomplete="off" maxlength="16"></label>`
const metric = (id, label) => `<div>${label}<strong id="${id}">—</strong></div>`
const price = (x,y) => {
  const n = 10000n * BigInt(y) / BigInt(x)
  return n === 0n ? '<0.0001' : (n/10000n + '.' + String(n%10000n).padStart(4,'0')).replace(/\.?0+$/,'')
}
function vitalityControls(){
  return '<details id="vitality"><summary>人物状态 · 体力、饱腹与睡眠</summary><section>'+
    '<p id="vitalityHint" aria-live="polite"></p>'+
    formGroups(
      (i,name,opts)=>'<label>'+name.replaceAll('<','&lt;')+'<input id="vitality'+i+'" '+opts+'></label>',
      (name,hint,fields)=>'<details'+(name.startsWith('体力')?' open':'')+'><summary>'+name+'</summary><section>'+
        '<p>'+hint+'</p><div class="grid">'+fields+'</div></section></details>')+
    '<p id="vitalityError" role="alert"></p><nav><button type="button" id="saveVitality">保存并同步整份试算</button>'+
    '<button type="button" id="undoVitality">重置人物默认值</button></nav>'+
    '<p id="vitalityNotice" role="status"></p></section></details>'
}
const styles = `
  :host{display:block;margin:14px 0;min-width:0;color:#f4f6ef;color-scheme:dark;font:14px/1.45 system-ui,sans-serif;text-align:left;font-variant-numeric:tabular-nums}
  *{box-sizing:border-box;min-width:0}
  details{background:#142339;border:1px solid #435978;border-radius:12px;overflow-wrap:anywhere}
  summary{padding:13px 15px;cursor:pointer;font-weight:700;color:#ffe1a0}
  section{padding:0 15px 14px}
  p{margin:5px 0 10px;color:#c3cddc;font-size:13px}
  p:empty{display:none}
  h4{font-size:14px;margin:14px 0 6px;padding-top:10px;border-top:1px solid #344962;color:#f4f6ef}
  input,select,button{font:inherit;min-height:40px;border:1px solid #58718e;border-radius:7px;background:#0d1a2b;color:white;padding:7px 9px}
  :focus-visible{outline:2px solid #8ff5e0;outline-offset:2px}
  label,.facts{font-size:13px;color:#c3cddc}
  input,select{display:block;width:100%;margin-top:4px;font-size:16px}
  strong{display:block;font-size:16px;color:#fff;font-weight:600}
  #total,#mint,#unit{color:#8ff5e0}
  .grid,.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(128px,100%),1fr));gap:10px;margin:9px 0}
  .facts{background:#0d1a2b;padding:12px;border-radius:8px;grid-template-columns:repeat(auto-fit,minmax(min(102px,100%),1fr))}
  nav{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 4px}
  button{cursor:pointer}
  button:first-child{color:#142339;background:#8ff5e0;font-weight:bold}
  button:disabled{cursor:default;opacity:.48}
  #error,#demandError,#vitalityError,#beerError,#menuError{color:#ffb59d}
  #demandPanel,#vitality,#brewery,#paidMenu{scroll-margin-top:120px}
  #paidMenu summary:focus-visible{outline-offset:-3px;border-radius:12px}
  .dish{border-top:1px solid #344962;padding:10px 0}
  .dish strong{font-size:15px;color:#ffe1a0}
  .dish p{line-height:1.6;margin:3px 0;white-space:pre-line}
  .dish summary{font-size:13px;color:#8ff5e0;padding:8px 10px}
  .dish details{margin-top:7px}
  #compare,#usage{white-space:pre-line;line-height:1.75}
  #demandNotice,#menuNotice{color:#8ff5e0}
  #brewery{margin-top:10px}
  #brewery summary:focus-visible{outline-offset:-3px;border-radius:12px}
  #brewery p{line-height:1.6}
  #brewery nav{margin:12px 0}
  #vitality details{border-radius:6px;margin:6px 0}
  #vitalityNotice,#beerNotice{color:#8ff5e0}
  #message{color:#8ff5e0}
`

class EconomyView extends HTMLElement {
  constructor(){
    super()
    this.attachShadow({mode:'open'})
  }
  async connectedCallback(){
    const bs = window.BS
    await bs.ready
    if(!this.isConnected || this.off)return
    this.bs = bs
    this.admin = this.getAttribute('mode')==='admin'
    this.asset = this.getAttribute('mode')==='asset'
    this.editor = !this.admin && !this.asset
    const choices = bs.list().filter(a=>/^Farm\/1\/(400\d|401[0-5]|600\d|6010)$/.test(a.key))
    const selected = this.getAttribute('asset') || bs.selected
    this.key = choices.some(a=>a.key===selected) ? selected : wheat
    const expanded = !this.admin || new URL(location.href).searchParams.get('economy')==='1'
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(styles)
    this.shadowRoot.adoptedStyleSheets = [sheet]
    this.shadowRoot.innerHTML = `
      <details ${expanded?'open':''}>
        <summary>${this.asset?'商品池报价':'SEED · 市场与财政试算'}　·　${this.asset?'只读':'Genesis 13'}</summary>
        <section>
          <p>本机试算 v<span id="revision"></span> · <span id="source"></span></p>
          <p>${this.asset?'此报价独立于 NFT 属性。':'基于 Genesis 13 开服配置。各商品单独试算，不合并资金。金额以 SEED 计，无链上操作。'}</p>
          ${this.admin?vitalityControls():this.editor?'<p id="vitalityHint"></p>':''}
          <p id="food"></p>
          ${this.asset?'':`<div class="grid">
            <label>商品<select id="item"></select></label>
            <label>玩家操作<select id="side"><option value="sell">卖给官方</option><option value="buy">向官方买入</option></select></label>
            ${numeric('quantity','数量 · 份')}
          </div>`}
          ${this.admin?`<div class="grid">${numeric('stock','商品库存')}${numeric('reserve','池内 SEED')}${numeric('taxBps',fields.taxBps)}</div>`:''}
          <div class="facts">
            ${this.admin?'':metric('stock','商品库存')+metric('reserve','池内 SEED')+metric('taxBps','单次税率 · bp')}
            ${metric('unit','单价 · SEED')}
            ${this.asset?'':metric('gross','税前总额')+metric('tax','交易税')+metric('total','<span id="direction">玩家实收</span>')}
          </div>
          <p id="projection" aria-live="polite"></p>
          ${this.admin?`<details id="demandPanel"><summary>村庄委托与补池 · 需求试算</summary><section>
            <p>两项门槛默认均为开池库存的 1%（100 基点）。库存达到开池量加缓冲后，暂停该品种新单。已接单、浇水、饲料和肥料委托不变。</p>
            <div class="grid">${numeric('buffer','库存缓冲 · 0–5000 基点')}${numeric('volume','最低成交量 · 0–1000 基点')}</div>
            <p>0 表示不设对应门槛。双向成交合计达到最低量且较少一侧超过 30% 时，日结暂停补池。解除仍需人工复核。</p>
            <div class="grid">${numeric('trialBuys','本期买入 · 份')}${numeric('trialSells','本期卖出 · 份')}</div>
            <p>本期买卖量只用于当期预警演算，不修改库存，不写入草稿。</p>
            <p id="demandHint" aria-live="polite"></p>
            <p id="demandError" role="alert"></p>
            <label>要载入的盛宴方案<select id="feastTrial">
              <option value="light">默认 · 3 麦 1 蛋 1 莓</option>
              <option value="standard">对照 · 4 麦 2 蛋 1 莓</option>
            </select></label>
            <p>两种方案均持续 3 小时，加价 10%。按开池库存估算，默认 36.41 SEED，对照 51.91 SEED，实际价格随商品池变化。</p>
            <nav><button type="button" id="trialDemand">载入试算</button><button type="button" id="saveDemand">保存并同步整份试算</button></nav>
            <p id="demandNotice" role="status"></p>
          </section></details>`:'<p id="demandHint"></p>'}
          ${this.asset?'':`<h4>酒馆日用 · UTC</h4>
            ${this.admin?`<div class="grid">${kitchenFields.map((k,i)=>numeric('meal'+i,k)).join('')}</div>`:''}`}
          <p id="kitchen"></p>
          ${this.admin?`<details><summary>当前商品 · 季节需求与腐损</summary><section>
              <p>春夏秋冬需求倍率 8000–13000 bp，日腐损 0–500 bp。只扣减日用后的超额库存。</p>
              <div class="grid">${cycleFields.map((n,i)=>numeric('cycle'+i,n+' · bp')).join('')}</div>
            </section></details>`:''}
          <p id="season"></p>
          ${this.asset?'':`<details id="paidMenu"><summary>酒馆付费菜单 · 5 道料理</summary><section>
            <p>按试算库存逐份估价，金额为 SEED。游戏价格以游玩时的库存为准。增益生效期间不能再次点餐，可以喝啤酒或直接进食。</p>
            ${mealTitles.map((name,i)=>`<div class="dish"><strong>${name}</strong><p id="quote${i}"></p>
              ${this.admin?`<details><summary>调整${name}的配方与效果</summary><section>
                <p>每种原料 0–20 份，用料和效果各至少一项非零。四项效果上限依次为 5000、5000、1000、3000 bp。时长 60–86400 秒，加价 0–5000 bp。</p>
                <div class="grid">${recipeFields.map((n,j)=>numeric('dish'+i+'-'+j,n+(j<4?' · 份':j===8?'':' · bp'))).join('')}</div>
              </section></details>`:''}</div>`).join('')}
            <p>售出后原料不足开池量一半时，暂停相应餐点。</p>
            <h4>背包补给 · 每份含税采购成本</h4>
            <p id="compare"></p>
            <p>啤酒按购买酿造所需小麦计价。自带小麦免加工费，玩家转售价另计。</p>
            ${this.admin?`<p id="menuError" role="alert"></p><nav><button type="button" id="saveMenu">保存并同步整份试算</button>
              <button type="button" id="editRecovery">调整即时恢复量</button>
              <button type="button" id="undoMenu">载入五道菜默认值</button></nav><p id="menuNotice" role="status"></p>`:''}
          </section></details>`}
          ${this.asset?'':`<details id="brewery"><summary>酒馆酿造 · 小麦啤酒 #6100</summary><section>
            <p id="beerHint" aria-live="polite"></p>
            ${this.admin?`<div class="grid">${beerLabels.map((n,i)=>numeric('beer'+i,n)).join('')}</div>
              <p>每杯需 1–100 份小麦，恢复值各 0–1,000 点，至少一项为正。间隔上限 86,400 秒，填 0 可关闭冷却。</p>
              <p id="beerError" role="alert"></p><nav><button type="button" id="saveBeer">保存并同步整份试算</button>
              <button type="button" id="undoBeer">重置酿造默认值</button></nav><p id="beerNotice" role="status"></p>`:''}
            <p>自带小麦，每批可酿 1–100 杯，免加工费。成品在背包中叠放，可单杯饮用或在玩家市场自主定价。饮用与酒馆餐点互不冲突。</p>
          </section></details>`}
          <p id="usage"></p>
          <p id="error" role="alert"></p>
          ${this.editor?`<nav><button type="button" id="trade">模拟成交</button><button type="button" id="reset">重置本轮</button></nav>`:''}
          <p id="message" role="status"></p>
          ${this.asset?'':`
            <h4>每日发行 · UTC</h4>
            ${this.admin?`<p>100 bp = 1%。物价指数 100 填 10000，填 0 暂停物价对照。发行额按整枚计算，交易和分账精确到 0.01 SEED。</p>
            <div class="grid">${Object.keys(fields).slice(3).map(k=>numeric(k,fields[k])).join('')}</div>`:''}
            <div class="facts">${metric('room','剩余空间')}${metric('mint','基础发行额度')}${metric('shadow','物价对照值')}</div>
            <p>按输入的活跃度试算发行上限，实际发行还受缺口约束。物价对照值仅供观察。</p>
            <h4>国库分配 · SEED</h4>
            ${this.admin?`<div class="grid">${numeric('p2pBps',fields.p2pBps)}${numeric('income',fields.income)}</div>
              <p>分配比例合计 10000 bp。玩家市场单独计税，官方报价不叠收。</p>
              <div class="grid">${labels.map((l,i)=>numeric('share'+i,l+' · bp')).join('')}</div>`:''}
            <p id="budget"></p>
            ${this.admin?`<div class="grid">${categories.map((l,i)=>numeric('fund'+i,l+' · bp')).join('')}</div>`:''}
            <p id="public"></p>
            <div class="facts">${labels.map((l,i)=>metric('part'+i,l)).join('')}${metric('remainder','未分配尾差')}</div>
            ${this.admin?`<nav><button type="button" id="save">保存并同步试算</button><button type="button" id="reset">载入已保存</button><button type="button" id="example">载入Genesis 13 默认值</button></nav>
              <p>仅同步到此浏览器的 Editor 和 NFT Studio。切换页面前请保存。</p><p id="notice" role="status"></p>`:''}
          `}
        </section>
      </details>`
    if(!this.asset){
      for(const a of choices)this.el('item').add(new Option(a.nameZh||a.name,a.key))
      this.el('item').value = this.key
      this.el('quantity').value = '100'
      this.el('reset').onclick = ()=>this.load()
      this.el('item').onchange = ()=>{
        this.key = this.el('item').value
        this.loadPool()
      }
      this.shadowRoot.querySelector('section').oninput = e=>{
        if(e.target.id==='item'||e.target.id==='feastTrial')return
        if(this.admin && !['quantity','side','trialBuys','trialSells'].includes(e.target.id)){
          this.dirty = true
          this.put('notice','')
          if(['stock','reserve'].includes(e.target.id)){
            this.plan.pools[this.key] = {stock:this.number('stock'),reserve:this.number('reserve')}
          }
        }
        this.refresh()
      }
    }
    if(this.admin){
      this.el('example').onclick = ()=>this.load(true)
      this.el('trialDemand').onclick=()=>{
        if(this.saving||this.stale)return
        const [wheat,eggs]=this.el('feastTrial').value==='light'?[3,1]:[4,2]
        if(!window.confirm('仅载入沙盒草稿。库存缓冲与最低成交量各 1%，公共厨房牛奶可选。盛宴改为 '+wheat+' 小麦、'+eggs+' 鸡蛋、1 草莓，持续 3 小时，加价 10%。保留已设效果与其余参数。保存后才同步，不会发起交易。'))return
        this.el('buffer').value=100
        this.el('volume').value=100
        this.el('meal3').value=0
        for(const [i,n] of [[0,wheat],[1,eggs],[2,0],[3,1],[8,10800],[9,1000]])this.el('dish4-'+i).value=n
        this.dirty=true
        this.put('notice','已载入需求试算，保存后才会同步。')
        this.refresh()
      }
      this.el('save').onclick = this.el('saveDemand').onclick = this.el('saveMenu').onclick = this.el('saveBeer').onclick = this.el('saveVitality').onclick = ()=>this.save()
      this.el('editRecovery').onclick = ()=>{
        this.showVitality()
        const meals=this.el('vitality30').closest('details')
        meals.open=true
        meals.scrollIntoView({block:'center'})
        this.el('vitality30').focus({preventScroll:true})
      }
      this.el('undoMenu').onclick = ()=>{
        this.populateMenu(sample().menu)
        for(let i=30;i<40;i++)this.el('vitality'+i).value=displayRule(defaultVitality[i],i)
        this.dirty=true
        this.put('notice','已载入五道菜的默认值，含即时恢复。生食和啤酒参数保留，保存后才同步。')
        this.refresh()
      }
      this.el('undoBeer').onclick = ()=>{
        defaultBeer.forEach((v,i)=>{this.el('beer'+i).value=v})
        this.dirty=true
        this.put('notice','已重置酿造设置，保存后才同步。')
        this.refresh()
      }
      this.el('undoVitality').onclick = ()=>{
        this.populateVitality(defaultVitality)
        this.dirty=true
        this.put('notice','已重置人物设置，保存后才同步。')
        this.refresh()
      }
    }
    if(this.editor)this.el('trade').onclick = ()=>this.trade()
    this.load()
    if(this.admin&&new URL(location.href).searchParams.get('vitality')==='1')this.showVitality()
    if(this.admin&&new URL(location.href).searchParams.get('beer')==='1')this.showBeer()
    if(this.admin&&new URL(location.href).searchParams.get('demand')==='1')this.showDemand()
    if(this.admin&&new URL(location.href).searchParams.get('menu')==='1')this.showMenu()
    this.off = bs.on(e=>{
      if(e.topic!=='economy'||!e.remote)return
      if(this.admin && this.dirty){
        this.stale = true
        this.refresh()
      }else{
        this.load()
        this.put('message','已载入 Dashboard 新试算。')
      }
    })
  }
  disconnectedCallback(){
    this.off?.()
    this.off = null
  }
  el(id){return this.shadowRoot.getElementById(id)}
  put(id,value){
    this.el(id).textContent=value
    if(this.admin&&['notice','error'].includes(id))
      for(const group of ['vitality','beer','menu','demand'])this.el(group+(id==='notice'?'Notice':'Error')).textContent=value
  }
  showVitality(){this.expand('vitality')}
  showDemand(){this.expand('demandPanel')}
  showMenu(){this.expand('paidMenu')}
  showBeer(){this.expand('brewery')}
  expand(id){
    if(!this.admin)return
    const group=this.el(id)
    this.shadowRoot.querySelector('details').open=group.open=true
    group.querySelector('summary').focus({preventScroll:true})
    group.scrollIntoView({block:'start'})
  }
  populateMenu(menu){menu.forEach((dish,i)=>dish.flat().forEach((n,j)=>{this.el('dish'+i+'-'+j).value=n}))}
  populateVitality(values){values.forEach((n,i)=>{this.el('vitality'+i).value=displayRule(n,i)})}
  lockSave(locked){this.el('saveDemand').disabled=this.el('save').disabled=this.el('saveVitality').disabled=this.el('saveMenu').disabled=this.el('saveBeer').disabled=locked}
  number(id){
    const v = this.el(id).value.trim()
    return /^\d+$/.test(v) && Number.isSafeInteger(+v) ? +v : NaN
  }
  load(example=false){
    this.version = this.bs.version('economy')
    this.plan = example ? sample() : this.bs.read('economy') ?? sample()
    const defaults=sample()
    for(const k of ['demandRules','target','kitchen','budget','menu','seasonRules','vitality','beer'])this.plan[k]??=defaults[k]
    this.dirty = example
    this.stale = false
    this.put('revision',this.version)
    if(this.admin){
      this.populateVitality(this.plan.vitality)
      this.plan.beer.forEach((v,i)=>{this.el('beer'+i).value=v})
      for(const k of Object.keys(fields))this.el(k).value = this.plan[k]
      this.el('buffer').value=this.plan.demandRules[0]
      this.el('volume').value=this.plan.demandRules[1]
      this.plan.kitchen.forEach((v,i)=>{this.el('meal'+i).value=v})
      this.plan.budget.forEach((n,i)=>{this.el('fund'+i).value=n})
      this.populateMenu(this.plan.menu)
      this.plan.shares.forEach((v,i)=>{this.el('share'+i).value=v})
      this.put('notice',example?'示例已载入，保存后才覆盖本机试算。':'')
    }
    this.loadPool()
  }
  loadPool(){
    this.pool = this.plan.pools[this.key] || sample().pools[wheat]
    this.buys=this.sells=0n
    if(this.admin)this.el('trialBuys').value=this.el('trialSells').value=0
    this.put('message','')
    if(this.admin){
      this.plan.seasonRules[this.key.split('/').at(-1)].forEach((n,i)=>{this.el('cycle'+i).value=Number.isNaN(n)?'':n})
      for(const k of ['stock','reserve'])this.el(k).value=Number.isNaN(this.pool[k])?'':this.pool[k]
    }
    if(this.editor)this.market = null
    this.refresh()
  }
  readPlan(){
    for(const k of Object.keys(fields))this.plan[k]=this.number(k)
    this.plan.shares=labels.map((_,i)=>this.number('share'+i))
    const p=this.plan
    p.beer=checkedBeer(beerLabels.map((_,i)=>this.number('beer'+i)))
    p.vitality=parseVitality(i=>this.el('vitality'+i).value)
    p.demandRules=checkedDemand([this.number('buffer'),this.number('volume')])
    p.budget=categories.map((_,i)=>this.number('fund'+i))
    if(p.budget.reduce((a,b)=>a+b)!==10000)throw Error('三项公共预算权重须合计 10000 bp。')
    p.menu=mealTitles.map((name,i)=>{
      const values=recipeFields.map((_,j)=>this.number('dish'+i+'-'+j))
      const units=values.slice(0,4),buffs=values.slice(4,8)
      if(!units.some(Boolean)||!units.every(n=>n<=20)||!buffs.some(Boolean)||!buffs.every((n,j)=>n<=[5000,5000,1000,3000][j])||
        !(values[8]>=60&&values[8]<=86400&&values[9]<=5000))throw Error('请核对'+name+'的用料、效果、时长和加价。')
      return [units,buffs,values[8],values[9]]
    })
    p.seasonRules[this.key.split('/').at(-1)]=cycleFields.map((_,i)=>this.number('cycle'+i))
    for(const [id,rule] of Object.entries(p.seasonRules))
      if(!rule.every((n,i)=>i===4?n<=500:n>=8000&&n<=13000))throw Error('#'+id+' 季节倍率或腐损率超出范围。')
    p.kitchen=kitchenFields.map((_,i)=>this.number('meal'+i))
    if(!p.kitchen.every((v,i)=>Number.isInteger(v)&&v>=(i===1||i===2?1:0)&&v<=(i?100:1000)))
      throw Error('酒馆上限须为 0–1,000 餐，小麦和鸡蛋各 1–100 份，牛奶 0–100 份。')
    if(!Object.keys(fields).every(k=>Number.isSafeInteger(p[k])))throw Error('参数请填非负整数。')
    if(!p.target||p.target>65535)throw Error('目标活跃农场数应在 1–65535 之间。')
    if(!p.cap || p.supply>p.cap)throw Error('最大存量须大于零，并且不低于已发行存量。')
    if(p.rateBps>10000||p.activityBps>10000||p.taxBps>=10000||p.p2pBps>=10000)
      throw Error('日率和活跃度最多 10000 bp，税率须低于 10000 bp。')
    if(p.shares.reduce((a,b)=>a+b,0)!==10000)throw Error('五项分配须合计 10000 bp。')
    for(const [key,pool] of Object.entries(p.pools)){
      const id = key.split('/').at(-1)
      if(!(pool.stock>0 && pool.reserve>0))throw Error('#'+id+' 的库存和池内 SEED 须为正整数。')
      if(pool.reserve+p.income>p.supply)throw Error('#'+id+' 的池内 SEED 与净收入之和超过发行存量。')
    }
  }
  refresh(){
    this.put('error','')
    if(this.admin)this.el('trialDemand').disabled=this.saving||this.stale
    for(const id of ['demandHint','kitchen','season','usage','food'])this.put(id,'')
    if(!this.asset){
      this.put('vitalityHint','')
      this.put('beerHint','')
      this.put('compare','')
      this.put('public','')
      mealTitles.forEach((_,i)=>this.put('quote'+i,''))
    }
    this.put('source',this.dirty?'有未保存的试算':this.version?'Dashboard 已保存':'Genesis 13 默认值')
    if(!this.plan.pools[this.key])this.el('source').append(' · 此商品暂借小麦示例')
    if(this.admin){
      this.lockSave(true)
      if(this.stale)this.put('notice','另一页已更新，请载入已保存版本后重试。')
    }
    if(this.editor)this.el('trade').disabled=true
    if(!this.asset){
      for(const id of ['unit','gross','tax','total','room','mint','shadow','remainder',...labels.map((_,i)=>'part'+i)])this.put(id,'—')
      this.put('budget','')
      this.put('projection','')
    }
    try{
      if(this.admin)this.readPlan()
      const p=this.plan
      if(!this.asset){
        this.put('vitalityHint',vitalitySummary(p.vitality))
        this.put('beerHint',beerSummary(p.beer))
      }
      const pool = p.pools[this.key] || this.pool
      if(this.editor && !this.market && pool.reserve+p.income<=p.supply){
        this.market = economy({...p,...pool,cap:cents(p.cap),supply:cents(p.supply),dayLimit:cents(p.dayLimit),reserve:cents(pool.reserve),unallocated:cents(p.income),delay:1,day:0,market:0,usdc:0})
      }
      const state = this.market?.snapshot() || {...pool,reserve:cents(pool.reserve),taxBps:p.taxBps}
      if(!this.admin)for(const k of ['stock','reserve','taxBps'])this.put(k,k==='reserve'?coins(state[k]):state[k])
      this.put('unit',price(BigInt(state.stock)*100n,state.reserve))
      const id=Number(this.key.split('/').at(-1)),ingredient=ingredients.indexOf(id)
      const food=foodIds.indexOf(id)
      const buys=this.admin?this.number('trialBuys'):this.buys,sells=this.admin?this.number('trialSells'):this.sells
      if(this.admin&&(!Number.isSafeInteger(buys)||!Number.isSafeInteger(sells)))throw Error('本期买入和卖出请填非负整数。')
      const guard=demandForecast(id,{stock:state.stock,x:stock[goodsIds.indexOf(id)],buys,sells},p.demandRules)
      const order=guard.eligible?(guard.trigger===null?'未设委托库存门槛':(guard.hold?'暂停新委托':'可发新委托')+' · 库存达 '+guard.trigger+' 份暂停'):'此商品无直接交货委托'
      this.put('demandHint',order+'。补池预警的最低成交量'+(guard.minimum?'为 '+guard.minimum+' 份':'不限')+'。'+
        (this.asset?'买卖中较少一侧须超过 30%。':'本期买卖合计 '+guard.total+' 份，'+(guard.alert?'日结将暂停补池，需复核。':'未触发双向预警。')))
      if(this.asset&&id===4000)this.put('food','酒馆酿造 · '+beerSummary(p.beer))
      if(food!==-1)this.put('food','直接进食每份 · '+nutrition(p.vitality,food))
      let kitchen=0n
      if(!this.asset||ingredient!==-1){
        const available=ingredients.map(n=>{
          const initial=BigInt(stock[goodsIds.indexOf(n)])
          const held=n===id?BigInt(state.stock):BigInt(p.pools['Farm/1/'+n]?.stock??initial)
          return held>initial?held-initial:0n
        })
        const [cap,w,e,m]=p.kitchen
        const {meals,used}=kitchenForecast(p.kitchen,13,available)
        kitchen=used[ingredient]??0n
        this.put('kitchen',this.asset?
          `酒馆每餐${ingredient===2&&!m?"有余量时最多配 1 份牛奶":"需要本品 "+p.kitchen[ingredient+1]+" 份"}，每日上限 ${cap} 餐。村庄日人均需求 ${demand[goodsIds.indexOf(id)]/100} 份。`:
          `每餐小麦 ${w}、鸡蛋 ${e}、牛奶 ${m||"可选（有余量时最多 1 份）"}，上限 ${cap} 餐。按 13 个活跃农场和当前超出开池量的库存，预计出餐 ${meals} 份，依次使用 ${used.join(' / ')}。村庄随后按剩余超额库存扣减。`)
      }
      const cycle=p.seasonRules[id],index=goodsIds.indexOf(id)
      const uses=cycle.slice(0,4).map((season,i)=>{
        const {used,spoiled}=villageForecast({stock:state.stock,opening:stock[index],kitchen,perPerson:demand[index],season,decay:cycle[4]})
        return cycleFields[i]+' '+season/100+'% · '+used+' / '+spoiled
      })
      this.put('season','按 13 人估算单日村庄日用 / 腐损，未计小数结转。'+uses.join('，')+'。日腐损率 '+cycle[4]/100+'%。')
      const pools={}
      for(const n of new Set([...tavernGoods,...foodIds])){
        const item=p.pools['Farm/1/'+n]
        if(id===n||item)pools[n]={...(id===n?state:{stock:item.stock,reserve:cents(item.reserve)}),opening:stock[goodsIds.indexOf(n)]}
      }
      const descriptions=p.menu.map((dish,i)=>{
        const q=menuQuote(dish,pools)
        const recipe=dish[0].flatMap((n,j)=>n?[recipeFields[j]+' × '+n]:[]).join('、')
        const costs=q?'成本 '+coins(q.cost)+' · 售价 '+coins(q.price)+' · 毛利 '+coins(q.profit):'原料不足或缺少商品池'
        return dishRole(dish[1])+' · '+nutrition(p.vitality,i+4)+'\n'+dishEffect(dish[1],dish[2])+'\n'+recipe+' · 加价 '+dish[3]/100+'%\n'+costs
      })
      if(this.asset){
        const pos=tavernGoods.indexOf(id)
        const uses=pos<0?[]:p.menu.flatMap(([u],i)=>u[pos]?[mealTitles[i]+'\n'+descriptions[i]]:[])
        this.put('usage',uses.length?'付费菜单 · SEED\n'+uses.join('\n\n'):'本品未列入付费菜单。')
        return
      }
      descriptions.forEach((detail,i)=>this.put('quote'+i,detail))
      const buy=(id,qty)=>{
        const pool=pools[id]
        return pool&&BigInt(pool.stock)>BigInt(qty)?coins(quote({...pool,taxBps:p.taxBps},'buy',qty).total)+' SEED':'库存不足'
      }
      const [wheat,foodGain,stamina]=p.beer
      this.put('compare',[...foodIds.map((n,j)=>mealItems[j]+' · '+buy(n,1)+' · '+nutrition(p.vitality,j)),
        '小麦啤酒 · '+buy(4000,wheat)+' · 饱腹 +'+foodGain+' · 体力 +'+stamina].join('\n'))
      const daily=issuance(p)
      this.put('room',daily.room)
      this.put('mint',daily.mint)
      this.put('shadow',daily.shadowMint??'暂无数据')
      const income=state.unallocated??cents(p.income)
      const budget=treasuryForecast(income,p.shares,p.budget)
      this.put('public','公共预算补入比例 · '+categories.map((n,i)=>n+' '+p.budget[i]/100+'%').join('，')+'。按开服余额 1400、400、200 和战略储备 1500 SEED 试算，超出分账容量的 '+coins(budget.overflow)+' SEED 返回商品池。')
      this.put('budget',`待分配 ${coins(income)} SEED · 玩家市场税 ${p.p2pBps} bp`)
      ;['market','npc','savings','ops','burn','unallocated'].forEach((k,i)=>this.put(i===5?'remainder':'part'+i,coins(budget[k])))
      if(this.admin)this.lockSave(this.saving||this.stale)
      const side=this.el('side').value, q=this.number('quantity')
      this.put('direction',side==='buy'?'玩家实付':'玩家实收')
      if(!(q>0))throw Error('请输入正整数数量。')
      if(side==='buy'&&q>=state.stock)throw Error('买入量须小于库存。')
      if(this.editor&&!this.market)throw Error('示例资金超过发行存量，请先为此商品设置储备。')
      const result = this.editor ? this.market.preview(side,q) : quote(state,side,q)
      for(const k of ['gross','tax','total'])this.put(k,coins(result[k]))
      this.put('projection',`成交后库存 ${result.stockAfter} 份 · 储备 ${coins(result.reserveAfter)} SEED`)
      if(this.editor){
        this.order=result
        if(side==='buy'&&result.total>state.outside)throw Error('池外 SEED 不足，无法模拟买入。')
        this.el('trade').disabled=false
      }
    }catch(error){
      this.put('error',error.message==='Zero net payment'?'税后实收为零，请增加出售数量。':error.message)
    }
  }
  trade(){
    try{
      const {total,side,tax}=this.order
      const state=this.market.trade(this.order,total)
      if(side==='buy')this.buys+=BigInt(this.order.quantity)
      else this.sells+=BigInt(this.order.quantity)
      this.refresh()
      this.put('message',`第 ${state.revision} 笔已模拟 · 上笔实${side==='buy'?'付':'收'} ${coins(total)} SEED，税款 ${coins(tax)} 已计入本轮净收入。切换商品会重置本轮。`)
    }catch{this.put('error','本次模拟未成交，请重新核对资金与报价。')}
  }
  async save(){
    if(this.saving||this.stale)return
    this.saving=true
    this.lockSave(true)
    this.el('reset').disabled=true
    this.el('example').disabled=true
    try{
      this.readPlan()
      this.dirty=false
      await this.bs.saveEconomy(this.plan,this.version)
      this.version=this.bs.version('economy')
      this.put('revision',this.version)
      this.put('notice',this.dirty?'已保存。后续编辑尚未同步。':'已同步本机试算。')
    }catch(error){
      this.dirty=true
      this.put('notice',error.message)
    }finally{
      this.saving=false
      this.el('reset').disabled=false
      this.el('example').disabled=false
      this.refresh()
    }
  }
}

customElements.define('bs-economy',EconomyView)

// Gameplay settings belong to the wallet. Never add a player's current values
// to the design, token metadata, or downloadable art.
class VitalityPreview extends HTMLElement {
  async connectedCallback(){
    await window.BS.ready
    if(!this.isConnected||this.off)return
    const linked=this.hasAttribute('asset')?null:document.getElementById('linkedAdmin')
    const render=()=>{
      const key=this.getAttribute('asset')||(linked?.href&&new URL(linked.href).searchParams.get('asset'))||window.BS.selected||''
      const [collection,generation,item]=key.split('/')
      const v=window.BS.read('economy')?.vitality??defaultVitality
      const en=this.lang==='en',house=collection==='Houses'&&generation==='1'&&/^[0-2]$/.test(item)
      this.hidden=!house&&collection!=='GenesisCharacters'
      if(this.hidden){this.textContent='';return}
      const minutes=house?fullMinutes(v,Number(item)):0
      const text=house?(en?'Sleep speed '+v[4+Number(item)]/100+'% · Full recovery in about '+minutes+' min':
        '睡眠倍率 '+v[4+Number(item)]/100+'% · 回满体力约需 '+minutes+' 分钟'):
        en?'Stamina '+v[0]+' · Satiety '+v[1]+' · Shared by all characters in one wallet':
        '体力上限 '+v[0]+' · 饱腹上限 '+v[1]+' · 同一钱包内所有人物共用'
      this.textContent=(en?'Dashboard preview · ':'Dashboard 试算 · ')+text+' · '+staminaPreview(v,en)+' · '+satietyPreview(v,en)+' · '+routinePreview(v,en)
    }
    if(linked){
      this.watch=new MutationObserver(render)
      this.watch.observe(linked,{attributes:true,attributeFilter:['href']})
    }
    this.off=window.BS.on(e=>{if(e.topic==='economy')render()})
    render()
  }
  disconnectedCallback(){this.off?.();this.off=null;this.watch?.disconnect()}
}
customElements.define('bs-vitality',VitalityPreview)
