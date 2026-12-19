// Fetch only the four MIT Solidity sources used by the direct-funding adapter.
// npm pack does not install the package's unrelated monorepo dependencies.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'

const root = 'node_modules/@chainlink/contracts/src/v0.8'
const archiveDigest = '9e1023c9986d4acdfddc2dcbf788c66ed2470900a4a9be7814f3309bcada7842'
const pins = {
  'vrf/VRFV2PlusWrapperConsumerBase.sol': 'df1f348bad4189c1df18bde2c31d848bd0490765525467ca49a441d5a665419d',
  'vrf/interfaces/IVRFV2PlusWrapper.sol': '8a5fe6a80457b36cc2e3e61768de03cc17533d0e5b7d5bbb6532d1d0bc429293',
  'vrf/libraries/VRFV2PlusClient.sol': 'f3b89bb466c2a79b10c1816d342fbfbec49fe82695cba92bd46e7d31af698011',
  'shared/interfaces/LinkTokenInterface.sol': '5d8e6d60f9e9edfa4f38b0f774e060f4fc04b65f82394b9ae479ca453098b045'
}
const hash = data => createHash('sha256').update(data).digest('hex')
if (!Object.entries(pins).every(([path, value]) => {
  const dest = join(root, path)
  return existsSync(dest) && hash(readFileSync(dest)) === value
})) {
  const cwd = mkdtempSync(join(tmpdir(), 'blockshire-vrf-'))
  try {
    execFileSync('npm', ['pack', '@chainlink/contracts@2.0.0', '--ignore-scripts', '--silent'], { cwd })
    const archive = join(cwd, 'chainlink-contracts-2.0.0.tgz')
    if (hash(readFileSync(archive)) !== archiveDigest) throw Error('VRF package checksum mismatch')
    for (const [path, value] of Object.entries(pins)) {
      const source = execFileSync('tar', ['-xOzf', archive, 'package/src/v0.8/' + path])
      if (hash(source) !== value) throw Error('VRF source checksum mismatch at ' + path)
      const dest = join(root, path)
      mkdirSync(dirname(dest), { recursive: true })
      writeFileSync(dest, source)
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
