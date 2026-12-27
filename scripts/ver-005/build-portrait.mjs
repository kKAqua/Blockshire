// Build the exact installPortraits(bytes) argument, without using a wallet or RPC.
import {createHash} from 'node:crypto'
import {readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {stage} from './stage.mjs'
import {packPortraits,verifyPortraits} from './portrait-pack.mjs'

export async function buildPortrait(root) {
  const {bytes,stats}=await packPortraits(root)
  const hash=createHash('sha256').update(bytes).digest('hex')
  const source=readFileSync(join(root,'contracts/ver-005/src/StudioPortrait.sol'),'utf8')
  if(!source.includes('ATLAS = 0x'+hash+';')) throw Error('Unapproved Studio portrait atlas '+hash)
  const {checked,pixels,fixtures}=await verifyPortraits(root,bytes)
  console.log('Studio portraits',stats,hash,{checked,pixels,fixtures:fixtures.length})
  return {bytes,fixtures}
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if(process.argv.length!==3) throw Error('Usage: node scripts/ver-005/build-portrait.mjs atlas.hex')
  const root=stage()
  try {
    const {bytes}=await buildPortrait(root)
    writeFileSync(process.argv[2],'0x'+bytes.toString('hex')+'\n',{flag:'wx'})
  } finally { rmSync(root,{recursive:true,force:true}) }
}
