// Account events are invalidation hints only. Never calculate balances,
// inventory or ownership from logs. Only a verified read can install state.
const watched='Seed Farm Items GenesisCharacters Farms Houses Wildlife Homestead Genesis Workshop Habitat FarmBalance TalentLogic NpcBoard OfficialStore Marketplace RoundPolicy PaidDraw FarmRoster Apparel Furniture Monetary MonetaryPolicy Village WishingPool'.split(' ')
const address=/^0x[0-9a-f]{40}$/i,word=/^0x[0-9a-f]{64}$/i
const hex=n=>'0x'+n.toString(16)
const topic=value=>'0x'+BigInt(value).toString(16).padStart(64,'0')
// ERC-1155 TransferSingle and TransferBatch index the operator before from/to.
const single='0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62'
const batch='0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb'
const approval='0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925'
const approvalForAll='0x17307eab39ab6107e8899845ad3d59bd9653f200f220920489ca2b5937696c31'
// Apparel.Dressed(uint256,uint256) indexes a character, not the owner.
const dressed='0xd60e5c069a5e203f92c10920de1e7933fc45aeb0cfb8d1e6b47fcb121f8214b6'
function relevant(c,who,log){
  const [sig,...indexed]=log.topics.map(t=>t.toLowerCase())
  if(sig===single||sig===batch)return indexed[1]===who||indexed[2]===who
  if(sig===approval||sig===approvalForAll)return indexed[0]===who
  if(sig===dressed&&log.address.toLowerCase()===c.a.Apparel?.toLowerCase())
    return c.state.journey?.draws?.[0]?.held?.some(id=>topic(id)===indexed[0])
  return indexed.includes(who)
}

// One address-bounded query per new head. A long sleep or an unavailable
// logs endpoint falls back to a single fresh snapshot instead of replaying
// thousands of blocks. Keep the scan separate from the clock and checkout.
export function createAccountWatch(){
  let link
  function reset(){link=null}
  function applied(c,s,change){
    if(!Number.isSafeInteger(s?.blockTag)||s.blockTag<0||!address.test(c?.account))return
    if(link?.owner!==c||link.account!==c.account)
      link={owner:c,account:c.account,who:topic(c.account),through:s.blockTag,full:s.blockTag,
        own:new Set(),dirty:new Map(),failures:0,retry:0}
    const l=link
    if(!change||change.scope==='account'||change.full){
      l.full=Math.max(l.full,s.blockTag)
      l.through=Math.max(l.through,l.full)
      for(const [hash,height] of l.dirty)if(height<=l.full)l.dirty.delete(hash)
      l.own.clear()
      l.failures=l.retry=0
    }else{
      // A partial patch must not skip incoming transfers or other tabs'
      // transactions, even when mined in exactly the same block.
      for(const hash of change.hashes??[]){
        if(!word.test(hash))continue
        l.own.add(hash.toLowerCase())
        l.dirty.delete(hash.toLowerCase())
        if(l.own.size>64)l.own.delete(l.own.values().next().value)
      }
    }
  }

  async function scan(c,head){
    const block=head?.blockTag??head
    if(!c?.state?.playing||!Number.isSafeInteger(block)||block<=0||!c.provider?.send)return null
    if(link?.owner!==c||link.account!==c.account)applied(c,c.state)
    const l=link
    if(!l||l.owner!==c||l.account!==c.account||l.active)return null
    const request=()=>({scope:'account',blockNumber:block})
    // There can be many heads per game tick. Catch up a slow login in
    // bounded ranges. A 48-block gap alone must not start a reload loop.
    if(l.dirty.size||block-l.through>480)return request()
    if(l.failures>=4&&Date.now()>=(l.nextRecovery??0)){
      l.nextRecovery=Date.now()+60000
      return request()
    }
    if(block<=l.through||block<l.retry)return null
    const targets=new Set(watched.map(k=>c.a?.[k]).filter(a=>address.test(a)).map(a=>a.toLowerCase()))
    if(!targets.size)return null
    const first=l.through+1,last=Math.min(block,l.through+48)
    l.active=true
    try{
      const logs=await (c.logProvider??c.provider).send('eth_getLogs',[{address:[...targets],fromBlock:hex(first),toBlock:hex(last)}])
      if(link!==l||l.account!==c.account||l.full>=block)return null
      if(!Array.isArray(logs))throw Error('Invalid log response')
      for(const log of logs){
        const height=Number(log?.blockNumber)
        if(!Number.isSafeInteger(height)||height<first||height>last||!word.test(log.transactionHash)||
            !Array.isArray(log.topics)||!log.topics.every(t=>word.test(t)))throw Error('Invalid log entry')
        if(height<=l.full||log.removed||!targets.has(log.address?.toLowerCase()))continue
        const hash=log.transactionHash.toLowerCase()
        if(!l.own.has(hash)&&relevant(c,l.who,log))l.dirty.set(hash,height)
      }
      l.through=Math.max(l.through,last)
      l.failures=l.retry=0
      return l.dirty.size?request():null
    }catch{
      l.retry=block+2**Math.min(5,++l.failures)
      return null
    }finally{l.active=false}
  }
  return {scan,applied,reset}
}
