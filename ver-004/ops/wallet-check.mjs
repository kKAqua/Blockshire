// Shared by Dashboard and the standalone player. This module never signs,
// requests a signature or changes wallet settings.
import { getAddress, Interface, keccak256, MaxUint256, sha256, toUtf8Bytes, ZeroAddress } from './ethers.min.js'
import { circleUSDC } from './deploy-core.mjs?v=141048aae3e2'

function requireMatch(ok, message) {
  if (!ok) throw Error(message)
}

// Check the ABI catalog and the site's published manifest against the build,
// independently of the hashes supplied by a manually imported round.
export function checkFile(text, digest) {
  requireMatch(sha256(toUtf8Bytes(text)) === digest,
    'Release data mismatch. Reload the verified build. / 版本数据不匹配，请重新载入已核验版本。')
}

export async function readCatalog(digest) {
  const response = await fetch('./ops/data.json', {
    mode:'same-origin', credentials:'omit', redirect:'error', cache:'no-store',
  })
  requireMatch(response.ok, 'Game catalog unavailable. / 未找到构建数据。')
  const text = await response.text()
  checkFile(text, digest)
  return JSON.parse(text)
}

export async function connectAccount(wallet, chainId) {
  requireMatch(Number(await wallet.request({method:'eth_chainId'})) === chainId,
    'Check your network before connecting. / 请先切换至所选轮次网络。')
  // A prior connection does not authorize a transaction. Reuse access to
  // public addresses only, and keep the separate review of every write.
  const current = await wallet.request({method:'eth_accounts'})
  const [account] = current.length ? current : await wallet.request({method:'eth_requestAccounts'})
  requireMatch(account, 'Select a wallet account. / 请选择钱包账户。')
  return getAddress(account)
}

const erc20 = new Interface(['function approve(address spender, uint256 amount) returns (bool)'])

// Decode the *actual* calldata against the standard ERC-20 signature, rather
// than trusting the button label or a generic ABI method named "approve".
export function approvalSpender(operation, manifest, tx, wholeSeed = true) {
  const {action, entry} = operation
  let token, spender, quote
  if (action === 'approve') {
    token = 'Seed'; spender = 'Workshop'; quote = entry.price
  } else if (action === 'onboard' && entry.action === 'seedApproval') {
    token = 'Seed'; spender = 'Homestead'; quote = entry.cost
  } else if (action === 'onboard' && entry.action === 'authorize' && entry.token === 'USDC') {
    requireMatch((manifest.chainId === 31337 || (manifest.chainId === 84532 && manifest.addresses.USDC === circleUSDC)) &&
      entry.price <= 1000000000n, 'Unexpected USDC address, network or price.')
    token = 'USDC'; spender = 'Genesis'; quote = entry.price
  } else throw Error('Unexpected token approval.')
  const [operator, amount] = erc20.decodeFunctionData('approve', tx.data)
  requireMatch(tx.to === manifest.addresses[token] && operator === manifest.addresses[spender] &&
    operator !== ZeroAddress && amount === quote && amount > 0n && amount < MaxUint256 &&
    (!wholeSeed || token !== 'Seed' || amount % (10n ** 18n) === 0n) &&
    erc20.encodeFunctionData('approve',[operator, amount]) === tx.data,
    'Approval differs from the exact price, token or spender. Refresh before retrying.')
  return spender
}

// Recheck each destination at the final wallet boundary. The session has
// already verified the round, ABI and links. Never allow a native transfer.
export async function checkTargets(provider, manifest, tx, target, related = []) {
  requireMatch(tx.to === manifest.addresses[target] && !tx.value && /^0x[0-9a-f]{8}([0-9a-f]{64})*$/i.test(tx.data),
    'Invalid contract call. / 合约调用不匹配。')
  await Promise.all([...new Set([target, ...related])].map(async role => {
    const address = manifest.addresses[role]
    requireMatch(address && getAddress(address) !== ZeroAddress, 'Invalid destination. / 合约地址无效。')
    const code = await provider.getCode(address)
    requireMatch(code !== '0x' && keccak256(code) === manifest.codeHashes[role],
      'Contract code changed. Reconnect. / 合约代码有变，请重新连接。')
  }))
}

export async function confirmWalletTx(provider, tx, hash) {
  const mismatch = 'Receipt does not match the reviewed call. / 交易收据与预览不匹配。'
  requireMatch(/^0x[0-9a-f]{64}$/i.test(hash), mismatch)
  // Some injected providers deliver the block notification before its receipt
  // can be read. Query the same hash again even if no further block arrives.
  const deadline = Date.now() + 120000
  let receipt = await provider.getTransactionReceipt(hash)
  while (!receipt && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 1000))
    receipt = await provider.getTransactionReceipt(hash)
  }
  requireMatch(receipt && /^0x[0-9a-f]{64}$/i.test(receipt.blockHash),
    'Receipt pending. Check the submitted hash before retrying. / 回执待确认，请先核对已提交的交易。')
  requireMatch(receipt?.status === 1, 'Check the transaction in your wallet. / 请核对钱包收据。')
  requireMatch(receipt.hash === hash && receipt.to === tx.to && receipt.from === tx.from, mismatch)
  const mined = await provider.getTransaction(hash)
  requireMatch(mined?.hash === hash && mined.blockHash === receipt.blockHash &&
    mined.to === tx.to && mined.from === tx.from && mined.chainId === BigInt(tx.chainId) &&
    mined.data === tx.data && mined.value === 0n, mismatch)
}
