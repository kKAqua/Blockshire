// Only the player's published contracts can be destinations or operators.
// Display data, imported artwork and scene messages never describe calls.
const actions={
  Genesis:'activate requestDraw claim',
  MockUSDC:'faucet approve',MockUSDT:'faucet approve',Seed:'approve',
  Workshop:'drawWater fillTrough craftAt buyToolAt claimToolAt',
  Homestead:'buy plant water harvest fertilize equip',NpcBoard:'accept deliver',
  Marketplace:'list cancel buy',OfficialStore:'buyAt sellAt',RoundRandomness:'deliver',
  Farm:'setApprovalForAll',Items:'setApprovalForAll',Houses:'setApprovalForAll',Farms:'setApprovalForAll',
  GenesisCharacters:'approve setApprovalForAll',
  Wildlife:'approve setApprovalForAll scout claimPet expire feed buyAnimal stableAnimalAt collectAt removeAnimalAt feedAnimalAt feedAcceleratedAt',
}
export function playerAction(a,{target,method,args}){
  if(!Object.hasOwn(actions,target)||!actions[target].split(' ').includes(method)||!Array.isArray(args))return false
  const [who,value]=args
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
