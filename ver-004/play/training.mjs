// A small, disposable practice farm. No account, provider, signer or real inventory.
import {createPractice,practiceTools,syncPracticeRepair,createShopExample,createFeederExample,rules,act,advance,feedSchedule,canEat,listChicken,animalFee,chickenQuote,tradeChicken,animalBudget,animalQuote,sellChicken,watchPracticeRules} from './practice.mjs?v=61d66a40fb41c068'
import {createPlaza,sharedProfile} from './plaza.mjs?v=61d66a40fb41c068'
import {showDiscard} from './discard.mjs?v=61d66a40fb41c068'
import {showWish,wishRewards} from './plaza-wish.mjs?v=61d66a40fb41c068'
import {mountWorld} from './world/index.mjs?v=61d66a40fb41c068'
import {renderJournal,activity} from './journal.mjs?v=61d66a40fb41c068'
import {node,button,renderPanel,heading} from './panels.mjs?v=61d66a40fb41c068'
import {renderToolRack} from './errands.mjs?v=61d66a40fb41c068'
import {weatherIcon} from './forecast.mjs?v=61d66a40fb41c068'

const $=id=>document.getElementById(id)
const time=ticks=>{
  const seconds=Math.max(0,Math.ceil(ticks/5))
  if(seconds>=3600)return Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m'
  return Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s'
}
const names={journal:'Farm journal',profile:'Practice farm',restock:'Shop restocking',feeder:'Automatic feeding',forecast:'Time & rain',tasks:'First harvest',market:'Player market',animalOrder:'List a chicken',animalReview:'Review animal trade',camp:'Camp'}
const npc=['','The Blue Lantern','Workshop','Produce stall']
const tools=['Watering can','Bucket','Hoe','Hammer','Sickle']
const unit=10n**18n
export function practiceRack(s){
  const gear=s.tools.map((amount,i)=>{
    const max=rules.toolLife[i]
    const stack=practiceTools(s,i),held=stack.length
    return {id:i+7002,held:BigInt(held),limit:BigInt(max),claimed:s.claimed,
      wear:BigInt(held?max-stack[0]:0)*(i<2?10000n:1n),price:BigInt(rules.toolCost[i])*unit,
      uses:BigInt(i===0?s.can:i===1?s.bucket:0)}
  })
  return {active:true,tools:gear,gearRules:{can:{uses:rules.canSize},bucket:{uses:1}},
    rules:{wear:{7002:1n,7003:1n,7006:1n}},npcs:[{id:2n,enabled:true,categories:0xf800n,actions:1n}]}
}
import {practiceRoutes,mountPracticeGate,expedition} from './practice-trail.mjs?v=61d66a40fb41c068'
import {realms,trailBadge} from './scout.mjs?v=61d66a40fb41c068'

export function startPractice({design,previewRules,startRegion,startPlaza=false,startWorkshop=false,plazaSpot,editorMode=false,editorVisible=true,sheet,close,toast,journalBadge,back,leave}){
  const s=createPractice(true)
  const startTick=new URLSearchParams(location.search).get('lightTick')
  if(/^[0-8]?[0-9]{1,2}$/.test(startTick))advance(s,Number(startTick))
  let example=createShopExample(),lesson=createFeederExample()
  let site='',ended=false,world,hero=0,house=0,region=0,elapsed=0,last=performance.now()
  function selection(){
    if(!editorMode||!design.selection){region=startRegion??0;return 'farm'}
    ;({hero,house,region}=design.selection)
    return design.selection.scene
  }
  const start=selection()
  const trialPets=[]
  const panel=$('panel'),clock=$('clock'),dock=$('dock'),sync=$('sync')
  const done=new Set()
  const goals=[
    ['claim','Collect five tools','Visit the striped counter outside the Workshop in the Market.',7004,'market'],
    ['plant','Plant wheat','Buy seeds on an open plot at the farm.',3000,'farm'],
    ['water','Water by hand','Fill the can at the well. Return to the plot for the first watering boost.',7002,'farm'],
    ['harvest','Harvest wheat','Keep the soil wet and use the sickle when ripe.',7006,'farm'],
    ['unlockPlot','Expand the farm','Use your hoe and 550 SEED on plot 2.',7004,'farm'],
    ['unlockPen','Build a pen','Spend 350 SEED and one hammer at the ranch.',7005,'ranch'],
    ['feed','Feed a chicken','Use a chicken voucher at the ranch, fill the trough and feed one wheat.',5000,'ranch'],
    ['collect','Collect an egg','Return after two game days.',6000,'ranch']
  ]
  const actionKey=key=>done.has(key)
  const timing=()=>s.tick%900
  const snapshot=()=>({plots:s.plots,pens:s.pens,weather:s.rain?'rain':'fair',night:timing()>=450,dayBlock:timing(),lightStep:400,hasSickle:s.tools[4]>0})
  const embedded=editorMode&&window.parent!==window
  let bridge,currentPanel
  if(embedded){
    try{if(window.parent.location.origin===location.origin)bridge=window.parent.BS}catch{}
  }
  const routes=embedded?previewRules:practiceRoutes()
  const {paid,eligible}=routes
  let visiting=false
  let badge,gate
  let assessed=0
  function updateBalance(){
    const n=paid(region)
    if(assessed!==n){
      assessed=syncPracticeRepair(s,n,assessed)
    }
  }
  updateBalance()
  function showTrial(){
    if(ended||!editorVisible||site!=='farm')return badge?.set('')
    const ready=eligible(region).eligible>0
    if(!badge){
      badge=trailBadge($('game'),()=>{if(!panel.open)gate.walk()})
      $('game').lastElementChild.title='Walk to the next stop. Interact there to continue.'
    }
    badge.set(paid(region)?ready?'Scout ready':'Follow trail':region===1?'Find the skiff':'Repair the bridge',realms[region])
  }
  gate=mountPracticeGate({routes,
    doc:document,frame:()=>$('world').querySelector('iframe'),region:()=>region,
    active:()=>!visiting&&!ended&&editorVisible&&!panel.open&&site==='farm',
    notice:toast,balance:()=>s.seed,debit:()=>{updateBalance();drawHud()},
    changed:()=>{updateBalance();drawHud();showTrial()},
    async go(){
      if(embedded)return parent.postMessage({type:'blockshire:encounter:open',region,hero,house,scouted:true},location.origin)
      visiting=true
      try{await expedition({region,hero,house,notice:toast})}
      finally{visiting=false;pin();world?.focus()}
    }
  })
  const equipment=()=>({hero,house,region,cast:design.cast,project:design.project,art:design.art})
  const guide=node($('game'),'button',null,'practice-tip')
  guide.type='button'
  guide.style.maxWidth='46vw'
  guide.onclick=()=>open('tasks')
  const tasks=dock.querySelector('[data-open="tasks"]')
  const oldSync=sync.textContent
  const drawHud=()=>{
    const minute=(360+Math.floor(timing()*1440/900))%1440
    const two=n=>String(n).padStart(2,'0')
    const label=clock.querySelector('span'),pic=clock.querySelector('img')
    const icon=weatherIcon(s.rain?1:0,timing()>=450)
    if(pic.src!==icon)pic.src=icon
    label.textContent='Day '+(Math.floor(s.tick/900)+1)+' · '+two(Math.floor(minute/60))+':'+two(minute%60)
    const line=node(label,'span',null,'clock-progress')
    node(line,'span',timing()+' / 900 ticks','day-ticks')
    node(line,'span',s.rain?'Rain':'Clear','base-height')
    $('money').textContent=s.seed.toLocaleString('en-US')+' SEED'
    const next=goals.find(([key])=>!actionKey(key))
    guide.textContent=next?next[1]+'  ›':'First harvest complete  ✓'
    journalBadge(activity(s.plots,s.pens))
  }
  const repaint=()=>{drawHud();world?.update(snapshot())}
  const pin=()=>{last=performance.now()}
  const loop=()=>{
    const now=performance.now()
    if(!visiting&&editorVisible&&!document.hidden&&!panel.open&&site&&!ended){
      elapsed+=Math.min(2000,now-last)
      const ticks=Math.floor(elapsed/200)
      if(ticks){elapsed-=ticks*200;advance(s,ticks);repaint()}
    }
    last=now
  }
  const travel=(where,gate)=>{
    if(!world.travel(where,gate))return toast('This path is closed.')
    site=''
    close()
  }
  let previewMap=editorMode&&startPlaza&&new URLSearchParams(location.search).get('map')==='1'
  const handle=(action,d)=>{
    if(action==='scene'){
      site=d.kind
      showTrial()
      $('world').setAttribute('aria-label',d.name)
      if(previewMap){
        previewMap=false
        if(!panel.open)open('map')
      }
      if(panel.open)panel.focus()
    }else if(!panel.open)open(action,d)
  }
  function stop(){
    ended=true
    stopPreview()
    clearInterval(timer)
    document.removeEventListener('visibilitychange',pin)
    gate.destroy()
    world.destroy()
    guide.remove()
    badge?.remove()
    $('game').hidden=true
    $('splash').hidden=false
    sync.textContent=oldSync
    sync.onclick=null
    $('toast').hidden=true
    leave()
  }
  function open(section,detail={},notice=''){
    if(ended)return
    if(['plot','well'].includes(section)&&site!=='farm'||section==='pen'&&site!=='ranch')return open('journal')
    if(section==='npc'&&site!==[null,'tavern','market','market'][detail.npcId])return open('map')
    const title=section==='npc'?npc[detail.npcId]:names[section]||heading(section,detail)
    const host=sheet(title,section)
    currentPanel={section,detail,host}
    back(null)
    const line=(text,cls='muted')=>node(host,'p',text,cls)
    const nav=()=>node(host,'div',null,'study-controls')
    const icon=(box,id)=>{
      const row=design.rows.find(r=>Number(r.id)===id&&r.collection===(id>=7000?'Items':'Farm'))
      if(row){const img=node(box,'img');img.src=row.image;img.alt=''}
    }
    const entry=(id,name,desc)=>{
      const row=node(host,'div',null,'study-strip')
      icon(row,id)
      const info=node(row,'div')
      node(info,'h3',name)
      node(info,'p',desc)
      return row
    }
    const bar=(portion,water=false)=>{
      const rail=node(host,'div',null,'study-bar'+(water?' water':''))
      node(rail,'div').style.width=Math.max(0,Math.min(100,portion))+'%'
    }
    const order=(fn,view='market',params={})=>{
      if(!host.isConnected||ended)return
      try{
        const result=fn()
        repaint()
        open(view,params,result)
      }catch(error){open(section,detail,error.message)}
    }
    const run=(action,i=0,j)=>{
      if(!host.isConnected||ended)return
      try{
        if(section==='restock')return open(section,detail,act(example,action))
        if(section==='feeder'){
          if(action==='skip'){
            const pen=lesson.pens[0],before=pen.meals
            advance(lesson,i)
            const used=before-pen.meals
            return open(section,detail,'Advanced '+time(i)+(used?' · Shared feeder used '+used+' wheat.':'.'))
          }
          return open(section,detail,act(lesson,action,i,j))
        }
        let result
        if(action==='skip'){advance(s,i);result='Advanced '+i+' ticks.'}
        else {result=act(s,action,i,j);if(action!=='harvest'||result.startsWith('Harvested'))done.add(action)}
        repaint()
        open(section,detail,result)
      }catch(error){open(section,detail,error.message)}
    }
    const doIt=(box,label,action,i,j,disabled=false)=>{
      const b=button(box,label,()=>run(action,i,j))
      b.disabled=disabled
      return b
    }
    const go=(box,label,to)=>button(box,label,()=>travel(to),'secondary')
    const see=(box,label,view,d)=>button(box,label,()=>open(view,d),'secondary')
    const store=(box)=>{
      button(box,'Find workshop counter',()=>travel('market','counter'),'secondary')
    }
    const timeButtons=()=>{
      if(section!=='forecast')node(host,'small','Practice paused · Skip time below or close to resume. A day takes 3 minutes.','study-info')
      const row=nav()
      doIt(row,'+ ¼ day','skip',225)
      doIt(row,'+ 1 day','skip',900)
      doIt(row,s.rain?'Stop rain':'Start rain','rain')
    }
    if(notice)node(host,'div',notice,'study-result').setAttribute('role','status')
    if(['help','album','map'].includes(section)){
      const state=section==='album'?undefined:{playing:true,journey:{garden:{plots:s.plots},draws:[{equipped:hero},{equipped:house},{equipped:region}]}}
      return renderPanel(host,{section,open,state,detail,travel,sceneKind:site,rows:design.rows,art:design.art,onBack:back,practice:true,editorMode})
        .catch(()=>{if(host.isConnected)line('Unable to load this page. Close it and try again.')})
    }
    if(section==='journal'){
      renderJournal(host,{plots:s.plots,pens:s.pens,rain:s.rain,site,rows:design.rows,open,travel,practice:true})
      return
    }
    const produce=(farm,eggs)=>{
      const key=eggs?'eggs':'wheat',qty=farm[key],listed=farm.stock[key]
      const price=eggs?rules.eggPrice:rules.wheatPrice,sale=eggs?rules.eggSale:rules.wheatSale
      entry(eggs?6000:4000,eggs?'Eggs':'Wheat',qty+' in bag · '+listed+' for sale · Shop pays '+price+' SEED each')
      const actions=nav()
      doIt(actions,'Sell all · '+(qty*price)+' SEED',eggs?'sellEggs':'sellWheat',0,0,!qty)
      doIt(actions,'Buy one · '+sale+' SEED',eggs?'buyEgg':'buyWheat',0,0,!listed||farm.seed<sale)
    }
    if(section==='restock'){
      back(()=>open('profile'))
      line('Separate example · '+example.seed+' SEED · Your practice farm stays unchanged.','study-note')
      line('Sell wheat or eggs to stock the shop. Buy one back and watch the quantity drop.')
      produce(example,false)
      produce(example,true)
      button(nav(),'Reset example',()=>{example=createShopExample();open('restock')},'secondary')
      return
    }
    function feeder(farm,pen,i){
      const box=node(host,'div',null,'feeder-panel')
      const controls=node(box,'div',null,'study-controls')
      const plan=feedSchedule(pen,farm.tick)
      const care=pen.care||farm.care
      if(!pen.feeder){
        doIt(controls,'Unlock feeder · '+farm.feederPrice+' SEED','unlockFeeder',i,0,farm.seed<farm.feederPrice)
        node(box,'small','Optional · Pay once per pen. All 3 chickens share up to '+care.mealCapacity+' meals. Manual feeding still needs wheat and water.')
      }else{
        node(controls,'strong','Shared feeder · '+pen.meals+' / '+care.mealCapacity+' meals')
        const next=Math.min(...plan.next.filter(Boolean))
        if(Number.isFinite(next)){
          const count=plan.next.filter(t=>t===next).length
          node(controls,'small','Next in '+time(next-farm.tick)+' · '+count+' wheat')
        }
        node(box,'small','Each chicken eats 1 wheat every '+time(care.hunger)+' until you collect its egg, then every '+time(care.critical)+' from the last meal. The earliest meal comes first. If food runs short at a tie, priority rotates.')
        const actions=node(box,'div',null,'study-controls')
        const max=Math.min(care.mealCapacity-pen.meals,farm.wheat)
        if(!pen.animals.some(canEat))node(actions,'small',pen.count?'Finish missed cycles or feed idle chickens by hand.':'Move in a chicken first.')
        else if(max){
          for(const n of new Set([1,3,6,max]))if(n<=max)doIt(actions,'Store '+n,'deposit',i,n)
        }else if(!farm.wheat&&pen.meals<care.mealCapacity)node(actions,'small','No wheat in bag.')
        if(pen.meals)doIt(actions,'Withdraw '+pen.meals,'withdraw',i)
      }
      for(const [j,a] of pen.animals.entries())if(a.occupied)showChicken(farm,pen,i,j,plan)
    }
    function showChicken(farm,pen,i,j,plan){
      const a=pen.animals[j]
      const stage=['Healthy','Hungry','Production paused','Critical','Deceased'][a.stage]
      const until=offset=>time(a.lastFed+offset-farm.tick)
      const production=a.dead?'':a.resolved?(a.units?' · Egg ready':' · Cycle lost'):a.ready?' · Egg in '+time(a.ready-farm.tick):' · Idle'
      const next=['Hungry in '+until(a.care.hunger),
        'Production stops in '+until(a.care.stop),'Critical in '+until(a.care.critical),'Feed now to prevent starvation'][a.stage]
      const schedule='Next meal in '+time(plan.next[j]-farm.tick)
      const warning=plan.next[j]?schedule:next
      const info=a.dead?'No further care. Clear the spot or sell for disposal.':warning+' · Starvation in '+time(plan.lastFed[j]+a.care.death-farm.tick)+' · Lifetime left '+time(a.expiresAt-farm.tick)
      const box=entry(a.units?6000:5000,'Spot '+(j+1)+' · Chicken #'+a.serial+' · '+stage+production,info)
      const actions=nav()
      if(section!=='feeder'){
        if(a.sale)see(actions,'Listed · '+a.sale.price+' SEED','market')
        else see(actions,'List for sale','animalOrder',{serial:a.serial})
      }
      if(a.dead){if(!a.sale)doIt(actions,'Clear · '+farm.clearFee+' SEED','clear',i,j,farm.seed<farm.clearFee);return}
      if(a.resolved)doIt(actions,a.units?'Collect egg':'Clear cycle','collect',i,j)
      else if(!a.ready){
        const blocked=pen.level<rules.minimum?'Fill trough first':!farm.wheat?'Need wheat':''
        doIt(actions,blocked||'Feed','feed',i,j,!!blocked)
        if(section!=='feeder'&&!a.sale)doIt(actions,'Move out','remove',i,j)
      }
      if(pen.feeder&&!canEat(a))node(box,'small',a.ready?'Clear this cycle to resume automatic feeding.':'Feed by hand to resume automatic feeding.')
    }
    function chickenCard(a,where){
      const status=['Healthy','Hungry','Production paused','Critical','Deceased'][a.stage]
      const deadline=a.dead?'Requires immediate disposal on purchase':
        'Lifetime left '+time(a.expiresAt-s.tick)+' · Starvation in '+time(a.lastFed+a.care.death-s.tick)
      const offer=a.sale?' · '+a.sale.price+' SEED · Expires in '+time(a.sale.expiry*rules.ticksPerBlock-s.tick):''
      entry(5000,'Chicken #'+a.serial+' · '+status,where+offer+' · '+deadline)
    }
    function ownedAnimals(){
      const own=s.loose.map(a=>({a,where:'In bag'}))
      for(const [i,p] of s.pens.entries())for(const a of p.animals)
        if(a.occupied)own.push({a,where:'In pen '+(i+1),inside:true})
      return own
    }
    if(['market','animalOrder','animalReview'].includes(section)){
      const own=ownedAnimals()
      const neighbor=s.neighbor?.loose.filter(a=>a.sale).map(a=>({a,where:'Neighbor’s bag',neighbor:true}))||[]
      line('Local animal market · '+s.seed+' SEED · No wallet or online trades.','study-note')
      if(section==='animalOrder'){
        back(()=>open('market'))
        const item=own.find(x=>x.a.serial===detail.serial)
        if(!item||item.a.sale)return open('market')
        const {a,inside,where}=item
        chickenCard(a,where)
        line(a.dead?'The buyer pays '+s.clearFee+' extra SEED for immediate disposal.':
          inside?'Keep caring for a listed chicken in its pen. Collect any egg before a sale.':'No feeding or water in your bag. Age and hunger keep advancing.')
        const inputs=nav()
        const priceLabel=node(inputs,'label','Asking price · SEED ')
        const price=node(priceLabel,'input')
        price.type='number'
        price.min='2'
        price.max='160000'
        price.step='1'
        price.value=String(s.chickenCost)
        const until=node(node(inputs,'label','Duration '),'select')
        for(const [n,label] of [[1800,'1 hour'],[43200,'1 day'],[302400,'7 days']]){
          node(until,'option',label).value=String(n)
        }
        until.value='302400'
        const quote=node(host,'p','','study-info')
        const amount=()=>/^[1-9][0-9]*$/.test(price.value)?Number(price.value):NaN
        const submit=outside=>order(()=>listChicken(s,a.serial,amount(),Number(until.value),outside))
        const actions=nav()
        const keep=button(actions,inside?'List in pen':'List from bag',()=>submit(false))
        const exit=inside&&!a.dead&&!a.ready?button(actions,'Move out & list',()=>submit(true),'secondary'):null
        if(exit)line('Moving out frees the spot now. The chicken cannot eat or drink until you cancel or the listing ends and it returns to a pen.')
        if(inside&&!a.dead&&a.ready)line('Collect the current cycle before moving out.')
        price.oninput=()=>{
          let valid=false
          try{
            const value=amount(),fee=animalFee(value)
            quote.textContent='You receive '+(value-fee)+' SEED. Treasury fee '+fee+' SEED (2%, rounded up).'
            valid=true
          }catch(e){quote.textContent=e.message}
          keep.disabled=!valid
          if(exit)exit.disabled=!valid
        }
        price.oninput()
        return
      }
      if(section==='animalReview'){
        back(()=>open('market'))
        const {serial}=detail
        let q
        try{q=chickenQuote(s,serial,detail.neighbor)}
        catch(e){return open('market',{},e.message)}
        const item=(q.neighbor?neighbor:own).find(x=>x.a.serial===serial)
        chickenCard(item.a,item.where)
        line('Buyer pays '+q.total+' SEED · Seller receives '+(q.price-q.fee)+' · Market fee '+q.fee+
          (q.cleanup?' · Disposal fee '+q.cleanup:''),'study-note')
        if(q.cleanup)line('This chicken is dead. Purchase destroys it immediately. No animal or voucher will be delivered.','warn')
        else line('The chicken moves to the buyer’s bag with its age and hunger unchanged.')
        if(!q.neighbor)line('Your practice neighbor is the buyer. This removes the chicken from your farm.')
        const label=q.neighbor?(q.cleanup?'Buy & dispose':'Buy chicken'):(q.cleanup?'Confirm sale & disposal':'Confirm practice sale')
        const confirm=button(nav(),label+' · '+q.total+' SEED',()=>order(()=>tradeChicken(s,q,!!q.cleanup)))
        confirm.disabled=(q.neighbor?s:s.neighbor).seed<q.total
        if(confirm.disabled)line('The buyer has insufficient SEED.')
        see(nav(),'Back to listings','market')
        return
      }
      if(!s.neighbor){
        line('Invite a practice neighbor to buy or sell. They receive one 1,000 SEED grant from the same reserve and adopt one chicken for '+s.chickenCost+' SEED.')
        doIt(nav(),'Invite practice neighbor','invite')
      }else line('Practice neighbor · '+s.neighbor.seed+' SEED · Their first listing starts outside a pen.')
      if(!neighbor.length&&s.neighbor)line('No other listings right now.')
      for(const item of [...neighbor,...own]){
        const {a,where}=item
        chickenCard(a,where)
        const actions=nav()
        if(a.sale){
          if(!item.neighbor)doIt(actions,'Cancel listing','cancelAnimal',a.serial)
          if(!a.dead&&a.ready)line('Collect the egg or clear the cycle before the buyer can take this chicken.')
          else if(s.neighbor)see(actions,item.neighbor?'Review purchase':'Review practice sale','animalReview',{serial:a.serial,neighbor:!!item.neighbor})
        }else see(actions,'List for sale','animalOrder',{serial:a.serial})
      }
      if(!own.length)line('Use an adoption voucher in a ranch pen to start your first listing.')
      if(site==='ranch')see(nav(),'Back to pens','journal')
      else go(nav(),'Go to ranch','ranch')
      line('Outside a pen, age and hunger continue without food or water. A dead chicken may still be sold for immediate disposal.')
      timeButtons()
      const skip=nav()
      for(const [name,n] of [['30m',rules.hunger],['72h',rules.death]])doIt(skip,'+ '+name,'skip',n)
      return
    }
    if(section==='feeder'){
      back(()=>open('profile'))
      const pen=lesson.pens[0]
      line('Separate example · Default rules · '+lesson.seed+' SEED · '+lesson.wheat+' wheat · '+lesson.eggs+' egg'+(lesson.eggs===1?'':'s')+' in bag · '+time(lesson.tick)+' elapsed','study-note')
      if(!lesson.tick&&!pen.feeder)line('All 3 chickens just ate. Unlock the shared feeder, store 6 wheat and skip 1 hour. Your practice farm stays unchanged.')
      else if(!lesson.tick)line(pen.meals>=6?'Skip 1 hour. Each of the three chickens will eat twice.':'Store 6 wheat together, then skip 1 hour.')
      else if(pen.animals.some(a=>a.units))line('Collect each egg. Idle chickens wait 30 hours from their last meal.')
      else if(lesson.eggs===3&&lesson.tick>=rules.stop+rules.critical)line('Idle chickens eat every 30 hours. Withdraw any unused wheat or feed by hand with water to start another egg.')
      else if(lesson.eggs===3&&pen.meals>=3){
        const next=Math.min(...feedSchedule(pen,lesson.tick).next.filter(Boolean))-lesson.tick
        if(next===6*rules.stop)line('No wheat spent after 24 hours. Skip another 6 hours for the next meal.')
        else if(next===rules.critical)line('Skip 24 hours to check the balance, then another 6 hours for the next meal.')
        else line('Idle chickens eat every 30 hours from their last meal.')
      }else if(lesson.eggs===3)line('Store 6 wheat again and skip 30 hours. The three idle chickens will eat just 3 wheat in total.')
      const skip=nav()
      for(const [label,ticks] of [['30m',rules.hunger],['1h',rules.stop],['6h',6*rules.stop],['24h',24*rules.stop],['30h',rules.critical],['72h',rules.death]])doIt(skip,'+ '+label,'skip',ticks)
      feeder(lesson,pen,0)
      const controls=nav()
      if(pen.level<rules.minimum)doIt(controls,lesson.rain?'Stop rain':'Refill with rain','rain')
      button(controls,'Reset example',()=>{lesson=createFeederExample();open('feeder')},'secondary')
      return
    }
    if(section==='profile'){
      if(editorMode){
        const group=nav()
        button(group,'Plaza',()=>travel('market'))
        button(group,'Sculptures',()=>plaza.statues())
        button(group,trialPets.length?'Remove preview pets':'Equip preview pets',()=>{
          if(trialPets.length)trialPets.length=0
          else trialPets.push(0,6)
          open('profile')
        },'secondary')
      }
      line(editorMode?'Editor · Local practice with saved artwork. Use Scene Design to change the starting scene.':'Local practice · '+['Emerald Plains','Sunshore','Snow Highlands'][region]+'. Progress resets when you leave or reload. Nothing is saved to a wallet.','study-note')
      line('Try wheat and chickens. This lesson uses fixed example yields and leaves out special abilities, produce limits and random events.')
      if(editorMode){
        line(s.operatingAt?'Dashboard preview · Published '+new Date(s.operatingAt).toLocaleString():'Using the default practice rules.','study-note')
        line('Wheat lifespan '+time(s.lifespans[3000])+' · Chicken lifespan '+time(s.lifespans[5000])+
          ' · Voucher '+s.chickenCost+' SEED · Feeder '+s.feederPrice+' SEED')
        line('Changes apply to new crops and adoptions. An occupied pen keeps its care schedule until empty.')
      }
      const examples=nav()
      see(examples,'Try automatic feeding','feeder')
      see(examples,'Try shop restocking','restock')
      see(examples,'Animal market','market')
      const avatars=node(host,'div',null,'seed-tray')
      for(const r of design.rows.filter(r=>r.collection==='GenesisCharacters')){
        const b=button(avatars,'',()=>{if(Number(r.id)===hero)return close();hero=Number(r.id);site='';world.update(equipment());close()})
        b.setAttribute('aria-label',r.name);b.title=r.name
        b.setAttribute('aria-pressed',String(hero===Number(r.id)))
        const img=node(b,'img');img.alt='';img.src=r.image
      }
      line('Changing your character or home takes you back to the farm.')
      const homes=nav()
      for(const r of design.rows.filter(r=>r.collection==='Houses')){
        const b=button(homes,r.name,()=>{house=Number(r.id);site='';world.update(equipment());close()},house===Number(r.id)?'':'secondary')
        b.disabled=house===Number(r.id)
      }
      const box=nav()
      see(box,'Field guide','help');see(box,'Local goals','tasks')
      button(box,'Exit practice',stop)
      return
    }
    if(section==='tasks'){
      const remaining=goals.filter(([key])=>!actionKey(key))
      line('Practice goals · '+(goals.length-remaining.length)+' / '+goals.length+' complete. These steps can be done in any order.','study-note')
      bar((1-remaining.length/goals.length)*100)
      for(const [key,name,hint,id,to] of [...remaining,...goals.filter(([key])=>actionKey(key))]){
        const box=entry(id,(done.has(key)?'✓  ':'')+name,hint)
        if(!done.has(key)){
          if(key==='claim')store(box)
          else if(site!==to)go(box,'Go to '+to,to)
          else see(box,'Journal','journal')
        }
      }
      line('Daily NPC requests are available in wallet play.')
      return
    }
    if(section==='forecast'){
      entry(s.rain?7002:4000,s.rain?'Rain · Automatic care':'Clear skies',s.rain?'Crops stay wet and troughs stay full. Animals still need food.':'Water crops at their plots. Bring the full bucket to the ranch.')
      line('Day '+(Math.floor(s.tick/900)+1)+' · '+timing()+' / 900 ticks · 3 min per day. Practice pauses while a menu is open.')
      bar(timing()/9)
      timeButtons()
      const sky=nav()
      doIt(sky,'Skip to dawn · 04:00','skip',(825-timing()+900)%900||900)
      doIt(sky,'Skip to dusk · 16:00','skip',(375-timing()+900)%900||900)
      line('Skipping time advances growth, thirst and hunger together. In wallet play the clock shows the seven-day forecast instead.')
      return
    }
    if(section==='bag'||section==='npc'&&detail.npcId===2){
      const shop=section==='npc'
      if(shop&&!s.claimed)doIt(host,'Claim all five tools · Free','claim')
      if(!shop){
        entry(4000,s.seed+' SEED · Practice supplies',s.wheat+' wheat · '+s.eggs+(s.eggs===1?' egg':' eggs')+' · '+s.chickens+' chicken voucher'+(s.chickens===1?'':'s'))
        for(const a of s.loose){
          chickenCard(a,'In bag')
          const buttons=nav()
          if(a.sale)see(buttons,'View listing','market')
          else{
            see(buttons,'List for sale','animalOrder',{serial:a.serial})
            if(a.dead)doIt(buttons,'Dispose · '+s.clearFee+' SEED','disposeAnimal',a.serial,0,s.seed<s.clearFee)
            else go(buttons,'Go to ranch','ranch')
          }
        }
        for(const {id,count} of wishRewards(s)){
          const item=design.rows.find(r=>r.collection==='Farm'&&Number(r.id)===id)
          entry(id,(item?.name||'Farm #'+id)+' × '+count,'Wishing Pool')
        }
      }
      renderToolRack(host,{state:practiceRack(s),rows:design.rows})
      const links=nav()
      if(shop){
        if(s.claimed){
          line('Claimed once. Replace a broken tool here. An extra hoe can cover the next expansion.')
          s.tools.forEach((life,i)=>{if(!life||i===2&&life<55)doIt(links,tools[i]+' · '+rules.toolCost[i]+' SEED','buyTool',i)})
        }
        go(links,'Go to farm','farm')
        go(links,'Go to ranch','ranch')
      }else{store(links);see(links,'Journal','journal')}
      return
    }
    if(section==='npc'){
      const eggs=detail.npcId===1
      const buyback={npcId:1,category:6}
      if(eggs&&detail.category===6){
        const available=animalBudget(s),review=detail.serial!=null
        const items=ownedAnimals().filter(({a})=>!review||a.serial===detail.serial)
        if(review&&!items.length)return open('npc',buyback,'That chicken is no longer available.')
        back(()=>open('npc',review?buyback:{npcId:1}))
        line('Tavern Maid · Animal buyback · '+s.seed+' SEED','study-note')
        if(editorMode)line((s.operatingAt?'Dashboard preview':'Practice defaults')+
          ' · Healthy / hungry / paused / critical · '+s.buybackBps.slice(0,4).map(n=>n/100+'%').join(' / '))
        line('Today · '+available.units+' chickens left · '+available.budget+' SEED for chickens · '+
          available.dailyCategoryBudget+' SEED for all animals. Resets at 00:00 UTC.')
        if(!items.length)line('Use a chicken adoption voucher at the ranch first. You can sell from your bag or pen.')
        const blocked=['','The shop only buys living animals.','Cancel the market listing first.',
          'Finish production and collect or clear the cycle first.','Worth less than 1 SEED.',
          'Daily buyback limit reached.','The treasury has insufficient SEED.']
        for(const {a,where} of items){
          chickenCard(a,where)
          const q=animalQuote(s,a.serial,available.day)
          const grade=['Healthy','Hungry','Production paused','Critical','Dead'][q.grade]
          line('Buyback grade · '+grade+(q.bps!=null?' · '+q.bps/100+'%':''))
          if(q.reason){line(blocked[q.reason],'warn');continue}
          if(!review){
            see(nav(),'Review sale · '+q.payout+' SEED','npc',{...buyback,serial:a.serial})
            continue
          }
          line('Adoption price '+a.adoptionCost+' · Current voucher '+s.chickenCost+' · Shop price '+s.officialChickenPrice+' SEED')
          line(q.base+' SEED × '+q.bps/100+'% × '+q.left+' / '+q.lifetime+' lifetime ticks = '+q.payout+' SEED, rounded down.','study-note')
          line('The shop permanently destroys this animal and its backing voucher. No produce or voucher is returned.','warn')
          if(q.refund)line('The empty pen returns '+q.refund+' unused wheat to your bag.')
          button(nav(),'Sell & retire · '+q.payout+' SEED',()=>order(()=>sellChicken(s,q),'npc',buyback))
        }
        if(review)see(nav(),'Back to animals','npc',buyback)
        else{
          line('Feeding alone cannot restore the buyback grade. Each egg collected while healthy improves it by one grade.')
          go(nav(),'Go to ranch','ranch')
          see(nav(),'Back to Tavern Maid','npc',{npcId:1})
        }
        return
      }
      line('Practice shop · '+s.seed+' SEED · Produce you sell goes straight back on sale.','study-note')
      if(!eggs)line('Chickens eat one wheat per feeding. Save some before selling.')
      produce(s,eggs)
      if(eggs)see(nav(),'Sell animals','npc',buyback)
      else store(nav())
      go(nav(),'Go to farm','farm')
      return
    }
    if(section==='well'){
      line('Well · '+Math.floor(s.well)+'% remaining. Refills over time.','study-note')
      bar(s.well,true)
      for(const i of [0,1]){
        const n=i?s.bucket:s.can,cap=i?1:3
        const box=entry(7002+i,tools[i],s.tools[i]?n+' / '+cap+' water · '+s.tools[i]+' durability':'Get this tool at the Workshop.')
        doIt(box,n>=cap?'Full':'Fill '+(i?'bucket':'can'),i?'fillBucket':'fillCan',i,0,!s.tools[i]||n>=cap)
      }
      const links=nav()
      if(!s.claimed)store(links)
      see(links,'Journal','journal');go(links,'Go to ranch','ranch')
      return
    }
    if(section==='plot'||section==='pen'){
      const field=section==='plot',slots=field?s.plots:s.pens,i=detail[section],p=slots[i]
      if(!p)return close()
      if(p.locked){
        const cost=(field?rules.plotCost:rules.penCost)[i],wear=field?rules.hoeWear[i]:1
        const first=slots.findIndex(x=>x.locked),held=s.tools[field?2:3]
        entry(field?7004:7005,'Unlock '+section+' '+(i+1),cost+' SEED · '+(field?wear+' hoe durability':'One hammer breaks · Three spots'))
        line('Available · '+s.seed+' SEED · '+held+(field?' hoe':' hammer')+' durability')
        if(first!==i)see(nav(),'Open '+section+' '+(first+1)+' first',section,{[section]:first})
        else{
          if(held<wear){line('Visit the Workshop for tools.','study-note');store(nav())}
          if(s.seed<cost)line('You need '+(cost-s.seed)+' more SEED.','study-note')
          doIt(host,'Unlock '+section+' · '+cost+' SEED',field?'unlockPlot':'unlockPen',i,0,held<wear||s.seed<cost)
        }
      }else if(field){
        if(!p.used){
          entry(3000,'Wheat · 5 SEED','2 days to grow · 4 wheat in clear weather · Maximum lifespan '+time(s.lifespans[3000]))
          doIt(host,'Buy & plant · 5 SEED','plant',i,0,s.seed<5)
        }else if(p.dead||p.mature){
          entry(7006,p.dead?'Withered wheat':p.units+' wheat ready','Sickle · '+s.tools[4]+' durability left. This uses one point.')
          if(s.tools[4])doIt(host,p.dead?'Clear plot':'Harvest wheat','harvest',i)
          else store(nav())
        }else{
          entry(4000,'Wheat · '+p.percent+'% grown',Math.max(0,rules.period-p.ready+s.tick)+' / '+rules.period+' ticks · Ready in '+time(p.ready-s.tick))
          bar(p.percent)
          if(s.rain)line('Rain is watering this crop. Your can keeps its water and durability.','study-note')
          else{
            const dry=s.tick-p.lastWater
            const days=node(host,'div',null,'soil-timeline')
            for(const [label,threshold] of [['Water in',rules.reminder],['Yield loss',rules.damage],['Withers in',rules.wither]]){
              const cell=node(days,'div')
              node(cell,'small',label)
              node(cell,'strong',label==='Yield loss'&&p.damaged?'−25%':threshold<=dry?'Now':time(threshold-dry))
            }
            line(p.boosted?'Water again to reset the dry timer.':'First watering adds 10% growth.')
            if(!s.tools[0]){line('Claim a watering can at the Workshop.','study-note');store(nav())}
            else if(!s.can){line('Fill your can at the farm well first.','study-note')}
            else doIt(host,'Water plot · '+s.can+' / 3 in can','water',i,0,p.boosted&&p.lastWater===s.tick)
          }
          timeButtons()
        }
      }else{
        const pct=Math.floor(p.level/p.capacity*100)
        entry(7003,'Trough · '+pct+'% full',s.rain?'Rain keeps the trough full.':s.bucket?'One bucket charge available.':'Fill a bucket at your farm well.')
        bar(pct,true)
        if(!s.rain&&s.bucket&&p.level<p.capacity)doIt(host,'Fill trough','trough',i)
        const buy=nav()
        if(p.count<3){
          doIt(buy,'Buy voucher · '+s.chickenCost+' SEED','buyChicken',i,0,s.seed<s.chickenCost)
          if(s.chickens)doIt(buy,'Use voucher · '+s.chickens+' owned','move',i)
          for(const a of s.loose)if(!a.dead&&!a.sale)doIt(buy,'Move in #'+a.serial,'restable',i,a.serial)
          line('Use one voucher here to raise a chicken. Its '+time(s.lifespans[5000])+' lifespan starts at adoption. Returning animals keep their age and hunger.')
        }
        line(p.count+' / 3 spots · '+s.wheat+' wheat in bag · Feed costs 1 wheat. A full cycle needs at least '+(100*rules.minimum/p.capacity).toFixed(2)+'% water.')
        feeder(s,p,i)
        see(nav(),'Animal market','market')
        timeButtons()
      }
      if(field&&p.used&&!p.dead){
        line('Lifetime left · '+time(p.expiresAt-s.tick)+' · Harvest before the crop dies, even in rain.','study-note')
        if(p.mature){
          timeButtons()
          doIt(nav(),'Skip to crop expiry','skip',p.expiresAt-s.tick)
        }
      }
      see(nav(),'Back to journal','journal')
      return
    }
    line(section==='camp'?'Visit the Collection to see all pets. Taming is available in wallet play.':'Sell wheat at the produce stall and eggs or live chickens at the Tavern in practice.')
    if(section==='camp'){
      see(nav(),'View pets','album',{collection:'Wildlife'})
      {
        line(region===1?'Walk east to the end of the pier. Repair the skiff and tap it to Scout.':'Repair the stone bridge east of the crops and follow the forest trail to Scout.')
        if(site==='farm')button(nav(),'Walk to the trail',()=>{close();gate.walk()})
        else go(nav(),'Go to farm','farm')
      }
    }
    see(nav(),'Open map','map')
  }
  $('splash').hidden=true
  $('game').hidden=$('world').hidden=dock.hidden=false
  $('draw').hidden=$('admission').hidden=true
  clock.disabled=false
  clock.title='Local time & rain'
  clock.querySelector('small').textContent='Time & rain'
  sync.classList.add('practice-time')
  sync.textContent='Time'
  sync.title='Adjust practice time'
  sync.setAttribute('aria-label','Adjust practice time')
  sync.onclick=()=>open('forecast')
  tasks.textContent='Goals'
  $('user').textContent='Practice'
  $('user').title='Character, home and exit'
  const plaza=createPlaza({editorMode,sheet,back,close,toast,getDesign:()=>design,worldFocus:()=>world?.focus(),
    discard:()=>{back(null);showDiscard({host:sheet('Trash Bin','discard'),practice:s,design,editorMode,repaint,toast,close})},
    wish:()=>{back(null);showWish({host:sheet('Wishing Pool','wish'),practice:s,design,editorMode,repaint,toast,close})},
    profile:()=>({...sharedProfile({hero,house,region,plots:s.plots,pens:s.pens,repaired:!!paid(region)}),pets:trialPets.slice()})
  })
  world=mountWorld($('world'),{...equipment(),...snapshot(),plaza,startPlaza,startWorkshop,plazaSpot},handle)
  if(!startPlaza&&start!=='farm')world.travel(start)
  drawHud()
  document.addEventListener('visibilitychange',pin)
  const timer=setInterval(loop,400)
  const stopPreview=watchPracticeRules(s,bridge,()=>{
    const {section,detail,host}=currentPanel||{}
    if(panel.open&&host?.isConnected&&['profile','npc','plot','pen','market','animalOrder','animalReview','bag'].includes(section)){
      const message=s.operatingAt?'Dashboard settings updated. Review the new terms.':'Practice defaults restored.'
      // Replace an open confirmation so an old amount cannot be accepted.
      open(section,detail,message)
    }
  })
  if(!startPlaza)toast('Practice · Walk east or tap the trail guide.')
  return {open,focus:()=>world.focus(),visible(value){
    editorVisible=value;pin();showTrial()
    if(value){
      gate.sync()
      if(!panel.open)world.focus()
    }
  },art(next){
    const jump=JSON.stringify(design.selection)!==JSON.stringify(next.selection)
    design=next
    const target=jump&&selection()
    if(panel.open)close()
    updateBalance()
    world.update(equipment())
    if(target)world.travel(target)
    showTrial()
  }}
}
