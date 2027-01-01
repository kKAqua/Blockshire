import {validUnlockPlan} from './unlock-player.mjs?v=d04b8ba9a86d74f4'
import {getDesign as styleOf} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {validSlot,baseSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {isStarterBatch,isRedrawBatch} from './first-equip.mjs?v=d04b8ba9a86d74f4'
import {commodity} from './commodity.mjs?v=d04b8ba9a86d74f4'
// Only the player's published contracts can be destinations or operators.
// Display data, imported artwork and scene messages never describe calls.
const actions={
  Apparel:'claim save buy lockSale',
  Furniture:'claim buy arrange lockSale',
  Village:'eat sleep wake brew drinkBeer',
  Monetary:'trade buyMeal',
  PaidDraw:'buyDraw claimPaid settlePaid renameCharacter paidRename',
  FarmRoster:'addFarm addWithHouse replaceWithHouse changeHouse clearHouse dropFarm',
  Genesis:'activate activateAndDraw drawGenesisBundle requestDraw requestAdminDraw claim',
  USDC:'approve',Seed:'approve',
  Workshop:'unlockChecked drawWater fillTrough craftAtCost buyToolAt claimToolAt',
  Homestead:'buyAtPrice plant water harvest fertilize equip unequip',NpcBoard:'acceptAtTerms deliver recordRain',
  Marketplace:'listAtFee cancel buy',OfficialStore:'buyAt sellAt sellAnimalAt',RoundRandomness:'deliver',
  FarmBalance:'unlockFeeder withdrawFeed',Habitat:'repair setEquipped',WishingPool:'wish claim settle discard',
  RoundPolicy:'restable withdrawAnimal disposeAnimal listAnimal cancelAnimal buyAnimal',
  Farm:'setApprovalForAll safeTransferFrom exchangeDesign',Items:'setApprovalForAll',Houses:'approve setApprovalForAll',Farms:'approve setApprovalForAll',
  GenesisCharacters:'approve setApprovalForAll',
  Wildlife:'approve setApprovalForAll scout claimPet expire feed buyAnimalAtPrice stableAnimalAt collectAt clearDeadAnimalAt removeAnimalAt feedAnimalAt feedAcceleratedAt',
}
const shop=target=>target==='Apparel'||target==='Furniture'
const unit=10n**18n
const whole=n=>positive(n)&&n%unit===0n
const payment=n=>whole(n)&&n<=240000n*unit
const validId=n=>typeof n==='bigint'&&n>=0n&&n<(1n<<256n)
const revision=n=>validId(n)&&n<(1n<<64n)
const zero='0x'+'0'.repeat(40)
const nft=(a,x)=>!!x&&[a.Farm,a.Items,a.Houses,a.Farms,a.GenesisCharacters,a.Wildlife].includes(x)
const position=n=>Number.isInteger(n)&&n>=0&&n<3
const positive=n=>typeof n==='bigint'&&n>0n&&n<(1n<<256n)
// Transfers are limited to Farm goods, Items and individual pets. "Farms"
// is a different collection. The treasury destination is fixed on chain.
function discardEntries(a,rows){
  if(!Array.isArray(rows)||!rows.length)return false
  let prior=0n,token=0n
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==3)return false
    const [asset,id,units]=row
    if(typeof asset!=='string'||!/^0x[\da-f]{40}$/i.test(asset)||!positive(id)||!positive(units))return false
    const address=BigInt(asset)
    if(!address||address<prior||(address===prior&&id<=token))return false
    if(asset===a.Farm){
      if(!((id>=3000n&&id<=3015n)||(id>=4000n&&id<=4015n)||
          (id>=5000n&&id<=5010n)||(id>=6000n&&id<=6010n)))return false
    }else if(asset===a.Items){
      if(id<7000n)return false
    }else if(asset!==a.Wildlife||units!==1n)return false
    prior=address
    token=id
  }
  return true
}
// The shared feeder accepts whole crop meals. Keep the full uint256 revision.
export function feedData(slot,revision,expectedMeals,portion){
  if(arguments.length!==4||!position(slot)||typeof revision!=='bigint'||revision<0n||revision>=(1n<<256n)||
    !Number.isInteger(expectedMeals)||expectedMeals<0||expectedMeals>=144||
    !Number.isInteger(portion)||portion<1||portion>255)throw Error('Invalid feeder details.')
  return '0x'+[slot,revision,expectedMeals,portion].map(n=>n.toString(16).padStart(64,'0')).join('')
}
export function playerAction(a,{target,method,args,farmKey},account,houseDesigns){
  if(!Object.hasOwn(actions,target)||!actions[target].split(' ').includes(method)||!Array.isArray(args))return false
  if(farmKey!==undefined&&(!a.FarmRoster||!Number.isSafeInteger(farmKey)||farmKey<0))return false
  if(shop(target)){
    if(!a[target]||farmKey!==undefined||!validId(args[0]))return false
    if(method==='buy'){
      const [item,price]=args
      return !!a.Seed&&args.length===2&&positive(price)&&price<=240000n&&
        (target==='Apparel'?item>0n&&item<=100n&&validSlot(1,Number(item))||item>100n&&validSlot(2,Number(item-100n)):item>1000n&&validSlot(5,Number(item-1000n)))
    }
    if(method==='lockSale'){
      const [id,digest,until]=args
      const parent=a[target==='Furniture'?'Houses':'GenesisCharacters']
      const address=value=>typeof value==='string'&&/^0x[0-9a-f]{40}$/i.test(value)&&BigInt(value)!==0n
      const now=BigInt(Math.floor(Date.now()/1000))
      return args.length===3&&[parent,a[target],account].every(address)&&BigInt(parent)!==BigInt(a[target])&&
        (target!=='Furniture'||id<=BigInt(Number.MAX_SAFE_INTEGER))&&typeof digest==='string'&&
        /^0x[0-9a-f]{64}$/i.test(digest)&&BigInt(digest)!==0n&&positive(until)&&until>now&&until<=now+2592000n
    }
    if(method==='arrange'){
      const [house,props,version]=args,type=baseSlot(7,houseDesigns?.[house])
      if(args.length!==3||house>BigInt(Number.MAX_SAFE_INTEGER)||!Number.isInteger(type)||type<0||type>2||!Array.isArray(props)||props.length>64||!positive(version))return false
      for(const packed of props){
        if(!(validId(packed)&&packed<=0xffffffffn||Number.isInteger(packed)&&packed>=0&&packed<=0xffffffff))return false
        const p=Number(packed),id=p&255,room=(p>>>27)&7,x=(p>>>8)&1023
        // Furniture accepts legacy pixel anchors and 192 four-facing columns.
        if(!id||!validSlot(5,id)||(x>=768&&x<800)||x>=992||room>[0,2,4][type])return false
        if([1,17,33].includes(baseSlot(5,id))&&room!==[0,2,3][type])return false
      }
      return true
    }
    if(method==='claim')return args.length===1&&(target==='Apparel'||args[0]<=BigInt(Number.MAX_SAFE_INTEGER))
    if(args.length!==3||!Array.isArray(args[1])||args[1].length!==7||!validId(args[2]))return false
    const [outfit,hat,hair,dye,iris,bindOutfit,bindHeadwear]=args[1]
    const range=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
    return validSlot(1,outfit)&&validSlot(2,hat)&&validSlot(3,hair)&&range(dye,0xffffff)&&validSlot(4,iris)&&
      (hair>0&&iris>0||hair===0&&iris===0&&dye===0)&&typeof bindOutfit==='boolean'&&
      bindOutfit===!!outfit&&bindHeadwear===!!hat
  }
  if(target==='Village'){
    if(!a.Village||!a.Monetary||farmKey!==undefined)return false
    if(method==='wake')return !args.length
    const version=args.at(-1)
    if(!revision(version)||!version)return false
    if(method==='brew')return args.length===2&&positive(args[0])&&args[0]<=100n
    if(method==='drinkBeer')return args.length===1
    if(method==='sleep')return args.length===2&&validId(args[0])&&args[0]<=BigInt(Number.MAX_SAFE_INTEGER)
    return args.length===3&&[4001n,4004n,4006n,6001n].includes(args[0])&&positive(args[1])&&args[1]<=100n
  }
  if(target==='Monetary'){
    if(method==='buyMeal'){
      const [dish,version,price,expires]=args
      const now=BigInt(Math.floor(Date.now()/1000))
      return !!a.Monetary&&args.length===4&&Number.isInteger(dish)&&dish>=0&&dish<=4&&
        revision(version)&&version>0n&&positive(price)&&price%10n**16n===0n&&price<=240000n*unit&&
        positive(expires)&&expires>now&&expires<=now+120n
    }
    const [id,buy,qty,limit,deadline]=args
    return !!a.Monetary&&args.length===5&&positive(id)&&commodity(id)&&typeof buy==='boolean'&&
      positive(qty)&&qty<(1n<<64n)&&positive(limit)&&limit%10n**16n===0n&&positive(deadline)&&
      deadline>BigInt(Math.floor(Date.now()/1000))&&deadline<=BigInt(Math.floor(Date.now()/1000)+120)
  }
  if(target==='FarmRoster'){
    if(!a.FarmRoster||!args.every(validId))return false
    const key=n=>n<=BigInt(Number.MAX_SAFE_INTEGER),farm=key,house=key
    if(method==='addFarm')return args.length===1&&farm(args[0])
    if(method==='dropFarm'||method==='clearHouse')return args.length===1&&key(args[0])
    if(method==='changeHouse')return args.length===2&&key(args[0])&&house(args[1])
    if(method==='addWithHouse')return args.length===2&&farm(args[0])&&house(args[1])
    return args.length===3&&key(args[0])&&farm(args[1])&&house(args[2])
  }
  if(target==='PaidDraw'){
    if(!a.PaidDraw)return false
    if(method==='renameCharacter'||method==='paidRename'){
      if(!validId(args[0])||typeof args[1]!=='string'||!/^[A-Za-z0-9]{1,10}$/.test(args[1]))return false
      return method==='renameCharacter'?args.length===2:args.length===3&&whole(args[2])&&args[2]<=10000n*unit
    }
    if(method==='claimPaid'||method==='settlePaid')return args.length===0
    const [batch,token,price]=args
    return args.length===3&&positive(batch)&&!!token&&
      (token===a.Seed?payment(price)&&price<=160000n*unit:token===a.USDC&&positive(price)&&price<=1000000000n)
  }
  if(method==='unequip')return !!a.FarmRoster&&args.length===1&&args[0]===0
  if(method==='equip')return args.length===2&&(a.FarmRoster?args[0]===0:[0,1,2].includes(args[0]))&&validId(args[1])
  if(method==='drawGenesisBundle')return args.length===1&&Number.isInteger(args[0])&&args[0]>0&&args[0]<=7
  if(method==='requestAdminDraw')return farmKey===undefined&&args.length===1&&[0,1,2].includes(args[0])
  const [who,value]=args
  if(target==='RoundRandomness')return method==='deliver'&&args.length===1&&positive(who)
  if(target==='RoundPolicy'){
    if(!a.RoundPolicy||!positive(who))return false
    if(method==='restable')return args.length===3&&position(value)&&position(args[2])
    if(method==='disposeAnimal')return args.length===2&&payment(value)
    if(method==='listAnimal')return args.length===4&&payment(value)&&positive(args[2])&&revision(args[2])&&
      positive(args[3])&&args[3]<10000n&&value/unit*(10000n-args[3])>=100n
    if(method==='buyAnimal')return args.length===5&&validId(value)&&Number.isInteger(args[2])&&args[2]>=0&&args[2]<=4&&
      payment(args[3])&&validId(args[4])&&args[4]<(1n<<32n)&&(args[2]===4?args[4]===0n:args[4]>0n)
    return args.length===1
  }
  if(target==='WishingPool'){
    if(!a.WishingPool)return false
    if(method==='discard')return args.length===1&&discardEntries(a,who)
    if(method==='settle')return args.length===0
    return args.length===1&&(method==='wish'?[1,5,10].includes(who):typeof who==='bigint'&&who>0n&&who<(1n<<255n))
  }
  if(method==='setEquipped')return args.length===2&&typeof who==='bigint'&&who>0n&&who<(1n<<256n)&&typeof value==='boolean'
  if(method==='repair')return args.length===2&&[1,2,3].includes(who)&&typeof value==='bigint'&&value>=1n&&value<=9999n
  if(method==='unlockFeeder')return args.length===2&&position(who)&&Number.isInteger(value)&&value>=1&&value<=65535
  if(method==='withdrawFeed')return args.length===1&&position(who)
  if(method==='exchangeDesign')return target==='Farm'&&!!a.Farm&&farmKey===undefined&&
    args.length===3&&positive(args[0])&&!!(styleOf(10,args[0])||styleOf(12,args[0]))&&
    args[1]===1n&&typeof args[2]==='boolean'
  if(method==='safeTransferFrom'){
    const [from,to,id,units,data]=args
    if(a.RoundPolicy&&to===a.RoundPolicy){
      const voucher=Number.isSafeInteger(id)&&id>=5000&&id<=5010
      const styled=(Number.isSafeInteger(id)||typeof id==='bigint')&&styleOf(12,id)
      if(args.length!==5||!account||from!==account||!(voucher||styled)||
        units!==1n||typeof data!=='string'||!/^0x[0-9a-f]{192}$/.test(data))return false
      const [slot,spot,life]=data.slice(2).match(/.{64}/g).map(x=>BigInt('0x'+x))
      return slot<3n&&spot<3n&&life>0n&&life<(1n<<32n)
    }
    if(args.length!==5||!account||from!==account||!a.FarmBalance||to!==a.FarmBalance||
      !Number.isInteger(id)||id<4000||id>4015||typeof units!=='bigint'||units<1n||
      typeof data!=='string'||!/^0x[0-9a-f]{256}$/.test(data))return false
    const [slot,,expectedMeals,portion]=data.slice(2).match(/.{64}/g).map(word=>BigInt('0x'+word))
    return slot<3n&&portion>=1n&&portion<=255n&&units%portion===0n&&expectedMeals+units/portion<=144n
  }
  if(method==='unlockChecked'){
    const [pen,index,cost,wear]=args
    return args.length===4&&typeof pen==='boolean'&&Number.isInteger(index)&&index>=(pen?0:1)&&index<(pen?3:9)&&
      typeof cost==='bigint'&&cost>0n&&cost<=1000000n*10n**18n&&cost%10n**18n===0n&&typeof wear==='bigint'&&wear>0n&&wear<=10000n
  }
  if(method==='buyAtPrice')return args.length===3&&Number.isInteger(who)&&who>=3000&&who<=3015&&value===1&&
    typeof args[2]==='bigint'&&args[2]>=5n*10n**18n&&args[2]<=65535n*10n**18n&&args[2]%10n**18n===0n
  if(method==='buyAnimalAtPrice')return args.length===2&&Number.isInteger(who)&&who>=0&&who<11&&
    typeof value==='bigint'&&value>=5n*10n**18n&&value<=65535n*10n**18n&&value%10n**18n===0n
  if(method==='craftAtCost')return args.length===3&&typeof who==='bigint'&&who>0n&&typeof value==='bigint'&&
    (value>=4000n&&value<=4015n||value>=6000n&&value<=6010n)&&
    typeof args[2]==='bigint'&&args[2]>0n&&args[2]<=65535n
  if(method==='acceptAtTerms')return args.length===4&&
    args.every(v=>typeof v==='bigint'&&v>=0n&&v<(1n<<256n))&&who>0n&&args[2]>0n&&positive(args[3])&&args[3]%10n**16n===0n&&args[3]<=100n*unit
  if(method==='recordRain'||method==='scout')return args.length===0
  if(method==='clearDeadAnimalAt'){
    const fee=args[2],unit=10n**18n
    return args.length===3&&[who,value].every(n=>Number.isInteger(n)&&n>=0&&n<3)&&
      typeof fee==='bigint'&&fee>=0n&&fee<=65535n*unit&&fee%unit===0n
  }
  if(method==='harvest')return args.length===1&&Number.isInteger(who)&&who>=0&&who<9
  if(method==='drawWater')return args.length===1&&[7002,7003].includes(who)
  if(method==='claimToolAt'||method==='buyToolAt')return args.length===(method==='claimToolAt'?2:4)&&
    positive(who)&&[7002,7003,7004,7005,7006].includes(value)&&
    (method==='claimToolAt'||payment(args[2])&&revision(args[3]))
  if(method==='setApprovalForAll'){
    if(args.length!==2||!who||typeof value!=='boolean')return false
    if(value&&['Wildlife','GenesisCharacters','Houses','Farms'].includes(target))return false
    if(a.Monetary&&who===a.Monetary)return target==='Farm'
    if(a.WishingPool&&who===a.WishingPool)return args.length===2&&['Farm','Items'].includes(target)&&typeof value==='boolean'
    return [a.Marketplace,a.OfficialStore].includes(who)&&typeof value==='boolean'
  }
  if(method==='approve'){
    if(args.length!==2||!who)return false
    if(target==='Wildlife'&&a.WishingPool&&who===a.WishingPool)return args.length===2&&positive(value)
    if(target==='Seed'&&who&&(who===a.Apparel||who===a.Furniture))return payment(value)
    if(target==='Seed'&&a.Monetary&&who===a.Monetary)return positive(value)&&value%10n**16n===0n
    if(target==='Seed'&&a.WishingPool&&who===a.WishingPool)
      return args.length===2&&[1n,5n,10n].some(n=>value===n*10n**18n)
    if(target==='Seed'&&a.Habitat&&who===a.Habitat)return args.length===2&&
      typeof value==='bigint'&&value>=10n**18n&&value<=9999n*10n**18n&&value%10n**18n===0n
    if(target==='Seed'&&a.FarmBalance&&who===a.FarmBalance)return args.length===2&&
      typeof value==='bigint'&&value>=10n**18n&&value<=65535n*10n**18n&&value%10n**18n===0n
    if(target==='Seed')return [a.Workshop,a.Wildlife,a.Homestead,a.Marketplace,a.OfficialStore,a.RoundPolicy,a.PaidDraw].includes(who)&&
      payment(value)
    if(target==='USDC')return !!a.USDC&&args.length===2&&!!who&&(who===a.Genesis||who===a.PaidDraw)&&typeof value==='bigint'&&value>0n&&value<=1000000000n
    return [a.Marketplace,a.OfficialStore,zero].includes(who)&&validId(value)
  }
  if(method==='activate'||method==='activateAndDraw')return args.length===3&&!!who&&who===a.USDC&&
    typeof value==='bigint'&&value>0n&&value<=1000000000n&&typeof args[2]==='bigint'&&args[2]>0n
  if(method==='listAtFee')return args.length===6&&nft(a,who)&&validId(value)&&
    ([a.Farm,a.Items].includes(who)||args[2]===1n)&&
    positive(args[2])&&args[2]<(1n<<128n)&&whole(args[3])&&args[3]<(1n<<128n)&&
    positive(args[4])&&revision(args[4])&&positive(args[5])&&args[5]<10000n&&
    args[3]/unit*(10000n-args[5])>=100n
  if(method==='buy')return args.length===4&&positive(who)&&positive(value)&&value<(1n<<128n)&&
    payment(args[2])&&args[2]%(value*unit)===0n&&!!account&&args[3]===account
  if(method==='sellAnimalAt')return args.length===4&&!!a.OfficialStore&&!!a.RoundPolicy&&positive(who)&&
    positive(value)&&payment(args[2])&&revision(args[3])
  if(method==='buyAt'||method==='sellAt')return !(value===a.Farm&&args[2]===6100n)&&!(a.Monetary&&value===a.Farm&&validId(args[2])&&commodity(args[2]))&&args.length===6&&positive(who)&&nft(a,value)&&
    validId(args[2])&&positive(args[3])&&([a.Farm,a.Items].includes(value)||args[3]===1n)&&payment(args[4])&&args[4]%(args[3]*unit)===0n&&revision(args[5])
  return true
}

// A transaction may only grant permission for an action reviewed with it.
// ERC-1155 has no per-token approval. Limit operators to the selected collection
// and its matching sale, listing or discard. Revocations work independently.
function paired(a,{target,method,args:[operator,value]},next){
  if(method==='setApprovalForAll'&&!value||method==='approve'&&operator===zero)return true
  if(!next||!a[next.target]||a[next.target]!==operator)return false
  const {method:action,args}=next
  if(shop(next.target))return action==='buy'&&target==='Seed'&&method==='approve'&&value===args[1]*unit
  if(action==='trade')return args[1]?target==='Seed'&&value===args[3]:target==='Farm'&&method==='setApprovalForAll'
  if(action==='buyMeal')return target==='Seed'&&method==='approve'&&value===args[2]
  if(action==='paidRename')return target==='Seed'&&value===args[2]
  if(action==='buyDraw')return ['Seed','USDC'].includes(target)&&args[1]===a[target]&&value===args[2]
  if(target==='Seed'){
    switch(action){
      case 'wish':return value===BigInt(args[0])*unit
      case 'repair':case 'unlockFeeder':return value===BigInt(args[1])*unit
      case 'buyAnimal':return value===args[3]
      case 'disposeAnimal':case 'buyAnimalAtPrice':return value===args[1]
      case 'buyAtPrice':case 'buyToolAt':case 'unlockChecked':case 'clearDeadAnimalAt':case 'buy':return value===args[2]
      case 'buyAt':return value===args[4]
      default:return false
    }
  }
  if(target==='USDC')return (action==='activate'||action==='activateAndDraw')&&args[0]===a[target]&&value===args[1]
  const same=(address,id)=>address===a[target]&&(method==='setApprovalForAll'||id===value)
  if(action==='listAtFee')return same(args[0],args[1])
  if(action==='sellAt')return same(args[1],args[2])
  return action==='discard'&&args[0].some(([asset,id])=>same(asset,id))
}
export function validPlan(a,steps,account,houseDesigns){
  if(a.UnlockCatalog&&Array.isArray(steps)&&steps.some(step=>step?.method==='repair'))return false
  if(Array.isArray(steps)&&steps.some(step=>step?.target==='UnlockCatalog'))return validUnlockPlan(a,steps)
  if(!Array.isArray(steps)||!steps.length||!steps.every(step=>playerAction(a,step,account,houseDesigns)))return false
  if(steps.length>1&&steps.some(s=>s.method==='requestAdminDraw'))return isRedrawBatch(steps)
  if(isStarterBatch(steps))return true
  if(steps.length!==1&&steps.some(s=>s.method==='exchangeDesign'||s.method==='sellAnimalAt'||s.target==='FarmRoster'||s.target==='Village'))return false
  if(steps.some(s=>shop(s.target))&&!(steps.length===1||steps.length===2&&
    steps[0].target==='Seed'&&steps[0].method==='approve'&&shop(steps[1].target)&&steps[1].method==='buy'))return false
  if(steps.some(s=>s.target==='Monetary')&&!(steps.length===1||
      steps.length===2&&['approve','setApprovalForAll'].includes(steps[0].method)&&steps[1].method==='trade'||
      steps.length===2&&steps[0].target==='Seed'&&steps[0].method==='approve'&&steps[1].method==='buyMeal'))return false
  if(steps.some(s=>s.target==='PaidDraw')&&!(steps.length===1||
      steps.length===2&&steps[0].method==='approve'&&['buyDraw','paidRename'].includes(steps[1].method)))return false
  if(steps.some(s=>['activate','activateAndDraw'].includes(s.method))&&(!['activate','activateAndDraw'].includes(steps.at(-1).method)||
    steps.length>2||(steps.length===2&&steps[0].target!=='USDC')))return false
  let next
  const approvals=new Set()
  for(let i=steps.length-1;i>=0;i--){
    const step=steps[i]
    if(step.method!=='approve'&&step.method!=='setApprovalForAll'){next=step;continue}
    const key=[step.target,step.method,step.args[0],step.args[1]].join('/')
    if(approvals.has(key)||!paired(a,step,next))return false
    approvals.add(key)
  }
  return true
}

// Verify actual bytecode again immediately before signing. Every address comes
// from the SHA-256-pinned publication, including the separately deployed pool.
export async function verifyTargets(a,m,steps,provider,digest){
  const names=new Set(steps.map(s=>s.target))
  if(m.farmRoster){names.add('Homestead');names.add('FarmRoster')}
  if(steps.some(s=>s.method==='sellAnimalAt'))names.add('RoundPolicy')
  if(steps.some(s=>s.method==='claimToolAt')){names.add('Items');names.add('NpcBoard')}
  if(names.has('Apparel')){names.add('Genesis');names.add('GenesisCharacters')}
  if(names.has('Furniture')){names.add('Genesis');names.add('Houses')}
  if(steps.some(s=>shop(s.target)&&s.method==='buy')){names.add('Seed');names.add('Treasury')}
  if(names.has('UnlockCatalog')){
    for(const name of ['Homestead','Genesis','Seed','Farms','RoundPolicy'])names.add(name)
    if(steps.at(-1).args[0]<=3n){names.add('Habitat');names.add('Wildlife')}
  }
  if(names.has('Village'))names.add('Monetary')
  if(names.has('Monetary')){names.add('Seed');names.add('Farm')}
  if(names.has('PaidDraw')||names.has('WishingPool'))names.add('Genesis')
  if(steps.some(s=>s.method==='activate'))names.add('USDC')
  if(steps.some(s=>s.method==='activateAndDraw')){
    for(const name of ['USDC','Treasury','PaidDraw','Workshop','Items','RoundRandomness','GenesisCharacters',
      'Houses','Farms','Apparel','Furniture','Homestead','FarmRoster'])names.add(name)
  }
  if(steps.some(s=>s.method==='paidRename'))names.add('Seed')
  if(steps.some(s=>s.method==='renameCharacter'||s.method==='paidRename')){
    names.add('GenesisCharacters')
    names.add('Homestead')
  }
  for(const s of steps)if(s.method==='buyDraw')names.add(s.args[1]===a.USDC?'USDC':'Seed')
  for(const s of steps)if(s.method==='safeTransferFrom')
    names.add(s.args[1]===a.RoundPolicy?'RoundPolicy':'FarmBalance')
  const block=await provider.getBlockNumber()
  await Promise.all([...names].map(async target=>{
    const child=target==='UnlockCatalog'?m.unlockCatalog:target==='Apparel'?m.apparel:target==='Furniture'?m.furniture:target==='Village'?m.monetary?.village:target==='Monetary'?m.monetary:target==='WishingPool'?m.wishingPool:target==='FarmRoster'?m.farmRoster:target==='PaidDraw'?m.paidDraw:null
    const address=child?child.address:m.addresses[target]
    const hash=child?child.codeHash:m.codeHashes[target]
    if(!address||a[target]!==address||!hash)throw Error('No verified publication for '+target+'.')
    const code=await provider.getCode(address,block)
    if(!code||code==='0x'||digest(code)!==hash)throw Error('Contract changed. Reconnect before continuing.')
  }))
}
