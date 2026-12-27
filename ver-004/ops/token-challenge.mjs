import {getAddress, id} from './ethers.min.js'

// Rebuild on the client from the reviewed files and verified deployment.
// The reducer fixes field order and preserves every byte of the JSON text.
export function challengeMessage({nonce, expiresAt, owner, genesis, version, files}) {
  if (typeof nonce !== 'string' || !/^[0-9a-f]{64}$/.test(nonce) ||
      !Number.isSafeInteger(expiresAt) || !['004','005'].includes(version)) {
    throw Error('Invalid publication challenge')
  }
  const digest = id(JSON.stringify(files.map(({path, before, content}) => [path, before, content])))
  const message = [
    'BlockShire metadata publication',
    'Origin: https://kkaqua.github.io',
    'Repository: kKAqua/Blockshire (gh-pages)',
    'Chain: Base Sepolia (84532)',
    'Version: ' + version,
    'Genesis: ' + getAddress(genesis),
    'Owner: ' + getAddress(owner),
    'Files: ' + files.length,
    'Content and prior versions (keccak256): ' + digest,
    'Nonce: ' + nonce,
    'Expires: ' + new Date(expiresAt * 1000).toISOString(),
  ].join('\n')
  return {message, digest}
}
