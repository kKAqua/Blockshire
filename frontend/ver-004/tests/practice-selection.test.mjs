import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'

// The dashboard build normally places these imports next to game/. Test the
// source tree before that build, using the same rules and installed package.
const contracts=new URL('../../../contracts/ver-004/',import.meta.url)
const hook=registerHooks({
  resolve(name,context,next){
    if(name==='../economy-data.mjs'||name==='../talents.mjs'){
      return next(new URL('scripts/'+name.slice(3),contracts).href,context)
    }
    if(name==='../ethers.min.js'){
      return next('ethers',{...context,parentURL:new URL('package.json',contracts).href})
    }
    return next(name,context)
  }
})
const {startPractice}=await import('../game/training.mjs').finally(()=>hook.deregister())

// Drive the actual practice panels and hotbar without a wallet or browser.
class Element extends EventTarget {
  constructor(tag='div'){super();this.tag=tag}
  attrs={}; dataset={}; children=[]; style={setProperty(){}}; isConnected=true
  classList={add(){},toggle(){},remove(){}}
  get childElementCount(){return this.children.length}
  get firstElementChild(){return this.children[0]}
  get lastElementChild(){return this.children.at(-1)}
  get firstChild(){return this.children[0]}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]??this[k]??null}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  all(){return this.hidden?[]:[this,...this.children.flatMap(e=>e.all())]}
  querySelectorAll(query){return this.all().filter(e=>e.tag===query||'.'+e.className===query)}
  querySelector(query){return this.querySelectorAll(query)[0]}
  closest(){return null}
  focus(){}
}
function practice(t,search=''){
  const elements={},el=id=>elements[id]??=new Element()
  const win=new EventTarget()
  win.parent=win
  const doc=Object.assign(new EventTarget(),{getElementById:el,createElement:tag=>new Element(tag),defaultView:win})
  for(const [key,value] of Object.entries({window:win,document:doc,location:{search,origin:'https://example.org'}})){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
    globalThis[key]=value
  }
  t.mock.method(globalThis,'setInterval',()=>0)
  el('clock').append(new Element('span'),new Element('small'),new Element('img'))
  el('dock').append(new Element('[data-open="tasks"]'))
  let interact,host
  const view={}
  const close=()=>{el('panel').open=false;if(host)host.isConnected=false}
  const sheet=()=>{close();el('panel').open=true;return host=new Element()}
  const noop=()=>{}
  // The Editor tailor preview transfers 250 SEED from the local practice vault.
  startPractice({design:{rows:[]},sheet,close,editorMode:true,plazaSpot:'tailor',
    seasons:['Spring','Summer','Autumn','Winter'],back:noop,toast:noop,journalBadge:noop,
    attachWorld(parent,options,dispatch){
      interact=dispatch
      Object.assign(view,options)
      return {update:patch=>Object.assign(view,patch),focus:noop,travel:noop}
    }})
  const open=(key,detail={})=>{close();interact(key,detail)}
  const scene=kind=>open('scene',{kind,name:kind,id:kind})
  const find=re=>host.all().find(e=>e.tag==='button'&&re.test(e.textContent||e.attrs['aria-label']))
  const click=re=>{
    const b=find(re)
    assert.ok(b&&!b.disabled,'Expected enabled button '+re)
    return b.onclick()
  }
  const slot=id=>el('hotbar').children.find(b=>b.dataset.item===String(id))
  const hold=id=>{
    close()
    const button=slot(id)
    assert.ok(button,'Expected hotbar item '+id)
    if(button.attrs['aria-pressed']!=='true')button.onclick()
  }
  scene('market')
  open('npc',{npcId:2})
  click(/^Claim all five tools/)
  scene('farm')
  const visible=()=>host.all().map(e=>e.textContent).filter(Boolean).join(' ')
  const sky=()=>el('clock').querySelector('span').lastElementChild.lastElementChild.textContent
  return {open,scene,find,click,hold,slot,visible,sky,view,plot:(plot=0)=>open('plot',{plot}),pen:()=>open('pen',{pen:0})}
}

test('Editor updates the clock immediately and targets the plains from the Market without owning a plains farm',t=>{
  const {open,scene,click,visible,view,sky}=practice(t,'?farms=1')
  open('forecast')
  click(/^Start rain/)
  assert.equal(sky(),'Rain')
  assert.equal(view.weather,'rain')
  assert.equal(view.marketWeather,'fair')
  scene('market')
  assert.equal(sky(),'Clear')
  open('forecast')
  assert.match(visible(),/Market · Clear skies/)
  click(/^Start rain/)
  assert.equal(view.marketWeather,'rain')
  scene('ranch')
  assert.equal(sky(),'Rain')
  open('forecast')
  click(/^Stop rain/)
  assert.equal(view.weather,'fair')
  assert.equal(view.marketWeather,'rain')
  for(const kind of ['market','tavern','workshop']){
    scene(kind)
    assert.equal(sky(),'Rain')
  }
  scene('farm')
  assert.equal(sky(),'Clear')
})

test('practice needs a held seed even for free planting and a hoe even for an affordable plot',t=>{
  const {open,find,click,hold,plot,slot}=practice(t)
  plot()
  assert.ok(!find(/Plant for free|Plant from bag|Buy & plant/))
  open('bag',{bagTab:'seeds'})
  click(/Wheat Seeds.*★/)
  click(/^9$/)
  plot()
  const prior=find(/^Plant for free/)
  assert.ok(prior)
  const heldSeeds=slot(3000).title
  hold(7002)
  prior.onclick()
  assert.equal(slot(3000).title,heldSeeds)
  plot()
  assert.ok(!find(/Plant for free|Buy & plant/))
  plot(1)
  assert.ok(!find(/^Unlock plot/))
  hold(7004)
  plot(1)
  click(/^Unlock plot/)
  assert.ok(!find(/Plant for free|Buy & plant/))
  hold(3000)
  plot(1)
  click(/^Plant for free/)
  assert.ok(!find(/^Water plot/))
})

test('practice only plants the selected purchased crop and only a sickle can clear it',async t=>{
  const {open,find,click,hold,plot,slot}=practice(t)
  open('seeds',{selectedId:3002})
  await click(/^Buy 1 ·/)
  hold(3002)
  plot()
  assert.ok(!find(/Plant for free/))
  click(/^Plant from bag/)
  assert.equal(slot(3002),undefined)
  hold(7004)
  open('forecast')
  for(let i=0;i<5;i++)click(/^\+ 1 day/)
  plot()
  assert.ok(!find(/^Clear plot/))
  hold(7006)
  plot()
  click(/^Clear plot/)
})

test('Editor crop details show moisture in rain and after clearing skies without a can',t=>{
  const {open,click,hold,plot,visible}=practice(t)
  hold(3000)
  plot()
  click(/^Plant for free/)
  hold(7004)
  open('forecast')
  click(/^Start rain/)
  plot()
  click(/^Crop details$/)
  assert.match(visible(),/Soil moisture · Full.*rain stops now.*Moisture low.*Yield loss.*Withering/)
  assert.doesNotMatch(visible(),/Water plot|Water due/)
  click(/^Time & rain$/)
  click(/^Stop rain/)
  click(/^Crop details$/)
  assert.match(visible(),/Soil moisture · Good.*Moisture low.*Yield loss.*Withering/)
  assert.doesNotMatch(visible(),/Rain is watering/)
})

test('the farm well, ripe crop and ranch all respect the active hotbar item',t=>{
  const {open,scene,find,click,hold,slot,plot,pen}=practice(t)
  open('well')
  assert.ok(!find(/^Fill (can|bucket)/))
  hold(7002)
  open('well')
  assert.ok(!find(/^Fill bucket/))
  click(/^Fill can/)
  hold(3000)
  plot()
  click(/^Plant for free/)
  hold(7002)
  plot()
  click(/^Water plot/)
  open('forecast')
  click(/^Start rain/)
  click(/^\+ 1 day/)
  click(/^\+ 1 day/)
  click(/^Stop rain/)
  plot()
  assert.ok(!find(/^Harvest wheat/))
  hold(7006)
  plot()
  click(/^Harvest wheat/)
  hold(7003)
  open('well')
  assert.ok(!find(/^Fill can/))
  click(/^Fill bucket/)
  scene('ranch')
  pen()
  assert.ok(!find(/^Unlock pen/))
  hold(7005)
  pen()
  click(/^Unlock pen/)
  assert.equal(slot(7005),undefined)
  click(/^Buy voucher/)
  assert.ok(!find(/^Use voucher/))
  click(/^Water$/)
  assert.ok(!find(/^Fill trough/))
  hold(7003)
  pen()
  click(/^Fill trough/)
  hold(5000)
  pen()
  click(/^Use voucher/)
  assert.equal(slot(5000),undefined)
  assert.ok(!find(/^Feed$/))
  hold(4000)
  pen()
  click(/^Feed$/)
  click(/^Feeder$/)
  click(/^Unlock feeder/)
  assert.ok(find(/^Store 1$/))
  hold(7003)
  pen()
  click(/^Feeder$/)
  assert.ok(!find(/^Store /))
})

test('Food and bag panels only consume the held item even when several are available',async t=>{
  const {open,hold,find,click,slot}=practice(t,'?menu=1')
  const food=()=>open('vitals',{statusTab:'food'})
  const beer=()=>open('bag',{bagTab:'goods',bagItem:'Farm:6100'})
  food()
  assert.ok(!find(/^Drink 1$|^Eat$/))
  hold(4001)
  food()
  assert.ok(!find(/^Drink 1$/))
  await click(/^Eat$/)
  assert.equal(slot(4001),undefined)
  beer()
  assert.ok(!find(/^Drink 1$/))
  click(/^9$/)
  food()
  assert.ok(find(/^Drink 1$/))
  assert.ok(!find(/^Eat$/))
  beer()
  await click(/^Drink 1$/)
  assert.equal(slot(6100),undefined)
})
