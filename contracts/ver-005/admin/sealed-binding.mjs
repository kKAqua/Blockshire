// Read-only release verification. Never read a wallet key or deploy a contract.
// Run in the staged contracts/ver-005 after building the current source.
import {readFileSync} from 'node:fs'
import {getAddress,keccak256,Contract,JsonRpcProvider,ZeroAddress} from 'ethers'
import assert from 'node:assert/strict'
const [rawAddress,rawGenesis]=process.argv.slice(2)
const address=getAddress(rawAddress),genesis=getAddress(rawGenesis)
assert.ok(address!==genesis&&address!==ZeroAddress&&genesis!==ZeroAddress)
const artifact=JSON.parse(readFileSync('out/SealedPost.sol/SealedPost.json','utf8'))
const meta=typeof artifact.metadata==='string'?JSON.parse(artifact.metadata):artifact.metadata
assert.equal(meta.sources['src/SealedPost.sol'].keccak256,keccak256(readFileSync('src/SealedPost.sol')))
const rpc=process.env.BLOCKSHIRE_RPC_URL
assert.ok(rpc&&new URL(rpc).protocol==='https:','A Base Sepolia HTTPS read-only RPC is required')
const provider=new JsonRpcProvider(rpc)
try{
  assert.equal((await provider.getNetwork()).chainId,84532n)
  const blockTag=await provider.getBlockNumber()
  const code=await provider.getCode(address,blockTag)
  assert.notEqual(code,'0x')
  assert.notEqual(await provider.getCode(genesis,blockTag),'0x')
  const codeHash=keccak256(artifact.deployedBytecode.object)
  assert.equal(keccak256(code),codeHash)
  assert.equal(await new Contract(address,artifact.abi,provider).genesis({blockTag}),genesis)
  console.log('BLOCKSHIRE_SEALED_ADDRESS='+address)
  console.log('BLOCKSHIRE_SEALED_CODE_HASH='+codeHash)
}finally{provider.destroy()}
