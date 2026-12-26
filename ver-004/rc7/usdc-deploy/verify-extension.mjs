// Read-only checks for the three actions after the reviewed base round.
// No transaction targets, calldata or addresses are accepted from a progress file.
import { Contract, ContractFactory, Interface, ZeroAddress, getAddress, getBytes, getCreateAddress,
  hexlify, isHexString, keccak256, zeroPadValue } from '../ethers.min.js'
import { check, publicActions, releaseTag } from '../deploy-core.mjs?v=86b23dc66629b6cc-364c8938a513'

import {combined,verifyFinal} from './atomic-deploy.mjs?v=86b23dc66629b6cc-364c8938a513'

const steps = ['Furniture','WishingPool','bindWishingPool']
const primary = ['Genesis','GenesisCharacters','Houses','Homestead','Seed','OfficialStore','ItemVault']

// Only the five constructor-bound addresses can differ from the compiled pool.
// The four public values are also verified through getters. The remaining value
// is the private vault. Check every occurrence, including duplicate references.
export function poolHash(artifact,code,a) {
  const {object,immutableReferences}=artifact.deployedBytecode
  const refs=Object.values(immutableReferences??{})
  const expected=new Set([a.Genesis,a.Homestead,a.Seed,a.OfficialStore,a.ItemVault].map(x=>zeroPadValue(x,32)))
  check(isHexString(code,true) && code!=='0x' && object.length===code.length &&
    refs.length===5 && expected.size===5,'许愿池运行代码布局不匹配')
  const bytes=getBytes(code), template=getBytes(object)
  for(const group of refs) {
    let word
    for(const {start,length} of group) {
      check(Number.isSafeInteger(start) && start>=0 && length===32 && start+length<=bytes.length,
        '许愿池常量位置无效')
      const data=bytes.subarray(start,start+length),value=hexlify(data)
      word??=value
      check(value===word,'许愿池常量不一致')
      template.set(data,start)
    }
    check(expected.delete(word),'许愿池合约关联地址不符')
  }
  check(hexlify(template)===hexlify(bytes),'许愿池运行代码与构建不一致')
  return keccak256(bytes)
}

async function snapshot(provider,m,tag) {
  check(m.tag===releaseTag && m.profile==='sepolia' && m.chainId===84532 &&
    m.receipts.length===publicActions.length && m.receipts.every((r,i)=>r.action===publicActions[i] && r.block>0),
    '请先核验完整的基础轮次')
  check(Number(await provider.send('eth_chainId',[]))===84532,'请连接 Base Sepolia')
  const block=await provider.getBlock(tag)
  check(block?.number>0 && isHexString(block.hash,32),'无法取得核验区块，请检查钱包 RPC')
  return {blockTag:block.number,blockHash:block.hash}
}

async function unchanged(provider,{blockTag,blockHash}) {
  check((await provider.getBlock(blockTag))?.hash===blockHash &&
    Number(await provider.send('eth_chainId',[]))===84532,'核验区块或网络已改变，请重新预检')
}

// The caller has just deployed or reconstructed all 22 base actions. Anchor
// the Genesis creation and the last base receipt to the same canonical chain.
async function anchor(provider,m,blockTag) {
  const origin=m.receipts.find(r=>r.action==='Genesis'),last=m.receipts.at(-1)
  for(const r of [origin,last]){
    const receipt=await provider.getTransactionReceipt(r.hash)
    check(receipt?.status===1 && receipt.hash===r.hash && receipt.blockNumber===r.block &&
      receipt.blockHash===r.blockHash && r.block<=blockTag &&
      (await provider.getBlock(r.block))?.hash===r.blockHash,'基础交易回执已改变，请重新预检')
    if(r===origin)check(receipt.contractAddress===m.addresses.Genesis && receipt.from===m.deployer,
      'Genesis 创建记录不符')
    else return receipt
  }
}

export async function checkLinks(provider,m,abi,blockTag,expected) {
  const a=m.addresses, at={blockTag}
  const game=new Contract(a.Genesis,abi.Genesis,provider)
  const characters=new Contract(a.GenesisCharacters,abi.GenesisCharacters,provider)
  const houses=new Contract(a.Houses,abi.Houses,provider)
  const [owner,pending,...links]=await Promise.all([
    game.owner(at),game.pendingOwner(at),game.wishingPool(at),characters.wardrobe(at),houses.furniture(at)
  ])
  check(owner===m.deployer && pending===ZeroAddress,'管理员已更改或正在转移')
  check(links.every((v,i)=>v===(expected?expected[i]:ZeroAddress)),
    expected?'许愿池、服装或家具绑定不符':'本轮已绑定或存在部分绑定，请核对最新部署进度，勿重复发送')
  return game
}

// Call before requesting a new creation, including on recovery from a base-only file.
export async function verifyEmptyLinks(provider,m,abi) {
  const snap=await snapshot(provider,m,'latest')
  await checkLinks(provider,m,abi,snap.blockTag)
  await unchanged(provider,snap)
}

async function checkSteps(provider,m,abi,artifacts,records,blockTag) {
  const a=m.addresses,receipts=[],addresses=new Set([ZeroAddress,m.deployer,...Object.values(a)].map(getAddress))
  const iface=new Interface(abi.Genesis)
  let previous=await anchor(provider,m,blockTag),nonce=-1
  if(combined(m,records))return verifyFinal(provider,m,abi,artifacts,records,previous)
  let furniture,pool,apparel
  for(const [i,{action,hash}] of records.entries()){
    const [tx,r]=await Promise.all([provider.getTransaction(hash),provider.getTransactionReceipt(hash)])
    // A wallet can relay an onlyOwner call. Its outer transaction has a
    // different signer, recipient and nonce sequence. Creations stay direct.
    const relay=i===2 && tx?.from!==m.deployer && tx?.to!==a.Genesis
    check(tx?.hash===hash && tx.chainId===84532n && tx.value===0n &&
      Number.isSafeInteger(tx.nonce) && tx.nonce>=0 &&
      (relay ? isHexString(tx.from,20) && tx.from!==ZeroAddress && isHexString(tx.to,20) &&
        tx.to!==ZeroAddress && isHexString(tx.data,true) && tx.data!=='0x' :
        tx.from===m.deployer && tx.nonce>nonce),'交易网络、来源、顺序或金额不符 · '+action)
    check(r?.status===1 && r.hash===hash && r.from===tx.from && tx.to===r.to &&
      tx.blockNumber===r.blockNumber && tx.blockHash===r.blockHash && r.blockNumber<=blockTag &&
      (r.blockNumber>previous.blockNumber || (r.blockNumber===previous.blockNumber && r.index>previous.index)),
      '交易顺序或回执不符 · '+action)
    const canonical=await provider.getBlock(r.blockNumber)
    check(canonical?.hash===r.blockHash && canonical.transactions[r.index]===hash,'交易不在核验链上 · '+action)
    if(i<2) {
      const artifact=artifacts[action]
      const factory=new ContractFactory(artifact.abi,artifact.bytecode.object)
      const args=i===0?[a.Houses,a.Genesis]:[a.Genesis,furniture]
      const expected=await factory.getDeployTransaction(...args)
      const addr=getCreateAddress(tx)
      check(tx.to===null && r.contractAddress===addr && tx.data===expected.data && !addresses.has(addr),
        '创建地址、代码或构造参数不符 · '+action)
      addresses.add(addr)
      if(i===0) furniture=addr
      else {
        pool=addr
        apparel=getCreateAddress({from:pool,nonce:1})
        check(!addresses.has(apparel),'服装集合与本轮已有地址重复')
      }
    } else {
      const event=iface.encodeEventLog(iface.getEvent('WishingPoolBound'),[pool])
      // Genesis emits this event once, after both collection bindings. Reject
      // other Genesis events in the receipt, including ownership changes.
      const emitted=r.logs.filter(log=>log.address===a.Genesis)
      const log=emitted[0]
      check(r.contractAddress===null && (relay || (tx.to===a.Genesis &&
        tx.data===iface.encodeFunctionData('bindWishingPool',[pool]))) &&
        emitted.length===1 && !log.removed && log.data===event.data &&
        (log.transactionHash===undefined || log.transactionHash===hash) &&
        (log.blockHash===undefined || log.blockHash===r.blockHash) &&
        (log.blockNumber===undefined || log.blockNumber===r.blockNumber) &&
        log.topics.length===event.topics.length && event.topics.every((topic,j)=>log.topics[j]===topic),
        '绑定交易或事件不符')
    }
    const fields={action,hash,block:r.blockNumber,blockHash:r.blockHash,sender:r.from,gas:r.gasUsed.toString()}
    for(const key of ['block','blockHash','sender','gas']) {
      check(records[i][key]===undefined || records[i][key]===fields[key],'已确认交易记录发生变化 · '+action)
    }
    receipts.push(fields)
    previous=r
    nonce=tx.nonce
  }
  return {receipts,furniture,pool,apparel}
}

export async function verifyExtension(provider,m,abi,artifacts,records,{prebindSafe=false}={}) {
  return verifyAt(provider,m,abi,artifacts,records,prebindSafe,false)
}

// A provisional snapshot can never produce a deployment manifest. It is
// displayed separately, with its block number, until the finalized replay.
export async function previewBinding(provider,m,abi,artifacts,records,mined) {
  check(records?.length===3 && mined?.status===1,'需要绑定交易回执')
  const {pool,apparel,furniture,blockTag,receipts}=await verifyAt(provider,m,abi,artifacts,records,false,true)
  const last=receipts[2]
  check(last.hash===mined.hash && last.blockHash===mined.blockHash && last.block===mined.blockNumber,
    '绑定回执已改变，请重新核验。')
  return {pool,apparel,furniture,blockTag}
}

async function verifyAt(provider,m,abi,artifacts,records,prebindSafe,preview) {
  check(Array.isArray(records) && records.length>=1 && records.length<=steps.length &&
    records.every((r,i)=>r?.action===steps[i] && isHexString(r.hash,32)) &&
    (combined(m,records)||new Set(records.map(r=>r.hash)).size===records.length),'扩展交易记录顺序或哈希不符')
  // A faster preflight is opt-in on this test network. It can never produce a
  // completed record. All three transactions must pass again at finalized.
  check(!prebindSafe || records.length===2,'仅第 24 项可选择提前预演')
  const tag=preview || records.length===1?'latest':prebindSafe?'safe':'finalized'
  const snap=await snapshot(provider,m,tag)
  const {blockTag}=snap
  const last=await provider.getTransactionReceipt(records.at(-1).hash)
  check(last?.status===1 && last.hash===records.at(-1).hash,'交易尚未确认或执行失败，请先核对钱包记录')
  if(last.blockNumber>blockTag && records.length>=2)
    throw Object.assign(Error('正在等待 Base Sepolia 最终确认，请勿重复签名。'),{code:'WAIT_FINALITY'})
  const verified=await checkSteps(provider,m,abi,artifacts,records,blockTag)
  const {furniture,pool,apparel}=verified
  const a=m.addresses,at={blockTag}
  // Keep reads pinned, with at most four large code responses in flight.
  for(let i=0;i<primary.length;i+=4) {
    await Promise.all(primary.slice(i,i+4).map(async key=>{
      const code=await provider.getCode(a[key],blockTag)
      check(code!=='0x' && keccak256(code)===m.codeHashes[key],'基础合约运行代码不符 · '+key)
    }))
  }
  const game=await checkLinks(provider,m,abi,blockTag,records.length===3?[pool,apparel,furniture]:null)
  if(records.length===3 && verified.receipts[2].sender!==m.deployer && verified.receipts[2].block!==blockTag)
    await checkLinks(provider,m,abi,verified.receipts[2].block,[pool,apparel,furniture])
  const decor=new Contract(furniture,artifacts.Furniture.abi,provider)
  const [fCode,fGame,fHouses]=await Promise.all([provider.getCode(furniture,blockTag),decor.game(at),decor.houses(at)])
  check(fCode===artifacts.Furniture.deployedBytecode.object && fGame===a.Genesis &&
    fHouses===a.Houses,'家具代码或房屋关联不符')
  let codeHash
  if(pool) {
    codeHash=poolHash(artifacts.WishingPool,await provider.getCode(pool,blockTag),a)
    const wish=new Contract(pool,artifacts.WishingPool.abi,provider)
    const room=new Contract(apparel,artifacts.Apparel.abi,provider)
    const [genesis,home,store,seed]=await Promise.all([wish.game(at),wish.home(at),wish.store(at),wish.seed(at)])
    const [version,decorAddress,roomAddress]=await Promise.all([wish.DISCARD_VERSION(at),wish.furniture(at),wish.wardrobe(at)])
    check(genesis===a.Genesis && home===a.Homestead && store===a.OfficialStore && seed===a.Seed &&
      version===1n && decorAddress===furniture && roomAddress===apparel,'许愿池与本轮合约关联不符')
    const [roomCode,roomGame,characters]=await Promise.all([provider.getCode(apparel,blockTag),room.game(at),room.characters(at)])
    check(roomCode===artifacts.Apparel.deployedBytecode.object &&
      roomGame===a.Genesis && characters===a.GenesisCharacters,'服装代码或角色关联不符')
    if(records.length===2) await game.bindWishingPool.staticCall(pool,{from:m.deployer,blockTag})
  }
  await unchanged(provider,snap)
  return {...snap,...verified,codeHash,prebindSafe}
}
