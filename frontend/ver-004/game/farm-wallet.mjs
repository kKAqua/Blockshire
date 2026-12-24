// A key identifies one equipped copy. The low 32 bits of each ERC-721 token select a design.
// These methods are deliberately separate from the player action allowlist.
// A UI step may never supply arbitrary calldata or choose a preview target.
const stride=2**32
const ensure=(ok,message='Your farm changed. Refresh your farms.')=>{if(!ok)throw Error(message)}
const safe=n=>Number.isSafeInteger(n)&&n>=0
const asKey=n=>{const key=Number(n);ensure(safe(key));return key}
const rosterABI=[
  'function home() view returns (address)',
  'function regrowth(uint8) view returns (uint8 harvestLimit,uint16 durationBps)',
  'function mailAt(address,uint256,uint256) view returns(uint256)',
  'function mailCount(address,uint256) view returns(uint256)',
  'function list(address) view returns (uint256[])',
  'function limits() view returns (uint8 total,uint8 perType)',
  'function typeName(uint256) view returns (string)',
  'function houseOf(address,uint256) view returns (uint256)',
  'function addFarm(uint256)',
  'function clearHouse(uint256)',
  'function addWithHouse(uint256,uint256)',
  'function replaceWithHouse(uint256,uint256,uint256)',
  'function changeHouse(uint256,uint256)',
  'function dropFarm(uint256)',
  'function preview(uint256,address,bytes) returns (bytes)',
]

// Older publications intentionally lack this interface. A new publication
// with a missing linkage or unreadable contract must not fall back to legacy.
export async function bindFarmRoster(c,a,provider,Contract,digest){
  if(!c.Homestead.interface.hasFunction('farmRoster'))return
  const blockTag=await provider.getBlockNumber()
  const address=await c.Homestead.farmRoster({blockTag})
  const code=await provider.getCode(address,blockTag)
  ensure(/^0x[0-9a-f]{40}$/i.test(address)&&BigInt(address)!==0n&&code&&code!=='0x','Missing farm roster.')
  ensure(!a.FarmRoster||a.FarmRoster===address,'Unexpected farm roster.')
  for(const name of ['Homestead','Wildlife','Workshop','Habitat','FarmBalance','NpcBoard','RoundPolicy'])
    ensure(c[name].interface.hasFunction('atFarm(uint256,bytes)'),'Incomplete farm deployment.')
  c.FarmRoster=new Contract(address,rosterABI,provider)
  ensure(await c.FarmRoster.home({blockTag})===a.Homestead,'Unexpected farm owner.')
  a.FarmRoster=address
  // Pin the immutable child discovered from the verified Homestead. Before
  // signing, verifyTargets checks this code and its parent again.
  return {address,codeHash:digest(code)}
}

export async function readFarmRoster(c,account,at,farms,rows,selection,draws){
  if(!c.FarmRoster||!farms)return
  const [[limit,perType],keys,focus]=await Promise.all([
    c.FarmRoster.limits(at),c.FarmRoster.list(account,at),c.Homestead.farmKey(account,at)
  ])
  const equipped=Array.from(keys,asKey)
  ensure(new Set(equipped).size===equipped.length&&limit>0n&&perType>0n&&perType<=limit)
  ensure(Array.isArray(farms.quantities))
  const owned=[],types=[]
  for(let start=0;start<farms.quantities.length;start+=6){
    const group=farms.quantities.slice(start,start+6).map(async(quantity,i)=>{
      const id=start+i
      const [label,property]=await Promise.all([c.FarmRoster.typeName(id,at),c.Homestead.propertyInfo(2,id,at)])
      const region=Number(property.climate)-1
      ensure(safe(region)&&region<3&&safe(Number(quantity)))
      const row=rows.find(r=>r.collection==='Farms'&&Number(r.id)===id)
      return {id,region,name:label||row?.name||'Farm #'+id}
    })
    types.push(...await Promise.all(group))
  }
  const tokens=farms.tokens?.map(asKey)
  farms.quantities.forEach((q,id)=>{
    if(!q)return
    const asset={id,quantity:Number(q)}
    if(tokens){
      asset.tokens=tokens.filter(t=>t%stride===id)
      ensure(asset.tokens.length===asset.quantity)
    }
    owned.push(asset)
  })
  for(const key of equipped)ensure(tokens?tokens.includes(key):farms.quantities[key%stride]>Math.floor(key/stride))
  const current=equipped.length?asKey(focus):undefined
  const character=draws?.[0]?.equipped==null?null:asKey(draws[0].equipped)
  const bindings=await Promise.all(equipped.map(async key=>{
    const id=await c.FarmRoster.houseOf(account,BigInt(key),at)
    return {key,house:id===2n**256n-1n?null:asKey(id)}
  }))
  const houses=[]
  const homes=draws?.[1]?.tokens?.map(asKey)
  if(homes){
    const assigned=bindings.map(b=>b.house).filter(h=>h!==null)
    ensure(new Set(assigned).size===assigned.length&&assigned.every(id=>homes.includes(id)))
    for(const id of homes){
      const design=id%stride
      const row=rows.find(r=>r.collection==='Houses'&&Number(r.id)===design)
      houses.push({id,design,quantity:1,name:row?.name||'House #'+design})
    }
  }else if(draws)for(const binding of bindings)ensure(binding.house===null||draws[1].quantities?.[binding.house]>0n)
  if(!homes)draws?.[1]?.quantities?.forEach((q,id)=>{
    if(q<=0n)return
    const quantity=asKey(q)
    ensure(bindings.filter(x=>x.house===id).length<=quantity)
    const row=rows.find(r=>r.collection==='Houses'&&Number(r.id)===id)
    houses.push({id,quantity,name:row?.name||'House #'+id})
  })
  ensure(current===undefined||equipped.includes(current))
  if(selection?.strict)ensure(equipped.includes(selection.key),'That farm is no longer equipped.')
  const requested=equipped.includes(selection?.key)?selection.key:current
  const active=!selection?.strict&&!bindings.some(b=>b.key===requested&&b.house!=null)?
    bindings.find(b=>b.house!=null)?.key??requested:requested
  if(active!==undefined){
    farms.equipped=BigInt(active%stride)
    farms.equippedToken=BigInt(active)
  }else{delete farms.equipped;delete farms.equippedToken}
  if(active!==undefined&&draws?.[1]){
    const house=bindings.find(x=>x.key===active).house
    if(house===null){delete draws[1].equipped;delete draws[1].equippedToken}
    else{
      draws[1].equipped=BigInt(house%stride)
      draws[1].equippedToken=BigInt(house)
    }
  }
  return {active,equipped,owned,types,bindings,houses,character,limit:Number(limit),perType:Number(perType)}
}

// Only reads whose results depend on the current estate need the extra call.
// Decode using the signed publication's actual ABI, preserving named tuples.
const localReads={
  Homestead:'canPlay activeEffects equipped farmKey inspect cropOutcome cropExpiresAt planted',
  Workshop:'unlockedPlots unlockedPens penRules penCare trough wellLevel wellPeriod farmOf',
  FarmBalance:'feederUnlocked feederState feedStock penFeeding',
  Wildlife:'occupiedPens animalAt animalOutcome pens conditions encounter boost',
  Habitat:'repaired conditions boost partyStats scoutPool equippedForFarm visitingHere boostAt',
  GameEngine:'activeEffects growthAt tamingChance',
  TalentLogic:'encounterBps activeAt ratesAt ratesForTags wear',
  RoundPolicy:'serialAt',
}
export function farmView(c,account,key){
  if(!c.FarmRoster||key===undefined)return c
  ensure(safe(key))
  const views={...c}
  // The pool can be discovered after this snapshot was selected, including
  // during a first visit to the fountain or the treasury bin.
  Object.defineProperty(views,'WishingPool',{enumerable:true,get:()=>c.WishingPool})
  for(const [role,names] of Object.entries(localReads)){
    const target=c[role]
    if(!target)continue
    const readers=new Set(names.split(' '))
    views[role]=new Proxy(target,{get(contract,name){
      if(!readers.has(name)||!contract.interface.hasFunction(name))return contract[name]
      const fragment=contract.interface.getFunction(name)
      ensure(fragment.constant,'Invalid farm read.')
      return async(...args)=>{
        const at=args.length===fragment.inputs.length+1?args.pop():{}
        const data=contract.interface.encodeFunctionData(fragment,args)
        const result=await c.FarmRoster.preview.staticCall(BigInt(key),contract.target,data,{...at,from:account})
        const decoded=contract.interface.decodeFunctionResult(fragment,result)
        return decoded.length===1?decoded[0]:decoded
      }
    }})
  }
  return views
}

const localWrites={
  Homestead:'plant water harvest fertilize',
  Workshop:'unlockChecked drawWater fillTrough craftAtCost',
  Wildlife:'scout claimPet expire feed stableAnimalAt collectAt clearDeadAnimalAt removeAnimalAt feedAnimalAt feedAcceleratedAt',
  Habitat:'repair setEquipped',
  FarmBalance:'unlockFeeder withdrawFeed',
  RoundPolicy:'restable withdrawAnimal',
  NpcBoard:'recordRain',
}

// Only call this after checking the original steps using validPlan. Both
// simulation and wallet submission use the identical, farm-bound payload.
export function farmSteps(c,a,roster,steps){
  if(!c.FarmRoster)return steps
  return steps.map(step=>{
    const {target,method,args}=step
    if(target==='Homestead'&&method==='equip')ensure(args[0]===0,'Manage farms and houses in your bag.')
    const direct=target==='Farm'&&method==='safeTransferFrom'
    if(!direct&&!localWrites[target]?.split(' ').includes(method))return step
    const key=roster?.active
    ensure(safe(key)&&roster.equipped.includes(key)&&(step.farmKey===undefined||step.farmKey===key))
    if(direct){
      if(args[1]===a.RoundPolicy){
        ensure(args[4].length===194)
        return {...step,args:[...args.slice(0,4),args[4]+key.toString(16).padStart(64,'0')]}
      }
      // Stock deposits already carry a key in the high bits of the revision.
      ensure(args[1]===a.FarmBalance&&(BigInt('0x'+args[4].slice(66,130))>>64n)===BigInt(key))
      return step
    }
    const abi=c[target].interface
    ensure(abi.hasFunction('atFarm(uint256,bytes)'),'This action needs the farm update.')
    return {target,method:'atFarm',args:[BigInt(key),abi.encodeFunctionData(method,args)]}
  })
}

// A second tab may have moved a house, transferred a copy or changed the
// roster after the player opened checkout. Never silently redirect the order.
export async function checkFarmIntent(c,account,roster,steps,provider){
  if(!roster||!c.FarmRoster)return
  const edit=steps.find(s=>s.target==='FarmRoster')
  const pass=steps.some(s=>s.target==='Homestead'&&['equip','unequip'].includes(s.method))
  const rest=steps.find(s=>s.target==='Village'&&s.method==='sleep')
  if(!edit&&!pass&&!rest&&!steps.some(s=>s.method==='atFarm'||s.method==='safeTransferFrom'))return
  const at={blockTag:await provider.getBlockNumber()}
  const keys=Array.from(await c.FarmRoster.list(account,at),asKey)
  const selected=edit?(['addFarm','addWithHouse'].includes(edit.method)?undefined:Number(edit.args[0])):roster.active
  if(edit||pass){
    ensure(keys.length===roster.equipped.length&&keys.every(k=>roster.equipped.includes(k)))
    const live=await c.Homestead.equipped(account,at)
    ensure((live.hasCharacter?asKey(live.character):null)===roster.character)
  }
  if(selected===undefined)return
  ensure(keys.includes(selected))
  const prior=roster.bindings.find(binding=>binding.key===selected)
  const house=await c.FarmRoster.houseOf(account,BigInt(selected),at)
  if(rest)ensure(house===rest.args[0])
  ensure(prior&&(prior.house===null?house===2n**256n-1n:BigInt(prior.house)===house))
}
