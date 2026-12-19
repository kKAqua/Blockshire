// Positions in Wildlife are fixed. Position 0 remains empty if its occupant leaves.
const breeds = ['chicken','cow','sheep','pig','duck','bee','peacock','buffalo','alpaca','yak','reindeer']
const slots = [0,1,2]
const amount = n => BigInt(n) * 10n ** 18n
const check = (ok, message = 'This position changed. Refresh your ranch.') => {
  if (!ok) throw Error(message)
}
const valid = (n, end) => Number.isInteger(n) && n >= 0 && n < end
const perCent = bps => Number(bps) / 100 + '%'
const step = (method, ...args) => ({target:'Wildlife',method,args})
const work = (method, ...args) => ({target:'Workshop',method,args})
const same = (a,b) => String(a).toLowerCase() === String(b).toLowerCase()
const display = (rows,group,id) => rows.find(r => r.collection === group && Number(r.id) === id)
const title = (rows,id) => display(rows,'Farm',id)?.name || 'Item #' + id
const companionKey = (a,account) => 'blockshire:companion:' + a.Wildlife.toLowerCase() + ':' + account.toLowerCase()

// Only the visual preference belongs to this browser. All bonuses and ownership
// come from Habitat, including holdings transferred since the last visit.
function companion(key,pets) {
  let selected
  try { selected = localStorage.getItem(key) } catch {}
  const p = pets.find(p => String(p.id) === selected)
  return p ? {species:p.species - 1, name:p.name, image:p.image} : null
}

function seconds(ticks) {
  const value = Math.max(0, Number(ticks) * 2) // Published deployment runs at 1×.
  const h = Math.floor(value / 3600), m = Math.floor((value % 3600) / 60), s = value % 60
  return h ? h+'h '+m+'m' : m ? m+'m '+s+'s' : s+'s'
}

async function readPen(who,slot,at,c,occupied,water) {
  const [level,rate] = water
  const pen = {slot,level:Number(level),rate:Number(rate),animal:null,species:'',count:0,animals:[]}
  const records = occupied ? await Promise.all(slots.map(i => c.Wildlife.animalAt(who,slot,i,at))) : []
  pen.animals = await Promise.all(slots.map(async position => {
    const [breed,present,ready] = records[position] || []
    if (!present) return {position,occupied:false,ready:0}
    check(valid(Number(breed),11) && (pen.animal == null || pen.animal === Number(breed)))
    pen.animal = Number(breed)
    pen.species = breeds[pen.animal]
    pen.count++
    const o = await c.Wildlife.animalOutcome(who,slot,position,at)
    return {position,occupied:true,ready:Number(ready),lastFed:Number(o.lastFed),hungry:o.hungry,
      resolved:o.resolved,dead:o.dead,units:Number(o.units)}
  }))
  return pen
}

async function readVisit(c,a,account,at,visit,rows) {
  const v = {stage:Number(visit.stage),species:Number(visit.species),attempts:Number(visit.attempts),
    deadline:Number(visit.deadline),request:visit.request,chance:visit.chance,meal:[]}
  if (v.species) {
    const asset = display(rows,'Wildlife',v.species)
    v.name = asset?.name || 'Wild visitor'
    v.image = asset?.image
  }
  if (v.stage === 1 || v.stage === 3) {
    const key = await c.RoundRandomness.vrfId(a.Wildlife,v.request,at)
    const r = await c.RoundRandomness.requests(key,at)
    check(same(r.consumer,a.Wildlife) && r.localId === v.request, 'Unexpected request. Refresh the camp.')
    v.cached = Number(r.state) === 2
    v.key = key
  }
  if (v.stage === 2) {
    const [food,stats] = await Promise.all([
      c.Wildlife.recipe(v.species,at),c.Wildlife.stats((v.species-1)%5+1,at),
    ])
    v.meal = [[Number(food.crop),food.units]]
    if (food.extraUnits) v.meal.push([Number(food.extra),food.extraUnits])
    v.chance = await c.GameEngine.tamingChance(account,stats.chance,at)
  }
  return v
}

export async function readRanch({c,a,account,at,state,rows,genesis}) {
  const garden = state.journey?.garden
  if (!state.playing || !garden) return {pens:[],pets:[],follower:null}
  const w = c.Wildlife
  const [tick,occupied,visit,holdings] = await Promise.all([
    c.Homestead.gameTick(at),w.occupiedPens(account,at),w.encounter(account,at),c.Habitat.holdings(account,at),
  ])
  const [waters,capacity] = await Promise.all([
    Promise.all(slots.map(i => c.Workshop.trough(account,i,at))),c.Workshop.TROUGH_CAPACITY(at),
  ])
  const ids = breeds.map((_,i)=>5000+i)
  const [animals,feed,allowance,conditions] = await Promise.all([
    c.Farm.balanceOfBatch(ids.map(()=>account),ids,at),c.Items.balanceOf(account,7001,at),
    c.Seed.allowance(account,a.Wildlife,at),w.conditions(account,at),
  ])
  const pens = []
  for (const slot of slots) {
    const used = occupied > 0n && waters[slot][1] > 0n
    pens.push(await readPen(account,slot,at,c,used,waters[slot]))
  }
  check(BigInt(pens.filter(p=>p.count).length) === occupied,'The ranch changed. Refresh the farm.')
  const pets = await Promise.all(holdings.map(async held => {
    const info = await w.pets(held.id,at), species = Number(info.species)
    const asset = display(rows,'Wildlife',species)
    return {id:held.id,species,generation:Number(held.generation),design:Number(held.design),
      bonus:info.bonus,name:asset?.name || 'Pet #'+held.id,image:asset?.image}
  }))
  const key = companionKey(a,account)
  const v = await readVisit(c,a,account,at,visit,rows)
  const camp = {level:Number(conditions.level),kinds:Number(conditions.kinds),
    harvests:Number(conditions.harvests),eligible:Number(conditions.eligible),visit:v}
  if (v.stage === 0 && camp.eligible && pets.length < 3) {
    const [pause,until,period,chance] = await Promise.all([
      c.RoundPolicy.paused(6,at),w.cooldown(account,at),w.nextPeriod(account,at),c.TalentLogic.encounterBps(account,at),
    ])
    Object.assign(camp,{pause,until:Math.max(Number(until),Number(period)*300),chance})
  }
  return {pens,pets,animals,feed,allowance,capacity:Number(capacity),tick:Number(tick),camp,key,
    follower:companion(key,pets),breeds:genesis.breeds,thirst:genesis.thirst,feedBps:genesis.feedBps,
    bucketCost:garden.capacity*BigInt(genesis.bucket.costBps)/10000n}
}

function feedSpec(ranch,breed,climate,boost) {
  const spec = ranch.breeds[breed]
  const duration = Math.ceil(spec.blocks * spec[climate] / 10)
  check(duration > 0, 'This animal needs a different climate.')
  const ticks = boost ? Math.ceil(duration * (10000-ranch.feedBps) / 10000) : duration
  return {ticks,water:ticks * 3 * ranch.thirst[breed],crop:spec.food,units:spec.amount}
}

// Re-read prices, allowances and action-specific slots before opening the wallet.
// A transfer must never silently turn a stable action into a paid purchase.
export async function planPen(ctx,slot,position,kind,breed) {
  const {a,c,state,account,rows} = ctx
  const r = state.ranch, garden = state.journey.garden
  check(state.playing && valid(slot,3) && valid(position,3))
  const pen = r.pens[slot], p = pen.animals[position]
  const location = 'Pen '+(slot+1)+' · spot '+(position+1)
  const w = c.Wildlife
  if (kind === 'fill') {
    const [water,charges,owned] = await Promise.all([
      c.Workshop.trough(account,slot), c.Workshop.usesLeft(account,7003), c.Items.balanceOf(account,7003),
    ])
    check(owned > 0n && water[0] < BigInt(r.capacity),'Check your bucket and water level.')
    const steps = []
    if (!charges) {
      check(await c.Workshop.wellLevel(account) >= r.bucketCost,'The well needs more time.')
      steps.push(work('drawWater',7003))
    }
    steps.push(work('fillTrough',slot))
    return {title:'Fill trough '+(slot+1),summary:(charges ? '' : 'Draw water from the well. ') +
      'Use one bucket charge to fill this trough. Tool wear applies.',steps}
  }
  const [current,occupied,ready] = await w.animalAt(account,slot,position)
  check(occupied === p.occupied && Number(ready) === p.ready)
  if (!occupied) {
    check(valid(breed,11) && (pen.animal == null || breed === pen.animal))
    const spec = r.breeds[breed], name = title(rows,5000+breed)
    check(spec[garden.climate] > 0,'This animal needs a different climate.')
    const [summary,held] = await Promise.all([w.pens(account,slot),c.Farm.balanceOf(account,5000+breed)])
    check(!summary[1] || Number(summary[0]) === breed)
    const steps = []
    if (kind === 'buy') {
      const [live,allowed,balance,paused] = await Promise.all([
        w.breeds(breed),c.Seed.allowance(account,a.Wildlife),c.Seed.balanceOf(account),c.RoundPolicy.paused(4),
      ])
      const cost = amount(spec.cost)
      check(!paused && live.cost === BigInt(spec.cost) && cost > 0n && balance >= cost && held === 0n,
        'Your inventory, shop or price changed. Refresh the ranch.')
      if (allowed < cost) steps.push({target:'Seed',method:'approve',args:[a.Wildlife,cost]})
      steps.push(step('buyAnimal',breed))
    } else check(kind === 'stable' && held > 0n,'No matching animal in your bag.')
    steps.push(step('stableAnimalAt',slot,position,breed))
    const summaryText = kind === 'buy' ? 'Buy one '+name+' for '+spec.cost+' SEED' : 'Move one '+name+' from your bag'
    return {title:'House '+name,summary:summaryText+' in '+location+'. Keep this farm equipped while animals are housed.',steps}
  }
  check(Number(current) === pen.animal)
  const status = await w.animalOutcome(account,slot,position)
  check(Number(status.lastFed) === p.lastFed && status.resolved === p.resolved && status.dead === p.dead)
  if (kind === 'collect') {
    check(p.resolved && Number(status.units) === p.units)
    return {title:p.dead?'Clear spot':'Collect produce',summary:location+' · '+
      (p.dead?'This animal has died. Clear the spot.':'Collect '+p.units+' × '+title(rows,6000+pen.animal)+'.'),
      steps:[step('collectAt',slot,position)]}
  }
  check(!p.ready && !p.dead)
  if (kind === 'remove') return {title:'Return to bag',summary:location+' · Return this animal to your bag.',
    steps:[step('removeAnimalAt',slot,position)]}
  check(kind === 'feed' || kind === 'boost')
  const boost = kind === 'boost'
  const meal = feedSpec(r,pen.animal,garden.climate,boost)
  const [trough,food,extra] = await Promise.all([
    c.Workshop.trough(account,slot),c.Farm.balanceOf(account,4000+meal.crop),
    boost ? c.Items.balanceOf(account,7001) : 0n,
  ])
  check(trough[0] >= BigInt(meal.water),'Refill this trough first.')
  check(food >= BigInt(meal.units) && (!boost || extra > 0n),'Your bag no longer contains this meal.')
  return {title:boost?'Feed and speed up':'Feed animal',summary:location+' · Spend '+meal.units+' × '+
    title(rows,4000+meal.crop)+(boost?' and one Feed':'')+'. Production takes '+seconds(meal.ticks)+'.',
    steps:[step(boost?'feedAcceleratedAt':'feedAnimalAt',slot,position)]}
}

export async function planCamp(ctx,kind) {
  const {c,state,account,rows,a} = ctx
  const v = state.ranch.camp.visit, w = c.Wildlife
  const [latest,tick] = await Promise.all([w.encounter(account),c.Homestead.gameTick()])
  check(same(a.Wildlife + ':' + account,state.ranch.key.slice('blockshire:companion:'.length)) &&
    Number(latest.stage) === v.stage && latest.request === v.request && Number(latest.species) === v.species &&
    Number(latest.deadline) === v.deadline && Number(latest.attempts) === v.attempts,
    'The encounter changed. Refresh the camp.')
  if (kind === 'scout') {
    const camp = state.ranch.camp
    check(!v.stage && camp.eligible && !camp.pause && state.ranch.pets.length < 3 && Number(tick) >= camp.until)
    return {title:'Scout the woods',summary:'Reserve one pet slot while scouting. Keep this farm equipped until the encounter ends.',
      steps:[step('scout')]}
  }
  if (kind === 'claim') {
    check(v.stage === 4)
    return {title:'Welcome '+v.name,summary:'Claim this pet and bring it to camp.',steps:[step('claimPet')]}
  }
  if (kind === 'deliver') {
    check((v.stage === 1 || v.stage === 3) && v.cached && v.key > 0n)
    const r = await c.RoundRandomness.requests(v.key)
    check(same(r.consumer,a.Wildlife) && r.localId === v.request && Number(r.state) === 2)
    return {title:'Reveal result',summary:'Finish the pending encounter using its existing result.',
      steps:[{target:'RoundRandomness',method:'deliver',args:[v.key]}]}
  }
  check(v.stage === 2)
  if (kind === 'expire') {
    check(tick >= latest.deadline)
    return {title:'End visit',summary:'Release the reserved pet slot after the visit.',steps:[step('expire',account)]}
  }
  check(kind === 'tame' && tick < latest.deadline && latest.attempts < 3n,'The feeding window has closed.')
  const meal = await w.recipe(v.species)
  check(meal.crop === BigInt(v.meal[0][0]) && meal.units === v.meal[0][1] &&
    (meal.extraUnits === 0n ? v.meal.length === 1 : v.meal.length === 2 &&
      meal.extra === BigInt(v.meal[1][0]) && meal.extraUnits === v.meal[1][1]))
  const portions = v.meal.map(([crop,units])=>units+' × '+title(rows,4000+crop))
  return {title:'Feed '+v.name,summary:'Spend '+portions.join(' and ')+'. The meal is consumed even if taming fails.',
    steps:[step('feed')]}
}

const element = (parent,tag,copy,style) => {
  const el = document.createElement(tag)
  if (copy != null) el.textContent = copy
  if (style) el.className = style
  parent.append(el)
  return el
}
const note = (target,copy) => element(target,'p',copy,'muted')
const row = target => element(target,'div',null,'row')
function portrait(parent,url,alt) {
  if (!url) return
  const img = element(parent,'img')
  img.alt = alt
  img.width = img.height = 56
  img.style.objectFit = 'contain'
  img.style.imageRendering = 'pixelated'
  img.src = url
}
function quantity(parent,value,max) {
  const meter = element(parent,'progress')
  meter.max = max
  meter.value = value
  meter.setAttribute('aria-label','Trough level')
}
function button(parent,text,run,disabled=false,primary=true) {
  const el = element(parent,'button',text,primary?'action':'')
  el.type = 'button'
  el.disabled = !!disabled
  el.onclick = run
  return el
}

export function renderRanch(host,ctx) {
  const {state,rows,section,detail,refresh,send} = ctx
  const r = state.ranch
  host.replaceChildren()
  if (!state.playing || !r?.camp) {
    note(host,'Equip a character, house and farm to visit the ranch and camp.')
    return
  }
  const alert = note(host,'')
  alert.hidden = true
  alert.setAttribute('role','status')
  let busy = false
  async function act(run) {
    if (busy || !host.contains(alert)) return
    busy = true
    const buttons = [...host.querySelectorAll('button:not(:disabled)')]
    buttons.forEach(b=>{ b.disabled = true })
    alert.hidden = false
    alert.textContent = 'Checking your farm…'
    try {
      await run()
      alert.hidden = true
    } catch(error) {
      alert.textContent = error.shortMessage || error.message || 'Refresh and try again.'
    } finally {
      busy = false
      buttons.forEach(b=>{ b.disabled = false })
    }
  }
  const submit = build => act(async()=>{
    const tx = await build()
    if (host.contains(alert)) await send(tx)
  })
  const update = ()=>act(()=>refresh())
  if (section === 'camp') {
    const {camp,pets} = r, v = camp.visit
    const book = element(host,'article',null,'tile')
    element(book,'h3','Wildlife')
    note(book,'Farm level '+camp.level+' · '+camp.harvests+' harvests · '+camp.kinds+' crops growing')
    const go = kind=>()=>submit(()=>planCamp(ctx,kind))
    if (v.name) {
      const line = row(book)
      portrait(line,v.image,v.name)
      element(line,'strong',v.name)
    }
    if (v.stage === 0) {
      if (pets.length >= 3) note(book,'All three pet places are taken.')
      else if (!camp.eligible) note(book,'Make 10 harvests on this farm and keep at least one crop growing to start scouting.')
      else if (camp.pause) note(book,'Scouting is paused.')
      else if (camp.until > r.tick) note(book,'Scout again in '+seconds(camp.until-r.tick)+'.')
      else {
        note(book,'Eligible through tier '+camp.eligible+' · '+perCent(camp.chance)+' chance of a visit.')
        button(book,'Scout the woods',go('scout'))
      }
    } else if (v.stage === 1 || v.stage === 3) {
      if (v.cached) button(book,'Reveal result',go('deliver'))
      else note(book,v.stage === 1 ? 'Scouting in progress. Check back for a visitor.' : 'Meal sent. Waiting for a taming result.')
    } else if (v.stage === 2) {
      if (r.tick >= v.deadline) {
        note(book,'The visitor has left. Release the reserved pet slot.')
        button(book,'End visit',go('expire'))
      } else {
        note(book,seconds(v.deadline-r.tick)+' left · '+(3-v.attempts)+' attempts left · '+perCent(v.chance)+' chance per meal')
        const stock = state.journey.garden.stock
        for (const [crop,n] of v.meal) note(book,title(rows,4000+crop)+' · '+stock[16+crop]+' in bag · '+n+' needed')
        const short = v.meal.some(([crop,n])=>stock[16+crop]<n)
        button(book,short?'Gather food':'Offer a meal',go('tame'),short)
      }
    } else if (v.stage === 4) {
      note(book,'A new friend is ready to join you.')
      button(book,'Claim pet',go('claim'))
    }
    button(book,'Refresh',update,false,false)
    element(host,'h3','Companions · '+pets.length+' / 3')
    if (pets.length) note(host,'All owned pets contribute their bonuses. Your choice of walking companion is saved on this device.')
    const list = element(host,'div',null,'grid')
    for (const pet of pets) {
      const card = element(list,'article',null,'tile')
      portrait(card,pet.image,pet.name)
      element(card,'strong',pet.name+' #'+pet.id)
      note(card,'Growth +'+perCent(pet.bonus))
      let selected = false
      try { selected = localStorage.getItem(r.key) === String(pet.id) } catch {}
      button(card,selected?'Stay at camp':'Follow me',()=>act(async()=>{
        if (selected) localStorage.removeItem(r.key)
        else localStorage.setItem(r.key,String(pet.id))
        r.follower = companion(r.key,pets)
        await refresh()
      }),false,!selected)
    }
    return
  }

  const index = Number(detail?.pen ?? 0)
  let slot = valid(index,3) ? index : valid(index,9) ? Math.floor(index/3) : 0
  const garden = state.journey.garden
  const bucket = state.tools.find(t=>t.id===7003)
  const nav = row(host)
  const body = element(host,'div')
  function show(s) {
    if (busy) return
    slot = s
    alert.hidden = true
    nav.replaceChildren()
    body.replaceChildren()
    for (const i of slots) {
      const b = button(nav,'Pen '+(i+1)+' · '+r.pens[i].count+'/3',()=>show(i),false,i===s)
      b.setAttribute('aria-pressed',String(s===i))
    }
    const pen = r.pens[s]
    const go = (position,kind,breed)=>()=>submit(()=>planPen(ctx,s,position,kind,breed))
    const water = element(body,'article',null,'tile')
    const percent = Math.floor(pen.level*100/r.capacity)
    element(water,'strong','Trough · '+percent+'% full')
    quantity(water,pen.level,r.capacity)
    note(water,(pen.rate?'Water for '+seconds(Math.floor(pen.level/pen.rate))+' · ':'')+
      'Well '+Number(garden.level*100n/garden.capacity)+'% · Bucket '+(bucket?.uses||0)+' charges')
    const reason = !bucket?.held ? 'Get a bucket at the workshop' : pen.level===r.capacity ? 'Trough full' :
      !bucket.uses && garden.level<r.bucketCost ? 'Well refilling' : ''
    const controls = row(water)
    button(controls,reason || (bucket.uses?'Fill trough':'Draw water and fill'),go(0,'fill'),!!reason)
    button(controls,'Refresh',update,false,false)
    let breed = pen.animal
    const animalList = r.breeds.flatMap((spec,i)=>spec[garden.climate]>0 ? [i] : [])
    if (breed == null) {
      breed = animalList.find(i=>r.animals[i]>0n) ?? animalList[0]
      const label = element(body,'label','Choose a breed ')
      const select = element(label,'select')
      for (const i of animalList) {
        const option = element(select,'option',title(rows,5000+i)+' · '+r.animals[i]+' owned · '+r.breeds[i].cost+' SEED')
        option.value = String(i)
        option.selected = i===breed
      }
      select.onchange = ()=>{ if (!busy) {breed=Number(select.value); drawSlots()} }
    }
    const details = element(body,'div')
    function drawSlots() {
      details.replaceChildren()
      if (!valid(breed,11)) return
      const spec = r.breeds[breed], name = title(rows,5000+breed), product = title(rows,6000+breed)
      const meal = feedSpec(r,breed,garden.climate,false), boosted = feedSpec(r,breed,garden.climate,true)
      const stock = garden.stock[16+meal.crop]
      const card = element(details,'div',null,'tile')
      const line = row(card)
      portrait(line,display(rows,'Farm',5000+breed)?.image,name)
      element(line,'strong',name+' → '+product+' · '+seconds(meal.ticks))
      note(card,'One breed per pen. Each meal costs '+meal.units+' × '+title(rows,4000+meal.crop)+
        ' ('+stock+' in bag). Feed at least every '+spec.feedHours+'h.')
      const boxes = element(details,'div',null,'grid')
      for (const p of pen.animals) {
        const box = element(boxes,'article',null,'tile')
        const pos = p.position
        element(box,'strong','Spot '+(pos+1)+' · '+(p.occupied ? name : 'Empty'))
        if (!p.occupied) {
          const have = r.animals[breed] > 0n
          const reason = have ? '' : state.trade ? 'Shop paused' : state.balance < amount(spec.cost) ? 'Low SEED' : ''
          button(box,reason || (have?'Move from bag':'Buy & house · '+spec.cost+' SEED'),go(pos,have?'stable':'buy',breed),!!reason)
        } else if (p.resolved) {
          note(box,p.dead?'Animal lost':p.units+' × '+product+' ready')
          button(box,p.dead?'Clear spot':'Collect',go(pos,'collect'))
        } else if (p.ready) {
          note(box,'Producing · '+seconds(p.ready-r.tick)+' left')
        } else {
          const interval = spec.feedHours*1800
          note(box,(p.hungry?'Hungry · ':'')+'Feed within '+seconds(p.lastFed+interval*3-r.tick)+' to prevent starvation.')
          const blocked = stock < BigInt(meal.units) ? 'Need food' : pen.level < meal.water ? 'Fill trough first' : ''
          button(box,blocked || 'Feed',go(pos,'feed'),!!blocked)
          if (r.feed>0n) button(box,'Use 1 Feed · '+seconds(boosted.ticks),go(pos,'boost'),
            stock<BigInt(meal.units) || pen.level<boosted.water,false)
          button(box,'Return to bag',go(pos,'remove'),false,false)
        }
      }
    }
    drawSlots()
  }
  show(slot)
}
