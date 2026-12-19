// Only the player's published contracts can be destinations or operators.
// Display data, imported artwork and scene messages never describe calls.
const actions={
  Genesis:'activate requestDraw requestAdminDraw claim',
  MockUSDC:'faucet approve',MockUSDT:'faucet approve',Seed:'approve',
  Workshop:'unlockPlot unlockPen drawWater fillTrough craftAtCost buyToolAt claimToolAt',
  Homestead:'buyAtPrice plant water harvest fertilize equip',NpcBoard:'accept deliver recordRain',
  Marketplace:'list cancel buy',OfficialStore:'buyAt sellAt',RoundRandomness:'deliver',
  Farm:'setApprovalForAll',Items:'setApprovalForAll',Houses:'setApprovalForAll',Farms:'setApprovalForAll',
  GenesisCharacters:'approve setApprovalForAll',
  Wildlife:'approve setApprovalForAll scout claimPet expire feed buyAnimalAtPrice stableAnimalAt collectAt clearDeadAnimalAt removeAnimalAt feedAnimalAt feedAcceleratedAt',
}
export function playerAction(a,{target,method,args}){
  if(!Object.hasOwn(actions,target)||!actions[target].split(' ').includes(method)||!Array.isArray(args))return false
  if(method==='requestAdminDraw')return args.length===1&&[0,1,2].includes(args[0])
  const [who,value]=args
  if(method==='unlockPlot'||method==='unlockPen'){
    const pen=method==='unlockPen'
    return args.length===2&&Number.isInteger(who)&&who>=(pen?0:1)&&who<(pen?3:9)&&
      typeof value==='bigint'&&value>0n&&value<(1n<<256n)
  }
  if(method==='buyAtPrice')return args.length===3&&Number.isInteger(who)&&who>=3000&&who<=3015&&value===1&&
    typeof args[2]==='bigint'&&args[2]>=5n*10n**18n&&args[2]<=65535n*10n**18n&&args[2]%10n**18n===0n
  if(method==='buyAnimalAtPrice')return args.length===2&&Number.isInteger(who)&&who>=0&&who<11&&
    typeof value==='bigint'&&value>=5n*10n**18n&&value<=65535n*10n**18n&&value%10n**18n===0n
  if(method==='craftAtCost')return args.length===3&&typeof who==='bigint'&&who>0n&&typeof value==='bigint'&&
    (value>=4000n&&value<=4015n||value>=6000n&&value<=6010n)&&
    typeof args[2]==='bigint'&&args[2]>0n&&args[2]<=65535n
  if(method==='recordRain')return args.length===0
  if(method==='clearDeadAnimalAt'){
    const fee=args[2],unit=10n**18n
    return args.length===3&&[who,value].every(n=>Number.isInteger(n)&&n>=0&&n<3)&&
      typeof fee==='bigint'&&fee>=2n*unit&&fee<=10n*unit&&fee%unit===0n
  }
  if(method==='harvest')return args.length===1&&Number.isInteger(who)&&who>=0&&who<9
  if(method==='drawWater')return args.length===1&&[7002,7003].includes(who)
  if(method==='claimToolAt'||method==='buyToolAt')return args.length===(method==='claimToolAt'?2:4)&&
    who>0n&&[7002,7003,7004,7005,7006].includes(value)
  if(method==='setApprovalForAll')return [a.Marketplace,a.OfficialStore].includes(who)&&typeof value==='boolean'
  if(method==='approve'){
    if(target==='Seed')return [a.Workshop,a.Wildlife,a.Homestead,a.Marketplace,a.OfficialStore].includes(who)&&
      typeof value==='bigint'&&value>0n&&value<(1n<<256n)-1n
    if(target.startsWith('Mock'))return who===a.Genesis&&value===1000000n
    return [a.Marketplace,a.OfficialStore,'0x'+'0'.repeat(40)].includes(who)
  }
  if(method==='activate')return [a.MockUSDC,a.MockUSDT].includes(who)&&value===1000000n
  return true
}
