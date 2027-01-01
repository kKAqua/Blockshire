// Property token numbers are local to one collection. Resolve immutable
// designs at the snapshot block, even for a drawn token that has moved on.
export async function readPropertyDesigns(collection, tokens, at, limit=2**32) {
  const designs={}
  const ids=[...new Set(tokens)]
  for(let i=0;i<ids.length;i+=12){
    await Promise.all(ids.slice(i,i+12).map(async id=>{
      if(typeof id!=='bigint'||id<0n||id>BigInt(Number.MAX_SAFE_INTEGER))
        throw Error('Invalid property token ID')
      const design=await collection.designOf(id,at)
      if(typeof design!=='bigint'||design<0n||design>=limit)
        throw Error('Invalid property design ID')
      designs[id]=design
    }))
  }
  return designs
}

// Replay each collection's mint logs once. Later transfers, approvals and
// listings use the same token, regardless of its owner or the sale price.
export async function propertyHistory(logs, contracts, addresses, at) {
  const result={}
  for(const name of ['Houses','Farms']){
    const address=addresses[name]?.toLowerCase()
    if(!address)continue
    const collection=contracts[name]
    const topic=collection.interface.getEvent('Transfer').topicHash
    const ids=[]
    for(const log of logs){
      if(log.address.toLowerCase()!==address||log.topics[0]!==topic||BigInt(log.topics[1])!==0n)continue
      ids.push(collection.interface.parseLog(log).args[2])
    }
    result[name]=await readPropertyDesigns(collection,ids,at)
  }
  return result
}
