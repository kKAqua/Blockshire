// Never reduce a Farm token ID to a JS number or a design number.
const validPlayer=value=>typeof value==='string' && /^0x[\da-f]{40}$/i.test(value) && !/^0x0{40}$/i.test(value)
const validId=value=>typeof value==='string' && /^(0|[1-9]\d{0,77})$/.test(value) && BigInt(value)<2n**256n
const same=(left,right)=>validPlayer(left)&&validPlayer(right)&&left.toLowerCase()===right.toLowerCase()
function count(value,min,max) {
  const n=Number(value)
  if(!Number.isInteger(n)||n<min||n>max)throw Error('链上农场状态异常，请检查当前轮次。')
  return n
}
function flag(value) {
  if(typeof value!=='boolean')throw Error('无法核对设施状态，请检查当前轮次。')
  return value
}

// Keep these stable kind numbers aligned with Homestead.grantUnlock. The choices
// are shared by the menu, preflight and confirmation. A slot is zero-based.
export function grantChoices({plots,pens,feeders,region,repaired}) {
  return [
    {kind:1,slot:0,label:'农田',current:plots,max:9},
    {kind:2,slot:0,label:'牧栏',current:pens,max:3},
    ...feeders.map((on,slot)=>({kind:3,slot,label:'牧栏 '+(slot+1)+' 自动喂食槽',current:Number(on),max:1})),
    {kind:4,slot:0,label:['','平原修桥','海岸修船','雪山修桥'][region],current:Number(repaired),max:1},
  ]
}

async function farmAt({Farms,Workshop,Homestead,FarmBalance,Habitat},id,at) {
  const [owner,[lands,stalls],info,route]=await Promise.all([
    Farms.ownerOf(id,at),Workshop.expansionOf(id,at),
    Farms.designOf(id,at).then(design=>Homestead.propertyInfo(2,design,at)),Habitat.repairedFarm(id,at),
  ])
  const plots=count(lands,1,9),pens=count(stalls,0,3),region=count(info[2],1,3)
  const feeders=await Promise.all(Array.from({length:pens},(_,slot)=>FarmBalance.feederOn(id,slot,at).then(flag)))
  return {owner,farm:{id,plots,pens,feeders,region,repaired:flag(route)}}
}

export async function readFarmUnlocks(c,player) {
  if(!validPlayer(player))throw Error('请核对玩家钱包地址。')
  const {Farms}=c,at={blockTag:await Farms.runner.getBlockNumber()}
  const [ids,balance]=await Promise.all([Farms.tokensOf(player,at),Farms.balanceOf(player,at)])
  const keys=Array.from(ids,String)
  if(BigInt(keys.length)!==balance||new Set(keys).size!==keys.length||!keys.every(validId))
    throw Error('农场清单与链上持有记录不一致，请重新查询。')
  keys.sort((a,b)=>BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0)
  const rows=[]
  for(let i=0;i<keys.length;i+=3) {
    rows.push(...await Promise.all(keys.slice(i,i+3).map(async id=>{
      const {owner,farm}=await farmAt(c,id,at)
      if(!same(owner,player))throw Error('农场持有人不一致，请重新查询。')
      return farm
    })))
  }
  return rows
}

const choiceFor=(farm,kind,slot)=>grantChoices(farm).find(x=>x.kind===kind&&x.slot===slot)

// Check at review and before opening the wallet. Homestead checks again at inclusion.
export async function checkFarmUnlock(c,args) {
  const [player,id,kind,slot,expected,target]=args
  if(args.length!==6||!validPlayer(player)||!validId(id)||!args.slice(2).every(Number.isInteger)||expected>=target)
    throw Error('请核对钱包、农场、项目和解锁目标。')
  const at={blockTag:await c.Farms.runner.getBlockNumber()}
  const {owner,farm}=await farmAt(c,id,at)
  const item=choiceFor(farm,kind,slot)
  if(!item||target>item.max)throw Error('该农场不支持此解锁项目或目标。')
  if(!same(owner,player)||item.current!==expected)throw Error('农场持有人或解锁进度已变化，请重新查询。')
}

export async function verifyFarmUnlock(c,state,hash,args) {
  const [player,id,kind,slot,,target]=args
  const grants=state.history.filter(e=>e.contract==='Homestead'&&e.event==='UnlockGranted'&&e.tx===hash)
  const [admin,holder,...params]=grants[0]?.grant??[]
  if(grants.length!==1||!same(admin,state.account)||!same(holder,player)||
    params.length!==5||params.some((v,i)=>v!==args[i+1]))
    throw Error('未读回匹配的农场解锁事件，请核对交易收据。')
  const {owner,farm}=await farmAt(c,id,{blockTag:state.block})
  const choice=choiceFor(farm,kind,slot)
  if(!choice||choice.current<target)throw Error('解锁进度与交易记录不一致，请检查链上状态。')
  // Another transaction may already have expanded or transferred this farm.
  return '农场 #'+id+' · '+choice.label+(choice.max===1?'已完成':'已解锁至 '+target)+
    (choice.current>target?'，当前共 '+choice.current:'')+(same(owner,player)?'':'，持有人已变更')
}
