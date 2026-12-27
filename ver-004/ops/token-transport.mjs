// Wallet transport shared by verified rounds. Multicall3 is read-only here:
// forwarding a write through it would replace the Genesis owner's msg.sender.
const check = (ok, message) => { if (!ok) throw Error(message) }
const isHash = value => typeof value === 'string' && /^0x[\da-f]{64}$/i.test(value)
const failure = message => Object.assign(Error(message), {failed:true})
const message = err => err?.name === 'AbortError' ? '已中止等待，请核对钱包记录'
  : err?.name === 'TimeoutError' ? '等待回执超时，请核对钱包记录' : err?.message || '钱包未返回有效结果'

export function validateURL(kind, next) {
  check(typeof next === 'string' && (kind === 'base' || kind === 'image'), '未知修改类型')
  if (next === '') return
  check(next.length <= 512 && /^(https|ipfs):\/\/[^/?#]/.test(next) && !/[^!-~]|["\\]/.test(next),
    '仅支持有效的 HTTPS 或 IPFS 地址，最长 512 字节')
  const url = new URL(next)
  check(url.hostname && !url.username && !url.password, '地址中不能包含账号或密码')
  if (kind === 'base') check(next.endsWith('/') && !/[?#]/.test(next), '目录须用 / 结尾，不能包含查询参数或锚点')
}

async function atomicAvailable(rpc, owner, chainId) {
  let capabilities
  try { capabilities = await rpc('wallet_getCapabilities', [owner,[chainId]]) }
  catch (err) {
    if ([4200,-32601,-32004].includes(err?.code)) return false
    throw err
  }
  const chains = new Map(Object.entries(capabilities ?? {}).map(([k,v]) => [k.toLowerCase(),v]))
  // EIP-5792 'ready' would require a separate account upgrade.
  return (chains.get(chainId)?.atomic ?? chains.get('0x0')?.atomic)?.status === 'supported'
}

async function poll(read, signal) {
  const limit = AbortSignal.timeout(120000)
  const stop = signal ? AbortSignal.any([signal, limit]) : limit
  stop.throwIfAborted()
  let abort
  const cancelled = new Promise((_,reject) => {
    abort = () => reject(stop.reason)
    stop.addEventListener('abort',abort,{once:true})
  })
  let timer
  try {
    for (;;) {
      const result = await Promise.race([read(), cancelled])
      if (result != null) return result
      await Promise.race([new Promise(resolve => { timer = setTimeout(resolve,2000) }), cancelled])
    }
  } finally {
    clearTimeout(timer)
    stop.removeEventListener('abort',abort)
  }
}

// steps carry only ABI-encoded zero-value calls and two round-specific checks:
// matches(log) identifies the exact event, verify(receipt) reads the setter
// back at receipt.blockNumber. recheck(indices) validates and simulates again.
export async function prepareTransport({provider, chainId, owner, signal, steps, recheck, authority='Genesis'}) {
  check(typeof provider?.request === 'function', '请先连接管理员钱包')
  check(Array.isArray(steps) && steps.length > 0, '没有可提交的修改')
  const chain = '0x' + BigInt(chainId).toString(16)
  const calls = steps.map(({to,data}) => ({to,data,value:'0x0'}))
  const indices = calls.map((_,i) => i), count = steps.length
  const rpc = (method, params = []) => provider.request({method, params})
  async function network() {
    signal?.throwIfAborted()
    check(BigInt(await rpc('eth_chainId')) === BigInt(chain), '请切换到本轮网络 · ' + chainId)
  }
  async function account(prompt) {
    await network()
    let accounts = await rpc('eth_accounts')
    if (!accounts?.length && prompt) {
      signal?.throwIfAborted()
      accounts = await rpc('eth_requestAccounts')
      await network()
    }
    check(accounts?.[0]?.toLowerCase() === owner.toLowerCase(), '请使用本轮 '+authority+' 所有者钱包')
    signal?.throwIfAborted()
  }
  await account(true)
  const atomic = count > 1 && await atomicAvailable(rpc,owner,chain)
  const mode = count === 1 ? 'single' : atomic ? 'atomic' : 'sequential'
  await recheck(indices)
  await account(false)

  let used = false
  function begin() {
    check(!used, '本次确认已使用，请核对钱包记录')
    used = true
  }
  async function before(group) {
    await account(false)
    if (atomic) check(await atomicAvailable(rpc,owner,chain), '钱包批量能力已变化，请重新预检')
    await recheck(group)
    await account(false)
  }
  async function submitOne(i) {
    const hash = await rpc('eth_sendTransaction',[{chainId:chain,from:owner,...calls[i]}])
    check(isHash(hash), '钱包未返回交易哈希，请先核对活动记录')
    return hash
  }
  // Preserve the older individual operation's hash-only contract.
  async function sendHash() {
    check(count === 1, '请使用批量确认')
    begin()
    await before(indices)
    return submitOne(0)
  }

  async function send(onProgress) {
    begin()
    const results = indices.map(index => ({index,status:'skipped'}))
    const update = (i,status,extra) => {
      results[i] = {...results[i],status,...extra}
      // UI rendering errors must never cause a resubmission or lose a hash.
      try { onProgress?.({...results[i],count}) } catch {}
    }
    let batchId
    const groups = atomic ? [indices] : indices.map(i => [i])
    for (const group of groups) {
      let attempted = false
      const report = (status,extra) => group.forEach(i => update(i,status,extra))
      try {
        report('pending')
        await before(group)
        signal?.throwIfAborted()
        attempted = true
        let hashes
        if (atomic) {
          const response = await rpc('wallet_sendCalls',[{
            version:'2.0.0',chainId:chain,from:owner,atomicRequired:true,
            calls:calls.map(call => ({...call})),
          }])
          check(typeof response?.id === 'string' && response.id.length > 0 && response.id.length <= 8194,
            '未收到有效批次 ID，请核对钱包记录')
          batchId = response.id
          report('submitted',{batchId})
          const status = await poll(async () => {
            const s = await rpc('wallet_getCallsStatus',[batchId])
            check(s?.id === batchId && BigInt(s.chainId) === BigInt(chain) && Number.isInteger(s.status),
              '钱包报告的批次或网络不匹配')
            return s.status >= 100 && s.status < 200 ? null : s
          },signal)
          hashes = [...new Set((status.receipts ?? []).map(r => r.transactionHash))]
          if (hashes.length === 1 && isHash(hashes[0])) report('submitted',{hash:hashes[0]})
          if (status.status >= 400 && status.status < 600) throw failure('钱包报告批次失败 · ' + status.status)
          check(status.status >= 200 && status.status < 300 && status.atomic === true &&
            hashes.length > 0 && hashes.every(isHash), '无法确认批次原子执行，请核对钱包记录')
        } else {
          const hash = await submitOne(group[0])
          hashes = [hash]
          report('submitted',{hash})
        }

        // Query full chain receipts even for a wallet-reported success. One
        // smart-account transaction may emit events for many changes.
        const receipts = []
        await network()
        for (const hash of hashes) {
          const receipt = await poll(() => rpc('eth_getTransactionReceipt',[hash]),signal)
          check(receipt.transactionHash?.toLowerCase() === hash.toLowerCase() && isHash(receipt.blockHash)
            && /^0x[\da-f]+$/i.test(receipt.blockNumber), '交易回执与请求不符')
          if (receipt.status === '0x0') throw failure('链上交易已回滚')
          check(receipt.status === '0x1' && Array.isArray(receipt.logs), '交易回执不完整')
          if (!atomic) {
            const tx = await rpc('eth_getTransactionByHash',[hash])
            const call = calls[group[0]]
            check(tx?.hash?.toLowerCase() === hash.toLowerCase() && tx.blockHash === receipt.blockHash &&
              tx.from?.toLowerCase() === owner.toLowerCase() && tx.to?.toLowerCase() === call.to.toLowerCase() &&
              tx.input?.toLowerCase() === call.data.toLowerCase() && BigInt(tx.chainId) === BigInt(chain) &&
              BigInt(tx.value) === 0n, '钱包返回的交易与本次确认不符')
          }
          receipts.push(receipt)
        }
        const records = []
        for (const i of group) {
          signal?.throwIfAborted()
          const matching = receipts.filter(r => r.logs.some(log => !log.removed && steps[i].matches(log)))
          check(matching.length === 1, '未找到唯一对应的合约变更事件')
          const receipt = matching[0]
          if (!results[i].hash) update(i,'submitted',{hash:receipt.transactionHash})
          await steps[i].verify(receipt)
          records.push({block:Number(receipt.blockNumber)})
        }
        await network()
        for (const receipt of receipts) {
          const header = await rpc('eth_getBlockByNumber',[receipt.blockNumber,false])
          check(header?.hash === receipt.blockHash, '回执区块发生变化，请刷新并核对')
        }
        group.forEach((i,k) => update(i,'confirmed',records[k]))
      } catch (err) {
        const failed = !attempted || err?.failed || (err?.code === 4001 && results[group[0]].status === 'pending')
        report(failed ? 'failed' : 'unknown',{error:message(err)})
        break
      }
    }
    return {mode,count,...(batchId && {batchId}),results}
  }
  return {mode,count,send,sendHash}
}
