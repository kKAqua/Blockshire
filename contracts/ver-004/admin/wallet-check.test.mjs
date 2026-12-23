import test from 'node:test'
import assert from 'node:assert/strict'
import { Interface, keccak256, MaxUint256, sha256, toUtf8Bytes, ZeroAddress } from 'ethers'
import { approvalSpender, checkFile, checkTargets, confirmWalletTx, connectAccount } from './wallet-check.mjs'

const address = n => '0x' + String(n).padStart(40,'0')
const account = address(8)
const code = '0x6001600055'
const addresses = { Seed:address(1), Workshop:address(2), Homestead:address(3), USDC:'0x036CbD53842c5426634e7929541eC2318f3dCF7e', Genesis:address(5) }
const manifest = { chainId:84532, addresses, codeHashes:Object.fromEntries(Object.keys(addresses).map(n => [n,keccak256(code)])) }
const price = 5n * 10n**18n
const token = new Interface(['function approve(address,uint256)'])
const approve = (spender, amount=price) => token.encodeFunctionData('approve',[spender,amount])
const tx = { from:account, to:addresses.Seed, data:approve(addresses.Workshop), chainId:'0x14a34' }

test('wallet access uses an existing connection and never requests permissions on another chain',async () => {
  const calls = []
  let network = '0x1', accounts = [account]
  const wallet = {request:({method}) => {
    calls.push(method)
    if (method === 'eth_chainId') return network
    if (method === 'eth_accounts') return accounts
    if (method === 'eth_requestAccounts') return [account]
    assert.fail(method)
  }}
  await assert.rejects(connectAccount(wallet,84532),/network/)
  assert.deepEqual(calls.splice(0),['eth_chainId'])
  network = tx.chainId
  assert.equal(await connectAccount(wallet,84532),account)
  assert.deepEqual(calls.splice(0),['eth_chainId','eth_accounts'])
  accounts = []
  assert.equal(await connectAccount(wallet,84532),account)
  assert.deepEqual(calls,['eth_chainId','eth_accounts','eth_requestAccounts'])
})

test('replaced ABI catalogs and published manifests fail the build digest check',() => {
  const text = '{"name":"SEED"}', digest = sha256(toUtf8Bytes(text))
  checkFile(text,digest)
  assert.throws(() => checkFile(text+' ',digest),/mismatch/)
  assert.throws(() => checkFile(text,'unpublished'),/mismatch/)
})

test('exact approvals must encode the quoted amount, token and spender for that action',() => {
  const op = {action:'approve',entry:{price}}
  assert.equal(approvalSpender(op, manifest, tx), 'Workshop')
  const onboard = (action, args) => ({action:'onboard',entry:{action,...args}})
  assert.equal(approvalSpender(onboard('seedApproval',{cost:price}), manifest,
    {...tx, data:approve(addresses.Homestead)}), 'Homestead')
  assert.equal(approvalSpender(onboard('authorize',{price:1000000n,token:'USDC'}), manifest,
    {...tx, to:addresses.USDC, data:approve(addresses.Genesis,1000000n)}), 'Genesis')
  const auth = {action:'authorize',price:1000000n,token:'USDC'}
  const local = {...manifest,chainId:31337,addresses:{...addresses,USDC:address(4)}}
  const request = {...tx,to:address(4),data:approve(addresses.Genesis,auth.price),chainId:'0x7a69'}
  assert.equal(approvalSpender({action:'onboard',entry:auth},local,request),'Genesis')
  for (const chainId of [84532,1])
    assert.throws(()=>approvalSpender({action:'onboard',entry:auth},{...local,chainId},request))
  assert.throws(()=>approvalSpender(onboard('authorize',{...auth,price:1000000001n}),manifest,
    {...tx,to:addresses.USDC,data:approve(addresses.Genesis,1000000001n)}))
  for (const spender of [addresses.Homestead,addresses.Genesis,ZeroAddress])
    assert.throws(() => approvalSpender(op,manifest,{...tx,data:approve(spender)}))
  for (const amount of [0n,price+1n,MaxUint256]) {
    const request = {...tx, data:approve(addresses.Workshop,amount)}
    assert.throws(() => approvalSpender(op,manifest,request))
    assert.throws(() => approvalSpender({...op,entry:{price:amount}},manifest,request))
  }
  const legacy = {...op,entry:{price:price+1n}}
  assert.equal(approvalSpender(legacy,manifest,{...tx,data:approve(addresses.Workshop,price+1n)}, false),'Workshop')
  assert.throws(() => approvalSpender(op,manifest,{...tx,to:addresses.USDC}))
  assert.throws(() => approvalSpender(op,manifest,{...tx,data:tx.data+'00'}))
  assert.throws(() => approvalSpender({...op,action:'buy'},manifest,tx))
})

test('code of both token and spender is required at submission, with no native payment',async () => {
  let changed
  const rpc = {getCode:address => address===changed ? '0x6000' : code}
  const check = request => checkTargets(rpc,manifest,request,'Seed',['Workshop'])
  await check(tx)
  await assert.rejects(check({...tx,to:addresses.USDC}))
  await assert.rejects(check({...tx,value:1n}))
  await assert.rejects(check({...tx,data:'0x'}))
  for (changed of [addresses.Seed,addresses.Workshop]) await assert.rejects(check(tx),/code changed/)
})

test('a success receipt alone cannot certify a different transaction',async () => {
  const hash = '0x'+'1'.repeat(64), blockHash = '0x'+'2'.repeat(64)
  const receipt = {status:1, hash, blockHash, from:tx.from, to:tx.to}
  const mined = {...tx,chainId:84532n,hash,blockHash,value:0n}
  const confirm = (change, patch) => confirmWalletTx({
    getTransactionReceipt:() => ({...receipt,...patch}),
    getTransaction:() => ({...mined,...change}),
  },tx,hash)
  await confirm()
  for (const edit of [{hash:blockHash},{blockHash:hash},{from:address(9)},{to:address(9)},
    {chainId:1n},{data:approve(addresses.Homestead)},{value:1n}]) await assert.rejects(confirm(edit))
  for (const patch of [{status:0},{to:address(9)},{hash:blockHash},{from:address(9)}])
    await assert.rejects(confirm({},patch))
})

test('a delayed receipt is read by hash without another block event or a second send',async () => {
  const hash='0x'+'1'.repeat(64),blockHash='0x'+'2'.repeat(64)
  let reads=0
  await confirmWalletTx({
    getTransactionReceipt(id){
      assert.equal(id,hash)
      if(++reads===1)return null
      return {status:1,hash,blockHash,from:tx.from,to:tx.to}
    },
    getTransaction:()=>({...tx,chainId:84532n,hash,blockHash,value:0n})
  },tx,hash)
  assert.equal(reads,2)
})
