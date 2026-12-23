import {readPlanting,readCounts,starterLeft} from '../../../frontend/ver-004/game/starter.mjs'
// The player board uses one pinned block for all contract reads.
const check = (ok, msg = 'The plot changed. Refresh before continuing.') => {
  if (!ok) throw Error(msg)
}
const isIndex = (x,n) => Number.isInteger(x) && x >= 0 && x < n
const ids = Array.from({length:16},(_,i)=>i)
const kinds = ['','plains','coast','highlands']
const esc = s => String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))

// The full game caches its own verified rules per revision. The standalone
// board reads the same rules here instead of quoting immutable launch prices.
export async function readGarden(c,a,account,at,draws,{skipRules=false}={}) {
  const plots=[]
  const farmId=draws[2].equipped
  const [unlockedPlots,unlockedPens]=await Promise.all([
    c.Workshop.unlockedPlots(account,at),c.Workshop.unlockedPens(account,at),
  ]).then(pair=>pair.map(Number))
  check(isIndex(unlockedPlots-1,9) && isIndex(unlockedPens,4),'Unknown expansion state.')
  for(let first=0;first<unlockedPlots;first+=3) {
    const batch=await Promise.all([first,first+1,first+2].filter(i=>i<unlockedPlots).map(i=>c.Homestead.inspect(account,i,at)))
    for (const [bed,mature] of batch) plots.push({
      used:bed.clock.duration>0n, crop:Number(bed.crop), mature, dead:bed.dead||bed.weatherDead,
      plantedAt:bed.plantedAt, watered:bed.watered, hydratedAt:bed.hydratedAt, waterCost:bed.waterCost,
      percent:bed.clock.duration ? Number(bed.clock.progress*100n/(bed.clock.duration*10000n)) : 0,
    })
  }
  while(plots.length<9)plots.push({locked:true,used:false})
  const inventory=[...ids.map(i=>3000+i),...ids.map(i=>4000+i)]
  const [farm,stock,approved,level,capacity,fill]=await Promise.all([
    c.Homestead.propertyInfo(2,draws[2].equipped,at),
    c.Farm.balanceOfBatch(inventory.map(()=>account),inventory,at),
    c.Seed.allowance(account,a.Homestead,at),
    c.Workshop.wellLevel(account,at),c.Workshop.WELL_CAPACITY(at),c.TalentLogic.fill(7002,at)
  ])
  const climate=kinds[Number(farm.climate)]
  check(climate && capacity>0n,'Unknown field conditions.')
  const garden={farmId,farmKey:draws[2].equippedToken,unlockedPlots,unlockedPens,plots,stock,approved,level,capacity,climate,
    canCapacity:fill[1],fillCost:capacity*fill[0]/10000n}
  if(!skipRules) {
    const character=draws[0].equipped
    if(character!=null && c.PaidDraw?.starterPlanting){
      const [record,limits]=await Promise.all([readPlanting(c,account,character,at),readCounts(c,at)])
      garden.character=character
      garden.free=ids.map(id=>starterLeft(record,limits,kinds.indexOf(climate)-1,garden.farmKey,id))
    }
    garden.revision=await c.FarmBalance.balanceRevision(at)
    garden.itemRevision=await c.TalentLogic.itemRevision(at)
    const [sickleCost,waterCost] = await Promise.all([7006,7002].map(id=>c.FarmBalance.actionWear(id,at)))
    Object.assign(garden,{sickleCost,waterCost})
    garden.crops=[]
    for(let first=0;first<16;first+=4){
      const batch=await Promise.all(ids.slice(first,first+4).map(i=>c.FarmBalance.cropRule(i,at)))
      for(const [spec,water] of batch) garden.crops.push({seedCost:spec.seedCost,water,[climate]:spec[climate]})
    }
  }
  return garden
}

export async function prepareGarden(entry,c,a,account) {
  const {action,plot,crop,cost}=entry
  check(isIndex(crop,16) && isIndex(plot,9),'Invalid field selection.')
  const home=(method,...args)=>({target:'Homestead',method,args})
  if (['refill','waterCrop','harvestCrop'].includes(action))
    check(await c.TalentLogic.itemRevision()===entry.itemRevision,'Tool terms changed. Refresh the farm.')
  if (action==='refill') {
    check(await c.Workshop.usesLeft(account,7002)===entry.uses,'The can level changed. Refresh the farm.')
    return {target:'Workshop',method:'drawWater',args:[7002]}
  }
  check(plot<Number(await c.Workshop.unlockedPlots(account)),'This plot is locked.')
  if (['seedApproval','buySeed','plantSeed','waterCrop','harvestCrop'].includes(action))
    check(await c.FarmBalance.balanceRevision()===entry.revision,'The farm rules or seed price changed. Refresh the farm.')
  if (action==='seedApproval' || action==='buySeed') {
    const [[spec],allowed]=await Promise.all([c.FarmBalance.cropRule(crop),c.Seed.allowance(account,a.Homestead)])
    check(cost>0n && cost===spec.seedCost*10n**18n,'The seed price changed. Refresh the farm.')
    if(action==='seedApproval') {
      check(allowed<cost,'The seed purchase is already approved.')
      return {target:'Seed',method:'approve',args:[a.Homestead,cost]}
    }
    check(allowed>=cost,'Approve the exact cost first.')
    return home('buyAtPrice',3000+crop,1,cost)
  }
  const [bed,mature]=await c.Homestead.inspect(account,plot)
  if(action==='plantSeed') {
    check(!bed.clock.duration)
    if(entry.character!=null) {
      const [worn,record,limits]=await Promise.all([
        c.Homestead.equipped(account),readPlanting(c,account,entry.character),readCounts(c),
      ])
      check(worn.hasCharacter && worn.character===entry.character && worn.hasFarm && worn.hasHouse,
        'The equipped character or home changed. Refresh the farm.')
      check(starterLeft(record,limits,entry.region,entry.farmKey,crop)===entry.free,
        'Starter planting changed. Refresh the farm.')
    }
    return home('plant',plot,crop)
  }
  check(bed.clock.duration && bed.crop===BigInt(crop) && bed.plantedAt===entry.plantedAt)
  if(action==='harvestCrop') {
    check((mature||bed.dead) && !!(bed.dead||bed.weatherDead)===entry.dead)
    check(await c.Items.balanceOf(account,7006)>0n,'Get a sickle at the Workshop before harvesting or clearing.')
    const wear=await c.Workshop.wear(account,7006)
    check(wear===entry.sickleWear,'The sickle changed. Refresh this plot.')
    return home('harvest',plot)
  }
  check(action==='waterCrop' && !mature && !bed.dead && bed.hydratedAt===entry.hydratedAt)
  const [,weather]=await c.Homestead.currentWorld(entry.farmId)
  check(![1,2].includes(Number(weather)),'Rain is watering this plot.')
  check(await c.Workshop.usesLeft(account,7002)>=bed.waterCost,'Top up the watering can at the well.')
  return home('water',plot)
}

export function gardenView(state,config,rows,ops,selection) {
  const g=state.journey?.garden
  if(!g) return ''
  const {plot}=selection, bed=g.plots[plot], spec=g.crops
  const supported=ids.filter(i=>spec[i][g.climate]>0)
  if(!supported.includes(selection.crop)) selection.crop=supported.find(i=>g.free?.[i])??supported[0]
  const crop=bed.used?bed.crop:selection.crop
  if (!isIndex(crop,16)) return '<p class="callout">No compatible seeds are available for this farm.</p>'
  const cost=BigInt(spec[crop].seedCost)*10n**18n, can=state.tools.find(t=>t.id===7002)
  const refill=can.uses>=g.canCapacity?0n:(g.fillCost*(g.canCapacity-can.uses)+g.canCapacity-1n)/g.canCapacity
  const sickle=state.tools.find(t=>t.id===7006)
  const left=!sickle?.held ? 0n : sickle.wear>=sickle.max ? 1n : sickle.max-sickle.wear
  const enough=sickle?.held>1n || left>=g.sickleCost
  const canHarvest=sickle?.held>0n && enough
  const needSickle=(!enough&&sickle?.held>0n?'Requires '+g.sickleCost+' durability. ':'')+'Visit the Workshop to claim a free sickle or buy a replacement.'
  const item=id=>rows.find(r=>r.collection==='Farm' && Number(r.id)===id)
  const name=i=>item(4000+i)?.name || 'Crop '+(i+1)
  const action=(key,heading,summary,disabled='')=>{
    if(disabled) return '<button disabled>'+esc(disabled)+'</button>'
    const op={garden:true,revision:g.revision,itemRevision:g.itemRevision,uses:can.uses,sickleWear:sickle?.wear,farmId:g.farmId,farmKey:g.farmKey,action:key,plot,crop,cost,plantedAt:bed.plantedAt,hydratedAt:bed.hydratedAt,dead:bed.dead,heading,summary}
    if(key==='plantSeed' && g.free)Object.assign(op,{character:g.character,region:kinds.indexOf(g.climate)-1,free:g.free[crop]})
    return '<button data-act="onboard" data-index="'+(ops.push(op)-1)+'">'+esc(heading)+'</button>'
  }
  const field=g.plots.map((p,i)=>{
    const image=p.used?item((p.mature?4000:3000)+p.crop)?.image:''
    const label=p.locked?'Locked':!p.used?'Empty':p.dead||p.mature?(canHarvest?(p.dead?'Clear':'Harvest'):'Sickle needed'):p.percent+'%'
    return '<button class="plot" data-plot="'+i+'" aria-pressed="'+(i===plot)+'" aria-label="Plot '+(i+1)+' · '+esc(label)+'">'
      +'<span>'+(i+1)+'</span>'+(image?'<img alt="" src="'+esc(image)+'">':'<b>+</b>')+'<small>'+label+'</small></button>'
  }).join('')
  let controls
  if(bed.locked) controls='<small>Open the farm in the game and unlock plot '+(g.unlockedPlots+1)+' next.</small>'
  else if (!bed.used) {
    const price=spec[crop].seedCost
    controls='<label>Seed pouch<select id="cropChoice">'+supported.map(i=>
      '<option value="'+i+'"'+(i===crop?' selected':'')+'>'+esc(name(i))+' · '+g.stock[i]+' owned'+(g.free?.[i]?' · '+g.free[i]+' free plantings':'')+'</option>').join('')+'</select></label>'
      +'<small>1 seed costs '+price+' SEED. Watering uses '+spec[crop].water+' of '+g.canCapacity+' water units per plot.</small>'
    const blocked=state.trade?'Shop paused':state.balance<cost?'Low SEED':''
    if(g.free?.[crop])controls+='<div class="actions">'+action('plantSeed','Plant for free',
      'Sow '+name(crop)+' on plot '+(plot+1)+'. '+(g.free[crop]-1)+' free plantings will remain on this farm for this character and wallet. No token is spent.')+'</div>'
    else controls+='<div class="actions">'+(g.approved<cost?
      action('seedApproval','Approve '+price+' SEED','Allow Homestead to spend exactly '+price+' SEED on a seed purchase.',blocked)
      : action('buySeed','Buy 1 seed','Buy one '+name(crop)+' seed for '+price+' SEED from Homestead.',blocked))
      +action('plantSeed','Plant','Consume one '+name(crop)+' seed on plot '+(plot+1)+'.',g.stock[crop]?'':'No seeds')+'</div>'
  } else {
    controls='<strong>'+esc(name(crop))+' · '+(bed.dead?'Lost':bed.mature?'Ready':bed.percent+'% grown')+'</strong>'
      +'<progress max="100" value="'+Math.min(bed.percent,100)+'"></progress>'
      +'<small>In your bag · '+g.stock[crop+16]+' harvested</small><div class="actions">'
      +(bed.dead||bed.mature?action('harvestCrop',bed.dead?'Clear plot':'Harvest',
        (bed.dead?'Clear the failed crop on plot '+(plot+1)+'. No produce. ':'Harvest plot '+(plot+1)+'. ')+
          ('Uses '+g.sickleCost+' sickle durability.'+(left<=g.sickleCost?' This breaks one sickle.':'')),
        canHarvest?'':needSickle)
        : action('waterCrop','Water plot','Water plot '+(plot+1)+'. Uses '+bed.waterCost+' water unit(s) and '+g.waterCost+' base durability before talents.',[1,2].includes(Number(state.weather))?'Rain is watering this plot':can.uses>=bed.waterCost?'':'Need '+bed.waterCost+' water unit(s). Top up at the well.'))+'</div>'
  }
  const pct=Number(g.level*100n/g.capacity)
  return '<section id="farm"><div class="line"><h2>Your farm</h2><span class="count">'+esc(g.climate)+'</span><small>Choose a plot to tend it.</small></div>'
    +'<div class="farm-layout"><div class="fields">'+field+'</div><article><span class="label">Plot '+(plot+1)+'</span>'+controls+'</article>'
    +'<article><span class="label">The well</span><h3>'+pct+'% full</h3><progress max="100" value="'+pct+'"></progress>'
    +'<small>Watering can · '+can.uses+' / '+g.canCapacity+' water units</small><div class="actions">'
    +action('refill','Draw water','Use '+refill+' well units to fill your watering can. Drawing water does not use durability.',
      !can.held?'Claim a can first':can.uses>=g.canCapacity?'Can filled':g.level<refill?'Refilling…':'')+'</div></article></div></section>'
}
