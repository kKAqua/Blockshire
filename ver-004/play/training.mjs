import {renderBrew,renderDrink} from './beer-ui.mjs?v=975a01ec41daf4e2'
import {brewWheat,drinkBeer} from './beer.mjs?v=975a01ec41daf4e2'
import {beerMarket} from './beer-market.mjs?v=975a01ec41daf4e2'
import {statusHud,statusPanel} from './vitality-ui.mjs?v=975a01ec41daf4e2'
import {foodKeys,foodIds,projected,rest,wakeUp,condition,discountedWear} from './vitality.mjs?v=975a01ec41daf4e2'
import {hoeBudget} from './expansion.mjs?v=975a01ec41daf4e2'
import {toolPrice,toolLife,seedWei,practiceSeedItems} from './practice.mjs?v=975a01ec41daf4e2'
import {renderSeedCart} from './seed-cart.mjs?v=975a01ec41daf4e2'
import {starterCrops} from './starter.mjs?v=975a01ec41daf4e2'
import {cropWater} from '../ops/economy-data.mjs?v=975a01ec41daf4e2'
// Disposable practice farms. No account, provider, signer or real inventory.
import {createPractice,planting,settleDay,produceIds,produceQuote,tradeProduce,careTime,chickenTicks,troughMinimum,practiceTools,syncPracticeRepair,createShopExample,createFeederExample,rules,act,advance,feedSchedule,canEat,listChicken,animalFee,chickenQuote,tradeChicken,animalBudget,animalQuote,sellChicken,watchPracticeRules} from './practice.mjs?v=975a01ec41daf4e2'
import {mealNames,mealBonus,renderMenu,activeMeal,orderText,priceText,effectText,ingredients,drawCost} from './tavern.mjs?v=975a01ec41daf4e2'
import {kitchenText,kitchenExample,mealQuote,purchaseMeal,practicePantry,villagePreview} from './monetary.mjs?v=975a01ec41daf4e2'
import {allFields,talentNames,flatten,specialRow,petBase} from '../ops/talents.mjs?v=975a01ec41daf4e2'
import {practiceRelease} from './practice-release.mjs?v=975a01ec41daf4e2'
import {practiceFarms,propertyCaps} from './practice-farms.mjs?v=975a01ec41daf4e2'
import {renderCharacterName,characterStarter} from './admission.mjs?v=975a01ec41daf4e2'
import {FURNITURE,hasBed,bundleSummary} from './furniture.mjs?v=975a01ec41daf4e2'
import {localHomes,showBundle} from './interior.mjs?v=975a01ec41daf4e2'
import {decorate,arranging,stopDecorating} from './decorate.mjs?v=975a01ec41daf4e2'
import {renderWardrobe,practiceWardrobe} from './wardrobe.mjs?v=975a01ec41daf4e2'
import {renderFarmBag} from './atlas.mjs?v=975a01ec41daf4e2'
import {previewRules as petPreview} from './pet-profile.mjs?v=975a01ec41daf4e2'
import {createPlaza,sharedProfile} from './plaza.mjs?v=975a01ec41daf4e2'
import {showDiscard} from './discard.mjs?v=975a01ec41daf4e2'
import {showWish,wishRewards} from './plaza-wish.mjs?v=975a01ec41daf4e2'
import {mountWorld} from './world/index.mjs?v=975a01ec41daf4e2'
import {renderJournal,activity} from './journal.mjs?v=975a01ec41daf4e2'
import {node,button,renderPanel,heading} from './panels.mjs?v=975a01ec41daf4e2'
import {renderToolRack} from './errands.mjs?v=975a01ec41daf4e2'
import {weatherIcon} from './forecast.mjs?v=975a01ec41daf4e2'

const $=id=>document.getElementById(id)
const time=ticks=>{
  const seconds=Math.max(0,Math.ceil(ticks*2))
  if(seconds>=86400)return Math.floor(seconds/86400)+'d '+Math.floor(seconds%86400/3600)+'h'
  if(seconds>=3600)return Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m'
  return Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s'
}
const names={wardrobe:'Dressing Room',vitals:'Character status',paidRename:'Rename character',confirmRename:'Confirm paid rename',confirmName:'Confirm character name',release:'Genesis draw',mailbox:'Mailbox',propertyReview:'Review property trade',releaseFarm:'Unequip farm',journal:'Farm journal',profile:'Practice farm',restock:'Shop restocking',feeder:'Automatic feeding',forecast:'Time & rain',tasks:'First harvest',market:'Player market',animalOrder:'List a chicken',animalReview:'Review animal trade',camp:'Camp'}
const npc=['','The Blue Lantern','Workshop','Produce stall']
const tools=['Watering can','Bucket','Hoe','Hammer','Sickle']
const unit=10n**18n
export function practiceRack(s){
  const gear=s.tools.map((amount,i)=>{
    const max=toolLife(s,i)
    const stack=practiceTools(s,i),held=stack.length
    return {id:i+7002,held:BigInt(held),limit:BigInt(max),claimed:s.claimed,
      wear:BigInt(held?Math.round((max-stack[0])*(i<2?10000:1)):0),price:BigInt(toolPrice(s,i))*unit,
      uses:BigInt(i===0?s.can:i===1?s.bucket:0)}
  })
  return {active:true,tools:gear,gearRules:{can:{uses:rules.canSize},bucket:{uses:1}},
    rules:{wear:{7002:1n,7003:1n,7006:1n}},npcs:[{id:2n,enabled:true,categories:0xf800n,actions:1n}]}
}
import {practiceRoutes,mountPracticeGate,expedition} from './practice-trail.mjs?v=975a01ec41daf4e2'
import {realms,trailBadge,trailLabel} from './scout.mjs?v=975a01ec41daf4e2'

export function startPractice({interior,attachWorld,design,previewRules,plan,startRegion,startPlaza=false,startWorkshop=false,plazaSpot,seasons,startSeason=-1,editorMode=false,editorVisible=true,sheet,close,toast,journalBadge,back,leave}){
  const homes=localHomes()
  const wardrobe=practiceWardrobe(design)
  let example=createShopExample(),lesson=createFeederExample()
  let site='',sceneId='',ended=false,world,hero=0,house=0,region=0,elapsed=0,last=performance.now()
  function selection(){
    if(interior){house=Number(interior[0]);region=startRegion??0;return 'room-'+interior}
    if(!editorMode||!design.selection){region=startRegion??0;return 'farm'}
    ;({hero,house,region}=design.selection)
    return design.selection.scene
  }
  const start=selection()
  const panel=$('panel'),clock=$('clock'),dock=$('dock'),sync=$('sync')
  const done=new Set()
  const goals=[
    ['claim','Collect five tools','Visit the striped counter outside the Workshop in the Market.',7004,'market'],
    ['plant','Plant a crop','Use starter planting on your first open plot.',3000,'farm'],
    ['water','Water by hand','Fill the can at the well. Return to the plot for the first watering boost.',7002,'farm'],
    ['harvest','Harvest a crop','Keep the soil wet and use the sickle when ripe.',7006,'farm'],
    ['sell','Sell your harvest','Visit the produce stall in the Market to earn SEED.',4000,'market'],
    ['unlockPlot','Expand the farm','Select plot 2 to check the price and hoe durability.',7004,'farm'],
    ['unlockPen','Build a pen','Spend 120 SEED and one hammer at the ranch.',7005,'ranch'],
    ['feed','Feed a chicken','Use a chicken voucher at the ranch, fill the trough and feed one wheat.',5000,'ranch'],
    ['collect','Collect an egg','Return at the time shown in the pen.',6000,'ranch']
  ]
  const actionKey=key=>done.has(key)
  const timing=()=>s.tick%900
  // Preview only the leaves. Skipping 90 days to see the next color would
  // also age plants and animals and change the official shop's stock.
  let seasonPreview=startSeason
  const treeSeason=()=>seasonPreview<0?s.market.season:seasonPreview
  const petRow=species=>design.rows.find(r=>r.collection==='Wildlife'&&Number(r.id)===species+1)
  const embedded=editorMode&&window.parent!==window
  let bridge,currentPanel
  if(embedded){
    try{if(window.parent.location.origin===location.origin)bridge=window.parent.BS}catch{}
  }
  const query=new URLSearchParams(location.search)
  const guest=query.get('character')==='none'
  let starterCounts,planPreview
  try{
    starterCounts=bridge?.read?.('operating','ver-004-rc4')?.starterCounts
    planPreview=bridge?.read?.('economy')
  }catch{}
  const s=createPractice(true,{character:null,starterCounts,plan:planPreview,crops:plan?.crops,cropWater})
  const otherProduce=()=>s.crops.filter(({crop,key})=>s[key]&&!foodKeys.includes(key)&&!starterCrops.includes(crop))
  const beerTrial=editorMode&&query.get('beer')==='1'
  const menuTrial=editorMode&&!beerTrial&&query.get('menu')==='1'
  let showBrew=beerTrial||menuTrial
  if(beerTrial||menuTrial){
    // Dedicated Editor lesson only. No transaction, stock or wallet is touched.
    s.wheat=s.beer.rules[0]*5
    wakeUp(s.vitals)
    s.vitals.stamina=s.vitals.rules[0]*(menuTrial?12:60)
    s.vitals.satiety=s.vitals.rules[1]*(menuTrial?22:60)
  }
  const startTick=query.get('lightTick')
  if(/^[0-8]?[0-9]{1,2}$/.test(startTick))advance(s,Number(startTick))
  function defaults(collection,id){
    const category=['GenesisCharacters','Houses','Farms','Wildlife'].indexOf(collection)
    if(!plan||category<0||category===2&&id>2)return []
    const core=category===3?petBase(plan,id):[plan.characters,plan.houses,plan.farms][category]?.[id]
    const extra=plan.special?.[specialRow(category,id)]
    const values={...core,...(extra?flatten(extra):{})}
    return allFields.flatMap((k,i)=>values[k]?[{name:talentNames[i],bps:values[k]}]:[])
  }
  const cap=()=>editorMode?petPreview()[15]:7500
  // Studio samples use a disposable balance like purchases, never virtual
  // fixtures. Starter pairs are granted once by each house mint.
  if(editorMode)s.furniture=Object.fromEntries(FURNITURE.map(p=>[p.id,8]))
  const farms=practiceFarms(s,{interiors:homes,region,house,hero:guest?null:hero,rows:design.rows,bridge,query,defaults,cap})
  const releases=practiceRelease(s,farms,{bridge,query})
  region=farms.region
  house=farms.house
  // Only the first Genesis property of each region shares its repair state
  // with the existing scene designer. Sibling NFTs have independent bridges.
  const source=embedded?previewRules:practiceRoutes()
  let scoutUntil=0
  const routes={...source,paid:()=>source.paid(farms.active)||0,
    eligible:r=>s.tick>=scoutUntil?source.eligible(r):{eligible:0,blocked:'Scout again in '+time(scoutUntil-s.tick)+'.'},
    record:(_,cost)=>source.record(farms.active,cost)}
  let pendingPool=false
  const trialPets=[0,6,8,4,13]
  const petLimit=()=>routes.equipLimit?.()??3
  let followLimit=editorMode?petPreview()[16]:1
  const equippedHouse=()=>farms.roster().bindings.find(b=>b.key===farms.active)?.house
  const snapshot=()=>({
    decor:homes.decor(equippedHouse()),
    restAvailable:farms.playable,sleeping:projected(s.vitals).sleeping&&s.vitals.house===equippedHouse(),
    plots:s.plots,pens:s.pens,weather:s.rain?'rain':'fair',night:timing()>=450,
    season:treeSeason(),dayBlock:timing(),lightStep:2000,mail:releases.unread(),hasSickle:s.tools[4]>0,
    followers:farms.pets().slice(0,followLimit).map(species=>({species,image:petRow(species)?.image}))
  })
  function syncParty(){
    followLimit=editorMode?petPreview()[16]:1
    for(const id of trialPets.filter(id=>farms.assigned(id)!=null).slice(petLimit()))farms.assign(id,null)
  }
  const {paid,eligible}=routes
  let visiting=false
  let badge,gate
  const assessed=new Map()
  function updateBalance(){
    if(farms.active==null)return
    if(!assessed.has(farms.active))assessed.set(farms.active,{paid:0,charge:0})
    for(const [id,prior] of assessed){
      const n=source.paid(id)||0
      s.lands.get(id).repaired=!!n
      if(n===prior.paid)continue
      // A previously saved Editor crossing can cost more than the remaining
      // practice balance. Never let a reset refund more than this lesson paid.
      const charge=syncPracticeRepair(s,Math.min(n,s.seed+prior.charge),prior.charge)
      assessed.set(id,{paid:n,charge})
    }
  }
  updateBalance()
  if(editorMode&&['tailor','furnisher'].includes(plazaSpot)&&farms.playable){
    const budget=Math.min(250,s.market.ops)
    s.market.ops-=budget
    s.seed+=budget
  }
  if(menuTrial&&farms.playable){
    // Apply any saved bridge first. The lesson draws from the practice vault
    // and uses the regular brew path, so only the unspent wheat remains.
    s.market.ops-=100
    s.seed+=100
    for(const key of foodKeys)s[key]=1
    brewWheat(s,1,s.beer.revision)
  }
  function showTrial(){
    if(ended||!farms.playable||!editorVisible||site!=='farm')return badge?.set('')
    const label=trailLabel(region,paid(region),eligible(region).eligible>0)
    if(!label)return badge?.set('')
    if(!badge){
      badge=trailBadge($('game'),()=>{if(!panel.open)gate.walk()})
      $('game').lastElementChild.title='Walk to the next stop. Interact there to continue.'
    }
    badge.set(label,realms[region])
  }
  gate=mountPracticeGate({routes,
    doc:document,frame:()=>$('world').querySelector('iframe'),region:()=>region,
    active:()=>farms.playable&&!visiting&&!ended&&editorVisible&&!panel.open&&site==='farm',
    notice:toast,balance:()=>s.seed,debit:()=>{updateBalance();drawHud()},
    changed:()=>{updateBalance();syncParty();repaint();showTrial()},
    async go(){
      scoutUntil=s.tick+(source.cooldown?.()||300)
      showTrial()
      const meal={tame:mealBonus(s.meal,3),until:s.meal?.until??0}
      const season=treeSeason()
      if(embedded)return parent.postMessage({type:'blockshire:encounter:open',region,hero,house,meal,season,scouted:true},location.origin)
      visiting=true
      try{await expedition({region,hero,house,meal,season,notice:toast})}
      finally{visiting=false;pin();world?.focus()}
    }
  })
  const equipment=()=>({hero,house:house??0,region,cast:design.cast,project:design.project,art:design.art})
  const guide=node($('game'),'button',null,'practice-tip')
  guide.type='button'
  guide.style.maxWidth='46vw'
  guide.onclick=()=>open(farms.playable?'tasks':farms.character==null?'profile':'bag')
  const tasks=dock.querySelector('[data-open="tasks"]')
  const oldSync=sync.textContent
  const drawHud=()=>{
    statusHud(farms.playable?projected(s.vitals):null)
    const minute=(360+Math.floor(timing()*1440/900))%1440
    const two=n=>String(n).padStart(2,'0')
    const label=clock.querySelector('span'),pic=clock.querySelector('img')
    const icon=weatherIcon(s.rain?1:0,timing()>=450)
    if(pic.src!==icon)pic.src=icon
    const date=seasons[treeSeason()]+(seasonPreview<0?' '+(Math.floor(s.tick/900)%90+1):'')
    label.textContent=date+' · '+two(Math.floor(minute/60))+':'+two(minute%60)
    const line=node(label,'span',null,'clock-progress')
    node(line,'span',timing()+' / 900 ticks','day-ticks')
    node(line,'span',s.rain?'Rain':'Clear','base-height')
    $('money').textContent=s.seed.toLocaleString('en-US')+' SEED'
    $('user').textContent=farms.characterName(farms.character)||'Practice'
    const next=goals.find(([key])=>!actionKey(key))
    guide.textContent=farms.character==null?'Equip a character  ›':!farms.playable?'Equip farm & house  ›':next?next[1]+'  ›':'First harvest complete  ✓'
    journalBadge(activity(s.plots,s.pens))
  }
  let renderedSleep=false
  const repaint=()=>{
    drawHud()
    const view=snapshot()
    renderedSleep=view.sleeping
    world?.update(view)
  }
  const pin=()=>{last=performance.now()}
  const loop=()=>{
    const now=performance.now()
    if(!ended&&editorVisible&&!document.hidden){
      const v=projected(s.vitals)
      const visible=panel.open&&currentPanel?.section==='vitals'&&currentPanel.host.isConnected
      // Paint the projected state without changing the stored sleep interval.
      // Its satiety clock keeps advancing after the bed pose ends.
      if(renderedSleep&&!v.sleeping)repaint()
      else if(panel.open&&farms.playable)statusHud(v)
      if(panel.open&&currentPanel?.section==='bag')currentPanel.drink?.(farms.playable?v:null)
      if(visible&&currentPanel.status?.(v))open('vitals')
    }
    if(!visiting&&editorVisible&&!document.hidden&&!panel.open&&!arranging()&&(site||!farms.playable)&&!ended){
      elapsed+=Math.min(2000,now-last)
      const ticks=Math.floor(elapsed/2000)
      if(ticks){elapsed-=ticks*2000;advance(s,ticks);repaint();if(s.tick-ticks<scoutUntil&&s.tick>=scoutUntil)showTrial()}
    }
    last=now
  }
  const travel=(where,gate)=>{
    if(!farms.playable)return open('bag')
    if(!world.travel(where,gate))return toast('This path is closed.')
    site=''
    close()
  }
  function applyFarm(){
    const moving=region!==farms.region||(house??0)!==(farms.house??0)
    region=farms.region
    house=farms.house
    if(moving)site=''
    $('world').inert=!farms.playable
    $('world').style.visibility=farms.playable?'':'hidden'
    updateBalance()
    drawHud()
    world.update({...equipment(),...snapshot()})
    if(!moving&&site==='farm')gate.sync()
    showTrial()
    return moving
  }
  const renameCharacter=(id,name)=>open('confirmName',{id,name})
  function farmControls(host){
    function edit(action){
      if(!host.isConnected||ended)return
      try{
        action()
        applyFarm()
        open('bag')
      }catch(error){open('bag',{},error.message)}
    }
    return {
      allowLastRemoval:true,renameCharacter,
      farmStatus:key=>({repaired:!!source.paid(key),plots:s.lands.get(key)?.plots}),
      removeFarm:key=>open('releaseFarm',{key}),
      equipFarm:(id,home)=>edit(()=>farms.equip(id,home)),
      replaceFarm:(id,home,key=farms.active)=>open('releaseFarm',{key,id,home}),
      houseFarm:(key,home)=>edit(()=>farms.bind(key,home)),
      detachHouse:key=>edit(()=>farms.detach(key)),
      visitFarm(key,where){
        if(!host.isConnected||ended||!['farm','ranch'].includes(where))return
        try{
          farms.select(key)
          // Updating the region mounts its farm. For another copy of the
          // same type or a ranch, explicitly mount the requested scene.
          if(applyFarm()&&where==='farm')close()
          else travel(where)
        }catch(error){toast(error.message)}
      }
    }
  }
  let previewMap=editorMode&&startPlaza&&new URLSearchParams(location.search).get('map')==='1'
  const handle=(action,d)=>{
    if(action==='scene'){
      sceneId=d.id
      site=d.kind
      if(site==='farm')gate.sceneReady()
      showTrial()
      $('world').setAttribute('aria-label',d.name)
      if(pendingPool){
        pendingPool=false
        if(site==='market'&&!panel.open)openPool()
      }
      if(showBrew&&site==='tavern'){
        showBrew=false
        if(!panel.open)open('npc',{npcId:1})
      }else if(previewMap){
        previewMap=false
        if(!panel.open)open('map')
      }
      if(panel.open)panel.focus()
    }else if(!panel.open)open(action,d)
  }
  function stop(){
    stopDecorating()
    statusHud(null)
    ended=true
    stopPreview()
    stopFarms?.()
    clearInterval(timer)
    document.removeEventListener('visibilitychange',pin)
    gate.destroy()
    world.destroy()
    $('world').inert=false
    $('world').style.visibility=''
    guide.remove()
    badge?.remove()
    $('game').hidden=true
    $('splash').hidden=false
    sync.textContent=oldSync
    sync.onclick=null
    $('toast').hidden=true
    leave()
  }
  function openPool(){
    if(ended||(farms.playable&&site!=='market'))return
    back(farms.playable?null:()=>open('profile'))
    const host=sheet('Wishing Pool','wish')
    currentPanel={section:'wish',host}
    showWish({host,practice:s,design,editorMode,repaint,toast,close,
      openRelease:()=>{if(host.isConnected)open('release')}})
  }
  function open(section,detail={},notice=''){
    if(ended||arranging())return
    if(section==='wish')return openPool()
    if(section==='wardrobe'&&!homes.hasWardrobe())return toast('Place a wardrobe in one of your houses first.')
    if(section==='decorate'&&site!=='room')return
    if(!farms.playable&&!['confirmName','release','bag','releaseFarm','profile','wardrobe','album','forecast','market','propertyReview','animalReview','animalOrder'].includes(section))
      return open('bag',{},'Equip a character, a farm and a house to resume.')
    if(section==='release'&&farms.playable&&site!=='market')return
    if(['paidRename','confirmRename'].includes(section)&&site!=='market')return
    if(['plot','well','seeds'].includes(section)&&site!=='farm'||section==='pen'&&site!=='ranch')return open('journal')
    if(section==='npc'&&site!==[null,'tavern','market','market'][detail.npcId])return open('map')
    if(section==='decorate'){
      const key=equippedHouse(),room=Number(sceneId.split('-').at(-1))
      return decorate(world,{house,room,pose:detail.pose,decor:homes.decor(key),
        inventory:homes.inventory(key,s.furniture),mode:editorMode?'editor':'practice',
        save:words=>{
          if(ended||key!==equippedHouse()||site!=='room')return false
          homes.save(key,words);repaint();toast('Room saved for this session.');return true
        }})
    }
    const title=section==='npc'?npc[detail.npcId]:section==='seeds'?'Seed Cart':names[section]||heading(section,detail)
    const host=sheet(title,section)
    currentPanel={section,detail,host}
    back(null)
    const line=(text,cls='muted')=>node(host,'p',text,cls)
    const nav=()=>node(host,'div',null,'study-controls')
    const icon=(box,id)=>{
      const row=design.rows.find(r=>Number(r.id)===id&&r.collection===(id>=7000?'Items':'Farm'))
      if(row){const img=node(box,'img');img.src=row.image;img.alt=''}
    }
    const entry=(id,name,desc,parent=host)=>{
      const row=node(parent,'div',null,'study-strip')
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
        if(action==='skip'){advance(s,i);showTrial();result='Advanced '+i+' ticks.'}
        else {settleDay(s);result=act(s,action,i,j);if(action!=='harvest'||result.startsWith('Harvested'))done.add(action)}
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
      if(section!=='forecast')node(host,'small','Practice paused · Skip time below or close to resume. A day takes 30 minutes.','study-info')
      const row=nav()
      doIt(row,'+ ¼ day','skip',225)
      doIt(row,'+ 1 day','skip',900)
      if(s.canPlay)doIt(row,s.rain?'Stop rain':'Start rain','rain')
    }
    if(notice)node(host,'div',notice,'study-result').setAttribute('role','status')
    if(section==='seeds'){
      return renderSeedCart(host,{balance:Math.floor(s.seed),items:practiceSeedItems(s,design.rows),
        selectedId:detail.selectedId,openBag:()=>open('bag'),
        buy:(id,qty)=>{
          if(!host.isConnected||ended||site!=='farm')return
          settleDay(s)
          act(s,'buySeed',id,qty)
          repaint()
          open('seeds',{selectedId:id})
        }})
    }
    if(activeMeal(s.meal)&&['profile','plot','pen','well','camp'].includes(section))line(effectText(s.meal),'study-note')
    const beerRevision=s.beer.revision
    if(section==='vitals'){
      const preview=editorMode?()=>{
        if(!host.isConnected||ended)return
        const v=s.vitals
        wakeUp(v)
        v.stamina=v.satiety=v.carry=v.foodCarry=0
        v.speed=v.rules[14]
        repaint()
        open('vitals',{},'Editor preview · Rest or eat to recover.')
      }:null
      currentPanel.status=statusPanel(host,{practice:true,bed:hasBed(homes.decor(equippedHouse()),equippedHouse()),v:projected(s.vitals),sceneId,house:equippedHouse(),
        rows:design.rows,travel,stock:i=>s[foodKeys[i]],preview,beer:s.beer,
        submit(method,i,n){
          if(!host.isConnected||ended)return
          if(method==='eat')act(s,'eat',foodIds[i],n)
          else if(method==='drinkBeer')drinkBeer(s,beerRevision)
          else if(method==='sleep'){
            if(!hasBed(homes.decor(equippedHouse()),equippedHouse()))throw Error('Place a bed in your bedroom first.')
            rest(s.vitals,equippedHouse())
          }
          else wakeUp(s.vitals)
          repaint()
          if(method==='eat'||method==='drinkBeer')open('vitals')
          else close()
        }})
      return
    }
    if(section==='confirmName'){
      const {id,name}=detail
      back(()=>open('profile'))
      line('Character #'+id+' · '+name,'study-note')
      line('This uses the free name and sets Name Status to Named and Renamed to Yes, even for the original name. Later changes cost SEED at the plaza noticeboard. Practice resets when you leave.')
      button(nav(),'Confirm name',()=>{
        if(ended||!host.isConnected)return
        try{
          farms.renameCharacter(id,name)
          repaint()
          open('profile',{},'Character #'+id+' named '+name+'.')
        }catch(error){open('profile',{},error.message)}
      })
      see(nav(),'Cancel','profile')
      return
    }
    if(section==='paidRename'){
      const valid=()=>host.isConnected&&!ended&&site==='market'&&farms.playable
      return import('./release.mjs?v=975a01ec41daf4e2').then(({renderPaidRename})=>{
        if(!valid())return
        return renderPaidRename(host,{practice:true,rows:design.rows,open,previewRename:farms.previewRename,
          buyRename:async(quote,name)=>{
            if(valid())open('confirmRename',{quote,name})
            return false
          }})
      }).catch(()=>{if(valid())line('Unable to load the name service. Close it and try again.')})
    }
    if(section==='confirmRename'){
      const {quote,name}=detail
      if(!quote)return open('paidRename')
      back(()=>open('paidRename'))
      line('Character #'+quote.id+' · '+quote.name+' → '+name,'study-note')
      line('Pay '+(quote.fee/unit).toLocaleString('en-US')+' SEED to the treasury. The new name stays with the NFT. Future changes still cost SEED. Practice resets when you leave.')
      button(nav(),'Pay and rename',()=>{
        if(ended||!host.isConnected||site!=='market'||!farms.playable)return
        try{
          farms.buyRename(quote,name)
          repaint()
          open('profile',{},'Character #'+quote.id+' renamed to '+name+'.')
        }catch(error){open('paidRename',{},error.message)}
      })
      see(nav(),'Cancel','paidRename')
      return
    }
    if(section==='release'||section==='mailbox'){
      const mailbox=section==='mailbox'
      back(mailbox?null:openPool)
      const valid=()=>host.isConnected&&!ended&&(mailbox?farms.playable:!farms.playable||site==='market')
      return import('./release.mjs?v=975a01ec41daf4e2').then(async({renderRelease,renderMail})=>{
        if(!valid())return
        const ctx={
          rows:design.rows,practice:true,open,previewRelease:releases.previewRelease,
          previewMail:()=>{const list=releases.previewMail();repaint();return list},
          goToPool:()=>{
            if(!valid())return
            if(site==='market')return openPool()
            pendingPool=true
            travel('market')
          },
          buyPreview:async quote=>{
            if(!valid())return
            try{releases.buyPreview(quote);repaint();return open('release')}
            catch(error){open('release',{},error.message)}
          },
          refresh:()=>{if(valid())open(section)}
        }
        return mailbox?renderMail(host,ctx):renderRelease(host,ctx)
      }).catch(()=>{if(host.isConnected)line('Unable to load this page. Close it and try again.')})
    }
    if(section==='releaseFarm'){
      const {key,id,home}=detail
      back(()=>open('bag'))
      line(farms.label(key),'study-note')
      line('The house and pets return to your bag. Crops keep growing at their base rate and still need water.')
      line('All animals move to your bag. Finished eggs and unused feed are returned. Unfinished production ends.','warn')
      button(nav(),id==null?'Unequip farm':'Replace farm',()=>{
        if(!host.isConnected||ended)return
        try{
          if(id==null)farms.remove(key)
          else farms.equip(id,home,key)
          applyFarm()
          open('bag')
        }catch(error){open('bag',{},error.message)}
      })
      return
    }
    if(['plot','pen','journal','forecast','well'].includes(section)&&s.estates.size>1)
      line(farms.label(),'study-note')
    if(['help','album','map'].includes(section)){
      const state=section==='album'?{beer:{rules:s.beer.rules}}:{playing:true,farmRoster:farms.roster(),journey:{characterNames:s.characterNames,usedCharacters:[...s.usedCharacters].map(BigInt),starters:s.starters,starterCounts:s.starterCounts,garden:{plots:s.plots},draws:[{equipped:hero},{equipped:house},{equipped:region}]}}
      if(section==='map')state.calendar={season:treeSeason()}
      return renderPanel(host,{section,open,state,detail,travel,...farmControls(host),sceneKind:site,rows:design.rows,art:design.art,onBack:back,practice:true,editorMode})
        .catch(()=>{if(host.isConnected)line('Unable to load this page. Close it and try again.')})
    }
    if(section==='journal'){
      renderJournal(host,{plots:s.plots,pens:s.pens,rain:s.rain,site,rows:design.rows,open,travel,practice:true})
      return
    }
    const produce=(farm,key)=>{
      const id=produceIds[key],name=s.crops.find(c=>c.key===key)?.name||({eggs:'Eggs',milk:'Milk',carrot:'Carrot',corn:'Corn',strawberry:'Strawberry'})[key]
      const pool=farm.market.pools[id]
      entry(id,name,farm[key]+' in bag · '+pool.stock+' in stock · '+pool.reserve+' SEED reserve')
      if(editorMode){
        const status=villagePreview(farm.market,id)
        if(status)line(status,'study-note')
      }
      for(const side of ['sell','buy']){
        const sell=side==='sell'
        if(sell&&!farm[key])continue
        let q
        try{q=produceQuote(farm,key,side)}catch{line('No '+side+' quote available.');continue}
        const high=q.impactBps>500
        line((sell?'Receive ':'Pay ')+q.total+' SEED · Tax '+q.tax+' included · '+(sell?'Min ':'Max ')+q.limit+
          ' · Impact '+(q.impactBps/100).toFixed(2)+'% · Valid 2 min',high?'warn':'muted')
        let confirm=false
        const b=button(nav(),(sell?'Sell '+farm[key]:'Buy one')+' · '+q.total+' SEED',()=>{
          if(high&&!confirm){confirm=true;b.textContent='High impact · Confirm '+side;return}
          order(()=>{
            const message=tradeProduce(farm,key,side,q)
            if(sell&&farm===s)done.add('sell')
            return message
          },section,detail)
        })
        b.disabled=!sell&&farm.seed<q.total
      }
    }
    if(section==='restock'){
      back(()=>open('profile'))
      line('Separate example · '+example.seed+' SEED · Your practice farm stays unchanged.','study-note')
      line('Sell wheat or eggs to stock the shop. Buy one back and watch the quantity drop.')
      produce(example,'wheat')
      produce(example,'eggs')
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
      const info=a.dead?'Deceased. Keep, sell or pay to clear this animal.':warning+' · Starvation in '+time(plan.lastFed[j]+a.care.death-farm.tick)+' · Lifetime left '+time(a.expiresAt-farm.tick)
      const box=entry(a.units?6000:5000,'Spot '+(j+1)+' · Chicken #'+a.serial+' · '+stage+production,info)
      const actions=nav()
      if(section!=='feeder'){
        if(a.sale)see(actions,'Listed · '+a.sale.price+' SEED','market')
        else see(actions,'List for sale','animalOrder',{serial:a.serial})
      }
      if(section!=='feeder'&&!a.sale)doIt(actions,a.resolved&&a.units?'Collect & move out':a.ready&&!a.dead?'End cycle & move out':'Move out','remove',i,j)
      if(a.dead){if(!a.sale)doIt(actions,'Clear · '+farm.clearFee+' SEED','clear',i,j,farm.seed<farm.clearFee);return}
      if(a.resolved)doIt(actions,a.units?'Collect egg':'Clear cycle','collect',i,j)
      else if(!a.ready){
        const blocked=pen.level<troughMinimum(farm)?'Fill trough first':!farm.wheat?'Need wheat':''
        doIt(actions,blocked||'Feed','feed',i,j,!!blocked)
      }
      if(pen.feeder&&!canEat(a))node(box,'small',a.ready?'Clear this cycle to resume automatic feeding.':'Feed by hand to resume automatic feeding.')
    }
    function chickenCard(a,where){
      const status=['Healthy','Hungry','Production paused','Critical','Deceased'][a.stage]
      const deadline=a.dead?'Transfers as a deceased animal':
        'Lifetime left '+time(a.expiresAt-s.tick)+' · Starvation in '+time(a.lastFed+a.care.death-s.tick)
      const offer=a.sale?' · '+a.sale.price+' SEED · Expires in '+time(a.sale.expiry*rules.ticksPerBlock-s.tick):''
      entry(5000,'Chicken #'+a.serial+' · '+status,where+offer+' · '+deadline)
    }
    function ownedAnimals(){
      const own=s.loose.map(a=>({a,where:'In bag'}))
      for(const [key,land] of s.estates)for(const [i,p] of land.pens.entries())for(const a of p.animals)
        if(a.occupied)own.push({a,where:(s.estates.size>1?farms.label(key)+' · ':'')+'In pen '+(i+1),inside:true})
      return own
    }
    function propertyName(category,token){
      return (category===2?farms.label(token):farms.houseName(token))+' · Token '+token
    }
    if(section==='propertyReview'){
      const {category,token,other}=detail
      back(()=>open('market'))
      const name=propertyName(category,token)
      line((other?'Buy back ':'Sell ')+name,'study-note')
      if(category===2){
        const land=s.lands.get(token)
        line((land?.plots.filter(p=>!p.locked).length??1)+' plots · '+(land?.plots.filter(p=>p.used).length??0)+' planted · '+
          (land?.pens.filter(p=>!p.locked).length??0)+' pens · '+(land?.pens.filter(p=>p.feeder).length??0)+' feeders · '+
          (land?.repaired?'Crossing repaired':'Unrepaired crossing'))
        line('Crops, cleared plots, pens, feeder unlocks and repairs follow this farm. The house, animals, pets and unused food stay with their owner. Unfinished production ends.','warn')
      }else{
        line(bundleSummary(homes.decor(token)),'study-note')
        showBundle(host,token,homes.decor(token))
        line('Bound furniture keeps its room, position and direction. Other furniture, the farm and its crops stay with the seller.')
      }
      const actions=nav()
      const label=node(actions,'label','Practice price · SEED ')
      const price=node(label,'input')
      price.type='number'
      price.min='1'
      price.max='240000'
      price.step='1'
      price.value='100'
      const summary=node(host,'small',null,'study-info')
      let quote
      const confirm=button(nav(),other?'Buy from neighbor':'Confirm practice sale',()=>{
        if(!host.isConnected||ended||!quote)return
        order(()=>{
          const result=farms.trade(quote)
          applyFarm()
          return result
        })
      })
      price.oninput=()=>{
        quote=null
        try{
          const n=/^[1-9][0-9]*$/.test(price.value)?Number(price.value):NaN
          const q=farms.quote(category,token,n,other)
          if((other?s:s.neighbor).seed<q.price)throw Error('The buyer has insufficient SEED.')
          summary.textContent='Buyer pays '+q.price+' · Seller receives '+(q.price-q.fee)+' · Treasury fee '+q.fee+' SEED'
          quote=q
        }catch(error){summary.textContent=error.message}
        confirm.disabled=!quote
      }
      price.oninput()
      return
    }
    if(['market','animalOrder','animalReview'].includes(section)){
      const own=ownedAnimals()
      const neighbor=s.neighbor?.loose.filter(a=>a.sale).map(a=>({a,where:'Neighbor’s bag',neighbor:true}))||[]
      line('Practice market · '+s.seed+' SEED · No wallet or online trades.','study-note')
      if(section==='animalOrder'){
        back(()=>open('market'))
        const item=own.find(x=>x.a.serial===detail.serial)
        if(!item||item.a.sale)return open('market')
        const {a,inside,where}=item
        chickenCard(a,where)
        line(a.dead?'The buyer receives the deceased animal. Disposal remains optional.':
          inside?'A sale collects any finished egg for you and ends the current cycle.':'No feeding or water in your bag. Age and hunger keep advancing.')
        const inputs=nav()
        const priceLabel=node(inputs,'label','Asking price · SEED ')
        const price=node(priceLabel,'input')
        price.type='number'
        price.min='1'
        price.max='240000'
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
        const exit=inside?button(actions,'Move out & list',()=>submit(true),'secondary'):null
        if(exit&&!a.dead)line('Moving out frees the spot. Age and hunger keep advancing in the bag.')
        if(inside&&!a.dead&&a.ready)line('Moving out ends production. Only finished eggs are collected.')
        price.oninput=()=>{
          let valid=false
          try{
            const value=amount(),fee=animalFee(value,s.market.p2pBps)
            quote.textContent='You receive '+(value-fee)+' SEED. Treasury fee '+fee+' SEED ('+s.market.p2pBps/100+'%, rounded up to cents).'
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
        line('Buyer pays '+q.total+' SEED · Seller receives '+(q.price-q.fee)+' · Market fee '+q.fee,'study-note')
        if(q.stage===4)line('The buyer receives this deceased chicken. Paid disposal is optional.','warn')
        else line('The chicken moves to the buyer’s bag with its age and hunger unchanged.')
        if(!q.neighbor)line('Your practice neighbor is the buyer. This removes the chicken from your farm.')
        const label=q.neighbor?(q.stage===4?'Buy deceased chicken':'Buy chicken'):'Confirm practice sale'
        const confirm=button(nav(),label+' · '+q.total+' SEED',()=>order(()=>tradeChicken(s,q,q.stage===4)))
        confirm.disabled=(q.neighbor?s:s.neighbor).seed<q.total
        if(confirm.disabled)line('The buyer has insufficient SEED.')
        see(nav(),'Back to listings','market')
        return
      }
      if(!s.neighbor){
        line('Invite a practice neighbor to buy or sell. They sell wheat to fund purchases and list a chicken for '+s.chickenCost+' SEED.')
        doIt(nav(),'Invite practice neighbor','invite')
      }else line('Practice neighbor · '+s.neighbor.seed+' SEED · Their first listing starts outside a pen.')
      beerMarket(s,{entry,nav,node,line,button,order})
      if(s.neighbor){
        const panel=node(host,'details')
        node(panel,'summary','Trade farms & houses')
        for(const other of [false,true])for(const category of [2,1])for(const token of farms.inventory(category,other)){
          const row=node(panel,'div',null,'study-controls')
          node(row,'span',propertyName(category,token))
          see(row,other?'Buy back':'Sell','propertyReview',{category,token,other})
        }
        if(!farms.playable)see(nav(),'Farm equipment','bag')
      }
      if(!neighbor.length&&s.neighbor)line('No chicken offers from your neighbor.')
      for(const item of [...neighbor,...own]){
        const {a,where}=item
        chickenCard(a,where)
        const actions=nav()
        if(a.sale){
          if(!item.neighbor)doIt(actions,'Cancel listing','cancelAnimal',a.serial)
          if(!a.dead&&a.ready)line('Completed eggs go to the seller. Unfinished production ends at sale.')
          if(s.neighbor)see(actions,item.neighbor?'Review purchase':'Review practice sale','animalReview',{serial:a.serial,neighbor:!!item.neighbor})
        }else see(actions,'List for sale','animalOrder',{serial:a.serial})
      }
      if(!own.length)line('Use an adoption voucher in a ranch pen to list a chicken.')
      if(site==='ranch')see(nav(),'Back to pens','journal')
      else go(nav(),'Go to ranch','ranch')
      line('Outside a pen, age and hunger continue without food or water. A deceased chicken remains yours until sold or disposed of.')
      timeButtons()
      const skip=nav()
      for(const [name,n] of [[time(rules.hunger),rules.hunger],[time(rules.death),rules.death]])doIt(skip,'+ '+name,'skip',n)
      return
    }
    if(section==='feeder'){
      back(()=>open('profile'))
      const pen=lesson.pens[0]
      line('Separate example · Default rules · '+lesson.seed+' SEED · '+lesson.wheat+' wheat · '+lesson.eggs+' egg'+(lesson.eggs===1?'':'s')+' in bag · '+time(lesson.tick)+' elapsed','study-note')
      if(!lesson.tick&&!pen.feeder)line('All 3 chickens just ate. Unlock the shared feeder, store 6 wheat and skip 10 hours. Your practice farm stays unchanged.')
      else if(!lesson.tick)line(pen.meals>=6?'Skip 10 hours. Each of the three chickens will eat twice.':'Store 6 wheat together, then skip 10 hours.')
      else if(pen.animals.some(a=>a.units))line('Collect each egg. Idle chickens wait 12 days and 12 hours from their last meal.')
      else if(lesson.eggs===3&&lesson.tick>=rules.stop+rules.critical)line('Idle chickens eat every 12 days and 12 hours. Withdraw any unused wheat or feed by hand with water to start another egg.')
      else if(lesson.eggs===3&&pen.meals>=3){
        const next=Math.min(...feedSchedule(pen,lesson.tick).next.filter(Boolean))-lesson.tick
        if(next===6*rules.stop)line('No wheat spent after 10 days. Skip another 2 days and 12 hours for the next meal.')
        else if(next===rules.critical)line('Skip 10 days to check the balance, then another 2 days and 12 hours for the next meal.')
        else line('Idle chickens eat every 12 days and 12 hours from their last meal.')
      }else if(lesson.eggs===3)line('Store 6 wheat again and skip 12 days and 12 hours. The three idle chickens will eat just 3 wheat in total.')
      const skip=nav()
      for(const ticks of [rules.hunger,rules.stop,6*rules.stop,24*rules.stop,rules.critical,rules.death])doIt(skip,'+ '+time(ticks),'skip',ticks)
      feeder(lesson,pen,0)
      const controls=nav()
      if(pen.level<rules.minimum)doIt(controls,lesson.rain?'Stop rain':'Refill with rain','rain')
      button(controls,'Reset example',()=>{lesson=createFeederExample();open('feeder')},'secondary')
      return
    }
    if(section==='wardrobe'){
      const onBack=()=>open('profile')
      back(onBack)
      node(host,'div','Demo inventory · 16 styles plus starter gear. Changes reset when you leave practice.','wd-caption')
      return renderWardrobe(node(host,'div',null,'stack'),{
        characters:wardrobe.characters(farms.characterName),inventory:wardrobe.inventory,
        selected:detail.id??farms.character,practice:true,onBack,
        onSave(character,look){
          if(ended||!host.isConnected)return false
          design=wardrobe.save(character.id,look)
          if(character.id===farms.character)world.update(equipment())
          if(farms.playable&&character.id===farms.character)close()
          else open('wardrobe',{id:character.id})
          toast('Saved in practice · '+character.name)
        }
      })
    }
    if(section==='profile'){
      const actions=nav()
      if(homes.hasWardrobe())button(actions,'Dressing Room',()=>open('wardrobe'))
      else line('Place a wardrobe in one of your houses to open the Dressing Room.')
      if(farms.playable)see(actions,'Food & rest','vitals')
      if(editorMode&&farms.playable){
        const group=nav()
        button(group,'Plaza',()=>travel('market'))
        button(group,'Sculptures',()=>plaza.statues())
        const assigned=farms.pets()
        button(group,assigned.length?'Remove preview pets':'Equip preview pets',()=>{
          if(assigned.length)for(const id of assigned)farms.assign(id,null)
          else{
            const free=trialPets.filter(id=>farms.assigned(id)==null)
            const slots=petLimit()-(trialPets.length-free.length)
            if(slots<=0)return open('camp')
            for(const id of free.slice(0,Math.min(2,slots)))farms.assign(id,farms.active,petLimit())
          }
          repaint()
          open('profile')
        },'secondary')
        see(group,'Assign pets','camp')
      }
      line((editorMode?'Editor':'Local practice')+' · '+farms.label()+' · Progress resets when you leave or reload.','study-note')
      if(!farms.playable){
        button(nav(),'Wishing Pool',openPool)
        line('Genesis draws only require an active wallet. Use the Wishing Pool to review available releases.')
      }
      if(farms.character!=null){
        renderCharacterName(host,farms.character,farms.characterName(farms.character),renameCharacter)
        line(characterStarter({usedCharacters:[...s.usedCharacters],starters:s.starters},farms.character))
      }
      line('Choose one farm on your first planting. Plains · '+s.starterCounts[0]+' wheat, Coast · '+s.starterCounts[1]+' sugarcane, Highlands · '+s.starterCounts[2]+' potatoes. If all fail before any harvest, replant once within 7 real days.')
      see(nav(),'Farm equipment','bag')
      line('Try wheat and chickens. This lesson uses fixed example yields. The Editor applies Dashboard growth and watering effects per farm.')
      if(editorMode){
        line(s.operatingAt?'Dashboard preview · Published '+new Date(s.operatingAt).toLocaleString():'Using the default practice rules.','study-note')
        line('Wheat lifespan '+time(s.lifespans[3000])+' · Chicken lifespan '+time(s.lifespans[5000])+
          ' · Voucher '+s.chickenCost+' SEED · Feeder '+s.feederPrice+' SEED')
        line('Changes apply to new crops and adoptions. An occupied pen keeps its care schedule until empty.')
      }
      const examples=nav()
      see(examples,'Try automatic feeding','feeder')
      see(examples,'Try shop restocking','restock')
      see(examples,'Practice market','market')
      const avatars=node(host,'div',null,'seed-tray')
      for(const r of design.rows.filter(r=>r.collection==='GenesisCharacters')){
        const b=button(avatars,'',()=>{
          if(Number(r.id)===farms.character)return close()
          hero=Number(r.id)
          farms.setCharacter(hero)
          applyFarm()
          farms.playable?close():open('bag')
          toast(characterStarter({usedCharacters:[...s.usedCharacters],starters:s.starters},hero))
        })
        const id=Number(r.id),custom=farms.characterName(id)
        const label=(custom||r.name)+' · #'+id+' · '+characterStarter({usedCharacters:[...s.usedCharacters],starters:s.starters},id)
        b.setAttribute('aria-label',label);b.title=label
        b.setAttribute('aria-pressed',String(farms.character===Number(r.id)))
        const img=node(b,'img');img.alt='';img.src=r.image
      }
      if(farms.character!=null)button(nav(),'Unequip character',()=>{farms.setCharacter(null);applyFarm();open('profile')},'secondary')
      else line('Choose a character to resume management. Crops and animals keep aging.')
      line('Switching characters keeps the same farms and houses. Change the house on each farm in your bag.')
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
      line('Day '+(Math.floor(s.tick/900)+1)+' · '+timing()+' / 900 ticks · 30 min per day. Practice pauses while a menu is open.')
      bar(timing()/9)
      line('Tree colors · Auto follows the calendar. Previewing a season only changes the leaves.','study-note')
      const colors=nav()
      colors.setAttribute('role','group')
      colors.setAttribute('aria-label','Tree colors')
      for(const [i,name] of ['Auto',...seasons].entries()){
        const selected=i-1===seasonPreview
        const choice=button(colors,name,()=>{
          seasonPreview=i-1
          repaint()
          close()
        },selected?'':'secondary')
        choice.setAttribute('aria-pressed',String(selected))
      }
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
        for(const {crop,name} of s.crops){
          if(s.seeds[crop])entry(3000+crop,name+' Seeds × '+s.seeds[crop],'Plant on a compatible farm.')
        }
        for(const {crop,name,key} of otherProduce())entry(4000+crop,name+' × '+s[key],'Sell at the produce stall.')
        if(farms.playable)see(nav(),'Food & rest','vitals')
        currentPanel.drink=renderDrink(host,{rows:design.rows,beer:s.beer,vitals:farms.playable?projected(s.vitals):null,
          drink:()=>order(()=>drinkBeer(s,beerRevision),'bag'),sell:()=>open('market')})
        const farmRoster=farms.roster()
        if(!farms.playable){
          if(s.neighbor)see(nav(),'Practice market','market')
          line('Management paused. Crops and animals keep aging.','study-note')
          button(nav(),'Wishing Pool',openPool)
          if(farms.character==null)see(nav(),'Equip character','profile')
        }
        renderFarmBag(host,{practice:true,art:design.art,state:{farmRoster,calendar:{season:treeSeason()}},detail,rows:design.rows,...farmControls(host)})
        const missing=farmRoster.types.filter(t=>farms.issued(2,t.id)<(propertyCaps[2][t.id]??8)&&(farmRoster.owned.find(o=>o.id===t.id)?.quantity||0)<farmRoster.perType)
        const homes=[0,1,2].filter(id=>farms.issued(1,id)<propertyCaps[1][id]&&farmRoster.houses.filter(o=>o.design===id).length<farmRoster.limit)
        if(missing.length||homes.length){
          const preview=node(host,'details')
          node(preview,'summary','Try other farms and houses')
          node(preview,'p','Temporary copies for practice. Assign a house to enter each farm.','muted')
          function copies(title,options,grant){
            if(!options.length)return
            node(preview,'small',title,'study-info')
            const row=node(preview,'div',null,'study-controls')
            for(const {id,name} of options)button(row,'+ '+name,()=>{
              if(!host.isConnected||ended)return
              grant(id)
              open('bag',grant===farms.grant?{farmId:id}:detail,name+' added to your practice bag.')
            },'secondary')
          }
          copies('Farms',missing,farms.grant)
          copies('Houses',homes.map(id=>({id,name:farms.houseName(id)})),farms.grantHouse)
        }
        entry(4000,s.seed+' SEED · Practice supplies',s.wheat+' wheat · '+s.sugarcane+' sugarcane · '+s.potato+' potatoes · '+s.eggs+(s.eggs===1?' egg':' eggs')+' · '+s.chickens+' chicken voucher'+(s.chickens===1?'':'s'))
        if(foodKeys.some(key=>s[key]))line(foodKeys.filter(key=>s[key]).map(key=>s[key]+' × '+key).join(' · '))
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
          const maxWear=Math.max(...s.cultivation.tiers.map(t=>t[1]))
          s.tools.forEach((life,i)=>{
            const price=toolPrice(s,i)
            if(price&&(!life||i===2&&life<maxWear))doIt(links,tools[i]+' · '+price+' SEED','buyTool',i)
          })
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
      settleDay(s)
      if(eggs&&detail.dish){
        const dish=detail.dish
        const menu={npcId:1}
        back(()=>open('npc',menu))
        line(orderText(dish,projected(s.vitals)),'study-note')
        line(ingredients(dish.units)+' · From market stock')
        line(priceText(dish))
        line('Balance '+s.seed+' SEED. Review within 2 minutes. The effect starts immediately and uses real time.')
        const controls=nav()
        button(controls,s.seed<dish.price?'Not enough SEED':'Order · '+dish.price+' SEED',()=>order(()=>{
          settleDay(s)
          const meal=purchaseMeal(s,dish)
          return 'Paid '+dish.price+' SEED for '+mealNames[meal.id]+'.'
        },'npc',menu)).disabled=s.seed<dish.price
        see(controls,'Back to menu','npc',menu)
        return
      }
      if(eggs){
        if(beerTrial)line('Editor · Sample wheat and reduced bars for testing. Resets on exit.','study-info')
        if(menuTrial)line('Editor · Sample food and SEED reset on exit.','study-info')
        const showMenu=()=>renderMenu(host,{vitals:projected(s.vitals),menu:mealNames.map((_,id)=>mealQuote(s.market,id)),
          meal:activeMeal(s.meal),balance:s.seed,available:farms.playable,
          bag:farms.playable?practicePantry(s):null,openBag:()=>open('vitals'),
          refresh:()=>open('npc',{npcId:1}),onBuy:dish=>open('npc',{npcId:1,dish})})
        if(!beerTrial)showMenu()
        if(menuTrial)line('Practice prices start at opening stock and change as you trade. Dashboard pool estimates are separate.','study-info')
        renderBrew(host,{rows:design.rows,beer:s.beer,wheat:s.wheat,
          brew:n=>order(()=>brewWheat(s,n,beerRevision),'npc',{npcId:1}),bag:()=>open('bag')})
        if(beerTrial)showMenu()
      }
      line('Practice shop · '+s.seed+' SEED · Produce you sell goes straight back on sale.','study-note')
      if(!eggs)line('Chickens eat one wheat per feeding. Save some before selling.')
      for(const key of eggs?['eggs']:['wheat','sugarcane','potato'])produce(s,key)
      if(!eggs)for(const {key} of otherProduce())produce(s,key)
      if(eggs){
        see(nav(),'Sell animals','npc',buyback)
        line('Tavern kitchen · '+kitchenText(s.market),'study-note')
        line('One order per active farm. The kitchen uses only surplus stock. The village uses what remains above opening stock.')
        if(editorMode){
          const m=s.market
          line(seasons[m.season]+' · '+m.mealsSold+' paid meals · '+m.mealSales+' SEED sales · '+m.mealCost+' ingredient cost')
          line('Public budgets · Tasks '+m.npc+' · Livestock '+m.livestock+' · Events '+m.events+' SEED')
          if(m.lastMealDay!=null)line('Last UTC close · '+Object.values(m.pools).reduce((n,p)=>n+p.spoiled,0)+' surplus goods spoiled')
        }
        const examples=nav()
        const report=node(host,'div',null,'muted')
        report.setAttribute('aria-live','polite')
        const show=withMilk=>{
          const sample=kitchenExample(s.market.kitchen,withMilk,s.market)
          report.replaceChildren()
          node(report,'p','Example only · Three farms sold 12 wheat, 8 eggs and '+(withMilk?5:0)+' milk. Your stock stays unchanged.')
          node(report,'p',sample.meals+' meals served · Kitchen / Village / Remaining surplus')
          for(const [i,v] of sample.ingredients.entries())
            node(report,'p',['Wheat','Eggs','Milk'][i]+' · '+v.kitchen+' / '+v.village+' / '+v.left)
        }
        button(examples,'Preview daily close',()=>show(true),'secondary')
        button(examples,'Try without milk',()=>show(false),'secondary')
      }
      else store(nav())
      line('Food for your bag','study-note')
      for(const key of eggs?['milk']:['carrot','corn','strawberry'])produce(s,key)
      see(nav(),'Food & rest','vitals')
      go(nav(),'Go to farm','farm')
      return
    }
    if(section==='well'){
      line('Well · '+Math.floor(s.well)+'% remaining. Refills over time.','study-note')
      bar(s.well,true)
      for(const i of [0,1]){
        const n=i?s.bucket:s.can,cap=i?1:3
        const box=entry(7002+i,tools[i],s.tools[i]?n+' / '+cap+' water · '+s.tools[i]+' durability':'Get this tool at the Workshop.')
        if(n<cap&&s.tools[i])node(box,'small','Draw '+drawCost((cap-n)*(i?162:36),s.meal)+' well water')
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
        const [cost,base]=field?s.cultivation.tiers[i-1]:[rules.penCost[i],1]
        const wear=discountedWear(s.vitals,base)
        const first=slots.findIndex(x=>x.locked),held=s.tools[field?2:3]
        entry(field?7004:7005,'Unlock '+section+' '+(i+1)+' / '+slots.length,cost+' SEED · '+(field?wear+' hoe durability':'One hammer breaks · Three spots'))
        line('Available · '+s.seed+' SEED · '+held+(field?' hoe':' hammer')+' durability')
        if(first!==i)see(nav(),'Open '+section+' '+(first+1)+' first',section,{[section]:first})
        else if(condition(projected(s.vitals)).blocked){
          line('Exhausted. Rest or eat before expanding.','warn')
          see(nav(),'Food & rest','vitals')
        }else{
          if(held<wear){
            line(field?hoeBudget(practiceRack(s),wear-held,seedWei(cost),seedWei(s.seed)):'Visit the Workshop for tools.','study-note')
            store(nav())
          }
          if((!field||held>=wear)&&s.seed<cost)line('You need '+Number((cost-s.seed).toFixed(2))+' more SEED.','study-note')
          doIt(host,'Unlock '+section+' · '+cost+' SEED',field?'unlockPlot':'unlockPen',i,0,held<wear||s.seed<cost)
        }
      }else if(field){
        const spec=p.used?planting(s,p.crop):null
        if(!p.used){
          const choices=s.crops.map(({crop})=>planting(s,crop)).filter(c=>!c.reason)
          if(!choices.length)return line('No compatible crops are available.')
          const label=node(host,'label','Choose a crop ')
          const select=node(label,'select')
          const note=c=>c.free?c.free+' free':c.owned?c.owned+' in bag':c.cost+' SEED'
          for(const c of choices)node(select,'option',c.name+' · '+note(c)).value=String(c.crop)
          const first=choices.find(c=>c.free)||choices.find(c=>c.owned)||choices.find(c=>c.crop===starterCrops[s.climate])||choices[0]
          select.value=String(first.crop)
          const choice=node(host,'div',null,'stack')
          select.onchange=()=>{
            const c=choices.find(item=>item.crop===Number(select.value))
            choice.replaceChildren()
            if(!c)return
            node(choice,'p','Growth '+(s.effects?.speed??10000)/100+'% · '+c.regrowth[0]+' harvest(s) per planting','muted')
            entry(3000+c.crop,c.name+' · '+note(c),time(c.duration)+' base growing time · '+c.units+' in clear weather · Maximum lifespan '+time(c.life),choice)
            if(c.free)node(choice,'p',c.rescue?'One recovery planting before '+new Date(s.starters[s.character].expiresAt*1000).toLocaleString():'First use binds the allocation to this character and farm.','study-note')
            doIt(choice,c.free?'Plant for free':c.owned?'Plant from bag':'Buy & plant · '+c.cost+' SEED','plant',i,c.crop,!c.free&&!c.owned&&s.seed<c.cost)
          }
          select.onchange()
        }else if(p.dead||p.mature){
          entry(7006,p.dead?'Withered '+spec.key:p.units+' '+spec.key+' ready','Sickle · '+s.tools[4]+' durability left. This uses one point.')
          if(s.tools[4])doIt(host,p.dead?'Clear plot':'Harvest '+spec.key,'harvest',i)
          else store(nav())
        }else{
          entry(4000+p.crop,spec.name+' · '+p.percent+'% grown',Math.floor(p.progress/10000)+' / '+p.duration+' ticks · Ready in '+time(p.ready-s.tick))
          bar(p.percent)
          if(s.rain)line('Rain is watering this crop. Your can keeps its water and durability.','study-note')
          else{
            const dry=s.tick-p.lastWater
            const days=node(host,'div',null,'soil-timeline'),care=careTime(p)
            for(const [label,threshold] of [['Water in',care.reminder],['Yield loss',care.damage],['Withers in',care.wither]]){
              const cell=node(days,'div')
              node(cell,'small',label)
              node(cell,'strong',label==='Yield loss'&&p.damaged?'−25%':threshold<=dry?'Now':time(threshold-dry))
            }
            line(p.boosted?'Water again to reset the dry timer.':'First watering adds '+Math.min(10000,(s.effects?.firstWater??1000)+mealBonus(s.meal,2))/100+'% growth.')
            if(!s.tools[0]){line('Claim a watering can at the Workshop.','study-note');store(nav())}
            else if(s.can<spec.water){line('Fill your can at the farm well first. This crop uses '+spec.water+' water.','study-note')}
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
        line(p.count+' / 3 spots · '+s.wheat+' wheat in bag · Feed costs 1 wheat. A '+time(chickenTicks(s))+' cycle needs at least '+(100*troughMinimum(s)/p.capacity).toFixed(2)+'% water.')
        feeder(s,p,i)
        see(nav(),'Animal market','market')
        timeButtons()
      }
      if(field&&p.used&&!p.dead){
        if(p.harvestsLeft>1)line(p.harvestsLeft+' harvests left · Regrowth '+time(p.regrowTicks)+' at base speed.')
        line('Lifetime left · '+time(p.expiresAt-s.tick)+' · Harvest before the crop dies, even in rain.','study-note')
        if(p.mature){
          timeButtons()
          doIt(nav(),'Skip to crop expiry','skip',p.expiresAt-s.tick)
        }
      }
      see(nav(),'Back to journal','journal')
      return
    }
    line(section==='camp'?'Visit the Collection to see all pets. Taming is available in wallet play.':'Sell crops at the produce stall and eggs or live chickens at the Tavern in practice.')
    if(section==='camp'){
      const slots=petLimit(),assigned=trialPets.filter(id=>farms.assigned(id)!=null)
      line(farms.label()+' · '+assigned.length+' / '+slots+' pets assigned across all farms','study-note')
      line('Each preview pet stays with one farm. Up to '+Math.min(slots,followLimit)+' can follow you there.')
      for(const id of trialPets){
        const key=farms.assigned(id),name=petRow(id)?.name||'Pet #'+(id+1),here=key===farms.active
        const row=nav()
        node(row,'span',name+(key!=null?' · '+farms.label(key):''))
        const change=target=>{
          if(!host.isConnected||ended)return
          try{farms.assign(id,target,petLimit());repaint();open('camp')}
          catch(error){open('camp',{},error.message)}
        }
        if(key!=null)button(row,'Remove',()=>change(null),'secondary')
        if(!here&&(key!=null||assigned.length<slots))button(row,key!=null?'Move here':'Assign here',()=>change(farms.active))
      }
      see(nav(),'View pets','album',{collection:'Wildlife'})
      {
        line(region===1?'Walk east to the end of the pier. Repair the skiff and tap it to Scout.':'Repair the stone bridge east of the crops and follow the forest trail to Scout.')
        if(site==='farm')button(nav(),'Walk to the trail',()=>{close();gate.walk()})
        else go(nav(),'Go to farm','farm')
      }
    }
    see(nav(),'Open map','map')
  }
  if(!attachWorld)$('splash').hidden=true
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
  const plaza=createPlaza({shopDemo:{bridge,state:s,wardrobe,changed:()=>{updateBalance();repaint()}},editorMode,sheet,back,close,toast,getDesign:()=>design,worldFocus:()=>world?.focus(),
    discard:()=>{if(!farms.playable)return;back(null);showDiscard({host:sheet('Trash Bin','discard'),practice:s,design,editorMode,repaint,toast,close})},
    wish:openPool,
    profile:()=>({...sharedProfile({hero,house,region,plots:s.plots,pens:s.pens,repaired:!!paid(region)}),
      season:treeSeason(),pets:farms.pets(),look:wardrobe.look(hero),decor:homes.decor(equippedHouse())})
  })
  // Direct room previews must not launch and immediately dispose a farm iframe.
  const startRoom=!attachWorld&&!startPlaza&&start?.startsWith('room-')?start:null
  world=(attachWorld||mountWorld)($('world'),{...equipment(),...snapshot(),plaza,startPlaza,startWorkshop,plazaSpot,startRoom},handle)
  if(!farms.playable){
    $('world').inert=true
    $('world').style.visibility='hidden'
    open('profile')
  }else if(beerTrial||menuTrial)world.travel('tavern')
  else if(!startRoom&&!startPlaza&&start!=='farm')world.travel(start)
  drawHud()
  document.addEventListener('visibilitychange',pin)
  const timer=setInterval(loop,400)
  const stopFarms=bridge?.on?.(event=>{
    if(ended||!['farms','admin','draw'].includes(event.topic))return
    if(event.topic==='draw'){
      releases.sync()
      repaint()
      const {section,host}=currentPanel||{}
      if(panel.open&&host?.isConnected&&['wish','release','mailbox'].includes(section))open(section)
      return
    }
    farms.sync()
    if(region!==farms.region)applyFarm()
    else repaint()
    const {section,detail,host}=currentPanel||{}
    if(panel.open&&host?.isConnected&&['bag','map','camp','profile','seeds','plot'].includes(section))open(section,detail)
  })
  const stopPreview=watchPracticeRules(s,bridge,()=>{
    repaint()
    const {section,detail,host}=currentPanel||{}
    if(panel.open&&host?.isConnected&&['paidRename','confirmRename'].includes(section))return open('paidRename',{},'Review the latest name and fee.')
    if(panel.open&&host?.isConnected&&section==='album'&&detail?.collection==='Farm'&&detail.id==='6100')return open(section,detail)
    if(panel.open&&host?.isConnected&&['vitals','profile','npc','plot','seeds','pen','market','animalOrder','animalReview','bag'].includes(section)){
      const message=s.operatingAt?'Dashboard settings updated. Review the new terms.':'Practice defaults restored.'
      // Replace an open confirmation so an old amount cannot be accepted.
      open(section,section==='npc'&&detail?.dish?{npcId:1}:detail,message)
    }
  })
  if(farms.playable&&!startPlaza&&!attachWorld)toast(region===1?'Practice · Walk east to the pier.':'Practice · Walk east and tap the stone bridge.')
  return {open,focus:()=>world.focus(),visible(value){
    editorVisible=value;pin();showTrial()
    if(value){
      gate.sync()
      if(!panel.open)world.focus()
    }
  },art(next){
    stopDecorating()
    const jump=JSON.stringify(design.selection)!==JSON.stringify(next.selection)
    const changeRegion=design.selection?.region!==next.selection?.region
    const changeHouse=design.selection?.house!==next.selection?.house
    design=wardrobe.art(next)
    farms.sync(design.rows)
    const target=jump&&selection()
    if(target)farms.setCharacter(hero)
    if(panel.open)close()
    if(target){
      try{
        // The scene designer may explicitly load another authored farm or
        // home. Add missing preview copies only for that design request.
        if((changeRegion||/^(farm|ranch)-/.test(target))&&region!==farms.region){
          const {equipped,owned,limit}=farms.roster(hero)
          if(!equipped.some(key=>key%2**32===region)){
            if(!owned.some(o=>o.id===region))farms.grant(region)
            const replace=equipped.length===limit?farms.active:undefined
            const home=farms.roster().houses.find(h=>h.design===house&&farms.available(h.id,replace))?.id??farms.grantHouse(house)
            const token=farms.roster().owned.find(o=>o.id===region).tokens[0]
            farms.equip(token,home,replace)
          }
          farms.select(farms.roster().equipped.find(key=>key%2**32===region))
        }
        if(changeHouse&&house!==farms.house){
          const token=farms.roster().houses.find(h=>h.design===house&&farms.available(h.id))?.id??farms.grantHouse(house)
          farms.bind(farms.active,token)
        }
      }catch(error){toast(error.message)}
    }
    applyFarm()
    if(target)world.travel(target)
    showTrial()
  }}
}
