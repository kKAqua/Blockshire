// The player board uses one pinned block for all contract reads.
const check = (ok, msg = 'The plot changed. Refresh before continuing.') => {
  if (!ok) throw Error(msg)
}
const isIndex = (x,n) => Number.isInteger(x) && x >= 0 && x < n
const ids = Array.from({length:16},(_,i)=>i)
const kinds = ['','plains','coast','highlands']
const esc = s => String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))

export async function readGarden(c,a,account,at,draws) {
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
      plantedAt:bed.plantedAt, watered:bed.watered, hydratedAt:bed.hydratedAt,
      percent:bed.clock.duration ? Number(bed.clock.progress*100n/(bed.clock.duration*10000n)) : 0,
    })
  }
  while(plots.length<9)plots.push({locked:true,used:false})
  const inventory=[...ids.map(i=>3000+i),...ids.map(i=>4000+i)]
  const [farm,stock,approved,level,capacity,fill]=await Promise.all([
    c.Homestead.propertyInfo(2,draws[2].equipped,at),
    c.Farm.balanceOfBatch(inventory.map(()=>account),inventory,at),
    c.Seed.allowance(account,a.Homestead,at),
    c.Workshop.wellLevel(account,at),c.Workshop.WELL_CAPACITY(at),c.GenesisPlan.fill(7002,at)
  ])
  const climate=kinds[Number(farm.climate)]
  check(climate && capacity>0n,'Unknown field conditions.')
  return {farmId,unlockedPlots,unlockedPens,plots,stock,approved,level,capacity,climate,fillCost:capacity*fill[0]/10000n}
}

export async function prepareGarden(entry,c,a,account) {
  const {action,plot,crop,cost}=entry
  check(isIndex(crop,16) && isIndex(plot,9),'Invalid field selection.')
  const home=(method,...args)=>({target:'Homestead',method,args})
  if (action==='refill') return {target:'Workshop',method:'drawWater',args:[7002]}
  check(plot<Number(await c.Workshop.unlockedPlots(account)),'This plot is locked.')
  if (action==='seedApproval' || action==='buySeed') {
    const [spec,allowed]=await Promise.all([c.Homestead.crops(crop),c.Seed.allowance(account,a.Homestead)])
    check(cost>0n && cost===spec.seedCost*10n**18n,'The seed price changed. Refresh the farm.')
    if(action==='seedApproval') {
      check(allowed<cost,'The seed purchase is already approved.')
      return {target:'Seed',method:'approve',args:[a.Homestead,cost]}
    }
    check(allowed>=cost,'Approve the exact cost first.')
    return home('buy',3000+crop,1)
  }
  const [bed,mature]=await c.Homestead.inspect(account,plot)
  if(action==='plantSeed') {
    check(!bed.clock.duration)
    return home('plant',plot,crop)
  }
  check(bed.clock.duration && bed.crop===BigInt(crop) && bed.plantedAt===entry.plantedAt)
  if(action==='harvestCrop') {
    check((mature||bed.dead) && !!(bed.dead||bed.weatherDead)===entry.dead)
    if(!entry.dead){
      check(await c.Items.balanceOf(account,7006)>0n,'Get a sickle at the Workshop before harvesting.')
      const wear=await c.Workshop.wear(account,7006)
      check(wear<100n&&wear===entry.sickleWear,'The sickle changed. Refresh before harvesting.')
    }
    return home('harvest',plot)
  }
  check(action==='waterCrop' && !mature && !bed.dead && bed.hydratedAt===entry.hydratedAt)
  const [,weather]=await c.Homestead.currentWorld(entry.farmId)
  check(![1,2].includes(Number(weather)),'Rain is watering this plot.')
  return home('water',plot)
}

export function gardenView(state,config,rows,ops,selection) {
  const g=state.journey?.garden
  if(!g) return ''
  const {plot}=selection, bed=g.plots[plot], spec=config.crops
  const supported=ids.filter(i=>spec[i][g.climate]>0)
  if(!supported.includes(selection.crop)) selection.crop=supported[0]
  const crop=bed.used?bed.crop:selection.crop
  if (!isIndex(crop,16)) return '<p class="callout">No compatible seeds are available for this farm.</p>'
  const cost=BigInt(spec[crop].seedCost)*10n**18n, can=state.tools.find(t=>t.id===7002)
  const sickle=state.tools.find(t=>t.id===7006)
  const canHarvest=sickle?.held>0n&&sickle.wear<100n
  const needSickle='Visit the Workshop to claim a free sickle or buy a replacement (normally 20 SEED).'
  const item=id=>rows.find(r=>r.collection==='Farm' && Number(r.id)===id)
  const name=i=>item(4000+i)?.name || 'Crop '+(i+1)
  const action=(key,heading,summary,disabled='')=>{
    if(disabled) return '<button disabled>'+esc(disabled)+'</button>'
    const op={garden:true,sickleWear:sickle?.wear,farmId:g.farmId,action:key,plot,crop,cost,plantedAt:bed.plantedAt,hydratedAt:bed.hydratedAt,dead:bed.dead,heading,summary}
    return '<button data-act="onboard" data-index="'+(ops.push(op)-1)+'">'+esc(heading)+'</button>'
  }
  const field=g.plots.map((p,i)=>{
    const image=p.used?item((p.mature?4000:3000)+p.crop)?.image:''
    const label=p.locked?'Locked':!p.used?'Empty':p.dead?'Clear':p.mature?(canHarvest?'Harvest':'Sickle needed'):p.percent+'%'
    return '<button class="plot" data-plot="'+i+'" aria-pressed="'+(i===plot)+'" aria-label="Plot '+(i+1)+' · '+esc(label)+'">'
      +'<span>'+(i+1)+'</span>'+(image?'<img alt="" src="'+esc(image)+'">':'<b>+</b>')+'<small>'+label+'</small></button>'
  }).join('')
  let controls
  if(bed.locked) controls='<small>Open the farm in the game and unlock plot '+(g.unlockedPlots+1)+' next.</small>'
  else if (!bed.used) {
    const price=spec[crop].seedCost
    controls='<label>Seed pouch<select id="cropChoice">'+supported.map(i=>
      '<option value="'+i+'"'+(i===crop?' selected':'')+'>'+esc(name(i))+' · '+g.stock[i]+' owned</option>').join('')+'</select></label>'
      +'<small>1 seed costs '+price+' SEED. A planted farm stays equipped until cleared.</small>'
    const blocked=state.trade?'Shop paused':state.balance<cost?'Low SEED':''
    controls+='<div class="actions">'+(g.approved<cost?
      action('seedApproval','Approve '+price+' SEED','Allow Homestead to spend exactly '+price+' SEED on a seed purchase.',blocked)
      : action('buySeed','Buy 1 seed','Buy one '+name(crop)+' seed for '+price+' SEED from Homestead.',blocked))
      +action('plantSeed','Plant','Consume one '+name(crop)+' seed on plot '+(plot+1)+'.',g.stock[crop]?'':'No seeds')+'</div>'
  } else {
    controls='<strong>'+esc(name(crop))+' · '+(bed.dead?'Lost':bed.mature?'Ready':bed.percent+'% grown')+'</strong>'
      +'<progress max="100" value="'+Math.min(bed.percent,100)+'"></progress>'
      +'<small>In your bag · '+g.stock[crop+16]+' harvested</small><div class="actions">'
      +(bed.dead||bed.mature?action('harvestCrop',bed.dead?'Clear plot':'Harvest',
        bed.dead?'Clear the failed crop on plot '+(plot+1)+'. No sickle is needed.':
          'Harvest plot '+(plot+1)+'. '+(sickle?.wear===99n?'This breaks one sickle.':'Uses 1 sickle durability.'),
        bed.dead||canHarvest?'':needSickle)
        : action('waterCrop','Water plot','Water plot '+(plot+1)+'. Uses one charge and applies tool wear.',[1,2].includes(Number(state.weather))?'Rain is watering this plot':can.uses?'':'Fill the can first'))+'</div>'
  }
  const pct=Number(g.level*100n/g.capacity)
  return '<section id="farm"><div class="line"><h2>Your farm</h2><span class="count">'+esc(g.climate)+'</span><small>Choose a plot to tend it.</small></div>'
    +'<div class="farm-layout"><div class="fields">'+field+'</div><article><span class="label">Plot '+(plot+1)+'</span>'+controls+'</article>'
    +'<article><span class="label">The well</span><h3>'+pct+'% full</h3><progress max="100" value="'+pct+'"></progress>'
    +'<small>Watering can · '+can.uses+' charges</small><div class="actions">'
    +action('refill','Draw water','Fill your watering can from the well. Drawing water does not use durability.',
      !can.held?'Claim a can first':can.uses?'Can filled':g.level<g.fillCost?'Refilling…':'')+'</div></article></div></section>'
}
