const isHeight=n=>Number.isSafeInteger(n)&&n>0
const isHash=value=>typeof value==='string'&&/^0x[0-9a-f]{64}$/i.test(value)

export async function verifyBlock(provider,height,hash){
  if(!isHeight(height)||!isHash(hash))throw Error('Invalid Base Sepolia block.')
  const block=await provider.getBlock(height)
  if(block?.number!==height||block.hash?.toLowerCase()!==hash.toLowerCase())
    throw Error('Waiting for a matching Base Sepolia block.')
}

// An ordinary refresh (including farm navigation) can race the read-only
// retry of a mined transaction. Even without an explicit change, never
// replace the current view with a snapshot below that receipt or live clock.
export async function readConfirmedSnapshot({provider,state,change,pending},read){
  const head=Number(await provider.send('eth_blockNumber',[]))
  if(!isHeight(head))throw Error('Missing Base Sepolia block.')
  const blockTag=Math.max(head,state?.blockTag??0,state?.live?.blockTag??0,
    change?.blockNumber??0,pending?.blockNumber??0)
  if(!isHeight(blockTag))throw Error('Missing confirmation block.')
  // On first connection there is no earlier snapshot to protect.
  if(!state&&!change&&!pending)return read({blockTag})
  const header=await provider.getBlock(blockTag)
  if(header?.number!==blockTag||!isHash(header.hash))throw Error('Waiting for the confirmed block.')
  const next=await read({blockTag})
  await verifyBlock(provider,blockTag,header.hash)
  return next
}
