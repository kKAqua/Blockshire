// Only the player's published contracts can be destinations or operators.
// Display data, imported artwork and scene messages never describe calls.
const actions={
  Genesis:'activateAtGrant drawGenesisBundle requestDraw requestAdminDraw claim',
  MockUSDC:'faucet approve',MockUSDT:'faucet approve',Seed:'approve',
  Workshop:'unlockChecked drawWater fillTrough craftAtCost buyToolAt claimToolAt',
  Homestead:'buyAtPrice plant water harvest fertilize equip',NpcBoard:'acceptAtTerms deliver recordRain',
  Marketplace:'listAtFee cancel buy',OfficialStore:'buyAt sellAt',RoundRandomness:'deliver',
  FarmBalance:'unlockFeeder withdrawFeed',Habitat:'repair setEquipped',WishingPool:'wish claim settle discard',
  Farm:'setApprovalForAll safeTransferFrom',Items:'setApprovalForAll',Houses:'setApprovalForAll',Farms:'setApprovalForAll',
  GenesisCharacters:'approve setApprovalForAll',
  Wildlife:'approve setApprovalForAll scout claimPet expire feed buyAnimalAtPrice stableAnimalAt collectAt clearDeadAnimalAt removeAnimalAt feedAnimalAt feedAcceleratedAt',
}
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
export function playerAction(a,{target,method,args},account){
  if(!Object.hasOwn(actions,target)||!actions[target].split(' ').includes(method)||!Array.isArray(args))return false
  if(method==='drawGenesisBundle')return args.length===1&&Number.isInteger(args[0])&&args[0]>0&&args[0]<=7
  if(method==='requestAdminDraw')return args.length===1&&[0,1,2].includes(args[0])
  const [who,value]=args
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
  if(method==='safeTransferFrom'){
    const [from,to,id,units,data]=args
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
    args.every(v=>typeof v==='bigint'&&v>=0n&&v<(1n<<256n))&&who>0n&&args[2]>0n
  if(method==='recordRain'||method==='scout')return args.length===0
  if(method==='clearDeadAnimalAt'){
    const fee=args[2],unit=10n**18n
    return args.length===3&&[who,value].every(n=>Number.isInteger(n)&&n>=0&&n<3)&&
      typeof fee==='bigint'&&fee>=0n&&fee<=65535n*unit&&fee%unit===0n
  }
  if(method==='harvest')return args.length===1&&Number.isInteger(who)&&who>=0&&who<9
  if(method==='drawWater')return args.length===1&&[7002,7003].includes(who)
  if(method==='claimToolAt'||method==='buyToolAt')return args.length===(method==='claimToolAt'?2:4)&&
    who>0n&&[7002,7003,7004,7005,7006].includes(value)
  if(method==='setApprovalForAll'){
    if(a.WishingPool&&who===a.WishingPool)return args.length===2&&['Farm','Items'].includes(target)&&typeof value==='boolean'
    return [a.Marketplace,a.OfficialStore].includes(who)&&typeof value==='boolean'
  }
  if(method==='approve'){
    if(target==='Wildlife'&&a.WishingPool&&who===a.WishingPool)return args.length===2&&positive(value)
    if(target==='Seed'&&a.WishingPool&&who===a.WishingPool)
      return args.length===2&&[1n,5n,10n].some(n=>value===n*10n**18n)
    if(target==='Seed'&&a.Habitat&&who===a.Habitat)return args.length===2&&
      typeof value==='bigint'&&value>=10n**18n&&value<=9999n*10n**18n&&value%10n**18n===0n
    if(target==='Seed'&&a.FarmBalance&&who===a.FarmBalance)return args.length===2&&
      typeof value==='bigint'&&value>=10n**18n&&value<=65535n*10n**18n&&value%10n**18n===0n
    if(target==='Seed')return [a.Workshop,a.Wildlife,a.Homestead,a.Marketplace,a.OfficialStore].includes(who)&&
      typeof value==='bigint'&&value>0n&&value<(1n<<256n)-1n
    if(target.startsWith('Mock'))return args.length===2&&who===a.Genesis&&typeof value==='bigint'&&value>0n&&value<=1000000000n
    return [a.Marketplace,a.OfficialStore,'0x'+'0'.repeat(40)].includes(who)
  }
  if(method==='activateAtGrant')return args.length===4&&[a.MockUSDC,a.MockUSDT].includes(who)&&
    typeof value==='bigint'&&value>0n&&value<=1000000000n&&typeof args[2]==='bigint'&&args[2]>0n&&
    typeof args[3]==='bigint'&&args[3]>=0n&&args[3]<=1000000n*10n**18n
  if(method==='listAtFee')return args.length===6&&[a.Farm,a.Items,a.Houses,a.Farms,a.GenesisCharacters,a.Wildlife].includes(who)&&
    !!who&&typeof args[5]==='bigint'&&args[5]>0n&&args[5]<=10000n&&typeof args[3]==='bigint'&&args[3]*args[5]>=10000n
  return true
}
