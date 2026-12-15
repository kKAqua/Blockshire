// Base Sepolia · qa-001. No balance scan, no wallet prompts and no writes.
const farmKeys = ['green-plains', 'sunny-coast', 'frost-highlands']
const wildKeys = ['firefly-forest', 'tidal-cavern', 'aurora-ruins']

export function equippedRegion(farmId) {
  if (!['number','string','bigint'].includes(typeof farmId) || !/^(0|200[012])$/.test(String(farmId))) {
    throw new RangeError('Unknown equipped farm')
  }
  const id = Number(farmId)
  if (id === 0) return null
  const i = id - 2000
  return {id, climate:i+1, scenes:{
    farm:'scene.'+farmKeys[i], ranch:'ranch.'+farmKeys[i], encounter:'scene.'+wildKeys[i]
  }}
}

export const HOMESTEAD = '0x927639ea3A8590084974ad80125A2c16333b2176'
const same = (a,b) => typeof a==='string' && typeof b==='string' && a.toLowerCase()===b.toLowerCase()

// Read the one authoritative slot. Handle both named and positional ABI results.
export async function readEquippedRegion({home,account,chainId}){
  if (typeof account!=='string' || !/^0x[0-9a-f]{40}$/i.test(account) || /^0x0{40}$/i.test(account))
    throw Error('Invalid account')
  if (BigInt(chainId)!==84532n || !same(home?.target,HOMESTEAD)) throw Error('Unexpected deployment')
  const provider = home.runner?.provider
  if (provider && BigInt((await provider.getNetwork()).chainId)!==84532n) throw Error('Wrong network')
  const slot = await home.equipped(account)
  return equippedRegion(slot.farm ?? slot[3])
}

// Pass a wallet EIP-1193 provider and its ethers v6 Homestead reader. Render only
// snapshots in ready state, including ready + null (unequipped). Refresh after a
// confirmed transaction or on resuming the page. Never switch on a pending request.
export function watchEquippedRegion({provider,home,onChange}){
  let account=null, revision=0, closed=false
  const remove=[]
  const clear=(status,error)=>{revision++; onChange({status,region:null,error})}
  async function refresh(){
    if(closed)return
    clear('loading')
    const at=revision
    let region
    try{
      const [accounts,chainId]=await Promise.all(['eth_accounts','eth_chainId'].map(method=>provider.request({method})))
      if(at!==revision)return
      account=accounts[0]
      if(!account)return clear('disconnected')
      region=await readEquippedRegion({home,account,chainId})
    }catch(error){
      if(at===revision)clear('error',error)
      return
    }
    if(at===revision)onChange({status:'ready',account,region})
  }
  function listen(target,name,fn){
    const task=Promise.resolve(target.on(name,fn))
    task.catch(error=>{if(!closed)clear('error',error)})
    remove.push(async()=>{
      await task
      await (target.off??target.removeListener).call(target,name,fn)
    })
  }
  const reset=()=>{account=null;return refresh()}
  for(const name of ['accountsChanged','chainChanged','connect'])listen(provider,name,reset)
  listen(provider,'disconnect',()=>{if(!closed){account=null;clear('disconnected')}})
  listen(home,'SlotChanged',(player,kind)=>{
    if(same(account,player)&&Number(kind)===2)refresh()
  })
  const ready=refresh()
  return {ready,refresh,async dispose(){
    if(closed)return
    closed=true
    clear('disconnected')
    await Promise.allSettled(remove.map(fn=>fn()))
  }}
}
