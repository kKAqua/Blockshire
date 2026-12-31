// Keep the exact EIP-712 wire order in one place for player and integration tests.
const grant='address player,address key,uint256 farm,uint256 permissions,uint256 seedLimit,uint256 itemLimit,uint256 actionLimit,uint256 validAfter,uint256 validUntil,uint256 epoch,uint256 revision'
const fields=declaration=>declaration.split(',').map(pair=>{
  const [type,name]=pair.split(' ')
  return {type,name}
})
export const grantTypes={Grant:fields(grant)}
export const batchTypes={Batch:fields('bytes32 grantId,uint256 nonce,uint256 deadline,bytes32 callsHash')}
export const sessionDomain=gateway=>({name:'BlockShire Game Sessions',version:'5',chainId:84532,verifyingContract:gateway})
export const callsType='tuple(address target,bytes data)[]'
export const sessionABI=[
  'function execute(('+grant+') grant,bytes approval,uint256 nonce,uint256 deadline,'+callsType+' calls,bytes signature)',
  'function policy() view returns(uint256 maxDuration,uint256 maxSeed,uint256 maxItems,uint256 maxActions,uint256 permissions,uint256 revision)',
  'function epoch(address player) view returns(uint256)',
  'function revokeAll()',
  'function usage(bytes32 grantId) view returns(uint256 nonce,uint256 seedSpent,uint256 itemsUsed,uint256 actionsUsed)',
  'function modules(uint256 index) view returns(address)',
  'event Executed(bytes32 indexed grantId,address indexed player,uint256 nonce,uint256 count)'
]
