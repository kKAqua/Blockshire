// Alternative single-commodity scenarios for the next ruleset. Nothing submitted
// here is part of an RC4 deployment or a wallet transaction.
import {allocate, economy, issuance, quote} from './economy.mjs?v=f67553460d15'

const wheat = 'Farm/1/4000'
const sample = () => ({
  schema:1, cap:160000, supply:32000, rateBps:10, activityBps:10000,
  cpiBps:10000, dayLimit:128000, taxBps:100, p2pBps:200, income:10000,
  shares:[3500,2000,1500,2000,1000], pools:{[wheat]:{stock:1000,reserve:4000}}
})
const labels = ['商品池','委托与活动','战略储备','运营','销毁']
const fields = {
  taxBps:'官方交易税 · bp', p2pBps:'玩家市场税 · bp', income:'待分配净收入',
  cap:'最大存量', supply:'已发行存量', dayLimit:'每日发行上限',
  rateBps:'基础日率 · bp', activityBps:'活跃度 · bp', cpiBps:'物价指数 × 100'
}
const numeric = (id, label) => `<label>${label}<input id="${id}" inputmode="numeric" autocomplete="off" maxlength="16"></label>`
const metric = (id, label) => `<div>${label}<strong id="${id}">—</strong></div>`
const price = (x,y) => {
  const n = 10000n * BigInt(y) / BigInt(x)
  return n === 0n ? '<0.0001' : (n/10000n + '.' + String(n%10000n).padStart(4,'0')).replace(/\.?0+$/,'')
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
  #error{color:#ffb59d}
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
        <summary>${this.asset?'商品池报价':'SEED · 市场与财政试算'}　·　${this.asset?'只读':'下一版'}</summary>
        <section>
          <p>本机试算 v<span id="revision"></span> · <span id="source"></span></p>
          <p>${this.asset?'此报价独立于 NFT 属性。':'白皮书数值仅供演算。各商品单独试算，不合并资金。金额以 SEED 计，无链上操作。'}</p>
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
          <p id="error" role="alert"></p>
          ${this.editor?`<nav><button type="button" id="trade">模拟成交</button><button type="button" id="reset">重置本轮</button></nav>`:''}
          <p id="message" role="status"></p>
          ${this.asset?'':`
            <h4>每日发行 · UTC</h4>
            ${this.admin?`<p>100 bp = 1%。物价指数 100 填 10000，填 0 暂停物价对照。日上限示例取剩余空间。</p>
            <div class="grid">${Object.keys(fields).slice(3).map(k=>numeric(k,fields[k])).join('')}</div>`:''}
            <div class="facts">${metric('room','剩余空间')}${metric('mint','基础发行额度')}${metric('shadow','物价对照值')}</div>
            <p>物价对照值仅供观察，不叠加到基础额度。</p>
            <h4>国库分配 · SEED</h4>
            ${this.admin?`<div class="grid">${numeric('p2pBps',fields.p2pBps)}${numeric('income',fields.income)}</div>
              <p>分配比例合计 10000 bp。玩家市场单独计税，官方报价不叠收。</p>
              <div class="grid">${labels.map((l,i)=>numeric('share'+i,l+' · bp')).join('')}</div>`:''}
            <p id="budget"></p>
            <div class="facts">${labels.map((l,i)=>metric('part'+i,l)).join('')}${metric('remainder','未分配尾差')}</div>
            ${this.admin?`<nav><button type="button" id="save">保存并同步试算</button><button type="button" id="reset">载入已保存</button><button type="button" id="example">载入白皮书示例</button></nav>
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
        if(e.target.id==='item')return
        if(this.admin && !['quantity','side'].includes(e.target.id)){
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
      this.el('save').onclick = ()=>this.save()
    }
    if(this.editor)this.el('trade').onclick = ()=>this.trade()
    this.load()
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
  put(id,value){this.el(id).textContent=value}
  number(id){
    const v = this.el(id).value.trim()
    return /^\d+$/.test(v) && Number.isSafeInteger(+v) ? +v : NaN
  }
  load(example=false){
    this.version = this.bs.version('economy')
    this.plan = example ? sample() : this.bs.read('economy') ?? sample()
    this.dirty = example
    this.stale = false
    this.put('revision',this.version)
    if(this.admin){
      for(const k of Object.keys(fields))this.el(k).value = this.plan[k]
      this.plan.shares.forEach((v,i)=>{this.el('share'+i).value=v})
      this.put('notice',example?'示例已载入，保存后才覆盖本机试算。':'')
    }
    this.loadPool()
  }
  loadPool(){
    this.pool = this.plan.pools[this.key] || sample().pools[wheat]
    this.put('message','')
    if(this.admin){
      for(const k of ['stock','reserve'])this.el(k).value=Number.isNaN(this.pool[k])?'':this.pool[k]
    }
    if(this.editor)this.market = null
    this.refresh()
  }
  readPlan(){
    for(const k of Object.keys(fields))this.plan[k]=this.number(k)
    this.plan.shares=labels.map((_,i)=>this.number('share'+i))
    const p=this.plan
    if(!Object.keys(fields).every(k=>Number.isSafeInteger(p[k])))throw Error('参数请填非负整数。')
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
    this.put('source',this.dirty?'有未保存的试算':this.version?'Dashboard 已保存':'白皮书示例')
    if(!this.plan.pools[this.key])this.el('source').append(' · 此商品暂借小麦示例')
    if(this.admin){
      this.el('save').disabled = true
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
      const pool = p.pools[this.key] || this.pool
      if(this.editor && !this.market && pool.reserve+p.income<=p.supply){
        this.market = economy({...p,...pool,unallocated:p.income,delay:1,day:0,market:0,usdc:0})
      }
      const state = this.market?.snapshot() || {...pool,taxBps:p.taxBps}
      if(!this.admin)for(const k of ['stock','reserve','taxBps'])this.put(k,state[k])
      this.put('unit',price(state.stock,state.reserve))
      if(this.asset)return
      const daily=issuance(p)
      this.put('room',daily.room)
      this.put('mint',daily.mint)
      this.put('shadow',daily.shadowMint??'暂无数据')
      const income=state.unallocated??p.income
      const budget=allocate(income,p.shares)
      this.put('budget',`待分配 ${income} SEED · 玩家市场税 ${p.p2pBps} bp`)
      ;['market','npc','savings','ops','burn','unallocated'].forEach((k,i)=>this.put(i===5?'remainder':'part'+i,budget[k]))
      if(this.admin)this.el('save').disabled=this.saving||this.stale
      const side=this.el('side').value, q=this.number('quantity')
      this.put('direction',side==='buy'?'玩家实付':'玩家实收')
      if(!(q>0))throw Error('请输入正整数数量。')
      if(side==='buy'&&q>=state.stock)throw Error('买入量须小于库存。')
      if(this.editor&&!this.market)throw Error('示例资金超过发行存量，请先为此商品设置储备。')
      const result = this.editor ? this.market.preview(side,q) : quote(state,side,q)
      for(const k of ['gross','tax','total'])this.put(k,result[k])
      this.put('projection',`成交后库存 ${result.stockAfter} 份 · 储备 ${result.reserveAfter} SEED`)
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
      this.refresh()
      this.put('message',`第 ${state.revision} 笔已模拟 · 上笔实${side==='buy'?'付':'收'} ${total} SEED，税款 ${tax} 已计入本轮净收入。切换商品会重置本轮。`)
    }catch{this.put('error','本次模拟未成交，请重新核对资金与报价。')}
  }
  async save(){
    if(this.saving||this.stale)return
    this.saving=true
    this.el('save').disabled=true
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
